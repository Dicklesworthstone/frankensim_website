import { head, history, published, workspace } from "./data";
import { CUTS } from "./fonts";
import { icon } from "./parts";
import { coupledWords } from "./physics";
import { STUDIOS } from "./studios";

export const origin = "https://frankensim.org";
/** Where this build is served. Link previews are fetched from here; the canonical address is always `origin`. */
export const host = process.env.SITE_ORIGIN?.replace(/\/$/, "") || origin;
export const repo = "https://github.com/Dicklesworthstone/frankensim";
/**
 * A file (or folder) of the repository on GitHub. While HEAD is not on GitHub's branch (see `published` in data.ts),
 * a path the branch lacks links to the nearest folder it has, so no link opens on nothing.
 */
export const blob = (path: string) => {
  // Each segment escaped, so a space, # or ? in a file name stays part of the path (check.ts decodes it back).
  const url = (p: string) => p.split("/").map(encodeURIComponent).join("/");
  if (!published || published.files.has(path) || published.dirs.has(path)) return `${repo}/blob/main/${url(path)}`;
  const parts = path.split("/");
  while (parts.length && !published.dirs.has(parts.join("/"))) parts.pop();
  return parts.length ? `${repo}/tree/main/${url(parts.join("/"))}` : repo;
};
/** A folder of the repository on GitHub. */
export const tree = (path: string) => blob(path).replace("/blob/main/", "/tree/main/");
/** A line of a file on GitHub; the line is dropped while GitHub's copy of the file differs from HEAD's. */
export const blobLine = (path: string, line: number) =>
  !published || (published.files.has(path) && published.files.get(path) === published.headIds.get(path)) ? `${blob(path)}#L${line}` : blob(path);
/** A commit on GitHub, or the branch's history while GitHub does not have it yet. */
export const commitUrl = (sha: string) => (!published || published.hasCommit(sha) ? `${repo}/commit/${sha}` : `${repo}/commits/main`);
export const escape = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/**
 * The mark: FrankenSim's cyan tile with its F, as the old site had it, now with three stitches across the stem.
 * The same drawing is static/icon.svg and the favicon.
 */
export const markSvg = (id: string) => `<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#67e8f9"/><stop offset=".55" stop-color="#22d3ee"/><stop offset="1" stop-color="#0891b2"/></linearGradient></defs><rect x="1" y="1" width="30" height="30" rx="8.5" fill="url(#${id})"/><path d="M11.6 8.6h10.2M11.6 8.6v14.8M11.6 15.6h7.4" fill="none" stroke="#04090d" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.7 11.9h5.8M8.7 19.6h5.8" stroke="#04090d" stroke-width="1.2" stroke-linecap="round"/><circle cx="24.4" cy="22.4" r="2.1" fill="#a855f7"/></svg>`;

export interface Shell {
  title: string;
  path: string;
  body: string;
  description?: string;
  /** The middle of the header: the chapters of the home page, or the site's sections. */
  nav?: string;
  head?: string;
  /** A solid header from the first pixel, for pages without a hero. */
  solid?: boolean;
  /**
   * The page's share cards and what they show: `src` the 1200 × 630 card (Open Graph), `wide` its 1200 × 600 twin
   * (Twitter), both site paths with a content hash (`?v=`), made absolute on `host` in the tags.
   */
  share: { src: string; wide?: string; alt: string; type?: string };
  /** The canonical address, when it is not the page's own (a chapter's share page is the home page). */
  canonical?: string;
  /** Markup at the very end of the body, after the footer. */
  tail?: string;
  version: (file: string) => string;
}

/** A file of the web fonts in site.css: Inter and JetBrains Mono cut to one script by unicode-range, and Fraunces' italic. */
export type Face = "inter-latin" | "inter-greek" | "mono-latin" | "mono-greek" | "serif-italic" | "inter-symbols" | "mono-symbols";

/**
 * The font files a page preloads, so that every face it uses is in hand by its first layout: a face that arrives
 * later lays its text out again, and the page jumps. Greek has files of its own, preloaded only by pages that
 * print Greek (ρ, σ, μ…) in prose, or in code and figures. The serif italic is preloaded where a heading uses it.
 */
function fonts(body: string) {
  const greek = (html: string) => [...html.replace(/<[^>]*>/g, "")].some((c) => c.codePointAt(0)! >= 0x370 && c.codePointAt(0)! <= 0x3ff);
  const page = body.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/g, "");
  const code = /<(pre|code|kbd)\b[^>]*>[\s\S]*?<\/\1>/g;
  const faces = new Set<Face>(["inter-latin", "mono-latin"]);
  if (/class="[^"]*\bserif\b/.test(page)) faces.add("serif-italic");
  if (greek(page.replace(code, ""))) faces.add("inter-greek");
  // Greek in code, or in a figure's SVG text: the figures set their values in mono (the brake's "1/ρₑ", "σ(T)").
  if ([...(page.match(code) ?? []), ...(page.match(/<text\b[^>]*>[\s\S]*?<\/text>/g) ?? [])].some(greek)) faces.add("mono-greek");
  // The cuts of the signs fontsource leaves out (src/fonts.ts), wherever the page prints one of them.
  const text = page.replace(/<[^>]*>/g, "");
  for (const c of CUTS) if (c.faces.some((f) => [...f.signs].some((s) => text.includes(s)))) faces.add(c.file.replace(/\.woff2$/, "") as Face);
  return [...faces].map((f) => `<link rel="preload" href="/fonts/${f}.woff2" as="font" type="font/woff2" crossorigin>`).join("");
}

export const DESCRIPTION = `FrankenSim is one simulator for all of physics: ${coupledWords} share one geometry layer, one materials database, one solver stack and one energy-conserving contract, in one Rust repository of ${workspace.crates} crates.`;

const site = (path: string) =>
  [
    ["/", "Overview"],
    ["/docs/", "Docs"],
    ["/beads/", "Tracker"],
  ]
    .map(([to, label]) => `<a href="${to}"${path === to || (to === "/docs/" && path.startsWith("/docs/")) ? ' aria-current="page"' : ""}><span class="joint"></span>${label}</a>`)
    .join("");
/**
 * The search button: the docs' search page, or on a docs page the search palette (static/docs.js). The "/" hint shows
 * only where docs.js is loaded, since that script is what answers the key.
 */
const find = (palette: boolean) => `<a class="find" href="/search/" data-palette aria-label="Search the docs">${icon("search")}<span>Search</span>${palette ? "<kbd>/</kbd>" : ""}</a>`;

export function shell(o: Shell) {
  const description = o.description || DESCRIPTION;
  const full = o.path === "/" ? o.title : `${o.title} · FrankenSim`;
  const where = o.path === "/404/" ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${origin + (o.canonical ?? o.path)}">`;
  const type = o.share.type ?? "image/jpeg";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#04090d"><title>${escape(full)}</title><meta name="description" content="${escape(description)}">${where}<meta property="og:type" content="website"><meta property="og:site_name" content="FrankenSim"><meta property="og:title" content="${escape(full)}"><meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${host + o.path}"><meta property="og:image" content="${host + o.share.src}"><meta property="og:image:type" content="${type}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${escape(o.share.alt)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${host + (o.share.wide ?? o.share.src)}"><meta name="twitter:image:alt" content="${escape(o.share.alt)}"><link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png">${fonts(o.body)}<link rel="stylesheet" href="${o.version("/site.css")}">${o.head ?? ""}<script type="module" src="${o.version("/site.js")}"></script></head>
<body${o.solid ? ' class="solid"' : ""}><a class="skip" href="#main">Skip to content</a><header class="top"><div class="bar"><a href="/" class="brand" aria-label="FrankenSim, home">${markSvg("mk-top")}<span>FrankenSim</span></a><nav class="chapters" aria-label="${o.nav ? "Chapters" : "Site"}">${o.nav ?? site(o.path)}</nav><div class="tools">${find(/\/docs\.js["?]/.test(o.head ?? ""))}${o.nav ? '<a class="btn sm ghost docs-link" href="/docs/">Docs</a><a class="btn sm ghost tracker-link" href="/beads/">Tracker</a>' : ""}<a class="btn go sm" href="${repo}">GitHub${icon("out")}</a><details class="menu"><summary aria-label="Menu">${icon("menu")}</summary><nav aria-label="Menu">${o.nav ? o.nav + site("") : site(o.path)}<a class="btn go" href="${repo}">GitHub${icon("out")}</a></nav></details></div></div><span class="progress" aria-hidden="true"><i></i></span></header>
<main id="main">${o.body}</main>${footer()}${o.tail ?? ""}<i id="fsim-parsed" hidden></i></body></html>`;
}

/** The footer's columns: a heading and its links. */
const columns = (): [heading: string, links: [label: string, href: string][]][] => [
  [
    "The machines",
    [
      ["Chronometer", "/chronometer/"],
      ["Steam turbine", "/turbine/"],
      ["Kitchen Lab", "/kitchen-lab/"],
      ["Robot muscles", "/robot-muscles/"],
      ["Music", "/music/"],
      ["Instrument tests", "/instrument-tests/"],
      ["Music plan", "/music-plan/"],
    ],
  ],
  ["The instruments", STUDIOS.map((s) => [s.name, `/${s.id}/`])],
  [
    "The engine",
    [
      ["Every physics", "/#physics"],
      ["The shared substrate", "/#shared"],
      ["One contract", "/#kernel"],
      ["Describe a device", "/#describe"],
      ["Behaviour emerges", "/#computed"],
      ["Checked against reality", "/#validated"],
      ["Built on it", "/#world"],
      ["Get started", "/#get-started"],
    ],
  ],
  [
    "Docs",
    [
      ["Getting started", "/docs/getting-started/"],
      ["Assembly reference", "/docs/assembly-reference/"],
      ["Capabilities", "/docs/capabilities/"],
      ["Crate atlas", "/docs/crates/"],
      ["Glossary", "/docs/glossary/"],
    ],
  ],
  [
    "Source",
    [
      ["GitHub", repo],
      ["Issue tracker", "/beads/"],
      ["Bug reports", `${repo}/issues`],
    ],
  ],
];

/** Every page's footer: the project in a line, three columns of links, and the commit the page was built from. */
const footer = () => `<footer class="end"><div class="wrap"><div class="end-top"><div class="end-brand"><a href="/" class="brand">${markSvg("mk-end")}<span>FrankenSim</span></a><p>One simulator for all of physics: one contract, one kernel, one Rust repository of ${workspace.crates} crates.</p><p class="end-cmd"><code>frankensim run device.fsim run.db</code></p></div><nav class="end-cols" aria-label="Footer">${columns()
  .map(([h, links]) => `<div><h2 class="micro">${h}</h2><ul>${links.map(([label, href]) => `<li><a href="${href}">${label}</a></li>`).join("")}</ul></div>`)
  .join("")}</nav></div><div class="end-base"><span>Open source · MIT with an OpenAI/Anthropic rider · <a href="${blob("LICENSE")}">License</a></span><span class="built">Built from <a href="${commitUrl(head.sha)}">frankensim@${head.short}</a> (${head.date}) · ${history.commits.toLocaleString("en-US")} commits since ${history.since}</span></div></div></footer>`;
