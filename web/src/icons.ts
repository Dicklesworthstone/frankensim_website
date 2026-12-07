/**
 * The raster icons, drawn from static/icon.svg by Chrome: static/favicon.ico (16 and 32 px) and
 * static/apple-touch-icon.png (180 px, on the page's colour). Run with `bun src/icons.ts` when the mark changes;
 * the build only copies the results. ICONS_TMP names a folder for the intermediate PNGs.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

const root = resolve(import.meta.dir, "..");
const tmp = process.env.ICONS_TMP ?? tmpdir();
const svg = readFileSync(join(root, "static/icon.svg"), "utf8");
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ deviceScaleFactor: 1 });
async function draw(size: number, pad: number, bg: string) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:${bg}"><div style="width:${size}px;height:${size}px;display:grid;place-items:center">${svg.replace("<svg ", `<svg width="${size - 2 * pad}" height="${size - 2 * pad}" `)}</div></body></html>`,
  );
  return page.screenshot({ omitBackground: bg === "transparent", type: "png" });
}
const sizes = [16, 32, 48];
const files: string[] = [];
for (const s of sizes) {
  const f = join(tmp, `icon-${s}.png`);
  writeFileSync(f, await draw(s, 0, "transparent"));
  files.push(f);
}
// Drawn at twice the size and halved by ImageMagick: Chrome's screenshot of a small square page is not reliable.
const big = join(tmp, "icon-360.png");
writeFileSync(big, await draw(360, 36, "#04090d"));
await browser.close();
const t = Bun.spawnSync(["magick", big, "-resize", "180x180", join(root, "static/apple-touch-icon.png")], { stderr: "pipe" });
if (t.exitCode !== 0) throw Error(t.stderr.toString());
const p = Bun.spawnSync(["magick", ...files, join(root, "static/favicon.ico")], { stderr: "pipe" });
if (p.exitCode !== 0) throw Error(p.stderr.toString());
console.log("Wrote static/favicon.ico and static/apple-touch-icon.png");
