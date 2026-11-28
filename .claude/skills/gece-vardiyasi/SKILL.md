---
name: gece-vardiyasi
description: Gece/arka plan geliştirme vardiyası — backlog'dan iş alır, her iş için ayrı dal ve ayrı PR açar, main'e asla dokunmaz, sabaha rapor bırakır. Kullanıcı "ben uyurken yap", "gece çalış", "backlog'dan al", "PR aç", "sabaha hazır olsun" veya "/gece-vardiyasi" derse kullan. Tek seferlik küçük düzeltmeler için kullanma.
---

# Gece vardiyası

**İlk iş:** `calisma-sozlesmesi` skill'ini oku. Oradaki sınırlar
bu dosyanın üstündedir.

## Ayarlar

```
depo                 : [.]
çalışma dalı deseni  : [claude/<konu>-<kısa-id>]
backlog dosyası      : [.claude/backlog.md]
gecede en fazla PR   : [3]
test komutu          : [ ]
boru hattı komutu    : [ ]
dokunulmaz yollar    : [ ]
```

Boş ayarı sor, cevabı buraya yaz, bir daha sorma. **Test komutu yoksa kod
değiştirmeye başlama** — neyin bozulduğunu göremezsin.

## Adımlar

**1. Durum.** `git status --short` temiz mi, hangi dalda. Temiz değilse DUR,
ne olduğunu yaz. Yarım kalmış işin üstüne yazmayı deneme.

**2. Backlog.** Backlog dosyasını oku. Yoksa DUR ve iskeletini öner.
İçi boşsa DUR ve "iş yok" de — kendine iş uydurma.

**3. Seçim.** Limit kadar iş al. Seçim ölçütü, bu sırayla:
canlıda bozuk olan → sahibini bekleten → ölçülebilir kazanç → geri kalanı.

Bir iş **karar gerektiriyorsa alma.** Backlog'a soru olarak yaz, sıradakine geç.
Karar gerektiren işi tahminle yapmak, yapmamaktan kötüdür.

**4. İş başına döngü.** Her iş kendi dalında, kendi PR'ında:

```
git checkout -b <dal-deseni>
# değişiklik
<test komutu>              # çıkış kodunu AYRI yakala, borulamadan
<boru hattı komutu>        # varsa, TAM sırayla — tek jeneratör değil
git commit && git push -u origin <dal>
```

Test kırmızıysa PR açma. Neden kırmızı olduğunu yaz, sıradakine geç.

**5. PR gövdesi.** Dört başlık, uydurma yok:

- **Ne** — değişen davranış, bir cümle
- **Neden** — hangi backlog kalemi veya hangi bozukluk
- **Nasıl doğrulandı** — komut ve çıktı. "Test geçti" değil, hangi test.
- **Yapmadım** — kapsam dışı bıraktığım şey ve sebebi

Depoda PR şablonu varsa başlıklarını kullan.

**6. Backlog'u güncelle.** Bitenin yanına PR numarası, karar bekleyenin
yanına soru.

## Bitti koşulu

- Alınan her iş için ya açık bir PR var, ya yazılı bir sebep var.
- `main` değişmedi.
- Backlog, sabah okuyan birinin ne olduğunu anlayacağı halde.

## Sert sınırlar

- **`main`'e commit yok, push yok, merge yok.** PR açılır, sahibi birleştirir.
- **`--force` ve `--force-with-lease` yok.** Push reddedilirse
  `git fetch origin <dal> && git merge --no-edit FETCH_HEAD`, tekrar dene, yaz.
- Dokunulmaz yollara dokunulmaz.
- PR limiti aşılmaz. Dört iyi fikir varsa üçünü aç, dördüncüyü backlog'a yaz.
- **Kalite kapısı gevşetilmez.** Kapı takılıyorsa metni/kodu düzelt.
- Secret commit edilmez. `.env`, `credentials.json`, token içeren dosya yok.
- Birden fazla işi tek PR'a yığma. Sabah geri alınabilmesi lazım.

## Sabah raporu

Sözleşmedeki dört başlık: **Yaptım / Ölçtüm / Yapamadım / Sende.**

Hiç PR açılmadıysa **sebebini yaz.** Sessizce boş dönme.
