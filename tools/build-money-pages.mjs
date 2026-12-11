#!/usr/bin/env node
/* /tiny-house-preise/ as the German buying page ("Tiny House kaufen", "Tiny House Preise").

   Added 2026-12-09. Search Console, 90 days: the site barely appears for the
   head terms a buyer types first. "tiny house kaufen" had no impressions at all,
   "tiny house kosten" averaged position 86. The page that should answer them was
   143 words of generic benefit cards with no price on it.

   Everything on the page comes from data already published elsewhere on the site:
   ex-works prices and lengths from data/pricing.json, the delivery tariff for
   Germany from the same file, company facts from data/company.json. No new claim,
   no number that is not in those files. Same pattern as build-impressum.mjs: the
   <main>, the <title>, the description and one JSON-LD block are replaced, head,
   navigation and footer stay. Idempotent.

   Usage: node tools/build-money-pages.mjs */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FILE = join(ROOT, "tiny-house-preise/index.html");
const P = JSON.parse(await readFile(join(ROOT, "data/pricing.json"), "utf8"));
const C = JSON.parse(await readFile(join(ROOT, "data/company.json"), "utf8"));
const esc = (v) => String(v).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const eur = (n) => n.toLocaleString("de-DE") + " €";

const models = Object.entries(P.models)
  .map(([k, m]) => ({ n: k.replace("mc", ""), ...m }))
  .sort((a, b) => a.base_eur - b.base_eur);
const lo = models[0].base_eur;
const hi = models[models.length - 1].base_eur;
const deDelivery = P.delivery.DE.eur;
const H = C.history;
const COUNTRIES = [["DE", "Deutschland", "deutschland"], ["NL", "Niederlande", "niederlande"], ["LU", "Luxemburg", "luxemburg"], ["CH", "Schweiz", "schweiz"], ["DK", "Dänemark", "daenemark"]];
const countryRows = COUNTRIES.filter(([k]) => P.delivery[k]).map(([k, name, slug]) => {
  const d = P.delivery[k];
  return `<tr><td><a href="../laender/${slug}/"><strong>${name}</strong></a></td><td>${eur(d.eur)}</td><td>${eur(lo + d.eur)}</td><td>${d.note_de ? esc(d.note_de) : ""}</td></tr>`;
}).join("");
const prod = C.production || C.address;

const faq = [
  ["Was kostet ein Tiny House in Deutschland?",
    `Bei MODUNERA liegen die acht Modelle ab Werk zwischen ${eur(lo)} und ${eur(hi)}. Die Lieferung nach Deutschland kalkuliert der Konfigurator mit ${eur(deDelivery)}. Ein geliefertes Haus beginnt damit bei rund ${eur(lo + deDelivery)}. Fundament oder Stellplatz, Anschlüsse, Genehmigung sowie Einfuhrumsatzsteuer und Zollabwicklung kommen je nach Projekt hinzu.`],
  ["Kann ich ein Tiny House direkt vom Hersteller kaufen?",
    `Ja. MODUNERA fertigt selbst in ${esc(prod.district)}/${esc(prod.province)} (Türkei) und verkauft direkt an Privatkunden und Betreiber. Sie sprechen mit dem Unternehmen, das baut, und erhalten das Angebot von ihm.`],
  ["Sind die Preise auf dieser Seite verbindlich?",
    "Nein. Es sind Preisindikationen ab Werk. Verbindlich ist erst das schriftliche Angebot, das Modell, Länge, Ausstattung, Lieferort und Zeitplan festhält."],
  ["Brauche ich für ein Tiny House eine Baugenehmigung?",
    "Steht das Haus dauerhaft an einem Ort, behandelt es die Bauaufsicht in der Regel als Gebäude. Ob und wie es genehmigt werden kann, entscheidet die zuständige Behörde am Standort. Klären Sie das vor der Bestellung; die Länderseite Deutschland zeigt, womit Sie anfangen."],
  ["Wie kommt das Tiny House nach Deutschland?",
    `Per LKW auf einer 2,55 m breiten Basis. Route, Zufahrt und Entladung werden vor der Bestellung geprüft. Der Tarif für Deutschland liegt im Konfigurator bei ${eur(deDelivery)}; der genaue Betrag steht im Angebot.`],
];

const rows = models.map((m) =>
  `<tr><td><a href="../modelle/md-${m.n}/"><strong>MD ${m.n}</strong></a></td><td>${esc(m.lengths)}</td><td>${esc(m.layout_de)}</td><td>${esc(m.use_de)}</td><td><strong>${eur(m.base_eur)}</strong></td><td>${eur(m.base_eur + deDelivery)}</td></tr>`).join("");

/* 2026-12-10: this page is the Google Ads landing page (/tiny-house/kaufen 301s
   here) and it had no form at all. The ads conversion is lead_form_submit, so an
   ad click could never become a conversion. Same projektanfrage field list as
   build-location-enquiry.mjs, because Netlify keeps the fields of the
   build-time-registered form only. */
const enquiry = `<section class="section section-soft" id="anfrage"><div class="container">` +
  `<form class="editorial-copy" data-lead-form name="projektanfrage" method="POST" data-netlify="true" netlify-honeypot="bot-field" id="preisanfrage">` +
  `<input type="hidden" name="form-name" value="projektanfrage">` +
  `<input type="hidden" name="Lieferort" value="">` +
  `<input type="hidden" name="Einheiten" value="">` +
  `<input type="hidden" name="Budget" value="">` +
  `<p style="display:none"><label>Bitte frei lassen<input name="bot-field"></label></p>` +
  `<div class="eyebrow">Angebot anfragen</div>` +
  `<h2>Schriftliches Angebot für Ihr Tiny House.</h2>` +
  `<p>Nennen Sie Modell, Lieferort und Nutzung. Sie bekommen ein schriftliches Angebot mit Preis, Lieferung und Zeitplan, direkt vom Hersteller.</p>` +
  `<div class="form-grid">` +
  `<div class="field"><label>Name</label><input name="Name" required></div>` +
  `<div class="field"><label>E-Mail</label><input name="E-Mail" type="email" required></div>` +
  `<div class="field"><label>Telefon / WhatsApp</label><input name="Telefon"></div>` +
  `<div class="field"><label>Nutzung</label><select name="Nutzung">${["Privates Wohnen", "Ferienhaus", "Airbnb / Glamping", "Homeoffice", "Camping- / Ferienpark", "Händler / Distributor"].map((u) => `<option>${u}</option>`).join("")}</select></div>` +
  `<div class="field full"><label>Modell, Lieferort und Zeitplan</label><textarea name="Projekt" rows="4" placeholder="z. B. MD 3, 8,5 m, Lieferung nach 88045 Friedrichshafen, Frühjahr 2027"></textarea></div>` +
  `</div>` +
  `<div class="save-bar"><div class="field" style="grid-column:1/-1">` +
  `<label style="display:flex;gap:10px;align-items:flex-start;font-weight:400">` +
  `<input type="checkbox" name="Einwilligung" value="ja" required style="margin-top:5px">` +
  `<span>Ich bin einverstanden, dass meine Angaben zur Bearbeitung meiner Anfrage gespeichert werden. Details in der <a href="../legal/datenschutz/" style="text-decoration:underline">Datenschutzerklärung</a>.</span>` +
  `</label></div>` +
  `<button class="btn btn-primary">Angebot anfragen</button>` +
  `</div>` +
  `<p class="legal-note">Pflichtfelder sind nur Name und E-Mail. Nach dem Absenden öffnet sich zusätzlich WhatsApp mit einer vorbereiteten Nachricht, falls Sie dort weiterschreiben möchten.</p>` +
  `</form></div></section>`;

/* 2026-12-11: the page had two images while competing listings on Kleinanzeigen,
   TinyScout and Modulheim show 10 to 28 photographs each. The gallery reuses the
   real photographs registered in data/site-photos.json (alt text written there by
   hand); nothing new is claimed. Renders are deliberately not used here. */
const PHOTOS = JSON.parse(await readFile(join(ROOT, "data/site-photos.json"), "utf8")).photos;
const GALLERY = ["aframe-deck-olive", "unit-porch-sand", "aframe-night", "interior-kitchen-desk",
  "interior-living-tv", "interior-tall-loft", "production-hall-unit", "transport-road"];
const galleryItems = GALLERY.map((name) => {
  const p = PHOTOS.find((x) => x.name === name);
  if (!p) throw new Error(`build-money-pages: photo ${name} missing from data/site-photos.json`);
  const f = p.files.filter((x) => !x.file.includes("portrait"))
    .sort((a, b) => parseInt(b.px, 10) - parseInt(a.px, 10))[0];
  const [w, h] = f.px.split("x");
  return `<figure class="gallery-item"><img loading="lazy" decoding="async" width="${w}" height="${h}" src="../${f.file}" alt="${esc(p.alt_de)}"></figure>`;
}).join("");
const gallery = `<section class="section section-soft" data-photo-gallery="buying"><div class="container"><div class="section-header"><div><div class="eyebrow">Echte Fotos</div><h2>Gebaute Häuser, innen und außen.</h2></div><p>Fertige Einheiten, Innenausbau, Fertigung und Transport, fotografiert an realen Häusern. Keine Visualisierung.</p></div><div class="gallery-grid">${galleryItems}</div><p style="margin-top:14px"><a href="../projects/">Mehr Projekte →</a> · <a href="../factory/">Produktion ansehen →</a></p></div></section>`;

const main = `<main id="main"><header class="page-hero"><div class="container"><div class="breadcrumbs"><a href="../index.html">Startseite</a> · Tiny House kaufen</div><div class="eyebrow" style="color:var(--sand)">Direkt vom Hersteller · Stand ${esc(P.updated)}</div><h1>Tiny House kaufen: Preise 2026 direkt vom Hersteller</h1><p>Acht Modelle von ${eur(lo)} bis ${eur(hi)} ab Werk. Lieferung nach Deutschland ab ${eur(deDelivery)}. Gefertigt in ${esc(prod.district)}/${esc(prod.province)}, seit ${H.first_export.year} mehr als ${esc(H.units_shipped_since_2019.replace("+", ""))} Tiny Houses ausgeliefert.</p><div class="hero-actions"><a class="btn btn-primary" href="../konfigurator/">Preis konfigurieren</a><a class="btn btn-light" href="#anfrage">Angebot anfragen</a></div></div></header>` +
  `<section class="section"><div class="container" style="max-width:900px"><div class="notice"><strong>Kurz gesagt:</strong> Ein MODUNERA Tiny House kostet ab Werk ${eur(lo)} bis ${eur(hi)}. Mit Lieferung nach Deutschland beginnt es bei rund ${eur(lo + deDelivery)}. Dazu kommen je nach Grundstück Fundament, Anschlüsse, Genehmigung und die Einfuhrabwicklung.</div></div></section>` +
  `<section class="section"><div class="container"><div class="section-header"><div><div class="eyebrow">Preisliste</div><h2>Alle acht Modelle mit Preis.</h2></div><p>Preisindikationen ab Werk und mit dem Deutschland-Tarif des Konfigurators. Verbindlich ist das schriftliche Angebot.</p></div><div style="overflow-x:auto"><table><thead><tr><th>Modell</th><th>Länge</th><th>Grundriss</th><th>Geeignet für</th><th>Ab Werk</th><th>Mit Lieferung DE</th></tr></thead><tbody>${rows}</tbody></table></div><p style="margin-top:14px"><a href="../modellvergleich/">Alle Modelle im Detail vergleichen →</a></p></div></section>` +
  gallery +
  `<section class="section"><div class="container"><div class="section-header"><div><div class="eyebrow">Lieferung</div><h2>Lieferpreise nach Land.</h2></div><p>Tarife des Konfigurators. Die Route wird für jedes Projekt bestätigt.</p></div><div style="overflow-x:auto"><table><thead><tr><th>Land</th><th>Lieferung</th><th>Günstigstes Modell geliefert</th><th>Hinweis</th></tr></thead><tbody>${countryRows}</tbody></table></div></div></section>` +
  `<section class="section section-soft"><div class="container"><div class="section-header"><div><div class="eyebrow">Gesamtkosten</div><h2>Was im Preis steckt und was nicht.</h2></div><p>Der Werkspreis ist das Haus. Die übrigen Posten hängen vom Grundstück ab und werden vor der Bestellung geklärt.</p></div><div class="benefit-grid">` +
  `<article class="benefit-card"><h3>Im Werkspreis</h3><p>Das Tiny House nach gewähltem Modell, Länge und Ausstattung, gefertigt und abholbereit im Werk.</p></article>` +
  `<article class="benefit-card"><h3>Lieferung</h3><p>Separat ausgewiesen. Deutschland-Tarif im Konfigurator: ${eur(deDelivery)}. Route und Entladung werden je Projekt bestätigt.</p></article>` +
  `<article class="benefit-card"><h3>Fundament oder Stellplatz</h3><p>Je nach Untergrund Punktfundamente, Streifenfundament oder vorbereiteter Stellplatz. Ausführung vor Ort.</p></article>` +
  `<article class="benefit-card"><h3>Anschlüsse</h3><p>Strom, Wasser und Abwasser bis zum Haus. Abhängig davon, was am Grundstück bereits liegt.</p></article>` +
  `<article class="benefit-card"><h3>Genehmigung</h3><p>Gebühren und Unterlagen der zuständigen Bauaufsicht. <a href="../laender/deutschland/">Was in Deutschland zuerst zu klären ist</a>.</p></article>` +
  `<article class="benefit-card"><h3>Einfuhr</h3><p>Einfuhrumsatzsteuer und Zollabwicklung. Die konkrete Behandlung bestätigt Ihre Zollagentur.</p></article></div></div></section>` +
  `<section class="section"><div class="container" style="max-width:900px"><div class="eyebrow">Ablauf</div><h2>So kaufen Sie ein Tiny House bei MODUNERA.</h2><ol class="check-list">` +
  `<li><strong>Modell und Budget wählen.</strong> Im <a href="../konfigurator/">Design Studio</a> Modell, Länge und Ausstattung festlegen und die Preisindikation sehen.</li>` +
  `<li><strong>Grundstück klären.</strong> Nutzung, Genehmigung und Zufahrt mit der Gemeinde abstimmen, bevor Sie bestellen.</li>` +
  `<li><strong>Schriftliches Angebot.</strong> Modell, Ausstattung, Lieferort, Preis und Zeitplan stehen verbindlich auf Papier.</li>` +
  `<li><strong>Fertigung.</strong> Das Haus wird in ${esc(prod.district)}/${esc(prod.province)} gebaut; den Stand sehen Sie im <a href="../customer-portal/">Produktionsstatus</a>.</li>` +
  `<li><strong>Lieferung und Übergabe.</strong> Transport per LKW, Entladung am Grundstück, Übergabe vor Ort.</li></ol></div></section>` +
  `<section class="section section-soft"><div class="container" style="max-width:900px"><div class="eyebrow">Hersteller</div><h2>Wer Ihr Tiny House baut.</h2><p>MODUNERA ist eine Marke der ${esc(C.legal_name)}, gegründet ${H.founded} in ${esc(H.founded_place)}. Die erste Ausfuhr ging ${H.first_export.year} nach ${esc(H.first_export.destination_de)}; seitdem wurden mehr als ${esc(H.units_shipped_since_2019.replace("+", ""))} Tiny Houses ausgeliefert. Vertretungsberechtigt: ${esc(C.representatives)}. Alle Angaben im <a href="../legal/impressum/">Impressum</a>.</p><p><a href="../factory/">Produktion ansehen →</a> · <a href="../projects/">Projekte →</a></p></div></section>` +
  `<section class="section"><div class="container" style="max-width:900px"><div class="eyebrow">Häufige Fragen</div><h2>Tiny House kaufen: die fünf ersten Fragen.</h2>${faq.map(([q, a]) => `<div class="faq-item"><button class="faq-question">${esc(q)}<span>+</span></button><div class="faq-answer"><p>${a}</p></div></div>`).join("")}</div></section>` +
  enquiry + `</main>`;

const ld = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a.replace(/<[^>]+>/g, "") } })) },
    { "@type": "ItemList", name: "MODUNERA Tiny House Modelle mit Preis", itemListElement: models.map((m, i) => ({ "@type": "ListItem", position: i + 1, url: `https://modunera.com/modelle/md-${m.n}/`, name: `MD ${m.n}` })) },
  ],
};
const ldTag = `<script type="application/ld+json" data-money>${JSON.stringify(ld)}</script>`;
const title = `Tiny House kaufen: Preise ab ${eur(lo)} | MODUNERA`;
const desc = `Tiny House direkt vom Hersteller kaufen: 8 Modelle von ${eur(lo)} bis ${eur(hi)} ab Werk, Lieferung nach Deutschland ab ${eur(deDelivery)}. Alle Preise und Zusatzkosten.`;

const html = await readFile(FILE, "utf8");
let next = html.replace(/<main id="main">[\s\S]*?<\/main>/, main)
  .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
  .replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(desc)}$2`)
  .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(title)}$2`)
  .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${esc(desc)}$2`);
next = next.includes("data-money>")
  ? next.replace(/<script type="application\/ld\+json" data-money>[\s\S]*?<\/script>/, ldTag)
  : next.replace("</head>", `${ldTag}</head>`);
if (!next.includes("Alle acht Modelle mit Preis") || !next.includes('id="preisanfrage"')) { console.error("build-money-pages: <main> not found"); process.exit(1); }
const changed = next !== html;
if (changed) await writeFile(FILE, next, "utf8");
console.log(JSON.stringify({ page: "tiny-house-preise/", changed, models: models.length, from: lo, to: hi }));
