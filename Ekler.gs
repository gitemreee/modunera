/* =====================================================================
 * SEO INTELLIGENCE CLOUD — ek modüller
 *   psiKontrol()     PageSpeed Insights (mobil): önemli sayfaların hız ve SEO puanı
 *   ga4Topla()       Google Analytics 4: kanal bazında oturum, etkileşim, dönüşüm (key event)
 *   githubAktar()    Onaylanan AI görevlerini GitHub issue olarak açar (GITHUB_TOKEN gerekir)
 *   netlifyDurum()   Son yayınlar (NETLIFY_TOKEN gerekir)
 *   adsOzet()        Google Ads kampanya özeti (ADS_CUSTOMER_ID + Cloud projesinde Google Ads API erişimi)
 * Anahtarlar Script Properties içinde; panelden yazılır, geri okunmaz.
 * ===================================================================== */

const EK = {
  github: { MOD: 'gitemreee/modunera', DGT: 'gitemreee/dentistguideturkey' },
  netlify: { MOD: '7025cac3-ef48-4e93-a30e-a34e32aa9183', DGT: 'f99cd0c4-51a3-47eb-b9cd-c121257cacdc' },
  psiSayfa: 6,
  // Rakip SERP: pazar başına konum/dil (DataForSEO kodları). MOD ana pazar Almanya, DGT İngiltere.
  serp: { MOD: { loc: 2276, dil: 'de' }, DGT: { loc: 2826, dil: 'en' } },
  rakipSorgu: 12,
  // Hedef pazarlar (Search Console ISO-3 ülke kodu → o pazardan haftalık kaç sorgu Google'da aranır).
  // Modunera: Almanya ana pazar; DGT: İngiltere, ABD, İsveç. Haftada 29 Serper kredisi (ücretsiz 2.500).
  pazarlar: {
    MOD: { deu: 5, aut: 2, che: 2, nld: 2, gbr: 2, fra: 2, dnk: 2, lux: 1 },
    DGT: { gbr: 4, usa: 4, swe: 3 },
  },
};

function siteById_(id) { return CLOUD.siteler.filter(function (s) { return s.id === id; })[0]; }

/* ---------------- PageSpeed Insights ---------------- */

function psiKontrol() { return calistir_('psiKontrol', psiKontrol_); }

function psiKontrol_() {
  const sh = sayfa_('db_psi', ['Site', 'Tarih', 'URL', 'Performans', 'SEO', 'LCP (ms, lab)', 'CLS (lab)', 'TBT (ms, lab)', 'LCP p75 (ms, saha)', 'INP p75 (ms, saha)', 'CLS p75 (saha)', 'Saha değerlendirmesi']);
  const bugun = tarih_(new Date());
  const anahtar = ayar_('PSI_KEY', '');
  const ozet = [];
  CLOUD.siteler.forEach(function (site) {
    const su = siteUrl_(site), son = sonGun_(su);
    const sayfalar = q_(su, { startDate: gunEkle_(son, -27), endDate: son, type: 'web', dimensions: ['page'], rowLimit: 20 })
      .map(function (r) { return r.keys[0]; }).filter(function (u) { return u.indexOf('#') < 0; });
    const ana = 'https://' + site.alan + '/';
    const liste = [ana].concat(sayfalar.filter(function (u) { return u !== ana; })).slice(0, EK.psiSayfa);
    API_SAYAC += liste.length;
    // Anahtar yoksa istek OAuth ile projeye (ai-gorunurluk-raporu) yazılır; olmazsa anonim kotaya düşer.
    const istek = function (u, oauth) {
      const o = { url: 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed?strategy=mobile&category=performance&category=seo&url=' + encodeURIComponent(u) + (anahtar ? '&key=' + encodeURIComponent(anahtar) : ''), muteHttpExceptions: true };
      if (oauth && !anahtar) o.headers = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
      return o;
    };
    const yanitlar = UrlFetchApp.fetchAll(liste.map(function (u) { return istek(u, true); }));
    yanitlar.forEach(function (y, i) { if (y.getResponseCode() === 401 || y.getResponseCode() === 403) yanitlar[i] = UrlFetchApp.fetch(istek(liste[i], false).url, { muteHttpExceptions: true }); });
    const satirlar = [];
    let hata = 0;
    let ilkHata = '';
    yanitlar.forEach(function (y, i) {
      if (y.getResponseCode() >= 300) { hata++; if (!ilkHata) { try { ilkHata = y.getResponseCode() + ' ' + JSON.parse(y.getContentText()).error.message.slice(0, 120); } catch (e) { ilkHata = 'HTTP ' + y.getResponseCode(); } } return; }
      const j = JSON.parse(y.getContentText());
      const lh = j.lighthouseResult || {}, c = lh.categories || {}, a = lh.audits || {};
      const le = (j.loadingExperience || {}).metrics || {};
      const p = function (k) { return le[k] ? le[k].percentile : ''; };
      satirlar.push([site.id, bugun, liste[i],
        c.performance ? Math.round(c.performance.score * 100) : '', c.seo ? Math.round(c.seo.score * 100) : '',
        a['largest-contentful-paint'] ? Math.round(a['largest-contentful-paint'].numericValue) : '',
        a['cumulative-layout-shift'] ? Math.round(a['cumulative-layout-shift'].numericValue * 1000) / 1000 : '',
        a['total-blocking-time'] ? Math.round(a['total-blocking-time'].numericValue) : '',
        p('LARGEST_CONTENTFUL_PAINT_MS'), p('INTERACTION_TO_NEXT_PAINT'), le.CUMULATIVE_LAYOUT_SHIFT_SCORE ? le.CUMULATIVE_LAYOUT_SHIFT_SCORE.percentile / 100 : '',
        (j.loadingExperience || {}).overall_category || 'saha verisi yok']);
    });
    yerineYaz_(sh, site.id, function (t) { return t === bugun; }, satirlar);
    ozet.push(site.id + ': ' + satirlar.length + ' sayfa' + (hata ? ', ' + hata + ' hata (' + ilkHata + ')' : ''));
  });
  return ozet.join(' | ');
}

function panelPsi(siteId) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('db_psi');
  if (!sh || sh.getLastRow() < 2) return '[]';
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, 12).getDisplayValues().filter(function (r) { return r[0] === siteId; });
  const son = v.reduce(function (m, r) { return r[1] > m ? r[1] : m; }, '');
  return JSON.stringify(v.filter(function (r) { return r[1] === son; }));
}

/* ---------------- Google Analytics 4 ---------------- */

function ga4Mulkleri_() {
  const p = PropertiesService.getScriptProperties();
  const sonuc = {};
  CLOUD.siteler.forEach(function (s) { const v = p.getProperty('GA4_' + s.id); if (v) sonuc[s.id] = v; });
  if (Object.keys(sonuc).length === CLOUD.siteler.length) return sonuc;
  const h = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  API_SAYAC++;
  const ozet = JSON.parse(UrlFetchApp.fetch('https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200', { headers: h, muteHttpExceptions: true }).getContentText());
  (ozet.accountSummaries || []).forEach(function (acc) {
    (acc.propertySummaries || []).forEach(function (ps) {
      API_SAYAC++;
      const ds = JSON.parse(UrlFetchApp.fetch('https://analyticsadmin.googleapis.com/v1beta/' + ps.property + '/dataStreams', { headers: h, muteHttpExceptions: true }).getContentText());
      (ds.dataStreams || []).forEach(function (d) {
        const uri = ((d.webStreamData || {}).defaultUri || '').toLowerCase();
        CLOUD.siteler.forEach(function (s) {
          if (!sonuc[s.id] && uri.indexOf(s.alan) >= 0) { sonuc[s.id] = ps.property; p.setProperty('GA4_' + s.id, ps.property); }
        });
      });
    });
  });
  return sonuc;
}

function ga4Rapor_(prop, govde) {
  API_SAYAC++;
  const r = UrlFetchApp.fetch('https://analyticsdata.googleapis.com/v1beta/' + prop + ':runReport', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, payload: JSON.stringify(govde),
  });
  if (r.getResponseCode() >= 300) throw new Error('GA4 ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200));
  const j = JSON.parse(r.getContentText());
  return (j.rows || []).map(function (row) {
    return (row.dimensionValues || []).map(function (d) { return d.value; }).concat((row.metricValues || []).map(function (m) { return Number(m.value); }));
  });
}

function ga4Topla() { return calistir_('ga4Topla', ga4Topla_); }

function ga4Topla_() {
  const m = ga4Mulkleri_();
  const sh = sayfa_('db_ga4', ['Site', 'Tarih', 'Kanal', 'Oturum', 'Etkileşimli oturum', 'Dönüşüm (key event)']);
  const ozet = [];
  CLOUD.siteler.forEach(function (s) {
    if (!m[s.id]) { ozet.push(s.id + ': GA4 mülkü bulunamadı'); return; }
    const rows = ga4Rapor_(m[s.id], { dateRanges: [{ startDate: '7daysAgo', endDate: 'yesterday' }], dimensions: [{ name: 'date' }, { name: 'sessionDefaultChannelGroup' }],
      metrics: [{ name: 'sessions' }, { name: 'engagedSessions' }, { name: 'keyEvents' }], limit: 1000 });
    const veri = rows.map(function (r) { return [s.id, r[0].slice(0, 4) + '-' + r[0].slice(4, 6) + '-' + r[0].slice(6), r[1], r[2], r[3], r[4]]; });
    const tarihler = {}; veri.forEach(function (r) { tarihler[r[1]] = 1; });
    yerineYaz_(sh, s.id, function (t) { return !!tarihler[t]; }, veri);
    ozet.push(s.id + ': ' + veri.length + ' satır');
  });
  return ozet.join(' | ');
}

function panelGa4(siteId, gun) {
  gun = Number(gun) || 28;
  const m = ga4Mulkleri_();
  if (!m[siteId]) return JSON.stringify({ yok: 'Bu site için GA4 mülkü bulunamadı (Analytics hesabında yoksa veya yetki verilmediyse).' });
  const dr = [{ startDate: gun + 'daysAgo', endDate: 'yesterday', name: 'simdi' }, { startDate: (2 * gun) + 'daysAgo', endDate: (gun + 1) + 'daysAgo', name: 'once' }];
  const kanal = ga4Rapor_(m[siteId], { dateRanges: dr, dimensions: [{ name: 'sessionDefaultChannelGroup' }], metrics: [{ name: 'sessions' }, { name: 'engagedSessions' }, { name: 'keyEvents' }] });
  const olay = ga4Rapor_(m[siteId], { dateRanges: [dr[0]], dimensions: [{ name: 'eventName' }], metrics: [{ name: 'eventCount' }, { name: 'keyEvents' }], limit: 25,
    orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }] });
  const organik = ga4Rapor_(m[siteId], { dateRanges: [dr[0]], dimensions: [{ name: 'landingPagePlusQueryString' }], metrics: [{ name: 'sessions' }, { name: 'keyEvents' }], limit: 15,
    dimensionFilter: { filter: { fieldName: 'sessionDefaultChannelGroup', stringFilter: { value: 'Organic Search' } } }, orderBys: [{ metric: { metricName: 'sessions' }, desc: true }] });
  return JSON.stringify({ mulk: m[siteId], kanal: kanal, olay: olay, organik: organik });
}

/* ---------------- GitHub görev ajanı ---------------- */

// Token yoksa kayda yazmadan döner: saatlik tetik sistem_log'u doldurmasın.
function githubAktar() { return ayar_('GITHUB_TOKEN', '') ? calistir_('githubAktar', githubAktar_) : 'GITHUB_TOKEN yok'; }

/* OTOMATİK ONAY (site sahibi kararı 2026-12-10: "ben hiçbir şeye karışmayacağım").
   Yalnızca Gemini önerisi gelmiş, skoru yüksek ve düşük riskli tipteki görevler kendiliğinden onaylanır.
   Günde site başına sınırlı sayıda: bulut ajanı her birini tek PR olarak uygular ve testler geçerse birleştirir.
   'Ülke fırsatı' ve 'Yeni görünürlük' otomatik onaylanmaz: genelde YENİ sayfa ister, bu da ölçekli içerik riskidir
   (DGT 2026-08 spam güncellemesinde tam bundan düştü). Fiyat ve tıbbi içerik kuralı ajan talimatında. */
const OTO = {
  minSkor: 60,
  gunluk: 2,
  tipler: { MOD: ['Düşük CTR', 'Trafik kaybı', 'Sıralama 4-20', 'Yamyamlık'], DGT: ['Düşük CTR', 'Trafik kaybı', 'Sıralama 4-20', 'Yamyamlık'] },
};

/* 2026-12-11: aynı sayfa için her gün yeni görev satırı oluşuyor; tekrar onaylanınca aynı başlıklı ikinci
   issue açılıyordu (#14→#20, #15→#21, #13→#22). Aynı Site+Tip+Hedef işlemdeyse ya da son 30 günde
   yapıldıysa yeni satır onaylanmaz, "reddedildi" + "Tekrar" notuyla kapanır. */
const TEKRAR_GUN = 30;
function gorevAnahtar_(r) { return [r[1], r[3], String(r[4]).replace(/^https?:\/\/[^/]+/, '')].join('|'); }
function aktifGorevler_(v) {
  const sinir = Date.now() - TEKRAR_GUN * 86400000;
  const m = {};
  v.forEach(function (r) {
    const d = r[10];
    const t = r[2] instanceof Date ? r[2].getTime() : Date.parse(r[2]);
    if (d === 'onaylandı' || d === 'işlemde' || (d === 'yapıldı' && (!t || t >= sinir))) m[gorevAnahtar_(r)] = d;
  });
  return m;
}

function otoOnay_(sh, v) {
  const bugun = tarih_(new Date());
  const p = PropertiesService.getScriptProperties();
  const sayac = {};
  Object.keys(OTO.tipler).forEach(function (site) { sayac[site] = Number(p.getProperty('OTO_' + site + '_' + bugun) || 0); });
  const aktif = aktifGorevler_(v);
  v.forEach(function (r, i) {
    const k = gorevAnahtar_(r);
    if (r[10] !== 'yeni' || !aktif[k]) return;
    r[10] = 'reddedildi'; r[11] = 'Tekrar: aynı hedef ' + aktif[k] + ' (' + bugun + ')';
    sh.getRange(i + 2, 11, 1, 2).setValues([[r[10], r[11]]]);
  });
  const adaylar = v.map(function (r, i) { return { r: r, i: i }; }).filter(function (x) {
    const r = x.r;
    return r[10] === 'yeni' && r[12] && r[7] >= OTO.minSkor && (OTO.tipler[r[1]] || []).indexOf(r[3]) >= 0;
  }).sort(function (a, b) { return b.r[7] - a.r[7]; });
  let n = 0;
  adaylar.forEach(function (x) {
    const site = x.r[1];
    const k = gorevAnahtar_(x.r);
    if (aktif[k]) return;
    aktif[k] = 'onaylandı';
    if ((sayac[site] || 0) >= OTO.gunluk) return;
    sayac[site] = (sayac[site] || 0) + 1;
    p.setProperty('OTO_' + site + '_' + bugun, String(sayac[site]));
    x.r[10] = 'onaylandı'; x.r[11] = 'Otomatik onay ' + bugun;
    sh.getRange(x.i + 2, 11, 1, 2).setValues([[x.r[10], x.r[11]]]);
    n++;
  });
  return n;
}

/* GitHub'da kapanan issue'ları tabloya geri yazar: tamamlandı → 'yapıldı', planlanmadı → 'reddedildi'. */
function githubSenkron_(sh, v, token) {
  let n = 0;
  v.forEach(function (r, i) {
    const m = String(r[11]).match(/^GitHub: https:\/\/github\.com\/([^/]+\/[^/]+)\/issues\/(\d+)/);
    if (r[10] !== 'işlemde' || !m) return;
    API_SAYAC++;
    const y = UrlFetchApp.fetch('https://api.github.com/repos/' + m[1] + '/issues/' + m[2], {
      muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' } });
    if (y.getResponseCode() >= 300) return;
    const j = JSON.parse(y.getContentText());
    if (j.state !== 'closed') return;
    const durum = j.state_reason === 'not_planned' ? 'reddedildi' : 'yapıldı';
    sh.getRange(i + 2, 11).setValue(durum);
    n++;
  });
  return n;
}

/* Onaylanan görevleri ilgili depoda issue olarak açar. Kod değişikliği yapmaz:
   üretim sitesine doğrudan değişiklik yok, uygulama ayrı dalda + yönetici onayıyla. */
function githubAktar_() {
  const token = ayar_('GITHUB_TOKEN', '');
  if (!token) return 'GITHUB_TOKEN yok';
  const sh = gorevSayfasi_();
  if (sh.getLastRow() < 2) return 'görev yok';
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, 13).getValues();
  const kapanan = githubSenkron_(sh, v, token);
  const oto = otoOnay_(sh, v);
  let acilan = 0, baglanan = 0;
  const mevcut = {};
  v.forEach(function (r, i) {
    // Yalnızca başarı notu ("GitHub: https://github.com/...") atlatır; hata notunda da
    // docs.github.com geçtiği için eski kontrol başarısız görevleri bir daha hiç denemiyordu.
    if (r[10] !== 'onaylandı' || String(r[11]).indexOf('GitHub: https://github.com/') === 0) return;
    const repo = EK.github[r[1]];
    if (!repo) return;
    // Aynı başlıklı açık (ya da son 30 günde tamamlanmış) issue varsa yenisini açma, satırı ona bağla.
    if (!mevcut[repo]) mevcut[repo] = githubMevcut_(repo, token);
    const baslik = '[SEO] ' + r[3] + ': ' + String(r[4]).replace(/^https?:\/\/[^/]+/, '').slice(0, 80);
    const eski = mevcut[repo][baslik];
    if (eski) {
      const durum = eski.state === 'open' ? 'işlemde' : (eski.state_reason === 'not_planned' ? 'reddedildi' : 'yapıldı');
      sh.getRange(i + 2, 11, 1, 2).setValues([[durum, 'GitHub: ' + eski.html_url]]);
      baglanan++;
      return;
    }
    const govde = '**SEO Intelligence Cloud görevi** (skor ' + r[7] + ')\n\n' +
      '- Tip: ' + r[3] + '\n- Hedef: ' + r[4] + '\n- Görev: ' + r[5] + '\n\n' +
      (r[6] ? '**Öneri (Gemini, onaylanmadan yayınlanmaz):**\n' + r[6] + '\n\n' : '') +
      '**Ölçülen veri (Search Console, 28 gün):** `' + r[9] + '`\n\n' +
      '**Skor dökümü:** ' + r[8] + '\n\n' +
      '_Bu depo kurallarına uyun (CLAUDE.md). Değişiklik ayrı dalda hazırlanır, yönetici onayından sonra main\'e alınır._';
    API_SAYAC++;
    const y = UrlFetchApp.fetch('https://api.github.com/repos/' + repo + '/issues', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
      payload: JSON.stringify({ title: baslik, body: govde,
        labels: String(r[11]).indexOf('Otomatik onay') === 0 ? ['seo-gorev', 'otomatik'] : ['seo-gorev'] }),
    });
    if (y.getResponseCode() < 300) {
      const j = JSON.parse(y.getContentText());
      mevcut[repo][baslik] = j;
      sh.getRange(i + 2, 11, 1, 2).setValues([['işlemde', 'GitHub: ' + j.html_url]]);
      acilan++;
    } else {
      sh.getRange(i + 2, 12).setValue('GitHub hatası ' + y.getResponseCode() + ': ' + y.getContentText().slice(0, 120));
    }
  });
  return acilan + ' issue açıldı, ' + baglanan + ' mevcut issue\'ya bağlandı, ' + oto + ' otomatik onay, ' + kapanan + ' kapanan görev işlendi';
}

/* seo-gorev etiketli issue'lar: başlık → issue. Açıklar her zaman; kapalılar yalnızca son TEKRAR_GUN günde
   kapandıysa (daha eskiyse sorun geri gelmiş demektir, yeni issue açılabilir). */
function githubMevcut_(repo, token) {
  const m = {};
  const sinir = Date.now() - TEKRAR_GUN * 86400000;
  for (let sayfa = 1; sayfa <= 3; sayfa++) {
    API_SAYAC++;
    const y = UrlFetchApp.fetch('https://api.github.com/repos/' + repo + '/issues?labels=seo-gorev&state=all&per_page=100&page=' + sayfa, {
      muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' } });
    if (y.getResponseCode() >= 300) break;
    const liste = JSON.parse(y.getContentText());
    liste.forEach(function (j) {
      if (j.pull_request) return;
      if (j.state === 'closed' && Date.parse(j.closed_at) < sinir) return;
      const once = m[j.title];
      if (!once || once.state !== 'open') m[j.title] = j;
    });
    if (liste.length < 100) break;
  }
  return m;
}

/* ---------------- Site ayakta mı (her saat) ----------------
   2026-12-09: DGT alan adı süresi doldu, yenilendi ama ad sunucuları park sunucusunda kaldı; site
   dünyanın çoğunda açılmadı ve kimse fark etmedi. Bu kontrol Google'ın DNS'i ve gerçek HTTP isteğiyle
   bakar; durum DEĞİŞTİĞİNDE (düştü / düzeldi) e-posta atar, her saat spam yapmaz. */
const AYAKTA = [{ id: 'MOD', alan: 'modunera.com' }, { id: 'DGT', alan: 'dentistguideturkey.com' }];

function siteKontrol() { return calistir_('siteKontrol', siteKontrol_); }

function siteKontrol_() {
  const p = PropertiesService.getScriptProperties();
  const sonuc = [];
  AYAKTA.forEach(function (s) {
    let dns = '', http = '', ok = true;
    try {
      API_SAYAC++;
      const d = JSON.parse(UrlFetchApp.fetch('https://dns.google/resolve?name=' + s.alan + '&type=A', { muteHttpExceptions: true }).getContentText());
      const a = (d.Answer || []).filter(function (x) { return x.type === 1; });
      dns = d.Status === 0 && a.length ? 'ok (' + a.map(function (x) { return x.data; }).join(',') + ')' : 'HATA (DNS durum ' + d.Status + ')';
      if (!(d.Status === 0 && a.length)) ok = false;
    } catch (e) { dns = 'HATA (' + String(e.message).slice(0, 60) + ')'; ok = false; }
    try {
      API_SAYAC++;
      const y = UrlFetchApp.fetch('https://' + s.alan + '/', { muteHttpExceptions: true, followRedirects: true });
      http = String(y.getResponseCode());
      if (y.getResponseCode() >= 400) ok = false;
    } catch (e) { http = 'HATA (' + String(e.message).slice(0, 60) + ')'; ok = false; }
    const once = p.getProperty('AYAKTA_' + s.id) || 'ok';
    const simdi = ok ? 'ok' : 'down';
    if (once !== simdi) {
      p.setProperty('AYAKTA_' + s.id, simdi);
      const alici = ayar_('RAPOR_EPOSTA', Session.getEffectiveUser().getEmail());
      if (alici) MailApp.sendEmail(alici, (ok ? 'DÜZELDİ: ' : 'ACİL: açılmıyor: ') + s.alan,
        s.alan + '\nDNS (Google 8.8.8.8): ' + dns + '\nHTTP: ' + http + '\nZaman: ' + new Date() +
        (ok ? '' : '\n\nİlk bakılacak yer: alan adının süresi ve ad sunucuları (İsimtescil). Netlify ad sunucuları: dns1-4.p09.nsone.net'));
    }
    sonuc.push(s.id + ' ' + (ok ? 'ayakta' : 'AÇILMIYOR') + ' · DNS ' + dns + ' · HTTP ' + http);
  });
  return sonuc.join(' | ');
}

/* ---------------- Netlify ---------------- */

function panelNetlify() {
  const token = ayar_('NETLIFY_TOKEN', '');
  if (!token) return JSON.stringify({ yok: 'NETLIFY_TOKEN girilmedi' });
  const out = {};
  Object.keys(EK.netlify).forEach(function (k) {
    const r = UrlFetchApp.fetch('https://api.netlify.com/api/v1/sites/' + EK.netlify[k] + '/deploys?per_page=6', { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
    out[k] = r.getResponseCode() < 300 ? JSON.parse(r.getContentText()).map(function (d) {
      return [d.created_at, d.state, (d.title || '').split('\n')[0].slice(0, 90), (d.commit_ref || '').slice(0, 7), d.error_message || '', d.deploy_time || ''];
    }) : [['', 'hata ' + r.getResponseCode(), '', '', '', '']];
  });
  return JSON.stringify(out);
}

/* ---------------- Google Ads ---------------- */

/* 2026-09-10'dan beri geliştirici token'ı kaldırıldı: erişim düzeyi OAuth jetonunun geldiği
   Google Cloud projesine bağlı (Cloud Console > Google Ads API > Overview'dan başvurulur).
   Token girilmişse yine gönderilir (sunucu yok sayar); girilmemişse hiç gönderilmez.
   v22 emekliye ayrıldı; sürüm tek yerde. */
const ADS_SURUM = 'v25';

function panelAds(gun) {
  const dev = ayar_('ADS_DEV_TOKEN', ''), musteri = String(ayar_('ADS_CUSTOMER_ID', '')).replace(/-/g, '');
  if (!musteri) return JSON.stringify({ yok: 'Google Ads müşteri kimliği girilmedi' });
  const yonetici = String(ayar_('ADS_LOGIN_CUSTOMER_ID', '')).replace(/-/g, '');
  const aralik = Number(gun) === 7 ? 'LAST_7_DAYS' : Number(gun) === 90 ? 'LAST_90_DAYS' : 'LAST_30_DAYS';
  const gaql = 'SELECT campaign.name, campaign.status, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM campaign WHERE segments.date DURING ' + aralik + ' AND campaign.status != \'REMOVED\' ORDER BY metrics.cost_micros DESC';
  const h = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  if (dev) h['developer-token'] = dev;
  if (yonetici) h['login-customer-id'] = yonetici;
  const r = UrlFetchApp.fetch('https://googleads.googleapis.com/' + ADS_SURUM + '/customers/' + musteri + '/googleAds:search', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: h, payload: JSON.stringify({ query: gaql }),
  });
  if (r.getResponseCode() >= 300) return JSON.stringify({ yok: 'Google Ads hatası ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 300) });
  const j = JSON.parse(r.getContentText());
  return JSON.stringify({ satirlar: (j.results || []).map(function (x) {
    const m = x.metrics || {};
    return [x.campaign.name, x.campaign.status, Number(m.impressions || 0), Number(m.clicks || 0), Math.round(Number(m.costMicros || 0) / 1e4) / 100, Math.round(Number(m.conversions || 0) * 10) / 10];
  }) });
}

/* ---------------- Rakip analizi (lisanslı SERP: DataForSEO) ----------------
   Search Console'daki en çok gösterim alan sorgular için Google ilk 20 sonucu alınır.
   DataForSEO ücretli: sorgu başına yaklaşık 0,002 $ (canlı uç nokta). Haftada 2 × 20 sorgu ≈ 0,08 $.
   Kimlik bilgisi yoksa Gemini Google Search grounding denenir (faturalandırma açık olmalı). Google sonuç sayfası doğrudan kazınmaz. */

function rakipAnaliz() { return calistir_('rakipAnaliz', rakipAnaliz_); }

const RAKIP_BASLIK = ['Site', 'Tarih', 'Sorgu', 'Bizim sıra', 'Rakip alan', 'Rakip sıra', 'Rakip URL', 'Rakip başlık', 'Kaynak'];

/* İki kaynak:
   1) DataForSEO (kimlik bilgisi girildiyse): gerçek Google ilk 20 sonucu, gerçek sıra. Ücretli.
   2) Yoksa Gemini + Google Search grounding: Gemini sorguyu Google'da arar ve
      cevabında kullandığı kaynakları döndürür. Bu bir SERP değildir: "sıra" Gemini'nin kaynak sırasıdır,
      Google sıralaması değildir. Panel ve tablo bunu "Kaynak" sütununda açıkça yazar.
      2026-12-10 ölçüldü: grounding ücretsiz katmanda kapalı (429 "check your plan and billing").
      AI Studio'da faturalandırma açılınca kod değişmeden çalışır.
   Bizim sıramız her iki durumda Search Console ortalamasıdır (28 gün). */
function rakipAnaliz_() {
  const login = ayar_('DATAFORSEO_LOGIN', ''), sifre = ayar_('DATAFORSEO_PASSWORD', '');
  const gKey = ayar_('GEMINI_KEY', '');
  const serper = ayar_('SERPER_KEY', '');
  if (!serper && !(login && sifre) && !gKey) return 'Rakip kaynağı yok (Serper, DataForSEO veya Gemini)';
  const sh = sayfa_('db_rakip', RAKIP_BASLIK);
  const bugun = tarih_(new Date());
  const t0 = Date.now();
  const ozet = [];
  CLOUD.siteler.forEach(function (site) {
    const su = siteUrl_(site), son = sonGun_(su), ay = EK.serp[site.id];
    // Sorgu + ülke: her sorgu en çok gösterim aldığı ülkenin Google'ında aranır (Danca sorgu Danimarka'da).
    // Pazar bazlı seçim: her hedef pazardan (EK.pazarlar) o ülkede en çok gösterim alan marka dışı sorgular,
    // o ülkenin Google'ında aranır. Bir sorgu iki pazarda çıkarsa ilk (öncelikli) pazara yazılır.
    const satirlar0 = q_(su, { startDate: gunEkle_(son, -27), endDate: son, type: 'web', dimensions: ['query', 'country'], rowLimit: 5000 })
      .filter(function (r) { return r.keys[0].indexOf(site.alan.split('.')[0]) < 0; }); // marka sorguları hariç
    const secilen = {}, sorgular = [], bos = [];
    const kota = EK.pazarlar[site.id] || {};
    Object.keys(kota).forEach(function (ulke) {
      const aday = satirlar0.filter(function (r) { return r.keys[1] === ulke && !secilen[r.keys[0]]; })
        .sort(function (a, b) { return b.impressions - a.impressions; }).slice(0, kota[ulke]);
      if (!aday.length) bos.push(ulke.toUpperCase());
      aday.forEach(function (r) { secilen[r.keys[0]] = 1; sorgular.push({ keys: [r.keys[0]], impressions: r.impressions, position: r.position, ulke: ulke }); });
    });
    const satirlar = serper ? rakipSerper_(site, sorgular, ay, serper, bugun)
      : login && sifre ? rakipDataForSeo_(site, sorgular, ay, login, sifre, bugun) : rakipGemini_(site, sorgular, ay, gKey, bugun, t0);
    yerineYaz_(sh, site.id, function (t) { return t === bugun; }, satirlar.rows);
    ozet.push(site.id + ': ' + satirlar.n + ' sorgu, ' + satirlar.rows.length + ' rakip satırı' + (bos.length ? ', verisi olmayan pazar: ' + bos.join(',') : '') + (satirlar.hata ? ' (' + satirlar.hata + ')' : ''));
  });
  return ozet.join(' | ');
}

function alan_(u) { return String(u || '').replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].toLowerCase(); }


/* Serper.dev: gerçek Google sonuçları (canlı, önbelleksiz). Kayıtta 2.500 ücretsiz sorgu, kart yok.
   İlk 10 sonuç = 1 kredi (11–100 sonuç 2 kredi). Pazar listesiyle haftada 29 kredi → ücretsiz kota yaklaşık 19 ay. */
// Search Console ülke kodu (ISO-3) → Google gl / hl
const PAZAR = { deu: ['de', 'de'], aut: ['at', 'de'], che: ['ch', 'de'], lux: ['lu', 'de'], nld: ['nl', 'nl'], bel: ['be', 'nl'], dnk: ['dk', 'da'],
  swe: ['se', 'sv'], nor: ['no', 'no'], fin: ['fi', 'fi'], fra: ['fr', 'fr'], esp: ['es', 'es'], ita: ['it', 'it'], pol: ['pl', 'pl'],
  gbr: ['gb', 'en'], irl: ['ie', 'en'], usa: ['us', 'en'], can: ['ca', 'en'], aus: ['au', 'en'], tur: ['tr', 'tr'] };

function rakipSerper_(site, sorgular, ay, anahtar, bugun) {
  API_SAYAC += sorgular.length;
  const varsayilan = ay.dil === 'de' ? ['de', 'de'] : ['gb', 'en'];
  const pazar = sorgular.map(function (r) { return PAZAR[r.ulke] || varsayilan; });
  const yan = UrlFetchApp.fetchAll(sorgular.map(function (r, i) {
    return { url: 'https://google.serper.dev/search', method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'X-API-KEY': anahtar }, payload: JSON.stringify({ q: r.keys[0], gl: pazar[i][0], hl: pazar[i][1], num: 10 }) };
  }));
  const rows = []; let hata = '', n = 0;
  yan.forEach(function (y, i) {
    if (y.getResponseCode() >= 300) { hata = 'Serper ' + y.getResponseCode() + ' ' + y.getContentText().slice(0, 120); return; }
    const org = JSON.parse(y.getContentText()).organic || [];
    const biz = org.filter(function (x) { return alan_(x.link) === site.alan; })[0];
    org.filter(function (x) { return alan_(x.link) !== site.alan && (!biz || x.position < biz.position); }).slice(0, 10).forEach(function (x) {
      rows.push([site.id, bugun, sorgular[i].keys[0], biz ? biz.position : '10+', alan_(x.link), x.position, x.link, x.title || '', 'Serper: Google ' + pazar[i][0].toUpperCase() + ' sonuçları']);
    });
    n++;
  });
  return { rows: rows, n: n, hata: hata };
}

function rakipDataForSeo_(site, sorgular, ay, login, sifre, bugun) {
  const auth = 'Basic ' + Utilities.base64Encode(login + ':' + sifre);
  API_SAYAC += sorgular.length;
  const yan = UrlFetchApp.fetchAll(sorgular.map(function (r) {
    return { url: 'https://api.dataforseo.com/v3/serp/google/organic/live/regular', method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: auth }, payload: JSON.stringify([{ keyword: r.keys[0], location_code: ay.loc, language_code: ay.dil, depth: 20 }]) };
  }));
  const rows = []; let hata = '';
  yan.forEach(function (y, i) {
    const j = y.getResponseCode() < 300 ? JSON.parse(y.getContentText()) : null;
    const t = j && j.tasks && j.tasks[0];
    if (!t || t.status_code !== 20000) { hata = (t ? t.status_message : 'HTTP ' + y.getResponseCode()); return; }
    const org = ((((t.result || [])[0] || {}).items) || []).filter(function (x) { return x.type === 'organic'; });
    const biz = org.filter(function (x) { return alan_(x.domain) === site.alan; })[0];
    org.filter(function (x) { return alan_(x.domain) !== site.alan && (!biz || x.rank_group < biz.rank_group); }).slice(0, 10).forEach(function (x) {
      rows.push([site.id, bugun, sorgular[i].keys[0], biz ? biz.rank_group : '20+', alan_(x.domain), x.rank_group, x.url, x.title || '', 'DataForSEO: Google ' + ay.dil.toUpperCase() + ' SERP']);
    });
  });
  return { rows: rows, n: sorgular.length, hata: hata };
}

function rakipGemini_(site, sorgular, ay, anahtar, bugun, t0) {
  const ulke = { de: 'Deutschland', en: 'United Kingdom' }[ay.dil] || '';
  const istem = function (q) {
    return ay.dil === 'de'
      ? 'Suche bei Google (Deutschland, deutschsprachig) nach: "' + q + '". Nenne kurz die Anbieter und Websites, die dafür erscheinen.'
      : 'Search Google (' + ulke + ', English) for: "' + q + '". Briefly name the providers and websites that appear for it.';
  };
  const rows = []; let n = 0, hata = '';
  const istek = function (model, q) {
    return { url: 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent',
      method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': anahtar },
      payload: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: istem(q) }] }], tools: [{ google_search: {} }] }) };
  };
  const mesaj = function (y) { try { return y.getResponseCode() + ' ' + JSON.parse(y.getContentText()).error.message.slice(0, 160); } catch (e) { return 'HTTP ' + y.getResponseCode(); } };
  // Google araması (grounding) her modelde ücretsiz kotada olmayabilir: ilk sorguyla çalışan modeli bul.
  const adaylar = [ayar_('GEMINI_GROUNDING_MODEL', ''), ayar_('GEMINI_MODEL', 'gemini-flash-latest'), 'gemini-flash-lite-latest'].filter(function (m, i, a) { return m && a.indexOf(m) === i; });
  let model = '', ilk = null;
  for (let i = 0; i < adaylar.length && sorgular.length; i++) {
    API_SAYAC++;
    const y = UrlFetchApp.fetch(istek(adaylar[i], sorgular[0].keys[0]).url, istek(adaylar[i], sorgular[0].keys[0]));
    if (y.getResponseCode() < 300) { model = adaylar[i]; ilk = y; break; }
    hata = adaylar[i] + ': ' + mesaj(y);
  }
  if (!model) return { rows: rows, n: 0, hata: hata };
  hata = '';
  const isle = function (y, r) {
    if (y.getResponseCode() >= 300) { hata = model + ': ' + mesaj(y); return; }
    const j = JSON.parse(y.getContentText());
    tokenYaz_((j.usageMetadata || {}).totalTokenCount || 0);
    const chunks = ((((j.candidates || [])[0] || {}).groundingMetadata || {}).groundingChunks) || [];
    const gorulen = {};
    let sira = 0;
    chunks.forEach(function (c) {
      const w = c.web || {}; const a = alan_(w.title || w.uri);
      if (!a || a === site.alan || gorulen[a] || /vertexaisearch|google\./.test(a)) return;
      gorulen[a] = 1; sira++;
      rows.push([site.id, bugun, r.keys[0], Math.round(r.position * 10) / 10 + ' (GSC ort.)', a, sira, '', w.title || '', 'Gemini Google araması (' + model + '): kaynak sırası, Google sırası değil']);
    });
    n++;
  };
  isle(ilk, sorgular[0]);
  const PARCA = 4; // ücretsiz katman dakika sınırı için küçük gruplar
  for (let i = 1; i < sorgular.length; i += PARCA) {
    if (Date.now() - t0 > 4.5 * 60 * 1000) { hata = 'süre doldu, ' + (sorgular.length - i) + ' sorgu kaldı'; break; }
    Utilities.sleep(15000);
    const grup = sorgular.slice(i, i + PARCA);
    API_SAYAC += grup.length;
    UrlFetchApp.fetchAll(grup.map(function (r) { return istek(model, r.keys[0]); })).forEach(function (y, k) { isle(y, grup[k]); });
  }
  return { rows: rows, n: n, hata: hata };
}

function panelRakip(siteId) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('db_rakip');
  if (!sh || sh.getLastRow() < 2) return JSON.stringify({ yok: 'Henüz rakip verisi yok. Ayarlardan "Rakip analizi" çalıştırın.' });
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, 9).getDisplayValues().filter(function (r) { return r[0] === siteId; });
  const son = v.reduce(function (m, r) { return r[1] > m ? r[1] : m; }, '');
  const s = v.filter(function (r) { return r[1] === son; });
  const alan = {};
  s.forEach(function (r) { const a = alan[r[4]] || (alan[r[4]] = { n: 0, top: 0, sorgu: {} }); a.n++; if (+r[5] <= 3) a.top++; a.sorgu[r[2]] = 1; });
  const ozet = Object.keys(alan).map(function (k) { return [k, Object.keys(alan[k].sorgu).length, alan[k].top]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 25);
  const sorgu = {};
  s.forEach(function (r) { if (!sorgu[r[2]]) sorgu[r[2]] = [r[2], r[3], []]; if (sorgu[r[2]][2].length < 3) sorgu[r[2]][2].push(r[4] + ' (' + r[5] + ')'); });
  return JSON.stringify({ tarih: son, kaynak: s.map(function (r) { return r[8]; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(' · '), alanlar: ozet, sorgular: Object.keys(sorgu).map(function (k) { return [sorgu[k][0], sorgu[k][1], sorgu[k][2].join(', ')]; }) });
}

/* ---------------- e-posta raporu eki ---------------- */

function ekRaporHtml_(site) {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), out = [];
  const ga = ss.getSheetByName('db_ga4');
  if (ga && ga.getLastRow() > 1) {
    const v = ga.getRange(2, 1, ga.getLastRow() - 1, 6).getDisplayValues().filter(function (r) { return r[0] === site.id && r[2] === 'Organic Search'; });
    const son = v.reduce(function (m, r) { return r[1] > m ? r[1] : m; }, '');
    const d = v.filter(function (r) { return r[1] === son; })[0];
    if (d) out.push('GA4 organik (' + son + '): ' + d[3] + ' oturum, ' + d[4] + ' etkileşimli, ' + d[5] + ' dönüşüm');
  }
  const ps = ss.getSheetByName('db_psi');
  if (ps && ps.getLastRow() > 1) {
    const v = ps.getRange(2, 1, ps.getLastRow() - 1, 5).getDisplayValues().filter(function (r) { return r[0] === site.id; });
    const son = v.reduce(function (m, r) { return r[1] > m ? r[1] : m; }, '');
    const s = v.filter(function (r) { return r[1] === son && r[3] !== ''; });
    if (s.length) {
      const ort = Math.round(s.reduce(function (a, r) { return a + Number(r[3]); }, 0) / s.length);
      const kotu = s.filter(function (r) { return Number(r[3]) < 50; }).length;
      out.push('PageSpeed mobil (' + son + '): ' + s.length + ' sayfa, ort. performans ' + ort + '/100' + (kotu ? ', ' + kotu + ' sayfa 50 altında' : ''));
    }
  }
  return out.length ? '<p style="margin:4px 0">' + out.join('<br>') + '</p>' : '';
}

function githubIssueSayisi_(siteId) {
  const gs = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('ai_gorevler');
  if (!gs || gs.getLastRow() < 2) return 0;
  return gs.getRange(2, 1, gs.getLastRow() - 1, 12).getValues().filter(function (r) { return r[1] === siteId && r[10] === 'işlemde' && String(r[11]).indexOf('github.com') >= 0; }).length;
}

/* ---------------- kurulum (ek zamanlamalar) ---------------- */

function ekKurulum() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['psiKontrol', 'ga4Topla', 'githubAktar', 'rakipAnaliz', 'siteKontrol'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('rakipAnaliz').timeBased().onWeekDay(ScriptApp.WeekDay.WEDNESDAY).atHour(5).inTimezone('Europe/Istanbul').create();
  ScriptApp.newTrigger('ga4Topla').timeBased().everyDays(1).atHour(6).nearMinute(15).inTimezone('Europe/Istanbul').create();
  ScriptApp.newTrigger('psiKontrol').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(5).inTimezone('Europe/Istanbul').create();
  ScriptApp.newTrigger('githubAktar').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('siteKontrol').timeBased().everyHours(1).create();
  return 'ek zamanlama kuruldu';
}
