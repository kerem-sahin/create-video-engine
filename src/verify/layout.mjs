// Layout: where things sit in each shot, measured from the pixels, not from what the agent wrote.
// One frame per shot, once it has settled, is cut into a coarse grid; a cell is "on" when enough of it
// differs from the frame's background. Two shots with mostly the same cells on are the same layout,
// whatever the picture inside is (a photo card under a headline is that layout with any photo).
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import * as T from './thresholds.mjs';
import { run, text } from './util.mjs';

const r2 = (n) => Math.round(n * 100) / 100;
const fmtT = (t) => `${r2(t)}s`;

function readJson(file) {
  try { return { ok: true, value: JSON.parse(readFileSync(file, 'utf8')) }; } catch (e) { return { ok: false, error: e.message }; }
}

/** Grid columns x rows with roughly square cells for the frame's aspect. */
export function gridSize(width, height) {
  const ratio = width / height;
  if (ratio < 0.8) return [T.LAYOUT_GRID_SHORT, T.LAYOUT_GRID_LONG];
  if (ratio > 1.25) return [T.LAYOUT_GRID_LONG, T.LAYOUT_GRID_SHORT];
  return [T.LAYOUT_GRID_SQUARE, T.LAYOUT_GRID_SQUARE];
}

/** "0"/"1" string, one character per cell, rows top to bottom, from a gray frame of gw*CELL x gh*CELL pixels. */
export function cellsFromGray(buf, gw, gh, cell = T.LAYOUT_CELL_PX) {
  const W = gw * cell;
  const H = gh * cell;
  const hist = new Array(256).fill(0);
  for (let i = 0; i < W * H; i++) hist[buf[i]]++;
  let bg = 0;
  for (let v = 1; v < 256; v++) if (hist[v] > hist[bg]) bg = v;
  let out = '';
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      let c = 0;
      for (let y = gy * cell; y < (gy + 1) * cell; y++) {
        for (let x = gx * cell; x < (gx + 1) * cell; x++) if (Math.abs(buf[y * W + x] - bg) > T.NEAR_EMPTY_LUMA_DELTA) c++;
      }
      out += c / (cell * cell) > T.LAYOUT_CELL_ON ? '1' : '0';
    }
  }
  return out;
}

/** Intersection over union of the "on" cells; two empty frames count as the same. */
export function layoutSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let i = 0;
  let u = 0;
  for (let k = 0; k < a.length; k++) {
    const x = a[k] === '1';
    const y = b[k] === '1';
    if (x || y) u++;
    if (x && y) i++;
  }
  return u ? i / u : 1;
}

/** Greedy grouping: a shot joins the first group whose first shot it matches. Returns a group index per shot. */
export function groupLayouts(cellsList, same = T.LAYOUT_SAME) {
  const reps = [];
  return cellsList.map((c) => {
    const g = reps.findIndex((r) => layoutSimilarity(r, c) >= same);
    if (g >= 0) return g;
    reps.push(c);
    return reps.length - 1;
  });
}

/** Shots to judge: from shots.json (with any declared layout names), else detected cuts. All of them: the end card is only left out of the count of shots. */
export function layoutShots({ project, cuts, duration }) {
  const file = join(project, 'shots.json');
  let list = null;
  let source = null;
  if (existsSync(file)) {
    const j = readJson(file);
    const shots = j.ok && Array.isArray(j.value?.shots) ? j.value.shots : null;
    if (shots?.length) {
      list = shots.map((s, i) => {
        const start = Number(s?.start);
        const next = shots[i + 1] ? Number(shots[i + 1].start) : duration;
        const hasEnd = s?.end !== null && s?.end !== undefined && s?.end !== '' && Number.isFinite(Number(s.end));
        const end = hasEnd ? Math.min(Number(s.end), duration) : next;
        return { start, end, name: typeof s?.layout === 'string' && s.layout.trim() ? s.layout.trim() : null };
      }).filter((s) => Number.isFinite(s.start) && s.end > s.start);
      source = 'shots.json';
    }
  }
  if (!list && cuts?.ok) {
    const edges = [0, ...cuts.cuts.filter((t) => t > 0 && t < duration), duration];
    list = edges.slice(0, -1).map((t, i) => ({ start: t, end: edges[i + 1], name: null }));
    source = 'detected cuts';
  }
  if (!list) return { shots: [], source: null };
  return { shots: list, source };
}

/** The moment a shot has settled: most of the way in, clear of the next transition. */
export function settledTime({ start, end }) {
  const len = end - start;
  return r2(Math.max(start, Math.min(start + len * T.LAYOUT_SETTLED_AT, end - T.LAYOUT_CLEAR_OF_CUT_SECONDS)));
}

async function frameCells(mp4, t, gw, gh) {
  const r = await run('ffmpeg', [
    '-hide_banner', '-nostdin', '-v', 'error', '-ss', String(t), '-i', mp4, '-an', '-frames:v', '1',
    '-vf', `scale=${gw * T.LAYOUT_CELL_PX}:${gh * T.LAYOUT_CELL_PX},format=gray`,
    '-f', 'rawvideo', '-pix_fmt', 'gray', '-',
  ]);
  const need = gw * gh * T.LAYOUT_CELL_PX * T.LAYOUT_CELL_PX;
  if (!r.stdout || r.stdout.length < need) return { ok: false, error: text(r.stderr).trim().split('\n').pop() || `no frame at ${t}s` };
  return { ok: true, cells: cellsFromGray(r.stdout, gw, gh) };
}

/** The most recent other video's layout.json in each brand of the studio (and this brand's previous video). */
export function readOtherLayouts(project) {
  const brandDir = resolve(project, '..', '..');
  const brandsDir = resolve(brandDir, '..');
  const me = basename(brandDir);
  const out = { otherBrands: [], previous: null };
  if (basename(resolve(project, '..')) !== 'videos' || basename(brandsDir) !== 'brands' || !existsSync(brandsDir)) return out;
  for (const brand of readdirSync(brandsDir)) {
    const vids = join(brandsDir, brand, 'videos');
    if (!existsSync(vids) || !statSync(vids).isDirectory()) continue;
    const found = [];
    for (const slug of readdirSync(vids)) {
      if (brand === me && slug === basename(project)) continue;
      const f = join(vids, slug, '.cve', 'layout.json');
      if (!existsSync(f)) continue;
      const j = readJson(f);
      if (!j.ok || !Array.isArray(j.value?.grid) || !Array.isArray(j.value?.shots)) continue;
      const shots = j.value.shots.filter((x) => x && typeof x.cells === 'string');
      found.push({ brand, slug, mtime: statSync(f).mtimeMs, grid: j.value.grid, shots });
    }
    if (!found.length) continue;
    found.sort((a, b) => b.mtime - a.mtime);
    if (brand === me) out.previous = found[0];
    else out.otherBrands.push(found[0]);
  }
  return out;
}

/** Pure judgement over measured shots: [{ start, end, name, cells }], plus the other brands' latest videos. */
export function judgeLayout({ shots, grid, otherBrands = [], previous = null }) {
  const groups = groupLayouts(shots.map((s) => s.cells));
  const distinct = new Set(groups).size;
  const issues = [];
  const repeats = [];
  for (let i = 1; i < shots.length; i++) {
    const sim = layoutSimilarity(shots[i - 1].cells, shots[i].cells);
    const sameName = shots[i].name && shots[i].name === shots[i - 1].name;
    if (sim >= T.LAYOUT_SAME || sameName) repeats.push({ at: shots[i].start, prev: shots[i - 1].start, similarity: r2(sim), name: sameName ? shots[i].name : null });
  }
  if (repeats.length) {
    const list = repeats.slice(0, T.LAYOUT_LIST_MAX).map((x) => `${fmtT(x.prev)} → ${fmtT(x.at)}${x.name ? ` ("${x.name}" twice)` : ''}`).join(', ');
    issues.push(`${repeats.length} cut(s) keep the same layout as the shot before: ${list}${repeats.length > T.LAYOUT_LIST_MAX ? ', …' : ''}`);
  }
  // the last shot is usually the end card: it does not count toward "enough shots to need three layouts"
  if (shots.length - 1 >= T.LAYOUT_MIN_SHOTS && distinct < T.LAYOUT_MIN_DISTINCT) {
    issues.push(`only ${distinct} layout(s) in ${shots.length} shots (want at least ${T.LAYOUT_MIN_DISTINCT}): text and subject sit in the same places shot after shot`);
  }
  const like = [];
  for (const o of otherBrands) {
    if (!Array.isArray(o.grid) || o.grid.join('x') !== grid.join('x') || !o.shots.length) continue;
    const match = shots.filter((s) => o.shots.some((p) => layoutSimilarity(s.cells, p.cells) >= T.LAYOUT_SAME)).length / shots.length;
    if (match >= T.LAYOUT_OTHER_BRAND_SHARE) like.push({ brand: o.brand, slug: o.slug, share: r2(match) });
  }
  if (like.length) {
    issues.push(like.map((l) => `${Math.round(l.share * 100)}% of the shots sit like ${l.brand}'s "${l.slug}"`).join('; ') + ': two brands should not share a skeleton');
  }
  let prevNote = null;
  if (previous && Array.isArray(previous.grid) && previous.grid.join('x') === grid.join('x') && previous.shots?.length) {
    const share = shots.filter((s) => previous.shots.some((p) => layoutSimilarity(s.cells, p.cells) >= T.LAYOUT_SAME)).length / shots.length;
    prevNote = { slug: previous.slug, share: r2(share) };
  }
  const data = { grid, groups, distinct, repeats, likeOtherBrands: like, previous: prevNote };
  const scope = `${shots.length} shot(s), one settled frame each, ${grid[0]}x${grid[1]} grid, same layout = ${Math.round(T.LAYOUT_SAME * 100)}%+ of the filled cells shared`;
  const prevText = prevNote ? `; ${Math.round(prevNote.share * 100)}% of shots reuse a layout from ${prevNote.slug}` : '';
  if (issues.length) {
    return { status: 'warn', message: `${issues.join('; ')} (${scope}${prevText}). Pick another layout from STYLE.md \`layouts\` for the repeated shots.`, at: repeats[0]?.at, data };
  }
  return { status: 'pass', message: `${distinct} layout(s) in ${shots.length} shots, no two neighbours alike (${scope}${prevText})`, data };
}

/** Measure each shot, write .cve/layout.json, judge. Warn-only: a problem measuring is a skip, never an error or a crash. */
export async function checkLayout(args) {
  try {
    return await measureLayout(args);
  } catch (e) {
    return { status: 'skipped', message: `layout not measured: ${e.message}` };
  }
}

async function measureLayout({ mp4, project, cuts, duration, width, height }) {
  const { shots, source } = layoutShots({ project, cuts, duration });
  if (shots.length < 2) return { status: 'skipped', message: 'fewer than two shots to compare (no shots.json and no cuts detected, or only one shot before the end card)' };
  const grid = gridSize(width, height);
  const measured = [];
  for (const s of shots) {
    const t = settledTime(s);
    const f = await frameCells(mp4, t, grid[0], grid[1]);
    if (!f.ok) return { status: 'skipped', message: `layout not measured: could not read the frame at ${fmtT(t)}: ${f.error}` };
    measured.push({ start: r2(s.start), end: r2(s.end), at: t, name: s.name, cells: f.cells });
  }
  const dir = join(project, '.cve');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'layout.json'), JSON.stringify({ grid, source, shots: measured }, null, 2) + '\n');
  const others = readOtherLayouts(project);
  const res = judgeLayout({ shots: measured, grid, ...others });
  res.data.source = source;
  return res;
}
