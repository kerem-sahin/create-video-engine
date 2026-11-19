# create-video-engine — Başarı Şartları (A'dan Z'ye)

*19 Kasım 2026. Bu belge işin "bitti" tanımıdır. Her iş bir şarta bağlanır; şartı olmayan iş yapılmaz. Durum işaretleri: ✅ var ve denendi · ⚠️ kısmen / denenmedi · ❌ yok.*

---

## 0. Hedef ve "başardık" tanımı

**Hedef:** İnsanlar repoyu indirir, ajanına "markamı kur" der; sistem onu tanır, ona özel bir video stüdyosu kurar, şablon gibi durmayan ve olduğu gibi paylaşılabilecek videolar üretir, her geri bildirimle o kişiye biraz daha yaklaşır.

**Başardık demek için üç kanıt gerekir** (ölçülebilir, sırayla):

| # | Kanıt | Nasıl ölçülür |
|---|---|---|
| K1 | **Kalite:** aynı ürün için bizim videomuz brag'inkinden kötü değil | SweetSpot için bizim videomuz ile brag'in videosu, Kerem + en az 2 kişiye isimsiz gösterilir; "hangisini paylaşırdın?" sorusunda en az berabere |
| K2 | **Kişisellik:** üç farklı marka üç farklı video, ikinci video birinciden iyi | 3 markanın videoları yan yana birbirine benzemez; her markada 2. videonun düzeltme sayısı 1.'den az |
| K3 | **Bağımsızlık:** sistem bizsiz çalışır | Bu konuşmayı hiç görmemiş bir ajan, yalnız repo + README ile kurulumdan teslime kadar gider; en az 2 farklı ajanda (Claude Code + bir başkası) ve en az 1 dış kullanıcıda |

K1–K3 sağlanmadan yayın yapılmaz. Yıldız sayısı hedef değil, sonuçtur.

---

## 1. Kullanıcı yolculuğu (A → Z)

Her adımda ne olmalı, ne ters gidebilir, hangi şart onu korur.

| Adım | Olması gereken | Ters gidebilecek | Şartlar |
|---|---|---|---|
| A. Repoyu bulur | README 10 saniyede ne olduğunu ve farkını anlatır; demo videoları en üstte | "Bir video reposu daha" sanılır | L1–L4 |
| B. Kurar | Tek komut; eksik araç varsa nasıl kurulacağı söylenir; ilk videonun tahmini maliyeti söylenir | Node/ffmpeg/Chrome eksik, Windows, kredi korkusu | A1–A6 |
| C. Markayı tanıtır | Ajan önce malzemeyi okur, sonra kişinin dilinde en fazla 6 soru sorar; ürünün kendi davranışını ve sesini bulur | Kişi teknik değil; malzeme az; sistem fontu | B1–B8 |
| D. Zevki onaylar | Kısa özet + tek bir stil karesi; kişi "evet/şunu değiştir" der | Kişi dosya okumak zorunda kalır | B9–B10 |
| E. Video ister | Brief tek mesaj; 3 hikâye; kişi seçer | Uzun soru listesi | C1–C3 |
| F. Video üretilir | Gerçek arayüz; ritim önce; müzik kurguyla bestelenir; marka imzası; okunur yazı | Şablon görünümü, slayt gösterisi, sessizlikte tek efekt | C4–C14, D1–D7 |
| G. Kontrol edilir | Ölçülemeyen başarı yok; taze göz eleştirmen; ses listesi; insana 5 soru | Bozuk video "başarılı" diye gelir | E1–E10 |
| H. Teslim | Dosya, ne kontrol edildiği, atıf satırı, paylaşım metni | Atıf unutulur | E11, J2 |
| I. Geri bildirim | Kişi düz cümle söyler; sistem kurala çevirir, onaylatır | "Meh" gibi belirsiz yorum | F1–F5 |
| J. Sonraki video | Öğrenilenle başlar; tekrar etmez; daha ucuz | Aynı video tekrar, maliyet patlar | F6, G1–G4, H1–H3 |
| K. Güncelleme | `upgrade` ile yeni sürüm; zevk dosyaları korunur | Skill'ler eskir, HyperFrames kırılır | K1–K4 |

---

## 2. Şartlar

### A. Kurulum ve ortam
| ID | Şart | Test | Durum |
|---|---|---|---|
| A1 | Tek komutla stüdyo: `npx create-video-engine init <klasör>` | Temiz bir klasörde 2 dk altında biter | ✅ (yerel checkout ile; npm'de yayınlanmadı) |
| A2 | `doctor` eksikleri ve çözümlerini söyler | Node/ffmpeg kaldırılınca net talimat | ✅ |
| A3 | HyperFrames sürümü sabit | studio package.json tam sürüm | ✅ |
| A4 | Claude Code dışında en az bir ajan | Codex veya Antigravity'de setup→verify | ❌ |
| A5 | İlk videodan önce tahmini maliyet | `estimate` token ve süre aralığı verir | ❌ (ölçüm var: kurulum+video ≈170k token Sonnet) |
| A6 | macOS ve Linux; Windows için dürüst not | Linux'ta CI testi | ⚠️ yalnız macOS denendi |

### B. Tanışma ve kişiselleştirme (setup)
| ID | Şart | Test | Durum |
|---|---|---|---|
| B1 | Önce envanter, sonra soru | Kaynak verilince bilineni sormaz | ✅ (temiz ajan testi) |
| B2 | Kişinin dilinde konuşur | Türkçe yazana Türkçe | ✅ kural var, ⚠️ yeniden denenmedi |
| B3 | Renk/font koddan birebir | Theme.swift/CSS'ten hex | ✅ |
| B4 | Ürünün kendi davranışından imza | SweetSpot "YAYINDA", Plainday alt çizgi | ✅ |
| B5 | Ürünün kendi sesini koddan bulur, tahmin etmez | SweetSpot zil | ✅ kural var (bir kez kaçırıldı, düzeltildi) |
| B6 | Sistem fontlarına açık lisanslı karşılık + Türkçe glif | SF → Roboto vb. | ✅ |
| B7 | Mağaza görsellerinden arayüz kırpma | çerçeve/başlık temiz kırpılır | ✅ `crop --auto` (6 gerçek mağaza görselinde doğru; tam ekran görselde dokunmaz) |
| B8 | Referans videodan dilbilgisi (ritim, kesim) | `refs` | ✅ |
| B9 | Kişiye dosya değil özet gösterilir | renk/font/ritim/yasak/imza özeti | ✅ |
| B10 | Stil karesi onayı | tek kare, en fazla 2 tur | ✅ kural, ⚠️ kişiyle denenmedi |
| B11 | **Parça seçimi:** ihtiyaca göre katalogdan sahne/kontrol/ses parçası seçer | farklı ihtiyaç → farklı parça seti | ❌ (katalog yok) |

### C. Görüntü kalitesi (make)
| ID | Şart | Test | Durum |
|---|---|---|---|
| C1 | Brief tek mesaj, tahminli | | ✅ |
| C2 | 3 farklı yapıda hikâye, kişi seçer | | ✅ |
| C3 | Sayısal SPEC (her sıfat sayı) | | ✅ |
| C4 | Gerçek ürün arayüzü, uydurma yok | | ✅ |
| C5 | Telefonda okunur yazı (16:9 ≥48 px, 9:16 ≥40 px) | ölçülür | ⚠️ kural var, ölçülmüyor |
| C6 | Boş geçiş karesi yok | `near-empty` | ✅ |
| C7 | **Ritim önce:** geçişler vuruşta | sahne başları vuruş katı | ✅ kural + `on-beat` ölçümü, ⚠️ yeni yöntemle video üretilmedi |
| C8 | **Geçiş çeşitliliği:** aynı geçiş art arda yok, son videoları tekrar etmez | ledger + ölçüm | ✅ `shots.json` + `variety` ölçümü |
| C9 | **Doğal hareket:** yay (spring) ve oturma; robotik lineer yok | hareket kütüphanesi | ✅ `parts/motion/cve-motion.js` (deterministik, testli) |
| C10 | **Süreklilik:** sahneler kopuk slayt gibi değil, bir öğe bir sonrakine taşınır | süreklilik ölçümü | ✅ `CVE.carry` + make kuralı; ⚠️ ölçümü yok, alt-kompozisyonlar arasında çalışmaz |
| C11 | Durgun uzun tutuş yok (5 sn hiç kıpırdamayan harita) | hareket enerjisi ölçümü | ✅ `stillness` (SweetSpot v2'deki kayan haritayı yakaladı) |
| C12 | Kapak karesi 0. kareye gömülü | platform küçük resmi doğru | ✅ `poster` ölçümü + make kuralı |
| C13 | Ekrandaki her rakam brief'te var | rakam listesi karşılaştırılır | ✅ `numbers` (ekran metni ↔ BRIEF.md) |
| C14 | Dikey/yatay/kare formatlar | 9:16 ve 16:9 denendi | ✅ |
| C15 | **Canlı:** ürün kullanılırken gösterilir (dokunma, kaydırma, yazma, durum değişimi); yalnız kayan ekran görüntüsü en fazla 1 | kritik + insan | ✅ kural (brag'den), ⚠️ ölçümü yok |

### D. Ses
| ID | Şart | Test | Durum |
|---|---|---|---|
| D1 | Müzik kullanıcıdan istenmez | | ✅ |
| D2 | Müzik kurguyla bestelenir (tempo, akor, ton) | `music --score` | ✅ araç, ⚠️ Kerem'in kulak testi bekleniyor |
| D3 | Efektler müziğin içinde, aynı tonda, aynı odada | score cue'ları | ✅ araç |
| D4 | Marka enstrümanı; iki marka aynı sesi paylaşmaz | palette | ✅ araç |
| D5 | Fragman sesleri yasak (bas darbesi, whoosh) | | ✅ |
| D6 | Seviye: müzikli −17…−12 LUFS (hedef −16), tepe ≤ −1 dBTP; seyrek seste kısa süreli tavan | verify | ✅ kısa süreli tavan −9 LUFS (SweetSpot v1'in −5,9'unu yakaladı) |
| D7 | Kalite çıtası: brag'in müziğine kulakta yetişir | Kerem dinler | ❌ beklemede |

### E. Kontrol (verify) — "ölçülmemiş başarı yok"
| ID | Şart | Durum |
|---|---|---|
| E1 | HyperFrames check (JSON'a güvenir) | ✅ |
| E2 | Süre/kare, ilk kare, boş/donmuş/neredeyse boş kare | ✅ |
| E3 | Ses var mı, seviye | ✅ |
| E4 | Atlanan kontrol "geçti" sayılmaz | ✅ (denetçi açığı kapatıldı) |
| E5 | Ses listesi (eleştirmen duyamaz, okur) | ✅ |
| E6 | Taze göz eleştirmen alt ajan, okunur kareler | ✅ sahne başına 960 px kare |
| E7 | Hareket enerjisi (durgunluk) | ✅ (C11) |
| E8 | Yazı boyutu ve okuma süresi | ⚠️ HyperFrames kısmen |
| E9 | Rakam kontrolü | ✅ (C13) |
| E10 | İnsana "şu 5 anı dinle/izle" listesi | ✅ `MOMENTS` |
| E11 | Teslim notu: dosya, kontroller, atıf, paylaşım metni | ⚠️ kısmen |

### F. Öğrenme (learn)
| ID | Şart | Durum |
|---|---|---|
| F1 | Düz cümle → somut kural (sayı) | ✅ |
| F2 | Belirsizse 2 yorum sunar, kişi seçer | ✅ |
| F3 | Onaysız değişiklik yok, kayıt (CHANGES) | ✅ |
| F4 | Yeniden üretim ve düzeltme sayısı ölçümü | ✅ (PlainParse 2→0, SweetSpot 1→0) |
| F5 | Ses/müzik geri bildirimi kurala dönüşür | ✅ |
| F6 | Ledger ile tekrar önleme (kodla) | ✅ (C8) |

### G. Katalog (parçalar) — "kendi sistemini kurmak" burada
| ID | Şart | Durum |
|---|---|---|
| G1 | Parça kartı formatı: ne işe yarar, kaynak, lisans, doğrulandığı sürüm, örnek | ✅ `catalog/` + `catalog check` (8 kart) |
| G2 | Parça türleri: sahne blokları (HyperFrames kayıt formatı), hareket, kontrol, ses paleti | ❌ |
| G3 | setup ihtiyaca göre parça seçer ve stüdyoya kurar | ❌ |
| G4 | Lisansı kapalı repolar yalnız bağlantı + uyarı | ✅ doğrulayıcı NC lisansta dosyaya izin vermez |
| G5 | Dışarıdan katkı rehberi + kartı doğrulayan CI | ❌ |
| G6 | **Toplama listesi:** araştırılan her fikrin durumu takip edilir (`docs/HARVEST.md`) | ✅ 27 fikir |

### H. Maliyet
| ID | Şart | Durum |
|---|---|---|
| H1 | Bir videonun token maliyeti ölçülür ve README'de dürüstçe yazar | ⚠️ bir ölçüm var |
| H2 | Markanın kendi şablonları: onaylı sahneler değişkenli bloğa döner | ❌ (fikir, Faz 2) |
| H3 | Taslak render ve az tur: gereksiz render yok | ⚠️ |

### I. Hatlar
| ID | Şart | Durum |
|---|---|---|
| I1 | Tanıtım/demo videosu (ürün, uygulama, repo) | ✅ (K1 bekleniyor) |
| I2 | Konuşan kafa + grafik (YouTube/Reels): yazıya çevirme, boşluk kesme, marka altyazısı, kartlar | ❌ (Kerem'den çekim bekleniyor) |

### J. Hukuk ve güvenlik
| ID | Şart | Durum |
|---|---|---|
| J1 | Lisansı kapalı koddan kopya yok | ✅ |
| J2 | CC BY atıfı teslim notuna ve paylaşım metnine girer | ⚠️ (müzik yolunda var, teslim notunda zorunlu değil) |
| J3 | Telemetri yok; HyperFrames beacon kapalı | ✅ |
| J4 | Kişisel veri/başkasının fotoğrafı kullanılmaz kuralı | ✅ setup + make skill'lerinde |
| J5 | İndirilen dosyalar güvenilmez veri olarak işlenir | ✅ |

### K. Bakım
| ID | Şart | Durum |
|---|---|---|
| K1 | `upgrade`: stüdyonun skill'leri yenilenir, zevk dosyaları korunur | ❌ |
| K2 | Haftalık otomatik test: HyperFrames'in yeni sürümüyle örnek render | ❌ |
| K3 | Sürüm notları | ❌ |
| K4 | Testler (şu an 108) her değişiklikte geçer | ✅ |

### L. Yayın ve dağıtım
| ID | Şart | Durum |
|---|---|---|
| L1 | İngilizce README (Türkçe ikinci): fark, kurulum, demo, dürüst maliyet | ❌ (eski taslak var) |
| L2 | Demo: "bir kişi, üç marka" + "1. video → geri bildirim → 2. video" | ⚠️ 2 marka hazır, müzikli sürümler yok |
| L3 | GitHub'a yayın, npm paketi | ❌ (Kerem onayıyla) |
| L4 | Duyuru planı: X, Reddit, HN, Türkçe video; Avenox'a ulaşma | ❌ |

---

## 2.5 Aşama 2'ye girmeden önce (hazırlık denetimi, 19 Kasım)

Kerem'in uyarısı: "çok eksiği varken test yapma hatasını yapmayalım." Test ancak bunlar tamamsa başlar:

| # | Ön şart | Durum |
|---|---|---|
| H1 | Kontroller beğenilen bir videoyu haksız yere kırmamalı (brag'in SweetSpot videosuyla kalibrasyon) | ✅ 2 hata bulundu, düzeltildi (bitiş anı, ses alt sınırı) |
| H2 | brag'in skill'indeki her kuralın karşılığı bizde var mı (satır satır karşılaştırma) | ✅ 5 eksik kural eklendi (HARVEST 28–32) |
| H3 | Müzik besteleyicinin sesi Kerem'in kulağından geçti (D7) | ✅ 19 Kasım: piyano (felt) daha iyi, iki enstrüman arası fark küçük; brag'e göre son söz isimsiz karşılaştırmada |
| H4 | Ben önce kendi kuru denememi yaparım; Kerem'e yalnız verify'dan geçmiş, eleştirmen bulguları çözülmüş video gider | ✅ deneme 1 elendi (ürün küçük, alt %30 boş; verify geçirmişti → `empty-area`, `subject-scale`, kareyi doldur kuralı); deneme 2 isimsiz karşılaştırmaya gitti (`output/k1/karsilastirma/`) |

**K1 sonucu (19 Kasım, Kerem):** "ikisi de gayet güzel", yani berabere. Videoyu daha önce görmemiş 2 kişinin oyu bekleniyor.

Deneme 2'den kalan sistem eksikleri (sonraki tur): `crop --auto` çerçeve kırıntısı bırakıyor; HyperFrames `sound.md` "kodla müzik yazma" ile bizim besteleyici çelişiyor (AGENTS'te açıkça geçersiz kılınmalı); `STYLE.md` `sound.cues`'ta damga/zil gibi ürün sesini eşleyecek anahtar yok; Reels güvenli bölge sayıları HyperFrames içinde tutarsız; maliyet: ≈225k Sonnet token, 65 araç çağrısı, 15 dk, 5 render.

## 3. Kalite çıtası: "paylaşılabilir" ne demek

Bir video ancak şunların hepsi sağlanınca teslim edilir:
1. verify çıkış kodu 0 (ölçülemeyen başarı yok).
2. Eleştirmenin ilk 3 bulgusu çözülmüş ya da kişiye sorulmuş.
3. Müzik kurguyla bestelenmiş; geçişler vuruşta.
4. İlk 2 saniyede ürünün kendisi ekranda, boş açılış yok.
5. Hiçbir sahne 3 saniyeden uzun durgun değil (bitiş kartı hariç).
6. K1 karşılaştırmasında brag'den kötü değil.

---

## 4. Yol haritası (kapılı)

Her kapı geçilmeden sonrakine geçilmez. Kapıda Kerem'e yalnız bir soru sorulur.

| Aşama | İş (şartlar) | Kapı |
|---|---|---|
| **1. Toplama** | `HARVEST.md` (G6); eksik parçalar: geçiş çeşitliliği + ledger ölçümü (C8, F6), yay hareketi ve süreklilik (C9, C10), hareket enerjisi (C11, E7), kapak karesi (C12), rakam kontrolü (C13, E9), insana 5 an (E10), seyrek ses tavanı (D6), okunur eleştirmen kareleri (E6), kırpma aracı (B7), J4 kuralı | Testler geçer; her parça kartlı |
| **2. Kalite kanıtı (K1)** | Temiz ajan SweetSpot'u bütün parçalarla baştan yapar | Kerem + 2 kişi: brag ile isimsiz karşılaştırma, en az berabere |
| **3. Katalog** | Parça kartları ve seçimi (G1–G5); setup parça seçer (B11) | Farklı ihtiyaçlı 2 markada farklı parça seti kurulur |
| **4. Üçüncü marka + kişisellik (K2)** | Temiz ajan 3. markayı (ör. Plainday) baştan yapar; öğrenme turu | 3 video birbirine benzemez; 2. videolarda düzeltme azalır |
| **5. İkinci hat** | Konuşan kafa (I2) | Kerem'in çekiminden paylaşılabilir bir video |
| **6. Bağımsızlık (K3)** | İkinci ajan (A4), maliyet tahmini (A5), `upgrade` (K1), Linux CI (A6) | Codex/Antigravity'de uçtan uca; 1 dış kullanıcı yardımsız kurar |
| **7. Yayın** | README, demo, npm, duyuru (L1–L4) | Kerem'in "yayınla" onayı |

Süre tahmini (dürüst, belirsiz): 1–2 gün, 1 gün, 2–3 gün, 1 gün, 3–5 gün, 2–3 gün, 1–2 gün → yaklaşık **2–3 hafta**.

---

## 5. Çalışma kuralları (bundan sonra)

1. Her iş bu belgedeki bir şart ID'sine bağlanır. Şartı olmayan yeni iş önce buraya yazılır.
2. Bir sorun bulununca önce "hangi şart eksikti" sorulur; video değil sistem düzeltilir.
3. Kerem'e teknik ayrıntı değil, kapı sonuçları ve tek soruluk kararlar gider.
4. Her aşama sonunda bu belgenin durum sütunları güncellenir.
5. Araştırmadan çıkan her fikir `HARVEST.md`'ye girer; "aldık mı?" sorusunun cevabı her zaman orada.
6. Ben (Claude) video zevkine karar vermem; ölçerim, insan karar verir.
