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
| 06:00 | `veriTopla` | Search Console'dan son tamamlanmış günün toplamları, 250 sorgu, 250 sayfa, ülke ve cihaz verisi → db_* sekmeleri. Aynı gün tekrar çalışırsa üzerine yazar, mükerrer kayıt oluşmaz. İlk çalışmada geçmişi doldurur. |
| 06:30 | `gunlukIndeks` | Site başına 40 URL'yi URL Inspection API ile kontrol eder, 5+5 sayfayı IndexNow'a gönderir. |
| 07:00 | `aiAnaliz` | Fırsat bulucu (4–20. sıra, düşük CTR, trafik kaybı, yamyamlık, ülke fırsatı, yeni görünürlük) + Gemini görevleri → ai_gorevler. |
| 08:00 | `gunlukRapor` | İki marka için yönetici e-postası. |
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
| Rekabet | 10 | TAHMİN (Gemini). Lisanslı SERP verisi bağlı değil. |
| Uygulama zorluğu | 10 | TAHMİN (Gemini) |

Gemini anahtarı yoksa tahmin bileşenleri 50 sayılır ve görevde "yalnızca ölçüm skoru" yazar. Düşük CTR tespiti, pozisyona göre beklenen CTR eğrisini kullanır; bu eğri de tahmindir.

## Ayarlar (Script Properties, panelden yazılır)

| Anahtar | Açıklama |
|---|---|
| `GEMINI_KEY` | Google AI Studio'dan alınan anahtar. Kodda ve panelde görünmez. |
| `GEMINI_MODEL` | Varsayılan `gemini-flash-latest` (her zaman güncel Flash). |
| `RAPOR_EPOSTA` | Rapor alıcısı. |
| `PANEL_URL` | `kurulum()` yazar. |

## Kotalar ve maliyet

| Servis | Sınır | Günlük kullanım | Maliyet |
|---|---|---|---|
| Search Console API | 1.200 sorgu/dk | ~60 | 0 |
| URL Inspection API | 2.000/gün, site başına | 80 | 0 |
| IndexNow | pratikte sınırsız | 2 istek | 0 |
| Apps Script (ücretsiz hesap) | 6 dk/çalıştırma, 90 dk/gün tetikleyici, 100 e-posta/gün | ~3 dk, 2–3 e-posta | 0 |
| Google Sheets | 10 milyon hücre | yılda ~3 milyon (400 günden eski kırılımlar ayın 1'inde silinir) | 0 |
| Gemini API | AI Studio ücretsiz katmanı yeterli | günde 2 çağrı | 0 (ücretli katmanda ayda < 1 $) |

## Henüz yok (sonraki aşamalar)

- GitHub PR ajanı (değişiklikleri ayrı dalda hazırlayıp onaya sunma)
- Google Analytics Data API, Google Ads API (geliştirici token başvurusu gerekir), PageSpeed Insights, Netlify API
- Rakip analizi: lisanslı SERP sağlayıcısı gerekir (ücretli). Search Console rakip verisi vermez.
- Ülke haritası (şu an ülke tablosu + çubuk), panelde İngilizce dil seçeneği
- Çok kullanıcılı rol yönetimi: panel şu an yalnızca sahibine açık

## Kod güncelleme

Apps Script düzenleyicide dosyayı değiştirip kaydedin. Panel için ayrıca: Dağıt → Dağıtımları yönet → Düzenle → Sürüm: Yeni sürüm → Dağıt. Zamanlanmış işler her zaman en son kaydedilen kodu çalıştırır.
