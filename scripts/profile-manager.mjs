#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  parseCliArgs,
  writeFileSafe,
  getDimensionsForAspect
} from './lib/shared.mjs';
import {
  ENGINE_PRESETS,
  buildPresetFrameMd,
  buildPresetStyleMd,
  parseFrameMdOverrides
} from './lib/presets.mjs';
import { runExtractBrand } from './extract-brand.mjs';
import { analyzeVideoFile, buildStyleMd, buildStoryboardRecipe } from './reverse-engineer-video.mjs';
import { analyzeAudio } from './analyze-audio.mjs';
import { getComponentsCss, renderComponentBlock } from './components-registry.mjs';
import { harvestRepo } from './harvest-repo.mjs';
import { generateSoundtrack, SOUND_STYLES } from './sound-pass.mjs';

const TRANSITIONS_POOL = [
  'scale-pop-hook',
  'clip-wipe-right',
  '3d-perspective-tilt',
  'iris-zoom-lock',
  'kinetic-slide-x',
  'blur-morph-zoom',
  'split-curtain-reveal',
  'camera-pan-up'
];

function slugifyId(raw) {
  return (
    String(raw || 'default')
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'default'
  );
}

function copyAssetsIntoProfile(assetInputs, profileAssetsDir) {
  const copied = [];
  if (!assetInputs) return copied;
  const items = Array.isArray(assetInputs)
    ? assetInputs
    : String(assetInputs)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

  fs.mkdirSync(profileAssetsDir, { recursive: true });
  for (const item of items) {
    const abs = path.resolve(item);
    if (!fs.existsSync(abs)) continue;
    const stat = fs.statSync(abs);
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(abs)) {
        const srcFile = path.join(abs, entry);
        if (fs.statSync(srcFile).isFile()) {
          const destFile = path.join(profileAssetsDir, entry);
          fs.copyFileSync(srcFile, destFile);
          copied.push(entry);
        }
      }
    } else if (stat.isFile()) {
      const base = path.basename(abs);
      const destFile = path.join(profileAssetsDir, base);
      fs.copyFileSync(abs, destFile);
      copied.push(base);
    }
  }
  return copied;
}

/**
 * Create or update a brand/channel profile inside `<studioDir>/profiles/<profileId>/`.
 */
export async function createProfile(studioDir, options = {}) {
  const absStudio = path.resolve(studioDir || '.');
  const profileId = slugifyId(options.id || options.brandName || 'default');
  const profileDir = path.join(absStudio, 'profiles', profileId);
  const assetsDir = path.join(profileDir, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });

  const presetKey =
    options.preset && ENGINE_PRESETS[options.preset] ? options.preset : 'saas-launch';
  const preset = ENGINE_PRESETS[presetKey];
  const lang = options.lang === 'tr' ? 'tr' : 'en';
  const aspect = options.aspect || preset.defaultAspect;
  const type = options.type || (presetKey === 'talking-head-broll' ? 'youtube' : presetKey === 'kinetic-reels' ? 'reels' : 'product');

  let brandName = options.brandName || null;
  let frameMd = null;
  let harvestedFacts = null;
  const harvestedAssetFiles = [];

  if (options.frameMdPath && fs.existsSync(path.resolve(options.frameMdPath))) {
    frameMd = fs.readFileSync(path.resolve(options.frameMdPath), 'utf8');
  } else if (options.repoPath) {
    harvestedFacts = harvestRepo(options.repoPath, {
      format: aspect,
      lang,
      brandName
    });
    frameMd = harvestedFacts.frameMd;
    brandName = brandName || harvestedFacts.brandName;
    if (harvestedFacts.iconPath && fs.existsSync(harvestedFacts.iconPath)) {
      const iconDest = `icon${path.extname(harvestedFacts.iconPath)}`;
      fs.copyFileSync(harvestedFacts.iconPath, path.join(assetsDir, iconDest));
      harvestedAssetFiles.push(iconDest);
    }
    harvestedFacts.screenshotPaths.forEach((shotPath, idx) => {
      if (fs.existsSync(shotPath)) {
        const shotDest = `shot-${idx + 1}${path.extname(shotPath)}`;
        fs.copyFileSync(shotPath, path.join(assetsDir, shotDest));
        harvestedAssetFiles.push(shotDest);
      }
    });
  } else if (options.url || options.htmlPath) {
    const extracted = await runExtractBrand({
      url: options.url,
      htmlPath: options.htmlPath,
      cssPath: options.cssPath,
      brandName,
      format: aspect
    });
    frameMd = extracted.frameMd;
    brandName = brandName || extracted.brand.brandName;
  }

  brandName = brandName || options.id || 'Studio Profile';
  if (!frameMd) {
    frameMd = buildPresetFrameMd(preset, brandName, aspect);
  }

  let shots = preset.shots;
  let styleMd = null;
  let recipeJson = null;

  if (options.recipePath && fs.existsSync(path.resolve(options.recipePath))) {
    recipeJson = JSON.parse(fs.readFileSync(path.resolve(options.recipePath), 'utf8'));
    if (Array.isArray(recipeJson.shots) && recipeJson.shots.length >= 2) {
      shots = recipeJson.shots;
    }
  }

  if (options.styleMdPath && fs.existsSync(path.resolve(options.styleMdPath))) {
    styleMd = fs.readFileSync(path.resolve(options.styleMdPath), 'utf8');
  } else if (options.videoPath) {
    const analysis = analyzeVideoFile(options.videoPath, {
      threshold: options.threshold,
      name: `${profileId}-style`
    });
    styleMd = buildStyleMd(analysis);
    recipeJson = buildStoryboardRecipe(analysis);
    if (Array.isArray(recipeJson.shots) && recipeJson.shots.length >= 2) {
      shots = recipeJson.shots;
    }
  }

  if (!styleMd) {
    styleMd = buildPresetStyleMd(preset, shots, aspect);
  }
  if (!recipeJson) {
    recipeJson = {
      schemaVersion: '1.0.0',
      styleName: `${profileId}-preset`,
      mode: 'preset',
      meta: { ...getDimensionsForAspect(aspect), fps: 30 },
      shots
    };
  }

  let beatsJson = null;
  if (options.audioPath) {
    beatsJson = analyzeAudio(options.audioPath);
    writeFileSafe(
      path.join(profileDir, 'beats.json'),
      JSON.stringify(beatsJson, null, 2) + '\n'
    );
  }

  const copiedAssets = copyAssetsIntoProfile(options.assets, assetsDir);
  const existingAssets = fs.existsSync(assetsDir)
    ? fs.readdirSync(assetsDir).filter((f) => !f.startsWith('.'))
    : [];

  const defaultComponents = options.components
    ? String(options.components)
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
    : preset.defaultComponents;

  const profileMeta = {
    schemaVersion: '1.0.0',
    id: profileId,
    name: brandName,
    type,
    preset: presetKey,
    aspect,
    lang,
    defaultComponents,
    features: harvestedFacts?.features || [],
    trustChips: harvestedFacts?.trustChips || [],
    hookGesture: harvestedFacts?.hookGesture || null,
    iconFile: harvestedAssetFiles.find((f) => f.startsWith('icon')) || null,
    screenshots: harvestedAssetFiles.filter((f) => f.startsWith('shot-')),
    hasAudioBeats: Boolean(beatsJson || fs.existsSync(path.join(profileDir, 'beats.json'))),
    assets: [...new Set([...existingAssets, ...copiedAssets, ...harvestedAssetFiles])],
    createdAt: new Date().toISOString()
  };

  writeFileSafe(path.join(profileDir, 'profile.json'), JSON.stringify(profileMeta, null, 2) + '\n');
  writeFileSafe(path.join(profileDir, 'frame.md'), frameMd);
  writeFileSafe(path.join(profileDir, 'STYLE.md'), styleMd);
  writeFileSafe(
    path.join(profileDir, 'storyboard-recipe.json'),
    JSON.stringify(recipeJson, null, 2) + '\n'
  );

  return {
    profileDir,
    profile: profileMeta
  };
}

/**
 * List all saved brand/channel profiles inside `<studioDir>/profiles/`.
 */
export function listProfiles(studioDir) {
  const absStudio = path.resolve(studioDir || '.');
  const profilesRoot = path.join(absStudio, 'profiles');
  if (!fs.existsSync(profilesRoot)) return [];

  const dirs = fs
    .readdirSync(profilesRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const profiles = [];
  for (const dirName of dirs) {
    const metaPath = path.join(profilesRoot, dirName, 'profile.json');
    if (!fs.existsSync(metaPath)) continue;
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      profiles.push({
        ...meta,
        profileDir: path.join(profilesRoot, dirName)
      });
    } catch {
      // Skip malformed profile metadata
    }
  }
  return profiles;
}

/**
 * Compose a full, 100/100 Quality-Gate-compliant HTML composition from a saved profile and component list.
 */
export function composeFromProfile(studioDir, profileId, options = {}) {
  const absStudio = path.resolve(studioDir || '.');
  const id = slugifyId(profileId);
  const profileDir = path.join(absStudio, 'profiles', id);
  const metaPath = path.join(profileDir, 'profile.json');
  if (!fs.existsSync(metaPath)) {
    throw new Error(`Profile "${id}" not found at ${profileDir}`);
  }

  const profile = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  const frameMd = fs.readFileSync(path.join(profileDir, 'frame.md'), 'utf8');
  const recipePath = path.join(profileDir, 'storyboard-recipe.json');
  const beatsPath = path.join(profileDir, 'beats.json');

  const preset = ENGINE_PRESETS[profile.preset] || ENGINE_PRESETS['saas-launch'];
  const tokens = parseFrameMdOverrides(frameMd, preset);
  const aspect = options.aspect || profile.aspect || tokens.detectedAspect || '16:9';
  const dims = getDimensionsForAspect(aspect);
  const isVertical = aspect === '9:16';
  const lang = options.lang || profile.lang || 'en';

  const outputPath = path.resolve(
    options.output || path.join(absStudio, 'compositions', `${id}-video`, 'index.html')
  );
  const outputDir = path.dirname(outputPath);

  const componentList = options.components
    ? String(options.components)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : profile.defaultComponents || preset.defaultComponents;

  const recipe = fs.existsSync(recipePath)
    ? JSON.parse(fs.readFileSync(recipePath, 'utf8'))
    : { shots: preset.shots };
  const beatsData = fs.existsSync(beatsPath)
    ? JSON.parse(fs.readFileSync(beatsPath, 'utf8'))
    : null;

  // Map component count cleanly against available shot timings
  const sceneCount = Math.max(2, componentList.length);
  const baseShots = Array.isArray(recipe.shots) && recipe.shots.length >= sceneCount
    ? recipe.shots.slice(0, sceneCount)
    : Array.from({ length: sceneCount }, (_, idx) => {
        const dur = Number((preset.asl || 3.0).toFixed(2));
        const start = idx === 0 ? 0 : Number((idx * dur - 0.35).toFixed(2));
        return {
          index: idx + 1,
          id: `scene-${idx + 1}`,
          role: idx === 0 ? 'hook' : idx === sceneCount - 1 ? 'cta-finale' : `beat-${idx + 1}`,
          start,
          end: Number(((idx + 1) * dur).toFixed(2)),
          duration: dur,
          recommendedTransition: TRANSITIONS_POOL[idx % TRANSITIONS_POOL.length]
        };
      });

  const totalDuration = Number((baseShots[baseShots.length - 1]?.end || sceneCount * 3).toFixed(2));
  const iconAsset =
    profile.iconFile ||
    (profile.assets || []).find((a) => /^icon/i.test(a));
  const imageAsset =
    (profile.screenshots && profile.screenshots[0]) ||
    (profile.assets || []).find((a) => /\.(png|jpe?g|webp)$/i.test(a) && a !== iconAsset) ||
    iconAsset;

  const relIconSrc = iconAsset
    ? path.relative(outputDir, path.join(profileDir, 'assets', iconAsset)).replace(/\\/g, '/')
    : null;
  const relImageSrc = imageAsset
    ? path.relative(outputDir, path.join(profileDir, 'assets', imageAsset)).replace(/\\/g, '/')
    : null;

  // Cross-Video Memory Ledger: rotate transitions and musical palette across renders
  const historyPath = path.join(profileDir, 'history.json');
  let history = [];
  if (fs.existsSync(historyPath)) {
    try {
      history = JSON.parse(fs.readFileSync(historyPath, 'utf8'));
      if (!Array.isArray(history)) history = [];
    } catch {
      history = [];
    }
  }
  const runIndex = history.length;
  const transitionOffset = runIndex % TRANSITIONS_POOL.length;
  const soundPaletteList = Object.keys(SOUND_STYLES);
  const chosenSoundStyle =
    options.soundStyle || soundPaletteList[runIndex % soundPaletteList.length];

  const sceneSections = [];
  const sceneAnimBlocks = [];
  const usedTransitions = [];

  for (let i = 0; i < sceneCount; i += 1) {
    const compName = componentList[i % componentList.length];
    const shot = baseShots[i];
    const transition = TRANSITIONS_POOL[(transitionOffset + i) % TRANSITIONS_POOL.length];
    usedTransitions.push(transition);
    const sceneId = `scene-${i + 1}`;
    const startSec = i === 0 ? 0 : Number(Math.max(0.5, shot.start).toFixed(2));

    const innerHtml = renderComponentBlock(compName, {
      lang,
      isScene1: i === 0,
      brandName: profile.name,
      badgeCarry: 'hero-pill',
      badgeCarryFrom: i > 0 ? baseShots[i - 1].id : null,
      carry: 'stage-card',
      carryFrom: i > 0 ? baseShots[i - 1].id : null,
      props: {
        ...(compName === 'device-mockup' && relImageSrc ? { imageSrc: relImageSrc } : {}),
        ...(compName === 'signature-outro'
          ? {
              ...(relIconSrc ? { iconSrc: relIconSrc } : {}),
              ...(profile.features?.length ? { features: profile.features.slice(0, 3) } : {}),
              ...(profile.trustChips?.length ? { trust: profile.trustChips.slice(0, 3) } : {}),
              ...(tokens.extractedTagline && tokens.extractedTagline.split(/\s+/).length <= 12
                ? { subtitle: tokens.extractedTagline }
                : {})
            }
          : {}),
        ...(i === 0 && profile.hookGesture && profile.hookGesture.split(/\s+/).length <= 12
          ? { subtitle: profile.hookGesture }
          : i === 0 && tokens.extractedTagline && tokens.extractedTagline.split(/\s+/).length <= 12
            ? { subtitle: tokens.extractedTagline }
            : {})
      }
    });

    sceneSections.push(`
      <section
        id="${sceneId}"
        class="scene"
        data-scene="${shot.role || sceneId}"
        data-component="${compName}"
        data-start="${startSec}"
        data-duration="${shot.duration}"
        data-transition="${transition}"
      >
        ${innerHtml}
      </section>`);

    if (i === 0) {
      sceneAnimBlocks.push(`
        .from('#scene-1 .comp-heading', { scale: 0.96, y: 16, duration: 0.6, ease: 'expo.out' }, 0)
        .to('#scene-1', { opacity: 0, scale: 1.05, filter: 'blur(8px)', duration: 0.45, ease: 'power4.inOut' }, ${Math.max(1.2, (shot.end || 3) - 0.35).toFixed(2)})`);
    } else {
      const enterMap = [
        "{ opacity: 0, clipPath: 'inset(0 100% 0 0)', filter: 'blur(6px)' }, { opacity: 1, clipPath: 'inset(0 0% 0 0)', filter: 'blur(0px)', duration: 0.65, ease: 'expo.out' }",
        "{ opacity: 0, rotationX: 12, yPercent: 10, filter: 'blur(6px)' }, { opacity: 1, rotationX: 0, yPercent: 0, filter: 'blur(0px)', duration: 0.7, ease: 'power4.inOut' }",
        "{ opacity: 0, clipPath: 'circle(0% at 50% 50%)', scale: 0.94 }, { opacity: 1, clipPath: 'circle(100% at 50% 50%)', scale: 1, duration: 0.75, ease: 'expo.out' }"
      ];
      const enterArgs = enterMap[(i - 1) % enterMap.length];
      sceneAnimBlocks.push(`
        .fromTo('#${sceneId}', ${enterArgs}, '-=0.35')`);
      if (i < sceneCount - 1) {
        sceneAnimBlocks.push(`
        .to('#${sceneId}', { opacity: 0, xPercent: -8, filter: 'blur(8px)', duration: 0.45, ease: 'power4.inOut' }, ${Math.max(startSec + 1.0, (shot.end || startSec + 3) - 0.35).toFixed(2)})`);
      }
    }
  }

  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${profile.name} — ${id}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=${encodeURIComponent(tokens.displayFont)}:wght@700;800&family=${encodeURIComponent(tokens.bodyFont)}:wght@400;600;700&family=${encodeURIComponent(tokens.monoFont)}:wght@600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: ${tokens.colors.background};
      --surface: ${tokens.colors.surface};
      --fg: ${tokens.colors.foreground};
      --primary: ${tokens.colors.primary};
      --secondary: ${tokens.colors.secondary};
      --font-display: '${tokens.displayFont}', system-ui, sans-serif;
      --font-body: '${tokens.bodyFont}', system-ui, sans-serif;
      --font-mono: '${tokens.monoFont}', monospace;
      --stage-w: ${dims.width}px;
      --stage-h: ${dims.height}px;
      --safe-x: ${Math.round(dims.width * 0.08)}px;
      --safe-y: ${Math.round(dims.height * 0.08)}px;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%;
      height: 100%;
      background: #04060A;
      color: var(--fg);
      font-family: var(--font-body);
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    #composition-stage {
      position: relative;
      width: var(--stage-w);
      height: var(--stage-h);
      background:
        radial-gradient(circle at 18% 18%, color-mix(in srgb, var(--primary) 22%, transparent), transparent 55%),
        radial-gradient(circle at 82% 82%, color-mix(in srgb, var(--secondary) 16%, transparent), transparent 52%),
        var(--bg);
      overflow: hidden;
      transform-origin: center center;
    }
    #camera-rig {
      position: relative;
      width: 100%;
      height: 100%;
      perspective: 1400px;
      transform-style: preserve-3d;
    }
    .scene {
      position: absolute;
      inset: 0;
      padding: var(--safe-y) var(--safe-x);
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: ${isVertical ? '32px' : '26px'};
      will-change: transform, opacity, clip-path, filter;
    }
    #scene-1 { opacity: 1; z-index: 4; }
    ${Array.from({ length: sceneCount - 1 }, (_, k) => `#scene-${k + 2}`).join(', ')} {
      opacity: 0;
      pointer-events: none;
    }
    ${getComponentsCss(isVertical)}
  </style>
</head>
<body>
  <svg width="0" height="0" style="position:absolute" aria-hidden="true">
    <defs>
      <filter id="motion-blur">
        <feGaussianBlur in="SourceGraphic" stdDeviation="6 0" />
      </filter>
    </defs>
  </svg>

  <main
    id="composition-stage"
    data-composition="${id}"
    data-profile="${id}"
    data-fps="30"
    data-duration="${totalDuration}"
  >
    <div id="camera-rig" data-camera-rig="true">
      ${sceneSections.join('\n')}
    </div>
  </main>

  <script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
  <script>
    (function () {
      const stage = document.getElementById('composition-stage');
      function fitStage() {
        const scale = Math.min(window.innerWidth / ${dims.width}, window.innerHeight / ${dims.height});
        stage.style.transform = 'scale(' + Math.min(scale, 1) + ')';
      }
      fitStage();
      window.addEventListener('resize', fitStage);

      window.__beats = ${JSON.stringify(beatsData ? beatsData.beats : [])};

      const g = window.gsap || {
        timeline: () => ({
          from: function () { return this; },
          fromTo: function () { return this; },
          to: function () { return this; },
          seek: function () {},
          play: function () {},
          pause: function () {}
        })
      };

      const master = g.timeline({ paused: true });
      master${sceneAnimBlocks.join('')};

      window.__timelines = { main: master };
      window.__seekTo = function (seconds) {
        master.seek(seconds, false);
      };
      window.renderFrame = function (frameIndex, fps) {
        master.seek(frameIndex / (fps || 30), false);
      };
    })();
  </script>
</body>
</html>
`;

  const writtenPath = writeFileSafe(outputPath, html);

  let soundReport = null;
  if (!options.skipAudio) {
    soundReport = generateSoundtrack({
      style: chosenSoundStyle,
      htmlPath: writtenPath,
      duration: totalDuration,
      output: path.join(outputDir, 'soundtrack.wav'),
      reportPath: path.join(outputDir, 'sound-report.json')
    });
  }

  history.push({
    run: runIndex + 1,
    timestamp: new Date().toISOString(),
    outputPath: writtenPath,
    transitions: usedTransitions,
    components: componentList,
    soundStyle: chosenSoundStyle,
    riskTimestamps: soundReport ? soundReport.riskTimestamps : []
  });
  writeFileSafe(historyPath, JSON.stringify(history, null, 2) + '\n');

  return {
    outputPath: writtenPath,
    profileId: id,
    brandName: profile.name,
    aspect,
    components: componentList,
    transitions: usedTransitions,
    soundStyle: chosenSoundStyle,
    soundtrackPath: soundReport ? soundReport.outputWav : null,
    soundReportPath: soundReport ? path.join(outputDir, 'sound-report.json') : null,
    riskTimestamps: soundReport ? soundReport.riskTimestamps : [],
    duration: totalDuration
  };
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('profile-manager.mjs')
) {
  const { flags, positionals } = parseCliArgs(process.argv.slice(2));
  const sub = positionals[0];
  const studioTarget = flags.target || '.';

  try {
    if (sub === 'list') {
      const profiles = listProfiles(studioTarget);
      if (flags.json) console.log(JSON.stringify(profiles, null, 2));
      else {
        console.log(`\nProfiles in ${path.resolve(studioTarget)}:`);
        for (const p of profiles) {
          console.log(`  - ${p.id} (${p.name}) | ${p.aspect} | preset=${p.preset} | components=${p.defaultComponents?.join(',')}`);
        }
        console.log('');
      }
    } else if (sub === 'create') {
      const id = flags.id || positionals[1];
      if (!id) throw new Error('Provide profile id: profile create <id>');
      const res = await createProfile(studioTarget, {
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
    } else if (sub === 'compose') {
      const id = flags.id || positionals[1];
      if (!id) throw new Error('Provide profile id: profile compose <id>');
      const res = composeFromProfile(studioTarget, id, {
        components: flags.components,
        aspect: flags.aspect,
        lang: flags.lang,
        soundStyle: flags['sound-style'],
        skipAudio: Boolean(flags['skip-audio']),
        output: flags.output
      });
      if (flags.json) console.log(JSON.stringify(res, null, 2));
      else console.log(`Composed "${res.profileId}" (${res.aspect}, ${res.duration}s) -> ${res.outputPath}`);
    } else {
      console.log('Usage: node ./scripts/profile-manager.mjs <create|list|compose> [id] [--target <dir>] [options]');
    }
  } catch (err) {
    console.error(`profile-manager error: ${err.message}`);
    process.exit(1);
  }
}
