/**
 * AI GÖRÜNÜRLÜK RAPORU — DentistGuideTurkey + Modunera
 * Google Search Console API (scope: generativeAi) → Google Sheets + haftalık e-posta
 *
 * Kurulum: KURULUM.md dosyasına bak.
 */

const AYAR = {
  siteler: [
    { ad: 'DentistGuideTurkey', kisa: 'DGT', alan: 'dentistguideturkey.com' },
    { ad: 'Modunera', kisa: 'MOD', alan: 'modunera.com' },
  ],
  gun: 28,          // kaç günlük dönem
  gecikme: 3,       // Search Console verisi ~3 gün geriden gelir
  sayfaLimiti: 50,
  ulkeLimiti: 20,
};

/* ---------------- MENÜ ---------------- */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('AI Rapor')
    .addItem('Raporu şimdi çalıştır', 'raporuCalistir')
    .addItem('Haftalık otomatik raporu aç', 'haftalikTetikKur')
    .addItem('Search Console mülklerimi listele', 'mulkleriListele')
    .addToUi();
}

/* ---------------- ANA AKIŞ ---------------- */

function raporuCalistir() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const donem = donemHesapla_(AYAR.gun, AYAR.gecikme);
  const oncekiDonem = donemHesapla_(AYAR.gun, AYAR.gecikme + AYAR.gun);
  const mulkler = mulkleriGetir_();

  const ozetSatirlari = [];
  const epostaBloklari = [];

  AYAR.siteler.forEach(function (site) {
    const siteUrl = mulkBul_(mulkler, site.alan);
    if (!siteUrl) {
      ozetSatirlari.push([site.ad, 'Search Console\'da bulunamadı', '', '', '', '', '', '', '']);
      epostaBloklari.push('<p><b>' + site.ad + ':</b> Search Console mülkü bulunamadı.</p>');
      return;
    }

    // 1) Toplamlar
    const ai = toplam_(siteUrl, donem, 'web', true);
    const aiOnceki = toplam_(siteUrl, oncekiDonem, 'web', true);
    const tumArama = toplam_(siteUrl, donem, 'web', false);
    const aiDiscover = toplamGuvenli_(siteUrl, donem, 'discover', true);

    const aiPayi = tumArama.impressions ? ai.impressions / tumArama.impressions : 0;
    const degisim = aiOnceki.impressions ? (ai.impressions - aiOnceki.impressions) / aiOnceki.impressions : '';

    ozetSatirlari.push([
      site.ad,
      donem.baslangic + ' → ' + donem.bitis,
      ai.impressions,
      ai.clicks,
      ai.ctr,
      degisim,
      tumArama.impressions,
      aiPayi,
      aiDiscover.impressions,
    ]);

    // 2) Sayfalar
    const sayfalar = sorgu_(siteUrl, {
      startDate: donem.baslangic, endDate: donem.bitis, type: 'web',
      scope: 'generativeAi', dimensions: ['page'], rowLimit: AYAR.sayfaLimiti,
    });
    tabloYaz_(ss, site.kisa + ' - Sayfalar',
      ['Sayfa', 'AI gösterim', 'AI tıklama', 'CTR'],
      sayfalar.map(function (r) { return [r.keys[0], r.impressions, r.clicks, r.ctr]; }));

    // 3) Ülkeler
    const ulkeler = sorgu_(siteUrl, {
      startDate: donem.baslangic, endDate: donem.bitis, type: 'web',
      scope: 'generativeAi', dimensions: ['country'], rowLimit: AYAR.ulkeLimiti,
    });
    tabloYaz_(ss, site.kisa + ' - Ülkeler',
      ['Ülke (ISO-3)', 'AI gösterim', 'AI tıklama', 'CTR'],
      ulkeler.map(function (r) { return [r.keys[0].toUpperCase(), r.impressions, r.clicks, r.ctr]; }));

    // 4) Cihazlar
    const cihazlar = sorgu_(siteUrl, {
      startDate: donem.baslangic, endDate: donem.bitis, type: 'web',
      scope: 'generativeAi', dimensions: ['device'],
    });
    tabloYaz_(ss, site.kisa + ' - Cihazlar',
      ['Cihaz', 'AI gösterim', 'AI tıklama', 'CTR'],
      cihazlar.map(function (r) { return [r.keys[0], r.impressions, r.clicks, r.ctr]; }));

    // 5) Günlük trend (AI vs tüm arama)
    const gunlukAi = sorgu_(siteUrl, {
      startDate: donem.baslangic, endDate: donem.bitis, type: 'web',
      scope: 'generativeAi', dimensions: ['date'],
    });
    const gunlukTum = sorgu_(siteUrl, {
      startDate: donem.baslangic, endDate: donem.bitis, type: 'web',
      dimensions: ['date'],
    });
    const tumHarita = {};
    gunlukTum.forEach(function (r) { tumHarita[r.keys[0]] = r; });
    tabloYaz_(ss, site.kisa + ' - Günlük',
      ['Tarih', 'AI gösterim', 'AI tıklama', 'Tüm arama gösterim', 'AI payı'],
      gunlukAi.map(function (r) {
        const t = tumHarita[r.keys[0]];
        const tumG = t ? t.impressions : 0;
        return [r.keys[0], r.impressions, r.clicks, tumG, tumG ? r.impressions / tumG : 0];
      }));

    epostaBloklari.push(epostaBlogu_(site.ad, ai, degisim, aiPayi, sayfalar, ulkeler));
  });

  tabloYaz_(ss, 'Özet',
    ['Site', 'Dönem', 'AI gösterim', 'AI tıklama', 'AI CTR', 'Önceki döneme göre',
     'Tüm arama gösterim', 'AI payı', 'Discover AI gösterim'],
    ozetSatirlari);
  ss.setActiveSheet(ss.getSheetByName('Özet'));

  epostaGonder_(donem, epostaBloklari, ss.getUrl());
}

/* ---------------- SEARCH CONSOLE API ---------------- */

function gsc_(yol, govde) {
  const secenek = {
    method: govde ? 'post' : 'get',
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true,
  };
  if (govde) {
    secenek.contentType = 'application/json';
    secenek.payload = JSON.stringify(govde);
  }
  const yanit = UrlFetchApp.fetch('https://searchconsole.googleapis.com/webmasters/v3/' + yol, secenek);
  const kod = yanit.getResponseCode();
  if (kod >= 300) throw new Error('Search Console API hatası ' + kod + ': ' + yanit.getContentText());
  return JSON.parse(yanit.getContentText());
}

function mulkleriGetir_() {
  return (gsc_('sites').siteEntry || []).filter(function (s) {
    return s.permissionLevel !== 'siteUnverifiedUser';
  });
}

// Önce domain mülkü (sc-domain:), yoksa URL-prefix mülkü seçilir.
function mulkBul_(mulkler, alan) {
  const domain = mulkler.find(function (m) { return m.siteUrl === 'sc-domain:' + alan; });
  if (domain) return domain.siteUrl;
  const prefix = mulkler.find(function (m) {
    return /^https?:\/\//.test(m.siteUrl) && m.siteUrl.indexOf(alan) !== -1;
  });
  return prefix ? prefix.siteUrl : null;
}

function sorgu_(siteUrl, govde) {
  const sonuc = gsc_('sites/' + encodeURIComponent(siteUrl) + '/searchAnalytics/query', govde);
  return sonuc.rows || []; // AI gösterimi yoksa satır dönmez
}

function toplam_(siteUrl, donem, tip, aiMi) {
  const govde = { startDate: donem.baslangic, endDate: donem.bitis, type: tip };
  if (aiMi) govde.scope = 'generativeAi';
  const satirlar = sorgu_(siteUrl, govde);
  return satirlar[0] || { clicks: 0, impressions: 0, ctr: 0 };
}

function toplamGuvenli_(siteUrl, donem, tip, aiMi) {
  try { return toplam_(siteUrl, donem, tip, aiMi); }
  catch (e) { return { clicks: 0, impressions: 0, ctr: 0 }; }
}

function mulkleriListele() {
  const liste = mulkleriGetir_().map(function (m) { return m.siteUrl + '  (' + m.permissionLevel + ')'; });
  SpreadsheetApp.getUi().alert('Search Console mülklerin:\n\n' + (liste.join('\n') || 'Hiç mülk yok.'));
}

/* ---------------- YARDIMCILAR ---------------- */

function donemHesapla_(gun, geriGun) {
  const tz = Session.getScriptTimeZone();
  const bitis = new Date();
  bitis.setDate(bitis.getDate() - geriGun);
  const baslangic = new Date(bitis);
  baslangic.setDate(baslangic.getDate() - gun + 1);
  return {
    baslangic: Utilities.formatDate(baslangic, tz, 'yyyy-MM-dd'),
    bitis: Utilities.formatDate(bitis, tz, 'yyyy-MM-dd'),
  };
}

function tabloYaz_(ss, ad, basliklar, satirlar) {
  const sh = ss.getSheetByName(ad) || ss.insertSheet(ad);
  sh.clear();
  sh.getRange(1, 1, 1, basliklar.length).setValues([basliklar])
    .setFontWeight('bold').setBackground('#0F1A2E').setFontColor('#FFFFFF');
  if (satirlar.length) {
    sh.getRange(2, 1, satirlar.length, basliklar.length).setValues(satirlar);
    basliklar.forEach(function (b, i) {
      const r = sh.getRange(2, i + 1, satirlar.length, 1);
      if (/CTR|payı|Önceki/.test(b)) r.setNumberFormat('0.0%');
      else if (/gösterim|tıklama/i.test(b)) r.setNumberFormat('#,##0');
    });
  } else {
    sh.getRange(2, 1).setValue('Bu dönemde AI verisi yok.');
  }
  sh.setFrozenRows(1);
  sh.autoResizeColumns(1, basliklar.length);
}

function yuzde_(x) {
  return x === '' ? '—' : (x * 100).toFixed(1) + '%';
}

function epostaBlogu_(ad, ai, degisim, pay, sayfalar, ulkeler) {
  const ok = degisim === '' ? '' : (degisim >= 0 ? ' ▲ ' : ' ▼ ') + yuzde_(Math.abs(degisim));
  const ilkSayfalar = sayfalar.slice(0, 5).map(function (r) {
    return '<li>' + r.keys[0].replace(/^https?:\/\/[^/]+/, '') + ' — ' + r.impressions + ' gösterim, ' + r.clicks + ' tık</li>';
  }).join('');
  const ilkUlkeler = ulkeler.slice(0, 5).map(function (r) {
    return r.keys[0].toUpperCase() + ' (' + r.impressions + ')';
  }).join(', ');
  return '<h3 style="margin:18px 0 6px">' + ad + '</h3>' +
    '<p style="margin:0">AI gösterim: <b>' + ai.impressions + '</b>' + ok +
    ' · AI tıklama: <b>' + ai.clicks + '</b> · CTR: ' + yuzde_(ai.ctr) +
    ' · Aramadaki AI payı: ' + yuzde_(pay) + '</p>' +
    (ilkSayfalar ? '<p style="margin:8px 0 2px">En çok görünen sayfalar:</p><ul style="margin:0">' + ilkSayfalar + '</ul>' : '') +
    (ilkUlkeler ? '<p style="margin:8px 0 0">Ülkeler: ' + ilkUlkeler + '</p>' : '');
}

function epostaGonder_(donem, bloklar, url) {
  const alici = Session.getEffectiveUser().getEmail();
  if (!alici) return;
  MailApp.sendEmail({
    to: alici,
    subject: 'AI Görünürlük Raporu · ' + donem.baslangic + ' → ' + donem.bitis,
    htmlBody: '<div style="font-family:Arial,sans-serif;color:#0F1A2E">' +
      '<p>Google AI Overviews + AI Mode performansı (son ' + AYAR.gun + ' gün):</p>' +
      bloklar.join('') +
      '<p style="margin-top:18px"><a href="' + url + '">Tablonun tamamını aç</a></p></div>',
  });
}

/* ---------------- OTOMATİK ÇALIŞMA ---------------- */

function haftalikTetikKur() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'raporuCalistir') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('raporuCalistir')
    .timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(9).create();
  SpreadsheetApp.getUi().alert('Tamam. Rapor her pazartesi 09:00 civarı çalışıp e-postana gelecek.');
}
