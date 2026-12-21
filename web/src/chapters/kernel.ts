/**
 * 03 One contract couples everything: the path a description takes to running coupled physics (the kernel
 * diagram), the port vocabulary, the rule that new coupling is composed and never enumerated (the ratchet, read from
 * git), and the energy ledger. Every name and line is found in the source at HEAD (src/physics.ts).
 */
import { budgetTerms, residuals, worstResidual } from "../data";
import { blob, escape } from "../layout";
import { chapterClose, chapterOpen, figure, grouped, section, share, type Chapter } from "../parts";
import { at, carriers, cite, componentTotals, connections, kernel, migrations, portKinds, ratchet, ratchetFlat, RATCHET_FILE, type Cite } from "../physics";
import { ledgerFigure } from "./computed";

const f1 = (x: number) => +x.toFixed(1);
/** 2.7e-12 → "2.7×10^−12" (parts.ts `powers` sets the exponent). */
const sci = (x: number) => {
  const [m, e] = x.toExponential(1).split("e") as [string, string];
  return `${m}×10^${Number(e) < 0 ? "−" : ""}${Math.abs(Number(e))}`;
};
const first = ratchet.points[0]!;
const last = ratchet.points[ratchet.points.length - 1]!;
/** A registry group with its count, in the singular for one: "16 parts", "1 gear mesh", "1 builtin". */
export const slotGroup = (g: { name: string; slots: number }) => {
  const name = g.name.toLowerCase().replace(/^kernel source, controller & signal builtins$/, "builtins");
  return `${g.slots} ${g.slots === 1 ? name.replace(/ies$/, "y").replace(/(sh|ch|x|s)es$/, "$1").replace(/([^s])s$/, "$1") : name}`;
};

/* ---------- The opener's picture: the port vocabulary ---------- */
const portsArt = () => `<div class="op-vis"><p class="op-head"><span>What a port can carry</span><span class="op-src">fs-ports</span></p><div class="op-art pt-art"><table class="pt"><thead><tr><th>Power kind</th><th>effort</th><th>× flow</th><th>= W</th></tr></thead><tbody>${portKinds
  .map((k) => `<tr><th>${escape(k.domain)}</th><td>${escape(k.effort)} <small>${escape(k.effortUnit)}</small></td><td>${escape(k.flow)} <small>${escape(k.flowUnit)}</small></td><td class="pt-ok">✓</td></tr>`)
  .join("")}</tbody></table><ul class="pt-c">${carriers
  .filter((c) => c.name !== "Power")
  .map((c) => `<li><b>${c.name}</b><span>${escape(c.says)}</span></li>`)
  .join("")}</ul></div><p class="op-cap"><span class="op-k"><b>${portKinds.length}</b> power kinds</span><span class="op-k" style="--k:#fff"><b>${carriers.length}</b> carriers</span><span class="op-k" style="--k:#4ade80"><b>W</b> effort × flow, checked when sealed</span></p></div>`;

export const kernelCh: Chapter = {
  id: "kernel",
  number: "03",
  label: "One contract",
  short: "Kernel",
  colour: "#818cf8",
  title: "One contract *couples everything*.",
  thesis: `Each physics owner on the kernel is a Component behind one frozen contract (v${kernel.contractVersion}). Ports carry power in ${portKinds.length} kinds; one System steps every owner together and audits every joule. New coupling is a connection, never new pairing code.`,
  sections: [
    ["contract", "Registry slots", `${kernel.slots}`, "ways a clause of a description becomes running Components"],
    ["compose", "Pairing entry points", `${grouped(first.withFns)} → ${grouped(last.withFns)}`, `held flat since ${first.date}, while physics Components went ${first.components} → ${last.components}`],
    ["ledger", "Worst energy residual", `${sci(worstResidual.j)} J`, `of ${worstResidual.heat} of heat, across ${residuals.length} receipted runs, booked in double-double`],
  ],
  art: portsArt(),
};

/* ---------- The kernel diagram ---------- */
interface Stage {
  key: string;
  name: string;
  boxes: string[];
  says: string;
  cite: Cite;
}
const STAGES: Stage[] = [
  {
    key: "Describe",
    name: "A description",
    boxes: [".fsim text", "material cards", "interface cards"],
    says: "Parts with geometry, a cited card and the physics they take part in; contacts, sources, controllers and probes, with units on every number.",
    cite: cite("crates/fs-fsim/src/codec.rs", /fn parse_dims\(/, "the codec's units"),
  },
  {
    key: "Admit",
    name: "Admit",
    boxes: ["parse", "units → SI dimensions", "cards queried, with receipts"],
    says: "Every literal becomes a dimensioned value; every material property is a query that refuses outside the card's validity and leaves a receipt.",
    cite: cite("crates/fs-matdb/src/query.rs", /never a silent extrapolation/, "fs-matdb's query rules"),
  },
  {
    key: "Lower",
    name: "Lower",
    boxes: [`LoweringRegistry · ${kernel.slots} slots`, ...kernel.groups.slice(0, 2).map(slotGroup), "oracle-gated"],
    says: "A part is looked up by its kind, its set of physics and its fidelity; the slot builds the Components and records where every parameter came from. A Component enters the registry only with an independent oracle row.",
    cite: kernel.registry,
  },
  {
    key: "Owners",
    name: "Components",
    boxes: [`${componentTotals.physics} Components`, `${componentTotals.crates} crates`, "propose → receipt"],
    says: "Each owner proposes its next state from the old one and the step's inputs, and returns a receipt: energy stored, dissipated and honestly lost. Optional tiers add tangents, load lines and stage residuals.",
    cite: kernel.trait,
  },
  {
    key: "Connect",
    name: "Connect and seal",
    boxes: connections.slice(0, 6).map((c) => c.name),
    says: "Ports are joined by bonds, junctions, transformers, mapped field transfers between unlike meshes, heat routes and signals. Sealing checks every connection's SI dimensions and roles before the first step.",
    cite: { file: "crates/fs-system/src/system.rs", line: connections[0]!.line },
  },
  {
    key: "Step",
    name: "Step together",
    boxes: ["negotiate dt", "propose", "solve the interface", "audit", "admit", "publish"],
    says: `The step honours every Component's limit and event, solves each coupled block by one of ${kernel.tear.length} tear strategies, audits energy, entropy and mass, and publishes all states at once; a failed step changes nothing.`,
    cite: kernel.systemDoc,
  },
  {
    key: "Book",
    name: "Book every joule",
    boxes: ["window ledger", "double-double", "no accounting in Components"],
    says: "What crossed every port, connection and boundary is booked in double-double arithmetic and rounded once, with absolute defects summed beside the signed ones.",
    cite: kernel.ledgerDoc,
  },
  {
    key: "Report",
    name: "Probe and report",
    boxes: ["probes", `${budgetTerms}-term verdict`, "receipts, BLAKE3"],
    says: `Declared probes read the kernel's outputs; each requirement gets a verdict with its ${budgetTerms}-term error budget, and the run's receipts are content-hashed.`,
    cite: cite("crates/fs-cli/src/assembly_run.rs", /pub enum AssemblyStage\b/, "the CLI's stages"),
  },
];
const HOSTS = [
  { key: "Native", name: "frankensim run", says: `The command line runs the same path in ${kernel.stages.length} durable stages (${kernel.stages.join(", ")}), each committed to a ledger so a run can be explained, replayed and resumed.`, cite: STAGES[7]!.cite },
  { key: "Browser", name: "fs-runtime-wasm", says: "The browser runtime wraps the same lowering and the same System, compiled to WebAssembly behind a binding that forbids unsafe code: the live figures on this page run it.", cite: kernel.wasm },
];
/** The stage the diagram starts on (Step): marked in the markup and named to the script, so the page looks the same
 * before the script mounts, without JavaScript, in print and after. */
const KD_START = STAGES.findIndex((s) => s.key === "Step");
const kernelFigure = () => {
  const rows = STAGES.map(
    (s, i) =>
      `<li class="kd-r${i === KD_START ? " on" : ""}" data-i="${i}"><span class="kd-k">${escape(s.key)}</span><div class="kd-b">${s.key === "Step" ? `<ol class="kd-loop">${s.boxes.map((b) => `<li>${escape(b)}</li>`).join("")}</ol>` : s.boxes.map((b) => `<span>${escape(b)}</span>`).join("")}</div></li>`,
  ).join("");
  const hosts = HOSTS.map((h, i) => `<li class="kd-h" data-i="${STAGES.length + i}"><span class="kd-hk">${h.key}</span><b>${escape(h.name)}</b></li>`).join("");
  const all = [...STAGES, ...HOSTS];
  const rowsData = all.map((s) => ({ k: s.key, name: s.name, says: s.says, src: at(s.cite) }));
  const r = rowsData[KD_START]!;
  const substrate = ["fs-qty", "fs-evidence", "fs-geom", "fs-feec", "fs-la", "fs-sparse", "fs-solver", "fs-time", "fs-adjoint"];
  return figure({
    name: "kernel",
    live: true,
    className: "fig-kd",
    result: `From text to coupled physics in *one path*: ${kernel.slots} registry slots, ${componentTotals.physics} Components, one System that *books every joule*`,
    hint: "Point at a stage, or step with the arrow keys, to read what it does and where.",
    kind: "repo",
    source: ["code", "registry", "cli"],
    caption: "Both hosts call the same lowering and the same System.",
    chips: [`contract v${kernel.contractVersion}, frozen`, `${kernel.tear.length} tear strategies`, `${kernel.drivers.length} analysis drivers`],
    how: `Each stage names the source that does it, at this commit (the line beside its readout): the \`.fsim\` codec, \`fs-matdb\`'s queries, the \`LoweringRegistry\` and its generated tables in docs/ASSEMBLY_REFERENCE.md (${kernel.groups.map(slotGroup).join(", ")}), the \`Component\` trait in fs-ports, the SystemBuilder's connections (${connections.map((c) => `\`${c.name}\``).join(", ")}), \`System::step\` with its tear strategies (${kernel.tear.join(", ")}), the window ledger, and fs-cli's stages. The System's own doc reads: "a failed step leaves every accepted state, the clock and the ledger untouched". The same System also runs ${kernel.drivers.map((d) => `\`${d}\``).join(", ")}. Underneath sit the shared crates of chapter 02.`,
    body: `<div class="kd"><div class="kd-main"><ol class="kd-rows" tabindex="0" aria-label="The kernel, stage by stage. Arrow keys step through the stages and the two hosts." aria-describedby="kd-ro">${rows}</ol><ul class="kd-hosts" aria-label="Two hosts, one kernel">${hosts}</ul><p class="kd-sub">${substrate.map((c) => `<code>${c}</code>`).join("")}</p></div>
<div class="kd-ro" id="kd-ro" aria-live="polite"><p class="kd-rk" data-k="k">${escape(r.k)}</p><p class="kd-rn" data-k="name">${escape(r.name)}</p><p class="kd-rs" data-k="says">${escape(r.says)}</p><p class="kd-rc"><code data-k="src">${escape(r.src)}</code></p></div>${share("kernel", { rows: rowsData, start: KD_START })}</div>`,
  });
};

/* ---------- Compose, don't enumerate ---------- */
/**
 * The ratchet is drawn twice, and kernel.css shows one: wide from 700 px, narrow below. Each drawing gives every
 * commit a column of its own to point at or tap, the whole height of both panels, and no two columns overlap.
 * - Wide: a time axis. The commits of one day are spread `gap` apart around their day and share one bracket, so a
 *   column is at least 32 units wide: 24 px where the wide drawing is narrowest (578 px, the side column at 1000 px).
 * - Narrow: the commits evenly in order (an ordinal axis), each day's under one bracket. The drawing is 300 units wide
 *   and shown 290 to 450 px wide, so its 12-unit labels read at 11 px or more on a phone and every column is 35 units.
 */
interface RatchetLayout {
  name: "w" | "n";
  w: number;
  h: number;
  /** The plot's left and right edges (the y labels sit left of `l`). */
  l: number;
  r: number;
  /** The entry points' panel: its heading's baseline, its top gridline and its zero; then the Components' panel. */
  wHead: number;
  wTop: number;
  wZero: number;
  cHead: number;
  cTop: number;
  cZero: number;
  /** The days' brackets and the dates under them. */
  bracket: number;
  dates: number;
  /** Wide only: the least distance between two commits of one day. */
  gap?: number;
}
const RT_WIDE: RatchetLayout = { name: "w", w: 760, h: 252, l: 54, r: 18, wHead: 20, wTop: 18, wZero: 98, cHead: 130, cTop: 134, cZero: 220, bracket: 229, dates: 246, gap: 32 };
const RT_NARROW: RatchetLayout = { name: "n", w: 300, h: 262, l: 44, r: 8, wHead: 14, wTop: 26, wZero: 92, cHead: 120, cTop: 132, cZero: 222, bracket: 236, dates: 255 };
const ratchetSvg = (L: RatchetLayout) => {
  const pts = ratchet.points;
  const right = L.w - L.r;
  let xs: number[];
  if (L.name === "n") {
    const slot = (right - L.l) / pts.length;
    xs = pts.map((_, i) => L.l + (i + 0.5) * slot);
  } else {
    const gap = L.gap!;
    const day = (s: string) => Date.parse(`${s}T00:00:00Z`) / 86_400_000;
    const d0 = day(pts[0]!.date);
    const d1 = Math.max(day(pts[pts.length - 1]!.date), d0 + 1);
    const lo = L.l + 4;
    const hi = right - 4;
    // Each commit at its day, those of one day spread around it in order; then pushed apart left to right, and
    // back from the right edge, so neighbours are never closer than `gap` and every commit stays on the plot.
    xs = pts.map((p, i) => {
      const same = pts.filter((q) => q.date === p.date);
      const k = pts.slice(0, i).filter((q) => q.date === p.date).length;
      return lo + ((day(p.date) - d0) / (d1 - d0)) * (hi - lo) + (k - (same.length - 1) / 2) * gap;
    });
    for (let i = 0; i < xs.length; i++) xs[i] = Math.max(xs[i]!, i ? xs[i - 1]! + gap : lo);
    for (let i = xs.length - 1; i >= 0; i--) xs[i] = Math.min(xs[i]!, i < xs.length - 1 ? xs[i + 1]! - gap : hi);
    if (xs[0]! < lo) throw Error(`The ratchet has ${pts.length} commits, too many to keep ${gap} units apart in its wide drawing (src/chapters/kernel.ts)`);
  }
  const top = Math.ceil(Math.max(...pts.map((p) => p.withFns)) / 500) * 500;
  const cmax = Math.ceil(Math.max(...pts.map((p) => p.components)) / 50) * 50;
  const yW = (v: number) => L.wTop + (1 - v / top) * (L.wZero - L.wTop);
  const yC = (v: number) => L.cTop + (1 - v / cmax) * (L.cZero - L.cTop);
  const line = (ys: number[]) => `M${xs.map((x, i) => `${f1(x)} ${f1(ys[i]!)}`).join("L")}`;
  // Each commit's column runs halfway to its neighbours (to the plot's edges at the ends).
  const edge = (i: number) => (i <= 0 ? L.l - (L.name === "w" ? 14 : 0) : i >= xs.length ? right + (L.name === "w" ? 14 : 0) : (xs[i - 1]! + xs[i]!) / 2);
  const hitTop = L.wTop - 8;
  const hitBottom = L.cZero + 6;
  // The figure starts on the last commit (this page's): marked here too, so the page is the same before the
  // script mounts, without JavaScript and in print.
  const dots = pts
    .map(
      (p, i) =>
        `<g class="rt-p${i === pts.length - 1 ? " on" : ""}" data-i="${i}"><rect class="rt-hit" x="${f1(edge(i))}" y="${hitTop}" width="${f1(edge(i + 1) - edge(i))}" height="${hitBottom - hitTop}"/><circle class="rt-w" cx="${f1(xs[i]!)}" cy="${f1(yW(p.withFns))}" r="4.5"/><circle class="rt-c" cx="${f1(xs[i]!)}" cy="${f1(yC(p.components))}" r="4.5"/></g>`,
    )
    .join("");
  const grid =
    [0, top / 2, top].map((v) => `<line x1="${L.l}" x2="${right}" y1="${f1(yW(v))}" y2="${f1(yW(v))}"/><text x="${L.l - 8}" y="${f1(yW(v) + 4)}" text-anchor="end">${grouped(v)}</text>`).join("") +
    [0, cmax / 2, cmax].map((v) => `<line x1="${L.l}" x2="${right}" y1="${f1(yC(v))}" y2="${f1(yC(v))}"/><text x="${L.l - 8}" y="${f1(yC(v) + 4)}" text-anchor="end">${v}</text>`).join("");
  // One date per day, under a bracket spanning that day's commits (a tick under a day with one).
  const days = [...new Set(pts.map((p) => p.date))].map((d) => {
    const at = pts.flatMap((p, i) => (p.date === d ? [xs[i]!] : []));
    return { d, a: Math.min(...at), b: Math.max(...at) };
  });
  // Two days side by side (the last ratchet commit and this page's, a day apart) would print their dates over each
  // other: each date is moved just far enough from its neighbours, at the largest size kernel.css sets it in this
  // drawing (14.5 units wide, 12 narrow; JetBrains Mono, 0.6 em a character), and kept on the drawing.
  const need = 5 * 0.6 * (L.name === "w" ? 14.5 : 12) + 6;
  const cs = days.map((x) => (x.a + x.b) / 2);
  for (let i = 1; i < cs.length; i++) cs[i] = Math.max(cs[i]!, cs[i - 1]! + need);
  for (let i = cs.length - 1; i >= 0; i--) cs[i] = Math.min(cs[i]!, i === cs.length - 1 ? L.w - need / 2 : cs[i + 1]! - need);
  if (cs[0]! < need / 2) throw Error(`The ratchet's ${L.name === "w" ? "wide" : "narrow"} drawing has ${days.length} days, too many dates to print apart (src/chapters/kernel.ts)`);
  const dates = days
    .map(({ d, a, b }, i) => {
      const mark = a === b ? `M${f1(a)} ${L.bracket - 5}V${L.bracket}` : `M${f1(a - 9)} ${L.bracket - 4}V${L.bracket}H${f1(b + 9)}V${L.bracket - 4}`;
      return `<path class="rt-br" d="${mark}"/><text x="${f1(cs[i]!)}" y="${L.dates}" text-anchor="middle">${d.slice(5)}</text>`;
    })
    .join("");
  const headX = L.name === "w" ? L.l + 6 : 0;
  return `<svg class="rt-svg rt-s${L.name}" viewBox="0 0 ${L.w} ${L.h}" aria-hidden="true"><g class="rt-g">${grid}${dates}</g><text class="rt-lab w" x="${headX}" y="${L.wHead}">*_with_* pairing entry points in fs-couple</text><text class="rt-lab c" x="${headX}" y="${L.cHead}">Physics Components behind the contract</text><path class="rt-lw" d="${line(pts.map((p) => yW(p.withFns)))}"/><path class="rt-lc" d="${line(pts.map((p) => yC(p.components)))}"/>${dots}</svg>`;
};
const ratchetFigure = () => {
  const pts = ratchet.points;
  const svg = ratchetSvg(RT_WIDE) + ratchetSvg(RT_NARROW);
  // What each commit did to the counts (the commits' own subjects are long and name internal work; the numbers speak).
  // The two counts the figure draws, and nothing else: the entry points and the physics Components.
  const said = (p: (typeof pts)[number], i: number) => {
    if (i === 0) return "The ratchet's first commit under the count it enforces today.";
    const dc = p.components - pts[i - 1]!.components;
    const head = p.head ? "This page's commit" : "The ratchet file changed";
    return `${head}${dc ? `: ${dc > 0 ? "+" : "−"}${Math.abs(dc)} physics Components` : ""}; entry points held at ${grouped(p.withFns)}.`;
  };
  const rows = pts.map((p, i) => ({ date: p.date, sha: p.sha, subject: said(p, i), w: grouped(p.withFns), c: String(p.components) }));
  const r = rows[rows.length - 1]!;
  return figure({
    name: "ratchet",
    live: true,
    className: "fig-rt",
    result: `Pairing entry points held at *${grouped(first.withFns)}* since the rule; physics Components behind the contract went from *${first.components} to ${last.components}*`,
    hint: "Point at or tap a commit to read it.",
    kind: "repo",
    source: ["ratchet", "code"],
    caption: "Every commit that changed the ratchet, and this page's commit.",
    chips: [`${pts.length} commits`, ratchetFlat ? "never rose" : "rose", `${migrations} families migrated`],
    how: `AGENTS.md's first operating rule (${ratchet.agreed}): coupled capability lands only as a Component, a connection or interface law, or a description with an oracle, never as a new \`*_with_*\` entry point, because "each one is a cell of a physics × integrator × controller matrix that has no end". \`xtask check-enumeration\` counts those entry points in fs-couple and fs-material and compares them with \`${RATCHET_FILE}\`; a count may not rise. The line is that file at every commit that changed it (\`git log\`), under its current counting rule (schema v2), plus this page's commit; the physics Components are counted at each of those commits by chapter 01's rule, without the browser demos' own, as the hero counts them. Between ${ratchet.before.from} and ${ratchet.before.to}, before the rule, \`crates/fs-couple/src\` gained ${ratchet.before.gained} lines of pairings; the ${grouped(last.lines)} lines that remain are kept as regression oracles while their families move to Components (${migrations} so far, in \`data/validation/migration_ledger.jsonl\`). Commits made on one day are spread apart under one bracket so each can be picked; on a phone the commits are spaced evenly in order, each day under its bracket.`,
    body: `<div class="rt"><div class="rt-plot" tabindex="0" role="group" aria-label="Pairing entry points and Components, commit by commit. Arrow keys step through the commits." aria-describedby="rt-ro">${svg}</div><div class="rt-ro" id="rt-ro" aria-live="polite"><p class="rt-rk"><span data-k="date">${r.date}</span> · <code data-k="sha">${r.sha}</code></p><p class="rt-rs" data-k="subject">${escape(r.subject)}</p><dl><div><dt>Entry points</dt><dd data-k="w">${r.w}</dd></div><div><dt>Components</dt><dd data-k="c">${r.c}</dd></div></dl></div>${share("ratchet", { rows, start: rows.length - 1 })}</div>`,
  });
};

export function renderKernel() {
  return (
    chapterOpen(kernelCh) +
    section({
      id: "contract",
      eyebrow: "The composition kernel",
      title: "From a description to *coupled physics*.",
      kicker: "One path for every device: admitted with its units and cards, lowered through a registry into Components, connected port to port, and stepped together by one System that keeps the books.",
      more: ["The Component contract", blob("docs/COMPONENT_CONTRACT_V1.md")],
      body: kernelFigure(),
    }) +
    section({
      id: "compose",
      eyebrow: "Compose, don't enumerate",
      title: "New coupling is *a connection*, not pairing code.",
      kicker: "A routine for every pair of physics is a matrix with no end, so FrankenSim's rule forbids adding one: the count of pairing entry points may never rise, and coupling lands as Components and connections.",
      more: ["AGENTS.md, rule 1", blob("AGENTS.md")],
      body: ratchetFigure(),
    }) +
    section({
      id: "ledger",
      eyebrow: "Conservation",
      title: "Every joule *accounted for*.",
      kicker: `Every joule is booked as it crosses a port, and at the end of a run the books close: the largest residual of ${residuals.length} receipted runs is ${(worstResidual.j * 1e3).toFixed(1)} millijoules, in a run that gives off ${worstResidual.heat} of heat.`,
      body: ledgerFigure(),
    }) +
    chapterClose
  );
}
