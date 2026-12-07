import { apps, gallery, receiptNoClaim, residuals, show } from "../data";
import { blob, escape } from "../layout";
import { chapterClose, chapterOpen, figure, grouped, pct, powers, section, type Chapter } from "../parts";

/* Numbers read straight from the gallery receipt, for the figures below. */
import { RECEIPT_FILE } from "../data";
const receipt = JSON.parse(show(RECEIPT_FILE)) as { assemblies: Record<string, Record<string, unknown>> };
const A = receipt.assemblies;
const n = (id: string, ...path: string[]) => {
  let v: unknown = A[id];
  for (const k of path) v = (v as Record<string, unknown> | undefined)?.[k];
  if (typeof v !== "number") throw Error(`${RECEIPT_FILE}: ${id}.${path.join(".")} is not a number`);
  return v;
};
const watch = {
  beat: n("pocket_watch_escapement", "beat_hz"),
  free: n("pocket_watch_escapement", "free_hz"),
  shift: n("pocket_watch_escapement", "errors", "airy_shift_rel"),
  amp: n("pocket_watch_escapement", "steady_amplitude_rad"),
  ampClosed: n("pocket_watch_escapement", "closed_form_amplitude_rad"),
  ampErr: n("pocket_watch_escapement", "errors", "steady_amplitude_rel"),
};
const elevatorFsim = show("examples/assemblies/elevator.fsim");
const elevator = {
  plate: n("elevator", "plate_top_m") * 1000,
  dent: n("elevator", "errors", "penetration_m") * 1000,
  limit: Number(/\(requirement "caught" [^)]*:limit ([\d.]+)m\)/.exec(elevatorFsim)?.[1] ?? NaN) * 1000,
  accel: n("elevator", "accel_m_s2"),
};
if (!Number.isFinite(elevator.limit)) throw Error("elevator.fsim's catch requirement has moved");
const drum = {
  batter: n("drum_strike", "arrival_samples", "batter"),
  resonant: n("drum_strike", "arrival_samples", "resonant"),
  tof: n("drum_strike", "arrival_samples", "expected_tof"),
  batterPa: n("drum_strike", "errors", "batter_peak_pa"),
  resonantPa: n("drum_strike", "errors", "resonant_peak_pa"),
  c: n("drum_strike", "exterior_air", "sound_speed_m_s"),
  rho: n("drum_strike", "exterior_air", "density_kg_m3"),
};
const drumFsim = show("examples/assemblies/drum_strike.fsim");
const rate = Number(/:sample-rate (\d+)Hz/.exec(drumFsim)?.[1] ?? NaN);
if (!Number.isFinite(rate)) throw Error("drum_strike.fsim's sample rate has moved");
const ruchardt = n("gas_piston", "errors", "ruchardt_freq_rel");

const sci = (x: number, d = 1) => {
  const [m, p] = x.toExponential(d).split("e") as [string, string];
  return `${m}×10^${Number(p)}`.replace("^-", "^−");
};
const worst = residuals[0]!;
const titleOf = (id: string, key: string) => {
  const t = gallery.find((g) => g.family === id)?.title ?? id;
  const sub = /rubber_(\d+)k\./.exec(key);
  return sub ? `${t.replace(/, \d+ K$/, "")}, ${sub[1]} K` : t;
};

/* ---------- The opener's picture: every run's energy residual on one log axis ---------- */
const LO = -24;
const HI = -10;
const xOf = (j: number, w: number) => ((Math.log10(j) - LO) / (HI - LO)) * w;
/** 10 to a power, for SVG text: the exponent raised in a tspan (the fonts carry no superscript minus). */
const tenTo = (p: number) => `10<tspan class="ex" dy="-0.55em">${p < 0 ? "−" : ""}${Math.abs(p)}</tspan>`;
/**
 * The opener's picture: every run's residual as a dot on one log axis, stacked where dots would overlap (a
 * beeswarm), with the worst and best named.
 */
const residualArt = () => {
  const W = 400;
  const H = 150;
  const mid = 64;
  const r = 5.2;
  const placed: { x: number; k: number }[] = [];
  const dots = [...residuals]
    .sort((a, b) => a.j - b.j)
    .map((d) => {
      const x = xOf(d.j, W);
      let k = 0;
      for (let n = 0; ; n++) {
        k = n % 2 ? (n + 1) / 2 : -n / 2;
        if (!placed.some((p) => p.k === k && Math.abs(p.x - x) < 2 * r + 1.5)) break;
      }
      placed.push({ x, k });
      return `<circle cx="${x.toFixed(1)}" cy="${(mid + k * (2 * r + 1.5)).toFixed(1)}" r="${r}"${d === residuals[0] ? ' class="top"' : ""}><title>${escape(titleOf(d.id, d.key))}: ${d.j.toExponential(1)} J</title></circle>`;
    })
    .join("");
  const ticks = [-24, -20, -16, -12]
    .map((p) => `<g transform="translate(${xOf(10 ** p, W).toFixed(1)} 0)"><line y1="14" y2="${H - 30}"/><text y="${H - 8}">${tenTo(p)}</text></g>`)
    .join("");
  const best = residuals[residuals.length - 1]!;
  const label = (d: typeof worst, anchor: "start" | "end", dy: number) =>
    `<text class="nm" x="${xOf(d.j, W).toFixed(1)}" y="${mid + dy}" text-anchor="${anchor}">${escape(titleOf(d.id, d.key))}</text>`;
  return `<div class="op-vis"><p class="op-head"><span>Energy residual of each run, joules</span><span class="op-src">${residuals.length} runs</span></p><div class="op-art res-art"><svg viewBox="-14 0 ${W + 28} ${H}" role="img" aria-label="${residuals.length} energy residuals, from ${best.j.toExponential(0)} to ${worst.j.toExponential(0)} joules"><g class="ticks">${ticks}</g><g class="dots">${dots}</g>${label(worst, "end", -26)}${label(best, "start", 34)}</svg></div><p class="op-cap"><span class="op-k"><b>${powers(sci(worst.j))} J</b> largest</span><span class="op-k" style="--k:#86efac"><b>${powers(sci(best.j))} J</b> smallest</span></p></div>`;
};

export const computed: Chapter = {
  id: "computed",
  number: "03",
  label: "Computed",
  short: "Computed",
  colour: "#34d399",
  title: "Behaviour is *computed*, never put in.",
  thesis:
    "No rate, amplitude or event time is typed into a gallery device: every parameter is declared in its description or read from a cited data sheet. The watch's beat, the elevator's catch and the drum's echo come out of the physics, and each is checked against an independent closed-form answer.",
  sections: [
    ["emergent", "Watch beat", `${watch.beat.toFixed(3)} Hz`, `emerges from a balance whose free swing is ${watch.free.toFixed(3)} Hz`],
    ["emergent", "Elevator catch", `${(elevator.plate + elevator.dent).toFixed(2)} mm`, "of fall before a pawl bites a tooth plate"],
    ["ledger", "Energy books", `${sci(worst.j)} J`, `the largest residual across ${residuals.length} runs`],
  ],
  art: residualArt(),
};

/* ---------- Emergent numbers, each against its reference ---------- */
/** A ruler from lo to hi with marks: [value, label, class]. */
const ruler = (lo: number, hi: number, marks: [number, string, string][], unit: string, digits: number) => {
  const at = (v: number) => (((v - lo) / (hi - lo)) * 100).toFixed(2);
  return `<div class="ruler" role="img" aria-label="${marks.map(([v, l]) => `${l} ${v.toFixed(digits)} ${unit}`).join(", ")}"><span class="r-line"></span>${marks
    .map(([v, l, c]) => `<span class="r-mark ${c}" style="--at:${at(v)}%"><i></i><b>${v.toFixed(digits)}</b><small>${escape(l)}</small></span>`)
    .join("")}<span class="r-end lo">${lo.toFixed(digits)}</span><span class="r-end hi">${hi.toFixed(digits)} ${unit}</span></div>`;
};
const emergentFigure = () => {
  const gpct = apps.flyer.groundPct;
  const cards = [
    {
      k: "Watch escapement",
      v: `${watch.beat.toFixed(3)} Hz`,
      t: "The beat the escapement settles into",
      body: ruler(3.35, 3.39, [
        [watch.free, "free balance", "ref"],
        [watch.beat, "with escapement", "got"],
      ], "Hz", 3),
      foot: `The escapement's impulses slow the beat ${pct(watch.shift, 2)} below the balance's free swing (the Airy shift).`,
    },
    {
      k: "Watch amplitude",
      v: `${watch.amp.toFixed(4)} rad`,
      t: "The swing the balance pumps up to",
      body: ruler(1.565, 1.585, [
        [watch.ampClosed, "closed form", "ref"],
        [watch.amp, "computed", "got"],
      ], "rad", 4),
      foot: `Started at half speed, it climbs to within ${pct(watch.ampErr, 2)} of the closed-form steady amplitude.`,
    },
    {
      k: "Elevator safety catch",
      v: `${(elevator.plate + elevator.dent).toFixed(2)} mm`,
      t: "How far the platform falls before it is caught",
      body: ruler(0, elevator.limit + 0.1, [
        [elevator.plate, "tooth plate", "ref"],
        [elevator.plate + elevator.dent, "caught", "got"],
        [elevator.limit, "requirement", "lim"],
      ], "mm", 2),
      foot: `The rope is cut; the pawl swings out on its leaf spring and bites ${(elevator.dent * 1000).toFixed(0)} µm into the plate, inside the ${elevator.limit.toFixed(1)} mm requirement.`,
    },
    {
      k: "Two-headed drum",
      v: `sample ${drum.batter}`,
      t: "When the strike's sound reaches the microphone",
      body: ruler(48, 60, [
        [drum.tof, "time of flight", "ref"],
        [drum.batter, "batter mic", "got"],
        [drum.resonant, "resonant mic", "alt"],
      ], "", 1),
      foot: `At ${(rate / 1000).toFixed(0)} kHz, through exterior air at ${drum.c.toFixed(1)} m/s: the first sample after the ${drum.tof.toFixed(2)} that the distance predicts.`,
    },
  ];
  const minis = [
    [`${sci(ruchardt)}`, "Rüchardt gas-spring frequency, relative to closed form"],
    [`+${apps.flyer.groundN.toFixed(0)} N`, `ground-effect lift on the Flyer at rail exit (+${gpct}%), from mirror vortex images`],
  ];
  return figure({
    name: "emergent",
    result: `*${cards.length} behaviours* nobody typed in, each beside its reference`,
    hint: "The dark mark is the reference; the bright one came out.",
    kind: "data",
    source: ["receipt", "fsim", "apps"],
    caption: "Every reference is a closed form computed independently of the run.",
    chips: ["no-mock run", "estimates, labelled as such", "closed-form oracles"],
    how: `From ${"`"}examples/assemblies/summary-receipt.json${"`"}: the watch's ${"`"}beat_hz${"`"}, ${"`"}free_hz${"`"}, ${"`"}steady_amplitude_rad${"`"} and ${"`"}closed_form_amplitude_rad${"`"}; the elevator's ${"`"}plate_top_m${"`"} plus its ${"`"}penetration_m${"`"}; the drum's ${"`"}arrival_samples${"`"}. The elevator's requirement is the ${"`"}caught${"`"} clause of elevator.fsim. The receipt says of itself: “${receiptNoClaim}” The Flyer's ground-effect lift is from apps/wright-flyer/README.md at this commit (the engine's free-air lattice gives ${apps.flyer.freeN.toLocaleString("en-US")} N, with ground effect ${apps.flyer.withN.toLocaleString("en-US")} N).`,
    body: `<ul class="em">${cards
      .map((c) => `<li class="em-card"><p class="em-k">${escape(c.k)}</p><p class="em-v">${escape(c.v)}</p><p class="em-t">${escape(c.t)}</p>${c.body}<p class="em-f">${powers(escape(c.foot))}</p></li>`)
      .join("")}</ul><ul class="em-mini">${minis.map(([v, t]) => `<li><b>${powers(escape(v!))}</b><span>${escape(t!)}</span></li>`).join("")}</ul>`,
  });
};

/* ---------- The energy books ---------- */
const ledgerFigure = () => {
  const rows = residuals
    .map((r) => {
      const w = ((Math.log10(r.j) - LO) / (HI - LO)) * 100;
      return `<li><span class="lg-name">${escape(titleOf(r.id, r.key))}</span><span class="lg-bar"><i style="--w:${w.toFixed(2)}%"></i></span><span class="lg-v">${powers(sci(r.j))} J</span></li>`;
    })
    .join("");
  const axis = [-24, -22, -20, -18, -16, -14, -12, -10]
    .map((p) => `<span style="--at:${(((p - LO) / (HI - LO)) * 100).toFixed(2)}%">10<sup>−${Math.abs(p)}</sup></span>`)
    .join("");
  return figure({
    name: "ledger",
    result: `Energy closes to *${sci(worst.j)} J* or better in all *${residuals.length} runs*`,
    hint: "Shorter is better: the bar is the energy the books could not account for.",
    kind: "data",
    source: ["receipt"],
    caption: "Log scale; every connection's energy flow is booked each step.",
    chips: ["window energy ledger", "every port booked", "one residual per run"],
    how: `Every ${"`"}energy_residual_j${"`"} in ${"`"}examples/assemblies/summary-receipt.json${"`"}, one per transient run (the gas piston's from its compression run; both rubber mounts). The residual is what the system's energy ledger cannot account for over the run's window: work in, minus heat and stored energy, across every port. The stationary NIST board has no transient window and no residual.`,
    body: `<div class="lg"><div class="lg-axis" aria-hidden="true">${axis}</div><ol class="lg-rows">${rows}</ol></div>`,
  });
};

/* ---------- The drum, still (a live version may replace this body later) ---------- */
const drumFigure = () => {
  // Drawn in HTML on a percentage axis, so its type stays the page's size at every width.
  const s0 = 44;
  const s1 = 60;
  const at = (s: number) => `${(((s - s0) / (s1 - s0)) * 100).toFixed(2)}%`;
  const lanes = [
    ["Batter-side microphone", drum.batter, drum.batterPa, "got"],
    ["Resonant-side microphone", drum.resonant, drum.resonantPa, "alt"],
  ] as const;
  const ticks = Array.from({ length: (s1 - s0) / 4 + 1 }, (_, i) => s0 + i * 4)
    .map((s) => `<span style="--at:${at(s)}"><b>${s}</b></span>`)
    .join("");
  const lane = lanes
    .map(
      ([name, s, pa, c]) =>
        `<div class="dr-lane ${c}"><p class="dr-lab"><b>${name}</b><span>sample ${s} · peak ${pa >= 100 ? pa.toFixed(0) : pa.toFixed(1)} Pa</span></p><div class="dr-track"><i class="dr-pre" style="--w:${at(s)}"></i><i class="dr-dot" style="--at:${at(s)}"></i></div></div>`,
    )
    .join("");
  return figure({
    name: "drum",
    result: `The strike reaches the microphone at *sample ${drum.batter}*; time of flight says *${drum.tof.toFixed(2)}*`,
    hint: "The dashed line is where the distance and the speed of sound put it.",
    kind: "data",
    source: ["receipt", "fsim"],
    caption: `A hickory stick, two Mylar heads, sealed nitrogen, ${(rate / 1000).toFixed(0)} kHz microphones.`,
    chips: [`sound speed ${drum.c.toFixed(2)} m/s`, `air ${drum.rho.toFixed(3)} kg/m³`, `${(rate / 1000).toFixed(0)} kHz`],
    how: `${"`"}drum_strike.fsim${"`"} run through ${"`"}frankensim run${"`"}; ${"`"}arrival_samples${"`"}, the peak pressures and the exterior air's density and sound speed are from ${"`"}summary-receipt.json${"`"}. The predicted arrival is the microphone's distance divided by that sound speed, in samples at the description's ${rate} Hz. The same file runs in a browser through ${"`"}fs-runtime-wasm${"`"}.`,
    body: `<div class="dr" role="img" aria-label="The strike reaches the batter-side microphone at sample ${drum.batter} and the resonant-side microphone at sample ${drum.resonant}; time of flight predicts ${drum.tof.toFixed(2)}"><div class="dr-plot"><div class="dr-grid" aria-hidden="true">${ticks}</div><div class="dr-tof" style="--at:${at(drum.tof)}" aria-hidden="true"><span>time of flight ${drum.tof.toFixed(2)}</span></div>${lane}</div><p class="dr-ax">sample index at ${grouped(rate)} Hz</p></div>`,
  });
};

export function renderComputed() {
  return (
    chapterOpen(computed) +
    section({
      id: "emergent",
      eyebrow: "Emergent, then checked",
      title: "Numbers that *came out*, not went in.",
      kicker: "The gallery's descriptions declare geometry, materials and contacts. None of these results is among their inputs.",
      more: ["The emergence checklist", blob("docs/EMERGENCE_CHECKLIST.md")],
      body: emergentFigure(),
    }) +
    section({
      id: "ledger",
      eyebrow: "Conservation",
      title: "Every joule *accounted for*.",
      kicker: "Each connection between parts carries energy through a port, and the system books every transfer. At the end of a run the books close.",
      body: ledgerFigure(),
    }) +
    section({
      id: "drum",
      eyebrow: "Strike the drum",
      title: "Sound that *arrives on time*.",
      kicker: "Stick, heads, cavity and air are coupled in one system. The microphone hears the strike when the physics says it should.",
      body: drumFigure(),
    }) +
    chapterClose
  );
}
