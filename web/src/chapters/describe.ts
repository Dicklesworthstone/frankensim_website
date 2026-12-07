/**
 * 04 Describe it: a device is a description. The drum's file, clause by clause, as the lowering registry turns each
 * clause into Components; the watch escapement's file, edited and run in the reader's tab; and the six stages from
 * text to verdict. The gallery itself is chapter 05.
 */
import { cards, catalogue, contractVersion, receipt, stages } from "../data";
import { SWING, law, sci, swingY } from "../figures/_plot";
import { highlight } from "../fsim";
import { blob, escape } from "../layout";
import { LAW_TOLERANCE, watch } from "../live";
import { excerpt, strip } from "../liveparts";
import { chapterClose, chapterOpen, embed, figure, grouped, icon, section, tabList, tabPanel, type Chapter } from "../parts";
import { componentTotals, devices, gclass, GWORDS, lowerTrace, registry } from "../physics";
import { slotGroup } from "./kernel";
import { spell } from "./physics";

/** A registry group's name as a label: "Gear Meshes" → "Gear meshes", the builtins' long name → "Builtins". */
const groupLabel = (name: string) => {
  const s = name.replace(/ \(.*$/, "").replace("Kernel Source, Controller & Signal Builtins", "Builtins").replace("Multi-Part Owner Groups", "Owner groups");
  return s[0]! + s.slice(1).toLowerCase();
};

/* ---------- The opener's picture: the registry's slots, by what they lower ---------- */
const slotsArt = () => {
  const max = Math.max(...catalogue.groups.map((g) => g.slots));
  return `<div class="op-vis"><p class="op-head"><span>The lowering registry, by kind of clause</span><span class="op-src">${catalogue.slots} slots</span></p><div class="op-art sl-art"><ol class="slb">${catalogue.groups
    .map((g) => `<li style="--w:${((g.slots / max) * 100).toFixed(1)}%"><span>${escape(groupLabel(g.name))}</span><span class="slb-bar"><i></i></span><b>${g.slots}</b></li>`)
    .join("")}</ol></div><p class="op-cap"><span class="op-k"><b>${registry.parts.length}</b> part slots by kind, physics and fidelity</span><span class="op-k" style="--k:#fff"><b>${registry.interfaces.length}</b> interface laws</span></p></div>`;
};

export const describe: Chapter = {
  id: "describe",
  number: "04",
  label: "Describe it",
  short: "Describe",
  colour: "#c084fc",
  title: "A device is «a description».",
  thesis:
    "A device is a short `.fsim` file: parts, geometry, cards, physics, contacts and probes. The registry turns each clause into Components, the kernel couples them, and the file runs natively or here, where you can edit it.",
  sections: [
    ["fsim", "Registry slots", `${catalogue.slots}`, "registered ways to turn a clause into running physics"],
    ["edit", "Edit it live", `${watch.knobs.length} knobs`, "or the whole file, run by FrankenSim in your tab"],
    ["pipeline", "Cited cards", grouped(cards.sheets), "material and interface data, each named for its source"],
  ],
  art: slotsArt(),
};

/* ---------- Read one: the drum, clause by clause ---------- */
const DRUM = "drum_strike";
const traceFigure = () => {
  const rows = lowerTrace(DRUM);
  const d = devices.find((x) => x.id === DRUM)!;
  const body = rows
    .map((r) => {
      const comps = r.components.length ? r.components.map((c) => `<code>${escape(c)}</code>`).join("") : r.clause === "probe" ? `<span class="tr-w">read from the kernel's outputs</span>` : `<span class="tr-w">a power bond: wiring, no Component</span>`;
      const doms = r.doms.map((g) => `<i class="${gclass(g)}" title="${GWORDS[g].name}"></i>`).join("");
      return `<li class="tr-r"><pre class="code fsim tr-c" aria-label="${escape(`${r.clause} ${r.name}`)}">${highlight(r.shown)}</pre><span class="tr-a" aria-hidden="true">${icon("right")}</span><div class="tr-o"><p class="tr-s"><span class="tr-d">${doms}</span><code>${escape(r.slot)}</code></p><p class="tr-cs">${comps}</p></div></li>`;
    })
    .join("");
  const comps = new Set(rows.flatMap((r) => r.components));
  return figure({
    name: "fsim",
    className: "fig-tr",
    result: `${rows.length} clauses of the drum's file become *${comps.size} kinds of Component* in ${d.doms.length} domains, through ${new Set(rows.map((r) => r.slot)).size} registry slots`,
    hint: "Read a clause, then where it lands.",
    kind: "repo",
    source: ["fsim", "registry"],
    caption: "Part clauses dispatch on kind, physics and fidelity.",
    chips: ["generated registry tables", `Component contract v${contractVersion}`, "units checked at admission"],
    how: `\`examples/assemblies/${DRUM}.fsim\` as committed, each clause shortened to its head and the words the registry reads (… marks what is left out): each part's \`:kind\`, \`:physics\` and \`:fidelity\`, and each interface's kind and family, looked up in the generated lowering-registry tables of docs/ASSEMBLY_REFERENCE.md at this commit, the same tables the registry is built from. The interface \`piston-face\` is a power bond between a head and the cavity, not a Component of its own; the microphone probes are read from the kernel's outputs by a baffled-pressure observer, which listens without pushing back on the heads. The coloured marks are each clause's domains, by the gallery's rule.`,
    body: `<ol class="tr">${body}</ol>`,
  });
};

/* ---------- Edit the watch, live ---------- */
/** The token a knob's value is in the highlighted text: the number with its unit, as `highlight` spans it. */
const token = (k: (typeof watch.knobs)[number]) => k.from.slice(k.pre.length).replace(/\)$/, "");
const escapementFigure = () => {
  const { base, thin, knobs, plan, cap, bad } = watch;
  const values = Object.fromEntries(knobs.map((k) => [k.id, k.base]));
  const thinLaw = law(knobs, { ...values, blade: thin.at }).beat;
  const knobRows = knobs
    .map((k) => {
      const v = `${k.base} ${k.unit}`;
      return `<div class="kn"><p class="kn-h"><label for="kn-${k.id}">${escape(k.label)}</label><output id="kv-${k.id}" for="kn-${k.id}">${escape(v)}</output></p><input type="range" id="kn-${k.id}" data-knob="${k.id}" min="0" max="${k.values.length - 1}" step="1" value="${k.values.indexOf(k.base)}" aria-valuetext="${escape(v)}"><p class="kn-l"><span>${k.values[0]}</span><code>${escape(k.law)}</code><span>${k.values[k.values.length - 1]} ${escape(k.unit)}</span></p></div>`;
    })
    .join("");
  // The lines the knobs rewrite, with each value in a span the script rewrites.
  let lines = highlight(excerpt(watch.fsim, knobs.map((k) => k.from)));
  for (const k of knobs) {
    const t = `<span class="t-n">${escape(token(k))}</span>`;
    if (!lines.includes(t)) throw Error(`The ${k.id} knob's value is not one token of the highlighted text`);
    lines = lines.replace(t, `<span class="t-n kv" data-kv="${k.id}">${escape(token(k))}</span>`);
  }
  const grid = [1, 2, 3].map((a) => `<line class="es-g" x1="0" x2="${SWING.w}" y1="${swingY(a)}" y2="${swingY(a)}"/>`).join("");
  const yLab = (a: number, text: string, cls = "") => `<span class="es-yl${cls}" style="--y:${((swingY(a) / SWING.h) * 100).toFixed(2)}%">${text}</span>`;
  const plot = `<div class="es-plot" role="img" aria-label="The balance's swing, each half-swing, over ${plan.horizon_s} s: it climbs from its start to a steady ${base.amp.toFixed(4)} rad"><svg viewBox="0 0 ${SWING.w} ${SWING.h}" preserveAspectRatio="none" aria-hidden="true">${grid}<line class="es-cap" x1="0" x2="${SWING.w}" y1="${swingY(cap)}" y2="${swingY(cap)}"/><line class="es-law" data-o="lawline" x1="0" x2="${SWING.w}" y1="${swingY(base.amp).toFixed(1)}" y2="${swingY(base.amp).toFixed(1)}"/><path class="es-sw" data-o="path" d="${base.path}"/></svg>${yLab(1, "1")}${yLab(2, "2")}${yLab(3, "3 rad")}${yLab(cap, `cap ${cap}`, " c")}<span class="es-xl">0 s</span><span class="es-xl r">${plan.horizon_s} s</span></div>`;
  const num = (k: string, v: string, unit: string, o: string) =>
    `<div class="es-n"><p class="es-k">${k}</p><p class="es-v"><b data-o="${o}">${v}</b><small>${unit}</small></p><p class="es-x"><span>×<b data-o="${o}x">1.000</b> computed</span><span>×<b data-o="${o}l">1.000</b> by the law</span></p></div>`;
  const readout = `<div class="es-read" data-view="read"><div class="es-nums">${num("Beat", base.beat.toFixed(4), "Hz", "beat")}${num("Swing", base.amp.toFixed(4), "rad", "amp")}</div>${plot}<p class="es-foot"><span>Energy books <b data-o="res">${sci(base.residual)} J</b></span><span>Cap ${cap} rad: <b data-o="cap">${base.amp <= cap ? "met" : "over"}</b></span></p></div>`;
  const refusal = `<div class="es-ref" data-view="ref" data-hidden><p class="es-k">FrankenSim stopped, and says why</p><p class="es-rc"><code data-o="rcode"></code><span data-o="rstage"></span></p><p class="es-rm" data-o="rmsg"></p><pre class="es-rj" data-o="rjson"></pre></div>`;
  // The whole file is written into the box when the page is built, so it reads even if the engine never arrives.
  const free = `<div class="es-free" data-view="free" data-hidden ${tabPanel("es", "free", "free", false)}><p class="es-bad" role="group" aria-label="Try a bad edit"><span>Try a bad edit:</span>${bad.map((b) => `<button type="button" class="chip-btn" data-bad="${b.id}" title="${escape(b.note)}">${escape(b.label)}</button>`).join("")}<button type="button" class="chip-btn" data-bad="reset">As written</button></p><textarea class="code es-ta" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="pocket_watch_escapement.fsim, editable: FrankenSim runs what you type">${escape(watch.fsim)}</textarea></div>`;
  const data = {
    knobs: knobs.map(({ id, unit, si, values: v, base: b, from, pre, post, beat, swing }) => ({ id, unit, si, values: v, base: b, from, pre, post, beat, swing })),
    base: { beat: base.beat, amp: base.amp, digest: base.digest },
    plan: { steps: plan.steps, dt: plan.dt_s, horizon: plan.horizon_s },
    cap,
    bad: bad.map(({ id, from, to, refusal: r }) => ({ id, from, to, refusal: { code: r.code, message: r.message } })),
  };
  return figure({
    name: "escapement",
    live: true,
    engine: true,
    result: `Thicken the hairspring to ${thin.at} µm: the beat rises *×${(thin.beat / base.beat).toFixed(3)}*, and k ∝ t³ predicts *×${thinLaw.toFixed(3)}*`,
    hint: "Drag a knob, or edit the file itself. A bad edit stops the engine, and it says why.",
    kind: "live",
    source: ["fsim", "engine", "receipt"],
    caption: "The committed gallery file, run by FrankenSim in this tab.",
    chips: [`${plan.horizon_s} s of watch, ${grouped(plan.steps)} steps`, "one engine: build and tab", "k ∝ t³ · swing² ∝ torque × gap ÷ beat"],
    how: `${"`"}pocket_watch_escapement.fsim${"`"} as committed. Each knob rewrites one clause (the hairspring's ${"`"}:blade-thickness${"`"}, the mainspring's torque, the pivot's oil ${"`"}:gap${"`"}, the balance's thickness), and the page sends the new text to FrankenSim's browser runtime, ${"`"}fs-runtime-wasm${"`"}, in a Worker. It loads the file with its cited card packs, steps ${plan.horizon_s} s of watch at ${plan.dt_s * 1000} ms (${grouped(plan.steps)} steps) and reads the balance's angle. The beat (eight upward zero crossings) and the swing (the mean of the last eight turning points) are read from that angle as the gallery's receipt reads them: as written, the receipt's ${base.beat.toFixed(4)} Hz and ${base.amp.toFixed(4)} rad. The law beside each is not an input. It scales the as-written run by closed forms: beat ∝ √(k/I), with the hairspring's k ∝ t³ and the balance's I ∝ its thickness; and swing² ∝ torque × gap ÷ beat, from the energy of each swing: the mainspring's work (∝ torque) against the oil film's viscous loss (∝ drag × beat × swing², with drag ∝ 1/gap). The build runs every knob at both ends of its range and stops if a run strays from its law by more than ${(LAW_TOLERANCE * 100).toFixed(1)}%. The first view was computed when the page was built, by the same module under Bun's JavaScriptCore; a digest is FNV-1a 64 over every step's probe snapshot, so equal digests mean the same run, bit for bit. A bad edit is answered with the engine's own refusal JSON, shown as it comes.`,
    body: `<div class="es"><div class="es-knobs">${knobRows}</div><div class="es-main"><div class="views es-out">${readout}${refusal}</div><div class="es-desc">${tabList({ id: "es", label: "The description", tabs: [["lines", "The lines you change"], ["free", "Edit the whole file"]] })}<div class="views es-views stack"><pre class="code fsim es-ex" data-view="lines" tabindex="0" aria-label="The clauses of pocket_watch_escapement.fsim the knobs rewrite" ${tabPanel("es", "lines", "lines", false)}>${lines}</pre>${free}</div></div></div>${strip({ digest: base.digest, what: "at build, Bun · JavaScriptCore" })}${embed("escapement", data)}</div>`,
  });
};

/* ---------- The pipeline ---------- */
const STAGE_WORDS: Record<string, [string, string]> = {
  admit: ["Admit", "Parse the file, check every unit and dimension, admit the cited data sheets."],
  lower: ["Lower", "Turn each clause into plug-in physics parts from the catalogue."],
  plan: ["Plan", "Seal the coupled system and fix the order it solves in."],
  run: ["Run", "Step it, with energy, entropy and mass booked at every connection."],
  probe: ["Probe", "Read the declared probes from what the engine computed."],
  report: ["Report", "Write the verdict, its error budget and a checkable evidence package."],
};
const pipelineFigure = () => {
  const nodes = stages
    .map((s, i) => {
      const w = STAGE_WORDS[s];
      if (!w) throw Error(`fs-cli has a stage named ${s}: describe it in STAGE_WORDS`);
      return `<li class="st"><span class="st-n">${i + 1}</span><b>${w[0]}</b><p>${escape(w[1])}</p></li>`;
    })
    .join("");
  const groups = catalogue.groups.map((g) => `<li><b>${g.slots}</b> ${escape(slotGroup(g).replace(/^\d+ /, ""))}</li>`).join("");
  return figure({
    name: "pipeline",
    result: `*${stages.length} durable stages* from text to verdict, through a catalogue of *${catalogue.slots} slots*`,
    hint: "Each stage commits before the next starts, so a run can resume.",
    kind: "repo",
    source: ["cli", "registry"],
    caption: "The same description runs natively or in a browser tab.",
    chips: [`${componentTotals.physics} Components in ${componentTotals.crates} crates`, `replay audit ${receipt.replayClean ? "clean" : "open"}`, `resume ${receipt.resumeIdempotent ? "idempotent" : "open"}`],
    how: `The stage names are read from ${"`"}crates/fs-cli/src/assembly_run.rs${"`"}; the catalogue's slots are the rows of the generated lowering-registry tables in docs/ASSEMBLY_REFERENCE.md. Components are counted as in chapter 01, without the browser demos' own. Replay and resume are the gallery receipt's drills.`,
    body: `<div class="pipe"><p class="pipe-in"><span class="pf">.fsim</span>text or JSON</p><ol class="stages">${nodes}</ol><div class="pipe-out"><p><span class="po">${icon("terminal")}</span><span><b>frankensim run</b> with a durable ledger, <code>explain</code> and <code>replay-audit</code></span></p><p><span class="po">${icon("globe")}</span><span><b>fs-runtime-wasm</b> in a browser: load, set inputs, step, read probes</span></p></div></div><ul class="cat">${groups}</ul>`,
  });
};

export function renderDescribe() {
  return (
    chapterOpen(describe) +
    section({
      id: "fsim",
      eyebrow: "Read one",
      title: "Parts, cards, contacts. *Then Components.*",
      kicker: "A description names what the device is made of, which physics each part takes part in and where every number comes from. It never says how the device behaves.",
      more: ["The assembly reference", blob("docs/ASSEMBLY_REFERENCE.md")],
      body: traceFigure(),
    }) +
    section({
      id: "edit",
      eyebrow: "Edit one, live",
      title: "Change a number. *It's a different watch.*",
      kicker: `Turn a knob and the description changes; FrankenSim runs the new file in your browser: ${spell(watch.plan.horizon_s).toLowerCase()} seconds of hairspring, pivot oil and escapement, the stuff of precision watches.`,
      more: ["The watch's description", blob("examples/assemblies/pocket_watch_escapement.fsim")],
      body: escapementFigure(),
    }) +
    section({
      id: "pipeline",
      eyebrow: "From text to verdict",
      // fs-cli's own stage names, the run stage picked out.
      title: `${stages.map((s, i) => (s === "run" ? `*${s}*` : i ? s : s[0]!.toUpperCase() + s.slice(1))).join(", ")}.`,
      kicker: `One command takes a description through ${spell(stages.length).toLowerCase()} stages. Each commits to a ledger, so a run can be explained, replayed and resumed.`,
      body: pipelineFigure(),
    }) +
    chapterClose
  );
}
