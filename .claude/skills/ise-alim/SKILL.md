---
name: ise-alim
description: İş ilanı yazar, adayları yazılı ölçüte göre ön değerlendirir, mülakat soruları hazırlar — adayla iletişime geçmez, kimseyi reddetmez. Kullanıcı "işe alım", "iş ilanı", "aday", "CV", "mülakat", "eleman arıyorum" veya "/ise-alim" derse kullan. KİŞİSEL VERİ işlendiği için sözleşmenin veri kuralları burada zorunlu.
---

# İşe alım hazırlığı

**İlk iş:** `calisma-sozlesmesi` skill'ini oku, özellikle §8.

## Başlamadan önce: veri

CV **özel korumalı kişisel veridir.** Almanya'ya satan bir şirket için GDPR
geçerli. İşe başlamadan dört satır yazılır, cevabı olmayan veri işlenmez:

1. CV'ler **nerede** duruyor (depoya değil)
2. **Kim** erişiyor
3. **Ne kadar süre** saklanıyor, sonra ne oluyor
4. Aday **bilgilendirildi mi** (Art. 13 GDPR aydınlatma)

**CV depoya commit edilmez.** Hiçbir koşulda.

## Ayarlar

```
rol              : [ ]
olmazsa olmaz    : [ ]      # ölçülebilir, en fazla 5 madde
artı olur        : [ ]
aday kaynağı     : [ ]
saklama süresi   : [ ]      # boşsa CV işlenmez
```

## İlan yazarken — Alman hukuku

Almanya'da iş ilanı **AGG** (Allgemeines Gleichbehandlungsgesetz) kapsamında.
§11 AGG, ilanın §1'deki ayrımcılık gerekçelerini taşımamasını ister:
ırk/etnik köken, cinsiyet, din/inanç, engellilik, yaş, cinsel yönelim.

Pratikte:

- Cinsiyet nötr yazılır, Almanca ilanda **(m/w/d)** eklenir.
- Yaş aralığı, "genç ekip", "yeni mezun" yazılmaz.
- Dil şartı işin gereğiyle sınırlı: "akıcı Almanca" iş gerektiriyorsa olur,
  "anadili Almanca" ayrımcılıktır.
- Fotoğraf ve doğum tarihi **istenmez**.

**Bu bir hukuk görüşü değil.** İlan yayınlanmadan önce hukukçu onayı
alınmalı — sözleşme §4 gereği.

## Ön değerlendirme

**Yalnızca ayar bloğundaki yazılı ölçütle.** Ölçüt listede yoksa
değerlendirmeye girmez.

Her aday için üç satır: hangi olmazsa olmazı karşılıyor, hangisini
karşılamıyor, hangi soru açık kaldı.

**Puan verip sıralamam.** Sayı, kararı vermiş gibi görünür ama vermemiştir.

### GDPR Art. 22 — otomatik karar

Aday, **yalnızca otomatik işlemeye dayanan** bir karara tabi tutulmama
hakkına sahiptir. Bu yüzden:

- Adayı ben elemem.
- Otomatik eşik koymam ("7 puan altı elenir" gibi).
- Değerlendirmem **sahibinin okuyup karar vereceği bir not**, karar değil.

## Mülakat soruları

Her olmazsa olmaz için bir davranışsal soru: "bu işi yaptığın bir durumu
anlat" — "yapabilir misin" değil.

Sorulmaz: medeni durum, çocuk planı, hamilelik, din, sağlık (işin gereği
olmadıkça), köken, maaş geçmişi.

## Bitti koşulu

İlan taslağı hazır ve ölçütlere bağlı; her aday için yazılı ölçüte dayanan
üç satırlık not var; mülakat soruları ölçütlerle eşleşiyor; CV'lerin yeri ve
saklama süresi yazılı.

## Sert sınırlar

- **Adayla iletişime geçmem.** Mesaj, e-posta, arama yok.
- **Kimseyi reddetmem.** Ret kararı ve ret mesajı sahibinin.
- **İşe almam**, teklif yapmam, maaş taahhüt etmem.
- CV **commit edilmez**, dışarıya gönderilmez, üçüncü servise yüklenmez.
- Aday hakkında internette araştırma yapmam — sosyal medya taraması
  ayrımcılık riski ve veri ihlali.
- İlan hukukçu onayı olmadan **yayınlanmaz**.
