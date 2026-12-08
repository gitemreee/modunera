# İş profili

Rol skill'leri bu dosyayı okur. Burada olmayan bilgi **uydurulmaz** — sorulur,
cevap buraya yazılır, bir daha sorulmaz.

Son güncelleme: 2026-11-28

---

## Sahip

Emre. Çalışma dili **Türkçe** — bütün raporlar, sorular ve açıklamalar Türkçe.
Üretilen site içeriği hedef pazarın dilinde.

---

## İş 1 — MODUNERA

| | |
|---|---|
| Alan adı | modunera.com |
| İş | Türkiye'de üretim yapan tiny house imalatçısı |
| Slogan | DESIGN YOUR NATURE |
| Pazarlar | Almanya, Hollanda, Danimarka, Lüksemburg, İsviçre |
| Diller | DE (ana), EN, NL, DA, FR |
| Depo | `gitemreee/modunera` · yerel: `/home/user/modunera` |
| Dönüşüm kanalı | WhatsApp `+90 553 543 5342` — birincil kanal, e-posta değil |
| Instagram | `@modunera` |
| Yayın | Netlify, `main` dalından · `netlify.toml` → `publish = "."` |
| Ürünler | MD 1 – MD 8 tiny house · konteyner yapımı (boş/kabuk dahil) |

### Teknik

- Framework yok: statik HTML/CSS/JS. ~15.000 commit'li HTML sayfa.
- `tools/` içinde **17 jeneratörlü boru hattı**, sırası `README-build.md`'de.
  Sıra zorunlu. **Tek jeneratör tek başına çalıştırılmaz.**
- Idempotentlik açık bir değişmez: aynı boru hattı iki kez çalışınca
  ikinci çalıştırma hiçbir şeyi değiştirmemeli.
- `tools/design-system-v2.css`, `assets/css/styles.css` içine
  `MODUNERA BRAND PALETTE START/END` işaretleri arasına aynen kopyalanır.
- Görsel işleme Pillow ile (yeni bağımlılık yok).
- `.github/workflows/` içinde üç iş: `build-modunera.yml`,
  `daily-post.yml`, `market-intelligence.yml`. Commit'leyen: `modunera-daily`.

### Standart kabuk — sahibinden, 2026-12-08

| | |
|---|---|
| Genişlik | **2,55 m** — her model |
| Yükseklik | **4,00 m** — her model |
| Uzunluklar | **7 / 8 / 9 / 10 m** |
| L modeli | Aynı standartta iki modül, dik açıyla |
| İç ölçüler | Sahipte **yok**. Planlar MODUNERA tasarımı, "Grundrissvariante" olarak etiketli |

**Açık çelişki:** `data/models.json` MD 1 ve MD 3 için "8,00 oder 9,70 m" diyor,
ve yayınlanmış interior-nine setinin 4. postu "9,70 METRES" gösteriyor. Sahibin
listesinde 9,70 m yok. Sahibine soruldu; cevap gelene kadar 9,70 yeni içerikte
kullanılmaz.

### Marka kuralları

- **Mevcut MODUNERA logosu kullanılır.** Agoma tarzı logo denemesi
  kullanılmaz. **Yeni logo üretilmez.**
- Renkler: orman yeşili, kırık beyaz, doğal bej, adaçayı, terracotta.
- Ürün kodları MD 1 – MD 8 (eski MC kodları değil).

### Açık engeller — kod değil, sahibinden bilgi bekliyor

1. **Şirket tescil bilgileri.** `/legal/impressum/`,
   `/legal/datenschutz/`, `/legal/cookies/` bu yüzden `noindex`. Sitede hiç
   `mailto:` yok. Detay: `REQUIRED-BUSINESS-INPUTS.md` §1.
2. **Gümrük sınıflandırma görüşü.** AB–Türkiye Gümrük Birliği kömür ve çelik
   ürünlerini kapsamıyor; çelik şasi üzerine kurulu bir yapının bu istisnaya
   girip girmediği belirsiz. §6.
3. **TEMA Vakfı ağacı iddiası** — yayınlanabilmesi için üç belge gerekiyor.

Bu üçü gelmeden ilgili sayfalar tamamlanamaz. **Tahminle doldurulmaz.**

---

## İş 2 — dentistguideturkey.com

| | |
|---|---|
| İş | Türkiye diş turizmi **rehberi** |
| Depo | `/home/user/dentistguideturkey` |
| Diller | EN (önce yazılır), sonra DE, FR, DA, SV, FI |
| Motor | `_generator/` · belge: `_generator/docs/DAILY_CONTENT_ENGINE.md` |
| Otomasyon | Günlük içerik motoru, 05:00 UTC, 19 Ağustos 2026'dan beri |

### Mutlak kurallar

- **Biz klinik DEĞİLİZ.** "our clinic", "we treat" gibi ifadeler yasak.
- Fiyat **yalnızca** `data/turkey-costs.json` ve `campaign.json` içinden.
  İmplant satırı **fikstür** fiyatıdır.
- Oran veya istatistik taşıyan her cümlede kaynak işareti (`[S1]`).
- Klinik blogu; oran, fiyat, tıbbi iddia veya devlet kuralının **tek dayanağı
  olamaz**.
- Superlatif ve kapsamsız "lifetime guarantee" yasak.
- **Em dash (—) kullanılmaz** (bu sitenin içerik kuralı).
- Hastadan röntgen istenmez, fotoğraf yeterli.
- Kalite kapısı eşiği **85**. İngilizce düşerse ya da ikiden fazla dil
  düşerse o gün yayın yok.

### Yerelleştirme çeviri değildir

Her dil o pazarın geri ödeme gerçeğiyle **yeniden yazılır**:

| Dil | Geri ödeme gerçeği |
|---|---|
| DE | Festzuschuss / Regelversorgung |
| FR | 100 % Santé — implant fikstürüne geri ödeme yok |
| DA | Cepten ödeme; Sygesikringen estetiği kapsamaz |
| SV | högkostnadsskydd, referenspris üzerinden |
| FI | Kela çok az korvaa |

---

## Her iki iş için geçerli

- **Otomatik sosyal medya paylaşımı kapalı.** Açılmaz.
- Gizli anahtar kod içine yazılmaz.
- Orijinal fotoğraf silinmez, taşınmaz, yeniden adlandırılmaz.
- Şirket, hukuk veya ürün verisi uydurulmaz.
- Hukuki cümleler üslup düzeltmesinden muaftır.

---

## Doldurulması gereken ayarlar

Aşağısı boş. Bir rol skill'i bunlardan birine ihtiyaç duyunca sorar ve
cevabı buraya yazar.

- [ ] Resmî e-posta adresi
- [ ] MODUNERA fatura/muhasebe kayıtlarının yeri
- [ ] Onaylı fiyat listesi var mı, nerede
- [ ] Müşteri verisinin tutulduğu yer (CRM, tablo, dosya)
- [ ] Müşteri desteğinde çalışma saatleri ve yanıt süresi sözü
- [ ] İşe alım yapılacak mı, yapılacaksa hangi rol
