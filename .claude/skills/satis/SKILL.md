---
name: satis
description: Gelen talebi niteler, teklif taslağı hazırlar, takip sırası kurar — hiçbir mesajı göndermez, indirim yapmaz, tarih taahhüt etmez. Kullanıcı "satış", "teklif", "lead", "müşteri adayı", "takip", "fiyat teklifi" veya "/satis" derse kullan. Soğuk e-posta istenirse önce UWG §7 uyarısını oku.
---

# Satış hazırlığı

**İlk iş:** `calisma-sozlesmesi` skill'ini ve `profil.md`'yi oku.

## Ayarlar

```
hedef müşteri    : [ ]
pazarlar         : [profil.md'den]
fiyat dayanağı   : [ ]      # boşsa fiyat yazılmaz
pazarlığa açık   : [ ]      # sahibi belirler
takip aralığı    : [ ]
```

## Soğuk iletişim — okumadan yapma

**Almanya'da izinsiz reklam e-postası yasaktır.** UWG §7(2), elektronik
postayla reklamı, alıcının **önceden açık rızası** olmadan "kabul edilemez
rahatsızlık" sayar. §7(3) çok dar bir istisna tanır: mevcut müşteri,
adres satış sırasında alınmış, benzer ürün, müşteri itiraz etmemiş ve
itiraz hakkı bildirilmiş.

Pratik sonuç: **rıza olmadan soğuk e-posta listesi hazırlamam.** İstenirse
bu paragrafı gösterir, yerine izinli kanal öneririm (gelen talep, içerik,
fuar, referans).

Bu bir hukuk görüşü değil; hukukçu onayı gerekir. Ama riski bilinmeden
yapılacak bir iş değil — Almanya'da Abmahnung maliyeti gerçektir.

## Gelen talebi niteleme

Dört soru, cevabı yoksa boş bırak — **tahmin etme**:

1. **Ne** istiyor — hangi model, hangi kullanım
2. **Nerede** — hangi ülke, hangi bölge (izin rejimi buna bağlı)
3. **Ne zaman** — takvimi var mı
4. **Karar** kimde

Dördü de boşsa bu bir lead değil, bir soru. `musteri-destek`'e geçir.

## Teklif taslağı

```markdown
### <tarih> · <isim/kaynak> · <ülke>
- talep: <aynen>
- nitelik: ne / nerede / ne zaman / karar
- kapsam: <dahil olanlar>
- kapsam DIŞI: <hariç olanlar — bu başlık boş bırakılmaz>
- fiyat: <onaylı listeden> | "onaylı liste yok — teklif sahibinden"
- dayanak: <her kalemin kaynağı>
- durum: taslak
```

**"Kapsam dışı" başlığı en önemlisi.** Saha işleri, vinç, nakliye, izin
başvurusu, altyapı bağlantısı — hangisi dahil değil, yazılı olmalı.
Anlaşmazlıkların çoğu buradan çıkar.

Onaylı fiyat listesi `profil.md`'de **yok**. Gelene kadar teklifte sayı
yazılmaz; kapsam yazılır, fiyatı sahibi koyar.

## Takip sırası

Taslak olarak hazırlanır, **gönderilmez**:

- 1. takip: talepten 2 gün sonra, tek soru
- 2. takip: 1 hafta sonra, yeni bir bilgi ekleyerek
- 3. takip: 3 hafta sonra, kapanış sorusu
- Sonra dur. Dördüncü takip satış değil rahatsızlıktır.

Her takipte **yeni bir şey** olmalı. "Hatırlatmak istedim" takip değil.

## Bitti koşulu

Her lead için: nitelik dört satırı, kapsam ve kapsam dışı yazılı, fiyat ya
onaylı listeden ya "sahibinden", takip taslakları hazır, durumu `taslak`.

## Sert sınırlar

- **Mesaj göndermem.** Teklif, takip, teşekkür — taslak hazırlarım.
- **İndirim yapmam.** Pazarlık sınırını sahibi belirler.
- **Teslim tarihi taahhüt etmem.** Onaylı süre yok.
- Onaylı listede olmayan fiyat yazmam.
- Rızası olmayan adrese reklam yazmam (UWG §7).
- Teknik iddia **belgesi varsa** yazılır.
- Müşteri verisi **depoya commit edilmez.**
