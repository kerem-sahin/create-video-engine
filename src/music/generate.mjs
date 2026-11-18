import { writeFileSync } from 'node:fs';
import { measureLufs } from './audio.mjs';

const SR = 44100;
const TARGET_LUFS = -16;

function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function prng(seed) { let a = seed; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

const MAJOR = [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]]; // I vi IV V
const MINOR = [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]]; // i VI III VII
const has = (words, list) => words.some((w) => list.some((x) => w.startsWith(x)));

// Mood words pick mode and tempo; unknown words fall back to a calm major bed.
export function planMusic(mood, duration, bpmOverride) {
  const words = mood.toLowerCase().split(/[^a-z0-9ğüşöçıİ]+/).filter(Boolean);
  const rng = prng(hash(`${mood.toLowerCase()}|${duration}`));
  const minor = has(words, ['serious', 'dark', 'sad', 'tense', 'dramatic', 'melanchol', 'moody', 'somber']);
  const energetic = has(words, ['energ', 'upbeat', 'fast', 'dynamic', 'driv', 'lively', 'bright', 'happy']);
  const lo = energetic ? 100 : minor ? 80 : 70;
  const hi = energetic ? 118 : minor ? 95 : 85;
  const bpm = bpmOverride ?? Math.round(lo + rng() * (hi - lo));
  const root = [48, 50, 53, 55, 57][Math.floor(rng() * 5)];
  return { bpm, root, minor, rng };
}

export async function generateWav(file, { mood, duration, bpm: bpmOverride }) {
  const { bpm, root, minor, rng } = planMusic(mood, duration, bpmOverride);
  const N = Math.round(duration * SR);
  const L = new Float32Array(N);
  const R = new Float32Array(N);
  const beat = 60 / bpm;
  const barLen = beat * 4;
  const prog = minor ? MINOR : MAJOR;
  const TAU = 2 * Math.PI;
  const detune = 2 ** (4 / 1200);
  const ATT = Math.min(0.9, barLen * 0.4);
  const REL = 1.2;

  const bars = Math.ceil(duration / barLen);
  for (let b = 0; b < bars; b++) {
    const chord = prog[b % 4];
    const t0 = b * barLen;
    const i0 = Math.floor(t0 * SR);
    const i1 = Math.min(N, Math.floor((t0 + barLen + REL) * SR));
    // soft pad: three chord tones plus a quiet bass, left/right voices detuned against each other
    const voices = [...chord.map((c) => [root + 12 + c, 0.16]), [root - 12 + chord[0], 0.2]];
    for (let i = i0; i < i1; i++) {
      const t = i / SR - t0;
      const a = t < ATT ? Math.sin((t / ATT) * Math.PI / 2) ** 2 : 1;
      const r = t > barLen ? Math.max(0, 1 - (t - barLen) / REL) ** 2 : 1;
      const env = a * r;
      let l = 0; let rr = 0;
      for (const [m, g] of voices) {
        const f = hz(m);
        const pl = TAU * f / detune * (i / SR);
        const pr = TAU * f * detune * (i / SR);
        l += g * (Math.sin(pl) + 0.2 * Math.sin(2 * pl));
        rr += g * (Math.sin(pr) + 0.2 * Math.sin(2 * pr));
      }
      L[i] += l * env;
      R[i] += rr * env;
    }
    // sparse pluck: beats 1 and 3 almost always, 2 and 4 now and then
    for (let k = 0; k < 4; k++) {
      if (rng() > (k % 2 === 0 ? 0.9 : 0.3)) continue;
      const m = root + 24 + chord[Math.floor(rng() * 3)];
      const pan = 0.3 + rng() * 0.4;
      const s0 = Math.floor((t0 + k * beat) * SR);
      const len = Math.min(N - s0, Math.floor(0.9 * SR));
      const f = hz(m);
      for (let j = 0; j < len; j++) {
        const t = j / SR;
        const env = Math.min(1, t / 0.008) * Math.exp(-t * 5.5);
        const v = 0.11 * env * (Math.sin(TAU * f * t) + 0.25 * Math.sin(TAU * 2 * f * t));
        L[s0 + j] += v * (1 - pan);
        R[s0 + j] += v * pan;
      }
    }
  }

  // light one-pole low-pass (about 2.5 kHz) so it is never harsh
  const a = 1 - Math.exp(-TAU * 2500 / SR);
  for (const ch of [L, R]) { let y = 0; for (let i = 0; i < N; i++) { y += a * (ch[i] - y); ch[i] = y; } }

  const write = (gain) => {
    const buf = Buffer.alloc(44 + N * 4);
    buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8);
    buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
    buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
    buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
    const q = (x) => Math.max(-32768, Math.min(32767, Math.round(x * gain * 32767)));
    for (let i = 0; i < N; i++) { buf.writeInt16LE(q(L[i]), 44 + i * 4); buf.writeInt16LE(q(R[i]), 46 + i * 4); }
    writeFileSync(file, buf);
  };
  let peak = 1e-9;
  for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  write(0.1 / peak); // provisional level, measured once, then corrected once
  const lufs = await measureLufs(file);
  let gain = lufs === null ? 0.5 / peak : (0.1 / peak) * 10 ** ((TARGET_LUFS - lufs) / 20);
  gain = Math.min(gain, 0.89 / peak);
  write(gain);
  return { bpm, key: root % 12, minor };
}
