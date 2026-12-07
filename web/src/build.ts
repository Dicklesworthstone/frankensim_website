/**
 * Builds frankensim.org into out/ (or OUT_DIR): the home page, the 404 page, and the files the old site served that
 * must keep working (the issue viewer under /beads/, /fs-wasm/BUILD.json and its engine, the share images at
 * /opengraph-image, /twitter-image and /icon). Every number comes from src/data.ts, read from the FrankenSim
 * checkout at HEAD.
 *
 * The build never removes a file. It overwrites what it writes; a file left in the output folder by an earlier
 * build stays, and the build says how many there are (their names carry content hashes, so they are harmless, but
 * start from an empty folder before a deploy).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { hash, posters } from "./assets";
import { gallery, head, workspace } from "./data";
import { home, homeNav } from "./home";
import { DESCRIPTION, host, origin, shell, type Shell } from "./layout";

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

/* ---------- Posters ---------- */
for (const p of Object.values(posters)) for (const f of [p.lg, p.sm]) emit(f.url, readFileSync(f.disk));

/* ---------- Styles ---------- */
// The shared components, then one file per chapter, so that each can be written on its own.
const styles = join(root, "src/styles");
const css = [
  readFileSync(join(root, "static/home.css"), "utf8"),
  ...readdirSync(styles)
    .filter((f) => f.endsWith(".css"))
    .sort()
    .map((f) => `/* ---------- ${f} ---------- */\n` + readFileSync(join(styles, f), "utf8")),
].join("\n");
const homeCss = `/assets/home.${hash(css)}.css`;
emit(homeCss, css);

const versions = new Map<string, string>();
/** A static file's address, with its content hash. */
function asset(file: string) {
  if (!versions.has(file)) versions.set(file, `${file}?v=${hash(readFileSync(join(root, "static", file)))}`);
  return versions.get(file)!;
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
// The share cards are the old site's, kept at their addresses until new ones are drawn.
const SHARE: Shell["share"] = {
  src: "/opengraph-image",
  wide: "/twitter-image",
  type: "image/png",
  alt: "FrankenSim's share card: the cyan F tile and the name FrankenSim on a dark field.",
};
// On a load of a link to a part of the page (/#gallery), the first paint waits until the page is parsed: the browser
// scrolls to the target only when parsing ends, so an earlier paint would show the top of the page and then jump.
// `#fsim-parsed` names no element, so the wait ends when parsing does. Browsers without `rel=expect` paint as before.
const js = `<script>document.documentElement.classList.add("js");if(location.hash.length>1){var l=document.createElement("link");l.rel="expect";l.href="#fsim-parsed";l.setAttribute("blocking","render");document.head.append(l)}</script>`;
const homeHead = `${js}<link rel="stylesheet" href="${homeCss}"><link rel="modulepreload" href="${client}"><script type="module" src="${client}"></script>`;
const page = (o: Omit<Shell, "version">) => emit(`${o.path}index.html`, shell({ ...o, version: asset }));

page({
  path: "/",
  title: "FrankenSim · Describe the machine. FrankenSim computes the rest.",
  description: DESCRIPTION,
  share: SHARE,
  nav: homeNav,
  head: homeHead,
  body: home(),
});
const missing = `<section class="missing"><div class="wrap"><p class="kick"><span class="joint on" aria-hidden="true"></span>404</p><h1 class="d2">This page is not on frankensim.org.</h1><p class="lede">It may have moved when the site was rebuilt. The machines and the engine are a click away.</p><div class="cta"><a class="btn go" href="/">FrankenSim home</a><a class="btn" href="/#machines">The machines</a><a class="btn" href="/beads/">The tracker</a></div></div></section>`;
emit("404.html", shell({ path: "/404/", title: "Page not found", share: SHARE, head: `<link rel="stylesheet" href="${homeCss}">`, solid: true, body: missing, version: asset }));

/* ---------- Files ---------- */
for (const f of readdirSync(join(root, "static"))) if (f !== "home.css") emit(f, readFileSync(join(root, "static", f)));
// The share images and the icon of the old site, as image/png at the same addresses (worker.js sets the type).
const legacy = join(root, "media/legacy");
emit("opengraph-image", readFileSync(join(legacy, "opengraph-image.png")));
emit("twitter-image", readFileSync(join(legacy, "twitter-image.png")));
emit("icon", readFileSync(join(legacy, "icon.png")));
emit("beads/graph/opengraph-image", readFileSync(join(legacy, "beads-graph-opengraph-image.png")));
emit("beads/graph/twitter-image", readFileSync(join(legacy, "beads-graph-twitter-image.png")));

// The issue viewer, as the old site served it (its own bundle, with <base href="/beads/">); worker.js answers
// /beads, /beads/issues and /beads/insights with its index.html.
copyTree(join(site, "public/beads"), "beads", (rel) => /(^|\/)\.DS_Store$/.test(rel) || rel === ".github" || rel === "hybrid_scorer.test.js");
// /beads/graph: the same viewer with its own share tags (the old site added them in a route handler).
{
  const viewer = readFileSync(join(site, "public/beads/index.html"), "utf8");
  const tags = `<link rel="canonical" href="${origin}/beads/graph"><meta name="description" content="Explore FrankenSim's issue dependency graph: critical paths, bottlenecks, cycles and the execution frontier."><meta property="og:type" content="website"><meta property="og:site_name" content="FrankenSim"><meta property="og:url" content="${origin}/beads/graph"><meta property="og:title" content="FrankenSim Project Graph"><meta property="og:description" content="The build is a graph. Explore critical paths, bottlenecks, cycles and the execution frontier."><meta property="og:image" content="${host}/beads/graph/opengraph-image?v=1"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="FrankenSim project dependency graph"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="FrankenSim Project Graph"><meta name="twitter:description" content="The build is a graph. Explore critical paths, bottlenecks, cycles and the execution frontier."><meta name="twitter:image" content="${host}/beads/graph/twitter-image?v=1"><meta name="twitter:image:alt" content="FrankenSim project dependency graph">`;
  if (!viewer.includes("</head>") || !viewer.includes('<base href="/beads/">')) throw Error("public/beads/index.html has changed shape");
  emit("beads/graph.html", viewer.replace("<title>FrankenSim · Project Graph</title>", "<title>FrankenSim Project Graph</title>").replace("</head>", `${tags}</head>`));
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
for (const [pkg, name] of [
  ["@fontsource-variable/inter", "inter"],
  ["@fontsource-variable/jetbrains-mono", "jetbrains-mono"],
  ["@fontsource/fraunces", "fraunces"],
] as const) {
  emit(`fonts/${name}-license.txt`, readFileSync(join(root, "node_modules", pkg, "LICENSE")));
}
emit("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${["/", "/beads/", ...["chronometer", "turbine", "wright-flyer", "kitchen-lab", "music", "instrument-tests", "music-plan"].map((p) => `/${p}/`)].map((p) => `<url><loc>${origin}${p}</loc></url>`).join("")}</urlset>`);
emit("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
emit("build.json", JSON.stringify({ frankensim: head, built: new Date().toISOString().slice(0, 10), crates: workspace.crates, gallery: gallery.length }, null, 2));

// What an earlier build left behind (the build never removes files).
const stale: string[] = [];
const scan = (dir: string) => {
  for (const name of readdirSync(dir)) {
    const abs = join(dir, name);
    if (statSync(abs).isDirectory()) scan(abs);
    else if (!written.has(relative(out, abs))) stale.push(relative(out, abs));
  }
};
scan(out);
emit("build-files.json", JSON.stringify([...written].sort()));
console.log(
  `Built frankensim.org from frankensim@${head.short} (${head.date}): ${written.size} files, home ${(readFileSync(join(out, "index.html")).length / 1024).toFixed(0)} KB, ${figureNames.length} figure scripts.` +
    (stale.length ? ` ${stale.length} files from earlier builds remain in ${relative(root, out)}/ (start from an empty folder before a deploy).` : ""),
);
