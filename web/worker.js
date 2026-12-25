// Runs before the static assets of frankensim.org. Each live sub-site (/chronometer/, /turbine/, …) is its own
// Worker on more specific routes, which Cloudflare prefers to this one, so a request under those paths never
// arrives here; this Worker never serves or redirects anything inside them. It does four things:
// 1. sends the old site's pages to their new homes;
// 2. sends a sub-site's bare path with a query (/chronometer?x=1, which no sub-site route matches) to its folder;
// 3. answers the issue viewer's entry paths with the viewer's page, and a chapter's address without its slash
//    (/kernel) with the chapter's share page (/kernel/);
// 4. gives files without an extension (the share images) and the WebAssembly their types, and sets cache lifetimes.

import { STUDIOS } from "./src/studios.ts";

/** The sub-sites, each served by its own Worker: the machines, and the instrument studios (src/studios.ts). */
export const SUBSITES = ["chronometer", "turbine", "kitchen-lab", "robot-muscles", "instrument-tests", "music", "music-plan", "wright-flyer", ...STUDIOS.map((s) => s.id)];

/**
 * The home page's chapters, each with its own address to share (/<id>/, written by the build: the home page with the
 * chapter's title and share cards, which lands the reader on /#<id>). The old site's /kernel now answers here too,
 * so a link preview of it shows chapter 03 rather than following a redirect to the home page's tags.
 */
export const CHAPTERS = ["physics", "shared", "kernel", "describe", "computed", "validated", "bits", "world", "rust"];

/**
 * The old site's pages, and where each now lives, and the names a visitor would guess for an instrument.
 * `permanent` ones are 301; the rest may move again (302).
 */
export const MOVED = {
  "/architecture": ["/#shared", true],
  "/epistemics": ["/#evidence", true],
  "/flagships": ["/#machines", true],
  "/e2e": ["/#gallery", true],
  "/lab": ["/#machines", true],
  "/roadmap": ["/beads/", true],
  "/getting-started": ["/docs/getting-started/", true],
  "/glossary": ["/docs/glossary/", true],
  "/kitchen": ["/kitchen-lab/", false],
  "/kitchen-tests": ["/kitchen-lab/", false],
  "/instruments": ["/#studios", false],
  "/guitar": ["/classical-guitar/", false],
  "/whistle": ["/tin-whistle/", false],
};

/** The engine's files that have a brotli copy beside them (`<name>.br`): the module and the device files. */
const PRECOMPRESSED = /^\/engine\/(?:devices\/)?[\w-]+\.[0-9a-f]{12}\.(wasm|json)$/;

/** The viewer's own client routes, all answered with its page (it reads the path itself). */
const VIEWER = new Set(["/beads", "/beads/issues", "/beads/insights"]);
/** Files whose addresses have no extension, and what they are. */
const TYPED = {
  "/opengraph-image": "image/png",
  "/twitter-image": "image/png",
  "/icon": "image/png",
  "/beads/graph/opengraph-image": "image/png",
  "/beads/graph/twitter-image": "image/png",
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;

    const sub = SUBSITES.find((s) => url.pathname === `/${s}`);
    if (sub) return Response.redirect(`${url.origin}/${sub}/${url.search}`, 301);

    const moved = MOVED[path];
    if (moved) return Response.redirect(`${url.origin}${moved[0]}`, moved[1] ? 301 : 302);

    if (VIEWER.has(path) && (request.method === "GET" || request.method === "HEAD")) {
      const page = await env.ASSETS.fetch(new Request(new URL("/beads/", url), request));
      return new Response(page.body, page);
    }
    // /kernel as well as /kernel/: the same page, with no redirect between (a preview reads its tags either way).
    if (url.pathname.length > 1 && CHAPTERS.includes(url.pathname.slice(1)) && (request.method === "GET" || request.method === "HEAD")) {
      const page = await env.ASSETS.fetch(new Request(new URL(`${url.pathname}/${url.search}`, url), request));
      return new Response(page.body, page);
    }

    // The engine's module and device files have a brotli copy made at the highest quality when the site is built
    // (`<name>.br` beside each, src/build.ts). A browser that accepts br gets that copy, sent as-is: Cloudflare's own
    // compression on the fly is lighter (2.25 MB for the module, against 1.67 MB).
    const pre = PRECOMPRESSED.exec(url.pathname);
    if (pre && (request.method === "GET" || request.method === "HEAD") && /\bbr\b/.test(request.headers.get("Accept-Encoding") ?? "")) {
      const br = await env.ASSETS.fetch(new Request(new URL(`${url.pathname}.br`, url), request));
      if (br.ok || br.status === 304) {
        const headers = new Headers(br.headers);
        headers.set("Content-Type", pre[1] === "wasm" ? "application/wasm" : "application/json; charset=utf-8");
        headers.set("Vary", "Accept-Encoding");
        if (br.status === 304) {
          headers.delete("Cache-Control");
          return new Response(null, { status: 304, headers });
        }
        headers.set("Content-Encoding", "br");
        headers.set("Cache-Control", "public, max-age=31536000, immutable");
        return new Response(request.method === "HEAD" ? null : br.body, { status: 200, headers, encodeBody: "manual" });
      }
    }

    const response = await env.ASSETS.fetch(request);
    const found = response.ok || response.status === 304;
    if (!found) return response;
    // Hashed names (/assets/, and /engine/<name>.<hash>.<ext>) never change; fonts keep fixed names and are kept a
    // week; the rest (the engine's BUILD.json included) revalidates.
    const hashed = url.pathname.startsWith("/assets/") || /^\/engine\/(?:[\w-]+\/)*[\w-]+\.[0-9a-f]{12}\.(?:wasm|js|json)$/.test(url.pathname);
    const fonts = url.pathname.startsWith("/fonts/");
    const type = TYPED[url.pathname] ?? (url.pathname.endsWith(".wasm") ? "application/wasm" : undefined);
    if (!hashed && !type && !fonts) return response;
    const kept = new Response(response.body, response);
    // A 304 revalidates whatever the browser holds, and that may be the 404 page (its ETag is the one that matched):
    // it keeps the lifetime it was stored with, so a missing hashed file is never kept for a year.
    if (response.status === 304) kept.headers.delete("Cache-Control");
    else if (hashed) kept.headers.set("Cache-Control", "public, max-age=31536000, immutable");
    else if (fonts) kept.headers.set("Cache-Control", "public, max-age=604800");
    if (type) kept.headers.set("Content-Type", type);
    return kept;
  },
};
