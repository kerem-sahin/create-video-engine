import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CODES, tag, more } from '../src/lib/errors.mjs';
import { mask, normalizeHf } from '../src/doctor.mjs';

const root = new URL('../', import.meta.url).pathname;
const page = readFileSync(join(root, 'docs', 'ERRORS.md'), 'utf8');
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

test('every error code has its heading on the errors page, and the page has no stray code', () => {
  const headings = [...page.matchAll(/^## (CVE-[EW]-[A-Z0-9-]+)$/gm)].map((m) => m[1]);
  assert.deepEqual([...headings].sort(), Object.keys(CODES).sort());
});

test('every code the source or a part prints is a known one', () => {
  const files = [...walk(join(root, 'src')), ...walk(join(root, 'catalog'))].filter((f) => /\.(mjs|js)$/.test(f) && !f.endsWith(join('lib', 'errors.mjs')));
  const used = new Set(files.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/CVE-[EW]-[A-Z0-9]+(?:-[A-Z0-9]+)*/g)].map((m) => m[0])));
  for (const c of used) assert.ok(CODES[c], `${c} is printed but not in CODES`);
  for (const c of Object.keys(CODES)) assert.ok(used.has(c), `${c} is never printed`);
});

test('tag and more point at the page anchor; an unknown code is a bug', () => {
  assert.equal(tag('CVE-E-NODE'), '[CVE-E-NODE]');
  assert.match(more('CVE-W-HDR'), /ERRORS\.md#cve-w-hdr/);
  assert.throws(() => tag('CVE-E-NOPE'));
});

test('the report hides the home folder, paths under it and the user name', () => {
  const s = mask('CLI at /Users/ayse/Developer/my-studio/node_modules/x · $HOME/stuff/y and user Ayse said hi', { home: '/Users/ayse', user: 'ayse' });
  assert.doesNotMatch(s, /ayse|Developer|my-studio|stuff/i);
  assert.match(s, /<path>/);
  assert.equal(mask('no paths here', { home: '/Users/ayse', user: 'ayse' }), 'no paths here');
  const o = { home: '/Users/al', user: 'al' };
  for (const leak of ['at ~/My Brand/x.mp4 now', 'cache /var/folders/ab/T/hf-501', 'disk /Volumes/Work/Kafe Brand/a', 'other /Users/bob/x', 'win C:\\Users\\jdoe\\Kafe\\a', 'mail ayse@example.com', '"/home/ayse/My Brand"'])
    assert.doesNotMatch(mask(leak, o), /Brand|Kafe|bob|jdoe|ayse|folders/, leak);
  assert.equal(mask('al said: also fine', o), '<user> said: also fine');
});

test('a failing HyperFrames Chrome check carries CVE-E-CHROME', () => {
  const [c] = normalizeHf({ checks: [{ name: 'Chrome', ok: false }] });
  assert.equal(c.code, 'CVE-E-CHROME');
});
