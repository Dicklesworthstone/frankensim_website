/**
 * 08 Built on it: the live sub-sites (machines.ts), the projects that build on FrankenSim (the constellation), three
 * of them up close, and FrankenSim's own applications. Every number is read when the site is built: the projects from their own
 * repositories (src/world.ts), the applications from the FrankenSim checkout.
 */
import { capabilities, fins, LEVEL_NAMES, maturity } from "../data";
import { escape } from "../layout";
import { chapterClose, chapterOpen, copy, figure, grouped, icon, pct, powers, section, share, type Chapter } from "../parts";
import { jazz, KITCHEN_GRADES, mining, ownApps, projects, robotics, TAKES, takeCounts, WIRING, wiringCounts, type Project, type Take, type Wiring } from "../world";
import { STUDIOS } from "../studios";
import { machineSites, renderMachines } from "./machines";
import { renderStudios } from "./studios";

/** "4 link its crates", "1 pins a commit": a group's count and what its projects do, agreeing in number. */
const PHRASE: Record<Wiring, [one: string, many: string]> = {
  link: ["links its crates", "link its crates"],
  copy: ["copies audited files", "copy audited files"],
  pin: ["pins a commit", "pin a commit"],
};
const wired = (w: Wiring) => `${wiringCounts[w]} ${PHRASE[w][wiringCounts[w] === 1 ? 0 : 1]}`;
/** Whether any project shown runs FrankenSim's pinned binary (the drawing's ring and the legend's key). */
const anyBinary = projects.some((p) => p.binary);

const n = projects.length;
const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
const spell = (k: number) => words[k] ?? String(k);
/** 1.14207527e-12 → "1.14×10^−12" (parts.ts `powers` sets the exponent). */
const sci = (x: number, d = 2) => {
  const [m, e] = x.toExponential(d).split("e");
  return `${m}×10^${Number(e) < 0 ? "−" : ""}${Math.abs(Number(e))}`;
};
const nnz = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(1)}M` : grouped(x));

/** The colour each thing FrankenSim gives is drawn in, wherever it appears. */
export const TAKE_COLOUR: Record<Take, string> = {
  physics: "#fb7185",
  "deterministic math": "#38bdf8",
  evidence: "#a3e635",
  "sparse solvers": "#fbbf24",
  "certified geometry": "#c084fc",
  "material cards": "#2dd4bf",
};
const TAKE_SHORT: Record<Take, string> = {
  physics: "physics",
  "deterministic math": "det. math",
  evidence: "evidence",
  "sparse solvers": "sparse",
  "certified geometry": "geometry",
  "material cards": "cards",
};
const WIRE_DASH: Record<Wiring, string> = { link: "", copy: "7 6", pin: "1.5 6" };

/** What a project's count means, in words: "links 64 FrankenSim crates". */
const countLine = (p: Project) =>
  p.wiring === "link"
    ? `links ${p.count} FrankenSim crate${p.count === 1 ? "" : "s"}${p.binary ? " and runs its pinned binary" : ""}`
    : p.wiring === "copy"
      ? `copies ${p.count} audited FrankenSim file${p.count === 1 ? "" : "s"}`
      : `pins FrankenSim at commit ${p.rev.slice(0, 8)}${p.planned ? " (planned)" : ""}`;

/* ---------- The opener's picture: what the projects take ---------- */
const takeChart = () => {
  const rows = [...takeCounts].sort((a, b) => b[1] - a[1]);
  return `<div class="op-vis"><p class="op-head"><span>What ${n} projects take from FrankenSim</span><span class="op-src">read from their repos</span></p><div class="op-art wt"><ul class="wt-list">${rows
    .map(
      ([t, k]) =>
        `<li style="--k:${TAKE_COLOUR[t]};--w:${((k / n) * 100).toFixed(1)}%"><span class="wt-name">${escape(t)}</span><span class="wt-bar" aria-hidden="true"><i></i></span><b>${k}<small>/${n}</small></b></li>`,
    )
    .join("")}</ul></div><p class="op-cap">${(["link", "copy", "pin"] as Wiring[])
    .map((w) => `<span class="op-k wk-${w}"><b>${wiringCounts[w]}</b> ${PHRASE[w][wiringCounts[w] === 1 ? 0 : 1]}</span>`)
    .join("")}</p></div>`;
};

/* ---------- The constellation ---------- */
/** One small square per thing a project takes, each a `<use>` of a square defined once per drawing. */
const pipDefs = (prefix: string) => `<defs>${TAKES.map((t, i) => `<rect id="${prefix}${i}" width="7" height="7" rx="1.6" fill="${TAKE_COLOUR[t]}"/>`).join("")}</defs>`;
const pips = (prefix: string, p: Project, x: number, y: number, anchor: "start" | "middle" | "end") => {
  const w = 9;
  const total = p.takes.length * w - 2;
  const x0 = anchor === "start" ? x : anchor === "end" ? x - total : x - total / 2;
  return p.takes.map((t, i) => `<use href="#${prefix}${TAKES.indexOf(t)}" x="${Math.round(x0 + i * w)}" y="${Math.round(y)}"/>`).join("");
};
/** A node's name for a screen reader; picking it reads the rest into the readout, which is announced. */
const ariaOf = (p: Project) => escape(`${p.name}, ${WIRING[p.wiring][0]}`);
const r1 = (v: number) => (Math.round(v * 10) / 10).toString();

/** The wide drawing: FrankenSim in the middle, the projects on an ellipse, grouped by how they are wired. */
function wideConstellation() {
  const W = 1000;
  const H = 500;
  const cx = W / 2;
  const cy = H / 2;
  const rx = 318;
  const ry = 212;
  // Links take the left half, copies the upper right, pins the lower right: each group an unbroken arc. Starting
  // half a step past the bottom keeps every node off the vertical axis, so each label runs away from its neighbour.
  const order = (["link", "copy", "pin"] as Wiring[]).flatMap((w) => projects.filter((p) => p.wiring === w));
  const start = Math.PI / 2 + Math.PI / order.length;
  const nodes = order.map((p, i) => {
    const a = start + (i / order.length) * 2 * Math.PI;
    return { p, i: projects.indexOf(p), x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a), c: Math.cos(a) };
  });
  const edges = nodes
    .map(({ p, x, y }) => {
      // A gentle bow keeps the edges apart near the hub.
      const mx = (cx + x) / 2 + (y - cy) * 0.08;
      const my = (cy + y) / 2 - (x - cx) * 0.08;
      return `<path class="ce ce-${p.wiring}" d="M${cx} ${cy}Q${r1(mx)} ${r1(my)} ${r1(x)} ${r1(y)}"${WIRE_DASH[p.wiring] ? ` stroke-dasharray="${WIRE_DASH[p.wiring]}"` : ""}/>`;
    })
    .join("");
  const labels = nodes
    .map(({ p, i, x, y, c }) => {
      const anchor = c < 0 ? "end" : "start";
      const dx = anchor === "end" ? -14 : 14;
      const ty = y - 2;
      return `<g class="cn${i === 0 ? " on" : ""}" data-i="${i}" tabindex="0" role="button" aria-label="${ariaOf(p)}"><circle class="cn-hit" cx="${r1(x)}" cy="${r1(y)}" r="22"/><circle class="cn-dot cd-${p.wiring}" cx="${r1(x)}" cy="${r1(y)}" r="${p.binary ? 8.5 : 7}"/>${p.binary ? `<circle class="cn-ring" cx="${r1(x)}" cy="${r1(y)}" r="13"/>` : ""}<text class="cn-name" x="${r1(x + dx)}" y="${r1(ty)}" text-anchor="${anchor}">${escape(p.name)}</text>${pips("pw", p, x + dx, ty + 7, anchor)}</g>`;
    })
    .join("");
  const hub = `<g class="hub"><circle cx="${cx}" cy="${cy}" r="62" class="hub-halo"/><rect x="${cx - 74}" y="${cy - 25}" width="148" height="50" rx="14" class="hub-box"/><text x="${cx}" y="${cy + 7}" text-anchor="middle" class="hub-name">FrankenSim</text></g>`;
  return `<svg class="cst cst-w" viewBox="0 0 ${W} ${H}" role="group" aria-label="${n} projects around FrankenSim, grouped by how each is wired to it">${pipDefs("pw")}${edges}${hub}${labels}</svg>`;
}

/** The narrow drawing's dashes, a little tighter than the wide one's. */
const dash = (w: Wiring) => (w === "copy" ? ' stroke-dasharray="5 4"' : w === "pin" ? ' stroke-dasharray="1.5 4"' : "");
/** The narrow drawing: FrankenSim at the top, each group a branch, one project per row. */
function narrowConstellation() {
  const W = 360;
  // 35 units a row: on a 320 px screen the drawing is scaled to about 0.70 (34 units measured 23.7 px), so a row is
  // about 24.4 px and each project's link keeps WCAG 2.2's 24 px minimum target size.
  const row = 35;
  const head = 30;
  let y = 84;
  const parts: string[] = [];
  const hubX = 30;
  parts.push(`<g class="hub"><rect x="8" y="10" width="150" height="40" rx="11" class="hub-box"/><text x="83" y="36" text-anchor="middle" class="hub-name sm">FrankenSim</text></g>`);
  for (const w of ["link", "copy", "pin"] as Wiring[]) {
    const group = projects.filter((p) => p.wiring === w);
    const top = y;
    parts.push(`<text class="cg" x="${hubX + 18}" y="${y + 4}">${escape(wired(w))}</text>`);
    y += head;
    for (const p of group) {
      const i = projects.indexOf(p);
      parts.push(
        `<g class="cn${i === 0 ? " on" : ""}" data-i="${i}" tabindex="0" role="button" aria-label="${ariaOf(p)}"><rect class="cn-hit" x="${hubX}" y="${y - 17}" width="${W - hubX}" height="${row}"/><path class="ce ce-${w}" d="M${hubX} ${y - 6}h22"${dash(w)}/><circle class="cn-dot cd-${w}" cx="${hubX + 28}" cy="${y - 6}" r="${p.binary ? 6 : 5}"/>${p.binary ? `<circle class="cn-ring" cx="${hubX + 28}" cy="${y - 6}" r="9.5"/>` : ""}<text class="cn-name sm" x="${hubX + 42}" y="${y - 1}">${escape(p.name)}</text>${pips("pn", p, W - 6, y - 12, "end")}</g>`,
      );
      y += row;
    }
    // The branch: from the hub down to this group's last row, in the group's line.
    parts.unshift(`<path class="ce ce-${w}" d="M${hubX} ${w === "link" ? 50 : top - 16}V${y - row - 6}"${dash(w)}/>`);
    y += 14;
  }
  const H = y - 6;
  return `<svg class="cst cst-n" viewBox="0 0 ${W} ${H}" role="group" aria-label="${n} projects that build on FrankenSim, grouped by how each is wired to it">${pipDefs("pn")}${parts.join("")}</svg>`;
}

/** The readout: the project picked in the drawing (the first, until a reader picks another). */
const readout = (p: Project) => `<div class="cr" aria-live="polite">
<p class="cr-top"><b class="cr-name" data-k="name">${escape(p.name)}</b><span class="cr-wire wk-${p.wiring}" data-k="wire">${escape(countLine(p))}</span><a class="cr-site" data-k="site" href="${p.site ?? "#featured"}"${p.site ? "" : " hidden"}><span data-k="site-t">${p.site ? escape(p.site.replace("https://", "")) : ""}</span>${icon("out")}</a></p>
<p class="cr-role" data-k="role">${escape(p.role)}</p>
<ul class="cr-takes" data-k="takes">${p.takes.map((t) => `<li style="--k:${TAKE_COLOUR[t]}">${escape(t)}</li>`).join("")}</ul></div>`;

const legend = () =>
  `<div class="cst-legend"><ul class="cl-wire">${(["link", "copy", "pin"] as Wiring[])
    .map(
      (w) =>
        `<li class="wk-${w}"><svg viewBox="0 0 40 8" aria-hidden="true"><path d="M2 4h36"${WIRE_DASH[w] ? ` stroke-dasharray="${WIRE_DASH[w]}"` : ""}/></svg><b>${wiringCounts[w]}</b> ${escape(PHRASE[w][wiringCounts[w] === 1 ? 0 : 1])}</li>`,
    )
    .join("")}${anyBinary ? `<li class="cl-bin"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3.6"/><circle cx="8" cy="8" r="6.6" fill="none"/></svg>runs its pinned binary</li>` : ""}</ul><ul class="cl-takes">${TAKES.map(
    (t) => `<li style="--k:${TAKE_COLOUR[t]}">${escape(TAKE_SHORT[t])}</li>`,
  ).join("")}</ul></div>`;

const constellationFigure = () =>
  figure({
    name: "constellation",
    live: true,
    className: "fig-cst",
    result: `*${n} projects* build on FrankenSim: ${wired("link")}, ${wired("copy")}, ${wired("pin")}.`,
    hint: "Point at a project, or tap it, to read what it takes.",
    source: ["projects"],
    body: `<div class="cst-plot">${wideConstellation()}${narrowConstellation()}</div>${readout(projects[0]!)}${legend()}${share(
      "constellation",
      projects.map((p) => ({ name: p.name, wire: p.wiring, line: countLine(p), role: p.role, takes: p.takes.map((t) => [t, TAKE_COLOUR[t]]), site: p.site ?? "" })),
    )}`,
    caption: "Each project read at its own commit when this page was built.",
    chips: [`${n} projects`, `${wiringCounts.link} · ${wiringCounts.copy} · ${wiringCounts.pin}`, "HEAD of each repo"],
    how: `The build reads the repositories in the projects folder beside FrankenSim, once each: the checkout named after its GitHub repository, at its commit at HEAD (clones and worktrees beside it are skipped). Only projects that are public on GitHub are counted and shown. **Links its crates:** a Cargo.toml declares \`fs-*\` crates from a FrankenSim checkout or from FrankenSim's git URL at a pinned commit; the count is every crate declared, and "what it takes" reads the crates it builds by default. **Copies audited files:** rows of \`registries/lifts.toml\` that cite a FrankenSim file with its hash (SHA-256 or git blob); the count is files. **Pins a commit:** rows of \`franken-stack.lock\` that pin FrankenSim at a commit to run its binary or read its data, with nothing linked or copied.${anyBinary ? " **Runs its pinned binary:** `pins/frankensim.json`, a FrankenSim binary checked by its BLAKE3 before every run." : ""} What each crate gives: physics (FrankenSim's L3 Flux crates and its CLI), deterministic math (\`fs-math\`, \`fs-rand\`, \`fs-ad\`, \`fs-ga\`), evidence (\`fs-evidence\`, \`fs-vvreg\`, \`fs-blake3\`, \`fs-qty\`, \`fs-ledger\` and the like), sparse solvers (\`fs-sparse\`), certified geometry (\`fs-ivl\`, \`fs-rep-*\`, \`fs-query\`), material cards (\`fs-matdb\`, or a pinned data posture). The one-line roles are written against each repository's README.`,
  });

/* ---------- The three featured projects ---------- */
const fact = (value: string, label: string) => `<li><b>${powers(escape(value))}</b><span>${copy(label)}</span></li>`;
const pic = (img: typeof robotics.image, alt: string) =>
  `<img src="${img.url}" width="${img.width}" height="${img.height}" alt="${escape(alt)}" loading="lazy" decoding="async">`;

const hz = (x: number) => (x >= 1000 ? `${(x / 1000).toFixed(1)} kHz` : `${Math.round(x)} Hz`);
const metres = (x: number) => String(Number(x.toFixed(2)));
/**
 * JazzChords.org's soundboard, drawn from its pack: the board to scale with its ribs (equally spaced, as the
 * generator places them), and how many of its modes fall in each band from the lowest to the highest.
 */
const soundboardDrawing = () => {
  const b = jazz.board;
  const w = 188;
  const h = Math.round((w * b.widthM) / b.lengthM);
  const x0 = 22;
  const y0 = 56;
  const ribs = Array.from({ length: b.ribCount }, (_, i) => x0 + (w * (i + 1)) / (b.ribCount + 1));
  const px0 = 246;
  const pw = 214;
  const base = 56 + h;
  const peak = Math.max(...jazz.bands);
  const bw = pw / jazz.bands.length;
  const lo = Math.log10(jazz.lowHz);
  const hi = Math.log10(jazz.highHz);
  const at = (f: number) => px0 + (pw * (Math.log10(f) - lo)) / (hi - lo);
  const bars = jazz.bands.map((k, i) => (k ? `M${r1(px0 + i * bw + 0.5)} ${base}v-${r1((k / peak) * (h - 20))}h${r1(bw - 1)}V${base}z` : "")).join("");
  const ticks = [100, 1000, 10000]
    .filter((f) => f > jazz.lowHz && f < jazz.highHz)
    .map((f) => `<path class="dr-tick" d="M${r1(at(f))} ${base}v5"/><text x="${r1(at(f))}" y="${base + 18}" text-anchor="middle" class="dr-s">${f >= 1000 ? `${f / 1000} kHz` : `${f} Hz`}</text>`)
    .join("");
  return `<svg class="fc-draw" viewBox="0 0 480 264" role="img" aria-label="A ${metres(b.lengthM)} by ${metres(b.widthM)} metre soundboard with ${b.ribCount} ribs, and its ${grouped(jazz.modes)} modes from ${hz(jazz.lowHz)} to ${hz(jazz.highHz)}, counted band by band.">
<defs><pattern id="dr-mesh" width="${r1(w / 30)}" height="${r1(h / 12)}" patternUnits="userSpaceOnUse" x="${x0}" y="${y0}"><path d="M0 0H${r1(w / 30)}M0 0V${r1(h / 12)}" class="dr-mesh"/></pattern></defs>
<text x="${x0}" y="36" class="dr-t">${metres(b.lengthM)} × ${metres(b.widthM)} m</text>
<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="3" class="dr-board"/><rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="url(#dr-mesh)"/>
<path class="dr-rib" d="${ribs.map((x) => `M${r1(x)} ${y0 + 3}V${y0 + h - 3}`).join("")}"/>
<text x="${x0}" y="${base + 18}" class="dr-s">${b.ribCount} ribs · ${b.bridgeCount} maple bridges</text>
<text x="${px0}" y="36" class="dr-t">${grouped(jazz.modes)} modes</text>
<path class="dr-bar" d="${bars}"/><path class="dr-axis" d="M${px0} ${base}h${pw}"/>${ticks}</svg>`;
};

const featured = () => {
  const r = robotics;
  const m = mining;
  const j = jazz;
  const card = (o: { id: string; accent: string; page: string; kicker: string; title: string; line: string; facts: string; media: string; credit: string; go?: [string, string] }) =>
    `<li class="fc" id="fc-${o.id}" style="--mc:${o.accent};--mc-page:${o.page}"><div class="fc-pic">${o.media}</div><div class="fc-body"><p class="fc-kick">${copy(o.kicker)}</p><h4 class="fc-title">${escape(o.title)}</h4><p class="fc-line">${copy(o.line)}</p><ul class="fc-facts">${o.facts}</ul><p class="fc-foot"><span class="fc-credit">${copy(o.credit)}</span>${o.go ? `<a class="fc-go" href="${o.go[1]}">${escape(o.go[0])}${icon("out")}</a>` : ""}</p></div></li>`;
  return `<ul class="featured">${[
    card({
      id: "robotics",
      accent: "#4ade80",
      page: "#06100b",
      kicker: `FrankenRobotics · links ${r.count} crates`,
      title: "The referee for robot design.",
      line: `AI agents search every robot body that could do a job; FrankenSim's dynamics are the referee that the fast ${r.fastTiers.join(", ").replace(/, ([^,]*)$/, " and $1")} tiers answer to.`,
      facts:
        fact(`${r.ulp} ULP`, `A ${r.actuators}-actuator, ${r.links}-link Unitree G1 humanoid, ${grouped(r.steps)} steps at ${r.dt[0]}/${r.dt[1]} s, matched bit for bit against a fingerprint taken inside FrankenSim.`) +
        fact(`${r.fastTiers.length} fast tiers`, "rank below the referee: a GPU or batch answer stays provisional until FrankenSim's agrees.") +
        fact(`${r.count} crates`, "of FrankenSim declared, from geometric algebra and autodiff to the crash-safe run ledger."),
      media: pic(r.image, "A crowd of robot designs (humanoids, quadrupeds, arms and wheeled bases) lit in green, from FrankenRobotics' own site."),
      credit: "Picture: FrankenRobotics' own render",
      go: ["frankenrobotics.com", r.site!],
    }),
    card({
      id: "mining",
      accent: "#f5a524",
      page: "#100b05",
      kicker: `FrankenMining · copies ${m.count} audited files`,
      title: "One answer on every chip, down to the mine.",
      line: "A system of record for gold and copper miners certifies pit volumes and block models on FrankenSim's exact geometry, sparse solvers and deterministic math.",
      facts:
        fact(`${m.families}/${m.families}`, `calculation families give byte-identical digests on Intel Linux and ARM macOS, in ${m.legs} CI legs.`) +
        fact(`${m.answers}`, `answers that differed between the two chips agree once FrankenSim's deterministic \`atan2\` replaces the platform's.`) +
        fact(`${nnz(m.minelib.maxNnz)}`, `nonzeros in the largest of ${m.minelib.instances} MineLib open-pit problems, all solved on FrankenSim's sparse core, every certified gap under 10^−4.`),
      media: pic(m.image, "An open-pit mine with its benches, haul roads and stockpiles, rendered in warm sand tones, from FrankenMining's own site."),
      credit: "Picture: FrankenMining's own render",
      go: ["frankenmining.com", m.site!],
    }),
    card({
      id: "piano",
      accent: "#e8b860",
      page: "#0b0c14",
      kicker: `JazzChords.org · links ${j.count} crates`,
      title: "A concert grand, from the soundboard up.",
      line: "A jazz chord studio is building a sample-free physical piano. Its soundboard comes from FrankenSim's plate, modal and sparse solvers, computed mode by mode and checked into the engine.",
      facts:
        fact(grouped(j.modes), `modes of a ${metres(j.board.lengthM)} × ${metres(j.board.widthM)} m soundboard with ${j.board.ribCount} ribs and ${j.board.bridgeCount} maple bridges, from ${hz(j.lowHz)} to ${hz(j.highHz)}.`) +
        fact(grouped(j.freeDofs), `degrees of freedom on ${grouped(j.triangles)} plate triangles, solved in ${j.slices} certified frequency slices, each mode's residual at most ${sci(j.residual, 1)}.`) +
        fact("SHA-256", `binds the pack to its FrankenSim commit and every input, and a test holds the piano engine to it.`),
      media: soundboardDrawing(),
      credit: "Drawn from its soundboard pack",
      go: ["jazzchords.org", j.site!],
    }),
  ].join("")}</ul>
<details class="fig-how solo"><summary>How we measured</summary><p class="fig-how-body">${copy(
    `Read from each repository at its commit at HEAD. **FrankenRobotics:** \`${r.files.digest}\` (the G1 model, steps, step size and the "bit-exact (${r.ulp} ULP)" parity rule; captured inside FrankenSim at \`${r.pin}\` on ${r.captured}), and \`${r.files.tiers}\` (the tier order: static checks, then the referee, then the fast ${r.fastTiers.join(", ")} tiers). Its referee simulates the humanoid's articulated dynamics in one world, without contact; the robots run in simulation. **FrankenMining:** \`${m.files.gate}\` and \`${m.files.families}\` (${m.families} families, ${m.legs} CI legs: ${m.targets.join(" and ")}, debug and release), \`${m.files.delta}\` (${m.answers} answers in ${m.rows} of ${grouped(m.queries)} winding queries differed by up to ${m.maxDiff} between the hosts with the platform's \`atan2\`) and \`${m.files.pdlp}\` (${m.minelib.instances} MineLib CPIT relaxations at a stopping tolerance of ${m.minelib.eps}, worst certified gap ${m.minelib.worstGap.toExponential(1)}, measured on one machine). It takes FrankenSim's math, geometry and solvers; its geotechnics are its own. **JazzChords.org:** \`${j.files.pack}\` (the board, the ${grouped(j.modes)} modes, and the solve's degrees of freedom, triangles, certified slices and worst residual, computed with FrankenSim \`${j.commit}\`), \`${j.files.tool}\` (the plate, modal and sparse crates its generator links), \`${j.files.engine}\` (the engine's own note that its soundboard is an offline FrankenSim plate reduction) and \`${j.files.test}\` (the hash test). The soundboard is a reviewed rectangular approximation computed offline; the physical piano is a candidate engine, and the shipping piano keeps its recorded attack until it is approved. The pictures are each site's own render, copied at build time: ${r.image.from} (SHA-256 \`${r.image.sha256.slice(0, 16)}…\`) and ${m.image.from} (\`${m.image.sha256.slice(0, 16)}…\`).`,
  )}</p></details>`;
};

/* ---------- FrankenSim's own applications ---------- */
const levelOf = (id: string) => capabilities.find((c) => c.id === id)?.level ?? "";
const badge = (id: string) => {
  const l = levelOf(id);
  return l === "L4" || l === "L5" || l === "L3" || l === "L2" ? `<span class="oa-level lv-${l}">${LEVEL_NAMES[l]}</span>` : "";
};
const apps = () => {
  const k = ownApps.kitchen;
  const tiles: { name: string; cmd: string; value: string; label: string; to: string; level: string; ic: Parameters<typeof icon>[0] }[] = [
    {
      name: "Electronics cooling",
      cmd: "frankensim cooling-cht",
      value: pct(fins.acceptance_envelope.observed_max_rel, 2),
      label: `worst error against a published fin experiment, ${maturity.validated.fitted} fitted parameters`,
      to: "#fins",
      level: badge("cli.cooling-cht"),
      ic: "chip",
    },
    {
      name: "Commercial kitchens",
      cmd: `frankensim kitchen-* ×${k.verbs}`,
      value: `${k.beatNameplate}/${k.scenarios}`,
      label: `held-out lab tests where the model beats the nameplate; energy books close within ${sci(k.energy)}`,
      to: "/kitchen-lab/",
      level: `<span class="oa-level lv-graded">Lab-graded</span>`,
      ic: "flask",
    },
    {
      name: "Electrothermal",
      cmd: "frankensim electrothermal",
      value: `${ownApps.electrothermal.fields.length} fields`,
      label: `${ownApps.electrothermal.fields.join(", ").replace(/, ([^,]*)$/, " and $1")}, solved together from cited data sheets`,
      to: "/docs/capabilities/",
      level: badge("cli.electrothermal"),
      ic: "bolt",
    },
    {
      name: "AC networks",
      cmd: "frankensim acnet",
      value: `${ownApps.acnet.oracles.length}`,
      label: `closed-form oracle families, from Thevenin to a lost neutral, plus ${ownApps.acnet.laws.length} basic laws checked`,
      to: "/docs/capabilities/",
      level: badge("electrical.acnet-linear-phasor"),
      ic: "wave",
    },
    {
      name: "Instruments",
      cmd: "fs-instruments",
      value: `${ownApps.instruments.notes}`,
      label: `notes in ${ownApps.instruments.families} families, graded against real recordings`,
      to: "#instruments",
      level: `<span class="oa-level lv-graded">Graded</span>`,
      ic: "play",
    },
  ];
  const strip = `<ul class="own">${tiles
    .map(
      (t) =>
        `<li><a class="oa" href="${t.to}"><p class="oa-top"><span class="oa-ic">${icon(t.ic)}</span><span class="oa-name">${escape(t.name)}</span></p><p class="oa-meta">${t.level}<code class="oa-cmd">${escape(t.cmd)}</code></p><b class="oa-n">${powers(escape(t.value))}</b><span class="oa-l">${powers(escape(t.label))}</span><span class="oa-go" aria-hidden="true">${icon(t.to.startsWith("#") ? "down" : "right")}</span></a></li>`,
    )
    .join("")}</ul>`;
  return figure({
    name: "apps",
    className: "fig-apps",
    result: `Fins within *${pct(fins.acceptance_envelope.observed_max_rel, 2)}* of a published experiment; *${k.beatNameplate} of ${k.scenarios}* kitchen lab tests beat the nameplate.`,
    hint: "Open one to see it at work.",
    kind: "data",
    source: ["levelc", "kitchen", "maturity", "cli"],
    body: strip,
    chips: [`${k.scenarios} held-out scenarios`, `${k.standards.length} lab test standards`, `${k.closed}/${k.scenarios} books closed`],
    how: `Each command is checked against fs-cli's own verb list at HEAD. **Cooling:** the comparison with Pires-Fonseca and Carrasco-Altemani's fin experiment in \`receipts-v1.jsonl\` (chapter 06). **Kitchens:** the ${k.scenarios} receipts in \`${KITCHEN_GRADES}\`, every one a held-out scenario graded against a published lab test (${k.standards.map((s) => s.toUpperCase().replace(/^ASTM-/, "ASTM ").replace(/^FPT-2013-PAN-COOLING$/, "FPT-2013 pan cooling")).join(", ")}). The model's error is compared with a static nameplate estimate; it is smaller in ${k.beatNameplate} of ${k.scenarios}. ${k.closed} of ${k.scenarios} close their energy and mass books within ${sci(k.energy)} and ${sci(k.mass)} relative. These are design screens, not regulatory certification. **Electrothermal and AC networks:** the fields and the oracle families as each capability's entry in \`capability-maturity.json\` lists them (${ownApps.acnet.oracles.join(", ")}). **Instruments:** the committed grade ledger (chapter 06).`,
  });
};

/* ---------- The chapter ---------- */
const need = (ids: string[]) => {
  for (const id of ids) if (!projects.some((p) => p.id === id)) throw Error(`Chapter 08's thesis or the constellation's kicker names ${id}, which the scan no longer finds`);
};
// The thesis names robots, mines, refineries, railroads, chemistry and a concert grand; the kicker adds forestry.
need(["franken_robotics", "franken_mining", "franken_chemistry", "franken_oil_refining", "franken_railroads", "jazz_chord_progression_editor_html", "franken_forestry"]);

export const world: Chapter = {
  id: "world",
  number: "08",
  label: "Built on it",
  short: "Built on it",
  colour: "#a3e635",
  title: `Built on it: *machines and ${spell(n)} projects*.`,
  thesis: `The proof of a universal engine is what gets built on it: ${machineSites.count} live sites that each couple several kinds of physics, ${spell(STUDIOS.length)} instruments you can play, and robots, mines, refineries, railroads, chemistry and a concert grand built on FrankenSim's physics, math and evidence.`,
  sections: [
    ["machines", "Live sites", `${machineSites.count}`, `${machineSites.wasm} step FrankenSim's own Rust in your browser`],
    ["studios", "Instruments to play", `${STUDIOS.length}`, "Each with a performance to follow in 3D"],
    ["constellation", "Projects built on it", `${n}`, `${wired("link")} · ${wired("copy")} · ${wired("pin")}`],
    ["featured", "A humanoid, bit for bit", `${robotics.ulp} ULP`, `${grouped(robotics.steps)} steps of a ${robotics.actuators}-actuator G1, against FrankenSim's own fingerprint`],
  ],
  art: takeChart(),
};

export function renderWorld() {
  return (
    chapterOpen(world) +
    renderMachines() +
    renderStudios() +
    section({
      id: "constellation",
      eyebrow: "Who builds on it",
      title: "One engine, *many trades*.",
      kicker: "Robotics, mining, chemistry, refining, forestry and music take FrankenSim's crates, copy its audited files or pin it at a commit.",
      body: constellationFigure(),
    }) +
    section({
      id: "featured",
      eyebrow: "Three up close",
      title: "A referee, a mine and a piano, *on one core*.",
      kicker: "Each number below is read from that project's own repository when this page is built.",
      body: featured(),
    }) +
    section({
      id: "own-apps",
      eyebrow: "FrankenSim's own applications",
      title: "Five applications, *one engine*.",
      kicker: "Electronics cooling, commercial kitchens, electrothermal design, AC networks and instruments ship with FrankenSim itself.",
      body: apps(),
    }) +
    chapterClose
  );
}
