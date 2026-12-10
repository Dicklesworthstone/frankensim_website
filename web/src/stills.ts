/**
 * Photographs the share cards drawn in src/cards.ts into media/share/: each card at 1200 × 630 (`<id>.jpg`, for Open
 * Graph) and 1200 × 600 (`<id>-wide.jpg`, for Twitter), drawn by Chrome at twice the size and halved by ImageMagick,
 * as JPEG at quality 89 and under 150 KB. Also the old site's three addresses, as the PNGs they always were: the home
 * cards (`opengraph-image.png`, `twitter-image.png`) and the mark at 32 px (`icon.png`), which the build serves at
 * /opengraph-image, /twitter-image and /icon.
 *
 *   bun run build && bun run stills        # the cards whose drawing changed, or that are missing
 *   bun run stills --all                   # every card
 *   bun run stills --only=home,kernel      # these cards (and their -wide twins)
 *   bun run stills --contact=<dir>         # also contact sheets of every card, at 1200 and at 600 wide
 *
 * The fonts are the build's own: the script serves OUT_DIR (default out/) through worker.js, as src/serve.ts does,
 * or reads them from a preview already running at STILLS_BASE (http://localhost:4433). It needs Chrome and ImageMagick.
 * media/share/manifest.json records the drawing each photograph was taken of; src/check.ts compares it with the
 * cards as the build would draw them now and warns when one is stale.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium, type Page } from "playwright-core";
import worker from "../worker.js";
import type { Card } from "./cards";
import { assets } from "./serve";

const root = resolve(import.meta.dir, "..");
const out = resolve(root, process.env.OUT_DIR ?? "out");
// The cards are drawn from FrankenSim at the commit of the build they are photographed with (its build.json: OUT_DIR's,
// or the preview's at STILLS_BASE), the commit src/check.ts compares them at: a FrankenSim commit that lands after the
// build changes neither. The modules that read FrankenSim are imported only once FRANKENSIM_REV is set.
const builtFrom = await (async () => {
  type Build = { frankensim: { sha: string } };
  const preview = process.env.STILLS_BASE?.replace(/\/$/, "");
  if (preview) {
    const r = await fetch(`${preview}/build.json`, { headers: { "User-Agent": "frankensim_website-agent (+https://github.com/Dicklesworthstone/frankensim_website)" } });
    return r.ok ? ((await r.json()) as Build).frankensim.sha : undefined;
  }
  return existsSync(join(out, "build.json")) ? (JSON.parse(readFileSync(join(out, "build.json"), "utf8")) as Build).frankensim.sha : undefined;
})();
// (src/data.ts refuses a FRANKENSIM_REV that names another commit.)
if (builtFrom) {
  process.env.FRANKENSIM_BUILT = builtFrom;
  if (!process.env.FRANKENSIM_REV?.trim()) process.env.FRANKENSIM_REV = builtFrom;
}
const { cardDocument, cardKey, cards, HEIGHTS, SHARE_DIR, W } = await import("./cards");
// A folder of this run's own (or STILLS_TMP's): two runs at once never photograph each other's frames.
if (process.env.STILLS_TMP) mkdirSync(process.env.STILLS_TMP, { recursive: true });
const tmp = mkdtempSync(join(process.env.STILLS_TMP ?? tmpdir(), process.env.STILLS_TMP ? "run-" : "frankensim-stills-"));
mkdirSync(SHARE_DIR, { recursive: true });
const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const all = process.argv.includes("--all");
const only = arg("only")?.split(",");
const unknown = only?.filter((id) => !cards.some((c) => c.id === id)) ?? [];
if (unknown.length) throw Error(`--only names no card: ${unknown.join(", ")} (the cards are ${cards.map((c) => c.id).join(", ")})`);
const contact = arg("contact");
/** JPEG quality, and the most a card may weigh. */
const QUALITY = 89;
const MAX_BYTES = 150_000;

let server: ReturnType<typeof Bun.serve> | undefined;
let base = process.env.STILLS_BASE?.replace(/\/$/, "");
if (!base) {
  if (!existsSync(join(out, "fonts/inter-latin.woff2"))) throw Error(`${out} has no build: run \`bun run build\` first, or set STILLS_BASE to a running preview`);
  server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: (r) => worker.fetch(r, { ASSETS: { fetch: async (q: Request) => assets(q) } }) });
  base = `http://127.0.0.1:${server.port}`;
}

const run = (cmd: string[]) => {
  const p = Bun.spawnSync(cmd, { stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) throw Error(`${cmd[0]}: ${p.stderr.toString()}`);
  return p.stdout.toString();
};

// Chrome and the server are stopped however the run ends, a failed photograph included.
const browser = await chromium.launch({ channel: "chrome", headless: true });
const stop = async () => {
  await browser.close();
  server?.stop(true);
};
let page: Page;
try {
  page = await browser.newPage({ viewport: { width: W, height: HEIGHTS.og }, deviceScaleFactor: 2 });
  // The cards are written into a page of the build's own origin, so their fonts load as the site's do.
  await page.goto(`${base}/robots.txt`);
} catch (e) {
  await stop();
  throw e;
}

/**
 * Lays a card out: its number as large as fits beside its words (from 96 px down to 72 px; past that, the words go
 * under it), the copy's foot just above the number, and the headline as large as fits the copy (at most three lines,
 * no word broken). Then reports anything that does not fit, text cut short, or a number smaller than 56 px (28 px
 * when the card is shown at 600 × 315).
 */
async function settle(p: Page) {
  return p.evaluate(async () => {
    await document.fonts.ready;
    const problems: string[] = [];
    const COLUMN = 572;
    const WORDS = 236;
    const boxEl = document.querySelector<HTMLElement>("[data-fit-box]");
    const t = document.querySelector<HTMLElement>("[data-fit]");
    const stat = document.querySelector<HTMLElement>("[data-stat]");
    const n = document.querySelector<HTMLElement>("[data-fit-stat]");
    const width = (el: HTMLElement) => el.getBoundingClientRect().width;
    if (n && stat) {
      let s = 96;
      const set = (px: number) => (n.style.fontSize = `${(s = px)}px`);
      set(96);
      while (width(n) + 22 + WORDS > COLUMN && s > 72) set(s - 2);
      if (width(n) + 22 + WORDS > COLUMN) {
        stat.classList.add("stack");
        set(84);
        while (width(n) > COLUMN && s > 56) set(s - 2);
        if (width(n) > COLUMN) problems.push("the number is wider than its column");
      }
    }
    if (stat && boxEl) boxEl.style.bottom = `${innerHeight - stat.getBoundingClientRect().top + 26}px`;
    // A headline whose lines are set by hand (the home card's): as large as fits the given width, each line whole.
    for (const el of document.querySelectorAll<HTMLElement>("[data-fit-width]")) {
      const most = Number(el.dataset.fitWidth);
      const widest = () => Math.max(...[...el.children].map((c) => c.getBoundingClientRect().width));
      let s = parseFloat(getComputedStyle(el).fontSize);
      while (widest() > most && s > 56) el.style.fontSize = `${(s -= 1)}px`;
      if (widest() > most) problems.push("the headline is wider than its column");
    }
    const lines = (el: HTMLElement) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
    if (t && boxEl) {
      // Two lines if the headline can have them at 60 px or more, else three.
      const fit = (most: number, least: number) => {
        for (let s = 84; s >= least; s -= 2) {
          t.style.fontSize = `${s}px`;
          if (t.scrollWidth <= boxEl.clientWidth && boxEl.scrollHeight <= boxEl.clientHeight && lines(t) <= most) return s;
        }
        return 0;
      };
      const s = fit(2, 60) || fit(3, 46);
      if (!s) problems.push(`the headline does not fit its box (${boxEl.scrollHeight} > ${boxEl.clientHeight})`);
      else if (s < 56) problems.push(`the headline is down to ${s}px`);
    }
    for (const el of document.querySelectorAll<HTMLElement>(".stat b, .pf b")) {
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < 56) problems.push(`a number is set at ${size}px, under 28px at 600 wide`);
    }
    // Text clamped or cut: the sub-line, the stat's caption, anything in the picture.
    for (const el of document.querySelectorAll<HTMLElement>(".sub, .stat span, .pv, .pv *")) {
      if (el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflow !== "visible") problems.push(`cut: ${el.className || el.tagName} "${(el.textContent ?? "").slice(0, 40)}"`);
    }
    // The copy, the number and the picture must not run into each other or off the card.
    const r = (s: string) => document.querySelector(s)?.getBoundingClientRect();
    const copy = boxEl ? [...boxEl.children].reduce((m, c) => Math.max(m, c.getBoundingClientRect().bottom), 0) : 0;
    const statBox = r(".stat");
    if (statBox && copy > statBox.top - 12) problems.push(`the copy (to ${Math.round(copy)}) runs into the number (from ${Math.round(statBox.top)})`);
    for (const el of document.querySelectorAll<HTMLElement>(".copy *, .stat *, .panel, .hc *, .pf, .badge, .brand")) {
      const b = el.getBoundingClientRect();
      if (b.width && (b.right > 1200 || b.bottom > innerHeight || b.left < 0)) problems.push(`${el.className || el.tagName} runs off the card`);
    }
    return [...new Set(problems)];
  });
}

/** One photograph: drawn at twice the size, halved with a Lanczos filter, written as JPEG (and PNG when asked). */
async function shoot(c: Card, h: number, name: string, png?: string) {
  await page.setViewportSize({ width: W, height: h });
  await page.setContent(cardDocument(c, h, base!), { waitUntil: "load" });
  const problems = await settle(page);
  const big = join(tmp, `${name}@2x.png`);
  // Taken until two shots in a row agree: on a busy machine Chrome has handed back a frame whose tiles were not all
  // drawn yet.
  // (Agree: fewer than 0.05% of the pixels differ by more than 3%, which GPU rasterizing leaves as noise.)
  const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const other = join(tmp, `${name}@2x-again.png`);
  await frame();
  writeFileSync(big, await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: W, height: h } }));
  for (let tries = 0; ; tries++) {
    await frame();
    writeFileSync(other, await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: W, height: h } }));
    const c = Bun.spawnSync(["magick", "compare", "-metric", "AE", "-fuzz", "3%", big, other, "null:"], { stdout: "pipe", stderr: "pipe" });
    const differ = Number(/^[\d.e+]+/.exec(c.stderr.toString().trim())?.[0] ?? NaN);
    if (differ < W * 2 * h * 2 * 0.0005) break;
    if (tries === 4) {
      problems.push(`the photograph never settled (${differ} pixels differ)`);
      break;
    }
    writeFileSync(big, readFileSync(other));
  }
  const dest = join(SHARE_DIR, `${name}.jpg`);
  for (let q = QUALITY; ; q--) {
    run(["magick", big, "-colorspace", "sRGB", "-filter", "Lanczos", "-resize", `${W}x${h}!`, "-strip", "-sampling-factor", "4:2:0", "-quality", String(q), dest]);
    if (statSync(dest).size <= MAX_BYTES || q <= 88) break;
  }
  if (statSync(dest).size > MAX_BYTES) problems.push(`${statSync(dest).size} bytes, over ${MAX_BYTES}`);
  if (png) run(["magick", big, "-colorspace", "sRGB", "-filter", "Lanczos", "-resize", `${W}x${h}!`, "-strip", "-dither", "FloydSteinberg", "-colors", "256", `PNG8:${png}`]);
  return problems;
}

const manifestPath = join(SHARE_DIR, "manifest.json");
const manifest: Record<string, string> = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};
const due = cards.filter((c) =>
  only ? only.includes(c.id) : all || manifest[c.id] !== cardKey(c) || !existsSync(join(SHARE_DIR, `${c.id}.jpg`)) || !existsSync(join(SHARE_DIR, `${c.id}-wide.jpg`)),
);
const report: string[] = [];
const saveManifest = () => writeFileSync(manifestPath, JSON.stringify(Object.fromEntries(Object.entries(manifest).sort()), null, 1) + "\n");
try {
  for (const c of due) {
    // Not current until both photographs are written and clean: a run that stops part-way through this card (Chrome
    // or ImageMagick failing) leaves it reported as stale, never recorded against files it did not finish.
    delete manifest[c.id];
    const home = c.id === "home";
    const a = await shoot(c, HEIGHTS.og, c.id, home ? join(SHARE_DIR, "opengraph-image.png") : undefined);
    const b = await shoot(c, HEIGHTS.wide, `${c.id}-wide`, home ? join(SHARE_DIR, "twitter-image.png") : undefined);
    for (const p of a) report.push(`${c.id}: ${p}`);
    for (const p of b) report.push(`${c.id}-wide: ${p}`);
    // A photograph with a problem is kept for looking at, but not recorded as current: check.ts keeps reporting the
    // card as stale until a clean photograph replaces it.
    if (a.length || b.length) delete manifest[c.id];
    else manifest[c.id] = cardKey(c);
    console.log(`${c.id}: ${(statSync(join(SHARE_DIR, `${c.id}.jpg`)).size / 1024).toFixed(0)} KB, wide ${(statSync(join(SHARE_DIR, `${c.id}-wide.jpg`)).size / 1024).toFixed(0)} KB`);
  }

  // The old site's /icon: the mark at 32 px, drawn large and reduced (a screenshot of a tiny page is not reliable).
  {
    const svg = readFileSync(join(root, "static/icon.svg"), "utf8");
    const icon = join(SHARE_DIR, "icon.png");
    const key = Bun.hash(svg).toString(16);
    if (all || manifest["icon.svg"] !== key || !existsSync(icon)) {
      await page.setViewportSize({ width: 256, height: 256 });
      await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:256px;height:256px}</style>${svg}`);
      const big = join(tmp, "icon@256.png");
      await page.screenshot({ path: big, type: "png", omitBackground: true, clip: { x: 0, y: 0, width: 256, height: 256 } });
      run(["magick", big, "-filter", "Lanczos", "-resize", "32x32", "-strip", icon]);
      manifest["icon.svg"] = key;
    }
  }

  // Contact sheets: every card and its twin at full size, and every card at 600 × 315, as a feed shows it.
  if (contact) {
    mkdirSync(contact, { recursive: true });
    /** Rows of `per` images, each scaled into w × h on a dark ground with a gap, stacked. */
    const sheet = (files: string[], per: number, w: number, h: number, dest: string) => {
      const rows: string[] = [];
      for (let i = 0; i < files.length; i += per) {
        const row = join(tmp, `row-${w}-${i}.png`);
        const cells = files.slice(i, i + per).flatMap((f) => ["(", f, "-resize", `${w}x${h}`, "-background", "#1a2228", "-gravity", "center", "-extent", `${w + 24}x${h + 24}`, ")"]);
        run(["magick", ...cells, "+append", row]);
        rows.push(row);
      }
      run(["magick", ...rows, "-background", "#1a2228", "-append", "-quality", "86", dest]);
    };
    sheet(cards.flatMap((c) => [join(SHARE_DIR, `${c.id}.jpg`), join(SHARE_DIR, `${c.id}-wide.jpg`)]), 2, 1200, 630, join(contact, "contact-1200.jpg"));
    sheet(cards.map((c) => join(SHARE_DIR, `${c.id}.jpg`)), 3, 600, 315, join(contact, "contact-600.jpg"));
    console.log(`Contact sheets in ${contact}`);
  }
} finally {
  // What was photographed is recorded even when a later photograph failed; then Chrome and the server stop.
  saveManifest();
  await stop();
}
const size = cards.reduce((n, c) => n + statSync(join(SHARE_DIR, `${c.id}.jpg`)).size + statSync(join(SHARE_DIR, `${c.id}-wide.jpg`)).size, 0);
console.log(`${due.length} cards drawn; ${cards.length * 2} in media/share, ${(size / 1024).toFixed(0)} KB.`);
if (report.length) {
  console.error(`Cards to look at:\n  ${report.join("\n  ")}`);
  process.exitCode = 1;
}
