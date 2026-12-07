/**
 * 09 Rust: every crate of the repository in one drawing by layer, the dependency rule and the family it allows, and
 * the pace of the work. The close (frame.ts) follows: the verified commands to run a device yourself.
 */
import { activity, beads, capabilities, counts, crates, crateTests, edges, family, history, layerInfo, workspace, xtaskDoc } from "../data";
import { hash } from "../assets";
import { blob, escape, repo, tree } from "../layout";
import { chapterClose, chapterOpen, embed, figure, grouped, icon, section, tabList, tabPanel, type Chapter } from "../parts";

/* ---------- The crates, as the atlas draws them ---------- */
const usedBy = new Map<string, number>();
for (const c of crates) for (const d of c.fsDeps) usedBy.set(d, (usedBy.get(d) ?? 0) + 1);
/** The composition kernel, as capability-maturity.json names its crates. */
const KERNEL = (() => {
  const note = capabilities.find((c) => c.id === "coupled.multiphysics")?.notes ?? "";
  const m = /composition kernel \((fs-[\w-]+(?:\/fs-[\w-]+)+)\)/.exec(note);
  if (!m) throw Error("capability-maturity.json no longer names the composition kernel's crates");
  return m[1]!.split("/");
})();
/** Top to bottom: tools, then Helm down to Substrate, then the utilities every layer may use. */
const STACK = [...layerInfo].reverse();
const byLayer = STACK.map((l) => ({ ...l, crates: crates.filter((c) => c.layer === l.id).sort((a, b) => a.name.localeCompare(b.name)) }));
if (byLayer.reduce((n, l) => n + l.crates.length, 0) !== workspace.crates) throw Error("A crate has a layer the atlas does not draw");
const order = byLayer.flatMap((l) => l.crates);
/** The crate the atlas starts on: the kernel's second crate, else the first. */
const ATLAS_START = Math.max(0, order.findIndex((c) => c.name === KERNEL[1]));
// The figure's script builds each crate's links from its name.
for (const c of order) if (c.dir !== `crates/${c.name}`) throw Error(`${c.name} lives in ${c.dir}, not crates/${c.name}`);
const tests = (c: (typeof crates)[number]) => crateTests[c.dir] ?? 0;
/** A description's first sentence, at most about 160 characters, for the readout. */
const brief = (s: string) => {
  const m = /^(.+?\.)(\s|$)/.exec(s);
  const first = m ? m[1]! : s;
  return first.length <= 165 ? first : first.slice(0, first.lastIndexOf(" ", 158)) + " …";
};
/** Brightness buckets for the two colourings, each with its legend. */
const MODES = {
  tests: { label: "#[test] functions", edges: [1, 20, 100, 400], of: tests },
  used: { label: "crates that depend on it", edges: [1, 3, 8, 25], of: (c: (typeof crates)[number]) => usedBy.get(c.name) ?? 0 },
} as const;
const bucketOf = (v: number, e: readonly number[]) => e.filter((x) => v >= x).length;

interface Layout {
  name: "w" | "n";
  cols: number;
  pitch: number;
  cell: number;
  label: number;
  gap: number;
  font: number;
}
const WIDE: Layout = { name: "w", cols: 28, pitch: 21, cell: 17, label: 132, gap: 9, font: 12.5 };
const NARROW: Layout = { name: "n", cols: 12, pitch: 18, cell: 15, label: 112, gap: 8, font: 11 };
const place = (L: Layout) => {
  const at: [number, number][] = [];
  const rowY: number[] = [];
  const bands: { id: string; y: number; rows: number }[] = [];
  let y = 4;
  let row = 0;
  for (const l of byLayer) {
    const rows = Math.max(1, Math.ceil(l.crates.length / L.cols));
    bands.push({ id: l.id, y, rows });
    for (let r = 0; r < rows; r++) rowY.push(y + r * L.pitch);
    l.crates.forEach((_, k) => at.push([row + Math.floor(k / L.cols), k % L.cols]));
    row += rows;
    y += rows * L.pitch + L.gap;
  }
  return { at, rowY, bands, height: y - L.gap + 4 };
};
const f1 = (x: number) => +x.toFixed(1);
const atlasSvg = (L: Layout) => {
  const { at, rowY, bands, height } = place(L);
  const W = L.label + L.cols * L.pitch;
  const sq = (r: number, c: number, inset = 0) => `M${f1(L.label + c * L.pitch + inset)} ${f1(rowY[r]! + inset)}h${f1(L.cell - 2 * inset)}v${f1(L.cell - 2 * inset)}h${f1(-(L.cell - 2 * inset))}z`;
  const modes = (Object.keys(MODES) as (keyof typeof MODES)[])
    .map((m) => {
      const paths = ["", "", "", "", ""];
      order.forEach((c, i) => (paths[bucketOf(MODES[m].of(c), MODES[m].edges)] += sq(at[i]![0], at[i]![1])));
      return `<g class="at-m at-${m}">${paths.map((d, b) => (d ? `<path class="at-b${b}" d="${d}"/>` : "")).join("")}</g>`;
    })
    .join("");
  const ring = order.map((c, i) => (KERNEL.includes(c.name) ? sq(at[i]![0], at[i]![1], -2) : "")).join("");
  const labels = bands
    .map((b) => {
      const l = byLayer.find((x) => x.id === b.id)!;
      const mid = b.y + L.cell / 2;
      return `<text class="at-id" x="0" y="${f1(mid)}">${escape(l.id)}</text><text class="at-nm" x="${L.name === "w" ? 44 : 34}" y="${f1(mid)}">${escape(l.name)}</text><text class="at-ct" x="${L.label - 10}" y="${f1(mid)}">${l.crates.length}</text>`;
    })
    .join("");
  const bandBg = bands.map((b) => `<rect class="at-band" x="${L.label - 4}" y="${f1(b.y - 3)}" width="${W - L.label + 4}" height="${f1(b.rows * L.pitch + 2)}" rx="5"/>`).join("");
  // The square starts where the script would put it (_grid.ts), so the page shows the start crate before mount and in print.
  const [sr, sc] = at[ATLAS_START]!;
  const cursor = `<rect class="at-cur g-cur" x="${L.label - 3}" y="${rowY[0]! - 3}" width="${L.cell + 6}" height="${L.cell + 6}" rx="4" transform="translate(${sc * L.pitch} ${f1(rowY[sr]! - rowY[0]!)})"/>`;
  return {
    svg: `<svg class="at-svg at-${L.name}" viewBox="0 0 ${W} ${f1(height)}" width="${W}" height="${f1(height)}" aria-hidden="true" style="--fs:${L.font}px">${bandBg}${labels}${modes}<path class="at-ring" d="${ring}"/>${cursor}</svg>`,
    // Each layer's crates fill its rows in order, so the cells travel as the column count and each layer's crate count
    // (_grid.ts expands them to the same [row, column] list), which keeps the page inside its size budget.
    layout: { pitch: L.pitch, cell: L.cell, label: L.label, rowY, cols: L.cols, bands: byLayer.map((l) => l.crates.length) },
  };
};

/* ---------- The opener's picture: the stack, one bar per layer ---------- */
const stackArt = () => {
  const max = Math.max(...byLayer.map((l) => l.crates.length));
  return `<div class="op-vis"><p class="op-head"><span>${workspace.crates} crates by layer</span><span class="op-src">Cargo.toml metadata</span></p><div class="op-art sk-art"><ol class="sk">${byLayer
    .map(
      (l) =>
        `<li><span class="sk-id">${escape(l.id)}</span><span class="sk-nm">${escape(l.name)}</span><span class="sk-bar"><i style="--w:${((l.crates.length / max) * 100).toFixed(1)}%"></i></span><b>${l.crates.length}</b></li>`,
    )
    .join("")}</ol></div><p class="op-cap"><span class="op-k"><b>${grouped(edges.total)}</b> dependencies</span><span class="op-k" style="--k:#fed7aa"><b>${grouped(edges.down)}</b> point down a layer</span><span class="op-k" style="--k:rgb(255 255 255 / .3)"><b>${grouped(edges.within)}</b> stay inside one</span></p></div>`;
};

export const rust: Chapter = {
  id: "rust",
  number: "09",
  label: "One Rust repository",
  short: "Rust",
  colour: "#fb923c",
  title: "One Rust repository, *top to bottom*.",
  thesis: `Certified arithmetic, geometry, physics, optimization, rendering and the browser runtime: ${workspace.crates} crates in one repository, ${workspace.contracts === workspace.crates ? "each with a contract" : `${workspace.contracts} with a contract`}, no dependency pointing up. Built in the open: ${grouped(history.commits)} commits since ${history.since}.`,
  sections: [
    ["atlas", "Contracts", `${workspace.contracts}/${workspace.crates}`, "crates with a CONTRACT.md"],
    ["deps", "Upward dependencies", "0", `of ${grouped(edges.total)}, enforced by xtask check-layers`],
    ["activity", "Tests", grouped(counts.tests), `#[test] functions, plus ${grouped(workspace.integrationTests)} integration-test files`],
  ],
  art: stackArt(),
};

/* ---------- The atlas ---------- */
const atlasFigure = () => {
  const wide = atlasSvg(WIDE);
  const narrow = atlasSvg(NARROW);
  const start = ATLAS_START;
  const s = order[start]!;
  const layerOf = (c: (typeof crates)[number]) => byLayer.find((l) => l.id === c.layer)!;
  const legend = (m: keyof typeof MODES) => {
    const e = MODES[m].edges;
    const ranges = [`0`, ...e.slice(0, -1).map((x, i) => `${x}–${e[i + 1]! - 1}`), `${e[e.length - 1]}+`];
    return `<p class="at-key" data-mode="${m}"><span class="at-ramp">${ranges.map((r, b) => `<span><i class="at-b${b}"></i>${r}</span>`).join("")}</span><span class="at-kl">${MODES[m].label}</span></p>`;
  };
  return figure({
    name: "atlas",
    live: true,
    result: `All *${workspace.crates} crates*, by layer: *${workspace.contracts}* with a contract, *${grouped(counts.tests)}* tests`,
    hint: "Point at a crate to read it; arrow keys walk the crates.",
    kind: "repo",
    source: ["tree"],
    caption: `Ringed: the composition kernel, ${KERNEL.join(", ")}.`,
    chips: [`${edges.native} in the root workspace`, `${edges.standalone} built on their own`, `${layerInfo.length} layers`],
    how: `Every manifest in ${"`"}doc-facts-inventory.json${"`"} at this commit: each crate's layer is its ${"`"}[package.metadata.frankensim] layer${"`"}, its line is the first sentence of its Cargo.toml ${"`"}description${"`"}, its tests are ${"`"}#[test]${"`"} lines under its folder, and its users are the crates that list it under ${"`"}[dependencies]${"`"}. The layer names and roles are AGENTS.md's.`,
    body: `${tabList({ id: "at", label: "Colour the crates by", tabs: [["tests", "Tests"], ["used", "Used by"]], panel: () => "at-panel-plot" })}
<div class="at" data-mode="tests" ${tabPanel("at", "plot", "tests", false)}><div class="at-plot" tabindex="0" role="group" aria-label="The crate atlas: ${workspace.crates} crates by layer. Arrow keys move between crates; each is read out beside the drawing." aria-describedby="at-ro">${wide.svg}${narrow.svg}</div>
<div class="at-side"><div class="at-ro" id="at-ro" aria-live="polite"><p class="at-name"><b data-k="name">${escape(s.name)}</b></p><p class="at-layer" data-k="layer">${escape(`${s.layer} · ${layerOf(s).name}`)}</p><p class="at-desc" data-k="desc">${escape(brief(s.description))}</p><dl class="at-nums"><div><dt>tests</dt><dd data-k="tests">${grouped(tests(s))}</dd></div><div><dt>uses</dt><dd data-k="uses">${s.fsDeps.length}</dd></div><div><dt>used by</dt><dd data-k="used">${usedBy.get(s.name) ?? 0}</dd></div></dl><p class="at-links"><a class="txt" data-k-src href="${tree(`${s.dir}/src`)}">Source</a><a class="txt" data-k-contract href="${s.contract ? blob(`${s.dir}/CONTRACT.md`) : tree(s.dir)}"${s.contract ? "" : ' style="visibility:hidden" tabindex="-1" aria-hidden="true"'}>CONTRACT.md</a><a class="txt" data-k-docs href="/docs/crates/#${escape(s.name)}">In the docs</a></p></div>${legend("tests")}${legend("used")}</div></div>
${embed("atlas", { src: atlasFile.url, start, w: wide.layout, n: narrow.layout })}`,
  });
};
/**
 * The crates' readout lines, in a file of their own (about 35 KB, which the home page's budget cannot carry): the
 * figure's script fetches it when the atlas comes near, and until then the readout shows the crate the build wrote.
 */
export const atlasFile = (() => {
  const text = JSON.stringify({
    repo,
    layers: Object.fromEntries(byLayer.map((l) => [l.id, l.name])),
    // Compact: [name, layer, first sentence, tests, uses, used by, source folder, CONTRACT.md or ""]. The links come
    // from the build (layout.ts), which knows each crate's folder and what GitHub has.
    crates: order.map((c) => [c.name, c.layer, brief(c.description), tests(c), c.fsDeps.length, usedBy.get(c.name) ?? 0, tree(`${c.dir}/src`), c.contract ? blob(`${c.dir}/CONTRACT.md`) : ""]),
  });
  return { text, url: `/assets/atlas.${hash(text)}.json` };
})();

/* ---------- The dependency rule ---------- */
const depsFigure = () => {
  const lay = byLayer.filter((l) => /^L\d$/.test(l.id));
  return figure({
    name: "deps",
    result: `*${grouped(edges.total)}* crate-to-crate dependencies: *${grouped(edges.down)}* point down, *${grouped(edges.within)}* stay within a layer, *none* point up`,
    hint: "A layer may use the layers below it; nothing reaches up.",
    kind: "repo",
    source: ["tree"],
    caption: "Checked on every manifest when this page was built.",
    chips: ["xtask check-layers", "xtask check-deps", "std + the Franken family"],
    how: `Every ${"`"}fs-*${"`"} entry under ${"`"}[dependencies]${"`"} (and target-specific dependencies) of the ${workspace.crates} manifests, checked against xtask's own layer rule (${"`"}check-layers${"`"}: “${xtaskDoc("check-layers")}”); the build stops if one breaks it. The ${edges.native} crates of the root workspace use nothing at run time but ${"`"}fs-*${"`"} crates and the Franken family (${"`"}check-deps${"`"}: “${xtaskDoc("check-deps")}”). The ${edges.standalone} crates built on their own are the browser and app bindings, which add ${edges.bridgeDeps.map((d) => "`" + d + "`").join(" and ")}. Counts of users are crates whose manifests name a family library.`,
    body: `<div class="dp"><ol class="dp-stack">${lay
      .map((l) => `<li><span class="dp-id">${escape(l.id)}</span><b>${escape(l.name)}</b><span class="dp-role">${escape(l.role)}</span></li>`)
      .join("")}</ol>
<div class="dp-side"><p class="micro">Run-time dependencies: std, plus the Franken family</p><ul class="fam">${family
      .map((f) => `<li${f.users ? "" : ' class="idle"'}><b>${escape(f.name)}</b><span>${f.users ? `${f.users} crate${f.users === 1 ? "" : "s"}` : "allowed"}</span></li>`)
      .join("")}</ul><ul class="dp-n"><li><b>${grouped(edges.down)}</b><span>point down a layer</span></li><li><b>${grouped(edges.within)}</b><span>stay within one</span></li><li><b>0</b><span>point up</span></li></ul></div></div>`,
  });
};

/* ---------- Activity ---------- */
const activityFigure = () => {
  const W = 720;
  const H = 210;
  const n = activity.weeks;
  const bw = W / n;
  const maxC = activity.peak;
  const maxK = Math.max(...activity.closed);
  const cTop = 12;
  const cH = 118;
  const kTop = 150;
  const kH = 46;
  const months: string[] = [];
  const bars = activity.commits
    .map((c, w) => {
      const h = (c / maxC) * cH;
      const k = (activity.closed[w]! / maxK) * kH;
      const d = activity.dateOf(w);
      const month = d.slice(0, 7);
      const tick = !months.includes(month) && Number(d.slice(8)) <= 7 ? (months.push(month), `<text class="ac-t" x="${f1(w * bw + 2)}" y="${H - 2}">${new Date(`${d}T00:00:00Z`).toLocaleString("en-US", { month: "short", timeZone: "UTC" })}</text>`) : "";
      return `<g><title>Week of ${d}: ${grouped(c)} commits, ${activity.closed[w]} issues closed</title><rect class="ac-c" x="${f1(w * bw + 1.5)}" y="${f1(cTop + cH - h)}" width="${f1(bw - 3)}" height="${f1(Math.max(h, 1))}" rx="2"/><rect class="ac-k" x="${f1(w * bw + 1.5)}" y="${kTop}" width="${f1(bw - 3)}" height="${f1(Math.max(k, 1))}" rx="2"/>${tick}</g>`;
    })
    .join("");
  const peakW = activity.commits.indexOf(maxC);
  return figure({
    name: "activity",
    result: `*${grouped(history.commits)} commits* in ${n} weeks and *${grouped(beads.closed)}* issues closed, behind *${grouped(counts.tests)}* tests`,
    hint: "Each bar is a week: commits above, issues closed below. Hover a week for its numbers.",
    kind: "repo",
    source: ["tree"],
    caption: `Peak week: ${grouped(maxC)} commits, from ${activity.dateOf(peakW)}.`,
    chips: [`since ${activity.start}`, `${grouped(beads.total)} issues tracked`, `${grouped(workspace.integrationTests)} integration-test files`],
    how: `Commits are ${"`"}git log${"`"} at this commit by committer date, in weeks counted from the first commit (${activity.start}). Closed issues are ${"`"}.beads/issues.jsonl${"`"} entries with status closed, by ${"`"}closed_at${"`"}. Tests are ${"`"}#[test]${"`"} lines under ${"`"}crates/${"`"}; integration-test files are ${"`"}doc-facts-inventory.json${"`"}'s list.`,
    body: `<div class="ac"><div class="ac-chart"><p class="ac-key" aria-hidden="true"><span class="c">commits per week</span><span class="k">issues closed per week</span></p><svg class="ac-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Commits and closed issues per week since ${activity.start}: ${grouped(history.commits)} commits, ${grouped(beads.closed)} issues closed">${bars}</svg></div>
<ul class="ac-n"><li><b>${grouped(history.commits)}</b><span>commits</span></li><li><b>${grouped(beads.closed)}</b><span>issues closed</span></li><li><b>${grouped(counts.tests)}</b><span>#[test] functions</span></li><li><b>${grouped(workspace.integrationTests)}</b><span>integration-test files</span></li></ul></div>`,
  });
};

export function renderRust() {
  return (
    chapterOpen(rust) +
    section({
      id: "atlas",
      eyebrow: "The crate atlas",
      title: `${workspace.crates} crates, *one drawing*.`,
      kicker: "From certified arithmetic at the bottom to the browser runtime at the top, every crate in its layer.",
      more: ["Every crate, in the docs", "/docs/crates/"],
      body: atlasFigure(),
    }) +
    section({
      id: "deps",
      eyebrow: "The dependency rule",
      title: "No arrow *points up*.",
      kicker: "Lower layers never know about higher ones, and every library underneath is Rust: std and the Franken family, with no BLAS, LAPACK or Fortran.",
      more: ["AGENTS.md", blob("AGENTS.md")],
      body: depsFigure(),
    }) +
    section({
      id: "activity",
      eyebrow: "Built in the open",
      title: "Moving *fast*, in public.",
      kicker: "Every commit and every issue is public, from the first week on.",
      more: ["The tracker", "/beads/"],
      body: activityFigure(),
    }) +
    chapterClose
  );
}
export { icon };
