#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseCliArgs, writeFileSafe } from '../scripts/lib/shared.mjs';
import { auditProject } from '../scripts/audit-project.mjs';
import { runExtractBrand } from '../scripts/extract-brand.mjs';
import { runReverseEngineerVideo } from '../scripts/reverse-engineer-video.mjs';
import { scaffoldEngine, ENGINE_PRESETS } from '../scripts/scaffold-engine.mjs';
import { renderVideo } from '../scripts/render-video.mjs';
import { createProfile, listProfiles, composeFromProfile } from '../scripts/profile-manager.mjs';
import { listComponents } from '../scripts/components-registry.mjs';
import { analyzeAudio, generateMockBeats } from '../scripts/analyze-audio.mjs';
import { autoCutVideo } from '../scripts/auto-cut.mjs';
import { harvestRepo } from '../scripts/harvest-repo.mjs';
import { generateSoundtrack } from '../scripts/sound-pass.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgPath = path.resolve(__dirname, '../package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

function printHelp() {
  const presets = Object.keys(ENGINE_PRESETS).join(' | ');
  console.log(`
${pkg.name} v${pkg.version}
Build your own deterministic AI video engine on top of HyperFrames.

USAGE:
  npx create-video-engine <command> [options]

COMMANDS:
  init, scaffold     Scaffold a standalone studio with bundled scripts & skills
  profile            Manage multi-brand/channel libraries (create, list, compose)
  components         List the 10 reusable motion-ready scene components
  audit              Run the 4 deterministic Quality Gates on an HTML composition
  extract-brand      Extract brand colors, WCAG contrast & fonts into frame.md
  harvest-repo       Auto-harvest colors, copy & screenshots from a local codebase
  reverse-video      Analyze an MP4 video into STYLE.md + storyboard-recipe.json
  analyze-audio      Extract BPM, beats & silence gaps into beats.json
  sound-pass         Synthesize beat-locked music & one-room foley WAV + 5 risk timestamps
  auto-cut           Cut dead-air silences from raw MP4s & normalize loudness
  render             Render HTML/GSAP composition to MP4 via headless Chrome + FFmpeg
  doctor             Check Node.js, FFmpeg, FFprobe, and HyperFrames readiness

OPTIONS (init / scaffold):
  --target <dir>         Target directory (default: ".")
  --preset <name>        ${presets}
  --brand-name <name>    Brand or channel title
  --aspect <ratio>       16:9 | 9:16 | 1:1
  --lang <en|tr>         Studio language for HTML & agent rules (default: en)
  --profile <id>         Also register an initial profile under profiles/<id>/
  --repo <dir>           Auto-harvest brand tokens, copy & screenshots from codebase
  --url <https://...>    Auto-extract brand tokens from website URL into frame.md
  --html <file.html>     Auto-extract brand tokens from local HTML into frame.md
  --video <file.mp4>     Auto-reverse-engineer pacing from reference MP4 into STYLE.md
  --frame-md <path>      Import an existing frame.md
  --style-md <path>      Import an existing STYLE.md
  --recipe <path>        Import storyboard-recipe.json
  --force                Overwrite existing files

OPTIONS (profile <create|list|compose> <id>):
  --target <studioDir>   Studio directory (default: ".")
  --type <kind>          youtube | product | reels | custom
  --repo <dir>           Harvest codebase brand, features & screenshots into profile
  --components <list>    Comma-separated components (e.g. device-mockup,code-terminal,...)
  --assets <paths>       Comma-separated asset files/dirs to copy into profile assets/
  --audio <file>         Extract beat grid (beats.json) into the profile
  --sound-style <name>   nylon-guitar | electric-piano | marimba-pluck | oud-hicaz
  --skip-audio           Skip automatic soundtrack.wav generation on compose
  --output <htmlPath>    Output composition HTML path (for profile compose)

OPTIONS (audit):
  <file-or-dir>          HTML file or folder containing index.html
  --snapshot <imgPath>   Inspect frame 1 PNG or PPM for blank-screen traps
  --min-variety <ratio>  Minimum transition variety ratio (default: 0.7)
  --max-words <n>        Max words per kinetic text block (default: 15)
  --json                 Machine-readable JSON output

OPTIONS (extract-brand):
  --url <https://...>    Source website URL
  --html <file.html>     Local HTML file
  --format <ratio>       16:9 | 9:16 | 1:1 (default: 16:9)
  --output <path>        Output frame.md path

OPTIONS (reverse-video):
  --video <file.mp4>     Reference video file to analyze via FFmpeg
  --mock                 Generate a reference analysis profile without an MP4
  --output-dir <dir>     Output directory for STYLE.md and storyboard-recipe.json

OPTIONS (render):
  [html-or-dir]          HTML composition file or directory (default: ".")
  --output <file.mp4>    Output MP4 path (default: "./out/video.mp4")
  --audio <file.wav|mp3> Optional audio track to mix into the MP4
  --snapshot <file.png>  Save Frame 1 (0.1s) PNG snapshot during render
  --fps <n>              Override FPS (default from stage or 30)
  --duration <sec>       Override duration in seconds (default from stage or 12)

EXAMPLES:
  npx create-video-engine init ./my-studio --preset saas-launch --brand-name "Acme"
  npx create-video-engine audit ./my-studio/index.html
  npx create-video-engine extract-brand --url https://example.com --output ./frame.md
  npx create-video-engine reverse-video --video ./ref.mp4 --output-dir ./my-studio
`);
}

function checkCmd(cmd, args) {
  const res = spawnSync(cmd, args, { encoding: 'utf8' });
  return {
    available: res.status === 0,
    output: (res.stdout || res.stderr || '').split('\n')[0]?.trim() || ''
  };
}

function runDoctor(asJson) {
  const nodeMajor = Number(process.versions.node.split('.')[0]);
  const checks = {
    node: { ok: nodeMajor >= 20, version: process.version },
    ffmpeg: checkCmd('ffmpeg', ['-version']),
    ffprobe: checkCmd('ffprobe', ['-version']),
    npx: checkCmd('npx', ['--version'])
  };
  const allOk = checks.node.ok && checks.ffmpeg.available && checks.ffprobe.available;

  if (asJson) {
    console.log(JSON.stringify({ ok: allOk, checks }, null, 2));
  } else {
    console.log('\n=== create-video-engine Environment Doctor ===');
    console.log(`[${checks.node.ok ? 'OK' : 'WARN'}] Node.js : ${checks.node.version} (recommended >= v20)`);
    console.log(`[${checks.ffmpeg.available ? 'OK' : 'MISS'}] FFmpeg  : ${checks.ffmpeg.output || 'not found'}`);
    console.log(`[${checks.ffprobe.available ? 'OK' : 'MISS'}] FFprobe : ${checks.ffprobe.output || 'not found'}`);
    console.log(`[${checks.npx.available ? 'OK' : 'MISS'}] npx     : ${checks.npx.output || 'not found'}`);
    console.log('\nInstall HyperFrames CLI & skills in your project with:');
    console.log('  npx hyperframes init .');
    console.log('  npx skills add heygen-com/hyperframes\n');
  }
  process.exit(allOk ? 0 : 1);
}

async function main() {
  const rawArgs = process.argv.slice(2);
  const { flags, positionals } = parseCliArgs(rawArgs);

  if (flags.version) {
    console.log(pkg.version);
    process.exit(0);
  }
  if (flags.help || rawArgs.length === 0) {
    printHelp();
    process.exit(0);
  }

  const command = positionals[0];
  const restPositional = positionals[1];

  try {
    if (command === 'doctor') {
      runDoctor(Boolean(flags.json));
      return;
    }

    if (command === 'audit') {
      const target = flags.file || restPositional || '.';
      const report = auditProject(target, {
        snapshotPath: flags.snapshot || null,
        minVarietyRatio: flags['min-variety'] ? Number(flags['min-variety']) : 0.7,
        maxWordsPerBlock: flags['max-words'] ? Number(flags['max-words']) : 15
      });
      if (flags.json) {
        console.log(JSON.stringify(report, null, 2));
      } else {
        console.log(
          `Audit ${report.passed ? 'PASSED' : 'FAILED'} (${report.score}/100) — ${report.summary.gatesPassed}/${report.summary.totalGates} gates | Variety: ${report.summary.varietyScore}%`
        );
        for (const [key, gate] of Object.entries(report.gates)) {
          console.log(`  [${gate.passed ? 'PASS' : 'FAIL'}] ${key}`);
          for (const issue of gate.issues) console.log(`         -> ${issue}`);
        }
      }
      process.exit(report.passed ? 0 : 1);
    }

    if (command === 'extract-brand') {
      const res = await runExtractBrand({
        url: flags.url,
        htmlPath: flags.html,
        cssPath: flags.css,
        brandName: flags['brand-name'],
        format: flags.format || '16:9',
        output: flags.output
      });
      if (flags.json) {
        console.log(JSON.stringify(res, null, 2));
      } else if (res.outputPath) {
        console.log(`Generated frame.md for "${res.brand.brandName}" -> ${res.outputPath}`);
      } else {
        console.log(res.frameMd);
      }
      return;
    }

    if (command === 'reverse-video') {
      const videoPath = flags.video || restPositional;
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
        console.log(
          `Reverse-engineered ${res.analysis.shotCount} shots (${res.analysis.pacing.profile}) -> ${res.stylePath}`
        );
      }
      return;
    }

    if (command === 'render') {
      const target = flags.file || restPositional || '.';
      const res = await renderVideo({
        target,
        output: flags.output,
        audioPath: flags.audio,
        snapshot: flags.snapshot,
        poster: flags.poster,
        fps: flags.fps,
        duration: flags.duration,
        width: flags.width,
        height: flags.height,
        crf: flags.crf
      });
      if (flags.json) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(
          `Rendered ${res.width}x${res.height} @ ${res.fps}fps (${res.totalFrames} frames, ${res.duration}s) -> ${res.outputPath}`
        );
        if (res.snapshotPath) {
          console.log(`Saved Frame 1 snapshot -> ${res.snapshotPath}`);
        }
        if (res.posterPath) {
          console.log(`Saved poster -> ${res.posterPath}`);
        }
      }
      return;
    }

    if (command === 'harvest-repo') {
      const repoDir = flags.repo || restPositional || '.';
      const res = harvestRepo(repoDir, {
        format: flags.format || '9:16',
        lang: flags.lang || 'en',
        brandName: flags['brand-name'],
        output: flags.output
      });
      if (flags.json) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(`Harvested "${res.brandName}" (${res.colors.primary}, ${res.screenshotPaths.length} screenshots)`);
        if (res.outputPath) console.log(`Wrote frame.md -> ${res.outputPath}`);
      }
      return;
    }

    if (command === 'sound-pass') {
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
          `Sound pass (${res.style}, ${res.bpm} BPM) -> ${res.outputWav} | Risk timestamps: ${res.riskTimestamps.map((r) => `${r.time}s`).join(', ')}`
        );
      }
      return;
    }

    if (command === 'components') {
      const items = listComponents();
      if (flags.json) {
        console.log(JSON.stringify(items, null, 2));
      } else {
        console.log('\n=== Available Scene Components ===');
        for (const c of items) {
          console.log(`  - ${c.id.padEnd(22)} : ${c.label} — ${c.description}`);
        }
        console.log('');
      }
      return;
    }

    if (command === 'analyze-audio') {
      const audioPath = flags.audio || restPositional;
      if (!flags.mock && !audioPath) {
        throw new Error('Provide --audio <file> or --mock');
      }
      const res = flags.mock
        ? generateMockBeats({ duration: flags.duration, bpm: flags.bpm })
        : analyzeAudio(audioPath, {
            noise: flags.noise,
            minSilence: flags['min-silence'],
            minBeatGap: flags['min-beat-gap']
          });
      if (flags.output) {
        writeFileSafe(flags.output, JSON.stringify(res, null, 2) + '\n');
      }
      if (flags.json) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(
          `Analyzed audio (${res.duration}s): ~${res.estimatedBpm} BPM | ${res.beatCount} beats | ${res.silences.length} silences`
        );
      }
      return;
    }

    if (command === 'auto-cut') {
      const videoPath = flags.video || restPositional;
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
          `Auto-cut: ${res.originalDuration}s -> ${res.newDuration}s (removed ${res.removedSeconds}s) -> ${res.outputPath}`
        );
      }
      return;
    }

    if (command === 'profile') {
      const sub = positionals[1];
      const studioDir = flags.target || '.';
      if (sub === 'list') {
        const profiles = listProfiles(studioDir);
        if (flags.json) {
          console.log(JSON.stringify(profiles, null, 2));
        } else {
          console.log(`\nProfiles in ${path.resolve(studioDir)}:`);
          for (const p of profiles) {
            console.log(`  - ${p.id} (${p.name}) | ${p.aspect} | preset=${p.preset}`);
          }
          console.log('');
        }
        return;
      }
      if (sub === 'create') {
        const id = flags.id || positionals[2];
        if (!id) throw new Error('Provide profile id: profile create <id>');
        const res = await createProfile(studioDir, {
          id,
          brandName: flags['brand-name'] || undefined,
          type: flags.type,
          preset: flags.preset,
          aspect: flags.aspect,
          lang: flags.lang || 'en',
          repoPath: flags.repo,
          url: flags.url,
          htmlPath: flags.html,
          cssPath: flags.css,
          videoPath: flags.video,
          audioPath: flags.audio,
          assets: flags.assets,
          components: flags.components
        });
        if (flags.json) console.log(JSON.stringify(res, null, 2));
        else console.log(`Created profile "${res.profile.id}" at ${res.profileDir}`);
        return;
      }
      if (sub === 'compose') {
        const id = flags.id || positionals[2];
        if (!id) throw new Error('Provide profile id: profile compose <id>');
        const res = composeFromProfile(studioDir, id, {
          components: flags.components,
          aspect: flags.aspect,
          lang: flags.lang,
          soundStyle: flags['sound-style'],
          skipAudio: Boolean(flags['skip-audio']),
          output: flags.output
        });
        if (flags.json) console.log(JSON.stringify(res, null, 2));
        else console.log(`Composed "${res.profileId}" (${res.aspect}, ${res.duration}s) -> ${res.outputPath}`);
        return;
      }
      throw new Error('Use: profile <create|list|compose>');
    }

    const isPathTarget = command && (/^[./~]/.test(command) || fs.existsSync(command));
    if (command === 'init' || command === 'scaffold' || !command || isPathTarget) {
      const res = await scaffoldEngine({
        target: flags.target || (isPathTarget ? command : restPositional) || '.',
        preset: flags.preset || 'saas-launch',
        brandName: flags['brand-name'],
        aspect: flags.aspect,
        lang: flags.lang || 'en',
        profileId: flags.profile,
        repoPath: flags.repo,
        assets: flags.assets,
        components: flags.components,
        url: flags.url,
        htmlPath: flags.html,
        cssPath: flags.css,
        videoPath: flags.video,
        threshold: flags.threshold ? Number(flags.threshold) : undefined,
        styleName: flags.name,
        frameMdPath: flags['frame-md'],
        styleMdPath: flags['style-md'],
        recipePath: flags.recipe,
        force: Boolean(flags.force)
      });
      if (flags.json) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(
          `Scaffolded "${res.brandName}" (${res.preset}, ${res.aspect}, lang=${res.lang}) at ${res.targetDir}`
        );
        for (const f of res.createdFiles) {
          console.log(`  + ${path.relative(res.targetDir, f)}`);
        }
      }
      return;
    }

    console.error(`Unknown command: ${command}`);
    printHelp();
    process.exit(1);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

main();
