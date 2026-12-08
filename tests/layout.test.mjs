import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  cellsFromGray, gridSize, groupLayouts, judgeLayout, layoutShots, layoutSimilarity, readOtherLayouts, settledTime, checkLayout,
} from '../src/verify/layout.mjs';
import { ffmpeg, haveFfmpeg, tmp } from './helpers.mjs';

const GW = 9;
const GH = 16;
/** A 9x16 cell string with the given rows (0-based, inclusive ranges) filled across given columns. */
function cells(blocks) {
  const a = new Array(GW * GH).fill('0');
  for (const [r0, r1, c0, c1] of blocks) for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) a[r * GW + c] = '1';
  return a.join('');
}
const HEADLINE_CARD = cells([[3, 4, 0, 6], [6, 12, 0, 8]]);    // headline top-left, card below
const HEADLINE_CARD2 = cells([[3, 4, 0, 5], [6, 12, 0, 8]]);   // the same skeleton, shorter headline
const FULL_BLEED = cells([[0, 15, 0, 8]]);
const BIG_NUMBER = cells([[6, 9, 2, 6]]);
const shot = (start, c, name = null) => ({ start, end: start + 2, name, cells: c });

test('grid follows the aspect', () => {
  assert.deepEqual(gridSize(1080, 1920), [9, 16]);
  assert.deepEqual(gridSize(1920, 1080), [16, 9]);
  assert.deepEqual(gridSize(1080, 1080), [12, 12]);
});

test('cells: background is the most common gray, content cells are on', () => {
  const W = GW * 10;
  const H = GH * 10;
  const buf = Buffer.alloc(W * H, 200);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 30; x++) buf[y * W + x] = 20; // top-left 3x2 cells dark
  const c = cellsFromGray(buf, GW, GH);
  assert.equal(c.length, GW * GH);
  assert.equal(c.slice(0, 3), '111');
  assert.equal(c[3], '0');
  assert.equal(c.slice(GW, GW + 3), '111');
  assert.equal([...c].filter((x) => x === '1').length, 6);
});

test('similarity: same skeleton with other content is the same layout, others are not', () => {
  assert.ok(layoutSimilarity(HEADLINE_CARD, HEADLINE_CARD2) >= 0.7);
  assert.ok(layoutSimilarity(HEADLINE_CARD, FULL_BLEED) < 0.7);
  assert.ok(layoutSimilarity(HEADLINE_CARD, BIG_NUMBER) < 0.7);
  assert.equal(layoutSimilarity('000', '000'), 1);
  assert.equal(layoutSimilarity('01', '011'), 0);
});

test('grouping', () => {
  assert.deepEqual(groupLayouts([HEADLINE_CARD, FULL_BLEED, HEADLINE_CARD2, BIG_NUMBER]), [0, 1, 0, 2]);
});

test('judge: one skeleton shot after shot warns, naming the cuts', () => {
  const r = judgeLayout({ shots: [shot(0, HEADLINE_CARD), shot(2, HEADLINE_CARD2), shot(4, HEADLINE_CARD), shot(6, HEADLINE_CARD2), shot(8, HEADLINE_CARD)], grid: [GW, GH] });
  assert.equal(r.status, 'warn');
  assert.match(r.message, /4 cut\(s\) keep the same layout/);
  assert.match(r.message, /only 1 layout\(s\) in 5 shots/);
  assert.equal(r.at, 2);
});

test('judge: varied neighbours pass; a declared name used twice in a row still warns', () => {
  const ok = judgeLayout({ shots: [shot(0, HEADLINE_CARD), shot(2, FULL_BLEED), shot(4, BIG_NUMBER), shot(6, HEADLINE_CARD2)], grid: [GW, GH] });
  assert.equal(ok.status, 'pass');
  assert.equal(ok.data.distinct, 3);
  const named = judgeLayout({ shots: [shot(0, HEADLINE_CARD, 'ticket'), shot(2, FULL_BLEED, 'ticket')], grid: [GW, GH] });
  assert.equal(named.status, 'warn');
  assert.match(named.message, /"ticket" twice/);
});

test('judge: another brand with the same skeleton warns; this brand\'s previous video is only reported', () => {
  const shots = [shot(0, HEADLINE_CARD), shot(2, FULL_BLEED), shot(4, BIG_NUMBER)];
  const other = { brand: 'other', slug: 'v1', grid: [GW, GH], shots: [shot(0, HEADLINE_CARD2), shot(2, FULL_BLEED), shot(4, BIG_NUMBER)] };
  const r = judgeLayout({ shots, grid: [GW, GH], otherBrands: [other] });
  assert.equal(r.status, 'warn');
  assert.match(r.message, /100% of the shots sit like other's "v1"/);
  const landscape = judgeLayout({ shots, grid: [GW, GH], otherBrands: [{ ...other, grid: [16, 9] }] });
  assert.equal(landscape.status, 'pass');
  const prev = judgeLayout({ shots, grid: [GW, GH], previous: { slug: 'v0', grid: [GW, GH], shots: [shot(0, HEADLINE_CARD)] } });
  assert.equal(prev.status, 'pass');
  assert.equal(prev.data.previous.share, 0.33);
});

test('shots: shots.json with layout names, an empty end falls back to the next start; settled time stays clear of the cut', () => {
  const p = tmp('cve-layout-');
  writeFileSync(join(p, 'shots.json'), JSON.stringify({ shots: [{ start: 0, layout: 'ticket' }, { start: 3, end: null }, { start: 6, end: 8 }] }));
  const { shots, source } = layoutShots({ project: p, cuts: null, duration: 9 });
  assert.equal(source, 'shots.json');
  assert.deepEqual(shots.map((s) => [s.start, s.end, s.name]), [[0, 3, 'ticket'], [3, 6, null], [6, 8, null]]);
  assert.equal(settledTime({ start: 0, end: 3 }), 2.1);
  assert.equal(settledTime({ start: 0, end: 0.3 }), 0.15);
  const fromCuts = layoutShots({ project: tmp('cve-layout-'), cuts: { ok: true, cuts: [2, 4] }, duration: 6 });
  assert.deepEqual(fromCuts.shots.map((s) => s.start), [0, 2, 4]);
});

test('judge: four shots plus an end card need three layouts, four shots alone do not', () => {
  const four = [shot(0, HEADLINE_CARD), shot(2, FULL_BLEED), shot(4, HEADLINE_CARD), shot(6, FULL_BLEED)];
  assert.equal(judgeLayout({ shots: four, grid: [GW, GH] }).status, 'pass');
  const five = judgeLayout({ shots: [...four, shot(8, HEADLINE_CARD)], grid: [GW, GH] });
  assert.equal(five.status, 'warn');
  assert.match(five.message, /only 2 layout\(s\) in 5 shots/);
});

test('other layouts: latest video of each other brand, this brand\'s previous one, never itself', () => {
  const studio = tmp('cve-layout-studio-');
  const put = (brand, slug) => {
    const d = join(studio, 'brands', brand, 'videos', slug, '.cve');
    mkdirSync(d, { recursive: true });
    writeFileSync(join(d, 'layout.json'), JSON.stringify({ grid: [GW, GH], shots: [] }));
  };
  put('a', 'old');
  put('a', 'me');
  put('b', 'x');
  // a broken layout.json of a third brand is ignored, not a crash
  mkdirSync(join(studio, 'brands', 'd', 'videos', 'bad', '.cve'), { recursive: true });
  writeFileSync(join(studio, 'brands', 'd', 'videos', 'bad', '.cve', 'layout.json'), JSON.stringify({ grid: [GW, GH], shots: [null, { start: 0 }] }));
  mkdirSync(join(studio, 'brands', 'e'), { recursive: true });
  writeFileSync(join(studio, 'brands', 'e', 'videos'), 'not a folder');
  mkdirSync(join(studio, 'brands', 'c', 'videos', 'nothing'), { recursive: true });
  const o = readOtherLayouts(join(studio, 'brands', 'a', 'videos', 'me'));
  assert.equal(o.previous.slug, 'old');
  assert.deepEqual(o.otherBrands.map((x) => `${x.brand}/${x.slug}`).sort(), ['b/x', 'd/bad']);
  assert.deepEqual(o.otherBrands.find((x) => x.brand === 'd').shots, []);
  assert.deepEqual(readOtherLayouts(tmp('cve-layout-')), { otherBrands: [], previous: null });
});

test('checkLayout on a real render: two shots with the same skeleton warn and layout.json is written', { skip: !haveFfmpeg && 'ffmpeg not installed' }, async () => {
  const p = tmp('cve-layout-mp4-');
  const mp4 = join(p, 'v.mp4');
  // 4 s, 180x320: a dark box in the same place in both halves, the colour of the ground changes at 2 s
  ffmpeg(['-f', 'lavfi', '-i', 'color=c=0xeeeeee:s=180x320:r=30:d=2', '-f', 'lavfi', '-i', 'color=c=0xdddddd:s=180x320:r=30:d=2',
    '-filter_complex', '[0:v][1:v]concat=n=2:v=1:a=0,drawbox=x=0:y=120:w=180:h=120:color=black:t=fill,format=yuv420p', '-c:v', 'libx264', '-preset', 'ultrafast', mp4]);
  writeFileSync(join(p, 'shots.json'), JSON.stringify({ shots: [{ start: 0 }, { start: 2 }] }));
  const r = await checkLayout({ mp4, project: p, cuts: null, duration: 4, width: 180, height: 320 });
  assert.equal(r.status, 'warn');
  assert.match(r.message, /0s → 2s/);
  const { readFileSync } = await import('node:fs');
  const saved = JSON.parse(readFileSync(join(p, '.cve', 'layout.json'), 'utf8'));
  assert.deepEqual(saved.grid, [9, 16]);
  assert.equal(saved.shots.length, 2);
});

test('checkLayout never errors: an unreadable video is a skip', async () => {
  const p = tmp('cve-layout-bad-');
  writeFileSync(join(p, 'shots.json'), JSON.stringify({ shots: [{ start: 0 }, { start: 2 }] }));
  const r = await checkLayout({ mp4: join(p, 'missing.mp4'), project: p, cuts: null, duration: 4, width: 180, height: 320 });
  assert.equal(r.status, 'skipped');
});
