import { cards, catalogue, contractVersion, counts, fsimVersion, gallery, galleryCommit, receipt, stages, type Assembly, type Physics } from "../data";
import { SWING, law, sci, swingY } from "../figures/_plot";
import { highlight } from "../fsim";
import { blob, escape } from "../layout";
import { LAW_TOLERANCE, watch } from "../live";
import { excerpt, strip } from "../liveparts";
import { chapterClose, chapterOpen, embed, figure, grouped, icon, powers, section, type Chapter } from "../parts";

const PHYS: Record<Physics, [label: string, colour: string]> = {
  mechanics: ["Mechanics", "#60a5fa"],
  thermal: ["Thermal", "#fb923c"],
  fluid: ["Fluid", "#2dd4bf"],
  electromagnetics: ["Electromagnetics", "#facc15"],
  acoustics: ["Acoustics", "#f472b6"],
};
const ORIGIN: Record<Assembly["result"]["origin"], string> = { receipt: "receipt", commit: "commit", readme: "README" };
const byId = (id: string) => {
  const a = gallery.find((g) => g.id === id);
  if (!a) throw Error(`The gallery has no ${id}`);
  return a;
};

/** The opener's picture: the 28 descriptions as cells, each striped with the physics it couples. */
const cellsArt = () => {
  const cells = gallery
    .map(
      (a) =>
        `<li title="${escape(a.title)}"><span class="cell-bars">${a.physics.map((p) => `<i style="--p:${PHYS[p][1]}"></i>`).join("")}</span></li>`,
    )
    .join("");
  const keys = (Object.keys(PHYS) as Physics[])
    .map((p) => `<span class="op-k" style="--k:${PHYS[p][1]}"><b>${gallery.filter((a) => a.physics.includes(p)).length}</b> ${PHYS[p][0].toLowerCase()}</span>`)
    .join("");
  return `<div class="op-vis"><p class="op-head"><span>examples/assemblies, by physics</span><span class="op-src">${gallery.length} files</span></p><div class="op-art cells-art"><ul class="cells">${cells}</ul></div><p class="op-cap">${keys}</p></div>`;
};

export const describe: Chapter = {
  id: "describe",
  number: "03",
  label: "Describe",
  short: "Describe",
  colour: "#a855f7",
  title: "A machine is _a description_.",
  thesis:
    "Write the device as a short `.fsim` file: its parts, their geometry, the cited material data sheets, how they touch and what to measure. FrankenSim turns it into plug-in physics parts behind one frozen interface, couples them so energy is conserved at every connection, and runs it.",
  sections: [
    ["gallery", "The gallery", `${gallery.length}`, "devices, each run from its description and its cited data"],
    ["pipeline", "The parts catalogue", `${catalogue.slots}`, "registered ways to turn a clause into running physics"],
    ["fsim", "Cited data sheets", grouped(cards.sheets), "material cards, each named for its published source"],
  ],
  art: cellsArt(),
};

/* ---------- The description, beside what came out of it ---------- */
interface Example {
  id: string;
  tab: string;
  /** What the reader should notice in the file. */
  note: string;
  /** The results, label then value, all read from where they are recorded. */
  out: [label: string, value: string, note: string][];
  mark?: (line: string) => string | undefined;
}
const examples = (): Example[] => {
  const wire = byId("joule_heated_wire");
  const drum = byId("drum_strike");
  return [
    {
      id: wire.id,
      tab: "Joule-heated wire",
      note: "A cited Nickel 200 wire with one volt across it. Nothing says how hot it gets.",
      out: [
        [wire.result.label, wire.result.value, wire.result.note],
        ["Lines in the description", `${wire.lines}`, "parts, source, probe, requirement"],
      ],
      mark: (l) => (/:material|:physics/.test(l) ? "hl" : undefined),
    },
    {
      id: drum.id,
      tab: "Two-headed drum",
      note: "A hickory stick, two Mylar heads and a sealed nitrogen cavity, with two microphones.",
      out: [
        [drum.result.label, drum.result.value, drum.result.note],
        ["Physics coupled", drum.physics.map((p) => PHYS[p][0]).join(" · "), "contact, membranes, gas, sound"],
      ],
      mark: (l) => (/\(interface "hit"|\(probe/.test(l) ? "hl" : undefined),
    },
    // The watch escapement's description is in the next figure, where the reader can edit and run it.
  ];
};

const codeFigure = () => {
  const ex = examples();
  const radios = ex.map((e, i) => `<input class="sr" type="radio" name="fsim-tab" id="fsim-${e.id}"${i === 0 ? " checked" : ""}>`).join("");
  const tabs = ex.map((e) => `<label for="fsim-${e.id}"><span class="dot" aria-hidden="true"></span>${escape(e.tab)}<small>${byId(e.id).lines} lines</small></label>`).join("");
  const panes = ex
    .map(
      (e) =>
        `<div class="fs-pane p-${e.id}"><div class="fs-code"><p class="fs-file">${icon("file")}examples/assemblies/${e.id}.fsim</p><pre class="code fsim" tabindex="0" aria-label="${escape(e.tab)}: the .fsim description">${highlight(byId(e.id).text, e.mark)}</pre></div><div class="fs-out"><p class="micro">What comes out</p><p class="fs-note">${escape(e.note)}</p><dl>${e.out
          .map(([k, v, n]) => `<div><dt>${escape(k)}</dt><dd><b>${powers(escape(v))}</b><span>${powers(escape(n))}</span></dd></div>`)
          .join("")}</dl><a class="more" href="${blob(`examples/assemblies/${e.id}.fsim`)}">Open the file${icon("out")}</a></div></div>`,
    )
    .join("");
  return figure({
    name: "fsim",
    result: `Two devices, *${ex.reduce((n, e) => n + byId(e.id).lines, 0)} lines* of description`,
    hint: "Pick a device; read what it says, then what came out. The watch is next, live.",
    kind: "repo",
    source: ["fsim", "receipt", "readme"],
    caption: "The files as committed; highlighted clauses carry the cited data.",
    chips: [`.fsim v${fsimVersion}`, `Component contract v${contractVersion}`, "units checked at admission"],
    how: `Each description is the committed file in examples/assemblies/, shown unchanged. The drum's result is from ${"`"}summary-receipt.json${"`"}, the gallery's retained no-mock run through ${"`"}frankensim run${"`"}. The wire's is the closed-form check its row in examples/assemblies/README.md records. The comparisons are with closed-form models, and every result is an estimate, labelled as one.`,
    body: `<div class="fs-tabs">${radios}<div class="fs-bar">${tabs}</div><div class="fs-panes">${panes}</div></div>`,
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
  const free = `<div class="es-free" data-view="free" data-hidden><p class="es-bad" role="group" aria-label="Try a bad edit"><span>Try a bad edit:</span>${bad.map((b) => `<button type="button" class="chip-btn" data-bad="${b.id}" title="${escape(b.note)}">${escape(b.label)}</button>`).join("")}<button type="button" class="chip-btn" data-bad="reset">As written</button></p><textarea class="code es-ta" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="pocket_watch_escapement.fsim, editable: FrankenSim runs what you type"></textarea></div>`;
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
    body: `<div class="es"><div class="es-knobs">${knobRows}</div><div class="es-main"><div class="views es-out">${readout}${refusal}</div><div class="es-desc"><div class="tabs" role="tablist" aria-label="The description"><button type="button" role="tab" aria-selected="true" data-view="lines">The lines you change</button><button type="button" role="tab" aria-selected="false" data-view="free">Edit the whole file</button></div><div class="views es-views"><pre class="code fsim es-ex" data-view="lines" tabindex="0" aria-label="The clauses of pocket_watch_escapement.fsim the knobs rewrite">${lines}</pre>${free}</div></div></div>${strip({ digest: base.digest, what: "at build, Bun · JavaScriptCore" })}${embed("escapement", data)}</div>`,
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
  const groups = catalogue.groups.map((g) => `<li><b>${g.slots}</b> ${escape(g.name.toLowerCase().replace("kernel source, controller & signal builtins", "builtins"))}</li>`).join("");
  return figure({
    name: "pipeline",
    result: `*${stages.length} durable stages* from text to verdict, through a catalogue of *${catalogue.slots} slots*`,
    hint: "Each stage commits before the next starts, so a run can resume.",
    kind: "repo",
    source: ["cli", "registry"],
    caption: "The same description runs natively or in a browser tab.",
    chips: [`${grouped(counts.components)} Component types in ${counts.componentCrates} crates`, `replay audit ${receipt.replayClean ? "clean" : "open"}`, `resume ${receipt.resumeIdempotent ? "idempotent" : "open"}`],
    how: `The stage names are read from ${"`"}crates/fs-cli/src/assembly_run.rs${"`"}; the catalogue's slots are the rows of the generated lowering-registry tables in docs/ASSEMBLY_REFERENCE.md. Component types are counted as ${"`"}impl … Component for${"`"} lines outside test files at this commit, a count that misses an impl split across lines. Replay and resume are the gallery receipt's drills.`,
    body: `<div class="pipe"><p class="pipe-in"><span class="pf">.fsim</span>text or JSON</p><ol class="stages">${nodes}</ol><div class="pipe-out"><p><span class="po">${icon("terminal")}</span><span><b>frankensim run</b> with a durable ledger, <code>explain</code> and <code>replay-audit</code></span></p><p><span class="po">${icon("globe")}</span><span><b>fs-runtime-wasm</b> in a browser: load, set inputs, step, read probes</span></p></div></div><ul class="cat">${groups}</ul>`,
  });
};

/* ---------- The gallery ---------- */
const tile = (a: Assembly) =>
  `<li class="gt"><div class="gt-top"><span class="gt-bars" aria-hidden="true">${a.physics.map((p) => `<i style="--p:${PHYS[p][1]}"></i>`).join("")}</span><span class="gt-file">${a.lines} lines</span></div><h4 class="gt-name"><a href="${blob(a.file)}">${escape(a.title)}</a></h4><p class="gt-v">${powers(escape(a.result.value))}</p><p class="gt-l">${escape(a.result.label)}</p><p class="gt-n">${powers(escape(a.result.note))}</p><p class="gt-src"><span>${escape(a.physics.map((p) => PHYS[p][0]).join(" · "))}</span><span class="gt-o o-${a.result.origin}">${ORIGIN[a.result.origin]}</span></p></li>`;
const galleryFigure = () => {
  const commits = gallery.filter((a) => a.result.origin === "commit").length;
  const readmes = gallery.filter((a) => a.result.origin === "readme").length;
  const fromReceipt = gallery.length - commits - readmes;
  return figure({
    name: "gallery",
    result: `*${gallery.length} devices*, each run from its own file, each with a number that came out`,
    hint: "Open any tile for its description.",
    kind: "data",
    source: ["fsim", "receipt", "readme", "commit"],
    caption: "Stripes: the physics each device couples.",
    chips: [`${fromReceipt} from the receipt`, `${readmes} from the README`, `${commits} from a commit`, `${receipt.refusals} refusal drills`],
    how: `Every tile is a file in examples/assemblies/. ${fromReceipt} numbers come from ${"`"}summary-receipt.json${"`"} (the retained no-mock run of ${receipt.families} device families, replay audit clean, resume idempotent, plus ${receipt.refusals} drills where a bad input stops the run and says why). ${readmes} come from the device's row in examples/assemblies/README.md, which records its oracle test; ${commits} from the message of commit ${galleryCommit}. The comparisons are with closed-form and manufactured solutions, not measurements; each verdict is an estimate, labelled as one.`,
    body: `<ul class="gallery">${gallery.map(tile).join("")}</ul><p class="legend">${(Object.keys(PHYS) as Physics[]).map((p) => `<span style="--p:${PHYS[p][1]}"><i></i>${PHYS[p][0]}</span>`).join("")}</p>`,
  });
};

export function renderDescribe() {
  return (
    chapterOpen(describe) +
    section({
      id: "fsim",
      eyebrow: "Read one",
      title: "Parts, data sheets, contacts. *Then it runs.*",
      kicker: "A description names what the device is made of and where each number comes from. It never says how the device behaves.",
      more: ["The assembly reference", blob("docs/ASSEMBLY_REFERENCE.md")],
      body: codeFigure(),
    }) +
    section({
      id: "edit",
      eyebrow: "Edit one, live",
      title: "Change a number. *It's a different watch.*",
      kicker: "Turn a knob and the description changes; FrankenSim runs the new file right here, in your browser. Hairsprings, pivots and oil films, the stuff of precision mechanisms, computed in milliseconds.",
      more: ["The watch's description", blob("examples/assemblies/pocket_watch_escapement.fsim")],
      body: escapementFigure(),
    }) +
    section({
      id: "pipeline",
      eyebrow: "From text to verdict",
      title: "Admit, lower, plan, *run*, probe, report.",
      kicker: "One command takes a description through six stages. Each commits to a ledger, so a run can be explained, replayed and resumed.",
      body: pipelineFigure(),
    }) +
    section({
      id: "gallery",
      eyebrow: "The gallery",
      title: `${gallery.length} devices, *one generic path*.`,
      kicker: "Watches, drums, pistons, brakes, bearings, heat sinks and a flag in a flow: each is a description, run by the same `frankensim run`.",
      more: ["examples/assemblies", blob("examples/assemblies/README.md")],
      body: galleryFigure(),
    }) +
    chapterClose
  );
}
