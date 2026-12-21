/**
 * Checks the built site: one h1 per page, unique ids, every internal link and anchor, the share tags, the old
 * site's addresses, nothing written, served or redirected under a sub-site's path, the size budget, worker.js's
 * redirects, content types and cache lifetimes (run against the built folder through the same stand-in for Workers
 * assets that src/serve.ts uses), and that no page names a private project or the Wright Flyer, or carries a path on
 * this machine.
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { brotliDecompressSync } from "node:zlib";
import worker, { CHAPTERS, MOVED, SUBSITES } from "../worker.js";
import { hash } from "./assets";
import { assets } from "./serve";

const root = resolve(import.meta.dir, "..");
const out = resolve(root, process.env.OUT_DIR ?? "out");
const built = new Set<string>(JSON.parse(readFileSync(join(out, "build-files.json"), "utf8")));
// The checks below read FrankenSim at one commit (src/data.ts REV), which must be the commit the build read, or the
// links, the counts and the cards would be checked against another commit than the pages show. So they read the
// build's own commit, from build.json, whatever HEAD is now: `bun run build` (build, then check) holds when FrankenSim
// commits land between its two steps. The modules that read FrankenSim are imported only once FRANKENSIM_REV is set.
// (src/data.ts refuses a FRANKENSIM_REV that names another commit.)
const builtFrom = (JSON.parse(readFileSync(join(out, "build.json"), "utf8")) as { frankensim: { sha: string } }).frankensim.sha;
process.env.FRANKENSIM_BUILT = builtFrom;
if (!process.env.FRANKENSIM_REV?.trim()) process.env.FRANKENSIM_REV = builtFrom;
const { cardKey, cards: shareCards, SHARE_DIR } = await import("./cards");
const { fsimDir, REV, show, trackedPaths } = await import("./data");
const { host, origin } = await import("./layout");
const { projectsDir, unshown } = await import("./world");
assert.equal(REV, builtFrom, `${out} was built from frankensim@${builtFrom.slice(0, 10)}, but these checks read ${REV.slice(0, 10)}`);

/* ---------- Nothing under a sub-site's path ---------- */
for (const f of built) {
  for (const s of SUBSITES) assert(!f.startsWith(`${s}/`) && f !== s && !f.startsWith(`${s}.`), `The build wrote ${f}, under /${s}/, which belongs to that site's own Worker`);
}

/* ---------- Share images ---------- */
/** An image's pixel size, read from its header: a PNG's IHDR, or a JPEG's start-of-frame. */
function dimensions(bytes: Uint8Array): { type: string; width: number; height: number } {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { type: "image/png", width: v.getUint32(16), height: v.getUint32(20) };
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    for (let i = 2; i + 9 < bytes.length; ) {
      if (bytes[i] !== 0xff) break;
      const marker = bytes[i + 1]!;
      const length = v.getUint16(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { type: "image/jpeg", width: v.getUint16(i + 7), height: v.getUint16(i + 5) };
      i += 2 + length;
    }
  }
  return { type: "unknown", width: 0, height: 0 };
}
/** Share images are at most this heavy: link previews fetch them on every share. */
const SHARE_BYTES = 150_000;
/**
 * A page's share tags: title, description and address; the Open Graph card (absolute, on this host, with a `?v=`
 * that is the file's own hash, 1200 × 630, its type, size and alt text all declared), and Twitter's large card pointing
 * at the 1200 × 600 twin with its own alt text (X reads the title and description from the Open Graph tags, so the
 * page does not repeat them). Each image must be in out/, of the declared type and size, and light.
 */
function shareTags(url: string, meta: Map<string, string>) {
  for (const key of ["description", "og:title", "og:description", "og:url", "og:image", "og:image:type", "og:image:width", "og:image:height", "og:image:alt", "twitter:card", "twitter:image", "twitter:image:alt"]) {
    assert(meta.get(key), `${url} has no ${key}`);
  }
  assert.equal(meta.get("twitter:card"), "summary_large_image", `${url}'s twitter:card is not summary_large_image`);
  assert.equal(meta.get("og:image:width"), "1200", `${url}'s og:image:width is not 1200`);
  assert.equal(meta.get("og:image:height"), "630", `${url}'s og:image:height is not 630`);
  assert.notEqual(meta.get("og:image"), meta.get("twitter:image"), `${url}'s twitter:image is the Open Graph card, not its 1200 × 600 twin`);
  for (const [key, height] of [["og:image", 630], ["twitter:image", 600]] as const) {
    const at = meta.get(key)!;
    assert(at.startsWith(`${host}/`), `${url}'s ${key} is not an absolute address on ${host}: ${at}`);
    const u = new URL(at);
    const file = join(out, decodeURIComponent(u.pathname));
    assert(existsSync(file) && statSync(file).isFile(), `${url}'s ${key} names ${u.pathname}, which is not in ${out}`);
    const bytes = readFileSync(file);
    assert(bytes.length > 0, `${url}'s ${key} is an empty file`);
    assert(bytes.length <= SHARE_BYTES, `${url}'s ${key} is ${bytes.length} bytes, over ${SHARE_BYTES}`);
    assert.equal(u.searchParams.get("v"), hash(bytes), `${url}'s ${key} carries ?v=${u.searchParams.get("v")}, not its file's hash`);
    const d = dimensions(bytes);
    assert.equal(`${d.width}x${d.height}`, `1200x${height}`, `${url}'s ${key} is ${d.width} × ${d.height}, not 1200 × ${height}`);
    if (key === "og:image") assert.equal(meta.get("og:image:type"), d.type, `${url}'s og:image:type says ${meta.get("og:image:type")}, the file is ${d.type}`);
  }
}

/* ---------- Pages ---------- */
// The pages this site writes; the issue viewer under /beads/ is its own bundle and is checked for its share tags only.
const pages = new Map<string, { links: Set<string>; ids: Set<string> }>();
/** Each page's share tags and canonical address, for the chapter pages' checks below. */
const heads = new Map<string, { meta: Map<string, string>; canonical: string }>();
// The home page, the 404 page, the docs and the search page: every HTML file the build wrote outside the bundles it
// copies (/beads/, /fs-wasm/).
const ours = [...built].filter((f) => f.endsWith(".html") && !f.startsWith("beads/") && !f.startsWith("fs-wasm/")).sort();
for (const f of ["index.html", "404.html", "docs/index.html", "search/index.html", "docs/getting-started/index.html", "docs/glossary/index.html"]) assert(ours.includes(f), `The build did not write ${f}`);
for (const path of ours) {
  const url = "/" + path.replace(/index\.html$/, "");
  const links = new Set<string>();
  const ids = new Set<string>();
  const cards = new Map<string, string>();
  let canonical = "";
  let titles = 0;
  await new HTMLRewriter()
    .on("[id]", {
      element(el) {
        const id = el.getAttribute("id")!;
        assert(!ids.has(id), `${url} repeats #${id}`);
        ids.add(id);
      },
    })
    .on("[href], [src]", {
      element(el) {
        links.add((el.getAttribute("href") ?? el.getAttribute("src"))!);
      },
    })
    .on("img[srcset]", {
      element(el) {
        for (const part of el.getAttribute("srcset")!.split(",")) links.add(part.trim().split(/\s+/)[0]!);
      },
    })
    .on("img", {
      element(el) {
        assert(el.getAttribute("width") && el.getAttribute("height"), `${url}: an image without width and height`);
        assert(el.getAttribute("alt") !== null, `${url}: an image without alt text`);
      },
    })
    .on("meta[property], meta[name]", {
      element(el) {
        const key = (el.getAttribute("property") ?? el.getAttribute("name"))!;
        assert(!cards.has(key), `${url} repeats the meta tag ${key}`);
        cards.set(key, el.getAttribute("content") ?? "");
      },
    })
    .on('link[rel="canonical"]', {
      element(el) {
        canonical = el.getAttribute("href") ?? "";
      },
    })
    .on("h1", {
      element() {
        titles++;
      },
    })
    .transform(new Response(Bun.file(join(out, path))))
    .text();
  assert.equal(titles, 1, `${url} needs exactly one h1`);
  shareTags(url, cards);
  if (url !== "/404.html") assert.equal(cards.get("og:url"), `${host}${url}`, `${url}'s og:url is ${cards.get("og:url")}`);
  pages.set(url, { links, ids });
  heads.set(url, { meta: cards, canonical });
  // The render-blocking marker (build.ts `js`, layout.ts) ends the body: a load of /#part waits for it, and no later.
  assert(readFileSync(join(out, path), "utf8").trimEnd().endsWith('<i id="fsim-parsed" hidden></i></body></html>'), `${url} does not end its body with the #fsim-parsed marker`);
}

/* ---------- The share cards ---------- */
// Every page has a card of its own (the 404 page shares the home page's), and each card's photograph is of the drawing
// the build makes now: a card whose words or numbers changed since `bun run stills` ran is reported, without stopping
// the build (the photographs need Chrome, which a build does not).
{
  const own = new Map(shareCards.flatMap((c) => c.pages.map((p) => [p, c.id] as const)));
  for (const url of pages.keys()) {
    const path = url === "/404.html" ? "/404/" : url;
    const id = own.get(path);
    assert(id, `${url} has no share card of its own in src/cards.ts`);
    const { meta } = heads.get(url)!;
    assert(new URL(meta.get("og:image")!).pathname === `/media/share/${id}.jpg`, `${url} shares ${meta.get("og:image")}, not its own card ${id}.jpg (run bun run stills)`);
    assert(new URL(meta.get("twitter:image")!).pathname === `/media/share/${id}-wide.jpg`, `${url}'s twitter:image is not ${id}-wide.jpg`);
  }
  const manifest = JSON.parse(readFileSync(join(SHARE_DIR, "manifest.json"), "utf8")) as Record<string, string>;
  const stale = shareCards.filter((c) => manifest[c.id] !== cardKey(c)).map((c) => c.id);
  if (stale.length) console.warn(`WARNING: these share cards were photographed from an older drawing: ${stale.join(", ")}. Run \`bun run stills\` and build again.`);
}

/* ---------- Each chapter's own address ---------- */
// /<id>/ for every chapter of the home page, in its order; none under a sub-site's path or the old site's redirects.
{
  const homeHtml = readFileSync(join(out, "index.html"), "utf8");
  // The home page, like each chapter address, asks for its fragment again just before the marker (build.ts), so a
  // fresh load of /#part has scrolled there by the first paint.
  assert(/<script>[^<]*location\.replace\(location\.hash\)[^<]*<\/script><i id="fsim-parsed" hidden><\/i><\/body><\/html>$/.test(homeHtml.trimEnd()), "The home page does not ask for its fragment again before the #fsim-parsed marker");
  const onPage =[...homeHtml.matchAll(/<div class="chapter" data-chapter="([\w-]+)"/g)].map((m) => m[1]!);
  assert.deepEqual(CHAPTERS, onPage, `worker.js's CHAPTERS (${CHAPTERS.join(", ")}) are not the home page's chapters (${onPage.join(", ")})`);
  for (const id of CHAPTERS) {
    for (const s of SUBSITES) assert(id !== s && !id.startsWith(s) && !s.startsWith(id), `The chapter address /${id}/ is too close to /${s}/, which belongs to that site's own Worker`);
    assert(!Object.hasOwn(MOVED, `/${id}`), `worker.js redirects /${id}, the chapter's own address`);
    const page = heads.get(`/${id}/`);
    assert(page, `The build did not write /${id}/`);
    assert.equal(page.canonical, `${origin}/`, `/${id}/ is the home page; its canonical address must be ${origin}/`);
    const html = readFileSync(join(out, id, "index.html"), "utf8");
    assert(html.includes(`<script>history.replaceState(history.state,"","/"+location.search+"#${id}")</script>`) && html.trimEnd().endsWith(`<script>location.replace("#${id}")</script><i id="fsim-parsed" hidden></i></body></html>`), `/${id}/ does not land its reader on /#${id}`);
    // (The render-blocking marker, layout.ts, comes after the tail script: the first paint waits until the jump.)
    assert(pages.get("/")!.ids.has(id), `/${id}/ lands on /#${id}, which the home page lacks`);
    for (const p of [`/${id}`, `/${id}/`]) {
      const r = await worker.fetch(new Request(origin + p), { ASSETS: { fetch: async (q: Request) => assets(q) } });
      assert.equal(r.status, 200, `${p} answered ${r.status}`);
      assert((await r.text()).includes(`<meta property="og:url" content="${host}/${id}/">`), `${p} is not chapter ${id}'s share page`);
    }
  }
}

/** Addresses served by another Worker: never checked against out/. */
const elsewhere = (p: string) => SUBSITES.some((s) => p === `/${s}/` || p.startsWith(`/${s}/`));
let checked = 0;
for (const [source, { links }] of pages) {
  for (const link of links) {
    const dest = new URL(link, origin + source);
    if (dest.origin !== origin) continue;
    checked++;
    if (elsewhere(dest.pathname)) continue;
    if (source === "/404.html" && dest.pathname === "/404/") continue;
    const page = pages.get(dest.pathname);
    if (page && dest.hash) {
      assert(page.ids.has(decodeURIComponent(dest.hash.slice(1))), `${source} links to a missing anchor ${dest.pathname}${dest.hash}`);
      continue;
    }
    const p = decodeURIComponent(dest.pathname);
    const file = p.endsWith("/") ? join(out, p, "index.html") : join(out, p);
    assert(statSync(file, { throwIfNoEntry: false })?.isFile() || existsSync(join(out, p + ".html")), `${source} links to missing ${dest.pathname}`);
  }
}

/* ---------- Links into the FrankenSim repository ---------- */
// Every link to a file or folder of the repository names one committed at HEAD, the commit every number is read
// from, and a link to a line (#L…) names a line that file has. (A capability's evidence row once linked a receipt
// that was never committed; the page showed a link to nothing.)
const REPO_LINK = /^https:\/\/github\.com\/Dicklesworthstone\/frankensim\/(blob|tree)\/[^/]+\/([^#?]+)(?:#L(\d+))?$/;
const folders = new Set([...trackedPaths].flatMap((p) => p.split("/").slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join("/"))));
const repoFiles = new Map<string, string[]>();
const repoLinks = new Set<string>();
for (const { links } of pages.values()) for (const l of links) if (REPO_LINK.test(l)) repoLinks.add(l);
// The crate atlas sets its Source and CONTRACT.md links from its data file, so those links are checked here too.
{
  const atlas = readdirSync(join(out, "assets")).filter((f) => /^atlas\.[0-9a-f]+\.json$/.test(f));
  assert.equal(atlas.length, 1, `Expected one atlas data file in assets/, found ${atlas.length}`);
  const rows = (JSON.parse(readFileSync(join(out, "assets", atlas[0]!), "utf8")) as { crates: unknown[][] }).crates;
  for (const r of rows) {
    assert(typeof r[6] === "string" && REPO_LINK.test(r[6]), `The atlas's source link for ${r[0]} is not a repository link: ${r[6]}`);
    repoLinks.add(r[6]);
    if (r[7]) {
      assert(typeof r[7] === "string" && REPO_LINK.test(r[7]), `The atlas's CONTRACT.md link for ${r[0]} is not a repository link: ${r[7]}`);
      repoLinks.add(r[7]);
    }
  }
}
for (const l of repoLinks) {
  const [, kind, raw, line] = REPO_LINK.exec(l)!;
  const path = decodeURIComponent(raw!);
  assert(kind === "tree" ? folders.has(path) : trackedPaths.has(path), `A page links to ${path}, which is not committed at ${REV.slice(0, 10)}: ${l}`);
  if (line) {
    if (!repoFiles.has(path)) repoFiles.set(path, show(path).split("\n"));
    assert(Number(line) >= 1 && Number(line) <= repoFiles.get(path)!.length, `A page links to line ${line} of ${path}, which has ${repoFiles.get(path)!.length} lines at ${REV.slice(0, 10)}`);
  }
}
// GitHub serves the branch, not this checkout: when HEAD is not yet on the branch it tracks, the links above (and the
// footer's link to the commit) open there only once it is pushed. Said loudly, not stopped on: it is FrankenSim's state.
{
  const run = (...a: string[]) => Bun.spawnSync(["git", "-C", fsimDir, ...a], { stdout: "pipe", stderr: "pipe" });
  const upstream = run("rev-parse", "--abbrev-ref", "HEAD@{upstream}").stdout.toString().trim() || "origin/main";
  if (run("rev-parse", "--verify", "-q", upstream).exitCode === 0 && run("merge-base", "--is-ancestor", REV, upstream).exitCode !== 0) {
    const absent = [...repoLinks].map((l) => decodeURIComponent(REPO_LINK.exec(l)![2]!)).filter((p, i, a) => a.indexOf(p) === i && run("cat-file", "-e", `${upstream}:${p}`).exitCode !== 0);
    // layout.ts bends every link to a path the branch lacks to its nearest published folder, so none should be left.
    assert.equal(absent.length, 0, `Links to paths GitHub's ${upstream} lacks: ${absent.join(", ")} (link them through blob(), tree() or blobLine() in layout.ts)`);
    console.warn(`WARNING: the commit this build read, frankensim@${REV.slice(0, 10)}, is not on ${upstream} as last fetched. The pages link to the nearest folders GitHub has, and to its history instead of the commit; push FrankenSim and rebuild for exact links.`);
  }
}

/* ---------- No number fell through ---------- */
// A failed read must stop the build, never print a placeholder: the home page, the 404 page and the figures' data
// carry no NaN, undefined, Infinity or object printed as text. (The docs and the crate atlas's lines quote FrankenSim's
// own words, where "NaN policy" is a real phrase, so they are not scanned.)
const FELL = /\b(NaN|undefined|Infinity)\b|\[object \w+\]/;
for (const f of built) {
  if (f !== "index.html" && f !== "404.html" && !/^assets\/figdata\.[0-9a-f]+\.json$/.test(f)) continue;
  const raw = readFileSync(join(out, f), "utf8");
  // Pages: their text and attributes, without the scripts' code (a script may well test for undefined).
  const text = f.endsWith(".html") ? raw.replace(/<script(?![^>]*type="application\/json")[^>]*>[\s\S]*?<\/script>/g, "").replace(/<style[^>]*>[\s\S]*?<\/style>/g, "") : raw;
  const m = FELL.exec(text);
  assert(!m, `${f} prints "${m?.[0]}": …${text.slice(Math.max(0, (m?.index ?? 0) - 80), (m?.index ?? 0) + 40)}…`);
}

/* ---------- Every address the home page has given a part of itself ---------- */
// Links into the page from elsewhere (other sites, old shares, the docs) must keep landing: an id may move to another
// chapter, but none of these may disappear.
const KEPT_ANCHORS = [
  "hero-title", "get-started",
  // The chapters before the restructure, and their sections.
  "machines", "bench", "origins", "world", "constellation", "fig-constellation", "featured", "fc-robotics", "fc-mining", "fc-piano", "own-apps", "fig-apps",
  "describe", "fsim", "fig-fsim", "edit", "fig-escapement", "pipeline", "fig-pipeline", "gallery", "fig-gallery",
  "computed", "emergent", "fig-emergent", "catch", "fig-catch", "ledger", "fig-ledger", "drum", "fig-drum",
  "validated", "fins", "fig-fins", "experiments", "fig-experiments",
  "instruments", "grades", "fig-matrix", "heldout", "fig-heldout", "hear", "fig-hear",
  "bits", "parity", "fig-parity", "goldens", "pinned",
  "evidence", "ladder", "fig-ladder", "verdict", "fig-verdict", "refusals", "fig-refusals", "packages",
  "rust", "atlas", "fig-atlas", "deps", "fig-deps", "activity", "fig-activity",
  // The chapters and sections of the restructure.
  "physics", "domains", "shared", "brake", "substrate", "kernel", "contract", "compose", "coupling",
  // Their figures, which links may point at as well.
  "fig-domains", "fig-brake", "fig-substrate", "fig-kernel", "fig-ratchet", "fig-coupling",
  // The instruments (/instruments lands here).
  "studios",
];
for (const id of KEPT_ANCHORS) assert(pages.get("/")!.ids.has(id), `The home page lost #${id}, an address links may point at`);

/* ---------- The old site's addresses ---------- */
const kept = ["robots.txt", "sitemap.xml", "favicon.ico", "icon.svg", "apple-touch-icon.png", "opengraph-image", "twitter-image", "icon", "beads/index.html", "beads/graph.html", "beads/graph/opengraph-image", "beads/graph/twitter-image", "fs-wasm/BUILD.json"];
const build = JSON.parse(readFileSync(join(out, "fs-wasm/BUILD.json"), "utf8")) as { artifacts: Record<string, { bytes: number }> };
for (const [name, a] of Object.entries(build.artifacts)) {
  kept.push(`fs-wasm/${name}`);
  assert.equal(statSync(join(out, "fs-wasm", name)).size, a.bytes, `fs-wasm/${name} is not the size BUILD.json records`);
}
for (const f of kept) assert(built.has(f), `The build did not write ${f}`);

/* ---------- The engine: the module served under /engine/ is the shipped one ---------- */
// Two builds of FrankenSim's browser runtime at the build's commit (src/live.ts `engineRecord`, in build.json): the
// shipped one, published here, which every live figure's first view and the brake were computed with; and the build-only
// one (every slice), which ran the gallery's aero, nuclear and gear devices and must never be published.
{
  type Module = { commit: string; cargo_features: string[]; sha256: string; bytes: number; url?: string; published?: boolean; tests: { passed: number; failed: number } };
  const record = (JSON.parse(readFileSync(join(out, "build.json"), "utf8")) as { engine?: { shipped: Module; build_only: Module } }).engine;
  assert(record, "build.json does not record the engine's two modules");
  const { shipped, build_only: buildOnly } = record;
  const sha = (b: Uint8Array) => new Bun.CryptoHasher("sha256").update(b).digest("hex");
  const wasms = [...built].filter((f) => f.endsWith(".wasm") && f.startsWith("engine/"));
  assert.deepEqual(wasms, [shipped.url!.slice(1)], `/engine/ must serve one module, the shipped one (${shipped.url}): it serves ${wasms.join(", ") || "none"}`);
  const served = readFileSync(join(out, wasms[0]!));
  const receipt = JSON.parse(readFileSync(join(out, "engine/BUILD.json"), "utf8")) as { source: { commit: string }; build: { cargo_features?: string[] }; artifacts: Record<string, { sha256: string }>; tests: { passed: number; failed: number } };
  assert.equal(sha(served), receipt.artifacts["fs_runtime_wasm_bg.wasm"]!.sha256, "/engine/BUILD.json does not describe the module served beside it");
  assert.equal(sha(served), shipped.sha256, "The module served under /engine/ is not the one the live figures' first views were computed with");
  assert.equal(receipt.source.commit, builtFrom, `/engine/'s module was built from frankensim@${receipt.source.commit.slice(0, 10)}, the site from ${builtFrom.slice(0, 10)}`);
  // Lean: the shipped module carries the aero slice the live rotor lowers through, and no other.
  assert.deepEqual(receipt.build.cargo_features, ["fs-runtime/aero-slices"], `/engine/'s module carries ${JSON.stringify(receipt.build.cargo_features)}: it must carry fs-runtime/aero-slices alone`);
  assert.deepEqual(shipped.cargo_features, receipt.build.cargo_features, "build.json and /engine/BUILD.json disagree on the shipped module's features");
  assert(receipt.tests.passed > 0 && receipt.tests.failed === 0, "/engine/BUILD.json records no passing run of FrankenSim's runtime.test.mjs");
  // The build-only module: this commit's, with every slice, tested, and nowhere in the output.
  assert.equal(buildOnly.commit, builtFrom, "The build-only module is not this commit's");
  assert.notEqual(buildOnly.sha256, shipped.sha256, "The build-only module is the shipped one");
  assert.equal(buildOnly.published, false, "build.json says the build-only module is published");
  for (const f of ["fs-runtime/aero-slices", "fs-runtime/nuclear-slices", "fs-runtime/conduction-slices", "fs-runtime/machine-slices"]) assert(buildOnly.cargo_features.includes(f), `The build-only module lacks ${f}`);
  assert(buildOnly.tests.passed > 0 && buildOnly.tests.failed === 0, "The build-only module's receipt records no passing run of runtime.test.mjs");
  for (const f of [...built].filter((x) => x.endsWith(".wasm"))) assert.notEqual(sha(readFileSync(join(out, f))), buildOnly.sha256, `${f} is the build-only module, which must not be published`);
}
assert(readFileSync(join(out, "favicon.ico")).readUInt16LE(2) === 1, "favicon.ico is not an icon file");
const graph = readFileSync(join(out, "beads/graph.html"), "utf8");
for (const tag of ['property="og:image"', 'name="twitter:image"', '<base href="/beads/">']) assert(graph.includes(tag), `/beads/graph lacks ${tag}`);
for (const p of ["beads/issues", "beads/insights"]) assert(!built.has(p), `${p} should be answered by worker.js, not a file`);

/* ---------- worker.js ---------- */
const env = { ASSETS: { fetch: async (r: Request) => assets(r) } };
const ask = (path: string) => worker.fetch(new Request(origin + path), env);
let redirects = 0;
for (const [from, [to, permanent]] of Object.entries(MOVED) as [string, [string, boolean]][]) {
  for (const p of [from, `${from}/`]) {
    const r = await ask(p);
    assert.equal(r.status, permanent ? 301 : 302, `${p} answered ${r.status}`);
    assert.equal(r.headers.get("location"), origin + to, `${p} went to ${r.headers.get("location")}`);
    const target = new URL(to, origin);
    if (target.hash) assert(pages.get(target.pathname)?.ids.has(target.hash.slice(1)), `${p} redirects to a missing anchor ${to}`);
    else if (!elsewhere(target.pathname)) assert.equal((await ask(target.pathname)).status, 200, `${p} redirects to ${to}, which does not answer`);
    redirects++;
  }
}
for (const s of SUBSITES) {
  const r = await ask(`/${s}?x=1&y=two`);
  assert.equal(r.status, 301, `/${s}?x=1 answered ${r.status}`);
  assert.equal(r.headers.get("location"), `${origin}/${s}/?x=1&y=two`, `/${s}?x=1 went to ${r.headers.get("location")}`);
  redirects++;
}
// Nothing under a sub-site's path is redirected or served from here (its own Worker answers it on frankensim.org).
for (const s of SUBSITES) {
  for (const m of Object.keys(MOVED)) assert(m !== `/${s}` && !m.startsWith(`/${s}/`), `worker.js redirects ${m}, under /${s}/`);
  for (const p of [`/${s}/`, `/${s}/x?y=1`]) assert.equal((await ask(p)).status, 404, `${p} is answered from this site; it belongs to /${s}/'s own Worker`);
}
for (const p of ["/beads", "/beads/", "/beads/issues", "/beads/insights"]) {
  const r = await ask(p);
  assert.equal(r.status, 200, `${p} answered ${r.status}`);
  assert((await r.text()).includes('<base href="/beads/">'), `${p} is not the issue viewer`);
  const h = await worker.fetch(new Request(origin + p, { method: "HEAD" }), env);
  assert.equal(h.status, 200, `HEAD ${p} answered ${h.status}`);
}
assert.equal((await ask("/beads/graph")).status, 200, "/beads/graph does not answer");
for (const p of ["/opengraph-image", "/twitter-image", "/icon", "/beads/graph/opengraph-image", "/beads/graph/twitter-image"]) {
  const r = await ask(p);
  assert.equal(r.status, 200, `${p} answered ${r.status}`);
  assert.equal(r.headers.get("content-type"), "image/png", `${p} is served as ${r.headers.get("content-type")}`);
}
// The old site's three addresses carry the home page's cards and the mark, as the PNGs their type has always said.
for (const [p, size] of [["opengraph-image", "1200x630"], ["twitter-image", "1200x600"], ["icon", "32x32"]] as const) {
  const d = dimensions(readFileSync(join(out, p)));
  assert.equal(d.type, "image/png", `/${p} is not a PNG`);
  if (existsSync(join(SHARE_DIR, `${p}.png`))) assert.equal(`${d.width}x${d.height}`, size, `/${p} is ${d.width} × ${d.height}, not ${size}`);
}
const wasm = await ask("/fs-wasm/fs_wasm_bg.wasm");
assert.equal(wasm.headers.get("content-type"), "application/wasm", "the fs-wasm engine is not served as application/wasm");
assert.equal((await ask("/no-such-page")).status, 404, "a missing page does not answer 404");
assert.equal((await ask("/")).status, 200, "the home page does not answer");

// Cache lifetimes: a content-hashed name a year, fonts a week, the rest (the engine's receipt included) revalidated,
// and a missing file never kept.
const IMMUTABLE = "public, max-age=31536000, immutable";
const cacheOf = async (p: string) => (await ask(p)).headers.get("cache-control");
const engineModule = [...built].find((f) => /^engine\/fs_runtime_wasm_bg\.[0-9a-f]{12}\.wasm$/.test(f));
assert(engineModule, "The engine's module is not under /engine/ at a hashed name");
assert.equal((await ask(`/${engineModule}`)).headers.get("content-type"), "application/wasm", "the engine is not served as application/wasm");
// The module and each device file have a brotli copy beside them that decompresses to the same bytes, and worker.js
// sends that copy, with its true type, to a browser that accepts br, and the plain file to one that does not.
for (const f of [...built].filter((p) => /^engine\/(?:devices\/)?[\w-]+\.[0-9a-f]{12}\.(wasm|json)$/.test(p))) {
  assert(built.has(`${f}.br`), `/${f} has no brotli copy (${f}.br) beside it`);
  const plain = readFileSync(join(out, f));
  const br = readFileSync(join(out, `${f}.br`));
  assert(Buffer.from(brotliDecompressSync(br)).equals(plain), `/${f}.br does not decompress to /${f}`);
  const type = f.endsWith(".wasm") ? "application/wasm" : "application/json; charset=utf-8";
  const viaBr = await worker.fetch(new Request(`${origin}/${f}`, { headers: { "Accept-Encoding": "gzip, deflate, br, zstd" } }), env);
  assert.equal(viaBr.headers.get("content-encoding"), "br", `/${f} is not sent as its brotli copy to a browser that accepts br`);
  assert.equal(viaBr.headers.get("content-type"), type, `/${f}'s brotli copy is not sent as ${type}`);
  assert.equal(viaBr.headers.get("cache-control"), "public, max-age=31536000, immutable", `/${f}'s brotli copy is not kept a year`);
  assert(Buffer.from(await viaBr.arrayBuffer()).equals(br), `/${f}'s brotli copy is not sent as built`);
  const viaPlain = await worker.fetch(new Request(`${origin}/${f}`, { headers: { "Accept-Encoding": "gzip" } }), env);
  assert.equal(viaPlain.headers.get("content-encoding"), null, `/${f} is sent brotli-encoded to a browser that does not accept br`);
  assert(Buffer.from(await viaPlain.arrayBuffer()).equals(plain), `/${f} is not sent plain to a browser that does not accept br`);
}
const hashedFiles = [...built].filter((f) => f.startsWith("assets/") || /^engine\/.*\.[0-9a-f]{12}\.(wasm|js|json)$/.test(f));
assert(hashedFiles.some((f) => f.startsWith("engine/devices/")) && hashedFiles.some((f) => /^engine\/worker\./.test(f)), "The engine's Worker and devices are not under /engine/ at hashed names");
for (const f of hashedFiles) assert.equal(await cacheOf(`/${f}`), IMMUTABLE, `/${f} is not kept a year`);
assert.notEqual(await cacheOf("/engine/BUILD.json"), IMMUTABLE, "/engine/BUILD.json keeps its name and must not be kept a year");
assert.notEqual(await cacheOf("/"), IMMUTABLE, "the home page must not be kept a year");
assert.equal(await cacheOf("/fonts/inter-latin.woff2"), "public, max-age=604800", "the fonts are not kept a week");
const gone = await ask("/assets/home.0000000000.css");
assert.equal(gone.status, 404, "a missing hashed file does not answer 404");
assert.notEqual(gone.headers.get("cache-control"), IMMUTABLE, "a missing hashed file is kept a year");
// A 304 for a hashed name may revalidate the 404 page the browser stored there (its ETag is the one that matched).
const revalidated = await worker.fetch(new Request(`${origin}/${hashedFiles[0]}`), {
  ASSETS: { fetch: async () => new Response(null, { status: 304, headers: { "Cache-Control": "public, max-age=0, must-revalidate", ETag: '"x"' } }) },
});
assert.equal(revalidated.status, 304, "a 304 from the assets is not passed on");
assert.equal(revalidated.headers.get("cache-control"), null, "a 304 for a hashed name sets a lifetime of its own");

/* ---------- Privacy ---------- */
// No file this build writes names a project that is not public (PUBLIC in src/world.ts), names the Wright Flyer (its
// crates fs-flyer and fs-flyer-wasm by name only), or carries a path on this machine. The issue viewer and the fs-wasm
// engine under /beads/ and /fs-wasm/ are the old site's own files, copied as they were, and are not read here.
const local = [...new Set([homedir(), projectsDir, fsimDir])];
const hidden = [...new Set(unshown.map((n) => n.toLowerCase()))];
let read = 0;
for (const f of built) {
  if (f.startsWith("beads/") || f.startsWith("fs-wasm/") || !/\.(html|js|css|json|xml|txt|svg)$/.test(f)) continue;
  read++;
  const text = readFileSync(join(out, f), "utf8");
  for (const p of local) assert(!text.includes(p), `${f} carries the local path ${p}`);
  // The engine's device bundles are FrankenSim's gallery files and card packs, in base64: only the paths are checked.
  if (f.startsWith("engine/devices/")) continue;
  const flyer = /\bwright\b|(?<!fs-)\bflyer\b/i.exec(text);
  assert(!flyer, `${f} names the Wright Flyer: …${text.slice(Math.max(0, flyer?.index ?? 0) - 60, (flyer?.index ?? 0) + 60)}…`);
  const lower = text.toLowerCase();
  for (const n of hidden) assert(!lower.includes(n), `${f} names ${n}, a project that is not public`);
  // The words that name the private projects' trades, wherever they appear (a crate's description, a commit subject).
  const trade = /\b(roofing|froof|hvac|plumbing|sitework|distributor|forebot|cfms|building_trades|commercial_facility)\b/i.exec(text);
  assert(!trade, `${f} carries "${trade?.[0]}", a word that names a private project: …${text.slice(Math.max(0, (trade?.index ?? 0) - 60), (trade?.index ?? 0) + 60)}…`);
}

/* ---------- The docs' search ---------- */
// Pagefind's index exists, and indexes exactly the docs pages (each article carries data-pagefind-body).
assert(existsSync(join(out, "pagefind/pagefind.js")), "Pagefind's index is missing from out/pagefind/");
const docsPages = ours.filter((f) => f.startsWith("docs/") && f !== "docs/index.html");
for (const f of docsPages) assert(readFileSync(join(out, f), "utf8").includes("data-pagefind-body"), `${f} is not indexed for search`);
assert(!readFileSync(join(out, "index.html"), "utf8").includes("data-pagefind-body"), "The home page should not be in the docs' search index");
const entry = JSON.parse(readFileSync(join(out, "pagefind/pagefind-entry.json"), "utf8")) as { languages: Record<string, { page_count: number }> };
const indexed = Object.values(entry.languages).reduce((n, l) => n + l.page_count, 0);
assert.equal(indexed, docsPages.length, `Pagefind indexed ${indexed} pages; the docs have ${docsPages.length}`);

/* ---------- Budget ---------- */
const html = readFileSync(join(out, "index.html"));
const gz = Bun.gzipSync(html).length;
// What a reader downloads is the compressed page, so that is the budget that binds: 86 KB gzipped. The page grows
// with FrankenSim's gallery (each device adds a tile, its matrix cells and wheel chords, about 0.2 KB gzipped), and on
// 2026-12-07 it was 80 KB gzipped (369,476 bytes raw) after the aerodynamics and nuclear devices arrived. The raw cap
// is a backstop against runaway markup (parse and layout cost grow with it), not the budget. History: 350 KB raw
// (F1), 360,000, then 370,000 bytes raw, before the budget moved to the gzipped size.
const HOME_GZIP = 86 * 1024;
const HOME_BYTES = 420_000;
assert(gz <= HOME_GZIP, `The home page is ${(gz / 1024).toFixed(1)} KB gzipped; the budget is ${HOME_GZIP / 1024} KB`);
assert(html.length <= HOME_BYTES, `The home page is ${html.length} bytes raw; the backstop is ${HOME_BYTES.toLocaleString("en-US")}`);
console.log(
  `Checked ${pages.size} pages, ${checked} internal references, ${kept.length} kept addresses, ${redirects} redirects, ${hashedFiles.length} hashed files' lifetimes, ${read} files for private names and local paths. Home: ${(html.length / 1024).toFixed(0)} KB, ${(gz / 1024).toFixed(0)} KB gzipped.`,
);
