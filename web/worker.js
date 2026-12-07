// Runs before the static assets of frankensim.org. Each live sub-site (/chronometer/, /turbine/, …) is its own
// Worker on more specific routes, which Cloudflare prefers to this one, so a request under those paths never
// arrives here; this Worker never serves or redirects anything inside them. It does four things:
// 1. sends the old site's pages to their new homes;
// 2. sends a sub-site's bare path with a query (/chronometer?x=1, which no sub-site route matches) to its folder;
// 3. answers the issue viewer's entry paths with the viewer's page;
// 4. gives files without an extension (the share images) and the WebAssembly their types, and sets cache lifetimes.

/** The seven sub-sites, each served by its own Worker. */
export const SUBSITES = ["chronometer", "turbine", "kitchen-lab", "instrument-tests", "music", "music-plan", "wright-flyer"];

/** The old site's pages, and where each now lives. `permanent` ones are 301; the rest may move again (302). */
export const MOVED = {
  "/architecture": ["/#rust", true],
  "/kernel": ["/#rust", true],
  "/epistemics": ["/#evidence", true],
  "/flagships": ["/#machines", true],
  "/e2e": ["/#machines", true],
  "/lab": ["/#machines", true],
  "/roadmap": ["/beads/", true],
  "/getting-started": ["/#get-started", false],
  "/glossary": ["/#describe", false],
  "/kitchen": ["/kitchen-lab/", false],
  "/kitchen-tests": ["/kitchen-lab/", false],
};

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

    if (VIEWER.has(path) && request.method === "GET") {
      const page = await env.ASSETS.fetch(new Request(new URL("/beads/", url), request));
      return new Response(page.body, page);
    }

    const response = await env.ASSETS.fetch(request);
    const found = response.ok || response.status === 304;
    if (!found) return response;
    // Hashed names (/assets/) never change; fonts keep fixed names and are kept a week; the rest revalidates.
    const hashed = url.pathname.startsWith("/assets/");
    const type = TYPED[url.pathname] ?? (url.pathname.endsWith(".wasm") ? "application/wasm" : undefined);
    if (!hashed && !type && !url.pathname.startsWith("/fonts/")) return response;
    const kept = new Response(response.body, response);
    if (hashed) kept.headers.set("Cache-Control", "public, max-age=31536000, immutable");
    else if (url.pathname.startsWith("/fonts/")) kept.headers.set("Cache-Control", "public, max-age=604800");
    if (type) kept.headers.set("Content-Type", type);
    return kept;
  },
};
