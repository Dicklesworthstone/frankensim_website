/**
 * 02 Shared by design: one part's geometry and one material card feeding three physics (the eddy-current brake,
 * run by FrankenSim's own engine when the page is built), then the substrate every domain stands on, with each shared
 * crate's reverse-dependency count. Every number is computed in src/physics.ts.
 */
import { crates } from "../data";
import { sci } from "../figures/_plot";
import { blob, blobLine, escape } from "../layout";
import { chapterClose, chapterOpen, embed, figure, grouped, section, share, type Chapter } from "../parts";
import { at, brake, brakeComponents, corpus, domainOf, sharedCrates, sigmaAt, substrate, type Cite } from "../physics";
import { spell } from "./physics";

const f1 = (x: number) => +x.toFixed(1);
const href = (c: Cite) => blobLine(c.file, c.line);
const total = crates.length;
const [asWritten, ...hotter] = brake.runs;
const run0 = asWritten!;
const hottest = hotter[hotter.length - 1]!;
const ms = (s: number) => Math.round(s * 1000);

/* ---------- The opener's picture: how many crates use each shared crate ---------- */
const usersArt = () => {
  const max = sharedCrates[0]!.users;
  return `<div class="op-vis"><p class="op-head"><span>Crates that depend on each shared crate</span><span class="op-src">of ${total} · Cargo.toml</span></p><div class="op-art sh-art"><ol class="sh">${sharedCrates
    .slice(0, 9)
    .map((c) => `<li style="--w:${((c.users / max) * 100).toFixed(1)}%"><code>${escape(c.name)}</code><span class="sh-bar"><i></i></span><b>${c.users}</b></li>`)
    .join("")}</ol></div><p class="op-cap"><span class="op-k"><b>${sharedCrates.length}</b> shared crates, ${substrate.length} foundations</span><span class="op-k" style="--k:#fff"><b>${total}</b> crates in all</span></p></div>`;
};

export const shared: Chapter = {
  id: "shared",
  number: "02",
  label: "Shared by design",
  short: "Shared",
  colour: "#34d399",
  title: "Shared by design, *not by export*.",
  thesis: `Enter a part and its material once, and each physics derives what it needs from them. Geometry, discretization, solvers, ${grouped(corpus.cards)} cited material cards, units and evidence are each written once, as crates the physics owners share.`,
  sections: [
    ["brake", "One part, one card", `${brakeComponents.length} physics`, `a nickel plate's mass, heat capacity and eddy-current braking`],
    ["substrate", "Most-used crate", `${sharedCrates[0]!.users} of ${total}`, `crates build on ${sharedCrates[0]!.name}`],
    ["substrate", "Cited cards", grouped(corpus.cards), `${corpus.interface} of them interface cards, ${corpus.properties} properties`],
  ],
  art: usersArt(),
};

/* ---------- One part, one card, three physics ---------- */
interface Node {
  id: string;
  col: 0 | 1 | 2;
  kind: string;
  name: string;
  value: string;
  says: string;
  cite?: Cite;
  colour?: string;
}
const [lx, ly, lz] = brake.box;
/**
 * The card's source in a few words for the readout ("Special Metals SMC-061, 2006"), whose box holds two lines on a
 * phone; the full citation is in the figure's method. A citation of another shape is shown whole.
 */
const shortCitation = (() => {
  const c = brake.card.citation;
  const org = c.split(",")[0]!.replace(/ (Corporation|Corp\.|Inc\.|Ltd\.?)$/, "");
  const doc = /\b[A-Z]{2,}-\d+\b/.exec(c)?.[0];
  const year = /\b(?:19|20)\d{2}\b/.exec(c)?.[0];
  return doc && year ? `${org} ${doc}, ${year}` : c;
})();
const NODES: Node[] = [
  { id: "geo", col: 0, kind: "The description", name: "One part", value: `box ${lx} × ${ly} × ${lz} m`, says: `:physics (${brake.physics.join(" ")}) :fidelity ${brake.fidelity}` },
  { id: "rho", col: 0, kind: "The Nickel 200 card", name: "density", value: `${grouped(brake.card.rho.value)} kg/m³`, says: `cited: ${shortCitation}`, cite: brake.lowering.density },
  { id: "cp", col: 0, kind: "The Nickel 200 card", name: "specific heat", value: `${brake.card.cp.value} J/(kg·K)`, says: `cited: ${shortCitation}`, cite: brake.lowering.cp },
  { id: "res", col: 0, kind: "The Nickel 200 card", name: "resistivity ρₑ(T)", value: `${brake.card.resistivity.points.length} points, ${Math.round(brake.card.resistivity.lo)}–${Math.round(brake.card.resistivity.hi)} K`, says: "refused outside its validity window", cite: brake.lowering.resistivity },
  { id: "vol", col: 1, kind: "Derived from the geometry", name: "volume", value: `${+(brake.volume * 1e6).toFixed(2)} cm³`, says: "plate length × width × thickness", cite: brake.lowering.volume },
  { id: "mass", col: 1, kind: "Derived at lowering", name: "mass", value: `${brake.mass.toFixed(3)} kg`, says: "density × volume", cite: brake.lowering.mass },
  { id: "cap", col: 1, kind: "Derived at lowering", name: "heat capacity", value: `${brake.capacity.toFixed(1)} J/K`, says: "mass × specific heat", cite: brake.lowering.capacity },
  { id: "feec", col: 1, kind: "Solved at lowering", name: "braking factor", value: `FEEC on ${brake.mesh.nx} × ${brake.mesh.ny}`, says: "a 2-D current solve in the moving plate, no fitted constant", cite: brake.lowering.feec },
  { id: "sig", col: 1, kind: "Read every step", name: "conductivity σ(T)", value: "1/ρₑ at the plate's T", says: "the card is re-read at the plate's temperature as it warms", cite: brake.lowering.live },
  { id: brakeComponents[1]!, col: 2, kind: "Component · mechanics", name: brakeComponents[1]!, value: `${brake.mass.toFixed(3)} kg`, says: "the plate's inertia", cite: brake.lowering.massC, colour: domainOf("MECH").colour },
  { id: brakeComponents[2]!, col: 2, kind: "Component · heat", name: brakeComponents[2]!, value: `${brake.capacity.toFixed(1)} J/K`, says: "where the braking heat goes", cite: brake.lowering.capC, colour: domainOf("HEAT").colour },
  { id: brakeComponents[0]!, col: 2, kind: "Component · electromagnetics", name: brakeComponents[0]!, value: `F = G·σ(T)·v`, says: "the braking force, from the field solve and the live σ", cite: brake.lowering.brakeC, colour: domainOf("EM").colour },
];
const EDGES: [string, string][] = [
  ["geo", "vol"],
  ["vol", "mass"],
  ["rho", "mass"],
  ["mass", "cap"],
  ["cp", "cap"],
  ["geo", "feec"],
  ["res", "sig"],
  ["mass", brakeComponents[1]!],
  ["cap", brakeComponents[2]!],
  ["feec", brakeComponents[0]!],
  ["sig", brakeComponents[0]!],
];
const idx = (id: string) => NODES.findIndex((n) => n.id === id);
/** Everything upstream and downstream of a node, and the edges between them. */
const reach = (i: number) => {
  // Downstream (what it feeds) and upstream (what feeds it), never sideways, so a sibling input stays unlit.
  const down = new Set([i]);
  const up = new Set([i]);
  for (let k = 0; k < NODES.length; k++)
    for (const [a, b] of EDGES) {
      if (down.has(idx(a))) down.add(idx(b));
      if (up.has(idx(b))) up.add(idx(a));
    }
  const edges = EDGES.flatMap(([a, b], k) => ((down.has(idx(a)) && down.has(idx(b))) || (up.has(idx(a)) && up.has(idx(b))) ? [NODES.length + k] : []));
  return [...new Set([...down, ...up])].filter((n) => n !== i).concat(edges);
};
/** One drawing of the fan-out: each column's x and width, the box height and the gaps. */
interface FanLayout {
  name: "w" | "n";
  w: number;
  boxW: [number, number, number];
  xs: [number, number, number];
  rowH: number;
  gap: number;
  /** Narrow: the columns are bands one under another. */
  stacked: boolean;
}
const WIDE: FanLayout = { name: "w", w: 1080, boxW: [256, 264, 264], xs: [0, 408, 816], rowH: 50, gap: 10, stacked: false };
const NARROW: FanLayout = { name: "n", w: 360, boxW: [172, 172, 360], xs: [0, 188, 0], rowH: 46, gap: 8, stacked: true };
function fanSvg(L: FanLayout) {
  const pos = new Map<number, { x: number; y: number; w: number; h: number }>();
  const cols = [0, 1, 2].map((c) => NODES.map((n, i) => ({ n, i })).filter((o) => o.n.col === c));
  let height = 0;
  if (!L.stacked) {
    const tallest = Math.max(...cols.map((c) => c.length)) * (L.rowH + L.gap) - L.gap;
    cols.forEach((c, k) => {
      const h = k === 2 ? 62 : L.rowH;
      const span = c.length * (h + L.gap) - L.gap;
      const y0 = (tallest - span) / 2;
      c.forEach((o, j) => pos.set(o.i, { x: L.xs[k]!, y: 24 + y0 + j * (h + L.gap), w: L.boxW[k]!, h }));
    });
    height = 24 + tallest + 8;
  } else {
    // Inputs and derived side by side, then the three Components in a row under them.
    const side = Math.max(cols[0]!.length, cols[1]!.length) * (L.rowH + L.gap) - L.gap;
    [0, 1].forEach((k) => cols[k]!.forEach((o, j) => pos.set(o.i, { x: L.xs[k]!, y: 24 + j * (L.rowH + L.gap), w: L.boxW[k]!, h: L.rowH })));
    const cw = (L.w - 2 * L.gap) / 3;
    cols[2]!.forEach((o, j) => pos.set(o.i, { x: j * (cw + L.gap), y: 24 + side + 44, w: cw, h: 58 }));
    height = 24 + side + 44 + 58 + 6;
  }
  const edges = EDGES.map(([a, b], k) => {
    const p = pos.get(idx(a))!;
    const q = pos.get(idx(b))!;
    const sameCol = NODES[idx(a)]!.col === NODES[idx(b)]!.col;
    let d: string;
    if (L.stacked && NODES[idx(b)]!.col === 2) {
      const x1 = p.x + p.w / 2;
      const y1 = p.y + p.h;
      const x2 = q.x + q.w / 2;
      const y2 = q.y;
      d = `M${f1(x1)} ${f1(y1)}C${f1(x1)} ${f1(y1 + 30)} ${f1(x2)} ${f1(y2 - 30)} ${f1(x2)} ${f1(y2)}`;
    } else if (sameCol) {
      const x = p.x + p.w;
      d = `M${f1(x)} ${f1(p.y + p.h / 2)}C${f1(x + 18)} ${f1(p.y + p.h / 2)} ${f1(x + 18)} ${f1(q.y + q.h / 2)} ${f1(x)} ${f1(q.y + q.h / 2)}`;
    } else {
      const x1 = p.x + p.w;
      const y1 = p.y + p.h / 2;
      const x2 = q.x;
      const y2 = q.y + q.h / 2;
      const m = (x1 + x2) / 2;
      d = `M${f1(x1)} ${f1(y1)}C${f1(m)} ${f1(y1)} ${f1(m)} ${f1(y2)} ${f1(x2)} ${f1(y2)}`;
    }
    return `<path class="bk-e" data-i="${NODES.length + k}" d="${d}"/>`;
  }).join("");
  const heads = L.stacked
    ? `<text class="bk-h" x="0" y="12">Description and card</text><text class="bk-h" x="${L.xs[1]}" y="12">Derived</text>`
    : `<text class="bk-h" x="${L.xs[0]}" y="12">Description and card</text><text class="bk-h" x="${L.xs[1]}" y="12">Derived when it lowers</text><text class="bk-h" x="${L.xs[2]}" y="12">Components in one System</text>`;
  const boxes = NODES.map((n, i) => {
    const p = pos.get(i)!;
    const comp = n.col === 2;
    return `<g class="bk-n${comp ? " comp" : ""}" data-i="${i}"${n.colour ? ` style="--d:${n.colour}"` : ""}><rect x="${f1(p.x + 0.5)}" y="${f1(p.y + 0.5)}" width="${f1(p.w - 1)}" height="${f1(p.h - 1)}" rx="8"/><text class="bk-t" x="${f1(p.x + 10)}" y="${f1(p.y + (comp ? 24 : 20))}">${escape(n.name)}</text><text class="bk-v" x="${f1(p.x + 10)}" y="${f1(p.y + (comp ? 44 : 38))}">${escape(n.value)}</text></g>`;
  }).join("");
  return `<svg class="bk-svg bk-f${L.name}" viewBox="0 0 ${L.w} ${f1(height)}" aria-hidden="true">${heads}<g class="bk-es">${edges}</g>${boxes}</svg>`;
}

/* The run, as the engine computed it: speed over time from each starting temperature, and the card's σ(T). */
const V = { w: 640, h: 250, l: 34, r: 8, t: 10, b: 24 };
const S = { w: 420, h: 250, l: 34, r: 10, t: 10, b: 24, lo: 250, hi: 750 };
const HEAT = ["#7dd3fc", "#fbbf24", "#fb923c", "#f87171"];
// The σ(T) panel's axis is fixed (250–750 K); every start temperature must sit on it, and there is a colour per run.
for (const r of brake.runs) if (r.start < S.lo || r.start > S.hi) throw Error(`The brake starts at ${r.start} K, off the σ(T) panel's ${S.lo}–${S.hi} K axis in src/chapters/shared.ts`);
if (brake.runs.length > HEAT.length) throw Error("The brake has more runs than src/chapters/shared.ts has colours for");
const speedPlot = () => {
  const x = (t: number) => V.l + (t / brake.horizon) * (V.w - V.l - V.r);
  const y = (v: number) => V.t + (1 - v / brake.v0) * (V.h - V.t - V.b);
  // Every other step is drawn (the curves are smooth at this scale), and the last.
  const kept = (r: (typeof brake.runs)[number]) => r.speed.map((v, k) => [k, v] as const).filter(([k]) => k % 2 === 0 || k === r.speed.length - 1);
  // The first run (as written) is the figure's first pick: marked here, so the page shows it before its script
  // mounts, without JavaScript and in print, exactly as after (src/figures/brake.ts starts on it too).
  const paths = brake.runs
    .map((r, i) => `<path class="bk-c${i === 0 ? " on" : ""}" data-i="${i}" style="--c:${HEAT[i]}" d="M${kept(r).map(([k, v]) => `${Math.round(x(k * brake.dt))} ${Math.round(y(v))}`).join("L")}"/>`)
    .join("");
  // Gridlines every 10 m/s up to the entry speed, and a tick every 20 ms of the run: read from the file, not assumed.
  const grid = Array.from({ length: Math.floor(brake.v0 / 10) + 1 }, (_, k) => k * 10)
    .map((v) => `<line x1="${V.l}" x2="${V.w - V.r}" y1="${f1(y(v))}" y2="${f1(y(v))}"/><text x="${V.l - 6}" y="${f1(y(v) + 4)}" text-anchor="end">${v}</text>`)
    .join("");
  const xt = Array.from({ length: Math.floor(ms(brake.horizon) / 20) + 1 }, (_, k) => k * 20)
    .map((t) => `<text x="${f1(x(t / 1000))}" y="${V.h - 6}" text-anchor="middle">${t}</text>`)
    .join("");
  // The requirement: its dashed line under the curves, and its label as a key in the top right corner, drawn after
  // the curves with a dark halo. Every run starts at the entry speed and slows, so that corner is empty; the build
  // checks it (below), at the label's largest size (a phone's), so no curve runs through the words at any pick.
  const lim = `<line class="bk-lim" x1="${V.l}" x2="${V.w - V.r}" y1="${f1(y(brake.speedLimit))}" y2="${f1(y(brake.speedLimit))}"/>`;
  const key = { base: V.t + 22, right: V.w - V.r, swatch: 22, gap: 7 };
  const label = `requirement: below ${brake.speedLimit} m/s`;
  const keyText = `<g class="bk-key"><text class="bk-limt" x="${key.right - key.swatch - key.gap}" y="${key.base}" text-anchor="end">${escape(label)}</text><line class="bk-lim" x1="${key.right - key.swatch}" x2="${key.right}" y1="${key.base - 4}" y2="${key.base - 4}"/></g>`;
  {
    // The key's box at its phone size (shared.css: 19 units of JetBrains Mono, 0.6 em a character), with a margin.
    const size = 19;
    const left = key.right - key.swatch - key.gap - label.length * 0.6 * size - 6;
    const bottom = key.base + 0.3 * size + 6;
    for (const [i, r] of brake.runs.entries())
      for (const [k, v] of r.speed.entries())
        if (x(k * brake.dt) >= left && y(v) <= bottom) throw Error(`The brake's run ${i} (${r.start} K) passes under the requirement's key at ${ms(k * brake.dt)} ms: move the key in src/chapters/shared.ts`);
  }
  return `<svg class="bk-plot" viewBox="0 0 ${V.w} ${V.h}" aria-hidden="true"><g class="bk-g">${grid}${xt}</g>${lim}${paths}${keyText}</svg>`;
};
const sigmaPlot = () => {
  const x = (T: number) => S.l + ((T - S.lo) / (S.hi - S.lo)) * (S.w - S.l - S.r);
  const top = sigmaAt(S.lo) / 1e6;
  const y = (s: number) => S.t + (1 - s / 1e6 / Math.ceil(top)) * (S.h - S.t - S.b);
  // σ = 1/ρₑ, with ρₑ interpolated linearly between the card's knots as the card does, every 20 K.
  const ts = Array.from({ length: 26 }, (_, k) => S.lo + (k / 25) * (S.hi - S.lo));
  const curve = `M${ts.map((T) => `${Math.round(x(T))} ${Math.round(y(sigmaAt(T)))}`).join("L")}`;
  const marks = brake.runs.map((r, i) => `<circle class="bk-m${i === 0 ? " on" : ""}" data-i="${i}" style="--c:${HEAT[i]}" cx="${f1(x(r.start))}" cy="${f1(y(sigmaAt(r.start)))}" r="5"/>`).join("");
  const grid = [0, 4, 8, 12]
    .filter((s) => s <= Math.ceil(top))
    .map((s) => `<line x1="${S.l}" x2="${S.w - S.r}" y1="${f1(y(s * 1e6))}" y2="${f1(y(s * 1e6))}"/><text x="${S.l - 6}" y="${f1(y(s * 1e6) + 4)}" text-anchor="end">${s}</text>`)
    .join("");
  const xt = [300, 500, 700].map((T) => `<text x="${f1(x(T))}" y="${S.h - 6}" text-anchor="middle">${T}</text>`).join("");
  return `<svg class="bk-plot" viewBox="0 0 ${S.w} ${S.h}" aria-hidden="true"><g class="bk-g">${grid}${xt}</g><path class="bk-sig" d="${curve}"/>${marks}</svg>`;
};
const runRow = (r: (typeof brake.runs)[number]) => ({
  start: `${r.start.toFixed(2)} K`,
  label: r === run0 ? "as written" : `started ${Math.round(r.start - run0.start)} K hotter`,
  end: `${r.end.toFixed(2)} m/s`,
  rise: `+${r.rise.toFixed(2)} K`,
  heat: `${r.dissipated.toFixed(1)} J`,
  res: `${sci(Math.abs(r.residual))} J`,
  sigma: `${(sigmaAt(r.start) / 1e6).toFixed(2)} MS/m`,
  digest: r.digest,
  // What a screen reader hears when a run is chosen (the status line under the numbers, src/figures/brake.ts).
  say: `Plate starts at ${Math.round(r.start)} K${r === run0 ? ", as written" : `, ${Math.round(r.start - run0.start)} K hotter`}: ${r.end.toFixed(2)} m/s after ${ms(brake.horizon)} ms, the plate warms by ${r.rise.toFixed(2)} K, ${r.dissipated.toFixed(1)} J of motion turned to heat, conductivity at the start ${(sigmaAt(r.start) / 1e6).toFixed(2)} MS/m.`,
});
const brakeFigure = () => {
  const fanRows = NODES.map((n) => ({ k: n.kind, name: n.name, v: n.value, says: n.says, src: n.cite ? at(n.cite) : `${brake.file.replace("examples/", "")}` }));
  const edgeRows = EDGES.map(([a, b]) => ({ k: "Feeds", name: `${NODES[idx(a)]!.name} → ${NODES[idx(b)]!.name}`, v: "", says: NODES[idx(b)]!.says, src: NODES[idx(b)]!.cite ? at(NODES[idx(b)]!.cite!) : "" }));
  const light = [...NODES.map((_, i) => reach(i)), ...EDGES.map(([a, b]) => [idx(a), idx(b)])];
  const summary = { k: "Point at a box", name: "One box, one card, three physics", v: `${brakeComponents.join(" + ")}`, says: "Every derived value is recorded with the geometry or card it came from", src: at(brake.lowering.mass) };
  const r0 = runRow(run0);
  const fld = (k: string, v: string, tag = "span") => `<${tag} data-k="${k}">${escape(v)}</${tag}>`;
  const buttons = brake.runs.map((r, i) => `<button type="button" class="chip-btn" data-i="${i}" style="--c:${HEAT[i]}" aria-pressed="${i === 0}">${Math.round(r.start)} K</button>`).join("");
  return figure({
    name: "brake",
    live: true,
    className: "fig-bk",
    result: `One box and one Nickel 200 card become *${brakeComponents.join(", ").replace(/, ([^,]*)$/, " and $1")}*; the plate brakes from ${brake.v0} to *${run0.end.toFixed(1)} m/s* in ${ms(brake.horizon)} ms`,
    hint: "Point at a box to read where it comes from; pick a start temperature to see the brake fade.",
    kind: "run",
    source: ["fsim", "cards", "code", "engine"],
    caption: "Start the plate hotter and it brakes less: σ falls.",
    chips: [`${brake.B} T pole`, `${ms(brake.dt)} ms steps`, `energy closes to ${sci(Math.max(...brake.runs.map((r) => Math.abs(r.residual))))} J`],
    how: `\`${brake.file}\` as committed: one part, a ${lx} × ${ly} × ${lz} m box of Nickel 200 with \`:physics (${brake.physics.join(" ")})\` and \`:fidelity ${brake.fidelity}\`, entering a ${brake.B} T pole at ${brake.v0} m/s. The lowering registry sends that clause to the slot \`solid {${brake.physics.join(", ")}} ${brake.fidelity}\`, which builds the three Components from the one box and the one card (${brake.card.citation}): its volume, mass and heat capacity (\`${at(brake.lowering.volume)}\`–\`${brake.lowering.capacity.line}\`), each recorded with the geometry's fingerprint and its formula, and a braking factor from a 2-D FEEC current solve on a ${brake.mesh.nx} × ${brake.mesh.ny} mesh of the same plate, with no fitted constant. During the run the brake re-reads the card's resistivity at the plate's temperature every step (\`${at(brake.lowering.live)}\`) and refuses outside the card's ${Math.round(brake.card.resistivity.lo)}–${Math.round(brake.card.resistivity.hi)} K window. The runs were computed when this page was built by FrankenSim's browser runtime (\`fs-runtime-wasm\`, the module under /engine/), ${ms(brake.horizon) / ms(brake.dt)} steps of ${ms(brake.dt)} ms each: the file as written, then the same file with only the plate's starting temperature raised. The heat is the ledger's dissipated energy; the residual is what the ledger cannot account for. The plate is lumped: one temperature and one speed, no skin depth or armature reaction.`,
    body: `<div class="bk"><div class="bk-fanwrap"><div class="bk-fan" tabindex="0" role="group" aria-label="How one box and one card become three Components. Arrow keys step through the boxes." aria-describedby="bk-ro">${fanSvg(WIDE)}${fanSvg(NARROW)}</div>
<div class="bk-ro" id="bk-ro" aria-live="polite"><p class="bk-rk">${fld("k", summary.k)}<code>${fld("src", summary.src)}</code></p><p class="bk-rn">${fld("name", summary.name, "b")}${fld("v", summary.v)}</p><p class="bk-rs">${fld("says", summary.says)}</p></div>${share("brake-fan", { rows: [...fanRows, ...edgeRows], light, summary })}</div>
<div class="bk-run"><p class="bk-ctl" role="group" aria-label="The plate's starting temperature"><span class="lv-k">Plate starts at</span>${buttons}</p>
<div class="bk-plots"><div class="bk-p"><p class="lv-k">Speed through the pole, m/s, over ms</p><div class="bk-pv" role="img" aria-label="Speed against time: from ${brake.v0} m/s the plate falls to ${run0.end.toFixed(2)} m/s in ${ms(brake.horizon)} ms as written, and to ${hottest.end.toFixed(2)} m/s when started at ${Math.round(hottest.start)} K">${speedPlot()}</div></div><div class="bk-p"><p class="lv-k">The card's conductivity, MS/m, against K</p><div class="bk-ps" role="img" aria-label="The Nickel 200 card's conductivity falls from ${(sigmaAt(brake.T0) / 1e6).toFixed(1)} MS/m at ${Math.round(brake.T0)} K to ${(sigmaAt(hottest.start) / 1e6).toFixed(1)} MS/m at ${Math.round(hottest.start)} K">${sigmaPlot()}</div></div></div>
<dl class="bk-nums"><div><dt>Speed at ${ms(brake.horizon)} ms</dt><dd>${fld("end", r0.end)}</dd></div><div><dt>Plate warms</dt><dd>${fld("rise", r0.rise)}</dd></div><div><dt>Motion turned to heat</dt><dd>${fld("heat", r0.heat)}</dd></div><div><dt>Conductivity at start</dt><dd>${fld("sigma", r0.sigma)}</dd></div></dl>
<p class="bk-foot">${fld("label", r0.label)} · energy residual ${fld("res", r0.res)} · digest <code>${fld("digest", r0.digest)}</code></p><p class="sr bk-say" role="status">${escape(r0.say)}</p>${embed("brake-run", brake.runs.map(runRow))}</div></div>`,
  });
};

/* ---------- The substrate ---------- */
const substrateFigure = () => {
  const max = sharedCrates[0]!.users;
  const flat = substrate.flatMap((l) => l.crates.map((c) => ({ ...c, layerName: l.name })));
  const startAt = flat.findIndex((c) => c.name === sharedCrates[0]!.name);
  let k = 0;
  const rows = substrate
    .map(
      (l) =>
        `<li class="ss-row"><div class="ss-l"><b>${escape(l.name)}</b><span>${escape(l.role)}</span></div><ul class="ss-cs">${l.crates
          .map((c) => `<li class="ss-c${k === startAt ? " on" : ""}" data-i="${k++}" style="--w:${((c.users / max) * 100).toFixed(1)}%"><code>${escape(c.name)}</code><span class="ss-bar"><i></i></span><b>${c.users}</b></li>`)
          .join("")}</ul><p class="ss-f"><a href="${href(l.factCite)}">${escape(l.fact)}</a></p></li>`,
    )
    .join("");
  const row = (c: (typeof flat)[number]) => ({
    name: c.name,
    n: `${c.users} of ${total}`,
    layer: `${c.layerName} · layer ${c.layer}`,
    d: c.domains.length ? `Used directly by the crates of ${c.domains.map((d) => domainOf(d).name.toLowerCase()).join(", ").replace(/, ([^,]*)$/, " and $1")}.` : "Used through the kernel and the crates above it.",
  });
  const r = row(flat[startAt]!);
  return figure({
    name: "substrate",
    live: true,
    className: "fig-ss",
    result: `*${sharedCrates.length} shared crates*, each written once: ${sharedCrates[0]!.name} is used by *${sharedCrates[0]!.users} of ${total}* crates, ${sharedCrates[1]!.name} by ${sharedCrates[1]!.users}, ${sharedCrates[2]!.name} by ${sharedCrates[2]!.users}`,
    hint: "Point at a crate to see which domains build on it directly.",
    kind: "repo",
    source: ["tree", "code"],
    caption: "Bars: crates that list it as a run-time dependency.",
    chips: [`${total} crates`, `${substrate.length} foundations`, "direct dependencies"],
    how: `A crate counts for a shared crate when its Cargo.toml at this commit lists it under \`[dependencies]\` or a target's dependencies (not \`[dev-dependencies]\`), out of the ${total} crates in the repository. "Used directly by" names the domains whose own crates (the domain map's table) list it; others reach it through the kernel and the crates in between. Each layer's line is backed by the file it links to. What is shared is real but uneven: the lumped kernel and lattice Boltzmann do not use the FEEC cochains, the single time-stepping driver of fs-time is used in tests while production code shares its coefficients, and the gallery's parts are parametric shapes, so a lumped lowering refuses imported geometry.`,
    body: `<div class="ss"><ol class="ss-rows" tabindex="0" aria-label="The shared crates by layer. Arrow keys step through them." aria-describedby="ss-ro">${rows}</ol><div class="ss-ro" id="ss-ro" aria-live="polite"><p class="ss-rk">Shared crate</p><p class="ss-rn"><b data-k="name">${r.name}</b><span data-k="n">${r.n}</span></p><p class="ss-rl" data-k="layer">${escape(r.layer)}</p><p class="ss-rd" data-k="d">${escape(r.d)}</p></div>${share("substrate", { rows: flat.map(row), start: startAt })}</div>`,
  });
};

export function renderShared() {
  return (
    chapterOpen(shared) +
    section({
      id: "brake",
      eyebrow: "One part, one card, three physics",
      title: "Enter it once. *Every physics reads it.*",
      kicker: "An eddy-current brake: a nickel plate rushing through a magnet's field. One box sizes its inertia, heat capacity and field solve; one card gives its density, specific heat and a conductivity that fades as it warms.",
      more: ["eddy_current_brake.fsim", blob(brake.file)],
      body: brakeFigure(),
    }) +
    section({
      id: "substrate",
      eyebrow: "The shared substrate",
      title: `${spell(substrate.length)} foundations, *written once*.`,
      kicker: "Geometry whose conversions carry their error, cochains exact by construction, one Newton–Krylov stack, cards that refuse to extrapolate, SI dimensions as types, evidence that cannot be laundered, and the contract.",
      body: substrateFigure(),
    }) +
    chapterClose
  );
}
