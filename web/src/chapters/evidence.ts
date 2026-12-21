/**
 * Chapter 07's evidence sections: the public maturity ladder, the three kinds of answer and the eight-term error
 * budget, and the refusal drills. (The packages and contracts are one of the chapter's short proofs, in bits.ts.)
 */
import { capName, boundary } from "../boundaries";
import { budgetKinds, budgetTerms, shownCapabilities as capabilities, colours, drills, drillsSinceReceipt, fins, LEVEL_NAMES, levelDefs, MATURITY_FILE, maturity, trackedPaths, verdictDrill } from "../data";
import { blob, escape } from "../layout";
import { figure, icon, pct, section, tabList, tabPanel } from "../parts";

const LEVELS = Object.keys(LEVEL_NAMES);
const at = (l: string) => capabilities.filter((c) => c.level === l);
const top = capabilities.find((c) => c.id === maturity.validated.id)!;
const shown = capabilities.length;


/* ---------- The maturity ladder ---------- */
const crateChips = (cs: string[], max = 3) =>
  `<span class="cp-crates">${cs
    .slice(0, max)
    .map((c) => `<code>${escape(c)}</code>`)
    .join("")}${cs.length > max ? `<span>+${cs.length - max}</span>` : ""}</span>`;
const capCard = (c: (typeof capabilities)[number]) =>
  `<li class="cpc"><p class="cp-name">${escape(capName(c.id))}</p>${crateChips(c.crates)}<details class="cp-scope"><summary>Scope</summary><p>${escape(boundary(c.id))}</p></details></li>`;
const ladderFigure = () => {
  const evidenceList = top.evidence
    .map((e) => {
      const ref = e.ref.replace(/::.*$/, "");
      const tail = e.ref.includes("::") ? e.ref.split("::").pop()! : "";
      // A link only to a file committed at HEAD (an evidence row may name a file that is not, or is not yet, in the repository).
      const href = trackedPaths.has(ref) ? blob(ref) : "";
      const label = tail ? tail.replaceAll("_", " ") : ref.split("/").pop()!;
      return `<li><span class="ev-k">${escape(e.kind)}</span>${href ? `<a class="txt" href="${href}">${escape(label)}</a>` : `<span>${escape(label)}</span>`}</li>`;
    })
    .join("");
  const validated = `<div class="cv"><div class="cv-main"><p class="cv-lvl"><span class="lvl-chip">${LEVEL_NAMES[top.level]}</span>since ${maturity.validated.date}</p><h4 class="cv-name">${escape(capName(top.id))}</h4><p class="cv-id">${escape(top.id)} · <code>frankensim cooling-cht</code></p><p class="cv-scope">${escape(boundary(top.id))}</p>
<ul class="cv-stats"><li><b>${pct(fins.acceptance_envelope.observed_max_rel, 2)}</b><span>worst error, inside a ${pct(fins.acceptance_envelope.min_allowed_rel, 1)}–${pct(fins.acceptance_envelope.max_allowed_rel, 1)} envelope</span></li><li><b>${maturity.validated.fitted}</b><span>fitted parameters</span></li><li><b>${fins.ladder.length}</b><span>mesh rungs, ${pct(fins.grid_convergence_rel, 3)} drift</span></li></ul>${crateChips(top.crates, 6)}<a class="more" href="#fins">The fin experiment${icon("right")}</a></div>
<div class="cv-ev"><p class="micro">The evidence it cites</p><ul>${evidenceList}</ul></div></div>`;
  const view = (l: string) => (l === top.level ? validated : `<ul class="cps">${at(l).map(capCard).join("")}</ul>`);
  const tabbed = [top.level, ...LEVELS.filter((l) => l !== top.level && at(l).length).sort((a, b) => b.localeCompare(a))];
  const tabs = tabList({ id: "lv", label: "Maturity level", tabs: tabbed.map((l) => [l, `${LEVEL_NAMES[l]}<span class="tab-n">${at(l).length}</span>`]) });
  const defs = `<ol class="lv-defs">${LEVELS.map((l) => `<li class="${at(l).length ? "" : "open"}${l === top.level ? " peak" : ""}"><b>${LEVEL_NAMES[l]}</b><span>${escape(levelDefs[l]!.bar)}</span></li>`).join("")}</ol>`;
  return figure({
    name: "ladder",
    live: true,
    result: `*${shown} capabilities*, each at a public level; *${at(top.level).length}* has reached ${LEVEL_NAMES[top.level]}: matched to a published experiment`,
    hint: "Choose a level; open a capability's scope to read what it covers.",
    kind: "repo",
    source: ["maturity"],
    caption: "Promotions need evidence that resolves; lowering a claim is always allowed.",
    // Achievement first: the highest level reached, then down; a level nothing has reached yet is not listed here.
    chips: [...LEVELS].reverse().filter((l) => at(l).length).map((l) => `${LEVEL_NAMES[l]} ${at(l).length}`),
    how: `Entries of ${"`"}${MATURITY_FILE}${"`"} at this commit, grouped by level. The levels and their bars are defined in ${"`"}docs/MATURITY_LEVELS.md${"`"}, and ${"`"}xtask check-maturity${"`"} refuses a promotion whose cited evidence does not resolve. Each scope is the registry's own note restated in plain words; the docs' capabilities page shows the note itself.`,
    body: `${defs}${tabs}<div class="views lv-views stack">${tabbed.map((l, i) => `<div class="lv-view" data-view="${l}"${i ? " data-hidden" : ""} ${tabPanel("lv", l, l, false)}>${view(l)}</div>`).join("")}</div>`,
  });
};

/* ---------- The verdict ---------- */
/** The colours in plain words, beside fs-evidence's own definitions. */
const COLOUR_WORDS: Record<string, [string, string]> = {
  Verified: ["A proven bound", "interval arithmetic encloses the true value"],
  Validated: ["Matched to an experiment", "inside the range the experiment covers"],
  Estimated: ["A labelled estimate", "with its spread stated"],
};
const TERM_WORDS: Record<string, string> = {
  roundoff: "Rounding",
  "solver-algebraic": "Solver tolerance",
  discretization: "Mesh and time step",
  geometry: "Geometry",
  parameters: "Material data",
  "boundary-conditions": "Boundary conditions",
  "model-form": "Model form",
  measurement: "Measurement",
};
const verdictFigure = () => {
  const kinds = colours
    .map((c) => {
      const [h, s] = COLOUR_WORDS[c.name] ?? [c.name, ""];
      return `<li class="ck ck-${c.name.toLowerCase()}"><p class="ck-name">${c.name}</p><p class="ck-h">${h}</p><p class="ck-s">${escape(s)}</p><p class="ck-src"><code>${escape(c.doc)}</code></p></li>`;
    })
    .join("");
  const terms = budgetKinds
    .map((k, i) => `<li class="bt8" style="--i:${i}" title="${escape(k.doc)}"><span class="bt8-n">${i + 1}</span><b>${escape(TERM_WORDS[k.name] ?? k.name)}</b><code>${escape(k.name)}</code></li>`)
    .join("");
  const limits = [
    [verdictDrill.limit, "pass", "Pass", "the whole budget clears the limit"],
    [verdictDrill.indeterminate, "hold", "Holds", "the limit sits inside the budget: no guess"],
    [verdictDrill.fail, "fail", "Fail", "the whole budget misses the limit"],
  ] as const;
  const lo = Math.min(...limits.map((l) => l[0])) - 0.1;
  const hi = Math.max(...limits.map((l) => l[0])) + 0.1;
  const x = (v: number) => (((v - lo) / (hi - lo)) * 100).toFixed(2);
  const scale = `<div class="vd-scale" aria-hidden="true">${limits.map(([v, cls]) => `<span class="vd-mark ${cls}" style="--at:${x(v)}%"><i></i>${v.toFixed(2)} W</span>`).join("")}</div>`;
  return figure({
    name: "verdict",
    result: `Three kinds of answer, an *${budgetTerms}-term* error budget, and a verdict that *will not guess*`,
    hint: "Hover a budget term for fs-evidence's definition.",
    kind: "repo",
    source: ["receipt", "fsim"],
    caption: "One NIST board, faces held fixed: three limits, three verdicts.",
    chips: [`${budgetTerms} terms, every requirement`, "pass · holds · fail", "never guesses"],
    how: `The three kinds are fs-evidence's colours (${"`"}crates/fs-evidence/src/color.rs${"`"}), quoted under each card; a combination of results is never stronger than its weakest part. The eight terms are ${"`"}EngineeringUncertaintyKind${"`"} in ${"`"}crates/fs-evidence/src/uncertainty.rs${"`"}, in its own order. The board is ${"`"}examples/assemblies/srm1453_slab.fsim${"`"}, which declares envelopes for ${verdictDrill.declared.join(", ")}; the gallery run (${"`"}scripts/e2e/assemblies.sh${"`"}) holds both faces at their set temperatures and checks the requirement at ${verdictDrill.limit} W (pass), then edits the limit to ${verdictDrill.indeterminate} W and ${verdictDrill.fail} W. The file as it stands lets each face drift by ${verdictDrill.drift} K, while the NIST card covers a difference of exactly ${verdictDrill.difference} K: its model-form term is unmeasured, so that verdict is held back. The receipt records all four outcomes.`,
    body: `<div class="vd"><ul class="cks">${kinds}</ul><div class="vd-right"><p class="micro">The error budget behind every verdict</p><ol class="bt8s">${terms}</ol>
<p class="micro vd-h">NIST board, heat-rate requirement</p>${scale}<ul class="vd-out">${limits.map(([v, cls, word, why]) => `<li class="${cls}"><b>${word}</b><span>at most ${v.toFixed(2)} W: ${escape(why)}</span></li>`).join("")}<li class="hold"><b>Holds</b><span>at most ${verdictDrill.limit.toFixed(2)} W, each face free to drift ${verdictDrill.drift} K: the NIST card covers exactly ${verdictDrill.difference} K, so one term is unmeasured</span></li></ul></div></div>`,
  });
};

/* ---------- Stops and says why ---------- */
const DRILL_WORDS: Record<string, string> = {
  missing_card: "Run a device without its material data sheet",
  bad_analysis: "Ask for a made-up analysis",
  missing_area: "Delete a contact's area",
  srm_transient: "Run the NIST board in time on its steady-state card",
  srm_bad_dt: "Change the board's face temperatures",
  srm_bad_lx: "Make the board thicker than its certificate",
  bob_ood_n: "Press a block harder than its friction card was measured",
  pf_supercritical_re: "Blow the fin's air past laminar flow",
  fp_ood_temp: "Start the fuel pin colder than its reactivity data",
  rb_low_re: "Spin the rotor too slowly for its blade data",
};
const refusalsFigure = () => {
  const rows = drills
    .map((d) => {
      const what = DRILL_WORDS[d.tag];
      if (!what) throw Error(`The refusal drill ${d.tag} is new: describe it in DRILL_WORDS (src/chapters/evidence.ts)`);
      return `<li class="rf"><p class="rf-what">${escape(what)}</p><p class="rf-says"><span class="rf-x">exit ${d.exit}</span><code>${escape(d.says)}</code></p></li>`;
    })
    .join("");
  return figure({
    name: "refusals",
    result: `*${drills.length} broken inputs*, ${drills.length} clean stops, each with the reason`,
    hint: "Left: what the drill breaks. Right: the words the run must stop with.",
    kind: "repo",
    source: ["receipt"],
    caption: "A drill passes when FrankenSim stops with exactly the written reason.",
    chips: [`${drills.length} drills`, "exact exit codes", "exact messages"],
    how: `The ${"`"}expect_refusal${"`"} lines of ${"`"}scripts/e2e/assemblies.sh${"`"}: each runs ${"`"}frankensim${"`"} on a broken input (a missing card, an edited ${"`"}.fsim${"`"}, an out-of-range operating point) and fails the run unless it exits with the stated code and its error names the stated reason. ${drillsSinceReceipt ? `These are the ${drills.length} the retained receipt records; the script has ${drillsSinceReceipt} more, added since it was retained.` : `The receipt lists the same ${drills.length} drills.`}`,
    body: `<ol class="rfs">${rows}</ol>`,
  });
};

/** Chapter 07's evidence sections: the ladder (once the chapter #evidence, then its section #ladder), the verdict and the drills. */
export function renderEvidence() {
  return (
    section({
      id: "evidence",
      alias: ["ladder"],
      eyebrow: "The maturity ladder",
      title: "Public levels, *raised by evidence*.",
      kicker: "Every capability sits at the highest level its recorded evidence meets.",
      more: [MATURITY_FILE, blob(MATURITY_FILE)],
      body: ladderFigure(),
    }) +
    section({
      id: "verdict",
      eyebrow: "The verdict",
      title: "Verified, validated or estimated: *always labelled*.",
      kicker: "Know how far to trust every number. Each requirement is judged with its full error budget, and when the limit falls inside it, FrankenSim holds its verdict.",
      body: verdictFigure(),
    }) +
    section({
      id: "refusals",
      eyebrow: "Stops and says why",
      title: "Bad input gets *a reason*, not a number.",
      kicker: "The gallery run breaks its own inputs on purpose and checks the refusal word for word.",
      more: ["Break the watch yourself, live", "#edit"],
      body: refusalsFigure(),
    })
  );
}
