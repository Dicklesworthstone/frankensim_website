import { aeronuc } from "../aeronuc";
import { gallery, galleryCommit, receipt as receiptInfo, receiptNoClaim, residuals, show, type Assembly, worstResidual } from "../data";
import { FALL, WAVE } from "../figures/_plot";
import { SPIN, spinY } from "../figures/_rotor";
import { highlight } from "../fsim";
import { blob, escape } from "../layout";
import { drum as drumLive, elevator as elevatorLive, rotor as rotorLive } from "../live";
import { excerpt, strip } from "../liveparts";
import { chapterClose, chapterOpen, embed, figure, grouped, icon, pct, powers, section, share, tabList, tabPanel, type Chapter } from "../parts";
import { brake, coupledDevices, devices, gclass, GDOMS, GWORDS, pairs, possiblePairs, type Device, type G } from "../physics";
import { spell } from "./physics";

/** The pairs the coupling section's kicker names in words, each checked to be coupled by the gallery. */
for (const [a, b] of [["M", "T"], ["M", "Tr"], ["M", "F"], ["M", "K"], ["F", "T"], ["T", "EM"], ["S", "T"], ["M", "Ae"], ["T", "Nu"]] as [G, G][])
  if (!pairs.some((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a))) throw Error(`No gallery device couples ${a} and ${b} any more: the coupling section's kicker names that pair`);
const drumDoms = devices.find((d) => d.id === "drum_strike")!.doms.length;
/** "a, b and c". */
const listed = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
/** The devices the gallery section's kicker names in words ("a glider", "fuel pins"), each checked to be in the gallery. */
for (const id of ["involute_gear_pair", "glider_phugoid", "rotor_spinup_bearing", "fuel_pin_reactivity_step", "fuel_pin_fe_centreline", "planar_four_bar_linkage"]) if (!devices.some((d) => d.id === id)) throw Error(`The gallery no longer has ${id}: the gallery section's kicker names it`);
/** Devices in "a · b · c" form, by their titles (some titles hold a comma or an "and"). */
const titled = (ds: { title: string }[]) => ds.map((d) => d.title).join(" · ");
/**
 * Devices that count for mechanics only through driven bodies (`:kind driven-body`, which lowers to a flow source: a
 * part whose motion is prescribed, such as the fuel pins' coolant held still). The rule counts their `:physics
 * (mechanics)`, so their pairs with mechanics stand; the coupling figure's method names them.
 */
const drivenOnly = devices.filter((d) => {
  if (!d.doms.includes("M")) return false;
  const mech = d.text.split(/\n(?= {2}\()/).filter((c) => /^\s*\(part "/.test(c) && /:physics \([a-z ]*\bmechanics\b/.test(c));
  return mech.length > 0 && mech.every((c) => /^\s*\(part "[^"]*"\s+:kind driven-body\b/.test(c));
});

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
const worst = worstResidual;
const titleOf = (id: string, key: string) => {
  const t = gallery.find((g) => g.family === id)?.title ?? id;
  const sub = /rubber_(\d+)k\./.exec(key);
  return sub ? `${t.replace(/, \d+ K$/, "")}, ${sub[1]} K` : t;
};

/** The ledger's log axis, joules. */
const LO = -24;
const HI = -2;

/* ---------- The opener's picture: the gallery's devices, each striped with the domains it couples ---------- */
const chip = (g: G) => `<i class="${gclass(g)}"></i>`;
const byBreadth = [...devices].sort((a, b) => b.doms.length - a.doms.length || a.title.localeCompare(b.title));
const cellsArt = () => {
  const cells = byBreadth.map((d) => `<li title="${escape(d.title)}"><span class="cell-bars">${d.doms.map(chip).join("")}</span></li>`).join("");
  const keys = GDOMS.map((g) => `<span class="op-k" style="--k:${GWORDS[g].colour}"><b>${devices.filter((d) => d.doms.includes(g)).length}</b> ${GWORDS[g].short.toLowerCase()}</span>`).join("");
  return `<div class="op-vis"><p class="op-head"><span>examples/assemblies, by domain</span><span class="op-src">${devices.length} files</span></p><div class="op-art cells-art"><ul class="cells">${cells}</ul></div><p class="op-cap">${keys}</p></div>`;
};

export const computed: Chapter = {
  id: "computed",
  number: "05",
  label: "Behaviour emerges",
  short: "Emerges",
  colour: "#f472b6",
  title: "Behaviour *emerges*.",
  thesis: `${devices.length} devices, each just a description; ${coupledDevices} couple two or more domains in one System. None says how it behaves: watches settle into their beat, brakes fade as they heat, drums sound on time.`,
  sections: [
    ["gallery", "Devices", `${devices.length}`, `${coupledDevices} of them couple two or more domains`],
    ["coupling", "Domain pairs", `${pairs.length} of ${possiblePairs}`, "coupled in one System by gallery devices"],
    ["emergent", "Watch beat", `${watch.beat.toFixed(3)} Hz`, `emerges from a balance whose free swing is ${watch.free.toFixed(3)} Hz`],
  ],
  art: cellsArt(),
};

/* ---------- The gallery: every device, its domains and what came out ---------- */
const ORIGIN = { receipt: "receipt", commit: "commit", readme: "README", test: "test", file: "its file", engine: "run here" } as const;
const brakeRun = brake.runs[0]!;
const resultOf = (d: Device): Assembly["result"] | { value: string; label: string; note: string; origin: "engine" } =>
  d.id === "eddy_current_brake"
    ? { value: `${brakeRun.end.toFixed(2)} m/s`, label: `speed ${Math.round(brake.horizon * 1000)} ms after entering at ${brake.v0} m/s`, note: `the plate warms ${brakeRun.rise.toFixed(2)} K as the brake fades`, origin: "engine" }
    : d.result;
const tile = (d: Device) => {
  const r = resultOf(d);
  return `<li class="gt"><div class="gt-top"><span class="gt-ds">${d.doms.map((g) => `<span class="${gclass(g)}">${GWORDS[g].short}</span>`).join("")}</span><span class="gt-o o-${r.origin}">${ORIGIN[r.origin]}</span></div><h4 class="gt-name"><a href="${blob(d.file)}">${escape(d.title)}</a></h4><p class="gt-v">${powers(escape(r.value))}</p><p class="gt-l">${escape(r.label)}</p><p class="gt-n">${powers(escape(r.note))}</p></li>`;
};
/** A residual, with a true minus sign. */
const signed = (x: number) => sci(x).replace(/^-/, "−");
/**
 * The tiles FrankenSim's runtime computed when this page was built: the brake's (chapter 02) and those src/aeronuc.ts
 * runs, each named with the closed form it was held to, its energy residual and the digest of its run.
 */
const engineText = (n: number) => {
  const { engine, glider: g, rotor: r, pin: p, fe: f, gears: q, bar: b } = aeronuc();
  const slices = engine.features.map((x) => x.replace(/^fs-runtime\/|-slices$/g, ""));
  const ran = byBreadth.filter((d) => resultOf(d).origin === "engine").map((d) => d.id);
  const said = [g, r, p, f, q, b].map((x) => x.id);
  if (ran.length !== n || [...ran].sort().join() !== [...said, "eddy_current_brake"].sort().join()) throw Error(`The gallery's "run here" tiles (${ran.join(", ")}) are not the ones its method names (src/chapters/computed.ts)`);
  const runs = [
    ["glider", g, ""],
    ["rotor", r, ""],
    ["fuel pin", p, ` of ${sci(p.banked)} J banked`],
    ["3-D pin", f, ` of ${sci(f.banked)} J banked`],
    ["gears", q, ""],
    ["four-bar", b, ""],
  ] as const;
  return `${n} were run by FrankenSim's own runtime when this page was built: the eddy-current brake (chapter 02) by the module in your tab (\`/engine/BUILD.json\`); the other ${said.length} by fs-runtime-wasm built with fs-runtime's ${listed(slices)} slices at ${engine.commit.slice(0, 10)}, a build-only module this site does not serve (its receipt is in \`/build.json\`): the glider, its phugoid period ${pct(g.periodErr)} from Lanchester's π√2·V/g at its own trim speed (its test allows ${pct(g.band, 0)}), its damping ζ ${g.zeta.toFixed(3)} against (D/L)/√2 = ${g.zetaL.toFixed(3)} from its glide slope; the rotor, its spin ${pct(r.spinErr, 2)} from where the drive meets Petroff's oil drag (Sommerfeld's factor, the oil card's viscosity at the oil's own temperature) plus the blades' own torque, its thrust ${pct(r.thrustErr, 2)} from actuator-disk momentum 2ρπR²v²; the fuel pin, its prompt jump ${pct(p.jumpErr, 2)} from β/(β − ρ), its fission rate after the scram (the heat it hands the fuel each step, less the card's 23 decay-heat groups) ${pct(p.dropErr, 2)} from the prompt drop; the 3-D pin, its mean rise above its surface ${pct(f.riseErr, 2)} from Kirchhoff's q′/(8πk) with the UO₂ card's k(T) (the runtime reports its mean temperature, not its centreline); the gears, their momentum in the tooth ratio held to ${sci(q.drift)}; the four-bar, its rocker's swing ${sci(Math.abs(b.swing - b.law))} rad from the closed loop's (its coupler could twist ${sci(b.slack)} rad), its launch energy accounted for to ${sci(b.worst)}. Energy residuals and digests (FNV-1a 64 over every step's probes): ${runs.map(([name, x, of]) => `${name} ${signed(x.residual)} J${of},\`${x.digest}\``).join("; ")}.`;
};
const galleryFigure = () => {
  const by = (o: string) => byBreadth.filter((d) => resultOf(d).origin === o).length;
  // How each device was run (src/data.ts `run`): from its own file, with a recorded result; as a Rust copy its test
  // builds ("twin"); or with no recorded result yet ("none"). Only the first count as run from their files.
  const twins = byBreadth.filter((d) => d.result.run === "twin");
  const unrun = byBreadth.filter((d) => d.result.run === "none");
  const ownTests = byBreadth.filter((d) => d.result.origin === "test" && !d.result.run);
  const ran = devices.length - twins.length - unrun.length;
  const names = (ds: Device[]) => listed(ds.map((d) => d.title.toLowerCase()));
  /**
   * The commits whose messages record results (the gallery's, and any other a tile names: src/data.ts `commit`), each
   * named by its short hash and date, with the devices whose results it records, so every "commit" tile can be traced.
   */
  const fromCommits = byBreadth.filter((d) => d.result.origin === "commit");
  const lineOf = (d: Device) => d.result.commit ?? galleryCommit;
  const commits = [...new Set(fromCommits.map(lineOf))]
    .map((line) => {
      const [sha, date] = line.split(" ") as [string, string];
      return { date, cite: `${sha} of ${date}`, ds: fromCommits.filter((d) => lineOf(d) === line) };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  const commitText = commits.length === 1 ? `the message of commit ${commits[0]!.cite}` : `the messages of commits ${listed(commits.map((c) => `${c.cite} (${titled(c.ds)})`))}`;
  // The disclosure names the file the twins' tests live in.
  if (twins.some((d) => !["articulated_arm_7dof", "double_pendulum"].includes(d.id))) throw Error("A new device is built as a Rust copy by its test: name its test file in the gallery's disclosure (src/chapters/computed.ts)");
  return figure({
    name: "gallery",
    result: `*${devices.length} devices*, ${ran === devices.length ? "each run from its own file" : `${ran} run from their own files`}; *${coupledDevices}* couple two or more domains in one System`,
    hint: "Open any tile for its description. The widest couplings come first.",
    kind: "data",
    source: ["fsim", "receipt", "readme", "commit", ...(by("test") ? (["code"] as const) : [])],
    caption: "Chips: the domains each device couples.",
    chips: [
      `${by("receipt")} from the receipt`,
      `${by("readme")} from the README`,
      `${by("commit")} from ${commits.length === 1 ? "a commit" : "commits"}`,
      ...(by("test") ? [`${by("test")} from ${by("test") === 1 ? "its test" : "their tests"}`] : []),
      ...(by("file") ? [`${by("file")} from ${by("file") === 1 ? "its file" : "their files"} alone`] : []),
      `${by("engine")} run here`,
    ],
    how: `Every tile is a file in examples/assemblies/ at this commit. Its domains follow the architecture study's rule: the \`:physics\` of each part, plus control for a \`(controller\` clause, acoustics for a microphone probe, contact and friction for a Hertz, shear-film, dry-friction, escapement or journal-bearing interface, and structures for a shell (other than a lifting surface's planform) or a modal part. A device counts for a domain when it has such a clause, so two domains in one device share one System; they need not be bonded to each other directly (the drum's microphones listen without pushing back). ${by("receipt")} results come from \`summary-receipt.json\`, the retained no-mock run of ${receiptInfo.families} device families; ${by("readme")} from the device's row in examples/assemblies/README.md, which records its oracle test; ${by("commit")} from ${commitText};${twins.length ? ` ${twins.length} from fs-system's articulated_tree_lowering.rs (the ${names(twins)}), whose tests build each device's links in Rust as its file declares them, lower them through the same registry and step them${twins.some((d) => d.id === "articulated_arm_7dof") ? " (the arm's with a tighter shoulder stop than its file's, so the tile gives only what the two share)" : ""}, while fs-fsim's tests admit each file;` : ""}${ownTests.length ? ` ${ownTests.length} from ${ownTests.length === 1 ? "its own test" : "their own tests"} in fs-runtime (the ${names(ownTests)}), which ${ownTests.length === 1 ? "reads the committed file, runs it and holds" : "read the committed files, run them and hold"} what emerges to a closed form, the bound the tile gives (no run has recorded ${ownTests.length === 1 ? "its" : "their"} numbers yet);` : ""}${unrun.length ? ` the ${names(unrun)} ${unrun.length === 1 ? "has" : "have"} no recorded result yet, so ${unrun.length === 1 ? "its tile gives" : "their tiles give"} what ${unrun.length === 1 ? "its file declares" : "their files declare"};` : ""} ${engineText(by("engine"))} The comparisons are with closed-form and manufactured solutions; each verdict is an estimate, labelled as one.`,
    body: `<ul class="gallery">${byBreadth.map(tile).join("")}</ul>`,
  });
};

/* ---------- The coupling matrix ---------- */
const couplingFigure = () => {
  const rowsG = GDOMS.slice(0, -1);
  const colsG = GDOMS.slice(1);
  // emerges.css keeps every cell a 24 px target (WCAG 2.2) at 320–1920 px for up to 10 columns; at 11 the cells fall to
  // 20 px on the narrowest phones. A new gallery domain past that needs the matrix's narrow layout revisited first.
  if (colsG.length > 10) throw Error(`The coupling matrix would have ${colsG.length} columns; emerges.css is checked for at most 10 (24 px targets at 320 px). Revisit its narrow layout, then raise this limit.`);
  const most = Math.max(...pairs.map((p) => p.devices.length));
  const start = pairs.findIndex((p) => p.devices.length === most);
  const head = `<span class="cm-corner"></span>${colsG.map((g) => `<span class="cm-ch ${gclass(g)}"><span>${GWORDS[g].short}</span></span>`).join("")}`;
  const body = rowsG
    .map(
      (a, r) =>
        `<span class="cm-rh ${gclass(a)}"><span class="cm-l">${GWORDS[a].name}</span><span class="cm-s">${GWORDS[a].short}</span></span>${colsG
          .map((b, c) => {
            if (c < r) return `<span class="cm-x"></span>`;
            const k = pairs.findIndex((p) => p.a === a && p.b === b);
            if (k < 0) return `<span class="cm-e" aria-hidden="true">·</span>`;
            const n = pairs[k]!.devices.length;
            return `<button type="button" class="cm-c${k === start ? " on" : ""}" data-i="${k}" style="--a:${(0.18 + (0.82 * n) / most).toFixed(2)}" aria-label="${escape(`${GWORDS[a].name} and ${GWORDS[b].name}: ${n} device${n === 1 ? "" : "s"}`)}">${n}</button>`;
          })
          .join("")}`,
    )
    .join("");
  const rows = pairs.map((p) => ({ name: `${GWORDS[p.a].name} + ${GWORDS[p.b].name}`, n: `${p.devices.length} device${p.devices.length === 1 ? "" : "s"}`, d: p.devices.map((d) => d.title).join(" · ") }));
  const r = rows[start]!;
  // The readout's boxes are as tall as the longest text they will hold (emerges.css draws it, hidden, under the shown
  // one), so a pick never changes their height.
  const longest = (xs: string[]) => xs.reduce((a, b) => (b.length > a.length ? b : a), "");
  const empty = GDOMS.flatMap((a, i) => GDOMS.slice(i + 1).filter((b) => !pairs.some((p) => p.a === a && p.b === b)).map((b) => `${GWORDS[a].short.toLowerCase()}–${GWORDS[b].short.toLowerCase()}`));
  return figure({
    name: "coupling",
    live: true,
    className: "fig-cm",
    result: `*${pairs.length} of ${possiblePairs}* pairs of domains coupled in one System by the gallery; the drum alone joins *${devices.find((d) => d.id === "drum_strike")!.doms.length}*`,
    hint: "Pick a cell to list its devices.",
    kind: "repo",
    source: ["fsim"],
    caption: "Each cell: devices whose clauses bring in both domains.",
    chips: [`${GDOMS.length} domains`, `${pairs.length} pairs coupled`, `${coupledDevices} multi-domain devices`],
    how: `Each device's domains as the gallery figure reads them, and a pair counted for every device that has both. Sharing one System is not the same as a direct bond between the two: in the drum, the microphones observe the heads without pushing back, and the conjugate-heat fin's air flow is computed once and then carries heat one way.${drivenOnly.length ? ` ${drivenOnly.length === 1 ? "One device counts" : `${spell(drivenOnly.length)} devices count`} for mechanics only through a driven body, a part whose motion is prescribed (${titled(drivenOnly)}).` : ""} The ${empty.length} pairs no gallery device couples yet: ${empty.join(", ")}.`,
    body: `<div class="cm"><div class="cm-grid" style="--cols:${colsG.length}" tabindex="0" role="group" aria-label="Pairs of domains and the devices that couple them. Arrow keys step through the coupled pairs." aria-describedby="cm-ro">${head}${body}</div><div class="cm-ro" id="cm-ro" aria-live="polite"><p class="cm-rk">Coupled in one System</p><p class="cm-rn" data-fit="${escape(longest(rows.map((x) => x.name)))}"><span data-k="name">${escape(r.name)}</span></p><p class="cm-rc" data-k="n">${r.n}</p><p class="cm-rd" data-fit="${escape(longest(rows.map((x) => x.d)))}"><span data-k="d">${escape(r.d)}</span></p></div>${share("coupling", { rows, start })}</div>`,
  });
};

/* ---------- Emergent numbers, each against its reference ---------- */
/** A ruler from lo to hi with marks: [value, label, class]. */
const ruler = (lo: number, hi: number, marks: [number, string, string][], unit: string, digits: number) => {
  // The rulers' spans are chosen around today's numbers: a mark that moves off its ruler stops the build.
  for (const [v, l] of marks) if (!(v >= lo && v <= hi)) throw Error(`The emergent figure's "${l}" mark (${v} ${unit}) is off its ruler, ${lo}–${hi}: widen it in src/chapters/computed.ts`);
  const at = (v: number) => (((v - lo) / (hi - lo)) * 100).toFixed(2);
  return `<div class="ruler" role="img" aria-label="${marks.map(([v, l]) => `${l} ${v.toFixed(digits)} ${unit}`).join(", ")}"><span class="r-line"></span>${marks
    .map(([v, l, c]) => `<span class="r-mark ${c}" style="--at:${at(v)}%"><i></i><b>${v.toFixed(digits)}</b><small>${escape(l)}</small></span>`)
    .join("")}<span class="r-end lo">${lo.toFixed(digits)}</span><span class="r-end hi">${hi.toFixed(digits)} ${unit}</span></div>`;
};
const emergentFigure = () => {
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
      // The ruler spans only the end of the fall, where the plate, the catch and the limit sit within 0.1 mm of each other.
      body: ruler(Math.floor((elevator.plate - 0.06) * 100) / 100, Math.ceil((elevator.limit + 0.05) * 100) / 100, [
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
  ];
  return figure({
    name: "emergent",
    result: `*${cards.length} behaviours* nobody typed in, each beside its reference`,
    hint: "The dark mark is the reference; the bright one came out.",
    kind: "data",
    source: ["receipt", "fsim", "apps"],
    caption: "Each reference stands apart from the run: closed form, geometry, limit.",
    chips: ["no-mock run", "every answer labelled", "independent references"],
    how: `From ${"`"}examples/assemblies/summary-receipt.json${"`"}: the watch's ${"`"}beat_hz${"`"}, ${"`"}free_hz${"`"}, ${"`"}steady_amplitude_rad${"`"} and ${"`"}closed_form_amplitude_rad${"`"}; the elevator's ${"`"}plate_top_m${"`"} plus its ${"`"}penetration_m${"`"}; the drum's ${"`"}arrival_samples${"`"}. The elevator's requirement is the ${"`"}caught${"`"} clause of elevator.fsim. The receipt says of itself: “${receiptNoClaim}”`,
    body: `<ul class="em">${cards
      .map((c) => `<li class="em-card"><p class="em-k">${escape(c.k)}</p><p class="em-v">${escape(c.v)}</p><p class="em-t">${escape(c.t)}</p>${c.body}<p class="em-f">${powers(escape(c.foot))}</p></li>`)
      .join("")}</ul><ul class="em-mini">${minis.map(([v, t]) => `<li><b>${powers(escape(v!))}</b><span>${escape(t!)}</span></li>`).join("")}</ul>`,
  });
};

/* ---------- Delete one line, lose the catch (live) ---------- */
const catchFigure = () => {
  const { written, deleted, plan, clause, limit, every } = elevatorLive;
  const mm = (m: number) => (m * 1000).toFixed(4);
  const msAt = (step: number) => (step * plan.dt_s * 1000).toFixed(2);
  // The pawl's pin joint as committed, with the leaf spring's clause marked: the line the figure deletes.
  const pin = highlight(excerpt(elevatorLive.fsim, [clause.trim()]));
  const a = pin.indexOf('<span class="t-k">:stiffness</span>');
  const endTok = '<span class="t-n">0rad</span>';
  const b = pin.indexOf(endTok, a) + endTok.length;
  if (a < 0 || b < endTok.length) throw Error("elevator.fsim: the leaf spring's clause is not where the figure marks it");
  const code = `${pin.slice(0, a)}<span class="leaf">${pin.slice(a, b)}</span>${pin.slice(b)}`;
  const y = (m: number) => ((m / FALL.top) * 100).toFixed(2);
  const yTicks = [0, 0.5, 1, 1.5, 2, 2.5].map((v) => `<span class="ct-yl" style="--y:${y(v / 1000)}%">${v}</span>`).join("");
  const xMs = (plan.horizon_s * 1000) | 0;
  const xTicks = Array.from({ length: Math.floor(xMs / 5) + 1 }, (_, i) => i * 5)
    .map((t) => `<span class="ct-xl" style="--x:${((t / (plan.horizon_s * 1000)) * 100).toFixed(2)}%">${t}</span>`)
    .join("");
  const grid = [0.5, 1, 1.5, 2].map((v) => `<line class="ct-g" x1="0" x2="${FALL.w}" y1="${((v / 1000 / FALL.top) * FALL.h).toFixed(1)}" y2="${((v / 1000 / FALL.top) * FALL.h).toFixed(1)}"/>`).join("");
  const lineAt = (m: number, cls: string) => `<line class="${cls}" x1="0" x2="${FALL.w}" y1="${((m / FALL.top) * FALL.h).toFixed(1)}" y2="${((m / FALL.top) * FALL.h).toFixed(1)}"/>`;
  const plate = elevator.plate / 1000;
  const plot = `<div class="ct-plot" role="img" aria-label="The platform's fall over ${(plan.horizon_s * 1000).toFixed(1)} ms: as written it stops at ${mm(written.max)} mm; with the leaf spring deleted it is still falling at ${mm(deleted.max)} mm">
<p class="lv-k ct-ax">Fall, mm</p><div class="ct-fall"><svg viewBox="0 0 ${FALL.w} ${FALL.h}" preserveAspectRatio="none" aria-hidden="true">${grid}${lineAt(limit, "ct-lim")}${lineAt(plate, "ct-plate")}<path class="ct-d" d="${deleted.fallPath}"/><path class="ct-w" d="${written.fallPath}"/><path class="ct-live" data-o="live"/></svg>${yTicks}<span class="ct-tag lim" style="--y:${y(limit)}%">requirement ${(limit * 1000).toFixed(1)}</span><span class="ct-tag plate" style="--y:${y(plate)}%">tooth plate ${(plate * 1000).toFixed(2)}</span></div>
<div class="ct-turn"><svg viewBox="0 0 ${FALL.w} ${FALL.th}" preserveAspectRatio="none" aria-hidden="true"><path class="ct-d" d="${deleted.turnPath}"/><path class="ct-w" d="${written.turnPath}"/><path class="ct-live" data-o="liveturn"/></svg><span class="ct-tl">pawl angle</span></div><div class="ct-xs">${xTicks}<span class="ct-xu">ms after the start</span></div></div>`;
  const card = (k: "written" | "deleted") => {
    const r = elevatorLive[k];
    const caught = !r.falling;
    return `<div class="ct-card ${k === "written" ? "w" : "d"}" data-card="${k}"><p class="lv-k">${k === "written" ? "As written" : "Leaf spring deleted"}</p><p class="ct-v"><b data-o="${k}-max">${mm(r.max)}</b><small>mm</small><span class="ct-say">${caught ? "caught" : "still falling"}</span></p><p class="ct-s">${caught ? `at step <span data-o="${k}-at">${grouped(r.at)}</span> (${msAt(r.at)} ms), inside the ${(limit * 1000).toFixed(1)} mm requirement` : `when the run ends at ${msAt(r.at)} ms, past the ${(limit * 1000).toFixed(1)} mm requirement`}</p><p class="ct-s">the pawl ${caught ? "swings" : "moves"} <span data-o="${k}-sw">${r.swing.toFixed(3)}</span> rad</p></div>`;
  };
  const data = { plan: { steps: plan.steps, dt: plan.dt_s, horizon: plan.horizon_s }, every, clause, runs: Object.fromEntries((["written", "deleted"] as const).map((k) => [k, { digest: elevatorLive[k].digest }])) };
  const pow = Math.log2(plan.dt_s);
  return figure({
    name: "catch",
    live: true,
    engine: true,
    result: `As written, the platform is caught at *${mm(written.max)} mm*. Delete one clause and it is *still falling* at ${mm(deleted.max)} mm`,
    hint: "Pick a description, then run it in your tab: the fall is drawn as it is computed.",
    kind: "live",
    source: ["fsim", "engine", "receipt"],
    caption: "Both runs were computed when this page was built.",
    chips: [`${grouped(plan.steps)} steps of 2^${pow < 0 ? "−" : ""}${Math.abs(pow)} s`, "one clause deleted", "the catch is no input"],
    how: `${"`"}elevator.fsim${"`"} as committed, and the same file with ${"`"}${clause.trim()}${"`"} deleted from the pawl's ${"`"}pin${"`"} joint. Each runs its whole time plan, ${grouped(plan.steps)} steps of 2^${pow} s, in FrankenSim's browser runtime ${"`"}fs-runtime-wasm${"`"}: when the page was built, under Bun's JavaScriptCore, and in your tab, in a Worker. The fall is the ${"`"}fall${"`"} probe (the platform's position) and the pawl's angle the ${"`"}turn${"`"} probe, read every step; the drawing keeps every ${every}th. Nothing in the file says where the platform stops: the cut rope, the pawl's spring, the tooth plates' Hertz contacts and the shoes' cited friction card decide it. The tooth plate's height and the requirement are the gallery receipt's ${"`"}plate_top_m${"`"} and the file's ${"`"}caught${"`"} clause. A digest is FNV-1a 64 over every step's probe snapshot, so equal digests mean the same run, bit for bit.`,
    body: `<div class="ct" data-view="written"><div class="ct-top">${tabList({ id: "ct", label: "The description", tabs: [["written", "As written"], ["deleted", "Leaf spring deleted"]], panel: () => "ct-panel-main" })}<button type="button" class="chip-btn ct-run" data-run>Run it in your tab</button></div><div class="ct-main" ${tabPanel("ct", "main", "written", false)}><div class="ct-left"><pre class="code fsim ct-ex" tabindex="0" aria-label="The pawl's pin joint in elevator.fsim; the marked clause is the leaf spring">${code}</pre><div class="ct-cards">${card("written")}${card("deleted")}</div></div>${plot}</div>${strip({ digest: written.digest, what: "at build, Bun · JavaScriptCore" })}${embed("catch", data)}</div>`,
  });
};

/* ---------- The energy books (shown in chapter 03, with the kernel that keeps them) ---------- */
export const ledgerFigure = () => {
  for (const r of residuals) if (r.j !== 0 && !(Math.log10(r.j) >= LO && Math.log10(r.j) <= HI)) throw Error(`${r.id}'s energy residual, ${r.j} J, is off the ledger's 1e${LO}–1e${HI} J axis in src/chapters/computed.ts`);
  const rows = residuals
    .map((r) => {
      const w = r.j === 0 ? 0 : ((Math.log10(r.j) - LO) / (HI - LO)) * 100;
      return `<li><span class="lg-name">${escape(titleOf(r.id, r.key))}</span><span class="lg-bar"><i style="--w:${w.toFixed(2)}%"></i></span><span class="lg-v">${r.j === 0 ? "0" : powers(sci(r.j))} J</span></li>`;
    })
    .join("");
  const axis = [-24, -20, -16, -12, -8, -4]
    .map((p) => `<span style="--at:${(((p - LO) / (HI - LO)) * 100).toFixed(2)}%">10<sup>−${Math.abs(p)}</sup></span>`)
    .join("");
  return figure({
    name: "ledger",
    result: `Energy closes to *${sci(worst.j)} J* or better in all *${residuals.length} runs*`,
    hint: "Shorter is better: the bar is the energy the books could not account for.",
    kind: "data",
    source: ["receipt"],
    caption: `Log scale. The largest, ${titleOf(worst.id, worst.key)}, gives off ${worst.heat}.`,
    chips: ["window energy ledger", "every port booked", "one residual per run"],
    how: `Every ${"`"}energy_residual_j${"`"} in ${"`"}examples/assemblies/summary-receipt.json${"`"}, one per transient run (the gas piston's from its compression run; both rubber mounts). The residual is what the system's energy ledger cannot account for over the run's window: work in, minus heat and stored energy, across every port. The stationary NIST board has no transient window and no residual.`,
    body: `<div class="lg"><div class="lg-axis" aria-hidden="true">${axis}</div><ol class="lg-rows">${rows}</ol></div>`,
  });
};

/* ---------- Strike the drum (live): stick speed and microphone distance are edits to the description ---------- */
/** Peak pressure as the lane prints it. */
const pa = (x: number) => (x >= 100 ? x.toFixed(0) : x.toFixed(1));
const drumFigure = () => {
  const { runs, plan, speeds, mics, gap, soundSpeed, speedClause, micClause } = drumLive;
  const first = runs.find((r) => r.v === 2 && r.z === 0.35)!;
  if (first.mb !== drum.batter || first.mr !== drum.resonant) throw Error("The drum in the page's engine and in the gallery receipt hear the strike at different samples");
  const n = plan.steps;
  const at = (s: number) => ((s / (n - 1)) * 100).toFixed(2);
  const ticks = Array.from({ length: Math.floor((n - 1) / 40) + 1 }, (_, i) => i * 40)
    .map((s) => `<span class="dm-xl" style="--x:${at(s)}%">${s}</span>`)
    .join("");
  const lane = (k: "mb" | "mr", name: string, arrive: number, peak: number) =>
    `<div class="dm-lane ${k}"><p class="dm-lab"><b>${name}</b><span>arrives at sample <b class="dm-n" data-o="${k}">${arrive}</b>${k === "mb" ? ` · time of flight <b class="dm-n" data-o="tof">${first.tof.toFixed(2)}</b>` : ""} · peak <b class="dm-n" data-o="p${k}">${pa(peak)}</b> Pa</span></p><div class="dm-tr"><svg viewBox="0 0 ${WAVE.w} ${WAVE.h}" preserveAspectRatio="none" aria-hidden="true"><line class="dm-z" x1="0" x2="${WAVE.w}" y1="${WAVE.mid}" y2="${WAVE.mid}"/><path class="dm-w" data-o="w${k}" d="${first.wave![k]}"/></svg>${k === "mb" ? `<i class="dm-m tof" data-o="xtof" style="--x:${at(first.tof)}"></i>` : ""}<i class="dm-m arr" data-o="x${k}" style="--x:${at(arrive)}"></i></div></div>`;
  const group = (label: string, key: string, items: number[], on: number, unit: string, fmt: (x: number) => string) =>
    `<div class="dm-ctl" role="group" aria-label="${label}"><span class="lv-k">${label}</span>${items.map((x) => `<button type="button" class="chip-btn" data-${key}="${x}" aria-pressed="${x === on}">${fmt(x)} ${unit}</button>`).join("")}</div>`;
  const data = {
    plan: { steps: n, dt: plan.dt_s },
    gap,
    c: soundSpeed,
    speed: speedClause,
    mic: micClause,
    runs: runs.map(({ v, z, digest }) => ({ v, z, digest })),
    audio: 0.25,
  };
  return figure({
    name: "drum",
    live: true,
    engine: true,
    result: `The strike reaches the microphone at *sample ${drum.batter}*; time of flight says *${drum.tof.toFixed(2)}*`,
    hint: "Change the stick's speed or move the microphone; then strike it and listen.",
    kind: "live",
    source: ["fsim", "engine", "receipt"],
    caption: `A hickory stick, two Mylar heads, sealed nitrogen, ${(rate / 1000).toFixed(0)} kHz microphones.`,
    chips: [`sound speed ${drum.c.toFixed(2)} m/s`, `${n} steps of 1/${grouped(rate)} s`, `${data.audio} s of sound, rendered here`],
    how: `${"`"}drum_strike.fsim${"`"} as committed, with the stick's ${"`"}:linear-velocity${"`"} and the batter-side microphone's ${"`"}:position${"`"} rewritten when you choose another speed or distance. FrankenSim's browser runtime, ${"`"}fs-runtime-wasm${"`"}, loads the file with its cited cards (the Mylar heads, the hickory stick, the nitrogen) and steps it ${n} times at ${grouped(rate)} Hz; the lanes are the two ${"`"}microphone${"`"} probes, each scaled to its own peak. The arrival is the first sample past a thousandth of the peak, as the gallery's oracle reads it. Time of flight is not an input: the stick closes its ${gap * 1000} mm gap, then sound crosses to the microphone, (gap ÷ speed + distance ÷ ${soundSpeed.toFixed(2)} m/s) × ${grouped(rate)} − 1, with the exterior air's sound speed from ${"`"}summary-receipt.json${"`"}. All ${runs.length} choices were run when the page was built; the tab runs the one you pick and compares digests (FNV-1a 64 over every step's probe snapshot). The sound is the batter-side microphone, ${data.audio} s of it, rendered by the runtime's ${"`"}render_f32${"`"} one step per sample, then played: the engine renders about twice as slowly as real time, so it is not streamed.`,
    body: `<div class="dm"><div class="dm-top">${group("Stick", "speed", speeds, 2, "m/s", String)}${group("Microphone", "mic", mics, 0.35, "m", (z) => z.toFixed(2))}<p class="dm-go"><button type="button" class="chip-btn dm-play" data-play>${icon("play")}Strike and listen</button><span class="dm-snd" data-o="snd" aria-live="polite"></span></p></div><div class="dm-plot" role="img" aria-label="The two microphones' pressure over ${n} samples: the strike reaches the batter side at sample ${drum.batter}, against ${drum.tof.toFixed(2)} by time of flight, and the resonant side at sample ${drum.resonant}">${lane("mb", "Batter-side microphone", first.mb, first.peakMb)}${lane("mr", "Resonant-side microphone", first.mr, first.peakMr)}<div class="dm-xs">${ticks}<span class="dm-xu">sample at ${grouped(rate)} Hz</span></div></div>${strip({ digest: first.digest, what: "at build, Bun · JavaScriptCore" })}${embed("drum", data)}</div>`,
  });
};

/* ---------- Spin the rotor: aerodynamics run in the reader's tab ---------- */
/** A torque as a button and the readout write it: "0.5", "1.0", "1.25". */
const nm = (q: number) => (Math.round(q * 100) % 10 ? q.toFixed(2) : q.toFixed(1));
const rotorFigure = () => {
  const { runs, first, plan, torques, torque0, clause, oilStart, top, band } = rotorLive;
  const yPct = (y: number) => ((y / SPIN.h) * 100).toFixed(2);
  const steps = Array.from({ length: top / 50 + 1 }, (_, i) => i * 50);
  const grid = steps
    .slice(1, -1)
    .map((w) => `<line class="ct-g" x1="0" x2="${SPIN.w}" y1="${spinY(w, top).toFixed(1)}" y2="${spinY(w, top).toFixed(1)}"/>`)
    .join("");
  const yTicks = steps.map((w) => `<span class="spn-yl" style="--y:${yPct(spinY(w, top))}%">${w}</span>`).join("");
  const xTicks = Array.from({ length: Math.round(plan.horizon_s / 0.5) + 1 }, (_, i) => i * 0.5)
    .map((t) => `<span class="ct-xl" style="--x:${((t / plan.horizon_s) * 100).toFixed(2)}%">${t}</span>`)
    .join("");
  const balY = spinY(first.balance, top).toFixed(1);
  const plot = `<div class="spn-plot" role="img" aria-label="The rotor's spin over ${plan.horizon_s} s under a ${nm(torque0)} N·m drive: it climbs to ${first.spin.toFixed(1)} rad/s, near the ${first.balance.toFixed(1)} rad/s where drive, oil drag and blade drag balance"><p class="lv-k spn-ax">Spin, rad/s</p><div class="spn-fig"><svg viewBox="0 0 ${SPIN.w} ${SPIN.h}" preserveAspectRatio="none" aria-hidden="true">${grid}<line class="spn-bal" data-o="bal" x1="0" x2="${SPIN.w}" y1="${balY}" y2="${balY}"/><path class="spn-w" data-o="spin" d="${first.path}"/></svg>${yTicks}<span class="spn-tag" data-o="baltag" style="--y:${yPct(Number(balY))}%"><span>balance <b data-o="balv">${first.balance.toFixed(1)}</b></span></span></div><div class="ct-xs">${xTicks}<span class="ct-xu">s after the start</span></div></div>`;
  const read = (k: string, label: string, v: string, unit: string) => `<div class="spn-r"><p class="lv-k">${label}</p><p class="spn-v"><b data-o="${k}">${v}</b><small>${unit}</small></p></div>`;
  const data = { plan: { steps: plan.steps, dt: plan.dt_s, horizon: plan.horizon_s }, clause, torque0, oilStart, top, runs: runs.map(({ q, digest, balance }) => ({ q, digest, balance })) };
  const ms = Math.round(plan.dt_s * 1000);
  return figure({
    name: "rotor",
    live: true,
    engine: true,
    result: `A ${nm(torque0)} N·m drive spins the rotor up to *${first.spin.toFixed(1)} rad/s*, pushing *${first.thrust.toFixed(2)} N* of thrust`,
    hint: "Pick a drive torque: your tab spins the rotor up again and reads what comes out.",
    kind: "live",
    source: ["fsim", "engine", "cards"],
    caption: "Every torque was run when this page was built.",
    chips: [`${grouped(plan.steps)} steps of ${ms} ms`, "NACA 0012 blades on Shell S2 oil", "spin and thrust are no input"],
    how: `${"`"}rotor_spinup_bearing.fsim${"`"} as committed, with the drive's ${"`"}${clause}${"`"} rewritten when you pick another torque. FrankenSim's browser runtime, ${"`"}fs-runtime-wasm${"`"} (the module in your tab, built with fs-runtime's aero slice), loads the file with its cited cards (the basswood blades, the NACA 0012 section polar of Sheldahl and Klimas, the Shell S2 oil, the aluminium housing) and steps its whole time plan, ${grouped(plan.steps)} steps of ${ms} ms, when the page was built, under Bun's JavaScriptCore, and in your tab, in a Worker. The line is the ${"`"}rotor_spin${"`"} probe, every step; thrust is the ${"`"}rotor_thrust${"`"} probe and the bearing's warming its housing's ${"`"}housing_temp${"`"} probe, at the end; the oil is taken at that temperature. Nothing in the file says how fast it turns or how hard it pushes: the blades' lift and drag from their section card, the air they pull through, and the oil's shear, which eases as the oil warms, decide it, so the spin is still creeping up at ${plan.horizon_s} s. The dashed line is where the drive meets the drags: Petroff's bearing drag (Sommerfeld's factor, the oil card's ρ·ν at the oil's final temperature) plus the blades' own torque, Ω = (−c + √(c² + 4KQ)) / 2K, worked out when the page was built; the build stops if a run ends more than ${pct(band, 0)} from it, the band the rotor's own test uses. All ${runs.length} torques were run then; the tab runs the one you pick and compares digests (FNV-1a 64 over every step's probe snapshot).`,
    body: `<div class="spn"><div class="spn-top"><div class="dm-ctl" role="group" aria-label="Drive torque"><span class="lv-k">Drive torque</span>${torques.map((q) => `<button type="button" class="chip-btn" data-q="${q}" aria-pressed="${q === torque0}">${nm(q)} N·m</button>`).join("")}</div><code class="spn-code">:history <span data-o="clause">${clause}</span></code></div><div class="spn-main">${plot}<div class="spn-read">${read("spin-v", "Steady spin", first.spin.toFixed(1), "rad/s")}${read("thrust-v", "Thrust", first.thrust.toFixed(2), "N")}${read("warm-v", "Bearing warmed", first.warm.toFixed(2), "K")}<p class="sr" role="status" data-o="say"></p></div></div>${strip({ digest: first.digest, what: "at build, Bun · JavaScriptCore" })}${embed("rotor", data)}</div>`,
  });
};

export function renderComputed() {
  return (
    chapterOpen(computed) +
    section({
      id: "gallery",
      eyebrow: "The gallery",
      title: `${devices.length} devices, *one generic path*.`,
      kicker: "Watches, gears, drums, pistons, brakes, bearings, heat sinks, a flag in a flow, a glider, a rotor and fuel pins: each one just a description.",
      more: ["examples/assemblies", blob("examples/assemblies/README.md")],
      body: galleryFigure(),
    }) +
    section({
      id: "coupling",
      eyebrow: "The coupling matrix",
      title: "Which physics *meet in one device*.",
      kicker: `Mechanics with heat, contact, fluids, control and aerodynamics; heat with fluids, electromagnetics, structures and nuclear; ${spell(drumDoms).toLowerCase()} domains at once in the drum. Each pair meets in one System, with no pairing code between them.`,
      body: couplingFigure(),
    }) +
    section({
      id: "emergent",
      eyebrow: "Emergent, then checked",
      title: "Numbers that *came out*, not went in.",
      kicker: "The gallery's descriptions declare geometry, materials and contacts. None of these results is among their inputs.",
      more: ["The emergence checklist", blob("docs/EMERGENCE_CHECKLIST.md")],
      body: emergentFigure(),
    }) +
    section({
      id: "catch",
      eyebrow: "Delete one line",
      title: "Delete one line. *Lose the catch.*",
      kicker: "Cut the rope and the pawl swings out on its leaf spring to bite a tooth plate; delete the spring's clause and the machine falls through. Safety catches and fall-arrest brakes work this way.",
      more: ["elevator.fsim", blob("examples/assemblies/elevator.fsim")],
      body: catchFigure(),
    }) +
    section({
      id: "drum",
      eyebrow: "Strike the drum",
      title: "Sound that *arrives on time*.",
      kicker: "Stick, heads and sealed cavity are coupled in one System, and microphones listen in the air outside. The strike arrives when the physics says it should.",
      body: drumFigure(),
    }) +
    section({
      id: "rotor",
      eyebrow: "Spin the rotor",
      title: "Aerodynamics, *run in your tab*.",
      kicker: "Two basswood blades on an oil-film bearing, turned by a steady torque. How fast they spin and how hard they push comes out of the blades' section card, the air and the oil.",
      more: ["rotor_spinup_bearing.fsim", blob("examples/assemblies/rotor_spinup_bearing.fsim")],
      body: rotorFigure(),
    }) +
    chapterClose
  );
}
