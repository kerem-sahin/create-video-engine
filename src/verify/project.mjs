import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DEFAULT_FPS } from './thresholds.mjs';

const SKIP_DIRS = new Set(['node_modules', 'renders', 'out', '.cve', '.hyperframes', '.git']);

/** Binary of the nearest studio (dir with studio.json), else the nearest node_modules/.bin/hyperframes. */
export function findHyperframesBin(start) {
  let dir = resolve(start);
  let nearest = null;
  for (;;) {
    const p = join(dir, 'node_modules', '.bin', 'hyperframes');
    if (existsSync(p)) {
      if (existsSync(join(dir, 'studio.json'))) return p;
      nearest ??= p;
    }
    const up = dirname(dir);
    if (up === dir) return nearest;
    dir = up;
  }
}

/** Installed hyperframes version: nearest node_modules/hyperframes/package.json above `start`. */
export function readHyperframesVersion(start) {
  let dir = resolve(start);
  for (;;) {
    const p = join(dir, 'node_modules', 'hyperframes', 'package.json');
    if (existsSync(p)) {
      try { return JSON.parse(readFileSync(p, 'utf8')).version ?? null; } catch { return null; }
    }
    const up = dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

/** Newest .mp4 under <project>/renders or <project>/out. */
export function findNewestMp4(project) {
  let best = null;
  const walk = (dir) => {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile() && e.name.toLowerCase().endsWith('.mp4')) {
        const m = statSync(p).mtimeMs;
        if (!best || m > best.mtime) best = { path: p, mtime: m };
      }
    }
  };
  walk(join(project, 'renders'));
  walk(join(project, 'out'));
  return best?.path ?? null;
}

function attrs(tag) {
  const o = {};
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) o[m[1]] = m[2] ?? m[3];
  return o;
}

/** Root composition info from <project>/index.html. */
export function readRoot(project) {
  const file = join(project, 'index.html');
  if (!existsSync(file)) return { found: false, reason: 'no index.html in project' };
  const html = readFileSync(file, 'utf8');
  let root = null;
  for (const m of html.matchAll(/<[a-zA-Z][^>]*>/g)) {
    const a = attrs(m[0]);
    if (a.id === 'root' || a['data-composition-id'] === 'main') { root = a; break; }
  }
  if (!root) return { found: false, reason: 'index.html has no #root or data-composition-id="main" element' };
  const duration = Number(root['data-duration']);
  if (!Number.isFinite(duration) || duration <= 0) {
    return { found: false, reason: 'root element has no valid data-duration' };
  }
  const f = Number(root['data-fps']);
  return { found: true, duration, fps: Number.isFinite(f) && f > 0 ? f : DEFAULT_FPS, fpsDeclared: Number.isFinite(f) && f > 0 };
}

/** Does any html file of the composition declare audio? */
export function scanAudioDeclared(project) {
  const files = [];
  const walk = (dir) => {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = join(dir, e.name);
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(p); }
      else if (e.isFile() && /\.html?$/i.test(e.name)) files.push(p);
    }
  };
  walk(project);
  if (!files.length) return { scanned: 0, declared: false, in: [] };
  const hits = [];
  for (const f of files) {
    const s = readFileSync(f, 'utf8');
    if (/<audio\b/i.test(s) || /data-has-audio\s*=\s*["']true["']/i.test(s)) hits.push(f);
  }
  return { scanned: files.length, declared: hits.length > 0, in: hits };
}
