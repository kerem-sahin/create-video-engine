#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { parseCliArgs, writeFileSafe } from './lib/shared.mjs';

/**
 * Generate a mock rhythmic beat profile without requiring an audio file.
 */
export function generateMockBeats(options = {}) {
  const duration = Number(options.duration || 12);
  const bpm = Number(options.bpm || 120);
  const interval = Number((60 / bpm).toFixed(3));
  const beats = [];
  for (let t = 0; t < duration; t += interval) {
    beats.push(Number(t.toFixed(3)));
  }
  return {
    mode: 'mock',
    source: 'synthetic-beat-grid',
    duration,
    estimatedBpm: bpm,
    beatInterval: interval,
    beatCount: beats.length,
    beats,
    silences: []
  };
}

/**
 * Analyze an audio or video file with FFmpeg to extract beats, BPM, and silence segments.
 */
export function analyzeAudio(audioPath, options = {}) {
  const absPath = path.resolve(audioPath);
  if (!fs.existsSync(absPath)) {
    throw new Error(`Audio/video file not found: ${absPath}`);
  }

  const noise = options.noise || '-30dB';
  const minSilence = Number(options.minSilence || 0.25);
  const minBeatGap = Number(options.minBeatGap || 0.35);

  const probeRaw = execFileSync(
    'ffprobe',
    ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', absPath],
    { encoding: 'utf8' }
  );
  const probe = JSON.parse(probeRaw);
  const audioStream = (probe.streams || []).find((s) => s.codec_type === 'audio');
  if (!audioStream) {
    throw new Error(`No audio stream found in: ${absPath}`);
  }

  const duration = Number(probe.format?.duration || audioStream.duration || 0);

  const res = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-i',
      absPath,
      '-af',
      `silencedetect=noise=${noise}:d=${minSilence},astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.Peak_level`,
      '-f',
      'null',
      '-'
    ],
    { encoding: 'utf8' }
  );
  const log = `${res.stdout || ''}\n${res.stderr || ''}`;

  // Parse silence ranges
  const silences = [];
  const silenceRe = /silence_start:\s*([0-9.]+)[\s\S]*?silence_end:\s*([0-9.]+)/g;
  let sm;
  while ((sm = silenceRe.exec(log)) !== null) {
    silences.push({
      start: Number(Number(sm[1]).toFixed(3)),
      end: Number(Number(sm[2]).toFixed(3))
    });
  }
  const openStartMatch = /silence_start:\s*([0-9.]+)(?![\s\S]*silence_end)/g.exec(log);
  if (openStartMatch && duration > 0) {
    const startVal = Number(Number(openStartMatch[1]).toFixed(3));
    if (duration - startVal >= minSilence) {
      silences.push({ start: startVal, end: Number(duration.toFixed(3)) });
    }
  }

  // Parse per-frame peak energy levels
  const frames = [];
  const lines = log.split('\n');
  let pendingTime = null;
  for (const line of lines) {
    const tMatch = /pts_time:([0-9.]+)/.exec(line);
    if (tMatch) {
      pendingTime = Number(tMatch[1]);
      continue;
    }
    const dbMatch = /lavfi\.astats\.Overall\.Peak_level=([-0-9.inf]+)/i.exec(line);
    if (dbMatch && pendingTime !== null) {
      const db = Number(dbMatch[1]);
      if (Number.isFinite(db)) {
        frames.push({ time: pendingTime, db });
      }
      pendingTime = null;
    }
  }

  // Pick local energy peaks above adaptive threshold
  const sortedDbs = frames.map((f) => f.db).sort((a, b) => a - b);
  const maxDb = sortedDbs.length ? sortedDbs[sortedDbs.length - 1] : -10;
  const medianDb = sortedDbs.length ? sortedDbs[Math.floor(sortedDbs.length * 0.5)] : -30;
  const peakThreshold = Math.max(-28, Math.min(maxDb - 4, (maxDb + medianDb) / 2));

  const beats = [];
  for (let i = 0; i < frames.length; i += 1) {
    const curr = frames[i];
    if (curr.db < peakThreshold) continue;
    const prevDb = i > 0 ? frames[i - 1].db : -99;
    const nextDb = i < frames.length - 1 ? frames[i + 1].db : -99;
    if (curr.db >= prevDb && curr.db >= nextDb) {
      if (beats.length === 0 || curr.time - beats[beats.length - 1] >= minBeatGap) {
        beats.push(Number(curr.time.toFixed(3)));
      }
    }
  }

  // Estimate BPM from median inter-beat interval
  let estimatedBpm = 120;
  let beatInterval = 0.5;
  if (beats.length >= 2) {
    const diffs = [];
    for (let i = 1; i < beats.length; i += 1) {
      const d = beats[i] - beats[i - 1];
      if (d >= 0.25 && d <= 2.0) diffs.push(d);
    }
    if (diffs.length > 0) {
      diffs.sort((a, b) => a - b);
      beatInterval = Number(diffs[Math.floor(diffs.length / 2)].toFixed(3));
      let bpm = Math.round(60 / beatInterval);
      while (bpm < 70) bpm *= 2;
      while (bpm > 175) bpm = Math.round(bpm / 2);
      estimatedBpm = bpm;
    }
  }

  return {
    mode: 'ffmpeg',
    source: absPath,
    duration: Number(duration.toFixed(3)),
    estimatedBpm,
    beatInterval,
    beatCount: beats.length,
    beats,
    silences
  };
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('analyze-audio.mjs')
) {
  const { flags, positionals } = parseCliArgs(process.argv.slice(2));
  if (flags.help) {
    console.log(
      'Usage: node ./scripts/analyze-audio.mjs (--audio <file.wav|mp3|mp4> | --mock) [--output ./beats.json] [--noise -30dB] [--min-silence 0.25] [--json]'
    );
    process.exit(0);
  }

  try {
    const audioPath = flags.audio || positionals[0];
    if (!flags.mock && !audioPath) {
      throw new Error('Provide --audio <path> or --mock');
    }
    const result = flags.mock
      ? generateMockBeats({ duration: flags.duration, bpm: flags.bpm })
      : analyzeAudio(audioPath, {
          noise: flags.noise,
          minSilence: flags['min-silence'],
          minBeatGap: flags['min-beat-gap']
        });

    if (flags.output) {
      writeFileSafe(flags.output, JSON.stringify(result, null, 2) + '\n');
    }

    if (flags.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(
        `Analyzed audio (${result.duration}s): ~${result.estimatedBpm} BPM | ${result.beatCount} beats | ${result.silences.length} silence gaps`
      );
      if (flags.output) console.log(`Saved beats -> ${path.resolve(flags.output)}`);
    }
  } catch (err) {
    console.error(`analyze-audio error: ${err.message}`);
    process.exit(1);
  }
}
