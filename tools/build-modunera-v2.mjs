/* ============================================================================
   MODUNERA v2 layer
   ----------------------------------------------------------------------------
   Runs after tools/build-modunera-europe.mjs and owns everything the Europe
   build does not:

     1. one navigation for the whole site. The legacy German pages carried a
        mega-menu while the ~7,257 generated pages carried a flat six-link bar,
        so the country and city landing pages could not reach the models, the
        tools or the 110 guides. Every <nav class="nav"> on the site is replaced
        with the v2 menu.
     2. the pages the site was missing: MD 1-MD 8 comparison, country price
        comparison, tiny-house advantages, and a guide hub with categories that
        finally surfaces the existing German guides.
     3. six new market guides for the Netherlands, Denmark, Luxembourg and
        Switzerland, in German and English.
     4. sitemaps, rebuilt so the new pages are indexed.

   Figures come from data/pricing.json. The build fails if those base prices
   drift from assets/js/configurator.js, so the comparison pages can never
   quote a price the configurator does not charge.
   ============================================================================ */

import { readdir, readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { dirname, extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const BASE = "https://modunera.com/";
const PHONE_DISPLAY = "+90 553 543 5342";
const PHONE_TEL = "+905535435342";
const WA = "905535435342";
const UPDATED = "2026-08-13";
const SKIP_DIRS = new Set([".git", ".github", "node_modules"]);

const esc = (v) => String(v).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const canonicalFor = (file) => BASE + file.replace(/index\.html$/, "");
const rootFor = (file) => (dirname(file) === "." ? "" : "../".repeat(dirname(file).split("/").length));
const waLink = (msg) => `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`;
// German pages group with dots, English pages with commas: "7.000 €" reads as
// seven euros to an English speaker, so the separator has to follow the page language.
const NUM_LOCALE = { de: "de-DE", en: "en-GB", nl: "nl-NL", da: "da-DK", fr: "fr-FR" };
const eur = (n, lang = "de") => new Intl.NumberFormat(NUM_LOCALE[lang] ?? "en-GB").format(n) + " €";

async function put(file, content) {
  const target = join(ROOT, file);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, content, "utf8");
}

async function walk(directory, files = []) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && SKIP_DIRS.has(entry.name)) continue;
    const full = join(directory, entry.name);
    if (entry.isDirectory()) await walk(full, files);
    else files.push(full);
  }
  return files;
}

/* --- shared chrome ------------------------------------------------------- */

const schemas = (list) =>
  list.map((e) => `<script type="application/ld+json">${JSON.stringify(e).replaceAll("<", "\\u003c")}</script>`).join("");

function head({ file, lang, title, description, image = "hero-forest.webp", alternateDe, alternateEn, schema = [] }) {
  const root = rootFor(file);
  const canonical = canonicalFor(file);
  const locale = lang === "de" ? "de_DE" : "en_GB";
  return `<!doctype html><html lang="${lang === "de" ? "de-DE" : "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1"><meta name="theme-color" content="#3A5A40"><link rel="canonical" href="${canonical}">${alternateDe ? `<link rel="alternate" hreflang="de" href="${alternateDe}">` : ""}${alternateEn ? `<link rel="alternate" hreflang="en" href="${alternateEn}">` : ""}${alternateDe ? `<link rel="alternate" hreflang="x-default" href="${alternateDe}">` : ""}<link rel="stylesheet" href="${root}assets/css/styles.css"><link rel="icon" type="image/png" href="${root}assets/brand/modunera-mark-v1.png"><meta property="og:type" content="website"><meta property="og:site_name" content="MODUNERA"><meta property="og:locale" content="${locale}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${canonical}"><meta property="og:image" content="${BASE}assets/images/gallery/${image}"><meta name="twitter:card" content="summary_large_image">${schemas(schema)}</head><body>`;
}

/* --- navigation ----------------------------------------------------------
   One menu for all 14,800+ pages. Dropdown parents are <button> elements, which
   is what assets/js/main.js already wires up, so no script change is needed.
   Exactly one bare "laender/" and one bare "leistungen/" link is emitted, which
   is what tools/validate-modunera.mjs asserts for the homepage.            */

/* Where each language keeps its model pages. The German section keeps the URL it
   has always had; the other four mirror it under a slug from their own language,
   the same way the country and service sections are named. */
const MODEL_PATHS = { de: "modelle", en: "en/models", nl: "nl/modellen", da: "da/modeller", fr: "fr/modeles" };

/* Prices for the menu come from data/pricing.json, so a menu entry can never
   quote a figure the comparison table has moved on from. */
const MENU_PRICING = JSON.parse(await readFile(join(ROOT, "data/pricing.json"), "utf8"));

/* The two sections build-news-v7.mjs and build-production-faq-v7.mjs generate.
   Their hub paths and labels are read from the same data files those generators
   route from, so a renamed hub cannot leave a dead menu entry behind. */
const MENU_NEWS = JSON.parse(await readFile(join(ROOT, "data/news.json"), "utf8")).hubs;
const MENU_PFAQ = JSON.parse(await readFile(join(ROOT, "data/production-faq.json"), "utf8")).hub;

/* The commercial section — /gewerblich/ and /en/commercial/ — from
   data/commercial.json. Six operator segments and a hub. The menu reads the
   same file the pages are rendered from, so a renamed segment cannot leave a
   dead entry behind. Real photographs come from data/site-photos.json; the
   og:image stays the site default because head() resolves it under gallery/. */
const COMMERCIAL = JSON.parse(await readFile(join(ROOT, "data/commercial.json"), "utf8"));
const SITE_PHOTOS = Object.fromEntries(
  JSON.parse(await readFile(join(ROOT, "data/site-photos.json"), "utf8")).photos.map((p) => [p.name, p]),
);
/* The B2B layer's data and menu, loaded here because MENU below reads them.
   English in data/b2b.json, German in data/b2b-de.json — same structure, so
   one set of page functions renders both. Hub routes are not in the data
   files because they are fixed per language: */
const B2B_DATA = {
  en: JSON.parse(await readFile(join(ROOT, "data/b2b.json"), "utf8")),
  de: JSON.parse(await readFile(join(ROOT, "data/b2b-de.json"), "utf8")),
};
const B2B_HUB = {
  en: { solutions: "en/solutions/", work: "en/how-we-work/", concepts: "en/concepts/", countries: "en/countries/", models: "en/models/", home: "en/" },
  de: { solutions: "loesungen/", work: "so-arbeiten-wir/", concepts: "konzepte/", countries: "laender/", models: "modelle/", home: "" },
};
const B2B = B2B_DATA.en;
const proposalPath = (lang) => `${B2B_DATA[lang].proposal.slug}/`;

/* The procurement layer (2026-10-22): product families, industries, company
   pages, procurement FAQ, quick enquiry, French Africa hub. English only, except
   fr_africa. See the _comment in data/b2b-catalog.json for the honesty rules. */
const CAT = JSON.parse(await readFile(join(ROOT, "data/b2b-catalog.json"), "utf8"));
const COMPANY_DATA = JSON.parse(await readFile(join(ROOT, "data/company.json"), "utf8"));
const INDUSTRIES_HUB = "en/industries/";
/* The solution options both enquiry forms share, tagged with the family code a
   family page passes as ?family=, so the form arrives preselected. */
const FAMILY_OPTION = { "Workforce camp": "MOD-WC", "Prefabricated houses": "MOD-PH", "Flat-pack modules": "MOD-FP", "Modular offices": "MOD-OF", "Education building": "MOD-ED", "Healthcare facility building": "MOD-HC", "Resort or hospitality": "MOD-HO" };

const b2bMenu = (lang = "en") => {
  const D = B2B_DATA[lang], H = B2B_HUB[lang], de = lang === "de";
  if (!de) return [
    { label: "Modular solutions", cols: [
      ["Solution families", [
        [H.solutions, "All solutions", "Hospitality, housing, facilities"],
        ...D.solutions.map((s) => [`${s.slug}/`, s.menu[0], s.menu[1]]),
      ]],
      ["Building types", CAT.families.map((f) => [`${f.slug}/`, f.menu[0], f.menu[1]])],
      ["Projects and company", [
        [H.concepts, "Project concepts", "Planning studies, clearly labelled"],
        [H.work, "How we work", "Eight stages from brief to handover"],
        [`${CAT.capability.slug}/`, "Company and capability", "Verified facts, documents, status"],
        [`${CAT.export_logistics.slug}/`, "Export and logistics", "From Türkiye to your site"],
        [`${CAT.procurement_faq.slug}/`, "Procurement FAQ", "Supply models, terms, limits"],
      ]],
    ]},
    { label: "Industries & markets", cols: [
      ["Industries", CAT.industries.map((i) => [`${i.slug}/`, i.menu[0], i.menu[1]])],
      ["Markets", [
        [`${D.regions.africa.slug}/`, "Africa hub", "Projects assessed case by case"],
        [`${CAT.fr_africa.slug}/`, "Afrique (français)", "Projets modulaires en Afrique"],
        [`${D.regions.europe.slug}/`, "Europe", "Precision, standards, four seasons"],
        [H.countries, "Country guidance", "Five European markets"],
        [proposalPath("en"), "Request a proposal", "Tell us what you plan to build"],
      ]],
    ]},
  ];
  return [
    { label: de ? "Lösungen" : "Solutions", menu: [
      [H.solutions, de ? "Alle Lösungen" : "All solutions", de ? "Hospitality, Wohnen, Einrichtungen" : "Hospitality, housing, facilities"],
      ...D.solutions.map((s) => [`${s.slug}/`, s.menu[0], s.menu[1]]),
      [H.concepts, de ? "Projektkonzepte" : "Project concepts", de ? "Planungsstudien, klar gekennzeichnet" : "Planning studies, clearly labelled"],
      [H.work, de ? "So arbeiten wir" : "How we work", de ? "Acht Schritte vom Briefing zur Übergabe" : "Eight stages from brief to handover"],
      [`${D.regions.europe.slug}/`, "Europa", "Präzision, Normen, vier Jahreszeiten"], [`${D.regions.africa.slug}/`, "Afrika", "Für lokale Bedingungen geplant"], [proposalPath("de"), "Projekt anfragen (B2B)", "Was planen Sie zu bauen?"],
    ]},
  ];
};

const commercialMenu = (lang) => [
  [`${COMMERCIAL.hub.slug[lang]}/`, lang === "de" ? "Betreiber-Übersicht" : "Operators overview",
    lang === "de" ? "Camping, Park, Hotel, Marina, Kommune" : "Campsite, park, hotel, marina, municipality"],
  ...COMMERCIAL.segments.map((seg) => [`${seg.slug[lang]}/`, seg[lang].menu[0], seg[lang].menu[1]]),
];

/* Tourism regions — /regionen/ and /en/regions/ — from data/tourism-regions.json.
   A town joins a region by coordinates: inside the region's bounding box and in
   one of its states, read from data/locations.json. Nothing is assigned by
   hand, so the mapping cannot drift from the data it is derived from. */
const REGIONS = JSON.parse(await readFile(join(ROOT, "data/tourism-regions.json"), "utf8"));
const TOWNS = JSON.parse(await readFile(join(ROOT, "data/locations.json"), "utf8"));
const STATE_SLUG = Object.fromEntries(TOWNS.map((t) => [t.state, t.state_slug]));
function regionTowns(region) {
  const [latLo, latHi] = region.bbox.lat, [lngLo, lngHi] = region.bbox.lng;
  const states = new Set(region.states);
  return TOWNS.filter((t) => states.has(t.state) && t.lat >= latLo && t.lat <= latHi && t.lng >= lngLo && t.lng <= lngHi)
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
}
const MENU_SUBS = {
  de: { faq: "60 Fragen vor dem Auftrag", news: "Projekte mit Quelle und Prüfdatum" },
  en: { faq: "60 questions before the order", news: "Projects with source and check date" },
  nl: { faq: "Vragen vóór de opdracht", news: "Projecten met bron en controledatum" },
  da: { faq: "Spørgsmål før ordren", news: "Projekter med kilde og kontroldato" },
  fr: { faq: "Questions avant la commande", news: "Projets avec source et date de vérification" },
};
const pfaqEntry = (lang) => [`${MENU_PFAQ[lang].path}/`, MENU_PFAQ[lang].label, MENU_SUBS[lang].faq];
const newsEntry = (lang) => [`${MENU_NEWS[lang].path}/`, MENU_NEWS[lang].label, MENU_SUBS[lang].news];

const MODEL_SUBS = {
  de: ["Panorama und Loft", "Zwei Lofts für Familien", "Loft plus Zusatzraum", "Loft, Zimmer und Veranda", "Kompakt mit Zusatzraum", "Chalet mit Steildach", "Einstiegsmodell", "Kompakt, gehobene Linie"],
  en: ["Panorama and loft", "Two lofts for families", "Loft plus extra room", "Loft, room and veranda", "Compact with extra room", "Chalet with pitched roof", "Entry model", "Compact, upgraded line"],
  nl: ["Panorama en loft", "Twee lofts voor gezinnen", "Loft plus extra kamer", "Loft, kamer en veranda", "Compact met extra kamer", "Chalet met zadeldak", "Instapmodel", "Compact, hogere afwerking"],
  da: ["Panorama og hems", "To hemse til familier", "Hems plus ekstra rum", "Hems, rum og veranda", "Kompakt med ekstra rum", "Chalet med sadeltag", "Indgangsmodel", "Kompakt, højere udstyr"],
  fr: ["Panorama et mezzanine", "Deux mezzanines pour familles", "Mezzanine et pièce en plus", "Mezzanine, pièce et véranda", "Compact avec pièce en plus", "Chalet à toit à deux pentes", "Modèle d'entrée", "Compact, finition supérieure"],
};

const MODEL_FROM = { de: "ab", en: "from", nl: "vanaf", da: "fra", fr: "à partir de" };

/* MD 1 to MD 8 as menu entries. This is the answer to "show me the models" —
   every language gets the eight of them one click from the header, each with its
   layout and its entry price rather than a bare code. */
function modelMenuEntries(lang) {
  return Array.from({ length: 8 }, (_, i) => {
    const n = i + 1;
    const price = MENU_PRICING.models[`mc${n}`].base_eur;
    return [`${MODEL_PATHS[lang]}/md-${n}/`, `MD ${n}`, `${MODEL_SUBS[lang][i]} · ${MODEL_FROM[lang]} ${eur(price, lang)}`];
  });
}

const MENU = {
  de: {
    skip: "Zum Inhalt springen",
    label: "Hauptnavigation",
    home: "index.html",
    toggle: "Menü öffnen",
    switchTo: "en/",
    cta: "WhatsApp",
    ctaMsg: "Hallo MODUNERA, ich wünsche eine schnelle Ersteinschätzung für mein Tiny-House-Projekt.",
    items: [
      ...b2bMenu("de"),
      { label: "Tiny Houses", cols: [
        ["Modelle ansehen", modelMenuEntries("de")],
        ["Auswählen und planen", [
          ["katalog/", "Alle Modelle", "MD 1 bis MD 8 im Überblick"],
          ["modellvergleich/", "Modellvergleich", "Maße, Grundriss, Preis"],
          ["konfigurator/", "Design Studio", "Live konfigurieren"],
          ["konfigurator/", "Konfigurator", "Budget kalkulieren"],
          ["tiny-house-preise/", "Preise", "Was kostet ein Tiny House"],
          ["preisvergleich/", "Preis je Zielland", "Lieferung einkalkuliert"],
          ["vorteile/", "Vorteile", "Warum ein Tiny House"],
        ]],
        ["Für Betreiber", commercialMenu("de")],
      ]},
      { label: "Länder", menu: [
        ["laender/", "Alle Zielmärkte", "Fünf Länder im Überblick"],
        ["laender/deutschland/", "Deutschland", "Recht, Transport, Regionen"],
        ["laender/niederlande/", "Niederlande", "Omgevingsloket & Provinzen"],
        ["laender/daenemark/", "Dänemark", "Kommune & Regionen"],
        ["laender/luxemburg/", "Luxemburg", "Gemeinde & Kantone"],
        ["laender/schweiz/", "Schweiz", "Kanton & Bewilligung"],
        ["preisvergleich/", "Preisvergleich", "Budget je Zielland"],
        ["regionen/", "Regionen", "Küste, Alpen, Mittelgebirge, Seen"],
        ["standorte/", "Standorte Deutschland", "7.000+ lokale Seiten"],
        newsEntry("de"),
      ]},
      { label: "Vorteile", href: "vorteile/" },
      { label: "Weitere Bauten", menu: [
        ["leistungen/", "Übersicht", "Modul, Stahl, Container, Bungalow, Möbel"],
        ["leistungen/modulbau/", "Modulbau", "Erweiterbare Raummodule"],
        ["leistungen/stahlbau/", "Stahlbau", "Tragende Konstruktionen"],
        ["leistungen/containerbau/", "Containerbau", "Raumcontainer, auch als Leercontainer"],
        ["leistungen/bungalows/", "Bungalows", "Ebenerdige Einheiten"],
        ["leistungen/moebel-nach-mass/", "Möbel nach Maß", "Küchen und Einbauten"],
      ]},
      { label: "Ratgeber", menu: [
        ["ratgeber/", "Ratgeber-Hub", "Alle Beiträge in 9 Kategorien"],
        ["blog/praxis/", "Praxis (täglich)", "Wartung, Schäden, Betrieb — ein Beitrag pro Tag"],
        ["ratgeber/genehmigung-und-recht/", "Genehmigung & Recht", "Bauantrag, Stellplatz, Versicherung"],
        ["ratgeber/kosten-und-finanzierung/", "Kosten & Finanzierung", "Preise, Kauf, Rendite"],
        ["ratgeber/technik-und-konstruktion/", "Technik & Konstruktion", "Rahmen, Dämmung, Haustechnik"],
        ["ratgeber/energie-und-autarkie/", "Energie & Autarkie", "Solar, Speicher, Heizung"],
        ["ratgeber/grundriss-und-innenraum/", "Grundriss & Innenraum", "Zonen, Stauraum, Licht"],
        ["ratgeber/transport-und-import/", "Transport & Import", "Route, Zoll, Entladung"],
        ["ratgeber/nutzung-und-geschaeftsmodell/", "Nutzung & Geschäftsmodell", "Vermietung, Glamping, Rendite"],
        ["ratgeber/vergleich-und-alternativen/", "Vergleich & Alternativen", "Tiny House gegen Alternativen"],
      ]},
      { label: "Blog", menu: [
        ["blog/", "Alle Beiträge", "Tiny-House-Blog, neueste zuerst"],
        ["blog/europa/", "Europa-Guides", "Recht, Transport, Vergleich"],
        ["blog/tiny-house-genehmigung-deutschland/", "Genehmigung in Deutschland", "Bauantrag und Stellplatz"],
        ["blog/tiny-house-preise-kosten/", "Preise & Kosten", "Was ein Projekt wirklich kostet"],
        ["blog/tiny-house-auf-raedern/", "Tiny House auf Rädern", "Zulassung und Transport"],
        ["blog/tiny-house-vier-jahreszeiten/", "Vier Jahreszeiten", "Dämmung, Heizung, Feuchte"],
      ]},
      { label: "FAQ", menu: [
        ["faq/", "Alle Fragen", "160 Antworten zum Tiny House"],
        ["faq/europa/", "Europa-FAQ", "Genehmigung, Zoll, Lieferung"],
        ["fragen/", "Länderfragen", "Antworten je Zielmarkt"],
        ["fragen/deutschland/", "Fragen Deutschland", "20 Antworten"],
        ["fragen/niederlande/", "Fragen Niederlande", "20 Antworten"],
        ["fragen/schweiz/", "Fragen Schweiz", "20 Antworten"],
        pfaqEntry("de"),
      ]},
      { label: "Unternehmen", menu: [
        ["factory/", "Produktion", "Vom Stahl bis zur Übergabe"],
        ["projects/", "Projekte", "Wohnen, Urlaub, Business"],
        ["qualitaet/", "Material & Qualität", "Aufbau und Nachweise"],
        ["nachhaltigkeit/", "Nachhaltigkeit", "Ressourcen und Betrieb"],
        ["standorte/", "Standorte", "7.000+ lokale Seiten"],
        ["downloads/", "Dokumente", "Pläne und technische Daten"],
        ["tools/", "Planungstools", "Vergleich, Lieferung, Grundstück"],
      ]},
      { label: "Kontakt", href: "kontakt/" },
    ],
  },
  en: {
    skip: "Skip to content",
    label: "Main navigation",
    home: "en/",
    toggle: "Open menu",
    switchTo: "",
    cta: "WhatsApp",
    ctaMsg: "Hello MODUNERA, I would like a quick project assessment for a tiny house.",
    items: [
      ...b2bMenu("en"),
      { label: "Tiny houses", cols: [
        ["See the models", modelMenuEntries("en")],
        ["Choose and plan", [
          ["en/models/", "All models", "MD 1 to MD 8 at a glance"],
          ["en/model-comparison/", "Model comparison", "Sizes, layout, price"],
          ["konfigurator/", "Design studio", "Configure live"],
          ["konfigurator/", "Budget calculator", "Indicative total"],
          ["en/price-comparison/", "Price by destination", "Delivery included"],
          ["en/advantages/", "Advantages", "Why a tiny house"],
        ]],
        ["For operators", commercialMenu("en")],
      ]},
      { label: "Countries", menu: [
        ["en/countries/", "All target markets", "Five countries at a glance"],
        ["en/countries/germany/", "Germany", "Rules, transport, regions"],
        ["en/regions/", "Regions", "Coast, Alps, uplands, lakes"],
        ["en/countries/netherlands/", "Netherlands", "Environment and Planning Act"],
        ["en/countries/denmark/", "Denmark", "Municipality and regions"],
        ["en/countries/luxembourg/", "Luxembourg", "Municipal authorisation"],
        ["en/countries/switzerland/", "Switzerland", "Cantonal permits"],
        ["en/price-comparison/", "Price comparison", "Budget by destination"],
        newsEntry("en"),
      ]},
      { label: "Other structures", menu: [
        ["en/services/", "Overview", "Modular, steel, containers, bungalows, furniture"],
        ["en/services/modular-buildings/", "Modular buildings", "Expandable modules"],
        ["en/services/steel-structures/", "Steel structures", "Load-bearing frames"],
        ["en/services/containers/", "Containers", "Built as a unit, shell available"],
        ["en/services/bungalows/", "Bungalows", "Single-level units"],
        ["en/services/bespoke-furniture/", "Bespoke furniture", "Kitchens and built-ins"],
      ]},
      { label: "Guides", menu: [
        ["en/guides/", "Guide hub", "Permits, transport, comparison"],
        ["en/guides/tiny-house-germany-permits/", "Germany permits", "Bauantrag and site rules"],
        ["en/guides/tiny-house-netherlands-permits/", "Netherlands permits", "Omgevingswet and Omgevingsloket"],
        ["en/guides/tiny-house-denmark-permits/", "Denmark permits", "Kommune and byggetilladelse"],
        ["en/guides/tiny-house-switzerland-permits/", "Switzerland permits", "Cantonal approval"],
        ["en/guides/total-budget-tiny-house-europe/", "Total budget", "What a project really costs"],
        ["en/guides/customs-import-turkiye-europe/", "Customs and import", "A.TR, EUR.1, VAT"],
        ["en/guides/tiny-house-transport-turkiye-europe/", "Transport", "Route, permits, unloading"],
      ]},
      { label: "Blog", menu: [
        ["en/blog/", "All articles", "The tiny house blog, newest first"],
        ["en/blog/permits-and-law/", "Permits and law", "Planning, siting, insurance"],
        ["en/blog/costs-and-financing/", "Costs and financing", "Prices, purchase, return"],
        ["en/blog/technology-and-construction/", "Technology and construction", "Frame, insulation, systems"],
        ["en/blog/energy-and-off-grid/", "Energy and off-grid", "Solar, storage, heating"],
        ["en/blog/layout-and-interior/", "Layout and interior", "Zones, storage, light"],
      ]},
      { label: "FAQ", menu: [
        ["en/faq/", "All questions", "Tiny house permits, customs, delivery"],
        ["en/questions/", "Country questions", "Asked and answered per market"],
        ["en/questions/germany/", "Germany questions", "20 answers"],
        ["en/questions/netherlands/", "Netherlands questions", "20 answers"],
        ["en/questions/switzerland/", "Switzerland questions", "20 answers"],
        pfaqEntry("en"),
      ]},
      { label: "Request a proposal", href: "en/request-project-proposal/" },
      { label: "Contact", href: "kontakt/" },
    ],
  },
};


/* The three market locales (nl, da, fr) are defined in data/locales.json and
   generated by tools/build-modunera-locales.mjs. Their menus are derived from the
   same slugs so the two layers cannot drift. */
const LOCALE_DEFS = JSON.parse(await readFile(join(ROOT, "data/locales.json"), "utf8")).locales;
const LANGUAGES = [
  ["de", "Deutsch", "index.html"],
  ["en", "English", "en/"],
  ...Object.entries(LOCALE_DEFS).map(([code, cfg]) => [code, cfg.label, code + "/"]),
];

/* The three locale blogs are generated by tools/build-modunera-depth.mjs from
   data/blog-<code>.json. The menu reads the same files so the two layers cannot
   drift: a renamed category shows up in the navigation on the next build. */
const LOCALE_BLOG_DATA = Object.fromEntries(await Promise.all(["nl", "da", "fr"].map(async (code) =>
  [code, JSON.parse(await readFile(join(ROOT, `data/blog-${code}.json`), "utf8"))])));
const LOCALE_BLOG_SLUGS = Object.fromEntries(Object.entries(LOCALE_BLOG_DATA).map(([code, b]) =>
  [code, b.categories.map((c) => [c.slug, c.name])]));
const LOCALE_BLOG_LABELS = {
  nl: { all: "Alle onderwerpen", sub: "Negen onderwerpen" },
  da: { all: "Alle emner", sub: "Ni emner" },
  fr: { all: "Tous les sujets", sub: "Neuf sujets" },
};

for (const [code, cfg] of Object.entries(LOCALE_DEFS)) {
  const p = cfg.paths;
  MENU[code] = {
    skip: cfg.nav.contact,
    label: cfg.label,
    home: code + "/",
    toggle: cfg.nav.contact,
    switchTo: "",
    cta: "WhatsApp",
    ctaMsg: cfg.wa,
    items: [
      { label: cfg.nav.models, cols: [
        [cfg.labels.models ?? cfg.nav.models, modelMenuEntries(code)],
        [cfg.labels.plan ?? cfg.nav.models, [
          [`${code}/${p.models}/`, cfg.labels.allModels ?? cfg.nav.models, "MD 1 – MD 8"],
          ["konfigurator/", "Design Studio", "MODUNERA"],
          [`${code}/${p.questions}/`, cfg.labels.questions ?? cfg.labels.faq, "MODUNERA"],
        ]],
      ]},
      { label: cfg.nav.countries, menu: [
        [`${code}/${p.countries}/`, cfg.labels.countries, "MODUNERA"],
        ...Object.keys(cfg.countrySlugs).map((c) => [`${code}/${p.countries}/${cfg.countrySlugs[c]}/`, cfg.countryNames[c], "Tiny House"]),
        newsEntry(code),
      ]},
      { label: cfg.nav.services, menu: [
        [`${code}/${p.services}/`, cfg.labels.services, "MODUNERA"],
        ...Object.keys(cfg.serviceSlugs).map((k) => [`${code}/${p.services}/${cfg.serviceSlugs[k]}/`, cfg.serviceNames[k], "MODUNERA"]),
      ]},
      { label: cfg.nav.guides, menu: [
        [`${code}/${p.guides}/`, cfg.labels.guides, "Tiny House"],
        [`${code}/${p.countries}/`, cfg.labels.countries, "Tiny House"],
        [`${code}/${p.models}/`, cfg.labels.allModels ?? cfg.nav.models, "MD 1 – MD 8"],
      ]},
      // each of the three locales has its own blog, written for its own market
      // rather than translated — data/blog-nl.json, blog-da.json, blog-fr.json
      { label: "Blog", menu: [
        [`${code}/blog/`, LOCALE_BLOG_LABELS[code].all, LOCALE_BLOG_LABELS[code].sub],
        ...LOCALE_BLOG_SLUGS[code].slice(0, 5).map(([slug, name]) => [`${code}/blog/${slug}/`, name, "Tiny House"]),
      ]},
      // "FAQ" rather than the spelled-out label: the long forms — Veelgestelde
      // vragen, Ofte stillede spørgsmål, Questions fréquentes — do not fit a bar
      { label: "FAQ", menu: [
        [`${code}/${p.faq}/`, cfg.labels.faq, "Tiny House"],
        [`${code}/${p.questions}/`, cfg.labels.questions ?? cfg.labels.faq, "Tiny House"],
        pfaqEntry(code),
      ]},
      { label: cfg.nav.contact, href: "kontakt/" },
    ],
  };
}

/* Flags drawn inline: no request, no icon font, crisp at 20px. The picker's
   trigger is the flag of the language being read, so it needs no translation. */
const FLAGS = {
  de: '<svg class="flag" viewBox="0 0 5 3" aria-hidden="true"><rect width="5" height="1" fill="#000"/><rect y="1" width="5" height="1" fill="#DD0000"/><rect y="2" width="5" height="1" fill="#FFCE00"/></svg>',
  en: '<svg class="flag" viewBox="0 0 60 30" aria-hidden="true"><rect width="60" height="30" fill="#012169"/><path d="M0 0 60 30M60 0 0 30" stroke="#fff" stroke-width="6"/><path d="M30 0V30M0 15H60" stroke="#fff" stroke-width="10"/><path d="M30 0V30M0 15H60" stroke="#C8102E" stroke-width="6"/></svg>',
  nl: '<svg class="flag" viewBox="0 0 9 6" aria-hidden="true"><rect width="9" height="2" fill="#AE1C28"/><rect y="2" width="9" height="2" fill="#fff"/><rect y="4" width="9" height="2" fill="#21468B"/></svg>',
  da: '<svg class="flag" viewBox="0 0 37 28" aria-hidden="true"><rect width="37" height="28" fill="#C8102E"/><rect x="12" width="4" height="28" fill="#fff"/><rect y="12" width="37" height="4" fill="#fff"/></svg>',
  fr: '<svg class="flag" viewBox="0 0 3 2" aria-hidden="true"><rect width="1" height="2" fill="#002395"/><rect x="1" width="1" height="2" fill="#fff"/><rect x="2" width="1" height="2" fill="#ED2939"/></svg>',
};

/* `alternates` carries the per-language URL of the page being rendered, read from
   the hreflang tags the page already declares. Where a language has an equivalent
   page the picker goes straight to it; otherwise it falls back to that language's
   home, so a switch never lands on a 404. */
function nav(root, lang, alternates = {}) {
  const m = MENU[lang];
  const links = m.items
    .map((item) => {
      if (item.href) return `<a href="${root}${item.href}">${item.label}</a>`;
      const entry = ([href, title, sub]) =>
        `<a href="${root}${href}"><span>${title}</span><small>${sub}</small></a>`;
      // a panel with columns carries the eight models beside the planning links;
      // on a phone the columns stack, so nothing is hidden behind a hover
      if (item.cols) {
        const cols = item.cols
          .map(([heading, entries]) => `<div class="nav-col"><h5>${heading}</h5>${entries.map(entry).join("")}</div>`)
          .join("");
        return `<div class="nav-dropdown"><button type="button">${item.label}</button><div class="nav-menu nav-menu-wide">${cols}</div></div>`;
      }
      const entries = item.menu.map(entry).join("");
      return `<div class="nav-dropdown"><button type="button">${item.label}</button><div class="nav-menu">${entries}</div></div>`;
    })
    .join("");
  const languages = LANGUAGES
    .map(([code, label, href]) => {
      const target = alternates[code] ?? root + href;
      const current = code === lang ? ' aria-current="true"' : "";
      return `<a href="${target}" hreflang="${code}" lang="${code}"${current}>${FLAGS[code]}<span>${label}</span></a>`;
    })
    .join("");
  const picker = `<div class="nav-dropdown lang-dropdown"><button type="button" class="lang-switch" aria-label="Sprache / Language">${FLAGS[lang]}<span class="lang-code">${lang.toUpperCase()}</span></button><div class="nav-menu">${languages}</div></div>`;
  return `<nav class="nav" aria-label="${m.label}"><div class="container nav-inner">${brandLockup(root, root + m.home, lang)}<div class="nav-links">${links}</div>${/* The WhatsApp button is gone from the bar. It was the third copy on the same
      screen: the rail carries it on the left, the dock carries it bottom-right,
      and the menu already has Kontakt. Three buttons for one action is not three
      chances to click, it is a bar with no room left for the menu — and the two
      that remain are the two a reader actually reaches for. */""}
    <div class="nav-actions">${picker}<button class="mobile-toggle" aria-label="${m.toggle}">☰</button></div></div></nav>`;
}

function chrome(root, lang, alternates = {}) {
  const m = MENU[lang];
  return `<a class="skip" href="#main">${m.skip}</a><div class="scroll-progress"></div>${nav(root, lang, alternates)}`;
}

/* --- brand assets ---------------------------------------------------------
   assets/brand/ holds the two master files under their original names plus the
   derivatives tools/generate-brand-assets.py produces from them. The old
   assets/images/modunera-logo.png and modunera-mark.png stay in place as legacy
   until every reference has been verified as gone.                          */

const BRAND = "assets/brand/";
const LOGO = "modunera-master-logo-mountain-v1";
const LOGO_W = 600;
const LOGO_H = 151;
const MARK = "modunera-mark-v1.png";

/* The claim is set in two colours: "Design Your" in the roof colour of the logo
   mark, "Nature" in the palette's green. Splitting it in the markup rather than in
   CSS keeps the two halves selectable and readable as one line. */
const CLAIM = '<span class="claim-a">Design Your</span> <span class="claim-b">Nature</span>';

function brandLockup(root, href, lang) {
  const src = `${root}${BRAND}${LOGO}`;
  const label = lang === "de" ? "MODUNERA Startseite" : "MODUNERA home";
  // Never lazy: the lockup is above the fold on every page. width/height carry the
  // intrinsic ratio so the header reserves its box before the image arrives.
  // The claim rides inside the link so it stays glued to the lockup at every width.
  return `<a class="brand" href="${href}" aria-label="${label}"><img src="${src}-600.png" srcset="${src}-300.png 300w, ${src}-600.png 600w, ${src}-900.png 900w" sizes="(max-width:640px) 168px, 196px" width="${LOGO_W}" height="${LOGO_H}" alt="MODUNERA" decoding="async"><span class="brand-claim">${CLAIM}</span></a>`;
}

/* WhatsApp dock. Replaces the old two-icon rail on every page: a launcher in the
   brand green, and a panel naming what we build so the first message arrives with
   context. It opens itself once per visitor and remembers the dismissal. */
/* Contact marks, drawn inline. The WhatsApp glyph is the official outline so it
   reads as WhatsApp at 26px; the handset replaces the ☎ text character, which
   rendered as a different picture on every platform and as a colour emoji on
   most phones. */
const WA_MARK = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.47-2.39-1.48-.89-.79-1.48-1.76-1.66-2.06-.17-.3-.02-.46.13-.6.14-.14.3-.35.44-.53.15-.17.2-.3.3-.5.1-.19.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.03 1.02-1.03 2.48 0 1.46 1.06 2.87 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.18-1.42-.08-.12-.28-.2-.57-.34M12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.89 9.89-9.89 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.45-4.43 9.89-9.88 9.89m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.69 1.45c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.17-3.48-8.42Z"/></svg>';
const PHONE_MARK = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1.03 1.03 0 0 1 1.05-.25c1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.53c.55 0 1 .45 1 1 0 1.24.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.26 2.2Z"/></svg>';
const CLOSE_MARK = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M6 6l12 12M18 6 6 18"/></svg>';

/* The dock speaks the language of the page it sits on. Everything a visitor
   reads before the first message — what we build, how quickly we answer — is
   translated, so the Dutch and Danish sections no longer open a German panel. */
const DOCK_COPY = {
  de: { dialog: "WhatsApp Kontakt", reply: "Antwort meist am selben Tag", close: "Schließen", intro: "Wir fertigen nach eigener Spezifikation und liefern nach Europa:", cta: "Projekt starten", phone: "Anrufen", open: "WhatsApp öffnen",
    services: ["Tiny Houses", "Modulbau", "Stahlbau", "Containerbau", "Bungalows", "Möbel nach Maß"],
    message: "Hallo MODUNERA. Zielland/Ort: __. Nutzung: __. Personen: __. Budget: __. Bitte senden Sie mir eine Ersteinschätzung." },
  en: { dialog: "WhatsApp contact", reply: "Replies on working days", close: "Close", intro: "We build to our own specification and deliver across Europe:", cta: "Start your project", phone: "Call us", open: "Open WhatsApp",
    services: ["Tiny houses", "Modular buildings", "Steel structures", "Containers", "Bungalows", "Bespoke furniture"],
    message: "Hello MODUNERA. Destination/place: __. Intended use: __. People: __. Budget: __. Please send a first assessment." },
  nl: { dialog: "WhatsApp-contact", reply: "Meestal dezelfde dag antwoord", close: "Sluiten", intro: "Wij bouwen naar eigen specificatie en leveren in heel Europa:", cta: "Start uw project", phone: "Bel ons", open: "WhatsApp openen",
    services: ["Tiny houses", "Modulaire bouw", "Staalconstructies", "Containerbouw", "Bungalows", "Meubels op maat"],
    message: "Hallo MODUNERA. Land/plaats: __. Gebruik: __. Personen: __. Budget: __. Graag een eerste inschatting." },
  da: { dialog: "WhatsApp-kontakt", reply: "Svarer som regel samme dag", close: "Luk", intro: "Vi bygger efter egen specifikation og leverer i hele Europa:", cta: "Start dit projekt", phone: "Ring til os", open: "Åbn WhatsApp",
    services: ["Tiny houses", "Modulbyggeri", "Stålkonstruktioner", "Containerbyggeri", "Bungalower", "Specialfremstillede møbler"],
    message: "Hej MODUNERA. Land/sted: __. Anvendelse: __. Personer: __. Budget: __. Send gerne en første vurdering." },
  fr: { dialog: "Contact WhatsApp", reply: "Réponse le plus souvent le jour même", close: "Fermer", intro: "Nous fabriquons selon notre propre cahier des charges et livrons partout en Europe :", cta: "Démarrer votre projet", phone: "Nous appeler", open: "Ouvrir WhatsApp",
    services: ["Tiny houses", "Construction modulaire", "Structures acier", "Containers", "Bungalows", "Mobilier sur mesure"],
    message: "Bonjour MODUNERA. Pays/lieu : __. Usage : __. Personnes : __. Budget : __. Merci de m'envoyer une première estimation." },
};

function whatsappDock(lang) {
  const c = DOCK_COPY[lang] ?? DOCK_COPY.en;
  const services = c.services.map((s) => `<li>${esc(s)}</li>`).join("");
  return `<div class="wa-dock" id="waDock"><div class="wa-panel" role="dialog" aria-label="${esc(c.dialog)}"><div class="wa-head">${WA_MARK}<div><strong>MODUNERA</strong><span>${esc(c.reply)}</span></div><button class="wa-close" type="button" aria-label="${esc(c.close)}">${CLOSE_MARK}</button></div><div class="wa-body"><p>${esc(c.intro)}</p><ul class="wa-services">${services}</ul><a class="wa-cta" href="${waLink(c.message)}" target="_blank" rel="noopener">${WA_MARK}${esc(c.cta)}</a></div></div><div class="wa-rail"><a class="wa-call" href="tel:${PHONE_TEL}" aria-label="${esc(c.phone)}">${PHONE_MARK}<span class="wa-tip">${esc(c.phone)}</span></a><button class="wa-launch" type="button" aria-label="${esc(c.open)}" aria-expanded="false">${WA_MARK}</button></div></div><script>(function(){var d=document.getElementById("waDock");if(!d)return;var b=d.querySelector(".wa-launch"),c=d.querySelector(".wa-close"),K="modunera-wa-dismissed";function set(o){d.classList.toggle("open",o);b.setAttribute("aria-expanded",o?"true":"false")}b.addEventListener("click",function(){set(!d.classList.contains("open"))});c.addEventListener("click",function(){set(false);try{localStorage.setItem(K,"1")}catch(e){}});try{if(localStorage.getItem(K))return}catch(e){}var t=Math.min(700,Math.round(innerHeight*0.8)),done=false;function onScroll(){if(done||pageYOffset<t)return;done=true;removeEventListener("scroll",onScroll);set(true)}addEventListener("scroll",onScroll,{passive:true})})();</script>`;
}

function footer(root, lang) {
  const de = lang === "de";
  return `<section class="cta-band"><div class="container cta-inner"><div><h2>${de ? "Projekt in 2 Minuten starten." : "Start your project in two minutes."}</h2><p>${de ? "Zielland, Nutzung und Wunschmodell per WhatsApp senden – wir strukturieren den nächsten Schritt." : "Send your country, intended use and preferred model via WhatsApp and we will structure the next step."}</p></div><a class="btn btn-light" href="${waLink(de ? "Hallo MODUNERA, mein Zielland ist: __. Nutzung: __. Wunschgröße/Modell: __. Bitte kontaktieren Sie mich." : "Hello MODUNERA. Destination country: __. Intended use: __. Preferred size/model: __. Please contact me.")}" target="_blank" rel="noopener">${de ? "WhatsApp-Anfrage →" : "WhatsApp enquiry →"}</a></div></section><footer class="footer"><div class="container"><div class="footer-grid"><div>${brandLockup(root, root + (de ? "index.html" : "en/"), lang)}<p>${de ? "Tiny Houses als Kernprodukt. Dazu Modulbau, Stahlbau, Containerbau, Bungalows und maßgefertigte Möbel – direkt aus eigener Produktion für Europa." : "Tiny houses are our core product, complemented by modular buildings, steel structures, containers, bungalows and bespoke furniture for Europe."}</p><a href="tel:${PHONE_TEL}">${PHONE_DISPLAY}</a></div><div><h4>${de ? "Länder" : "Countries"}</h4><a href="${root}${de ? "laender/deutschland/" : "en/countries/germany/"}">${de ? "Deutschland" : "Germany"}</a><a href="${root}${de ? "laender/niederlande/" : "en/countries/netherlands/"}">${de ? "Niederlande" : "Netherlands"}</a><a href="${root}${de ? "laender/daenemark/" : "en/countries/denmark/"}">${de ? "Dänemark" : "Denmark"}</a><a href="${root}${de ? "laender/luxemburg/" : "en/countries/luxembourg/"}">Luxembourg</a><a href="${root}${de ? "laender/schweiz/" : "en/countries/switzerland/"}">${de ? "Schweiz" : "Switzerland"}</a></div><div><h4>${de ? "Vergleichen" : "Compare"}</h4><a href="${root}${de ? "modellvergleich/" : "en/model-comparison/"}">${de ? "Modellvergleich" : "Model comparison"}</a><a href="${root}${de ? "preisvergleich/" : "en/price-comparison/"}">${de ? "Preisvergleich" : "Price comparison"}</a><a href="${root}${de ? "vorteile/" : "en/advantages/"}">${de ? "Vorteile" : "Advantages"}</a><a href="${root}konfigurator/">Design Studio</a></div><div><h4>${de ? "Wissen" : "Knowledge"}</h4><a href="${root}${de ? "ratgeber/" : "en/guides/"}">${de ? "Ratgeber" : "Guides"}</a><a href="${root}${de ? "blog/europa/" : "en/guides/"}">${de ? "Europa-Guides" : "Europe guides"}</a><a href="${root}${de ? "faq/europa/" : "en/faq/"}">FAQ</a><a href="${root}kontakt/">${de ? "Kontakt" : "Contact"}</a></div></div><div class="footer-bottom"><span>© <span data-year>2026</span> MODUNERA · MC TİNY HOUSE LTD. ŞTİ., Erenler/Sakarya. ${de ? "Alle Rechte vorbehalten." : "All rights reserved."}</span><span>${de ? "Hinweise ersetzen keine Behörden-, Rechts-, Steuer- oder Statikberatung." : "Guidance does not replace authority, legal, tax or structural advice."}</span></div></div></footer>${whatsappDock(lang)}<script src="${root}assets/js/main.js"></script></body></html>`;
}

const faqMarkup = (items) =>
  items.map(([q, a]) => `<div class="faq-item"><button class="faq-question">${esc(q)}<span>+</span></button><div class="faq-answer"><p>${esc(a)}</p></div></div>`).join("");

const faqSchema = (items) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
});

const breadcrumb = (trail) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: trail.map(([name, url], i) => ({ "@type": "ListItem", position: i + 1, name, item: BASE + url })),
});

const disclaimer = (de) =>
  `<p class="legal-note">${de ? `Stand ${UPDATED}. Alle Angaben sind unverbindliche Projektorientierung und keine Rechts-, Behörden-, Statik-, Energie- oder Steuerberatung. Preise sind Indikationen ab Werk; verbindlich ist ausschließlich ein geprüftes Angebot.` : `As of ${UPDATED}. All figures are non-binding project guidance and not legal, authority, structural, energy or tax advice. Prices are ex-works indications; only a checked quotation is binding.`}</p>`;

/* --- pricing, checked against the configurator ---------------------------- */

async function loadPricing() {
  const pricing = JSON.parse(await readFile(join(ROOT, "data/pricing.json"), "utf8"));
  // studio.js is what /studio/ and /konfigurator/ actually load; configurator.js is
  // dead code still in the tree, checked too so the two cannot silently diverge.
  const sources = ["assets/js/studio.js", "assets/js/configurator.js"];
  const drift = [];
  for (const source of sources) {
    const js = await readFile(join(ROOT, source), "utf8");
    const name = source.split("/").pop();
    for (const [id, model] of Object.entries(pricing.models)) {
      const found = js.match(new RegExp(id + ":\\{name:'[^']*',base:(\\d+)"));
      if (!found) drift.push(`${id}: not found in ${name}`);
      else if (Number(found[1]) !== model.base_eur) drift.push(`${id}: ${name} ${found[1]} vs pricing.json ${model.base_eur}`);
    }
    for (const [code, d] of Object.entries(pricing.delivery)) {
      if (!d.tariff) continue;
      const found = js.match(new RegExp("[{,]" + d.tariff + ":(\\d+)"));
      if (!found) drift.push(`delivery ${code}: tariff "${d.tariff}" not found in ${name}`);
      else if (Number(found[1]) !== d.eur) drift.push(`delivery ${code}: ${name} ${found[1]} vs pricing.json ${d.eur}`);
    }
  }
  if (drift.length) throw new Error("pricing.json has drifted from the configurator sources:\n  " + drift.join("\n  "));
  return pricing;
}

const COUNTRY_LABELS = {
  DE: { de: "Deutschland", en: "Germany", deSlug: "deutschland", enSlug: "germany" },
  NL: { de: "Niederlande", en: "Netherlands", deSlug: "niederlande", enSlug: "netherlands" },
  DK: { de: "Dänemark", en: "Denmark", deSlug: "daenemark", enSlug: "denmark" },
  LU: { de: "Luxemburg", en: "Luxembourg", deSlug: "luxemburg", enSlug: "luxembourg" },
  CH: { de: "Schweiz", en: "Switzerland", deSlug: "schweiz", enSlug: "switzerland" },
};

/* --- commercial section --------------------------------------------------- */

function sitePhoto(name, lang, fallbackAlt) {
  const p = SITE_PHOTOS[name];
  const f = p?.files.find((x) => /-1200\.webp$/.test(x.file)) ?? p?.files.find((x) => /-1100\.webp$/.test(x.file));
  if (!f) return null;
  const [w, h] = f.px.split("x").map(Number);
  return { src: f.file, w, h, alt: lang === "de" ? p.alt_de : fallbackAlt };
}

/* The same form the location pages carry (tools/build-location-enquiry.mjs):
   same Netlify form name, same field names, same consent wording, so a lead
   from a campsite lands beside a lead from a town page. Two differences for
   operators: the use is preset from the segment, and a units field asks how
   many — the one qualifying question a private buyer never has to answer. */
function enquiryForm(lang, root, preset) {
  const de = lang === "de";
  const t = de ? {
    eyebrow: "Anfrage", h2: "Was ist geplant?",
    lead: "Beschreiben Sie das Vorhaben in zwei Sätzen. Sie bekommen eine Ersteinschätzung zu Modell, Lieferweg und den nächsten Schritten — keine automatische Preisliste.",
    name: "Name", email: "E-Mail", phone: "Telefon / WhatsApp", place: "Standort / Ort", units: "Anzahl Einheiten",
    unitOptions: ["1", "2–4", "5–10", "11–25", "mehr als 25"],
    project: "Ihr Vorhaben", submit: "Anfrage senden",
    consent: `Ich bin einverstanden, dass meine Angaben zur Bearbeitung meiner Anfrage gespeichert werden. Details in der <a href="${root}legal/datenschutz/" style="text-decoration:underline">Datenschutzerklärung</a>.`,
    note: "Pflichtfelder sind nur Name und E-Mail. Nach dem Absenden öffnet sich zusätzlich WhatsApp mit einer vorbereiteten Nachricht, falls Sie dort weiterschreiben möchten.",
  } : {
    eyebrow: "Enquiry", h2: "What are you planning?",
    lead: "Describe the project in two sentences. You get a first assessment of model, delivery route and the next steps — not an automated price list.",
    name: "Name", email: "E-mail", phone: "Phone / WhatsApp", place: "Site / place", units: "Number of units",
    unitOptions: ["1", "2–4", "5–10", "11–25", "more than 25"],
    project: "Your project", submit: "Send enquiry",
    consent: `I agree that my details may be stored in order to handle my enquiry. Details in the <a href="${root}en/legal/privacy/" style="text-decoration:underline">privacy notice</a>.`,
    note: "Only name and e-mail are required. After sending, WhatsApp also opens with a prepared message in case you would rather continue there.",
  };
  return `<section class="section section-soft" id="anfrage"><div class="container">` +
    `<form class="editorial-copy" data-lead-form name="projektanfrage" method="POST" data-netlify="true" netlify-honeypot="bot-field">` +
    `<input type="hidden" name="form-name" value="projektanfrage">` +
    `<input type="hidden" name="Nutzung" value="${esc(preset)}">` +
    /* Netlify registers ONE field list per form name and drops any posted field
       that is not on it — which list wins depends on which page it parsed first.
       Every variant of projektanfrage therefore carries the same nine fields,
       hidden where the page has no use for them. */
    `<input type="hidden" name="Budget" value="">` +
    `<p style="display:none"><label>Bitte frei lassen<input name="bot-field"></label></p>` +
    `<div class="eyebrow">${t.eyebrow} · ${esc(preset)}</div><h2>${t.h2}</h2><p>${t.lead}</p>` +
    `<div class="form-grid">` +
    `<div class="field"><label>${t.name}</label><input name="Name" required></div>` +
    `<div class="field"><label>${t.email}</label><input name="E-Mail" type="email" required></div>` +
    `<div class="field"><label>${t.phone}</label><input name="Telefon"></div>` +
    `<div class="field"><label>${t.place}</label><input name="Lieferort"></div>` +
    `<div class="field"><label>${t.units}</label><select name="Einheiten">${t.unitOptions.map((o) => `<option>${o}</option>`).join("")}</select></div>` +
    `<div class="field full"><label>${t.project}</label><textarea name="Projekt" rows="4"></textarea></div>` +
    `</div>` +
    `<div class="save-bar"><div class="field" style="grid-column:1/-1"><label style="display:flex;gap:10px;align-items:flex-start;font-weight:400">` +
    `<input type="checkbox" name="Einwilligung" value="ja" required style="margin-top:5px"><span>${t.consent}</span></label></div>` +
    `<button class="btn btn-primary">${t.submit}</button></div>` +
    `<p class="legal-note">${t.note}</p></form></div></section>`;
}

const commercialSchema = (file, title, description, lang, trail, faq) => [
  { "@context": "https://schema.org", "@type": "WebPage", name: title, url: canonicalFor(file), description, dateModified: UPDATED, inLanguage: lang === "de" ? "de-DE" : "en" },
  breadcrumb(trail),
  faqSchema(faq),
];

function commercialHubPage(lang) {
  const de = lang === "de";
  const hub = COMMERCIAL.hub; const c = hub[lang];
  const file = `${hub.slug[lang]}/index.html`;
  const root = rootFor(file);
  const photo = sitePhoto(hub.photo, lang, c.h1);
  const trail = de ? [["MODUNERA", ""], ["Für Betreiber", "gewerblich/"]] : [["MODUNERA", "en/"], ["For operators", "en/commercial/"]];
  const cards = COMMERCIAL.segments.map((seg) =>
    `<a class="state-card" href="${root}${seg.slug[lang]}/"><span>${esc(seg[lang].menu[1])}</span><h3>${esc(seg[lang].menu[0])}</h3><p>${esc(seg[lang].card)}</p></a>`).join("");
  const why = c.why.map(([h, p], i) =>
    `<div class="benefit"><span class="benefit-number">0${i + 1}</span><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join("");
  return head({ file, lang, title: c.title, description: c.description,
      alternateDe: canonicalFor(`${hub.slug.de}/index.html`), alternateEn: canonicalFor(`${hub.slug.en}/index.html`),
      schema: commercialSchema(file, c.title, c.description, lang, trail, c.faq) }) +
    chrome(root, lang) +
    `<main id="main"><header class="location-hero"><img src="${root}${photo.src}" width="${photo.w}" height="${photo.h}" alt="${esc(photo.alt)}"><div class="location-hero-overlay"></div><div class="container location-hero-content">` +
    `<div class="breadcrumbs">${trail.map(([n, u], i) => i === trail.length - 1 ? esc(n) : `<a href="${root}${u || (de ? "index.html" : "en/")}">${esc(n)}</a>`).join(" · ")}</div>` +
    `<span class="hero-kicker">MODUNERA · ${de ? "Gewerblich" : "Commercial"}</span><h1>${esc(c.h1)}</h1><p>${esc(c.lead)}</p>` +
    `<div class="hero-actions"><a class="btn btn-primary" href="#anfrage">${de ? "Projekt anfragen" : "Enquire about a project"}</a><a class="btn btn-light" href="${root}${de ? "katalog/" : "en/models/"}">${de ? "Modelle ansehen" : "See the models"}</a></div></div></header>` +
    `<section class="section section-tight"><div class="container"><div class="answer-box"><strong>${de ? "Direkte Antwort" : "Direct answer"}</strong><p>${esc(c.answer)}</p></div></div></section>` +
    `<section class="section"><div class="container"><div class="section-header"><div><div class="eyebrow">${de ? "Betreiber" : "Operators"}</div><h2>${esc(c.intro_h2)}</h2></div></div><div class="editorial-copy">${c.intro_p.map((p) => `<p>${esc(p)}</p>`).join("")}</div></div></section>` +
    `<section class="section section-soft"><div class="container"><div class="section-header"><div><div class="eyebrow">${de ? "Sechs Segmente" : "Six segments"}</div><h2>${esc(c.segments_h2)}</h2></div></div><div class="state-grid">${cards}</div></div></section>` +
    `<section class="section"><div class="container"><div class="section-header"><div><div class="eyebrow">${de ? "Planung" : "Planning"}</div><h2>${esc(c.why_h2)}</h2></div></div><div class="benefit-grid">${why}</div></div></section>` +
    `<section class="section section-soft"><div class="container"><div class="section-header"><div><div class="eyebrow">FAQ</div><h2>${de ? "Schnelle Antworten, klare Grenzen." : "Fast answers, clear limits."}</h2></div></div><div class="faq-list">${faqMarkup(c.faq)}</div></div></section>` +
    enquiryForm(lang, root, de ? "Gewerblich / Betreiber" : "Commercial / operator") +
    `</main>` + footer(root, lang);
}

function commercialSegmentPage(seg, lang) {
  const de = lang === "de";
  const c = seg[lang];
  const file = `${seg.slug[lang]}/index.html`;
  const root = rootFor(file);
  const photo = sitePhoto(seg.photo, lang, c.h1);
  const hub = COMMERCIAL.hub;
  const trail = de
    ? [["MODUNERA", ""], ["Für Betreiber", `${hub.slug.de}/`], [c.menu[0], `${seg.slug.de}/`]]
    : [["MODUNERA", "en/"], ["For operators", `${hub.slug.en}/`], [c.menu[0], `${seg.slug.en}/`]];
  const sections = c.sections.map((sec) => `<h2>${esc(sec.h2)}</h2>${sec.p.map((p) => `<p>${esc(p)}</p>`).join("")}`).join("");
  const clarify = c.clarify.map((i) => `<li>${esc(i)}</li>`).join("");
  const related = seg.related.map((href) => `<a class="btn btn-outline" href="${root}${href}">${esc(href.replace(/\/$/, "").split("/").pop().replace(/-/g, " "))}</a>`).join("");
  const others = COMMERCIAL.segments.filter((o) => o.id !== seg.id).map((o) =>
    `<a class="state-card" href="${root}${o.slug[lang]}/"><span>${esc(o[lang].menu[1])}</span><h3>${esc(o[lang].menu[0])}</h3><p>${esc(o[lang].card)}</p></a>`).join("");
  return head({ file, lang, title: c.title, description: c.description,
      alternateDe: canonicalFor(`${seg.slug.de}/index.html`), alternateEn: canonicalFor(`${seg.slug.en}/index.html`),
      schema: commercialSchema(file, c.title, c.description, lang, trail, c.faq) }) +
    chrome(root, lang) +
    `<main id="main"><header class="location-hero"><img src="${root}${photo.src}" width="${photo.w}" height="${photo.h}" alt="${esc(photo.alt)}"><div class="location-hero-overlay"></div><div class="container location-hero-content">` +
    `<div class="breadcrumbs">${trail.map(([n, u], i) => i === trail.length - 1 ? esc(n) : `<a href="${root}${u || (de ? "index.html" : "en/")}">${esc(n)}</a>`).join(" · ")}</div>` +
    `<span class="hero-kicker">MODUNERA · ${esc(c.menu[0])}</span><h1>${esc(c.h1)}</h1><p>${esc(c.lead)}</p>` +
    `<div class="hero-actions"><a class="btn btn-primary" href="#anfrage">${de ? "Projekt anfragen" : "Enquire about a project"}</a><a class="btn btn-light" href="${root}${de ? "modellvergleich/" : "en/model-comparison/"}">${de ? "Modelle vergleichen" : "Compare models"}</a></div></div></header>` +
    `<section class="section section-tight"><div class="container"><div class="data-strip"><div><span>${de ? "Modelle" : "Models"}</span><strong>MD 1–MD 8</strong></div><div><span>${de ? "Grundbreite" : "Base width"}</span><strong>2,55 m</strong></div><div><span>${de ? "Lieferung" : "Delivery"}</span><strong>${de ? "je Projekt geplant" : "planned per project"}</strong></div><div><span>${de ? "Einheiten" : "Units"}</span><strong>${de ? "mehrere je Vorhaben" : "several per job"}</strong></div></div>` +
    `<div class="answer-box"><strong>${de ? "Direkte Antwort" : "Direct answer"}</strong><p>${esc(c.answer)}</p></div></div></section>` +
    `<section class="section"><div class="container"><div class="editorial-copy">${sections}</div></div></section>` +
    `<section class="section section-soft"><div class="container"><div class="section-header"><div><div class="eyebrow">${de ? "Checkliste" : "Checklist"}</div><h2>${esc(c.clarify_h2)}</h2></div></div><ul class="check-list">${clarify}</ul>` +
    `<p class="legal-note">${de ? "Vertiefung in den bestehenden Leitfäden:" : "Further reading in the existing guides:"}</p><div class="hero-actions">${related}</div></div></section>` +
    `<section class="section"><div class="container"><div class="section-header"><div><div class="eyebrow">FAQ · ${esc(c.menu[0])}</div><h2>${de ? "Schnelle Antworten, klare Grenzen." : "Fast answers, clear limits."}</h2></div></div><div class="faq-list">${faqMarkup(c.faq)}</div></div></section>` +
    enquiryForm(lang, root, seg.preset[lang]) +
    `<section class="section section-soft"><div class="container"><div class="section-header"><div><div class="eyebrow">${de ? "Andere Betreiber" : "Other operators"}</div><h2>${de ? "Weitere Betreiberarten" : "Other operator types"}</h2></div></div><div class="state-grid">${others}</div></div></section>` +
    `</main>` + footer(root, lang);
}

/* --- tourism regions ------------------------------------------------------ */

const regionSchema = (file, title, description, lang, trail, faq) => [
  { "@context": "https://schema.org", "@type": "WebPage", name: title, url: canonicalFor(file), description, dateModified: UPDATED, inLanguage: lang === "de" ? "de-DE" : "en" },
  breadcrumb(trail),
  ...(faq?.length ? [faqSchema(faq)] : []),
];

const segmentById = (id) => COMMERCIAL.segments.find((seg) => seg.id === id);

function regionIndexPage(lang) {
  const de = lang === "de";
  const file = de ? "regionen/index.html" : "en/regions/index.html";
  const root = rootFor(file);
  const title = de ? "Tiny House nach Region: Küste, Alpen, Mittelgebirge, Seen | MODUNERA" : "Tiny house by region: coast, Alps, uplands, lakes | MODUNERA";
  const description = de
    ? "Zehn Landschaften Deutschlands und was sie von einem Tiny House verlangen: Ostsee und Nordsee, Schwarzwald, Allgäu, Alpen, Bodensee, Eifel, Harz, Seenplatte, Heide — mit den Orten, die dazugehören."
    : "Ten German landscapes and what they demand of a tiny house: Baltic and North Sea, Black Forest, Allgäu, Alps, Lake Constance, Eifel, Harz, lake district, heath — with the places that belong to them.";
  const trail = de ? [["MODUNERA", ""], ["Regionen", "regionen/"]] : [["MODUNERA", "en/"], ["Regions", "en/regions/"]];
  const cards = REGIONS.regions.map((r) => {
    const n = regionTowns(r).length;
    return `<a class="state-card" href="${root}${de ? "regionen/" : "en/regions/"}${r.slug[lang]}/"><span>${n} ${de ? "Orte" : "places"}</span><h3>${esc(r.name[lang])}</h3><p>${esc(r[lang].lead.split(". ")[0])}.</p></a>`;
  }).join("");
  return head({ file, lang, title, description,
      alternateDe: canonicalFor("regionen/index.html"), alternateEn: canonicalFor("en/regions/index.html"),
      schema: regionSchema(file, title, description, lang, trail) }) +
    chrome(root, lang) +
    `<main id="main"><section class="page-hero"><div class="container"><div class="breadcrumbs">${trail.map(([n, u], i) => i === trail.length - 1 ? esc(n) : `<a href="${root}${u || (de ? "index.html" : "en/")}">${esc(n)}</a>`).join(" · ")}</div>` +
    `<div class="eyebrow">${de ? "Zehn Landschaften" : "Ten landscapes"}</div><h1>${de ? "Tiny House nach Region" : "Tiny house by region"}</h1>` +
    `<p>${de ? "Die Ortsseiten sind nach Bundesland geordnet. Menschen suchen nach Landschaft: Küste, Berg, See, Wald. Diese Seiten ordnen die Orte so, wie gesucht wird — und sagen, was jede Landschaft von einer Einheit verlangt." : "The town pages are organised by state. People search by landscape: coast, mountain, lake, forest. These pages organise the places the way people search — and say what each landscape demands of a unit."}</p></div></section>` +
    `<section class="section"><div class="container"><div class="state-grid">${cards}</div>` +
    `<p class="legal-note">${de ? "Die Zuordnung der Orte ist geografisch abgeleitet, nicht amtlich. Was an einem Standort gilt, steht auf der Seite seines Bundeslandes mit amtlicher Quelle." : "The assignment of places is derived geographically, not official. What applies at a site is on its state page, with the official source."}</p></div></section>` +
    `</main>` + footer(root, lang);
}

function regionPage(region, lang) {
  const de = lang === "de";
  const c = region[lang];
  const file = de ? `regionen/${region.slug.de}/index.html` : `en/regions/${region.slug.en}/index.html`;
  const root = rootFor(file);
  const photo = sitePhoto(region.photo, lang, c.h1);
  const towns = regionTowns(region);
  const trail = de
    ? [["MODUNERA", ""], ["Regionen", "regionen/"], [region.name.de, `regionen/${region.slug.de}/`]]
    : [["MODUNERA", "en/"], ["Regions", "en/regions/"], [region.name.en, `en/regions/${region.slug.en}/`]];
  const sections = c.sections.map((sec) => `<h2>${esc(sec.h2)}</h2>${sec.p.map((p) => `<p>${esc(p)}</p>`).join("")}`).join("");
  const states = region.states.map((st) => `<a class="btn btn-outline" href="${root}standorte/${STATE_SLUG[st]}/">${esc(st)}</a>`).join("");
  const segs = region.segments.map(segmentById).filter(Boolean).map((seg) =>
    `<a class="state-card" href="${root}${seg.slug[lang]}/"><span>${esc(seg[lang].menu[1])}</span><h3>${esc(seg[lang].menu[0])}</h3><p>${esc(seg[lang].card)}</p></a>`).join("");
  /* Largest places first (population where the data has it), the first 48 visible,
     the rest behind a <details> — 275 cards in a row is a wall on a phone, and
     every link stays in the document for the crawler either way. */
  const VISIBLE = 48;
  const ranked = [...towns].sort((a, b) => (b.population ?? 0) - (a.population ?? 0) || a.name.localeCompare(b.name, "de"));
  const card = (t) => `<a class="place-link" href="${root}${t.path}"><strong>${esc(t.name)}</strong><span>${esc(t.state)}</span></a>`;
  const places = `<div class="places-list">${ranked.slice(0, VISIBLE).map(card).join("")}</div>` +
    (ranked.length > VISIBLE
      ? `<details class="place-more"><summary>${de ? `Alle ${ranked.length} Orte anzeigen` : `Show all ${ranked.length} places`}</summary><div class="places-list">${ranked.slice(VISIBLE).map(card).join("")}</div></details>`
      : "");
  const others = REGIONS.regions.filter((r) => r !== region).map((r) =>
    `<a class="state-card" href="${root}${de ? "regionen/" + r.slug.de : "en/regions/" + r.slug.en}/"><span>${regionTowns(r).length} ${de ? "Orte" : "places"}</span><h3>${esc(r.name[lang])}</h3></a>`).join("");
  return head({ file, lang, title: c.title, description: c.description,
      alternateDe: canonicalFor(`regionen/${region.slug.de}/index.html`), alternateEn: canonicalFor(`en/regions/${region.slug.en}/index.html`),
      schema: regionSchema(file, c.title, c.description, lang, trail) }) +
    chrome(root, lang) +
    `<main id="main"><header class="location-hero"><img src="${root}${photo.src}" width="${photo.w}" height="${photo.h}" alt="${esc(photo.alt)}"><div class="location-hero-overlay"></div><div class="container location-hero-content">` +
    `<div class="breadcrumbs">${trail.map(([n, u], i) => i === trail.length - 1 ? esc(n) : `<a href="${root}${u || (de ? "index.html" : "en/")}">${esc(n)}</a>`).join(" · ")}</div>` +
    `<span class="hero-kicker">MODUNERA · ${esc(region.name[lang])}</span><h1>${esc(c.h1)}</h1><p>${esc(c.lead)}</p>` +
    `<div class="hero-actions"><a class="btn btn-primary" href="${root}${de ? "gewerblich/" : "en/commercial/"}">${de ? "Für Betreiber" : "For operators"}</a><a class="btn btn-light" href="${root}${de ? "modellvergleich/" : "en/model-comparison/"}">${de ? "Modelle vergleichen" : "Compare models"}</a></div></div></header>` +
    `<section class="section section-tight"><div class="container"><div class="data-strip"><div><span>${de ? "Orte in der Region" : "Places in the region"}</span><strong>${towns.length}</strong></div><div><span>${de ? "Bundesländer" : "States"}</span><strong>${region.states.length}</strong></div><div><span>${de ? "Modelle" : "Models"}</span><strong>MD 1–MD 8</strong></div><div><span>${de ? "Grundbreite" : "Base width"}</span><strong>2,55 m</strong></div></div>` +
    `<div class="answer-box"><strong>${de ? "Direkte Antwort" : "Direct answer"}</strong><p>${esc(c.answer)}</p></div></div></section>` +
    `<section class="section"><div class="container"><div class="editorial-copy">${sections}</div>` +
    `<p class="legal-note">${de ? "Was planungsrechtlich gilt, steht mit amtlicher Quelle auf der Seite des Bundeslandes:" : "What applies under planning law is on the state page, with the official source:"}</p><div class="hero-actions">${states}</div></div></section>` +
    `<section class="section section-soft"><div class="container"><div class="section-header"><div><div class="eyebrow">${de ? "Betreiber" : "Operators"}</div><h2>${de ? "Wer hier typischerweise plant" : "Who typically plans here"}</h2></div></div><div class="state-grid">${segs}</div></div></section>` +
    `<section class="section"><div class="container"><div class="section-header"><div><div class="eyebrow">${de ? "Orte" : "Places"}</div><h2>${de ? `${towns.length} Orte in der Region ${esc(region.name.de)}` : `${towns.length} places in the ${esc(region.name.en)} region`}</h2></div>` +
    `<p>${de ? "Geografisch abgeleitete Zuordnung über Koordinaten und Bundesland — eine Orientierung, keine amtliche Gebietsabgrenzung." : "Assigned geographically by coordinates and state — an orientation, not an official boundary. The town pages are in German."}</p></div>${places}</div></section>` +
    `<section class="section section-soft"><div class="container"><div class="section-header"><div><div class="eyebrow">${de ? "Andere Regionen" : "Other regions"}</div><h2>${de ? "Weitere Landschaften" : "Other landscapes"}</h2></div></div><div class="state-grid">${others}</div></div></section>` +
    `</main>` + footer(root, lang);
}

/* --- B2B layer: solutions, how we work, concepts, Europe/Africa, proposal ---
   From data/b2b.json (en) and data/b2b-de.json (de). Every page states what
   it is: a solution family, a planning study (project_status concept_unbuilt),
   a region under assessment. No page names a delivered project, an operator,
   a capacity or a certificate, because none has evidence in the repository.
   The plan diagrams are schematic SVG drawn here — rectangles on a grid —
   and captioned as schematic, so a reader cannot take them for a render of
   something that exists. Each page passes its counterpart to head() and is
   listed for build-hreflang-v7.mjs through b2bPairs(). */
const UI = {
  en: {
    home: "MODUNERA", solutions: "Solutions", concepts: "Project concepts", work: "How we work", proposal: "Request a project proposal",
    scope: "Scope", nextStep: "Next step", directAnswer: "Direct answer", sectors: "Sectors", studies: "Planning studies",
    scopeLine: "Scope line", responsibility: "Responsibility",
    baseWidth: "Base width", unitLength: "Unit length", upTo: "up to 9,70 m", structure: "Structure", steel: "Steel frame", delivery: "Delivery", deliveryVal: "Road · Ro-Ro · sea",
    whoFor: "Who this is for", whoForH2: "Who typically plans this", types: "Solution types in this family", planSupply: "Planning and supply", planSupplyH2: "What we can help you plan or supply",
    configs: "Typical configurations", configsH2: "Three scales, as examples", configsP: "Every figure here is illustrative. A real configuration follows the site, the permit and the operator's programme.",
    scale: "Scale", composition: "Composition", status: "Status", readiness: "Site readiness and permissions", readinessH2: "What a site needs before a unit arrives", climate: "Climate, energy and infrastructure options",
    exclusions: "Scope and exclusions", exclusionsH2: "Who does what", exclusionsP: "The same table on every solution page, because the same questions come up in every project.",
    faq: "Buyer FAQ", faqH2: "Fast answers, clear limits.", others: "Other solution families", othersH2: "Also planned this way",
    projectDev: "Project development", who: "Who", notThis: "What this is not",
    notThisP: "Not an automated process, not a fixed programme and not a guarantee. The stages are the order in which questions get answered; how long each takes depends on the site, the country and the client's own decisions.",
    conceptsEyebrow: "Concepts, not built references", verified: "Verified projects",
    verifiedP: "There is no verified MODUNERA project of this scale to show yet. When there is, it appears under its own status — completed, under construction or contracted, verified — with the client's written permission, and never before.",
    study: "Planning study", figuresNote: "every figure illustrative, to be validated against a real site", layoutIdea: "Layout idea", layoutH2: "How the modules sit on the site",
    mix: "Module mix", mixH2: "What the concept is made of", module: "Module", count: "Count", note: "Note", phasing: "Phasing",
    limits: "Scope limits", limitsH2: "What this study does not settle", photo: "Photograph", photoH2: "A real unit, for scale",
    photoP: "The photograph shows a MODUNERA unit in production or delivered — the module the concept counts in. It is not an image of the concept.",
    planning: (n) => `Planning something like the ${n.toLowerCase()}?`, otherStudies: "Other studies", otherConcepts: "Other concepts",
    diagramCaption: (l, n) => `Schematic concept diagram, drawn to count modules and show a layout idea: ${l} (${n} unit positions shown). Not a site plan, not a render, not a built project.`,
    diagramAria: "Schematic plan", photoAlt: (n) => `A MODUNERA unit — photograph, not the ${n} concept`,
    markets: "Markets", tiersH2: "Three tiers, one rule: assessed per project", tiersP: "An internal sales priority, not a list of offices or approvals.", countryPages: "Country pages with permit sources and delivery figures:",
    europeCta: "Discuss a European project", countryGuidance: "Country guidance", planningEurope: "Planning in Europe?",
    africaCta: "Discuss an African project", facilities: "Facilities", underAssessment: "Under assessment", design: "Design", axesP: "Design evaluation axes, not verified performance and not certificates.", logistics: "Logistics", planningAfrica: "Planning in Africa?",
    choose: "Please choose", step: "Step", review: "Review and consent", reviewP: "Check your entries with Back, then send. Required fields are marked with *.", back: "Back", cont: "Continue", leaveEmpty: "Leave this empty",
    received: "Request received.", beforeSend: "Before you send", beforeSendP: "What a proposal prices and what it leaves to the site, the client or local professionals.",
    status_concept_unbuilt: "Concept — not built", status_illustrative_example: "Illustrative example", status_completed_verified: "Completed, verified", status_under_construction_verified: "Under construction, verified", status_contracted_verified: "Contracted, verified",
    countries: [["Germany", "en/countries/germany/"], ["Netherlands", "en/countries/netherlands/"], ["Denmark", "en/countries/denmark/"], ["Luxembourg", "en/countries/luxembourg/"], ["Switzerland", "en/countries/switzerland/"]],
    facilitiesHref: "en/solutions/prefabricated-facilities/",
  },
  de: {
    home: "MODUNERA", solutions: "Lösungen", concepts: "Projektkonzepte", work: "So arbeiten wir", proposal: "Projektanfrage stellen",
    scope: "Umfang", nextStep: "Nächster Schritt", directAnswer: "Direkte Antwort", sectors: "Branchen", studies: "Planungsstudien",
    scopeLine: "Leistung", responsibility: "Zuständigkeit",
    baseWidth: "Grundbreite", unitLength: "Einheitenlänge", upTo: "bis 9,70 m", structure: "Tragwerk", steel: "Stahlrahmen", delivery: "Lieferung", deliveryVal: "Straße · Ro-Ro · See",
    whoFor: "Für wen", whoForH2: "Wer so etwas typischerweise plant", types: "Lösungsarten in dieser Familie", planSupply: "Planung und Lieferung", planSupplyH2: "Wobei wir planen und was wir liefern können",
    configs: "Typische Konfigurationen", configsH2: "Drei Größenordnungen, als Beispiele", configsP: "Jede Zahl hier ist beispielhaft. Eine echte Konfiguration folgt dem Standort, der Genehmigung und dem Programm des Betreibers.",
    scale: "Größe", composition: "Zusammensetzung", status: "Status", readiness: "Standortvorbereitung und Genehmigungen", readinessH2: "Was ein Standort braucht, bevor eine Einheit ankommt", climate: "Klima, Energie und Infrastruktur",
    exclusions: "Umfang und Ausschlüsse", exclusionsH2: "Wer macht was", exclusionsP: "Dieselbe Tabelle auf jeder Lösungsseite, weil in jedem Projekt dieselben Fragen kommen.",
    faq: "Fragen von Käufern", faqH2: "Schnelle Antworten, klare Grenzen.", others: "Weitere Lösungsfamilien", othersH2: "Ebenso geplant",
    projectDev: "Projektentwicklung", who: "Wer", notThis: "Was das nicht ist",
    notThisP: "Kein automatischer Ablauf, kein fester Zeitplan und keine Garantie. Die Schritte sind die Reihenfolge, in der Fragen beantwortet werden; wie lange jeder dauert, hängt vom Standort, vom Land und von den Entscheidungen des Auftraggebers ab.",
    conceptsEyebrow: "Konzepte, keine gebauten Referenzen", verified: "Verifizierte Projekte",
    verifiedP: "Ein verifiziertes MODUNERA-Projekt dieser Größe gibt es noch nicht. Wenn es eines gibt, erscheint es unter eigenem Status — fertiggestellt, im Bau oder beauftragt, verifiziert — mit schriftlicher Zustimmung des Auftraggebers, und nicht vorher.",
    study: "Planungsstudie", figuresNote: "alle Zahlen beispielhaft, an einem echten Standort zu prüfen", layoutIdea: "Anordnung", layoutH2: "Wie die Module auf dem Gelände stehen",
    mix: "Modulmix", mixH2: "Woraus das Konzept besteht", module: "Modul", count: "Anzahl", note: "Hinweis", phasing: "Bauabschnitte",
    limits: "Grenzen der Studie", limitsH2: "Was diese Studie nicht klärt", photo: "Fotografie", photoH2: "Eine echte Einheit, zum Maßstab",
    photoP: "Das Foto zeigt eine MODUNERA-Einheit in der Fertigung oder ausgeliefert — das Modul, in dem das Konzept rechnet. Es ist kein Bild des Konzepts.",
    planning: (n) => `Sie planen etwas wie „${n}“?`, otherStudies: "Weitere Studien", otherConcepts: "Weitere Konzepte",
    diagramCaption: (l, n) => `Schematisches Konzeptdiagramm, gezeichnet, um Module zu zählen und eine Anordnung zu zeigen: ${l} (${n} Einheitenpositionen). Kein Lageplan, keine Visualisierung, kein gebautes Projekt.`,
    diagramAria: "Schematischer Plan", photoAlt: (n) => `Eine MODUNERA-Einheit — Foto, nicht das Konzept „${n}“`,
    markets: "Märkte", tiersH2: "Drei Stufen, eine Regel: Prüfung je Projekt", tiersP: "Eine interne Vertriebspriorität, keine Liste von Büros oder Zulassungen.", countryPages: "Länderseiten mit Genehmigungsquellen und Lieferangaben:",
    europeCta: "Europäisches Projekt besprechen", countryGuidance: "Länderinformationen", planningEurope: "Sie planen in Europa?",
    africaCta: "Afrikanisches Projekt besprechen", facilities: "Einrichtungen", underAssessment: "In Prüfung", design: "Planung", axesP: "Planungsachsen, keine nachgewiesene Leistung und keine Zertifikate.", logistics: "Logistik", planningAfrica: "Sie planen in Afrika?",
    choose: "Bitte wählen", step: "Schritt", review: "Prüfen und einwilligen", reviewP: "Prüfen Sie Ihre Angaben mit „Zurück“ und senden Sie dann. Pflichtfelder sind mit * markiert.", back: "Zurück", cont: "Weiter", leaveEmpty: "Bitte leer lassen",
    received: "Anfrage erhalten.", beforeSend: "Vor dem Absenden", beforeSendP: "Was ein Angebot bepreist und was beim Standort, beim Auftraggeber oder bei lokalen Fachleuten bleibt.",
    status_concept_unbuilt: "Konzept — nicht gebaut", status_illustrative_example: "Beispiel", status_completed_verified: "Fertiggestellt, verifiziert", status_under_construction_verified: "Im Bau, verifiziert", status_contracted_verified: "Beauftragt, verifiziert",
    countries: [["Deutschland", "laender/deutschland/"], ["Niederlande", "laender/niederlande/"], ["Dänemark", "laender/daenemark/"], ["Luxemburg", "laender/luxemburg/"], ["Schweiz", "laender/schweiz/"]],
    facilitiesHref: "loesungen/vorgefertigte-einrichtungen/",
  },
};
const otherLang = (lang) => (lang === "de" ? "en" : "de");

/* The DE/EN pairs, by structure: the same index in both data files is the
   same page. Read by build-hreflang-v7.mjs through data/hreflang-clusters-generated.json. */
function b2bPairs() {
  const E = B2B_DATA.en, G = B2B_DATA.de;
  return [
    [B2B_HUB.de.solutions, B2B_HUB.en.solutions], [B2B_HUB.de.work, B2B_HUB.en.work], [B2B_HUB.de.concepts, B2B_HUB.en.concepts],
    ...E.solutions.map((s, i) => [`${G.solutions[i].slug}/`, `${s.slug}/`]),
    ...E.concepts.map((c, i) => [`${G.concepts[i].slug}/`, `${c.slug}/`]),
    [`${G.regions.europe.slug}/`, `${E.regions.europe.slug}/`], [`${G.regions.africa.slug}/`, `${E.regions.africa.slug}/`],
    [proposalPath("de"), proposalPath("en")],
  ];
}
const b2bAlternates = (route) => {
  const pair = b2bPairs().find(([d, e]) => d === route || e === route);
  return pair ? { alternateDe: BASE + pair[0], alternateEn: BASE + pair[1] } : {};
};

const b2bSchema = (lang, file, title, description, trail, faq) => [
  { "@context": "https://schema.org", "@type": "WebPage", name: title, url: canonicalFor(file), description, dateModified: B2B_DATA[lang].updated, inLanguage: lang === "de" ? "de-DE" : "en" },
  breadcrumb(trail),
  ...(faq?.length ? [faqSchema(faq)] : []),
];
const b2bHead = (lang, file, title, description, trail, faq) =>
  head({ file, lang, title, description, ...b2bAlternates(file.replace(/index\.html$/, "")), schema: b2bSchema(lang, file, title, description, trail, faq) });
const crumbs = (root, trail, lang) => `<div class="breadcrumbs">${trail.map(([n, u], i) => i === trail.length - 1 ? esc(n) : `<a href="${root}${u || (lang === "de" ? "index.html" : "en/")}">${esc(n)}</a>`).join(" · ")}</div>`;
const pageHero = (root, trail, lang, eyebrow, h1, lead) =>
  `<header class="page-hero"><div class="container">${crumbs(root, trail, lang)}<div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(h1)}</h1><p>${esc(lead)}</p></div></header>`;
const photoHero = (root, trail, lang, kicker, h1, lead, photoName, ctas, alt) => {
  const photo = sitePhoto(photoName, alt ? "en" : lang, alt ?? h1);
  return `<header class="location-hero"><img src="${root}${photo.src}" width="${photo.w}" height="${photo.h}" alt="${esc(photo.alt)}"><div class="location-hero-overlay"></div><div class="container location-hero-content">${crumbs(root, trail, lang)}<span class="hero-kicker">${esc(kicker)}</span><h1>${esc(h1)}</h1><p>${esc(lead)}</p><div class="hero-actions">${ctas}</div></div></header>`;
};
const exclusionsTable = (lang) => { const t = UI[lang];
  return `<div class="compare"><table><thead><tr><th>${t.scopeLine}</th><th>${t.responsibility}</th></tr></thead><tbody>${B2B_DATA[lang].scope_exclusions.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join("")}</tbody></table></div>`; };
const proposalCta = (root, lang, label) => `<a class="btn btn-primary" href="${root}${proposalPath(lang)}">${esc(label ?? UI[lang].proposal)}</a>`;
const ctaBand = (root, lang, h2, p) => { const t = UI[lang];
  return `<section class="section section-dark"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.nextStep}</div><h2>${esc(h2)}</h2></div><p>${esc(p)}</p></div><div class="hero-actions"><a class="btn btn-sand" href="${root}${proposalPath(lang)}">${t.proposal}</a><a class="btn btn-outline" href="${root}${B2B_HUB[lang].work}">${t.work}</a></div></div></section>`; };
const statusBadge = (lang, status) => `<span class="status-badge${/verified/.test(status) ? " is-verified" : ""}">${esc(UI[lang][`status_${status}`] ?? status)}</span>`;

/* A schematic plan: unit modules as rectangles on a grid, shared modules in
   moss, service modules in cream. It is a diagram of a module count and a
   layout idea, nothing more, and the caption says so. */
function planDiagram(lang, d) {
  const cell = 56, gap = 10, pad = 16;
  const W = pad * 2 + d.cols * cell + (d.cols - 1) * gap, H = pad * 2 + d.rows * cell + (d.rows - 1) * gap;
  const covered = new Set();
  const block = (x, y, w, h, fill, stroke) => {
    for (let i = x; i < x + w; i += 1) for (let j = y; j < y + h; j += 1) covered.add(`${i},${j}`);
    return `<rect x="${pad + x * (cell + gap)}" y="${pad + y * (cell + gap)}" width="${w * cell + (w - 1) * gap}" height="${h * cell + (h - 1) * gap}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`;
  };
  let out = "";
  for (const [x, y, w, h] of d.shared ?? []) out += block(x, y, w, h, "#3A5A40", "#2E4733");
  for (const [x, y, w, h] of d.service ?? []) out += block(x, y, w, h, "#DAD7CD", "#9aa59c");
  let units = 0;
  for (let j = 0; j < d.rows; j += 1) for (let i = 0; i < d.cols; i += 1) {
    if (covered.has(`${i},${j}`)) continue;
    units += 1;
    out += `<rect x="${pad + i * (cell + gap)}" y="${pad + j * (cell + gap)}" width="${cell}" height="${cell}" rx="6" fill="#A3B18A" stroke="#6E9268" stroke-width="1.5"/>`;
  }
  return `<figure class="plan-diagram"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${UI[lang].diagramAria}: ${esc(d.label)}">${out}</svg><figcaption>${esc(UI[lang].diagramCaption(d.label, units))}</figcaption></figure>`;
}

const homeCrumb = (lang) => [UI[lang].home, B2B_HUB[lang].home];

function solutionsHubPage(lang) {
  const D = B2B_DATA[lang], t = UI[lang], h = D.solutions_hub, file = `${B2B_HUB[lang].solutions}index.html`, root = rootFor(file);
  const trail = [homeCrumb(lang), [t.solutions, B2B_HUB[lang].solutions]];
  const cards = D.solutions.map((s) => `<a class="state-card" href="${root}${s.slug}/"><span>${esc(s.menu[1])}</span><h3>${esc(s.menu[0])}</h3><p>${esc(s.lead.split(". ")[0])}.</p></a>`).join("");
  const sectors = D.sectors.map(([n, d, href]) => `<a class="journey-card" href="${root}${href}"><div><h3>${esc(n)}</h3><p>${esc(d)}</p></div><span class="arrow">↗</span></a>`).join("");
  const concepts = D.concepts.map((c) => `<a class="state-card" href="${root}${c.slug}/">${statusBadge(lang, c.project_status)}<h3>${esc(c.name)}</h3><p>${esc(c.scale)}</p></a>`).join("");
  return b2bHead(lang, file, h.title, h.description, trail) + chrome(root, lang) +
    `<main id="main">${pageHero(root, trail, lang, t.solutions, h.h1, h.lead)}` +
    `<section class="section"><div class="container"><div class="state-grid">${cards}</div><div class="answer-box"><strong>${t.scope}</strong><p>${esc(D.scope_qualifier)}</p></div></div></section>` +
    (lang === "en" ? `<section class="section section-soft"><div class="container">${sectionHead("Building types", "Six building types for project buyers", "Each is a project-specific concept with its own technical outline, scope and RFQ path — not a certified catalogue product.")}<div class="state-grid">${familyCards(root)}</div></div></section>` +
      `<section class="section"><div class="container">${sectionHead("Industries", "Planned by the buyer's industry")}<div class="journey-grid">${industryCards(root)}</div></div></section>` : "") +
    `<section class="section section-soft"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.sectors}</div><h2>${esc(h.sectors_h2)}</h2></div></div><div class="journey-grid">${sectors}</div></div></section>` +
    `<section class="section"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.studies}</div><h2>${esc(D.concepts_hub.h1)}</h2></div><p>${esc(D.home.concepts_note)}</p></div><div class="state-grid">${concepts}</div></div></section>` +
    ctaBand(root, lang, D.home.final_h2, D.home.final_p) + `</main>` + footer(root, lang);
}

function solutionPage(lang, s) {
  const D = B2B_DATA[lang], t = UI[lang], file = `${s.slug}/index.html`, root = rootFor(file);
  const trail = [homeCrumb(lang), [t.solutions, B2B_HUB[lang].solutions], [s.menu[0], `${s.slug}/`]];
  const li = (xs) => xs.map((x) => `<li>${esc(x)}</li>`).join("");
  const configs = s.configurations.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join("");
  const others = D.solutions.filter((o) => o.id !== s.id).map((o) => `<a class="state-card" href="${root}${o.slug}/"><span>${esc(o.menu[1])}</span><h3>${esc(o.menu[0])}</h3></a>`).join("");
  const ctas = `${proposalCta(root, lang, s.cta)}<a class="btn btn-light" href="${root}${B2B_HUB[lang].work}">${t.work}</a>`;
  /* Optional: a configuration row that exists as a worked planning study links
     to it, the study's name as anchor (task #57). */
  const linked = s.concept_link ? D.concepts.find((c) => c.id === s.concept_link[0]) : null;
  if (s.concept_link && !linked) throw new Error(`concept_link: unknown concept ${s.concept_link[0]}`);
  const conceptLink = linked ? `<p class="legal-note">${esc(s.concept_link[1])} <a href="${root}${linked.slug}/">${esc(linked.name)}</a>.</p>` : "";
  return b2bHead(lang, file, s.title, s.description, trail, s.faq) + chrome(root, lang) +
    `<main id="main">${photoHero(root, trail, lang, `MODUNERA · ${s.menu[0]}`, s.h1, s.lead, s.photo, ctas)}` +
    `<section class="section section-tight"><div class="container"><div class="data-strip"><div><span>${t.baseWidth}</span><strong>2,55 m</strong></div><div><span>${t.unitLength}</span><strong>${t.upTo}</strong></div><div><span>${t.structure}</span><strong>${t.steel}</strong></div><div><span>${t.delivery}</span><strong>${t.deliveryVal}</strong></div></div>` +
    `<div class="answer-box"><strong>${t.scope}</strong><p>${esc(D.scope_qualifier)}</p></div></div></section>` +
    `<section class="section"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.whoFor}</div><h2>${t.whoForH2}</h2></div></div><ul class="check-list">${li(s.who_for)}</ul>` +
    `<p class="legal-note">${t.types}: ${esc(s.sub_products.join(" · "))}.</p></div></section>` +
    `<section class="section section-soft"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.planSupply}</div><h2>${t.planSupplyH2}</h2></div></div><ul class="check-list">${li(s.help)}</ul></div></section>` +
    (lang === "en" && CAT.families.some((f) => f.parent === s.id) ? `<section class="section"><div class="container">${sectionHead("Building types", "Building types in this family", "Each has its own page with a technical outline, site readiness, scope and an RFQ path.")}<div class="state-grid">${familyCards(root, CAT.families.filter((f) => f.parent === s.id).map((f) => f.id))}</div></div></section>` : "") +
    `<section class="section"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.configs}</div><h2>${t.configsH2}</h2></div><p>${t.configsP}</p></div>` +
    `<div class="compare"><table><thead><tr><th>${t.scale}</th><th>${t.composition}</th><th>${t.status}</th></tr></thead><tbody>${configs}</tbody></table></div>${conceptLink}</div></section>` +
    `<section class="section section-soft"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.readiness}</div><h2>${t.readinessH2}</h2></div></div><ul class="check-list">${li(s.site_readiness)}</ul>` +
    `<h3>${t.climate}</h3><ul class="check-list">${li(s.climate)}</ul></div></section>` +
    `<section class="section"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.exclusions}</div><h2>${t.exclusionsH2}</h2></div><p>${t.exclusionsP}</p></div>${exclusionsTable(lang)}</div></section>` +
    `<section class="section section-soft"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.faq}</div><h2>${t.faqH2}</h2></div></div><div class="faq-list">${faqMarkup(s.faq)}</div></div></section>` +
    ctaBand(root, lang, `${s.cta}.`, D.home.brief_p) +
    `<section class="section"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.others}</div><h2>${t.othersH2}</h2></div></div><div class="state-grid">${others}</div></div></section>` +
    `</main>` + footer(root, lang);
}

function lifecyclePage(lang) {
  const D = B2B_DATA[lang], t = UI[lang], l = D.lifecycle, file = `${B2B_HUB[lang].work}index.html`, root = rootFor(file);
  const trail = [homeCrumb(lang), [t.work, B2B_HUB[lang].work]];
  const stages = l.stages.map(([h3, p, who, limit]) => `<div><h3>${esc(h3)}</h3><p>${esc(p)}</p><p><strong>${t.who}:</strong> ${esc(who)}</p><small>${esc(limit)}</small></div>`).join("");
  return b2bHead(lang, file, l.title, l.description, trail) + chrome(root, lang) +
    `<main id="main">${pageHero(root, trail, lang, t.projectDev, l.h1, l.lead)}` +
    `<section class="section"><div class="container"><div class="lifecycle">${stages}</div><div class="answer-box"><strong>${t.notThis}</strong><p>${t.notThisP}</p></div></div></section>` +
    `<section class="section section-soft"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.exclusions}</div><h2>${t.exclusionsH2}</h2></div></div>${exclusionsTable(lang)}</div></section>` +
    ctaBand(root, lang, D.home.brief_h2, D.home.brief_p) + `</main>` + footer(root, lang);
}

function conceptsHubPage(lang) {
  const D = B2B_DATA[lang], t = UI[lang], h = D.concepts_hub, file = `${B2B_HUB[lang].concepts}index.html`, root = rootFor(file);
  const trail = [homeCrumb(lang), [t.concepts, B2B_HUB[lang].concepts]];
  const cards = D.concepts.map((c) => `<a class="state-card" href="${root}${c.slug}/">${statusBadge(lang, c.project_status)}<h3>${esc(c.name)}</h3><p>${esc(c.scale)} · ${esc(c.brief.split(": ")[0])}</p></a>`).join("");
  return b2bHead(lang, file, h.title, h.description, trail) + chrome(root, lang) +
    `<main id="main">${pageHero(root, trail, lang, t.conceptsEyebrow, h.h1, h.lead)}` +
    `<section class="section"><div class="container"><div class="state-grid">${cards}</div><div class="answer-box"><strong>${t.verified}</strong><p>${t.verifiedP}</p></div></div></section>` +
    ctaBand(root, lang, D.home.final_h2, D.home.final_p) + `</main>` + footer(root, lang);
}

function conceptPage(lang, c) {
  const D = B2B_DATA[lang], t = UI[lang], file = `${c.slug}/index.html`, root = rootFor(file);
  const trail = [homeCrumb(lang), [t.concepts, B2B_HUB[lang].concepts], [c.name, `${c.slug}/`]];
  const mix = c.module_mix.map(([ty, n, note]) => `<tr><td>${esc(ty)}</td><td>${n}</td><td>${esc(note)}</td></tr>`).join("");
  const others = D.concepts.filter((o) => o.id !== c.id).map((o) => `<a class="state-card" href="${root}${o.slug}/">${statusBadge(lang, o.project_status)}<h3>${esc(o.name)}</h3><p>${esc(o.scale)}</p></a>`).join("");
  const photo = sitePhoto(c.photo, "en", t.photoAlt(c.name));
  return b2bHead(lang, file, c.title, c.description, trail) + chrome(root, lang) +
    `<main id="main">${pageHero(root, trail, lang, t.study, c.name, c.brief)}` +
    `<section class="section section-tight"><div class="container">${statusBadge(lang, c.project_status)} <span class="legal-note">${esc(c.scale)} · ${t.figuresNote}</span></div></section>` +
    `<section class="section"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.layoutIdea}</div><h2>${t.layoutH2}</h2></div></div>${planDiagram(lang, c.diagram)}</div></section>` +
    `<section class="section section-soft"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.mix}</div><h2>${t.mixH2}</h2></div></div><table class="module-mix"><thead><tr><th>${t.module}</th><th>${t.count}</th><th>${t.note}</th></tr></thead><tbody>${mix}</tbody></table>` +
    `<h3>${t.phasing}</h3><p>${esc(c.phasing)}</p></div></section>` +
    `<section class="section"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.limits}</div><h2>${t.limitsH2}</h2></div></div><ul class="check-list">${c.scope_limits.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${exclusionsTable(lang)}</div></section>` +
    `<section class="section section-soft"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.photo}</div><h2>${t.photoH2}</h2></div><p>${t.photoP}</p></div><figure class="plan-diagram"><img src="${root}${photo.src}" width="${photo.w}" height="${photo.h}" alt="${esc(photo.alt)}" loading="lazy"><figcaption>${esc(photo.alt)}</figcaption></figure></div></section>` +
    ctaBand(root, lang, t.planning(c.name), D.home.brief_p) +
    `<section class="section"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.otherStudies}</div><h2>${t.otherConcepts}</h2></div></div><div class="state-grid">${others}</div></div></section>` +
    `</main>` + footer(root, lang);
}

function europePage(lang) {
  const D = B2B_DATA[lang], t = UI[lang], r = D.regions.europe, file = `${r.slug}/index.html`, root = rootFor(file);
  const trail = [homeCrumb(lang), [lang === "de" ? "Europa" : "Europe", `${r.slug}/`]];
  const tiers = r.tiers.map(([h3, list, p]) => `<div><h3>${esc(h3)}</h3><ul>${list.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><p>${esc(p)}</p></div>`).join("");
  const countries = t.countries.map(([n, u]) => `<a class="btn btn-outline" href="${root}${u}">${esc(n)}</a>`).join("");
  const sections = r.sections.map(([h2, p]) => `<h2>${esc(h2)}</h2><p>${esc(p)}</p>`).join("");
  const ctas = `${proposalCta(root, lang, t.europeCta)}<a class="btn btn-light" href="${root}${B2B_HUB[lang].countries}">${t.countryGuidance}</a>`;
  return b2bHead(lang, file, r.title, r.description, trail) + chrome(root, lang) +
    `<main id="main">${photoHero(root, trail, lang, `MODUNERA · ${trail[1][0]}`, r.h1, r.lead, r.photo, ctas)}` +
    `<section class="section section-tight"><div class="container"><div class="answer-box"><strong>${t.directAnswer}</strong><p>${esc(r.answer)}</p></div></div></section>` +
    `<section class="section"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.markets}</div><h2>${t.tiersH2}</h2></div><p>${t.tiersP}</p></div><div class="tier-list">${tiers}</div><p class="legal-note">${t.countryPages}</p><div class="hero-actions">${countries}</div></div></section>` +
    `<section class="section section-soft"><div class="container"><div class="editorial-copy">${sections}</div></div></section>` +
    ctaBand(root, lang, t.planningEurope, D.home.brief_p) + `</main>` + footer(root, lang);
}

function africaPage(lang) {
  const D = B2B_DATA[lang], t = UI[lang], r = D.regions.africa, file = `${r.slug}/index.html`, root = rootFor(file);
  const trail = [homeCrumb(lang), [lang === "de" ? "Afrika" : "Africa", `${r.slug}/`]];
  const focus = r.focus.map(([h3, list]) => `<div><h3>${esc(h3)}</h3><ul>${list.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><p>${t.underAssessment}</p></div>`).join("");
  const axes = r.axes.map(([h3, p]) => `<div><h3>${esc(h3)}</h3><p>${esc(p)}</p></div>`).join("");
  const li = (xs) => xs.map((x) => `<li>${esc(x)}</li>`).join("");
  const ctas = `${proposalCta(root, lang, t.africaCta)}<a class="btn btn-light" href="${root}${t.facilitiesHref}">${t.facilities}</a>`;
  return b2bHead(lang, file, r.title, r.description, trail) + chrome(root, lang) +
    `<main id="main">${photoHero(root, trail, lang, `MODUNERA · ${trail[1][0]}`, r.h1, r.lead, r.photo, ctas)}` +
    `<section class="section section-tight"><div class="container"><div class="answer-box"><strong>${t.directAnswer}</strong><p>${esc(r.answer)}</p></div></div></section>` +
    `<section class="section"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.markets}</div><h2>${esc(r.focus_h2)}</h2></div><p>${esc(r.focus_note)}</p></div><div class="tier-list">${focus}</div></div></section>` +
    `<section class="section section-soft"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.design}</div><h2>${esc(r.axes_h2)}</h2></div><p>${t.axesP}</p></div><div class="process-grid">${axes}</div></div></section>` +
    `<section class="section"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.logistics}</div><h2>${esc(r.logistics_h2)}</h2></div></div><ul class="check-list">${li(r.logistics)}</ul>` +
    `<h3>${esc(r.checks_h2)}</h3><ul class="check-list">${li(r.checks)}</ul>${exclusionsTable(lang)}</div></section>` +
    (lang === "en" ? africaExtrasEn(root) : "") +
    ctaBand(root, lang, t.planningAfrica, D.home.brief_p) + `</main>` + footer(root, lang);
}

/* The English hub's procurement sections (data/b2b-catalog.json en_africa):
   segment routing to the family pages, illustrative scales, procurement models,
   the responsibility matrix from the export page, the quick enquiry and the
   link to the French hub. */
function africaExtrasEn(root) {
  const x = CAT.en_africa, e = CAT.export_logistics;
  const scales = x.scales.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td><td>Illustrative</td></tr>`).join("");
  const chain = e.chain.map(([a, b, c]) => `<tr><td><strong>${esc(a)}</strong></td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join("");
  return `<section class="section section-soft"><div class="container">${sectionHead("Segments", x.segments_h2)}<div class="state-grid">${familyCards(root, x.segments)}</div></div></section>` +
    `<section class="section"><div class="container">${sectionHead("Scale", x.scales_h2, x.scales_note)}<div class="compare"><table><thead><tr><th>Scale</th><th>Composition</th><th>Status</th></tr></thead><tbody>${scales}</tbody></table></div></div></section>` +
    `<section class="section section-soft"><div class="container">${sectionHead("Shipping", e.h1, CAT.incoterms)}<div class="compare"><table><thead><tr><th>Leg</th><th>What happens</th><th>Usually responsible</th></tr></thead><tbody>${chain}</tbody></table></div><p class="legal-note"><a href="${root}${e.slug}/">Export and logistics in detail →</a></p></div></section>` +
    `<section class="section"><div class="container">${sectionHead("Procurement", x.models_h2)}<div class="process-grid">${x.models.map(([a, b]) => `<div><h3>${esc(a)}</h3><p>${esc(b)}</p></div>`).join("")}</div>` +
    `<div class="answer-box"><strong>Trust centre</strong><p>Company registration, document status and how quality is checked: <a href="${root}${CAT.capability.slug}/">Company and capability</a>. Procurement questions: <a href="${root}${CAT.procurement_faq.slug}/">Procurement FAQ</a>. <a href="${root}${CAT.fr_africa.slug}/" hreflang="fr" lang="fr">${esc(x.fr_link)}</a>.</p></div></div></section>` +
    `<section class="section section-soft"><div class="container">${quickForm(root, `${B2B_DATA.en.regions.africa.slug}/`)}<div class="hero-actions">${waCta("Hello Modunera, I am planning a modular project in __ (country): type __, approximately __ people or units, target date __.", "Discuss a project in Africa on WhatsApp")}</div></div></section>`;
}

function proposalPage(lang) {
  const D = B2B_DATA[lang], t = UI[lang], p = D.proposal, file = `${p.slug}/index.html`, root = rootFor(file);
  const trail = [homeCrumb(lang), [t.proposal, `${p.slug}/`]];
  const field = ([label, name, type, required, extra]) => {
    const req = required ? " required" : "", id = `f-${name}`;
    let input;
    // an option a family page can preselect through ?family=MOD-xx
    const famAttr = (o) => (FAMILY_OPTION[o] ? ` data-family="${FAMILY_OPTION[o]}"` : "");
    if (type === "select") input = `<select id="${id}" name="${name}"${req}><option value="">${t.choose}</option>${extra.map((o) => `<option${name === "solution" ? famAttr(o) : ""}>${esc(o)}</option>`).join("")}</select>`;
    else if (type === "textarea") input = `<textarea id="${id}" name="${name}" rows="3"${req}></textarea>`;
    else input = `<input id="${id}" name="${name}" type="${type}"${req}${extra ? ` placeholder="${esc(extra)}"` : ""}>`;
    return `<div class="field${type === "textarea" ? " full" : ""}"><label for="${id}">${esc(label)}${required ? " *" : ""}</label>${input}</div>`;
  };
  const steps = p.steps.map((st, i) => `<fieldset><legend>${t.step} ${i + 1} · ${esc(st.legend)}</legend><div class="form-grid">${st.fields.map(field).join("")}</div>` +
    `<div class="step-nav">${i > 0 ? `<button type="button" class="btn btn-outline" data-step="prev">${t.back}</button>` : "<span></span>"}<button type="button" class="btn btn-primary" data-step="next">${t.cont}</button></div></fieldset>`).join("");
  const last = `<fieldset><legend>${t.step} ${p.steps.length + 1} · ${t.review}</legend><p>${t.reviewP}</p>` +
    `<label class="consent-row"><input type="checkbox" name="privacy_consent" value="yes" required><span>${p.consent}</span></label>` +
    `<label class="consent-row"><input type="checkbox" name="marketing_consent" value="yes"><span>${esc(p.marketing_consent)}</span></label>` +
    `<input type="hidden" name="enquiry_type" value="full"><input type="hidden" name="locale" value="${lang}"><input type="hidden" name="source_path" value="/${p.slug}/"><input type="hidden" name="privacy_version" value="${D.updated}">${rfqHidden()}` +
    `<div class="step-nav"><button type="button" class="btn btn-outline" data-step="prev">${t.back}</button><button class="btn btn-primary">${esc(p.submit)}</button></div><p class="legal-note">${esc(p.upload_note)}</p></fieldset>`;
  const indicator = `<ol class="step-indicator" aria-hidden="true">${"<li></li>".repeat(p.steps.length + 1)}</ol>`;
  /* Both languages post to the same Netlify form, project-proposal: the field
     names are identical and the locale field says which page sent it. */
  return b2bHead(lang, file, p.title, p.description, trail) + chrome(root, lang) +
    `<main id="main">${pageHero(root, trail, lang, t.proposal, p.h1, p.lead)}` +
    `<section class="section" id="brief"><div class="container">` +
    (lang === "en" ? `<p class="legal-note"><a href="#quick">Short on time? Send a quick enquiry instead — seven fields, about a minute.</a></p>` : "") +
    `<div class="rfq-full"><form class="editorial-copy form-steps" data-lead-form data-steps data-no-whatsapp data-rfq="full" name="${p.form_name}" method="POST" data-netlify="true" netlify-honeypot="bot-field">` +
    `<input type="hidden" name="form-name" value="${p.form_name}"><p hidden><label>${t.leaveEmpty} <input name="bot-field"></label></p>${indicator}${steps}${last}</form>` +
    `<div class="form-done" role="status"><strong>${lang === "en" ? "Your project enquiry has been received." : t.received}</strong><p>${esc(p.after)}</p><p>${lang === "en" ? "Reference" : "Referenz"}: <strong data-ref></strong></p></div>` +
    `<div class="form-error" role="alert" hidden><strong>${lang === "en" ? "The request could not be sent." : "Die Anfrage konnte nicht gesendet werden."}</strong><p>${lang === "en" ? "Nothing was saved. Please try again, or write to" : "Es wurde nichts gespeichert. Bitte erneut versuchen oder schreiben an"} <a href="mailto:${COMPANY_DATA.email}">${COMPANY_DATA.email}</a>.</p></div></div>` +
    `<div class="answer-box"><strong>${esc(p.alt_h2)}</strong><p>${esc(p.alt_p)}</p></div></div></section>` +
    (lang === "en" ? `<section class="section section-soft"><div class="container">${quickForm(root, `${p.slug}/`)}</div></section>` : "") +
    `<section class="section section-soft"><div class="container"><div class="section-header"><div><div class="eyebrow">${t.beforeSend}</div><h2>${t.exclusionsH2}</h2></div><p>${t.beforeSendP}</p></div>${exclusionsTable(lang)}</div></section>` +
    `</main>` + footer(root, lang);
}

/* --- Procurement layer: families, industries, company, FAQ, quick enquiry ---
   From data/b2b-catalog.json. Every family page is a pre-qualification page: a
   use, who it suits, a technical table where each row says whether the value
   is a published MODUNERA reference or set per project, the system comparison,
   the process, site readiness, scope and exclusions, FAQ and an RFQ link that
   carries the family code into the form. Hero photographs are real MODUNERA
   units and their alt text says they are not the building type on the page. */
const familyById = Object.fromEntries(CAT.families.map((f) => [f.id, f]));
const industryById = Object.fromEntries(CAT.industries.map((i) => [i.id, i]));
const liList = (xs) => xs.map((x) => `<li>${esc(x)}</li>`).join("");
const sectionHead = (eyebrow, h2, p) => `<div class="section-header"><div><div class="eyebrow">${esc(eyebrow)}</div><h2>${esc(h2)}</h2></div>${p ? `<p>${esc(p)}</p>` : ""}</div>`;
const rfqHref = (root, family) => `${root}${proposalPath("en")}${family ? `?family=${family}` : ""}#brief`;
const rfqCta = (root, label, family, cls = "btn btn-primary") => `<a class="${cls}" data-cta="rfq" href="${rfqHref(root, family)}">${esc(label)}</a>`;
const waCta = (msg, label = "WhatsApp project enquiry", cls = "btn btn-outline") => `<a class="${cls}" data-cta="whatsapp-project" href="${waLink(msg)}" target="_blank" rel="noopener">${esc(label)}</a>`;
const realPhotoAlt = (what) => `A MODUNERA unit — real photograph, not a ${what}`;
const statusConcept = () => `<span class="status-badge">${esc(CAT.status_label)}</span>`;

const techTable = (f) => `<div class="compare"><table><thead><tr><th>Parameter</th><th>Value</th><th>Basis</th></tr></thead><tbody>${f.tech.map(([a, b, basis]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td><td><span class="basis basis-${basis}">${esc(CAT.basis[basis])}</span></td></tr>`).join("")}</tbody></table></div>`;
const systemsTable = () => `<div class="compare"><table><thead><tr><th>System</th><th>Suits</th><th>Limits</th></tr></thead><tbody>${CAT.systems.rows.map(([a, b, c]) => `<tr><td><strong>${esc(a)}</strong></td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join("")}</tbody></table></div>`;
const processSteps = () => `<ol class="process-steps">${CAT.process.steps.map(([h, p]) => `<li><strong>${esc(h)}</strong><span>${esc(p)}</span></li>`).join("")}</ol>`;
const familyCards = (root, ids) => (ids ? ids.map((id) => familyById[id]) : CAT.families).map((f) => `<a class="state-card" href="${root}${f.slug}/"><span>${esc(f.code)} · ${esc(f.menu[1])}</span><h3>${esc(f.menu[0])}</h3><p>${esc(f.lead.split(". ")[0])}.</p></a>`).join("");
const industryCards = (root, ids) => (ids ? ids.map((id) => industryById[id]) : CAT.industries).map((i) => `<a class="journey-card" href="${root}${i.slug}/"><div><h3>${esc(i.menu[0])}</h3><p>${esc(i.menu[1])}</p></div><span class="arrow">↗</span></a>`).join("");
const enHead = (file, title, description, trail, faq, alternates = {}) =>
  head({ file, lang: "en", title, description, ...alternates, schema: b2bSchema("en", file, title, description, trail, faq) });

/* The quick enquiry: seven fields, its own Netlify form (quick-enquiry), the
   same field names as the full brief so both land in one data model
   (docs/rfq-data-model.md). The hidden fields are filled by assets/js/main.js:
   reference code, UTM parameters, landing page, product family. */
const RFQ_HIDDEN = ["ref", "utm_source", "utm_medium", "utm_campaign", "utm_content", "landing_page", "product_family"];
const rfqHidden = () => RFQ_HIDDEN.map((n) => `<input type="hidden" name="${n}" value="">`).join("");
function quickForm(root, sourcePath, family = "") {
  const q = CAT.quick, t = UI.en;
  const field = ([label, name, type, required, extra]) => {
    const req = required ? " required" : "", id = `q-${name}`;
    let input;
    if (type === "select") input = `<select id="${id}" name="${name}"${req}><option value="">${t.choose}</option>${extra.map((o) => `<option${FAMILY_OPTION[o] ? ` data-family="${FAMILY_OPTION[o]}"` : ""}>${esc(o)}</option>`).join("")}</select>`;
    else if (type === "textarea") input = `<textarea id="${id}" name="${name}" rows="3"${req}></textarea>`;
    else input = `<input id="${id}" name="${name}" type="${type}"${req}${type === "email" ? ' autocomplete="email"' : ""}${extra ? ` placeholder="${esc(extra)}"` : ""}>`;
    return `<div class="field${type === "textarea" ? " full" : ""}"><label for="${id}">${esc(label)}${required ? " *" : ""}</label>${input}</div>`;
  };
  const P = B2B_DATA.en.proposal;
  return `<div class="rfq-box" id="quick"><h2>${esc(q.h2)}</h2><p>${esc(q.p)}</p>` +
    `<form class="form-steps" data-lead-form data-no-whatsapp data-rfq="quick" name="${q.form_name}" method="POST" data-netlify="true" netlify-honeypot="bot-field">` +
    `<input type="hidden" name="form-name" value="${q.form_name}"><p hidden><label>${t.leaveEmpty} <input name="bot-field"></label></p>` +
    `<div class="form-grid">${q.fields.map(field).join("")}</div>` +
    `<label class="consent-row"><input type="checkbox" name="privacy_consent" value="yes" required><span>${P.consent.replace('href="../legal/privacy/"', `href="${root}en/legal/privacy/"`)}</span></label>` +
    `<label class="consent-row"><input type="checkbox" name="marketing_consent" value="yes"><span>${esc(P.marketing_consent)}</span></label>` +
    `<input type="hidden" name="enquiry_type" value="quick"><input type="hidden" name="locale" value="en"><input type="hidden" name="source_path" value="/${sourcePath}"><input type="hidden" name="privacy_version" value="${B2B_DATA.en.updated}">${rfqHidden().replace('name="product_family" value=""', `name="product_family" value="${esc(family)}"`)}` +
    `<div class="step-nav"><a href="${root}${proposalPath("en")}#brief">${esc(q.full_link)}</a><button class="btn btn-primary">${esc(q.submit)}</button></div></form>` +
    `<div class="form-done" role="status"><strong>Your project enquiry has been received.</strong><p>Our team will review the details and identify the appropriate next technical and commercial discussion. Please keep your reference number for follow-up: <strong data-ref></strong></p></div>` +
    `<div class="form-error" role="alert" hidden><strong>The enquiry could not be sent.</strong><p>Nothing was saved. Please try again, or write to <a href="mailto:emre@modunera.com">emre@modunera.com</a>.</p></div></div>`;
}

function familyPage(f) {
  const D = B2B_DATA.en, t = UI.en, file = `${f.slug}/index.html`, root = rootFor(file);
  const trail = [homeCrumb("en"), [t.solutions, B2B_HUB.en.solutions], [f.menu[0], `${f.slug}/`]];
  const parent = D.solutions.find((s) => s.id === f.parent);
  const ctas = `${rfqCta(root, f.cta, f.code)}${rfqCta(root, "Discuss my project", f.code, "btn btn-light")}`;
  const configs = f.configurations.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join("");
  const others = CAT.families.filter((o) => o.id !== f.id).slice(0, 5);
  return enHead(file, f.title, f.description, trail, f.faq) + chrome(root, "en") +
    `<main id="main">${photoHero(root, trail, "en", `MODUNERA · ${f.code} · ${f.menu[0]}`, f.h1, f.lead, f.photo, ctas, realPhotoAlt(f.menu[0].toLowerCase()))}` +
    `<section class="section section-tight"><div class="container">${statusConcept()}<div class="answer-box"><strong>${t.scope}</strong><p>${esc(D.scope_qualifier)} The code ${esc(f.code)} is a catalogue reference for enquiries, not a product approval.</p></div></div></section>` +
    `<section class="section"><div class="container">${sectionHead(t.whoFor, t.whoForH2)}<ul class="check-list">${liList(f.who_for)}</ul><h3>Typical use cases</h3><ul class="check-list">${liList(f.use_cases)}</ul></div></section>` +
    `<section class="section section-soft"><div class="container">${sectionHead("Technical outline", "What is fixed and what is set per project", "A row marked MODUNERA reference is a published figure of MODUNERA's units. Every other value is set by engineering for the project and confirmed in the technical offer.")}${techTable(f)}</div></section>` +
    `<section class="section"><div class="container">${sectionHead("Systems", CAT.systems.h2, CAT.systems.p)}${systemsTable()}</div></section>` +
    `<section class="section section-soft"><div class="container">${sectionHead(t.configs, t.configsH2, t.configsP)}<div class="compare"><table><thead><tr><th>${t.scale}</th><th>${t.composition}</th><th>${t.status}</th></tr></thead><tbody>${configs}</tbody></table></div>` +
    `<h3>What we need from you</h3><ul class="check-list">${liList(f.inputs)}</ul></div></section>` +
    `<section class="section"><div class="container">${sectionHead("Process", CAT.process.h2, CAT.incoterms)}${processSteps()}</div></section>` +
    `<section class="section section-soft"><div class="container">${sectionHead(t.readiness, t.readinessH2)}<ul class="check-list">${liList(f.site_readiness)}</ul><div class="answer-box"><strong>Country rules</strong><p>${esc(f.country_notes)}</p></div></div></section>` +
    `<section class="section"><div class="container">${sectionHead(t.exclusions, t.exclusionsH2, t.exclusionsP)}${exclusionsTable("en")}<p class="legal-note">No datasheet is published for this family yet; technical information is supplied with the offer.</p></div></section>` +
    `<section class="section section-soft"><div class="container">${sectionHead(t.faq, t.faqH2)}<div class="faq-list">${faqMarkup(f.faq)}</div></div></section>` +
    `<section class="section"><div class="container">${quickForm(root, `${f.slug}/`, f.code)}<div class="hero-actions">${waCta(f.wa)}</div></div></section>` +
    `<section class="section section-soft"><div class="container">${sectionHead("Related", "Industries and other building types")}<div class="journey-grid">${industryCards(root, f.industries)}</div>` +
    `<div class="state-grid">${parent ? `<a class="state-card" href="${root}${parent.slug}/"><span>Solution family</span><h3>${esc(parent.menu[0])}</h3></a>` : ""}${familyCards(root, others.map((o) => o.id))}</div></div></section>` +
    `</main>` + footer(root, "en");
}

function industryPage(i) {
  const t = UI.en, file = `${i.slug}/index.html`, root = rootFor(file);
  const trail = [homeCrumb("en"), ["Industries", INDUSTRIES_HUB], [i.menu[0], `${i.slug}/`]];
  const ctas = `${rfqCta(root, i.cta, "")}<a class="btn btn-light" href="${root}${B2B_HUB.en.solutions}">Explore modular solutions</a>`;
  return enHead(file, i.title, i.description, trail, i.faq) + chrome(root, "en") +
    `<main id="main">${photoHero(root, trail, "en", `MODUNERA · Industries · ${i.menu[0]}`, i.h1, i.lead, i.photo, ctas, realPhotoAlt(`${i.menu[0].toLowerCase()} project`))}` +
    `<section class="section"><div class="container"><div class="lifecycle industry-flow">` +
    `<div><h3>The buyer's problem</h3><ul class="check-list">${liList(i.problems)}</ul></div>` +
    `<div><h3>A modular approach</h3><ul class="check-list">${liList(i.approach)}</ul></div>` +
    `<div><h3>Project inputs we need</h3><ul class="check-list">${liList(i.inputs)}</ul></div>` +
    `</div><div class="answer-box"><strong>Limits</strong><p>${esc(i.caution)}</p></div></div></section>` +
    `<section class="section section-soft"><div class="container">${sectionHead("Building types", "Relevant building types")}<div class="state-grid">${familyCards(root, i.families)}</div></div></section>` +
    `<section class="section"><div class="container">${sectionHead("Process", CAT.process.h2, CAT.incoterms)}${processSteps()}</div></section>` +
    `<section class="section section-soft"><div class="container">${sectionHead(t.faq, t.faqH2)}<div class="faq-list">${faqMarkup(i.faq)}</div></div></section>` +
    `<section class="section"><div class="container">${quickForm(root, `${i.slug}/`)}</div></section>` +
    `<section class="section section-soft"><div class="container">${sectionHead("Other industries", "Also planned this way")}<div class="journey-grid">${industryCards(root, CAT.industries.filter((o) => o.id !== i.id).map((o) => o.id))}</div></div></section>` +
    `</main>` + footer(root, "en");
}

function industriesHubPage() {
  const file = `${INDUSTRIES_HUB}index.html`, root = rootFor(file);
  const trail = [homeCrumb("en"), ["Industries", INDUSTRIES_HUB]];
  const title = "Modular buildings by industry — mining, EPC, energy, public, hospitality | MODUNERA";
  const description = "How MODUNERA approaches modular projects by industry: the buyer's problem, a modular approach, the inputs needed and the limits — mining, construction and EPC, energy, public housing and hospitality.";
  return enHead(file, title, description, trail) + chrome(root, "en") +
    `<main id="main">${pageHero(root, trail, "en", "Industries", "Modular buildings, by the buyer's industry.", "Each industry page starts from the buyer's problem, proposes a modular approach, lists the inputs needed for a proposal and states the limits.")}` +
    `<section class="section"><div class="container"><div class="journey-grid">${industryCards(root)}</div><div class="answer-box"><strong>${UI.en.scope}</strong><p>${esc(B2B_DATA.en.scope_qualifier)}</p></div></div></section>` +
    `<section class="section section-soft"><div class="container">${sectionHead("Building types", "Six building types, each labelled as a project-specific concept")}<div class="state-grid">${familyCards(root)}</div></div></section>` +
    ctaBand(root, "en", B2B_DATA.en.home.final_h2, B2B_DATA.en.home.final_p) + `</main>` + footer(root, "en");
}

function capabilityPage() {
  const c = CAT.capability, file = `${c.slug}/index.html`, root = rootFor(file);
  const trail = [homeCrumb("en"), ["Company and capability", `${c.slug}/`]];
  const C = COMPANY_DATA;
  const facts = [
    ["Legal name", C.legal_name, "Verified"],
    ["Registered address", `${C.address.street}, ${C.address.district} / ${C.address.province}, Türkiye`, "Verified"],
    ["Tax number / office", `${C.tax_number} · ${C.tax_office}`, "Verified"],
    ["MERSİS number", C.mersis, "Verified"],
    ["Founded", `${C.history.founded}, ${C.history.founded_place}`, "Owner-stated"],
    ["First export", `${C.history.first_export.year}, ${C.history.first_export.place}, Germany`, "Owner-stated"],
    ["Units shipped since 2019", `More than ${C.history.units_shipped_since_2019.replace("+", "")}`, "Owner-stated — evidence on request"],
    ["Contact", `${C.email} · ${C.phone}`, "Verified"],
  ];
  const factRows = facts.map(([a, b, s]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td><td>${esc(s)}</td></tr>`).join("");
  const docRows = c.docs.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join("");
  const ctas = `${rfqCta(root, "Request factory capability information", "")}<a class="btn btn-light" href="${root}legal/impressum/">Imprint</a>`;
  return enHead(file, c.title, c.description, trail) + chrome(root, "en") +
    `<main id="main">${photoHero(root, trail, "en", "MODUNERA · Company", c.h1, c.lead, c.photo, ctas, "A MODUNERA unit in the production hall — real photograph")}` +
    `<section class="section"><div class="container">${sectionHead("Trust centre", c.facts_h2, "Verified means published from the company's registration data. Owner-stated means stated by the company and not yet backed by a document on this site.")}<div class="compare"><table><thead><tr><th>Item</th><th>Value</th><th>Status</th></tr></thead><tbody>${factRows}</tbody></table></div></div></section>` +
    `<section class="section section-soft"><div class="container">${sectionHead("Documents", c.docs_h2, c.docs_p)}<div class="compare"><table><thead><tr><th>Document</th><th>Status</th></tr></thead><tbody>${docRows}</tbody></table></div></div></section>` +
    `<section class="section"><div class="container">${sectionHead("Quality", c.process_h2, "Built to MODUNERA's specification in Türkiye. The steps below are how a project is checked; the exact inspection points are fixed in each contract.")}<ul class="check-list">${liList(c.process)}</ul>` +
    `<div class="answer-box"><strong>${esc(c.tender_h2)}</strong><p>${esc(c.tender_p)}</p></div></div></section>` +
    `<section class="section section-soft"><div class="container">${sectionHead("Next", "Where to go from here")}<div class="state-grid"><a class="state-card" href="${root}${CAT.export_logistics.slug}/"><span>Logistics</span><h3>Export and logistics</h3></a><a class="state-card" href="${root}${CAT.procurement_faq.slug}/"><span>Procurement</span><h3>Procurement FAQ</h3></a><a class="state-card" href="${root}${B2B_HUB.en.concepts}"><span>Planning studies</span><h3>Project concepts</h3></a></div></div></section>` +
    `</main>` + footer(root, "en");
}

function exportLogisticsPage() {
  const e = CAT.export_logistics, file = `${e.slug}/index.html`, root = rootFor(file);
  const trail = [homeCrumb("en"), ["Company and capability", `${CAT.capability.slug}/`], ["Export and logistics", `${e.slug}/`]];
  const rows = e.chain.map(([a, b, c]) => `<tr><td><strong>${esc(a)}</strong></td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join("");
  const ctas = `${rfqCta(root, "Send your project brief", "")}<a class="btn btn-light" href="${root}en/guides/customs-import-turkiye-europe/">Customs and import (Europe)</a>`;
  return enHead(file, e.title, e.description, trail) + chrome(root, "en") +
    `<main id="main">${photoHero(root, trail, "en", "MODUNERA · Logistics", e.h1, e.lead, e.photo, ctas, "A MODUNERA unit prepared for export — real photograph")}` +
    `<section class="section"><div class="container">${sectionHead("Responsibility matrix", e.chain_h2, CAT.incoterms)}<div class="compare"><table><thead><tr><th>Leg</th><th>What happens</th><th>Usually responsible</th></tr></thead><tbody>${rows}</tbody></table></div></div></section>` +
    `<section class="section section-soft"><div class="container">${sectionHead("Site", e.readiness_h2)}<ul class="check-list">${liList(e.readiness)}</ul><p class="legal-note">${esc(e.export_note)}</p></div></section>` +
    `<section class="section"><div class="container">${quickForm(root, `${e.slug}/`)}</div></section>` +
    `</main>` + footer(root, "en");
}

function procurementFaqPage() {
  const p = CAT.procurement_faq, file = `${p.slug}/index.html`, root = rootFor(file);
  const trail = [homeCrumb("en"), ["Procurement FAQ", `${p.slug}/`]];
  return enHead(file, p.title, p.description, trail, p.faq) + chrome(root, "en") +
    `<main id="main">${pageHero(root, trail, "en", "Resources · Procurement", p.h1, p.lead)}` +
    `<section class="section"><div class="container"><div class="faq-list">${faqMarkup(p.faq)}</div></div></section>` +
    `<section class="section section-soft"><div class="container">${sectionHead(UI.en.exclusions, UI.en.exclusionsH2, UI.en.exclusionsP)}${exclusionsTable("en")}</div></section>` +
    `<section class="section"><div class="container">${quickForm(root, `${p.slug}/`)}</div></section>` +
    `</main>` + footer(root, "en");
}

/* The French Africa hub. Its own head because head() only knows de and en; the
   nav and footer come from the fr locale. Paired with en/africa/ for hreflang. */
function frAfricaPage() {
  const a = CAT.fr_africa, file = `${a.slug}/index.html`, root = rootFor(file);
  const enUrl = BASE + `${B2B_DATA.en.regions.africa.slug}/`, frUrl = BASE + `${a.slug}/`;
  const trail = [["MODUNERA", "fr/"], ["Afrique", `${a.slug}/`]];
  const html = enHead(file, a.title, a.description, trail)
    .replace('<html lang="en">', '<html lang="fr-FR">')
    .replace('content="en_GB"', 'content="fr_FR"')
    .replace(/"inLanguage":"en"/, '"inLanguage":"fr-FR"')
    .replace(/(<link rel="canonical" href="[^"]+">)/, `$1<link rel="alternate" hreflang="en" href="${enUrl}"><link rel="alternate" hreflang="fr" href="${frUrl}"><link rel="alternate" hreflang="x-default" href="${enUrl}">`);
  const two = (xs) => xs.map(([h, p]) => `<div><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join("");
  const chain = a.chain.map(([x, y, z]) => `<tr><td><strong>${esc(x)}</strong></td><td>${esc(y)}</td><td>${esc(z)}</td></tr>`).join("");
  const scales = a.scales.map(([x, y]) => `<tr><td>${esc(x)}</td><td>${esc(y)}</td><td>Illustratif</td></tr>`).join("");
  const ctas = `<a class="btn btn-primary" data-cta="rfq" href="${root}${proposalPath("en")}?lang=fr#brief">${esc(a.cta)}</a>${waCta(a.wa, a.wa_label, "btn btn-light")}`;
  return html + chrome(root, "fr") +
    `<main id="main">${photoHero(root, trail, "fr", "MODUNERA · Afrique", a.h1, a.lead, a.photo, ctas, "")
      .replace(/alt=""/, 'alt="Une unité MODUNERA en production — photographie réelle, pas un projet en Afrique"')}` +
    `<section class="section section-tight"><div class="container"><div class="answer-box"><strong>${esc(a.answer_h)}</strong><p>${esc(a.answer)}</p></div><p class="legal-note"><a href="${root}${B2B_DATA.en.regions.africa.slug}/" hreflang="en" lang="en">${esc(a.en_link)}</a></p></div></section>` +
    `<section class="section"><div class="container">${sectionHead("Segments", a.segments_h2)}<div class="process-grid">${two(a.segments)}</div></div></section>` +
    `<section class="section section-soft"><div class="container">${sectionHead("Conception", a.climate_h2)}<div class="process-grid">${two(a.climate)}</div></div></section>` +
    `<section class="section"><div class="container">${sectionHead("Échelles", a.scales_h2, a.scales_note)}<div class="compare"><table><thead><tr><th>Échelle</th><th>Composition</th><th>Statut</th></tr></thead><tbody>${scales}</tbody></table></div></div></section>` +
    `<section class="section section-soft"><div class="container">${sectionHead("Logistique", a.chain_h2, "Les conditions de livraison (Incoterms) sont fixées dans chaque contrat.")}<div class="compare"><table><thead><tr><th>Étape</th><th>Contenu</th><th>Responsable habituel</th></tr></thead><tbody>${chain}</tbody></table></div></div></section>` +
    `<section class="section"><div class="container">${sectionHead("Achats", a.models_h2)}<div class="process-grid">${two(a.models)}</div></div></section>` +
    `<section class="section section-soft"><div class="container">${sectionHead("Marchés", a.markets_h2, a.markets_p)}<p>${a.markets.map(esc).join(" · ")}</p><p class="legal-note">${esc(a.legal_note)}</p></div></section>` +
    `<section class="section section-dark"><div class="container">${sectionHead("Prochaine étape", a.form_h2, a.form_p)}<div class="hero-actions"><a class="btn btn-sand" data-cta="rfq" href="${root}${proposalPath("en")}?lang=fr#brief">${esc(a.form_cta)}</a>${waCta(a.wa, a.wa_label)}</div></div></section>` +
    `</main>` + frFooter(root);
}
const frFooter = (root) => {
  const L = LOCALE_DEFS.fr, p = L.paths;
  return `<footer class="footer"><div class="container"><div class="footer-grid"><div>${brandLockup(root, root + "fr/", "fr")}<p>${esc(L.home.intro)}</p><a href="tel:+905535435342">+90 553 543 5342</a></div>` +
    `<div><h4>MODUNERA</h4><a href="${root}fr/">Accueil</a><a href="${root}fr/${p.models}/">${esc(L.nav.models)}</a><a href="${root}fr/afrique/">Afrique</a></div>` +
    `<div><h4>Projets</h4><a href="${root}${B2B_HUB.en.solutions}" hreflang="en">Solutions (EN)</a><a href="${root}${proposalPath("en")}" hreflang="en">Demande de projet (EN)</a></div>` +
    `<div><h4>Légal</h4><a href="${root}legal/impressum/">Mentions légales</a><a href="${root}legal/datenschutz/">Confidentialité</a></div></div>` +
    `<div class="footer-bottom"><span>© <span data-year>2026</span> MODUNERA · MC TİNY HOUSE LTD. ŞTİ., Erenler/Sakarya.</span><span>${esc(L.sections.legalNote)}</span></div></div></footer>${whatsappDock("fr")}<script src="${root}assets/js/main.js"></script></body></html>`;
};

async function buildCatalog() {
  await put(`${INDUSTRIES_HUB}index.html`, industriesHubPage());
  for (const f of CAT.families) await put(`${f.slug}/index.html`, familyPage(f));
  for (const i of CAT.industries) await put(`${i.slug}/index.html`, industryPage(i));
  await put(`${CAT.capability.slug}/index.html`, capabilityPage());
  await put(`${CAT.export_logistics.slug}/index.html`, exportLogisticsPage());
  await put(`${CAT.procurement_faq.slug}/index.html`, procurementFaqPage());
  await put(`${CAT.fr_africa.slug}/index.html`, frAfricaPage());
}

async function buildB2B() {
  for (const lang of ["en", "de"]) {
    const D = B2B_DATA[lang], H = B2B_HUB[lang];
    await put(`${H.solutions}index.html`, solutionsHubPage(lang));
    for (const s of D.solutions) await put(`${s.slug}/index.html`, solutionPage(lang, s));
    await put(`${H.work}index.html`, lifecyclePage(lang));
    await put(`${H.concepts}index.html`, conceptsHubPage(lang));
    for (const c of D.concepts) await put(`${c.slug}/index.html`, conceptPage(lang, c));
    await put(`${D.regions.europe.slug}/index.html`, europePage(lang));
    await put(`${D.regions.africa.slug}/index.html`, africaPage(lang));
    await put(`${D.proposal.slug}/index.html`, proposalPage(lang));
  }
}

/* --- MD 1-MD 8 comparison ------------------------------------------------- */

function modelComparisonPage(pricing, lang) {
  const de = lang === "de";
  const file = de ? "modellvergleich/index.html" : "en/model-comparison/index.html";
  const root = rootFor(file);
  const models = Object.entries(pricing.models);
  const cheapest = Math.min(...models.map(([, m]) => m.base_eur));

  const rows = models
    .map(([id, m]) => {
      const n = "MD " + id.slice(2);
      return `<tr><td><strong>${n}</strong></td><td>${m.lengths}</td><td>${de ? m.layout_de : m.layout_en}</td><td>${de ? m.focus_de : m.focus_en}</td><td>${de ? m.use_de : m.use_en}</td><td><span class="price-figure">${de ? "ab" : "from"} ${eur(m.base_eur, lang)}</span><span class="price-note">${de ? "ab Werk, Basis" : "ex works, base"}</span></td></tr>`;
    })
    .join("");

  const faqs = de
    ? [
        ["Welches Modell ist das günstigste?", `MD 7 startet mit ${eur(cheapest, lang)} ab Werk in der Basisausstattung. Der Gesamtpreis hängt danach von Länge, Innenausbau, Fassade, Heizung, Energie und Lieferung ab.`],
        ["Worin unterscheiden sich die Modelle wirklich?", "Vor allem im Grundriss: Anzahl der Lofts, ob ein zusätzlicher abgeschlossener Raum vorhanden ist und ob eine Veranda Teil der Konstruktion ist. Die Bauweise, der Stahlrahmen und die Ausstattungslinien sind über alle Modelle vergleichbar."],
        ["Kann ich einen Grundriss anpassen?", "Grundriss-, Material- und Möbelanpassungen sind je nach Projekt möglich, weil Rahmen, Hülle, Ausbau und Möbel aus eigener Produktion kommen. Umfang und Auswirkung auf Preis und Termin werden vor der Bestellung schriftlich festgehalten."],
        ["Sind die Preise verbindlich?", "Nein. Es sind Indikationen ab Werk in Basisausstattung. Verbindlich ist ausschließlich ein geprüftes Angebot, das Ausstattung, Transport, Zielland und Baustellenbedingungen berücksichtigt."],
      ]
    : [
        ["Which model is the most affordable?", `MD 7 starts at ${eur(cheapest, lang)} ex works in base specification. The final figure then depends on length, interior, facade, heating, energy and delivery.`],
        ["What actually differs between the models?", "Mainly the layout: the number of lofts, whether a separate enclosed room is included and whether a veranda is part of the structure. Construction, the steel frame and the specification lines are comparable across the range."],
        ["Can a layout be adapted?", "Layout, material and furniture changes are possible per project because the frame, envelope, interior and furniture all come from our own production. Scope and the effect on price and schedule are recorded in writing before ordering."],
        ["Are the prices binding?", "No. They are ex-works indications in base specification. Only a checked quotation that reflects specification, transport, destination country and site conditions is binding."],
      ];

  const title = de ? "Modellvergleich MD 1–MD 8: Maße, Grundriss und Preis | MODUNERA" : "Model comparison MD 1–MD 8: size, layout and price | MODUNERA";
  const description = de
    ? "Alle acht MODUNERA Tiny-House-Modelle im direkten Vergleich: Längen, Grundriss, Ausrichtung, typische Nutzung und Preisindikation ab Werk."
    : "All eight MODUNERA tiny house models side by side: lengths, layout, focus, typical use and ex-works price indication.";

  return (
    head({
      file, lang, title, description, image: "mc1-exterior.webp",
      alternateDe: BASE + "modellvergleich/", alternateEn: BASE + "en/model-comparison/",
      schema: [
        faqSchema(faqs),
        breadcrumb(de ? [["MODUNERA", ""], ["Modellvergleich", "modellvergleich/"]] : [["MODUNERA", "en/"], ["Model comparison", "en/model-comparison/"]]),
        {
          "@context": "https://schema.org", "@type": "ItemList",
          itemListElement: models.map(([id, m], i) => ({
            "@type": "ListItem", position: i + 1, name: "MD " + id.slice(2),
            item: { "@type": "Product", name: "MODUNERA MD " + id.slice(2), brand: { "@type": "Brand", name: "MODUNERA" },
              offers: { "@type": "Offer", priceCurrency: "EUR", price: m.base_eur, availability: "https://schema.org/PreOrder" } },
          })),
        },
      ],
    }) +
    chrome(root, lang) +
    `<main id="main"><section class="page-hero"><div class="container"><div class="breadcrumbs">${de ? "MODUNERA · Modelle" : "MODUNERA · Models"}</div><div class="eyebrow">${de ? "Acht Ausgangsmodelle" : "Eight base models"}</div><h1>${de ? "Acht Tiny Houses im direkten Vergleich." : "Eight tiny houses side by side."}</h1><p>${de ? "Alle Modelle teilen Stahlrahmen, Bauweise und Ausstattungslinien. Der Unterschied liegt im Grundriss und in der Nutzung, für die das Modell ausgelegt ist." : "Every model shares the steel frame, the construction method and the specification lines. What differs is the layout and the use the model is designed for."}</p></div></section>` +
    `<section class="section"><div class="container"><div class="kpi-row"><div class="kpi"><b>8</b><span>${de ? "Ausgangsmodelle" : "Base models"}</span></div><div class="kpi"><b>8–9,70 m</b><span>${de ? "Längenoptionen" : "Length options"}</span></div><div class="kpi"><b>2,55 m</b><span>${de ? "Mobile Breite" : "Mobile width"}</span></div><div class="kpi"><b>${eur(cheapest, lang)}</b><span>${de ? "Einstieg ab Werk" : "Entry, ex works"}</span></div></div>` +
    `<div class="compare"><table><thead><tr><th>${de ? "Modell" : "Model"}</th><th>${de ? "Länge" : "Length"}</th><th>${de ? "Grundriss" : "Layout"}</th><th>${de ? "Ausrichtung" : "Focus"}</th><th>${de ? "Typische Nutzung" : "Typical use"}</th><th>${de ? "Preisindikation" : "Price indication"}</th></tr></thead><tbody>${rows}</tbody></table></div>` +
    `<div class="answer-box"><strong>${de ? "Was der Preis nicht enthält" : "What the price excludes"}</strong><p>${de ? "Die Indikation gilt ab Werk in Basisausstattung. Transport, Kran, Fundament, Anschlüsse, Zoll, Einfuhrumsatzsteuer und lokale Leistungen kommen je nach Projekt hinzu. Der Preisvergleich je Zielland zeigt die Logistikseite." : "The indication is ex works in base specification. Transport, crane, foundation, connections, customs, import VAT and local works are added per project. The country price comparison covers the logistics side."}</p></div>` +
    `<div class="hero-actions"><a class="btn btn-primary" href="${root}${de ? "preisvergleich/" : "en/price-comparison/"}">${de ? "Preisvergleich je Land →" : "Price comparison by country →"}</a><a class="btn btn-outline" href="${root}konfigurator/">${de ? "Im Design Studio konfigurieren" : "Configure in the design studio"}</a><a class="btn btn-outline" href="${waLink(de ? "Hallo MODUNERA, ich vergleiche die Modelle MD 1–MD 8. Zielland: __. Nutzung: __. Personen: __. Budget: __. Bitte senden Sie mir eine Ersteinschätzung." : "Hello MODUNERA, I am comparing models MD 1–MD 8. Destination country: __. Intended use: __. People: __. Budget: __. Please send a first assessment.")}" target="_blank" rel="noopener">${de ? "WhatsApp-Projektcheck" : "WhatsApp project check"}</a></div>` +
    disclaimer(de) +
    `</div></section><section class="section section-soft"><div class="container"><h2>FAQ</h2><div class="faq-list">${faqMarkup(faqs)}</div></div></section></main>` +
    footer(root, lang)
  );
}

/* --- country price comparison --------------------------------------------- */

function priceComparisonPage(pricing, lang) {
  const de = lang === "de";
  const file = de ? "preisvergleich/index.html" : "en/price-comparison/index.html";
  const root = rootFor(file);
  const entry = Math.min(...Object.values(pricing.models).map((m) => m.base_eur));
  const top = Math.max(...Object.values(pricing.models).map((m) => m.base_eur));

  const rows = Object.entries(COUNTRY_LABELS)
    .map(([code, label]) => {
      const d = pricing.delivery[code];
      const name = de ? label.de : label.en;
      const link = root + (de ? `laender/${label.deSlug}/` : `en/countries/${label.enSlug}/`);
      const note = de ? d.note_de : d.note_en;
      const delivery = d.eur
        ? `<span class="price-figure">${eur(d.eur, lang)}</span>${note ? `<span class="price-note">${esc(note)}</span>` : ""}`
        : `<span class="price-figure">${de ? "auf Anfrage" : "on request"}</span><span class="price-note">${esc(note ?? "")}</span>`;
      const from = d.eur ? `<span class="price-figure">${eur(entry + d.eur, lang)}</span><span class="price-note">${de ? "MD 7 Basis + Lieferung" : "MD 7 base + delivery"}</span>` : `<span class="price-figure">${de ? "auf Anfrage" : "on request"}</span>`;
      return `<tr><td><strong><a href="${link}">${name}</a></strong></td><td>${delivery}</td><td>${from}</td><td>${de ? "Ja – Standort- und Nutzungsprüfung bei der zuständigen Stelle" : "Yes – site and use check with the competent authority"}</td></tr>`;
    })
    .join("");

  const modelRows = Object.entries(pricing.models)
    .map(([id, m]) => `<tr><td><strong>MD ${id.slice(2)}</strong></td><td>${m.lengths}</td><td>${de ? m.layout_de : m.layout_en}</td><td><span class="price-figure">${eur(m.base_eur, lang)}</span></td></tr>`)
    .join("");

  const faqs = de
    ? [
        ["Warum unterscheidet sich der Preis je Land?", "Das Modell selbst kostet überall gleich. Unterschiedlich sind Entfernung und Route, damit die Logistik, sowie länderspezifische Abgaben, Anschlüsse und Vorbereitungsarbeiten am Grundstück."],
        ["Sind Zoll und Einfuhrumsatzsteuer enthalten?", "Nein. Zoll, Einfuhrumsatzsteuer und lokale Abgaben hängen von Warenwert, Einfuhrweg und Status im Zielland ab und werden für jede Sendung einzeln ermittelt. Die EU-Türkei-Zollunion deckt nicht jede Warengruppe gleich ab."],
        ["Was kostet die Vorbereitung des Grundstücks?", "Das ist der am stärksten schwankende Posten. Zufahrt, Kranstellfläche, Fundament oder Punktlager, Strom-, Wasser- und Abwasseranschluss werden lokal beauftragt und sind nicht Teil der Werkspreise."],
        ["Gibt es einen Festpreis?", "Ein Festpreis entsteht erst nach Klärung von Ausstattung, Zielort, Route und Baustellenbedingungen. Bis dahin sind alle Zahlen Indikationen zur Budgetplanung."],
      ]
    : [
        ["Why does the price differ by country?", "The model itself costs the same everywhere. What differs is distance and route, and therefore logistics, plus country-specific duties, connections and site preparation."],
        ["Are customs and import VAT included?", "No. Customs, import VAT and local duties depend on goods value, import route and status in the destination country and are established per project. The EU-Türkiye customs union does not cover every product group identically."],
        ["What does site preparation cost?", "This is the most variable item. Access, crane standing area, foundation or point bearings and electricity, water and wastewater connections are contracted locally and are not part of the ex-works price."],
        ["Is there a fixed price?", "A fixed price only exists once specification, destination, route and site conditions are clarified. Until then every figure is an indication for budget planning."],
      ];

  const title = de ? "Tiny House Preisvergleich: Deutschland, Niederlande, Dänemark, Luxemburg & Schweiz | MODUNERA" : "Tiny house price comparison: Germany, Netherlands, Denmark, Luxembourg & Switzerland | MODUNERA";
  const description = de
    ? "Was kostet ein Tiny House je Zielland? Werkspreis, Lieferindikation und Budgetposten für Deutschland, Niederlande, Dänemark, Luxemburg und die Schweiz im Vergleich."
    : "What does a tiny house cost by destination? Ex-works price, delivery indication and budget items compared for Germany, the Netherlands, Denmark, Luxembourg and Switzerland.";

  return (
    head({
      file, lang, title, description, image: "mc6-exterior.webp",
      alternateDe: BASE + "preisvergleich/", alternateEn: BASE + "en/price-comparison/",
      schema: [
        faqSchema(faqs),
        breadcrumb(de ? [["MODUNERA", ""], ["Preisvergleich", "preisvergleich/"]] : [["MODUNERA", "en/"], ["Price comparison", "en/price-comparison/"]]),
      ],
    }) +
    chrome(root, lang) +
    `<main id="main"><section class="page-hero"><div class="container"><div class="breadcrumbs">${de ? "MODUNERA · Budget" : "MODUNERA · Budget"}</div><div class="eyebrow">${de ? "Fünf Zielmärkte" : "Five target markets"}</div><h1>${de ? "Was ein Tiny House je Zielland kostet." : "What a tiny house costs by destination."}</h1><p>${de ? "Der Werkspreis ist überall gleich. Unterschiede entstehen bei Logistik, Abgaben und Vorbereitung am Grundstück. Diese Seite trennt die Posten, damit ein Budget belastbar wird." : "The ex-works price is identical everywhere. Differences come from logistics, duties and site preparation. This page separates those items so a budget holds up."}</p></div></section>` +
    `<section class="section"><div class="container"><div class="kpi-row"><div class="kpi"><b>${eur(entry, lang)}</b><span>${de ? "Einstieg ab Werk" : "Entry, ex works"}</span></div><div class="kpi"><b>${eur(top, lang)}</b><span>${de ? "Größtes Basismodell" : "Largest base model"}</span></div><div class="kpi"><b>5</b><span>${de ? "Zielmärkte" : "Target markets"}</span></div><div class="kpi"><b>8</b><span>${de ? "Modelle" : "Models"}</span></div></div>` +
    `<h2>${de ? "Lieferung und Einstiegsbudget je Land" : "Delivery and entry budget by country"}</h2><div class="compare"><table><thead><tr><th>${de ? "Zielland" : "Destination"}</th><th>${de ? "Lieferindikation" : "Delivery indication"}</th><th>${de ? "Einstiegsbudget" : "Entry budget"}</th><th>${de ? "Genehmigungsprüfung nötig" : "Permit check required"}</th></tr></thead><tbody>${rows}</tbody></table></div>` +
    `<div class="answer-box"><strong>${de ? "Wie diese Zahlen entstehen" : "How these figures are produced"}</strong><p>${de ? "Die Lieferindikationen entsprechen exakt den Tarifen, die der MODUNERA Konfigurator rechnet. Für Luxemburg ist derzeit kein Tarif hinterlegt; die Route wird für jedes Projekt einzeln kalkuliert. Das Einstiegsbudget kombiniert das günstigste Basismodell mit der Lieferindikation und enthält keine Abgaben, kein Fundament und keine Anschlüsse." : "The delivery indications match the tariffs the MODUNERA configurator applies. No tariff is stored for Luxembourg at present; that route is calculated per project. The entry budget combines the most affordable base model with the delivery indication and excludes duties, foundation and connections."}</p></div>` +
    `<h2>${de ? "Modellpreise ab Werk" : "Model prices ex works"}</h2><div class="compare"><table><thead><tr><th>${de ? "Modell" : "Model"}</th><th>${de ? "Länge" : "Length"}</th><th>${de ? "Grundriss" : "Layout"}</th><th>${de ? "Basis ab Werk" : "Base, ex works"}</th></tr></thead><tbody>${modelRows}</tbody></table></div>` +
    `<h2>${de ? "Posten, die jedes Budget braucht" : "Items every budget needs"}</h2><div class="adv-grid">${(de
      ? [["Werkspreis", "Modell, Länge, Innenausbau, Fassade, Heizung, Energie und Möbel in der gewählten Linie."],
         ["Transport & Kran", "Route, Sondertransport falls nötig, Entladung und Positionierung am Zielort."],
         ["Abgaben", "Zoll, Einfuhrumsatzsteuer und lokale Gebühren je nach Zielland und Einfuhrweg."],
         ["Grundstück", "Zufahrt, Fundament oder Punktlager, Strom, Wasser, Abwasser und lokale Genehmigungen."]]
      : [["Ex-works price", "Model, length, interior, facade, heating, energy and furniture in the chosen line."],
         ["Transport & crane", "Route, special transport where required, unloading and positioning on site."],
         ["Duties", "Customs, import VAT and local fees depending on destination and import route."],
         ["Site", "Access, foundation or point bearings, electricity, water, wastewater and local permits."]]
    ).map(([t, p], i) => `<div class="adv-card"><span class="num">0${i + 1}</span><h3>${t}</h3><p>${p}</p></div>`).join("")}</div>` +
    `<div class="hero-actions"><a class="btn btn-primary" href="${waLink(de ? "Hallo MODUNERA. Zielland: __. Ort: __. Nutzung: __. Personen: __. Budget: __. Bitte senden Sie mir eine Budget-Ersteinschätzung." : "Hello MODUNERA. Destination country: __. Place: __. Intended use: __. People: __. Budget: __. Please send a first budget assessment.")}" target="_blank" rel="noopener">${de ? "Budget per WhatsApp prüfen" : "Check the budget via WhatsApp"}</a><a class="btn btn-outline" href="${root}${de ? "modellvergleich/" : "en/model-comparison/"}">${de ? "Modelle vergleichen" : "Compare models"}</a></div>` +
    disclaimer(de) +
    `</div></section><section class="section section-soft"><div class="container"><h2>FAQ</h2><div class="faq-list">${faqMarkup(faqs)}</div></div></section></main>` +
    footer(root, lang)
  );
}

/* --- advantages ----------------------------------------------------------- */

const ADVANTAGES = {
  de: [
    ["Kalkulierbares Budget", "Werkspreis, Ausstattungslinie und Lieferung sind vor der Bestellung bezifferbar. Was lokal dazukommt – Fundament, Anschlüsse, Genehmigung – wird getrennt ausgewiesen statt in einer Pauschale zu verschwinden."],
    ["Kurze Fertigungszeit", "Das Haus entsteht im Werk, während das Grundstück vorbereitet wird. Beide Stränge laufen parallel statt nacheinander, und Witterung verzögert die Fertigung nicht."],
    ["Kleiner Fußabdruck", "Weniger Grundfläche bedeutet weniger Versiegelung, geringeren Materialeinsatz und in vielen Fällen ein kleineres oder günstigeres Grundstück."],
    ["Niedriger Energiebedarf", "Eine kompakte Hülle hat wenig Fläche, über die Wärme verloren geht. Mit Dämmung, kontrollierter Lüftung und optionaler Solaranlage bleiben die Betriebskosten überschaubar."],
    ["Nutzung ist wechselbar", "Dasselbe Haus funktioniert als Wohnraum, Ferienvermietung, Homeoffice, Gästehaus oder Bürolösung. Der Nutzungswechsel ist meist eine Genehmigungs-, keine Baufrage."],
    ["Versetzbarkeit", "Je nach Ausführung und Fahrgestell bleibt das Gebäude transportfähig. Das hält Optionen offen, wenn sich Standort oder Lebenssituation ändern."],
    ["Ein Ansprechpartner", "Stahlrahmen, Hülle, Innenausbau und Möbel kommen aus eigener Produktion. Schnittstellen zwischen Gewerken entfallen, Verantwortung bleibt an einer Stelle."],
    ["Dokumentierte Basis", "Grundrisse, Ansichten, Gewichte, Fahrgestelldaten und Ausstattungslisten liegen vor. Damit lässt sich mit Behörden, Statikern und Transporteuren belastbar arbeiten."],
  ],
  en: [
    ["A budget you can calculate", "Ex-works price, specification line and delivery can be quantified before ordering. What is added locally – foundation, connections, permits – is shown separately instead of disappearing into a lump sum."],
    ["Short production time", "The house is built in the factory while the site is prepared. Both run in parallel rather than in sequence, and weather does not delay production."],
    ["A small footprint", "Less floor area means less sealed ground, less material and in many cases a smaller or cheaper plot."],
    ["Low energy demand", "A compact envelope has little surface through which heat escapes. With insulation, controlled ventilation and an optional solar system, running costs stay manageable."],
    ["Use can change", "The same building works as a home, holiday rental, home office, guest house or office solution. Changing the use is usually a permit question rather than a construction one."],
    ["It can be relocated", "Depending on the build and chassis, the building stays transportable. That keeps options open if the site or your situation changes."],
    ["One point of responsibility", "Steel frame, envelope, interior and furniture come from our own production. Interfaces between trades disappear and accountability stays in one place."],
    ["A documented basis", "Floor plans, elevations, weights, chassis data and specification lists exist. That makes working with authorities, structural engineers and hauliers dependable."],
  ],
};

const LIMITS = {
  de: [
    ["Die Genehmigung bleibt standortabhängig", "Räder oder eine kompakte Bauweise befreien nicht von Bauplanungsrecht. Ob ein Vorhaben zulässig ist, entscheidet die zuständige Stelle am konkreten Standort."],
    ["Fläche bleibt Fläche", "Stauraum, große Haushalte und flächenintensive Hobbys sind die reale Grenze. Ein ehrlicher Grundriss-Check vor dem Kauf verhindert Enttäuschungen."],
    ["Transport braucht Zufahrt", "Route, Kurvenradien, Trag­fähigkeit und Kranstellfläche entscheiden mit. Ein schwer erreichbares Grundstück verteuert die Lieferung deutlich."],
    ["Grundstück und Finanzierung sind getrennt", "Das Haus zu bestellen ist der einfachere Teil. Grundstück, Anschlüsse und Finanzierung folgen eigenen Regeln je Land und Kommune."],
    ["Wertentwicklung ist nicht zugesichert", "Vermietungs- und Wiederverkaufserlöse hängen von Lage, Nachfrage und Zustand ab. Zahlen aus Beispielrechnungen sind keine Zusage."],
  ],
  en: [
    ["Permits stay site-specific", "Wheels or a compact build do not remove planning obligations. Whether a project is admissible is decided by the competent authority for that specific site."],
    ["Floor area is still floor area", "Storage, large households and space-hungry hobbies are the real limit. An honest layout check before buying avoids disappointment."],
    ["Transport needs access", "Route, turning radii, load capacity and crane standing area all count. A hard-to-reach plot makes delivery noticeably more expensive."],
    ["Plot and financing are separate", "Ordering the house is the easier part. Plot, connections and financing follow their own rules per country and municipality."],
    ["Value development is not promised", "Rental and resale results depend on location, demand and condition. Figures in example calculations are not a commitment."],
  ],
};

function advantagesPage(pricing, lang) {
  const de = lang === "de";
  const file = de ? "vorteile/index.html" : "en/advantages/index.html";
  const root = rootFor(file);
  const entry = Math.min(...Object.values(pricing.models).map((m) => m.base_eur));

  const faqs = de
    ? [
        ["Lohnt sich ein Tiny House gegenüber einem Neubau?", "Bei kleinem Raumbedarf ist der Einstieg deutlich niedriger und die Bauzeit kürzer. Bei großem Flächenbedarf kehrt sich der Vorteil um: Dann wird der Quadratmeter im konventionellen Bau günstiger."],
        ["Kann man ganzjährig darin wohnen?", "Ja, wenn Dämmung, Feuchteschutz, Lüftung und Heizung auf das Klima am Standort ausgelegt sind. Genau das ist bei einem Vier-Jahreszeiten-Aufbau der entscheidende Unterschied zu einem Freizeitmodell."],
        ["Ist ein Tiny House automatisch genehmigungsfrei?", "Nein. Bei dauerhafter Wohn- oder Gewerbenutzung wird es in der Regel wie ein bauliches Vorhaben behandelt. Die Prüfung erfolgt bei der zuständigen Stelle am Standort."],
        ["Was ist der häufigste Planungsfehler?", "Das Grundstück zu spät zu prüfen. Zufahrt, Aufstellfläche, Anschlüsse und die kommunale Zulässigkeit entscheiden häufiger über ein Projekt als die Modellwahl."],
      ]
    : [
        ["Is a tiny house worth it compared to new construction?", "Where space needs are small, the entry cost is clearly lower and the build time shorter. Where a lot of floor area is needed the advantage reverses and conventional construction becomes cheaper per square metre."],
        ["Can you live in one all year?", "Yes, if insulation, moisture protection, ventilation and heating are designed for the local climate. That is exactly what separates a four-season build from a leisure model."],
        ["Is a tiny house automatically exempt from permits?", "No. For lasting residential or commercial use it is generally treated as a building project. The check is made with the competent authority for the site."],
        ["What is the most common planning mistake?", "Checking the plot too late. Access, standing area, connections and municipal admissibility decide more projects than the choice of model."],
      ];

  const title = de ? "Tiny House Vorteile – und was es nicht löst | MODUNERA" : "Tiny house advantages – and what it does not solve | MODUNERA";
  const description = de
    ? "Acht belegbare Vorteile eines Tiny House von MODUNERA – Budget, Bauzeit, Energie, Nutzung, Versetzbarkeit – und fünf ehrliche Grenzen, die vor dem Kauf geklärt gehören."
    : "Eight demonstrable advantages of a MODUNERA tiny house – budget, build time, energy, use, relocation – plus five honest limits worth clarifying before buying.";

  return (
    head({
      file, lang, title, description, image: "mc4-exterior.webp",
      alternateDe: BASE + "vorteile/", alternateEn: BASE + "en/advantages/",
      schema: [faqSchema(faqs), breadcrumb(de ? [["MODUNERA", ""], ["Vorteile", "vorteile/"]] : [["MODUNERA", "en/"], ["Advantages", "en/advantages/"]])],
    }) +
    chrome(root, lang) +
    `<main id="main"><section class="page-hero"><div class="container"><div class="breadcrumbs">${de ? "MODUNERA · Vorteile" : "MODUNERA · Advantages"}</div><div class="eyebrow">${de ? "Sachlich statt werblich" : "Factual, not promotional"}</div><h1>${de ? "Was ein Tiny House wirklich besser macht." : "What a tiny house genuinely does better."}</h1><p>${de ? "Acht Vorteile, die sich an Zahlen, Terminen und Dokumenten festmachen lassen – und danach fünf Punkte, die ein Tiny House nicht löst. Beides gehört in eine Kaufentscheidung." : "Eight advantages that can be tied to figures, schedules and documents – followed by five things a tiny house does not solve. A purchase decision needs both."}</p></div></section>` +
    `<section class="section"><div class="container"><div class="kpi-row"><div class="kpi"><b>${eur(entry, lang)}</b><span>${de ? "Einstieg ab Werk" : "Entry, ex works"}</span></div><div class="kpi"><b>8</b><span>${de ? "Modelle" : "Models"}</span></div><div class="kpi"><b>5</b><span>${de ? "Zielmärkte" : "Target markets"}</span></div><div class="kpi"><b>2,55 m</b><span>${de ? "Mobile Breite" : "Mobile width"}</span></div></div>` +
    `<h2>${de ? "Acht Vorteile" : "Eight advantages"}</h2><div class="adv-grid">${ADVANTAGES[lang].map(([t, p], i) => `<div class="adv-card"><span class="num">${String(i + 1).padStart(2, "0")}</span><h3>${t}</h3><p>${p}</p></div>`).join("")}</div>` +
    `<h2 style="margin-top:34px">${de ? "Fünf Punkte, die ein Tiny House nicht löst" : "Five things a tiny house does not solve"}</h2><p class="muted">${de ? "Diese Liste kostet uns gelegentlich eine Anfrage. Sie erspart beiden Seiten ein Projekt, das am Standort scheitert." : "This list occasionally costs us an enquiry. It also saves both sides a project that fails on site."}</p><div class="adv-grid">${LIMITS[lang].map(([t, p]) => `<div class="adv-card"><span class="num">${de ? "Grenze" : "Limit"}</span><h3>${t}</h3><p>${p}</p></div>`).join("")}</div>` +
    `<div class="answer-box"><strong>${de ? "Nächster Schritt" : "Next step"}</strong><p>${de ? "Die schnellste Klärung ist der Standort: Adresse oder Flurstück, geplante Nutzung, Personenanzahl und Budget. Damit lässt sich in einem Durchgang sagen, ob ein Modell passt und welche Prüfungen anstehen." : "The fastest clarification is the site: address or parcel, intended use, number of people and budget. With that we can say in one pass whether a model fits and which checks are due."}</p></div>` +
    `<div class="hero-actions"><a class="btn btn-primary" href="${waLink(de ? "Hallo MODUNERA. Zielland/Ort: __. Nutzung: __. Personen: __. Budget: __. Bitte senden Sie mir eine Ersteinschätzung." : "Hello MODUNERA. Destination/place: __. Intended use: __. People: __. Budget: __. Please send a first assessment.")}" target="_blank" rel="noopener">${de ? "WhatsApp-Projektcheck" : "WhatsApp project check"}</a><a class="btn btn-outline" href="${root}${de ? "modellvergleich/" : "en/model-comparison/"}">${de ? "Modelle vergleichen" : "Compare models"}</a><a class="btn btn-outline" href="${root}${de ? "preisvergleich/" : "en/price-comparison/"}">${de ? "Preise je Land" : "Prices by country"}</a></div>` +
    disclaimer(de) +
    `</div></section><section class="section section-soft"><div class="container"><h2>FAQ</h2><div class="faq-list">${faqMarkup(faqs)}</div></div></section></main>` +
    footer(root, lang)
  );
}

/* --- guide hub -------------------------------------------------------------
   110 German guides already existed under /blog/ but the only route to them was
   the old German navigation, so every generated country and city page led to a
   seven-post Europe index instead. These categories give them a home.        */

const GUIDE_CATEGORIES = [
  { slug: "genehmigung-und-recht", title: "Genehmigung & Recht", intro: "Bauplanungsrecht, Stellplatz, Grundstück, Brandschutz und Versicherung – die Fragen, die vor der Modellwahl geklärt gehören.", stems: ["baugenehmigung", "genehmigung-deutschland", "grundstueck", "stellplatz", "versicherung", "brandschutz"] },
  { slug: "technik-und-konstruktion", title: "Technik & Konstruktion", intro: "Dämmung, Feuchte, Rahmen, Fassade, Fenster und Lüftung – was ein Tiny House vier Jahreszeiten lang trägt.", stems: ["daemmung", "feuchteschutz", "stahlrahmen", "thermowood", "akustik", "fenster", "lueftung", "winterfest", "winterfestes-tiny-house", "sommerhitze", "vier-jahreszeiten"] },
  { slug: "energie-und-autarkie", title: "Energie & Autarkie", intro: "Heizung, Strom, Solar, Wasser und Abwasser – vom Netzanschluss bis zum autarken Betrieb.", stems: ["energieverbrauch", "heizung", "solar", "strom", "off-grid", "wasser", "abwasser", "nachhaltigkeit"] },
  { slug: "grundriss-und-innenraum", title: "Grundriss & Innenraum", intro: "Loft, Küche, Bad, Stauraum und Gestaltungslinien – wie aus wenig Fläche ein nutzbarer Alltag wird.", stems: ["grundriss", "innenraum-planen", "loft", "kueche", "bad", "stauraum", "modern", "scandinavian", "chalet"] },
  { slug: "kosten-und-finanzierung", title: "Kosten & Finanzierung", intro: "Preise, Kaufprozess, Finanzierung und Rendite – die kaufmännische Seite eines Tiny-House-Projekts.", stems: ["preise", "preise-kosten", "kaufen", "kaufen-deutschland", "finanzierung", "rendite"] },
  { slug: "nutzung-und-geschaeftsmodell", title: "Nutzung & Geschäftsmodell", intro: "Wohnen, Vermietung, Glamping, Gastronomie, Büro und Mehrgenerationen – ein Produkt, mehrere Modelle.", stems: ["airbnb", "airbnb-glamping", "glamping", "ferienpark", "gastronomie", "gaestehaus", "homeoffice", "familie", "senioren"] },
  { slug: "transport-und-import", title: "Transport & Import", intro: "Route, Fahrgestell, Sondertransport, Zoll und Einfuhr aus der Türkei nach Europa.", stems: ["transport", "import-tuerkei", "aus-der-tuerkei", "auf-raedern"] },
  { slug: "vergleich-und-alternativen", title: "Vergleich & Alternativen", intro: "Tiny House gegen Modulhaus, Wohnwagen und konventionellen Neubau – wo welche Lösung gewinnt.", stems: ["vs-modulhaus", "vs-wohnwagen"] },
  { slug: "betrieb-und-wartung", title: "Betrieb & Wartung", intro: "Reinigung, Wartungsintervalle und Smart-Home – was nach der Übergabe zu tun ist.", stems: ["reinigung", "wartung", "smart-home"] },
];

async function collectGuides() {
  const entries = await readdir(join(ROOT, "blog"), { withFileTypes: true });
  const posts = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === "europa") continue;
    let html;
    try {
      html = await readFile(join(ROOT, "blog", entry.name, "index.html"), "utf8");
    } catch {
      continue;
    }
    const raw = (html.match(/<title>([^<]*)<\/title>/) ?? [])[1] ?? entry.name;
    posts.push({
      slug: entry.name,
      title: raw.replace(/\s*\|\s*MODUNERA.*$/, "").replaceAll("&amp;", "&").trim(),
      stem: entry.name.replace(/^tiny-house-/, "").replace(/-(leitfaden|fehler-checkliste)$/, ""),
      kind: entry.name.endsWith("-fehler-checkliste") ? "Checkliste" : entry.name.endsWith("-leitfaden") ? "Leitfaden" : "Artikel",
    });
  }
  posts.sort((a, b) => a.title.localeCompare(b.title, "de"));
  return posts;
}

function groupGuides(posts) {
  const byStem = new Map();
  for (const category of GUIDE_CATEGORIES) for (const stem of category.stems) byStem.set(stem, category.slug);
  const groups = new Map(GUIDE_CATEGORIES.map((c) => [c.slug, []]));
  const rest = [];
  for (const post of posts) {
    const slug = byStem.get(post.stem);
    if (slug) groups.get(slug).push(post);
    else rest.push(post);
  }
  return { groups, rest };
}

const postRows = (root, posts) =>
  posts.map((p) => `<a class="post-row" href="${root}blog/${p.slug}/"><strong>${esc(p.title)}</strong><span>${p.kind}</span></a>`).join("");

function guideHubPage(posts, groups, rest) {
  const file = "ratgeber/index.html";
  const root = rootFor(file);
  const blocks = GUIDE_CATEGORIES.filter((c) => groups.get(c.slug).length)
    .map((c) => {
      const list = groups.get(c.slug);
      return `<div class="cat-block"><h2 id="${c.slug}">${c.title} <span>${list.length} Beiträge</span></h2><p class="muted">${c.intro}</p><div class="post-list">${postRows(root, list)}</div><a class="btn btn-outline" style="margin-top:12px" href="${root}ratgeber/${c.slug}/">Kategorie öffnen →</a></div>`;
    })
    .join("");
  const restBlock = rest.length
    ? `<div class="cat-block"><h2 id="weitere">Weitere Themen <span>${rest.length} Beiträge</span></h2><div class="post-list">${postRows(root, rest)}</div></div>`
    : "";

  const faqs = [
    ["Womit fange ich an?", "Mit Genehmigung & Recht. Ob ein Vorhaben am gewünschten Standort zulässig ist, entscheidet häufiger über den Projekterfolg als die Modellwahl."],
    ["Was ist der Unterschied zwischen Leitfaden und Checkliste?", "Ein Leitfaden erklärt ein Thema von Planung bis Kosten. Eine Checkliste listet die sieben Fehler, die in der Praxis am häufigsten auftreten, und wie sie sich vermeiden lassen."],
    ["Gelten die Inhalte auch außerhalb Deutschlands?", "Technik, Grundriss und Energie sind übertragbar. Recht und Genehmigung sind es nicht – dafür gibt es die Europa-Guides mit länderspezifischen Quellen für Niederlande, Dänemark, Luxemburg und Schweiz."],
  ];

  return (
    head({
      file, lang: "de",
      title: `Tiny House Ratgeber: ${posts.length} Beiträge nach Thema | MODUNERA`,
      description: `Alle MODUNERA Tiny-House-Ratgeber nach Kategorie: Genehmigung, Technik, Energie, Grundriss, Kosten, Nutzung, Transport, Vergleich und Wartung.`,
      image: "interior-feature.webp",
      alternateDe: BASE + "ratgeber/", alternateEn: BASE + "en/guides/",
      schema: [
        faqSchema(faqs),
        breadcrumb([["MODUNERA", ""], ["Ratgeber", "ratgeber/"]]),
        { "@context": "https://schema.org", "@type": "CollectionPage", name: "MODUNERA Tiny House Ratgeber", url: BASE + "ratgeber/",
          hasPart: GUIDE_CATEGORIES.filter((c) => groups.get(c.slug).length).map((c) => ({ "@type": "CollectionPage", name: c.title, url: `${BASE}ratgeber/${c.slug}/` })) },
      ],
    }) +
    chrome(root, "de") +
    `<main id="main"><section class="page-hero"><div class="container"><div class="breadcrumbs">MODUNERA · Ratgeber</div><div class="eyebrow">${posts.length} Beiträge · ${GUIDE_CATEGORIES.length} Kategorien</div><h1>Tiny House Wissen, nach Thema sortiert.</h1><p>Von der Genehmigung über Dämmung und Energie bis zu Vermietung und Wartung. Für länderspezifische Rechtsfragen in Niederlande, Dänemark, Luxemburg und der Schweiz gibt es zusätzlich die Europa-Guides.</p><div class="hero-actions"><a class="btn btn-primary" href="${root}blog/europa/">Europa-Guides →</a><a class="btn btn-outline" href="${root}faq/">FAQ mit 160 Antworten</a></div></div></section>` +
    `<section class="section"><div class="container"><div class="cat-rail">${GUIDE_CATEGORIES.filter((c) => groups.get(c.slug).length).map((c) => `<a class="cat-chip" href="${root}ratgeber/${c.slug}/">${c.title} (${groups.get(c.slug).length})</a>`).join("")}</div>${blocks}${restBlock}</div></section>` +
    `<section class="section section-soft"><div class="container"><h2>FAQ</h2><div class="faq-list">${faqMarkup(faqs)}</div>${disclaimer(true)}</div></section></main>` +
    footer(root, "de")
  );
}

function guideCategoryPage(category, posts) {
  const file = `ratgeber/${category.slug}/index.html`;
  const root = rootFor(file);
  const faqs = [
    [`Wie viele Beiträge umfasst „${category.title}"?`, `${posts.length} Beiträge. Leitfäden erklären das Thema von der Planung bis zu den Kosten, Checklisten fassen die häufigsten Praxisfehler zusammen.`],
    ["Ersetzen diese Beiträge eine Beratung?", "Nein. Sie sind allgemeine Projektorientierung. Verbindlich sind die Prüfung am konkreten Standort und ein geprüftes Angebot."],
  ];
  return (
    head({
      file, lang: "de",
      title: `${category.title}: ${posts.length} Tiny-House-Beiträge | MODUNERA`,
      description: `Tiny House ${category.title}: ${category.intro}`.slice(0, 158),
      image: "hero-forest.webp",
      alternateDe: `${BASE}ratgeber/${category.slug}/`, alternateEn: BASE + "en/guides/",
      schema: [
        faqSchema(faqs),
        breadcrumb([["MODUNERA", ""], ["Ratgeber", "ratgeber/"], [category.title, `ratgeber/${category.slug}/`]]),
        { "@context": "https://schema.org", "@type": "CollectionPage", name: category.title, url: `${BASE}ratgeber/${category.slug}/`,
          hasPart: posts.map((p) => ({ "@type": "Article", headline: p.title, url: `${BASE}blog/${p.slug}/` })) },
      ],
    }) +
    chrome(root, "de") +
    `<main id="main"><section class="page-hero"><div class="container"><div class="breadcrumbs">MODUNERA · Ratgeber · ${esc(category.title)}</div><div class="eyebrow">${posts.length} Beiträge</div><h1>Tiny House: ${esc(category.title)}</h1><p>${esc(category.intro)}</p></div></section>` +
    `<section class="section"><div class="container"><div class="cat-rail">${GUIDE_CATEGORIES.map((c) => `<a class="cat-chip" href="${root}ratgeber/${c.slug}/"${c.slug === category.slug ? ' aria-current="true"' : ""}>${c.title}</a>`).join("")}</div><div class="post-list">${postRows(root, posts)}</div><div class="hero-actions"><a class="btn btn-primary" href="${root}ratgeber/">Alle Kategorien →</a><a class="btn btn-outline" href="${waLink("Hallo MODUNERA, ich habe eine Frage zum Thema " + category.title + ". Zielland/Ort: __. Nutzung: __. Bitte kontaktieren Sie mich.")}" target="_blank" rel="noopener">Frage per WhatsApp</a></div>${disclaimer(true)}</div></section>` +
    `<section class="section section-soft"><div class="container"><h2>FAQ</h2><div class="faq-list">${faqMarkup(faqs)}</div></div></section></main>` +
    footer(root, "de")
  );
}

/* --- new market guides ----------------------------------------------------
   Six topics that the existing German library does not cover, written for the
   four newer target markets. German under /blog/europa/, English under
   /en/guides/.                                                              */

const SOURCES = {
  euTrade: ["EU–Türkiye Zollunion (Europäische Kommission)", "https://trade.ec.europa.eu/access-to-markets/en/content/eu-turkiye-customs-union"],
  euDim: ["Abmessungen und Gewichte im Straßenverkehr (EU-Bericht)", "https://transport.ec.europa.eu/document/download/45e1073e-373a-4156-966b-0523915dec9f_en?filename=SWD_2023_70_implementation_report_amendments_dir_96_53.pdf"],
  nl: ["Omgevingsloket – Environment and Planning Act", "https://www.government.nl/themes/building-and-housing/environment-and-planning-act/the-environment-and-planning-portal"],
  dk: ["Building permit (Life in Denmark)", "https://lifeindenmark.borger.dk/housing-and-moving/construction/building-permit"],
  lu: ["Autorisation de construire (guichet.lu)", "https://guichet.public.lu/en/citoyens/logement/construction-renovation-transformation/certificats-energiepass/certificat-autorisation-construire.html"],
  ch: ["Baubewilligung (ch.ch)", "https://www.ch.ch/en/housing/homeownership/planning-application-and-building-permit/"],
  de: ["Baugenehmigung (verwaltung.bund.de)", "https://verwaltung.bund.de/leistungsverzeichnis/de/leistung/99012070006001"],
};

const MARKET_GUIDES = [
  {
    deSlug: "gesamtbudget-tiny-house-europa", enSlug: "total-budget-tiny-house-europe", image: "mc1-exterior.webp",
    sources: ["euTrade", "euDim"],
    de: {
      title: "Gesamtbudget Tiny House Europa: vom Werkspreis zum nutzbaren Zustand",
      desc: "Welche Posten zwischen Werkspreis und einzugsfertigem Tiny House liegen – Transport, Kran, Abgaben, Fundament, Anschlüsse – und wie sich das Budget je Zielland verschiebt.",
      answer: "Der Werkspreis ist selten mehr als die Hälfte des Gesamtbudgets. Transport, Kran, Abgaben, Fundament und Anschlüsse entscheiden darüber, wie belastbar eine Kalkulation ist.",
      sections: [
        ["1. Werkspreis ist eine Teilzahl", ["Ein Angebot ab Werk beschreibt Modell, Länge, Innenausbau, Fassade, Heizung, Energie und Möbel. Es endet an der Werkstor-Kante. Alles danach ist Projektlogistik und lokale Leistung.", "Ein Vergleich zwischen Anbietern ist deshalb nur dann fair, wenn beide Seiten dieselbe Leistungsgrenze angeben. Ein niedriger Werkspreis mit knapper Ausstattung kann teurer enden als ein höherer mit vollständiger Linie."]],
        ["2. Transport, Route und Kran", ["Die Route entscheidet über Kosten und Machbarkeit. Breite, Höhe, Gewicht und Kurvenradien bestimmen, ob ein Standardtransport reicht oder ein Sondertransport mit Begleitung nötig wird.", "Am Zielort kommen Kranstellfläche, Tragfähigkeit des Untergrunds und Zufahrt hinzu. Ein Grundstück ohne befestigte Zufahrt verteuert die Entladung deutlich."]],
        ["3. Abgaben und Einfuhr", ["Zoll, Einfuhrumsatzsteuer und lokale Gebühren hängen von Warenwert, Einfuhrweg und Status im Zielland ab. Die EU-Türkei-Zollunion erfasst nicht jede Warengruppe gleich, deshalb gehört diese Position früh geklärt.", "Für die Schweiz gelten eigene Regeln, weil sie nicht Teil der EU-Zollunion ist. Das ist bei der Budgetplanung ein eigener Block, kein Detail."]],
        ["4. Fundament und Anschlüsse", ["Punktfundamente, Streifenfundamente oder ein Fahrgestell mit Stützen – die Wahl folgt Untergrund, Nutzung und Genehmigung. Strom, Wasser und Abwasser werden lokal beauftragt und sind der am stärksten schwankende Posten.", "Wer autark plant, tauscht Anschlusskosten gegen Anlagenkosten: Solar, Speicher, Frisch- und Grauwassersystem. Beides lässt sich rechnen, aber nicht mischen ohne Plan."]],
        ["5. Puffer statt Optimismus", ["Ein Budget ohne Reserve ist keine Planung. Üblich ist eine Reserve für Baustellenüberraschungen: Untergrund, Zufahrt, Nachforderungen der Behörde oder ein zusätzlicher Krantag.", "Wer die Posten getrennt führt statt in einer Pauschale, erkennt sofort, welche Stellschraube ein Projekt wirtschaftlich macht."]],
      ],
      faqs: [
        ["Wie viel sollte ich über den Werkspreis hinaus einplanen?", "Das hängt stark von Zielland, Zufahrt und Anschlusssituation ab. Belastbar wird die Zahl erst, wenn Route und Grundstück geprüft sind – deshalb weist MODUNERA die Posten getrennt aus statt eine Pauschale zu nennen."],
        ["Ist die Lieferung im Preis enthalten?", "Nein. Der Konfigurator rechnet die Lieferung als eigenen Posten je Zielregion. Der Preisvergleich je Land zeigt die hinterlegten Indikationen."],
        ["Kann ich Fundament und Anschlüsse selbst beauftragen?", "Ja, das ist der Regelfall. Diese Leistungen werden lokal vergeben; MODUNERA liefert die technischen Vorgaben, Gewichte und Auflagerpunkte dafür."],
        ["Was ist der häufigste Budgetfehler?", "Die Grundstücksseite zu spät zu prüfen. Zufahrt, Untergrund und Anschlüsse verschieben ein Budget stärker als die Wahl zwischen zwei Modellen."],
      ],
    },
    en: {
      title: "Total budget for a tiny house in Europe: from ex-works price to move-in ready",
      desc: "Which items sit between the ex-works price and a usable tiny house – transport, crane, duties, foundation, connections – and how the budget shifts by destination country.",
      answer: "The ex-works price is rarely more than half of the total budget. Transport, crane, duties, foundation and connections decide whether a calculation holds up.",
      sections: [
        ["1. The ex-works price is a partial figure", ["An ex-works quotation covers model, length, interior, facade, heating, energy and furniture. It ends at the factory gate. Everything after that is project logistics and local work.", "A comparison between suppliers is only fair when both state the same delivery boundary. A low ex-works price with a thin specification can end up costlier than a higher one with a complete line."]],
        ["2. Transport, route and crane", ["The route decides cost and feasibility. Width, height, weight and turning radii determine whether standard transport is enough or a special transport with escort is required.", "On site, crane standing area, ground bearing capacity and access are added. A plot without a made-up access road makes unloading noticeably more expensive."]],
        ["3. Duties and import", ["Customs, import VAT and local fees depend on goods value, import route and status in the destination country. The EU–Türkiye customs union does not treat every product group identically, so this item belongs early in the plan.", "Switzerland follows its own rules because it is not part of the EU customs union. In budget planning that is a separate block, not a detail."]],
        ["4. Foundation and connections", ["Point foundations, strip foundations or a chassis on supports – the choice follows ground, use and permit. Electricity, water and wastewater are contracted locally and are the most variable item.", "Planning off-grid trades connection cost for equipment cost: solar, storage, fresh and grey water systems. Both can be calculated, but not mixed without a plan."]],
        ["5. Contingency instead of optimism", ["A budget without a reserve is not a plan. A reserve for site surprises is normal: ground conditions, access, additional authority requirements or an extra crane day.", "Keeping the items separate rather than in a lump sum shows immediately which lever makes a project viable."]],
      ],
      faqs: [
        ["How much should I plan beyond the ex-works price?", "That depends heavily on destination, access and connection situation. The number only becomes dependable once route and plot are checked, which is why MODUNERA lists the items separately instead of quoting a lump sum."],
        ["Is delivery included in the price?", "No. The configurator calculates delivery as a separate item per destination region. The country price comparison shows the stored indications."],
        ["Can I contract the foundation and connections myself?", "Yes, that is the normal case. These are awarded locally; MODUNERA supplies the technical requirements, weights and bearing points."],
        ["What is the most common budget mistake?", "Checking the plot too late. Access, ground and connections move a budget more than the choice between two models."],
      ],
    },
  },
  {
    deSlug: "grundstueck-stellplatz-europa", enSlug: "plot-and-site-europe", image: "hero-forest.webp",
    sources: ["nl", "dk", "lu", "ch", "de"],
    de: {
      title: "Grundstück & Stellplatz fürs Tiny House: worauf die Zulässigkeit wirklich beruht",
      desc: "Wie Niederlande, Dänemark, Luxemburg, Schweiz und Deutschland die Zulässigkeit eines Tiny House am konkreten Standort prüfen – und welche Unterlagen vorab helfen.",
      answer: "Nicht das Haus entscheidet über die Zulässigkeit, sondern der Standort: Flächennutzung, geplante Nutzungsart und Dauer. Diese Prüfung gehört vor die Modellwahl.",
      sections: [
        ["1. Die Nutzung schlägt die Bauform", ["Ob Wohnen, Ferienvermietung, Büro oder temporäre Aufstellung: Die tatsächliche Nutzung und die Standdauer sind für die rechtliche Einordnung meist wichtiger als die Bezeichnung Tiny House. Ein Fahrgestell schafft keine pauschale Genehmigungsfreiheit.", "Wer die Nutzung später ändert, löst häufig eine erneute Prüfung aus. Das ist planbar, wenn es von Anfang an bekannt ist."]],
        ["2. Fünf Länder, fünf Zuständigkeiten", ["In den Niederlanden bündelt das Omgevingsloket seit 2024 die Regeln von Gemeinde, Provinz, Wasserbehörde und Zentralstaat; der kommunale Omgevingsplan bleibt für den Standort entscheidend. In Dänemark liegt die Zuständigkeit bei der Kommune.", "In Luxemburg genehmigt der Bürgermeister der Gemeinde, und das Vorhaben muss zu den kommunalen Entwicklungs- und Bebauungsplänen passen. In der Schweiz richten sich Verfahren und Ausnahmen nach Kanton und Gemeinde. In Deutschland kommen Bauplanungsrecht und Landesbauordnung zusammen."]],
        ["3. Was die Behörde sehen will", ["Adresse oder Flurstück, geplante Nutzung, Standdauer, Abmessungen, Gewichte, Anschlüsse und Zufahrt. Je vollständiger diese Angaben, desto schneller kommt eine belastbare Auskunft.", "Grundriss, Ansichten, Schnitte und ein Aufstellkonzept liegen für alle MODUNERA Modelle vor und lassen sich der Anfrage direkt beilegen."]],
        ["4. Zufahrt ist ein Genehmigungs- und ein Kostenthema", ["Ein Standort kann baurechtlich zulässig und logistisch trotzdem schwierig sein. Kurvenradien, Traglast, Leitungen über der Fahrbahn und die Kranstellfläche gehören in dieselbe Vorprüfung.", "Diese Punkte früh zu klären verhindert die teuerste Variante: ein genehmigtes Projekt, das nicht angeliefert werden kann."]],
        ["5. Reihenfolge, die funktioniert", ["Standort prüfen, Nutzung festlegen, Unterlagen zusammenstellen, Behördenauskunft einholen, dann Modell und Ausstattung fixieren. Wer umgekehrt vorgeht, plant gegen eine Unbekannte."]],
      ],
      faqs: [
        ["Brauche ich immer eine Genehmigung?", "Bei einer auf Dauer angelegten Wohn- oder Gewerbenutzung in der Regel ja. Kleinere oder temporäre Vorhaben können Ausnahmen haben, müssen aber trotzdem die geltenden Regeln einhalten. Verbindlich ist die Auskunft der zuständigen Stelle."],
        ["Hilft ein Fahrgestell bei der Genehmigung?", "Nicht pauschal. Räder ändern nichts daran, dass eine dauerhafte Nutzung baurechtlich bewertet wird. Sie können aber bei temporären Aufstellungen und beim späteren Versetzen helfen."],
        ["Kann MODUNERA die Genehmigung übernehmen?", "Nein. Das Verfahren führen Eigentümer beziehungsweise beauftragte Planer vor Ort. MODUNERA liefert die technischen Unterlagen, die dafür gebraucht werden."],
        ["Wie lange dauert die Prüfung?", "Das unterscheidet sich je Land, Kommune und Vorhaben erheblich. Eine erste Auskunft ist oft schnell zu bekommen, das förmliche Verfahren dauert länger."],
      ],
    },
    en: {
      title: "Plot and site for a tiny house: what admissibility really rests on",
      desc: "How the Netherlands, Denmark, Luxembourg, Switzerland and Germany assess whether a tiny house is admissible on a specific site – and which documents help upfront.",
      answer: "The site decides admissibility, not the house: land use, intended use and duration. That check belongs before choosing a model.",
      sections: [
        ["1. Use outweighs building form", ["Whether living, holiday rental, office or temporary siting: the actual use and the duration usually matter more for the legal classification than the label tiny house. A chassis does not create blanket exemption from permits.", "Changing the use later often triggers a fresh assessment. That is manageable when it is known from the start."]],
        ["2. Five countries, five competent bodies", ["In the Netherlands the Environment and Planning Portal has combined municipal, provincial, water authority and central government rules since 2024; the municipal environmental plan remains decisive for the site. In Denmark the municipality is responsible.", "In Luxembourg the mayor of the municipality authorises the project, which must fit the communal development and building plans. In Switzerland procedures and exemptions follow cantonal and communal law. In Germany planning law and state building law meet."]],
        ["3. What the authority wants to see", ["Address or parcel, intended use, duration, dimensions, weights, connections and access. The more complete these details, the faster a dependable answer arrives.", "Floor plans, elevations, sections and a siting concept exist for every MODUNERA model and can be attached to the enquiry directly."]],
        ["4. Access is both a permit and a cost topic", ["A site can be admissible in planning terms and still be difficult logistically. Turning radii, load capacity, cables above the carriageway and crane standing area belong in the same preliminary check.", "Clarifying these early avoids the most expensive variant: an approved project that cannot be delivered."]],
        ["5. An order that works", ["Check the site, fix the use, assemble the documents, obtain the authority's position, then fix model and specification. Doing it the other way round means planning against an unknown."]],
      ],
      faqs: [
        ["Do I always need a permit?", "For lasting residential or commercial use, generally yes. Smaller or temporary projects may have exemptions but still have to meet applicable rules. Only the competent authority's position is binding."],
        ["Does a chassis help with the permit?", "Not as a rule. Wheels do not change the fact that permanent use is assessed under building law. They can help with temporary siting and with relocating later."],
        ["Can MODUNERA handle the permit?", "No. The procedure is run by owners or their appointed local planners. MODUNERA supplies the technical documents needed for it."],
        ["How long does the assessment take?", "This differs considerably by country, municipality and project. A first indication is often quick; the formal procedure takes longer."],
      ],
    },
  },
  {
    deSlug: "ganzjaehrig-wohnen-klima-europa", enSlug: "year-round-living-climate-europe", image: "mc6-exterior.webp",
    sources: ["euDim"],
    de: {
      title: "Ganzjährig im Tiny House wohnen: Klima, Dämmung und Feuchte je Zielmarkt",
      desc: "Küstenwind in den Niederlanden, salzhaltige Luft und lange Heizperioden in Dänemark, Höhenlage und Schneelast in der Schweiz – was ein Vier-Jahreszeiten-Aufbau leisten muss.",
      answer: "Ein Tiny House wird nicht durch Dämmstärke allein winterfest, sondern durch das Zusammenspiel von Hülle, Luftdichtheit, Lüftung, Wärmebrückenfreiheit und Heizsystem – abgestimmt auf das Klima am Standort.",
      sections: [
        ["1. Vier Klimaprofile, ein Konstruktionsprinzip", ["Küstenwind, Feuchte und Schlagregen prägen die Niederlande. Dänemark bringt Wind, salzhaltige Luft und lange Heizperioden. Luxemburg ist wechselhaft mit kompakten Grundstücken. Die Schweiz addiert Höhenlage, Schnee, Frost und starke Sommersonne.", "Das Konstruktionsprinzip bleibt gleich: dichte Hülle, kontrollierte Lüftung, wärmebrückenarme Anschlüsse. Was sich ändert, sind Dämmstärken, Fassadenaufbau, Verglasung und Verankerung."]],
        ["2. Luftdichtheit vor Dämmstärke", ["Eine dicke Dämmung mit undichten Anschlüssen verliert mehr Energie als eine dünnere mit sauberer Luftdichtheitsebene. Zusätzlich wandert feuchte Innenluft in die Konstruktion – das ist der eigentliche Schaden.", "Deshalb gehören Dampfbremse, Anschlussbänder und Durchdringungen in die Planung, nicht in die Improvisation auf der Baustelle."]],
        ["3. Lüftung ist bei kleinem Volumen kritischer", ["Ein Tiny House hat wenig Luftvolumen. Kochen, Duschen und zwei Personen erzeugen schnell hohe Feuchte. Ohne kontrollierte Lüftung mit Wärmerückgewinnung steigt das Schimmelrisiko deutlich.", "Fensterlüften ersetzt das im Winter nicht – es kostet die Wärme, die gerade erzeugt wurde."]],
        ["4. Sommer ist das unterschätzte Problem", ["Große Verglasung bringt Tageslicht und im Juli Hitze. Verschattung, Dachaufbau, Speichermasse und Nachtlüftung entscheiden über die Bewohnbarkeit im Sommer stärker als die Klimaanlage.", "In der Schweiz kommt in Höhenlagen intensive Einstrahlung hinzu, während die Nächte kühl bleiben – das ist planbar, wenn es früh berücksichtigt wird."]],
        ["5. Heizsystem folgt dem Standort", ["Wärmepumpe, Fußbodenheizung oder elektrische Direktheizung haben je nach Heizperiode, Strompreis und Anschlusssituation unterschiedliche Wirtschaftlichkeit. In Dänemark mit langer Heizperiode rechnet sich eine effiziente Lösung schneller als in Luxemburg."]],
      ],
      faqs: [
        ["Ist ein MODUNERA Tiny House winterfest?", "Die Vier-Jahreszeiten-Ausführung ist darauf ausgelegt. Entscheidend ist, dass Dämmung, Fenster, Lüftung und Heizung auf das Klima am konkreten Standort abgestimmt werden – das wird je Projekt festgelegt."],
        ["Was ist mit Schneelast in der Schweiz?", "Schnee- und Windlasten sind regional geregelt und gehören in die statische Vorprüfung. Höhenlage und Exposition des Grundstücks bestimmen die Anforderung."],
        ["Wie hoch ist der Heizbedarf?", "Er hängt von Hülle, Klima, Nutzung und Innentemperatur ab. Eine seriöse Zahl entsteht erst mit Standort und Ausführung, nicht als Pauschalwert."],
        ["Braucht man eine Lüftungsanlage?", "Bei ganzjähriger Nutzung ist eine kontrollierte Lüftung dringend zu empfehlen. Sie schützt die Konstruktion und hält die Luftqualität bei kleinem Volumen stabil."],
      ],
    },
    en: {
      title: "Year-round tiny house living: climate, insulation and moisture by market",
      desc: "Coastal wind in the Netherlands, salt-laden air and long heating seasons in Denmark, altitude and snow load in Switzerland – what a four-season build has to deliver.",
      answer: "A tiny house does not become winter-proof through insulation thickness alone, but through envelope, airtightness, ventilation, thermal-bridge-free detailing and heating working together – tuned to the site climate.",
      sections: [
        ["1. Four climate profiles, one construction principle", ["Coastal wind, humidity and driving rain shape the Netherlands. Denmark brings wind, salt-laden air and long heating seasons. Luxembourg is variable with compact plots. Switzerland adds altitude, snow, frost and strong summer sun.", "The construction principle stays the same: a tight envelope, controlled ventilation, low thermal bridging. What changes are insulation thickness, facade build-up, glazing and anchoring."]],
        ["2. Airtightness before insulation thickness", ["Thick insulation with leaky junctions loses more energy than thinner insulation with a clean airtight layer. Humid indoor air also migrates into the construction, and that is the real damage.", "Vapour control, sealing tapes and penetrations therefore belong in the design, not in improvisation on site."]],
        ["3. Ventilation matters more in a small volume", ["A tiny house holds little air. Cooking, showering and two people quickly create high humidity. Without controlled ventilation with heat recovery, mould risk rises sharply.", "Opening windows does not replace it in winter – it costs exactly the heat just produced."]],
        ["4. Summer is the underestimated problem", ["Large glazing brings daylight, and heat in July. Shading, roof build-up, thermal mass and night ventilation decide summer habitability more than air conditioning does.", "In Switzerland, altitude adds intense radiation while nights stay cool – manageable when considered early."]],
        ["5. The heating system follows the site", ["Heat pump, underfloor heating or direct electric heating differ in economics depending on heating season, electricity price and connection situation. In Denmark, with its long heating season, an efficient solution pays back faster than in Luxembourg."]],
      ],
      faqs: [
        ["Is a MODUNERA tiny house winter-proof?", "The four-season build is designed for it. What matters is that insulation, windows, ventilation and heating are matched to the climate at the specific site, which is fixed per project."],
        ["What about snow load in Switzerland?", "Snow and wind loads are regulated regionally and belong in the preliminary structural check. Altitude and exposure of the plot set the requirement."],
        ["How high is the heating demand?", "It depends on envelope, climate, use and indoor temperature. A serious figure only emerges with site and specification, not as a blanket value."],
        ["Is a ventilation system necessary?", "For year-round use, controlled ventilation is strongly recommended. It protects the construction and keeps air quality stable in a small volume."],
      ],
    },
  },
  {
    deSlug: "vermietung-auslastung-europa", enSlug: "rental-and-occupancy-europe", image: "mc4-exterior.webp",
    sources: ["nl", "dk"],
    de: {
      title: "Tiny House vermieten: Auslastung in den Zielmärkten und was die Rechnung trägt",
      desc: "Tiny House als Ferienvermietung in Niederlande, Dänemark, Luxemburg und der Schweiz – Nutzungsrecht, Saison, Ausstattung und die Posten, die eine Rendite realistisch machen.",
      answer: "Eine Vermietung steht und fällt mit der Zulässigkeit der Nutzung am Standort. Erst danach entscheiden Saison, Lage, Ausstattung und Betriebsaufwand über die Wirtschaftlichkeit.",
      sections: [
        ["1. Zuerst die Nutzungsart, dann die Kalkulation", ["Ferienvermietung ist eine eigene Nutzungsart. Ob sie am Standort zulässig ist, entscheidet die Kommune – unabhängig davon, ob das Gebäude mobil ist. Wer erst kauft und dann prüft, riskiert eine nicht nutzbare Einheit.", "In Ferienparks und auf gewerblichen Stellplätzen ist der Rahmen häufig bereits gesetzt, was den Weg deutlich verkürzt."]],
        ["2. Saison schlägt Tagespreis", ["Die Auslastung über das Jahr bestimmt den Ertrag stärker als der Preis pro Nacht. Eine winterfeste Ausführung verlängert die Saison und verändert damit die Rechnung grundlegend.", "Dänemark und die Niederlande haben starke Sommer- und Randsaisons; die Schweiz kann mit Bergbezug eine zweite Wintersaison erschließen."]],
        ["3. Ausstattung, die Bewertungen erzeugt", ["Bad, Küche, Schlafkomfort, Heizung und Schallschutz entscheiden über Bewertungen und Wiederbuchungen. Genau hier zahlt sich integrierte Möbelfertigung aus, weil Stauraum und Bettmaße zum Grundriss passen statt nachträglich hineingestellt zu werden.", "Ein überdachter Außenbereich – wie beim MD 4 – verlängert die nutzbare Saison und ist in Bildern sofort sichtbar."]],
        ["4. Betrieb ist ein Kostenblock", ["Reinigung, Wäsche, Check-in, Wartung, Versicherung und Plattformgebühren gehören in jede Rechnung. Sie werden bei der ersten Kalkulation regelmäßig unterschätzt.", "Wer mehrere Einheiten plant, verteilt diese Kosten besser – das ist häufig der eigentliche Skaleneffekt."]],
        ["5. Realistisch statt versprochen", ["Belastbare Zahlen entstehen aus lokalen Vergleichsobjekten, nicht aus Musterrechnungen. MODUNERA liefert Modell, Ausstattung und Dokumentation; die Ertragsannahmen gehören zum Standort und zum Betreiber."]],
      ],
      faqs: [
        ["Darf ich ein Tiny House als Ferienwohnung vermieten?", "Das hängt von der Zulässigkeit der Nutzungsart am Standort ab und wird kommunal geprüft. Diese Frage gehört vor die Bestellung."],
        ["Welches Modell eignet sich für Vermietung?", "Häufig MD 2 wegen der zwei getrennten Lofts und MD 4 wegen der Veranda. Entscheidend sind Gästezahl, Saison und Lage."],
        ["Garantiert MODUNERA eine Rendite?", "Nein. Auslastung und Preise hängen von Lage, Nachfrage, Betrieb und Wettbewerb ab. Verbindliche Ertragszusagen wären unseriös."],
        ["Wie schnell ist eine Einheit einsatzbereit?", "Nach Lieferung sind Aufstellung, Anschlüsse und Ausstattung nötig. Der Zeitbedarf hängt vom Standort ab, nicht vom Modell."],
      ],
    },
    en: {
      title: "Letting a tiny house: occupancy across the markets and what carries the calculation",
      desc: "A tiny house as a holiday rental in the Netherlands, Denmark, Luxembourg and Switzerland – permitted use, season, specification and the items that make a return realistic.",
      answer: "A rental stands or falls on whether the use is admissible on the site. Only then do season, location, specification and running costs decide the economics.",
      sections: [
        ["1. Use class first, calculation second", ["Holiday rental is a use class of its own. Whether it is admissible on the site is decided by the municipality, regardless of whether the building is mobile. Buying first and checking afterwards risks an unusable unit.", "In holiday parks and on commercial pitches the framework is often already in place, which shortens the path considerably."]],
        ["2. Season beats nightly rate", ["Occupancy across the year drives income more than the price per night. A winter-capable build extends the season and fundamentally changes the calculation.", "Denmark and the Netherlands have strong summer and shoulder seasons; Switzerland can open a second winter season where there is a mountain context."]],
        ["3. Specification that produces reviews", ["Bathroom, kitchen, sleeping comfort, heating and acoustics decide reviews and rebookings. This is exactly where integrated furniture production pays off, because storage and bed dimensions follow the layout instead of being placed into it afterwards.", "A covered outdoor area – as on the MD 4 – extends the usable season and is immediately visible in photographs."]],
        ["4. Operations are a cost block", ["Cleaning, laundry, check-in, maintenance, insurance and platform fees belong in every calculation. They are regularly underestimated in a first estimate.", "Planning several units spreads these costs better, and that is often the real economy of scale."]],
        ["5. Realistic rather than promised", ["Dependable figures come from local comparable properties, not from example calculations. MODUNERA supplies the model, specification and documentation; the revenue assumptions belong to the site and the operator."]],
      ],
      faqs: [
        ["May I rent out a tiny house as a holiday home?", "That depends on whether the use class is admissible on the site and is assessed by the municipality. The question belongs before ordering."],
        ["Which model suits rental use?", "Frequently the MD 2 for its two separate lofts and the MD 4 for its veranda. Guest numbers, season and location are decisive."],
        ["Does MODUNERA guarantee a return?", "No. Occupancy and rates depend on location, demand, operations and competition. Binding revenue promises would not be credible."],
        ["How quickly is a unit ready to operate?", "After delivery, siting, connections and fit-out are required. The time needed depends on the site rather than the model."],
      ],
    },
  },
  {
    deSlug: "zoll-einfuhr-tuerkei-europa", enSlug: "customs-import-turkiye-europe", image: "mc5-exterior.webp",
    sources: ["euTrade", "euDim"],
    de: {
      title: "Zoll & Einfuhr aus der Türkei: wie die Warenseite eines Tiny-House-Projekts läuft",
      desc: "Zollunion, Warengruppen, Einfuhrumsatzsteuer und die Sonderrolle der Schweiz – was bei der Einfuhr eines Tiny House aus der Türkei in die Zielmärkte zu klären ist.",
      answer: "Die EU-Türkei-Zollunion erleichtert vieles, deckt aber nicht jede Warengruppe gleich ab. Einfuhrumsatzsteuer, Nachweise und der Status im Zielland bleiben projektbezogen zu klären.",
      sections: [
        ["1. Zollunion ist nicht gleich zollfrei", ["Die Zollunion zwischen EU und Türkei erfasst den Warenverkehr in wesentlichen Teilen, aber nicht jede Warengruppe identisch. Welche Regelung greift, hängt von Einreihung, Nachweisen und Einfuhrweg ab.", "Für ein Gebäude auf Fahrgestell kommt hinzu, ob es als Ware oder als Fahrzeug bewegt wird – das verändert die Nachweiskette."]],
        ["2. Einfuhrumsatzsteuer bleibt", ["Auch wenn Zölle entfallen, ist die Einfuhrumsatzsteuer im Zielland ein eigener Posten. Sie richtet sich nach Warenwert und nationalem Steuersatz und gehört in die Budgetplanung.", "Ob und wie sie geltend gemacht werden kann, hängt vom Status des Käufers ab – privat oder gewerblich – und ist eine steuerliche Frage vor Ort."]],
        ["3. Die Schweiz ist ein eigener Fall", ["Die Schweiz ist nicht Teil der EU-Zollunion. Einfuhr, Abgaben und Nachweise laufen nach eigenen Regeln, und die Grenzabfertigung ist ein eigener Schritt in der Route.", "Wer in die Schweiz liefert, plant diesen Block getrennt und früh."]],
        ["4. Dokumente, die die Kette tragen", ["Handelsrechnung, Packliste, Ursprungsnachweise, technische Datenblätter mit Maßen und Gewichten sowie Transportdokumente bilden die Grundlage. Fehlt ein Nachweis, steht die Ware – das ist der teuerste Fehler in dieser Kette.", "MODUNERA stellt die produktseitigen Unterlagen bereit; die zollrechtliche Abwicklung erfolgt über Spedition und Zollagent im Zielland."]],
        ["5. Straßenverkehr ist eine zweite Prüfung", ["Baurechtliche Zulässigkeit am Zielort und straßenverkehrsrechtliche Zulässigkeit während der Überführung sind zwei getrennte Fragen. Abmessungen und Gewichte im europäischen Straßenverkehr sind eigens geregelt und entscheiden über Sondertransport und Begleitung."]],
      ],
      faqs: [
        ["Fallen bei der Einfuhr Zölle an?", "Das hängt von Warengruppe, Einreihung und Nachweisen ab. Die Zollunion erleichtert vieles, ist aber keine pauschale Zollfreiheit. Verbindlich ist die Auskunft der Zollbehörde beziehungsweise des Zollagenten im Zielland."],
        ["Wer übernimmt die Zollabwicklung?", "In der Regel eine Spedition mit Zollagent im Zielland. MODUNERA liefert die produktseitigen Unterlagen dafür."],
        ["Ist die Schweiz teurer in der Einfuhr?", "Sie ist vor allem anders: eigene Regeln, eigene Abfertigung, eigener Zeitbedarf. Der Kostenunterschied ergibt sich projektbezogen."],
        ["Kann ich die Einfuhrumsatzsteuer zurückholen?", "Das ist eine steuerliche Frage im Zielland und hängt vom Status des Käufers ab. Sie gehört zur lokalen Steuerberatung, nicht zum Herstellerangebot."],
      ],
    },
    en: {
      title: "Customs and import from Türkiye: how the goods side of a tiny house project runs",
      desc: "Customs union, product groups, import VAT and Switzerland's special position – what has to be clarified when importing a tiny house from Türkiye into the target markets.",
      answer: "The EU–Türkiye customs union simplifies a great deal but does not cover every product group identically. Import VAT, evidence and the buyer's status in the destination country still have to be clarified per project.",
      sections: [
        ["1. A customs union is not duty-free by default", ["The customs union between the EU and Türkiye covers trade in substantial part, but not every product group identically. Which rule applies depends on classification, evidence and import route.", "For a building on a chassis there is the additional question of whether it moves as goods or as a vehicle, which changes the chain of evidence."]],
        ["2. Import VAT remains", ["Even where duties fall away, import VAT in the destination country is a separate item. It follows goods value and the national rate and belongs in budget planning.", "Whether and how it can be reclaimed depends on the buyer's status – private or commercial – and is a local tax question."]],
        ["3. Switzerland is its own case", ["Switzerland is not part of the EU customs union. Import, duties and evidence follow separate rules, and border clearance is its own step in the route.", "Anyone delivering to Switzerland plans this block separately and early."]],
        ["4. The documents that carry the chain", ["Commercial invoice, packing list, proofs of origin, technical data sheets with dimensions and weights, and transport documents form the basis. A missing document stops the goods, and that is the costliest error in this chain.", "MODUNERA provides the product-side documents; customs clearance runs through a forwarder and customs agent in the destination country."]],
        ["5. Road transport is a second assessment", ["Admissibility under building law at the destination and admissibility under road traffic law during transfer are two separate questions. Dimensions and weights in European road transport are separately regulated and decide special transport and escort."]],
      ],
      faqs: [
        ["Are duties payable on import?", "That depends on product group, classification and evidence. The customs union simplifies much but is not blanket duty exemption. Only the customs authority or the customs agent in the destination country is binding."],
        ["Who handles customs clearance?", "Usually a forwarder with a customs agent in the destination country. MODUNERA supplies the product-side documents for it."],
        ["Is importing into Switzerland more expensive?", "Above all it is different: separate rules, separate clearance, separate lead time. The cost difference emerges per project."],
        ["Can I reclaim import VAT?", "That is a tax question in the destination country and depends on the buyer's status. It belongs with local tax advice rather than a manufacturer's quotation."],
      ],
    },
  },
  {
    deSlug: "anschluesse-strom-wasser-abwasser-europa", enSlug: "connections-power-water-wastewater-europe", image: "mc7-interior.webp",
    sources: ["nl", "ch"],
    de: {
      title: "Tiny House Anschlüsse: Strom, Wasser und Abwasser am Zielort",
      desc: "Netzanschluss, Teilautarkie oder Off-Grid – wie sich die Versorgung eines Tiny House in den Zielmärkten planen lässt und welche Kosten wo entstehen.",
      answer: "Die Versorgung ist selten Teil des Hauspreises und fast immer der variabelste Posten. Netzanschluss, Teilautarkie und Off-Grid sind drei Wege mit sehr unterschiedlichen Kostenprofilen.",
      sections: [
        ["1. Drei Wege, drei Kostenprofile", ["Netzanschluss ist im Betrieb am einfachsten, kostet aber je nach Entfernung zur Leitung erheblich. Teilautarkie – Netzstrom plus Solar und Speicher – senkt Betriebskosten bei moderater Investition. Off-Grid verlagert alles in die Anlagentechnik.", "Welcher Weg trägt, entscheidet die Lage: ein Grundstück 150 Meter von der nächsten Leitung entfernt rechnet anders als eines an der Straße."]],
        ["2. Strom", ["Der Hausanschluss wird beim örtlichen Netzbetreiber beantragt. Kosten hängen von Entfernung, Leitungsführung und Anschlussleistung ab. Solar mit Speicher kann den Bezug senken, ersetzt aber im Winter selten den Anschluss vollständig.", "Bei Wärmepumpe oder Direktheizung steigt die benötigte Anschlussleistung – das gehört in dieselbe Anfrage."]],
        ["3. Wasser", ["Ein Anschluss an das öffentliche Netz ist der Regelfall. Alternativ arbeiten Frischwassertanks mit Befüllung, was Autarkie schafft, aber Betriebsaufwand erzeugt.", "In Frostregionen – Dänemark, Schweizer Höhenlagen – gehören frostsichere Leitungsführung und Begleitheizung zur Planung, nicht zur Nachrüstung."]],
        ["4. Abwasser", ["Kanalanschluss, Sammelgrube oder Kleinkläranlage – die Zulässigkeit richtet sich nach Kommune und Gewässerschutz. In den Niederlanden ist zusätzlich die Wasserbehörde über das Omgevingsloket eingebunden.", "Trockentrenntoiletten reduzieren Schwarzwasser, lösen aber die Grauwasserfrage aus Küche und Dusche nicht."]],
        ["5. Reihenfolge der Anfragen", ["Netzbetreiber, Wasserversorger und Kommune parallel anfragen, bevor der Liefertermin steht. Diese Vorlaufzeiten sind der häufigste Grund, warum ein geliefertes Haus noch nicht bewohnbar ist."]],
      ],
      faqs: [
        ["Sind Anschlüsse im Preis enthalten?", "Nein. Anschlüsse werden lokal beauftragt und sind nicht Teil des Werkspreises. MODUNERA liefert die technischen Vorgaben und Anschlusspunkte."],
        ["Ist ein vollständig autarkes Tiny House realistisch?", "Technisch ja, mit Solar, Speicher, Wassertank und Abwasserlösung. Wirtschaftlich hängt es davon ab, wie teuer der Netzanschluss am konkreten Standort wäre."],
        ["Was kostet ein Netzanschluss?", "Das ist stark entfernungsabhängig und wird vom örtlichen Netzbetreiber kalkuliert. Eine pauschale Zahl wäre irreführend."],
        ["Funktioniert das im Winter?", "Mit frostsicherer Leitungsführung, ausreichender Dämmung und passender Heizung ja. In Frostregionen gehört das in die Erstplanung."],
      ],
    },
    en: {
      title: "Tiny house connections: electricity, water and wastewater on site",
      desc: "Grid connection, partial autonomy or off-grid – how to plan the supply of a tiny house in the target markets and where the costs arise.",
      answer: "Supply is rarely part of the house price and almost always the most variable item. Grid connection, partial autonomy and off-grid are three routes with very different cost profiles.",
      sections: [
        ["1. Three routes, three cost profiles", ["A grid connection is simplest in operation but costs considerably depending on the distance to the line. Partial autonomy – grid power plus solar and storage – lowers running costs at moderate investment. Off-grid moves everything into equipment.", "Which route works is decided by location: a plot 150 metres from the nearest line calculates differently from one on the street."]],
        ["2. Electricity", ["The service connection is applied for with the local network operator. Costs depend on distance, routing and connected load. Solar with storage can reduce consumption but rarely replaces the connection entirely in winter.", "With a heat pump or direct heating the required connected load rises, which belongs in the same application."]],
        ["3. Water", ["A connection to the public network is the normal case. Alternatively, fresh water tanks with refilling create autonomy but generate operating effort.", "In frost regions – Denmark, Swiss altitudes – frost-safe routing and trace heating belong in the design rather than in retrofitting."]],
        ["4. Wastewater", ["Sewer connection, collection tank or small treatment plant – admissibility follows municipal rules and water protection. In the Netherlands the water authority is additionally involved through the Environment and Planning Portal.", "Separating dry toilets reduce black water but do not solve the grey water question from kitchen and shower."]],
        ["5. The order of applications", ["Approach network operator, water utility and municipality in parallel before the delivery date is fixed. These lead times are the most common reason a delivered house is not yet habitable."]],
      ],
      faqs: [
        ["Are connections included in the price?", "No. Connections are contracted locally and are not part of the ex-works price. MODUNERA supplies the technical requirements and connection points."],
        ["Is a fully off-grid tiny house realistic?", "Technically yes, with solar, storage, a water tank and a wastewater solution. Economically it depends on how expensive a grid connection would be at that specific site."],
        ["What does a grid connection cost?", "It is heavily distance-dependent and calculated by the local network operator. A blanket figure would be misleading."],
        ["Does it work in winter?", "With frost-safe routing, sufficient insulation and suitable heating, yes. In frost regions that belongs in the initial design."],
      ],
    },
  },
];

function marketGuidePage(guide, lang) {
  const de = lang === "de";
  const c = de ? guide.de : guide.en;
  const file = de ? `blog/europa/${guide.deSlug}/index.html` : `en/guides/${guide.enSlug}/index.html`;
  const root = rootFor(file);
  const alternateDe = `${BASE}blog/europa/${guide.deSlug}/`;
  const alternateEn = `${BASE}en/guides/${guide.enSlug}/`;

  const body = c.sections
    .map(([heading, paragraphs]) => `<h2>${esc(heading)}</h2>${paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}`)
    .join("");
  const sourceList = guide.sources
    .map((key) => `<li><a href="${SOURCES[key][1]}" target="_blank" rel="noopener nofollow">${esc(SOURCES[key][0])} ↗</a></li>`)
    .join("");

  return (
    head({
      file, lang, title: `${c.title} | MODUNERA`, description: c.desc, image: guide.image,
      alternateDe, alternateEn,
      schema: [
        { "@context": "https://schema.org", "@type": "Article", headline: c.title, description: c.desc,
          datePublished: UPDATED, dateModified: UPDATED, inLanguage: de ? "de-DE" : "en",
          author: { "@type": "Organization", name: "MODUNERA" }, publisher: { "@type": "Organization", name: "MODUNERA" },
          mainEntityOfPage: de ? alternateDe : alternateEn },
        faqSchema(c.faqs),
        breadcrumb(de ? [["MODUNERA", ""], ["Europa-Guides", "blog/europa/"], [c.title, `blog/europa/${guide.deSlug}/`]] : [["MODUNERA", "en/"], ["Guides", "en/guides/"], [c.title, `en/guides/${guide.enSlug}/`]]),
      ],
    }) +
    chrome(root, lang) +
    `<main id="main"><section class="page-hero"><div class="container"><div class="breadcrumbs">${UPDATED} · ${de ? "MODUNERA Redaktion" : "MODUNERA editorial"}</div><h1>${esc(c.title)}</h1><p>${esc(c.desc)}</p></div></section>` +
    `<section class="section"><div class="container"><div class="article-shell"><article class="article"><div class="answer-box"><strong>${de ? "Kurzantwort" : "Short answer"}</strong><p>${esc(c.answer)}</p></div>${body}<h2>${de ? "Amtliche Quellen" : "Official sources"}</h2><ul>${sourceList}</ul>${disclaimer(de)}<div class="hero-actions"><a class="btn btn-primary" href="${waLink(de ? "Hallo MODUNERA. Thema: " + c.title + ". Zielland/Ort: __. Nutzung: __. Personen: __. Budget: __. Bitte senden Sie mir eine Ersteinschätzung." : "Hello MODUNERA. Topic: " + c.title + ". Destination/place: __. Intended use: __. People: __. Budget: __. Please send a first assessment.")}" target="_blank" rel="noopener">${de ? "WhatsApp-Projektcheck" : "WhatsApp project check"}</a><a class="btn btn-outline" href="${root}${de ? "preisvergleich/" : "en/price-comparison/"}">${de ? "Preisvergleich je Land" : "Price comparison by country"}</a></div></article><aside class="article-aside"><h4>${de ? "Weiter lesen" : "Read next"}</h4>${MARKET_GUIDES.filter((g) => g !== guide).map((g) => `<a class="post-row" href="${root}${de ? "blog/europa/" + g.deSlug + "/" : "en/guides/" + g.enSlug + "/"}"><strong>${esc((de ? g.de : g.en).title)}</strong></a>`).join("")}</aside></div></div></section>` +
    `<section class="section section-soft"><div class="container"><h2>FAQ</h2><div class="faq-list">${faqMarkup(c.faqs)}</div></div></section></main>` +
    footer(root, lang)
  );
}

/* --- passes --------------------------------------------------------------- */

/* Locale of a page, from its html lang. Anything unknown is German, which is
   what the root of the site is. */
function detectLang(html) {
  const tag = (html.match(/<html\s+lang="([^"]+)"/i) ?? [, "de"])[1].toLowerCase();
  const code = tag.split("-")[0];
  return MENU[code] ? code : "de";
}

async function rewriteNavigation() {
  const files = (await walk(ROOT)).filter((f) => extname(f).toLowerCase() === ".html");
  let changed = 0;
  for (const file of files) {
    const rel = relative(ROOT, file).replaceAll("\\", "/");
    const html = await readFile(file, "utf8");
    if (!html.includes('<nav class="nav"')) continue;
    const lang = detectLang(html);
    // reuse the hreflang tags already on the page as the picker's targets
    const alternates = {};
    for (const m of html.matchAll(/<link rel="alternate" hreflang="([a-z-]+)" href="([^"]+)">/gi)) {
      if (m[1] !== "x-default") alternates[m[1]] = m[2];
    }
    const next = html.replace(/<nav class="nav"[\s\S]*?<\/nav>/, nav(rootFor(rel), lang, alternates));
    if (next !== html) {
      await writeFile(file, next, "utf8");
      changed += 1;
    }
  }
  return changed;
}

/* Repoints every brand reference on the site at assets/brand/. Covers the pages
   this layer does not regenerate — the 7,572 legacy German pages still carry
   their own footer, and they were using the 3.97:1 wordmark as a favicon, which
   renders as an illegible smear at 32px. */
async function rewriteBrand() {
  const files = (await walk(ROOT)).filter((f) => extname(f).toLowerCase() === ".html");
  let changed = 0;
  for (const file of files) {
    const rel = relative(ROOT, file).replaceAll("\\", "/");
    const root = rootFor(rel);
    const original = await readFile(file, "utf8");
    const lang = detectLang(original);
    let html = original;

    html = html.replace(/<a class="brand"([^>]*)>[\s\S]*?<\/a>/g, (match, attrs) => {
      const href = (attrs.match(/href="([^"]*)"/) ?? [, ""])[1];
      return brandLockup(root, href, lang);
    });

    html = html.replace(/<link rel="icon"[^>]*>/g, `<link rel="icon" type="image/png" href="${root}${BRAND}${MARK}">`);

    // catches both the plain string form and the ImageObject form used by the guides
    html = html.replaceAll(`${BASE}assets/images/modunera-logo.png`, `${BASE}${BRAND}${LOGO}-600.png`);
    html = html.replaceAll(`${BASE}assets/images/modunera-mark.png`, `${BASE}${BRAND}${MARK}`);

    if (html !== original) {
      await writeFile(file, html, "utf8");
      changed += 1;
    }
  }
  return changed;
}

/* Swaps the legacy two-icon rail for the WhatsApp dock on the pages this layer
   does not regenerate — the 7,572 German pages carry their own footer. */
/* The cookie notice on 7,545 pages called the site "diese Demo" — written by the
   legacy tools/generate_scale_v3.py, which is no longer in the pipeline, so the
   wording persisted in committed HTML. It is not a demo and saying so on every
   page is a trust problem, not a wording problem. The text names the two services
   that "all" switches on — Google Ads conversion tracking and Google Analytics 4, configured in
   assets/js/integration-config.json — and must change if that list changes. */
const COOKIE_NOTICE = {
  de: ["Ihre Privatsphäre", "Mit „Alle akzeptieren“ erlauben Sie Google Ads Conversion-Tracking und Google Analytics: Google erfährt, ob eine Anfrage über eine Anzeige kam, und wir sehen, welche Seiten genutzt werden. Mit „Nur notwendig“ wird nichts geladen.", "Nur notwendig", "Alle akzeptieren"],
  en: ["Your privacy", "\"Accept all\" allows Google Ads conversion tracking and Google Analytics: Google learns whether an enquiry came through an ad, and we see which pages are used. With \"Necessary only\" nothing is loaded.", "Necessary only", "Accept all"],
  nl: ["Uw privacy", "Met „Alles accepteren” staat u Google Ads-conversietracking en Google Analytics toe: Google ziet of een aanvraag via een advertentie kwam, en wij zien welke pagina’s worden gebruikt. Met „Alleen noodzakelijk” wordt niets geladen.", "Alleen noodzakelijk", "Alles accepteren"],
  da: ["Dit privatliv", "Med „Accepter alle“ tillader du Google Ads-konverteringssporing og Google Analytics: Google ser, om en forespørgsel kom via en annonce, og vi ser, hvilke sider der bruges. Med „Kun nødvendige“ indlæses intet.", "Kun nødvendige", "Accepter alle"],
  fr: ["Votre vie privée", "« Tout accepter » autorise le suivi des conversions Google Ads et Google Analytics : Google sait si une demande provient d'une annonce, et nous voyons quelles pages sont consultées. Avec « Nécessaires uniquement », rien n'est chargé.", "Nécessaires uniquement", "Tout accepter"],
};

async function rewriteCookieNotice() {
  const files = (await walk(ROOT)).filter((f) => extname(f).toLowerCase() === ".html");
  let changed = 0;
  for (const file of files) {
    const original = await readFile(file, "utf8");
    if (!original.includes('<div class="cookie">')) continue;
    const [title, text, essential, all] = COOKIE_NOTICE[detectLang(original)] ?? COOKIE_NOTICE.de;
    const markup = `<div class="cookie"><strong>${title}</strong><p class="legal-note">${text}</p>` +
      `<div class="cookie-actions"><button class="btn btn-dark" data-cookie="essential">${essential}</button>` +
      `<button class="btn btn-primary" data-cookie="all">${all}</button></div></div>`;
    const html = original.replace(/<div class="cookie">[\s\S]*?<\/div><\/div>/, markup);
    if (html === original) continue;
    await writeFile(file, html, "utf8");
    changed += 1;
  }
  return changed;
}

async function rewriteWhatsapp() {
  const files = (await walk(ROOT)).filter((f) => extname(f).toLowerCase() === ".html");
  let changed = 0;
  for (const file of files) {
    const rel = relative(ROOT, file).replaceAll("\\", "/");
    const original = await readFile(file, "utf8");
    /* The dock's markup depends on assets/css/styles.css. On a page that does not
       load that stylesheet — a self-contained page without it — the
       injected SVGs render at their intrinsic size, which is the full width of
       the viewport, three times. Found by loading the demo and looking at it.
       So the dock goes only where its stylesheet already is; that is a property
       of the page, not a path list that has to be remembered. */
    if (!original.includes("assets/css/styles.css")) continue;
    // the page's own declaration, so the Dutch, Danish and French sections stop
    // opening a German panel
    const lang = detectLang(original);
    const dock = whatsappDock(lang);
    // A dock already on the page is replaced rather than skipped: that is what lets
    // a change to the markup, the icons or the translations reach the whole tree.
    // Legacy pages carry the old two-icon rail; pages with neither get the dock
    // appended before </body>.
    const html = original.includes('id="waDock"')
      ? original.replace(/<div class="wa-dock"[\s\S]*?<\/script>/, dock)
      : original.includes('<div class="floating-actions">')
        ? original.replace(/<div class="floating-actions">[\s\S]*?<\/div>/, dock)
        : original.replace("</body>", dock + "</body>");
    if (html !== original) {
      await writeFile(file, html, "utf8");
      changed += 1;
    }
  }
  return changed;
}

/* Hero slideshow. Five stills, crossfaded by CSS alone — no library, no script.
   Only the first is fetched at high priority; the rest are hints-lowered so they
   never compete with the page. */
/* Real photographs, not renders.

   The hero ran on five renders, and the first two a visitor saw were a house
   under palm trees and a poolside scene — which reads as a holiday resort in the
   tropics to a buyer in Germany, the Netherlands, Denmark, Luxembourg or
   Switzerland. These are five finished MODUNERA houses, photographed on site,
   prepared by tools/social/ingest_site_photos.py so the grading matches the
   social feed. The renders stay where they belong: illustrating the eight models.

   Finished houses only. A steel frame and a half-clad module belong on the
   production page, not in the first thing a buyer sees — the hero has to show
   what they would be buying, complete. Four frames rather than five, because
   there are four worth showing and padding it with a weaker one costs more than
   the extra slide is worth. */
/* Kept in step with HERO_NAMES in tools/social/ingest_site_photos.py: only a
   name listed there gets the -portrait and -1100 derivatives this markup asks
   for, so adding a slide here without adding it there produces a 404 on phones. */
const HERO_SLIDES = [
  "aframe-olive-grove",
  "unit-angular-dark",
  "aframe-lawn",
  "unit-trailer-gable",
  "aframe-night",
  "aframe-deck-olive",
];

function heroSlides(root) {
  const imgs = HERO_SLIDES.map((name, i) => {
    const base = `${root}assets/images/photos/${name}`;
    const priority = i === 0 ? 'fetchpriority="high"' : 'fetchpriority="low"';
    // Phones get a 3:4 crop: a landscape still in a tall portrait box loses about
    // two thirds of its width to object-fit:cover, which left the house unreadable.
    return `<picture><source media="(max-width:640px)" srcset="${base}-portrait.webp"><img src="${base}-1100.webp" srcset="${base}-760.webp 760w, ${base}-1100.webp 1100w" sizes="(min-width:921px) 50vw, 100vw" alt="" decoding="async" ${priority}></picture>`;
  }).join("");
  return `<div class="hero-slides" aria-hidden="true">${imgs}</div>`;
}

/* Puts the slideshow inside the .hero-media wrapper on all five home pages.
   It replaces an existing block rather than skipping it: the German page was
   carrying the first version of this markup, from before the 3:4 phone crop was
   added, and skipping meant it never picked the crop up. Rewriting produces
   identical bytes on the second run, so the pipeline stays idempotent. */
async function insertHeroSlides() {
  let added = 0;
  for (const rel of ["index.html", "en/index.html", "nl/index.html", "da/index.html", "fr/index.html"]) {
    const file = join(ROOT, rel);
    const html = await readFile(file, "utf8");
    const wanted = `<div class="hero-media">${heroSlides(rootFor(rel))}</div>`;
    const current = html.match(/<div class="hero-media">[\s\S]*?<\/div><div class="hero-grain">/);
    let next;
    if (current) {
      next = html.replace(current[0], `${wanted}<div class="hero-grain">`);
    } else if (html.includes('<div class="hero-media"></div>')) {
      next = html.replace('<div class="hero-media"></div>', wanted);
    } else {
      throw new Error(`hero-media wrapper missing in ${rel}`);
    }
    if (next === html) continue;
    await writeFile(file, next, "utf8");
    added += 1;
  }
  return added;
}

async function buildSitemaps() {
  const all = await walk(ROOT, []);
  const skip = new Set(["admin-demo", "customer-portal", "saved-designs", "booking"]);
  const urls = all
    .filter((f) => f.endsWith("index.html"))
    .map((f) => relative(ROOT, f).replaceAll("\\", "/"))
    .filter((rel) => !skip.has(rel.split("/")[0]))
    .map((rel) => canonicalFor(rel))
    .sort();
  const dir = join(ROOT, "sitemaps");
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const names = [];
  for (let i = 0; i < urls.length; i += 2000) {
    const chunk = urls.slice(i, i + 2000);
    const name = `sitemap-${String(names.length + 1).padStart(4, "0")}.xml`;
    names.push(name);
    const body = chunk
      .map((url) => `<url><loc>${esc(url)}</loc><lastmod>${UPDATED}</lastmod><changefreq>${url.includes("/blog/") || url.includes("/guides/") || url.includes("/ratgeber/") ? "monthly" : "weekly"}</changefreq><priority>${url === BASE ? "1.0" : url.includes("/standorte/") || url.includes("/locations/") ? "0.6" : "0.8"}</priority></url>`)
      .join("");
    await put(`sitemaps/${name}`, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</urlset>`);
  }
  await put("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${names.map((n) => `<sitemap><loc>${BASE}sitemaps/${n}</loc><lastmod>${UPDATED}</lastmod></sitemap>`).join("")}</sitemapindex>`);
  return { urls: urls.length, sitemaps: names.length };
}

async function main() {
  const pricing = await loadPricing();

  await put("modellvergleich/index.html", modelComparisonPage(pricing, "de"));
  await put("en/model-comparison/index.html", modelComparisonPage(pricing, "en"));
  await put("preisvergleich/index.html", priceComparisonPage(pricing, "de"));
  await put("en/price-comparison/index.html", priceComparisonPage(pricing, "en"));
  await put("vorteile/index.html", advantagesPage(pricing, "de"));
  await put("en/advantages/index.html", advantagesPage(pricing, "en"));

  for (const lang of ["de", "en"]) {
    await put(`${COMMERCIAL.hub.slug[lang]}/index.html`, commercialHubPage(lang));
    for (const seg of COMMERCIAL.segments) await put(`${seg.slug[lang]}/index.html`, commercialSegmentPage(seg, lang));
  }

  for (const lang of ["de", "en"]) {
    await put(lang === "de" ? "regionen/index.html" : "en/regions/index.html", regionIndexPage(lang));
    for (const region of REGIONS.regions) {
      await put(lang === "de" ? `regionen/${region.slug.de}/index.html` : `en/regions/${region.slug.en}/index.html`, regionPage(region, lang));
    }
  }

  await buildB2B();
  await buildCatalog();

  const posts = await collectGuides();
  const { groups, rest } = groupGuides(posts);
  await put("ratgeber/index.html", guideHubPage(posts, groups, rest));
  let categoryPages = 0;
  for (const category of GUIDE_CATEGORIES) {
    const list = groups.get(category.slug);
    if (!list.length) continue;
    await put(`ratgeber/${category.slug}/index.html`, guideCategoryPage(category, list));
    categoryPages += 1;
  }

  for (const guide of MARKET_GUIDES) {
    await put(`blog/europa/${guide.deSlug}/index.html`, marketGuidePage(guide, "de"));
    await put(`en/guides/${guide.enSlug}/index.html`, marketGuidePage(guide, "en"));
  }

  const navChanged = await rewriteNavigation();
  const heroSlideshows = await insertHeroSlides();
  const brandChanged = await rewriteBrand();
  const waChanged = await rewriteWhatsapp();
  const cookieChanged = await rewriteCookieNotice();
  const sitemap = await buildSitemaps();

  // keep the build report in step, since validate-modunera.mjs reports its sitemap_urls
  const reportPath = join(ROOT, "build-report-modunera.json");
  const report = JSON.parse(await readFile(reportPath, "utf8"));
  report.sitemap_urls = sitemap.urls;
  report.sitemap_files = sitemap.sitemaps;
  report.generated_comparison_pages = 6;
  report.generated_guide_hub_pages = 1 + categoryPages;
  report.generated_market_guides = MARKET_GUIDES.length * 2;
  report.categorised_guides = posts.length;
  await writeFile(reportPath, JSON.stringify(report, null, 2) + "\n", "utf8");

  console.log(JSON.stringify({
    layer: "v2",
    newPages: 6 + 1 + categoryPages + MARKET_GUIDES.length * 2,
    guideCategories: categoryPages,
    categorisedGuides: posts.length,
    marketGuides: MARKET_GUIDES.length * 2,
    navigationRewritten: navChanged,
    heroSlideshows,
    brandRewritten: brandChanged,
    whatsappDocks: waChanged,
    cookieNotices: cookieChanged,
    sitemap,
  }));
}

await main();
