#!/usr/bin/env node
/* Regional buying block on the town page Google already ranks for a regional query.

   Added 2026-12-10. Search Console, 90 days: "tiny house bodensee kaufen" and
   "tiny house am bodensee kaufen" land on the Kressbronn page (position 7–8),
   not on /regionen/bodensee/, which had no impressions for them. The page that
   ranks is strengthened instead of minting a second one, and it now links to
   the region page and the price page, which it did not before.

   The pages and their copy are in data/region-anchor.json, each with the query
   evidence that put it there. Prices and delivery tariffs come from
   data/pricing.json, so the block cannot drift from /tiny-house-preise/.
   The block sits between markers and the meta description is set, so the tool
   is idempotent. A town page not listed in the data file is not touched.

   2026-12-13: an entry may also be a plain link block (no "h2", no "cards"),
   which is how the weaker page of a cannibalised pair hands the regional query
   to the stronger one. "title" (optional) replaces <title>, og:title and
   twitter:title; "description" is optional; "before" names the eyebrow text
   the block is inserted ahead of (default: the German regional FAQ), so the
   English location pages can carry an entry too.

   Usage: node tools/build-region-anchor.mjs */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const A = JSON.parse(await readFile(join(ROOT, "data/region-anchor.json"), "utf8"));
const P = JSON.parse(await readFile(join(ROOT, "data/pricing.json"), "utf8"));
const esc = (v) => String(v).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const eur = (n) => n.toLocaleString("de-DE") + " €";

const prices = Object.values(P.models).map((m) => m.base_eur);
const lo = Math.min(...prices), hi = Math.max(...prices);
const V = { lo: eur(lo), hi: eur(hi), de: eur(P.delivery.DE.eur), ch: eur(P.delivery.CH.eur), loDe: eur(lo + P.delivery.DE.eur) };
const fill = (s) => s.replace(/\{(\w+)\}/g, (m, k) => {
  if (!(k in V)) throw new Error(`region-anchor: unknown placeholder ${m}`);
  return V[k];
});

const START = "<!--region-anchor:start-->", END = "<!--region-anchor:end-->";
let done = 0;
for (const e of A.pages) {
  const file = join(ROOT, e.page);
  let s = await readFile(file, "utf8");
  const before = s;

  const cards = e.cards ?? [];
  const head = e.h2
    ? `<div class="section-header"><div><div class="eyebrow">${esc(e.eyebrow)}</div><h2>${esc(e.h2)}</h2></div><p>${esc(fill(e.lead))}</p></div>`
    : `<p>${esc(fill(e.lead))}</p>`;
  const block = START +
    `<section class="section" id="region-${esc(e.region)}"><div class="container">` + head +
    (cards.length ? `<div class="benefit-grid">` +
      cards.map((c) => `<article class="benefit-card"><h3>${esc(c.h3)}</h3><p>${esc(fill(c.p))}</p></article>`).join("") +
      `</div>` : "") +
    `<p class="region-anchor-links">` +
    e.links.map((l) => `<a class="text-link" href="${esc(l.href)}">${esc(l.label)}</a>`).join(" · ") +
    `</p></div></section>` + END;

  if (s.includes(START)) {
    s = s.slice(0, s.indexOf(START)) + block + s.slice(s.indexOf(END) + END.length);
  } else {
    // before the regional FAQ, which every German town page carries,
    // unless the entry names another eyebrow (English pages: "FAQ · <town>")
    const faq = s.indexOf(`<div class="eyebrow">${e.before ?? "Fragen aus der Region"}`);
    if (faq < 0) throw new Error(`region-anchor: no insertion point in ${e.page}`);
    const at = s.lastIndexOf("<section", faq);
    s = s.slice(0, at) + block + "\n" + s.slice(at);
  }

  if (e.description) {
    const d = esc(fill(e.description));
    if (d.length > 160) throw new Error(`region-anchor: description ${d.length} chars in ${e.page}`);
    for (const attr of ['name="description"', 'property="og:description"', 'name="twitter:description"']) {
      s = s.replace(new RegExp(`(<meta ${attr} content=")[^"]*(")`), `$1${d}$2`);
    }
  }
  if (e.title) {
    const t = esc(e.title);
    if (t.length > 60) throw new Error(`region-anchor: title ${t.length} chars in ${e.page}`);
    s = s.replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`);
    for (const attr of ['property="og:title"', 'name="twitter:title"']) {
      s = s.replace(new RegExp(`(<meta ${attr} content=")[^"]*(")`), `$1${t}$2`);
    }
  }

  if (s !== before) { await writeFile(file, s); done++; }
}
console.log(`region-anchor: ${A.pages.length} page(s), ${done} changed`);
