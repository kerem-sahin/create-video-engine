#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  parseCliArgs,
  resolveHtmlEntry,
  parseAttributes,
  stripHtmlTags
} from './lib/shared.mjs';

/**
 * Extract top-level scene elements from HTML using tag balancing so nested wrappers are preserved cleanly.
 */
export function extractScenes(html) {
  const scenes = [];
  const openTagRegex = /<(section|div|article|main)\b([^>]*)>/gi;
  let match;
  let lastEnd = -1;

  while ((match = openTagRegex.exec(html)) !== null) {
    if (match.index < lastEnd) continue;

    const tagName = match[1].toLowerCase();
    const attrStr = match[2] || '';
    const attrs = parseAttributes(attrStr);
    const classList = (attrs.class || '').split(/\s+/).filter(Boolean);
    const isScene =
      tagName === 'section' ||
      attrs['data-scene'] !== undefined ||
      classList.includes('scene');

    if (!isScene) continue;

    // Balance nested tags of the same tagName to find the matching closing tag.
    const nestedTagRegex = new RegExp(`<\\/?${tagName}\\b[^>]*>`, 'gi');
    nestedTagRegex.lastIndex = match.index + match[0].length;
    let depth = 1;
    let closeEnd = html.length;
    let innerEnd = html.length;
    let nested;

    while ((nested = nestedTagRegex.exec(html)) !== null) {
      const token = nested[0];
      if (token.startsWith('</')) {
        depth -= 1;
        if (depth === 0) {
          innerEnd = nested.index;
          closeEnd = nested.index + token.length;
          break;
        }
      } else if (!token.endsWith('/>')) {
        depth += 1;
      }
    }

    const innerHtml = html.slice(match.index + match[0].length, innerEnd);
    const fullHtml = html.slice(match.index, closeEnd);
    const id = attrs.id || attrs['data-scene'] || `scene-${scenes.length + 1}`;

    scenes.push({
      index: scenes.length + 1,
      id,
      tagName,
      attrs,
      classList,
      innerHtml,
      fullHtml,
      startIndex: match.index,
      endIndex: closeEnd
    });

    lastEnd = closeEnd;
  }

  return scenes;
}

/**
 * Extract inline <style> blocks and <script> blocks from HTML.
 */
function extractCodeBlocks(html) {
  const styles = [];
  const scripts = [];
  const styleRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  const scriptRe = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = styleRe.exec(html)) !== null) styles.push(m[1]);
  while ((m = scriptRe.exec(html)) !== null) {
    if (m[1].trim()) scripts.push(m[1]);
  }
  return {
    cssText: styles.join('\n'),
    jsText: scripts.join('\n')
  };
}

/**
 * Inspect an image snapshot (.ppm or .png) to verify the rendered first frame is not blank/solid.
 */
export function inspectSnapshotFile(snapshotPath) {
  const abs = path.resolve(snapshotPath);
  if (!fs.existsSync(abs)) {
    return { checked: true, passed: false, reason: `Snapshot file not found: ${abs}` };
  }

  const buf = fs.readFileSync(abs);
  if (buf.length < 64) {
    return { checked: true, passed: false, reason: `Snapshot file too small (${buf.length} bytes)` };
  }

  const ext = path.extname(abs).toLowerCase();
  if (ext === '.ppm') {
    return inspectPpmBuffer(buf);
  }
  if (ext === '.png') {
    return inspectPngBuffer(buf);
  }

  return {
    checked: true,
    passed: buf.length > 512,
    format: ext || 'binary',
    byteLength: buf.length,
    reason: buf.length > 512 ? 'Snapshot file size looks valid' : 'Snapshot payload unusually small'
  };
}

function evaluatePixelSamples(samples) {
  if (!samples.length) {
    return { checked: true, passed: false, reason: 'No pixels sampled from snapshot' };
  }
  let sum = 0;
  for (const val of samples) sum += val;
  const mean = sum / samples.length;

  let sqDiff = 0;
  for (const val of samples) sqDiff += (val - mean) ** 2;
  const stdDev = Math.sqrt(sqDiff / samples.length);

  const isBlank = stdDev < 1.5;
  const isAllDark = mean < 4 && stdDev < 2.5;
  const isAllWhite = mean > 251 && stdDev < 2.5;

  if (isAllDark || isAllWhite || isBlank) {
    return {
      checked: true,
      passed: false,
      meanLuminance: Number(mean.toFixed(2)),
      stdDev: Number(stdDev.toFixed(2)),
      reason: `Snapshot appears visually blank/uniform (mean=${mean.toFixed(1)}, stdDev=${stdDev.toFixed(2)})`
    };
  }

  return {
    checked: true,
    passed: true,
    meanLuminance: Number(mean.toFixed(2)),
    stdDev: Number(stdDev.toFixed(2)),
    reason: 'Snapshot contains distinct visual content at frame 1'
  };
}

function inspectPpmBuffer(buf) {
  const headerText = buf.subarray(0, Math.min(buf.length, 256)).toString('ascii');
  const match = /^(P6|P3)\s+(?:#[^\n]*\n\s*)*(\d+)\s+(\d+)\s+(\d+)\s/m.exec(headerText);
  if (!match) {
    return { checked: true, passed: false, reason: 'Invalid PPM header' };
  }
  const magic = match[1];
  const width = Number(match[2]);
  const height = Number(match[3]);
  const samples = [];

  if (magic === 'P6') {
    const dataOffset = headerText.indexOf(match[0]) + match[0].length;
    const step = Math.max(3, Math.floor((buf.length - dataOffset) / 600) * 3);
    for (let i = dataOffset; i + 2 < buf.length; i += step) {
      samples.push(0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2]);
    }
  } else {
    const nums = buf
      .subarray(headerText.indexOf(match[0]) + match[0].length)
      .toString('ascii')
      .trim()
      .split(/\s+/)
      .map(Number);
    for (let i = 0; i + 2 < nums.length; i += 3) {
      samples.push(0.2126 * nums[i] + 0.7152 * nums[i + 1] + 0.0722 * nums[i + 2]);
    }
  }

  return { width, height, format: 'ppm', ...evaluatePixelSamples(samples) };
}

function inspectPngBuffer(buf) {
  const pngSig = '89504e470d0a1a0a';
  if (buf.subarray(0, 8).toString('hex') !== pngSig) {
    return { checked: true, passed: false, reason: 'Invalid PNG signature' };
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 8;
  let colorType = 2;
  const idatChunks = [];

  while (offset + 8 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString('ascii');
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd > buf.length) break;

    if (type === 'IHDR' && length >= 13) {
      width = buf.readUInt32BE(dataStart);
      height = buf.readUInt32BE(dataStart + 4);
      bitDepth = buf[dataStart + 8];
      colorType = buf[dataStart + 9];
    } else if (type === 'IDAT') {
      idatChunks.push(buf.subarray(dataStart, dataEnd));
    } else if (type === 'IEND') {
      break;
    }
    offset = dataEnd + 4;
  }

  if (!width || !height) {
    return { checked: true, passed: false, reason: 'Missing valid PNG IHDR dimensions' };
  }

  // Decode standard 8-bit RGB/RGBA/Grayscale PNGs to inspect actual pixel variance.
  const bppMap = { 0: 1, 2: 3, 4: 2, 6: 4 };
  const bpp = bppMap[colorType];
  if (bitDepth === 8 && bpp && idatChunks.length > 0) {
    try {
      const raw = zlib.inflateSync(Buffer.concat(idatChunks));
      const stride = width * bpp + 1;
      if (raw.length >= stride * height) {
        const samples = [];
        const rowStep = Math.max(1, Math.floor(height / 32));
        const colStep = Math.max(1, Math.floor(width / 32));
        let prevRow = new Uint8Array(width * bpp);

        for (let y = 0; y < height; y += 1) {
          const rowStart = y * stride;
          const filter = raw[rowStart];
          const currRow = new Uint8Array(width * bpp);
          for (let x = 0; x < width * bpp; x += 1) {
            const val = raw[rowStart + 1 + x];
            const a = x >= bpp ? currRow[x - bpp] : 0;
            const b = prevRow[x];
            const c = x >= bpp ? prevRow[x - bpp] : 0;
            let decoded = val;
            if (filter === 1) decoded = (val + a) & 0xff;
            else if (filter === 2) decoded = (val + b) & 0xff;
            else if (filter === 3) decoded = (val + ((a + b) >> 1)) & 0xff;
            else if (filter === 4) {
              const p = a + b - c;
              const pa = Math.abs(p - a);
              const pb = Math.abs(p - b);
              const pc = Math.abs(p - c);
              const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
              decoded = (val + pr) & 0xff;
            }
            currRow[x] = decoded;
          }

          if (y % rowStep === 0) {
            for (let px = 0; px < width; px += colStep) {
              const base = px * bpp;
              if (bpp >= 3) {
                samples.push(
                  0.2126 * currRow[base] + 0.7152 * currRow[base + 1] + 0.0722 * currRow[base + 2]
                );
              } else {
                samples.push(currRow[base]);
              }
            }
          }
          prevRow = currRow;
        }
        return { width, height, format: 'png', ...evaluatePixelSamples(samples) };
      }
    } catch {
      // Fallback below if PNG uses interlacing or unsupported filter stream.
    }
  }

  const totalIdat = idatChunks.reduce((acc, chunk) => acc + chunk.length, 0);
  const minExpected = Math.max(120, Math.floor((width * height) / 4000));
  const passed = totalIdat >= minExpected;
  return {
    checked: true,
    passed,
    width,
    height,
    format: 'png-compressed',
    idatBytes: totalIdat,
    reason: passed
      ? 'PNG frame dimensions and entropy look valid'
      : `PNG IDAT payload (${totalIdat} bytes) is suspiciously uniform for ${width}x${height}`
  };
}

/**
 * Gate 1: First-Frame Hook Gate (inspired by brag).
 */
function runFirstFrameGate(html, scenes, cssText, jsText, snapshotPath) {
  const issues = [];
  const checks = [];
  const firstScene = scenes[0];

  const hookContent = firstScene ? firstScene.innerHtml : html;
  const hasFocalTag =
    /<(h1|h2|svg|img|video|canvas)\b/i.test(hookContent) ||
    /data-hook|data-hero|data-metric|class\s*=\s*["'][^"']*(?:hero|hook|badge|headline)/i.test(
      hookContent
    );
  const hookText = stripHtmlTags(hookContent);
  const hasVisualElement = /<(svg|img|video|canvas)\b/i.test(hookContent);
  const hasHook = hasFocalTag && (hookText.length >= 2 || hasVisualElement);

  checks.push({ name: 'scene1-focal-hook', passed: hasHook });
  if (!hasHook) {
    issues.push(
      'Scene 1 lacks a focal hook element (<h1>, <h2>, [data-hook], <svg>, <img>, or headline text).'
    );
  }

  let hasZeroOpacityTrap = false;
  if (firstScene) {
    const inlineStyle = (firstScene.attrs.style || '').toLowerCase();
    if (/opacity\s*:\s*0(?:\s*;|\s*$)|visibility\s*:\s*hidden|display\s*:\s*none/.test(inlineStyle)) {
      hasZeroOpacityTrap = true;
    }

    const startAttr = parseFloat(firstScene.attrs['data-start'] || '0');
    if (!Number.isNaN(startAttr) && startAttr > 0.15) {
      hasZeroOpacityTrap = true;
    }

    // Check CSS hiding Scene 1 itself at t=0.
    const selectorCandidates = [
      `#${firstScene.id}`,
      firstScene.attrs['data-scene'] ? `[data-scene="${firstScene.attrs['data-scene']}"]` : null,
      ...firstScene.classList.filter((c) => c !== 'scene').map((c) => `.${c}`)
    ].filter(Boolean);

    for (const sel of selectorCandidates) {
      const escaped = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const cssHideRe = new RegExp(`${escaped}\\s*\\{[^}]*opacity\\s*:\\s*0(?:[;\\s}])`, 'i');
      if (cssHideRe.test(cssText)) {
        const setsVisibleAtZero = new RegExp(
          `\\.set\\(\\s*["']${escaped}["'][^)]*opacity\\s*:\\s*1`,
          'i'
        ).test(jsText);
        if (!setsVisibleAtZero) {
          hasZeroOpacityTrap = true;
        }
      }

      // Check gsap.from / gsap.fromTo targeting Scene 1 wrapper with opacity: 0 at t=0.
      const gsapFromZeroRe = new RegExp(
        `gsap\\.from(?:To)?\\(\\s*["']${escaped}["'][^;]*?(?:opacity|autoAlpha)\\s*:\\s*0`,
        'i'
      );
      const tlFromZeroRe = new RegExp(
        `\\.(?:from|fromTo)\\(\\s*["']${escaped}["'][^;]*?(?:opacity|autoAlpha)\\s*:\\s*0`,
        'i'
      );
      if (gsapFromZeroRe.test(jsText) || tlFromZeroRe.test(jsText)) {
        hasZeroOpacityTrap = true;
      }
    }

    // Check if an explicit first-frame delay hides the headline hook.
    const delayedHeroRe =
      /\.(?:from|fromTo|to)\(\s*["'][^"']*(?:hero|hook|headline|h1|scene-?1)[^"']*["'][^;]*(?:opacity|autoAlpha)\s*:\s*0[^;]*delay\s*:\s*(0\.[2-9]\d*|[1-9]\d*(?:\.\d+)?)/i;
    if (delayedHeroRe.test(jsText)) {
      hasZeroOpacityTrap = true;
    }
  } else {
    hasZeroOpacityTrap = true;
  }

  checks.push({ name: 't0-visibility-check', passed: !hasZeroOpacityTrap });
  if (hasZeroOpacityTrap) {
    issues.push(
      'First frame (t=0s) hides Scene 1 or delays the primary hook (opacity: 0 / data-start > 0.15 / delayed hero).'
    );
  }

  let snapshotReport = { checked: false, passed: true };
  if (snapshotPath) {
    snapshotReport = inspectSnapshotFile(snapshotPath);
    checks.push({ name: 'snapshot-pixel-check', passed: snapshotReport.passed });
    if (!snapshotReport.passed) {
      issues.push(snapshotReport.reason);
    }
  }

  return {
    passed: hasHook && !hasZeroOpacityTrap && snapshotReport.passed,
    checks,
    issues,
    details: {
      firstSceneId: firstScene ? firstScene.id : null,
      hookPreview: hookText.slice(0, 80),
      snapshot: snapshotReport
    }
  };
}

/**
 * Infer a scene's transition signature from data-transition or JS tween properties.
 */
function detectSceneTransition(scene, jsText) {
  if (scene.attrs['data-transition']) {
    return scene.attrs['data-transition'].trim().toLowerCase();
  }

  const selectors = [
    `#${scene.id}`,
    scene.attrs['data-scene'] ? `[data-scene="${scene.attrs['data-scene']}"]` : null,
    ...scene.classList.filter((c) => c !== 'scene').map((c) => `.${c}`)
  ].filter(Boolean);

  for (const sel of selectors) {
    const escaped = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const tweenRe = new RegExp(
      `(?:gsap|\\w+)\\.(?:from|fromTo|to)\\(\\s*["']${escaped}["']([\\s\\S]{0,400}?)\\)`,
      'i'
    );
    const match = tweenRe.exec(jsText);
    if (match) {
      const body = match[1];
      if (/clipPath/i.test(body)) return 'clip-wipe';
      if (/rotation[XY]/i.test(body)) return '3d-flip';
      if (/scale/i.test(body)) return 'scale-zoom';
      if (/\bxPercent|\bx\s*:/i.test(body)) return 'slide-x';
      if (/\byPercent|\by\s*:/i.test(body)) return 'slide-y';
      if (/filter.*blur/i.test(body)) return 'blur-dissolve';
      if (/opacity|autoAlpha/i.test(body)) return 'fade';
    }
  }

  return 'unspecified';
}

/**
 * Gate 2: Transition Variety Audit (inspired by saas-motion-kit).
 */
function runVarietyGate(html, scenes, jsText, minVarietyRatio) {
  const issues = [];
  const isSingleSceneIntentional = /data-single-scene\s*=\s*["']true["']/i.test(html);

  if (scenes.length === 0) {
    return {
      passed: false,
      score: 0,
      transitions: [],
      consecutiveRepeats: [],
      issues: ['No scenes found. Use <section data-scene="..."> or .scene containers.']
    };
  }

  if (scenes.length === 1 && !isSingleSceneIntentional) {
    return {
      passed: false,
      score: 0,
      transitions: [{ sceneId: scenes[0].id, transition: detectSceneTransition(scenes[0], jsText) }],
      consecutiveRepeats: [],
      issues: [
        'Only 1 scene found without data-single-scene="true". Multi-scene pacing requires >= 2 scenes.'
      ]
    };
  }

  const transitions = scenes.map((scene) => ({
    sceneId: scene.id,
    transition: detectSceneTransition(scene, jsText)
  }));

  const unspecified = transitions.filter((t) => t.transition === 'unspecified');
  if (unspecified.length > 0) {
    issues.push(
      `Scenes missing explicit or detectable transitions: ${unspecified.map((u) => u.sceneId).join(', ')}`
    );
  }

  const consecutiveRepeats = [];
  for (let i = 1; i < transitions.length; i += 1) {
    if (transitions[i].transition === transitions[i - 1].transition) {
      consecutiveRepeats.push({
        fromScene: transitions[i - 1].sceneId,
        toScene: transitions[i].sceneId,
        transition: transitions[i].transition
      });
      issues.push(
        `Consecutive repeat: "${transitions[i - 1].sceneId}" -> "${transitions[i].sceneId}" both use "${transitions[i].transition}".`
      );
    }
  }

  const validTransitions = transitions
    .map((t) => t.transition)
    .filter((name) => name !== 'unspecified');
  const uniqueCount = new Set(validTransitions).size;
  const ratio = scenes.length > 0 ? uniqueCount / scenes.length : 0;
  const score = Math.round(ratio * 100);

  if (scenes.length >= 2 && ratio < minVarietyRatio) {
    issues.push(
      `Transition variety score ${score}% (${uniqueCount}/${scenes.length}) is below required ${Math.round(minVarietyRatio * 100)}%.`
    );
  }

  const passed =
    unspecified.length === 0 &&
    consecutiveRepeats.length === 0 &&
    (scenes.length < 2 || ratio >= minVarietyRatio);

  return {
    passed,
    score,
    uniqueCount,
    sceneCount: scenes.length,
    transitions,
    consecutiveRepeats,
    issues
  };
}

/**
 * Gate 3: Continuous Camera & Carry Check (clean-room MIT implementation of continuous flow).
 */
function runContinuityGate(html, scenes, jsText) {
  const issues = [];
  const carryMatches = [];
  const carryTagRe = /data-carry(?:-(from|to))?\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = carryTagRe.exec(html)) !== null) {
    carryMatches.push({
      kind: m[1] || 'shared',
      token: m[2]
    });
  }

  const hasCameraRig =
    /id\s*=\s*["']camera-rig["']|data-camera-rig|class\s*=\s*["'][^"']*\bcamera-rig\b/i.test(html);

  const hasOverlappingTimeline =
    /["']-=\d+(?:\.\d+)?["']|["']<["']/.test(jsText) ||
    checkOverlappingDataStarts(scenes);

  if (scenes.length >= 2) {
    if (carryMatches.length === 0 && !hasCameraRig) {
      issues.push(
        'Scenes lack continuity anchors: add data-carry="<token>" / data-carry-from elements or wrap scenes in #camera-rig.'
      );
    } else if (carryMatches.length === 0) {
      issues.push(
        'No data-carry handoff elements found across scenes; scenes risk feeling like disconnected slides.'
      );
    }

    if (!hasOverlappingTimeline) {
      issues.push(
        'No overlapping timeline handoffs found (e.g., GSAP "-=0.35" offset or overlapping data-start times).'
      );
    }
  } else if (!hasCameraRig && carryMatches.length === 0) {
    issues.push('Single scene lacks a #camera-rig or data-carry motion anchor.');
  }

  const passed =
    scenes.length >= 2
      ? carryMatches.length > 0 && (hasCameraRig || hasOverlappingTimeline) && issues.length === 0
      : hasCameraRig || carryMatches.length > 0;

  return {
    passed,
    carryCount: carryMatches.length,
    carryAnchors: carryMatches,
    hasCameraRig,
    hasOverlappingTimeline,
    issues
  };
}

function checkOverlappingDataStarts(scenes) {
  const intervals = scenes
    .map((s) => ({
      start: parseFloat(s.attrs['data-start']),
      duration: parseFloat(s.attrs['data-duration'])
    }))
    .filter((x) => !Number.isNaN(x.start) && !Number.isNaN(x.duration));

  for (let i = 1; i < intervals.length; i += 1) {
    const prevEnd = intervals[i - 1].start + intervals[i - 1].duration;
    if (intervals[i].start < prevEnd) return true;
  }
  return false;
}

/**
 * Gate 4: Visual & Layout Safety Gate (open-edit numeric audit + claude-motion-design physics).
 */
function runVisualSafetyGate(html, scenes, cssText, jsText, maxWordsPerBlock) {
  const issues = [];

  // 1. Motion blur support check
  const hasMotionBlur =
    /<filter\b[^>]*id\s*=\s*["'][^"']*motion-blur[^"']*["']/i.test(html) ||
    /<feGaussianBlur/i.test(html) ||
    /filter\s*:\s*[^;\n]*blur\(/i.test(cssText + '\n' + jsText) ||
    /data-motion-blur/i.test(html);

  if (!hasMotionBlur) {
    issues.push(
      'No motion blur filter or blur tween detected (<filter id="motion-blur"> / feGaussianBlur / CSS blur).'
    );
  }

  // 2. Reject robotic linear/none easing on non-loop entrances
  const linearTweens = [];
  const tweenCallRe = /(?:gsap|\w+)\.(?:to|from|fromTo)\(\s*([^;]+?)\)/gs;
  let tm;
  while ((tm = tweenCallRe.exec(jsText)) !== null) {
    const snippet = tm[1];
    if (/repeat\s*:\s*-1/.test(snippet)) continue;
    const easeMatch = /ease\s*:\s*["'](none|linear)["']/i.exec(snippet);
    if (easeMatch) {
      linearTweens.push(snippet.slice(0, 80).replace(/\s+/g, ' ').trim());
    }
  }
  const cssLinearRe = /animation(?:-timing-function)?\s*:[^;]*\blinear\b/gi;
  let cm;
  while ((cm = cssLinearRe.exec(cssText)) !== null) {
    if (!/spin|loop|marquee/i.test(cm[0])) {
      linearTweens.push(cm[0].trim());
    }
  }

  if (linearTweens.length > 0) {
    issues.push(
      `Robotic linear/none easing detected on ${linearTweens.length} primary tween(s). Use expo.out, power4.inOut, or back.out.`
    );
  }

  // 3. Text density guard (prevents overflow/clipping inside video frames)
  const denseTextBlocks = [];
  const textTagRe =
    /<(h1|h2|h3|p|span|div)\b([^>]*)>([\s\S]*?)<\/\1>/gi;

  const targetScopes = scenes.length > 0 ? scenes : [{ id: 'document', innerHtml: html }];
  for (const scope of targetScopes) {
    let tMatch;
    textTagRe.lastIndex = 0;
    while ((tMatch = textTagRe.exec(scope.innerHtml)) !== null) {
      const tag = tMatch[1].toLowerCase();
      const attrs = parseAttributes(tMatch[2] || '');
      const isTextCandidate =
        tag === 'h1' ||
        tag === 'h2' ||
        tag === 'h3' ||
        tag === 'p' ||
        attrs['data-kinetic'] !== undefined ||
        /\b(?:headline|subhead|caption|kinetic|stat-label|card-desc)\b/i.test(attrs.class || '');

      if (!isTextCandidate) continue;
      // Skip wrapper divs that contain child block tags
      if (tag === 'div' && /<(h1|h2|h3|p|section|ul|div)\b/i.test(tMatch[3])) continue;

      const text = stripHtmlTags(tMatch[3]);
      if (!text) continue;
      const words = text.split(/\s+/).filter(Boolean);
      if (words.length > maxWordsPerBlock) {
        denseTextBlocks.push({
          sceneId: scope.id,
          tag,
          wordCount: words.length,
          limit: maxWordsPerBlock,
          preview: words.slice(0, 12).join(' ') + '...'
        });
      }
    }
  }

  if (denseTextBlocks.length > 0) {
    issues.push(
      `${denseTextBlocks.length} kinetic text block(s) exceed ${maxWordsPerBlock} words and risk frame overflow.`
    );
  }

  // 4. Extract numeric claims rendered in visible DOM for explicit verification (open-edit mechanic)
  const verifiedNumbers = [];
  const numRegex = /(?:[$€£₺]\s?)?\d[\d.,]*(?:\s?(?:%|x|X|k|K|M|B|ms|s|fps|\+))?/g;
  for (const scope of targetScopes) {
    const cleanText = stripHtmlTags(scope.innerHtml);
    let nm;
    while ((nm = numRegex.exec(cleanText)) !== null) {
      const token = nm[0].trim();
      if (!token) continue;
      const startCtx = Math.max(0, nm.index - 24);
      const endCtx = Math.min(cleanText.length, nm.index + token.length + 24);
      verifiedNumbers.push({
        value: token,
        sceneId: scope.id,
        context: cleanText.slice(startCtx, endCtx).trim()
      });
    }
  }

  const passed = hasMotionBlur && linearTweens.length === 0 && denseTextBlocks.length === 0;

  return {
    passed,
    hasMotionBlur,
    linearTweens,
    denseTextBlocks,
    verifiedNumbers,
    issues
  };
}

/**
 * Audit a HyperFrames composition HTML string against all 4 Quality Gates.
 */
export function auditComposition({
  html,
  filePath = 'inline.html',
  snapshotPath = null,
  minVarietyRatio = 0.7,
  maxWordsPerBlock = 15
}) {
  const scenes = extractScenes(html);
  const { cssText, jsText } = extractCodeBlocks(html);

  const firstFrame = runFirstFrameGate(html, scenes, cssText, jsText, snapshotPath);
  const variety = runVarietyGate(html, scenes, jsText, minVarietyRatio);
  const continuity = runContinuityGate(html, scenes, jsText);
  const visualSafety = runVisualSafetyGate(html, scenes, cssText, jsText, maxWordsPerBlock);

  const gates = { firstFrame, variety, continuity, visualSafety };
  const gateList = Object.values(gates);
  const gatesPassed = gateList.filter((g) => g.passed).length;

  // Each gate contributes 25 points when passing; partial variety credit is avoided on failure for clear pass/fail signal.
  const score = gatesPassed * 25;
  const passed = gatesPassed === gateList.length;

  return {
    passed,
    score,
    file: filePath,
    summary: {
      gatesPassed,
      totalGates: gateList.length,
      sceneCount: scenes.length,
      varietyScore: variety.score,
      verifiedNumbersCount: visualSafety.verifiedNumbers.length
    },
    gates
  };
}

/**
 * Audit a file or project directory on disk.
 */
export function auditProject(targetPath, options = {}) {
  const entryFile = resolveHtmlEntry(targetPath, 'index.html');
  const html = fs.readFileSync(entryFile, 'utf8');
  return auditComposition({
    html,
    filePath: entryFile,
    ...options
  });
}

function printHumanReport(report) {
  const statusIcon = (ok) => (ok ? '[PASS]' : '[FAIL]');
  console.log(`\n=== create-video-engine Quality Audit ===`);
  console.log(`Target : ${report.file}`);
  console.log(`Result : ${report.passed ? 'PASSED' : 'FAILED'} (${report.score}/100)`);
  console.log(
    `Scenes : ${report.summary.sceneCount} | Variety: ${report.summary.varietyScore}% | Gates: ${report.summary.gatesPassed}/${report.summary.totalGates}\n`
  );

  const labels = [
    ['1. First-Frame Hook Gate (brag)', report.gates.firstFrame],
    ['2. Transition Variety Audit (saas-motion-kit)', report.gates.variety],
    ['3. Continuous Carry Check (onetake-flow)', report.gates.continuity],
    ['4. Visual & Motion Safety (open-edit)', report.gates.visualSafety]
  ];

  for (const [title, gate] of labels) {
    console.log(`${statusIcon(gate.passed)} ${title}`);
    for (const issue of gate.issues) {
      console.log(`       -> ${issue}`);
    }
  }

  if (report.gates.visualSafety.verifiedNumbers.length > 0) {
    console.log(`\nVerified Numeric Claims on Screen (check against prompt brief):`);
    for (const item of report.gates.visualSafety.verifiedNumbers.slice(0, 12)) {
      console.log(`  - [${item.sceneId}] ${item.value} ("${item.context}")`);
    }
  }
  console.log('');
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('audit-project.mjs')) {
  const { flags, positionals } = parseCliArgs(process.argv.slice(2));
  if (flags.help) {
    console.log(
      'Usage: node ./scripts/audit-project.mjs [file-or-dir] [--snapshot <frame.png|ppm>] [--min-variety 0.7] [--max-words 15] [--json]'
    );
    process.exit(0);
  }

  const target = flags.file || positionals[0] || '.';
  try {
    const report = auditProject(target, {
      snapshotPath: flags.snapshot || null,
      minVarietyRatio: flags['min-variety'] ? Number(flags['min-variety']) : 0.7,
      maxWordsPerBlock: flags['max-words'] ? Number(flags['max-words']) : 15
    });

    if (flags.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      printHumanReport(report);
    }
    process.exit(report.passed ? 0 : 1);
  } catch (err) {
    if (flags.json) {
      console.log(JSON.stringify({ passed: false, error: err.message }, null, 2));
    } else {
      console.error(`Audit error: ${err.message}`);
    }
    process.exit(1);
  }
}
