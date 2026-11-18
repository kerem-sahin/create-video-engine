#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { parseCliArgs, writeFileSafe } from './lib/shared.mjs';

const TRANSITION_ROTATION = [
  'scale-pop-hook',
  'clip-wipe-right',
  '3d-perspective-tilt',
  'kinetic-slide-x',
  'blur-morph-zoom',
  'split-curtain-reveal',
  'camera-pan-up',
  'iris-zoom-lock'
];

/**
 * Parse FPS string (e.g., "30/1" or "29.97") into a rounded number.
 */
function parseFps(rateStr) {
  if (!rateStr) return 30;
  if (rateStr.includes('/')) {
    const [num, den] = rateStr.split('/').map(Number);
    if (num && den) return Number((num / den).toFixed(2));
  }
  const parsed = Number(rateStr);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 30;
}

/**
 * Classify average shot length into a directorial pacing profile.
 */
function classifyPacing(aslSeconds) {
  if (aslSeconds < 1.8) {
    return {
      profile: 'High-Velocity Kinetic',
      typographyRhythm: '1–3 words per beat, snap-in expo.out (0.28s–0.42s)',
      cameraBehavior: 'Rapid punch-zooms, whip pans with SVG motion blur'
    };
  }
  if (aslSeconds <= 3.5) {
    return {
      profile: 'Dynamic SaaS Launch',
      typographyRhythm: '3–6 words per phrase, staggered kinetic reveal (0.45s–0.65s)',
      cameraBehavior: 'Smooth continuous rig glides + shared element carry morphs'
    };
  }
  return {
    profile: 'Cinematic Editorial',
    typographyRhythm: '6–12 words editorial lockup, measured blur-to-sharp ease (0.65s–0.90s)',
    cameraBehavior: 'Slow dolly drift with 3D perspective card depth'
  };
}

/**
 * Build shot list, transition assignments, and carry anchors from cut timestamps.
 */
function buildShotsFromCuts(cutTimes, totalDuration) {
  const cleanCuts = [...new Set(cutTimes.map((t) => Number(t.toFixed(3))))]
    .filter((t) => t > 0.15 && t < totalDuration - 0.15)
    .sort((a, b) => a - b);

  // Deduplicate cuts closer than 0.25s apart
  const filteredCuts = [];
  for (const t of cleanCuts) {
    if (filteredCuts.length === 0 || t - filteredCuts[filteredCuts.length - 1] >= 0.25) {
      filteredCuts.push(t);
    }
  }

  const boundaries = [0, ...filteredCuts, Number(totalDuration.toFixed(3))];
  const shots = [];
  for (let i = 0; i < boundaries.length - 1; i += 1) {
    const start = boundaries[i];
    const end = boundaries[i + 1];
    const duration = Number((end - start).toFixed(3));
    const transition = TRANSITION_ROTATION[i % TRANSITION_ROTATION.length];
    const nextRole = i === 0 ? 'hook' : i === boundaries.length - 2 ? 'cta-finale' : `beat-${i + 1}`;
    const carryToken =
      i === 0 ? 'hero-pill' : i % 2 === 1 ? 'accent-frame' : 'hero-pill';

    shots.push({
      index: i + 1,
      id: `scene-${i + 1}`,
      role: nextRole,
      start,
      end,
      duration,
      recommendedTransition: transition,
      carryAnchor: carryToken
    });
  }
  return shots;
}

/**
 * Generate a mock reference analysis when no local MP4 file is provided.
 */
export function generateMockAnalysis(options = {}) {
  const styleName = options.name || 'dynamic-saas-reference';
  const totalDuration = 12.0;
  const shots = buildShotsFromCuts([2.4, 5.6, 8.9], totalDuration);
  const asl = Number((totalDuration / shots.length).toFixed(2));

  return {
    mode: 'mock',
    styleName,
    sourceVideo: 'synthetic-reference-profile',
    width: 1920,
    height: 1080,
    fps: 30,
    duration: totalDuration,
    hasAudio: true,
    silenceSegments: [],
    cutTimestamps: [2.4, 5.6, 8.9],
    shotCount: shots.length,
    averageShotLength: asl,
    cutsPerMinute: Number(((shots.length / totalDuration) * 60).toFixed(1)),
    pacing: classifyPacing(asl),
    shots
  };
}

/**
 * Inspect an MP4/MOV video file using ffprobe and ffmpeg scene detection.
 */
export function analyzeVideoFile(videoPath, options = {}) {
  const absVideo = path.resolve(videoPath);
  if (!fs.existsSync(absVideo)) {
    throw new Error(`Video file not found: ${absVideo}`);
  }

  const threshold = options.threshold ?? 10;
  const styleName =
    options.name || path.basename(absVideo, path.extname(absVideo)).replace(/[^a-zA-Z0-9-_]/g, '-');

  const probeRaw = execFileSync(
    'ffprobe',
    ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', absVideo],
    { encoding: 'utf8' }
  );
  const probe = JSON.parse(probeRaw);
  const videoStream = (probe.streams || []).find((s) => s.codec_type === 'video');
  const audioStream = (probe.streams || []).find((s) => s.codec_type === 'audio');

  if (!videoStream) {
    throw new Error(`No video stream found in: ${absVideo}`);
  }

  const duration = Number(probe.format?.duration || videoStream.duration || 0);
  const width = Number(videoStream.width || 1920);
  const height = Number(videoStream.height || 1080);
  const fps = parseFps(videoStream.avg_frame_rate || videoStream.r_frame_rate);

  // Pass 1: Detect sharp scene cuts accurately using scdet
  const stderrLog = captureFfmpegFilterStderr(absVideo, `scdet=threshold=${threshold}`);

  let cutTimes = [];
  const scdetRe = /lavfi\.scd\.time:\s*([0-9.]+)/g;
  let m;
  while ((m = scdetRe.exec(stderrLog)) !== null) {
    cutTimes.push(Number(m[1]));
  }

  // Pass 2: Soft fade/slide transition fallback for videos > 4s where hard-cut detection yields 0 cuts
  if (cutTimes.length === 0 && duration > 4.0) {
    const softLog = captureFfmpegFilterStderr(absVideo, 'scdet=threshold=0.9');
    const softEvents = [];
    const softRe = /lavfi\.scd\.score:\s*([0-9.]+),\s*lavfi\.scd\.time:\s*([0-9.]+)/g;
    while ((m = softRe.exec(softLog)) !== null) {
      softEvents.push({ score: Number(m[1]), time: Number(m[2]) });
    }

    if (softEvents.length === 0) {
      const selectLog = captureFfmpegFilterStderr(absVideo, "select='gt(scene,0.025)',showinfo");
      const ptsRe = /pts_time:([0-9.]+)/g;
      while ((m = ptsRe.exec(selectLog)) !== null) {
        softEvents.push({ score: 1, time: Number(m[1]) });
      }
    }

    cutTimes = pickTransitionBursts(softEvents, duration, 2.0);
  } else if (cutTimes.length === 0 && duration > 2.5) {
    const fallbackLog = captureFfmpegFilterStderr(absVideo, "select='gt(scene,0.2)',showinfo");
    const ptsRe = /pts_time:([0-9.]+)/g;
    while ((m = ptsRe.exec(fallbackLog)) !== null) {
      cutTimes.push(Number(m[1]));
    }
  }

  const silenceSegments = [];
  if (audioStream) {
    const audioLog = captureFfmpegAudioStderr(absVideo);
    const silenceRe = /silence_start:\s*([0-9.]+)[\s\S]*?silence_end:\s*([0-9.]+)/g;
    let sm;
    while ((sm = silenceRe.exec(audioLog)) !== null) {
      silenceSegments.push({
        start: Number(Number(sm[1]).toFixed(2)),
        end: Number(Number(sm[2]).toFixed(2))
      });
    }
  }

  const shots = buildShotsFromCuts(cutTimes, duration || 3.0);
  const asl = Number(((duration || 3.0) / shots.length).toFixed(2));

  return {
    mode: 'ffmpeg',
    styleName,
    sourceVideo: absVideo,
    width,
    height,
    fps,
    duration: Number(duration.toFixed(3)),
    hasAudio: Boolean(audioStream),
    silenceSegments,
    cutTimestamps: shots.slice(1).map((s) => s.start),
    shotCount: shots.length,
    averageShotLength: asl,
    cutsPerMinute: Number(((shots.length / Math.max(0.5, duration)) * 60).toFixed(1)),
    pacing: classifyPacing(asl),
    shots
  };
}

function captureFfmpegFilterStderr(videoPath, vfExpr) {
  return runProcessStderr('ffmpeg', ['-hide_banner', '-i', videoPath, '-vf', vfExpr, '-f', 'null', '-']);
}

function captureFfmpegAudioStderr(videoPath) {
  return runProcessStderr('ffmpeg', [
    '-hide_banner',
    '-i',
    videoPath,
    '-af',
    'silencedetect=noise=-30dB:d=0.35',
    '-f',
    'null',
    '-'
  ]);
}

function runProcessStderr(cmd, args) {
  const res = spawnSync(cmd, args, { encoding: 'utf8' });
  return `${res.stdout || ''}\n${res.stderr || ''}`;
}

/**
 * Collapse transition frame bursts (e.g. fades/slides) into single peak cut timestamps.
 */
export function pickTransitionBursts(events, duration, minGapSec = 2.0) {
  const valid = (events || [])
    .filter((e) => e.time > 0.8 && e.time < duration - 0.8)
    .sort((a, b) => a.time - b.time);

  if (valid.length === 0) return [];

  const bursts = [];
  let current = [valid[0]];
  for (let i = 1; i < valid.length; i += 1) {
    if (valid[i].time - current[current.length - 1].time <= 1.5) {
      current.push(valid[i]);
    } else {
      bursts.push(current);
      current = [valid[i]];
    }
  }
  bursts.push(current);

  const peaks = bursts.map((group) => {
    let best = group[Math.floor(group.length / 2)];
    for (const item of group) {
      if (item.score > best.score) best = item;
    }
    return best;
  });

  const selected = [];
  for (const peak of peaks) {
    if (selected.length === 0 || peak.time - selected[selected.length - 1].time >= minGapSec) {
      selected.push(peak);
    } else if (peak.score > selected[selected.length - 1].score) {
      selected[selected.length - 1] = peak;
    }
  }

  return selected.map((p) => Number(p.time.toFixed(3)));
}

/**
 * Build reusable `STYLE.md` directorial spec from video analysis.
 */
export function buildStyleMd(analysis) {
  const shotRows = analysis.shots
    .map(
      (s) =>
        `| ${s.index} | \`${s.id}\` (${s.role}) | \`${s.start}s – ${s.end}s\` | \`${s.duration}s\` | \`${s.recommendedTransition}\` | \`data-carry="${s.carryAnchor}"\` |`
    )
    .join('\n');

  return `# STYLE.md — Reverse-Engineered Directorial Style: ${analysis.styleName}

> Generated by \`create-video-engine\` (\`${analysis.mode}\` mode) from \`${path.basename(analysis.sourceVideo)}\`

## 1. Detected Rhythm & Camera DNA
- **Source Resolution:** \`${analysis.width}x${analysis.height}\` @ \`${analysis.fps} fps\`
- **Total Duration:** \`${analysis.duration}s\` across **${analysis.shotCount} shots**
- **Average Shot Length (ASL):** \`${analysis.averageShotLength}s\` (**${analysis.cutsPerMinute} cuts/min**)
- **Pacing Profile:** **${analysis.pacing.profile}**
- **Audio Track:** ${analysis.hasAudio ? `Present (${analysis.silenceSegments.length} silence gaps detected)` : 'No audio stream (drive rhythm visually or attach background track)'}

## 2. Directorial Rules
- **Kinetic Typography Rhythm:** ${analysis.pacing.typographyRhythm}
- **Camera Behavior:** ${analysis.pacing.cameraBehavior}
- **First-Frame Hook Mandate:** Shot 1 MUST land with visible hero typography/visual at \`t=0.0s\` (\`opacity: 1\`).
- **No Consecutive Repeats:** Adjacent scenes MUST rotate transition signatures from the Transition Atlas.
- **Carry Continuity:** Every shot passes a shared visual anchor (\`data-carry\`) into the next shot with a \`-0.35s\` timeline overlap.

## 3. Extracted Shot-by-Shot Storyboard Map
| Shot | Scene ID | Window | Duration | Assigned Transition | Carry Anchor |
|---|---|---|---|---|---|
${shotRows}

## 4. Recreation Checklist for Agents
1. Read \`frame.md\` for brand colors and safe margins.
2. Scaffold each shot row above as a \`<section class="scene" data-scene="..." data-transition="...">\` inside \`#camera-rig\`.
3. Include \`<filter id="motion-blur">\` and forbid \`linear\`/\`none\` easing on primary scene entrances.
4. Keep every kinetic headline/card block under **15 words**.
5. Run \`npx create-video-engine audit ./index.html\` and \`npx hyperframes check\` before rendering.
`;
}

/**
 * Build machine-readable `storyboard-recipe.json`.
 */
export function buildStoryboardRecipe(analysis) {
  return {
    schemaVersion: '1.0.0',
    styleName: analysis.styleName,
    mode: analysis.mode,
    meta: {
      width: analysis.width,
      height: analysis.height,
      fps: analysis.fps,
      duration: analysis.duration,
      averageShotLength: analysis.averageShotLength,
      pacingProfile: analysis.pacing.profile
    },
    rules: {
      firstFrameVisibleAtZero: true,
      forbidConsecutiveTransitions: true,
      requireCarryContinuity: true,
      requireMotionBlur: true,
      maxWordsPerBlock: 15
    },
    shots: analysis.shots
  };
}

/**
 * Programmatic entry point for reverse engineering a video or generating a mock profile.
 */
export function runReverseEngineerVideo(options = {}) {
  const analysis = options.mock
    ? generateMockAnalysis(options)
    : analyzeVideoFile(options.videoPath, options);

  const outputDir = path.resolve(options.outputDir || '.');
  const styleMd = buildStyleMd(analysis);
  const recipe = buildStoryboardRecipe(analysis);

  const stylePath = writeFileSafe(path.join(outputDir, 'STYLE.md'), styleMd);
  const recipePath = writeFileSafe(
    path.join(outputDir, 'storyboard-recipe.json'),
    JSON.stringify(recipe, null, 2) + '\n'
  );

  return {
    analysis,
    stylePath,
    recipePath
  };
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('reverse-engineer-video.mjs')
) {
  const { flags, positionals } = parseCliArgs(process.argv.slice(2));
  if (flags.help) {
    console.log(
      'Usage: node ./scripts/reverse-engineer-video.mjs (--video <path.mp4> | --mock) [--output-dir <dir>] [--threshold 10] [--name <style>] [--json]'
    );
    process.exit(0);
  }

  try {
    const videoPath = flags.video || positionals[0];
    if (!flags.mock && !videoPath) {
      throw new Error('Provide --video <path.mp4> or --mock');
    }

    const res = runReverseEngineerVideo({
      videoPath,
      mock: Boolean(flags.mock),
      outputDir: flags['output-dir'] || '.',
      threshold: flags.threshold ? Number(flags.threshold) : 10,
      name: flags.name
    });

    if (flags.json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(`Reverse-engineered "${res.analysis.styleName}" (${res.analysis.mode})`);
      console.log(
        `Detected ${res.analysis.shotCount} shots | ASL: ${res.analysis.averageShotLength}s | Profile: ${res.analysis.pacing.profile}`
      );
      console.log(`Wrote STYLE.md -> ${res.stylePath}`);
      console.log(`Wrote storyboard-recipe.json -> ${res.recipePath}`);
    }
  } catch (err) {
    console.error(`reverse-engineer-video error: ${err.message}`);
    process.exit(1);
  }
}
