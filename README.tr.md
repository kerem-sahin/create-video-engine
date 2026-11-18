# create-video-engine

> **Herkesin birbirinin kopyası videolarını üreten hazır şablon skill'lerini kurmayı bırak.**  
> **[HyperFrames](https://github.com/heygen-com/hyperframes) üzerinde kendi deterministik yapay zeka video motorunu kur.**

[🇬🇧 English Documentation (README.md)](./README.md)

---

## Bu Proje Neden Var?

Claude Code ve Codex ile video düzenleme üzerine onlarca açık kaynak repoyu incelediğimizde ortaya çıkan temel gerçek şuydu:

1. **Tek bir hazır şablon reposu kurduğunuzda çıkan videolar herkesinkiyle aynı görünür.**
2. **Sadece uzun Markdown prompt kuralları yazmak yetmez — yapay zeka kod yazarken bu kuralları yarı yolda unutur.**
3. **HyperFrames bir "skill" değil, ana render motorudur.** Asıl farkı yaratan şey, o motorun üzerine kurduğunuz size özel yönetmenlik ve kalite kontrol sistemidir.

`create-video-engine`, bu boşluğu doldurur. Sadece metinden ibaret bir prompt değildir; içinde **gerçek çalışan Node.js denetim, marka çıkarma ve FFmpeg video analiz scriptleri** barındıran, sıfır dış bağımlılıklı (zero-dependency) bir **Meta-Skill + CLI** aracıdır.

---

## Mimari Akış

```mermaid
flowchart TD
    A["1. Girdiler<br/>Web Sitesi URL'si, HTML veya Referans .mp4"] --> B["2. Marka & Stil Çıkarıcılar<br/>extract-brand.mjs -> frame.md<br/>reverse-engineer-video.mjs -> STYLE.md"]
    B --> C["3. Kişisel Motor Kurucu<br/>scaffold-engine.mjs -> Özel HyperFrames Stüdyosu<br/>(AGENTS.md + index.html + engine.config.json)"]
    C --> D["4. 4 Deterministik Kalite Kapısı<br/>audit-project.mjs (0–100 Puan)"]
    D -->|BAŞARISIZ| C
    D -->|100/100 GEÇTİ| E["5. HyperFrames Render Hattı<br/>npx hyperframes lint -> check -> snapshot -> render (.mp4)"]
```

---

## 4 Deterministik Kalite Kapısı (`audit-project.mjs`)

Yapay zekanın kuralları hatırlamasını "ummak" yerine, `create-video-engine audit` HTML/CSS/GSAP kodunuzu (ve opsiyonel olarak ilk kare PNG/PPM ekran görüntüsünü) gerçekten ayrıştırır ve hata varsa çıkış kodu `1` döndürür:

| Kalite Kapısı | İlham Kaynağı | Kod Seviyesinde Ne Denetler? |
|---|---|---|
| **1. İlk Kare Kanca Kapısı** | `brag` | Sahne 1'in `t=0.0s` anında boş kalmamasını sağlar (`opacity: 1`, `data-start <= 0.15`, `<h1>`/`<svg>`/`[data-hook]` varlığı). `--snapshot` verilirse Frame 1 PNG/PPM dosyasının piksel varyansını ölçer. |
| **2. Geçiş Çeşitliliği Denetimi** | `saas-motion-kit` | Tüm `<section>` / `.scene` geçişlerini tarar (`data-transition` + GSAP tween'leri). **Arka arkaya aynı geçişin tekrar edilmesini engeller** ve en az `%70` geçiş çeşitliliği zorunlu kılar. |
| **3. Kesmesiz Kamera & Carry Kontrolü** | Sürekli akış yaklaşımı | Sahnelerin kopuk PowerPoint slaytları gibi değişmesini engeller. `#camera-rig`, sahneler arası `data-carry` ortak öğeleri ve `"-=0.35"` zaman çizelgesi bindirmelerini arar. |
| **4. Görsel, Fizik & Rakam Güvenliği** | `open-edit` & motion design | SVG `#motion-blur` / CSS blur varlığını kontrol eder, ana girişlerde robotik `ease: "none"`/`"linear"` kullanımını reddeder, `15` kelimeden uzun taşma riskli metin bloklarını yakalar ve ekrandaki tüm rakamları (`verifiedNumbers`) doğrulama listesine çıkarır. |

---

## Hızlı Başlangıç

### Seçenek A: AI Kodlama Ajanına Skill Olarak Kurma (Claude Code, Cursor, Antigravity, Codex)

```bash
npx skills add <kullanici-adin>/create-video-engine
```

Kurduktan sonra ajanına şunu söylemen yeterli:
> *"https://sitem.com adresini temel alarak bana 16:9 SaaS lansman videoları için kendi HyperFrames video motorumu kur."*

### Seçenek B: Tek Komutla Bağımsız Kişisel Stüdyo Kurma (Sıfır npm Bağımlılığı)

Gereksinim: **Node.js 20+** (Video tersine mühendislik ve MP4 render için **FFmpeg / FFprobe** + **Google Chrome / Chromium**).

```bash
# 1. Ortam kontrolü (Node, FFmpeg, FFprobe)
npx create-video-engine doctor

# 2. Tek komutla tamamen bağımsız kişisel video motorunu kur
#    (Web sitesinden frame.md, referans videodan STYLE.md çıkarır; kendi scriptlerini & skill'ini klasöre taşır)
npx create-video-engine init ./benim-studyom \
  --preset saas-launch \
  --lang tr \
  --url https://example.com \
  --video ./referans.mp4

# 3. Yeni kurduğun stüdyonun içinde denetle ve doğrudan MP4 render al
cd ./benim-studyom
npm run audit
npm run render
# -> ./out/video.mp4 + ./out/frame-0.1s.png çıktılarını üretir

# 4. Veya HyperFrames CLI ile canlı önizle & render al
npx hyperframes preview
npx hyperframes lint && npx hyperframes check && npx hyperframes render
```

Her modülü tek başına da kullanabilirsin (`extract-brand`, `reverse-video`, `analyze-audio`, `auto-cut`, `audit`, `render`) — tüm bayraklar için `npx create-video-engine --help`.

---

## Çoklu Profil Kütüphanesi (`profiles/`) & Bileşen Kayıt Sistemi

Tek bir stüdyonun içinde **hem YouTube kanalın hem web siten/mobil uygulaman** için ayrı ayrı kişiselleştirilmiş kütüphaneler tutabilirsin:

```bash
# 1. 16:9 YouTube kanalın için ayrı profil oluştur
npx create-video-engine profile create youtube-kanalim \
  --target ./benim-studyom \
  --preset talking-head-broll \
  --aspect 16:9 \
  --lang tr \
  --components youtube-lower-third,code-terminal,metric-counter,before-after-split

# 2. 9:16 ürün/web siten için ayrı profil oluştur (site renkleri ve ekran görüntüleriyle)
npx create-video-engine profile create urun-uygulamam \
  --target ./benim-studyom \
  --preset kinetic-reels \
  --aspect 9:16 \
  --lang tr \
  --url https://urunum.com \
  --assets ./ekran-goruntuleri

# 3. Kayıtlı tüm profilleri listele veya seçtiğin profilden doğrudan video kompozisyonu üret
npx create-video-engine profile list --target ./benim-studyom
npx create-video-engine profile compose urun-uygulamam --target ./benim-studyom
```

### Hazır Sahne Bileşenleri (`npx create-video-engine components` — 10 Anti-Slop Bileşen)
* `device-mockup` — Uygulama ekran görüntülerini gösteren 3D çerçeveli cihaz sahnesi
* `kinetic-typography` — Vuruşlara duyarlı, vurgulu (marker) kinetik tipografi kancası
* `code-terminal` — Geliştirici/YouTube videoları için animasyonlu macOS terminal penceresi
* `metric-counter` — İlerleme çubuklu, doğrulanabilir büyük KPI rakam kartları
* `youtube-lower-third` — YouTube bölümleri için alt bant (lower-third), yayıncı rozeti ve abone ol çağrısı
* `before-after-split` — Eski yöntem vs. yeni sistem yan yana karşılaştırma ekranı
* `cursor-demo` — Ucundan (`21% 14%`) tıklayan büyük `110px` imleç ve dalga efekti sahnesi
* `typing-bar` — Doğal dil girdi çubuğu, vurgulu kelime algılama ve anlık önizleme kartı
* `rail-captions` — Ana içeriği kaydırmadan alt bant altyazısı ve tek odak kelimelik vurgu
* `signature-outro` — Yuvarlak uygulama ikonu, başlık, özellik çipleri, CTA ve dürüst güven satırı

### Kod Tabanı Tarama, Prosedürel Ses Tasarımı & Tekrar Engelleme Geçmişi
* **`harvest-repo`:** Yerel bir proje klasöründen (`--repo`) renkleri (Tailwind v4 `oklch()` ve Swift `Theme.swift` dahil), ürün metinlerini, uygulama ikonunu ve ekran görüntülerini otomatik çeker.
* **`sound-pass`:** Vuruş ızgarasına kilitli prosedürel müzik (`nylon-guitar`, `electric-piano`, `marimba-pluck`, `oud-hicaz`) + ortak oda yankılı foley efektleri (`click`, `swish`, `tick`, `chime`, `stamp`) üretir ve insanın kulaklıkla dinlemesi gereken **en riskli 5 saniyeyi** (`sound-report.json`) raporlar.
* **Videolar Arası Hafıza (`history.json`):** Aynı profilde arka arkaya üretilen videolarda geçiş sırasını ve müzik paletini otomatik değiştirerek videoların birbirinin kopyası olmasını engeller.
* **`analyze-audio` & `auto-cut`:** BPM/vuruş analizi yapar, ham videolardaki boş sessizlikleri keser, `-15 LUFS` ses dengelemesi ve `bt709` renk doğruluğu ile MP4 + `--poster` kapak görseli üretir.

---

## Hazır Preset'ler

| Preset | Varsayılan Oran | Ritim Profili | Kullanım Alanı |
|---|---|---|---|
| `saas-launch` | `16:9` (1920x1080) | Dynamic SaaS Launch | Ürün tanıtımı, SaaS lansman ve özellik videoları |
| `kinetic-reels` | `9:16` (1080x1920) | High-Velocity Kinetic | TikTok, Reels ve YouTube Shorts için hızlı kinetik tipografi |
| `talking-head-broll` | `16:9` (1920x1080) | Dynamic SaaS Launch | Konuşan kafa + otomatik motion B-roll kartları |
| `cinematic-explainer` | `16:9` (1920x1080) | Cinematic Editorial | Hikaye odaklı anlatım, 3D kart derinliği ve yumuşak kamera kayışı |

---

## Testleri Çalıştırma

```bash
npm test
```

## Lisans

MIT — Detaylar için [LICENSE](./LICENSE). [HeyGen HyperFrames](https://github.com/heygen-com/hyperframes) üzerine inşa edilmiştir.
