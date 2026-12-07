/**
 * The close of the home page: how to run a device yourself, in four commands checked against the repository when
 * the page is built (data.ts `firstRun`: the files exist at HEAD, and fs-cli's usage still accepts the command
 * lines). The docs' getting-started page shows the same commands. Chapters 05–08 live in their own files.
 */
import { beads, firstRun, layers, receipt, shownCapabilities, workspace } from "../data";
import { blob, escape, repo } from "../layout";
import { grouped, icon, title } from "../parts";

/** The numbered layers, L0 (substrate) to L6 (orchestration); utilities and tools sit beside them. */
export const layerCount = Object.keys(layers).filter((k) => /^L\d$/.test(k)).length;

/** The verified commands: what each step is, the command, and what it does. */
export const steps: [step: string, command: string, does: string][] = [
  ["Clone", "git clone https://github.com/Dicklesworthstone/frankensim\ncd frankensim", "the whole workspace, one repository"],
  ["Bootstrap", "cargo run --manifest-path tools/bootstrap/Cargo.toml", "fetches the pinned sibling projects"],
  [
    "Run a device",
    `cargo run -p fs-cli --bin frankensim -- run \\\n  ${firstRun.fsim} two_body.db \\\n  --materials ${firstRun.materials} \\\n  --interfaces ${firstRun.interfaces}`,
    "admit, lower, plan, run, probe, report",
  ],
  ["Ask it why", "cargo run -p fs-cli --bin frankensim -- explain <run> two_body.db", "every stage, its receipt and the error budget"],
];
const said = (s: string) => `<span class="c">${s}</span>`;
/** The steps as a numbered list of commands, each with a copy button (also used by the docs). */
export const stepList = () =>
  `<ol class="gs">${steps
    .map(
      ([h, cmd, note], i) =>
        `<li><p class="gs-h"><span class="gs-n">${i + 1}</span>${escape(h)}<small>${escape(note)}</small></p><div class="gs-code"><pre class="code" tabindex="0" aria-label="${escape(h)}">${said("$")} ${escape(cmd)}</pre><button type="button" class="copy-btn" data-copy="${escape(cmd.replace(/\\\n\s*/g, ""))}" aria-label="Copy: ${escape(h)}"><span class="cp">${icon("copy")}</span><span class="ok">${icon("check")}</span></button></div></li>`,
    )
    .join("")}</ol>`;

export const close = () => {
  const today: [string, string][] = [
    [`${workspace.crates} crates`, `in ${layerCount} layers and utilities, ${workspace.contracts} with a contract`],
    [`${shownCapabilities.length} capabilities`, "each with a public maturity level"],
    [`${grouped(beads.closed)} issues closed`, `of ${grouped(beads.total)} in the open tracker`],
    [`${receipt.families} device families`, "in the retained no-mock gallery run"],
  ];
  return `
<section class="close" id="get-started" aria-labelledby="close-title"><div class="wrap"><div class="close-head">
<p class="kick"><span class="joint on" aria-hidden="true"></span>Open source, built from source</p>
<h2 class="d2" id="close-title">${title("Run a device *yourself*.")}</h2>
<p class="lede">Four commands, from a clean clone to a verdict with its evidence. The CLI and the browser runtime run the same descriptions.</p></div>
<div class="close-grid">${stepList()}
<div class="today"><p class="micro"><span class="live-dot" aria-hidden="true"></span>In the repository today</p><ul>${today
    .map(([n, what]) => `<li><span class="tick" aria-hidden="true">${icon("check")}</span><span><b>${escape(n)}</b> ${escape(what)}</span></li>`)
    .join("")}</ul><p class="today-note">Bug reports and issues are welcome on GitHub.</p></div></div>
<div class="cta"><a class="btn go" href="/docs/">${icon("file")}Read the docs</a><a class="btn" href="${repo}">${icon("star")}Star on GitHub</a><a class="btn" href="${blob("examples/assemblies/README.md")}">The gallery's README${icon("out")}</a><a class="btn ghost" href="/beads/">Open the tracker${icon("right")}</a></div>
</div></section>`;
};
