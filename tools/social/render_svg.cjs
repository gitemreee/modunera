// Renders SVG files to PNG at a fixed pixel width, for the plan posts.
// Pillow cannot read SVG and a rasteriser is not a dependency worth adding when
// the Chromium that renders the site is already here.
//   node tools/social/render_svg.cjs <width> <out-dir> <file.svg>...
const { chromium } = require("playwright");
const { readFileSync, mkdirSync } = require("node:fs");
const { basename, join } = require("node:path");

(async () => {
  const [width, outDir, ...files] = process.argv.slice(2);
  mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const file of files) {
    const svg = readFileSync(file, "utf8").replace(/<\?xml[^>]*\?>/, "");
    const [, , vw, vh] = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
    const w = Number(width), h = Math.round(w * vh / vw);
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<body style="margin:0">${svg.replace('width="100%"', `width="${w}" height="${h}"`)}</body>`);
    await page.screenshot({ path: join(outDir, basename(file, ".svg") + ".png"), omitBackground: true });
  }
  await browser.close();
  console.log(JSON.stringify({ rendered: files.length, width: Number(width) }));
})();
