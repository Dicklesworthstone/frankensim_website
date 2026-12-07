/**
 * Chapters 05–08 as openers only: each its title, its thesis and the numbers it will stand on, all computed. Their
 * sections come later; until then a tile is a fact, not a link. Then the close: how to run a device yourself.
 */
import { beads, budgetTerms, cards, counts, determinism, firstRun, goldens, history, instruments, layers, maturity, receipt, wasmBits, workspace } from "../data";
import { blob, escape, repo } from "../layout";
import { chapterClose, chapterOpen, grouped, icon, pct, title, type Chapter } from "../parts";

const best = instruments.byFamily[0]!;
export const instrumentsCh: Chapter = {
  id: "instruments",
  number: "05",
  label: "Instruments",
  short: "Instruments",
  colour: "#f472b6",
  title: "Graded against *real recordings*.",
  thesis:
    "Strings, bores, reeds, lips, plates and air, solved in time and graded note by note against two real recordings of the same instrument, including notes never used for tuning.",
  sections: [
    ["", "Graded notes", `${instruments.notes}`, `in ${instruments.families} instrument families, in the committed ledger`],
    ["", "Never used for tuning", pct(instruments.heldOut.rate, 1), `of measures inside the spread between two real recordings (tuned notes: ${pct(instruments.tuned.rate, 1)})`],
    ["", "Best family", pct(best.rate, 0), `of ${best.family} measures inside that spread`],
  ],
};

/** The numbered layers, L0 (substrate) to L6 (orchestration); utilities and tools sit beside them. */
const layerCount = Object.keys(layers).filter((k) => /^L\d$/.test(k)).length;
export const bits: Chapter = {
  id: "bits",
  number: "06",
  label: "Same bits",
  short: "Same bits",
  colour: "#60a5fa",
  title: "Same bits, *everywhere*.",
  thesis: "The browser runtime is the same Rust compiled to WebAssembly. Its answers are checked against native runs bit for bit, and every frozen result names what it depends on.",
  sections: [
    ["", "Drum, in the browser", wasmBits.drumBits, "the same 32 bits in WebAssembly as in native Rust"],
    ["", "Frozen goldens", `${goldens}`, "coupling results pinned, each to the code it depends on"],
    ["", "Determinism cells", `${determinism.passed} of ${determinism.executed}`, `executed cells pass, on ${determinism.targets.length} targets, debug and release`],
  ],
};

export const evidence: Chapter = {
  id: "evidence",
  number: "07",
  label: "Evidence",
  short: "Evidence",
  colour: "#a3e635",
  title: "Every number *knows how it was made*.",
  thesis:
    "Every capability carries a public maturity level, raised only by evidence. Every verdict carries its error budget, and a run that meets bad input stops and says why.",
  sections: [
    ["", "Capabilities", `${maturity.capabilities}`, "each with a public level, raised only by evidence"],
    ["", "Error budget", `${budgetTerms} terms`, "in the verdict on every requirement"],
    ["", "Refusal drills", `${receipt.refusals}`, "bad inputs that stop the gallery run and say why"],
  ],
};

export const rust: Chapter = {
  id: "rust",
  number: "08",
  label: "One Rust workspace",
  short: "Rust",
  colour: "#fb923c",
  title: `One Rust workspace, *${workspace.crates} crates*.`,
  thesis: `From certified arithmetic to the browser runtime in ${layerCount} layers and shared utilities, every crate with a contract, every dependency pointing down. Built in the open: ${grouped(history.commits)} commits since ${history.since}.`,
  sections: [
    ["", "Contracts", `${workspace.contracts}/${workspace.crates}`, "crates with a CONTRACT.md"],
    ["", "Tests", grouped(counts.tests), `#[test] functions, plus ${grouped(workspace.integrationTests)} integration-test files`],
    ["", "Data sheets", grouped(cards.sheets), "cited material cards in the seed database"],
  ],
};

export const frame = [instrumentsCh, bits, evidence, rust];
export const renderFrame = () => frame.map((c) => chapterOpen(c) + chapterClose).join("");

/* ---------- The close ---------- */
const said = (s: string) => `<span class="c">${s}</span>`;
export const close = () => {
  const steps: [string, string, string][] = [
    ["Clone", "git clone https://github.com/Dicklesworthstone/frankensim\ncd frankensim", "the whole workspace, one repository"],
    ["Bootstrap", "cargo run --manifest-path tools/bootstrap/Cargo.toml", "fetches the pinned sibling projects"],
    [
      "Run a device",
      `cargo run -p fs-cli --bin frankensim -- run \\\n  ${firstRun.fsim} two_body.db \\\n  --materials ${firstRun.materials} \\\n  --interfaces ${firstRun.interfaces}`,
      "admit, lower, plan, run, probe, report",
    ],
    ["Ask it why", "cargo run -p fs-cli --bin frankensim -- explain <run> two_body.db", "every stage, its receipt and the error budget"],
  ];
  const run = steps
    .map(
      ([h, cmd, note], i) =>
        `<li><p class="gs-h"><span class="gs-n">${i + 1}</span>${escape(h)}<small>${escape(note)}</small></p><div class="gs-code"><pre class="code" tabindex="0" aria-label="${escape(h)}">${said("$")} ${escape(cmd)}</pre><button type="button" class="copy-btn" data-copy="${escape(cmd.replace(/\\\n\s*/g, ""))}" aria-label="Copy: ${escape(h)}"><span class="cp">${icon("copy")}</span><span class="ok">${icon("check")}</span></button></div></li>`,
    )
    .join("");
  const today: [string, string][] = [
    [`${workspace.crates} crates`, `in ${layerCount} layers and utilities, ${workspace.contracts} with a contract`],
    [`${maturity.capabilities} capabilities`, "each with a public maturity level"],
    [`${grouped(beads.closed)} issues closed`, `of ${grouped(beads.total)} in the open tracker`],
    [`${receipt.families} device families`, "in the retained no-mock gallery run"],
  ];
  return `
<section class="close" id="get-started" aria-labelledby="close-title"><div class="wrap"><div class="close-head">
<p class="kick"><span class="joint on" aria-hidden="true"></span>Open source, built from source</p>
<h2 class="d2" id="close-title">${title("Run a device *yourself*.")}</h2>
<p class="lede">Four commands, from a clean clone to a verdict with its evidence. The CLI and the browser runtime run the same descriptions.</p></div>
<div class="close-grid"><ol class="gs">${run}</ol>
<div class="today"><p class="micro"><span class="live-dot" aria-hidden="true"></span>In the repository today</p><ul>${today
    .map(([n, what]) => `<li><span class="tick" aria-hidden="true">${icon("check")}</span><span><b>${escape(n)}</b> ${escape(what)}</span></li>`)
    .join("")}</ul><p class="today-note">Bug reports and issues are welcome on GitHub.</p></div></div>
<div class="cta"><a class="btn go" href="${repo}">${icon("star")}Star on GitHub</a><a class="btn" href="${blob("examples/assemblies/README.md")}">The gallery's README${icon("out")}</a><a class="btn" href="/beads/">Open the tracker${icon("right")}</a></div>
</div></section>`;
};
