import fs from 'node:fs';
import path from 'node:path';

/**
 * Parse CLI arguments into positional arguments and key-value flags.
 * Supports `--key value`, `--key=value`, and boolean `--flag`.
 */
export function parseCliArgs(argv) {
  const flags = {};
  const positionals = [];

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('-')) {
      positionals.push(token);
      continue;
    }

    if (token === '-h' || token === '--help') {
      flags.help = true;
      continue;
    }
    if (token === '-v' || token === '--version') {
      flags.version = true;
      continue;
    }

    const stripped = token.replace(/^--?/, '');
    const eqIndex = stripped.indexOf('=');
    if (eqIndex !== -1) {
      const key = stripped.slice(0, eqIndex);
      const val = stripped.slice(eqIndex + 1);
      flags[key] = val;
      continue;
    }

    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('-')) {
      flags[stripped] = next;
      i += 1;
    } else {
      flags[stripped] = true;
    }
  }

  return { flags, positionals };
}

/**
 * Resolve an HTML entry file from either a file path or a directory path.
 */
export function resolveHtmlEntry(targetPath, defaultFilename = 'index.html') {
  const resolved = path.resolve(targetPath || '.');
  if (!fs.existsSync(resolved)) {
    throw new Error(`Target path does not exist: ${resolved}`);
  }
  const stat = fs.statSync(resolved);
  if (stat.isDirectory()) {
    const candidate = path.join(resolved, defaultFilename);
    if (!fs.existsSync(candidate)) {
      throw new Error(`No ${defaultFilename} found in directory: ${resolved}`);
    }
    return candidate;
  }
  return resolved;
}

/**
 * Decode common HTML entities and collapse whitespace.
 */
export function decodeHtmlEntities(text) {
  return String(text || '')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ');
}

/**
 * Strip HTML tags and normalize whitespace.
 */
export function stripHtmlTags(html) {
  return decodeHtmlEntities(
    String(html || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .trim();
}

/**
 * Parse HTML tag attributes from an attribute string into a lowercase-keyed object.
 */
export function parseAttributes(attrString) {
  const attrs = {};
  const regex = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match;
  while ((match = regex.exec(attrString || '')) !== null) {
    const key = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[key] = val;
  }
  return attrs;
}

/**
 * Normalize a CSS color string (#rgb, #rrggbb, rgb(...), rgba(...)) into uppercase #RRGGBB.
 * Returns null if unsupported or transparent.
 */
export function normalizeColorToHex(raw) {
  if (!raw) return null;
  const value = String(raw).trim().toLowerCase();

  const hex3 = /^#([0-9a-f]{3})$/i.exec(value);
  if (hex3) {
    const [r, g, b] = hex3[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }

  const hex6 = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex6) {
    return `#${hex6[1].toUpperCase()}`;
  }

  const hex8 = /^#([0-9a-f]{8})$/i.exec(value);
  if (hex8) {
    const alpha = parseInt(hex8[1].slice(6, 8), 16) / 255;
    if (alpha < 0.15) return null;
    return `#${hex8[1].slice(0, 6).toUpperCase()}`;
  }

  const rgbMatch = /^rgba?\(\s*([0-9.]+)[,\s]+([0-9.]+)[,\s]+([0-9.]+)(?:[,/\s]+([0-9.]+%?))?\s*\)$/i.exec(value);
  if (rgbMatch) {
    if (rgbMatch[4] !== undefined) {
      const alphaStr = rgbMatch[4];
      const alpha = alphaStr.endsWith('%') ? parseFloat(alphaStr) / 100 : parseFloat(alphaStr);
      if (!Number.isNaN(alpha) && alpha < 0.15) return null;
    }
    const clamp = (n) => Math.max(0, Math.min(255, Math.round(Number(n))));
    const toHex = (n) => clamp(n).toString(16).padStart(2, '0').toUpperCase();
    return `#${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`;
  }

  // Convert modern Tailwind v4 oklch(L C H [/ A]) to #RRGGBB
  const oklchMatch = /^oklch\(\s*([0-9.]+%?)\s+([0-9.]+)\s+([0-9.]+)(?:deg)?(?:\s*\/\s*([0-9.]+%?))?\s*\)$/i.exec(value);
  if (oklchMatch) {
    if (oklchMatch[4] !== undefined) {
      const alpha = oklchMatch[4].endsWith('%') ? parseFloat(oklchMatch[4]) / 100 : parseFloat(oklchMatch[4]);
      if (!Number.isNaN(alpha) && alpha < 0.15) return null;
    }
    const L = oklchMatch[1].endsWith('%') ? parseFloat(oklchMatch[1]) / 100 : parseFloat(oklchMatch[1]);
    const C = parseFloat(oklchMatch[2]);
    const H = (parseFloat(oklchMatch[3]) * Math.PI) / 180;
    const a = C * Math.cos(H);
    const b = C * Math.sin(H);
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.291485548 * b;
    const l = l_ * l_ * l_;
    const m = m_ * m_ * m_;
    const s = s_ * s_ * s_;
    const toSrgb = (lin) => {
      const c = Math.max(0, Math.min(1, lin));
      const enc = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
      return Math.round(Math.max(0, Math.min(1, enc)) * 255)
        .toString(16)
        .padStart(2, '0')
        .toUpperCase();
    };
    const r = toSrgb(+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
    const g = toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
    const bl = toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
    return `#${r}${g}${bl}`;
  }

  // Convert hsl(H[,] S%[,] L% [/ A]) to #RRGGBB
  const hslMatch = /^hsla?\(\s*([0-9.]+)(?:deg)?[,\s]+([0-9.]+)%[,\s]+([0-9.]+)%(?:[,/\s]+([0-9.]+%?))?\s*\)$/i.exec(value);
  if (hslMatch) {
    if (hslMatch[4] !== undefined) {
      const alpha = hslMatch[4].endsWith('%') ? parseFloat(hslMatch[4]) / 100 : parseFloat(hslMatch[4]);
      if (!Number.isNaN(alpha) && alpha < 0.15) return null;
    }
    const h = (((parseFloat(hslMatch[1]) % 360) + 360) % 360) / 360;
    const s = parseFloat(hslMatch[2]) / 100;
    const l = parseFloat(hslMatch[3]) / 100;
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hue2rgb = (t) => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 1 / 2) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    const toHex = (x) =>
      Math.round(Math.max(0, Math.min(1, x)) * 255)
        .toString(16)
        .padStart(2, '0')
        .toUpperCase();
    const r = s === 0 ? l : hue2rgb(h + 1 / 3);
    const g = s === 0 ? l : hue2rgb(h);
    const b = s === 0 ? l : hue2rgb(h - 1 / 3);
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  return null;
}

/**
 * Convert #RRGGBB to { r, g, b } in 0..255.
 */
export function hexToRgb(hex) {
  const normalized = normalizeColorToHex(hex);
  if (!normalized) return null;
  return {
    r: parseInt(normalized.slice(1, 3), 16),
    g: parseInt(normalized.slice(3, 5), 16),
    b: parseInt(normalized.slice(5, 7), 16)
  };
}

/**
 * Compute WCAG 2.1 relative luminance for an RGB color.
 */
export function relativeLuminance({ r, g, b }) {
  const channel = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/**
 * Compute WCAG 2.1 contrast ratio between two hex colors (1.0 to 21.0).
 */
export function contrastRatio(hexA, hexB) {
  const rgbA = hexToRgb(hexA);
  const rgbB = hexToRgb(hexB);
  if (!rgbA || !rgbB) return 1;
  const lA = relativeLuminance(rgbA);
  const lB = relativeLuminance(rgbB);
  const lighter = Math.max(lA, lB);
  const darker = Math.min(lA, lB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

/**
 * Measure HSL saturation and lightness for categorizing palette colors.
 */
export function rgbToHsl({ r, g, b }) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: (h / 6) * 360, s, l };
}

/**
 * Ensure parent directory exists before writing a file.
 */
export function writeFileSafe(filePath, content) {
  const abs = path.resolve(filePath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  return abs;
}

/**
 * Get resolution dimensions from an aspect ratio token.
 */
export function getDimensionsForAspect(aspect = '16:9') {
  const map = {
    '16:9': { width: 1920, height: 1080, label: 'Landscape 16:9 (YouTube / Launch)' },
    '9:16': { width: 1080, height: 1920, label: 'Vertical 9:16 (Reels / Shorts / TikTok)' },
    '1:1': { width: 1080, height: 1080, label: 'Square 1:1 (Social Feed)' }
  };
  return map[aspect] || map['16:9'];
}
