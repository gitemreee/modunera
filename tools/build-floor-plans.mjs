/**
 * Kat planı çizici.
 *
 * Neden görsel üretici değil de SVG: kat planı teknik bir çizimdir. Müşteri
 * üstündeki sayıyı ölçer ve ona göre sipariş verir. Görsel üreten modeller
 * küçük sayıları bozuk yazar ve paralel duvarları paralel tutmaz — bu çizim
 * için yanlış araç. SVG milimetre hassasiyetinde, ölçeklenebilir, çok dilli
 * ve dosya boyutu birkaç kilobayt.
 *
 * Birim: milimetre. SVG kullanıcı birimi = 1 mm, böylece data dosyasındaki
 * sayı doğrudan çizime gider; dönüşüm yok, yuvarlama hatası yok.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("../", import.meta.url));
const DATA = join(repoRoot, "data/floor-plans.json");

const outDir = process.argv.includes("--out")
  ? process.argv[process.argv.indexOf("--out") + 1]
  : join(repoRoot, "assets/images/plans");

/* Çizgi kalınlıkları mm cinsinden. 8 m'lik bir çizim ~900 px genişlikte
   gösterilince 1 px ≈ 9 mm; bu yüzden ince çizgi 10 mm, kalın 25 mm. */
const LW = { wall: 25, thin: 8, dim: 7, fixture: 10 };

/* --text-scale: a 10 m plan fitted to a 1080 px Instagram post puts a 150 mm
   room label at about 13 px, which a phone shows at under 5 pt. The web pages
   can keep the drawing's own proportions; a post needs the words read.
   --bare: no title block, because the post carries its own heading. */
const argValue = (flag, fallback) => {
  const i = process.argv.indexOf(flag);
  return i === -1 ? fallback : process.argv[i + 1];
};
const TEXT_SCALE = Number(argValue("--text-scale", "1"));
const BARE = process.argv.includes("--bare");
const ONLY_LANG = argValue("--lang", null);
const FS = Object.fromEntries(Object.entries(
  { room: 150, dim: 120, title: 260, note: 105, area: 110 }
).map(([k, v]) => [k, Math.round(v * (k === "title" || k === "note" ? 1 : TEXT_SCALE))]));

/* The site's own tokens, as measured in social/instagram/02-design-system/
   brand-rules.md, so a plan can sit in the feed next to the other posts and
   pass the same colour check they do. The first palette was chosen by eye and
   used five colours the site never paints. */
const PALETTE = {
  ink: "#2E4733",        // --moss-deep: walls and room names
  wall: "#2E4733",
  wallFill: "#2E4733",
  floor: "#F5F5F5",      // --paper, the site's body ground
  fixture: "#D0D6C5",    // --sage at 45% over --paper, flattened (see over() in the social tools)
  fixtureLine: "#3A5A40",// --ink
  dim: "#4A5748",        // --muted: dimensions and areas, the site's body copy colour
  accent: "#97311A",     // --roof: only for the unconfirmed stamp
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/** 8000 -> "8,00 m" — Almanca ondalık virgül, sitenin geri kalanıyla aynı. */
const mToLabel = (mm) => (mm / 1000).toFixed(2).replace(".", ",") + " m";
const areaLabel = (mm2) => (mm2 / 1e6).toFixed(1).replace(".", ",") + " m²";

/**
 * Ölçü zinciri. Mimari çizimde ölçü, uzatma çizgileri + eğik işaret +
 * çizginin ÜSTÜNDE sayı demektir; ok başı değil. Yatay ve dikey destekli.
 */
function dimChain(segments, { x, y, vertical = false, flip = false }) {
  const out = [];
  const tick = 70;
  let cursor = 0;
  const ext = flip ? -1 : 1;

  for (const seg of segments) {
    const a = cursor;
    const b = cursor + seg.len;
    const [ax, ay] = vertical ? [x, y + a] : [x + a, y];
    const [bx, by] = vertical ? [x, y + b] : [x + b, y];

    // uzatma çizgileri: ölçü çizgisinden nesneye doğru
    for (const [px, py] of [[ax, ay], [bx, by]]) {
      const [ex, ey] = vertical ? [px - ext * tick * 1.6, py] : [px, py - ext * tick * 1.6];
      out.push(`<line x1="${px}" y1="${py}" x2="${ex}" y2="${ey}" stroke="${PALETTE.dim}" stroke-width="${LW.dim}"/>`);
    }
    // ölçü çizgisi
    out.push(`<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="${PALETTE.dim}" stroke-width="${LW.dim}"/>`);
    // uçlardaki eğik işaret
    for (const [px, py] of [[ax, ay], [bx, by]]) {
      out.push(`<line x1="${px - tick / 2}" y1="${py - tick / 2}" x2="${px + tick / 2}" y2="${py + tick / 2}" stroke="${PALETTE.dim}" stroke-width="${LW.dim}"/>`);
    }
    // sayı
    const mx = vertical ? x : x + (a + b) / 2;
    const my = vertical ? y + (a + b) / 2 : y;
    const rot = vertical ? ` transform="rotate(-90 ${mx} ${my})"` : "";
    out.push(
      `<text x="${mx}" y="${my - Math.round(55 * TEXT_SCALE)}" font-size="${FS.dim}" fill="${PALETTE.dim}" ` +
      `text-anchor="middle" font-family="system-ui,sans-serif"${rot}>${esc(mToLabel(seg.len))}</text>`
    );
    cursor = b;
  }
  return out.join("\n    ");
}

/** Kapı: duvardaki boşluk + açılım yayı. Gerçek kapılar böyle çizilir. */
function door(o, wall) {
  const { x, y, width, dir = 1, face = "h" } = o;
  const sweep = dir > 0 ? 1 : 0;
  if (face === "h") {
    const hinge = x, tip = x + width;
    return `<path d="M ${hinge} ${y} L ${hinge} ${y - dir * width} A ${width} ${width} 0 0 ${sweep} ${tip} ${y}" ` +
      `fill="none" stroke="${PALETTE.fixtureLine}" stroke-width="${LW.thin}"/>`;
  }
  const hinge = y, tip = y + width;
  return `<path d="M ${x} ${hinge} L ${x + dir * width} ${hinge} A ${width} ${width} 0 0 ${sweep} ${x} ${tip}" ` +
    `fill="none" stroke="${PALETTE.fixtureLine}" stroke-width="${LW.thin}"/>`;
}

/** Pencere: duvar içinde üç ince çizgi — standart gösterim. */
function windowSym(o, wallT) {
  const { x, y, width, face = "h" } = o;
  const l = [];
  if (face === "h") {
    l.push(`<rect x="${x}" y="${y - wallT / 2}" width="${width}" height="${wallT}" fill="${PALETTE.floor}" stroke="none"/>`);
    for (const k of [-wallT / 2, 0, wallT / 2]) {
      l.push(`<line x1="${x}" y1="${y + k}" x2="${x + width}" y2="${y + k}" stroke="${PALETTE.wall}" stroke-width="${LW.thin}"/>`);
    }
  } else {
    l.push(`<rect x="${x - wallT / 2}" y="${y}" width="${wallT}" height="${width}" fill="${PALETTE.floor}" stroke="none"/>`);
    for (const k of [-wallT / 2, 0, wallT / 2]) {
      l.push(`<line x1="${x + k}" y1="${y}" x2="${x + k}" y2="${y + width}" stroke="${PALETTE.wall}" stroke-width="${LW.thin}"/>`);
    }
  }
  return l.join("\n    ");
}

/** Sürme kapı: duvar boşluğunda üst üste binen iki kanat. Yay YOK. */
function sliding(o, wallT) {
  const { x, y, width, face = "h" } = o;
  const leaf = width / 2, d = wallT * 0.32, l = [];
  if (face === "h") {
    l.push(`<rect x="${x}" y="${y - wallT / 2}" width="${width}" height="${wallT}" fill="${PALETTE.floor}"/>`);
    l.push(`<rect x="${x}" y="${y - d * 1.6}" width="${leaf}" height="${d}" fill="${PALETTE.fixture}" stroke="${PALETTE.fixtureLine}" stroke-width="${LW.thin}"/>`);
    l.push(`<rect x="${x + leaf}" y="${y + d * 0.6}" width="${leaf}" height="${d}" fill="${PALETTE.fixture}" stroke="${PALETTE.fixtureLine}" stroke-width="${LW.thin}"/>`);
  } else {
    l.push(`<rect x="${x - wallT / 2}" y="${y}" width="${wallT}" height="${width}" fill="${PALETTE.floor}"/>`);
    l.push(`<rect x="${x - d * 1.6}" y="${y}" width="${d}" height="${leaf}" fill="${PALETTE.fixture}" stroke="${PALETTE.fixtureLine}" stroke-width="${LW.thin}"/>`);
    l.push(`<rect x="${x + d * 0.6}" y="${y + leaf}" width="${d}" height="${leaf}" fill="${PALETTE.fixture}" stroke="${PALETTE.fixtureLine}" stroke-width="${LW.thin}"/>`);
  }
  return l.join("\n    ");
}

function level(model, lv, lang) {
  const { length_mm: L, width_mm: W } = model.envelope;
  const t = model.wall_mm;
  const parts = [];

  /* Döşeme + dış kabuk. L planda kabuk dikdörtgen değil: ana kol x boyunca,
     kanat uzak uçtan y boyunca iniyor. İç çokgen duvar kalınlığı kadar
     içeri alınıyor; (A-W, W) noktasındaki köşe İÇBÜKEY olduğu için inset
     orada ters yöne döner — dikdörtgen mantığıyla çizilirse duvar yenir. */
  if (model.envelope.shape === "L") {
    const A = model.envelope.length_mm, B = model.envelope.depth_mm;
    const outer = [[0,0],[A,0],[A,B],[A-W,B],[A-W,W],[0,W]];
    const inner = [[t,t],[A-t,t],[A-t,B-t],[A-W+t,B-t],[A-W+t,W-t],[t,W-t]];
    const d = (pts) => "M " + pts.map(([x,y]) => `${x} ${y}`).join(" L ") + " Z";
    parts.push(`<path d="${d(outer)}" fill="${PALETTE.wallFill}"/>`);
    parts.push(`<path d="${d(inner)}" fill="${PALETTE.floor}"/>`);
  } else {
    parts.push(`<rect x="0" y="0" width="${L}" height="${W}" fill="${PALETTE.wallFill}"/>`);
    parts.push(`<rect x="${t}" y="${t}" width="${L - 2 * t}" height="${W - 2 * t}" fill="${PALETTE.floor}"/>`);
  }

  // iç bölmeler
  for (const p of lv.partitions ?? []) {
    const pt = p.thickness_mm ?? Math.round(t * 0.6);
    if (p.axis === "v") {
      parts.push(`<rect x="${p.at - pt / 2}" y="${p.from}" width="${pt}" height="${p.to - p.from}" fill="${PALETTE.wallFill}"/>`);
    } else {
      parts.push(`<rect x="${p.from}" y="${p.at - pt / 2}" width="${p.to - p.from}" height="${pt}" fill="${PALETTE.wallFill}"/>`);
    }
  }

  /* What a room label must not sit on: the fixtures, and the sweep of every
     door. A door's leaf is drawn from its hinge by `dir`, so the box is taken
     on that side — the same geometry door() draws. */
  const obstacles = [
    ...(lv.fixtures ?? []).map((f) => ({ x0: f.x, x1: f.x + f.w, y0: f.y, y1: f.y + f.h })),
    ...(lv.openings ?? []).filter((o) => o.type === "door").map((o) => {
      const s = (o.dir ?? 1) * o.width;
      return o.face === "v"
        ? { x0: Math.min(o.x, o.x + s), x1: Math.max(o.x, o.x + s), y0: o.y, y1: o.y + o.width }
        : { x0: o.x, x1: o.x + o.width, y0: Math.min(o.y, o.y - s), y1: Math.max(o.y, o.y - s) };
    }),
  ];

  // sabit donatı: mutfak tezgâhı, ıslak hacim, merdiven, yatak
  for (const f of lv.fixtures ?? []) {
    parts.push(
      `<rect x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" rx="${f.rx ?? 0}" ` +
      `fill="${PALETTE.fixture}" stroke="${PALETTE.fixtureLine}" stroke-width="${LW.fixture}"/>`
    );
    // merdiven basamakları
    if (f.steps) {
      const n = f.steps, horiz = f.w > f.h;
      for (let i = 1; i < n; i++) {
        const k = i / n;
        parts.push(horiz
          ? `<line x1="${f.x + f.w * k}" y1="${f.y}" x2="${f.x + f.w * k}" y2="${f.y + f.h}" stroke="${PALETTE.fixtureLine}" stroke-width="${LW.thin}"/>`
          : `<line x1="${f.x}" y1="${f.y + f.h * k}" x2="${f.x + f.w}" y2="${f.y + f.h * k}" stroke="${PALETTE.fixtureLine}" stroke-width="${LW.thin}"/>`);
      }
    }
    /* A label wider than its box is not printed. At web scale every label
       fits; at the social text scale "Shower" outgrows a 900 mm tray and lands
       on the room name next to it. The fixture is legible by its shape. */
    const fits = (s) => s.length * 0.62 * FS.area <= f.w * 0.92;   // measured, not average, glyph width
    // and not under a door's sweep, which crosses fixtures in a small bath
    const lw = (f.label?.[lang] ?? "").length * 0.62 * FS.area, lx = f.x + f.w / 2, ly = f.y + f.h / 2;
    const swept = obstacles.some((o) => o !== obstacles.find((q) => q.x0 === f.x && q.y0 === f.y)
      && o.x1 > lx - lw / 2 && o.x0 < lx + lw / 2 && o.y1 > ly - FS.area * 0.6 && o.y0 < ly + FS.area * 0.3
      && !(o.x0 === f.x && o.x1 === f.x + f.w && o.y0 === f.y && o.y1 === f.y + f.h)
      && (lv.fixtures ?? []).every((q) => !(o.x0 === q.x && o.y0 === q.y && o.x1 === q.x + q.w && o.y1 === q.y + q.h)));
    if (f.label?.[lang] && fits(f.label[lang]) && !swept) {
      parts.push(
        `<text x="${f.x + f.w / 2}" y="${f.y + f.h / 2 + FS.area * 0.35}" font-size="${FS.area}" ` +
        `fill="${PALETTE.fixtureLine}" text-anchor="middle" font-family="system-ui,sans-serif">${esc(f.label[lang])}</text>`
      );
    }
  }

  for (const o of lv.openings ?? []) {
    if (o.type === "door") parts.push(door(o));
    else if (o.type === "sliding") parts.push(sliding(o, o.wall_mm ?? t));
    else parts.push(windowSym(o, o.wall_mm ?? t));
  }

  // oda adı + alanı
  for (const r of lv.rooms ?? []) {
    let cx = r.x + r.w / 2;
    // Donatı bölgenin ortasını kaplıyorsa etiket üste veya alta alınır,
    // yoksa oda adı yatak/dolap etiketinin üstüne biner.
    // Alta yaslarken alan satırına da yer bırak, yoksa duvarın içine düşer.
    let cy = r.label_at === "bottom" ? r.y + r.h - FS.room * 0.9 - (r.no_area ? 0 : FS.area * 1.15)
             : r.label_at === "top"    ? r.y + FS.room * 1.1
             : r.y + r.h / 2;
    /* Placement by score. A label that crosses a wall is the worst outcome — it
       reads as belonging to the next room, or to the outside — so leaving the
       room costs far more than overlapping a fixture. Overlap is charged by
       area. The declared position is tried first and kept on a tie, so a label
       that was already clear does not move. */
    const name = r.label[lang] ?? r.label.de;
    const boxW = Math.max(name.length * 0.6 * FS.room, r.no_area ? 0 : 7 * 0.6 * FS.area);
    // The area line sits 1.15 room-sizes under the name (see the text below),
    // so the box reaches that far plus the area type's own descent.
    const above = FS.room * 0.85, below = r.no_area ? FS.room * 0.25 : FS.room * 1.15 + FS.area * 0.3;
    const pad = FS.room * 0.4;     // 60 mm at web scale, as before
    const score = (x, y) => {
      const b = { x0: x - boxW / 2, x1: x + boxW / 2, y0: y - above, y1: y + below };
      let s = 0;
      for (const o of obstacles) {
        const w = Math.min(b.x1, o.x1) - Math.max(b.x0, o.x0), h = Math.min(b.y1, o.y1) - Math.max(b.y0, o.y0);
        if (w > 0 && h > 0) s += w * h;
      }
      const out = Math.max(0, r.x + pad - b.x0) + Math.max(0, b.x1 - (r.x + r.w - pad))
                + Math.max(0, r.y + pad - b.y0) + Math.max(0, b.y1 - (r.y + r.h - pad));
      return s + out * FS.room * 1e3;
    };
    const ys = [cy, r.y + pad + above, r.y + r.h / 2, r.y + r.h - pad - below];
    const xs = [cx, r.x + pad + boxW / 2, r.x + r.w - pad - boxW / 2];
    // gap centres: the middle of each stretch no fixture or door covers
    const spans = obstacles.filter((o) => o.x1 > r.x && o.x0 < r.x + r.w)
      .map((o) => [Math.max(o.x0, r.x), Math.min(o.x1, r.x + r.w)]).sort((a, b) => a[0] - b[0]);
    let cur = r.x;
    for (const [a, b] of spans) { if (a > cur) xs.push((cur + a) / 2); cur = Math.max(cur, b); }
    if (cur < r.x + r.w) xs.push((cur + r.x + r.w) / 2);
    let best = { x: cx, y: cy, s: score(cx, cy) };
    for (const y of ys) for (const x of xs) {
      const s = score(x, y);
      if (s < best.s - 1e-6) best = { x, y, s };
    }
    cx = best.x; cy = best.y;
    parts.push(
      `<text x="${cx}" y="${cy}" font-size="${FS.room}" fill="${PALETTE.ink}" text-anchor="middle" ` +
      `font-family="system-ui,sans-serif" font-weight="600">${esc(r.label[lang] ?? r.label.de)}</text>`,
      r.no_area ? "" :
      `<text x="${cx}" y="${cy + FS.room * 1.15}" font-size="${FS.area}" fill="${PALETTE.dim}" ` +
      `text-anchor="middle" font-family="system-ui,sans-serif">${esc(areaLabel(r.w * r.h))}</text>`
    );
  }
  return parts.join("\n    ");
}

function render(model, lv, lang, strings) {
  const { length_mm: L, width_mm: W } = model.envelope;
  const t = model.wall_mm;
  const isL = model.envelope.shape === "L";
  const H = isL ? model.envelope.depth_mm : W;   // çizimin dikey kapladığı yer
  const m = {
    l: Math.round(900 * Math.max(1, TEXT_SCALE * 0.8)), r: 420 + (isL ? Math.round(400 * (TEXT_SCALE - 1)) : 0),
    t: Math.round(1000 * Math.max(1, TEXT_SCALE * 0.85)), b: BARE ? 120 : 1250,
  };
  const vw = L + m.l + m.r, vh = H + m.t + m.b;

  const inner = lv.partitions?.filter((p) => p.axis === "v").map((p) => p.at) ?? [];
  const stops = [0, ...inner.sort((a, b) => a - b), L];
  const segs = stops.slice(1).map((s, i) => ({ len: s - stops[i] }));

  const unconfirmed = !model.confirmed;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-m.l} ${-m.t} ${vw} ${vh}" width="100%" role="img"
     aria-label="${esc(model.name)} ${esc(lv.label[lang] ?? lv.label.de)}">
  <title>${esc(model.name)} — ${esc(lv.label[lang] ?? lv.label.de)}</title>
  ${BARE ? "" : `<rect x="${-m.l}" y="${-m.t}" width="${vw}" height="${vh}" fill="#ffffff"/>`}
  <g>
    ${level(model, lv, lang)}
  </g>
  <g>
    ${segs.length > 1 ? dimChain(segs, { x: 0, y: -260 }) : ""}
    ${dimChain([{ len: L }], { x: 0, y: -720 * Math.max(1, TEXT_SCALE * 0.9) })}
    ${dimChain([{ len: W }], { x: -480 * Math.max(1, TEXT_SCALE * 0.8), y: 0, vertical: true, flip: true })}
    ${isL ? dimChain([{ len: model.envelope.depth_mm }], { x: L + 300 * TEXT_SCALE, y: 0, vertical: true }) : ""}
  </g>
  ${BARE ? "" : `<g font-family="system-ui,sans-serif">
    <text x="0" y="${H + 560}" font-size="${FS.title}" fill="${PALETTE.ink}" font-weight="700">${esc(model.name)} · ${esc(lv.label[lang] ?? lv.label.de)}</text>
    <text x="0" y="${H + 790}" font-size="${FS.note}" fill="${PALETTE.dim}">${esc(strings.envelope[lang])}: ${esc(mToLabel(L))} × ${esc(mToLabel(W))}${model.envelope.height_mm ? ` × ${esc(mToLabel(model.envelope.height_mm))}` : ""} · ${esc(strings.wall[lang])}: ${t} mm</text>
    <text x="0" y="${H + 960}" font-size="${FS.note}" fill="${unconfirmed ? PALETTE.accent : PALETTE.dim}"${unconfirmed ? ' font-weight="600"' : ""}>${esc(unconfirmed ? strings.draft[lang] : strings.layout[lang])}</text>
  </g>`}
</svg>
`;
}

const data = JSON.parse(await readFile(DATA, "utf8"));
await mkdir(outDir, { recursive: true });

let written = 0;
for (const model of data.models) {
  for (const lv of model.levels) {
    for (const lang of data.languages.filter((l) => !ONLY_LANG || l === ONLY_LANG)) {
      const file = join(outDir, `${model.id}-${lv.id}-${lang}.svg`);
      await writeFile(file, render(model, lv, lang, data.strings), "utf8");
      written += 1;
    }
  }
}

console.log(JSON.stringify({
  models: data.models.length,
  languages: data.languages.length,
  files: written,
  outDir: outDir.replace(repoRoot, ""),
  unconfirmed: data.models.filter((m) => !m.confirmed).map((m) => m.id),
}, null, 2));
