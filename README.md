<p align="center">
  <a href="https://kerem-sahin.github.io/create-video-engine/"><img src="media/readme-hero.png" width="880" alt="A page of NOTEBOOK.md: four lines written in the brand owner's own words, a first draft and the video made a day later taped to the margin."></a>
</p>

<p align="center">
  <a href="https://kerem-sahin.github.io/create-video-engine/"><b>One-page tour</b></a> ·
  <a href="#install">Install</a> ·
  <a href="#known-limits">Known limits</a> ·
  <a href="docs/BASLANGIC.md">Türkçe</a>
  <br><br>
  <a href="https://www.npmjs.com/package/create-video-engine"><img src="https://img.shields.io/npm/v/create-video-engine?color=6a3df0&label=npm" alt="npm version"></a>
  <img src="https://img.shields.io/badge/license-MIT-6a3df0" alt="MIT licence">
  <img src="https://img.shields.io/badge/tested%20with-Claude%20Code%20on%20macOS-17131f" alt="Tested with Claude Code on macOS">
</p>

# create-video-engine

**Your own video studio, set up by your coding agent.** It learns your brand, installs only the tools for the videos *you* make, checks every render before you see it, and writes every note you give it into a notebook, so the next video starts closer to what you want.

```bash
npx create-video-engine init my-studio
```

Then open the folder in Claude Code and say *"set up my studio"*. Built on [HeyGen HyperFrames](https://github.com/heygen-com/hyperframes) (HTML → MP4).

> **Status: 0.4, early.** Works end to end with Claude Code on macOS. Read [Known limits](#known-limits) before you rely on it.

## The notebook

<p align="center"><img src="media/readme-story.png" width="880" alt="First draft, the owner's note, the rule written into the notebook, the second draft, and the next video a day later."></p>

A real studio, one brand. The first draft missed; the owner said why in one sentence. The studio wrote it into `NOTEBOOK.md` in his own words, the second draft followed it, and the next video, a day later, started from the notebook on its own: **2 → 0 corrections, about 70 → 26 minutes.**

## Same engine, different notebooks

![Three brands, three studios](https://raw.githubusercontent.com/kerem-sahin/create-video-engine/main/media/demo.gif)

*Each video was made in its own studio from the brand's own material: hidden places from an app's own stories ([SweetSpot](https://github.com/kerem-sahin/create-video-engine/blob/main/media/sweetspot.mp4)), a first T-shirt collection from the maker's own prints ([subitz](https://github.com/kerem-sahin/create-video-engine/blob/main/media/subitz.mp4)) and a physio clinic app shown with sample data ([Fiziyoo](https://github.com/kerem-sahin/create-video-engine/blob/main/media/fiziyoo.mp4)). Shown here at double speed; click a name for the full video. Videos come without music: you add a sound when you post.*

## Why another video repo

There are dozens of "make a video with AI" repos. Most give everyone the same template, and you pick and glue the ones you need by hand. This one is different in three ways:

1. **It knows you.** Setup reads your material first (repo, site, screenshots, photos), asks at most six questions in your language, and writes a taste file: colours and fonts from your code, rhythm from reference videos, a signature taken from how your product actually behaves, and a list of things your videos never do.
2. **It knows what you make.** It asks what kind of videos you make and installs only those parts from a vetted catalog, with their source and licence recorded. Add more later with `add`.
3. **It grows with you.** After each video you say what you think in plain words ("too fast", "this sound doesn't fit"); it proposes concrete rule changes, applies only what you approve, and logs why.

And it never hands you a video it hasn't measured: blank or frozen stretches, empty first frames, still shots, empty areas, cuts off the beat, numbers on screen that you never gave it, loudness. A fresh-eyes reviewer sub-agent grades the frames without seeing the code, and for lessons a facts critic checks every sentence on screen against the real code and output.

## What a check looks like

Every render is measured before anyone calls it done. Real output for the subitz video above (shortened):

```
PASS    hyperframes check: 30 warning(s)
SAFE ZONE 2 text element(s) under the platform buttons (9:16: top 270, bottom 420, right 130 px); move them:
    15.4s  "was" is in the bottom band by 2 px
      21s  "your" is in the bottom band by 4 px
  PASS    first-frame     frame 0 has content
  PASS    frozen-stretch  no frozen stretch of 2s or more
  PASS    on-beat         all 4 declared boundary(ies) within 1.5 frames of a beat or half-beat (100 BPM)
  WARN    subject-scale   non-background content covers 10% of the frame (minimum 20%). The product is too small: make it fill the frame.
  WARN    variety         "hard cut on the beat: new question, shirt stays" 3 times in a row
  PASS    numbers         no numbers in the visible text
MOMENTS 3 moment(s) for you to watch or listen to:
       0s  hook: the first 2 s. Would this stop a scroll?
    23.2s  end card: is the last thing on screen what you want remembered?
RESULT ok (everything that ran passed; see skipped list)
```

A check that could not run is reported as *skipped*, never as passed. Then a reviewer sub-agent that has not seen the code grades the frames against your taste file, and you get three questions about the video; your answers become rules.

## Lanes (kinds of video)

| Lane | For | Parts it installs |
|---|---|---|
| `product-launch` | app, site or product launches and updates from real screens | screenshot crop, spring motion and shared-element carry |
| `social-photo` | a small brand's photos into Reels/TikTok/feed videos | photo shots that keep moving, offer cards |
| `talking-head` *(beta)* | YouTube talks/lessons and Shorts cut from them | local transcription, silence and filler cut (approved before it's applied), branded word-by-word captions, overlay cards, shorts with 9:16 reframe |
| `explainer` *(new)* | lessons without a camera: code, a tool, an idea | real code and recorded terminal output with exact highlights, spring motion, interface sounds |
| `podcast` *(beta)* | a podcast or voice recordings into vertical clips that draw what is said | reads the show's feed and past episodes into a memory, clip cutting, medium-model transcription with a sync check |

`npx create-video-engine catalog list` shows lanes and parts. Every part has a card with its source repository, licence and the HyperFrames version it was checked with; non-commercial sources are link-only and never copied.

## Install

Needs Node ≥ 22 and `ffmpeg`/`ffprobe` (8.x); on a Mac: `brew install node ffmpeg`. HyperFrames downloads its own headless Chrome for rendering. You also need a coding agent (tested with Claude Code).

```bash
npx create-video-engine init my-studio
cd my-studio
```

Open the folder in Claude Code and say: **"set up my studio"** (or in your language). Then: **"make a launch video"**, **"cut this recording into a YouTube video and a Short"**, **"make a Reel from these photos"**.

## What it costs

Measured in real sessions (Claude Opus, reviewers on Sonnet, M1 MacBook Air 8 GB), with the person answering as they went:

| | Time | New tokens | Cached reads |
|---|---|---|---|
| Brand setup + first 27 s launch video | about 70 min | about 0.6 M | about 28 M |
| A later 30 s video for the same brand | about 25 min | about 0.3 M | about 10 M |

On a Pro plan a first setup takes a noticeable share of the weekly limit. Later videos skip setup and need fewer corrections. No paid service is needed; optional paid parts (e.g. better transcription) always have a free fallback and are only installed if you say yes.

## Commands

```
init <dir>                      create a studio (installs the pinned HyperFrames locally)
doctor                          check Node, ffmpeg, Chrome, memory
add <part>|lane:<id>            install a part or a whole lane (copied, you own it)
remove <part>|lane:<id>         remove it (refuses if you changed its files)
upgrade                         update skills, recipes and parts; never touches your brands or edited files
catalog list|check              list lanes and parts / validate cards
verify <project> --mp4 <file>   measure a render (exit 0 ok, 1 problems, 2 could not check)
refs <video> --out <dir>        measure a reference video's grammar (cuts, rhythm, palette)
crop <image> --auto             cut a store screenshot down to the real app screen
```

No telemetry. No runtime dependencies. HyperFrames' own usage beacon is skipped.

## Known limits

Honest list, from our own tests:

- **No music from the engine.** The agent cannot hear, and free catalogues and code-made tracks were the weakest part of every test. Videos come without music, cut to a steady pulse, with the cut times: add a sound in Instagram or TikTok when you post, or give your own track and it goes under the video.
- **Layouts used to look alike across brands.** Colours, fonts and signatures differed, but most shots were a headline above one large subject. Each brand now gets its own family of three to five layouts at setup, `make` picks one per shot, and verify measures from the pixels when two shots in a row, or two brands, sit alike. New and not yet proven in a real video.
- **Talking-head lane is beta.** Proven end to end on a synthetic recording; not yet on real footage. The podcast lane has made two posted clips from a real show, both by its owner.
- **Only tested with Claude Code on macOS.** The studio has an `AGENTS.md`, so Codex, Cursor or Antigravity should be able to follow it, but we haven't verified that. Linux should work; Windows is untested.
- **Something broke?** A message with a code like `[CVE-E-FFMPEG]` has its fix in [docs/ERRORS.md](docs/ERRORS.md). Not solved: `npx create-video-engine doctor --report` in your studio prints a block to paste into an issue (user name and folders hidden).
- **Renders need a network connection** (HyperFrames loads GSAP and Google Fonts during render). Our own commands make no network calls except optional ones you ask for.
- **8 GB machines work but are slow;** renders take about a minute per 20 s.

## Credits

[HyperFrames](https://github.com/heygen-com/hyperframes) (Apache-2.0) does the rendering. Ideas were studied from many open repos; copied code is listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

MIT licence. Parts in `catalog/` copied from other projects keep their own licences, shipped next to their files and listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Can the videos be sold or posted by a business? The same file has a table of everything a studio uses, with a commercial-use column.

---

## Türkçe

**Kodlama ajanının kurduğu, sana ait bir video stüdyosu.** Markanı öğrenir, yalnızca senin yaptığın video türleri için gereken araçları kurar, her videoyu sana göstermeden önce ölçer ve geri bildirimini kurala çevirir; bir sonraki video istediğine daha yakın başlar.

**Kurulum:** Node 22+ ve ffmpeg gerekir (Mac'te `brew install node ffmpeg`); bir de kodlama ajanı (Claude Code ile denendi).

```bash
npx create-video-engine init studyom
cd studyom
```

Adım adım anlatım: [docs/BASLANGIC.md](docs/BASLANGIC.md). Kısaca: klasörü Claude Code'da aç ve **"stüdyomu kur"** de. Sonra: **"bir tanıtım videosu yap"**, **"bu kaydı YouTube videosu ve Shorts'a çevir"**, **"bu fotoğraflardan Reels yap"**.

**Dört hat:** ürün/uygulama tanıtımı, fotoğraftan sosyal medya videosu, podcast'ten çizimli kesit (beta), konuşma videosu (YouTube, beta). Kurulum hangisini yaptığını sorar ve yalnız onların parçalarını kurar; her parçanın kaynağı ve lisansı kayıtlıdır.

**Maliyet (gerçek oturumlardan):** marka kurulumu + ilk tanıtım videosu yaklaşık 70 dakika; aynı markanın sonraki videosu yaklaşık 25 dakika. Pro planda ilk kurulum haftalık limitin hissedilir bir kısmını kullanır. Ücretli servis gerekmez.

**Bilinen eksikler:** sistem müzik eklemez: video sabit bir tempoya kesilmiş gelir, sesi paylaşırken Instagram/TikTok'tan eklersin ya da kendi parçanı verirsin; markaların görüntü düzeni benzeşiyordu, her markaya kendi yerleşim ailesi ve bunu ölçen bir kontrol eklendi ama henüz gerçek videoyla denenmedi; konuşma videosu hattı henüz gerçek çekimle denenmedi; yalnız Claude Code + macOS'ta denendi. Ayrıntılar yukarıda, "Known limits" bölümünde.
