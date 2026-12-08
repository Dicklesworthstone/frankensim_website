import { escape } from "./layout";

/** The tag on a figure: `data` draws recorded results, `repo` reads the repository, `example` is a worked example. */
export type Kind = "data" | "repo" | "example" | "live" | "run";
const KIND: Record<Kind, string> = { data: "Recorded results", repo: "From the repository", example: "Worked example", live: "Runs in your tab", run: "Run at build" };

/**
 * Where the numbers in a figure come from. Every figure names its sources, so that nothing on the page is a mock-up
 * of the engine or a number without a file behind it.
 */
export type Source = "receipt" | "levelc" | "fsim" | "readme" | "commit" | "registry" | "maturity" | "ledger" | "tree" | "cli" | "apps" | "projects" | "kitchen" | "engine" | "cards" | "code" | "ratchet";
const SOURCE: Record<Source, [string, string]> = {
  receipt: ["summary-receipt.json", "examples/assemblies/summary-receipt.json: the gallery's no-mock end-to-end run, retained in the repository"],
  levelc: ["receipts-v1.jsonl", "data/vv-corpus/level-c/receipts-v1.jsonl: comparisons with published experiments, one receipt each"],
  fsim: [".fsim files", "examples/assemblies/*.fsim, as committed"],
  readme: ["gallery README", "examples/assemblies/README.md: each assembly's oracle and its recorded result"],
  commit: ["commit message", "a FrankenSim commit message that records the run's result (named in the method)"],
  registry: ["assembly reference", "docs/ASSEMBLY_REFERENCE.md: the generated lowering-registry tables"],
  maturity: ["capability-maturity.json", "capability-maturity.json: every capability's public maturity level and its promotion events"],
  ledger: ["grade ledger", "data/instruments/grade-ledger.jsonl, the committed grades"],
  tree: ["source tree", "counted in the FrankenSim repository at the commit this page was built from"],
  cli: ["fs-cli", "crates/fs-cli: the stages `frankensim run` executes"],
  apps: ["apps/", "each app's own README, page source and engine manifest in the FrankenSim repository"],
  projects: ["their repositories", "the projects beside FrankenSim that build on it, each read at its commit at HEAD when this page was built"],
  kitchen: ["kitchen grades", "data/kitchens/grades/*/receipt.jsonl: one receipt per kitchen scenario, graded against a published lab test"],
  engine: ["fs-runtime-wasm", "crates/fs-runtime-wasm: FrankenSim's browser runtime, the module in your tab, built from this commit (/engine/BUILD.json), run when the page was built and again in your tab"],
  cards: ["material cards", "data/matdb/seed-v1: the cited material and interface cards, each with its source and validity"],
  code: ["source", "FrankenSim's Rust source at the commit this page was built from: the lines are named in the method"],
  ratchet: ["enumeration-ratchet.json", "enumeration-ratchet.json, read at every commit that changed it (git log), and the Components counted at each"],
};

/** An icon: a 24-unit line drawing in the text's colour. Its stroke is set by the `.i` rule in static/site.css. */
export const icon = (name: keyof typeof ICONS) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
export const ICONS = {
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  right: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  out: '<path d="M8 6h10v10M18 6 6 18"/>',
  menu: '<path d="M4 8h16M4 16h16"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  star: '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
  file: '<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7"/>',
  bolt: '<path d="m13 2-7 11h5l-1 9 8-12h-5.5z"/>',
  cube: '<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  crab: '<path d="M7 14c0-3 2.2-5 5-5s5 2 5 5-2.2 4-5 4-5-1-5-4z"/><path d="M5 9 3.5 6.5M5 9 7.5 7.5M19 9l1.5-2.5M19 9l-2.5-1.5M7 15l-3 1.5M17 15l3 1.5M8.5 17.5 7 20M15.5 17.5 17 20"/>',
  play: '<path d="M7.5 4.8v14.4L19 12z"/>',
  wave: '<path d="M3 12h2.5l2-6 3 12 3-14 3 16 2-8H21"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="m7 9 3 3-3 3M12.5 15H17"/>',
  flask: '<path d="M9 3h6M10 3v6l-5.5 9.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7.5 15h9"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  left: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/><path d="m8.8 12 2.3 2.3 4.4-4.6"/>',
  nodes: '<circle cx="12" cy="12" r="2.6"/><circle cx="4.5" cy="5.5" r="1.8"/><circle cx="19.5" cy="5.5" r="1.8"/><circle cx="4.5" cy="18.5" r="1.8"/><circle cx="19.5" cy="18.5" r="1.8"/><path d="m6 6.8 4 3.4M18 6.8l-4 3.4M6 17.2l4-3.4M18 17.2l-4-3.4"/>',
} as const;

/**
 * A heading with one phrase picked out: `Same seed, *same bits*.` sets it in the chapter's colour, and
 * `«a description»` in the serif italic. Both marks are explicit: an underscore is only an underscore
 * (`energy_residual_j` survives), and an asterisk opens a phrase only at the start of a word and closes one only at
 * its end, so `N*m` stays as written.
 */
export const title = (s: string) =>
  escape(s)
    .replace(/«(.+?)»/g, '<em class="serif">$1</em>')
    .replace(/(^|[\s(“"'‘—–-])\*(?=\S)(.+?)(?<=\S)\*(?=$|[\s.,;:!?)”"'’—–-])/g, '$1<em class="g">$2</em>');

/**
 * Powers of ten and the like, 10^−12, set as 10<sup>−12</sup> (the fonts carry no superscript digits past ³), with
 * hidden words so a screen reader does not read "1012".
 */
export const powers = (html: string) => html.replace(/(\d)\^([−-]?\d+)/g, '$1<span class="sr"> to the power </span><sup>$2</sup>');

/** Inline copy: `code`, **bold** and [links](url). The text is ours, and is escaped all the same. */
export const copy = (s: string) =>
  powers(escape(s))
    .replace(/`(.+?)`/g, "<code>$1</code>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[(.+?)\]\((.+?)\)/g, (_, text, to) => `<a class="txt" href="${to}">${text}</a>`);

export interface Chapter {
  id: string;
  number: string;
  label: string;
  short: string;
  colour: string;
  title: string;
  thesis: string;
  /** The opener's tiles, each with the number it stands on and the section it opens. */
  sections: [id: string, label: string, value: string, caption: string][];
  /** The opener's picture of the chapter's evidence, drawn from data when the page is built. */
  art?: string;
}

/**
 * A chapter's Share link: the chapter's own address (/<id>/, whose link preview is the chapter's card), on the right
 * of the opener's first line and taken out of the flow, so the opener is exactly as tall with it as without. Its icon
 * and word are drawn by static/site.css, which keeps the home page inside its size budget. A click opens the system's
 * share sheet, or copies the address and says so (src/client/home.ts); without a script it is a plain link.
 */
const shareLink = (c: Chapter) => `<a class="share" href="/${c.id}/" data-share aria-label="Share chapter ${c.number}"></a>`;

/**
 * A chapter's opener: its number, title and thesis, its picture (on the right from 1000 px, under the tiles below
 * that), and its tiles, each the number a section stands on. The chapter's number stands large behind the picture.
 * Nothing here animates: the opener is the same picture from its first paint.
 */
export const chapterOpen = (c: Chapter) => `
<div class="chapter" data-chapter="${c.id}" style="--chapter:${c.colour}">
<section class="opener" aria-labelledby="${c.id}-title"><div class="wrap" id="${c.id}"><div class="op-grid${c.art ? "" : " no-art"}">
<div class="op-copy"><p class="kick"><span class="joint on"></span><span class="num">${c.number}</span>${escape(c.label)}</p>${shareLink(c)}
<h2 class="d2" id="${c.id}-title">${title(c.title)}</h2><p class="lede">${copy(c.thesis)}</p></div>
${c.art ? `<div class="op-side" data-num="${c.number}">${c.art}</div>` : ""}
<ul class="opener-facts n${c.sections.length}">${c.sections
  .map(([id, label, value, caption]) => {
    const inner = `<span class="of-name">${escape(label)}${id ? icon("down") : ""}</span><b>${powers(escape(value))}</b><span class="of-cap">${copy(caption)}</span>`;
    return `<li>${id ? `<a class="of" href="#${id}">${inner}</a>` : `<div class="of">${inner}</div>`}</li>`;
  })
  .join("")}</ul></div></div></section>`;
export const chapterClose = "</div>";

export function section(o: {
  id: string;
  eyebrow: string;
  title: string;
  kicker?: string;
  /** A link into the repository or another page: what it says, and where it goes. */
  more?: [text: string, href: string];
  body: string;
  layout?: "wide" | "split";
  /**
   * Addresses an earlier version of the page gave this content (/#grades, /#bench …), kept so that old links still
   * land here: each is an empty marker at the section's top, scrolled to like the section itself.
   */
  alias?: string[];
}) {
  // The joint is an empty span drawn by CSS: nothing in it for a screen reader, so it needs no aria-hidden (the page's
  // size budget counts every repeated attribute).
  const head = `<p class="kick small"><span class="joint on"></span>${escape(o.eyebrow)}</p><h3 class="d3" id="${o.id}-title">${title(o.title)}</h3>`;
  const more = o.more ? `<a class="more" href="${o.more[1]}">${escape(o.more[0])}${icon("right")}</a>` : "";
  const kicker = o.kicker ? `<p class="kicker">${copy(o.kicker)}</p>` : "";
  const alias = (o.alias ?? []).map((a) => `<span class="alias" id="${a}" aria-hidden="true"></span>`).join("");
  return o.layout === "split"
    ? `<section class="sec split" id="${o.id}" aria-labelledby="${o.id}-title">${alias}<div class="wrap split-grid"><div class="sec-head">${head}${kicker}${more}</div><div class="sec-body">${o.body}</div></div></section>`
    : `<section class="sec" id="${o.id}" aria-labelledby="${o.id}-title">${alias}<div class="wrap"><div class="sec-head wide"><div>${head}${kicker}</div>${more}</div><div class="sec-body">${o.body}</div></div></section>`;
}

/**
 * A row of tabs over one figure's views, written as the standard tabs pattern: each `[role=tab]` names the panel it
 * controls, and each panel (`tabPanel`) names the tab that labels it. The first tab is selected in the markup.
 * Without JavaScript the buttons would do nothing, so `html:not(.js)` hides the row (home.css): a figure whose views
 * are stacked (`stack`) then shows every view one under another; one whose tabs only recolour a drawing keeps the
 * drawing, which already holds every value.
 */
export function tabList(o: { id: string; label: string; tabs: [view: string, html: string][]; panel?: (view: string) => string; className?: string }) {
  return `<div class="tabs${o.className ? ` ${o.className}` : ""}" role="tablist" aria-label="${escape(o.label)}">${o.tabs
    .map(
      ([view, html], i) =>
        `<button type="button" role="tab" id="${o.id}-tab-${view}" aria-selected="${i === 0}" aria-controls="${o.panel ? o.panel(view) : `${o.id}-panel-${view}`}"${i ? ' tabindex="-1"' : ""} data-view="${view}">${html}</button>`,
    )
    .join("")}</div>`;
}
/**
 * A tab panel's attributes: its id, its role and the tab that labels it (`tabList` with the same id). A panel with
 * nothing focusable inside takes the focus itself, as the pattern asks.
 */
export const tabPanel = (id: string, view: string, labelledBy = view, focusable = true) =>
  `id="${id}-panel-${view}" role="tabpanel" aria-labelledby="${id}-tab-${labelledBy}"${focusable ? ' tabindex="0"' : ""}`;

const SHORT: Record<Kind, string> = { data: "Recorded", repo: "Repository", example: "Example", live: "Live", run: "Run at build" };
/**
 * The figure's tags as one chip, which a phone shows in place of the separate ones. It carries no tooltip: a phone
 * shows none, and each source is named in the figure's "How we measured".
 */
function oneTag(kind: Kind | undefined, source: Source[]) {
  if (!kind && !source.length) return "";
  const text = [kind ? SHORT[kind] : "", source.map((s) => SOURCE[s][0]).join(" · ")].filter(Boolean).join(" · ");
  return `<span class="tag-one">${escape(text)}</span>`;
}

/** Words in a line of copy, as a reader counts them. */
const wordCount = (s: string) => s.replace(/<[^>]*>|[`*]/g, " ").split(/\s+/).filter(Boolean).length;

/**
 * A figure, result first. Its header states what the figure shows, worked out from the data (the starred parts in
 * the chapter's colour), with a hint of what to look for, and where its numbers come from. Its foot is a caption of
 * at most 12 words, the method as short chips, and the whole method in a "How we measured" disclosure that starts
 * closed: the figure's height is final with it closed, and it opens only on a reader's click.
 */
export function figure(o: {
  name: string;
  result: string;
  hint: string;
  kind?: Kind;
  source?: Source[];
  caption?: string;
  chips?: string[];
  how?: string;
  body: string;
  className?: string;
  /** Mounts the figure's script (src/figures/<name>.ts) when it comes near. */
  live?: boolean;
  /** The figure runs FrankenSim's engine in the reader's tab: coming within 1.5 screens starts it (client/home.ts). */
  engine?: boolean;
}) {
  if (o.caption && wordCount(o.caption) > 12) throw Error(`The ${o.name} figure's caption has ${wordCount(o.caption)} words; a caption has at most 12`);
  const sources = (o.source ?? []).map((s) => `<span class="src" title="${escape(SOURCE[s][1])}"><i></i>${escape(SOURCE[s][0])}</span>`).join("");
  const chips = o.chips?.length ? `<ul class="fig-chips" aria-label="Method">${o.chips.map((c) => `<li>${powers(escape(c))}</li>`).join("")}</ul>` : "";
  const how = o.how ? `<details class="fig-how"><summary>How we measured</summary><p class="fig-how-body">${copy(o.how)}</p></details>` : "";
  const foot = o.caption || chips || how ? `\n<figcaption class="fig-foot">${o.caption ? `<p class="cap">${copy(o.caption)}</p>` : ""}${chips}${how}</figcaption>` : "";
  return `<figure class="fig ${o.className ?? ""}" id="fig-${o.name}"${o.live ? ` data-fig="${o.name}"` : ""}${o.engine ? " data-engine" : ""}>
<header class="fig-head"><div class="fig-lead"><p class="result">${powers(title(o.result)).replace(/`(.+?)`/g, "<code>$1</code>")}</p><p class="hint">${escape(o.hint)}</p></div><div class="fig-tags">${sources}${o.kind ? `<span class="tagged ${o.kind}">${KIND[o.kind]}</span>` : ""}${oneTag(o.kind, o.source ?? [])}</div></header>
<div class="fig-body">${o.body}</div>${foot}</figure>`;
}

/** Embeds data for a figure's script in its markup, so the figure needs no second request. */
export const embed = (name: string, data: unknown) =>
  `<script type="application/json" data-embed="${name}">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script>`;

/**
 * Data a figure's script needs only once the reader points at it (each readout's other rows): kept out of the page,
 * in one content-hashed file the build writes beside it (`/assets/figdata.<hash>.json`, named in the page's
 * `fs-figdata` meta tag) and fetched once, when the first such figure mounts. The figure's first view is in the page
 * all the same, so nothing waits on the file.
 */
const SHARED = new Map<string, unknown>();
export const share = (name: string, data: unknown) => {
  if (SHARED.has(name)) throw Error(`Two figures share data under the name ${name}`);
  SHARED.set(name, data);
  return "";
};
export const sharedData = () => JSON.stringify(Object.fromEntries(SHARED));

export const grouped = (n: number) => n.toLocaleString("en-US");
/** A percentage with the given decimals: 0.0981 → "9.81%". */
export const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`;
