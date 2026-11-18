import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const CLI = new URL('../bin/cli.mjs', import.meta.url).pathname;
const cli = (...a) => spawnSync(process.execPath, [CLI, ...a], { encoding: 'utf8' });
const version = JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version;

test('--version prints package version', () => {
  const r = cli('--version');
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim(), version);
});

test('--help lists commands', () => {
  const r = cli('--help');
  assert.equal(r.status, 0);
  for (const c of ['doctor', 'init', 'verify', 'refs']) assert.match(r.stdout, new RegExp(c));
});

test('no command and unknown command exit 64', () => {
  assert.equal(cli().status, 64);
  assert.equal(cli('bogus').status, 64);
});

test('bad usage exits 64', () => {
  assert.equal(cli('init').status, 64);
  assert.equal(cli('doctor', '--nope').status, 64);
});

test('verify and refs dispatch (or report unavailable with exit 2)', () => {
  for (const c of ['verify', 'refs']) {
    const r = cli(c);
    if (r.stderr.includes('not available in this build')) assert.equal(r.status, 2);
    else assert.ok([1, 2, 64].includes(r.status), `${c} exit ${r.status}`);
  }
});
