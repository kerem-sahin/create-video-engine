import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { tmp } from './helpers.mjs';
import { checkEmptyArea, checkIds, checkNumbers, checkSubjectScale } from '../src/verify/extra.mjs';
import { timedText, writeClaims } from '../src/verify/claims.mjs';
import { sources } from '../catalog/scene/real-source/files/source-scenes.mjs';

const record = new URL('../catalog/scene/real-source/files/record.mjs', import.meta.url).pathname;
const rec = (...args) => spawnSync(process.execPath, [record, ...args], { encoding: 'utf8' });
const swift = 'struct A {\n    let n = 1\n    if word.count >= 4 && Set(word).count == 1 {\n        stop()\n    }\n}\n';
const project = () => { const d = tmp(); writeFileSync(join(d, 'a.swift'), swift); return d; };

test('record keeps stdout and stderr in order, the exit code and the shown command', () => {
  const out = join(tmp(), 'r', 'a.json');
  const r = rec(out, '--show', './check "aaaa"', '--', 'sh', '-c', 'echo one; echo two >&2; echo three; exit 3');
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(readFileSync(out, 'utf8'));
  assert.deepEqual([j.cmd, j.output, j.exit], ['./check "aaaa"', 'one\ntwo\nthree', 3]);
});

test('record refuses private output unless allowed, and a command that does not exist', () => {
  const out = join(tmp(), 'a.json');
  for (const text of [`${homedir()}/x`, 'mail me@example.com', `ghp_${'a'.repeat(36)}`]) {
    assert.equal(rec(out, '--', 'echo', text).status, 1, text);
    assert.ok(!existsSync(out));
  }
  assert.equal(rec(out, '--allow', '--', 'echo', 'me@example.com').status, 0);
  assert.equal(rec(out, '--', 'no-such-command-here').status, 2);
  assert.equal(rec(out).status, 64);
});

test('code is found by its text, dedented, numbered and marked on the exact words', () => {
  const d = project();
  const c = sources(d).code({ id: 'c', file: join(d, 'a.swift'), find: 'word.count >= 4', lines: 2, marks: [{ text: 'Set(word).count == 1', at: 2 }] });
  assert.match(c.html, /<span class="src-no">3<\/span>.*if word\.count &gt;= 4 &amp;&amp; <\/span><span class="src-mark" id="c-m0">/);
  assert.match(c.html, /Set\(word\)\.count == 1<\/span>/);
  assert.match(c.html, /<span class="src-no">4<\/span><span class="src-text"><span class="src-rest"> {4}stop/);
  assert.match(c.tl, /#c-m0 \.src-box",\{opacity:1/);
});

test('a missing or ambiguous line, a wrong mark and a repeated id stop the build', () => {
  const d = project();
  const file = join(d, 'a.swift');
  const s = sources(d);
  assert.throws(() => s.code({ id: 'a', file, find: 'gone' }), /on 0 lines/);
  assert.throws(() => s.code({ id: 'b', file, find: '}' }), /on 2 lines of a\.swift \(5, 6\)/);
  assert.throws(() => s.code({ id: 'e', file, find: 'let n', marks: [{ text: 'm', at: 1 }] }), /0 times/);
  s.code({ id: 'f', file, find: 'let n' });
  assert.throws(() => s.code({ id: 'f', file, find: 'let n' }), /used twice/);
});

test('terminal shows the recording as it was, colours kept, marks only after the output is up', () => {
  const d = tmp();
  const f = join(d, 'r.json');
  writeFileSync(f, JSON.stringify({ cmd: 'run <x>', output: '\x1b[31merror:\x1b[0m bad\n\nprogress 1\rprogress 2' }));
  const s = sources(d);
  const t = s.terminal({ id: 't', recording: f, at: 1, marks: [{ text: 'error: bad', at: 4, until: 5 }] });
  assert.match(t.html, /run &lt;x&gt;/);
  assert.match(t.html, /id="t-m0"><i class="src-box"><\/i><span class="src-err">error:<\/span> bad/);
  assert.ok(t.html.includes('progress 2') && !t.html.includes('progress 1') && !t.html.includes('\x1b'));
  const typed = s.terminal({ id: 'v', recording: f, at: 0, perChar: 0, fade: 0.01, marks: [{ text: 'bad', at: 3 }] });
  assert.ok(!typed.tl.includes('clipPath') && typed.tl.includes('duration:0.01'));
  assert.throws(() => s.terminal({ id: 'u', recording: f, at: 1, marks: [{ text: 'bad', at: 1.1 }] }), /before its output/);
});

test('numbers in real code and output count as given; other numbers still warn', () => {
  const d = project();
  writeFileSync(join(d, 'BRIEF.md'), 'Set');
  const s = sources(d);
  const c = s.code({ id: 'c', file: join(d, 'a.swift'), find: 'word.count >= 4' });
  writeFileSync(join(d, 'index.html'), c.html);
  assert.equal(checkNumbers({ project: d }).status, 'warn');
  s.write();
  assert.equal(checkNumbers({ project: d }).status, 'pass');
  writeFileSync(join(d, 'index.html'), `${c.html}<p>99 users</p>`);
  assert.match(checkNumbers({ project: d }).message, /99/);
});

test('ids: a repeated id in one file warns, text in scripts and data-x-id do not', () => {
  const d = tmp();
  writeFileSync(join(d, 'index.html'), '<p id="a" data-composition-id="b"></p><p id="b"></p><script>x = \' id="a"\'</script>');
  assert.equal(checkIds({ project: d }).status, 'pass');
  writeFileSync(join(d, 'index.html'), '<p id="a"></p><span id=\'a\'></span>');
  assert.match(checkIds({ project: d }).message, /a \(index\.html\)/);
});

test('text-led videos: subject scale is skipped, empty bands are named as part of the safe area', () => {
  assert.equal(checkSubjectScale({ cover: { ok: false, error: 'x' }, duration: 9, textLed: true }).status, 'skipped');
  const band = { rows: { share: 0.5, at: 'end' }, cols: { share: 0, at: 'middle' } };
  const cover = { ok: true, coverage: Array(100).fill(0.1), bands: Array(100).fill(band) };
  assert.match(checkEmptyArea({ cover, duration: 10, safeRows: true }).message, /50% of the safe area/);
});

test('claims: each timed element gets its own text, nested captions apart, scripts and doctype ignored', () => {
  const html = `<!doctype html><html><head><title>x</title></head><body>
<div id="root" data-start="0" data-duration="10"><div id="h" class="clip" data-start="0" data-duration="10"><b>Git</b> kısaca</div>
<div id="s1" class="clip" data-start="1" data-duration="3"><div>git stash</div><div>Raf &amp; klasör</div><img src="a.png">
<div id="c1" class="clip cap" data-start="1.2" data-duration="2"><span>Raf<br>dolu: <code>a</code> <code>b</code></span></div></div>
<script>el.textContent = "gizli";</script></div></body></html>`;
  const rows = timedText(html);
  assert.deepEqual(rows.map((r) => [r.start, r.end, r.text]), [[0, 10, 'Git kısaca'], [1, 4, 'git stash | Raf & klasör'], [1.2, 3.2, 'Raf dolu: a b']]);
  const d = tmp();
  writeFileSync(join(d, 'index.html'), html);
  writeFileSync(join(d, 'sources.json'), JSON.stringify({ shown: [{ from: 'r.json', text: 'git stash\nSaved' }] }));
  const w = writeClaims({ project: d });
  assert.ok(w.ok && w.lines === 3 && w.sources === 1);
  const md = readFileSync(w.file, 'utf8');
  assert.match(md, /- 1\.2s–3\.2s: Raf dolu: a b/);
  assert.match(md, /## r\.json\n\n```\ngit stash\nSaved/);
  assert.ok(!md.includes('gizli') && !md.includes('doctype'));
});
