/**
 * The share cards: one for the home page, one for each chapter's own address (/physics/ … /rust/), one for each docs
 * page, the docs index and search. Each is drawn here as HTML and SVG from the same data the page reads, with its
 * headline, numbers and sub-line taken from the page's own words (the chapters' titles, theses and opener tiles), and
 * photographed by src/stills.ts in Chrome at twice the size, then halved into media/share/<id>.jpg (1200 × 630, for
 * Open Graph) and media/share/<id>-wide.jpg (1200 × 600, for Twitter). The build links every page to its two cards
 * with a content hash (`shareFor`), and src/check.ts warns when a card's drawing has changed since it was photographed.
 *
 * Every card carries the mark, a headline of a few words, one dominant number or drawing, a short sub-line and the
 * address it shares; its alt text says what it shows, numbers included. No card uses another site's picture.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { hash } from "./assets";
import { slotGroup } from "./chapters/kernel";
import { spell } from "./chapters/physics";
import { catalogue, contractVersion, crates, crateTests, fins, layerInfo, LEVEL_NAMES, pageGrades, parity, shownCapabilities, worstResidual } from "./data";
import { docPages } from "./docs";
import { highlight } from "./fsim";
import { COUPLED_LIST, wheelSvg } from "./hero";
import { chapters } from "./home";
import { escape, markSvg } from "./layout";
import { watch } from "./live";
import { brake, brakeComponents, componentTotals, corpus, coupledDomains, devices, domains, domainsOnKernel, domainsWithCode, GDOMS, GWORDS, pairs, portKinds, possiblePairs, type G } from "./physics";
import { TAKE_COLOUR } from "./chapters/world";
import { projects, TAKES, type Wiring } from "./world";

const root = resolve(import.meta.dir, "..");
export const SHARE_DIR = join(root, "media/share");
export const W = 1200;
/** The Open Graph card and its Twitter twin. */
export const HEIGHTS = { og: 630, wide: 600 } as const;

export interface Card {
  /** The file name in media/share/ (and `<id>-wide`). */
  id: string;
  /** The pages that share this card. */
  pages: string[];
  html: (h: number) => string;
  alt: string;
}

/* ---------- Words, from the page ---------- */
const plain = (s: string) => s.replace(/[*«»`]/g, "");
/** A heading's marked phrase (`*…*` or `«…»`) set in the card's colour. */
const marked = (s: string) =>
  escape(s)
    .replace(/«(.+?)»/g, '<em class="serif">$1</em>')
    .replace(/\*(.+?)\*/g, "<em>$1</em>");
const sentences = (s: string) => plain(s).split(/(?<=[.!?])\s+(?=[A-Z0-9])/).map((x) => x.trim());
const grouped = (n: number) => n.toLocaleString("en-US");
/** "a, b and c". */
const listed = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
/** 10^−12 as 10<sup>−12</sup>, with a true minus. */
const sup = (s: string) => escape(s).replace(/\^([−-]?\d+)/g, (_, e: string) => `<sup>${e.replace("-", "−")}</sup>`);
/** "1 → 115": an arrow drawn, not a glyph the web fonts lack. */
const ARROW = '<svg class="arw" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
const arrows = (html: string) => html.replaceAll("→", ARROW);
const CHECK = '<svg class="ck" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';

const chapter = (id: string) => {
  const c = chapters.find((x) => x.id === id);
  if (!c) throw Error(`src/cards.ts draws a card for chapter ${id}, which the home page no longer has`);
  return c;
};
/** A chapter's opener tile, by its label: the number a section stands on, as the page shows it. */
const tile = (id: string, label: string) => {
  const t = chapter(id).sections.find((s) => s[1] === label);
  if (!t) throw Error(`Chapter ${id} has no opener tile "${label}"; src/cards.ts shows it on the chapter's card`);
  return { label: t[1], value: t[2], caption: plain(t[3]) };
};
/** The sentence of a chapter's thesis that starts with these words, up to `until` if given. */
const thesis = (id: string, start: string, until?: string) => {
  const s = sentences(chapter(id).thesis).find((x) => x.startsWith(start));
  if (!s) throw Error(`Chapter ${id}'s thesis has no sentence starting "${start}"; src/cards.ts quotes it`);
  if (!until) return s;
  if (!s.includes(until)) throw Error(`Chapter ${id}'s thesis no longer reads "${until}"; src/cards.ts cuts its sentence there`);
  return `${s.slice(0, s.indexOf(until))}.`;
};
/** A section's title as a chapter file writes it, so a card's headline is the page's. */
const sectionTitle = (file: string, re: RegExp) => {
  const m = re.exec(readFileSync(join(root, "src/chapters", file), "utf8"));
  if (!m) throw Error(`src/chapters/${file} no longer has the section title the card quotes (${re})`);
  return m[1]!;
};

/* ---------- The look ---------- */
const CHAPTER_LINE = `linear-gradient(90deg,${chapters.map((c, i) => `${c.colour} ${((i / (chapters.length - 1)) * 100).toFixed(1)}%`).join(",")})`;
/** The card's styles; `{{base}}` is the address the fonts come from (the build being photographed). */
export const CSS = `@font-face{font-family:Inter;src:url({{base}}/fonts/inter-latin.woff2) format("woff2");font-weight:100 900}
@font-face{font-family:Inter;src:url({{base}}/fonts/inter-greek.woff2) format("woff2");font-weight:100 900;unicode-range:U+0370-03FF}
@font-face{font-family:Mono;src:url({{base}}/fonts/mono-latin.woff2) format("woff2");font-weight:100 800}
@font-face{font-family:Mono;src:url({{base}}/fonts/mono-greek.woff2) format("woff2");font-weight:100 800;unicode-range:U+0370-03FF}
@font-face{font-family:Fraunces;src:url({{base}}/fonts/serif-italic.woff2) format("woff2");font-weight:600;font-style:italic}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1200px;overflow:hidden;background:#04090d}
body{color:#f2f8fa;font-family:Inter,sans-serif;font-optical-sizing:auto;-webkit-font-smoothing:antialiased}
.card{position:relative;width:1200px;height:var(--h);overflow:hidden;isolation:isolate;
 background:radial-gradient(760px 520px at 84% 34%,color-mix(in srgb,var(--c) 16%,transparent),transparent 70%),radial-gradient(620px 460px at 4% 100%,color-mix(in srgb,var(--c) 9%,transparent),transparent 70%),radial-gradient(520px 360px at 0% 0%,rgb(34 211 238/.07),transparent 70%),#04090d}
.grid{position:absolute;inset:0;z-index:-1;background:linear-gradient(rgb(150 225 240/.05) 1px,transparent 1px) 0 0/48px 48px,linear-gradient(90deg,rgb(150 225 240/.05) 1px,transparent 1px) 0 0/48px 48px;-webkit-mask:radial-gradient(900px 620px at 72% 42%,#000,transparent 78%)}
.brand{position:absolute;left:60px;top:44px;display:flex;align-items:center;gap:14px;font-size:30px;font-weight:800;letter-spacing:-.035em;z-index:5}
.brand .mark{width:46px;height:46px;filter:drop-shadow(0 6px 18px rgb(34 211 238/.35))}
.badge{position:absolute;right:56px;top:46px;z-index:5;font:500 20px/1 Mono;letter-spacing:-.01em;color:rgb(255 255 255/.9);padding:11px 16px;border:1px solid rgb(255 255 255/.16);border-radius:13px;background:rgb(4 9 13/.82)}
.badge b{font-weight:500;color:var(--c)}
.bar{position:absolute;inset:auto 0 0;height:7px;background:${CHAPTER_LINE};z-index:6}
.eyebrow{display:flex;align-items:center;gap:14px;font:600 18px/1.2 Mono;letter-spacing:.14em;text-transform:uppercase;color:var(--c)}
.eyebrow .jt{flex:none;width:12px;height:12px;border:2px solid var(--c);border-radius:3px;transform:rotate(45deg);position:relative}
.eyebrow .jt::after{content:"";position:absolute;inset:2px;background:var(--c);border-radius:1px}
.eyebrow span{color:#b6cbd3}
h1{font-weight:800;letter-spacing:-.048em;line-height:.98;text-wrap:balance;padding-bottom:.06em}
h1 em{font-style:normal;background:linear-gradient(100deg,color-mix(in srgb,var(--c) 45%,#fff),var(--c) 65%);-webkit-background-clip:text;color:transparent;padding-right:.05em;margin-right:-.05em}
h1 em.serif{font-family:Fraunces,serif;font-style:italic;font-weight:600;letter-spacing:-.025em}
.sub{margin-top:20px;font-size:25px;line-height:1.36;font-weight:450;letter-spacing:-.012em;color:#b9cdd5;text-wrap:pretty;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.copy{position:absolute;left:60px;width:572px;display:flex;flex-direction:column;z-index:3}
.copy>*{flex:none}
.copy h1{margin-top:22px}
.stat{position:absolute;left:60px;width:572px;display:flex;align-items:flex-end;gap:22px;z-index:3}
.stat.stack{flex-direction:column;align-items:flex-start;gap:12px}
.stat b{flex:none;display:block;font-weight:800;letter-spacing:-.05em;line-height:.86;color:var(--c);white-space:nowrap}
.stat b sup{font-size:.5em;letter-spacing:-.02em;vertical-align:.85em;line-height:0}
.stat b small{font-size:.44em;letter-spacing:-.02em;margin-left:.26em;color:color-mix(in srgb,var(--c) 70%,#fff)}
.stat p{flex:1 1 auto;display:flex;flex-direction:column;gap:5px;padding-bottom:2px;min-width:0}
.stat.stack p{padding:0}
.stat p strong{font-size:21px;font-weight:700;letter-spacing:-.015em;color:#f2f8fa;line-height:1.15}
.stat p span{font-size:18px;line-height:1.3;color:#9fb4bd;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.stat .arw{width:.9em;height:.9em;vertical-align:-.12em;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.stat .quote{font:italic 600 42px/1.08 Fraunces,serif;letter-spacing:-.02em;color:color-mix(in srgb,var(--c) 55%,#fff)}
.panel{position:absolute;right:56px;width:500px;z-index:2;padding:16px 18px 18px;border-radius:24px;border:1px solid color-mix(in srgb,var(--c) 30%,rgb(150 225 240/.12));background:linear-gradient(180deg,color-mix(in srgb,var(--c) 8%,transparent),transparent 55%),rgb(5 12 17/.96);box-shadow:0 40px 100px -40px color-mix(in srgb,var(--c) 50%,transparent),0 30px 60px -30px rgb(0 0 0/.8);display:flex;flex-direction:column}
.ph{display:flex;justify-content:space-between;gap:12px;font:600 13px/1.2 Mono;letter-spacing:.13em;text-transform:uppercase;color:var(--c);padding:2px 2px 12px;white-space:nowrap}
.ph span{color:#6f8790;letter-spacing:.08em}
.pv{flex:1;min-height:0;position:relative;border-radius:16px;border:1px solid rgb(150 225 240/.08);background:rgb(2 7 10/.7);overflow:hidden}
.pv>svg{position:absolute;inset:0;width:100%;height:100%}
.mono{font-family:Mono,monospace}
svg text{font-family:Inter,sans-serif}
svg .m{font-family:Mono,monospace}`;

/** Where the copy, the number and the picture sit at each height (the copy's foot is set by the number's top). */
const box = (h: number) => (h === HEIGHTS.og ? { copyTop: 124, statBottom: 54, panelTop: 112, panelBottom: 54 } : { copyTop: 116, statBottom: 46, panelTop: 104, panelBottom: 46 });

interface Look {
  colour: string;
  badge: string;
}
const frame = (l: Look, h: number, inner: string) => {
  const [site, ...rest] = l.badge.split("/");
  return `<div class="card" style="--c:${l.colour};--h:${h}px"><i class="grid"></i><div class="brand">${markSvg("mk")}<span>FrankenSim</span></div><span class="badge">${escape(site!)}${rest.length ? `<b>/${escape(rest.join("/"))}</b>` : ""}</span>${inner}<i class="bar"></i></div>`;
};

interface Page extends Look {
  eyebrow: [string, string];
  title: string;
  sub: string;
  /** The dominant number: its value (a trailing unit set smaller), what it counts, and a line about it. */
  stat?: { value: string; unit?: string; label: string; caption: string; mono?: boolean };
  /** In place of a number: a line set large. */
  quote?: string;
  panel: { label: string; source: string; body: (h: number) => string };
}
/** A chapter or docs page: the copy on the left, its number under it, its picture on the right. */
const pageCard = (p: Page) => (h: number) => {
  const b = box(h);
  const stat = p.stat
    ? `<div class="stat" data-stat style="bottom:${b.statBottom}px"><b data-fit-stat style="font-size:96px${p.stat.mono ? ";font-family:Mono;letter-spacing:-.045em;font-weight:700" : ""}">${sup(p.stat.value)}${p.stat.unit ? `<small>${escape(p.stat.unit)}</small>` : ""}</b><p><strong>${escape(p.stat.label)}</strong><span>${arrows(sup(p.stat.caption))}</span></p></div>`
    : p.quote
      ? `<div class="stat" data-stat style="bottom:${b.statBottom}px"><p class="quote">${escape(p.quote)}</p></div>`
      : "";
  return frame(
    p,
    h,
    `<div class="copy" data-fit-box style="top:${b.copyTop}px;bottom:${b.statBottom + 170}px"><p class="eyebrow"><i class="jt"></i>${escape(p.eyebrow[0])}<span>${escape(p.eyebrow[1])}</span></p><h1 data-fit>${marked(p.title)}</h1><p class="sub">${arrows(sup(p.sub))}</p></div>${stat}<div class="panel" style="top:${b.panelTop}px;bottom:${b.panelBottom}px"><p class="ph">${escape(p.panel.label)}<span>${escape(p.panel.source)}</span></p><div class="pv">${p.panel.body(h)}</div></div>`,
  );
};

/* =====================================================================================================================
 * The pictures, each drawn from the page's data
 * ===================================================================================================================*/
const f1 = (x: number) => +x.toFixed(1);
/** A line of a description, cut at a word boundary to fit, marked as cut. */
const clip = (l: string, max: number) => {
  if (l.length <= max) return l;
  const at = l.lastIndexOf(" ", max - 2);
  return `${l.slice(0, at > max * 0.6 ? at : max - 2).trimEnd()} …`;
};

/** 01: the eleven domains as tiles, most Components first; the standalone solvers outlined. */
const domainTiles = () => {
  const order = [...domains].sort((a, b) => b.components - a.components || b.primary.length - a.primary.length);
  const cells = order
    .map((d) =>
      d.components
        ? `<li style="--d:${d.colour}"><i></i><b>${d.components}</b><span>${escape(d.short)}</span></li>`
        : `<li class="sa" style="--d:${d.colour}"><i></i><b>${d.primary.length}<small>crate${d.primary.length === 1 ? "" : "s"}</small></b><span>${escape(d.short)}</span></li>`,
    )
    .join("");
  const kernel = componentTotals.physics - componentTotals.inDomains;
  return `<style>.dt{position:absolute;inset:12px;display:grid;grid-template-columns:repeat(3,1fr);grid-auto-rows:1fr;gap:9px;list-style:none}
.dt li{position:relative;border-radius:12px;padding:10px 14px 10px 16px;background:linear-gradient(180deg,color-mix(in srgb,var(--d) 16%,transparent),transparent 80%),rgb(255 255 255/.025);border:1px solid color-mix(in srgb,var(--d) 34%,transparent);display:flex;flex-direction:column;justify-content:space-between;overflow:hidden}
.dt li i{position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--d)}
.dt b{font-size:36px;font-weight:800;letter-spacing:-.04em;line-height:1;color:var(--d)}
.dt b small{font-size:14px;font-weight:600;letter-spacing:0;color:#9fb4bd;margin-left:6px}
.dt span{font-size:17px;font-weight:650;letter-spacing:-.01em;color:#e8f2f5;white-space:nowrap}
.dt li.sa{background:transparent;border-style:dashed}.dt li.sa b{font-size:28px}
.dt li.k{--d:#e2e8f0;background:rgb(255 255 255/.06)}.dt li.k span{font-size:15px}</style><ul class="dt">${cells}<li class="k"><i></i><b>${kernel}</b><span>kernel elements</span></li></ul>`;
};

/** 02: the brake: one part and one card, read by three physics, each a Component. */
const brakeFan = () => {
  const mm = (m: number) => f1(m * 1000);
  const run = brake.runs[0]!;
  const comp = [
    { name: "Mass", value: `${brake.mass.toFixed(3)} kg`, colour: GWORDS.M.colour, says: "mechanics" },
    { name: "HeatCapacity", value: `${brake.capacity.toFixed(1)} J/K`, colour: GWORDS.T.colour, says: "heat" },
    { name: "EddyCurrentBrake", value: "F = G·σ(T)·v", colour: GWORDS.EM.colour, says: "electromagnetics" },
  ];
  for (const c of comp) if (!brakeComponents.includes(c.name)) throw Error(`The brake no longer lowers to ${c.name}; its card says it does`);
  const ys = [22, 134, 246];
  const right = comp
    .map(
      (c, i) =>
        `<rect x="258" y="${ys[i]}" width="200" height="90" rx="13" fill="${c.colour}" fill-opacity=".1" stroke="${c.colour}" stroke-opacity=".7"/><text x="275" y="${ys[i]! + 33}" class="m" font-size="18" font-weight="700" fill="${c.colour}">${c.name}</text><text x="275" y="${ys[i]! + 64}" class="m" font-size="16.5" fill="#cfe0e6">${escape(c.value)}</text>`,
    )
    .join("");
  const leftBoxes = [
    { y: 58, t: "One part", l: `box ${mm(brake.box[0])} × ${mm(brake.box[1])} × ${mm(brake.box[2])} mm` },
    { y: 200, t: "Nickel 200 card", l: `${grouped(brake.card.rho.value)} kg/m³ · σ(T)` },
  ];
  const left = leftBoxes
    .map((b) => `<rect x="8" y="${b.y}" width="196" height="100" rx="13" fill="#ffffff" fill-opacity=".045" stroke="#ffffff" stroke-opacity=".24"/><text x="25" y="${b.y + 41}" font-size="20" font-weight="700" fill="#f2f8fa">${escape(b.t)}</text><text x="25" y="${b.y + 70}" class="m" font-size="14.5" fill="#9fb4bd">${escape(b.l)}</text>`)
    .join("");
  const wire = (y1: number, y2: number, c: string) => `<path d="M204 ${y1}C231 ${y1} 231 ${y2} 258 ${y2}" fill="none" stroke="${c}" stroke-width="2.2" stroke-opacity=".8"/>`;
  const wires = [wire(94, 67, comp[0]!.colour), wire(108, 179, comp[1]!.colour), wire(122, 291, comp[2]!.colour), wire(236, 67, comp[0]!.colour), wire(250, 179, comp[1]!.colour), wire(264, 291, comp[2]!.colour)].join("");
  return `<svg viewBox="0 0 466 358" preserveAspectRatio="xMidYMid meet" style="position:absolute;inset:10px 8px 74px;width:calc(100% - 16px);height:calc(100% - 84px)">${wires}${left}${right}</svg><p class="mono" style="position:absolute;left:14px;right:14px;bottom:14px;display:flex;align-items:center;gap:12px;font-size:17px;color:#e2eef2;padding:12px 16px;border-radius:12px;background:rgb(52 211 153/.09);border:1px solid rgb(52 211 153/.34);white-space:nowrap"><span style="color:#34d399;font-weight:700;letter-spacing:.1em;font-size:14px">RUN</span>${brake.v0} ${ARROW.replace('class="arw"', 'style="width:17px;height:17px;fill:none;stroke:#34d399;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round"')} ${run.end.toFixed(2)} m/s in ${f1(brake.horizon * 1000)} ms<span style="color:#7d939c">·</span>+${run.rise.toFixed(2)} K</p>`;
};

/** 03: the seven power kinds, each an effort times a flow that makes watts. */
const portsTable = () => {
  const colours = ["#60a5fa", "#2dd4bf", "#fb923c", "#a78bfa", "#facc15", "#f472b6", "#4ade80"];
  return `<style>.pk{position:absolute;inset:10px 16px;display:grid;grid-auto-rows:1fr;list-style:none}
.pk li{display:grid;grid-template-columns:22px 150px 1fr auto;align-items:center;border-bottom:1px solid rgb(150 225 240/.08)}
.pk li:last-child{border:0}.pk i{width:10px;height:10px;border-radius:3px;background:var(--d)}
.pk b{font-size:20px;font-weight:700;letter-spacing:-.015em}.pk span{font:500 19px Mono;color:#cfe0e6;white-space:nowrap}.pk span em{font-style:normal;color:#6f8790;margin:0 .35em}
.pk u{text-decoration:none;display:flex;align-items:center;gap:6px;font:700 18px Mono;color:#a5b4fc}.pk .ck{width:18px;height:18px;fill:none;stroke:#4ade80;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}</style><ul class="pk">${portKinds
    .map((k, i) => `<li style="--d:${colours[i % colours.length]}"><i></i><b>${escape(k.domain)}</b><span>${escape(k.effortUnit)}<em>×</em>${escape(k.flowUnit)}</span><u>= W${CHECK}</u></li>`)
    .join("")}</ul>`;
};

/** 04: the watch's description, as committed, with the beat it computes. */
const watchCode = (h: number) => {
  const lines = watch.fsim.split("\n");
  const from = (re: RegExp, n: number) => {
    const i = lines.findIndex((l) => re.test(l));
    if (i < 0) throw Error(`The watch's description no longer has a line matching ${re}; src/cards.ts quotes it`);
    return lines.slice(i, i + n);
  };
  const pick = [...from(/^\s*\(part "balance"/, h === HEIGHTS.og ? 4 : 3), ...from(/^\s*\(part "hairspring"/, 2), ...from(/^\s*\(interface "escapement"/, 2), ...from(/^\s*\(source "mainspring"/, 2)].map((l) => clip(l.replace(/^ {2}/, ""), 46));
  const beat = tile("computed", "Watch beat");
  return `<style>.wc{position:absolute;inset:0 0 88px;padding:14px 16px;font:500 15.5px/1.62 Mono;color:#cfe0e6;white-space:pre;overflow:hidden}
.wc .ln{display:block}.wc .t-c{color:#5b717a}.wc .t-s{color:#86efac}.wc .t-k{color:#c4b5fd}.wc .t-p{color:#64808a}.wc .t-n{color:#fbbf24}.wc .t-h{color:#f0abfc;font-weight:700}
.wr{position:absolute;left:12px;right:12px;bottom:12px;height:66px;display:flex;align-items:center;gap:16px;padding:0 18px;border-radius:12px;background:rgb(192 132 252/.1);border:1px solid rgb(192 132 252/.4)}
.wr em{font:700 13px Mono;letter-spacing:.12em;color:#c084fc;font-style:normal}.wr b{font-size:32px;font-weight:800;letter-spacing:-.03em;white-space:nowrap}.wr span{font-size:16px;color:#a9bec7;line-height:1.25}</style><div class="wc">${highlight(pick.join("\n"))}</div><div class="wr"><em>COMPUTED</em><b>${escape(beat.value)}</b><span>its beat, in no line of the file</span></div>`;
};

/** 05: the domain pairs the gallery couples in one System, as a triangle of counts. */
const couplingMatrix = () => {
  const rows = GDOMS.slice(0, -1);
  const cols = GDOMS.slice(1);
  const count = (a: G, b: G) => pairs.find((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a))?.devices.length ?? 0;
  const most = Math.max(...pairs.map((p) => p.devices.length));
  // The cells share the drawing's width and height between however many domains there are (at most 46 units each).
  const x0 = 132;
  const y0 = 88;
  const step = Math.min(51, (488 - x0) / cols.length, (446 - y0) / rows.length);
  const gap = Math.max(3, step * 0.1);
  const cell = step - gap;
  const r8 = f1(Math.min(8, cell / 5));
  /** A row's name, short where the full one would run into the cells ("Contact" for "Contact & friction"). */
  const rowName = (g: G) => (GWORDS[g].name.length > 10 ? GWORDS[g].short : GWORDS[g].name);
  let out = "";
  rows.forEach((r, i) => {
    const y = y0 + i * step;
    out += `<circle cx="14" cy="${f1(y + cell / 2)}" r="5" fill="${GWORDS[r].colour}"/><text x="26" y="${f1(y + cell / 2 + 6)}" font-size="16" font-weight="600" fill="#dbe8ec">${escape(rowName(r))}</text>`;
    cols.forEach((c, j) => {
      if (GDOMS.indexOf(c) <= GDOMS.indexOf(r)) return;
      const x = x0 + j * step;
      const n = count(r, c);
      out += n
        ? `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(cell)}" height="${f1(cell)}" rx="${r8}" fill="#f472b6" fill-opacity="${f1(0.22 + 0.68 * (n / most))}" stroke="#f9a8d4" stroke-opacity=".5"/><text x="${f1(x + cell / 2)}" y="${f1(y + cell / 2 + 6.5)}" text-anchor="middle" font-size="${cell < 40 ? 17 : 19}" font-weight="800" fill="#fff">${n}</text>`
        : `<rect x="${f1(x + 0.5)}" y="${f1(y + 0.5)}" width="${f1(cell - 1)}" height="${f1(cell - 1)}" rx="${r8}" fill="none" stroke="#ffffff" stroke-opacity=".1" stroke-dasharray="3 4"/>`;
    });
  });
  cols.forEach((c, j) => {
    const x = x0 + j * step + cell / 2;
    out += `<text transform="translate(${f1(x + 4)} ${y0 - 10}) rotate(-52)" font-size="15" font-weight="600" fill="${GWORDS[c].colour}">${escape(GWORDS[c].short)}</text>`;
  });
  return `<svg viewBox="0 0 494 450" preserveAspectRatio="xMidYMid meet" style="padding:8px">${out}</svg>`;
};

/** 06: the fin experiment: measured Nusselt numbers with their envelope, and FrankenSim's, at four flow rates. */
const finsChart = () => {
  const pts = fins.points;
  const X = (re: number) => 74 + ((re - 700) / (2120 - 700)) * 388;
  const lo = 3;
  const hi = 7.2;
  const Y = (nu: number) => 370 - ((nu - lo) / (hi - lo)) * 330;
  // The axes are fixed to this experiment's range: a point off them stops the build rather than leaving the chart.
  if (!pts.every((p) => p.re > 700 && p.re < 2120 && [p.computed, p.measured * (1 + p.envelope), p.measured * (1 - p.envelope)].every((v) => v > lo && v < hi))) throw Error("A fin point lies outside the validated card's axes (src/cards.ts finsChart)");
  const worst = pts.reduce((a, b) => (b.err > a.err ? b : a));
  let out = "";
  for (let v = 3; v <= 7; v++) out += `<line x1="58" x2="470" y1="${f1(Y(v))}" y2="${f1(Y(v))}" stroke="#ffffff" stroke-opacity=".06"/><text x="44" y="${f1(Y(v) + 5)}" text-anchor="end" class="m" font-size="14" fill="#6f8790">${v}</text>`;
  out += `<text x="44" y="22" text-anchor="end" class="m" font-size="14" fill="#9fb4bd">Nu</text>`;
  out += `<path d="${pts.map((p, i) => `${i ? "L" : "M"}${f1(X(p.re))} ${f1(Y(p.computed))}`).join("")}" fill="none" stroke="#fbbf24" stroke-width="2" stroke-dasharray="4 5" stroke-opacity=".8"/>`;
  for (const p of pts) {
    const x = X(p.re);
    const top = Y(p.measured * (1 + p.envelope));
    const bot = Y(p.measured * (1 - p.envelope));
    const on = p === worst;
    out += `<rect x="${f1(x - 15)}" y="${f1(top)}" width="30" height="${f1(bot - top)}" rx="9" fill="${on ? "#fbbf24" : "#ffffff"}" fill-opacity="${on ? 0.16 : 0.07}" stroke="${on ? "#fbbf24" : "#ffffff"}" stroke-opacity="${on ? 0.8 : 0.25}" stroke-width="1.5"/>`;
    out += `<line x1="${f1(x - 21)}" x2="${f1(x + 21)}" y1="${f1(Y(p.measured))}" y2="${f1(Y(p.measured))}" stroke="#ffffff" stroke-width="3"/>`;
    out += `<circle cx="${f1(x)}" cy="${f1(Y(p.computed))}" r="9" fill="#fbbf24" stroke="#04090d" stroke-width="2"/>`;
    out += `<text x="${f1(x + 16)}" y="${f1(Y(p.computed) - 12)}" class="m" font-size="16" font-weight="${on ? 700 : 500}" fill="${on ? "#fde68a" : "#cfe0e6"}">${(p.err * 100).toFixed(1)}%</text>`;
    out += `<text x="${f1(x)}" y="398" text-anchor="middle" class="m" font-size="14" fill="#9fb4bd">${grouped(p.re)}</text>`;
  }
  out += `<text x="470" y="398" text-anchor="end" class="m" font-size="14" fill="#6f8790">Re</text>`;
  const key = `<circle cx="72" cy="18" r="6" fill="#fbbf24"/><text x="84" y="23" font-size="14" fill="#cfe0e6">FrankenSim</text><line x1="178" x2="198" y1="18" y2="18" stroke="#fff" stroke-width="3"/><text x="206" y="23" font-size="14" fill="#cfe0e6">measured, with its envelope</text>`;
  return `<svg viewBox="0 0 484 410" preserveAspectRatio="xMidYMid meet" style="padding:10px 8px 6px">${key}${out}</svg>`;
};

/** 07: the bits the WebAssembly runtime's tests hold to native Rust's, as cells. */
const bitRows = () => {
  const f64 = (hex: string) => {
    const v = new DataView(new ArrayBuffer(8));
    v.setBigUint64(0, BigInt(hex));
    return v.getFloat64(0);
  };
  const f32 = (hex: string) => {
    const v = new DataView(new ArrayBuffer(4));
    v.setUint32(0, Number(hex));
    return v.getFloat32(0);
  };
  const p = parity.oscillator.pins;
  const rows = [
    { name: `Mass position, step ${p[0]!.step}`, bits: p[0]!.bits, n: 64, value: `${f64(p[0]!.bits).toPrecision(10)} m` },
    { name: `Mass velocity, step ${p[1]!.step}`, bits: p[1]!.bits, n: 64, value: `${f64(p[1]!.bits).toPrecision(10)} m/s` },
    { name: "Drum audio sample, f32", bits: parity.drum.f32, n: 32, value: `${f32(parity.drum.f32).toPrecision(8)}` },
  ];
  const w = 6.4;
  let out = "";
  rows.forEach((r, k) => {
    const y = 14 + k * 128;
    const bin = BigInt(r.bits).toString(2).padStart(r.n, "0");
    const strip = (yy: number, c: string) =>
      [...bin]
        .map((b, i) => (b === "1" ? `<rect x="${f1(62 + i * w * (64 / r.n))}" y="${yy}" width="${f1(w * (64 / r.n) - 1.6)}" height="16" rx="1.5" fill="${c}"/>` : ""))
        .join("");
    out += `<text x="0" y="${y + 14}" font-size="17" font-weight="700" fill="#f2f8fa">${escape(r.name)}</text>`;
    out += `<text x="0" y="${y + 43}" class="m" font-size="12" font-weight="700" letter-spacing="1" fill="#93c5fd">NATIVE</text><rect x="60" y="${y + 29}" width="${64 * w + 2}" height="20" rx="3" fill="#ffffff" fill-opacity=".03"/>${strip(y + 31, "#60a5fa")}`;
    out += `<text x="0" y="${y + 67}" class="m" font-size="12" font-weight="700" letter-spacing="1" fill="#c4b5fd">WASM</text><rect x="60" y="${y + 53}" width="${64 * w + 2}" height="20" rx="3" fill="#ffffff" fill-opacity=".03"/>${strip(y + 55, "#c4b5fd")}`;
    out += `<text x="0" y="${y + 98}" class="m" font-size="15" fill="#e2e8f0">${r.bits}</text><text x="${r.n === 64 ? 182 : 104}" y="${y + 98}" class="m" font-size="14" fill="#6f8790">${escape(r.value)}</text>`;
    out += `<rect x="${62 + 64 * w - 116}" y="${y + 82}" width="116" height="24" rx="12" fill="#4ade80" fill-opacity=".12" stroke="#4ade80" stroke-opacity=".5"/><text x="${62 + 64 * w - 58}" y="${y + 99}" text-anchor="middle" class="m" font-size="13" font-weight="700" fill="#86efac">bit-identical</text>`;
  });
  return `<svg viewBox="0 0 474 392" preserveAspectRatio="xMidYMid meet" style="padding:14px 14px 8px">${out}</svg>`;
};

/**
 * 08: the projects that build on FrankenSim, fanned out from it, each line drawn the way it takes FrankenSim (linked
 * crates, copied audited files, a pinned commit), and each project's dots the parts of FrankenSim it takes.
 */
const constellation = () => {
  const order: Wiring[] = ["link", "copy", "pin"];
  const ps = [...projects].filter((p) => !p.planned).sort((a, b) => order.indexOf(a.wiring) - order.indexOf(b.wiring));
  const top = 22;
  const step = Math.min(36, 326 / Math.max(1, ps.length - 1));
  const cy = top + ((ps.length - 1) * step) / 2;
  const box = { x: 10, w: 140 };
  const nx = 222;
  const dash: Record<Wiring, string> = { link: "", copy: ' stroke-dasharray="7 6"', pin: ' stroke-dasharray="2 6"' };
  const colour = (w: Wiring) => (w === "link" ? "#a3e635" : "#67e8f9");
  let lines = "";
  let nodes = "";
  ps.forEach((p, i) => {
    const y = f1(top + i * step);
    const from = box.x + box.w;
    lines += `<path d="M${from} ${f1(cy)}C${f1(from + 40)} ${f1(cy)} ${f1(nx - 40)} ${y} ${nx} ${y}" fill="none" stroke="${colour(p.wiring)}" stroke-opacity="${p.wiring === "link" ? 0.85 : 0.6}" stroke-width="${p.wiring === "link" ? 2.6 : 2}"${dash[p.wiring]}/>`;
    const dots = TAKES.filter((t) => p.takes.includes(t))
      .map((t, k) => `<rect x="${f1(406 + k * 13)}" y="${f1(y - 4.5)}" width="9" height="9" rx="2.5" fill="${TAKE_COLOUR[t]}"/>`)
      .join("");
    nodes += `<circle cx="${nx}" cy="${y}" r="6.5" fill="${colour(p.wiring)}" stroke="#04090d" stroke-width="3"/><text x="${nx + 14}" y="${f1(y + 5.5)}" font-size="16" font-weight="650" fill="#e8f2f5">${escape(p.name)}</text>${dots}`;
  });
  const key = order
    .map((w, i) => `<g transform="translate(${18 + i * 150} 392)"><line x1="0" x2="26" y1="0" y2="0" stroke="${colour(w)}" stroke-width="2.4"${dash[w]}/><text x="34" y="5" font-size="13.5" fill="#9fb4bd">${ps.filter((p) => p.wiring === w).length} ${w === "link" ? "link crates" : w === "copy" ? "copy files" : "pin a commit"}</text></g>`)
    .join("");
  return `<svg viewBox="0 0 484 404" preserveAspectRatio="xMidYMid meet" style="padding:10px 8px 6px"><defs><radialGradient id="cg"><stop offset="0" stop-color="#a3e635" stop-opacity=".3"/><stop offset="1" stop-color="#a3e635" stop-opacity="0"/></radialGradient></defs><circle cx="${box.x + box.w / 2}" cy="${f1(cy)}" r="100" fill="url(#cg)"/>${lines}${nodes}<rect x="${box.x}" y="${f1(cy - 27)}" width="${box.w}" height="54" rx="14" fill="#0b1408" stroke="#d9f99d" stroke-width="2"/><text x="${box.x + box.w / 2}" y="${f1(cy + 7)}" text-anchor="middle" font-size="20" font-weight="800" fill="#f7fee7">FrankenSim</text>${key}</svg>`;
};

/** The atlas's layers, top to bottom. */
const ATLAS_ORDER = ["TOOL", "L6", "L5", "L4", "L3", "L2", "L1", "L0", "UTIL"];
/** 09 and the crate atlas: every crate, by layer, shaded by its tests. */
const atlas = () => {
  const order = ATLAS_ORDER;
  const lost = crates.filter((c) => !order.includes(c.layer));
  if (lost.length) throw Error(`The atlas card has no row for layer ${lost[0]!.layer} (${lost[0]!.name})`);
  const shade = (t: number) => (t >= 400 ? "#ffd8b0" : t >= 100 ? "#fb923c" : t >= 20 ? "#d2691e" : t >= 1 ? "#8a4214" : "#3d2414");
  const per = 18;
  const s = 18;
  let y = 4;
  let out = "";
  for (const id of order) {
    const info = layerInfo.find((l) => l.id === id)!;
    const mine = crates.filter((c) => c.layer === id).sort((a, b) => (crateTests[b.dir] ?? 0) - (crateTests[a.dir] ?? 0));
    out += `<text x="0" y="${y + 14}" class="m" font-size="14" font-weight="700" fill="#fb923c">${id}</text><text x="${id.length > 2 ? 46 : 30}" y="${y + 14}" font-size="15" font-weight="600" fill="#dbe8ec">${escape(info.name)}</text><text x="134" y="${y + 14}" text-anchor="end" class="m" font-size="13" fill="#6f8790">${mine.length}</text>`;
    mine.forEach((c, i) => {
      const col = i % per;
      const row = Math.floor(i / per);
      out += `<rect x="${f1(146 + col * s)}" y="${f1(y + row * s)}" width="${s - 3.5}" height="${s - 3.5}" rx="3" fill="${shade(crateTests[c.dir] ?? 0)}"/>`;
    });
    y += Math.ceil(mine.length / per) * s + 8;
  }
  return `<svg viewBox="0 0 474 ${f1(y)}" preserveAspectRatio="xMidYMid meet" style="padding:12px">${out}</svg>`;
};

/** The docs: the four commands of Getting started, as the page lists them. */
const commands = () => {
  const page = docPages.find((d) => d.slug === "getting-started")!;
  const pres = [...page.html.matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/^\$ /, ""));
  if (pres.length < 3) throw Error("The getting-started page no longer has its commands in <pre> blocks; src/cards.ts shows them");
  const names = [...page.html.matchAll(/<span class="gs-n">\d+<\/span>([^<]+)/g)].map((m) => m[1]!);
  if (names.length !== pres.length) throw Error(`The getting-started page names ${names.length} steps for ${pres.length} commands; src/cards.ts shows each with its name`);
  /** A command's first line, marked as continued when the command goes on below it. */
  const first = (p: string) => {
    const [line, ...rest] = p.split("\n");
    const shown = clip(line!.replace(/\s*\\$/, ""), 44);
    return rest.some((l) => l.trim()) && !shown.endsWith("…") ? `${shown} …` : shown;
  };
  return {
    count: pres.length,
    names,
    html: `<style>.cm{position:absolute;inset:12px;display:flex;flex-direction:column;gap:10px;list-style:none}.cm li{flex:1;display:flex;flex-direction:column;justify-content:center;gap:6px;padding:8px 14px;border-radius:12px;background:rgb(255 255 255/.03);border:1px solid rgb(150 225 240/.1)}
.cm p{display:flex;align-items:center;gap:10px;font-size:17px;font-weight:700}.cm p i{font:700 13px/24px Mono;font-style:normal;width:24px;height:24px;border-radius:7px;text-align:center;background:rgb(34 211 238/.16);color:#67e8f9}
.cm code{font:500 14.5px/1.4 Mono;color:#cfe0e6;white-space:pre}.cm code b{color:#22d3ee;font-weight:700}</style><ol class="cm">${pres
      .map((p, i) => `<li><p><i>${i + 1}</i>${escape(names[i]!)}</p><code><b>$</b> ${escape(first(p))}</code></li>`)
      .join("")}</ol>`,
  };
};

/** The docs: the parts catalogue's slots, by group, in the page's words. */
const slots = () =>
  `<style>.sg{position:absolute;inset:14px 16px;display:flex;flex-direction:column;justify-content:space-between}.sg div{display:grid;grid-template-columns:150px 1fr;align-items:center;gap:12px}.sg b{font-size:16px;font-weight:650;color:#dbe8ec;line-height:1.15}.sg ul{display:flex;flex-wrap:wrap;gap:5px;list-style:none}.sg li{width:17px;height:17px;border-radius:4px;background:var(--k);opacity:.92}</style><div class="sg">${catalogue.groups
    .map((g, i) => `<div style="--k:${["#c084fc", "#818cf8", "#60a5fa", "#2dd4bf", "#34d399", "#f472b6", "#fbbf24"][i % 7]}"><b>${escape(slotGroup(g))}</b><ul>${"<li></li>".repeat(g.slots)}</ul></div>`)
    .join("")}</div>`;

/** The docs: a page's sections, as a list (the first `n`). */
const sectionList = (slug: string, tick = false, n = 99) => {
  const page = docPages.find((d) => d.slug === slug)!;
  return `<style>.sl{position:absolute;inset:14px;display:flex;flex-direction:column;gap:10px;list-style:none;counter-reset:s}.sl li{flex:1;display:flex;align-items:center;gap:14px;padding:6px 16px;border-radius:12px;background:rgb(255 255 255/.03);border:1px solid rgb(150 225 240/.1);font-size:18px;font-weight:600;letter-spacing:-.01em;line-height:1.22;color:#e8f2f5}
.sl li::before{counter-increment:s;content:counter(s);flex:none;font:700 14px/28px Mono;width:28px;height:28px;border-radius:8px;text-align:center;background:color-mix(in srgb,var(--c) 18%,transparent);color:var(--c)}.sl.t li::before{content:"";background:color-mix(in srgb,var(--c) 18%,transparent) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='m5 12.5 4.5 4.5L19 7.5' fill='none' stroke='%234ade80' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/18px no-repeat}.sl.t li{font-size:20px}</style><ol class="sl${tick ? " t" : ""}">${page.toc
    .slice(0, n)
    .map((t) => `<li>${escape(t.text.replace(/\s*\(crates\/[^)]*\)/, ""))}</li>`)
    .join("")}</ol>`;
};

/** The docs: the maturity levels reached, highest first, as the evidence chapter lists them. */
const ladder = () => {
  const levels = Object.keys(LEVEL_NAMES).reverse();
  const at = (l: string) => shownCapabilities.filter((c) => c.level === l).length;
  const reached = levels.filter((l) => at(l));
  // The top row says what its level means; that line is the Validated level's (as chapter 07 words it).
  if (LEVEL_NAMES[reached[0]!] !== "Validated") throw Error(`The highest level reached is now ${LEVEL_NAMES[reached[0]!]}; the capabilities card calls it "matched to a published experiment"`);
  return `<style>.ld{position:absolute;inset:14px;display:flex;flex-direction:column;gap:12px;list-style:none}.ld li{flex:1;display:grid;grid-template-columns:52px 1fr auto;align-items:center;gap:14px;padding:0 20px;border-radius:14px;background:rgb(255 255 255/.03);border:1px solid rgb(150 225 240/.1)}.ld em{font:700 16px Mono;font-style:normal;color:#93c5fd}.ld p{display:flex;flex-direction:column;gap:3px}.ld p span{font-size:22px;font-weight:700;letter-spacing:-.015em}.ld p small{font-size:15px;color:#9fb4bd}.ld b{font-size:44px;font-weight:800;letter-spacing:-.04em;color:#bfdbfe}
.ld li.top{background:linear-gradient(90deg,rgb(251 191 36/.14),rgb(251 191 36/.03));border-color:rgb(251 191 36/.45)}.ld li.top em{color:#fbbf24}.ld li.top b{color:#fde68a}</style><ol class="ld">${reached
    .map((l, i) => `<li class="${i ? "" : "top"}"><em>${l}</em><p><span>${escape(LEVEL_NAMES[l]!)}</span>${i ? "" : "<small>matched to a published experiment</small>"}</p><b>${at(l)}</b></li>`)
    .join("")}</ol>`;
};

const shortTitle = (t: string) => t.replace(/ for New Devices and Demos$/, "").replace(/^Writing a FrankenSim Component$/, "Writing a Component");
/** The docs index and search: the pages, by group (search: under a query). */
const pageList = (search: boolean) => {
  const groups = [...new Set(docPages.map((d) => d.group))];
  return `<style>.pl{position:absolute;inset:12px 14px;display:flex;flex-direction:column;justify-content:space-between}.pl h3{font:700 12.5px Mono;letter-spacing:.12em;text-transform:uppercase;color:var(--c);margin-top:3px}.pl a{display:flex;align-items:center;justify-content:space-between;padding:6px 12px;border-radius:10px;background:rgb(255 255 255/.03);border:1px solid rgb(150 225 240/.09);font-size:16px;font-weight:650;color:#e8f2f5;text-decoration:none;line-height:1.2}.pl a small{font:500 12.5px Mono;color:#6f8790}.pl .q{display:flex;align-items:center;gap:12px;padding:11px 14px;border-radius:12px;border:1.5px solid color-mix(in srgb,var(--c) 60%,transparent);background:color-mix(in srgb,var(--c) 8%,transparent);font:500 17px Mono;color:#e2eef2;margin-bottom:4px}.pl .q svg{width:20px;height:20px;fill:none;stroke:var(--c);stroke-width:2.4}.pl .q kbd{margin-left:auto;font:700 13px Mono;padding:3px 8px;border-radius:6px;border:1px solid rgb(255 255 255/.2);color:#9fb4bd}</style><div class="pl">${
    search
      ? `<p class="q"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>Search the docs<kbd>/</kbd></p>${docPages.map((d) => `<a>${escape(shortTitle(d.title))}<small>${escape(d.group)}</small></a>`).join("")}`
      : groups.map((g) => `<h3>${escape(g)}</h3>${docPages.filter((d) => d.group === g).map((d) => `<a>${escape(shortTitle(d.title))}</a>`).join("")}`).join("")
  }</div>`;
};

/** The glossary's words, as chips. */
const terms = () => {
  const page = docPages.find((d) => d.slug === "glossary")!;
  const words = [...page.html.matchAll(/<dt>([^<]+)<\/dt>/g)].map((m) => m[1]!.replace(/&amp;/g, "&"));
  return {
    count: words.length,
    html: `<style>.gl{position:absolute;inset:16px;display:flex;flex-wrap:wrap;align-content:center;gap:9px;list-style:none}.gl li{font:600 16px Mono;padding:8px 12px;border-radius:10px;background:rgb(255 255 255/.035);border:1px solid rgb(150 225 240/.12);color:#e2eef2}.gl li:nth-child(3n+1){border-color:color-mix(in srgb,var(--c) 45%,transparent);color:color-mix(in srgb,var(--c) 40%,#fff)}</style><ul class="gl">${words
      .slice(0, 16)
      .map((w) => `<li>${escape(w)}</li>`)
      .join("")}</ul>`,
  };
};

/* =====================================================================================================================
 * The home card: the thesis, the domain wheel and the five numbers
 * ===================================================================================================================*/
const proofs = () => {
  const worst = worstResidual;
  const [m, e] = worst.j.toExponential(1).split("e") as [string, string];
  return [
    { value: `${domainsOnKernel}`, label: "domains on one kernel", colour: "#22d3ee" },
    { value: `${componentTotals.physics}`, label: "Components", colour: "#a5b4fc" },
    { value: `${pairs.length}`, label: "pairs coupled", colour: "#f472b6" },
    { value: grouped(corpus.cards), label: "cited cards", colour: "#34d399" },
    { value: `${m}×10^${Number(e) < 0 ? "−" : ""}${Math.abs(Number(e))}`, unit: "J", label: `worst residual, of ${worst.heat}`, colour: "#a5b4fc" },
  ];
};
/**
 * The hero's own line, cut to the card: how many kinds of physics it names (the domains gallery devices couple, each
 * with Components on the kernel: src/hero.ts COUPLED_LIST), on the one contract it names. (The list itself runs past
 * the card's two lines.)
 */
const HOME_SUB = `${spell(coupledDomains.length)} kinds of physics, coupled in devices through one contract.`;
if (!readFileSync(join(root, "src/hero.ts"), "utf8").includes("${escape(COUPLED_LIST)} share one geometry layer, one materials database, one solver stack and one energy-conserving contract")) throw Error("The hero's lede no longer puts its list of domains on one contract; update the home card's HOME_SUB in src/cards.ts");
const homeCard = (h: number) => {
  const tall = h === HEIGHTS.og;
  const wheel = wheelSvg().svg.replace('class="wh-svg"', 'class="wh"');
  const nums = proofs()
    .map((p) => `<li style="--k:${p.colour}"><b>${sup(p.value)}${p.unit ? `<small>${p.unit}</small>` : ""}</b><span>${escape(p.label)}</span></li>`)
    .join("");
  return frame(
    { colour: "#22d3ee", badge: "frankensim.org" },
    h,
    `<style>
.wh{position:absolute;left:${tall ? 676 : 690}px;top:${tall ? 92 : 86}px;width:${tall ? 450 : 424}px;height:auto;z-index:2;overflow:visible}
.wh .ch-hit{display:none}.wh .ch{fill:none;stroke-linecap:round;opacity:.85}
.wh .sc.sa{fill:none;stroke-width:2.4;stroke-dasharray:4 4}
.wh .sl{font:650 25px Inter;fill:#dbe8ec;letter-spacing:-.01em}.wh .sl-n{font:600 20px Mono;fill:#7d939c}.wh .sl-sub{font:600 19px Inter;fill:#93c5fd}
.halo{position:absolute;left:${tall ? 700 : 708}px;top:${tall ? 90 : 82}px;width:400px;height:400px;border-radius:50%;background:radial-gradient(circle,rgb(34 211 238/.17),rgb(168 85 247/.07) 45%,transparent 70%);z-index:1}
.hc{position:absolute;left:60px;top:${tall ? 124 : 114}px;width:600px;z-index:3}
.hc h1{margin-top:20px;font-size:${tall ? 84 : 80}px;line-height:.95}
.hc h1 .a{display:block;width:max-content}
.hc h1 .b{display:block;width:max-content;white-space:nowrap;font-family:Fraunces,serif;font-style:italic;font-weight:600;font-size:1em;letter-spacing:-.03em;line-height:1.1;background:linear-gradient(96deg,#67e8f9 0%,#22d3ee 30%,#a78bfa 75%,#c084fc 100%);-webkit-background-clip:text;color:transparent;padding:0 .08em .06em 0;margin-left:-.02em}
.hc .sub{margin-top:${tall ? 18 : 12}px;width:590px;font-size:24px;-webkit-line-clamp:2}
.pf{position:absolute;left:60px;right:56px;bottom:${tall ? 50 : 40}px;display:flex;gap:12px;list-style:none;z-index:3}
.pf li{flex:1 1 auto;display:flex;flex-direction:column;gap:9px;padding:15px 18px 14px;border-radius:16px;border:1px solid rgb(150 225 240/.14);background:linear-gradient(180deg,color-mix(in srgb,var(--k) 9%,transparent),transparent 75%),rgb(4 9 13/.9)}
.pf b{display:block;font-size:56px;font-weight:800;letter-spacing:-.05em;line-height:.9;color:var(--k);white-space:nowrap}
.pf b sup{font-size:.5em;letter-spacing:-.02em;vertical-align:.85em;line-height:0}.pf b small{font-size:.5em;margin-left:.16em;letter-spacing:-.02em;opacity:.85}
.pf span{font-size:17px;line-height:1.2;color:#a9bec7;font-weight:500;white-space:nowrap}
</style><i class="halo"></i>${wheel}<div class="hc"><p class="eyebrow"><i class="jt"></i>Universal physics simulation</p><h1 data-fit-width="606"><span class="a">One simulator</span><span class="b">for all of physics.</span></h1><p class="sub">${escape(HOME_SUB)}</p></div><ul class="pf">${nums}</ul>`,
  );
};
const homeAlt = () => {
  const p = proofs();
  const supChars = (s: string) => s.replace(/\^([−-]?\d+)/, (_, e: string) => [...e].map((ch) => "⁻⁰¹²³⁴⁵⁶⁷⁸⁹"["−0123456789".indexOf(ch === "-" ? "−" : ch)]).join(""));
  return `One simulator for all of physics: a wheel of ${domains.length} domains and their ${pairs.length} coupled pairs; ${p.map((x) => `${supChars(x.value)}${x.unit ? ` ${x.unit}` : ""} ${x.label}`).join(", ")}.`;
};

/* =====================================================================================================================
 * Every card
 * ===================================================================================================================*/
const C = (id: string) => chapter(id).colour;
const eyebrow = (id: string): [string, string] => [chapter(id).number, ` · ${chapter(id).label}`];
const badge = (path: string) => `frankensim.org${path.replace(/\/$/, "")}`;
/** "3 physics" as 3 and a smaller "physics"; "3.363 Hz" as 3.363 and "Hz". */
const split = (v: string) => {
  const m = /^([\d.,/]+)\s+([A-Za-z]+)$/.exec(v);
  return m ? { value: m[1]!, unit: m[2]! } : { value: v };
};

function chapterCards(): Card[] {
  const physicsTile = tile("physics", "Domains on one kernel");
  const brakeTile = tile("shared", "One part, one card");
  const beat = tile("computed", "Watch beat");
  const pairsTile = tile("computed", "Domain pairs");
  const finsTile = tile("validated", "Worst error");
  const bitsTile = tile("bits", "Drum, in the browser");
  const worldTile = tile("world", "Projects built on it");
  const rustTile = tile("rust", "Contracts");
  const upward = tile("rust", "Upward dependencies");
  const built = projects.filter((p) => !p.planned);
  /** The domain pairs most devices couple (the computed card's alt names them). */
  const most = pairs.filter((p) => p.devices.length === Math.max(...pairs.map((q) => q.devices.length)));
  /** The atlas's layers, top to bottom, as the picture stacks them. */
  const stack = ATLAS_ORDER.map((id) => layerInfo.find((l) => l.id === id)!.name);
  const up = Number(upward.value.replace(/,/g, ""));
  const list: (Page & { id: string; alt: string })[] = [
    {
      id: "physics",
      colour: C("physics"),
      badge: badge("/physics/"),
      eyebrow: eyebrow("physics"),
      title: `${spell(domainsWithCode)} ${sectionTitle("physics.ts", /title: `\$\{spell\(domainsWithCode\)\} (kinds of physics, \*one repository\*\.)`/)}`,
      sub: thesis("physics", domainsOnKernel === domainsWithCode ? `All ${domainsWithCode} of its` : `${domainsOnKernel} of its`),
      stat: { value: physicsTile.value, label: physicsTile.label, caption: physicsTile.caption },
      panel: { label: "Components by domain", source: "at HEAD", body: domainTiles },
      alt: `FrankenSim's card for chapter 01: “${spell(domainsWithCode)} kinds of physics, one repository.” Tiles for the ${domains.length} domains with their Component counts (${domains
        .filter((d) => d.components)
        .sort((a, b) => b.components - a.components)
        .map((d) => `${d.short} ${d.components}`)
        .join(", ")}${domains.some((d) => !d.components) ? `; ${listed(domains.filter((d) => !d.components).map((d) => d.short.toLowerCase()))} as standalone solvers` : ""}), and the number ${physicsTile.value}: ${physicsTile.label.toLowerCase()}.`,
    },
    {
      id: "shared",
      colour: C("shared"),
      badge: badge("/shared/"),
      eyebrow: eyebrow("shared"),
      title: sectionTitle("shared.ts", /title: "(Enter it once\. \*Every physics reads it\.\*)"/),
      sub: thesis("shared", "Geometry,"),
      stat: { ...split(brakeTile.value), label: brakeTile.label, caption: brakeTile.caption },
      panel: { label: "One box, one card, three physics", source: "run at build", body: brakeFan },
      alt: `FrankenSim's card for chapter 02: “Enter it once. Every physics reads it.” One part (a ${brake.box.map((x) => f1(x * 1000)).join(" × ")} mm nickel plate) and one Nickel 200 material card feed three Components, Mass (${brake.mass.toFixed(3)} kg), HeatCapacity (${brake.capacity.toFixed(1)} J/K) and EddyCurrentBrake; run when the page was built, the plate brakes from ${brake.v0} to ${brake.runs[0]!.end.toFixed(2)} m/s in ${f1(brake.horizon * 1000)} ms.`,
    },
    {
      id: "kernel",
      colour: C("kernel"),
      badge: badge("/kernel/"),
      eyebrow: eyebrow("kernel"),
      title: chapter("kernel").title,
      sub: thesis("kernel", "Ports carry power"),
      stat: { value: `${portKinds.length}`, label: "Power kinds", caption: "effort × flow, each checked to make watts" },
      panel: { label: "What a port can carry", source: "fs-ports", body: portsTable },
      alt: `FrankenSim's card for chapter 03: “One contract couples everything.” The ${portKinds.length} power kinds a port carries, each an effort times a flow that makes watts: ${portKinds.map((k) => `${k.domain.toLowerCase()} ${k.effortUnit} × ${k.flowUnit}`).join(", ")}.`,
    },
    {
      id: "describe",
      colour: C("describe"),
      badge: badge("/describe/"),
      eyebrow: eyebrow("describe"),
      title: chapter("describe").title,
      sub: thesis("describe", "A device is a short"),
      stat: { ...split(beat.value), label: beat.label, caption: beat.caption },
      panel: { label: "pocket_watch_escapement.fsim", source: "as committed", body: watchCode },
      alt: `FrankenSim's card for chapter 04: “A device is a description.” Lines of the pocket watch's .fsim description as committed (the balance, the hairspring, the escapement and the mainspring), and the beat FrankenSim computes from it, ${beat.value}, which no line of the file states.`,
    },
    {
      id: "computed",
      colour: C("computed"),
      badge: badge("/computed/"),
      eyebrow: eyebrow("computed"),
      title: sectionTitle("computed.ts", /title: "(Which physics \*meet in one device\*\.)"/),
      sub: thesis("computed", `${devices.length} devices,`),
      stat: { value: pairsTile.value, label: pairsTile.label, caption: pairsTile.caption },
      panel: { label: "Coupled in one System", source: ".fsim files", body: couplingMatrix },
      alt: `FrankenSim's card for chapter 05: “Which physics meet in one device.” A triangle of the ${possiblePairs} pairs of ${GDOMS.length} domains, ${pairs.length} of them filled with how many of the ${devices.length} gallery devices couple each pair in one System (${most.map((p) => `${GWORDS[p.a].name.toLowerCase()} and ${GWORDS[p.b].name.toLowerCase()}`).join(", ")} most often, in ${most[0]!.devices.length}).`,
    },
    {
      id: "validated",
      colour: C("validated"),
      badge: badge("/validated/"),
      eyebrow: eyebrow("validated"),
      title: chapter("validated").title,
      sub: thesis("validated", "Heat in air and metal", ", and all"),
      stat: { value: finsTile.value, label: finsTile.label, caption: finsTile.caption },
      panel: { label: "A published fin experiment", source: "receipts-v1.jsonl", body: finsChart },
      alt: `FrankenSim's card for chapter 06: “Checked against the real world.” A chart of a published fin experiment's measured Nusselt numbers with their envelopes at Reynolds numbers ${fins.points.map((p) => grouped(p.re)).join(", ")}, and FrankenSim's computed values inside every envelope, ${fins.points.map((p) => `${(p.err * 100).toFixed(1)}%`).join(", ")} off; worst ${finsTile.value}, with 0 fitted parameters.`,
    },
    {
      id: "bits",
      colour: C("bits"),
      badge: badge("/bits/"),
      eyebrow: eyebrow("bits"),
      title: sectionTitle("bits.ts", /title: "(One answer, \*to the last bit\*\.)"/),
      sub: thesis("bits", "A browser tab runs"),
      stat: { value: bitsTile.value, label: bitsTile.label, caption: bitsTile.caption, mono: true },
      panel: { label: "Native Rust and WebAssembly", source: "runtime.test.mjs", body: bitRows },
      alt: `FrankenSim's card for chapter 07: “One answer, to the last bit.” The bits of three values the WebAssembly runtime's tests pin, drawn twice, native Rust above and WebAssembly below, identical: the oscillator's position (${parity.oscillator.pins[0]!.bits}) and velocity (${parity.oscillator.pins[1]!.bits}) at step ${parity.oscillator.pins[0]!.step}, and a drum audio sample (${parity.drum.f32}).`,
    },
    {
      id: "world",
      colour: C("world"),
      badge: badge("/world/"),
      eyebrow: eyebrow("world"),
      title: chapter("world").title,
      sub: "Robots, mines, refineries, railroads, chemistry and a concert grand, built on FrankenSim's physics, math and evidence.",
      stat: { value: worldTile.value, label: worldTile.label, caption: worldTile.caption },
      panel: { label: "Who builds on it", source: "their repositories", body: constellation },
      alt: `FrankenSim's card for chapter 08: “${plain(chapter("world").title)}” FrankenSim with the ${built.length} public projects that build on it: ${built.map((p) => p.name).join(", ")}; ${worldTile.caption}.`,
    },
    {
      id: "rust",
      colour: C("rust"),
      badge: badge("/rust/"),
      eyebrow: eyebrow("rust"),
      title: chapter("rust").title,
      sub: thesis("rust", "Certified arithmetic", ", each with"),
      stat: { value: rustTile.value, label: "Crates with a contract", caption: `and ${upward.value} of ${/of (\d[\d,]*\d|\d)/.exec(upward.caption)?.[1] ?? "their"} dependencies point up` },
      panel: { label: "The crate atlas, by layer", source: "Cargo.toml", body: atlas },
      alt: `FrankenSim's card for chapter 09: “One Rust repository, top to bottom.” The crate atlas: all ${crates.length} crates as squares in their layers, from ${stack[0]} and ${stack[1]} at the top to ${stack.at(-2)} and ${stack.at(-1)} at the bottom, each shaded by its tests; ${rustTile.value} crates have a contract, and ${up === 0 ? "no dependency points up" : `${up} ${up === 1 ? "dependency points" : "dependencies point"} up`}.`,
    },
  ];
  // The world card's sub-line names what the chapter's thesis names; the build stops if the thesis stops naming them.
  for (const w of ["robots", "mines", "refineries", "railroads", "chemistry", "a concert grand"]) if (!chapter("world").thesis.includes(w)) throw Error(`Chapter 08's thesis no longer names ${w}; update its card in src/cards.ts`);
  return list.map((p) => ({ id: p.id, pages: [`/${p.id}/`], html: pageCard(p), alt: p.alt }));
}

function docsCards(): Card[] {
  const cmd = commands();
  const gl = terms();
  const shown = shownCapabilities.length;
  const withContract = crates.filter((c) => c.contract).length;
  const page = (slug: string) => {
    const d = docPages.find((x) => x.slug === slug);
    if (!d) throw Error(`src/cards.ts draws a card for /docs/${slug}/, which the docs no longer have`);
    return d;
  };
  const docs = (slug: string, colour: string, extra: Omit<Page, "colour" | "badge" | "eyebrow" | "title" | "sub"> & { alt: string; title?: string; sub?: string }): Card => {
    const d = page(slug);
    const p: Page = { colour, badge: badge(d.url), eyebrow: ["Docs", ` · ${d.group}`], title: extra.title ?? shortTitle(d.title), sub: extra.sub ?? `${d.deck}.`, ...extra };
    return { id: `docs-${slug}`, pages: [d.url], html: pageCard(p), alt: extra.alt };
  };
  const levels = Object.keys(LEVEL_NAMES)
    .reverse()
    .filter((l) => shownCapabilities.some((c) => c.level === l));
  /** A docs page's section titles, as its card lists them (the first `n`). */
  const toc = (slug: string, n = 99) => page(slug).toc.slice(0, n).map((t) => t.text.replace(/\s*\(crates\/[^)]*\)/, ""));
  const list: Card[] = [
    docs("getting-started", "#22d3ee", {
      stat: { value: `${cmd.count}`, label: "Commands", caption: "from a clean clone to a device's verdict and its evidence" },
      panel: { label: "Run a device", source: "checked at build", body: () => cmd.html },
      alt: `FrankenSim's docs card: “Getting started.” The ${cmd.count} commands from a clean clone to a device's verdict: ${listed(cmd.names.map((n) => n.toLowerCase()))}.`,
    }),
    docs("glossary", "#2dd4bf", {
      stat: { value: `${gl.count}`, label: "Terms", caption: "FrankenSim's words, in plain English" },
      panel: { label: "The glossary", source: "plain English", body: () => gl.html },
      alt: `FrankenSim's docs card: “Glossary.” ${gl.count} of FrankenSim's terms in plain English, the first of them shown as chips.`,
    }),
    docs("assembly-reference", "#c084fc", {
      stat: { value: `${catalogue.slots}`, label: "Registry slots", caption: "every way a clause of a description becomes running Components" },
      panel: { label: "The parts catalogue", source: "generated tables", body: slots },
      alt: `FrankenSim's docs card: “Assembly Reference.” The parts catalogue's ${catalogue.slots} registered slots by group: ${catalogue.groups.map(slotGroup).join(", ")}.`,
    }),
    docs("writing-a-component", "#818cf8", {
      stat: { value: `v${contractVersion}`, label: "Component contract", caption: `frozen; ${componentTotals.physics} physics Components implement it` },
      panel: { label: "On this page", source: "WRITING_A_COMPONENT.md", body: () => sectionList("writing-a-component") },
      alt: `FrankenSim's docs card: “Writing a Component.” The page's ${toc("writing-a-component").length} sections, from “${toc("writing-a-component")[0]}” to “${toc("writing-a-component").at(-1)}”, and the contract version, v${contractVersion}, that ${componentTotals.physics} physics Components implement.`,
    }),
    docs("emergence-checklist", "#f472b6", {
      title: "Emergence checklist",
      sub: "What to check before a device or demo ships.",
      quote: "Behaviour is computed, never put in.",
      panel: { label: "Before a device ships", source: "EMERGENCE_CHECKLIST.md", body: () => sectionList("emergence-checklist", true, 3) },
      alt: `FrankenSim's docs card: “Emergence checklist.” Behaviour is computed, never put in. The checklist's first ${toc("emergence-checklist", 3).length} sections, each ticked: ${toc("emergence-checklist", 3).join("; ")}.`,
    }),
    docs("capabilities", "#60a5fa", {
      stat: { value: `${shown}`, label: "Capabilities", caption: "each at a public level, raised only by evidence" },
      panel: { label: "Levels reached", source: "capability-maturity.json", body: ladder },
      alt: `FrankenSim's docs card: “Capabilities.” ${shown} capabilities at public maturity levels, highest first: ${levels.map((l) => `${LEVEL_NAMES[l]} ${shownCapabilities.filter((c) => c.level === l).length}`).join(", ")}.`,
    }),
    docs("instrument-grades", "#e8b56a", {
      stat: { value: `${pageGrades.size}`, label: "Pages graded", caption: "single notes played live, against recordings of real instruments" },
      panel: { label: "On this page", source: "page-grades.jsonl", body: () => sectionList("instrument-grades", false, 7) },
      alt: `FrankenSim's docs card: “Instrument grades.” ${pageGrades.size} live instrument pages graded against recordings of real instruments, among them ${listed(toc("instrument-grades", 7).map((n) => n.toLowerCase()))}.`,
    }),
    docs("crates", "#fb923c", {
      stat: { value: `${withContract}/${crates.length}`, label: "Crates with a contract", caption: "by layer, each with its tests and dependencies" },
      panel: { label: "The crate atlas, by layer", source: "Cargo.toml", body: atlas },
      alt: `FrankenSim's docs card: “Crate atlas.” All ${crates.length} crates as squares in their layers, each shaded by its tests; ${withContract} have a contract.`,
    }),
  ];
  const index: Page = {
    colour: "#22d3ee",
    badge: "frankensim.org/docs",
    eyebrow: ["Docs", " · FrankenSim"],
    title: "Describe it, run it, *read its evidence*.",
    sub: `${docPages.length} searchable pages, from a first run to the crate atlas.`,
    stat: { value: `${docPages.length}`, label: "Pages", caption: "searchable, built from the repository" },
    panel: { label: "The docs", source: "frankensim.org/docs", body: () => pageList(false) },
  };
  // The search card says / searches from any docs page: static/docs.js, which every docs page loads, binds it.
  if (!readFileSync(join(root, "static/docs.js"), "utf8").includes('e.key === "/"')) throw Error("static/docs.js no longer opens search on /; the search card says it does");
  const search: Page = {
    colour: "#818cf8",
    badge: "frankensim.org/search",
    eyebrow: ["Docs", " · Search"],
    title: "Search *the docs*.",
    sub: "Every docs page, indexed. On any of them, press / to search.",
    stat: { value: `${docPages.length}`, label: "Pages indexed", caption: "from getting started to the crate atlas" },
    panel: { label: "Search", source: "Pagefind", body: () => pageList(true) },
  };
  list.push(
    { id: "docs", pages: ["/docs/"], html: pageCard(index), alt: `FrankenSim's docs card: “Describe it, run it, read its evidence.” The ${docPages.length} docs pages by group: ${[...new Set(docPages.map((d) => d.group))].join(", ")}.` },
    { id: "search", pages: ["/search/"], html: pageCard(search), alt: `FrankenSim's search card: “Search the docs.” A search field over the ${docPages.length} docs pages.` },
  );
  return list;
}

export const cards: Card[] = [{ id: "home", pages: ["/", "/404/"], html: homeCard, alt: homeAlt() }, ...chapterCards(), ...docsCards()];

/* ---------- For the build and the checks ---------- */
/** A card's drawing at both heights, with the font address left as a placeholder: the key of what was photographed. */
export const cardKey = (c: Card) => hash(CSS + c.html(HEIGHTS.og) + c.html(HEIGHTS.wide));
/** The document a card is photographed in. */
export const cardDocument = (c: Card, h: number, base: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${CSS.replaceAll("{{base}}", base)}</style></head><body>${c.html(h)}</body></html>`;

const file = (name: string) => {
  const disk = join(SHARE_DIR, `${name}.jpg`);
  return existsSync(disk) ? `/media/share/${name}.jpg?v=${hash(readFileSync(disk))}` : undefined;
};
/**
 * A page's share cards for its tags, with their content hashes. Before the first photographs exist (a fresh checkout:
 * src/stills.ts needs a build for its fonts), a page gets the home card, or failing that the old site's image, and
 * src/check.ts refuses the build until `bun run stills` has drawn every card.
 */
export function shareFor(path: string): { src: string; wide: string; alt: string; type: string } {
  const own = cards.find((c) => c.pages.includes(path));
  if (!own) throw Error(`src/cards.ts has no card for ${path}`);
  for (const card of [own, cards[0]!]) {
    const src = file(card.id);
    const wide = file(`${card.id}-wide`);
    if (src && wide) return { src, wide, alt: card.alt, type: "image/jpeg" };
  }
  console.warn(`WARNING: media/share/ has no ${own.id}.jpg: run \`bun run stills\` against this build, then build again.`);
  const legacy = (name: string) => `/${name}?v=${hash(readFileSync(join(root, "media/legacy", `${name}.png`)))}`;
  return { src: legacy("opengraph-image"), wide: legacy("twitter-image"), alt: "FrankenSim's mark and name on a dark field.", type: "image/png" };
}
/** The card files the build copies into media/share/: every card that has been photographed. */
export const cardFiles = () => cards.flatMap((c) => [c.id, `${c.id}-wide`]).filter((n) => existsSync(join(SHARE_DIR, `${n}.jpg`)));
