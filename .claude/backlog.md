# Backlog

Tek doğru kaynak. Bir iş burada yoksa yok sayılır.
Biçim ve kurallar: `.claude/skills/proje-yoneticisi/SKILL.md`.

---

## Sahibini bekleyen — kod çözemez

### Şirket tescil bilgileri
- durum: sahipte
- neden: `/legal/impressum/`, `/legal/datenschutz/`, `/legal/cookies/`
  bu yüzden `noindex`. Sitede hiç `mailto:` yok.
- bitti koşulu: `REQUIRED-BUSINESS-INPUTS.md` §1'deki 11 kalem dolu,
  üç hukuk sayfası `index,follow`
- not: Ağustos 2026'dan beri açık

### Gümrük sınıflandırma görüşü
- durum: sahipte
- neden: AB–Türkiye Gümrük Birliği kömür ve çelik ürünlerini kapsamıyor;
  çelik şasi üzerine kurulu yapının istisnaya girip girmediği belirsiz
- bitti koşulu: `REQUIRED-BUSINESS-INPUTS.md` §6 bir gümrük müşaviri
  görüşüyle kapanmış

### TEMA Vakfı ağaç bağışı iddiası
- durum: sahipte
- neden: iddia yayınlanamıyor, belgesi yok
- bitti koşulu: üç belge geldi, iddia kaynağıyla yayında

---

## Açık — ölçülmüş bozukluk

### daily-post.yml 25 gündür boş commit atıyor
- durum: açık
- neden: `daily-post.yml` her gün commit atıyor ama tek değişiklik
  `build-report-seo-v7.json` içindeki `generated_at` damgası:
  `"2026-11-28T13:33:23.912Z"` → `"2026-11-28T14:09:32.172Z"`.
  23–28 Kasım'ın altısı da aynı: 1 dosya, 1 satır. **Hiçbir post
  yayınlanmıyor.** Build koşuyor, damga değişiyor, commit atılıyor.
- ölçüm: `git log origin/main --grep='practice post'` → 25 commit,
  hepsi tek satır
- bitti koşulu: workflow ya gerçek bir post yayınlıyor, ya hiç commit
  atmayıp sebebini raporluyor. Sessizce boş dönmüyor.
- not: Sözleşme §9'un tam olarak uyardığı durum — çalışıyor görünen,
  çalışmayan otomasyon. `market-intelligence.yml` ise gerçekten çalışıyor:
  `data/market-signals.json` her gün ~264 satır güncelliyor.

### Dal ile main ayrışmış
- durum: açık
- neden: `claude/modunera-drive-integration-ipze3r` → main'den 33 ileri,
  50 geri. Otomatik commit'ler main'e akarken dal geride kaldı.
- bitti koşulu: dalın 33 commit'i ya main'e girmiş ya kapatılmış,
  ayrışma sebebi yazılı

---

## Öneri — sahibinin onayı gerekir

### Gece vardiyası kurulumu
- durum: öneri
- neden: `gece-vardiyasi` skill'i hazır ama zamanlanmış görev yok
- bitti koşulu: sahibi onayladı, görev kurulu, ilk sabah raporu geldi
