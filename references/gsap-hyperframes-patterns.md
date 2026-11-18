# Deterministic GSAP & HyperFrames Authoring Patterns

HyperFrames renders videos frame-by-frame inside a headless browser. Random `setInterval`, `requestAnimationFrame` physics loops, or CSS transitions triggered by `:hover` will fail deterministic capture. Follow these exact patterns.

## 1. Master Seekable Timeline Contract
Always build one paused master GSAP timeline and register `window.__timelines` and `window.__seekTo`:

```javascript
const master = gsap.timeline({ paused: true });

window.__timelines = { main: master };
window.__seekTo = (seconds) => master.seek(seconds, false);
window.renderFrame = (frameIndex, fps = 30) => master.seek(frameIndex / fps, false);
```

## 2. First-Frame Hook Pattern (Passes Gate 1)
Never set `#scene-1 { opacity: 0 }` in CSS or call `gsap.from('#scene-1', { opacity: 0 })` at `t=0`.
Keep Scene 1's background, badge, and headline visible at `t=0.0s`, and animate scale/position micro-motion:

```javascript
// GOOD: At t=0.0s the viewer immediately sees the hero hook
master.from('#scene-1 h1', {
  scale: 0.94,
  y: 16,
  duration: 0.65,
  ease: 'expo.out'
}, 0);
```

## 3. SVG Motion Blur & Blur-to-Sharp Entrance (Passes Gate 4)
Include this SVG filter once in `<body>`:

```html
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <filter id="motion-blur">
      <feGaussianBlur in="SourceGraphic" stdDeviation="6 0" />
    </filter>
  </defs>
</svg>
```

Pair fast entrance tweens with transient blur clearance:

```javascript
master.fromTo(
  '#scene-2',
  { opacity: 0, clipPath: 'inset(0 100% 0 0)', filter: 'blur(6px)' },
  { opacity: 1, clipPath: 'inset(0 0% 0 0)', filter: 'blur(0px)', duration: 0.7, ease: 'expo.out' },
  '-=0.35'
);
```

## 4. Beat-Locked Kinetic Word Stagger
Wrap 2–5 punchy words in `<span class="word">` elements and align stagger timing to beat intervals (`beatInterval = 60 / bpm`):

```javascript
const beatSec = 60 / 120; // e.g. 120 BPM = 0.5s
master.from('#scene-2 .word', {
  y: 28,
  scale: 0.92,
  stagger: beatSec / 4,
  duration: 0.42,
  ease: 'back.out(1.4)'
}, '<+0.1');
```
