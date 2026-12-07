/**
 * Serves out/ the way Cloudflare will: worker.js runs first, in front of a stand-in for Workers static assets with
 * `html_handling: auto-trailing-slash` and `not_found_handling: 404-page`. So the redirects, the viewer's entry
 * paths and the content types can be tried here exactly as deployed. PORT and OUT_DIR choose the port and folder.
 */
import { existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import worker from "../worker.js";

const out = resolve(import.meta.dir, "..", process.env.OUT_DIR ?? "out");
const port = Number(process.env.PORT ?? 4410);
const isFile = (p: string) => existsSync(p) && statSync(p).isFile();

/** Workers static assets, as far as this site uses them. */
export function assets(request: Request): Response {
  const url = new URL(request.url);
  let p: string;
  try {
    p = decodeURIComponent(url.pathname);
  } catch {
    return missing(); // a malformed escape (/%E0%A4) names no file
  }
  if (p.includes("..")) return missing();
  const redirect = (to: string) => new Response(null, { status: 307, headers: { Location: to + url.search } });
  if (p.endsWith("/index.html")) return redirect(p.slice(0, -"index.html".length));
  if (p.endsWith(".html") && isFile(join(out, p))) return redirect(p.slice(0, -".html".length));
  if (p.endsWith("/")) {
    if (isFile(join(out, p, "index.html"))) return file(join(out, p, "index.html"));
    if (p.length > 1 && isFile(join(out, p.slice(0, -1) + ".html"))) return redirect(p.slice(0, -1));
    return missing();
  }
  if (isFile(join(out, p))) return file(join(out, p));
  if (isFile(join(out, p + ".html"))) return file(join(out, p + ".html"));
  if (isFile(join(out, p, "index.html"))) return redirect(p + "/");
  return missing();
  function missing() {
    return new Response(Bun.file(join(out, "404.html")), { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}
function file(path: string) {
  const f = Bun.file(path);
  return new Response(f, { headers: { "Content-Type": f.type || "application/octet-stream" } });
}

if (import.meta.main) {
  Bun.serve({
    port,
    fetch: (request) => worker.fetch(request, { ASSETS: { fetch: async (r: Request) => assets(r) } }),
  });
  console.log(`Serving ${out} through worker.js at http://localhost:${port}/`);
}
