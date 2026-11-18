#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { parseCliArgs, writeFileSafe } from './lib/shared.mjs';

const SR = 44100;

export const SOUND_STYLES = {
  'nylon-guitar': {
    bpm: 84,
    notes: [43, 47, 50, 54, 55, 59, 62, 66],
    chords: [
      [55, 59, 62, 66],
      [52, 55, 59, 62],
      [48, 52, 55, 59],
      [50, 54, 57, 59]
    ],
    kind: 'karplus',
    bright: 0.42
  },
  'electric-piano': {
    bpm: 90,
    notes: [48, 52, 55, 59, 60, 64, 67, 71],
    chords: [
      [48, 52, 55, 59],
      [45, 48, 52, 55],
      [41, 45, 48, 52],
      [43, 47, 50, 53]
    ],
    kind: 'epiano',
    bright: 0.55
  },
  'marimba-pluck': {
    bpm: 96,
    notes: [50, 54, 57, 61, 62, 66, 69, 73],
    chords: [
      [50, 54, 57, 61],
      [47, 50, 54, 57],
      [43, 47, 50, 54],
      [45, 49, 52, 57]
    ],
    kind: 'marimba',
    bright: 0.6
  },
  'oud-hicaz': {
    bpm: 84,
    notes: [45, 46, 49, 50, 52, 53, 55, 57],
    chords: [
      [45, 52, 57, 61],
      [46, 53, 58, 62],
      [43, 50, 55, 58],
      [45, 52, 57, 61]
    ],
    kind: 'karplus',
    bright: 0.65
  }
};

function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function seededRand(seedObj) {
  seedObj.v = (seedObj.v * 1664525 + 1013904223) >>> 0;
  return seedObj.v / 4294967296;
}

function mixMono(left, right, startSec, samples, gain = 1, pan = 0) {
  const startIdx = Math.max(0, Math.round(startSec * SR));
  const panL = gain * Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = gain * Math.sin(((pan + 1) * Math.PI) / 4);
  const len = Math.min(samples.length, left.length - startIdx);
  for (let i = 0; i < len; i += 1) {
    left[startIdx + i] += samples[i] * panL;
    right[startIdx + i] += samples[i] * panR;
  }
}

function synthKarplus(midi, durSec, bright = 0.5, seed = 1) {
  const n = Math.floor(durSec * SR);
  const out = new Float32Array(n);
  const period = Math.max(4, Math.round(SR / midiToHz(midi)));
  const ring = new Float32Array(period);
  const rng = { v: seed + midi * 97 };

  for (let i = 0; i < period; i += 1) {
    ring[i] = seededRand(rng) * 2 - 1;
  }
  // Smooth initial burst for warm nylon/oud tone
  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = 1; i < period; i += 1) {
      ring[i] = 0.5 * ring[i] + 0.5 * ring[i - 1];
    }
  }

  const damp = 0.5 + 0.49 * bright;
  const decay = 0.996;
  let ptr = 0;
  for (let i = 0; i < n; i += 1) {
    const curr = ring[ptr];
    const next = ring[(ptr + 1) % period];
    out[i] = curr;
    ring[ptr] = decay * (damp * curr + (1 - damp) * next);
    ptr = (ptr + 1) % period;
  }
  return out;
}

function synthEpiano(midi, durSec) {
  const n = Math.floor(durSec * SR);
  const out = new Float32Array(n);
  const hz = midiToHz(midi);
  for (let i = 0; i < n; i += 1) {
    const t = i / SR;
    const env = Math.min(1, t / 0.015) * Math.exp(-t * 2.1);
    const mod = Math.sin(2 * Math.PI * hz * 2 * t) * Math.exp(-t * 6) * 1.4;
    out[i] = env * (0.75 * Math.sin(2 * Math.PI * hz * t + mod) + 0.25 * Math.sin(2 * Math.PI * hz * 2 * t));
  }
  return out;
}

function synthMarimba(midi, durSec) {
  const n = Math.floor(durSec * SR);
  const out = new Float32Array(n);
  const hz = midiToHz(midi);
  for (let i = 0; i < n; i += 1) {
    const t = i / SR;
    const env = Math.min(1, t / 0.004) * Math.exp(-t * 5.2);
    out[i] = env * (0.8 * Math.sin(2 * Math.PI * hz * t) + 0.2 * Math.sin(2 * Math.PI * hz * 4 * t) * Math.exp(-t * 14));
  }
  return out;
}

function synthPad(midi, durSec) {
  const n = Math.floor(durSec * SR);
  const out = new Float32Array(n);
  const hz = midiToHz(midi);
  for (let i = 0; i < n; i += 1) {
    const t = i / SR;
    const atk = Math.min(1, t / 0.45);
    const rel = Math.min(1, (durSec - t) / 0.45);
    const env = Math.max(0, atk * rel);
    out[i] =
      env *
      0.5 *
      (Math.sin(2 * Math.PI * hz * 0.998 * t) + Math.sin(2 * Math.PI * hz * 1.002 * t));
  }
  return out;
}

function synthFeltKick() {
  const n = Math.floor(0.24 * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const t = i / SR;
    const f = 54 + 65 * Math.exp(-t * 36);
    out[i] = Math.exp(-t * 18) * Math.sin(2 * Math.PI * f * t);
  }
  return out;
}

function synthFoley(kind) {
  if (kind === 'click') {
    const n = Math.floor(0.06 * SR);
    const out = new Float32Array(n);
    const rng = { v: 1337 };
    for (let i = 0; i < n; i += 1) {
      const t = i / SR;
      const burst = (seededRand(rng) * 2 - 1) * Math.exp(-t * 140) * 0.4;
      const body = Math.sin(2 * Math.PI * 920 * t) * Math.exp(-t * 110) * 0.6;
      out[i] = burst + body;
    }
    return out;
  }
  if (kind === 'chime') {
    const n = Math.floor(0.55 * SR);
    const out = new Float32Array(n);
    const f = midiToHz(79);
    for (let i = 0; i < n; i += 1) {
      const t = i / SR;
      const env = Math.exp(-t * 7.5);
      out[i] =
        env *
        (0.55 * Math.sin(2 * Math.PI * f * t) +
          0.25 * Math.sin(2 * Math.PI * f * 2 * t) +
          0.15 * Math.sin(2 * Math.PI * f * 2.76 * t));
    }
    return out;
  }
  if (kind === 'swish') {
    const n = Math.floor(0.26 * SR);
    const out = new Float32Array(n);
    const rng = { v: 9001 };
    let lp = 0;
    for (let i = 0; i < n; i += 1) {
      const t = i / SR;
      const env = Math.pow(Math.sin((Math.PI * t) / 0.26), 2);
      const raw = seededRand(rng) * 2 - 1;
      lp = 0.72 * lp + 0.28 * raw;
      out[i] = lp * env * 0.45;
    }
    return out;
  }
  if (kind === 'stamp') {
    const n = Math.floor(0.32 * SR);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i += 1) {
      const t = i / SR;
      const f = 58 + 80 * Math.exp(-t * 32);
      out[i] = Math.exp(-t * 14) * Math.sin(2 * Math.PI * f * t) * 0.8;
    }
    return out;
  }
  // tick
  const n = Math.floor(0.045 * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const t = i / SR;
    out[i] = Math.exp(-t * 60) * Math.sin(2 * Math.PI * 1240 * t) * 0.5;
  }
  return out;
}

/**
 * Apply a 4-tap Schroeder stereo room reverb so music and foley sit in one physical space.
 */
function applyRoomReverb(left, right, wet = 0.16) {
  const delaysL = [0.0297, 0.0371, 0.0411, 0.0437].map((d) => Math.round(d * SR));
  const delaysR = [0.0313, 0.0353, 0.0427, 0.0451].map((d) => Math.round(d * SR));
  const outL = new Float32Array(left);
  const outR = new Float32Array(right);

  for (const d of delaysL) {
    for (let i = d; i < left.length; i += 1) {
      outL[i] += left[i - d] * wet * 0.42;
    }
  }
  for (const d of delaysR) {
    for (let i = d; i < right.length; i += 1) {
      outR[i] += right[i - d] * wet * 0.42;
    }
  }
  return { left: outL, right: outR };
}

/**
 * Parse scene start, cursor click, and duration cues directly from a composition HTML file.
 */
export function extractCompositionCues(htmlPath) {
  const html = fs.readFileSync(path.resolve(htmlPath), 'utf8');
  const durMatch = /data-duration\s*=\s*["']([0-9.]+)["']/i.exec(html);
  const duration = durMatch ? Number(durMatch[1]) : 12;

  const events = [];
  const startRe = /data-scene\s*=\s*["']([^"']+)["'][^>]*data-start\s*=\s*["']([0-9.]+)["']/gi;
  let m;
  while ((m = startRe.exec(html)) !== null) {
    const t = Number(m[2]);
    if (t === 0) events.push({ t: 0.033, kind: 'tick', label: `hook:${m[1]}` });
    else events.push({ t: t + 0.033, kind: 'swish', label: `cut:${m[1]}` });
  }

  const cursorRe = /data-cursor-time\s*=\s*["']([0-9.]+)["']/gi;
  while ((m = cursorRe.exec(html)) !== null) {
    events.push({ t: Number(m[1]) + 0.033, kind: 'click', label: 'cursor-click' });
  }

  // Finale chime & stamp near last scene
  events.push({ t: Math.max(0.2, duration - 2.6), kind: 'stamp', label: 'finale-cta' });
  events.push({ t: Math.max(0.2, duration - 2.55), kind: 'chime', label: 'finale-chime' });

  return { duration, events };
}

function writeStereoWav(outPath, left, right) {
  const numFrames = left.length;
  const dataBytes = numFrames * 4;
  const buf = Buffer.alloc(44 + dataBytes);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // Stereo
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < numFrames; i += 1) {
    const sL = Math.tanh(left[i] * 0.72);
    const sR = Math.tanh(right[i] * 0.72);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(sL * 32767))), 44 + i * 4);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(sR * 32767))), 44 + i * 4 + 2);
  }

  writeFileSafe(outPath, buf);
}

/**
 * Generate a beat-locked procedural soundtrack + room-reverb foley WAV and 5-timestamp risk report.
 */
export function generateSoundtrack(options = {}) {
  const styleKey = options.style && SOUND_STYLES[options.style] ? options.style : 'nylon-guitar';
  const style = SOUND_STYLES[styleKey];

  let duration = Number(options.duration || 12);
  let events = Array.isArray(options.events) ? options.events : [];

  if (options.htmlPath && fs.existsSync(path.resolve(options.htmlPath))) {
    const cues = extractCompositionCues(options.htmlPath);
    if (!options.duration) duration = cues.duration;
    if (events.length === 0) events = cues.events;
  }

  const totalSamples = Math.max(SR, Math.round(duration * SR));
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  const beatSec = 60 / style.bpm;
  const totalBeats = Math.ceil(duration / beatSec);
  const kick = synthFeltKick();

  for (let b = 0; b < totalBeats; b += 1) {
    const t = b * beatSec;
    const chord = style.chords[Math.floor(b / 4) % style.chords.length];

    // Warm chord pad every 4 beats
    if (b % 4 === 0) {
      const padDur = Math.min(beatSec * 4.1, duration - t);
      if (padDur > 0.2) {
        for (const note of chord) {
          mixMono(left, right, t, synthPad(note, padDur), 0.14, 0);
        }
      }
    }

    // Sub kick on beats 0 and 2 of each bar
    if (b % 2 === 0) {
      mixMono(left, right, t, kick, 0.34, 0);
    }

    // Two eighth-note arpeggio plucks per beat
    for (let sub = 0; sub < 2; sub += 1) {
      const noteTime = t + sub * (beatSec / 2);
      if (noteTime >= duration - 0.15) continue;
      const midi = chord[(b * 2 + sub) % chord.length];
      let voice;
      if (style.kind === 'karplus') voice = synthKarplus(midi, 0.85, style.bright, b * 17 + sub);
      else if (style.kind === 'epiano') voice = synthEpiano(midi, 0.9);
      else voice = synthMarimba(midi, 0.7);
      const pan = sub === 0 ? -0.25 : 0.25;
      mixMono(left, right, noteTime, voice, 0.22, pan);
    }
  }

  // Layer event-driven diegetic foley (+1 frame offset handled in cues)
  const cachedFoley = {};
  for (const ev of events) {
    if (ev.t < 0 || ev.t >= duration) continue;
    if (!cachedFoley[ev.kind]) cachedFoley[ev.kind] = synthFoley(ev.kind);
    mixMono(left, right, ev.t, cachedFoley[ev.kind], 0.42, ev.pan || 0);
  }

  // Pass through one shared stereo room reverb + gentle 0.5s tail fade-out
  const reverbed = applyRoomReverb(left, right, 0.16);
  const fadeSamples = Math.min(Math.round(0.45 * SR), totalSamples);
  for (let i = 0; i < fadeSamples; i += 1) {
    const idx = totalSamples - fadeSamples + i;
    const g = 1 - i / fadeSamples;
    reverbed.left[idx] *= g;
    reverbed.right[idx] *= g;
  }

  const outWavPath = path.resolve(options.output || './soundtrack.wav');
  writeStereoWav(outWavPath, reverbed.left, reverbed.right);

  // Compute top 5 risk timestamps (0.5s windows with highest energy/SFX density for human headphone spot-check)
  const winSize = Math.round(0.5 * SR);
  const windows = [];
  for (let start = 0; start < totalSamples; start += winSize) {
    let peak = 0;
    const end = Math.min(totalSamples, start + winSize);
    for (let i = start; i < end; i += 1) {
      const abs = Math.max(Math.abs(reverbed.left[i]), Math.abs(reverbed.right[i]));
      if (abs > peak) peak = abs;
    }
    const peakDb = peak > 0 ? Number((20 * Math.log10(peak)).toFixed(2)) : -60;
    windows.push({
      time: Number((start / SR).toFixed(2)),
      peakDbfs: peakDb
    });
  }

  const riskTimestamps = windows
    .sort((a, b) => b.peakDbfs - a.peakDbfs)
    .slice(0, 5)
    .sort((a, b) => a.time - b.time);

  const report = {
    style: styleKey,
    bpm: style.bpm,
    duration,
    sampleRate: SR,
    eventsLayered: events.length,
    outputWav: outWavPath,
    riskTimestamps
  };

  if (options.reportPath) {
    writeFileSafe(options.reportPath, JSON.stringify(report, null, 2) + '\n');
  }

  return report;
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('sound-pass.mjs')
) {
  const { flags } = parseCliArgs(process.argv.slice(2));
  if (flags.help) {
    console.log(
      `Usage: node ./scripts/sound-pass.mjs [--style ${Object.keys(SOUND_STYLES).join('|')}] [--html ./index.html] [--duration 12] [--output ./soundtrack.wav] [--report ./sound-report.json] [--json]`
    );
    process.exit(0);
  }

  try {
    const res = generateSoundtrack({
      style: flags.style || 'nylon-guitar',
      htmlPath: flags.html,
      duration: flags.duration ? Number(flags.duration) : undefined,
      output: flags.output || './soundtrack.wav',
      reportPath: flags.report || './sound-report.json'
    });

    if (flags.json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(
        `Generated ${res.style} soundtrack (${res.bpm} BPM, ${res.duration}s, ${res.eventsLayered} foley cues) -> ${res.outputWav}`
      );
      console.log(
        `Top 5 Risk Timestamps to spot-check: ${res.riskTimestamps.map((r) => `${r.time}s (${r.peakDbfs} dBFS)`).join(', ')}`
      );
    }
  } catch (err) {
    console.error(`sound-pass error: ${err.message}`);
    process.exit(1);
  }
}
