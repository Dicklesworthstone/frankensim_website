/**
 * Checks the built site: one h1 per page, unique ids, every internal link and anchor, the share tags, the old
 * site's addresses, nothing written under a sub-site's path, the size budget, and worker.js's redirects (run
 * against the built folder through the same stand-in for Workers assets that src/serve.ts uses).
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import worker, { MOVED, SUBSITES } from "../worker.js";
import { host, origin } from "./layout";
import { assets } from "./serve";

const root = resolve(import.meta.dir, "..");
const out = resolve(root, process.env.OUT_DIR ?? "out");
const built = new Set<string>(JSON.parse(readFileSync(join(out, "build-files.json"), "utf8")));

/* ---------- Nothing under a sub-site's path ---------- */
for (const f of built) {
  for (const s of SUBSITES) assert(!f.startsWith(`${s}/`) && f !== s && !f.startsWith(`${s}.`), `The build wrote ${f}, under /${s}/, which belongs to that site's own Worker`);
}

/* ---------- Pages ---------- */
// The pages this site writes; the issue viewer under /beads/ is its own bundle and is checked for its share tags only.
const pages = new Map<string, { links: Set<string>; ids: Set<string> }>();
const ours = ["index.html", "404.html"];
for (const path of ours) {
  const url = "/" + path.replace(/index\.html$/, "");
  const links = new Set<string>();
  const ids = new Set<string>();
  const cards = new Map<string, string>();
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
        cards.set((el.getAttribute("property") ?? el.getAttribute("name"))!, el.getAttribute("content") ?? "");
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
  for (const key of ["description", "og:title", "og:description", "og:image", "og:image:alt", "twitter:card", "twitter:image", "twitter:image:alt"]) {
    assert(cards.get(key), `${url} has no ${key}`);
  }
  for (const key of ["og:image", "twitter:image"]) {
    const file = join(out, new URL(cards.get(key)!).pathname);
    assert(cards.get(key)!.startsWith(host), `${url}'s ${key} is not on ${host}`);
    assert(existsSync(file) && readFileSync(file).subarray(1, 4).toString() === "PNG", `${url}'s ${key} is not a PNG in out/`);
  }
  pages.set(url, { links, ids });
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

/* ---------- The old site's addresses ---------- */
const kept = ["robots.txt", "sitemap.xml", "favicon.ico", "icon.svg", "apple-touch-icon.png", "opengraph-image", "twitter-image", "icon", "beads/index.html", "beads/graph.html", "beads/graph/opengraph-image", "beads/graph/twitter-image", "fs-wasm/BUILD.json"];
const build = JSON.parse(readFileSync(join(out, "fs-wasm/BUILD.json"), "utf8")) as { artifacts: Record<string, { bytes: number }> };
for (const [name, a] of Object.entries(build.artifacts)) {
  kept.push(`fs-wasm/${name}`);
  assert.equal(statSync(join(out, "fs-wasm", name)).size, a.bytes, `fs-wasm/${name} is not the size BUILD.json records`);
}
for (const f of kept) assert(built.has(f), `The build did not write ${f}`);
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
for (const p of ["/beads", "/beads/", "/beads/issues", "/beads/insights"]) {
  const r = await ask(p);
  assert.equal(r.status, 200, `${p} answered ${r.status}`);
  assert((await r.text()).includes('<base href="/beads/">'), `${p} is not the issue viewer`);
}
assert.equal((await ask("/beads/graph")).status, 200, "/beads/graph does not answer");
for (const p of ["/opengraph-image", "/twitter-image", "/icon", "/beads/graph/opengraph-image"]) {
  const r = await ask(p);
  assert.equal(r.status, 200, `${p} answered ${r.status}`);
  assert.equal(r.headers.get("content-type"), "image/png", `${p} is served as ${r.headers.get("content-type")}`);
}
const wasm = await ask("/fs-wasm/fs_wasm_bg.wasm");
assert.equal(wasm.headers.get("content-type"), "application/wasm", "the fs-wasm engine is not served as application/wasm");
assert.equal((await ask("/no-such-page")).status, 404, "a missing page does not answer 404");
assert.equal((await ask("/")).status, 200, "the home page does not answer");

/* ---------- Budget ---------- */
const html = readFileSync(join(out, "index.html"));
const gz = Bun.gzipSync(html).length;
assert(html.length <= 360_000, `The home page is ${html.length} bytes; the budget is about 350 KB`);
console.log(
  `Checked ${pages.size} pages, ${checked} internal references, ${kept.length} kept addresses, ${redirects} redirects. Home: ${(html.length / 1024).toFixed(0)} KB, ${(gz / 1024).toFixed(0)} KB gzipped.`,
);
