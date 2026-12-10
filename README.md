# SEO Intelligence Cloud (Apps Script sürümü)

Modunera ve DentistGuideTurkey için Google'ın sunucularında çalışan SEO sistemi. Bilgisayar kapalıyken de çalışır.

- **Panel (mobil):** https://script.google.com/macros/s/AKfycbwR5K1Llx_pJ7U0biemLgx5_JONz2c4NCNYj75jRVkYN2_jh9tAWnR0T0QYsokCt5Kb6Q/exec (yalnızca yns01022@gmail.com açabilir)
- **Veritabanı:** "AI Görünürlük Raporu" Google Sheet (db_*, ai_gorevler, İndeks Durum, sistem_log sekmeleri)
- **Kod:** Apps Script projesi "AI Görünürlük Raporu" (Kod.gs, SEOCloud.gs, Panel.html). Bu dal yalnızca yedek ve sürüm kaydı.

## Neden Apps Script

Site sahibinin seçimi (2026-12-09). Sunucu, veritabanı ve fatura gerektirmiyor. Google API'leri kendi hesabıyla yetkili. Sınırları aşağıda.

## Zamanlama (Europe/Istanbul)

| Saat | İş | Ne yapar |
|---|---|---|
| Pazartesi 05:00 | `psiKontrol` | PageSpeed (mobil): site başına ana sayfa + en çok gösterim alan 5 sayfa → db_psi. |
| Çarşamba 05:00 | `rakipAnaliz` | Pazar bazlı (`EK.pazarlar`): Modunera DE 5, AT/CH/NL/GB/FR/DK 2'şer, LU 1; DGT GB 4, US 4, SE 3 sorgu. Her sorgu o ülkenin Google'ında (Serper, ilk 10) aranır → db_rakip. Haftada 29 kredi. |
| 06:00 | `veriTopla` | Search Console'dan son tamamlanmış günün toplamları, 250 sorgu, 250 sayfa, ülke ve cihaz verisi → db_* sekmeleri. Aynı gün tekrar çalışırsa üzerine yazar, mükerrer kayıt oluşmaz. İlk çalışmada geçmişi doldurur. |
| 06:15 | `ga4Topla` | GA4: son 7 gün, kanal bazında oturum / etkileşimli oturum / dönüşüm → db_ga4. |
| 06:30 | `gunlukIndeks` | Site başına 40 URL'yi URL Inspection API ile kontrol eder, 20+20 sayfayı IndexNow'a gönderir. Google'ın "dizine eklenmesini iste" düğmesinin API'si yok; Google tarafı site haritası + lastmod ile yürür. |
| 07:00 | `aiAnaliz` | Fırsat bulucu (4–20. sıra, düşük CTR, trafik kaybı, yamyamlık, ülke fırsatı, yeni görünürlük) + Gemini görevleri → ai_gorevler. |
| 08:00 | `gunlukRapor` | İki marka için yönetici e-postası. |
| Saatte bir | `githubAktar` | 1) Kapanan issue'ları tabloya yazar (tamamlandı → yapıldı, planlanmadı → reddedildi). 2) Otomatik onay (`OTO`): Gemini önerisi olan, skoru ≥60, tipi Düşük CTR / Trafik kaybı / Sıralama 4-20 / Yamyamlık olan görevlerden site başına günde en çok 2'si. Ülke fırsatı ve Yeni görünürlük otomatik onaylanmaz (yeni sayfa ister). 3) Onaylıları `seo-gorev` (+ otomatik onaysa `otomatik`) etiketli issue olarak açar. Kod değiştirmez. |
| Saatte bir | `siteKontrol` | İki sitenin DNS'ini (Google 8.8.8.8) ve ana sayfasını kontrol eder; durum değişince (düştü/düzeldi) e-posta atar. 2026-12-09 DGT alan adı kesintisinden sonra eklendi. |
| Her gün (bulut) | Claude zamanlanmış görevi | `seo-gorev` etiketli açık issue'ları alır, depo kurallarına (CLAUDE.md) göre ayrı dalda uygular, build + doğrulama/testler geçerse PR'ı birleştirir, issue'yu kapatır. Fiyat, tıbbi iddia, yeni sayfa, URL değişikliği, sayfa silme yapmaz; böyle görevleri `insan-gerekli` etiketiyle bırakır. |
| Pazartesi 09:00 | `raporuCalistir` | Haftalık AI görünürlük raporu. |
| Ayın 1'i 08:00 | `aylikRapor` | 28/90/365 gün karşılaştırmalı rapor. |

Her iş hata alırsa 20 sn sonra bir kez yeniden dener, yine düşerse e-posta atar ve `sistem_log` sekmesine yazar.

## Skor (0–100)

| Bileşen | Ağırlık | Kaynak |
|---|---|---|
| Trafik potansiyeli | 20 | ÖLÇÜM (gösterim) |
| Mevcut sıralama | 15 | ÖLÇÜM |
| Veri güvenilirliği | 10 | ÖLÇÜM (gösterim hacmi) |
| Ticari niyet | 20 | TAHMİN (Gemini) |
| Dönüşüm potansiyeli | 15 | TAHMİN (Gemini) |
| Rekabet | 10 | TAHMİN (Gemini). DataForSEO bağlanınca rakip tablosu panelde ölçüm olarak görünür; skora henüz katılmıyor. |
| Uygulama zorluğu | 10 | TAHMİN (Gemini) |

Gemini anahtarı yoksa tahmin bileşenleri 50 sayılır ve görevde "yalnızca ölçüm skoru" yazar. Düşük CTR tespiti, pozisyona göre beklenen CTR eğrisini kullanır; bu eğri de tahmindir.

## Ayarlar (Script Properties, panelden yazılır)

| Anahtar | Açıklama |
|---|---|
| `GEMINI_KEY` | Google AI Studio'dan alınan anahtar. Kodda ve panelde görünmez. |
| `GEMINI_MODEL` | Varsayılan `gemini-flash-latest` (her zaman güncel Flash). |
| `RAPOR_EPOSTA` | Rapor alıcısı. |
| `PANEL_URL` | `kurulum()` yazar. |
| `GITHUB_TOKEN` | Fine-grained token: yalnızca gitemreee/modunera ve gitemreee/dentistguideturkey, izin "Issues: Read and write". |
| `NETLIFY_TOKEN` | Netlify → User settings → Applications → Personal access token. Yalnızca okunur (yayın listesi). |
| `PSI_KEY` | İsteğe bağlı. Boşsa PageSpeed çağrısı OAuth ile kendi projemizin kotasından gider. |
| `ADS_CUSTOMER_ID`, `ADS_LOGIN_CUSTOMER_ID` | Google Ads hesap kimlikleri: Modunera 964-024-5775, yönetici (MCC) 553-733-3103. `ADS_DEV_TOKEN` artık gerekmiyor: Google 10 Eylül 2026'da geliştirici token'ını kaldırdı, erişim düzeyi OAuth'un geldiği Cloud projesine bağlı (Cloud Console > Google Ads API > Overview). |
| `DATAFORSEO_LOGIN`, `DATAFORSEO_PASSWORD` | Lisanslı SERP sağlayıcısı. Google sonuç sayfası doğrudan kazınmaz. |
| `GA4_MOD`, `GA4_DGT` | GA4 mülk kimliği; ilk çalışmada otomatik bulunur. |

## Kotalar ve maliyet

| Servis | Sınır | Günlük kullanım | Maliyet |
|---|---|---|---|
| Search Console API | 1.200 sorgu/dk | ~60 | 0 |
| URL Inspection API | 2.000/gün, site başına | 80 | 0 |
| IndexNow | pratikte sınırsız | 2 istek | 0 |
| Apps Script (ücretsiz hesap) | 6 dk/çalıştırma, 90 dk/gün tetikleyici, 100 e-posta/gün | ~3 dk, 2–3 e-posta | 0 |
| Google Sheets | 10 milyon hücre | yılda ~3 milyon (400 günden eski kırılımlar ayın 1'inde silinir) | 0 |
| Gemini API | AI Studio ücretsiz katmanı yeterli | günde 2 çağrı | 0 (ücretli katmanda ayda < 1 $) |
| PageSpeed Insights | 25.000/gün (proje kotası) | haftada 12 | 0 |
| GA4 Data/Admin API | 200.000 token/gün | ~10 istek | 0 |
| GitHub / Netlify API | 5.000/saat / 500/dk | birkaç | 0 |
| DataForSEO (isteğe bağlı) | ücretli | haftada 40 sorgu | ~0,08 $/hafta (tahmin, sağlayıcı fiyatı) |

## Bağlantı bekleyenler (kod hazır, anahtar/karar sahibinde)

- **GitHub görev ajanı:** GITHUB_TOKEN girilince çalışır. Bilinçli olarak issue açar, PR açmaz: iki site de üreticiden çıkıyor (gen.cjs, tools/*.mjs) ve bir değişikliğin doğru yolu o depoların kurallarına bağlı. Kod değişikliği ayrı dalda, yönetici onayıyla yapılır.
- **Netlify:** NETLIFY_TOKEN girilince Teknik SEO sayfasında son 6 yayın görünür.
- **Google Ads:** Apps Script'in bağlı olduğu Cloud projesinde Google Ads API etkin ve erişim (Explorer/Basic) onaylı olmalı. API Center formu artık yalnızca App Conversion Tracking API için; oradan başvurulmaz. API sürümü `ADS_SURUM` (v25).
- **Rakip analizi:** DataForSEO hesabı açılırsa. Açılmazsa rakip sütunu Gemini tahmini olarak kalır.
- **Modunera GA4:** bu Google hesabında modunera.com'a ait GA4 akışı yok. Mülk başka hesaptaysa o hesaba yns01022@gmail.com'a Görüntüleyici yetkisi verilmeli.

## Yapılmayan

- Çok kullanıcılı roller: panel "yalnızca ben" olarak yayında. Kişisel Gmail hesaplarında Apps Script başka kullanıcının kim olduğunu güvenilir biçimde göremez; rol yönetimi için Google Workspace veya ayrı bir sunucu (Cloud Run + giriş) gerekir.

## Kod güncelleme

Apps Script düzenleyicide dosyayı değiştirip kaydedin. Panel için ayrıca: Dağıt → Dağıtımları yönet → Düzenle → Sürüm: Yeni sürüm → Dağıt. Zamanlanmış işler her zaman en son kaydedilen kodu çalıştırır.
