/**
 * Dizin sağlığı kapısı. Boru hattından SONRA, commit'ten ÖNCE çalışır.
 *
 * Neden var: 18–20 Kasım 2026'da gösterim günde 250–340'tan 5'e düştü. O olayda
 * depo tarafı temizdi, ama bu depo daha önce iki kez dizini kendi eliyle bozdu:
 * bir kez site haritası 514'ten 15.160'a açıldı, bir kez doğrulayıcı çıktısı
 * grep'e borulandığı için hata yutuldu. İkisinde de her komut 0 döndü.
 *
 * Bu kapı "0 döndü" ile "dizin sağlam" arasındaki farkı ölçer.
 *
 * Çıkış: 0 sağlam, 1 bozuk. Çıktısı borulanmaz.
 */
import { readFile, access } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const ORIGIN = "https://modunera.com";
const BASELINE = join(root, "data/index-baseline.json");

/** Sayım bu orandan fazla kayarsa kasıtlı bir karar olmalı, kaza değil. */
const DRIFT = 0.15;

const fails = [];
const warns = [];
const fail = (m) => fails.push(m);
const warn = (m) => warns.push(m);

const read = (p) => readFile(join(root, p), "utf8");
const exists = async (p) => { try { await access(join(root, p)); return true; } catch { return false; } };

/** https://modunera.com/a/b/ -> a/b/index.html */
const urlToFile = (u) => {
  const path = u.slice(ORIGIN.length).replace(/^\/+/, "");
  if (path === "" ) return "index.html";
  return path.endsWith("/") ? path + "index.html" : (path.endsWith(".html") ? path : path + "/index.html");
};

const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());

// 1 — robots.txt tarama izni veriyor mu
let robots = "";
try {
  robots = await read("robots.txt");
} catch { fail("robots.txt yok"); }

if (robots) {
  // "Disallow: /" tek başına bir satırsa tüm site kapalı demektir
  for (const line of robots.split("\n")) {
    if (/^\s*Disallow:\s*\/\s*$/i.test(line)) fail("robots.txt tüm siteyi kapatıyor: 'Disallow: /'");
  }
  if (!/^\s*Sitemap:\s*https?:\/\//im.test(robots)) fail("robots.txt site haritası bildirmiyor");
}

// 2 — site haritası indeksi ve çocukları
let indexed = [];
try {
  const idx = await read("sitemap.xml");
  const children = locs(idx);
  if (children.length === 0) fail("sitemap.xml hiçbir alt harita listelemiyor");
  for (const c of children) {
    const f = c.slice(ORIGIN.length).replace(/^\/+/, "");
    if (!(await exists(f))) { fail(`site haritası indeksi var olmayan dosyayı gösteriyor: ${f}`); continue; }
    const urls = locs(await read(f));
    if (urls.length === 0) fail(`${f} boş`);
    if (!f.includes("image-sitemap")) indexed.push(...urls);
  }
} catch (e) { fail(`sitemap.xml okunamadı: ${e.message}`); }

// 3 — her site haritası URL'si gerçek bir dosyaya düşüyor mu, ve noindex mi
const NOINDEX = /<meta[^>]+name=["']robots["'][^>]*content=["'][^"']*noindex/i;
let missing = 0, noindexed = 0;
const sample = indexed.length > 900 ? indexed.filter((_, i) => i % Math.ceil(indexed.length / 900) === 0) : indexed;

for (const u of sample) {
  if (!u.startsWith(ORIGIN)) { fail(`site haritasında yabancı alan adı: ${u}`); continue; }
  const f = urlToFile(u);
  if (!(await exists(f))) { if (missing++ < 6) fail(`site haritasındaki URL'nin dosyası yok: ${f}`); continue; }
  if (NOINDEX.test(await read(f))) { if (noindexed++ < 6) fail(`site haritasında noindex sayfa: ${f}`); }
}
if (missing > 6) fail(`... toplam ${missing} site haritası URL'sinin dosyası yok`);
if (noindexed > 6) fail(`... toplam ${noindexed} site haritası sayfası noindex`);

// 4 — dizine açık olması şart sayfalar
const MUST_INDEX = [
  "index.html",
  "en/index.html",
  "modelle/index.html",
  "standorte/index.html",
  "laender/daenemark/index.html",
  "laender/luxemburg/index.html",
];
for (const f of MUST_INDEX) {
  if (!(await exists(f))) { fail(`şart sayfa yok: ${f}`); continue; }
  if (NOINDEX.test(await read(f))) fail(`şart sayfa noindex: ${f}`);
}

// 5 — sayım kayması. Kasıtlı değişiklik taban dosyasını güncelleyen bir commit olur.
const count = indexed.length;
let baseline = null;
try { baseline = JSON.parse(await read("data/index-baseline.json")); } catch {}

if (!baseline) {
  warn(`taban yok. data/index-baseline.json oluştur: {"indexable": ${count}}`);
} else {
  const b = baseline.indexable;
  const drift = Math.abs(count - b) / b;
  if (count < 100) fail(`dizine açık sayfa ${count} — çöküş`);
  else if (drift > DRIFT) {
    fail(`dizine açık sayfa ${b} -> ${count} (%${(drift * 100).toFixed(1)} kayma, sınır %${DRIFT * 100}). ` +
         `Kasıtlıysa data/index-baseline.json güncellensin.`);
  }
}

const report = { indexable: count, checked: sample.length, missing, noindexed, fails: fails.length, warns: warns.length };
console.log(JSON.stringify(report, null, 2));
for (const w of warns) console.log(`UYARI  ${w}`);
for (const f of fails) console.log(`HATA   ${f}`);

if (fails.length) { console.log(`\nDizin sağlığı kapısı DÜŞTÜ — ${fails.length} hata. Commit edilmemeli.`); process.exit(1); }
console.log("\nDizin sağlığı kapısı geçti.");
