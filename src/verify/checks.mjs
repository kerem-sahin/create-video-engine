import { join } from 'node:path';
import * as T from './thresholds.mjs';
import { makeContactSheet, run, text } from './util.mjs';

const REQUIRED = new Set(['probe', 'duration', 'first-frame', 'blank-stretch', 'frozen-stretch', 'audio-present', 'contact-sheet']);
const r2 = (n) => Math.round(n * 100) / 100;
const fmtT = (t) => `${r2(t)}s`;

/** Sample frames at SAMPLE_FPS: luma min/max/avg from signalstats. */
async function sampleFrames(mp4) {
  const r = await run('ffmpeg', [
    '-hide_banner', '-nostdin', '-v', 'error', '-i', mp4, '-an',
    '-vf', `fps=${T.SAMPLE_FPS},scale=160:-2,signalstats,metadata=print:file=-`,
    '-f', 'null', '-',
  ]);
  if (r.code !== 0 && !text(r.stdout)) return { ok: false, error: text(r.stderr).trim().split('\n').pop() };
  const frames = [];
  let cur = null;
  for (const line of text(r.stdout).split('\n')) {
    const t = /pts_time:([\d.]+)/.exec(line);
    if (t) { cur = { t: Number(t[1]) }; frames.push(cur); continue; }
    const m = /lavfi\.signalstats\.(YMIN|YMAX|YAVG)=([\d.]+)/.exec(line);
    if (m && cur) cur[m[1].toLowerCase()] = Number(m[2]);
  }
  const good = frames.filter((f) => f.ymin !== undefined && f.ymax !== undefined);
  if (!good.length) return { ok: false, error: 'signalstats produced no frames' };
  return { ok: true, frames: good };
}

const isBlank = (f) => f.ymax - f.ymin <= T.UNIFORM_LUMA_RANGE || f.ymax <= T.NEAR_BLACK_YMAX;

async function blackIntervals(mp4) {
  const r = await run('ffmpeg', [
    '-hide_banner', '-nostdin', '-i', mp4, '-an',
    '-vf', `blackdetect=d=${T.BLANK_MIN_SECONDS}:pix_th=${T.BLACKDETECT_PIX_TH}:pic_th=${T.BLACKDETECT_PIC_TH}`,
    '-f', 'null', '-',
  ]);
  if (r.code !== 0) return { ok: false, error: text(r.stderr).trim().split('\n').pop() };
  const out = [];
  for (const m of text(r.stderr).matchAll(/black_start:([\d.]+)\s+black_end:([\d.]+)/g)) {
    out.push({ start: Number(m[1]), end: Number(m[2]), source: 'blackdetect' });
  }
  return { ok: true, intervals: out };
}

async function freezeIntervals(mp4, duration) {
  const r = await run('ffmpeg', [
    '-hide_banner', '-nostdin', '-i', mp4, '-an',
    '-vf', `freezedetect=n=${T.FREEZE_NOISE_DB}dB:d=${T.FREEZE_WARN_SECONDS}`,
    '-f', 'null', '-',
  ]);
  if (r.code !== 0) return { ok: false, error: text(r.stderr).trim().split('\n').pop() };
  const out = [];
  let start = null;
  for (const line of text(r.stderr).split('\n')) {
    let m = /freeze_start:\s*([\d.]+)/.exec(line);
    if (m) { start = Number(m[1]); continue; }
    m = /freeze_end:\s*([\d.]+)/.exec(line);
    if (m && start !== null) { out.push({ start, end: Number(m[1]) }); start = null; }
  }
  if (start !== null) out.push({ start, end: duration });
  return { ok: true, intervals: out };
}

async function loudness(mp4) {
  const r = await run('ffmpeg', [
    '-hide_banner', '-nostdin', '-nostats', '-i', mp4, '-vn',
    '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-',
  ]);
  if (r.code !== 0) return { ok: false, error: text(r.stderr).trim().split('\n').pop() };
  const s = text(r.stderr);
  const sum = s.slice(s.lastIndexOf('Summary:'));
  const i = /\bI:\s+(-?[\d.]+|-inf)\s+LUFS/.exec(sum);
  const p = /True peak:\s*Peak:\s+(-?[\d.]+|-inf)\s+dBFS/.exec(sum);
  if (!i) return { ok: false, error: 'could not parse ebur128 summary' };
  const num = (s) => (s === '-inf' ? -Infinity : Number(s));
  return { ok: true, lufs: num(i[1]), truePeak: p ? num(p[1]) : NaN };
}

function mergeIntervals(list) {
  const s = [...list].sort((a, b) => a.start - b.start);
  const out = [];
  for (const iv of s) {
    const last = out[out.length - 1];
    if (last && iv.start <= last.end + 1e-6) last.end = Math.max(last.end, iv.end);
    else out.push({ start: iv.start, end: iv.end });
  }
  return out;
}

/** Run all layer-2 checks. Returns array of check objects. */
export async function runMp4Checks({ mp4, project, probe, root, audio, ffmpegVersion }) {
  const checks = [];
  const add = (id, status, message, extra = {}) => checks.push({ id, status, required: REQUIRED.has(id), message, ...extra });
  const dur = probe.duration;

  add('probe', 'pass',
    `${probe.width}x${probe.height} ${r2(probe.fps)}fps ${fmtT(dur)}, ${probe.hasAudio ? `audio ${probe.audioCodec}` : 'no audio'}`,
    { data: { width: probe.width, height: probe.height, fps: probe.fps, duration: dur, frames: probe.frames, hasAudio: probe.hasAudio } });

  // duration
  if (!root.found) {
    add('duration', 'error', `cannot verify duration: ${root.reason === 'no index.html in project' ? 'no root data-duration in index.html (no index.html in project)' : `no root data-duration in index.html (${root.reason})`}`);
  } else {
    const frame = 1 / root.fps;
    const diff = Math.abs(dur - root.duration);
    const expectedFrames = Math.round(root.duration * root.fps);
    const frameDiff = probe.frames === null ? null : Math.abs(probe.frames - expectedFrames);
    const data = { expected: root.duration, actual: dur, expectedFrames, actualFrames: probe.frames, fps: root.fps, fpsDeclared: root.fpsDeclared };
    if (diff > frame + 1e-3) {
      add('duration', 'fail', `video is ${fmtT(dur)} but index.html says data-duration=${root.duration}s (off by ${fmtT(diff)}, limit one frame = ${fmtT(frame)})`, { data });
    } else if (frameDiff === null) {
      add('duration', 'warn', `duration matches (${fmtT(dur)}) but the frame count could not be read`, { data });
    } else if (frameDiff > T.FRAME_COUNT_TOLERANCE) {
      add('duration', 'fail', `frame count ${probe.frames}, expected ${expectedFrames} (${root.duration}s x ${root.fps}fps)`, { data });
    } else {
      add('duration', 'pass', `${fmtT(dur)}, ${probe.frames} frames (expected ${root.duration}s, ${expectedFrames} frames)`, { data });
    }
  }

  // parallel ffmpeg passes
  const [samples, black, freeze, loud] = await Promise.all([
    sampleFrames(mp4),
    blackIntervals(mp4),
    freezeIntervals(mp4, dur),
    probe.hasAudio ? loudness(mp4) : Promise.resolve(null),
  ]);

  // first-frame
  if (!samples.ok) {
    add('first-frame', 'error', `could not decode frames: ${samples.error}`);
  } else {
    const f0 = samples.frames[0];
    const data = { ymin: f0.ymin, ymax: f0.ymax, yavg: f0.yavg };
    if (isBlank(f0)) {
      add('first-frame', 'fail', `frame 0 is blank or near-black (luma ${f0.ymin}-${f0.ymax}, avg ${r2(f0.yavg)}); platforms use it as the thumbnail`, { at: 0, data });
    } else {
      add('first-frame', 'pass', `frame 0 has content (luma ${f0.ymin}-${f0.ymax}, avg ${r2(f0.yavg)})`, { at: 0, data });
    }
  }

  // blank-stretch
  if (!samples.ok && !black.ok) {
    add('blank-stretch', 'error', `could not analyse frames: ${samples.error}`);
  } else {
    const limit = dur - T.BLANK_IGNORE_TAIL_SECONDS;
    const raw = [];
    if (samples.ok) {
      const step = 1 / T.SAMPLE_FPS;
      let run0 = null;
      const flush = (endT) => { if (run0 !== null) raw.push({ start: run0, end: endT }); run0 = null; };
      let prev = null;
      for (const f of samples.frames) {
        if (isBlank(f)) { if (run0 === null) run0 = f.t; } else flush(f.t);
        prev = f;
      }
      if (run0 !== null && prev) flush(prev.t + step);
    }
    if (black.ok) raw.push(...black.intervals);
    const found = mergeIntervals(raw)
      .map((iv) => ({ start: iv.start, end: Math.min(iv.end, limit) }))
      .filter((iv) => iv.end - iv.start >= T.BLANK_MIN_SECONDS - 0.01);
    const partial = !samples.ok || !black.ok;
    if (found.length) {
      // A short dip to an empty frame can be an intentional beat; a long one is dead air.
      const failing = found.filter((iv) => iv.end - iv.start >= T.BLANK_FAIL_SECONDS - 0.01);
      const first = failing[0] ?? found[0];
      add('blank-stretch', failing.length ? 'fail' : 'warn',
        failing.length
          ? `${failing.length} blank/near-black stretch(es) of at least ${T.BLANK_FAIL_SECONDS}s; first at ${fmtT(first.start)}-${fmtT(first.end)}`
          : `${found.length} short blank stretch(es) (${T.BLANK_MIN_SECONDS}-${T.BLANK_FAIL_SECONDS}s); first at ${fmtT(first.start)}-${fmtT(first.end)}. Fine if it is an intended beat.`,
        { at: r2(first.start), data: { stretches: found.map((s) => ({ start: r2(s.start), end: r2(s.end) })) } });
    } else if (partial) {
      add('blank-stretch', 'error', `only part of the analysis ran (${samples.ok ? black.error : samples.error}); no blank stretch seen in that part`);
    } else {
      add('blank-stretch', 'pass', `no blank stretch of ${T.BLANK_MIN_SECONDS}s or more (last ${T.BLANK_IGNORE_TAIL_SECONDS}s ignored)`);
    }
  }

  // frozen-stretch
  if (!freeze.ok) {
    add('frozen-stretch', 'error', `freezedetect failed: ${freeze.error}`);
  } else {
    const ivs = freeze.intervals.map((s) => ({ start: r2(s.start), end: r2(s.end), length: r2(s.end - s.start) }));
    // A still end card is normal; it gets a longer allowance than a freeze mid-video.
    const isEndHold = (s) => dur - s.end <= T.FREEZE_END_TOLERANCE_SECONDS;
    const limitFor = (s) => (isEndHold(s) ? T.FREEZE_END_HOLD_FAIL_SECONDS : T.FREEZE_FAIL_SECONDS);
    const failing = ivs.filter((s) => s.length >= limitFor(s));
    const warning = ivs.filter((s) => s.length < limitFor(s));
    if (failing.length) {
      add('frozen-stretch', 'fail', `frozen for ${failing[0].length}s at ${fmtT(failing[0].start)}-${fmtT(failing[0].end)} (limit ${limitFor(failing[0])}s${isEndHold(failing[0]) ? ' for an end card' : ''})`, { at: failing[0].start, data: { stretches: ivs } });
    } else if (warning.length) {
      add('frozen-stretch', 'warn', `frozen for ${warning[0].length}s at ${fmtT(warning[0].start)} (warn from ${T.FREEZE_WARN_SECONDS}s)`, { at: warning[0].start, data: { stretches: ivs } });
    } else {
      add('frozen-stretch', 'pass', `no frozen stretch of ${T.FREEZE_WARN_SECONDS}s or more`);
    }
  }

  // audio-present
  if (audio.scanned === 0) {
    add('audio-present', 'skipped', 'no html files found in the project to tell whether audio is expected');
  } else if (audio.declared) {
    if (probe.hasAudio) add('audio-present', 'pass', 'composition declares audio and the MP4 has an audio stream');
    else add('audio-present', 'fail', 'composition declares audio (<audio> or data-has-audio="true") but the MP4 has no audio stream');
  } else {
    add('audio-present', 'pass', `composition declares no audio (${audio.scanned} html file(s) scanned); MP4 ${probe.hasAudio ? 'has' : 'has no'} audio stream`);
  }

  // loudness
  const caveat = `measured with ffmpeg ${ffmpegVersion ?? 'unknown'}; ebur128 results are only comparable on ffmpeg 8.0.1`;
  if (!probe.hasAudio) {
    add('loudness', 'skipped', 'no audio stream');
  } else if (!loud.ok) {
    add('loudness', 'error', `ebur128 failed: ${loud.error}`);
  } else if (Number.isNaN(loud.lufs) || Number.isNaN(loud.truePeak)) {
    add('loudness', 'skipped', `ebur128 summary had no usable ${Number.isNaN(loud.lufs) ? 'integrated loudness' : 'true peak'} value`);
  } else {
    const fmtN = (n) => (n === -Infinity ? '-inf' : n);
    const issues = [];
    if (!(loud.lufs >= T.LOUDNESS_MIN_LUFS && loud.lufs <= T.LOUDNESS_MAX_LUFS)) {
      issues.push(`integrated ${fmtN(loud.lufs)} LUFS outside ${T.LOUDNESS_MIN_LUFS}..${T.LOUDNESS_MAX_LUFS}`);
    }
    if (loud.truePeak > T.TRUE_PEAK_MAX_DBTP) {
      issues.push(`true peak ${fmtN(loud.truePeak)} dBTP above ${T.TRUE_PEAK_MAX_DBTP}`);
    }
    const data = { lufs: loud.lufs, truePeak: loud.truePeak, ffmpeg: ffmpegVersion };
    if (issues.length) add('loudness', 'warn', `${issues.join('; ')} (${caveat})`, { data });
    else add('loudness', 'pass', `${fmtN(loud.lufs)} LUFS, true peak ${fmtN(loud.truePeak)} dBTP (${caveat})`, { data });
  }

  // contact-sheet
  let contactSheet = null;
  const sheetPath = join(project, '.cve', 'contact-sheet.png');
  const sheet = await makeContactSheet(mp4, sheetPath, dur);
  if (sheet.ok) {
    contactSheet = sheetPath;
    add('contact-sheet', 'pass', `wrote ${sheet.frames} frames (${sheet.cols}x${sheet.rows} tiles)`, { data: sheet });
  } else {
    add('contact-sheet', 'error', `could not write contact sheet: ${sheet.error}`);
  }

  return { checks, contactSheet };
}
