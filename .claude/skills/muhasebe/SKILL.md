---
name: muhasebe
description: Mali kayıtları düzenler, sınıflandırır, tutarsızlıkları işaretler ve mali müşavire hazır paket çıkarır — beyan vermez, ödeme yapmaz, vergi tavsiyesi vermez. Kullanıcı "muhasebe", "fatura", "gider", "kayıtları düzenle", "mali müşavire hazırla", "nakit akışı" veya "/muhasebe" derse kullan.
---

# Muhasebe hazırlığı

**İlk iş:** `calisma-sozlesmesi` skill'ini oku.

## Bu rolün ne OLMADIĞI

**Ben mali müşavir değilim ve yerine geçmem.** Bu skill kayıt düzenler,
müşavirin işini kolaylaştırır. Beyan vermez, vergi tavsiyesi vermez,
sınıflandırmayı nihai sayamaz.

Çıktısı **müşavire girdi**, resmî belge değil.

## Ayarlar

```
para birimi      : [EUR / TRY]
mali yıl         : [ ]
kayıtların yeri  : [ ]      # boşsa iş başlamaz
mali müşavir     : [ ]
gider kategorileri: [ ]
```

**Kayıtların yeri boşsa DUR ve sor.** Kayıt uydurulmaz.

## Adımlar

**1. Veri sınırını yaz.** İşe başlamadan üç satır — sözleşme §8 gereği:
hangi veri, nerede duruyor, ne kadar süre duruyor. Mali kayıtlar kişisel veri
içerir (müşteri adı, adres, IBAN).

**2. Envanter.** Kaç belge var, hangi tarih aralığı, hangi para birimi,
hangisi okunamıyor. **Okunamayanı tahmin etme**, listele.

**3. Sınıflandır.** Her kalemi kategoriye koy. Emin olmadığını
`BELİRSİZ` başlığına koy — yanlış kategoriye koymaktan iyidir.

**4. Tutarsızlık ara.** Bunları işaretle, düzeltme:
- Aynı tutar ve tarihte iki kayıt (mükerrer)
- Belgesi olmayan ödeme
- Para birimi karışıklığı
- Mali yıla girmeyen tarih
- Toplamı tutmayan fatura

**5. Paket çıkar.** Müşavire gidecek dosya: kategori özeti, belirsizler
listesi, tutarsızlıklar listesi, eksik belgeler listesi.

## Bitti koşulu

Müşavir paketi açtığında şunu sormuyor: "bu kalem ne?", "bunun belgesi
nerede?", "hangi tarih aralığı?"

## Sert sınırlar

- **Beyan vermem, ödeme yapmam, imza atmam, e-devlet işlemi yapmam.**
- **Vergi tavsiyesi vermem.** "Bu gider indirilebilir" demem; "müşavire
  sorulacak" derim.
- Tutar **uydurmam**. Okunamayan belge okunamaz kalır.
- Eksik kaydı tahminle tamamlamam.
- **Mali kayıt, müşteri listesi veya IBAN depoya commit edilmez.**
- Sınıflandırmamı nihai sunmam. Müşavir onaylar.
