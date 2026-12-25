/**
 * Builds frankensim.org into out/ (or OUT_DIR): the home page, the docs and their search index, the 404 page, the
 * engine the live figures run (/engine/), and the files the old site served that must keep working (the issue viewer
 * under /beads/, /fs-wasm/BUILD.json and its engine, the share images at /opengraph-image, /twitter-image and /icon).
 * Every number comes from src/data.ts and src/world.ts, read from the FrankenSim checkout and its neighbours at HEAD.
 *
 * The build never removes a file. It overwrites what it writes; a file left in the output folder by an earlier
 * build stays, and the build says how many there are (their names carry content hashes, so they are harmless, but
 * start from an empty folder before a deploy).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import zlib, { brotliCompressSync, brotliDecompressSync } from "node:zlib";
import { clips, hash, posters } from "./assets";
import { cardFiles, SHARE_DIR, shareFor } from "./cards";
import { atlasFile } from "./chapters/rust";
import { docBody, docPages, docsIndex, searchPage } from "./docs";
import { gallery, head, workspace } from "./data";
import { chapters, home, homeNav } from "./home";
import { DESCRIPTION, host, origin, shell, type Shell } from "./layout";
import { engineFiles, engineManifest, engineRecord } from "./live";
import { sharedData } from "./parts";
import { gcss } from "./physics";
import { STUDIOS } from "./studios";
import { mining, robotics } from "./world";

const root = resolve(import.meta.dir, "..");
const out = resolve(root, process.env.OUT_DIR ?? "out");
const site = resolve(root, ".."); // the frankensim_website repository, read only
const written = new Set<string>();

function emit(path: string, bytes: string | Uint8Array) {
  const dest = join(out, path);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, bytes);
  written.add(relative(out, dest));
}
function copyTree(from: string, to: string, skip: (rel: string) => boolean) {
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const abs = join(dir, name);
      const rel = relative(from, abs);
      if (skip(rel)) continue;
      if (statSync(abs).isDirectory()) walk(abs);
      else emit(join(to, rel), readFileSync(abs));
    }
  };
  walk(from);
}

/* ---------- Posters, and the listening pairs of chapter 06 ---------- */
for (const p of Object.values(posters)) for (const f of [p.lg, p.sm]) emit(f.url, readFileSync(f.disk));
for (const c of clips) for (const f of Object.values(c.files)) emit(f.url, readFileSync(f.disk));
// Chapter 08's pictures: each project's own render, read from its repository at HEAD (src/world.ts).
for (const img of [robotics.image, mining.image]) emit(img.url, img.bytes);
// The crate atlas's readout lines (src/chapters/rust.ts), fetched by its script.
emit(atlasFile.url, atlasFile.text);

/* ---------- Styles ---------- */
// The shared components, then one file per chapter, so that each can be written on its own.
const styles = join(root, "src/styles");
const css = [
  readFileSync(join(root, "static/home.css"), "utf8"),
  ...readdirSync(styles)
    .filter((f) => f.endsWith(".css"))
    .sort()
    .map((f) => `/* ---------- ${f} ---------- */\n` + readFileSync(join(styles, f), "utf8")),
  // The gallery domains' colours, from the table that names them (src/physics.ts).
  `/* ---------- gallery domains (src/physics.ts) ---------- */\n${gcss()}`,
].join("\n");
const homeCss = `/assets/home.${hash(css)}.css`;
emit(homeCss, css);

const versions = new Map<string, string>();
/** A static file's address, with its content hash. */
function asset(file: string) {
  if (!versions.has(file)) versions.set(file, `${file}?v=${hash(readFileSync(join(root, "static", file)))}`);
  return versions.get(file)!;
}

/* ---------- The engine the live figures run (src/live.ts): FrankenSim's browser runtime, under /engine/ ---------- */
// Content-hashed names (worker.js keeps them a year); the receipt keeps its name. Nothing here loads before first
// paint: the page's scripts start the Worker when a live figure comes near, or at idle after load.
for (const f of [engineFiles.wasm, engineFiles.worker, ...Object.values(engineFiles.devices), engineFiles.receipt]) emit(f.url.slice(1), f.bytes);
// The module and the device files also get a brotli copy at the highest quality (`<name>.br` beside each), which
// worker.js sends as-is to a browser that accepts br. Cloudflare's own compression on the fly is lighter: 2.25 MB for
// the module on 2026-12-08, against 1.67 MB at quality 11. Kept in .cache/ by content hash, since quality 11 is slow.
for (const f of [engineFiles.wasm, ...Object.values(engineFiles.devices)]) {
  const bytes = typeof f.bytes === "string" ? new TextEncoder().encode(f.bytes) : f.bytes;
  const key = new Bun.CryptoHasher("sha256").update(bytes).digest("hex").slice(0, 16);
  const cached = join(root, ".cache", `br-${key}.br`);
  let br: Uint8Array;
  if (existsSync(cached)) br = readFileSync(cached);
  else {
    const c = zlib.constants;
    br = brotliCompressSync(bytes, { params: { [c.BROTLI_PARAM_QUALITY]: 11, [c.BROTLI_PARAM_LGWIN]: 24, [c.BROTLI_PARAM_SIZE_HINT]: bytes.length } });
    mkdirSync(dirname(cached), { recursive: true });
    writeFileSync(cached, br);
  }
  if (!Buffer.from(brotliDecompressSync(br)).equals(Buffer.from(bytes))) throw Error(`The brotli copy of ${f.url} does not decompress to it`);
  emit(`${f.url.slice(1)}.br`, br);
}

/* ---------- Scripts ---------- */
// Every module in src/figures/ starts the figure of the same name, mounted when it comes near (client/home.ts).
const figureDir = join(root, "src/figures");
const figureNames = existsSync(figureDir)
  ? readdirSync(figureDir)
      .filter((f) => f.endsWith(".ts") && !f.startsWith("_"))
      .map((f) => f.slice(0, -3))
      .sort()
  : [];
const figuresModule = `export const figures = {\n${figureNames.map((n) => `  ${JSON.stringify(n)}: () => import(${JSON.stringify(join(figureDir, `${n}.ts`))}),`).join("\n")}\n};\n`;
const bundle = await Bun.build({
  plugins: [
    {
      name: "figures",
      setup(b) {
        b.onResolve({ filter: /^virtual:figures$/ }, () => ({ path: "virtual:figures", namespace: "figures" }));
        b.onLoad({ filter: /.*/, namespace: "figures" }, () => ({ contents: figuresModule, loader: "js" }));
      },
    },
  ],
  entrypoints: [join(root, "src/client/home.ts")],
  define: { FS_ENGINE: JSON.stringify(JSON.stringify(engineManifest)) },
  target: "browser",
  format: "esm",
  splitting: true,
  minify: true,
  naming: { entry: "[name]-[hash].[ext]", chunk: "[name]-[hash].[ext]" },
});
if (!bundle.success) throw new AggregateError(bundle.logs, "The page's scripts did not bundle");
let client = "";
for (const file of bundle.outputs) {
  const path = `/assets/${file.path.replace(/^\.?\//, "")}`;
  if (file.kind === "entry-point") client = path;
  emit(path, new Uint8Array(await file.arrayBuffer()));
}

/* ---------- Pages ---------- */
// Each page's share cards (src/cards.ts, photographed into media/share/ by src/stills.ts): the 1200 × 630 card for
// Open Graph and its 1200 × 600 twin for Twitter, each at an address with its content hash.
for (const name of cardFiles()) emit(`media/share/${name}.jpg`, readFileSync(join(SHARE_DIR, `${name}.jpg`)));
// On a load of a link to a part of the page (/#gallery), the first paint waits until the page is parsed: the browser
// scrolls to the target only when parsing ends, so an earlier paint would show the top of the page and then jump.
// `#fsim-parsed` is the last element of every page's body (layout.ts), so the wait ends when parsing does, with no
// "did not find element" warning. Browsers without `rel=expect` paint as before.
const js = `<script>document.documentElement.classList.add("js");if(location.hash.length>1){var l=document.createElement("link");l.rel="expect";l.href="#fsim-parsed";l.setAttribute("blocking","render");document.head.append(l)}</script>`;
const homeHead = `${js}<link rel="stylesheet" href="${homeCss}"><link rel="modulepreload" href="${client}"><script type="module" src="${client}"></script>`;
const page = (o: Omit<Shell, "version">) => emit(`${o.path}index.html`, shell({ ...o, version: asset }));

// The home page, then the data its figures fetch once a reader points at them (parts.ts `share`), at a hashed name
// the page carries in a meta tag.
const homeBody = home();
const figdata = sharedData();
const figdataUrl = `/assets/figdata.${hash(figdata)}.json`;
emit(figdataUrl, figdata);
page({
  path: "/",
  title: "FrankenSim · One simulator for all of physics",
  description: DESCRIPTION,
  share: shareFor("/"),
  nav: homeNav,
  head: `${homeHead}<meta name="fs-figdata" content="${figdataUrl}">`,
  body: homeBody,
  // A link to a part of the page (/#gallery) asks for its fragment again as the body ends, as each chapter's address
  // does, so the browser has scrolled there before the first paint (which waits for the marker after it). Only on a
  // fresh visit: a reload or a step back or forward keeps the place the browser restores. Not for a link to highlighted
  // text (/#id:~:text=…, which Chrome's "Copy link to highlight" makes): asking again would land on the section, not
  // the text. Chrome keeps the directive in the navigation entry's name; Firefox hides it, and lands on the section.
  tail: `<script>(function(){var n=performance.getEntriesByType&&performance.getEntriesByType("navigation")[0];if(location.hash.length>1&&(!n||n.type==="navigate"&&n.name.indexOf(":~:")===-1))location.replace(location.hash)})()</script>`,
});
// Each chapter's own address, /<id>/, to share it by: the home page itself, with the chapter's title, description and
// share cards in its head, so that a link preview shows the chapter, whether or not the preview runs scripts. For a
// reader, the first script in its head turns the address into /#<id> (the same history entry, so Back never lands on
// it), and the last line of its body asks for that fragment, so the browser lands on the chapter as it does for a link
// to /#<id> (the home page's own head then holds the first paint until the page is parsed). worker.js answers /<id> as
// well. The canonical address is the home page's.
const plain = (s: string) => s.replace(/[*«»`]/g, "").replace(/\s+/g, " ").trim();
for (const c of chapters) {
  page({
    path: `/${c.id}/`,
    title: plain(c.title).replace(/[.:]$/, ""),
    description: plain(c.thesis),
    canonical: "/",
    share: shareFor(`/${c.id}/`),
    nav: homeNav,
    head: `<script>history.replaceState(history.state,"","/"+location.search+"#${c.id}")</script>${homeHead}<meta name="fs-figdata" content="${figdataUrl}">`,
    body: homeBody,
    tail: `<script>location.replace("#${c.id}")</script>`,
  });
}
const missing = `<section class="missing"><div class="wrap"><p class="kick"><span class="joint on" aria-hidden="true"></span>404</p><h1 class="d2">This page is not on frankensim.org.</h1><p class="lede">It may have moved when the site was rebuilt. The physics, the kernel and the machines are a click away.</p><div class="cta"><a class="btn go" href="/">FrankenSim home</a><a class="btn" href="/#physics">Every physics</a><a class="btn" href="/#machines">The machines</a><a class="btn" href="/beads/">The tracker</a></div></div></section>`;
emit("404.html", shell({ path: "/404/", title: "Page not found", share: shareFor("/404/"), head: `<link rel="stylesheet" href="${homeCss}">`, solid: true, body: missing, version: asset }));

/* ---------- The docs (src/docs.ts), indexed by Pagefind at the end of this script ---------- */
const docsCssText = readFileSync(join(root, "static/docs.css"), "utf8");
const docsCss = `/assets/docs.${hash(docsCssText)}.css`;
emit(docsCss, docsCssText);
const docsHead = `<link rel="stylesheet" href="${docsCss}"><script type="module" src="${asset("/docs.js")}"></script>`;
for (const d of docPages) page({ path: d.url, title: d.title, description: `${d.deck}.`, share: shareFor(d.url), head: docsHead, solid: true, body: docBody(d) });
page({ path: "/docs/", title: "Docs", description: `FrankenSim's docs: describe a device, run it and read its evidence. ${docPages.length} searchable pages.`, share: shareFor("/docs/"), head: docsHead, solid: true, body: docsIndex });
page({ path: "/search/", title: "Search the docs", description: "Search FrankenSim's docs.", share: shareFor("/search/"), head: docsHead, solid: true, body: searchPage });

/* ---------- Files ---------- */
for (const f of readdirSync(join(root, "static"))) if (f !== "home.css" && f !== "docs.css") emit(f, readFileSync(join(root, "static", f)));
// The old site's share images and icon keep their addresses and their type (image/png, set by worker.js), now with the
// home page's cards and the mark as src/stills.ts draws them (media/share/*.png); the old files (media/legacy/) stay as
// the fallback until the first photographs exist.
const legacy = join(root, "media/legacy");
const current = (name: string) => (existsSync(join(SHARE_DIR, name)) ? join(SHARE_DIR, name) : join(legacy, name));
emit("opengraph-image", readFileSync(current("opengraph-image.png")));
emit("twitter-image", readFileSync(current("twitter-image.png")));
emit("icon", readFileSync(current("icon.png")));
emit("beads/graph/opengraph-image", readFileSync(join(legacy, "beads-graph-opengraph-image.png")));
emit("beads/graph/twitter-image", readFileSync(join(legacy, "beads-graph-twitter-image.png")));

// The issue viewer, as the old site served it (its own bundle, with <base href="/beads/">); worker.js answers
// /beads, /beads/issues and /beads/insights with its index.html.
copyTree(join(site, "public/beads"), "beads", (rel) => /(^|\/)\.DS_Store$/.test(rel) || rel === ".github" || rel === "hybrid_scorer.test.js");
// /beads/graph: the same viewer with its own share tags (the old site added them in a route handler).
{
  const viewer = readFileSync(join(site, "public/beads/index.html"), "utf8");
  const tags = `<link rel="canonical" href="${origin}/beads/graph"><meta name="description" content="Explore FrankenSim's issue dependency graph: critical paths, bottlenecks, cycles and the execution frontier."><meta property="og:type" content="website"><meta property="og:site_name" content="FrankenSim"><meta property="og:url" content="${origin}/beads/graph"><meta property="og:title" content="FrankenSim Project Graph"><meta property="og:description" content="The build is a graph. Explore critical paths, bottlenecks, cycles and the execution frontier."><meta property="og:image" content="${host}/beads/graph/opengraph-image?v=1"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="FrankenSim project dependency graph"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="FrankenSim Project Graph"><meta name="twitter:description" content="The build is a graph. Explore critical paths, bottlenecks, cycles and the execution frontier."><meta name="twitter:image" content="${host}/beads/graph/twitter-image?v=1"><meta name="twitter:image:alt" content="FrankenSim project dependency graph">`;
  const title = "<title>FrankenSim · Project Graph</title>";
  if (!viewer.includes("</head>") || !viewer.includes('<base href="/beads/">') || !viewer.includes(title)) throw Error("public/beads/index.html has changed shape");
  emit("beads/graph.html", viewer.replace(title, "<title>FrankenSim Project Graph</title>").replace("</head>", `${tags}</head>`));
}
// The fs-wasm engine and its build receipt, which FrankenSim's capability-maturity.json cites by address.
const wasmDir = join(site, "public/fs-wasm");
const build = JSON.parse(readFileSync(join(wasmDir, "BUILD.json"), "utf8")) as { artifacts: Record<string, { bytes: number }> };
for (const [name, a] of Object.entries(build.artifacts)) {
  if (statSync(join(wasmDir, name)).size !== a.bytes) throw Error(`public/fs-wasm/${name} is not the file BUILD.json names`);
}
copyTree(wasmDir, "fs-wasm", (rel) => /(^|\/)\.DS_Store$/.test(rel));

for (const [font, file] of [
  ["inter-latin", "@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2"],
  ["inter-greek", "@fontsource-variable/inter/files/inter-greek-opsz-normal.woff2"],
  ["mono-latin", "@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2"],
  ["mono-greek", "@fontsource-variable/jetbrains-mono/files/jetbrains-mono-greek-wght-normal.woff2"],
  ["serif-italic", "@fontsource/fraunces/files/fraunces-latin-600-italic.woff2"],
] as const) {
  emit(`fonts/${font}.woff2`, readFileSync(join(root, "node_modules", file)));
}
// The signs those files leave out (an arrow, ≤, √, ✓, superscript digits and minus, ₑ, ṁ), cut from the same
// families by src/fonts.ts, which checks each cut holds them and that static/site.css declares them.
{
  const { cutFonts } = await import("./fonts");
  const cuts = await cutFonts(root, readFileSync(join(root, "static/site.css"), "utf8"));
  for (const c of cuts) emit(`fonts/${c.file}`, c.bytes);
  // A cut must be in hand by the page's first layout, as every face is (src/layout.ts preloads them): one that
  // arrives later makes the browser lay its text out again, a long task at load (rv5/loadcost3.log: 974 ms at 6x CPU).
  const home = readFileSync(join(out, "index.html"), "utf8");
  const late = cuts.filter((c) => !home.includes(`href="/fonts/${c.file}" as="font"`));
  if (late.length) console.warn(`WARNING: the home page does not preload ${late.map((c) => `/fonts/${c.file}`).join(" and ")}: add the symbol cuts (src/fonts.ts CUTS) to the preloads in src/layout.ts fonts().`);
}
for (const [pkg, name] of [
  ["@fontsource-variable/inter", "inter"],
  ["@fontsource-variable/jetbrains-mono", "jetbrains-mono"],
  ["@fontsource/fraunces", "fraunces"],
] as const) {
  emit(`fonts/${name}-license.txt`, readFileSync(join(root, "node_modules", pkg, "LICENSE")));
}
emit("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${["/", "/docs/", ...docPages.map((d) => d.url), "/beads/", ...["chronometer", "turbine", "kitchen-lab", "robot-muscles", "music", "instrument-tests", "music-plan", ...STUDIOS.map((s) => s.id)].map((p) => `/${p}/`)].map((p) => `<url><loc>${origin}${p}</loc></url>`).join("")}</urlset>`);
emit("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
// The two engine modules (src/live.ts `engineRecord`): the one published under /engine/, and the build-only one.
emit("build.json", JSON.stringify({ frankensim: head, built: new Date().toISOString().slice(0, 10), crates: workspace.crates, gallery: gallery.length, engine: engineRecord }, null, 2));

// The list of every file this build wrote, which src/check.ts reads (written before the count below, so that it is
// not counted as left over).
emit("build-files.json", JSON.stringify([...written].sort()));
// What an earlier build left behind (the build never removes files). Pagefind's index (pagefind/) is written below,
// after the count, and is not counted.
const stale: string[] = [];
const scan = (dir: string) => {
  for (const name of readdirSync(dir)) {
    const abs = join(dir, name);
    if (relative(out, abs) === "pagefind") continue;
    if (statSync(abs).isDirectory()) scan(abs);
    else if (!written.has(relative(out, abs))) stale.push(relative(out, abs));
  }
};
scan(out);

// The docs' search index: Pagefind reads every page with `data-pagefind-body` (the docs' articles) and writes
// pagefind/, which static/docs.js loads on the first search.
const pf = Bun.spawnSync([join(root, "node_modules/.bin/pagefind"), "--site", out, "--quiet"], { stdout: "pipe", stderr: "pipe" });
if (pf.exitCode !== 0) throw Error(`pagefind: ${pf.stderr.toString()}`);
console.log(
  `Built frankensim.org from frankensim@${head.short} (${head.date}): ${written.size} files, home ${(readFileSync(join(out, "index.html")).length / 1024).toFixed(0)} KB, ${figureNames.length} figure scripts.` +
    (stale.length ? ` ${stale.length} files from earlier builds remain in ${relative(root, out).startsWith("..") ? out : relative(root, out)}/ (start from an empty folder before a deploy).` : ""),
);
