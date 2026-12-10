/* =====================================================================
 * SEO INTELLIGENCE CLOUD  —  Google Apps Script sürümü
 * Modunera + DentistGuideTurkey. Google sunucularında çalışır; PC gerekmez.
 *
 * Modüller
 *   veriTopla()      06:00  Search Console → db_* sekmeleri (aynı gün tekrar çalışırsa üzerine yazar)
 *   gunlukIndeks()   06:30  URL Inspection + IndexNow (Indeks bölümü)
 *   aiAnaliz()       07:00  Fırsat bulucu + Gemini → ai_gorevler
 *   gunlukRapor()    08:00  Yönetici e-postası
 *   raporuCalistir() Pzt    Haftalık AI görünürlük raporu (mevcut)
 *   aylikRapor()     Ayın 1'i
 *   doGet()                 Mobil yönetim paneli (Web App)
 *
 * Gizli bilgiler (Gemini anahtarı) kodda değil, Script Properties içinde durur.
 * ===================================================================== */

const CLOUD = {
  surum: '1.0',
  siteler: [
    { id: 'MOD', ad: 'Modunera', alan: 'modunera.com',
      baglam: 'Türkiye\'de (Erenler/Sakarya) üretim yapan tiny house ve modüler yapı üreticisi. Hedef: Almanya, Hollanda, Danimarka, İsviçre, Lüksemburg; Almanca ana dil. Amaç ziyaretçi değil nitelikli satış talebi ve distribütör/operatör bağlantısı. Fiyatlar ab Werk 42.900–54.900 €. Mevcut URL yapısı değiştirilmez, sayfa silinmez; yeni lokasyon sayfası yalnızca özgün içerik varsa.' },
    { id: 'DGT', ad: 'DentistGuideTurkey', alan: 'dentistguideturkey.com',
      baglam: 'İstanbul merkezli diş turizmi aracı şirketi (klinik değil). Ağustos 2026 Google spam güncellemesinden sonra toparlanma modunda: YENİ SAYFA, şehir/ülke varyasyonu ÜRETİLMEZ; iş mevcut çekirdek sayfaları derinleştirmek. Tıbbi iddia ve fiyat değişikliği yönetici onayı olmadan yayınlanmaz. Hasta kazanımı WhatsApp ve teklif formu üzerinden.' },
  ],
  sorguLimiti: 250,
  sayfaLimiti: 250,
  geriDoldurGun: 480,
  saklamaGun: 400,
};

/* ---------------- ortak: ayarlar, günlük, retry ---------------- */

function ayar_(k, varsayilan) {
  const v = PropertiesService.getScriptProperties().getProperty(k);
  return v === null || v === '' ? varsayilan : v;
}

function sayfa_(ad, basliklar) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(ad);
  if (!sh) {
    sh = ss.insertSheet(ad);
    sh.getRange(1, 1, 1, basliklar.length).setValues([basliklar]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function log_(is, durum, mesaj, ms, api) {
  const sh = sayfa_('sistem_log', ['Zaman', 'İş', 'Durum', 'Mesaj', 'Süre (sn)', 'API çağrısı']);
  sh.appendRow([new Date(), is, durum, String(mesaj).slice(0, 500), Math.round((ms || 0) / 100) / 10, api || 0]);
  if (sh.getLastRow() > 3000) sh.deleteRows(2, 500);
}

let API_SAYAC = 0;

/* Her zamanlanmış iş bundan geçer: 1 kez yeniden dener, yine düşerse e-posta atar. */
function calistir_(ad, fn) {
  const t0 = Date.now();
  API_SAYAC = 0;
  for (let deneme = 1; deneme <= 2; deneme++) {
    try {
      const sonuc = fn();
      log_(ad, 'ok', sonuc || '', Date.now() - t0, API_SAYAC);
      return sonuc;
    } catch (e) {
      if (deneme === 2) {
        log_(ad, 'HATA', e && e.message ? e.message : e, Date.now() - t0, API_SAYAC);
        const alici = ayar_('RAPOR_EPOSTA', Session.getEffectiveUser().getEmail());
        if (alici) MailApp.sendEmail(alici, 'SEO Cloud: ' + ad + ' başarısız', 'İş: ' + ad + '\nHata: ' + (e && e.stack ? e.stack : e));
        throw e;
      }
      Utilities.sleep(20000);
    }
  }
}

function q_(siteUrl, govde) {
  API_SAYAC++;
  return sorgu_(siteUrl, govde);
}

function tarih_(d) { return Utilities.formatDate(d, 'Europe/Istanbul', 'yyyy-MM-dd'); }
function gunEkle_(s, n) { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return tarih_(d); }

/* Search Console'da verisi tamamlanmış en son gün (genelde 2-3 gün önce). */
function sonGun_(siteUrl) {
  const bugun = tarih_(new Date());
  const r = q_(siteUrl, { startDate: gunEkle_(bugun, -7), endDate: bugun, type: 'web', dimensions: ['date'] });
  const gunler = r.map(function (x) { return x.keys[0]; }).sort();
  return gunler.length ? gunler[gunler.length - 1] : gunEkle_(bugun, -3);
}

function siteUrl_(site) {
  const s = mulkBul_(mulkleriGetir_(), site.alan);
  if (!s) throw new Error(site.ad + ': Search Console mülkü bulunamadı');
  return s;
}

/* =====================================================================
 * 1) VERİ TOPLAMA
 * ===================================================================== */

function veriTopla() { return calistir_('veriTopla', veriTopla_); }

function veriTopla_() {
  const ozet = [];
  CLOUD.siteler.forEach(function (site) {
    const su = siteUrl_(site);
    const gun = sonGun_(su);
    const temel = { startDate: gun, endDate: gun, type: 'web' };

    // günlük toplamlar: ilk çalışmada geriye doldur, sonra son 10 günü yenile (Search Console geç düzeltir)
    const g = sayfa_('db_gunluk', ['Site', 'Tarih', 'Tıklama', 'Gösterim', 'CTR', 'Pozisyon', 'AI tıklama', 'AI gösterim']);
    const ilk = g.getLastRow() < 2 || !g.getRange(2, 1, g.getLastRow() - 1, 1).getValues().some(function (r) { return r[0] === site.id; });
    const bas = ilk ? gunEkle_(gun, -CLOUD.geriDoldurGun) : gunEkle_(gun, -10);
    const tum = q_(su, { startDate: bas, endDate: gun, type: 'web', dimensions: ['date'], rowLimit: 1000 });
    const ai = {};
    q_(su, { startDate: bas < '2026-05-18' ? '2026-05-18' : bas, endDate: gun, type: 'web', scope: 'generativeAi', dimensions: ['date'], rowLimit: 1000 })
      .forEach(function (r) { ai[r.keys[0]] = r; });
    yerineYaz_(g, site.id, function (t) { return t >= bas; }, tum.map(function (r) {
      const a = ai[r.keys[0]] || {};
      return [site.id, r.keys[0], r.clicks, r.impressions, r.ctr, r.position, a.clicks || 0, a.impressions || 0];
    }));

    // o günün kırılımları
    const kir = [
      ['db_sorgu', ['query'], CLOUD.sorguLimiti, 'Sorgu'],
      ['db_sayfa', ['page'], CLOUD.sayfaLimiti, 'Sayfa'],
      ['db_ulke', ['country'], 100, 'Ülke'],
      ['db_cihaz', ['device'], 10, 'Cihaz'],
    ];
    kir.forEach(function (k) {
      const sh = sayfa_(k[0], ['Site', 'Tarih', k[3], 'Tıklama', 'Gösterim', 'CTR', 'Pozisyon']);
      const rows = q_(su, Object.assign({}, temel, { dimensions: k[1], rowLimit: k[2] }));
      yerineYaz_(sh, site.id, function (t) { return t === gun; }, rows.map(function (r) {
        return [site.id, gun, r.keys[0], r.clicks, r.impressions, r.ctr, r.position];
      }));
      if (new Date().getDate() === 1) budaEski_(sh, gunEkle_(gun, -CLOUD.saklamaGun));
    });
    ozet.push(site.id + ' ' + gun + (ilk ? ' (geri dolduruldu ' + tum.length + ' gün)' : ''));
  });
  PropertiesService.getScriptProperties().setProperty('SON_VERI', new Date().toISOString());
  return ozet.join(' | ');
}

/* Aynı site + tarih aralığındaki eski satırları silip yenilerini yazar: tekrar çalışırsa mükerrer kayıt olmaz.
   Yeni günler hep sona eklendiği için yalnızca son KUYRUK satır okunur; tablo büyüse de iş hızlı kalır. */
function yerineYaz_(sh, siteId, tarihSec, yeni) {
  const KUYRUK = 5000;
  const son = sh.getLastRow();
  const n = Math.min(KUYRUK, Math.max(0, son - 1));
  const bas = son - n + 1;
  let kalan = [];
  if (n > 0) {
    const v = sh.getRange(bas, 1, n, sh.getLastColumn()).getValues();
    kalan = v.filter(function (r) {
      const t = r[1] instanceof Date ? tarih_(r[1]) : String(r[1]);
      return !(r[0] === siteId && tarihSec(t));
    });
    sh.getRange(bas, 1, n, sh.getLastColumn()).clearContent();
  }
  const hepsi = kalan.concat(yeni);
  const yaz = n > 0 ? bas : 2;
  if (hepsi.length) sh.getRange(yaz, 1, hepsi.length, hepsi[0].length).setValues(hepsi);
}

function budaEski_(sh, sinir) {
  const son = sh.getLastRow();
  if (son < 2) return;
  const v = sh.getRange(2, 1, son - 1, sh.getLastColumn()).getValues();
  const kalan = v.filter(function (r) { const t = r[1] instanceof Date ? tarih_(r[1]) : String(r[1]); return t >= sinir; });
  if (kalan.length === v.length) return;
  sh.getRange(2, 1, son - 1, sh.getLastColumn()).clearContent();
  if (kalan.length) sh.getRange(2, 1, kalan.length, kalan[0].length).setValues(kalan);
}

/* =====================================================================
 * 2) KARŞILAŞTIRMA (7 / 28 / 90 / 180 / 365 gün) — doğrudan API'den
 * ===================================================================== */

function donemKarsilastir_(su, son, gun) {
  const b1 = gunEkle_(son, -gun + 1), b0 = gunEkle_(b1, -gun), s0 = gunEkle_(b1, -1);
  const t = function (a, b) { return q_(su, { startDate: a, endDate: b, type: 'web' })[0] || { clicks: 0, impressions: 0, ctr: 0, position: 0 }; };
  return { simdi: t(b1, son), once: t(b0, s0), aralik: [b1, son], onceAralik: [b0, s0] };
}

function boyutKarsilastir_(su, son, gun, boyut, limit) {
  const b1 = gunEkle_(son, -gun + 1), b0 = gunEkle_(b1, -gun), s0 = gunEkle_(b1, -1);
  const harita = function (rows) { const m = {}; rows.forEach(function (r) { m[r.keys[0]] = r; }); return m; };
  const a = harita(q_(su, { startDate: b1, endDate: son, type: 'web', dimensions: [boyut], rowLimit: limit || 1000 }));
  const o = harita(q_(su, { startDate: b0, endDate: s0, type: 'web', dimensions: [boyut], rowLimit: limit || 1000 }));
  const anahtarlar = Array.from(new Set(Object.keys(a).concat(Object.keys(o))));
  return anahtarlar.map(function (k) {
    const x = a[k] || { clicks: 0, impressions: 0, ctr: 0, position: 0 }, y = o[k] || { clicks: 0, impressions: 0, ctr: 0, position: 0 };
    return { k: k, tik: x.clicks, tik0: y.clicks, gos: x.impressions, gos0: y.impressions, ctr: x.ctr, poz: x.position, poz0: y.position, yeni: !o[k], kayip: !a[k] };
  });
}

/* =====================================================================
 * 3) FIRSAT BULUCU (yalnızca ölçülmüş veri)
 * ===================================================================== */

/* Pozisyona göre beklenen CTR: sektör ortalamasına dayanan TAHMİNİ eğri. Raporlarda "tahmin" diye geçer. */
function beklenenCtr_(poz) {
  const e = [0, 0.28, 0.15, 0.10, 0.07, 0.055, 0.045, 0.035, 0.03, 0.025, 0.02];
  if (poz < 1) return 0.28;
  if (poz <= 10) return e[Math.round(poz)] || 0.02;
  if (poz <= 20) return 0.012;
  return 0.004;
}

function firsatlar_(site) {
  const su = siteUrl_(site);
  const son = sonGun_(su);
  const b1 = gunEkle_(son, -27);
  const out = [];

  const sorgular = boyutKarsilastir_(su, son, 28, 'query', 2000);
  sorgular.filter(function (r) { return r.poz >= 4 && r.poz <= 20 && r.gos >= 20; })
    .sort(function (a, b) { return b.gos - a.gos; }).slice(0, 25)
    .forEach(function (r) { out.push({ tip: 'Sıralama 4-20', hedef: r.k, gos: r.gos, tik: r.tik, poz: r.poz, ctr: r.ctr }); });

  const sayfalar = boyutKarsilastir_(su, son, 28, 'page', 1000);
  sayfalar.filter(function (r) { return r.gos >= 50 && r.poz <= 15 && r.ctr < beklenenCtr_(r.poz) * 0.6; })
    .sort(function (a, b) { return b.gos - a.gos; }).slice(0, 15)
    .forEach(function (r) { out.push({ tip: 'Düşük CTR', hedef: r.k, gos: r.gos, tik: r.tik, poz: r.poz, ctr: r.ctr, beklenenCtrTahmin: beklenenCtr_(r.poz) }); });

  sayfalar.filter(function (r) { return r.tik0 >= 5 && r.tik < r.tik0 * 0.7; })
    .sort(function (a, b) { return (b.tik0 - b.tik) - (a.tik0 - a.tik); }).slice(0, 10)
    .forEach(function (r) { out.push({ tip: 'Trafik kaybı', hedef: r.k, tik: r.tik, tik0: r.tik0, gos: r.gos, gos0: r.gos0, poz: r.poz, poz0: r.poz0 }); });

  // yamyamlık: aynı sorguda birden çok sayfa anlamlı gösterim alıyor
  const pq = q_(su, { startDate: b1, endDate: son, type: 'web', dimensions: ['query', 'page'], rowLimit: 5000 });
  const grup = {};
  pq.forEach(function (r) { (grup[r.keys[0]] = grup[r.keys[0]] || []).push(r); });
  Object.keys(grup).forEach(function (k) {
    const g = grup[k], top = g.reduce(function (s, r) { return s + r.impressions; }, 0);
    const anlamli = g.filter(function (r) { return r.impressions >= Math.max(5, top * 0.2); });
    if (top >= 30 && anlamli.length >= 2) out.push({ tip: 'Yamyamlık', hedef: k, gos: top, sayfalar: anlamli.map(function (r) { return r.keys[1] + ' (' + r.impressions + ' gös., poz ' + r.position.toFixed(1) + ')'; }) });
  });

  const ulkeler = boyutKarsilastir_(su, son, 28, 'country', 250);
  ulkeler.filter(function (r) { return r.gos >= 50 && r.gos > r.gos0 * 1.3; })
    .sort(function (a, b) { return (b.gos - b.gos0) - (a.gos - a.gos0); }).slice(0, 8)
    .forEach(function (r) { out.push({ tip: 'Ülke fırsatı', hedef: r.k.toUpperCase(), gos: r.gos, gos0: r.gos0, tik: r.tik, poz: r.poz }); });

  sorgular.filter(function (r) { return r.yeni && r.gos >= 15; }).sort(function (a, b) { return b.gos - a.gos; }).slice(0, 10)
    .forEach(function (r) { out.push({ tip: 'Yeni görünürlük', hedef: r.k, gos: r.gos, poz: r.poz }); });

  return { son: son, aralik: [b1, son], firsatlar: out };
}

/* =====================================================================
 * 4) AI KARAR MOTORU (Gemini)
 * ===================================================================== */

function aiAnaliz() { return calistir_('aiAnaliz', aiAnaliz_); }

function aiAnaliz_() {
  const t0 = Date.now();
  const sh = gorevSayfasi_();
  const mevcut = {};
  if (sh.getLastRow() >= 2) sh.getRange(2, 1, sh.getLastRow() - 1, 13).getValues().forEach(function (r, i) { mevcut[r[0]] = { satir: i + 2, r: r }; });
  const ozet = [];

  // 1) Ölçüm: fırsatları bul ve skorla (hızlı, Gemini beklemez)
  CLOUD.siteler.forEach(function (site) {
    const f = firsatlar_(site);
    const yeni = [];
    f.firsatlar.forEach(function (x) {
      const id = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, site.id + '|' + x.tip + '|' + x.hedef)).slice(0, 12);
      const eski = mevcut[id] ? mevcut[id].r : null;
      let ai = {};
      try { ai = eski && eski[12] ? JSON.parse(eski[12]) : {}; } catch (e) { ai = {}; }
      const skor = skorla_(x, ai);
      const satir = [id, site.id, f.son, x.tip, x.hedef, ai.gorev || varsayilanGorev_(x), ai.oneri || '', skor.toplam, skor.dokum, JSON.stringify(olcum_(x)),
        eski ? (eski[10] || 'yeni') : 'yeni', ai.gorev ? '' : 'Gemini önerisi bekleniyor: şimdilik yalnızca ölçüm skoru', eski ? eski[12] : ''];
      if (eski) sh.getRange(mevcut[id].satir, 1, 1, 13).setValues([satir]);
      else yeni.push(satir);
    });
    if (yeni.length) sh.getRange(sh.getLastRow() + 1, 1, yeni.length, 13).setValues(yeni);
    ozet.push(site.id + ': ' + f.firsatlar.length + ' fırsat, ' + yeni.length + ' yeni');
  });

  // 2) Gemini: kalan süre içinde öneri bekleyen görevleri zenginleştir
  ozet.push(aiZenginlestir_(t0));
  return ozet.join(' | ');
}

function aiZenginlestir() { return calistir_('aiZenginlestir', function () { return aiZenginlestir_(Date.now()); }); }

/* Önerisi olmayan açık görevleri 8'li gruplar hâlinde Gemini'ye sorar; her grup hemen yazılır.
   3 dakikayı geçince durur, kalanlar bir sonraki çalışmaya kalır (6 dk Apps Script sınırı). */
function aiZenginlestir_(t0) {
  const anahtar = ayar_('GEMINI_KEY', '');
  if (!anahtar) return 'Gemini anahtarı yok';
  const sh = gorevSayfasi_();
  if (sh.getLastRow() < 2) return 'görev yok';
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, 13).getValues();
  const bekleyen = [];
  v.forEach(function (r, i) { if (!r[12] && (r[10] === 'yeni' || r[10] === 'onaylandı')) bekleyen.push({ satir: i + 2, r: r }); });
  bekleyen.sort(function (a, b) { return b.r[7] - a.r[7]; });
  let yapilan = 0, hata = '';
  CLOUD.siteler.forEach(function (site) {
    const liste = bekleyen.filter(function (x) { return x.r[1] === site.id; });
    for (let i = 0; i < liste.length; i += 8) {
      if (Date.now() - t0 > 3 * 60 * 1000) return;
      const grup = liste.slice(i, i + 8);
      const girdi = grup.map(function (x, k) { let o = {}; try { o = JSON.parse(x.r[9]); } catch (e) {} return Object.assign({ i: k, tip: x.r[3], hedef: x.r[4] }, o); });
      let cevap = {};
      try { cevap = geminiSor_(anahtar, site, girdi); } catch (e) { hata = String(e.message).slice(0, 120); continue; }
      grup.forEach(function (x, k) {
        const a = cevap[k];
        if (!a) return;
        let olc = {}; try { olc = JSON.parse(x.r[9]); } catch (e) {}
        const skor = skorla_(olc, a);
        const ai = { gorev: a.gorev, oneri: a.oneri, ticari_niyet: a.ticari_niyet, rekabet: a.rekabet, donusum: a.donusum, zorluk: a.zorluk };
        sh.getRange(x.satir, 6, 1, 4).setValues([[a.gorev || x.r[5], a.oneri || '', skor.toplam, skor.dokum]]);
        sh.getRange(x.satir, 12, 1, 2).setValues([['', JSON.stringify(ai)]]);
        yapilan++;
      });
    }
  });
  const kalan = bekleyen.length - yapilan;
  return 'Gemini: ' + yapilan + ' görev zenginleşti, ' + kalan + ' bekliyor' + (hata ? ' (son hata: ' + hata + ')' : '');
}

function gorevSayfasi_() {
  const sh = sayfa_('ai_gorevler', ['ID', 'Site', 'Tarih', 'Tip', 'Hedef', 'Görev', 'Öneri', 'Skor', 'Skor dökümü', 'Ölçülen veri', 'Durum', 'Not', 'AI']);
  if (sh.getRange(1, 13).getValue() !== 'AI') sh.getRange(1, 13).setValue('AI').setFontWeight('bold');
  return sh;
}

function olcum_(x) {
  const o = {};
  ['gos', 'gos0', 'tik', 'tik0', 'poz', 'poz0', 'ctr'].forEach(function (k) { if (x[k] !== undefined) o[k] = typeof x[k] === 'number' ? Math.round(x[k] * 1000) / 1000 : x[k]; });
  if (x.sayfalar) o.sayfalar = x.sayfalar;
  return o;
}

function varsayilanGorev_(x) {
  return {
    'Sıralama 4-20': 'Sayfayı bu sorgu için güçlendir (başlık, H2, içerik, iç link)',
    'Düşük CTR': 'Title ve meta description yeniden yaz',
    'Trafik kaybı': 'Kaybın nedenini incele (sıralama, sorgu, sayfa değişikliği)',
    'Yamyamlık': 'Sorgu için tek ana sayfa seç, diğerlerini ona bağla',
    'Ülke fırsatı': 'Bu ülkeye yönelik sayfayı/teklifi güçlendir',
    'Yeni görünürlük': 'Yeni görünen sorguyu takip et, sayfayı buna göre netleştir',
  }[x.tip] || 'İncele';
}

/* Skor (0-100). Ölçülenler: trafik potansiyeli, mevcut sıralama, veri güvenilirliği.
   Tahmin (Gemini): ticari niyet, rekabet, dönüşüm potansiyeli, uygulama zorluğu. */
function skorla_(x, a) {
  const gos = x.gos || 0;
  const trafik = Math.min(100, Math.round(Math.log10(gos + 1) * 33));
  const poz = x.poz ? (x.poz <= 3 ? 40 : x.poz <= 10 ? 90 : x.poz <= 20 ? 70 : 30) : 50;
  const guven = gos >= 500 ? 100 : gos >= 100 ? 75 : gos >= 30 ? 50 : 25;
  const n = function (v, d) { v = Number(v); return isFinite(v) ? Math.max(0, Math.min(100, v)) : d; };
  const niyet = n(a.ticari_niyet, 50), rekabet = n(a.rekabet, 50), donusum = n(a.donusum, 50), zorluk = n(a.zorluk, 50);
  const toplam = Math.round(
    0.20 * niyet + 0.20 * trafik + 0.15 * poz + 0.10 * (100 - rekabet) + 0.15 * donusum + 0.10 * (100 - zorluk) + 0.10 * guven);
  const dokum = 'ÖLÇÜM trafik ' + trafik + ', sıralama ' + poz + ', veri güveni ' + guven +
    ' | TAHMİN' + (a.ticari_niyet === undefined ? ' (AI yok, varsayılan 50)' : '') + ' niyet ' + niyet + ', rekabet ' + rekabet + ', dönüşüm ' + donusum + ', zorluk ' + zorluk;
  return { toplam: toplam, dokum: dokum };
}

function geminiSor_(anahtar, site, girdi) {
  const model = ayar_('GEMINI_MODEL', 'gemini-flash-latest');
  const istem =
    'Sen kıdemli bir uluslararası SEO uzmanısın. Marka: ' + site.ad + ' (' + site.alan + ').\n' +
    'Bağlam: ' + site.baglam + '\n' +
    'Aşağıdaki fırsatlar Google Search Console\'dan ÖLÇÜLDÜ (son 28 gün; gos=gösterim, tik=tıklama, poz=ortalama sıra, ctr=tıklama oranı; *0 sonekli alanlar önceki 28 gün).\n' +
    'Her fırsat için uygulanabilir TEK bir görev yaz. Kurallar: veri uydurma; ölçülmemiş sayı yazma; title önerisi 60, meta açıklama 155 karakteri geçmesin; sayfanın dilinde yaz (URL /en/ ise İngilizce, /nl/ Felemenkçe, /da/ Danca, /fr/ Fransızca, Modunera ana dil Almanca, DGT ana dil İngilizce); bağlamdaki kurallara uy (DGT için yeni sayfa önerme).\n' +
    'Ayrıca 0-100 arası TAHMİN puanları ver: ticari_niyet, rekabet (yüksek=zor), donusum, zorluk (yüksek=zor).\n' +
    'Kısa yaz: gorev en çok 12 kelime, oneri en çok 60 kelime. Yalnızca JSON dizi döndür: [{"i":0,"gorev":"Türkçe kısa görev","oneri":"somut öneri: yeni title / meta / H2 / iç link hedefi","ticari_niyet":0,"rekabet":0,"donusum":0,"zorluk":0}]\n\n' +
    JSON.stringify(girdi);
  const modeller = [model, 'gemini-flash-lite-latest'];
  let sonHata = '';
  for (let mi = 0; mi < modeller.length; mi++) {
    API_SAYAC++;
    const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(modeller[mi]) + ':generateContent', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-goog-api-key': anahtar },
      payload: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: istem }] }], generationConfig: { responseMimeType: 'application/json' } }),
    });
    const kod = r.getResponseCode();
    if (kod >= 300) { sonHata = modeller[mi] + ' ' + kod; if ([429, 500, 503, 504].indexOf(kod) < 0) break; continue; }
    const j = JSON.parse(r.getContentText());
    tokenYaz_((j.usageMetadata || {}).totalTokenCount || 0);
    const metin = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(function (x) { return x.text || ''; }).join('');
    let liste = [];
    try { liste = JSON.parse(metin); } catch (e) { const m = metin.match(/\[[\s\S]*\]/); try { liste = m ? JSON.parse(m[0]) : []; } catch (e2) { liste = []; } }
    const out = {};
    (liste || []).forEach(function (x) { if (x && typeof x.i === 'number') out[x.i] = x; });
    return out;
  }
  throw new Error('Gemini ' + sonHata);
}

function tokenYaz_(n) {
  const p = PropertiesService.getScriptProperties();
  const k = 'GEMINI_TOKEN_' + Utilities.formatDate(new Date(), 'Europe/Istanbul', 'yyyy-MM');
  p.setProperty(k, String(Number(p.getProperty(k) || 0) + n));
}

/* =====================================================================
 * 5) GÜNLÜK YÖNETİCİ RAPORU (e-posta)
 * ===================================================================== */

function gunlukRapor() { return calistir_('gunlukRapor', gunlukRapor_); }

function gunlukRapor_() {
  const alici = ayar_('RAPOR_EPOSTA', Session.getEffectiveUser().getEmail());
  const bloklar = CLOUD.siteler.map(function (site) { return siteRaporu_(site); });
  const url = ayar_('PANEL_URL', '');
  MailApp.sendEmail({
    to: alici,
    subject: 'SEO günlük rapor · ' + tarih_(new Date()),
    htmlBody: '<div style="font-family:Arial,sans-serif;color:#0F1A2E;max-width:680px">' + bloklar.join('<hr style="border:0;border-top:1px solid #ddd;margin:22px 0">') +
      (url ? '<p style="margin-top:20px"><a href="' + url + '">Paneli aç</a></p>' : '') +
      '<p style="color:#888;font-size:12px">Search Console verisi 2-3 gün geriden gelir; "dün" en son tamamlanmış gündür. "Tahmin" yazan değerler ölçüm değildir.</p></div>',
  });
  return 'gönderildi: ' + alici;
}

function siteRaporu_(site) {
  const su = siteUrl_(site);
  const son = sonGun_(su);
  const e = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
  const yuz = function (a, b) { return b ? ((a - b) / b * 100).toFixed(0) + '%' : '—'; };
  const g1 = q_(su, { startDate: son, endDate: son, type: 'web' })[0] || { clicks: 0, impressions: 0, position: 0 };
  const g0 = q_(su, { startDate: gunEkle_(son, -7), endDate: gunEkle_(son, -7), type: 'web' })[0] || { clicks: 0, impressions: 0 };
  const sorg = boyutKarsilastir_(su, son, 7, 'query', 1000);
  const yukselen = sorg.filter(function (r) { return r.gos >= 10 && r.poz0 && r.poz < r.poz0 - 1; }).sort(function (a, b) { return (b.poz0 - b.poz) - (a.poz0 - a.poz); }).slice(0, 5);
  const sayf = boyutKarsilastir_(su, son, 7, 'page', 1000);
  const kaybeden = sayf.filter(function (r) { return r.tik0 >= 3 && r.tik < r.tik0; }).sort(function (a, b) { return (b.tik0 - b.tik) - (a.tik0 - a.tik); }).slice(0, 5);
  const ulk = boyutKarsilastir_(su, son, 7, 'country', 250);
  const ulkF = ulk.filter(function (r) { return r.gos >= 20 && r.gos > r.gos0 * 1.3; }).sort(function (a, b) { return (b.gos - b.gos0) - (a.gos - a.gos0); }).slice(0, 4);

  // teknik: indeks durumundan
  let teknik = 'İndeks verisi henüz yok';
  const ind = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('İndeks Durum');
  if (ind && ind.getLastRow() > 1) {
    const v = ind.getRange(2, 1, ind.getLastRow() - 1, 4).getValues().filter(function (r) { return r[0] === site.ad; });
    const disari = v.filter(function (r) { return r[3] !== 'evet'; }).length;
    teknik = v.length + ' sayfa kontrol edildi, ' + disari + ' tanesi Google dizininde değil';
  }
  // görevler
  let gorevler = [], bekleyen = 0;
  const gs = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('ai_gorevler');
  if (gs && gs.getLastRow() > 1) {
    const v = gs.getRange(2, 1, gs.getLastRow() - 1, 11).getValues().filter(function (r) { return r[1] === site.id; });
    bekleyen = v.filter(function (r) { return r[10] === 'yeni'; }).length;
    gorevler = v.filter(function (r) { return r[10] === 'yeni' || r[10] === 'onaylandı'; }).sort(function (a, b) { return b[7] - a[7]; }).slice(0, 5);
  }
  // ticari etki (TAHMİN): ilk görevlerin hedefinde CTR beklenen eğriye çıkarsa ek tıklama
  let ek = 0;
  sayf.forEach(function (r) { if (r.poz && r.poz <= 15 && r.gos >= 50) ek += Math.max(0, r.gos * (beklenenCtr_(r.poz) - r.ctr)) / 7 * 30; });

  const li = function (a) { return a.length ? '<ul style="margin:4px 0 0">' + a.join('') + '</ul>' : '<p style="margin:4px 0;color:#888">—</p>'; };
  const kisa = function (u) { return e(String(u).replace(/^https?:\/\/[^/]+/, '')); };
  return '<h2 style="margin:0 0 6px">' + e(site.ad) + '</h2>' +
    '<p style="margin:0"><b>Dün (' + son + '):</b> ' + g1.clicks + ' tıklama (' + yuz(g1.clicks, g0.clicks) + ' geçen haftanın aynı gününe göre), ' + g1.impressions + ' gösterim (' + yuz(g1.impressions, g0.impressions) + '), ort. sıra ' + (g1.position || 0).toFixed(1) + '</p>' +
    '<h4 style="margin:12px 0 0">Yükselen sorgular (7 gün)</h4>' + li(yukselen.map(function (r) { return '<li>' + e(r.k) + ': ' + r.poz0.toFixed(1) + ' → ' + r.poz.toFixed(1) + ' (' + r.gos + ' gös.)</li>'; })) +
    '<h4 style="margin:12px 0 0">Kaybeden sayfalar (7 gün)</h4>' + li(kaybeden.map(function (r) { return '<li>' + kisa(r.k) + ': ' + r.tik0 + ' → ' + r.tik + ' tıklama</li>'; })) +
    '<h4 style="margin:12px 0 0">Ülke fırsatları</h4>' + li(ulkF.map(function (r) { return '<li>' + r.k.toUpperCase() + ': ' + r.gos0 + ' → ' + r.gos + ' gösterim</li>'; })) +
    '<h4 style="margin:12px 0 0">Teknik</h4><p style="margin:4px 0">' + teknik + '</p>' +
    '<h4 style="margin:12px 0 0">Bugün ne yapmalıyız</h4>' + li(gorevler.map(function (r) { return '<li><b>' + r[7] + '</b> · ' + e(r[3]) + ': ' + e(r[5]) + ' <span style="color:#666">(' + e(String(r[4]).replace(/^https?:\/\/[^/]+/, '')) + ')</span>' + (r[6] ? '<br><span style="color:#444">' + e(r[6]).slice(0, 220) + '</span>' : '') + '</li>'; })) +
    '<h4 style="margin:12px 0 0">Analytics ve hız</h4>' + (ekRaporHtml_(site) || '<p style="margin:4px 0;color:#888">GA4 / PageSpeed verisi henüz yok</p>') +
    '<p style="margin:8px 0 0">Onay bekleyen görev: <b>' + bekleyen + '</b> · GitHub\'da işlemdeki görev: <b>' + githubIssueSayisi_(site.id) + '</b>' + (ayar_('GITHUB_TOKEN', '') ? '' : ' (GitHub token girilmedi)') + '</p>' +
    '<p style="margin:4px 0 0">Potansiyel ticari etki (TAHMİN): CTR\'ı sıraya göre beklenen seviyeye çıkan sayfalarla ayda yaklaşık <b>' + Math.round(ek) + '</b> ek tıklama.</p>';
}

/* =====================================================================
 * 6) AYLIK RAPOR
 * ===================================================================== */

function aylikRapor() {
  return calistir_('aylikRapor', function () {
    const alici = ayar_('RAPOR_EPOSTA', Session.getEffectiveUser().getEmail());
    const html = CLOUD.siteler.map(function (site) {
      const su = siteUrl_(site), son = sonGun_(su);
      return '<h2>' + site.ad + '</h2>' + [28, 90, 365].map(function (g) {
        const k = donemKarsilastir_(su, son, g);
        const y = function (a, b) { return b ? ((a - b) / b * 100).toFixed(0) + '%' : '—'; };
        return '<p><b>' + g + ' gün</b> (' + k.aralik.join(' – ') + '): ' + k.simdi.clicks + ' tıklama (' + y(k.simdi.clicks, k.once.clicks) + '), ' + k.simdi.impressions + ' gösterim (' + y(k.simdi.impressions, k.once.impressions) + '), ort. sıra ' + k.simdi.position.toFixed(1) + ' (önce ' + k.once.position.toFixed(1) + ')</p>';
      }).join('');
    }).join('<hr>');
    MailApp.sendEmail({ to: alici, subject: 'SEO aylık rapor · ' + Utilities.formatDate(new Date(), 'Europe/Istanbul', 'MMMM yyyy'), htmlBody: '<div style="font-family:Arial,sans-serif">' + html + '</div>' });
    return 'gönderildi';
  });
}

/* =====================================================================
 * 7) ZAMANLAMA
 * ===================================================================== */

function kurulum() {
  const isler = { veriTopla: 6, gunlukIndeks: 6, aiAnaliz: 7, gunlukRapor: 8 };
  ScriptApp.getProjectTriggers().forEach(function (t) {
    const h = t.getHandlerFunction();
    if (isler[h] !== undefined || h === 'aylikRapor' || h === 'aiZenginlestir') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('veriTopla').timeBased().everyDays(1).atHour(6).nearMinute(0).inTimezone('Europe/Istanbul').create();
  ScriptApp.newTrigger('gunlukIndeks').timeBased().everyDays(1).atHour(6).nearMinute(30).inTimezone('Europe/Istanbul').create();
  ScriptApp.newTrigger('aiAnaliz').timeBased().everyDays(1).atHour(7).inTimezone('Europe/Istanbul').create();
  ScriptApp.newTrigger('aiZenginlestir').timeBased().everyDays(1).atHour(7).nearMinute(30).inTimezone('Europe/Istanbul').create();
  ScriptApp.newTrigger('aiZenginlestir').timeBased().everyDays(1).atHour(12).inTimezone('Europe/Istanbul').create();
  ScriptApp.newTrigger('gunlukRapor').timeBased().everyDays(1).atHour(8).inTimezone('Europe/Istanbul').create();
  ScriptApp.newTrigger('aylikRapor').timeBased().onMonthDay(1).atHour(8).inTimezone('Europe/Istanbul').create();
  try { const u = ScriptApp.getService().getUrl(); if (u) PropertiesService.getScriptProperties().setProperty('PANEL_URL', u); } catch (e) {}
  return 'zamanlama kuruldu';
}

/* =====================================================================
 * 8) PANEL (Web App)
 * ===================================================================== */

function doGet() {
  return HtmlService.createTemplateFromFile('Panel').evaluate()
    .setTitle('SEO Intelligence Cloud')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

function panelVerisi(siteId, gun) {
  gun = Number(gun) || 28;
  const cache = CacheService.getScriptCache();
  const ck = 'pv_' + siteId + '_' + gun + '_' + tarih_(new Date());
  const c = cache.get(ck);
  if (c) return c;
  const site = CLOUD.siteler.filter(function (s) { return s.id === siteId; })[0];
  const su = siteUrl_(site);
  const son = sonGun_(su);
  const k = donemKarsilastir_(su, son, gun);
  const b1 = k.aralik[0];
  const kes = function (rows, n) { return rows.slice(0, n).map(function (r) { return [r.keys[0], r.clicks, r.impressions, Math.round(r.ctr * 1000) / 10, Math.round(r.position * 10) / 10]; }); };
  const sorg = boyutKarsilastir_(su, son, gun, 'query', 1000);
  const trend = q_(su, { startDate: gunEkle_(son, -Math.max(gun, 90) + 1), endDate: son, type: 'web', dimensions: ['date'], rowLimit: 1000 });
  const aiT = son >= '2026-05-18' ? q_(su, { startDate: b1 < '2026-05-18' ? '2026-05-18' : b1, endDate: son, type: 'web', scope: 'generativeAi' })[0] || { clicks: 0, impressions: 0 } : { clicks: 0, impressions: 0 };
  const veri = {
    site: site.ad, son: son, aralik: k.aralik, onceAralik: k.onceAralik, simdi: k.simdi, once: k.once, ai: aiT,
    guncel: ayar_('SON_VERI', ''),
    trend: trend.map(function (r) { return [r.keys[0], r.clicks, r.impressions, Math.round(r.position * 10) / 10]; }),
    sorgular: kes(q_(su, { startDate: b1, endDate: son, type: 'web', dimensions: ['query'], rowLimit: 100 }), 100),
    sayfalar: kes(q_(su, { startDate: b1, endDate: son, type: 'web', dimensions: ['page'], rowLimit: 100 }), 100),
    ulkeler: kes(q_(su, { startDate: b1, endDate: son, type: 'web', dimensions: ['country'], rowLimit: 60 }), 60),
    cihazlar: kes(q_(su, { startDate: b1, endDate: son, type: 'web', dimensions: ['device'] }), 5),
    kazanilan: sorg.filter(function (r) { return r.yeni && r.gos >= 5; }).sort(function (a, b) { return b.gos - a.gos; }).slice(0, 20).map(function (r) { return [r.k, r.gos, Math.round(r.poz * 10) / 10]; }),
    kaybedilen: sorg.filter(function (r) { return r.kayip && r.gos0 >= 5; }).sort(function (a, b) { return b.gos0 - a.gos0; }).slice(0, 20).map(function (r) { return [r.k, r.gos0, Math.round(r.poz0 * 10) / 10]; }),
    firsat420: sorg.filter(function (r) { return r.poz >= 4 && r.poz <= 20 && r.gos >= 10; }).sort(function (a, b) { return b.gos - a.gos; }).slice(0, 30).map(function (r) { return [r.k, r.gos, r.tik, Math.round(r.poz * 10) / 10]; }),
  };
  const s = JSON.stringify(veri);
  try { cache.put(ck, s, 6 * 3600); } catch (e) {}
  return s;
}

function panelGorevler(siteId) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('ai_gorevler');
  if (!sh || sh.getLastRow() < 2) return '[]';
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, 12).getValues().filter(function (r) { return !siteId || r[1] === siteId; });
  return JSON.stringify(v.map(function (r) { return { id: r[0], site: r[1], tarih: r[2] instanceof Date ? tarih_(r[2]) : r[2], tip: r[3], hedef: r[4], gorev: r[5], oneri: r[6], skor: r[7], dokum: r[8], olcum: r[9], durum: r[10], not: r[11] }; })
    .sort(function (a, b) { return b.skor - a.skor; }));
}

function gorevDurum(id, durum) {
  const izin = ['yeni', 'onaylandı', 'işlemde', 'yapıldı', 'reddedildi'];
  if (izin.indexOf(durum) < 0) throw new Error('geçersiz durum');
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('ai_gorevler');
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
  for (let i = 0; i < v.length; i++) if (v[i][0] === id) { sh.getRange(i + 2, 11).setValue(durum); return 'ok'; }
  throw new Error('görev bulunamadı');
}

function panelIndeks(siteAd) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('İndeks Durum');
  if (!sh || sh.getLastRow() < 2) return '[]';
  return JSON.stringify(sh.getRange(2, 1, sh.getLastRow() - 1, 7).getDisplayValues().filter(function (r) { return r[0] === siteAd; }));
}

function panelLog() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('sistem_log');
  if (!sh || sh.getLastRow() < 2) return '[]';
  const n = Math.min(60, sh.getLastRow() - 1);
  return JSON.stringify(sh.getRange(sh.getLastRow() - n + 1, 1, n, 6).getDisplayValues().reverse());
}

function panelEntegrasyonlar() {
  const p = PropertiesService.getScriptProperties();
  const ay = Utilities.formatDate(new Date(), 'Europe/Istanbul', 'yyyy-MM');
  let gsc = 'bağlı';
  try { mulkleriGetir_(); } catch (e) { gsc = 'hata: ' + e.message; }
  let ga4 = '';
  try { const m = ga4Mulkleri_(); ga4 = Object.keys(m).length ? 'bağlı · ' + Object.keys(m).map(function (k) { return k + ' ' + m[k]; }).join(', ') : 'yetki var, bu sitelere ait GA4 mülkü bulunamadı'; }
  catch (e) { ga4 = 'yetki yok: ' + e.message.slice(0, 120); }
  const kayit = function (k) { const v = p.getProperty(k); return v ? 'kayıtlı (••••' + v.slice(-4) + ')' : ''; };
  const tetikler = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  return JSON.stringify({
    gsc: gsc,
    gemini: kayit('GEMINI_KEY') || 'anahtar yok',
    geminiModel: ayar_('GEMINI_MODEL', 'gemini-flash-latest'),
    geminiToken: Number(p.getProperty('GEMINI_TOKEN_' + ay) || 0),
    indexnow: 'bağlı (anahtar dosyaları sitelerde)',
    ga4: ga4,
    psi: 'bağlı (anahtarsız kota)' + (kayit('PSI_KEY') ? ' · anahtar ' + kayit('PSI_KEY') : ''),
    github: kayit('GITHUB_TOKEN') || 'token girilmedi',
    netlify: kayit('NETLIFY_TOKEN') || 'token girilmedi',
    ads: p.getProperty('ADS_CUSTOMER_ID') ? 'müşteri ' + p.getProperty('ADS_CUSTOMER_ID') + (p.getProperty('ADS_LOGIN_CUSTOMER_ID') ? ' · yönetici ' + p.getProperty('ADS_LOGIN_CUSTOMER_ID') : '') + ' (erişim Cloud projesinde)' : 'müşteri kimliği girilmedi',
    serp: kayit('SERPER_KEY') ? 'Serper (Google sonuçları) · anahtar ' + kayit('SERPER_KEY') : kayit('DATAFORSEO_PASSWORD') ? 'DataForSEO · ' + p.getProperty('DATAFORSEO_LOGIN') : (p.getProperty('GEMINI_KEY') ? 'Gemini Google araması: ücretsiz katmanda kapalı (Gemini faturalandırması veya DataForSEO gerekir)' : 'kaynak yok'),
    eposta: ayar_('RAPOR_EPOSTA', Session.getEffectiveUser().getEmail()),
    adsCustomer: p.getProperty('ADS_CUSTOMER_ID') || '', adsLogin: p.getProperty('ADS_LOGIN_CUSTOMER_ID') || '', serpLogin: p.getProperty('DATAFORSEO_LOGIN') || '',
    tetikler: tetikler,
  });
}

/* Anahtar yalnızca yazılır; panel geri okuyamaz (son 4 hane hariç). */
function ayarKaydet(k, v) {
  const izin = ['GEMINI_KEY', 'GEMINI_MODEL', 'RAPOR_EPOSTA', 'PANEL_URL', 'PSI_KEY', 'GITHUB_TOKEN', 'NETLIFY_TOKEN', 'ADS_DEV_TOKEN', 'ADS_CUSTOMER_ID', 'ADS_LOGIN_CUSTOMER_ID', 'DATAFORSEO_LOGIN', 'DATAFORSEO_PASSWORD', 'SERPER_KEY'];
  if (izin.indexOf(k) < 0) throw new Error('izin verilmeyen ayar');
  const p = PropertiesService.getScriptProperties();
  if (v === '' || v === null) p.deleteProperty(k); else p.setProperty(k, String(v).trim());
  return 'kaydedildi';
}

function manuelCalistir(is) {
  const izin = { veriTopla: veriTopla, aiAnaliz: aiAnaliz, aiZenginlestir: aiZenginlestir, gunlukRapor: gunlukRapor, gunlukIndeks: gunlukIndeks, psiKontrol: psiKontrol, ga4Topla: ga4Topla, githubAktar: githubAktar, rakipAnaliz: rakipAnaliz, siteKontrol: siteKontrol, ekKurulum: ekKurulum };
  if (!izin[is]) throw new Error('bilinmeyen iş');
  CacheService.getScriptCache().removeAll(CLOUD.siteler.map(function (s) { return [7, 28, 90, 180, 365].map(function (g) { return 'pv_' + s.id + '_' + g + '_' + tarih_(new Date()); }); }).reduce(function (a, b) { return a.concat(b); }, []));
  return String(izin[is]() || 'tamam');
}
