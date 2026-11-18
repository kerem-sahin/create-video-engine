# Transition Atlas (12 Non-Repeating HyperFrames Transitions)

Use this atlas to satisfy **Gate 2 (Transition Variety Audit)** and **Gate 3 (Continuous Carry Continuity)**.
Never place the same `data-transition` value on two consecutive `<section class="scene">` elements.

| # | `data-transition` | Entry Mechanics | Recommended Easing | Best Pairing |
|---|---|---|---|---|
| 1 | `scale-pop-hook` | Hero badge & H1 start visible at `t=0` (`opacity: 1`), settle `scale: 0.94 -> 1` + `y: 16 -> 0` | `expo.out` | Opening Hook (Scene 1) |
| 2 | `clip-wipe-right` | `clipPath: inset(0 100% 0 0)` -> `inset(0 0% 0 0)` + transient `blur(6px) -> 0` | `expo.out` | Metric / Stat Reveal |
| 3 | `3d-perspective-tilt` | `rotationX: 14`, `yPercent: 12` -> `0` inside `#camera-rig` (`perspective: 1400px`) | `power4.inOut` | Product UI / Feature Grid |
| 4 | `kinetic-slide-x` | Horizontal whip `xPercent: 18` -> `0` + SVG `#motion-blur` pulse | `expo.out` | Fast-Paced Shorts / Reels |
| 5 | `blur-morph-zoom` | Soft zoom `scale: 1.14`, `filter: blur(12px)` -> `scale: 1`, `blur(0px)` | `power4.out` | Problem-to-Solution Shift |
| 6 | `split-curtain-reveal` | Dual opposing panels reveal center stage via `clipPath: inset(50% 0 50% 0)` -> `0%` | `power4.inOut` | Dramatic Headline Drop |
| 7 | `camera-pan-up` | Continuous `#camera-rig` vertical pan `yPercent: 14` -> `0` with parallax child lag | `power3.out` | Storytelling / Timeline Beat |
| 8 | `iris-zoom-lock` | `clipPath: circle(0% at 50% 50%)` -> `circle(100% at 50% 50%)` + `scale: 0.94 -> 1` | `expo.out` | Closing CTA Lockup |
| 9 | `mask-wipe-up` | `clipPath: inset(100% 0 0 0)` -> `inset(0% 0 0 0)` + subtle `y: 28 -> 0` | `power4.out` | Comparison / Before-After |
| 10 | `card-fan-stagger` | Cards fan from `rotation: -6, y: 40` -> `0` with `stagger: 0.09` | `back.out(1.4)` | Feature Cards / Testimonials |
| 11 | `depth-push-through` | Previous scene scales to `1.22` & blurs out while next pushes from `scale: 0.84` | `power4.inOut` | High-Energy Beat Change |
| 12 | `diagonal-slice-reveal` | `clipPath: polygon(0 0, 0 0, 0 100%, 0 100%)` -> full quad | `expo.out` | Bold Accent / B-Roll Cut |

## Carry Handoff Rules
Every transition from Scene $N$ to Scene $N+1$ must:
1. Overlap on the master timeline using `"-=0.35"` (or `"-=0.25"` for fast cuts < 1.8s).
2. Pass a shared `data-carry="<token>"` anchor (such as `hero-pill`, `accent-frame`, or `brand-mark`) so the viewer's eye tracks one continuous visual object across the cut.
