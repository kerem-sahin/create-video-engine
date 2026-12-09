# Third-party notices

Code or text copied (and adapted) from other projects. Each part's upstream licence is shipped in its `files/` folder and installed next to it; `create-video-engine add` appends the line below to the studio's `NOTICE.md`.

| Part | Source | Licence | Upstream commit |
|---|---|---|---|
| `overlay-cards` | [nateherkai/herk-edit-kit](https://github.com/nateherkai/herk-edit-kit), style-library/02-kallaway tier-2 cards, adapted (brand tokens replaced; no AI Automation Society brand assets included) | MIT, © 2026 Nate Herk; Herk Edit Kit Use Permission kept (`PIPELINE-USE-PERMISSION.txt`) | 10511e5 |

Used, not copied: [HeyGen HyperFrames](https://github.com/heygen-com/hyperframes) (Apache-2.0) is a pinned dependency of every studio. Ideas from other repositories were re-implemented, not copied; non-commercial projects are never copied.

## Can the videos be sold or posted by a business?

What a studio uses, and whether its licence allows commercial use. From the licence files shipped in this repo and each project's own licence page (linked), December 2026; not checked by a lawyer, not legal advice. Your own footage, photos, music and fonts are yours to check.

| What | How it gets there | Licence | Commercial use? |
|---|---|---|---|
| create-video-engine and its own parts (`source.licence: own` in `catalog/`) | the npm package; `add` copies them | MIT | Yes |
| `overlay-cards` | copied, adapted (above) | MIT + Herk Edit Kit Use Permission | Yes: the permission names "personal or commercial videos"; keep the notice |
| `ui-sfx` sounds | copied | CC0-1.0 | Yes, no credit needed |
| [HyperFrames](https://github.com/heygen-com/hyperframes) | npm dependency of every studio | Apache-2.0 | Yes |
| [GSAP](https://gsap.com/standard-license) | loaded by HyperFrames at render time | Standard "No Charge" GSAP License (Webflow, 2025) | Yes for commercial use. It bars no-code visual animation builders that compete with Webflow; rendering a video is not that, though the licence speaks of websites and apps and does not name video |
| Google Fonts | loaded at render time when a brand uses one | mostly SIL OFL 1.1, some Apache-2.0 or UFL | Yes for the families Google Fonts lists (each font's page names its licence; check it for the one you use); a font file you copy into `fonts/` keeps its licence file |
| [whisper.cpp](https://github.com/ggml-org/whisper.cpp) and the Whisper models | downloaded on the first transcription by HyperFrames | MIT | Yes |
| Anything `refs` analyses | a video you point it at | the video owner's | `refs` keeps cuts, timing and layout only, never the content; analyse only what you may watch |

Not used, on purpose: models or code under non-commercial licences (CC BY-NC, research-only weights). A part that needs one is not added to the catalog.

Demo media in `media/`: SweetSpot and Plainday are the author's own apps; the café video uses CC0 photos from Openverse (sources in the test brand's `KAYNAKLAR.md`).
