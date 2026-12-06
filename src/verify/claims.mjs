// claims: everything a viewer reads, in time order, for the facts critic (skills/verify, step 3).
// Reads index.html and compositions/*.html: the text of each timed element (data-start/data-duration) goes to
// the innermost one, so a caption and the scene behind it are separate lines. Text a script writes is not seen.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BLOCK = new Set(['div', 'p', 'li', 'ul', 'ol', 'pre', 'section', 'article', 'header', 'footer', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'tr', 'td', 'th', 'figure', 'figcaption', 'svg', 'text']);
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(parseInt(e.slice(1).replace(/^x/i, '0x'), e[1]?.toLowerCase() === 'x' ? 16 : 10)) : ENT[e.toLowerCase()] ?? m));
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'))?.slice(1).find((x) => x !== undefined);

/** [{ start, end, text }] for one HTML file; text with no timed parent is kept with start null. */
export function timedText(html) {
  const src = html.replace(/<!--[\s\S]*?-->|<![^>]*>/g, '').replace(/<(script|style|head|title|noscript)\b[\s\S]*?<\/\1\s*>/gi, ' ');
  const out = [], loose = { start: null, end: null, parts: [], id: null };
  const stack = [{ clip: loose }], clips = [loose];
  const re = /<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|([^<]+)/g;
  for (let m; (m = re.exec(src)); ) {
    if (m[4] !== undefined) {
      const t = decode(m[4]).replace(/\s+/g, ' ');
      stack[stack.length - 1].clip.parts.push(t);
      continue;
    }
    const [, close, name, rest] = m;
    const tag = name.toLowerCase();
    if (BLOCK.has(tag)) stack[stack.length - 1].clip.parts.push(' | ');
    if (close) {
      for (let i = stack.length - 1; i > 0; i--) if (stack[i].tag === tag) { stack.length = i; break; }
      continue;
    }
    if (VOID.has(tag) || /\/\s*$/.test(rest)) { if (tag === 'br') stack[stack.length - 1].clip.parts.push(' '); continue; }
    const start = attr(rest, 'data-start');
    let clip = stack[stack.length - 1].clip;
    if (start !== undefined) {
      const s = Number(start), d = Number(attr(rest, 'data-duration'));
      clip = { start: s, end: Number.isFinite(d) ? Math.round((s + d) * 100) / 100 : null, parts: [], id: attr(rest, 'id') ?? null };
      clips.push(clip);
    }
    stack.push({ tag, clip });
  }
  for (const c of clips) {
    const text = c.parts.join('').replace(/\s+/g, ' ').replace(/( ?\| ?)+/g, ' | ').replace(/^ ?\| ?| ?\| ?$/g, '').trim();
    if (text) out.push({ start: c.start, end: c.end, id: c.id, text });
  }
  return out;
}

const fmt = (t) => (t === null || !Number.isFinite(t) ? '?' : `${t.toFixed(1)}s`);

/** Writes <project>/.cve/claims.md; returns { ok, file, lines } or { ok: false, error }. */
export function writeClaims({ project }) {
  const files = existsSync(join(project, 'index.html')) ? ['index.html'] : [];
  try { for (const f of readdirSync(join(project, 'compositions')).sort()) if (/\.html?$/i.test(f)) files.push(`compositions/${f}`); } catch { /* none */ }
  if (!files.length) return { ok: false, error: 'no index.html or compositions/*.html' };
  const rows = files.flatMap((f) => timedText(readFileSync(join(project, f), 'utf8')).map((r) => ({ ...r, file: f })));
  rows.sort((a, b) => (a.start ?? -1) - (b.start ?? -1));
  let sources = [];
  try { sources = JSON.parse(readFileSync(join(project, 'sources.json'), 'utf8')).shown ?? []; } catch { /* none */ }
  const md = [
    '# What the viewer reads, in time order',
    '',
    'Each line: when it is on screen, then its text. A scene line holds everything drawn in that scene (labels, panels); captions are their own lines. Text set by scripts is not here.',
    '',
    ...rows.map((r) => `- ${fmt(r.start)}–${fmt(r.end)}${r.file === 'index.html' ? '' : ` (${r.file})`}: ${r.text}`),
    '',
    '# Real material shown (sources.json)',
    '',
    ...(sources.length ? sources.map((s) => `## ${s.from}\n\n\`\`\`\n${s.text}\n\`\`\`\n`) : ['None recorded: every code line and output on screen is unproven.']),
  ].join('\n');
  mkdirSync(join(project, '.cve'), { recursive: true });
  const file = join(project, '.cve', 'claims.md');
  writeFileSync(file, md + '\n');
  return { ok: true, file, lines: rows.length, sources: sources.length };
}
