import { poster } from "../assets";
import { apps } from "../data";
import { escape } from "../layout";
import { icon, powers, section } from "../parts";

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

// The Wright Flyer sub-site is deliberately not shown anywhere on this site (the owner's decision, 2026-12-07).
const { watch, turbine, kitchen, music } = apps;
export const MACHINES: Machine[] = [
  {
    id: "chronometer",
    path: "/chronometer/",
    name: "Chronomètre Souverain",
    tag: "A pocket watch you can break with physics",
    line: `Gear train, escapement and oil, melting metal, an electric arc, magnetic braking, case modes and sound, coupled in one FrankenSim System. Its ${watch.vph}-beat-per-hour rhythm is set nowhere: it comes out of the hairspring and its material card.`,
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
    line: `IAPWS-IF97 steam, conduction and thermal stress, rotor dynamics, bearings and a generator on one System: every ${turbine.stepMs} ms step re-solves a ${turbine.stages}-stage meanline (${turbine.meanlineUs} µs natively) and audits ${turbine.components} coupled components for energy, mass and entropy.`,
    run: "wasm",
    runDetail: `${turbine.crates} FrankenSim crates`,
    specs: ["IAPWS-IF97 steam", "Campbell diagram", "Governor & trip", "Rotor faults"],
    accent: "#7dd3fc",
    page: "#0a0e14",
    alt: "A cutaway of the turbine's rotor, blades and casing, photographed in the running app.",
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
    line: `Hammers, strings and a soundboard computed together: a concert grand's ${music.keys} keys, ${music.strings} strings and ${music.modes} soundboard modes every step. The ${music.clipS}-second clip took ${music.minutes} minutes to compute.`,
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

/** How many machines the page shows, spelled out for a headline ("Six"), so no count is typed in prose. */
export const machineCount = () => (["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"][MACHINES.length] ?? String(MACHINES.length));

const card = (m: Machine, i: number) => {
  const sizes = "(min-width: 1100px) 56vw, (min-width: 700px) 46vw, 92vw";
  return `<li class="mc mc${i + 1}${m.id === "music-plan" ? " light" : ""}" style="--mc:${m.accent};--mc-page:${m.page}">
<div class="mc-pic">${img(m, sizes)}<span class="mc-run r-${m.run}">${m.run === "wasm" ? icon("chip") : m.run === "ts" ? icon("terminal") : icon("wave")}${RUNS[m.run][0]}</span></div>
<div class="mc-body"><p class="mc-path">frankensim.org${m.path.slice(0, -1)}</p><h4 class="mc-name"><a href="${m.path}">${escape(m.name)}</a></h4><p class="mc-tag">${escape(m.tag)}</p><p class="mc-line">${powers(escape(m.line))}</p>
<ul class="mc-specs">${m.specs.map((s) => `<li>${escape(s)}</li>`).join("")}</ul>
<p class="mc-origin"><b>${RUNS[m.run][0]}</b> · ${powers(escape(m.runDetail))}</p><span class="mc-go" aria-hidden="true">Open${icon("out")}</span></div></li>`;
};

export const machineSites = { count: MACHINES.length, wasm: MACHINES.filter((m) => m.run === "wasm").length, turbineMw: turbine.mw };
const count = (r: Run) => MACHINES.filter((m) => m.run === r).length;

/**
 * Chapter 08's first section: the live sub-sites as multiphysics showcases (once the chapter #machines, with its
 * section #bench). Each card keeps its origin chip, FrankenSim's own rule for demos.
 */
export function renderMachines() {
  const legend = (Object.keys(RUNS) as Run[])
    .map(
      (r) =>
        `<li class="og r-${r}"><span class="og-n">${count(r)}</span><span class="og-k">${r === "wasm" ? icon("chip") : r === "ts" ? icon("terminal") : icon("wave")}${RUNS[r][0]}</span><p>${escape(RUNS[r][1])}</p><p class="og-who">${MACHINES.filter((m) => m.run === r)
          .map((m) => `<a href="${m.path}">${escape(m.name)}</a>`)
          .join(" · ")}</p></li>`,
    )
    .join("");
  return section({
    id: "machines",
    alias: ["bench"],
    eyebrow: "The machines",
    title: `${machineCount()} sites, *many physics at once*.`,
    // "built on", not "running on": the kitchen runs TypeScript copies of the engine's solvers and three sites play
    // back native renders (each card's chip says which).
    kicker: `A pocket watch you can torch, freeze, oil, magnetize and arc; a ${turbine.mw} MW turbine-generator; ${kitchen.count} kitchens at the dinner rush; instruments computed from their physics. Each is its own site, built on FrankenSim. Open one and push it.`,
    // How each one runs, FrankenSim's own rule for demos, as the key to the cards' chips.
    body: `<ul class="machines">${MACHINES.map(card).join("")}</ul><div class="og-wrap" id="origins"><p class="og-h"><b>Every card says how it computes.</b> FrankenSim's own rule: a demo states where its behaviour comes from.</p><ul class="origins">${legend}</ul></div>`,
  });
}
