import { poster } from "../assets";
import { apps } from "../data";
import { escape } from "../layout";
import { chapterClose, chapterOpen, copy, icon, powers, section, type Chapter } from "../parts";

/** How a machine's page computes what it shows, as each app's own README classifies it (FrankenSim rule 2). */
export type Run = "wasm" | "ts" | "render";
export const RUNS: Record<Run, [short: string, long: string]> = {
  wasm: ["Rust → WebAssembly", "FrankenSim's own crates, compiled to WebAssembly, step the machine in your browser tab."],
  ts: ["TypeScript ports", "The page's solvers are TypeScript copies of the engine's, each test-held to a Rust-parity reference."],
  render: ["Native renders", "FrankenSim ran natively, offline; the page plays and compares what it computed."],
};

export interface Machine {
  id: string;
  path: string;
  name: string;
  /** The app's own headline. */
  tag: string;
  /** Its best true line, with its numbers read from the app's sources (data.ts). */
  line: string;
  run: Run;
  /** What the origin chip adds after the kind, e.g. "21 FrankenSim crates". */
  runDetail: string;
  specs: string[];
  /** The app's own colours: its accent and its page. */
  accent: string;
  page: string;
  alt: string;
}

const { watch, turbine, flyer, kitchen, music } = apps;
export const MACHINES: Machine[] = [
  {
    id: "chronometer",
    path: "/chronometer/",
    name: "Chronomètre Souverain",
    tag: "A pocket watch you can break with physics",
    line: `Its ${watch.vph}-beat-per-hour rhythm is set nowhere: it comes out of the hairspring's length and its material card. Heat it, freeze it, oil it, magnetize it and listen to it tick.`,
    run: "wasm",
    runDetail: `${watch.crates} FrankenSim crates`,
    specs: ["Torch", "Liquid nitrogen", "Oil", "Magnet", "HV arc", "Microphone"],
    accent: "#e7c47a",
    page: "#05070b",
    alt: "The Chronomètre Souverain's gold tourbillon pocket watch, glowing at the rim, from the app's own share image.",
  },
  {
    id: "turbine",
    path: "/turbine/",
    name: "Industrial Steam Turbine",
    tag: `A ${turbine.mw} MW turbine-generator, stepped live`,
    line: `Every ${turbine.stepMs} ms step re-solves a ${turbine.stages}-stage row-by-row meanline (${turbine.meanlineUs} µs natively) and audits ${turbine.components} coupled components for energy, mass and entropy.`,
    run: "wasm",
    runDetail: `${turbine.crates} FrankenSim crates`,
    specs: ["IAPWS-IF97 steam", "Campbell diagram", "Governor & trip", "Rotor faults"],
    accent: "#7dd3fc",
    page: "#0a0e14",
    alt: "A cutaway of the turbine's rotor, blades and casing, photographed in the running app.",
  },
  {
    id: "wright-flyer",
    path: "/wright-flyer/",
    name: "First Flight",
    tag: "You are Wilbur Wright, 17 December 1903",
    line: `A six-degree-of-freedom airframe, a vortex-lattice wing and blade-element propellers, stepped ${flyer.stepHz} times a second in a Worker. The same launch replays to the same snapshot digest.`,
    run: "wasm",
    runDetail: `${flyer.crates} FrankenSim crates`,
    specs: ["Chase, pilot, ground cameras", "Wing warp & canard", "Lab panel"],
    accent: "#e2bd60",
    page: "#15120e",
    alt: "The 1903 Wright Flyer on its launch rail at Kill Devil Hills, seen from behind, photographed in the running app.",
  },
  {
    id: "kitchen-lab",
    path: "/kitchen-lab/",
    name: "Kitchen Lab",
    tag: "Run the dinner rush before you build the kitchen",
    line: `${kitchen.count[0]!.toUpperCase() + kitchen.count.slice(1)} kitchens running ${kitchen.kwLow} to ${kitchen.kwHigh} kW of cooking heat at a normal rush, in rooms of ${kitchen.ftLow} to ${kitchen.ftHigh} ft². Stove, oven, walk-in and delivery-box models run together.`,
    run: "ts",
    runDetail: `held to a Rust-parity reference within ${kitchen.tolerance.replace("1e-", "10^−")}`,
    specs: ["Orders per hour", "Induction share", "Outside air", "Crew paths"],
    accent: "#fbbf24",
    page: "#0b0907",
    alt: "A commercial kitchen in 3D, with its hood, oven, line and cooks, from the app's own poster render.",
  },
  {
    id: "music",
    path: "/music/",
    name: "Struck",
    tag: "Nothing here was recorded",
    line: `A concert grand computed string by string: ${music.keys} keys, ${music.strings} strings and ${music.modes} soundboard modes every step. The ${music.clipS}-second clip took ${music.minutes} minutes to compute.`,
    run: "render",
    runDetail: "plus a live kit and piano in WebAssembly",
    specs: ["Grand piano", "Drum kit", "Next to real recordings"],
    accent: "#d9a94f",
    page: "#08090c",
    alt: "A crash cymbal's velocity field 2.2 ms after the stick, above a drum head, from the app's own share image.",
  },
  {
    id: "instrument-tests",
    path: "/instrument-tests/",
    name: "Instrument tests",
    tag: "Computed from physics, played next to the real thing",
    line: "Simulated phrases beside recordings of the real instrument, spectrogram over spectrogram, pitch over pitch, each note graded measure by measure.",
    run: "render",
    runDetail: "offline renders, played back",
    specs: ["Strings", "Reeds", "Brass", "Percussion", "Voice"],
    accent: "#e0a95b",
    page: "#0b0d10",
    alt: "A trumpet fanfare's simulated spectrogram above the real instrument's, from the app's own share image.",
  },
  {
    id: "music-plan",
    path: "/music-plan/",
    name: "Hear the physics",
    tag: "One piano note, taken apart",
    line: "Hear an A2 piano note as its soundboard modes arriving at one microphone, then isolate one contribution and bring the rest back.",
    run: "render",
    runDetail: "an archived native solve, played back",
    specs: ["A2 piano", "Orchestra atlas", "The plan"],
    accent: "#e3b78d",
    page: "#eeeadd",
    alt: "Pressure traces of one A2 piano note drawn as a field of lines, from the app's own share image.",
  },
];

/** A poster in both its sizes; the browser takes the one the box needs at the screen's density. */
const img = (m: Machine, sizes: string, eager = false) => {
  const p = poster(m.id);
  const f = p.sm;
  return `<img src="${f.url}" srcset="${p.sm.url} ${p.sm.width}w, ${p.lg.url} ${p.lg.width}w" sizes="${sizes}" width="${f.width}" height="${f.height}" alt="${escape(m.alt)}" ${eager ? 'fetchpriority="low"' : 'loading="lazy"'} decoding="async">`;
};

/** The hero's bench: the seven machines as tiles, each its app's own picture, each a link to it. */
export const bench = () => `<ul class="bench" aria-label="The machines on frankensim.org">${MACHINES.map(
  (m, i) =>
    `<li class="bt bt${i + 1}" style="--mc:${m.accent}"><a href="${m.path}"><span class="bt-pic">${img(m, i < 3 ? "(min-width: 1100px) 20vw, (min-width: 700px) 46vw, 92vw" : "(min-width: 1100px) 10vw, (min-width: 700px) 23vw, 46vw", true)}</span><span class="bt-name"><b>${escape(m.name)}</b><span>${m.path}</span></span></a></li>`,
).join("")}</ul>`;

const card = (m: Machine, i: number) => {
  const sizes = i < 4 ? "(min-width: 1100px) 56vw, (min-width: 700px) 46vw, 92vw" : "(min-width: 1100px) 31vw, (min-width: 700px) 46vw, 92vw";
  return `<li class="mc mc${i + 1}${m.id === "music-plan" ? " light" : ""}" style="--mc:${m.accent};--mc-page:${m.page}">
<div class="mc-pic">${img(m, sizes)}<span class="mc-run r-${m.run}">${m.run === "wasm" ? icon("chip") : m.run === "ts" ? icon("terminal") : icon("wave")}${RUNS[m.run][0]}</span></div>
<div class="mc-body"><p class="mc-path">frankensim.org${m.path.slice(0, -1)}</p><h4 class="mc-name"><a href="${m.path}">${escape(m.name)}</a></h4><p class="mc-tag">${escape(m.tag)}</p><p class="mc-line">${powers(escape(m.line))}</p>
<ul class="mc-specs">${m.specs.map((s) => `<li>${escape(s)}</li>`).join("")}</ul>
<p class="mc-origin"><b>${RUNS[m.run][0]}</b> · ${powers(escape(m.runDetail))}</p><span class="mc-go" aria-hidden="true">Open${icon("out")}</span></div></li>`;
};

/** The opener's picture: frankensim.org and its seven paths, each marked by how it runs. */
const routeMap = () => {
  const rows = MACHINES.map(
    (m) => `<li class="rm-row r-${m.run}" style="--mc:${m.accent}"><span class="rm-path">${m.path}</span><span class="rm-name">${escape(m.name)}</span><span class="rm-run">${RUNS[m.run][0]}</span></li>`,
  ).join("");
  return `<div class="op-vis"><p class="op-head"><span>frankensim.org, path by path</span><span class="op-src">${MACHINES.length} live sites</span></p><div class="op-art rm"><p class="rm-root">frankensim.org</p><ul class="rm-list">${rows}</ul></div></div>`;
};

const count = (r: Run) => MACHINES.filter((m) => m.run === r).length;
export const machines: Chapter = {
  id: "machines",
  number: "01",
  label: "Machines",
  short: "Machines",
  colour: "#22d3ee",
  title: "Machines you can *break with physics*.",
  thesis: `${MACHINES.length} live sites on frankensim.org. Heat a pocket watch until its case melts, trip a ${turbine.mw} MW turbine, fly the 1903 Wright Flyer, run a dinner rush through ${kitchen.count} kitchens, and hear instruments computed from physics next to real recordings.`,
  sections: [
    ["bench", "In your browser", `${count("wasm")} machines`, "step FrankenSim's own Rust, compiled to WebAssembly"],
    ["bench", "Inside the watch", `${watch.crates} crates`, `of FrankenSim compiled into the chronometer`],
    ["origins", "Every card says", "how it runs", "WebAssembly, TypeScript ports, or native renders played back"],
  ],
  art: routeMap(),
};

export function renderMachines() {
  const legend = (Object.keys(RUNS) as Run[])
    .map(
      (r) =>
        `<li class="og r-${r}"><span class="og-n">${count(r)}</span><span class="og-k">${r === "wasm" ? icon("chip") : r === "ts" ? icon("terminal") : icon("wave")}${RUNS[r][0]}</span><p>${escape(RUNS[r][1])}</p><p class="og-who">${MACHINES.filter((m) => m.run === r)
          .map((m) => `<a href="${m.path}">${escape(m.name)}</a>`)
          .join(" · ")}</p></li>`,
    )
    .join("");
  return (
    chapterOpen(machines) +
    section({
      id: "bench",
      eyebrow: "The bench",
      title: "Seven machines, *one engine*.",
      // "built on", not "running on": the kitchen runs TypeScript copies of the engine's solvers and three sites play
      // back native renders (each card's chip says which).
      kicker: "Each is its own site, with its own look, built on FrankenSim. Open one and push it.",
      body: `<ul class="machines">${MACHINES.map(card).join("")}</ul>`,
    }) +
    section({
      id: "origins",
      eyebrow: "How each one runs",
      title: "Every card says *how it computes*.",
      kicker: "FrankenSim's own rule: a demo states where its behaviour comes from. Each card above carries that chip, and in the repository the apps' READMEs trace each subsystem to its source.",
      body: `<ul class="origins">${legend}</ul>`,
    }) +
    chapterClose
  );
}
