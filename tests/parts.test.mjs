import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmp, haveFfmpeg, makeClip } from './helpers.mjs';

const root = new URL('../', import.meta.url).pathname;
const part = (rel) => join(root, 'catalog', rel);
const env = { ...process.env, PATH: `${process.env.PATH}:/opt/homebrew/bin:/usr/local/bin` };
const node = (script, args, opts = {}) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', env, ...opts });
const skip = { skip: !haveFfmpeg && 'ffmpeg not installed' };

test('frame-vars runs when its path has spaces and non-ASCII characters', () => {
  const d = join(tmp(), 'bir klasör ü');
  mkdirSync(d, { recursive: true });
  const script = join(d, 'frame-vars.mjs');
  writeFileSync(script, readFileSync(part('scene/captions/files/frame-vars.mjs')));
  const frame = join(d, 'frame.md');
  writeFileSync(frame, '---\ncolors:\n  ink: "#ffffff"\n  ground: "#000000"\n---\n');
  const r = node(script, [frame]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /:root/);
});

const words = (list) => { const f = join(tmp(), 'w.json'); writeFileSync(f, JSON.stringify({ words: list })); return f; };

test('captions accept w, word or text and skip entries without text', () => {
  const out = join(tmp(), 'c.html');
  const f = words([{ word: 'alpha', start: 0.2, end: 0.5 }, { text: 'beta', start: 0.5, end: 0.8 }, { start: 0.8, end: 0.9 }, { w: 'gamma', start: 0.9, end: 1.2 }]);
  const r = node(part('scene/captions/files/build-captions.mjs'), ['--words', f, '--style', 'clean', '--aspect', '16:9', '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  const html = readFileSync(out, 'utf8');
  assert.ok(!html.includes('undefined'));
  for (const w of ['alpha', 'beta', 'gamma']) assert.ok(html.includes(w));
});

test('pop captions keep a space and a margin between word spans', () => {
  const out = join(tmp(), 'c.html');
  const f = words([{ w: 'size', start: 0.2, end: 0.5 }, { w: 'videoları', start: 0.5, end: 0.8 }, { w: 'nasıl', start: 0.8, end: 1.1 }]);
  const r = node(part('scene/captions/files/build-captions.mjs'), ['--words', f, '--style', 'pop', '--aspect', '16:9', '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  const html = readFileSync(out, 'utf8');
  assert.match(html, /<\/span> <span class="cap-w"/);
  assert.match(html, /\.cap-w \{[^}]*margin: 0 0\.\d+em/);
});

test('silence-cut plan does not cut fillers for a language without a list', skip, () => {
  const d = tmp();
  const video = join(d, 'v.mp4'); makeClip(video, { duration: 4 });
  const wf = join(d, 'w.json');
  writeFileSync(wf, JSON.stringify({ language: 'de', words: [{ w: 'Das', start: 0.2, end: 0.5 }, { w: 'er', start: 0.5, end: 0.8 }, { w: 'geht', start: 0.8, end: 1.2 }] }));
  const r = node(part('tool/silence-cut/files/silence-cut.mjs'), ['plan', '--video', video, '--words', wf, '--out', join(d, 'edl.json'), '--no-silence-check']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /no filler list for language "de"/);
  assert.ok(!/"w": "er"[^}]*filler/.test(readFileSync(join(d, 'edl.json'), 'utf8')));
  const edl = JSON.parse(readFileSync(join(d, 'edl.json'), 'utf8'));
  assert.ok(!JSON.stringify(edl.cuts ?? edl).includes('filler'));
});

test('shorts cut works on a video with no audio track', skip, () => {
  const d = tmp();
  const video = join(d, 'v.mp4'); makeClip(video, { audio: false, duration: 5 });
  const wf = words([{ w: 'hi', start: 0.2, end: 0.6 }]);
  const out = join(d, 's.mp4');
  const r = node(part('recipe/shorts-from-long/files/shorts.mjs'), ['cut', '--video', video, '--words', wf, '--start', '0', '--end', '3', '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(out));
});

test('transcribe removes its temp dir when it dies, and a failing run exits 2', skip, () => {
  const d = tmp();
  const video = join(d, 'v.mp4'); makeClip(video, { duration: 2 });
  const hf = join(d, 'fake-hf.mjs');
  writeFileSync(hf, '#!/usr/bin/env node\nconsole.log(JSON.stringify({ ok: false, error: { message: "boom" } }));\nprocess.exit(1);\n');
  chmodSync(hf, 0o755);
  const t = join(d, 'tmpdir'); mkdirSync(t);
  const r = node(part('tool/transcribe-local/files/transcribe.mjs'), [video, '--language', 'tr', '--out', join(d, 'o.json'), '--hf', hf], { env: { ...env, TMPDIR: t } });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /boom/);
  assert.deepEqual(readdirSync(t), []);
});
