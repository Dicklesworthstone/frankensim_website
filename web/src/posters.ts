/**
 * The machines' posters: one picture per live sub-site, cut from that app's own image, never drawn or generated here.
 *
 * Each poster is a 3:2 crop of the app's share image, its own poster render, or a photograph of the running app in
 * Chrome, chosen so that no text baked into the source (old counts, headlines) comes along. `bun run posters` writes
 * two WebP files per app into media/posters/ (a large one for the Machines cards and a small one for the hero) and
 * media/posters/posters.json, which records where each came from (a file in the FrankenSim checkout at a commit, or
 * an address on frankensim.org with the day it was fetched), its SHA-256 and the crop. The build reads that file;
 * it never runs this script. Run it again when an app's look changes.
 *
 * Needs network access, Chrome, ImageMagick (`magick`) and `cwebp`. POSTERS_TMP names a folder for the intermediate
 * files (default: the system's temporary folder).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

const root = resolve(import.meta.dir, "..");
const fsim = process.env.FRANKENSIM_DIR ?? join(process.env.HOME ?? "", "projects/frankensim");
const outDir = join(root, "media/posters");
const tmp = process.env.POSTERS_TMP ?? tmpdir();
mkdirSync(outDir, { recursive: true });
mkdirSync(tmp, { recursive: true });
const UA = "frankensim_website-agent (+https://github.com/Dicklesworthstone/frankensim_website)";

type Source =
  | { kind: "repo"; path: string }
  | { kind: "url"; url: string }
  | { kind: "shot"; url: string; viewport: [number, number]; wait: number; click?: string; after?: number };

interface Poster {
  id: string;
  source: Source;
  /** The crop in the source's pixels (for a photograph, in CSS pixels; it is taken at twice that). */
  crop: [x: number, y: number, w: number, h: number];
}

const POSTERS: Poster[] = [
  { id: "chronometer", source: { kind: "repo", path: "apps/pocket-watch/public/opengraph-image.jpg" }, crop: [580, 30, 600, 400] },
  {
    id: "turbine",
    source: { kind: "shot", url: "https://frankensim.org/turbine/", viewport: [1440, 900], wait: 9000 },
    crop: [345, 135, 720, 480],
  },
  {
    id: "wright-flyer",
    source: { kind: "shot", url: "https://frankensim.org/wright-flyer/", viewport: [1440, 900], wait: 7000, click: "Take the controls", after: 4300 },
    crop: [195, 150, 1050, 700],
  },
  { id: "kitchen-lab", source: { kind: "url", url: "https://frankensim.org/kitchen-lab/kitchen-assets/web_posters/hero-desktop.webp" }, crop: [650, 100, 1270, 847] },
  { id: "music", source: { kind: "repo", path: "apps/instrument-lab/public/og.png" }, crop: [570, 88, 630, 420] },
  { id: "instrument-tests", source: { kind: "url", url: "https://frankensim.org/instrument-tests/share/og.png" }, crop: [600, 48, 548, 365] },
  { id: "music-plan", source: { kind: "url", url: "https://frankensim.org/music-plan/assets/share-b47c3438954f.png" }, crop: [435, 60, 765, 510] },
];

const only = process.argv.slice(2);
const run = (cmd: string[]) => {
  const p = Bun.spawnSync(cmd, { stderr: "pipe" });
  if (p.exitCode !== 0) throw Error(`${cmd.join(" ")} failed: ${p.stderr.toString()}`);
  return p.stdout;
};
const sha = (b: Uint8Array) => new Bun.CryptoHasher("sha256").update(b).digest("hex");
const head = run(["git", "-C", fsim, "rev-parse", "--short=10", "HEAD"]).toString().trim();
const today = new Date().toISOString().slice(0, 10);

const ledgerFile = join(outDir, "posters.json");
const ledger: Record<string, unknown> = (() => {
  try {
    return JSON.parse(readFileSync(ledgerFile, "utf8"));
  } catch {
    return {};
  }
})();

let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
for (const p of POSTERS) {
  if (only.length && !only.includes(p.id)) continue;
  let bytes: Uint8Array;
  let scale = 1;
  let from: string;
  if (p.source.kind === "repo") {
    bytes = run(["git", "-C", fsim, "show", `HEAD:${p.source.path}`]);
    from = `frankensim@${head}:${p.source.path}`;
  } else if (p.source.kind === "url") {
    const r = await fetch(p.source.url, { headers: { "User-Agent": UA } });
    if (!r.ok) throw Error(`${p.source.url}: ${r.status}`);
    bytes = new Uint8Array(await r.arrayBuffer());
    from = `${p.source.url} (fetched ${today})`;
  } else {
    browser ??= await chromium.launch({ channel: "chrome", args: ["--autoplay-policy=user-gesture-required"] });
    const ctx = await browser.newContext({ userAgent: UA, viewport: { width: p.source.viewport[0], height: p.source.viewport[1] }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto(p.source.url, { waitUntil: "load" });
    await page.waitForTimeout(p.source.wait);
    if (p.source.click) {
      await page.getByText(p.source.click, { exact: true }).first().click();
      await page.waitForTimeout(p.source.after ?? 3000);
    }
    bytes = await page.screenshot({ type: "png" });
    await ctx.close();
    scale = 2;
    from = `${p.source.url}, photographed in Chrome at ${p.source.viewport.join("×")} (${today})`;
  }
  const src = join(tmp, `poster-${p.id}.src`);
  writeFileSync(src, bytes);
  const [x, y, w, h] = p.crop.map((v) => v * scale) as [number, number, number, number];
  const sizes: [string, number][] = [
    ["", Math.min(1200, w)],
    ["-sm", 480],
  ];
  const files: Record<string, { file: string; width: number; height: number; bytes: number }> = {};
  for (const [suffix, width] of sizes) {
    const height = Math.round((width * 2) / 3);
    const png = join(tmp, `poster-${p.id}${suffix}.png`);
    run(["magick", src, "-crop", `${w}x${h}+${x}+${y}`, "+repage", "-resize", `${width}x${height}!`, "-strip", png]);
    const file = `${p.id}${suffix}.webp`;
    run(["cwebp", "-quiet", "-q", suffix ? "74" : "80", "-m", "6", "-sharp_yuv", png, "-o", join(outDir, file)]);
    files[suffix || "lg"] = { file, width, height, bytes: readFileSync(join(outDir, file)).length };
  }
  ledger[p.id] = { from, sha256: sha(bytes), crop: p.crop, scale, files };
  console.log(p.id, JSON.stringify(files));
}
await browser?.close();
writeFileSync(ledgerFile, JSON.stringify(ledger, null, 2) + "\n");
