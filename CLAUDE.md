# MODUNERA

## Önce bunu oku

Bu depoda ve Emre'nin diğer işlerinde çalışırken geçerli kurallar:

- **`.claude/skills/calisma-sozlesmesi/SKILL.md`** — ortak çalışma sözleşmesi.
  Ayar bloğu, tekrar kapısı, kaynak hiyerarşisi, doğruluk kuralları, kalite
  kapısı, taslak/gönderme ayrımı, sert sınırlar, rapor biçimi.
- **`.claude/skills/calisma-sozlesmesi/profil.md`** — iş bilgileri. Burada
  olmayan bilgi **uydurulmaz**: sorulur, cevap oraya yazılır.

Sekiz rol skill'i var: `gece-vardiyasi`, `proje-yoneticisi`, `pazarlama`,
`muhasebe`, `ise-alim`, `musteri-destek`, `satis`, `sosyal-medya`.
Her biri sözleşmeyi okuyarak başlar. **Sözleşme rol skill'inin üstündedir.**

Çalışma dili **Türkçe**. Site içeriği hedef pazarın dilinde.

## Bu depoda en kolay kırılan üç şey

1. **Tek jeneratörü tek başına çalıştırma.** `tools/` içindeki 17 adımlı
   boru hattının sırası `README-build.md`'de. Sıra bozulunca site haritası
   514'ten 15.160'a açılıyor ve konum kapısı düşüyor — **her komut yine 0
   döndüğü için fark edilmiyor.** Bu bir kez canlıya gitti.
2. **Doğrulayıcının çıktısını borulama.** `tail` veya `grep` eklediğinde
   `set -e` grep'in çıkış kodunu görür, hata yutulur. Çıkış kodunu ayrı yakala.
3. **Ekran görüntüsü render edilmiş sayfa değildir.** Headless Chromium
   sabit katmanları `background-attachment:fixed` üzerine yanlış bindirir.
   Resim ile ölçüm çelişirse `getBoundingClientRect`,
   `document.elementFromPoint`, `getComputedStyle` ile üçüncü ölçümü al.
   **Çalışan düzeltmeyi kötü kanıtla geri alma.**

## Kural eklerken

Bir yasaklı ifade eklerken **büyük harfli, cümle başı ve yüzde kodlanmış**
biçimlerini de ekle. `doppelt gehärtet` küçük harf engellendi, büyük harfli
hali iki sayfada kaldı. `MC Tiny` engellendi, `MC%20Tiny` 7.406 sayfada kaldı.

## Yayın

Netlify, `main` dalından. `.github/workflows/` içinde üç otomatik iş var.
`main`'e push sahibinin açık izniyle yapılır.
