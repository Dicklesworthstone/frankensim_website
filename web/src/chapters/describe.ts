import { cards, catalogue, contractVersion, counts, fsimVersion, gallery, galleryCommit, receipt, stages, type Assembly, type Physics } from "../data";
import { highlight } from "../fsim";
import { blob, escape } from "../layout";
import { chapterClose, chapterOpen, figure, grouped, icon, powers, section, type Chapter } from "../parts";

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
  number: "02",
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
  const watch = byId("pocket_watch_escapement");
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
    {
      id: watch.id,
      tab: "Watch escapement",
      note: "A balance, a spiral hairspring and an escapement, with an oil card for the pivots.",
      out: [
        [watch.result.label, watch.result.value, watch.result.note],
        ["Lines in the description", `${watch.lines}`, "rate and amplitude are not among its inputs"],
      ],
      mark: (l) => (/spiral-spring|:material/.test(l) ? "hl" : undefined),
    },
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
    result: `Three devices, *${ex.reduce((n, e) => n + byId(e.id).lines, 0)} lines* of description`,
    hint: "Pick a device; read what it says, then what came out.",
    kind: "repo",
    source: ["fsim", "receipt", "readme"],
    caption: "The files as committed; highlighted clauses carry the cited data.",
    chips: [`.fsim v${fsimVersion}`, `Component contract v${contractVersion}`, "units checked at admission"],
    how: `Each description is the committed file in examples/assemblies/, shown unchanged. The drum's and the watch's results are from ${"`"}summary-receipt.json${"`"}, the gallery's retained no-mock run through ${"`"}frankensim run${"`"}. The wire's is the closed-form check its row in examples/assemblies/README.md records. The comparisons are with closed-form models, and every result is an estimate, labelled as one.`,
    body: `<div class="fs-tabs">${radios}<div class="fs-bar">${tabs}</div><div class="fs-panes">${panes}</div></div>`,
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
    body: `<div class="pipe"><p class="pipe-in"><span class="pf">.fsim</span>text or JSON</p><ol class="stages">${nodes}</ol><div class="pipe-out"><p><span class="po">${icon("terminal")}</span><b>frankensim run</b> with a durable ledger, <code>explain</code> and <code>replay-audit</code></p><p><span class="po">${icon("globe")}</span><b>fs-runtime-wasm</b> in a browser: load, set inputs, step, read probes</p></div></div><ul class="cat">${groups}</ul>`,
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
