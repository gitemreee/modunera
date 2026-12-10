/* ---------------- GÜNLÜK İNDEKS (PC GEREKMEZ) ----------------
 * Her gün Google sunucularında çalışır:
 * 1) Site haritasındaki sayfaların Google'daki durumunu URL Inspection API ile kontrol eder.
 * 2) Her siteden 5 sayfa seçer: önce Google'da olmayanlar, sonra en uzun süredir taranmayanlar.
 * 3) Bu 20+20 sayfayı IndexNow'a gönderir (Bing, Yandex; Bing üzerinden ChatGPT ve Copilot).
 * 4) Sonucu "İndeks Durum" ve "İndeks Günlük" sekmelerine yazar.
 * Google'ın "Dizine eklenmesini iste" düğmesinin API'si yoktur; Google tarafı site haritası
 * ve lastmod ile yürür, bu iş Google'daki durumu takip eder.
 */

const INDEKS = {
  gunluk: 20,             // site başına günlük IndexNow gönderimi (Bing/Yandex; ChatGPT ve Copilot Bing'den beslenir)
  kontrolLimiti: 40,      // site başına günlük URL Inspection kontrolü (kota 2000/gün)
  tekrarKontrolGun: 10,   // bir URL en erken kaç gün sonra tekrar kontrol edilir
  tekrarGonderGun: 14,    // bir URL en erken kaç gün sonra tekrar gönderilir
  siteler: [
    { ad: 'Modunera', alan: 'modunera.com', sitemap: 'https://modunera.com/sitemap.xml', key: 'be0c39ed85ccce8a829cd586e117662b' },
    { ad: 'DentistGuideTurkey', alan: 'dentistguideturkey.com', sitemap: 'https://dentistguideturkey.com/sitemap.xml', key: '20a0b09b08a40c21f46b84552852412c' },
  ],
};

function gunlukIndeks() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const durumSh = ss.getSheetByName('İndeks Durum') || ss.insertSheet('İndeks Durum');
  const logSh = ss.getSheetByName('İndeks Günlük') || ss.insertSheet('İndeks Günlük');
  if (logSh.getLastRow() === 0) logSh.appendRow(['Tarih', 'Site', 'URL', 'Google durumu', 'Son Google taraması', 'IndexNow']);

  const durum = durumOku_(durumSh);
  const mulkler = mulkleriGetir_();
  const simdi = new Date();
  const gun = 24 * 3600 * 1000;

  INDEKS.siteler.forEach(function (site) {
    const siteUrl = mulkBul_(mulkler, site.alan);
    const urls = sitemapUrlleri_(site.sitemap);
    if (!urls.length) return;

    // 1) Kontrol: hiç bakılmamış ya da en eski bakılanlar önce
    const kontrolSirasi = urls.slice().sort(function (a, b) {
      return ((durum[a] || {}).kontrol || 0) - ((durum[b] || {}).kontrol || 0);
    }).filter(function (u) {
      const d = durum[u];
      return !d || !d.kontrol || (simdi - d.kontrol) > INDEKS.tekrarKontrolGun * gun;
    }).slice(0, siteUrl ? INDEKS.kontrolLimiti : 0);

    kontrolSirasi.forEach(function (u) {
      const sonuc = incele_(siteUrl, u);
      durum[u] = Object.assign(durum[u] || {}, { site: site.ad, url: u, kontrol: simdi.getTime() }, sonuc);
    });

    // 2) Seçim: Google'da olmayanlar önce, sonra en eski taranan; yakında gönderilmiş olanlar hariç
    const adaylar = urls.filter(function (u) {
      const d = durum[u] || {};
      return !d.gonderildi || (simdi - d.gonderildi) > INDEKS.tekrarGonderGun * gun;
    }).sort(function (a, b) {
      const da = durum[a] || {}, db = durum[b] || {};
      const ia = da.indeksli ? 1 : 0, ib = db.indeksli ? 1 : 0;
      if (ia !== ib) return ia - ib;
      return (da.taramaMs || 0) - (db.taramaMs || 0);
    }).slice(0, INDEKS.gunluk);

    // 3) IndexNow
    let indexNow = 'gönderilmedi';
    if (adaylar.length) {
      const host = site.alan;
      const yanit = UrlFetchApp.fetch('https://api.indexnow.org/indexnow', {
        method: 'post', contentType: 'application/json; charset=utf-8', muteHttpExceptions: true,
        payload: JSON.stringify({ host: host, key: site.key, keyLocation: 'https://' + host + '/' + site.key + '.txt', urlList: adaylar }),
      });
      indexNow = 'HTTP ' + yanit.getResponseCode();
      const ok = yanit.getResponseCode() < 300;
      adaylar.forEach(function (u) {
        if (ok) durum[u] = Object.assign(durum[u] || { site: site.ad, url: u }, { gonderildi: simdi.getTime() });
        const d = durum[u] || {};
        logSh.appendRow([simdi, site.ad, u, d.durum || 'kontrol edilmedi', d.tarama || '', indexNow]);
      });
    }
  });

  durumYaz_(durumSh, durum);
}

function sitemapUrlleri_(adres) {
  const xml = UrlFetchApp.fetch(adres, { muteHttpExceptions: true }).getContentText();
  const loclar = (xml.match(/<loc>[^<]+<\/loc>/g) || []).map(function (s) { return s.slice(5, -6).trim(); });
  if (/<sitemapindex/i.test(xml)) {
    let hepsi = [];
    loclar.filter(function (u) { return !/image-sitemap/.test(u); }).forEach(function (alt) { hepsi = hepsi.concat(sitemapUrlleri_(alt)); });
    return Array.from(new Set(hepsi));
  }
  return Array.from(new Set(loclar));
}

function incele_(siteUrl, url) {
  try {
    const yanit = UrlFetchApp.fetch('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      payload: JSON.stringify({ inspectionUrl: url, siteUrl: siteUrl, languageCode: 'tr-TR' }),
    });
    if (yanit.getResponseCode() >= 300) return { durum: 'hata ' + yanit.getResponseCode() };
    const r = (JSON.parse(yanit.getContentText()).inspectionResult || {}).indexStatusResult || {};
    const tarama = r.lastCrawlTime || '';
    return {
      durum: r.coverageState || r.verdict || '',
      indeksli: r.verdict === 'PASS',
      tarama: tarama ? tarama.slice(0, 10) : '',
      taramaMs: tarama ? new Date(tarama).getTime() : 0,
    };
  } catch (e) {
    return { durum: 'hata' };
  }
}

function durumOku_(sh) {
  const d = {};
  if (sh.getLastRow() < 2) return d;
  sh.getRange(2, 1, sh.getLastRow() - 1, 8).getValues().forEach(function (r) {
    if (!r[1]) return;
    d[r[1]] = { site: r[0], url: r[1], durum: r[2], indeksli: r[3] === 'evet', tarama: r[4] ? String(r[4]).slice(0, 10) : '',
      taramaMs: r[4] ? new Date(r[4]).getTime() || 0 : 0, kontrol: r[5] ? new Date(r[5]).getTime() : 0, gonderildi: r[6] ? new Date(r[6]).getTime() : 0 };
  });
  return d;
}

function durumYaz_(sh, d) {
  const rows = Object.keys(d).map(function (u) {
    const x = d[u];
    return [x.site || '', u, x.durum || '', x.indeksli ? 'evet' : 'hayır', x.tarama || '',
      x.kontrol ? new Date(x.kontrol) : '', x.gonderildi ? new Date(x.gonderildi) : '', ''];
  }).sort(function (a, b) { return (a[0] + a[1]) < (b[0] + b[1]) ? -1 : 1; });
  sh.clear();
  sh.getRange(1, 1, 1, 8).setValues([['Site', 'URL', 'Google durumu', 'Google\'da mı', 'Son Google taraması', 'Son kontrol', 'Son IndexNow', '']])
    .setFontWeight('bold').setBackground('#0F1A2E').setFontColor('#FFFFFF');
  if (rows.length) sh.getRange(2, 1, rows.length, 8).setValues(rows);
  sh.setFrozenRows(1);
}

function gunlukIndeksTetikKur() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'gunlukIndeks') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('gunlukIndeks').timeBased().everyDays(1).atHour(7).create();
}
