import { HF_CHECK_TIMEOUT_MS, SAFE_REF_W, SAFE_REF_H, SAFE_TOP_PX, SAFE_BOTTOM_PX, SAFE_RIGHT_PX } from './thresholds.mjs';
import { HYPERFRAMES_VERSION } from '../lib/constants.mjs';
import { findHyperframesBin, readHyperframesVersion, readRoot } from './project.mjs';
import { run, text, toolEnv } from './util.mjs';

function parseJson(s) {
  try { return JSON.parse(s); } catch { /* fall through */ }
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a >= 0 && b > a) {
    try { return JSON.parse(s.slice(a, b + 1)); } catch { /* ignore */ }
  }
  return null;
}

async function binVersion(bin, cwd) {
  const r = await run(bin, ['--version'], { cwd, env: toolEnv({ HYPERFRAMES_TELEMETRY: '0', DO_NOT_TRACK: '1' }), timeoutMs: 15000 });
  const m = /\b(\d+\.\d+\.\d+(?:[-+][\w.]+)?)\b/.exec(text(r.stdout));
  return m ? m[1] : null;
}

/**
 * Text inside the 9:16 bands that `make` keeps clear (top 270, bottom 420, right 130 px of 1080 x 1920).
 * HyperFrames' own social safe areas are stricter on every edge we use, so each element crossing ours
 * is among its `outside_safe_zone` warnings; this keeps those that cross our numbers, one per element.
 * HyperFrames keeps one warning per element with the position of its first sample, so an element that
 * moves is judged where it was first seen (the message names every sample time to look at).
 * Not 9:16, or no size on the root: an empty list (there is no band to check).
 */
export function safeZoneFindings(j, canvas) {
  const w = canvas?.width;
  const h = canvas?.height;
  if (!(w > 0 && h > 0) || Math.abs(w / h - 9 / 16) >= 0.01) return [];
  const top = SAFE_TOP_PX / SAFE_REF_H * h;
  const bottom = h - SAFE_BOTTOM_PX / SAFE_REF_H * h;
  const right = w - SAFE_RIGHT_PX / SAFE_REF_W * w;
  const seen = new Map();
  for (const sec of Object.values(j ?? {})) {
    if (!sec || typeof sec !== 'object' || !Array.isArray(sec.findings)) continue;
    for (const f of sec.findings) {
      if (f?.code !== 'outside_safe_zone' || !f.rect || !String(f.text ?? '').trim()) continue;
      const r = f.rect;
      const over = [];
      if (r.top < top) over.push(`top band by ${Math.round(top - r.top)} px`);
      if (r.bottom > bottom) over.push(`bottom band by ${Math.round(r.bottom - bottom)} px`);
      if (r.right > right) over.push(`right band by ${Math.round(r.right - right)} px`);
      if (!over.length) continue;
      const key = f.selector ?? f.text;
      if (seen.has(key)) continue;
      const times = Array.isArray(f.times) && f.times.length > 1 ? f.times : null;
      seen.set(key, {
        code: 'safe_zone', time: f.time ?? null, selector: f.selector ?? null, text: String(f.text).slice(0, 48),
        message: `"${String(f.text).slice(0, 48)}" is in the ${over.join(', ')}${times ? ` (position at ${f.time}s; also seen at ${times.filter((t) => t !== f.time).join(', ')}s: check those with snapshot)` : ''}`,
      });
    }
  }
  return [...seen.values()];
}

/** HyperFrames cuts its layout list at a maximum and drops safe-zone warnings first: then our check saw only part. */
export function safeZoneTruncated(j) {
  for (const [name, sec] of Object.entries(j ?? {})) {
    if (sec && typeof sec === 'object' && sec.truncated === true) {
      return `hyperframes listed only part of its ${name} findings${Number.isFinite(sec.totalIssueCount) ? ` (of ${sec.totalIssueCount})` : ''}; safe-zone warnings are dropped first, so SAFE ZONE was not fully measured: fix the other layout findings and run verify again`;
    }
  }
  return null;
}

/** Layer 1: `hyperframes check --json` with the studio's local binary. */
export async function runHfCheck(project, { disabled = false, reason: skipReason = 'skipped by request (--no-hf-check)' } = {}) {
  if (disabled) {
    return { layer: { status: 'skipped', reason: skipReason, summary: {}, findings: [] }, byRequest: true, version: null };
  }
  const bin = findHyperframesBin(project);
  if (!bin) {
    return {
      layer: { status: 'skipped', reason: 'local hyperframes binary not found (looked for node_modules/.bin/hyperframes in the project and its parents)', summary: {}, findings: [] },
      byRequest: false, version: null,
    };
  }
  const installed = readHyperframesVersion(project) ?? await binVersion(bin, project);
  const notes = [];
  if (installed && installed !== HYPERFRAMES_VERSION) {
    notes.push({ level: 'warn', message: `hyperframes ${installed} is installed but this engine was validated against ${HYPERFRAMES_VERSION}` });
  } else if (!installed) {
    notes.push({ level: 'warn', message: `could not read the installed hyperframes version (expected ${HYPERFRAMES_VERSION})` });
  }
  const r = await run(bin, ['check', '--json'], {
    cwd: project,
    env: toolEnv({ HYPERFRAMES_TELEMETRY: '0', DO_NOT_TRACK: '1' }),
    timeoutMs: HF_CHECK_TIMEOUT_MS,
  });
  const fail = (reason, v = null) => ({ layer: { status: 'error', reason, summary: {}, findings: [] }, byRequest: false, version: v ?? installed ?? null, notes });
  if (r.timedOut) return fail('hyperframes check timed out');
  if (r.error) return fail(`could not start hyperframes: ${r.error}`);
  const j = parseJson(text(r.stdout));
  if (!j || typeof j !== 'object') {
    return fail(`hyperframes check printed no JSON (exit ${r.code}): ${text(r.stderr).trim().split('\n').pop() ?? ''}`.trim());
  }

  if (j.ok === false && j.error && typeof j.error === 'object') {
    return fail(`hyperframes check failed to run: ${j.error.code ?? 'error'}: ${j.error.message ?? 'no message'}`, j._meta?.version);
  }

  const summary = {};
  const findings = [];
  let totalErrors = 0;
  for (const [name, sec] of Object.entries(j)) {
    if (!sec || typeof sec !== 'object' || typeof sec.errorCount !== 'number') continue;
    summary[name] = { ok: sec.errorCount === 0 && sec.ok !== false, errors: sec.errorCount, warnings: sec.warningCount ?? 0 };
    totalErrors += sec.errorCount;
    for (const f of sec.findings ?? []) {
      if (f.severity !== 'error') continue;
      findings.push({
        section: name, code: f.code, time: f.time ?? null, selector: f.selector ?? null,
        message: f.message, sourceFile: f.sourceFile ?? null,
      });
    }
  }
  const version = installed ?? j._meta?.version ?? null;
  const warnings = Object.values(summary).reduce((n, s) => n + s.warnings, 0);

  let status;
  let reason = '';
  if (j.browserSkipped === true) {
    status = 'error';
    reason = 'hyperframes skipped its browser checks (layout, contrast, ...); nothing was measured there';
  } else if (j.ok === true && totalErrors === 0 && (!('lint' in summary) || !('runtime' in summary))) {
    return fail('hyperframes check returned no sections', version);
  } else if (j.ok === true && totalErrors === 0) {
    status = 'pass';
    reason = `${warnings} warning(s)`;
  } else {
    status = 'fail';
    reason = totalErrors > 0
      ? `${totalErrors} error(s) in: ${Object.entries(summary).filter(([, s]) => s.errors > 0).map(([n, s]) => `${n} ${s.errors}`).join(', ')}`
      : 'hyperframes reported ok=false without listing errors';
  }
  const root = readRoot(project);
  const canvas = root.found ? { width: root.width, height: root.height } : null;
  const safeZone = safeZoneFindings(j, canvas);
  const cut = canvas && Math.abs(canvas.width / canvas.height - 9 / 16) < 0.01 ? safeZoneTruncated(j) : null;
  if (cut) notes.push({ level: 'warn', message: cut });
  return { layer: { status, reason, summary, findings, safeZone }, byRequest: false, version, notes };
}
