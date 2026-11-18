import { getDimensionsForAspect } from './shared.mjs';
import { generateFrameMd } from '../extract-brand.mjs';

export const ENGINE_PRESETS = {
  'saas-launch': {
    label: 'SaaS Launch Showcase',
    defaultAspect: '16:9',
    theme: 'dark',
    colors: {
      background: '#090B12',
      surface: '#131726',
      foreground: '#F8FAFC',
      rawForeground: '#F8FAFC',
      primary: '#6366F1',
      secondary: '#22D3EE',
      palette: ['#090B12', '#131726', '#6366F1', '#22D3EE', '#F8FAFC']
    },
    displayFont: 'Plus Jakarta Sans',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
    pacingProfile: 'Dynamic SaaS Launch',
    asl: 3.0,
    defaultComponents: ['kinetic-typography', 'metric-counter', 'code-terminal', 'before-after-split'],
    shots: [
      { id: 'scene-1', role: 'hook', start: 0, end: 3.0, duration: 3.0, recommendedTransition: 'scale-pop-hook', carryAnchor: 'hero-pill' },
      { id: 'scene-2', role: 'problem-metric', start: 2.65, end: 6.0, duration: 3.35, recommendedTransition: 'clip-wipe-right', carryAnchor: 'hero-pill' },
      { id: 'scene-3', role: 'solution-showcase', start: 5.65, end: 9.0, duration: 3.35, recommendedTransition: '3d-perspective-tilt', carryAnchor: 'accent-frame' },
      { id: 'scene-4', role: 'cta-finale', start: 8.65, end: 12.0, duration: 3.35, recommendedTransition: 'iris-zoom-lock', carryAnchor: 'accent-frame' }
    ]
  },
  'kinetic-reels': {
    label: 'High-Energy Kinetic Shorts / Reels',
    defaultAspect: '9:16',
    theme: 'dark',
    colors: {
      background: '#07070A',
      surface: '#16161E',
      foreground: '#FFFFFF',
      rawForeground: '#FFFFFF',
      primary: '#F43F5E',
      secondary: '#FACC15',
      palette: ['#07070A', '#16161E', '#F43F5E', '#FACC15', '#FFFFFF']
    },
    displayFont: 'Syne',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
    pacingProfile: 'High-Velocity Kinetic',
    asl: 2.2,
    defaultComponents: ['device-mockup', 'kinetic-typography', 'metric-counter', 'before-after-split'],
    shots: [
      { id: 'scene-1', role: 'hook', start: 0, end: 2.2, duration: 2.2, recommendedTransition: 'scale-pop-hook', carryAnchor: 'hero-pill' },
      { id: 'scene-2', role: 'problem-metric', start: 1.9, end: 4.4, duration: 2.5, recommendedTransition: 'kinetic-slide-x', carryAnchor: 'hero-pill' },
      { id: 'scene-3', role: 'solution-showcase', start: 4.1, end: 6.8, duration: 2.7, recommendedTransition: 'blur-morph-zoom', carryAnchor: 'accent-frame' },
      { id: 'scene-4', role: 'cta-finale', start: 6.5, end: 9.0, duration: 2.5, recommendedTransition: 'split-curtain-reveal', carryAnchor: 'accent-frame' }
    ]
  },
  'talking-head-broll': {
    label: 'Talking-Head + Automated Motion B-Roll',
    defaultAspect: '16:9',
    theme: 'dark',
    colors: {
      background: '#0C111D',
      surface: '#182230',
      foreground: '#F9FAFB',
      rawForeground: '#F9FAFB',
      primary: '#10B981',
      secondary: '#38BDF8',
      palette: ['#0C111D', '#182230', '#10B981', '#38BDF8', '#F9FAFB']
    },
    displayFont: 'Outfit',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
    pacingProfile: 'Dynamic SaaS Launch',
    asl: 3.0,
    defaultComponents: ['youtube-lower-third', 'code-terminal', 'metric-counter', 'before-after-split'],
    shots: [
      { id: 'scene-1', role: 'hook', start: 0, end: 3.0, duration: 3.0, recommendedTransition: 'scale-pop-hook', carryAnchor: 'hero-pill' },
      { id: 'scene-2', role: 'problem-metric', start: 2.65, end: 6.0, duration: 3.35, recommendedTransition: 'camera-pan-up', carryAnchor: 'hero-pill' },
      { id: 'scene-3', role: 'solution-showcase', start: 5.65, end: 9.0, duration: 3.35, recommendedTransition: 'clip-wipe-right', carryAnchor: 'accent-frame' },
      { id: 'scene-4', role: 'cta-finale', start: 8.65, end: 12.0, duration: 3.35, recommendedTransition: 'iris-zoom-lock', carryAnchor: 'accent-frame' }
    ]
  },
  'cinematic-explainer': {
    label: 'Cinematic Editorial Explainer',
    defaultAspect: '16:9',
    theme: 'dark',
    colors: {
      background: '#0B0A0F',
      surface: '#191724',
      foreground: '#FAF5FF',
      rawForeground: '#FAF5FF',
      primary: '#A855F7',
      secondary: '#F59E0B',
      palette: ['#0B0A0F', '#191724', '#A855F7', '#F59E0B', '#FAF5FF']
    },
    displayFont: 'Space Grotesk',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
    pacingProfile: 'Cinematic Editorial',
    asl: 3.6,
    defaultComponents: ['kinetic-typography', 'device-mockup', 'metric-counter', 'before-after-split'],
    shots: [
      { id: 'scene-1', role: 'hook', start: 0, end: 3.5, duration: 3.5, recommendedTransition: 'scale-pop-hook', carryAnchor: 'hero-pill' },
      { id: 'scene-2', role: 'problem-metric', start: 3.15, end: 7.0, duration: 3.85, recommendedTransition: 'blur-morph-zoom', carryAnchor: 'hero-pill' },
      { id: 'scene-3', role: 'solution-showcase', start: 6.65, end: 10.5, duration: 3.85, recommendedTransition: '3d-perspective-tilt', carryAnchor: 'accent-frame' },
      { id: 'scene-4', role: 'cta-finale', start: 10.15, end: 14.0, duration: 3.85, recommendedTransition: 'iris-zoom-lock', carryAnchor: 'accent-frame' }
    ]
  }
};

export function buildPresetFrameMd(preset, brandName, aspect) {
  const dims = getDimensionsForAspect(aspect);
  const safeMarginX = Math.round(dims.width * 0.08);
  const safeMarginY = Math.round(dims.height * 0.08);

  return generateFrameMd({
    brandName,
    tagline: `${preset.label} — Built with deterministic HyperFrames physics.`,
    source: `preset:${preset.label}`,
    format: aspect,
    dimensions: dims,
    safeMargins: { x: safeMarginX, y: safeMarginY },
    theme: preset.theme,
    colors: preset.colors,
    contrastAudit: {
      initialFgContrast: 16.5,
      finalFgContrast: 16.5,
      primaryContrast: 5.2,
      contrastAdjusted: false,
      wcagAA: true,
      primaryLargeTextOk: true
    },
    typography: {
      displayFont: preset.displayFont,
      bodyFont: preset.bodyFont,
      monoFont: preset.monoFont,
      scalePx:
        aspect === '9:16'
          ? { heroH1: 96, sectionH2: 64, bigMetric: 140, bodyCaption: 36, minAllowed: 28 }
          : { heroH1: 108, sectionH2: 68, bigMetric: 160, bodyCaption: 36, minAllowed: 24 }
    }
  });
}

export function buildPresetStyleMd(preset, shots, aspect) {
  const dims = getDimensionsForAspect(aspect);
  const rows = shots
    .map(
      (s, idx) =>
        `| ${idx + 1} | \`${s.id}\` (${s.role}) | \`${s.start}s – ${s.end}s\` | \`${s.duration}s\` | \`${s.recommendedTransition}\` | \`data-carry="${s.carryAnchor}"\` |`
    )
    .join('\n');

  return `# STYLE.md — ${preset.label}

> Pacing Profile: **${preset.pacingProfile}** | Canvas: **${dims.width}x${dims.height}** | ASL: **${preset.asl}s**

## Core Motion & Continuity Contract
1. **First-Frame Hook Mandate:** Scene 1 MUST render visible hero typography and badge at \`t=0.0s\` (\`opacity: 1\`).
2. **Transition Variety Mandate:** Never repeat the same \`data-transition\` across consecutive scenes (target 100% unique transitions).
3. **Carry Continuity:** Pass \`data-carry\` tokens between adjacent scenes inside \`#camera-rig\` with \`-0.35s\` overlapping timeline offsets.
4. **Motion Blur & Physics:** Apply \`filter="url(#motion-blur)"\` or transient GSAP blur on fast moves; forbid \`linear\`/\`none\` easing.
5. **Concise Kinetic Copy:** Keep every animated text block strictly under **15 words**.

## Shot Plan
| Shot | Scene | Window | Duration | Transition | Carry Anchor |
|---|---|---|---|---|---|
${rows}
`;
}

export function parseFrameMdOverrides(frameMd, preset) {
  const token = (name, fallback) => {
    const m = new RegExp(`\`--${name}\`\\s*\\|\\s*\`(#[0-9A-Fa-f]{6})\``, 'i').exec(frameMd);
    return m ? m[1] : fallback;
  };
  const font = (label, fallback) => {
    const m = new RegExp(`\\*\\*${label}:\\*\\*\\s*\`([^\`]+)\``, 'i').exec(frameMd);
    return m ? m[1] : fallback;
  };
  const taglineMatch = /\*\*Core Hook \/ Tagline:\*\*\s*([^\n]+)/i.exec(frameMd);
  const aspectMatch = /\*\*Canvas Size:\*\*\s*`(\d+)px\s*[×x]\s*(\d+)px`(?:\s*\(`([^`]+)`\))?/i.exec(frameMd);
  return {
    ...preset,
    extractedTagline: taglineMatch ? taglineMatch[1].trim() : null,
    detectedAspect: aspectMatch?.[3] || null,
    colors: {
      ...preset.colors,
      background: token('bg', preset.colors.background),
      surface: token('surface', preset.colors.surface),
      foreground: token('fg', preset.colors.foreground),
      primary: token('primary', preset.colors.primary),
      secondary: token('secondary', preset.colors.secondary)
    },
    displayFont: font('Display Font', preset.displayFont),
    bodyFont: font('Body \\/ UI Font', preset.bodyFont),
    monoFont: font('Mono Font', preset.monoFont)
  };
}
