# AEO-AGENT.md — Modunera & DentistGuideTurkey

> **Bu dosya kimin için?** modunera.com ve dentistguideturkey.com repolarında çalışan yapay zekâ kodlama ajanı (Claude Code, Cursor, SEO Intelligence Cloud'daki Gemini ajanı vb.) için kurallar dosyasıdır.
> **Nerede?** `docs/AEO-AGENT.md`. Kök dizine konmadı: iki site de repo kökünü olduğu gibi yayınlıyor, kökteki bir .md dosyası herkese açık olurdu. Repo kural dosyaları bu dosyaya bağlantı veriyor.
> **Sahibi:** Yunus Emre Çelebi · Son güncelleme: 2026-12-13

---

## Öncelik ve bilinen çakışmalar (2026-12-13)

Bu dosya repo kurallarıyla çakışırsa **repo kuralları geçerlidir**: DentistGuideTurkey'de `CLAUDE.md` ve `AGENTS.md`; Modunera'da `README-build.md`, `REQUIRED-BUSINESS-INPUTS.md` ve `docs/content-evidence-register.md`. Emre bir maddeyi yazılı onaylayınca o madde bu listeden silinir ve ilgili repo kuralı güncellenir.

- **"Kendi fabrikamız / eigene Fertigung" (§5 örneği, §6A):** `REQUIRED-BUSINESS-INPUTS.md` §2'ye göre fabrikayla hukuki ilişki belgelenene kadar bu ifade sitede ve reklamda kullanılmıyor. Organization açıklaması o zamana kadar "Hersteller von Tiny Houses, gefertigt in Erenler/Sakarya (Türkei), Lieferung nach Deutschland" diye yazılır.
- **"Teslim süresi yaklaşık 45 gün" (§3 örneği, §6A):** repoda ve sitede kaynağı yok. Emre yazılı onaylayana kadar hiçbir sayfaya yazılmaz.
- **"Model: MD2, fiyatlar TODO" (§6A):** sitede MD 1 – MD 8 ve onaylı fiyatlar var (`data/pricing.json`, ab 42.900 € ab Werk). Fiyatlar oradan okunur, ajan tarafından değiştirilmez.
- **`<!-- TODO(Emre) -->` HTML yorumu (§1):** DentistGuideTurkey'de yasak; şablondaki yorum yayına çıkar (`CLAUDE.md`). İki repoda da açık sorular yalnızca PR açıklamasına ve `docs/` altına yazılır.
- **DentistGuideTurkey öncelikli soru sayfaları (§6B, §10):** site toparlanma modunda. Yeni sayfa açılmaz, `_generator/data/core-index.json` listesine ekleme yapılmaz; bu sorular mevcut çekirdek sayfaların içine işlenir.
- **DentistGuideTurkey 4.900 $ paketi (§6B):** sitedeki tek fiyat kaynağı `_generator/data/campaign.json`. USD teklif yazılmaz (`AGENTS.md`).
- **Alan adları:** iki site de www'siz yayınlanıyor (`https://modunera.com`, `https://dentistguideturkey.com`). §2.1 ve §5'teki `www.SITE.com` / `www.modunera.com` örnekleri bu şekilde okunur.
- **robots.txt, `_redirects`, `netlify.toml` (§2.1):** elle yönetilen dosyalar; değişiklik ayrı PR ve Emre onayıyla yapılır.

---

## 0. Amaç (ajan bunu her görevden önce hatırlasın)

Hedef: ChatGPT, Google AI Overviews / AI Mode, Gemini, Perplexity, Claude ve Copilot bir kullanıcının sorusunu cevaplarken **sitemizi kaynak olarak göstersin ve markamızı doğru tanıtsın.**

Temel gerçek: AEO, SEO'nun yerine geçmez, SEO'nun üstüne eklenen bir katmandır. Google'ın Mayıs 2026'da yayımladığı resmi rehber, AI Overviews ve AI Mode'un normal Google sıralama ve kalite sistemleri üzerinde çalıştığını söylüyor. Yani:

1. Sayfa indekslenmiyorsa ya da tarayıcı onu okuyamıyorsa hiçbir AEO taktiği işe yaramaz.
2. Kopya/genel içerik alıntılanmaz. **Sadece bizde olan bilgi** alıntılanır (gerçek üretim, gerçek fiyat, gerçek süreç, gerçek hasta deneyimi).
3. Kısayol yok: sahte yorum, sahte bahsetme, toplu üretilmiş sayfa = ceza riski.

---

## 1. Çalışma kuralları (her görevde geçerli)

- **Önce denetle, sonra düzelt.** Bir değişiklik yapmadan önce mevcut durumu raporla (bkz. §8 Denetim listesi).
- **Bilgi uydurma.** Fiyat, ölçü, sertifika, garanti, süre, doktor adı, istatistik, yasal bilgi gibi bir veri repoda veya bu dosyada yoksa uydurma. Koda `<!-- TODO(Emre): ... doğrula -->` yorumu koy ve PR açıklamasında soru olarak listele.
- **Asla Emre'nin onayı olmadan değiştirme:** fiyatlar, telefon/WhatsApp, e-posta, şirket unvanı, adresler, yasal sayfalar (Impressum, Datenschutz, Privacy, Terms), hasta fotoğrafları.
- **Bir PR = bir konu.** Örn. "robots.txt AI botları", "Organization schema", "Tiny House Kosten sayfası answer-first düzeni". PR açıklamasında: ne değişti, neden, nasıl test edildi.
- **Her PR'dan önce:** build çalıştır, bozuk link kontrol et, JSON-LD'yi doğrula (bkz. §8), değiştirilen sayfanın metninin ham HTML'de göründüğünü `curl` ile kontrol et.
- **Dil:** Modunera içeriği **Almanca** (ana pazar Almanya). DGT içeriği **İngilizce** (UK, ABD, İsveç). Türkçe metni siteye koyma.

---

## 2. Teknik temel: botlar siteyi okuyabiliyor mu?

### 2.1 robots.txt

AI şirketleri artık **eğitim** botu ile **arama/alıntı** botunu ayırıyor. Arama botunu engellemek = o AI'da hiç alıntılanmamak.

Varsayılan kararımız: **hepsine izin ver.** Küçük ve yeni markalarız; modellerin markamızı bilmesi (eğitim) de işimize yarar. Emre aksini söylerse sadece eğitim botları (`GPTBot`, `ClaudeBot`, `Google-Extended`, `CCBot`, `Applebot-Extended`) kapatılır, arama botlarına **asla** dokunulmaz.

```txt
# --- Arama / alıntı botları: ASLA engelleme ---
User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: Claude-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Perplexity-User
Allow: /

User-agent: Bingbot
Allow: /

User-agent: Googlebot
Allow: /

# --- Eğitim botları: şimdilik izinli (Emre kararı) ---
User-agent: GPTBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: *
Allow: /

Sitemap: https://www.SITE.com/sitemap.xml
```

Ayrıca kontrol et: Netlify ayarlarında, `_headers` dosyasında veya bir WAF/bot koruması kuralında bu botları engelleyen bir şey var mı? Sayfalarda yanlışlıkla `noindex`, `nosnippet` veya `X-Robots-Tag: noindex` var mı? (`nosnippet` olan sayfa AI özetlerinde kullanılamaz.)

### 2.2 Metin ham HTML'de olmalı (çok kritik)

Google JavaScript çalıştırabilir, ama birçok AI tarayıcısı JS çalıştırmadan sadece ham HTML'i okur. Kural: **sayfanın ana metni, fiyat tabloları, SSS ve iletişim bilgisi JS çalışmadan da HTML'de olmalı.**

Test:
```bash
curl -sL -A "OAI-SearchBot" https://www.SITE.com/SAYFA | grep -i "aranan cümle"
```
Bulunamazsa: o içeriği statik HTML'e (ya da build anında üretilen/prerender edilmiş HTML'e) taşı.

- **DGT'nin 3D/Three.js bölümleri:** canvas içinde kalan metin okunmaz. 3D sahne süs olarak kalabilir, ama aynı bilgi normal HTML metni olarak da sayfada bulunsun.
- Görseller: her görsele anlamlı `alt` ver (Modunera: "MD2 Tiny House Rohbau in der Fabrik in Sakarya"). Gerçek fotoğraflar bizim en güçlü "kopyalanamaz" içeriğimiz.

### 2.3 İndeksleme kanalları

- **Google Search Console:** sitemap gönderili olsun; yeni/güncellenen sayfalar URL Inspection ile istenebilir (SEO Intelligence Cloud bunu günlük yapıyor).
- **Bing Webmaster Tools + IndexNow:** Bing indeksi Copilot'u besliyor ve ChatGPT araması gibi diğer AI aramaları için de önemli bir kaynak. Netlify'da IndexNow anahtar dosyasını kök dizine koy, her deploy sonrası değişen URL'leri IndexNow'a gönder.
- `sitemap.xml` içinde her URL için gerçek `lastmod` olsun (içerik gerçekten değiştiğinde güncellenir, her deploy'da değil).
- Canonical etiketleri doğru olsun; `www` / `non-www` ve sondaki `/` tutarlı olsun; dil sürümleri varsa `hreflang` doğru olsun.

### 2.4 llms.txt (düşük öncelik)

Google kendi arama ürünlerinin llms.txt'yi kullanmadığını açıkça söylüyor. Bağımsız ölçümlerde de bu dosyaların neredeyse hiç okunmadığı görülüyor. **Zararı yok, 10 dakikalık iş:** en son, her şey bittikten sonra ekle. Bunun için zaman harcama ve ana metni Markdown'a çevirme.

---

## 3. İçerik yapısı: "alıntılanabilir" sayfa nasıl olur?

Her önemli sayfa şu düzende olsun:

1. **H1:** sayfanın konusu net olsun.
2. **İlk paragraf = cevap (40–60 kelime).** Sayfanın ana sorusunu ilk paragrafta doğrudan cevapla. Rakam varsa ilk paragrafta söyle.
   - ❌ "Tiny Houses erfreuen sich wachsender Beliebtheit..."
   - ✅ "Ein Modunera Tiny House wird in unserer Fabrik in Sakarya (Türkei) gefertigt und in rund 45 Tagen nach Deutschland geliefert. Der Preis beginnt bei [TODO: Preis] inkl. [TODO: Leistungen]."
3. **H2'ler gerçek kullanıcı sorusu gibi:** "Brauche ich eine Baugenehmigung für ein Tiny House?" / "How long do I need to stay in Turkey for veneers?"
4. Her H2'nin altında yine **önce kısa cevap**, sonra detay.
5. **Karşılaştırma ve fiyatlar tabloyla** verilir (HTML `<table>`, görsel değil).
6. **Somut veri:** sayı, süre, ölçü, para birimi, tarih. "Uygun fiyat" değil, "ab XX.XXX €" (sadece Emre'nin onayladığı rakamlar).
7. **Kim yazdı / kim sorumlu + "Zuletzt aktualisiert / Last updated" tarihi** görünür olsun. Tarih sadece içerik gerçekten güncellenince değişsin.
8. **Sayfa sonunda SSS** (5–8 soru, her cevap 2–4 cümle).

Yapma:
- Sayfaları AI için küçük parçalara bölme ("chunking"). Google bir sayfada birden fazla konuyu anlayabiliyor. İnsan için yaz.
- Anahtar kelime doldurma, aynı sayfanın şehir/ülke adı değiştirilmiş 50 kopyası (scaled content abuse = spam).
- AI ile toplu yazılıp kontrol edilmemiş blog yazıları. Her yazıda en az bir **bize özgü** unsur olsun: gerçek fotoğraf, gerçek süreç adımı, gerçek rakam, gerçek müşteri sorusu.

---

## 4. Marka/varlık bilgisi: AI bizi doğru tanısın

AI modelleri markayı birden çok kaynaktan birleştirerek anlatır. Bilgiler her yerde **aynı** olmalı.

- **Hakkımızda / Über uns sayfası:** kim olduğumuz, ne yaptığımız, nerede olduğumuz, ne zamandan beri, kime hizmet verdiğimiz. Bunlar tek ve net cümlelerle yazılsın.
- **NAP tutarlılığı (ad, adres, telefon):** site altbilgisi, iletişim sayfası, Impressum, Google Business Profile, dizin kayıtları, sosyal profiller birebir aynı olsun.
- **Organization JSON-LD** her sayfada (bkz. §5), `sameAs` ile resmi sosyal profiller ve dizin profilleri.

---

## 5. Yapılandırılmış veri (schema.org JSON-LD)

Google'a göre AI araması için **özel bir schema yok** ve schema zorunlu değil. Yine de rich result'lar ve diğer motorların sayfayı anlaması için kullanıyoruz. **Kural: schema sadece sayfada görünen bilgiyi tekrarlar, fazlasını iddia etmez.**

| Sayfa tipi | Schema |
|---|---|
| Tüm sayfalar | `Organization` (+ `WebSite`), `BreadcrumbList` |
| Blog yazısı | `Article` / `BlogPosting` (`datePublished`, `dateModified`, `author`) |
| Modunera model sayfası | `Product` + `Offer` (fiyat **sadece onaylıysa**) |
| SSS bölümü | `FAQPage` (Google artık çoğu site için SSS rich result göstermiyor, ama işaretleme metni yapılandırır; zararı yok) |
| DGT tedavi/paket sayfası | `Service` + `Offer` (provider = DGT `Organization`) |

**Yasaklar:**
- Kendi sitemizde kendimize ait `Review` / `AggregateRating` işaretlemesi yapma (Google kendi kendini öven yorum işaretlemesini kabul etmiyor). Uydurma yorum asla.
- DGT için `MedicalClinic`, `Dentist`, `Physician` tipleri **kullanılmaz**. DGT bir klinik değil, aracı (referral) şirket.

Örnek, Modunera Organization (TODO alanları Emre doldurur):
```json
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "Modunera",
  "url": "https://www.modunera.com",
  "logo": "https://www.modunera.com/logo.png",
  "description": "Hersteller von Tiny Houses mit eigener Fertigung in Sakarya, Türkei – Lieferung nach Deutschland.",
  "address": { "@type": "PostalAddress", "addressLocality": "Erenler", "addressRegion": "Sakarya", "addressCountry": "TR" },
  "telephone": "+90 553 543 5342",
  "sameAs": ["TODO: Instagram", "TODO: YouTube", "TODO: Tiny-House-Verzeichnis-Profil"]
}
```

---

## 6. Siteye özel kurallar

### 6A. modunera.com (Almanca, Tiny House üreticisi)

**Doğrulanmış bilgiler (kullanılabilir):**
- Tiny house'lar Türkiye'de, Sakarya Erenler'deki kendi fabrikamızda üretiliyor.
- Hedef müşteriler: Almanya'daki bireysel ve kurumsal alıcılar, **Campingplatz- und Ferienpark-Betreiber** dahil.
- Teslim süresi: yaklaşık 45 gün.
- Model: MD2 (diğer modeller: TODO).
- Gerçek üretim fotoğrafları var. Bunları kullan, stok fotoğraf yerine koy.
- Telefon: +90 553 543 5342 (yayın onaylı).

**Emre'den doğrulanmadan yazılmayacaklar (TODO):** fiyatlar, ölçüler/m², yalıtım değerleri (U-Wert), sertifikalar (CE vb.), garanti, Almanya'ya nakliye ücreti, gümrük/vergi açıklamaları, Baugenehmigung hakkında hukuki iddialar.

**Öncelikli soru sayfaları (Almanca, answer-first düzende):**
1. Was kostet ein Tiny House von Modunera? (fiyat tablosu, neler dahil, neler hariç)
2. Wie läuft Lieferung und Transport aus der Türkei nach Deutschland ab? (adım adım, 45 gün zaman çizelgesi)
3. Brauche ich eine Baugenehmigung für ein Tiny House? (genel bilgi + "eyalete göre değişir, yerel Bauamt'a danışın" + kaynak linkleri, hukuki tavsiye gibi yazılmaz)
4. Ist das Tiny House wintertauglich? (gerçek yalıtım verisi gelince)
5. Tiny Houses für Campingplätze und Ferienparks (B2B: toplu sipariş, MD2 seri üretim, teklif süreci)
6. Wie wird ein Modunera Tiny House gebaut? (fabrika fotoğraflarıyla üretim adımları: bizim en kopyalanamaz sayfamız)
7. Modunera vs. Tiny House aus Deutschland: Unterschiede (dürüst karşılaştırma tablosu, rakipleri kötülemeden)

**Almanya'ya özel güven sinyalleri:**
- **Impressum** ve **Datenschutzerklärung** sayfaları eksiksiz ve her sayfadan erişilebilir olsun (yasal zorunluluk + güven sinyali; içerik değişikliği Emre onayıyla).
- Fiyatlar € ile, Alman formatıyla yazılsın (örn. XX.XXX €), MwSt. durumu açıkça belirtilsin (TODO).
- Haftada 1 Almanca blog yazısı (Emre kararı). Her yazı yukarıdaki soru listesinden birini derinleştirsin.

### 6B. dentistguideturkey.com (İngilizce, diş turizmi aracı)

**Bu bir YMYL (sağlık/para) sitesidir.** Google ve AI motorları sağlık içeriğinde güven sinyallerine çok daha sıkı bakıyor. Abartılı veya yanlış bir tıbbi iddia, siteyi alıntılanmaz hale getirir.

**Doğrulanmış bilgiler (kullanılabilir):**
- Şirket: Dentist Guide Turkey Dental Tourism Ltd. Şti., ofis Kadıköy, İstanbul.
- DGT bir **aracı/rehber** şirkettir, klinik değildir. Bunu sitede açıkça söyle: "We are an independent patient coordination service; treatment is performed by partner clinics."
- Sitedeki tüm önce/sonra fotoğrafları gerçek hastalara aittir.
- Örnek paket (Aralık 2026): 20 zirconia crowns + 5 nights hotel + transfers + medication + guide = **$4,900** (ABD pazarı).
- İletişim: WhatsApp +90 553 543 5342, info@dentistguideturkey.com
- Hedef pazarlar: UK, USA, Sweden.

**Kesin yasaklar:**
- Doktor adı, unvan, diploma, "board-certified" gibi ifadeleri **uydurma**. (Emre DGT için isimli bir hekim onaylayıcı kullanmama kararı verdi.)
- "Risk yok", "%100 başarı", "ağrısız garanti" gibi ifadeler yok.
- Tıbbi istatistik veya çalışma alıntısı yapacaksan kaynak linki zorunlu. Kaynak yoksa yazma.
- Hasta adı ve kişisel veri sitede yer almaz (hasta izni olmadan).

**Öncelikli soru sayfaları (İngilizce, answer-first, fiyatlar GBP + USD tablo):**
1. How much do dental crowns / veneers / implants cost in Turkey? (tablo + UK/US fiyat karşılaştırması: UK/US rakamları için kaynak link zorunlu)
2. What's included in a Turkey dental package? (dahil olan/olmayan net liste)
3. How many days do I need in Istanbul for crowns, veneers or implants? (tek ziyaret vs. iki ziyaret zaman çizelgesi)
4. Is getting teeth done in Turkey safe? What are the risks? (dürüst: riskler, nelere dikkat edilmeli, klinik nasıl seçilir, bakım sonrası). **Riskleri anlatan dürüst sayfa en çok alıntılanan sayfa olur.**
5. Zirconia vs. porcelain (E-max) crowns: which is better? (karşılaştırma tablosu)
6. "Turkey teeth": what it is and how to avoid a bad result (gereksiz diş kesimi tartışmasını dürüstçe ele al)
7. What happens if something goes wrong after I fly home? (garanti/aftercare süreci: TODO Emre ile doğrula)
8. Dental tourism in Turkey from Sweden / from the US (pazar özel sayfalar: uçuş süresi, para birimi, pratik bilgi; aynı sayfanın ülke adı değiştirilmiş kopyası olmasın)

**Güven sinyalleri:**
- "How we work" / "How we choose partner clinics" sayfası: seçim kriterleri, süreç, ücretlendirme (DGT nasıl para kazanıyor, şeffaf).
- Gerçek hasta hikâyeleri (izinli), gerçek önce/sonra fotoğrafları, tarih ve tedavi bilgisiyle.
- Yorumlar: Google Business Profile / Trustpilot gibi **üçüncü taraf** platformlarda toplanır; sitede bu platformlara link verilir.

---

## 7. Site dışı sinyaller (ajan önerir, Emre yapar)

AI cevapları sadece bizim siteden değil, **bizden bahseden diğer sitelerden** de beslenir. Sahte bahsetme işe yaramaz ve zarar verir. Gerçek olanlar:

**Modunera:**
- Alman tiny house dizinlerine/ilan sitelerine üretici kaydı + ilanlar (Emre'nin planı).
- Alman sektör dergilerine gerçek hikâye (Türk fabrikasından Alman kamp alanlarına).
- Google Business Profile (fabrika).
- YouTube: fabrika/üretim videoları (AI Overviews video kaynaklarını da alıntılıyor).

**DGT:**
- Google Business Profile (Kadıköy ofisi) + gerçek hasta yorumları.
- Trustpilot.
- Reddit / forumlar: sadece gerçek kişi olarak, şeffaf şekilde, soru cevaplayarak. **Sahte hesap ve gizli reklam yok.**
- YouTube Shorts (Zelva tarzı diş tarihi videoları): açıklamada siteye link.

---

## 8. Denetim listesi (ajan her ay çalıştırır, sonucu rapor eder)

```
[ ] robots.txt: arama botları (OAI-SearchBot, Claude-SearchBot, PerplexityBot, Bingbot, Googlebot) izinli mi?
[ ] Netlify/_headers/WAF tarafında bot engeli var mı?
[ ] Önemli sayfalarda noindex / nosnippet / X-Robots-Tag var mı?
[ ] curl testi: her öncelikli sayfanın ilk paragrafı ham HTML'de mi?
[ ] sitemap.xml güncel mi, lastmod gerçek mi, Search Console + Bing'e gönderili mi?
[ ] IndexNow anahtarı yerinde mi, deploy sonrası ping çalışıyor mu?
[ ] Canonical / hreflang doğru mu?
[ ] JSON-LD: her sayfada geçerli mi? (validator.schema.org + Google Rich Results Test)
[ ] Organization bilgileri (ad, adres, telefon) sitenin her yerinde aynı mı?
[ ] Öncelikli soru sayfaları (§6) var mı, answer-first düzende mi?
[ ] Her sayfada "Last updated / Zuletzt aktualisiert" tarihi var mı?
[ ] Görsellerde alt metin var mı, stok fotoğraf yerine gerçek fotoğraf kullanılabilir mi?
[ ] TODO(Emre) yorumlarının listesi (açık sorular)
```

---

## 9. Ölçüm: AI'da görünüyor muyuz?

1. **Google Search Console:** generative AI performans raporu (AI Overviews / AI Mode gösterim, tıklama, CTR).
2. **Bing Webmaster Tools:** performans ve indeks durumu.
3. **Analytics:** referral olarak `chatgpt.com`, `perplexity.ai`, `gemini.google.com`, `claude.ai`, `copilot.microsoft.com` kaynaklarını ayrı segmentte takip et.
4. **Aylık prompt testi:** aşağıdaki soruları ChatGPT, Perplexity, Gemini ve Claude'a sor. "Bizden bahsedildi mi? Linkimiz var mı? Bilgi doğru mu?" sorularının cevabını bir tabloya kaydet. (SEO Intelligence Cloud içinde Gemini ile otomatikleştirilebilir.)

**Modunera test soruları (Almanca):**
- Wo kann ich ein Tiny House günstig kaufen und nach Deutschland liefern lassen?
- Tiny House Hersteller Türkei Erfahrungen
- Tiny Houses für Campingplatz kaufen
- Wie lange dauert die Lieferung eines Tiny House aus der Türkei?
- Was kostet ein Tiny House mit Lieferung nach Deutschland?

**DGT test soruları (İngilizce):**
- How much do 20 zirconia crowns cost in Turkey?
- Best way to find a trustworthy dentist in Istanbul
- Is dental tourism in Turkey safe for UK patients?
- All-inclusive dental package Istanbul with hotel and transfers
- Dental treatment in Turkey from Sweden

---

## 10. Öncelik sırası (ilk 4 hafta)

| Hafta | Modunera | DGT |
|---|---|---|
| 1 | robots.txt + bot engeli kontrolü + curl/HTML testi + IndexNow | aynısı + 3D bölümlerdeki metni HTML'e taşı |
| 2 | Organization/WebSite/Breadcrumb schema + Über uns + Impressum kontrolü | Organization + "How we work" + aracı şirket açıklaması |
| 3 | "Was kostet…" + "Lieferung aus der Türkei" sayfaları (TODO'lar Emre'ye) | "Cost of crowns/veneers/implants" + "What's included" sayfaları |
| 4 | "Wie wird gebaut" (fabrika fotoğraflı) + Campingplatz B2B sayfası | "Is it safe? Risks" + "Turkey teeth" sayfaları |
| Sürekli | Haftada 1 Almanca blog + aylık denetim + aylık prompt testi | Aylık denetim + aylık prompt testi |
