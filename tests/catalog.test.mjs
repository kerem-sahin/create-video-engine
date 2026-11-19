import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmp } from './helpers.mjs';
import { checkCatalog, validateCard } from '../src/catalog/validate.mjs';

const CLI = new URL('../bin/cli.mjs', import.meta.url).pathname;
const cli = (...a) => spawnSync(process.execPath, [CLI, ...a], { encoding: 'utf8' });

const good = () => ({
  id: 'demo-part', kind: 'tool', title: 'Demo', what_it_does: 'Does one thing.', when_to_use: 'When needed.',
  source: { repo: 'demo', url: 'https://example.com/demo', licence: 'MIT', how: 'copied' },
  verified_with: { hyperframes: '0.9.67', date: '2026-11-19' },
  files: ['part.txt'], example: null, requirements: ['G1'],
});

function studio(card, { kind = 'tool', id = 'demo-part', files = ['part.txt'] } = {}) {
  const root = tmp('cve-catalog-');
  for (const f of files) writeFileSync(join(root, f), 'x');
  mkdirSync(join(root, 'catalog', kind, id), { recursive: true });
  writeFileSync(join(root, 'catalog', kind, id, 'part.json'), JSON.stringify(card));
  return root;
}

test('a complete card is valid', () => {
  const root = studio(good());
  assert.deepEqual(validateCard(good(), root), []);
  assert.equal(checkCatalog(join(root, 'catalog'), root).ok, true);
});

test('a missing field is reported by name', () => {
  const c = good(); delete c.when_to_use; delete c.verified_with;
  const errs = validateCard(c, studio(good()));
  assert.ok(errs.some((e) => e.startsWith('when_to_use')));
  assert.ok(errs.some((e) => e.startsWith('verified_with')));
});

test('kind, licence and a missing file are rejected', () => {
  const root = studio(good());
  const c = good(); c.kind = 'widget'; c.source.licence = 'GPL-3.0'; c.files = ['nope.txt'];
  const errs = validateCard(c, root);
  assert.ok(errs.some((e) => e.startsWith('kind')));
  assert.ok(errs.some((e) => e.startsWith('source.licence')));
  assert.ok(errs.some((e) => /nope\.txt.*does not exist/.test(e)));
});

test('a non-commercial licence with files is invalid; link-only without files is valid', () => {
  const root = studio(good());
  for (const licence of ['PolyForm-Noncommercial', 'CC-BY-NC-4.0']) {
    const bad = good(); bad.source.licence = licence; bad.source.how = 'copied';
    const errs = validateCard(bad, root);
    assert.ok(errs.some((e) => /non-commercial/.test(e)), licence);
    const ok = good(); ok.source.licence = licence; ok.source.how = 'link-only'; ok.files = [];
    assert.deepEqual(validateCard(ok, root), [], licence);
    const mixed = good(); mixed.source.licence = licence; mixed.source.how = 'link-only';
    assert.ok(validateCard(mixed, root).length > 0, 'link-only with files');
  }
});

test('file paths must stay inside the repo', () => {
  const c = good(); c.files = ['../outside.txt'];
  assert.ok(validateCard(c, studio(good())).some((e) => /inside the repo/.test(e)));
});

test('folder must match kind and id', () => {
  const root = studio(good(), { kind: 'sound', id: 'other' });
  const r = checkCatalog(join(root, 'catalog'), root);
  assert.equal(r.ok, false);
  assert.ok(r.results[0].errors.some((e) => e.startsWith('kind')));
  assert.ok(r.results[0].errors.some((e) => e.startsWith('id')));
});

test('shipped catalog is valid and listed', () => {
  const c = cli('catalog', 'check');
  assert.equal(c.status, 0, c.stdout + c.stderr);
  const l = cli('catalog', 'list');
  assert.equal(l.status, 0);
  for (const id of ['music-scorer', 'openverse-source', 'refs-analyzer', 'mp4-checks', 'onetake-continuity']) assert.match(l.stdout, new RegExp(id));
});

test('catalog check exits 1 on invalid cards, 64 on bad usage', () => {
  const c = good(); c.source.licence = 'CC-BY-NC-4.0';
  const root = studio(c);
  const r = cli('catalog', 'check', '--dir', join(root, 'catalog'));
  assert.equal(r.status, 1);
  assert.match(r.stdout, /non-commercial/);
  assert.equal(cli('catalog').status, 64);
  assert.equal(cli('catalog', 'bogus').status, 64);
  assert.equal(cli('catalog', 'check', '--dir', join(root, 'missing')).status, 2);
});
