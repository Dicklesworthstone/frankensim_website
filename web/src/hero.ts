/**
 * The hero: the thesis, the domain wheel, five numbers and the usual way beside FrankenSim's.
 *
 * The wheel is drawn from the counts in src/physics.ts when the page is built. Each sector is a physics domain, its
 * angle set by the Components it has on the shared kernel (a domain whose solvers are not yet Components gets a thin
 * outlined sector); each chord is a pair of domains that gallery devices couple in one System, its width set by how
 * many do. Mechanics carries a second band for contact and friction (the Components of fs-contact, fs-dcontact and
 * fs-tribo), where the gallery's contact and friction pairs end. Pointing at a sector or a chord, tapping it or
 * stepping with the arrow keys reads it out (src/figures/wheel.ts); the readout's box is written at its final size.
 */
import { contractVersion, residuals, worstResidual } from "./data";
import { escape, repo } from "./layout";
import { icon, powers, share, title } from "./parts";
import { componentTotals, corpus, coupledWords, domains, DOMAIN_IDS, devices, domainsOnKernel, domainsWithCode, GWORDS, impls, pairs, possiblePairs, coupledDevices, type DomainId, type G } from "./physics";

const f1 = (x: number) => +x.toFixed(1);
/**
 * The lede's list: every domain that gallery devices couple with another in one System ("Mechanics, structures, …
 * and control"), read from the gallery, so a domain that lands in a device joins it with no edit here.
 */
export const COUPLED_LIST = coupledWords.charAt(0).toUpperCase() + coupledWords.slice(1);
const RAD = Math.PI / 180;
const SIZE = 560;
const C = SIZE / 2;
const R_IN = 208;
const R_OUT = 232;
const R_LABEL = 244;
const R_CHORD = 200;
const GAP = 2.6;
/**
 * Around the wheel, clockwise from the top: neighbours share the most devices or the most method (nuclear beside heat,
 * its decay heat). The two smallest sectors are kept apart: side by side at the bottom, their labels met.
 */
const ORDER: DomainId[] = ["MECH", "STRUCT", "ACOUS", "AERO", "FLUID", "THERMO", "CHEM", "HEAT", "NUC", "EM", "CTRL"];
if (ORDER.length !== DOMAIN_IDS.length || DOMAIN_IDS.some((d) => !ORDER.includes(d))) throw Error("The wheel's order does not hold every domain");

/** Sector angles: proportional to Components, with a floor so a small domain stays visible and labelled. */
function angles(): Map<DomainId, number> {
  const avail = 360 - ORDER.length * GAP;
  const floor = (d: DomainId) => (domains.find((x) => x.id === d)!.components ? 12 : 9);
  const fixed = new Map<DomainId, number>();
  for (;;) {
    const free = ORDER.filter((d) => !fixed.has(d));
    const left = avail - [...fixed.values()].reduce((a, b) => a + b, 0);
    const sum = free.reduce((n, d) => n + domains.find((x) => x.id === d)!.components, 0);
    const s = left / sum;
    const under = free.filter((d) => s * domains.find((x) => x.id === d)!.components < floor(d));
    if (!under.length) return new Map(ORDER.map((d) => [d, fixed.get(d) ?? s * domains.find((x) => x.id === d)!.components]));
    for (const d of under) fixed.set(d, floor(d));
  }
}
const at = (r: number, deg: number) => [C + r * Math.cos(deg * RAD), C + r * Math.sin(deg * RAD)] as const;
const arc = (r1: number, r2: number, a: number, b: number) => {
  const large = b - a > 180 ? 1 : 0;
  const [x1, y1] = at(r2, a);
  const [x2, y2] = at(r2, b);
  const [x3, y3] = at(r1, b);
  const [x4, y4] = at(r1, a);
  return `M${f1(x1)} ${f1(y1)}A${r2} ${r2} 0 ${large} 1 ${f1(x2)} ${f1(y2)}L${f1(x3)} ${f1(y3)}A${r1} ${r1} 0 ${large} 0 ${f1(x4)} ${f1(y4)}Z`;
};

/** The share of Mechanics' Components that are contact and friction: those in the contact and tribology crates. */
const CONTACT_CRATES = ["fs-contact", "fs-dcontact", "fs-tribo"];
const mech = domains.find((d) => d.id === "MECH")!;
const contactShare = impls.filter((i) => CONTACT_CRATES.includes(i.crate)).length / mech.components;
if (!(contactShare > 0 && contactShare < 1)) throw Error("Mechanics no longer has contact and friction Components to draw as its own band");

const WIDTH = (n: number) => f1(1.4 + 1.25 * n);

export function wheelSvg() {
  const span = angles();
  const sectors: { id: DomainId; a: number; b: number }[] = [];
  let t = -90 - span.get("MECH")! / 2;
  for (const d of ORDER) {
    sectors.push({ id: d, a: t, b: t + span.get(d)! });
    t += span.get(d)! + GAP;
  }
  const sec = (d: DomainId) => sectors.find((s) => s.id === d)!;
  // Where each gallery domain's chords end: its sector, or for mechanics and contact the two bands of one sector.
  const split = sec("MECH").a + (1 - contactShare) * (sec("MECH").b - sec("MECH").a);
  const anchor = (g: G): [number, number] => (g === "M" ? [sec("MECH").a, split] : g === "Tr" ? [split, sec("MECH").b] : [sec(GWORDS[g].sector).a, sec(GWORDS[g].sector).b]);
  const mid = (g: G) => (anchor(g)[0] + anchor(g)[1]) / 2;
  // Each anchor's chord ends, spread over the middle of its arc in the order of their far ends.
  const ends = new Map<string, number>();
  for (const g of Object.keys(GWORDS) as G[]) {
    const mine = pairs.filter((p) => p.a === g || p.b === g);
    if (!mine.length) continue;
    const other = (p: (typeof pairs)[number]) => (p.a === g ? p.b : p.a);
    const rel = (p: (typeof pairs)[number]) => (((mid(other(p)) - mid(g)) % 360) + 360) % 360;
    mine.sort((x, y) => rel(y) - rel(x));
    const [a, b] = anchor(g);
    const lo = a + (b - a) * 0.14;
    const hi = b - (b - a) * 0.14;
    mine.forEach((p, k) => ends.set(`${p.a}-${p.b}:${g}`, lo + ((k + 0.5) / mine.length) * (hi - lo)));
  }
  const nSec = sectors.length;
  const grads: string[] = [];
  const chords = pairs
    .map((p, k) => {
      const ta = ends.get(`${p.a}-${p.b}:${p.a}`)!;
      const tb = ends.get(`${p.a}-${p.b}:${p.b}`)!;
      const [x1, y1] = at(R_CHORD, ta);
      const [x2, y2] = at(R_CHORD, tb);
      const same = GWORDS[p.a].sector === GWORDS[p.b].sector;
      const [cx, cy] = same ? at(R_CHORD * 0.55, (ta + tb) / 2) : [C, C];
      grads.push(`<linearGradient id="wg${k}" gradientUnits="userSpaceOnUse" x1="${Math.round(x1)}" y1="${Math.round(y1)}" x2="${Math.round(x2)}" y2="${Math.round(y2)}"><stop stop-color="${GWORDS[p.a].colour}"/><stop offset="1" stop-color="${GWORDS[p.b].colour}"/></linearGradient>`);
      const d = `M${f1(x1)} ${f1(y1)}Q${f1(cx)} ${f1(cy)} ${f1(x2)} ${f1(y2)}`;
      return `<path class="ch" data-i="${nSec + k}" d="${d}" stroke="url(#wg${k})" stroke-width="${WIDTH(p.devices.length)}"/><path class="ch-hit" data-i="${nSec + k}" d="${d}" stroke-width="${Math.max(14, WIDTH(p.devices.length) + 6)}"/>`;
    })
    .join("");
  /** Each label's anchor point, alignment and characters, to keep the labels apart (below). */
  const marks: { name: string; x: number; y: number; anchor: string; chars: number }[] = [];
  const rings = sectors
    .map((s, i) => {
      const d = domains.find((x) => x.id === s.id)!;
      const standalone = !d.components;
      const band = s.id === "MECH" ? `<path class="sc" data-i="${i}" d="${arc(R_IN, R_OUT, s.a, split - 0.4)}" fill="${d.colour}"/><path class="sc" data-i="${i}" d="${arc(R_IN, R_OUT, split + 0.4, s.b)}" fill="${GWORDS.Tr.colour}"/>` : `<path class="sc${standalone ? " sa" : ""}" data-i="${i}" d="${arc(R_IN, R_OUT, s.a, s.b)}"${standalone ? ` stroke="${d.colour}"` : ` fill="${d.colour}"`}/>`;
      const m = (s.a + s.b) / 2;
      const cos = Math.cos(m * RAD);
      const anchorText = cos > 0.25 ? "start" : cos < -0.25 ? "end" : "middle";
      const [lx, ly] = at(R_LABEL + (anchorText === "middle" ? 6 : 0), m);
      const dy = Math.sin(m * RAD) > 0.25 ? 12 : Math.sin(m * RAD) < -0.25 ? -2 : 5;
      marks.push({ name: d.short, x: lx, y: ly + dy, anchor: anchorText, chars: d.short.length + (d.components ? String(d.components).length + 1 : 0) });
      return `${band}<text class="sl" data-i="${i}" x="${f1(lx)}" y="${f1(ly + dy)}" text-anchor="${anchorText}">${escape(d.short)}${d.components ? `<tspan class="sl-n" dx="5">${d.components}</tspan>` : ""}</text>`;
    })
    .join("");
  // No two labels may meet at any size they are set at (13 units on a wide screen, 19 on a phone, 25 on the share
  // card). Their boxes are estimated from their characters (0.56 em each); when a sector grows, its neighbours move, and
  // two small ones side by side at the bottom once printed over each other.
  for (const fs of [13, 19, 25]) {
    const box = (l: (typeof marks)[number]) => {
      const w = l.chars * fs * 0.56;
      const x0 = l.anchor === "start" ? l.x : l.anchor === "end" ? l.x - w : l.x - w / 2;
      return { x0, x1: x0 + w, y0: l.y - fs * 0.75, y1: l.y + fs * 0.2 };
    };
    marks.forEach((a, i) =>
      marks.slice(i + 1).forEach((b) => {
        const p = box(a);
        const q = box(b);
        if (Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) > 2 && Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) > 2) throw Error(`The wheel's labels ${a.name} and ${b.name} would overlap at ${fs} units: change ORDER in src/hero.ts`);
      }),
    );
  }
  // The contact band's own label, outside the ring beside it: the name the readout gives the band's chords
  // ("Contact & friction + Heat"), so the drawing and the readout call it the same thing.
  const [cx, cy] = at(R_LABEL, (split + sec("MECH").b) / 2);
  const contactLabel = `<text class="sl-sub" x="${f1(cx)}" y="${f1(cy - 2)}">${escape(GWORDS.Tr.name)}</text>`;
  return {
    svg: `<svg class="wh-svg" viewBox="-60 -6 ${SIZE + 120} ${SIZE + 12}" role="img" aria-label="${escape(`The physics domains as a wheel: ${domainsOnKernel} of ${domainsWithCode} have Components on one shared kernel; ${pairs.length} pairs of domains are coupled by gallery devices.`)}"><defs>${grads.join("")}</defs><g class="chs">${chords}</g><g class="scs">${rings}</g>${contactLabel}</svg>`,
    sectors,
  };
}

/** The readout's rows: the domains, then the coupled pairs. */
function wheelRows() {
  const span = wheelSvg().sectors;
  const sectorRows = span.map((s) => {
    const d = domains.find((x) => x.id === s.id)!;
    const gs = (Object.keys(GWORDS) as G[]).filter((g) => GWORDS[g].sector === d.id);
    const used = devices.filter((dev) => dev.doms.some((g) => gs.includes(g))).length;
    return {
      k: d.components ? "Physics domain" : `Physics domain · ${d.note}`,
      name: d.name,
      n: String(d.components || d.primary.length),
      unit: d.components ? `Component${d.components === 1 ? "" : "s"} on the kernel, in ${d.contributing.length} crate${d.contributing.length === 1 ? "" : "s"}` : `crate${d.primary.length === 1 ? "" : "s"} of ${d.note!.toLowerCase()}`,
      d: d.method + (used ? `. In ${used} gallery device${used === 1 ? "" : "s"}.` : "."),
      c: d.colour,
    };
  });
  const chordRows = pairs.map((p) => ({
    k: "Coupled in one System",
    name: `${GWORDS[p.a].name} + ${GWORDS[p.b].name}`,
    n: String(p.devices.length),
    unit: `gallery device${p.devices.length === 1 ? "" : "s"}`,
    d: p.devices.map((d) => d.title).join(" · "),
    c: GWORDS[p.a].colour,
  }));
  const light = [
    ...span.map((s) => pairs.flatMap((p, k) => (GWORDS[p.a].sector === s.id || GWORDS[p.b].sector === s.id ? [span.length + k] : []))),
    ...pairs.map((p) => [span.findIndex((s) => s.id === GWORDS[p.a].sector), span.findIndex((s) => s.id === GWORDS[p.b].sector)]),
  ];
  return { rows: [...sectorRows, ...chordRows], light };
}

const summary = () => ({
  k: "Point at the wheel",
  name: "Every physics, one system",
  n: String(pairs.length),
  unit: `domain pairs coupled, of ${possiblePairs}`,
  d: `${coupledDevices} of ${devices.length} gallery devices couple two or more domains in one System; each chord is one pair, as wide as the devices that couple it.`,
  c: "#22d3ee",
});

/** The five numbers under the thesis, each linked to the chapter that shows it. */
const proofs = (): { ic: Parameters<typeof icon>[0]; phrase: string; value: string; detail: string; to: string; colour: string }[] => {
  // The pairs come from the devices that couple two or more domains. The tile says how many of those were run from
  // their own files with a recorded result: not one whose test builds a Rust copy of it, or whose run has recorded no
  // result yet (src/data.ts `run`).
  const coupled = devices.filter((d) => d.doms.length >= 2);
  const ran = coupled.filter((d) => !d.result.run).length;
  const worst = worstResidual;
  const [m, e] = worst.j.toExponential(1).split("e") as [string, string];
  return [
    { ic: "globe", phrase: "Physics domains on one kernel", value: `${domainsOnKernel}`, detail: `of ${domainsWithCode} with code in the repository`, to: "#physics", colour: "#22d3ee" },
    { ic: "cube", phrase: "Physics Components, one contract", value: `${componentTotals.physics}`, detail: `in ${componentTotals.crates} crates, behind contract v${contractVersion}`, to: "#kernel", colour: "#818cf8" },
    { ic: "nodes", phrase: "Domain pairs coupled", value: `${pairs.length}`, detail: ran === coupled.length ? `in ${coupledDevices} devices, each run from its file` : `in ${coupledDevices} devices, ${ran} run from their files`, to: "#coupling", colour: "#f472b6" },
    { ic: "file", phrase: "Cited material and interface cards", value: corpus.cards.toLocaleString("en-US"), detail: `${corpus.properties} properties, ${corpus.interface} interface cards`, to: "#substrate", colour: "#34d399" },
    { ic: "shield", phrase: "Worst energy residual", value: `${m}×10^${Number(e) < 0 ? "−" : ""}${Math.abs(Number(e))} J`, detail: `of ${worst.heat} of heat, across ${residuals.length} receipted runs`, to: "#ledger", colour: "#818cf8" },
  ];
};

/** The usual way, a tool per physics joined by files, against one codebase under one contract. */
const OWNERS: [label: string, type: string][] = [
  ["lumped", "Mass"],
  ["modal", "ModalStructure"],
  ["finite-element", "ConductionBody"],
  ["lattice-Boltzmann", "ChannelFsi2d"],
  ["boundary-element", "ExteriorRadiationComponent"],
  ["multibody", "RigidBody"],
  ["contact", "ContactInterface"],
];
for (const [, t] of OWNERS) if (!impls.some((i) => i.type === t)) throw Error(`The hero names a ${t} owner, which is not a Component at HEAD`);
const compare = () => {
  const tools = ["CAD", "Mesher", "Structures", "CFD", "EM", "Acoustics", "Systems"];
  return `<div class="vs" aria-label="The usual way beside FrankenSim">
<div class="vs-row vs-u"><p class="vs-k">The usual way</p><ol class="vs-tools">${tools.map((t, i) => `<li>${i ? `<span class="vs-x" aria-hidden="true">${icon("file")}</span>` : ""}<b>${t}</b></li>`).join("")}</ol><p class="vs-n">a tool per physics, joined by file exports and co-simulation</p></div>
<div class="vs-row vs-f"><p class="vs-k">FrankenSim</p><div class="vs-one"><b>One Rust codebase</b><span>shared geometry · materials · solvers · units · evidence</span><span>energy-conserving ports, audited every step</span></div><p class="vs-n">${OWNERS.map(([l]) => l).join(", ").replace(/, ([^,]*)$/, " and $1")} owners under one open contract</p></div>
<p class="vs-fair">In fairness, COMSOL couples field physics in one environment, and Modelica and Simscape join parts through energy-based connectors. What is new is the breadth of owners behind one typed, open, per-step-audited contract.</p>
</div>`;
};

export function hero() {
  const { svg } = wheelSvg();
  const { rows, light } = wheelRows();
  const s = summary();
  const field = (k: string, tag: string, cls: string) => `<${tag} class="${cls}" data-k="${k}">${escape(s[k as keyof typeof s])}</${tag}>`;
  // The name's and the list's boxes are as tall as the longest text each will hold (site CSS draws it, hidden, under the
  // shown one), so a pick never changes their height.
  const longest = (xs: string[]) => xs.reduce((a, b) => (b.length > a.length ? b : a), "");
  const longestD = longest([...rows, s].map((r) => r.d));
  const longestName = longest([...rows, s].map((r) => r.name));
  return `
<section class="hero" aria-labelledby="hero-title">
<div class="wrap hero-grid" data-fig="wheel">
<div class="hero-copy"><p class="pill"><span class="joint on" aria-hidden="true"></span>Universal physics simulation<i></i><span class="pill-mid">one Rust repository</span><i></i><a href="${repo}">GitHub</a></p>
<h1 class="d1" id="hero-title"><span class="h1a">One simulator</span> <span class="h1b">${title("«for all of physics.»")}</span></h1>
<p class="lede">${escape(COUPLED_LIST)} share one geometry layer, one materials database, one solver stack and one energy-conserving contract, so coupling them takes no new code.</p>
<div class="cta"><a class="btn go" href="#physics">Every physics${icon("down")}</a><a class="btn" href="#kernel">How it couples${icon("right")}</a><a class="btn" href="#studios">Play an instrument${icon("play")}</a></div></div>
<div class="hero-art"><div class="wh-plot" tabindex="0" role="group" aria-label="The domain wheel. Arrow keys step through the domains and the pairs they couple; the readout says what each is." aria-describedby="wh-ro">${svg}</div></div>
<div class="wh-ro" id="wh-ro" aria-live="polite"><p class="wh-k"><i data-kc="c" style="--c:${s.c}"></i>${field("k", "span", "")}</p><p class="wh-name" data-fit="${escape(longestName)}"><span data-k="name">${escape(s.name)}</span></p><p class="wh-n">${field("n", "b", "")}${field("unit", "span", "")}</p><p class="wh-d" data-fit="${escape(longestD)}"><span data-k="d">${escape(s.d)}</span></p></div>
<ul class="edge" aria-label="FrankenSim in five numbers">${proofs()
    .map(
      (e) =>
        `<li style="--chapter:${e.colour}"><a href="${e.to}"><span class="eg-ic">${icon(e.ic)}</span><span class="eg-p">${e.phrase}</span><b class="eg-n">${powers(e.value)}</b><span class="eg-d">${powers(escape(e.detail))}</span></a></li>`,
    )
    .join("")}</ul>
${compare()}
${share("wheel", { rows, light, summary: s })}
</div></section>`;
}
