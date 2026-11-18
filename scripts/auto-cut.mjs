#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { parseCliArgs } from './lib/shared.mjs';

/**
 * Invert silence intervals into active speech segments `[start, end]` with optional padding.
 */
export function computeKeptSegments(silences, duration, padding = 0.08) {
  if (!silences.length) {
    return [{ start: 0, end: Number(duration.toFixed(3)) }];
  }

  const rawKept = [];
  let cursor = 0;

  for (const s of silences) {
    const cutStart = Math.min(duration, Math.max(0, s.start + padding));
    const cutEnd = Math.min(duration, Math.max(0, s.end - padding));
    if (cutEnd - cutStart < 0.15) continue;

    if (cutStart > cursor + 0.08) {
      rawKept.push({ start: Number(cursor.toFixed(3)), end: Number(cutStart.toFixed(3)) });
    }
    cursor = Math.max(cursor, cutEnd);
  }

  if (duration - cursor > 0.08) {
    rawKept.push({ start: Number(cursor.toFixed(3)), end: Number(duration.toFixed(3)) });
  }

  // Merge adjacent/overlapping segments cleanly
  const merged = [];
  for (const seg of rawKept) {
    if (merged.length > 0 && seg.start <= merged[merged.length - 1].end + 0.05) {
      merged[merged.length - 1].end = Math.max(merged[merged.length - 1].end, seg.end);
    } else {
      merged.push({ ...seg });
    }
  }

  return merged.length ? merged : [{ start: 0, end: Number(duration.toFixed(3)) }];
}

/**
 * Remove dead-air silences from a talking-head or screen-recording MP4 and optionally normalize loudness.
 */
export function autoCutVideo(options = {}) {
  const absInput = path.resolve(options.videoPath);
  if (!fs.existsSync(absInput)) {
    throw new Error(`Input video not found: ${absInput}`);
  }

  const noise = options.noise || '-30dB';
  const minSilence = Number(options.minSilence || 0.4);
  const padding = Number(options.padding ?? 0.08);
  const normalize = Boolean(options.normalize);

  const parsedInput = path.parse(absInput);
  const outputPath = path.resolve(
    options.output || path.join(parsedInput.dir, `${parsedInput.name}-cut${parsedInput.ext}`)
  );
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  const probeRaw = execFileSync(
    'ffprobe',
    ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', absInput],
    { encoding: 'utf8' }
  );
  const probe = JSON.parse(probeRaw);
  const videoStream = (probe.streams || []).find((s) => s.codec_type === 'video');
  const audioStream = (probe.streams || []).find((s) => s.codec_type === 'audio');
  const originalDuration = Number(probe.format?.duration || videoStream?.duration || 0);

  if (!videoStream) {
    throw new Error(`No video stream found in ${absInput}`);
  }

  // Handle video-only files cleanly without crashing
  if (!audioStream) {
    fs.copyFileSync(absInput, outputPath);
    return {
      outputPath,
      originalDuration: Number(originalDuration.toFixed(3)),
      newDuration: Number(originalDuration.toFixed(3)),
      removedSeconds: 0,
      keptSegments: [{ start: 0, end: Number(originalDuration.toFixed(3)) }],
      normalized: false,
      note: 'No audio stream detected; copied video unchanged.'
    };
  }

  const detectRes = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-i',
      absInput,
      '-af',
      `silencedetect=noise=${noise}:d=${minSilence}`,
      '-f',
      'null',
      '-'
    ],
    { encoding: 'utf8' }
  );
  const detectLog = `${detectRes.stdout || ''}\n${detectRes.stderr || ''}`;

  const silences = [];
  const silenceRe = /silence_start:\s*([0-9.]+)[\s\S]*?silence_end:\s*([0-9.]+)/g;
  let m;
  while ((m = silenceRe.exec(detectLog)) !== null) {
    silences.push({
      start: Number(Number(m[1]).toFixed(3)),
      end: Number(Number(m[2]).toFixed(3))
    });
  }
  const openStartMatch = /silence_start:\s*([0-9.]+)(?![\s\S]*silence_end)/g.exec(detectLog);
  if (openStartMatch) {
    const startVal = Number(Number(openStartMatch[1]).toFixed(3));
    if (originalDuration - startVal >= minSilence) {
      silences.push({ start: startVal, end: Number(originalDuration.toFixed(3)) });
    }
  }

  const keptSegments = computeKeptSegments(silences, originalDuration, padding);

  if (keptSegments.length === 1 && keptSegments[0].start === 0 && keptSegments[0].end >= originalDuration - 0.1) {
    const args = ['-y', '-i', absInput];
    if (normalize) {
      args.push('-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k');
    } else {
      args.push('-c', 'copy');
    }
    args.push(outputPath);
    const copyRun = spawnSync('ffmpeg', args, { encoding: 'utf8' });
    if (copyRun.status !== 0) {
      throw new Error(`FFmpeg failed: ${copyRun.stderr}`);
    }
  } else {
    const filterParts = [];
    const concatInputs = [];
    keptSegments.forEach((seg, idx) => {
      filterParts.push(
        `[0:v]trim=start=${seg.start}:end=${seg.end},setpts=PTS-STARTPTS[v${idx}]`
      );
      filterParts.push(
        `[0:a]atrim=start=${seg.start}:end=${seg.end},asetpts=PTS-STARTPTS[a${idx}]`
      );
      concatInputs.push(`[v${idx}][a${idx}]`);
    });

    filterParts.push(
      `${concatInputs.join('')}concat=n=${keptSegments.length}:v=1:a=1[outv][outa]`
    );
    let finalAudioPad = '[outa]';
    if (normalize) {
      filterParts.push('[outa]loudnorm=I=-16:TP=-1.5:LRA=11[norma]');
      finalAudioPad = '[norma]';
    }

    const cutRun = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-i',
        absInput,
        '-filter_complex',
        filterParts.join(';'),
        '-map',
        '[outv]',
        '-map',
        finalAudioPad,
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-preset',
        'fast',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-movflags',
        '+faststart',
        outputPath
      ],
      { encoding: 'utf8' }
    );
    if (cutRun.status !== 0) {
      throw new Error(`FFmpeg auto-cut failed: ${cutRun.stderr?.slice(-600)}`);
    }
  }

  const outProbe = JSON.parse(
    execFileSync(
      'ffprobe',
      ['-v', 'quiet', '-print_format', 'json', '-show_format', outputPath],
      { encoding: 'utf8' }
    )
  );
  const newDuration = Number(Number(outProbe.format?.duration || 0).toFixed(3));
  const removedSeconds = Number(Math.max(0, originalDuration - newDuration).toFixed(3));

  return {
    outputPath,
    originalDuration: Number(originalDuration.toFixed(3)),
    newDuration,
    removedSeconds,
    silencesDetected: silences.length,
    keptSegments,
    normalized: normalize
  };
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('auto-cut.mjs')
) {
  const { flags, positionals } = parseCliArgs(process.argv.slice(2));
  if (flags.help) {
    console.log(
      'Usage: node ./scripts/auto-cut.mjs --video <input.mp4> [--output <clean.mp4>] [--noise -30dB] [--min-silence 0.4] [--padding 0.08] [--normalize] [--json]'
    );
    process.exit(0);
  }

  try {
    const videoPath = flags.video || positionals[0];
    if (!videoPath) throw new Error('Provide --video <input.mp4>');

    const res = autoCutVideo({
      videoPath,
      output: flags.output,
      noise: flags.noise || '-30dB',
      minSilence: flags['min-silence'] ? Number(flags['min-silence']) : 0.4,
      padding: flags.padding ? Number(flags.padding) : 0.08,
      normalize: Boolean(flags.normalize)
    });

    if (flags.json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(
        `Auto-cut complete: ${res.originalDuration}s -> ${res.newDuration}s (removed ${res.removedSeconds}s across ${res.silencesDetected} silences)`
      );
      console.log(`Output -> ${res.outputPath}`);
    }
  } catch (err) {
    console.error(`auto-cut error: ${err.message}`);
    process.exit(1);
  }
}
