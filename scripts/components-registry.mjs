#!/usr/bin/env node
import { parseCliArgs } from './lib/shared.mjs';

export const SCENE_COMPONENTS = {
  'device-mockup': {
    id: 'device-mockup',
    label: '3D Device Mockup Showcase',
    description: 'Framed iPhone or browser screen card with perspective depth and carry anchor.',
    defaultProps: {
      en: {
        badge: 'PRODUCT PREVIEW',
        title: 'See Every Frame Before You Render',
        subtitle: 'Built natively with deterministic code.',
        screenLabel: 'LIVE PREVIEW'
      },
      tr: {
        badge: 'ÜRÜN ÖNİZLEME',
        title: 'Her Kareyi Render Öncesi Gör',
        subtitle: 'Deterministik kod altyapısıyla hazırlanır.',
        screenLabel: 'CANLI EKRAN'
      }
    }
  },
  'kinetic-typography': {
    id: 'kinetic-typography',
    label: 'Beat-Locked Kinetic Typography',
    description: 'High-impact headline with marker highlight and word-stagger rhythm.',
    defaultProps: {
      en: {
        badge: 'KINETIC HOOK',
        title: 'Turn Raw Code Into Motion.',
        highlight: 'Motion.',
        subtitle: 'Zero drag-and-drop timelines required.'
      },
      tr: {
        badge: 'KİNETİK KANCA',
        title: 'Ham Kodu Harekete Dönüştür.',
        highlight: 'Harekete',
        subtitle: 'Sürükle-bırak zaman çizelgesine son.'
      }
    }
  },
  'code-terminal': {
    id: 'code-terminal',
    label: 'Animated Code Terminal',
    description: 'macOS terminal window with typed command, status output, and pass badge.',
    defaultProps: {
      en: {
        badge: 'CLI WORKFLOW',
        title: 'One Command. Full Pipeline.',
        command: 'npx create-video-engine audit ./index.html',
        output: 'PASSED (100/100) · 4/4 Quality Gates Verified'
      },
      tr: {
        badge: 'TERMİNAL AKIŞI',
        title: 'Tek Komut. Tam Üretim Hattı.',
        command: 'npx create-video-engine audit ./index.html',
        output: 'GEÇTİ (100/100) · 4/4 Kalite Kapısı Onaylandı'
      }
    }
  },
  'metric-counter': {
    id: 'metric-counter',
    label: 'KPI Metric Counter & Progress',
    description: 'Dual verified numeric cards with animated progress bars.',
    defaultProps: {
      en: {
        badge: 'BENCHMARK',
        title: 'Measured Performance Gains',
        kpi1Value: '10x',
        kpi1Label: 'Faster video iteration speed',
        kpi2Value: '100%',
        kpi2Label: 'Transition variety across cuts'
      },
      tr: {
        badge: 'ÖLÇÜMLER',
        title: 'Ölçülebilir Hız ve Kalite',
        kpi1Value: '10x',
        kpi1Label: 'Daha hızlı video üretim döngüsü',
        kpi2Value: '%100',
        kpi2Label: 'Kesintisiz sahne geçiş çeşitliliği'
      }
    }
  },
  'youtube-lower-third': {
    id: 'youtube-lower-third',
    label: 'YouTube Chapter & Lower Third',
    description: 'Creator name banner, chapter pill, and subscribe callout for YouTube videos.',
    defaultProps: {
      en: {
        badge: 'CHAPTER 01',
        title: 'Building Custom Video Systems',
        creator: 'Creator Studio',
        role: 'Engineering & AI Workflows',
        callout: 'Subscribe for Deep Dives'
      },
      tr: {
        badge: 'BÖLÜM 01',
        title: 'Kendi Video Sistemini Kurmak',
        creator: 'Yayıncı Stüdyosu',
        role: 'Yazılım & Yapay Zeka Sistemleri',
        callout: 'Kanala Abone Ol'
      }
    }
  },
  'before-after-split': {
    id: 'before-after-split',
    label: 'Before / After Comparison Split',
    description: 'Side-by-side comparison contrasting legacy workflow vs automated engine.',
    defaultProps: {
      en: {
        badge: 'WHY IT MATTERS',
        title: 'Templates vs Custom Engine',
        beforeTitle: 'Generic Skill Repo',
        beforePoints: ['Repeated fade transitions', 'Blank first frames', 'Identical look'],
        afterTitle: 'Your Video Engine',
        afterPoints: ['Unique transition matrix', 'Verified 0.1s hook', 'Brand-locked DNA']
      },
      tr: {
        badge: 'NEDEN FARKLI?',
        title: 'Hazır Şablon vs Kişisel Motor',
        beforeTitle: 'Tek Tip Hazır Repo',
        beforePoints: ['Tekrarlayan geçişler', 'Boş ilk kare riski', 'Herkesle aynı tasarım'],
        afterTitle: 'Senin Video Motorun',
        afterPoints: ['Benzersiz geçiş matrisi', 'Doğrulanmış 0.1s kanca', 'Markana özel kimlik']
      }
    }
  },
  'cursor-demo': {
    id: 'cursor-demo',
    label: 'Oversized Cursor & Causal Click Demo',
    description: '110px SVG cursor anchored at tip (21% 14%) clicking an interactive card with ripple ring.',
    defaultProps: {
      en: {
        badge: 'LIVE INTERACTION',
        title: 'One Click Triggers The Whole Flow',
        buttonLabel: 'Generate Video',
        resultText: 'Rendered deterministically in 1080p',
        cursorTime: '1.2'
      },
      tr: {
        badge: 'CANLI ETKİLEŞİM',
        title: 'Tek Tıklamayla Tüm Akış Başlar',
        buttonLabel: 'Videoyu Üret',
        resultText: '1080p olarak deterministik üretildi',
        cursorTime: '1.2'
      }
    }
  },
  'typing-bar': {
    id: 'typing-bar',
    label: 'Natural-Language Typing Bar & Preview',
    description: 'Live command/input bar with highlighted tokens and instant result card drop.',
    defaultProps: {
      en: {
        badge: 'WRITE IT LIKE YOU SAY IT',
        title: 'Instant Parsing In Action',
        inputMain: 'friday 6pm',
        inputTail: 'product launch',
        previewText: 'Friday · 18:00 · Launch Ready'
      },
      tr: {
        badge: 'SÖYLEDİĞİN GİBİ YAZ',
        title: 'Anında Algılanan Akıllı Girdi',
        inputMain: 'cuma 18:00',
        inputTail: 'ürün lansmanı',
        previewText: 'Cuma · 18:00 · Hazır Plan'
      }
    }
  },
  'rail-captions': {
    id: 'rail-captions',
    label: 'Drop / Rail / Embed Caption Overlay',
    description: 'Centered visual with single embed emphasis word and high-contrast lower-third rail.',
    defaultProps: {
      en: {
        badge: 'SPEAKER FOCUS',
        title: 'Restraint Reads As Premium',
        embedWord: 'CLARITY',
        railText: 'Every scene locks onto the spoken rhythm.'
      },
      tr: {
        badge: 'KONUŞMACI ODAĞI',
        title: 'Sade Akış Her Zaman Premium Durur',
        embedWord: 'NETLİK',
        railText: 'Her sahne konuşma ritmine tam oturur.'
      }
    }
  },
  'signature-outro': {
    id: 'signature-outro',
    label: 'Signature App Icon & Trust Chip Outro',
    description: 'Rounded icon, title, subtitle, staggered feature chips, CTA button, and trust line.',
    defaultProps: {
      en: {
        badge: 'READY TODAY',
        title: 'Your Brand Studio',
        subtitle: 'Built natively with zero-slop craft.',
        features: ['Brand-Locked', 'Beat-Synced', 'Zero Slop'],
        cta: 'Get Started Free',
        trust: ['No Account', 'No Ads', 'Open Source']
      },
      tr: {
        badge: 'HEMEN HAZIR',
        title: 'Senin Marka Stüdyon',
        subtitle: 'Markana özel sıfır şablon video üretimi.',
        features: ['Markaya Özel', 'Ritim Uyumlu', 'Sıfır Şablon'],
        cta: 'Ücretsiz Başla',
        trust: ['Hesap yok', 'Reklam yok', 'Takip yok']
      }
    }
  }
};

/**
 * Shared CSS stylesheet supporting all 10 scene components.
 */
export function getComponentsCss(isVertical = false) {
  return `
    .comp-badge {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      width: fit-content;
      padding: 12px 24px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--primary) 16%, var(--surface));
      border: 2px solid color-mix(in srgb, var(--primary) 50%, transparent);
      font-family: var(--font-mono), monospace;
      font-size: ${isVertical ? '24px' : '22px'};
      font-weight: 700;
      letter-spacing: 0.05em;
      color: var(--fg);
    }
    .comp-dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: var(--secondary);
      box-shadow: 0 0 16px var(--secondary);
    }
    .comp-heading {
      font-family: var(--font-display), system-ui, sans-serif;
      font-weight: 800;
      letter-spacing: -0.03em;
      line-height: 1.05;
      color: var(--fg);
      max-width: ${isVertical ? '900px' : '1380px'};
    }
    h1.comp-heading { font-size: ${isVertical ? '86px' : '102px'}; }
    h2.comp-heading { font-size: ${isVertical ? '64px' : '72px'}; }
    .comp-sub {
      font-size: ${isVertical ? '34px' : '32px'};
      line-height: 1.35;
      color: color-mix(in srgb, var(--fg) 78%, transparent);
      max-width: ${isVertical ? '860px' : '1080px'};
    }
    .comp-mark {
      background: var(--primary);
      color: #090C14;
      padding: 2px 16px 4px;
      border-radius: 14px;
      display: inline-block;
    }
    .comp-accent {
      background: linear-gradient(120deg, var(--primary), var(--secondary));
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }

    /* device-mockup */
    .device-shell {
      width: ${isVertical ? '640px' : '980px'};
      border-radius: 36px;
      padding: 18px;
      background: linear-gradient(145deg, color-mix(in srgb, var(--fg) 14%, var(--surface)), #0B0F17);
      border: 2px solid color-mix(in srgb, var(--fg) 20%, transparent);
      box-shadow: 0 36px 80px rgba(0, 0, 0, 0.55);
    }
    .device-screen {
      border-radius: 24px;
      overflow: hidden;
      background: var(--surface);
      min-height: ${isVertical ? '520px' : '380px'};
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 28px;
    }
    .device-screen img {
      width: 100%;
      max-height: ${isVertical ? '760px' : '420px'};
      object-fit: cover;
      border-radius: 18px;
    }

    /* code-terminal */
    .terminal-card {
      width: 100%;
      max-width: ${isVertical ? '900px' : '1280px'};
      border-radius: 26px;
      overflow: hidden;
      background: #0D1117;
      border: 2px solid color-mix(in srgb, var(--primary) 35%, transparent);
      box-shadow: 0 32px 70px rgba(0, 0, 0, 0.55);
      text-align: left;
    }
    .terminal-bar {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 16px 24px;
      background: #161B22;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .t-dot { width: 14px; height: 14px; border-radius: 50%; }
    .terminal-body {
      padding: 32px;
      font-family: var(--font-mono), monospace;
      font-size: ${isVertical ? '26px' : '28px'};
      line-height: 1.55;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .terminal-cmd { color: var(--fg); }
    .terminal-out {
      display: inline-block;
      width: fit-content;
      padding: 10px 20px;
      border-radius: 12px;
      background: color-mix(in srgb, var(--secondary) 16%, transparent);
      border: 1px solid color-mix(in srgb, var(--secondary) 45%, transparent);
      color: var(--secondary);
      font-weight: 700;
    }

    /* metric-counter */
    .metric-grid {
      display: grid;
      grid-template-columns: ${isVertical ? '1fr' : 'repeat(2, minmax(0, 1fr))'};
      gap: 28px;
      width: 100%;
      max-width: ${isVertical ? '900px' : '1320px'};
    }
    .metric-card {
      background: var(--surface);
      border: 2px solid color-mix(in srgb, var(--primary) 34%, transparent);
      border-radius: 28px;
      padding: 40px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .metric-val {
      font-family: var(--font-display), sans-serif;
      font-size: ${isVertical ? '108px' : '124px'};
      font-weight: 800;
      line-height: 0.95;
      color: var(--primary);
    }
    .metric-bar-track {
      height: 10px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--fg) 12%, transparent);
      overflow: hidden;
    }
    .metric-bar-fill {
      height: 100%;
      width: 88%;
      border-radius: 999px;
      background: linear-gradient(90deg, var(--primary), var(--secondary));
    }

    /* youtube-lower-third */
    .yt-lower-third {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24px;
      flex-wrap: wrap;
      width: 100%;
      max-width: ${isVertical ? '900px' : '1280px'};
      padding: 32px 38px;
      border-radius: 26px;
      background: color-mix(in srgb, var(--surface) 92%, transparent);
      border-left: 10px solid var(--primary);
      box-shadow: 0 28px 60px rgba(0, 0, 0, 0.45);
    }
    .yt-creator {
      font-family: var(--font-display), sans-serif;
      font-size: ${isVertical ? '40px' : '44px'};
      font-weight: 800;
      color: var(--fg);
    }
    .yt-role {
      font-size: ${isVertical ? '26px' : '28px'};
      color: color-mix(in srgb, var(--fg) 75%, transparent);
    }
    .yt-sub-pill {
      padding: 16px 32px;
      border-radius: 999px;
      background: var(--primary);
      color: #090C14;
      font-family: var(--font-display), sans-serif;
      font-size: 28px;
      font-weight: 800;
    }

    /* before-after-split */
    .split-grid {
      display: grid;
      grid-template-columns: ${isVertical ? '1fr' : 'repeat(2, minmax(0, 1fr))'};
      gap: 28px;
      width: 100%;
      max-width: ${isVertical ? '900px' : '1320px'};
    }
    .split-col {
      border-radius: 26px;
      padding: 36px;
      background: var(--surface);
      border: 2px solid color-mix(in srgb, var(--fg) 14%, transparent);
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .split-col.after {
      border-color: var(--primary);
      background: color-mix(in srgb, var(--primary) 10%, var(--surface));
    }
    .split-col h3 {
      font-family: var(--font-display), sans-serif;
      font-size: 36px;
      font-weight: 800;
    }
    .split-item {
      font-size: 26px;
      line-height: 1.35;
      color: color-mix(in srgb, var(--fg) 84%, transparent);
    }

    /* cursor-demo */
    .cursor-stage-card {
      position: relative;
      width: 100%;
      max-width: ${isVertical ? '880px' : '1160px'};
      padding: 44px;
      border-radius: 28px;
      background: var(--surface);
      border: 2px solid color-mix(in srgb, var(--primary) 38%, transparent);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24px;
      flex-wrap: wrap;
    }
    .cursor-target-btn {
      position: relative;
      padding: 22px 38px;
      border-radius: 18px;
      background: var(--primary);
      color: #090C14;
      font-family: var(--font-display), sans-serif;
      font-size: 32px;
      font-weight: 800;
    }
    .cursor-ripple {
      position: absolute;
      inset: -10px;
      border-radius: 24px;
      border: 3px solid var(--secondary);
      opacity: 0.7;
    }
    .oversized-cursor {
      position: absolute;
      right: 42px;
      bottom: -24px;
      width: 110px;
      height: 110px;
      transform-origin: 21% 14%;
      filter: drop-shadow(0 14px 24px rgba(0, 0, 0, 0.55));
      pointer-events: none;
    }

    /* typing-bar */
    .typing-shell {
      width: 100%;
      max-width: ${isVertical ? '900px' : '1180px'};
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .typing-input {
      padding: 28px 34px;
      border-radius: 24px;
      background: var(--surface);
      border: 2px solid color-mix(in srgb, var(--primary) 45%, transparent);
      font-family: var(--font-display), sans-serif;
      font-size: ${isVertical ? '38px' : '42px'};
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
    }
    .typing-preview {
      padding: 22px 32px;
      border-radius: 20px;
      background: color-mix(in srgb, var(--secondary) 14%, var(--surface));
      border: 1.5px solid color-mix(in srgb, var(--secondary) 45%, transparent);
      font-family: var(--font-mono), monospace;
      font-size: 28px;
      color: var(--secondary);
    }

    /* rail-captions */
    .rail-stage {
      width: 100%;
      max-width: ${isVertical ? '900px' : '1280px'};
      display: flex;
      flex-direction: column;
      gap: 28px;
    }
    .embed-callout {
      font-family: var(--font-display), sans-serif;
      font-size: ${isVertical ? '108px' : '132px'};
      font-weight: 800;
      letter-spacing: -0.04em;
      color: var(--primary);
      line-height: 0.95;
    }
    .rail-bar {
      padding: 22px 32px;
      border-radius: 18px;
      background: rgba(8, 12, 18, 0.88);
      border: 1.5px solid color-mix(in srgb, var(--fg) 18%, transparent);
      font-size: 32px;
      font-weight: 700;
      color: #F8FAFC;
      width: fit-content;
    }

    /* signature-outro */
    .outro-wrap {
      display: flex;
      flex-direction: column;
      gap: 24px;
      width: 100%;
      max-width: ${isVertical ? '900px' : '1240px'};
    }
    .outro-header {
      display: flex;
      align-items: center;
      gap: 28px;
    }
    .outro-icon {
      width: 120px;
      height: 120px;
      border-radius: 28px;
      object-fit: cover;
      box-shadow: 0 22px 48px rgba(0, 0, 0, 0.55);
      border: 2px solid color-mix(in srgb, var(--primary) 50%, transparent);
    }
    .chip-row {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
    }
    .feature-chip {
      padding: 12px 24px;
      border-radius: 999px;
      background: var(--surface);
      border: 1.5px solid color-mix(in srgb, var(--primary) 42%, transparent);
      font-size: 26px;
      font-weight: 700;
    }
    .trust-chip {
      padding: 10px 20px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--fg) 8%, transparent);
      font-size: 22px;
      color: color-mix(in srgb, var(--fg) 78%, transparent);
    }
    .outro-cta {
      width: fit-content;
      padding: 24px 42px;
      border-radius: 20px;
      background: linear-gradient(135deg, var(--primary), var(--secondary));
      color: #070A10;
      font-family: var(--font-display), sans-serif;
      font-size: 36px;
      font-weight: 800;
    }
  `;
}

/**
 * Render an HTML block for a named component with optional overrides and carry anchor.
 */
export function renderComponentBlock(componentName, options = {}) {
  const spec = SCENE_COMPONENTS[componentName] || SCENE_COMPONENTS['kinetic-typography'];
  const lang = options.lang === 'tr' ? 'tr' : 'en';
  const defaults = spec.defaultProps[lang] || spec.defaultProps.en;
  const props = { ...defaults, ...(options.props || {}) };
  const isScene1 = Boolean(options.isScene1);
  const headingTag = isScene1 ? 'h1' : 'h2';
  const hookAttr = isScene1 ? ' data-hook="headline"' : '';
  const carryAttr = options.carry
    ? ` data-carry="${options.carry}"${options.carryFrom ? ` data-carry-from="${options.carryFrom}"` : ''}`
    : '';
  const badgeCarry = options.badgeCarry
    ? ` data-carry="${options.badgeCarry}"${options.badgeCarryFrom ? ` data-carry-from="${options.badgeCarryFrom}"` : ''}`
    : '';

  const badgeHtml = `
    <div class="comp-badge"${isScene1 ? ' data-hook="badge"' : ''}${badgeCarry}>
      <span class="comp-dot"></span>
      <span>${props.badge}</span>
    </div>`;

  if (spec.id === 'device-mockup') {
    const screenInner = props.imageSrc
      ? `<img src="${props.imageSrc}" alt="${props.title}" />`
      : `<div style="display:flex;flex-direction:column;gap:14px;">
           <span class="comp-badge">${props.screenLabel}</span>
           <h3 style="font-size:40px;font-family:var(--font-display),sans-serif;">${options.brandName || 'Studio'}</h3>
           <p class="comp-sub" data-kinetic="true">${props.subtitle}</p>
         </div>`;
    return `${badgeHtml}
      <${headingTag} class="comp-heading"${hookAttr} data-kinetic="true">${props.title}</${headingTag}>
      <div class="device-shell"${carryAttr}>
        <div class="device-screen">${screenInner}</div>
      </div>`;
  }

  if (spec.id === 'code-terminal') {
    return `${badgeHtml}
      <${headingTag} class="comp-heading"${hookAttr} data-kinetic="true">${props.title}</${headingTag}>
      <div class="terminal-card"${carryAttr}>
        <div class="terminal-bar">
          <span class="t-dot" style="background:#FF5F56"></span>
          <span class="t-dot" style="background:#FFBD2E"></span>
          <span class="t-dot" style="background:#27C93F"></span>
        </div>
        <div class="terminal-body">
          <div class="terminal-cmd">$ ${props.command}</div>
          <div class="terminal-out">${props.output}</div>
        </div>
      </div>`;
  }

  if (spec.id === 'metric-counter') {
    return `${badgeHtml}
      <${headingTag} class="comp-heading"${hookAttr} data-kinetic="true">${props.title}</${headingTag}>
      <div class="metric-grid"${carryAttr}>
        <div class="metric-card">
          <div class="metric-val">${props.kpi1Value}</div>
          <p class="comp-sub" data-kinetic="true">${props.kpi1Label}</p>
          <div class="metric-bar-track"><div class="metric-bar-fill"></div></div>
        </div>
        <div class="metric-card">
          <div class="metric-val">${props.kpi2Value}</div>
          <p class="comp-sub" data-kinetic="true">${props.kpi2Label}</p>
          <div class="metric-bar-track"><div class="metric-bar-fill" style="width:100%"></div></div>
        </div>
      </div>`;
  }

  if (spec.id === 'youtube-lower-third') {
    const creatorName = options.brandName || props.creator;
    return `${badgeHtml}
      <${headingTag} class="comp-heading"${hookAttr} data-kinetic="true">${props.title}</${headingTag}>
      <div class="yt-lower-third"${carryAttr}>
        <div>
          <div class="yt-creator">${creatorName}</div>
          <div class="yt-role" data-kinetic="true">${props.role}</div>
        </div>
        <div class="yt-sub-pill">${props.callout}</div>
      </div>`;
  }

  if (spec.id === 'before-after-split') {
    const beforeList = (props.beforePoints || [])
      .map((item) => `<div class="split-item">✕ ${item}</div>`)
      .join('');
    const afterList = (props.afterPoints || [])
      .map((item) => `<div class="split-item">✓ ${item}</div>`)
      .join('');
    return `${badgeHtml}
      <${headingTag} class="comp-heading"${hookAttr} data-kinetic="true">${props.title}</${headingTag}>
      <div class="split-grid"${carryAttr}>
        <div class="split-col">
          <h3>${props.beforeTitle}</h3>
          ${beforeList}
        </div>
        <div class="split-col after">
          <h3>${props.afterTitle}</h3>
          ${afterList}
        </div>
      </div>`;
  }

  if (spec.id === 'cursor-demo') {
    return `${badgeHtml}
      <${headingTag} class="comp-heading"${hookAttr} data-kinetic="true">${props.title}</${headingTag}>
      <div class="cursor-stage-card"${carryAttr} data-cursor-time="${props.cursorTime}">
        <p class="comp-sub" data-kinetic="true">${props.resultText}</p>
        <div class="cursor-target-btn">
          <span>${props.buttonLabel}</span>
          <span class="cursor-ripple"></span>
        </div>
        <svg class="oversized-cursor" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M14 9L50 30L33 35L24 52L14 9Z" fill="#FFFFFF" stroke="#0B0F17" stroke-width="4" stroke-linejoin="round"/>
        </svg>
      </div>`;
  }

  if (spec.id === 'typing-bar') {
    return `${badgeHtml}
      <${headingTag} class="comp-heading"${hookAttr} data-kinetic="true">${props.title}</${headingTag}>
      <div class="typing-shell"${carryAttr}>
        <div class="typing-input">
          <span class="comp-mark">${props.inputMain}</span>
          <span>${props.inputTail}</span>
        </div>
        <div class="typing-preview">→ ${props.previewText}</div>
      </div>`;
  }

  if (spec.id === 'rail-captions') {
    return `${badgeHtml}
      <${headingTag} class="comp-heading"${hookAttr} data-kinetic="true">${props.title}</${headingTag}>
      <div class="rail-stage"${carryAttr}>
        <div class="embed-callout">${props.embedWord}</div>
        <div class="rail-bar" data-kinetic="true">${props.railText}</div>
      </div>`;
  }

  if (spec.id === 'signature-outro') {
    const iconHtml = props.iconSrc
      ? `<img class="outro-icon" src="${props.iconSrc}" alt="${options.brandName || props.title}" />`
      : '';
    const featureChips = (props.features || [])
      .map((f) => `<span class="feature-chip">${f}</span>`)
      .join('');
    const trustChips = (props.trust || [])
      .map((t) => `<span class="trust-chip">${t}</span>`)
      .join('');
    return `${badgeHtml}
      <div class="outro-wrap"${carryAttr}>
        <div class="outro-header">
          ${iconHtml}
          <div>
            <${headingTag} class="comp-heading"${hookAttr} data-kinetic="true">${options.brandName || props.title}</${headingTag}>
            <p class="comp-sub" data-kinetic="true">${props.subtitle}</p>
          </div>
        </div>
        <div class="chip-row">${featureChips}</div>
        <div class="outro-cta">${props.cta}</div>
        <div class="chip-row">${trustChips}</div>
      </div>`;
  }

  // Default: kinetic-typography
  const highlighted =
    props.highlight && props.title.includes(props.highlight)
      ? props.title.replace(props.highlight, `<span class="comp-mark">${props.highlight}</span>`)
      : `<span class="comp-accent">${props.title}</span>`;

  return `${badgeHtml}
    <${headingTag} class="comp-heading"${hookAttr} data-kinetic="true">${highlighted}</${headingTag}>
    <p class="comp-sub"${carryAttr} data-kinetic="true">${props.subtitle}</p>`;
}

/**
 * List available scene components for CLI and skill discovery.
 */
export function listComponents() {
  return Object.values(SCENE_COMPONENTS).map(({ id, label, description }) => ({
    id,
    label,
    description
  }));
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('components-registry.mjs')
) {
  const { flags } = parseCliArgs(process.argv.slice(2));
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
}
