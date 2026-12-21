/**
 * The live figures' first views, computed when the site is built by the same engine the page runs: FrankenSim's own
 * browser runtime (crates/fs-runtime-wasm with fs-runtime's aero slice, the shipped module engine/build.sh writes into
 * engine/dist/), answering engine/first.ts's requests under Bun. Each figure writes these replies into the page, so its
 * first view is the engine's, at its final height; the reader's tab then asks its own Worker the same questions and
 * shows that the answers carry the same digest. This file also publishes the engine under /engine/ (module, Worker,
 * device bundles, the build receipt), checks that it is the lean shipped module, and records both modules for build.json
 * (the build-only one, with every slice, runs src/aeronuc.ts's gallery devices and is never published).
 *
 * Nothing here integrates or scales a physical quantity: it loads a gallery description (or an edit of it), steps the
 * engine, reads probes and the energy ledger, and draws them with src/figures/_plot.ts and _rotor.ts, the same code the
 * page uses. The closed forms the figures compare with (time of flight, the watch's scaling laws, the rotor's balance of
 * drive and drags) are computed beside the run, never fed into it, and the build stops if a run strays from them.
 *
 * The replies are kept in .cache/live-<key>.json, keyed by the module's SHA-256, the device bundles, the code that asks
 * (this file, _plot.ts, _rotor.ts, aeronuc.ts, engine/first.ts, protocol.js and the module's glue) and what the runs are
 * checked against (runtime.test.mjs, the receipt's watch and drum, the rotor's test and oil card), so a rebuild with
 * nothing changed does not run the engine again.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { bundle, headCommit } from "../engine/devices";
import { ask, buildDist, dist, receipt as engineReceipt } from "../engine/first";
import { rotorBalance } from "./aeronuc";
import { RECEIPT_FILE, show } from "./data";
import { arrival, decimal, edit, readFall, swing, swingPath, wavePath, type Knob } from "./figures/_plot";
import { readRotor, spinPath, torqueClause } from "./figures/_rotor";

const root = resolve(import.meta.dir, "..");
const sha = (b: string | Uint8Array) => createHash("sha256").update(b).digest("hex");

/* ---------- The devices, from FrankenSim's HEAD (engine/devices.ts) ---------- */
const DEVICES = ["pocket_watch_escapement", "elevator", "drum_strike", "forced_oscillator", "rotor_spinup_bearing"] as const;
type Device = (typeof DEVICES)[number];
const bundles = Object.fromEntries(DEVICES.map((d) => [d, bundle(d)])) as Record<Device, ReturnType<typeof bundle>>;
const packBytes = Object.fromEntries(DEVICES.map((d) => [d, new Uint8Array(Buffer.from(bundles[d].packs, "base64"))])) as Record<Device, Uint8Array>;
const load = (session: string, device: Device, fsim = bundles[device].fsim) =>
  ask({ op: "load", session, fsim, packs: packBytes[device], lengths: bundles[device].pack_lengths });
function must<T extends { ok: boolean; refusal?: unknown }>(r: T, what: string): T & { ok: true } {
  if (!r.ok) throw Error(`${what}: the engine refused: ${JSON.stringify(r.refusal)}`);
  return r as T & { ok: true };
}
/** The one occurrence of `from` in a description, or the build stops: the file has changed under a figure. */
function once(text: string, from: string, what: string) {
  const at = text.indexOf(from);
  if (at < 0 || text.indexOf(from, at + 1) >= 0) throw Error(`${what}: "${from}" is not in the description exactly once`);
  return from;
}

/* ---------- The watch: four knobs, each one clause of the description ---------- */
const watchFsim = bundles.pocket_watch_escapement.fsim;
/**
 * The knobs. `from` is the committed clause, `pre`/`post` frame the value written in its place (in SI, plain
 * decimals as the file writes them). `beat` and `swing` are each knob's exponents in the closed-form scaling laws the
 * figure compares with: beat ∝ √(k/I), the hairspring's k ∝ t³ and the balance's I ∝ its thickness; and, from the
 * energy balance per swing (work in from the mainspring = viscous loss pi c w A^2), swing^2 ∝ torque / (c w) with the oil's
 * c ∝ 1/gap.
 */
const KNOBS: Knob[] = [
  { id: "blade", label: "Hairspring blade", unit: "µm", si: 1e-6, values: [30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80], base: 50, from: ":blade-thickness 0.00005m", pre: ":blade-thickness ", post: "m", law: "k ∝ t³", beat: 3 / 2, swing: -3 / 4 },
  { id: "torque", label: "Mainspring torque", unit: "µN·m", si: 1e-6, values: [10, 15, 20, 25, 30, 35, 40, 45, 50], base: 25, from: "(constant 0.000025N*m)", pre: "(constant ", post: "N*m)", law: "work ∝ torque", beat: 0, swing: 1 / 2 },
  { id: "gap", label: "Pivot oil gap", unit: "µm", si: 1e-6, values: [3, 4, 5, 6, 7, 8, 9, 10], base: 5, from: ":gap 0.000005m", pre: ":gap ", post: "m", law: "drag ∝ 1/gap", beat: 0, swing: 1 / 2 },
  { id: "thick", label: "Balance thickness", unit: "mm", si: 1e-3, values: [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2], base: 1, from: "(box 0.01m 0.01m 0.001m)", pre: "(box 0.01m 0.01m ", post: "m)", law: "I ∝ thickness", beat: -1 / 2, swing: 1 / 4 },
];
for (const k of KNOBS) {
  once(watchFsim, k.from, `pocket_watch_escapement.fsim, the ${k.id} knob`);
  if (`${k.pre}${decimal(k.base * k.si)}${k.post}` !== k.from) throw Error(`The ${k.id} knob does not rewrite its own clause unchanged`);
  if (!k.values.includes(k.base)) throw Error(`The ${k.id} knob's stops miss the committed value`);
}
const baseValues = Object.fromEntries(KNOBS.map((k) => [k.id, k.base]));
if (edit(watchFsim, KNOBS, baseValues) !== watchFsim) throw Error("The knobs at their committed values do not give back the committed description");

/** How far a knob's run may stray from its scaling law, at either end of its range, before the build stops. */
export const LAW_TOLERANCE = 0.025;

/** Three bad edits, each one change to the committed text; the engine's refusal of each is shown. */
const BAD = [
  { id: "unit", label: "A wrong unit", note: "the mainspring's torque in newtons", from: "(constant 0.000025N*m)", to: "(constant 0.000025N)" },
  { id: "card", label: "A missing material", note: "a hairspring alloy no cited card covers", from: ':material "steel-music-wire-ligo-p1400229" :query-temp 293.15K\n    :physics (mechanics) :fidelity lumped)', to: ':material "brass-cz121" :query-temp 293.15K\n    :physics (mechanics) :fidelity lumped)' },
  { id: "clause", label: "A misspelt clause", note: "source, as sorce", from: '(source "mainspring"', to: '(sorce "mainspring"' },
];
for (const b of BAD) once(watchFsim, b.from, `pocket_watch_escapement.fsim, the "${b.id}" bad edit`);
const capLimit = Number(/\(requirement "amplitude_cap"[^)]*:limit ([\d.]+)rad\)/.exec(watchFsim)?.[1]);
if (!Number.isFinite(capLimit)) throw Error("pocket_watch_escapement.fsim's amplitude cap has moved");
const watchPlan = bundles.pocket_watch_escapement.time_plan!;

/* ---------- The elevator: one clause deleted ---------- */
const elevatorFsim = bundles.elevator.fsim;
const LEAF = once(elevatorFsim, " :stiffness 0.05N*m/rad :rest 0rad", "elevator.fsim, the leaf spring");
const elevatorPlan = bundles.elevator.time_plan!;
const EVERY = 16;
const caughtLimit = Number(/\(requirement "caught" [^)]*:limit ([\d.]+)m\)/.exec(elevatorFsim)?.[1]);
if (!Number.isFinite(caughtLimit)) throw Error("elevator.fsim's catch requirement has moved");

/* ---------- The drum: stick speed and microphone distance ---------- */
const drumFsim = bundles.drum_strike.fsim;
const SPEED = once(drumFsim, ":linear-velocity (-2m/s 0m/s 0m/s)", "drum_strike.fsim, the stick's speed");
const MIC = once(drumFsim, '(probe "mb" :kind microphone :target "batter" :position (0.08m 0.05m 0.35m)', "drum_strike.fsim, the batter-side microphone");
const drumPlan = bundles.drum_strike.time_plan!;
const gap = Number(/\(interface "hit" [\s\S]*?:gap ([\d.]+)m/.exec(drumFsim)?.[1]);
if (!Number.isFinite(gap)) throw Error("drum_strike.fsim's stick gap has moved");
const gallery = (JSON.parse(show(RECEIPT_FILE)) as { assemblies: Record<string, any> }).assemblies;
const drumReceipt = gallery.drum_strike;
const watchReceipt = gallery.pocket_watch_escapement as { beat_hz: number; steady_amplitude_rad: number; free_hz: number };
const soundSpeed: number = drumReceipt.exterior_air.sound_speed_m_s;
const speeds = [1, 2, 4];
const mics = [0.35, 0.7];
const drumEdit = (v: number, z: number) => drumFsim.replace(SPEED, `:linear-velocity (-${v}m/s 0m/s 0m/s)`).replace(MIC, MIC.replace("0.35m)", `${z.toFixed(2)}m)`));
if (drumEdit(2, 0.35) !== drumFsim) throw Error("The drum's committed stick speed and microphone are not 2 m/s and 0.35 m");

/* ---------- The rotor: its drive torque ---------- */
const rotorFsim = bundles.rotor_spinup_bearing.fsim;
const rotorPlan = bundles.rotor_spinup_bearing.time_plan!;
const DRIVE = /\(source "drive" :part "rotor" :port "rotation" :history (\(constant ([\d.]+)N\*m\))\)/.exec(rotorFsim);
if (!DRIVE) throw Error("rotor_spinup_bearing.fsim's drive has moved");
/** The committed clause, its torque, and the figure's choices: half to one and a half times it. */
const torqueAt = once(rotorFsim, DRIVE[1]!, "rotor_spinup_bearing.fsim, the drive torque");
const torque0 = Number(DRIVE[2]);
const torques = [0.5, 0.75, 1, 1.25, 1.5].map((x) => x * torque0);
if (torqueClause(torque0) !== torqueAt) throw Error(`The rotor's committed drive ${torqueAt} is not written as the figure writes a torque`);
const rotorEdit = (q: number) => rotorFsim.replace(torqueAt, torqueClause(q));
const oilStart = Number(/\(part "housing"[\s\S]*?:temperature ([\d.]+)K\)\)/.exec(rotorFsim)?.[1]);
if (!Number.isFinite(oilStart)) throw Error("rotor_spinup_bearing.fsim's oil start temperature has moved");

/* ---------- The oscillator: the test's own sequence ---------- */
const test = show("crates/fs-runtime-wasm/tests/runtime.test.mjs");
const grab = (re: RegExp, what: string) => {
  const m = re.exec(test);
  if (!m) throw Error(`runtime.test.mjs: ${what} has moved`);
  return m;
};
const oscTest = grab(/^test\("forced_oscillator\.fsim wasm matches native Rust bit-for-bit"[\s\S]*?^\}\);/m, "the oscillator test")[0];
const drumTest = grab(/^test\("drum_strike\.fsim wasm matches native Rust[\s\S]*?^\}\);/m, "the drum test")[0];
const oscSeq = (() => {
  const steps = Number(/for \(let k = 0; k < (\d+); k\+\+\) \{\s*assert\.equal\(rt\.step\((1e-\d+)\)/.exec(oscTest)?.[1]);
  const dt = Number(/rt\.step\((1e-\d+)\)/.exec(oscTest)?.[1]);
  const rev = /rt\.set_input_by_name\("(\w+)", (-?[\d.]+)\);\s*for \(let k = 0; k < (\d+); k\+\+\)/.exec(oscTest);
  const block = /const block = new Float32Array\((\d+)\);[\s\S]*?f32Bits\(block, (\d+)\), (0x[0-9a-f]{8})/.exec(oscTest);
  const pins = [...oscTest.matchAll(/f64Bits\((snap\d+), (pos|vel)\.offset\), (0x[0-9a-f]{16})n/g)].map((m) => ({ at: m[1]!, probe: m[2] === "pos" ? "mass_pos" : "mass_vel", bits: m[3]!.slice(2) }));
  if (!steps || !dt || !rev || !block || pins.length !== 4) throw Error("runtime.test.mjs: the oscillator's sequence has moved");
  return { steps, dt, input: rev[1]!, value: Number(rev[2]), more: Number(rev[3]), block: Number(block[1]), index: Number(block[2]), f32: block[3]!.slice(2), pins };
})();
const drumSeq = (() => {
  const m = /for \(let k = 0; k < (\d+); k\+\+\) rt2\.step\(dt\);\s*const block = new Float32Array\((\d+)\);[\s\S]*?f32Bits\(block, (\d+)\), (0x[0-9a-f]{8})/.exec(drumTest);
  if (!m) throw Error("runtime.test.mjs: the drum's f32 sequence has moved");
  return { steps: Number(m[1]), block: Number(m[2]), index: Number(m[3]), f32: m[4]!.slice(2), dt: 1 / 48000 };
})();
const f32hex = (x: number) => {
  const v = new DataView(new ArrayBuffer(4));
  v.setFloat32(0, x);
  return v.getUint32(0).toString(16).padStart(8, "0");
};

/* ---------- The runs ---------- */
const residual = (session: string) => (must(ask({ op: "ledger", session }), "ledger").ledger as { totals: { energy_residual_j: number } }).totals.energy_residual_j;

function watchRun(fsim: string) {
  must(load("watch", "pocket_watch_escapement", fsim), "the watch");
  const r = must(ask({ op: "run", session: "watch", steps: watchPlan.steps, dt: watchPlan.dt_s, probes: ["turn"], digest: true }), "the watch's run");
  const s = swing(r.trace.turn!, watchPlan.dt_s);
  return { beat: s.beat, amp: s.amp, path: swingPath(s.peaks, watchPlan.horizon_s), halves: s.peaks.length, digest: r.digest!.hex, residual: residual("watch"), ms: r.ms };
}
function elevatorRun(fsim: string) {
  must(load("elevator", "elevator", fsim), "the elevator");
  const r = must(ask({ op: "run", session: "elevator", steps: elevatorPlan.steps, dt: elevatorPlan.dt_s, probes: ["fall", "turn"], digest: true }), "the elevator's run");
  return { ...readFall(r.trace.fall!, r.trace.turn!, elevatorPlan), digest: r.digest!.hex, residual: residual("elevator"), ms: r.ms };
}
function drumRun(v: number, z: number) {
  must(load("drum", "drum_strike", drumEdit(v, z)), "the drum");
  const r = must(ask({ op: "run", session: "drum", steps: drumPlan.steps, dt: drumPlan.dt_s, probes: ["mb", "mr"], digest: true }), "the drum's strike");
  const mb = arrival(r.trace.mb!);
  const mr = arrival(r.trace.mr!);
  return {
    v,
    z,
    mb: mb.index,
    mr: mr.index,
    peakMb: mb.peak,
    peakMr: mr.peak,
    // Time of flight: the stick closes its gap, then sound crosses to the microphone; sample k is at (k + 1) dt.
    tof: (gap / v + z / soundSpeed) / drumPlan.dt_s - 1,
    digest: r.digest!.hex,
    residual: residual("drum"),
    wave: v === 2 && z === 0.35 ? { mb: wavePath(r.trace.mb!, mb.peak), mr: wavePath(r.trace.mr!, mr.peak) } : undefined,
    ms: r.ms,
  };
}
function oscRun() {
  must(load("osc", "forced_oscillator"), "the oscillator");
  const a = must(ask({ op: "run", session: "osc", steps: oscSeq.steps, dt: oscSeq.dt, probes: "none", digest: true }), "the oscillator");
  const r1 = must(ask({ op: "read", session: "osc" }), "read");
  must(ask({ op: "set_input", session: "osc", name: oscSeq.input, value: oscSeq.value }), "set_input");
  const b = must(ask({ op: "run", session: "osc", steps: oscSeq.more, dt: oscSeq.dt, probes: "none", digest: true }), "the oscillator");
  const r2 = must(ask({ op: "read", session: "osc" }), "read");
  const blk = must(ask({ op: "render", session: "osc", probe: "mass_pos", dt: oscSeq.dt, n: oscSeq.block }), "render");
  const bits = oscSeq.pins.map((p) => ({ ...p, got: ((p.at === `snap${oscSeq.steps}` ? r1 : r2).bits[p.probe] as string) }));
  return { digest: b.digest!.hex, snapshots: b.digest!.snapshots, bits, f32: f32hex(blk.samples![oscSeq.index]!), ms: a.ms + b.ms };
}
/**
 * The rotor at one drive torque: the spin-up and its end, held to the closed-form balance of drive, oil drag and blade
 * drag (src/aeronuc.ts `rotorBalance`, within the band the rotor's own test uses), or the build stops.
 */
function rotorRun(q: number) {
  const fsim = rotorEdit(q);
  must(load("rotor", "rotor_spinup_bearing", fsim), `the rotor at ${q} N·m`);
  const r = must(ask({ op: "run", session: "rotor", steps: rotorPlan.steps, dt: rotorPlan.dt_s, probes: "all", digest: true }), `the rotor's run at ${q} N·m`);
  if (r.steps !== rotorPlan.steps) throw Error(`The rotor at ${q} N·m stopped after ${r.steps} steps`);
  const end = readRotor(r.trace, oilStart);
  const { balance, band } = rotorBalance(fsim, end);
  if (!(Math.abs(end.spin / balance - 1) <= band)) throw Error(`The rotor at ${q} N·m ends at ${end.spin} rad/s; drive, oil drag and blade drag balance at ${balance}, outside the test's ${band}`);
  return { q, spin: end.spin, thrust: end.thrust, warm: end.warm, balance, band, digest: r.digest!.hex, residual: residual("rotor"), ms: r.ms, trace: q === torque0 ? Array.from(r.trace.rotor_spin!) : undefined };
}
function drumF32() {
  must(load("drum-f32", "drum_strike"), "the drum");
  must(ask({ op: "run", session: "drum-f32", steps: drumSeq.steps, dt: drumSeq.dt, probes: "none" }), "the drum");
  const blk = must(ask({ op: "render", session: "drum-f32", probe: "mb", dt: drumSeq.dt, n: drumSeq.block }), "render");
  return f32hex(blk.samples![drumSeq.index]!);
}

function compute() {
  const t0 = performance.now();
  const base = watchRun(watchFsim);
  // The swing is read as the gallery's receipt reads it: the as-written run must give the receipt's beat and swing.
  if (Math.abs(base.beat / watchReceipt.beat_hz - 1) > 1e-9 || Math.abs(base.amp / watchReceipt.steady_amplitude_rad - 1) > 1e-9) throw Error(`The watch as written gives ${base.beat} Hz and ${base.amp} rad; the receipt records ${watchReceipt.beat_hz} and ${watchReceipt.steady_amplitude_rad}`);
  // Each knob at both ends of its range, against the scaling laws: the build stops if one strays by more than 2.5%.
  const ends: Record<string, { at: number; beat: number; amp: number; beatLaw: number; ampLaw: number }[]> = {};
  for (const k of KNOBS) {
    ends[k.id] = [k.values[0]!, k.values[k.values.length - 1]!].map((at) => {
      const r = watchRun(edit(watchFsim, KNOBS, { ...baseValues, [k.id]: at }));
      const x = at / k.base;
      const row = { at, beat: r.beat / base.beat, amp: r.amp / base.amp, beatLaw: x ** k.beat, ampLaw: x ** k.swing };
      if (Math.abs(row.beat / row.beatLaw - 1) > LAW_TOLERANCE || Math.abs(row.amp / row.ampLaw - 1) > LAW_TOLERANCE) throw Error(`The watch's ${k.id} knob at ${at} ${k.unit} strays from its scaling law: ${JSON.stringify(row)}`);
      return row;
    });
  }
  // The figure's headline edit: the hairspring's blade from 50 to 60 µm.
  const thin = { at: 60, ...watchRun(edit(watchFsim, KNOBS, { ...baseValues, blade: 60 })) };
  const bad = BAD.map((b) => {
    const r = load("bad", "pocket_watch_escapement", watchFsim.replace(b.from, b.to));
    if (r.ok) throw Error(`The bad edit "${b.id}" was accepted by the engine`);
    return { ...b, refusal: r.refusal! };
  });
  const written = elevatorRun(elevatorFsim);
  const deleted = elevatorRun(elevatorFsim.replace(LEAF, ""));
  if (written.falling || !deleted.falling || written.max * 1000 > caughtLimit * 1000) throw Error("The elevator no longer catches as written, or catches without its leaf spring");
  const drums = speeds.flatMap((v) => mics.map((z) => drumRun(v, z)));
  for (const d of drums) if (!(d.mb >= Math.floor(d.tof) && d.mb <= Math.ceil(d.tof) + 1)) throw Error(`The drum at ${d.v} m/s, ${d.z} m hears the strike at sample ${d.mb}; time of flight says ${d.tof}`);
  const osc = oscRun();
  for (const b of osc.bits) if (b.got !== b.bits) throw Error(`The oscillator's ${b.probe} at ${b.at} is ${b.got} at build; the test pins ${b.bits}`);
  if (osc.f32 !== oscSeq.f32) throw Error(`The oscillator's f32 sample is ${osc.f32} at build; the test pins ${oscSeq.f32}`);
  const drumBits = drumF32();
  if (drumBits !== drumSeq.f32) throw Error(`The drum's f32 sample is ${drumBits} at build; the test pins ${drumSeq.f32}`);
  const rotors = torques.map(rotorRun);
  // More drive, faster spin and more thrust: the figure's choices must say so.
  rotors.forEach((r, i) => {
    if (i && !(r.spin > rotors[i - 1]!.spin && r.thrust > rotors[i - 1]!.thrust)) throw Error("A stronger drive no longer spins the rotor faster with more thrust");
  });
  return {
    watch: { base, ends, thin, bad },
    elevator: { written, deleted },
    drums,
    osc,
    drumBits,
    rotors,
    seconds: (performance.now() - t0) / 1000,
  };
}

/* ---------- Cached by what the answers, and the checks made on them, depend on ---------- */
const wasmBytes = readFileSync(join(dist, "fs_runtime_wasm_bg.wasm"));
const key = sha(
  [
    sha(wasmBytes),
    ...DEVICES.map((d) => sha(JSON.stringify(bundles[d]))),
    // The code that asks and reads: this file, the drawing, the build-time engine, its glue and protocol.
    ...[import.meta.path, join(import.meta.dir, "figures/_plot.ts"), join(import.meta.dir, "figures/_rotor.ts"), join(import.meta.dir, "aeronuc.ts"), join(root, "engine/first.ts"), join(root, "engine/protocol.js"), join(dist, "fs_runtime_wasm.js")].map((f) => sha(readFileSync(f))),
    // The rotor's closed form reads the rotor's test (its band) and the oil card.
    sha(show("crates/fs-runtime/tests/rotor_spinup_bearing.rs")),
    sha(show("data/matdb/seed-v1/shell-heat-transfer-oil-s2-2011/properties.tsv")),
    // What the runs are held to: the test's sequences and pins, and the receipt's watch and drum.
    sha(test),
    sha(JSON.stringify([watchReceipt, drumReceipt])),
  ].join(" "),
).slice(0, 16);
const cacheFile = join(root, ".cache", `live-${key}.json`);
const first: ReturnType<typeof compute> = existsSync(cacheFile)
  ? JSON.parse(readFileSync(cacheFile, "utf8"))
  : (() => {
      const v = compute();
      mkdirSync(join(root, ".cache"), { recursive: true });
      writeFileSync(cacheFile, JSON.stringify(v));
      return v;
    })();

/* ---------- What the chapters show ---------- */
type Receipt = { source: { commit: string }; build: { cargo_features?: string[] }; artifacts: Record<string, { bytes: number; brotli_11: number; sha256: string }>; tests: { passed: number; failed: number } | null };
const module = engineReceipt as Receipt;
if (module.artifacts["fs_runtime_wasm_bg.wasm"]!.sha256 !== sha(wasmBytes)) throw Error(`${dist}/BUILD.json does not describe the module beside it`);
// The page says its engine is built from the commit it is (src/parts.ts, `engine`): one commit for both, or no build.
if (module.source.commit !== headCommit()) throw Error(`The engine in ${dist} was built from FrankenSim ${module.source.commit}, this site from ${headCommit()}: run engine/build.sh and the site's build with the same FRANKENSIM_REV`);
/**
 * The slices the page's own module carries: the aero slice, which the live rotor lowers through, and nothing else (the
 * gallery's nuclear and finite-element runs use the build-only module, src/aeronuc.ts). Every reader who reaches a
 * live figure downloads this module, so a slice no live figure needs must not ride along.
 */
export const SHIPPED_FEATURES = ["fs-runtime/aero-slices"];
if (JSON.stringify(module.build.cargo_features ?? null) !== JSON.stringify(SHIPPED_FEATURES)) throw Error(`The engine in ${dist} carries ${JSON.stringify(module.build.cargo_features ?? "no recorded features")}; the page ships ${JSON.stringify(SHIPPED_FEATURES)}: build it with FEATURES=${SHIPPED_FEATURES.join(",")} (engine/README.md)`);
if (!module.tests || module.tests.failed || !module.tests.passed) throw Error(`${dist}/BUILD.json records no passing run of FrankenSim's runtime.test.mjs: build it with NODE_OUT`);
/** The build-only module's receipt, read but not started here (src/aeronuc.ts starts it when its runs are not cached). */
const buildOnly = JSON.parse(readFileSync(join(buildDist, "BUILD.json"), "utf8")) as Receipt;
if (buildOnly.artifacts["fs_runtime_wasm_bg.wasm"]!.sha256 === sha(wasmBytes)) throw Error("The build-only module is the shipped one: engine/dist-build/ must hold the build with every slice");
if (buildOnly.source.commit !== headCommit()) throw Error(`The build-only engine in ${buildDist} was built from FrankenSim ${buildOnly.source.commit}, this site from ${headCommit()}`);
if (!buildOnly.tests || buildOnly.tests.failed || !buildOnly.tests.passed) throw Error(`${buildDist}/BUILD.json records no passing run of FrankenSim's runtime.test.mjs: build it with NODE_OUT`);
const record = (r: Receipt) => {
  const a = r.artifacts["fs_runtime_wasm_bg.wasm"]!;
  return { commit: r.source.commit, cargo_features: r.build.cargo_features ?? [], sha256: a.sha256, bytes: a.bytes, brotli: a.brotli_11, tests: { passed: r.tests!.passed, failed: r.tests!.failed } };
};
export const engineInfo = {
  commit: module.source.commit,
  brotli: module.artifacts["fs_runtime_wasm_bg.wasm"]!.brotli_11,
  bytes: module.artifacts["fs_runtime_wasm_bg.wasm"]!.bytes,
  tests: module.tests,
  buildSeconds: first.seconds,
};
export const watch = { ...first.watch, knobs: KNOBS, plan: watchPlan, cap: capLimit, fsim: watchFsim };
export const elevator = { ...first.elevator, plan: elevatorPlan, every: EVERY, clause: LEAF, limit: caughtLimit, fsim: elevatorFsim };
export const drum = { runs: first.drums, plan: drumPlan, speeds, mics, gap, soundSpeed, speedClause: SPEED, micClause: MIC };
export const sameBits = { ...first.osc, seq: oscSeq, drum: { ...drumSeq, got: first.drumBits } };
/** The rotor figure: each drive torque's run (the committed one's spin trace drawn), on a scale that holds them all. */
const rotorTop = Math.ceil(Math.max(...first.rotors.map((r) => r.spin)) / 50) * 50;
const rotorFirst = first.rotors.find((r) => r.q === torque0)!;
export const rotor = {
  runs: first.rotors.map(({ trace: _, ...r }) => r),
  first: { ...rotorFirst, trace: undefined, path: spinPath(rotorFirst.trace!, rotorPlan.dt_s, rotorPlan.horizon_s, rotorTop) },
  plan: rotorPlan,
  torques,
  torque0,
  clause: torqueAt,
  oilStart,
  top: rotorTop,
  band: rotorFirst.band,
  fsim: rotorFsim,
};

/* ---------- The engine, published under /engine/ ---------- */
const hashed = (name: string, ext: string, bytes: string | Uint8Array) => `/engine/${name}.${sha(bytes).slice(0, 12)}.${ext}`;
// The Worker's glue is the one beside the module the build ran (engine/first.ts `dist`), not whatever engine/dist/ holds.
const glue: import("bun").BunPlugin = { name: "engine-dist", setup: (b) => void b.onResolve({ filter: /^\.\/dist\/fs_runtime_wasm\.js$/ }, () => ({ path: join(dist, "fs_runtime_wasm.js") })) };
const workerBuild = await Bun.build({ entrypoints: [join(root, "engine/worker.js")], target: "browser", format: "esm", minify: true, plugins: [glue] });
if (!workerBuild.success || workerBuild.outputs.length !== 1) throw new AggregateError(workerBuild.logs, "The engine's Worker did not bundle");
const workerJs = new Uint8Array(await workerBuild.outputs[0]!.arrayBuffer());
const deviceJson = Object.fromEntries(DEVICES.map((d) => [d, JSON.stringify(bundles[d])])) as Record<Device, string>;
export const engineFiles = {
  wasm: { url: hashed("fs_runtime_wasm_bg", "wasm", wasmBytes), bytes: wasmBytes as Uint8Array },
  worker: { url: hashed("worker", "js", workerJs), bytes: workerJs },
  devices: Object.fromEntries(DEVICES.map((d) => [d, { url: hashed(`devices/${d}`, "json", deviceJson[d]), bytes: deviceJson[d] }])) as Record<Device, { url: string; bytes: string }>,
  receipt: { url: "/engine/BUILD.json", bytes: readFileSync(join(dist, "BUILD.json")) as Uint8Array },
};
/**
 * Both modules, for the build's record (src/build.ts writes it into build.json; src/check.ts holds the served module to
 * it): the shipped one, published under /engine/ with its receipt, which every live figure's first view and the brake
 * were computed with; and the build-only one, never published, which ran the gallery's aero, nuclear and gear devices.
 */
export const engineRecord = {
  shipped: { ...record(module), url: engineFiles.wasm.url, receipt: engineFiles.receipt.url, ran: "every live figure's first view (edit, catch, drum, rotor, parity) and the brake; the module in your tab" },
  build_only: { ...record(buildOnly), published: false, ran: "the gallery's glider, rotor, fuel pin, 3-D fuel pin, spur gears and four-bar linkage (src/aeronuc.ts)" },
};
/** What the page's scripts are told (src/build.ts defines it as FS_ENGINE): where the engine and each device live. */
export const engineManifest = {
  worker: engineFiles.worker.url,
  wasm: engineFiles.wasm.url,
  devices: Object.fromEntries(DEVICES.map((d) => [d, engineFiles.devices[d].url])),
};
