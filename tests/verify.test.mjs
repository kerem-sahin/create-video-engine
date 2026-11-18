import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runVerify } from '../src/verify/index.mjs';
import { haveFfmpeg, makeClip, makeProject, tmp, verifyJson } from './helpers.mjs';

const opts = { skip: !haveFfmpeg && 'ffmpeg not installed' };
const root = tmp();
const check = (rep, id) => rep.layers.mp4.checks.find((c) => c.id === id);
let n = 0;
const proj = (o) => { const d = join(root, `p${n++}`); makeProject(d, o); return d; };
const clip = (o) => { const f = join(root, `c${n++}.mp4`); makeClip(f, o); return f; };

test('usage errors exit 64', opts, async () => {
  assert.equal(await runVerify([]), 64);
  assert.equal(await runVerify([root, '--bogus']), 64);
  assert.equal(await runVerify([join(root, 'nope')]), 64);
});

test('good clip passes layer 2 and writes report + contact sheet', opts, async () => {
  const p = proj();
  const { code, report } = await verifyJson(runVerify, p, ['--mp4', clip(), '--no-hf-check']);
  assert.equal(code, 0, JSON.stringify(report.layers.mp4, null, 1));
  assert.equal(report.layers.mp4.status, 'pass');
  for (const id of ['probe', 'duration', 'first-frame', 'blank-stretch', 'frozen-stretch', 'audio-present', 'contact-sheet']) {
    assert.equal(check(report, id).status, 'pass', id);
  }
  assert.ok(['pass', 'warn'].includes(check(report, 'loudness').status));
  assert.ok(existsSync(join(p, '.cve', 'verify-report.json')));
  assert.ok(existsSync(join(p, '.cve', 'contact-sheet.png')));
  assert.ok(report.skipped.some((s) => s.startsWith('hfCheck')));
});

test('black first frame fails first-frame', opts, async () => {
  const f = clip({ vf: "drawbox=x=0:y=0:w=iw:h=ih:color=black:t=fill:enable='between(t,0,0.2)'" });
  const { code, report } = await verifyJson(runVerify, proj(), ['--mp4', f, '--no-hf-check']);
  assert.equal(code, 1);
  assert.equal(check(report, 'first-frame').status, 'fail');
});

test('1 s black gap fails blank-stretch', opts, async () => {
  const f = clip({ vf: "drawbox=x=0:y=0:w=iw:h=ih:color=black:t=fill:enable='between(t,2,3)'" });
  const { code, report } = await verifyJson(runVerify, proj(), ['--mp4', f, '--no-hf-check']);
  assert.equal(code, 1);
  const c = check(report, 'blank-stretch');
  assert.equal(c.status, 'fail');
  assert.ok(Math.abs(c.at - 2) < 0.15, `at ${c.at}`);
});

test('4 s freeze mid-video fails frozen-stretch', opts, async () => {
  const f = clip({ vf: 'split[a][b];[a][b]freezeframes=first=60:last=180:replace=60', duration: 8, audio: false });
  const { code, report } = await verifyJson(runVerify, proj({ duration: 8 }), ['--mp4', f, '--no-hf-check']);
  assert.equal(code, 1);
  assert.equal(check(report, 'frozen-stretch').status, 'fail');
});

test('4 s still end card only warns', opts, async () => {
  const f = clip({ vf: 'trim=duration=2,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=4', duration: 6, audio: false });
  const { report } = await verifyJson(runVerify, proj(), ['--mp4', f, '--no-hf-check']);
  assert.equal(check(report, 'frozen-stretch').status, 'warn');
});

test('0.6 s black dip only warns', opts, async () => {
  const f = clip({ vf: "drawbox=x=0:y=0:w=iw:h=ih:color=black:t=fill:enable='between(t,2,2.6)'" });
  const { report } = await verifyJson(runVerify, proj(), ['--mp4', f, '--no-hf-check']);
  assert.equal(check(report, 'blank-stretch').status, 'warn');
});

test('duration mismatch fails duration', opts, async () => {
  const { code, report } = await verifyJson(runVerify, proj({ duration: 10 }), ['--mp4', clip(), '--no-hf-check']);
  assert.equal(code, 1);
  assert.equal(check(report, 'duration').status, 'fail');
});

test('missing audio with <audio> in html fails audio-present', opts, async () => {
  const { code, report } = await verifyJson(runVerify, proj({ audioTag: true }), ['--mp4', clip({ audio: false }), '--no-hf-check']);
  assert.equal(code, 1);
  assert.equal(check(report, 'audio-present').status, 'fail');
  assert.equal(check(report, 'loudness').status, 'skipped');
});

test('missing hyperframes binary: layer 1 skipped, exit 2, never ok', opts, async () => {
  const { code, report } = await verifyJson(runVerify, proj(), ['--mp4', clip()]);
  assert.equal(code, 2);
  assert.equal(report.layers.hfCheck.status, 'skipped');
  assert.equal(report.ok, false);
});

test('no mp4 found: mp4 layer skipped, exit 2', opts, async () => {
  const { code, report } = await verifyJson(runVerify, proj(), ['--no-hf-check']);
  assert.equal(code, 2);
  assert.equal(report.layers.mp4.status, 'skipped');
  assert.equal(report.ok, false);
});

test('newest mp4 under renders/ is picked up', opts, async () => {
  const p = proj();
  mkdirSync(join(p, 'renders'));
  makeClip(join(p, 'renders', 'a.mp4'));
  const { code, report } = await verifyJson(runVerify, p, ['--no-hf-check']);
  assert.equal(code, 0);
  assert.ok(report.mp4.endsWith('a.mp4'));
});

function fakeHf(project, json) {
  const bin = join(project, 'node_modules', '.bin');
  mkdirSync(bin, { recursive: true });
  const p = join(bin, 'hyperframes');
  writeFileSync(p, `#!/bin/sh\ncat <<'EOF'\n${JSON.stringify(json)}\nEOF\nexit 0\n`);
  chmodSync(p, 0o755);
}

test('layer 1 trusts JSON, not exit code: errors fail', opts, async () => {
  const p = proj();
  fakeHf(p, {
    ok: false, contrast: { ok: false, errorCount: 2, warningCount: 1, findings: [
      { code: 'text_contrast', severity: 'error', time: 3.5, selector: '.cap', message: 'low contrast' },
      { code: 'x', severity: 'warning', message: 'w' }] },
    lint: { ok: true, errorCount: 0, warningCount: 0, findings: [] }, _meta: { version: '0.9.67' },
  });
  const { code, report } = await verifyJson(runVerify, p, ['--mp4', clip()]);
  assert.equal(code, 1);
  assert.equal(report.layers.hfCheck.status, 'fail');
  assert.equal(report.layers.hfCheck.summary.contrast.errors, 2);
  assert.equal(report.layers.hfCheck.findings.length, 1);
  assert.equal(report.tools.hyperframes, '0.9.67');
});

test('layer 1 clean + good clip = ok', opts, async () => {
  const p = proj();
  fakeHf(p, { ok: true, lint: { ok: true, errorCount: 0, warningCount: 0, findings: [] } });
  const { code, report } = await verifyJson(runVerify, p, ['--mp4', clip()]);
  assert.equal(code, 0);
  assert.equal(report.ok, true);
});

test('layer 1 that prints no JSON is an error, not a pass', opts, async () => {
  const p = proj();
  const bin = join(p, 'node_modules', '.bin');
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, 'hyperframes'), '#!/bin/sh\necho hello\n');
  chmodSync(join(bin, 'hyperframes'), 0o755);
  const { code, report } = await verifyJson(runVerify, p, ['--mp4', clip()]);
  assert.equal(code, 2);
  assert.equal(report.layers.hfCheck.status, 'error');
});
