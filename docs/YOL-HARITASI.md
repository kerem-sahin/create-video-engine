# Yol haritası (22 Kasım 2026, taslak)

*Üç araştırmanın birleşimi: (1) iyi sonuç veren ajan video sistemleri (HyperFrames skill'leri, brag-slim, video-motoru, Remotion skill'leri, motion-video-kit, onetake, 16 skill'lik bir karşılaştırma); (2) sesten/podcast'ten video ürünleri ve Türkçe yazıya dökme; (3) kendi repomuzun dürüst denetimi. Kerem onaylayınca bağlayıcı; `PRODUCT.md`'nin üç ayağı (seni tanır, ne yaptığını bilir, seninle büyür) aynen kalır.*

## Teşhis: yol doğru, yöntem yanlış

**Ölçülen doğruluk zevk değildir.** Bir karşılaştırmada 16 video skill'inin hepsi teknik kontrolleri geçti, hiç skill kullanmayan Claude da geçti; 16'nın 6'sı gözle bakınca skill'siz sonuçtan farksızdı. Bizim belirtimiz tam bu: kontroller "tamam" diyor, Kerem "yayınlamam" diyor.

Bizde olan:
- **Kural ağır, zevk hafif.** Ajan bir videodan önce ~540 satır kural okuyor (+ HyperFrames'in ~1.200 satırı). "Her sıfat sayı olur", boş alan yüzdesi, başlık katları, yasak yapılar: bunlar ajanı tasarlamaktan çok savunmaya itiyor; test raporları birbiriyle çelişen kurallar listeliyor. brag-slim ~120 satır, kontrol scripti yok, ajanı serbest bırakıyor; Kerem'in "kendi başına halletmişti" dediği bu.
- **Zevkin kaynağı yok.** Ajana onaylanmış iyi video, reddedilmiş kötü video ve nedeni, kişinin beğendiği bir videodan çıkarılmış "mekanizmalar" verilmiyor. Eleştirmen "videoya bakan yabancı" değil, kurallara göre not veren biri.
- **Döngü çok yavaş.** 46 sn video için 7–10 dk render, podcast denemesi 2 saat. Günde en fazla ~3 zevk turu; eleştirmenin bulduğu hatalar "yeniden render 30 dk" diye düzeltilmeden kaldı.
- **Platform erken büyüdü.** 2 günde 4 hat, ~24 parça, kart/hash/upgrade makinesi, 8 belge (~1.200 satır). Hiçbir hat Kerem'in gurur duyacağı bir şey üretmeden.
- **Müziği kodla besteliyoruz.** HyperFrames'in kendi rehberi açıkça "müziği kodla yazmaya uğraşma, kimse iyi mi diye duyamıyor" diyor. "Müzikler hep aynı" bunun sonucu.

Kanıtlanmış olan (korunacak): uzun video boru hattı (kayma 0 ms, normalize, sessizlik kesme, slice, SRT/bölüm), ses seviyesi ölçümü, Shorts yüz takibi, konuşma videosunda Kerem'in "gerçekten güzel" dediği sonuç, kanalın malzemesini okuma (show-reader) ve hafıza.

## Yayınlanabilir videoyu ayıran 7 şey (araştırmadan)

1. **Gerçek malzeme, uydurma değil:** kişinin gerçek ekranı, fotoğrafı, sesi, yazı tipi.
2. **Tek somut hikâye:** "hikâyesiz güzel hareket" zayıf videonun en sık sebebi.
3. **Dışarıdan zevk girdisi:** kişinin kendi markası, beğendiği bir videodan **adlandırılmış mekanizmalar** (zaman ve kareyle), büyüyen bir **yasak listesi** (modelin varsayılan klişeleri + kişinin sevmedikleri).
4. **Yapan değil, taze bir eleştirmen:** yalnız kareleri ve kişinin isteğini görür, "yabancı gözüyle bu ne anlatıyor?" diye bakar.
5. **Kişi döngüde, iki ucuz noktada:** başta üç hikâyeden birini seçer (yalnız yazı), ortada hızlı bir taslağa bakar; son render ondan sonra.
6. **Görsel söyleneni anlatır:** b-roll'un izlenmeye katkısı yalnız konuşulanı doğrudan gösterdiğinde ölçülmüş; genel görüntü katkı vermiyor.
7. **Ses bilinçli:** kişinin kendi parçası ya da kayıtlı bir katalogdan seçim, kullanılanlar listesiyle; bestelenmiş sentez değil.

## Yeni yöntem

- **İnce çekirdek, serbest ajan.** `make` ~120–150 satıra iner: amaç, birkaç kesin sınır (okunabilirlik, telif, kişisel veri, ses seviyesi), kalite çıtası ("her kare paylaşılabilir", "gerçek olanı göster") ve tasarım özgürlüğü. Bugünkü sayısal kurallar **talimat olmaktan çıkar, uyarıya döner** (verify söyler, ajan karar verir).
- **Kişinin defteri (zevk hafızası).** Marka, beğendiği videolardan mekanizmalar (kareyle), **onaylar da** (yalnız hatalar değil: "onay da derstir"), düzeltmeler, kişiye özel yasak listesi, yeniden kullanılabilir sahneler. Bugünkü STYLE.md + ledger + learn bunun içine toplanır.
- **Hızlı taslak döngüsü.** Önce düşük çözünürlüklü/sahne bazlı taslak (dakikalar, saniyeler), kişi bakar, sonra son render. Sahne değişince yalnız o sahne yeniden çizilir.
- **Taze eleştirmen.** Kareler + kişinin isteği + kişinin sevmedikleri; kurallara göre değil, yabancı gözle. Bulduğu P0'lar düzeltilmeden teslim yok.
- **Başarı ölçüsü tek:** Kerem "bunu yayınlarım" der. Her büyük değişiklik brag-slim ile **kör karşılaştırılır** (K1 gibi).

## Dondurulanlar (silinmez, büyütülmez)

- Yeni hat ve yeni parça yok (sesten video hariç, o da 3. aşamada).
- Katalog/kart/hash/upgrade makinesi olduğu gibi kalır.
- Belgeler: `PLAN`, `CONTRACTS`, `PARTS-FORMAT`, `HARVEST`, `REQUIREMENTS` güncellenmez; geçerli olanlar `PRODUCT.md` ve bu yol haritası.
- Müzik bestecisi (`music-scorer`) varsayılan olmaktan çıkar; kişi isterse kalır.
- Konuşmacı etiketleri yalnız kişi doğrularsa ekranda.

## Aşamalar

| # | Ne | Bitti demek |
|---|---|---|
| 0 | **Sadeleştirme** (yarım gün): dondurma, belgeleri iki belgeye indirme, bu haritanın onayı | Kerem onayladı |
| 1 | **Yeni çekirdek:** ince `make`, kişinin defteri, uyarıya dönen kurallar, hızlı taslak, taze eleştirmen | Temiz ajan bir videoyu yeni çekirdekle bitirir; taslaktan düzeltmeye geçiş dakikalar |
| 2 | **Kanıt:** aynı görevler üç yoldan (yeni çekirdek / brag-slim / eski sistem), Kerem kör puanlar. Görevler: Kerem'in bir uygulama tanıtımı, fotoğraftan bir Reels, kendi podcast'inden 30–60 sn'lik bir kesit | Yeni çekirdek en az ikisinde birinci; Kerem en az birine "yayınlarım" der |
| 3 | **Sesten video (çekirdeğin üstünde):** hafızadan sözlük → altyazı düzeltmesi (+ büyük/Türkçe ince ayarlı model, isteğe bağlı ücretli servis), her fikre özel görsel (çizim/grafik/gerçek malzeme), kişinin istediği şekilde sunucular; önce kısa kesit, sonra bölüm | Kerem kendi podcast kesitine "yayınlarım" der; altyazıda işaretli hata kalmaz |
| 4 | **Ses ve müzik:** kişinin parçası / açık lisanslı katalog + kullanılanlar listesi; isteğe bağlı yerel Türkçe sentetik ses (VoxCPM2, önce 8 GB'ta ölçülür) | "Müzikler aynı" şikâyeti biter |
| 5 | **Büyüme ve dış kullanıcı:** aynı kişide 3–5 video, düzeltme sayısı düşüyor mu; bir dış kullanıcı sıfırdan kurar | İkinci-üçüncü videoda düzeltme azalır; dış kullanıcı yardımsız video çıkarır |
| 6 | **Duyuru** | Kerem "artık işe yarıyor" der |

## Korunan kararlar (silinen belgelerden)

- **Eldeki malzeme nimettir** (Kerem, 22 Kasım): sistem önce kişinin zaten sahip olduğundan öğrenir (geçmiş bölümler, başlıklar, açıklamalar, site, kapak, eski videolar), sonra yalnız malzemenin cevaplamadığını sorar; kişinin talimatı her şeyin üstündedir. Parçalar hazır: `show-reader` (link/RSS/klasör → bölüm listesi, onaylı indirme), `memory` (toplu yazıya dökme, tekrar eden laf/isim dizini, kaynaklı CHANNEL.md).
- **Kimseye benzemez, kendine benzer:** beğenilen başka bir kanal yalnız ilke kaynağıdır; rengi, maskotu, düzeni kopyalanmaz.
- **Podcast için (3. aşama):** görseller hem ücretsiz (ajan kanalın tarzında çizer) hem isteğe bağlı ücretli (resim servisi) yoldan; sunucular kişinin istediği şekilde (Kerem: kapak tarzında karakter çizimi); altyazı büyük yerel model + hafızadan sözlük + kişinin kısa düzeltme turu; üçüncü kişi adları ekrana çıkmaz; konuşmacı etiketi yalnız kişi doğrularsa.
- **T1 dersi:** sabit sahne + ses dalgası + kutu blokları "yayınlanmaz" bulundu; o kod (podcast-scenes, assemble-long ses modu) silindi. `slice` ve uzun video birleştirme kaldı.
- **Türkçe sentetik ses adayı (4. aşama):** `alexturkey/voxcpm2-turkce-ses-tasarimi` (Apache-2.0, yerel, kelime zamanlarını kendisi verir; 8 GB Mac'te önce ölçülecek).

## Kerem'e sorular

1. Bu teşhise katılıyor musun: kuralları azaltıp ajanı serbest bırakmak, zevki senin malzemen + defter + taze eleştirmenden almak?
2. Müzik bestecisini varsayılandan çıkarmak (yerine senin parçan / açık lisanslı katalog) olur mu?
3. 2. aşamanın üç görevi uygun mu, değiştirmek istediğin var mı?

## 2. aşama bulguları (23 Kasım, puanlama sürüyor)

Kerem, podcast kesiti (yeni çekirdek): "hiç konuşmadığımız bir ajan çıkardıysa gerçekten bir ilerleme var". Eksikler:
- Görseller sesle tam senkron değil; sebep ölçülecek (kelime zamanları mı, sahne yerleşimi mi).
- Renkler siteden fazla birebir alınmış. Site rengi bir kaynak, birebir kopya değil: kurulum iki palet önermeli (birebir ve yorumlanmış), kişi seçmeli.

Ajanların ortak skill sorunları (düzeltilecek):
- `shots.json` ve `cues.json` biçimi yazılı değil; verify'ın üç kontrolü hep atlanıyor.
- 9:16 güvenli alan sayıları make, vertical.md ve verify arasında çelişiyor.
- Podcast hattı yok; captions "?" düşürüyor; yazıya dökme düzeltme akışının komutu yok; verify ses ölçümü ajanın kendi ölçümüyle tutmadı.
- Kişiye sorulamadığında "taslağı göster" adımının karşılığı yazılı değil; yeni stüdyoda hat listesi boş başlıyor.

## Sıradaki iş (23 Kasım, Kerem: "nasıl ilerlememiz lazımsa ayarla")

Çizim tek darboğaz değil; vizyonun her ayağı sırayla ilerler. Sıra:

1. **Podcast kesiti "yayınlarım"a kadar** (2. ve 3. aşama): fotoğraftan mürekkep çizim + kanalın çizim kütüphanesi (çizilen her şey saklanır, onaylanır, tekrar kullanılır), tek el kuralı (karakterler ve nesneler aynı çizgi ve detayda), güçlü kanca (ilk 2 saniye). Sonra aynı bölümden ikinci bir kesit: kütüphane gerçekten işe yarıyor mu.
   - **24 Kasım:** ilk kesit tamam. Kerem kendi stüdyosunda (testler/kerem-podcast) kendisi kullandı: "baya iyi ya. paylaşırım bunu." 12 mesaj, 1 gerçek düzeltme. Çıkan dersler sisteme işlendi (e3726e8). **Sıradaki:** aynı stüdyoda ikinci kesit; ölçülecek: düzeltme sayısı 1'den 0'a iniyor mu, kütüphane tekrar kullanılıyor mu, anı sistem seçebiliyor mu, yeni kurallar tutuyor mu.
   - **24 Kasım, ikinci kesit ("antikor"):** 0 düzeltme, 3 mesaj, 24 dakika; anı sistem seçti, Kerem değiştirmeden kabul etti ve paylaşır. Çizimler tek elden. Zayıf: ortası durağan (aynı iki çizim ~30 sn, değişimler küçük); kütüphane ve kalem kontrolü bu konuda hiç devreye girmedi (araba yoktu), yani henüz denenmedi; ara mesajlar yer yer İngilizce (kural eklendi). Adım 1 tamam sayılır; sıradaki adım 2.
2. **Tanıtım videosu yeniden** (2. ve 4. aşama): yeni müzik akışıyla; Kerem adaylardan seçer. brag'i geçmeden duyuru yok.
   - **24 Kasım, SweetSpot tanıtımı (27 sn):** 2 düzeltme, kurulum + brief 4 mesaj, toplam ~70 dk. Müzik akışı çalıştı (3 adaydan Kerem 3.'yü seçti). İlk taslak reddedildi: ekranlar alttan kesik yarım çerçevedeydi, tarif bunu söylüyordu; Kerem yalnız krem son kareyi beğendi, sistem bunu bütün videoya kural yaptı, ikinci taslak: "bu hali başarı olmuş". Brag ve eski sistemden belirgin farklı. Düzeltildi: tarif ekranın yalnız anlatılan parçasını büyük ve kesilmeden gösterir; örnek karede gerçek ekran olur; söylenen dokunma görünür. Zayıf kalan: her sahne aynı yerleşim, ilk kare ne işe yaradığını brag kadar net söylemiyor, ilk taslağa 41 dk. brag ile yan yana karşılaştırma Kerem'de (izlenecek-videolar/7-tanitim).
   - **Kerem'in kararı:** "brag'den çok daha iyi"; tek sorun müzik (brag'in de her videoda benzer sesi var). Katalog iyileştirmesi ve yerel model (ACE-Step, ~10 GB: kullanıcıya kurdurtulmaz) denendi/düşünüldü; Kerem: "müzik olayını direkt kaldıralım". Kaldırıldı: `music` komutu, Openverse kaynağı, kodla besteleme ve verify'ın müzik karşılaştırması. Video müziksiz, sabit bir tempoya kesilmiş gelir; teslimde kesme zamanları ve bpm: kişi paylaşırken Instagram/TikTok'tan ses ekler ya da kendi parçasını verir.
3. **Reels gerçek malzemeyle** (2. aşama): Kerem'den gerçek bir yerin/ürünün fotoğrafları istenir; anlamsız malzemeyle test yapılmaz.
4. **Uzun video** (seviye maddesi): podcast bölümünün tamamı; kesit akışının uzun hâli, hızlı taslak yolu.
5. **Üç farklı kişi** (seviye maddesi): üç farklı marka/kanal kurulur, videolar yan yana konur; birbirine benziyorsa sistem kurulumda yeterince öğrenmiyor demektir.
6. **Büyüme** (5. aşama): aynı kanalda 3–5 video, defter ve kütüphaneyle düzeltme sayısı düşüyor mu (ledger sayar).
7. **Dış kullanıcı** (5. aşama): biri sıfırdan, yardımsız kurar.
8. **Türkçe sentetik ses** (4. aşama, isteğe bağlı): VoxCPM2 8 GB'ta ölçülür.
9. **Duyuru** (6. aşama): yalnız Kerem "gerçekten işe yarıyor" deyince; repo tasarımı ve npm güncellemesi o zaman.

Her adım hangi ayağı ya da seviye maddesini ilerlettiğini söyler; söyleyemiyorsa yapılmaz.

**25 Kasım, yeni sıra** (1 ve 2 tamam, 7692050; kerem-podcast stüdyosu güncellendi, iki markanın müzik ayarı yeni kurala çekildi):
- **a. Büyüme:** aynı stüdyoda ikinci SweetSpot videosu. Sistem krem kâğıt ve ekran parçalarıyla başlamalı; hedef 0–1 düzeltme (6. madde).
  - **25 Kasım, "saklı spotlar" (30 sn):** 0 düzeltme, 3 mesaj (hikâye seçimi, "böyle iyi, son render", "Evet, paylaşırım"), ~26 dk etkin süre (Kerem'in ağ kesintisi hariç). Sistem stil sormadan krem kâğıtla başladı, önceki videonun yapısını kendisi işaretledi, bütün detaylar uygulamanın kendi spot hikâyelerinden. İlk SweetSpot: 2 düzeltme, ~70 dk. Zayıf: üç bilmece aynı kalıpta (aynı yerleşim, aynı ritim); Süleymaniye'nin fotoğrafı herkesin bildiği kartpostal manzarası ve ipucundaki çay ocağını göstermiyor, yani "saklı" iddiasını görüntü desteklemiyor; Moda ve Pokut fotoğrafları yumuşak.
- **b. Reels gerçek fotoğraflarla:** Kerem bir yerin ya da ürünün 8–15 fotoğrafını verir (3. madde).
- **c. Başka biri:** kendi malzemesiyle, temiz stüdyoda, yardımsız (5. ve 7. maddenin ilk gerçek kanıtı). Duyurudan önce şart.
  - **25 Kasım, hazırlık:** paket boş klasöre yeni kullanıcı gibi kuruldu. Bulunan: yeni beceriler npm'deki eski 0.1.0 motorla sessizce karışıyordu (sürüm 0.2.0'a çekildi; yayımlanmamış sürüm artık açıkça hata verir); doctor kullanılmayan araçlar için `pip install torch` ve Docker öneriyordu (gizlendi); README'de eski maliyet ve hatlar (gerçek ölçümle düzeltildi). Türkçe başlangıç sayfası: docs/BASLANGIC.md. **Bu test için önce GitHub'a push ve npm'de 0.2.0 yayını gerekir (Kerem'in kararı).**
  - **26 Kasım:** GitHub'a push edildi, npm'de 0.2.0 yayında (latest); npm'den temiz kurulum ve doctor geçti. Test hazır.
- **subitz (25–26 Kasım, ikinci marka, social-photo):** temiz stüdyo, Kerem'in FASHİON malzemesi; 25,2 sn, 4 taslak, 3 düzeltme. SweetSpot'tan belirgin farklı (ekru, çizim tişört, iki yana yaslı baskı). Üç düzeltmeyi de sistem kendisi yakalamalıydı: baskı yeniden dizildi ve tişörtte "yapıştırılmış" durdu; çizimdeki "BACK/FRONT" etiketleri videoya girdi; soru ve cevap aynı siyahtaydı. Son hâlde baskılar Kerem'in dosyasından kalın, yani ürün değişmiş. Eklendi: kişinin tasarımı kendi dosyasıyla gösterilir, değiştirilmez; dosyaları kullanmadan temizlenir; eleştirmen kareleri kaynak dosyayla karşılaştırır. Açık: her sahne aynı iskelet (iki markada da), tişört üstündeki baskı küçük.
- **Fiziyoo web uygulaması tanıtımı (Kerem haber verince):** iOS değil, web sürümü. Hem ürün videosu hem sistem testi (product-launch, yeni stüdyo). Gerçek hasta verisi görünmez: yalnız örnek veriyle çekilmiş ekranlar.
  - **30 Kasım – 1 Aralık, yapıldı (büyüme kanıtı):** temiz stüdyo (`fiziyoo-studyo`, 0.2.0, yalnız product-launch), örnek veriyle simülatör kayıtları; 11 video (25–82 sn, dikey). Kerem'den videoyu değiştiren düzeltme 0; tek not ilk videoda (bitiş listesinde Akupunktur yoktu, video olduğu gibi kaldı, kural deftere girdi). On taslak üst üste "böyle iyi" ile geçti; 1 Aralık'tan sonra Kerem taslak onayını kaldırdı ("sormadan hallet"). Eleştirmen video başına 2–5 hata yakaladı (toplam 32) ve hepsi teslimden önce düzeltildi. En sık yakalananlar: sahnenin yükleme/boş listeyle açılması (6 video), başlığın görüntüden fazlasını vaat etmesi (4), iki ekranın birbirine karışan geçişi (2), dokunma işaretinin geç düşmesi (2), bitiş kartının alttaki 420 px'e girmesi (2). Bunlar tarife (`product-launch` → Screen recordings) ve ölçüme döndü: verify artık 9:16 güvenli alanı kendisi ölçüyor (`SAFE ZONE`). Bu ölçüm teslim edilmiş iki videoda küçük taşma buldu (06-Görevler'de başlık sağ banda 52 px, 07'de 12 px; HyperFrames'in Reels alanına göre sorun yok, TikTok alanına göre taşıyor). Bekleyen iki video Kerem'in malzemesini bekliyor (kâğıt fotoğrafları, babasının kaydı).
- **2 Aralık, efekt sesleri geri:** müziği kaldırırken dokunma/klavye seslerini üreten kod da gitmişti, videolar tamamen sessizdi. Yeni `ui-sfx` parçası: 13 CC0 ses (7 gerçek tuş vuruşu, enter, dokunma, tik, pop, bildirim, kısa geçiş; 232 KB) ve `sfx-track.mjs` (sfx.json'daki anlardan tek bir kısık iz; yazılan her harfe ayrı tuş). product-launch hattında; make ve tarif her görünen dokunma/yazma/toast'a ses ister. Fiziyoo videosu üstünde render + verify: ses ölçümü geçti (tepe −3,8 dBTP).
- **4 Aralık, anlatım hattı (`explainer`):** kanalın Git ve Swift videoları motorun dışında elle yapılıyordu. Eklendi: `real-source` (kod dosyadan, çıktı kayıttan, vurgu metinle), tarif, verify'da `ids` kontrolü ve `text_led`. Temiz ajan (Sonnet, PlainParse, dikey): ilk video 13 dk, ders doğru ama her sahne terminal kutusu; tarif sıkılaştı, ikincisi 6 dk ve belirgin daha iyi. **Kanıt eksik:** tarifteki örnek ikinci videonun ana sahnesini ele vermişti (çıkarıldı), yani ajanın resmi kendi bulduğu henüz görülmedi. Kerem ikinci video için: "valla süper, ses olayı da güzel olmuş". Ardından "Swift kısaca 4 · Tuple" kanalın stüdyosunda yalnız bu hatla yapıldı: konuyu ve sahneleri ajan buldu, ~11 dk, 2 render, gözden geçirmede 2 altyazı düzeltildi, Kerem düzeltmeden onayladı ("Evet, yükle"). Git kısaca 6 ve 7 de bu hatla yapıldı; ikisinde de yayından önce benim yakaladığım bir anlam hatası vardı (eksik commit adımı, Git uyarısının ters anlatılması).
- **6 Aralık, doğruluk kontrolcüsü:** verify artık ekrandaki her yazıyı zamanıyla `.cve/claims.md`'ye yazıyor; verify skill'inde 3. adım "facts critic" (doğru mu, eksik adım var mı, yanıltıcı mı, yazımı doğru mu; bir mesajı anlatan cümlede özne ve nesne yan yana). Sınav: iki videonun düzeltilmemiş hâli, hata söylenmeden temiz ajanlara verildi. İlk talimatla eksik commit adımı bulundu, ters cümle kaçtı; özne-nesne kuralı eklenince ters cümle de bulundu (P0). Kaçan: "rafdan" yazım hatası. Bonus: planlı iki videoda gerçek P1'ler (`>` var olan .gitignore'u siler, `modified` ekranda gösterilmeyen bir düzenlemeye bağlı; pop çakışmada rafı silmez).
- **d. Uzun video, e. duyuru.**
- 8. madde (VoxCPM2) ağır model kurulumu içeriyor: 10 GB dersinden sonra yalnız isteğe bağlı ve hafifse yapılır.
- **8 Aralık, yerleşim çeşitliliği (R4):** üç markanın videolarında her sahne aynı iskeletteydi (üstte başlık, altta tek büyük kart). Kök: `STYLE.md`'de yerleşim yoktu, tek onaylı örnek kare her sahneye kopyalanıyordu; tanıtım tarifinin "%85–95 genişlik" kuralı ve 9:16 bandı bunu besliyordu; verify yalnız ajanın yazdığı etiketlere bakıyordu. Eklendi: markanın yerleşim ailesi (kurulum 5. adım, örnek kare iki düzende), `make` her sahneye bir düzen seçer ve `shots.json`'a yazar (arka arkaya aynısı yok, 4+ sahnede en az 3), verify `layout` karelerden ölçer. Eski videolarda ölçüm: SweetSpot ve Fiziyoo'da komşu sahneler %70–100 benzer, Git dersinde çoğu %10–60; Fiziyoo sahnelerinin %82'si SweetSpot'unkine benziyor. **Sıradaki:** üç markada birer yeni video, eskileriyle yan yana; Kerem karar verir.
