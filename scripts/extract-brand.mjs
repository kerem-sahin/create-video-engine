#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  parseCliArgs,
  normalizeColorToHex,
  hexToRgb,
  rgbToHsl,
  contrastRatio,
  decodeHtmlEntities,
  stripHtmlTags,
  writeFileSafe,
  getDimensionsForAspect
} from './lib/shared.mjs';

/**
 * Fetch HTML and up to 3 linked stylesheets from a remote URL using built-in fetch.
 */
async function fetchUrlAssets(targetUrl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'create-video-engine/1.0' }
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${targetUrl}`);
    }
    const html = await res.text();
    const cssLinks = [];
    const linkRe = /<link\b[^>]*rel\s*=\s*["'][^"']*stylesheet[^"']*["'][^>]*>/gi;
    let m;
    while ((m = linkRe.exec(html)) !== null && cssLinks.length < 3) {
      const hrefMatch = /href\s*=\s*["']([^"']+)["']/i.exec(m[0]);
      if (hrefMatch) {
        try {
          cssLinks.push(new URL(hrefMatch[1], targetUrl).toString());
        } catch {
          // Ignore malformed stylesheet URLs
        }
      }
    }

    const cssChunks = await Promise.all(
      cssLinks.map(async (cssUrl) => {
        try {
          const cssRes = await fetch(cssUrl, { signal: controller.signal });
          return cssRes.ok ? await cssRes.text() : '';
        } catch {
          return '';
        }
      })
    );

    return { html, cssText: cssChunks.join('\n') };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Extract brand metadata, CSS color palette, WCAG contrast info, and fonts from HTML + CSS.
 */
export function extractBrandFromHtml({
  html,
  cssText = '',
  source = 'local-html',
  brandNameOverride = null,
  format = '16:9'
}) {
  const inlineStyles = [];
  const styleRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  let sm;
  while ((sm = styleRe.exec(html)) !== null) inlineStyles.push(sm[1]);

  const inlineStyleAttrs = [];
  const styleAttrRe = /\sstyle\s*=\s*["']([^"']+)["']/gi;
  while ((sm = styleAttrRe.exec(html)) !== null) inlineStyleAttrs.push(sm[1]);

  const combinedCss = [inlineStyles.join('\n'), cssText, inlineStyleAttrs.join(';\n')].join('\n');

  // 1. Brand Name & Tagline
  const ogSite = /<meta\b[^>]*property\s*=\s*["']og:site_name["'][^>]*content\s*=\s*["']([^"']+)["']/i.exec(
    html
  )?.[1];
  const titleTag = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  const h1Tag = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1];
  const metaDesc =
    /<meta\b[^>]*name\s*=\s*["']description["'][^>]*content\s*=\s*["']([^"']+)["']/i.exec(
      html
    )?.[1] ||
    /<meta\b[^>]*content\s*=\s*["']([^"']+)["'][^>]*name\s*=\s*["']description["']/i.exec(
      html
    )?.[1];

  const leadMatch =
    /<p\b[^>]*class\s*=\s*["'][^"']*(?:lead|subtitle|tagline)[^"']*["'][^>]*>([\s\S]*?)<\/p>/i.exec(
      html
    )?.[1] ||
    /<(?:main|section)\b[^>]*>[\s\S]*?<p\b[^>]*>([\s\S]*?)<\/p>/i.exec(html)?.[1];
  const h1Clean = stripHtmlTags(h1Tag || '');

  const rawBrand =
    brandNameOverride ||
    decodeHtmlEntities((ogSite || titleTag || h1Tag || 'Brand Studio').split(/[|\-–—:]/)[0]).trim();
  const tagline = metaDesc
    ? decodeHtmlEntities(metaDesc).trim()
    : stripHtmlTags(leadMatch || '') ||
      (h1Clean && h1Clean.toLowerCase() !== rawBrand.toLowerCase() ? h1Clean : '') ||
      'Built for clarity, speed, and visual craft.';

  // 2. CSS Custom Property Token Extraction (apply prefers-color-scheme: dark overrides last)
  const cssVars = {};
  const varRe = /--([a-zA-Z0-9-_]+)\s*:\s*([^;}\n]+);?/g;
  let vm;
  while ((vm = varRe.exec(combinedCss)) !== null) {
    const hex = normalizeColorToHex(vm[2]);
    if (hex) cssVars[vm[1].toLowerCase()] = hex;
  }

  const darkMediaRe = /@media\s*\(\s*prefers-color-scheme\s*:\s*dark\s*\)\s*\{((?:[^{}]*|\{[^{}]*\})*)\}/gi;
  let dm;
  while ((dm = darkMediaRe.exec(combinedCss)) !== null) {
    varRe.lastIndex = 0;
    let dvm;
    while ((dvm = varRe.exec(dm[1])) !== null) {
      const hex = normalizeColorToHex(dvm[2]);
      if (hex) cssVars[dvm[1].toLowerCase()] = hex;
    }
  }

  // 3. Frequency-ranked Colors
  const colorCounts = new Map();
  const colorTokenRe = /(#[0-9a-fA-F]{3,8}\b|(?:rgba?|oklch|hsla?)\([^)]+\))/gi;
  let cm;
  while ((cm = colorTokenRe.exec(combinedCss)) !== null) {
    const hex = normalizeColorToHex(cm[1]);
    if (!hex) continue;
    colorCounts.set(hex, (colorCounts.get(hex) || 0) + 1);
  }

  const rankedColors = [...colorCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([hex, count]) => {
      const rgb = hexToRgb(hex);
      const hsl = rgbToHsl(rgb);
      return { hex, count, hsl };
    });

  // 4. Categorize Tokens (pattern order determines priority)
  const findVar = (patterns, excludePattern = null) => {
    for (const pattern of patterns) {
      for (const [k, v] of Object.entries(cssVars)) {
        if (excludePattern && excludePattern.test(k)) continue;
        if (pattern.test(k)) return v;
      }
    }
    return null;
  };

  // Detect body/root background if explicitly defined
  const bodyBgMatch = /(?:body|:root|html)\s*\{[^}]*background(?:-color)?\s*:\s*([^;}\n]+)/i.exec(
    combinedCss
  );
  const bodyBgHex = bodyBgMatch ? normalizeColorToHex(bodyBgMatch[1]) : null;
  const bodyColorMatch = /(?:body|:root|html)\s*\{[^}]*(?:^|;|\s)color\s*:\s*([^;}\n]+)/i.exec(
    combinedCss
  );
  const bodyFgHex = bodyColorMatch ? normalizeColorToHex(bodyColorMatch[1]) : null;

  const darkNeutrals = rankedColors.filter((c) => c.hsl.s < 0.25 && c.hsl.l < 0.22);
  const lightNeutrals = rankedColors.filter((c) => c.hsl.s < 0.25 && c.hsl.l > 0.78);
  const accents = rankedColors
    .filter((c) => c.hsl.s >= 0.3 && c.hsl.l >= 0.2 && c.hsl.l <= 0.8)
    .sort((a, b) => b.hsl.s * Math.log2(b.count + 1) - a.hsl.s * Math.log2(a.count + 1));

  const background =
    findVar([/^(?:bg|background|canvas|paper)(?:-primary|-main|-dark)?$/]) ||
    bodyBgHex ||
    darkNeutrals[0]?.hex ||
    '#0B0D14';

  const bgHsl = rgbToHsl(hexToRgb(background));
  const isDarkTheme = bgHsl.l < 0.5;

  const surface =
    findVar([/surface|card|panel|elevated|bg-secondary/]) ||
    (isDarkTheme
      ? darkNeutrals.find((c) => c.hex !== background)?.hex || '#141826'
      : '#F1F5F9');

  const rawForeground =
    findVar([/^(?:fg|foreground|text|ink)(?:-primary|-main)?$/]) ||
    bodyFgHex ||
    (isDarkTheme ? lightNeutrals[0]?.hex || '#F8FAFC' : darkNeutrals[0]?.hex || '#0F172A');

  const nonAccentPrefix = /^(?:bg|background|surface|text|fg|foreground|border|muted)-/i;

  const primary =
    findVar(
      [
        /^(?:color-)?(?:primary|accent|brand|cta|marker)(?:-\d+|-(?:color|main|base))?$/,
        /(?:primary|accent|brand|cta|marker)/
      ],
      nonAccentPrefix
    ) ||
    accents[0]?.hex ||
    '#6366F1';

  const secondary =
    findVar(
      [
        /^(?:color-)?(?:secondary|highlight|accent-2)(?:-\d+|-(?:color|main|base))?$/,
        /(?:secondary|highlight|accent-2|mint|cyan)/
      ],
      nonAccentPrefix
    ) ||
    accents.find((c) => c.hex !== primary)?.hex ||
    '#22D3EE';

  // 5. WCAG 2.1 Contrast Audit
  const initialContrast = contrastRatio(background, rawForeground);
  let foreground = rawForeground;
  let contrastAdjusted = false;
  if (initialContrast < 4.5) {
    foreground = isDarkTheme ? '#F8FAFC' : '#09090B';
    contrastAdjusted = true;
  }
  const finalFgContrast = contrastRatio(background, foreground);
  const primaryContrast = contrastRatio(background, primary);

  // 6. Typography Extraction
  const googleFonts = [];
  const gfRe = /fonts\.googleapis\.com\/css2?\?family=([^"'&\s>]+)/gi;
  let gm;
  while ((gm = gfRe.exec(html + '\n' + combinedCss)) !== null) {
    googleFonts.push(decodeURIComponent(gm[1]).split(':')[0].replace(/\+/g, ' '));
  }

  const fontFamilies = [];
  const ffRe = /font-family\s*:\s*([^;}\n]+)/gi;
  let fm;
  while ((fm = ffRe.exec(combinedCss)) !== null) {
    const first = fm[1]
      .split(',')[0]
      .replace(/["']/g, '')
      .trim();
    if (
      first &&
      !/^(?:sans-serif|serif|monospace|system-ui|-apple-system|BlinkMacSystemFont|inherit|var\()/i.test(
        first
      )
    ) {
      fontFamilies.push(first);
    }
  }

  const uniqueFonts = [...new Set([...googleFonts, ...fontFamilies])];
  const displayFont = uniqueFonts[0] || 'Plus Jakarta Sans';
  const bodyFont = uniqueFonts[1] || uniqueFonts[0] || 'Inter';
  const monoFont = uniqueFonts.find((f) => /mono|code|jetbrains|fira/i.test(f)) || 'JetBrains Mono';

  const dims = getDimensionsForAspect(format);
  const safeMarginX = Math.round(dims.width * 0.08);
  const safeMarginY = Math.round(dims.height * 0.08);

  return {
    brandName: rawBrand,
    tagline,
    source,
    format,
    dimensions: dims,
    safeMargins: { x: safeMarginX, y: safeMarginY },
    theme: isDarkTheme ? 'dark' : 'light',
    colors: {
      background,
      surface,
      foreground,
      rawForeground,
      primary,
      secondary,
      palette: rankedColors.slice(0, 8).map((c) => c.hex)
    },
    contrastAudit: {
      initialFgContrast: initialContrast,
      finalFgContrast,
      primaryContrast,
      contrastAdjusted,
      wcagAA: finalFgContrast >= 4.5,
      primaryLargeTextOk: primaryContrast >= 3.0
    },
    typography: {
      displayFont,
      bodyFont,
      monoFont,
      scalePx:
        format === '9:16'
          ? { heroH1: 96, sectionH2: 64, bigMetric: 140, bodyCaption: 36, minAllowed: 28 }
          : { heroH1: 108, sectionH2: 68, bigMetric: 160, bodyCaption: 36, minAllowed: 24 }
    }
  };
}

/**
 * Render a complete HyperFrames `frame.md` camera & brand specification.
 */
export function generateFrameMd(brand) {
  const { brandName, tagline, source, format, dimensions, safeMargins, theme, colors, contrastAudit, typography } =
    brand;
  const scale = typography.scalePx;

  return `# frame.md — Video Camera & Brand System for ${brandName}

> Generated by \`create-video-engine\` from \`${source}\`
> Theme: **${theme.toUpperCase()}** | Aspect: **${format}** (${dimensions.width}x${dimensions.height})

## 1. Brand Identity
- **Brand:** ${brandName}
- **Core Hook / Tagline:** ${tagline}

## 2. Camera Canvas & Safe Zones (Video Is Not a Webpage)
- **Canvas Size:** \`${dimensions.width}px × ${dimensions.height}px\` (\`${format}\`)
- **FPS:** \`30\` (deterministic frame-by-frame capture)
- **Outer Title-Safe Margin (8%):** \`${safeMargins.x}px\` left/right, \`${safeMargins.y}px\` top/bottom.
- **Rule:** Never place text, badges, or KPI cards outside the safe zone. Avoid browser chrome, scrollbars, and tiny 14px web body copy.

## 3. Color Tokens & WCAG Contrast Audit
| Token | Hex | Role |
|---|---|---|
| \`--bg\` | \`${colors.background}\` | Master stage background |
| \`--surface\` | \`${colors.surface}\` | Elevated UI cards & containers |
| \`--fg\` | \`${colors.foreground}\` | Primary headlines & captions |
| \`--primary\` | \`${colors.primary}\` | Key CTA, active highlights, carry tokens |
| \`--secondary\` | \`${colors.secondary}\` | Supporting accents & metric callouts |

- **Background/Foreground Contrast:** \`${contrastAudit.finalFgContrast}:1\` (${contrastAudit.wcagAA ? 'PASS WCAG AA' : 'LOW CONTRAST'})${
    contrastAudit.contrastAdjusted
      ? ` — *Auto-adjusted from \`${colors.rawForeground}\` (${contrastAudit.initialFgContrast}:1) for crisp video legibility.*`
      : ''
  }
- **Background/Primary Contrast:** \`${contrastAudit.primaryContrast}:1\` (${contrastAudit.primaryLargeTextOk ? 'PASS Large Display >= 3.0:1' : 'WARNING: Use --primary for fills/accents rather than thin small text'})
- **Extracted Palette:** ${colors.palette.length ? colors.palette.map((c) => `\`${c}\``).join(', ') : `\`${colors.background}\`, \`${colors.primary}\`, \`${colors.foreground}\``}

## 4. Viewing-Distance Typography Scale
- **Display Font:** \`${typography.displayFont}\` (Headlines, kinetic punches)
- **Body / UI Font:** \`${typography.bodyFont}\` (Subtitles, labels, cards)
- **Mono Font:** \`${typography.monoFont}\` (Metrics, code, timestamps)

| Element | Size | Max Words / Block | Line Height |
|---|---|---|---|
| Hero Hook (\`h1\`) | \`${scale.heroH1}px\` | 6–8 words | \`1.02\` |
| Section Headline (\`h2\`) | \`${scale.sectionH2}px\` | 8–12 words | \`1.08\` |
| Big Metric (\`.kpi-value\`) | \`${scale.bigMetric}px\` | 1–2 tokens | \`0.95\` |
| Supporting Caption (\`p\`) | \`${scale.bodyCaption}px\` | <= 15 words | \`1.35\` |
| **Absolute Minimum Text** | \`${scale.minAllowed}px\` | — | — |

## 5. Motion Physics & Camera Rules
- **Forbidden Easing:** NEVER use \`linear\` or \`ease: "none"\` on primary scene/text entrances.
- **Approved Curves:**
  - Punchy Entrance: \`expo.out\` (\`0.55s–0.75s\`)
  - Camera Move / Morph: \`power4.inOut\` (\`0.65s–0.90s\`)
  - Tactile Pop / Badge: \`back.out(1.4)\` (\`0.45s–0.65s\`)
- **Motion Blur:** Apply \`filter="url(#motion-blur)"\` or transient GSAP \`filter: blur(8px) -> blur(0px)\` during fast translates and scale zooms.
- **First-Frame Rule (t=0):** Scene 1 hook text and primary badge MUST be visible at \`opacity: 1\` at \`t=0.0s\` (animate position/scale settle, never fade up from a blank screen at \`t=0\`).
`;
}

/**
 * Programmatic runner for extracting brand tokens from a URL or local HTML file.
 */
export async function runExtractBrand(options = {}) {
  const format = options.format || '16:9';
  let html = '';
  let cssText = '';
  let source = 'inline';

  if (options.url) {
    source = options.url;
    const fetched = await fetchUrlAssets(options.url);
    html = fetched.html;
    cssText = fetched.cssText;
  } else if (options.htmlPath) {
    const absHtml = path.resolve(options.htmlPath);
    if (!fs.existsSync(absHtml)) {
      throw new Error(`HTML file not found: ${absHtml}`);
    }
    source = absHtml;
    html = fs.readFileSync(absHtml, 'utf8');
    if (options.cssPath && fs.existsSync(path.resolve(options.cssPath))) {
      cssText = fs.readFileSync(path.resolve(options.cssPath), 'utf8');
    }
  } else if (options.html) {
    html = options.html;
    cssText = options.cssText || '';
  } else {
    throw new Error('Provide either --url <https://...> or --html <path/to/file.html>');
  }

  const brand = extractBrandFromHtml({
    html,
    cssText,
    source,
    brandNameOverride: options.brandName || null,
    format
  });
  const frameMd = generateFrameMd(brand);

  let writtenPath = null;
  if (options.output) {
    writtenPath = writeFileSafe(options.output, frameMd);
  }

  return { brand, frameMd, outputPath: writtenPath };
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('extract-brand.mjs')
) {
  const { flags } = parseCliArgs(process.argv.slice(2));
  if (flags.help) {
    console.log(
      'Usage: node ./scripts/extract-brand.mjs (--url <https://...> | --html <file.html>) [--format 16:9|9:16|1:1] [--brand-name "Name"] [--output ./frame.md] [--json]'
    );
    process.exit(0);
  }

  try {
    const res = await runExtractBrand({
      url: flags.url,
      htmlPath: flags.html,
      cssPath: flags.css,
      brandName: flags['brand-name'],
      format: flags.format || '16:9',
      output: flags.output
    });

    if (flags.json) {
      console.log(JSON.stringify(res, null, 2));
    } else if (res.outputPath) {
      console.log(`Generated frame.md for "${res.brand.brandName}" -> ${res.outputPath}`);
      console.log(
        `Palette: bg=${res.brand.colors.background} primary=${res.brand.colors.primary} fg=${res.brand.colors.foreground} (WCAG ${res.brand.contrastAudit.finalFgContrast}:1)`
      );
    } else {
      console.log(res.frameMd);
    }
  } catch (err) {
    console.error(`extract-brand error: ${err.message}`);
    process.exit(1);
  }
}
