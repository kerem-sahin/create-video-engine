#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  parseCliArgs,
  writeFileSafe,
  normalizeColorToHex
} from './lib/shared.mjs';
import { extractBrandFromHtml, generateFrameMd } from './extract-brand.mjs';

const SKIP_DIRS = new Set(['node_modules', '.git', '.build', 'build', 'dist', '.next', 'DerivedData', 'Pods']);

function walkFiles(rootDir, maxDepth = 4) {
  const results = [];
  function visit(dir, depth) {
    if (depth > maxDepth) return;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) {
          visit(path.join(dir, entry.name), depth + 1);
        }
      } else if (entry.isFile()) {
        results.push(path.join(dir, entry.name));
      }
    }
  }
  visit(rootDir, 0);
  return results;
}

/**
 * Convert Swift hex literals (`0xRRGGBB`) and CSS/Tailwind colors into normalized CSS variables/text.
 */
function collectCodebaseCssTokens(files) {
  const cssParts = [];
  const swiftVars = [];

  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    const base = path.basename(file).toLowerCase();

    if (ext === '.css') {
      try {
        cssParts.push(fs.readFileSync(file, 'utf8'));
      } catch {
        // Skip unreadable file
      }
      continue;
    }

    if (ext === '.swift' && /(?:theme|color|style|palette|design)/i.test(base)) {
      try {
        const text = fs.readFileSync(file, 'utf8');
        const assignRe = /(?:let|var)\s+([a-zA-Z0-9_]+)\s*=\s*[^=\n]*?(?:0x([0-9A-Fa-f]{6})|"(#?[0-9A-Fa-f]{6})")/g;
        let m;
        while ((m = assignRe.exec(text)) !== null) {
          const name = m[1].toLowerCase();
          const hex = `#${(m[2] || m[3]).replace('#', '').toUpperCase()}`;
          if (/bg|background|paper|canvas/i.test(name)) swiftVars.push(`--bg: ${hex};`);
          else if (/surface|card|panel/i.test(name)) swiftVars.push(`--surface: ${hex};`);
          else if (/ink|text|fg|foreground/i.test(name)) swiftVars.push(`--fg: ${hex};`);
          else if (/accent|primary|amber|marker|brand|tint/i.test(name)) swiftVars.push(`--primary: ${hex};`);
          else swiftVars.push(`--token-${name}: ${hex};`);
        }
      } catch {
        // Ignore
      }
    }
  }

  if (swiftVars.length > 0) {
    cssParts.push(`:root {\n${swiftVars.join('\n')}\n}`);
  }
  return cssParts.join('\n');
}

function extractMarkdownFacts(files, lang = 'en') {
  const pkgFile = files.find((f) => path.basename(f) === 'package.json');
  const magazaFile = files.find((f) => /magaza\.md$/i.test(f));
  const readmeFile = files.find((f) => /readme\.md$/i.test(f));

  let brandName = null;
  let tagline = null;
  let hookGesture = null;
  const features = [];
  const trustChips = [];

  if (magazaFile) {
    const md = fs.readFileSync(magazaFile, 'utf8');
    const nameMatch = /##\s*Ad[^\n]*\n+\*\*([^*:\n]+)(?::[^*]*)?\*\*/i.exec(md);
    if (nameMatch) brandName = nameMatch[1].trim();

    const subMatch = /##\s*Alt başlık[^\n]*\n+\*\*([^*\n]+)\*\*/i.exec(md);
    if (subMatch) tagline = subMatch[1].trim();

    const quoteMatch = /"([^"\n]{8,52})"/.exec(md);
    if (quoteMatch) hookGesture = quoteMatch[1].trim();

    const boldHeadings = [...md.matchAll(/^\*\*([^*\n]{4,36})\*\*$/gm)].map((m) => m[1].trim());
    for (const h of boldHeadings) {
      if (brandName && h.startsWith(brandName)) continue;
      if (tagline && h === tagline) continue;
      if (features.length < 4) features.push(h);
    }

    if (/hesap yok/i.test(md)) trustChips.push('Hesap yok');
    if (/reklam yok/i.test(md)) trustChips.push('Reklam yok');
    if (/izleme yok|takip yok/i.test(md)) trustChips.push('Takip yok');
  }

  if (pkgFile) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
      if (!brandName && pkg.name) brandName = pkg.name;
      if (!tagline && pkg.description) tagline = pkg.description.split('.')[0].trim();
      if (pkg.license && trustChips.length < 3) trustChips.push(`${pkg.license} License`);
    } catch {
      // Ignore malformed package.json
    }
  }

  if (readmeFile) {
    const rm = fs.readFileSync(readmeFile, 'utf8');
    if (!brandName) {
      const h1 = /^#\s+([^\n]+)/m.exec(rm);
      if (h1) brandName = h1[1].trim();
    }
    if (!tagline) {
      const blockquote = /^>\s*\*?\*?([^*\n>]{10,90})/m.exec(rm);
      if (blockquote) tagline = blockquote[1].trim();
    }
    const bullets = [...rm.matchAll(/^[-*]\s+\*\*([^:*\n]{3,36})/gm)].map((m) => m[1].trim());
    for (const b of bullets) {
      if (features.length < 4 && !features.includes(b)) features.push(b);
    }
  }

  if (trustChips.length === 0) {
    trustChips.push(...(lang === 'tr' ? ['Hesap yok', 'Reklam yok', 'Takip yok'] : ['Open Source', 'Deterministic', 'MIT License']));
  }

  return { brandName, tagline, hookGesture, features, trustChips };
}

function discoverVisualAssets(files) {
  const images = files.filter((f) => /\.(png|jpe?g|webp)$/i.test(f));

  const iconCandidates = images.filter((f) => /appicon|icon/i.test(path.basename(f)));
  const preferredIcon =
    iconCandidates.find((f) => /1024/i.test(f)) ||
    iconCandidates.find((f) => !/favicon|16|32|48/i.test(f)) ||
    iconCandidates[0] ||
    null;

  const screenshotCandidates = images
    .filter((f) => {
      const lower = f.toLowerCase();
      if (preferredIcon && f === preferredIcon) return false;
      return (
        lower.includes('appstore/raw') ||
        lower.includes('appstore/screenshots') ||
        lower.includes('/screenshots/') ||
        lower.includes('/appstore/')
      );
    })
    .sort();

  return {
    iconPath: preferredIcon,
    screenshotPaths: screenshotCandidates.slice(0, 6)
  };
}

/**
 * Harvest brand tokens, verified product copy, and real assets from a local codebase.
 */
export function harvestRepo(repoDir, options = {}) {
  const absRepo = path.resolve(repoDir || '.');
  if (!fs.existsSync(absRepo) || !fs.statSync(absRepo).isDirectory()) {
    throw new Error(`Repository directory does not exist: ${absRepo}`);
  }

  const format = options.format || '9:16';
  const lang = options.lang === 'tr' ? 'tr' : 'en';
  const files = walkFiles(absRepo, 4);

  const htmlEntry =
    files.find((f) => /(?:^|\/)(?:site|public|web)\/index\.html$/i.test(f)) ||
    files.find((f) => path.basename(f).toLowerCase() === 'index.html') ||
    null;

  const html = htmlEntry ? fs.readFileSync(htmlEntry, 'utf8') : '<html><body></body></html>';
  const cssText = collectCodebaseCssTokens(files);
  const mdFacts = extractMarkdownFacts(files, lang);

  const brand = extractBrandFromHtml({
    html,
    cssText,
    source: `repo:${path.basename(absRepo)}`,
    brandNameOverride: options.brandName || mdFacts.brandName || path.basename(absRepo),
    format
  });

  if (mdFacts.tagline && brand.tagline === brand.brandName) {
    brand.tagline = mdFacts.tagline;
  } else if (mdFacts.tagline && !htmlEntry) {
    brand.tagline = mdFacts.tagline;
  }

  const assets = discoverVisualAssets(files);
  const frameMd = generateFrameMd(brand);

  let outputPath = null;
  if (options.output) {
    outputPath = writeFileSafe(options.output, frameMd);
  }

  return {
    repoDir: absRepo,
    brandName: brand.brandName,
    tagline: mdFacts.tagline || brand.tagline,
    hookGesture: mdFacts.hookGesture || mdFacts.tagline || brand.tagline,
    features: mdFacts.features,
    trustChips: mdFacts.trustChips,
    colors: brand.colors,
    contrastAudit: brand.contrastAudit,
    typography: brand.typography,
    dimensions: brand.dimensions,
    iconPath: assets.iconPath,
    screenshotPaths: assets.screenshotPaths,
    frameMd,
    outputPath
  };
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('harvest-repo.mjs')
) {
  const { flags, positionals } = parseCliArgs(process.argv.slice(2));
  if (flags.help) {
    console.log(
      'Usage: node ./scripts/harvest-repo.mjs --repo <dir> [--format 16:9|9:16|1:1] [--lang en|tr] [--brand-name "Name"] [--output ./frame.md] [--json]'
    );
    process.exit(0);
  }

  try {
    const repoDir = flags.repo || positionals[0] || '.';
    const res = harvestRepo(repoDir, {
      format: flags.format || '9:16',
      lang: flags.lang || 'en',
      brandName: flags['brand-name'],
      output: flags.output
    });

    if (flags.json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(`Harvested "${res.brandName}" from ${res.repoDir}`);
      console.log(`  Tagline     : ${res.tagline}`);
      console.log(`  Palette     : bg=${res.colors.background} primary=${res.colors.primary} fg=${res.colors.foreground}`);
      console.log(`  Icon        : ${res.iconPath || 'none'}`);
      console.log(`  Screenshots : ${res.screenshotPaths.length} discovered`);
      console.log(`  Features    : ${res.features.join(', ') || 'none'}`);
      if (res.outputPath) console.log(`  Wrote frame.md -> ${res.outputPath}`);
    }
  } catch (err) {
    console.error(`harvest-repo error: ${err.message}`);
    process.exit(1);
  }
}
