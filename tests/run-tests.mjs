#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { auditComposition, auditProject, inspectSnapshotFile } from '../scripts/audit-project.mjs';
import { runExtractBrand } from '../scripts/extract-brand.mjs';
import { runReverseEngineerVideo } from '../scripts/reverse-engineer-video.mjs';
import { scaffoldEngine, ENGINE_PRESETS } from '../scripts/scaffold-engine.mjs';
import { findChromeBinary } from '../scripts/render-video.mjs';
import { createProfile, listProfiles, composeFromProfile } from '../scripts/profile-manager.mjs';
import { listComponents } from '../scripts/components-registry.mjs';
import { analyzeAudio, generateMockBeats } from '../scripts/analyze-audio.mjs';
import { autoCutVideo } from '../scripts/auto-cut.mjs';
import { harvestRepo } from '../scripts/harvest-repo.mjs';
import { generateSoundtrack } from '../scripts/sound-pass.mjs';
import { normalizeColorToHex } from '../scripts/lib/shared.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'cve-tests-'));

let passedCount = 0;
async function test(name, fn) {
  try {
    await fn();
    passedCount += 1;
    console.log(`[PASS] ${name}`);
  } catch (err) {
    console.error(`[FAIL] ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

await test('Test 1: Audit Gate Failure Detection on flawed HTML + blank PPM snapshot', () => {
  const blankPpmPath = path.join(tmpRoot, 'blank.ppm');
  const w = 16;
  const h = 16;
  const header = Buffer.from(`P6\n${w} ${h}\n255\n`, 'ascii');
  const pixels = Buffer.alloc(w * h * 3, 0);
  fs.writeFileSync(blankPpmPath, Buffer.concat([header, pixels]));

  const badHtml = `<!DOCTYPE html>
  <html>
  <head>
    <style>
      #scene-1 { opacity: 0; }
    </style>
  </head>
  <body>
    <section id="scene-1" class="scene" data-scene="intro" data-start="0.8" data-transition="fade-up" style="opacity: 0;">
      <p>This kinetic block is intentionally way too long and has way more than fifteen words so it overflows.</p>
    </section>
    <section id="scene-2" class="scene" data-scene="metrics" data-transition="fade-up">
      <h2>250+ repos analyzed with 99.9% uptime</h2>
    </section>
    <script>
      const tl = gsap.timeline();
      tl.from('#scene-1', { opacity: 0, duration: 0.6, ease: 'none', delay: 0.5 });
      tl.from('#scene-2', { opacity: 0, duration: 0.5, ease: 'linear' });
    </script>
  </body>
  </html>`;

  const report = auditComposition({
    html: badHtml,
    filePath: 'bad.html',
    snapshotPath: blankPpmPath
  });

  assert.equal(report.passed, false);
  assert.equal(report.score, 0);
  assert.equal(report.gates.firstFrame.passed, false);
  assert.equal(report.gates.firstFrame.details.snapshot.passed, false);
  assert.equal(report.gates.variety.passed, false);
  assert.equal(report.gates.variety.consecutiveRepeats.length, 1);
  assert.equal(report.gates.continuity.passed, false);
  assert.equal(report.gates.visualSafety.passed, false);
  assert.ok(report.gates.visualSafety.linearTweens.length >= 2);
  assert.ok(report.gates.visualSafety.denseTextBlocks.length >= 1);
  const values = report.gates.visualSafety.verifiedNumbers.map((n) => n.value);
  assert.ok(values.some((v) => v.includes('250')));
  assert.ok(values.some((v) => v.includes('99.9%')));
});

await test('Test 2: Scaffold all presets + Audit Gate 100% Pass + valid PPM & PNG snapshot checks', async () => {
  const goodPpmPath = path.join(tmpRoot, 'good.ppm');
  const w = 16;
  const h = 16;
  const header = Buffer.from(`P6\n${w} ${h}\n255\n`, 'ascii');
  const pixels = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i += 1) {
    pixels[i * 3] = i % 2 === 0 ? 240 : 12;
    pixels[i * 3 + 1] = i % 3 === 0 ? 180 : 20;
    pixels[i * 3 + 2] = 220;
  }
  fs.writeFileSync(goodPpmPath, Buffer.concat([header, pixels]));
  assert.equal(inspectSnapshotFile(goodPpmPath).passed, true);

  if (spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }).status === 0) {
    const goodPngPath = path.join(tmpRoot, 'good.png');
    const blankPngPath = path.join(tmpRoot, 'blank.png');
    spawnSync('ffmpeg', ['-y', '-i', goodPpmPath, goodPngPath], { encoding: 'utf8' });
    spawnSync(
      'ffmpeg',
      ['-y', '-f', 'lavfi', '-i', 'color=c=black:s=64x64:d=0.1', '-frames:v', '1', blankPngPath],
      { encoding: 'utf8' }
    );
    assert.equal(inspectSnapshotFile(goodPngPath).passed, true);
    assert.equal(inspectSnapshotFile(blankPngPath).passed, false);
  }

  for (const presetKey of Object.keys(ENGINE_PRESETS)) {
    const dest = path.join(tmpRoot, `preset-${presetKey}`);
    const scaffolded = await scaffoldEngine({
      target: dest,
      preset: presetKey,
      brandName: `Brand ${presetKey}`
    });

    assert.equal(scaffolded.standalone, true);
    assert.ok(fs.existsSync(path.join(dest, 'AGENTS.md')));
    assert.ok(fs.existsSync(path.join(dest, 'CLAUDE.md')));
    assert.ok(fs.existsSync(path.join(dest, 'package.json')));
    assert.ok(fs.existsSync(path.join(dest, 'scripts/audit-project.mjs')));
    assert.ok(fs.existsSync(path.join(dest, '.claude/skills/video-director/SKILL.md')));
    assert.ok(fs.existsSync(path.join(dest, 'index.html')));

    const audit = auditProject(dest, { snapshotPath: goodPpmPath });
    assert.equal(audit.passed, true, `Preset ${presetKey} failed audit: ${JSON.stringify(audit.gates)}`);
    assert.equal(audit.score, 100);
    assert.equal(audit.summary.gatesPassed, 4);
    assert.equal(audit.summary.varietyScore, 100);
  }
});

await test('Test 3: Brand Extractor handles --paper/--ink/--marker, dark-mode media query, .lead tagline, and WCAG fix', async () => {
  const darkHtmlPath = path.join(tmpRoot, 'katman-like.html');
  const frameOutPath = path.join(tmpRoot, 'katman-frame.md');

  const darkHtml = `<!doctype html>
  <html lang="tr">
  <head>
    <title>Katman</title>
    <style>
      :root { --paper: #EEF2F7; --card: #F8FAFC; --ink: #14243A; --marker: #F0B44C; }
      @media (prefers-color-scheme: dark) {
        :root { --paper: #111823; --card: #1A2331; --ink: #E8EEF6; }
      }
    </style>
  </head>
  <body>
    <main>
      <section>
        <h1>Katman</h1>
        <p class="lead">Her sabah tek karar: <span class="mark">bugün ne giyeceğin</span>.</p>
      </section>
    </main>
  </body>
  </html>`;

  fs.writeFileSync(darkHtmlPath, darkHtml, 'utf8');
  const res = await runExtractBrand({
    htmlPath: darkHtmlPath,
    format: '9:16',
    output: frameOutPath
  });

  assert.equal(res.brand.brandName, 'Katman');
  assert.equal(res.brand.tagline, 'Her sabah tek karar: bugün ne giyeceğin.');
  assert.equal(res.brand.colors.background, '#111823');
  assert.equal(res.brand.colors.surface, '#1A2331');
  assert.equal(res.brand.colors.foreground, '#E8EEF6');
  assert.equal(res.brand.colors.primary, '#F0B44C');
  assert.equal(res.brand.contrastAudit.wcagAA, true);

  // Also test low-contrast auto-adjustment + Google Font extraction
  const lowContrastRes = await runExtractBrand({
    html: `<!DOCTYPE html><html><head>
      <title>Nebula AI</title>
      <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@700&display=swap" rel="stylesheet" />
      <style>:root { --bg-primary: #0F172A; --primary: #EC4899; --text-main: #1E293B; }</style>
    </head><body><h1>Faster Video</h1></body></html>`,
    format: '16:9'
  });
  assert.equal(lowContrastRes.brand.colors.background, '#0F172A');
  assert.equal(lowContrastRes.brand.colors.primary, '#EC4899');
  assert.equal(lowContrastRes.brand.contrastAudit.contrastAdjusted, true);
  assert.equal(lowContrastRes.brand.contrastAudit.wcagAA, true);
  assert.equal(lowContrastRes.brand.typography.displayFont, 'Space Grotesk');
});

await test('Test 4: Video Reverse Engineer detects hard cuts AND soft crossfade (xfade) transitions', () => {
  const mockOutDir = path.join(tmpRoot, 'mock-reverse');
  const mockRes = runReverseEngineerVideo({ mock: true, outputDir: mockOutDir });
  assert.equal(mockRes.analysis.mode, 'mock');
  assert.equal(mockRes.analysis.shotCount, 4);

  const hasFfmpeg = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }).status === 0;
  if (hasFfmpeg) {
    // 4A: Hard-cut synthetic MP4 (3 shots at 1s, 2s)
    const hardMp4 = path.join(tmpRoot, 'hard-cuts.mp4');
    const genHard = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-f', 'lavfi', '-i', 'color=c=red:s=320x180:d=1:r=24',
        '-f', 'lavfi', '-i', 'color=c=blue:s=320x180:d=1:r=24',
        '-f', 'lavfi', '-i', 'color=c=yellow:s=320x180:d=1:r=24',
        '-filter_complex', '[0:v][1:v][2:v]concat=n=3:v=1:a=0[v]',
        '-map', '[v]',
        '-pix_fmt', 'yuv420p',
        hardMp4
      ],
      { encoding: 'utf8' }
    );
    assert.equal(genHard.status, 0, genHard.stderr);

    const hardRes = runReverseEngineerVideo({
      videoPath: hardMp4,
      outputDir: path.join(tmpRoot, 'rev-hard')
    });
    assert.equal(hardRes.analysis.shotCount, 3);

    // 4B: Soft crossfade synthetic MP4 (duration > 4s, smooth 0.8s xfade transitions between shots)
    const softMp4 = path.join(tmpRoot, 'soft-xfade.mp4');
    const genSoft = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-f', 'lavfi', '-i', 'color=c=#111823:s=320x180:d=2.8:r=24',
        '-f', 'lavfi', '-i', 'color=c=#F0B44C:s=320x180:d=2.8:r=24',
        '-f', 'lavfi', '-i', 'color=c=#38BDF8:s=320x180:d=2.8:r=24',
        '-filter_complex',
        '[0:v][1:v]xfade=transition=fade:duration=0.8:offset=2.0[v1];[v1][2:v]xfade=transition=fade:duration=0.8:offset=4.0[v]',
        '-map', '[v]',
        '-pix_fmt', 'yuv420p',
        softMp4
      ],
      { encoding: 'utf8' }
    );
    assert.equal(genSoft.status, 0, genSoft.stderr);

    const softRes = runReverseEngineerVideo({
      videoPath: softMp4,
      outputDir: path.join(tmpRoot, 'rev-soft')
    });
    assert.ok(
      softRes.analysis.shotCount >= 2,
      `Expected >= 2 shots on soft crossfade MP4, got ${JSON.stringify(softRes.analysis)}`
    );
  }
});

await test('Test 5: One-command standalone studio (--html + --video + --lang tr) builds, audits 100/100, and renders MP4', async () => {
  const htmlFixture = path.join(tmpRoot, 'katman-like.html');
  const videoFixture = path.join(tmpRoot, 'hard-cuts.mp4');
  const studioDir = path.join(tmpRoot, 'standalone-tr-studio');

  const res = await scaffoldEngine({
    target: studioDir,
    preset: 'kinetic-reels',
    lang: 'tr',
    aspect: '9:16',
    htmlPath: htmlFixture,
    videoPath: fs.existsSync(videoFixture) ? videoFixture : undefined
  });

  assert.equal(res.brandName, 'Katman');
  assert.equal(res.lang, 'tr');
  assert.equal(res.standalone, true);

  // Verify bundled files inside standalone studio
  assert.ok(fs.existsSync(path.join(studioDir, 'package.json')));
  assert.ok(fs.existsSync(path.join(studioDir, 'scripts/audit-project.mjs')));
  assert.ok(fs.existsSync(path.join(studioDir, 'scripts/render-video.mjs')));
  assert.ok(fs.existsSync(path.join(studioDir, 'references/transition-atlas.md')));
  assert.ok(fs.existsSync(path.join(studioDir, '.claude/skills/video-director/SKILL.md')));

  const studioHtml = fs.readFileSync(path.join(studioDir, 'index.html'), 'utf8');
  assert.ok(studioHtml.includes('#F0B44C'));
  assert.ok(studioHtml.includes('#111823'));
  assert.ok(studioHtml.includes('Her sabah tek karar: bugün ne giyeceğin.'));
  assert.ok(studioHtml.includes('lang="tr"'));

  // Execute standalone studio's own bundled audit script
  const auditRun = spawnSync('node', ['./scripts/audit-project.mjs', './index.html', '--json'], {
    cwd: studioDir,
    encoding: 'utf8'
  });
  assert.equal(auditRun.status, 0, auditRun.stderr || auditRun.stdout);
  const auditJson = JSON.parse(auditRun.stdout);
  assert.equal(auditJson.passed, true);
  assert.equal(auditJson.score, 100);

  // If Chrome & FFmpeg are present, execute standalone studio's bundled render script (fast 1s render)
  const hasChrome = Boolean(findChromeBinary());
  const hasFfmpeg = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }).status === 0;
  if (hasChrome && hasFfmpeg) {
    const outMp4 = path.join(studioDir, 'out/test-video.mp4');
    const snapPng = path.join(studioDir, 'out/frame-0.1s.png');
    const renderRun = spawnSync(
      'node',
      [
        './scripts/render-video.mjs',
        './index.html',
        '--duration',
        '1',
        '--fps',
        '15',
        '--output',
        outMp4,
        '--snapshot',
        snapPng
      ],
      { cwd: studioDir, encoding: 'utf8' }
    );
    assert.equal(renderRun.status, 0, renderRun.stderr || renderRun.stdout);
    assert.ok(fs.existsSync(outMp4));
    assert.ok(fs.statSync(outMp4).size > 2000);
    assert.ok(fs.existsSync(snapPng));

    const snapAudit = spawnSync(
      'node',
      ['./scripts/audit-project.mjs', './index.html', '--snapshot', snapPng],
      { cwd: studioDir, encoding: 'utf8' }
    );
    assert.equal(snapAudit.status, 0, snapAudit.stderr || snapAudit.stdout);
  }
});

await test('Test 6: CLI smoke tests (--help and doctor)', () => {
  const cliPath = path.join(ROOT_DIR, 'bin/cli.mjs');
  const helpRun = spawnSync('node', [cliPath, '--help'], { encoding: 'utf8' });
  assert.equal(helpRun.status, 0);
  assert.ok(helpRun.stdout.includes('create-video-engine'));
  assert.ok(helpRun.stdout.includes('render'));

  const doctorRun = spawnSync('node', [cliPath, 'doctor', '--json'], { encoding: 'utf8' });
  assert.equal(doctorRun.status, 0);
  const doctorJson = JSON.parse(doctorRun.stdout);
  assert.equal(doctorJson.ok, true);
  assert.equal(doctorJson.checks.node.ok, true);

  const compRun = spawnSync('node', [cliPath, 'components', '--json'], { encoding: 'utf8' });
  assert.equal(compRun.status, 0);
  const comps = JSON.parse(compRun.stdout);
  assert.equal(comps.length, 10);
  assert.equal(listComponents().length, 10);
});

await test('Test 7: Multi-profile library (YouTube 16:9 + Katman 9:16) & component composition both score 100/100', async () => {
  const multiStudioDir = path.join(tmpRoot, 'multi-profile-studio');
  await scaffoldEngine({
    target: multiStudioDir,
    preset: 'saas-launch',
    brandName: 'Kerem Hub',
    lang: 'tr'
  });

  // Profile 1: YouTube Channel (16:9, creator & terminal components)
  await createProfile(multiStudioDir, {
    id: 'youtube-channel',
    brandName: 'Kerem Dev YouTube',
    type: 'youtube',
    preset: 'talking-head-broll',
    aspect: '16:9',
    lang: 'tr',
    components: 'youtube-lower-third,code-terminal,metric-counter,before-after-split'
  });

  // Profile 2: Katman Mobile App (9:16, extracted HTML + screenshot asset)
  const sampleImg = path.join(tmpRoot, 'sample-screen.png');
  fs.writeFileSync(sampleImg, Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  await createProfile(multiStudioDir, {
    id: 'katman-mobile',
    type: 'reels',
    preset: 'kinetic-reels',
    aspect: '9:16',
    lang: 'tr',
    htmlPath: path.join(tmpRoot, 'katman-like.html'),
    assets: sampleImg,
    components: 'device-mockup,kinetic-typography,metric-counter,before-after-split'
  });

  const profiles = listProfiles(multiStudioDir);
  assert.equal(profiles.length, 2);
  assert.deepEqual(
    profiles.map((p) => p.id),
    ['katman-mobile', 'youtube-channel']
  );

  // Compose & audit YouTube 16:9 video
  const ytComp = composeFromProfile(multiStudioDir, 'youtube-channel');
  const ytAudit = auditProject(ytComp.outputPath);
  assert.equal(ytAudit.passed, true, JSON.stringify(ytAudit.gates));
  assert.equal(ytAudit.score, 100);
  const ytHtml = fs.readFileSync(ytComp.outputPath, 'utf8');
  assert.ok(ytHtml.includes('Kerem Dev YouTube'));
  assert.ok(ytHtml.includes('data-component="youtube-lower-third"'));
  assert.ok(ytHtml.includes('data-component="code-terminal"'));

  // Compose & audit Katman 9:16 video
  const katComp = composeFromProfile(multiStudioDir, 'katman-mobile');
  const katAudit = auditProject(katComp.outputPath);
  assert.equal(katAudit.passed, true, JSON.stringify(katAudit.gates));
  assert.equal(katAudit.score, 100);
  const katHtml = fs.readFileSync(katComp.outputPath, 'utf8');
  assert.ok(katHtml.includes('#F0B44C'));
  assert.ok(katHtml.includes('#111823'));
  assert.ok(katHtml.includes('sample-screen.png'));
});

await test('Test 8: Audio Beat Analyzer & Raw Video Auto-Cut remove dead-air silence cleanly', () => {
  const mockBeats = generateMockBeats({ duration: 10, bpm: 120 });
  assert.equal(mockBeats.estimatedBpm, 120);
  assert.ok(mockBeats.beats.length >= 10);

  const hasFfmpeg = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }).status === 0;
  if (hasFfmpeg) {
    // 8A: Generate synthetic rhythmic audio (3 tone bursts + 2 silence gaps)
    const wavPath = path.join(tmpRoot, 'rhythmic.wav');
    const wavGen = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-t', '0.4', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100',
        '-t', '0.6', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono',
        '-t', '0.4', '-f', 'lavfi', '-i', 'sine=frequency=660:sample_rate=44100',
        '-t', '0.6', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono',
        '-t', '0.4', '-f', 'lavfi', '-i', 'sine=frequency=880:sample_rate=44100',
        '-filter_complex', '[0:a][1:a][2:a][3:a][4:a]concat=n=5:v=0:a=1[a]',
        '-map', '[a]',
        wavPath
      ],
      { encoding: 'utf8' }
    );
    assert.equal(wavGen.status, 0, wavGen.stderr);

    const audioAnalysis = analyzeAudio(wavPath);
    assert.ok(audioAnalysis.duration >= 2.2);
    assert.ok(audioAnalysis.beatCount >= 2, `Expected >=2 beats, got ${JSON.stringify(audioAnalysis)}`);
    assert.ok(audioAnalysis.silences.length >= 2, `Expected >=2 silences, got ${JSON.stringify(audioAnalysis)}`);

    // 8B: Generate 3-second raw talking-head video with a 1.2s silent middle pause and test auto-cut
    const rawMp4 = path.join(tmpRoot, 'raw-talking.mp4');
    const cleanMp4 = path.join(tmpRoot, 'clean-talking.mp4');
    const rawGen = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-t', '3.0', '-f', 'lavfi', '-i', 'color=c=#111823:s=320x180:r=24',
        '-t', '0.9', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100',
        '-t', '1.2', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono',
        '-t', '0.9', '-f', 'lavfi', '-i', 'sine=frequency=520:sample_rate=44100',
        '-filter_complex', '[1:a][2:a][3:a]concat=n=3:v=0:a=1[a]',
        '-map', '0:v',
        '-map', '[a]',
        '-pix_fmt', 'yuv420p',
        '-c:v', 'libx264',
        '-c:a', 'aac',
        rawMp4
      ],
      { encoding: 'utf8' }
    );
    assert.equal(rawGen.status, 0, rawGen.stderr);

    const cutRes = autoCutVideo({
      videoPath: rawMp4,
      output: cleanMp4,
      minSilence: 0.5,
      normalize: true
    });
    assert.ok(fs.existsSync(cleanMp4));
    assert.ok(cutRes.originalDuration >= 2.8);
    assert.ok(
      cutRes.newDuration < cutRes.originalDuration - 0.5,
      `Expected dead-air removal (< ${cutRes.originalDuration - 0.5}s), got ${JSON.stringify(cutRes)}`
    );
    assert.ok(cutRes.removedSeconds >= 0.5);
    assert.equal(cutRes.keptSegments.length, 2);
  }
});

await test('Test 9: oklch() support, Repo Harvester, Cross-Video History Ledger & Procedural Sound Pass', async () => {
  // 9A: Verify oklch() and hsl() normalization
  const oklchHex = normalizeColorToHex('oklch(0.75 0.16 75)');
  assert.ok(/^#[0-9A-F]{6}$/.test(oklchHex), `Expected valid hex from oklch, got ${oklchHex}`);
  assert.equal(normalizeColorToHex('hsl(220, 80%, 55%)'), '#306EE8');

  // 9B: Synthetic multi-file repo harvest + real wearcast repo check when available
  const synthRepo = path.join(tmpRoot, 'synth-app-repo');
  fs.mkdirSync(path.join(synthRepo, 'appstore/screenshots'), { recursive: true });
  fs.writeFileSync(
    path.join(synthRepo, 'Theme.swift'),
    `struct Theme { let background = 0x11100E; let primary = 0xD4934E; let text = 0xFAF7EE; }`
  );
  fs.writeFileSync(
    path.join(synthRepo, 'README.md'),
    `# SynthApp\n\n> Quiet daily clarity in seconds.\n\n- **Zero Clutter** fast flow\n- **Privacy First** local storage\n`
  );
  fs.writeFileSync(path.join(synthRepo, 'AppIcon.png'), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  fs.writeFileSync(path.join(synthRepo, 'appstore/screenshots/01-home.png'), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));

  const harvested = harvestRepo(synthRepo, { format: '9:16', lang: 'en' });
  assert.equal(harvested.brandName, 'SynthApp');
  assert.equal(harvested.colors.background, '#11100E');
  assert.equal(harvested.colors.primary, '#D4934E');
  assert.ok(harvested.iconPath);
  assert.equal(harvested.screenshotPaths.length, 1);

  if (fs.existsSync('/Users/keremsahin/Desktop/wearcast')) {
    const wearcastHarvest = harvestRepo('/Users/keremsahin/Desktop/wearcast', {
      format: '9:16',
      lang: 'tr'
    });
    assert.equal(wearcastHarvest.brandName, 'Katman');
    assert.equal(wearcastHarvest.colors.primary, '#F0B44C');
    assert.ok(wearcastHarvest.iconPath);
    assert.ok(wearcastHarvest.screenshotPaths.length >= 4);
  }

  // 9C: Cross-Video Memory Ledger rotates transitions & sound palette across runs + generates soundtrack.wav
  const ledgerStudio = path.join(tmpRoot, 'ledger-studio');
  await scaffoldEngine({ target: ledgerStudio, preset: 'kinetic-reels', lang: 'tr' });
  await createProfile(ledgerStudio, {
    id: 'synth-app',
    preset: 'kinetic-reels',
    aspect: '9:16',
    lang: 'en',
    repoPath: synthRepo,
    components: 'device-mockup,typing-bar,cursor-demo,signature-outro'
  });

  const run1 = composeFromProfile(ledgerStudio, 'synth-app');
  const run2 = composeFromProfile(ledgerStudio, 'synth-app');

  assert.notDeepEqual(run1.transitions, run2.transitions, 'Expected cross-video history rotation on transitions');
  assert.notEqual(run1.soundStyle, run2.soundStyle, 'Expected cross-video rotation on music style');

  const historyPath = path.join(ledgerStudio, 'profiles/synth-app/history.json');
  const history = JSON.parse(fs.readFileSync(historyPath, 'utf8'));
  assert.equal(history.length, 2);

  assert.ok(fs.existsSync(run2.soundtrackPath));
  const wavBuf = fs.readFileSync(run2.soundtrackPath);
  assert.equal(wavBuf.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.ok(wavBuf.length > 44);
  assert.equal(run2.riskTimestamps.length, 5);

  const audit1 = auditProject(run1.outputPath);
  const audit2 = auditProject(run2.outputPath);
  assert.equal(audit1.passed, true, JSON.stringify(audit1.gates));
  assert.equal(audit2.passed, true, JSON.stringify(audit2.gates));
  assert.equal(audit1.score, 100);
  assert.equal(audit2.score, 100);

  // 9D: Standalone sound-pass CLI check
  const standaloneSound = generateSoundtrack({
    style: 'oud-hicaz',
    htmlPath: run2.outputPath,
    output: path.join(tmpRoot, 'oud-test.wav')
  });
  assert.equal(standaloneSound.bpm, 84);
  assert.ok(standaloneSound.eventsLayered >= 3);
  assert.equal(standaloneSound.riskTimestamps.length, 5);
});

fs.rmSync(tmpRoot, { recursive: true, force: true });
console.log(`\nAll ${passedCount} test suites finished (exitCode=${process.exitCode || 0}).`);
