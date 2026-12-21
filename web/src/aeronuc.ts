/**
 * The gallery's aerodynamics, nuclear, gear and linkage devices (the glider, the rotor, the two fuel pins, the spur gears, the four-bar), run
 * when the site is built by FrankenSim's own browser runtime (crates/fs-runtime-wasm, built by engine/build.sh with
 * fs-runtime's aero, nuclear, conduction and machine slices into engine/dist-build/, a module that is never published), much as
 * the eddy-current brake is by the page's own module (src/physics.ts): each
 * committed description loads with the card packs its own test loads, steps through its own whole time plan, and what
 * emerges is read from its probes and the kernel's energy ledger.
 *
 * Nothing here integrates or scales a physical quantity. Each result is held to a closed form computed beside the run
 * (never fed into it) from the description, the cards' source tables (data/matdb/seed-v1) and FrankenSim's own
 * constants at the same commit. Each band is read from the device's own test in fs-runtime where it states one for
 * that quantity; where the closed form here is not the test's, the band is still the test's for the same quantity, and
 * the two without one (the pin's settling, the gears' invariant) say how theirs is set. The build stops if the engine
 * refuses a device or a result leaves its band.
 *
 * What the runtime shows of each device is its probes (the description's own) and the window ledger, node by node.
 * The fuel pins' heat is read from the ledger after every step (the reactor node's `dissipated_j` is the heat it hands
 * the fuel, its `q_dep`); their fission rate is that heat with the card's 23 decay-heat groups taken out, step by step
 * (the deconvolution below), so the prompt jump and the scram's drop are read from the run, not assumed.
 *
 * The replies are kept in .cache/aeronuc-<key>.json, keyed by the module, the device bundles, this file, the code that
 * asks (engine/first.ts, protocol.js, the glue) and every source file the closed forms read.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { bundle, FRANKENSIM_DIR, headCommit } from "../engine/devices";
import { buildDist, buildEngine } from "../engine/first";

/**
 * These runs use the build-only module (engine/dist-build/: the same crate at the same commit, built with fs-runtime's
 * aero, nuclear, conduction and machine slices). The page's own module carries the aero slice alone; it is never asked here.
 */
const ask: ReturnType<typeof buildEngine>["ask"] = (msg) => buildEngine().ask(msg);
/** The slices these six devices lower through: the build-only module must carry every one. */
const SLICES = ["fs-runtime/aero-slices", "fs-runtime/nuclear-slices", "fs-runtime/conduction-slices", "fs-runtime/machine-slices"];

const root = resolve(import.meta.dir, "..");
const sha = (b: string | Uint8Array) => createHash("sha256").update(b).digest("hex");
/** A file as committed at the build's FrankenSim commit. */
function show(path: string): string {
  const r = spawnSync("git", ["-C", FRANKENSIM_DIR, "--no-optional-locks", "show", `${headCommit()}:${path}`], { maxBuffer: 1 << 26 });
  if (r.status !== 0) throw Error(`git show ${path}: ${r.stderr.toString().trim()}`);
  return r.stdout.toString();
}
function find(text: string, re: RegExp, what: string): RegExpExecArray {
  const m = re.exec(text);
  if (!m) throw Error(`${what} has moved: no ${re} (src/aeronuc.ts)`);
  return m;
}
/** A Rust float literal (`9.806_65`, `1.0e-2`). */
const rust = (s: string) => Number(s.replace(/_/g, ""));
const num = (text: string, re: RegExp, what: string) => rust(find(text, re, what)[1]!);

/* ---------- The cards' source tables ---------- */
type Knots = [number, number][];
/** One card's `properties.tsv` (or an interface's `interface.tsv`): its scalars and curves, by row id. */
function card(dir: string, file = "properties.tsv") {
  const path = `data/matdb/seed-v1/${dir}/${file}`;
  const rows = show(path).split("\n").map((l) => l.split("\t"));
  const row = (kind: string, id: string) => {
    const r = rows.filter((x) => x[0] === kind && x[1] === id);
    if (r.length !== 1) throw Error(`${path}: no single ${kind} ${id}`);
    return r[0]!;
  };
  return {
    path,
    scalar: (id: string) => {
      const v = Number(row("scalar", id)[4]);
      if (!Number.isFinite(v)) throw Error(`${path}: scalar ${id} is not a number`);
      return v;
    },
    curve: (id: string): Knots => {
      const k = row("curve", id)[7]!.split(",").map((p) => p.split(":").map(Number) as [number, number]);
      if (!k.length || k.some((p) => p.length !== 2 || !p.every(Number.isFinite))) throw Error(`${path}: curve ${id} does not parse`);
      return k;
    },
  };
}
/** Linear interpolation between a curve's knots; the build stops outside them (no extrapolation, as the cards say). */
function lin(k: Knots, x: number, what: string) {
  if (!(x >= k[0]![0] && x <= k[k.length - 1]![0])) throw Error(`${what} at ${x} is outside its card's knots (${k[0]![0]}–${k[k.length - 1]![0]})`);
  const i = Math.max(0, Math.min(k.length - 2, k.findIndex((p, j) => j > 0 && x <= p[0]) - 1));
  const [x0, y0] = k[i]!;
  const [x1, y1] = k[i + 1]!;
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

/* ---------- The runs: one session per device, its probes and its ledger ---------- */
interface Ledger {
  totals: { energy_residual_j: number; dissipated_j: number; sink_heat_j: number; stored_change_j: number; boundary_energy_in_j: number };
  nodes: { name: string; dissipated_j: number; stored_change_j: number; port_energy_in_j: number }[];
}
function must<T extends { ok: boolean; refusal?: unknown }>(r: T, what: string): T & { ok: true } {
  if (!r.ok) throw Error(`${what}: the engine refused: ${JSON.stringify(r.refusal)}`);
  return r as T & { ok: true };
}
const ledgerOf = (session: string) => (must(ask({ op: "ledger", session }), `${session}'s ledger`).ledger as Ledger);
function node(l: Ledger, name: string) {
  const n = l.nodes.find((x) => x.name === name);
  if (!n) throw Error(`the ledger has no node ${name} (${l.nodes.map((x) => x.name).join(", ")})`);
  return n;
}
/**
 * Each description's own word that what the page reads from its run is not written in it: the tiles call these results
 * emergent, so the build stops if a file starts to state one.
 */
const STATES_NONE: Record<string, RegExp> = {
  glider_phugoid: /No trim speed, glide angle, or phugoid period is stated\./,
  rotor_spinup_bearing: /no speed, thrust, or temperature\s*;\s*rise is prescribed\./,
  fuel_pin_reactivity_step: /No equilibrium power or temperature is stated\./,
  fuel_pin_fe_centreline: /Neither the radial centreline rise nor steady-state power is stated in this file\./,
  involute_gear_pair: /no speed ratio, mesh\s*;\s*frequency, or angular-momentum invariant is prescribed in this file\./,
  // This file carries no such sentence: it launches the crank alone, and of the rocker's motion states only a limit.
  planar_four_bar_linkage: /\(part "rocker"[^"]*"steel-music-wire-ligo-p1400229"[^"]*:angular-velocity \(0rad\/s 0rad\/s 0rad\/s\)\)\)/,
};
function load(device: string) {
  const b = bundle(device);
  const none = STATES_NONE[device];
  if (!none || !none.test(b.fsim)) throw Error(`${device}.fsim no longer says it states none of what its tile reads from the run (${none ?? "no rule"}): check the tile`);
  const t0 = performance.now();
  must(ask({ op: "load", session: device, fsim: b.fsim, packs: new Uint8Array(Buffer.from(b.packs, "base64")), lengths: b.pack_lengths }), device);
  const plan = b.time_plan;
  if (!plan) throw Error(`${device}.fsim has no fixed-step time plan`);
  return { b, plan, fsim: b.fsim, loadMs: performance.now() - t0 };
}
/** The whole time plan in one request: every probe at every step, and the digest of every step's snapshot. */
function runAll(device: string) {
  const { b, plan, fsim, loadMs } = load(device);
  const r = must(ask({ op: "run", session: device, steps: plan.steps, dt: plan.dt_s, probes: "all", digest: true }), `${device}'s run`);
  if (r.steps !== plan.steps) throw Error(`${device} stopped after ${r.steps} of ${plan.steps} steps`);
  const ledger = ledgerOf(device);
  ask({ op: "free", session: device });
  return { b, plan, fsim, t: Array.from(r.t), trace: r.trace as Record<string, Float64Array>, digest: r.digest!.hex, ledger, ms: loadMs + r.ms, steps: r.steps };
}
/**
 * The time plan one step per request, reading the ledger after each: the per-step heat a node hands on. The digest
 * covers every step's snapshot in order, so it is the same as one request for the whole plan.
 */
function runStepwise(device: string, reactor: string) {
  const { b, plan, fsim, loadMs } = load(device);
  const t: number[] = [];
  const probes: Record<string, number[]> = {};
  const heat: number[] = [];
  const sink: number[] = [];
  let prev = { node: 0, sink: 0 };
  let ms = loadMs;
  let digest = "";
  for (let k = 0; k < plan.steps; k++) {
    const t0 = performance.now();
    const r = must(ask({ op: "run", session: device, steps: 1, dt: plan.dt_s, probes: "all", digest: true }), `${device}'s step ${k + 1}`);
    const l = ledgerOf(device);
    ms += performance.now() - t0;
    const n = node(l, reactor);
    const dt = r.t[0]! - (t.length ? t[t.length - 1]! : 0);
    t.push(r.t[0]!);
    for (const [name, v] of Object.entries(r.trace as Record<string, Float64Array>)) (probes[name] ??= []).push(v[0]!);
    heat.push((n.dissipated_j - prev.node) / dt);
    sink.push((l.totals.sink_heat_j - prev.sink) / dt);
    prev = { node: n.dissipated_j, sink: l.totals.sink_heat_j };
    digest = r.digest!.hex;
  }
  const ledger = ledgerOf(device);
  ask({ op: "free", session: device });
  return { b, plan, fsim, t, probes, heat, sink, digest, ledger, ms, steps: plan.steps };
}

/* ---------- Shared readings of a trace ---------- */
/** Parabolic refinement of a sampled extremum, as the glider's test refines its peaks. */
function refine(t: number[], y: number[], i: number): [number, number] {
  const [ym, y0, yp] = [y[i - 1]!, y[i]!, y[i + 1]!];
  const den = ym - 2 * y0 + yp;
  if (Math.abs(den) < 1e-18) return [t[i]!, y0];
  const d = (0.5 * (ym - yp)) / den;
  return [t[i]! + d * (t[i]! - t[i - 1]!), y0 - 0.25 * (ym - yp) * d];
}
function extrema(t: number[], y: number[], after: number, max: boolean) {
  const out: [number, number][] = [];
  for (let i = 1; i < y.length - 1; i++) {
    if (t[i]! < after) continue;
    if (max ? y[i]! > y[i - 1]! && y[i]! >= y[i + 1]! : y[i]! < y[i - 1]! && y[i]! <= y[i + 1]!) out.push(refine(t, y, i));
  }
  return out;
}
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const rel = (got: number, want: number) => Math.abs(got - want) / Math.abs(want);
/** Holds a run to its closed form, or stops the build. */
function within(device: string, what: string, got: number, want: number, band: number) {
  const e = rel(got, want);
  if (!(e <= band)) throw Error(`${device}: ${what} is ${got}; its closed form gives ${want}, ${(e * 100).toFixed(3)}% apart, outside the ${(band * 100).toFixed(2)}% its test allows`);
  return e;
}

/* =====================================================================================================================
 * The glider: Lanchester's phugoid
 * ===================================================================================================================*/
function glider() {
  const id = "glider_phugoid";
  const test = show(`crates/fs-runtime/tests/${id}.rs`);
  const after = num(test, /find_extrema\(&run_a\.times, &run_a\.speed, ([\d.]+), true\)/, "the glider test's settling time");
  const band = num(test, /t_rel_err <= ([\d.e_-]+),/, "the glider test's period band");
  const dampBand = find(test, /\(([\d.]+)\.\.=([\d.]+)\)\.contains\(&zeta_ratio\)/, "the glider test's damping band").slice(1, 3).map(rust) as [number, number];
  // g: the environment the file names, earth-lab-air, is FrankenSim's earth_lab() with humidity and air.
  const scen = show("crates/fs-scenario/src/scenario.rs");
  const g = num(scen, /pub fn earth_lab\(\) -> Self \{[\s\S]*?QtyAny::new\(-([\d._]+), ACCEL_DIMS\),\s*\]/, "earth_lab()'s gravity");
  const r = runAll(id);
  if (!/\(environment earth-lab-air\)/.test(r.fsim)) throw Error(`${id}.fsim no longer flies in earth-lab-air`);
  const vx = Array.from(r.trace.vx!);
  const vz = Array.from(r.trace.vz!);
  const speed = vx.map((x, i) => Math.hypot(x, vz[i]!)); // the test holds |vy| below 1e-11: the flight is symmetric
  const maxima = extrema(r.t, speed, after, true);
  const minima = extrema(r.t, speed, after, false);
  if (maxima.length < 3 || minima.length < 3) throw Error(`${id}: fewer than three phugoid peaks and troughs after ${after} s`);
  const intervals = [...maxima.slice(1).map((m, i) => m[0] - maxima[i]![0]), ...minima.slice(1).map((m, i) => m[0] - minima[i]![0])];
  const period = mean(intervals);
  const [t0, t1] = [maxima[0]![0], maxima[maxima.length - 1]![0]];
  const span = r.t.map((t, i) => [t, i] as const).filter(([t]) => t >= t0 && t <= t1).map(([, i]) => i);
  const vTrim = mean(span.map((i) => speed[i]!));
  const lanchester = (Math.PI * Math.SQRT2 * vTrim) / g;
  const periodErr = within(id, "the phugoid period", period, lanchester, band);
  // Damping: the swing's decay, fitted as the test fits it, against Lanchester's ζ = (D/L)/√2. The runtime does not
  // probe lift and drag; over whole cycles of a glide in still air D/L is the glide's slope, mean sink over mean speed.
  const n = Math.min(maxima.length, minima.length);
  const swings = Array.from({ length: n }, (_, k) => [0.5 * (maxima[k]![0] + minima[k]![0]), Math.abs(maxima[k]![1] - minima[k]![1])] as const);
  const tm = mean(swings.map((s) => s[0]));
  const ym = mean(swings.map((s) => Math.log(s[1])));
  const sigma = -swings.reduce((s, [t, a]) => s + (t - tm) * (Math.log(a) - ym), 0) / swings.reduce((s, [t]) => s + (t - tm) ** 2, 0);
  const omega = (2 * Math.PI) / period;
  const zeta = sigma / Math.hypot(sigma, omega);
  const slope = mean(span.map((i) => -vz[i]!)) / mean(span.map((i) => vx[i]!));
  const zetaL = slope / Math.SQRT2;
  const ratio = zeta / zetaL;
  if (!(zeta > 0 && ratio >= dampBand[0] && ratio <= dampBand[1])) throw Error(`${id}: the phugoid's damping ratio ${zeta} is ${ratio}× Lanchester's ${zetaL}, outside the test's ${dampBand.join("–")}`);
  const drop = r.ledger.totals.sink_heat_j;
  return {
    id,
    period,
    lanchester,
    periodErr,
    vTrim,
    peaks: maxima.length,
    zeta,
    zetaL,
    glide: 1 / slope,
    heat: drop,
    residual: r.ledger.totals.energy_residual_j,
    digest: r.digest,
    ms: r.ms,
    steps: r.steps,
    horizon: r.plan.horizon_s,
    g,
    band,
  };
}

/* =====================================================================================================================
 * The rotor: drive torque against the bearing's oil and the blades' air
 * ===================================================================================================================*/
/**
 * Where a rotor_spinup_bearing run's drive meets its drags, from the run's end: Petroff's journal-bearing drag c·Ω,
 * with Sommerfeld's full-film factor M(ε) and the oil's μ = ρ·ν from its card at the oil's temperature then, plus the
 * blades' drag K·Ω², K read from the rotor's own aerodynamic-torque probe. They balance the drive Q at
 * Ω = (−c + √(c² + 4KQ)) / 2K. The description may be an edit of the committed file (another drive torque): its own
 * drive is read from it. Also the band the rotor's own test holds a run's spin to this balance with.
 */
export function rotorBalance(fsim: string, end: { spin: number; temp: number; aero: number }) {
  const test = show("crates/fs-runtime/tests/rotor_spinup_bearing.rs");
  const band = num(test, /err_petroff < ([\d.e_-]+),/, "the rotor test's balance band");
  const Q = num(fsim, /\(source "drive" :part "rotor" :port "rotation" :history \(constant ([\d.]+)N\*m\)\)/, "the rotor's drive");
  const gap = num(fsim, /\(interface "bearing" :kind shear-film[^)]*?:gap ([\d.]+)m/, "the bearing's gap");
  const q = find(fsim, /:query-at \(inner_radius ([\d.]+)m length ([\d.]+)m eccentricity_ratio ([\d.]+)\)\)/, "the bearing's journal");
  const [ri, L, eps] = q.slice(1, 4).map(Number) as [number, number, number];
  if (!/:fluid "shell-heat-transfer-oil-s2-2011"/.test(fsim)) throw Error("rotor_spinup_bearing.fsim's oil has changed");
  const oil = card("shell-heat-transfer-oil-s2-2011");
  const mu = lin(oil.curve("rho-0-200c"), end.temp, "the oil's density") * lin(oil.curve("nu-0-200c"), end.temp, "the oil's viscosity");
  const M = (2 * (1 + 2 * eps * eps)) / ((2 + eps * eps) * Math.sqrt(1 - eps * eps));
  const c = ((2 * Math.PI * mu * ri ** 3 * L) / gap) * M;
  const K = end.aero / (end.spin * end.spin);
  return { Q, balance: (-c + Math.sqrt(c * c + 4 * K * Q)) / (2 * K), bearingShare: (c * end.spin) / Q, band };
}

function rotor() {
  const id = "rotor_spinup_bearing";
  const test = show(`crates/fs-runtime/tests/${id}.rs`);
  const thrustBand = num(test, /thrust_rel_err < ([\d.e_-]+),/, "the rotor test's thrust band");
  const r = runAll(id);
  const f = r.fsim;
  const radius = num(f, /\(rotor :radius ([\d.]+)m/, "the rotor's radius");
  const T0 = num(f, /\(part "housing"[\s\S]*?:temperature ([\d.]+)K\)\)/, "the housing's start temperature");
  if (!/\(environment earth-lab-air\)/.test(f)) throw Error(`${id}.fsim's air has changed`);
  const last = (k: string) => r.trace[k]![r.trace[k]!.length - 1]!;
  const spin = last("rotor_spin");
  const temp = last("housing_temp");
  const aero = last("rotor_aero_torque");
  const thrust = last("rotor_thrust");
  const inflow = last("rotor_inflow");
  const { Q, balance, bearingShare, band } = rotorBalance(f, { spin, temp, aero });
  const spinErr = within(id, "the steady spin", spin, balance, band);
  // The thrust against actuator-disk momentum, T = 2ρπR²v_i², with the rotor's own induced-velocity probe and the air
  // earth-lab-air declares: FrankenSim's ideal dry-air and water-vapour mixture at its temperature, pressure and humidity.
  const gas = show("crates/fs-material/src/gas.rs");
  const Ru = num(gas, /pub const R_USSA_1976: f64 = ([\d.]+);/, "the gas constant");
  const Md = num(gas, /pub const fn dry_air_ussa1976\(\) -> GasSpec \{\s*GasSpec \{\s*molar_mass: ([\d.e-]+),/, "dry air's molar mass");
  const Mw = num(gas, /pub const fn water_vapor_nist\(\) -> GasSpec \{\s*GasSpec \{\s*molar_mass: ([\d.e-]+),/, "water vapour's molar mass");
  const psy = show("crates/fs-thermochem/src/psychrometrics.rs");
  find(gas, /pub fn saturation_pressure_water_pa\(temperature: f64\)[^{]*\{\s*fs_thermochem::psychrometrics::buck_liquid_pressure\(temperature\)/, "gas.rs's saturation pressure, fs-thermochem's");
  const buck = [
    num(psy, /const FREEZING_K: f64 = ([\d._]+);/, "the freezing point"),
    ...find(psy, /pub fn buck_liquid_pressure[\s\S]*?let t = t_k - FREEZING_K;\s*Ok\(([\d.]+) \* det::exp\(\(([\d.]+) - t \/ ([\d.]+)\) \* t \/ \(([\d.]+) \+ t\)\)\)/, "Buck's saturation pressure").slice(1).map(Number),
  ];
  const scen = show("crates/fs-scenario/src/scenario.rs");
  const Ta = num(scen, /pub fn earth_lab\(\) -> Self \{[\s\S]*?ambient_temperature: QtyAny::new\(([\d._]+), TEMP_DIMS\)/, "earth_lab()'s temperature");
  const pa = num(scen, /pub fn earth_lab\(\) -> Self \{[\s\S]*?ambient_pressure: QtyAny::new\(([\d._]+), PRESSURE_DIMS\)/, "earth_lab()'s pressure");
  const rh = num(show("crates/fs-scenario/src/assembly/draft.rs"), /pub fn earth_lab_air\(\) -> Self \{[\s\S]*?relative_humidity: ([\d.]+),/, "earth_lab_air()'s humidity");
  const tc = Ta - buck[0]!;
  const psat = buck[1]! * Math.exp(((buck[2]! - tc / buck[3]!) * tc) / (buck[4]! + tc));
  const xw = (rh * psat) / pa;
  const rhoAir = (pa * ((1 - xw) * Md + xw * Mw)) / (Ru * Ta);
  const momentum = 2 * rhoAir * Math.PI * radius * radius * inflow * inflow;
  const thrustErr = within(id, "the thrust", thrust, momentum, thrustBand);
  return {
    id,
    spin,
    balance,
    spinErr,
    thrust,
    momentum,
    thrustErr,
    inflow,
    rhoAir,
    warm: temp - T0,
    Q,
    bearingShare,
    residual: r.ledger.totals.energy_residual_j,
    // The drive's work, as the ledger books it: the torque source's node gives up what the shaft takes in.
    work: -node(r.ledger, "runtime.runtime_input:drive").port_energy_in_j,
    digest: r.digest,
    ms: r.ms,
    steps: r.steps,
    horizon: r.plan.horizon_s,
  };
}

/* =====================================================================================================================
 * The fuel pins: point kinetics with Doppler feedback, read back from the heat
 * ===================================================================================================================*/
const SPERT = "point-reactor-spert3-ecore-u235-thermal";
const WIRE = "steel-music-wire-string-heptonstall-ligo-p1400229";
/** The kinetics and decay-heat data the pins' description cites, from the card's source table. */
function reactorCard() {
  const c = card(SPERT);
  const fractions = c.curve("keepin-group-fractions");
  const lambdas = c.curve("keepin-decay-constants");
  if (fractions.length !== lambdas.length) throw Error(`${c.path}: the delayed groups do not pair`);
  const groups = fractions.map(([, b], i) => ({ beta: b, lambda: lambdas[i]![1] }));
  const alpha = c.curve("ans51-1979-alpha");
  const lam = c.curve("ans51-1979-lambda");
  if (alpha.length !== lam.length) throw Error(`${c.path}: the decay-heat groups do not pair`);
  const decay = alpha.map(([, a], i) => ({ q: a / lam[i]![1], lambda: lam[i]![1] }));
  const qPrompt = c.scalar("mt458-prompt-deposited");
  return {
    path: c.path,
    groups,
    beta: groups.reduce((s, g) => s + g.beta, 0),
    genTime: c.scalar("spert3-lambda"),
    alphaLin: c.scalar("spert3-doppler-linear"),
    tRef: c.scalar("spert3-tref"),
    decay,
    qPrompt,
    qDep: qPrompt + decay.reduce((s, g) => s + g.q, 0),
  };
}
type Reactor = ReturnType<typeof reactorCard>;
/**
 * The fission rate F [1/s] in each step, from the heat the reactor handed the fuel in it: per step the reactor deposits
 * F·Q_prompt at once and banks F·q_k in each decay-heat group, which releases λ_k E_k. With E_k exact over the step
 * (E ← E·e^{−λΔt} + (q_k F/λ_k)(1 − e^{−λΔt})), the heat is linear in F and gives it back. The groups start in
 * equilibrium with the description's initial fission power (the reactor's own start).
 */
function fissionRate(rc: Reactor, t: number[], heat: number[], p0: number) {
  const f0 = p0 / rc.qDep;
  let E = rc.decay.map((g) => (g.q * f0) / g.lambda);
  return heat.map((h, m) => {
    const dt = t[m]! - (m ? t[m - 1]! : 0);
    const d = rc.decay.map((g) => Math.exp(-g.lambda * dt));
    const released = E.reduce((s, e, k) => s + e * (1 - d[k]!), 0);
    const banked = rc.decay.reduce((s, g, k) => s + (g.q / g.lambda) * (1 - d[k]!), 0);
    const F = (h * dt - released) / (rc.qDep * dt - banked);
    E = E.map((e, k) => e * d[k]! + ((rc.decay[k]!.q * F) / rc.decay[k]!.lambda) * (1 - d[k]!));
    return F;
  });
}
/** The source's value of a reactivity history (`constant x` or `step … :after x`). */
const reactivity = (f: string, name: string) => num(f, new RegExp(`\\(source "${name}" :part "pin" :port "reactivity"\\s*:history \\((?:constant|step :t [\\d.]+s :before 0 :after) (-?[\\d.e-]+)\\)\\)`), `the pin's ${name}`);
const stepAt = (f: string, name: string) => num(f, new RegExp(`\\(source "${name}" :part "pin" :port "reactivity"\\s*:history \\(step :t ([\\d.]+)s `), `the pin's ${name} time`);

function fuelPin() {
  const id = "fuel_pin_reactivity_step";
  const test = show(`crates/fs-runtime/tests/${id}.rs`);
  const jumpBand = num(test, /fiss_jump_rel < ([\d.e_-]+),/, "the pin test's prompt-jump band");
  const dropBand = num(test, /\(drop_ratio - expected_drop\)\.abs\(\) \/ expected_drop < ([\d.e_-]+),/, "the pin test's scram band");
  const slack = num(test, /\(at_30\.temp_k - t_f_ss\)\.abs\(\) <= ([\d.]+) \* residual_factor/, "the pin test's equilibrium slack");
  const rc = reactorCard();
  const r = runStepwise(id, "pin.reactor");
  const f = r.fsim;
  const Tc = num(f, /\(environment :ambient-temp ([\d.]+)K/, "the coolant's temperature");
  const T0 = num(f, /:temperature ([\d.]+)K :fission-power [\d.]+W\)\)/, "the pin's start temperature");
  const p0 = num(f, /:fission-power ([\d.]+)W\)\)/, "the pin's start power");
  const trim = reactivity(f, "critical_trim");
  const rhoStep = reactivity(f, "reactivity_step");
  const rhoScram = reactivity(f, "reactivity_scram");
  const tStep = stepAt(f, "reactivity_step");
  const tScram = stepAt(f, "reactivity_scram");
  const T = r.probes.pin_temp!;
  const F = fissionRate(rc, r.t, r.heat, p0);
  const dt = r.plan.dt_s;
  // The prompt jump: one step after the next past the insertion, as the test reads it, against β/(β − ρ) with ρ the step
  // less the Doppler feedback the fuel has already given back.
  const before = r.t.findLastIndex((t) => t <= tStep + 1e-12);
  const after1 = r.t.findIndex((t) => t > tStep + 0.5 * dt);
  const after2 = r.t.findIndex((t) => t > r.t[after1]! + 0.5 * dt);
  const rhoEff = rhoStep + rc.alphaLin * (T[after2]! - T[before]!);
  const jump = F[after2]! / F[before]!;
  const jumpLaw = rc.beta / (rc.beta - rhoEff);
  const jumpErr = within(id, "the prompt jump", jump, jumpLaw, jumpBand);
  // The feedback-set equilibrium the 30 s hold climbs toward: ρ_ext + α(T − T_ref) = 0. The hold is too short to reach
  // it; the test bounds how far short by the slowest mode of the coupled kinetics and heat, s(Λ + Σβ_i/(s+λ_i)) +
  // |α|(T_ss − T_c)(Q_prompt/Q_dep)/(1 + sτ) = 0, with τ = C/G the pin's own thermal time.
  const held = rhoStep + trim;
  const Tss = rc.tRef - held / rc.alphaLin;
  const at30 = r.t.findLastIndex((t) => t <= tScram + 1e-12);
  const uo2 = card("uo2-solid-fink2000-iaea1496");
  const geo = find(f, /\(part "pin" :kind solid :geometry \(cylinder ([\d.]+)m ([\d.]+)m\)/, "the pin's cylinder").slice(1, 3).map(Number) as [number, number];
  const qt = num(f, /\(part "pin"[\s\S]*?:query-at \(temperature ([\d.]+)K theoretical_density_fraction 0\.95\)/, "the pin's card query");
  const C = lin(uo2.curve("uo2-density-95td"), qt, "UO2's density") * lin(uo2.curve("uo2-specific-cp"), qt, "UO2's heat capacity") * Math.PI * geo[0] ** 2 * geo[1];
  const area = num(f, /\(interface "pin_to_coolant"[\s\S]*?:area ([\d.]+)m\^2\)/, "the pin's cooled area");
  const Rpp = card("pwr-uo2-pin-to-coolant-vera-dittus-boelter-interface", "interface.tsv").scalar("pwr-overall-resistance");
  const G = area / Rpp;
  const tau = C / G;
  const gain = Math.abs(rc.alphaLin) * (Tss - Tc) * (rc.qPrompt / rc.qDep);
  const lam1 = Math.min(...rc.groups.map((g) => g.lambda));
  const char = (s: number) => s * (rc.genTime + rc.groups.reduce((a, g) => a + g.beta / (s + g.lambda), 0)) + gain / (1 + s * tau);
  let [lo, hi] = [-lam1 * (1 - 1e-9), 0];
  if (!(char(lo) < 0 && char(hi) > 0)) throw Error(`${id}: the coupled kinetics' slowest mode does not bracket`);
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi);
    if (char(mid) < 0) lo = mid;
    else hi = mid;
  }
  const slow = -0.5 * (lo + hi);
  const bound = slack * Math.exp(-slow * (tScram - tStep)) * Math.abs(Tss - T0);
  if (!(T[at30]! > T0 && Math.abs(T[at30]! - Tss) <= bound)) throw Error(`${id}: at ${tScram} s the fuel is ${T[at30]} K, not within ${bound} K of its equilibrium ${Tss} K that the slowest mode allows`);
  // The scram: the mean fission rate over the step after it, as a share of the rate before, against the prompt drop
  // (β − ρ_before)/(β − ρ_after), with each delayed group's precursors decaying through that step and the prompt
  // neutrons' own fall, over Λ/(β − ρ_after), still in its first fraction of a millisecond (the step mean counts it).
  const post = r.t.findIndex((t) => t > tScram + 0.5 * dt);
  const rhoBefore = held + rc.alphaLin * (T[at30]! - rc.tRef);
  const rhoAfter = rhoBefore + rhoScram + rc.alphaLin * (T[post]! - T[at30]!);
  const postDt = r.t[post]! - r.t[post - 1]!;
  const pja = (rc.beta - rhoBefore) / (rc.beta - rhoAfter);
  const decayed = rc.groups.reduce((s, g) => s + ((g.beta / rc.beta) * -Math.expm1(-g.lambda * postDt)) / (g.lambda * postDt), 0);
  const tauPrompt = rc.genTime / (rc.beta - rhoAfter);
  const falling = (1 - pja) * (tauPrompt / postDt) * -Math.expm1(-postDt / tauPrompt);
  const drop = F[post]! / F[at30]!;
  const dropLaw = pja * decayed + falling;
  const dropErr = within(id, "the fission rate's drop at the scram", drop, dropLaw, dropBand);
  // Settled: at the end the fuel sits as far above the coolant as its decay heat needs to cross the pin-to-coolant
  // resistance, T = T_c + P·R''/A. That holds while the heat changes slowly against the pin's thermal time τ = C/G; the
  // fuel lags it by about τ times its rate of change, and the build allows twice that.
  const end = T.length - 1;
  const settledLaw = Tc + r.heat[end]! / G;
  const settledRate = (settledLaw - (Tc + r.heat[end - 1]! / G)) / (r.t[end]! - r.t[end - 1]!);
  const lag = Math.abs(T[end]! - settledLaw);
  if (!(lag <= 2 * tau * Math.abs(settledRate))) throw Error(`${id}: the fuel ends ${T[end]} K, ${lag} K from the ${settledLaw} K its decay heat holds it at, more than twice τ·dT/dt (${tau * Math.abs(settledRate)} K)`);
  // What the decay-heat groups hold from the start (in equilibrium with the start power): the scale of the ledger's
  // roundoff, as the test reads it.
  const banked = rc.decay.reduce((s2, g) => s2 + (g.q * (p0 / rc.qDep)) / g.lambda, 0);
  const peak = Math.max(...T);
  const peakAt = r.t[T.indexOf(peak)]!;
  return {
    id,
    peak,
    peakAt,
    final: T[end]!,
    settledLaw,
    lag,
    banked,
    fissionHeat: node(r.ledger, "pin.reactor").dissipated_j,
    Tss,
    jump,
    jumpLaw,
    jumpErr,
    drop,
    dropLaw,
    dropErr,
    pja,
    stepBeta: rhoStep / rc.beta,
    scramBeta: rhoScram / rc.beta,
    tScram,
    tau,
    slow,
    heatEnd: r.heat[end]!,
    residual: r.ledger.totals.energy_residual_j,
    digest: r.digest,
    ms: r.ms,
    steps: r.steps,
    horizon: r.plan.horizon_s,
  };
}

/* =====================================================================================================================
 * The finite-element pin: the radial rise q′/(4πk), seen through the pin's mean temperature
 * ===================================================================================================================*/
/**
 * The steady radial profile of a cylinder heated uniformly, with k(T) from its card: Kirchhoff's transform
 * Φ(T) = ∫_{T_s}^{T} k dT turns it into Φ(T(r)) = (q′/4π)(1 − r²/R²), so the centre sits at Φ⁻¹(q′/4π) (q′/(4πk) for a
 * constant k) and the volume mean at ∫₀¹ Φ⁻¹(q′s/4π) ds (q′/(8πk)).
 */
function kirchhoff(k: Knots, Ts: number, qPrime: number) {
  const top = k[k.length - 1]![0];
  const phi = (T: number) => {
    // k is linear between knots, so each piece of the integral is exact.
    let s = 0;
    for (let i = 0; i + 1 < k.length; i++) {
      const a = Math.max(Ts, k[i]![0]);
      const b = Math.min(T, k[i + 1]![0]);
      if (b > a) s += ((lin(k, a, "UO2's conductivity") + lin(k, b, "UO2's conductivity")) / 2) * (b - a);
    }
    return s;
  };
  const inv = (target: number) => {
    let [lo, hi] = [Ts, top];
    if (phi(hi) < target) throw Error(`the pin's rise runs past its conductivity card (${top} K)`);
    for (let i = 0; i < 100; i++) {
      const mid = 0.5 * (lo + hi);
      if (phi(mid) < target) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  };
  const a = qPrime / (4 * Math.PI);
  // Simpson's rule over s in [0, 1]: Φ⁻¹ is smooth there.
  const n = 64;
  let m = 0;
  for (let i = 0; i <= n; i++) m += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * inv((a * i) / n);
  return { centre: inv(a) - Ts, mean: m / (3 * n) - Ts };
}

function fePin() {
  const id = "fuel_pin_fe_centreline";
  const test = show(`crates/fs-runtime/tests/${id}.rs`);
  // The test holds the file's radial rise (centre to surface, against q′/(4πk) with one k for the pin) to this band; the
  // runtime shows the mean, so the mean rise is held to it here, against the exact mean for the card's k(T).
  const band = num(test, /dt_radial > [\d.]+ && \(dt_radial - approx_dt\)\.abs\(\) \/ approx_dt < ([\d.]+),/, "the FE pin test's radial band");
  const r = runStepwise(id, "pin.reactor");
  const f = r.fsim;
  const Tc = num(f, /\(environment :ambient-temp ([\d.]+)K/, "the coolant's temperature");
  const geo = find(f, /\(part "pin" :kind solid :geometry \(cylinder ([\d.]+)m ([\d.]+)m\)/, "the pin's cylinder").slice(1, 3).map(Number) as [number, number];
  if (!/:fidelity \(finite-element :order 1 :h-target [\d.]+m\)/.test(f)) throw Error(`${id}.fsim is no longer a first-order finite-element pin`);
  const area = num(f, /\(interface "pin_to_coolant"[\s\S]*?:area ([\d.]+)m\^2\)/, "the pin's cooled area");
  const Rpp = card("pwr-uo2-pin-to-coolant-vera-dittus-boelter-interface", "interface.tsv").scalar("pwr-overall-resistance");
  const kT = card("uo2-solid-fink2000-iaea1496").curve("uo2-thermal-conductivity-95td");
  const end = r.t.length - 1;
  const mean = r.probes.pin_mean_temp![end]!;
  // The heat leaving through the pin's surface at the end, from the kernel's ledger, sets both the surface temperature
  // (it crosses the pin-to-coolant resistance R''/A to the coolant) and q′, the heat per metre the profile carries out.
  const out = r.sink[end]!;
  const Ts = Tc + (out * Rpp) / area;
  const qPrime = out / geo[1];
  const law = kirchhoff(kT, Ts, qPrime);
  const rise = mean - Ts;
  const riseErr = within(id, "the mean rise above the surface", rise, law.mean, band);
  const rc = reactorCard();
  const p0 = num(f, /:fission-power ([\d.]+)W\)\)/, "the pin's start power");
  const banked = rc.decay.reduce((s2, g) => s2 + (g.q * (p0 / rc.qDep)) / g.lambda, 0);
  return {
    id,
    mean,
    Ts,
    rise,
    law: law.mean,
    centreLaw: law.centre,
    riseErr,
    qPrime,
    heat: r.heat[end]!,
    out,
    banked,
    fissionHeat: node(r.ledger, "pin.reactor").dissipated_j,
    residual: r.ledger.totals.energy_residual_j,
    digest: r.digest,
    ms: r.ms,
    steps: r.steps,
    horizon: r.plan.horizon_s,
    band,
  };
}

/* =====================================================================================================================
 * The spur gears: the turn ratio the mesh imposes
 * ===================================================================================================================*/
function gears() {
  const id = "involute_gear_pair";
  const test = show(`crates/fs-runtime/tests/${id}.rs`);
  const band = num(test, /\(final_ratio - \(-[\d.]+\)\)\.abs\(\) < ([\d.]+)/, "the gear test's ratio band");
  const r = runAll(id);
  const teeth = (part: string) => num(r.fsim, new RegExp(`\\(part "${part}" :kind rigid-body\\s*:geometry \\(gear :teeth (\\d+)`), `the ${part}'s teeth`);
  const [z1, z2] = [teeth("pinion"), teeth("wheel")];
  if (!/\(gear-mesh "mesh" :driver "pinion" :driven "wheel"/.test(r.fsim)) throw Error(`${id}.fsim's mesh has changed`);
  const last = (k: string) => r.trace[k]![r.trace[k]!.length - 1]!;
  // External gears turn opposite ways, the wheel z1/z2 as far as the pinion: nothing in the file states it.
  const ratio = last("wheel_angle") / last("pinion_angle");
  const law = -z1 / z2;
  const ratioErr = rel(ratio, law);
  if (!(Math.abs(ratio - law) < band)) throw Error(`${id}: the wheel turns ${ratio}× the pinion; the teeth give ${law}, outside the test's ±${band}`);
  const w0 = num(r.fsim, /\(part "pinion"[\s\S]*?:angular-velocity \(0rad\/s 0rad\/s ([\d.]+)rad\/s\)\)\)/, "the pinion's launch");
  // The mesh trades angular momentum in the teeth's ratio: (z2/z1)·I1·ω1 − I2·ω2 keeps its start value however the
  // compliant teeth ring. The gears are the same steel, so only I2/I1 is needed: the lowering's J = ½ρV(r_p² + r_b²),
  // V = π(r_p² − r_b²)·w, with the pitch radius m·z/2 (crates/fs-system/src/lowering.rs, fs-scenario's draft.rs).
  const lowering = show("crates/fs-system/src/lowering.rs");
  find(lowering, /let vol = PI \* \(r_pitch \* r_pitch - r_bore \* r_bore\) \* g\.face_width\.value;\s*Some\(\(\s*0\.5 \* vol \* \(r_pitch \* r_pitch \+ r_bore \* r_bore\),/, "the gear's inertia");
  find(show("crates/fs-scenario/src/assembly/draft.rs"), /pub fn pitch_radius_m\(&self\) -> f64 \{\s*0\.5 \* self\.module\.value \* f64::from\(self\.teeth\)/, "the gear's pitch radius");
  const gear = (part: string) => {
    const g = find(r.fsim, new RegExp(`\\(part "${part}" :kind rigid-body\\s*:geometry \\(gear :teeth (\\d+) :module ([\\d.]+)m :face-width ([\\d.]+)m\\s*:pressure-angle [\\d.]+deg :bore-radius ([\\d.]+)m\\)`), `the ${part}'s gear`).slice(1).map(Number) as [number, number, number, number];
    const rp = 0.5 * g[1] * g[0];
    return Math.PI * (rp * rp - g[3] * g[3]) * g[2] * 0.5 * (rp * rp + g[3] * g[3]);
  };
  const inertia = gear("wheel") / gear("pinion");
  const w1 = r.trace.pinion_spin!;
  const w2 = r.trace.wheel_spin!;
  const start = (z2 / z1) * w0;
  let drift = 0;
  for (let i = 0; i < w1.length; i++) drift = Math.max(drift, Math.abs((z2 / z1) * w1[i]! - inertia * w2[i]! - start));
  // The band is set here, 1e-12 of the start value: the test holds the invariant itself to 1e-15 kg·m²/s, which needs
  // the steel's density; divided by I1 it is a ratio of speeds, and round-off over 500 steps sits near 1e-15.
  if (!(drift / start < 1e-12)) throw Error(`${id}: the gear-ratio momentum strays ${drift / start} of its start value`);
  return {
    id,
    ratio,
    law,
    ratioErr,
    band,
    z1,
    z2,
    w0,
    inertia,
    drift: drift / start,
    pinionSpin: last("pinion_spin"),
    wheelSpin: last("wheel_spin"),
    residual: r.ledger.totals.energy_residual_j,
    digest: r.digest,
    ms: r.ms,
    steps: r.steps,
    horizon: r.plan.horizon_s,
  };
}

/* =====================================================================================================================
 * The four-bar linkage: the rocker's swing the closed loop gives
 * ===================================================================================================================*/
function fourBar() {
  const id = "planar_four_bar_linkage";
  const test = show(`crates/fs-runtime/tests/${id}.rs`);
  const band = num(test, /assert!\(\s*imbalance < ([\d.e_-]+),/, "the four-bar test's energy band");
  const r = runAll(id);
  const links = find(r.fsim, /l1_ground ([\d.]+)m l2_crank ([\d.]+)m l3_coupler ([\d.]+)m l4_rocker ([\d.]+)m\s+initial_crank_angle ([\d.]+) branch_sign 1 min_transmission_sin [\d.]+\s+coupler_stiffness ([\d.]+)N\*m\/rad/, "the four-bar's links").slice(1).map(Number) as [number, number, number, number, number, number];
  const [ground, crank, coupler, rocker, first, k] = links;
  const w0 = num(r.fsim, /\(part "crank"[\s\S]*?:angular-velocity \(0rad\/s 0rad\/s ([\d.]+)rad\/s\)\)\)/, "the crank's launch");
  const drag = num(r.fsim, /\(joint "rocker_pivot" [^()]*\s*:axis \(0 0 1\) :damping ([\d.]+)N\*m\*s\/rad\)/, "the rocker pivot's drag");
  // The two moving parts are the same steel plate, turning about its thickness: I = ρ·V·(a² + b²)/12.
  const plate = (part: string) => {
    const [a, b, c] = find(r.fsim, new RegExp(`\\(part "${part}" :kind rigid-body\\s*:geometry \\(box ([\\d.]+)m ([\\d.]+)m ([\\d.]+)m\\)\\s*:material "steel-music-wire-ligo-p1400229"`), `the ${part}'s plate`).slice(1).map(Number) as [number, number, number];
    return (card(WIRE).scalar("density") * a * b * c * (a * a + b * b)) / 12;
  };
  const inertia = plate("crank");
  if (plate("rocker") !== inertia) throw Error(`${id}: the crank and the rocker are no longer the same plate`);
  // The loop l2·e^(iθ2) + l3·e^(iθ3) = l1 + l4·e^(iθ4), closed by the law of cosines, and the spin ratio it gives.
  const close = (a: number): [number, number] => {
    const [ax, ay] = [crank * Math.cos(a), crank * Math.sin(a)];
    const d = Math.hypot(ground - ax, ay);
    const c = Math.atan2(-ay, ground - ax) + Math.acos((coupler * coupler + d * d - rocker * rocker) / (2 * coupler * d));
    return [c, Math.atan2(ay + coupler * Math.sin(c), ax + coupler * Math.cos(c) - ground)];
  };
  const ratio = (a: number) => {
    const [c, q] = close(a);
    return (crank * Math.sin(a - c)) / (rocker * Math.sin(q - c));
  };
  const turn = [0, ...r.trace.crank_angle!];
  const w2 = [w0, ...r.trace.crank_spin!];
  const w4 = [0, ...r.trace.rocker_spin!];
  const dt = r.plan.dt_s;
  const launch = 0.5 * inertia * w0 * w0;
  let [twist, swing, heat, worst] = [0, 0, 0, 0];
  for (let i = 1; i < turn.length; i++) {
    const [m2, m4] = [0.5 * (w2[i]! + w2[i - 1]!), 0.5 * (w4[i]! + w4[i - 1]!)];
    twist += dt * (ratio(first + 0.5 * (turn[i]! + turn[i - 1]!)) * m2 - m4);
    swing += dt * m4;
    heat += dt * drag * m4 * m4;
    worst = Math.max(worst, Math.abs(0.5 * inertia * (w2[i]! ** 2 + w4[i]! ** 2) + 0.5 * k * twist * twist + heat - launch) / launch);
  }
  // Spin, coupler twist and pivot heat add up to the launch energy at every step, to the band of the device's own test.
  if (!(worst < band)) throw Error(`${id}: the launch energy is out by ${worst} of itself, outside the test's ${band}`);
  // The compliant coupler lets the rocker stray from the loop by no more than the twist the launch energy could store.
  const turned = turn[turn.length - 1]!;
  const law = close(first + turned)[1] - close(first)[1];
  const slack = w0 * Math.sqrt(inertia / k);
  if (!(Math.abs(swing - law) < slack)) throw Error(`${id}: the rocker swings ${swing} rad; the closed loop gives ${law}, more than the coupler's ${slack} rad apart`);
  return { id, swing, law, slack, turned, worst, band, heat, launch, residual: r.ledger.totals.energy_residual_j, digest: r.digest, ms: r.ms, steps: r.steps, horizon: r.plan.horizon_s };
}

/* ---------- Run once per build input, kept in .cache ---------- */
const DEVICES = ["glider_phugoid", "rotor_spinup_bearing", "fuel_pin_reactivity_step", "fuel_pin_fe_centreline", "involute_gear_pair", "planar_four_bar_linkage"] as const;
const SOURCES = [
  "crates/fs-scenario/src/scenario.rs",
  "crates/fs-scenario/src/assembly/draft.rs",
  "crates/fs-material/src/gas.rs",
  "crates/fs-thermochem/src/psychrometrics.rs",
  "crates/fs-system/src/lowering.rs",
  ...DEVICES.map((d) => `crates/fs-runtime/tests/${d}.rs`),
  `data/matdb/seed-v1/${SPERT}/properties.tsv`,
  `data/matdb/seed-v1/${WIRE}/properties.tsv`,
  "data/matdb/seed-v1/uo2-solid-fink2000-iaea1496/properties.tsv",
  "data/matdb/seed-v1/pwr-uo2-pin-to-coolant-vera-dittus-boelter-interface/interface.tsv",
  "data/matdb/seed-v1/shell-heat-transfer-oil-s2-2011/properties.tsv",
];
/** The build-only module, checked to be this commit's and to carry the slices the six devices need. */
function engineOf() {
  const m = buildEngine();
  const commit = m.receipt.source?.commit as string;
  if (commit !== headCommit()) throw Error(`The build-only engine in ${buildDist} was built from FrankenSim ${commit}, this site from ${headCommit()}: run engine/build.sh with the same FRANKENSIM_REV`);
  const missing = SLICES.filter((f) => !m.features?.includes(f));
  if (missing.length) throw Error(`The build-only engine in ${buildDist} lacks ${missing.join(", ")}: build it with FEATURES=${SLICES.join(",")} (engine/README.md)`);
  const a = m.receipt.artifacts["fs_runtime_wasm_bg.wasm"] as { bytes: number; brotli_11: number };
  return { commit, sha256: m.sha256, features: m.features!, bytes: a.bytes, brotli: a.brotli_11 };
}
function compute() {
  const t0 = performance.now();
  const engine = engineOf();
  return { engine, glider: glider(), rotor: rotor(), pin: fuelPin(), fe: fePin(), gears: gears(), bar: fourBar(), seconds: (performance.now() - t0) / 1000 };
}
let memo: ReturnType<typeof compute> | undefined;
/** Every run, computed on first use (so FRANKENSIM_REV is settled by then) and cached by its inputs. */
export function aeronuc(): ReturnType<typeof compute> {
  if (memo) return memo;
  const key = sha(
    [
      sha(readFileSync(join(buildDist, "fs_runtime_wasm_bg.wasm"))),
      sha(readFileSync(join(buildDist, "BUILD.json"))),
      ...DEVICES.map((d) => sha(JSON.stringify(bundle(d)))),
      ...[import.meta.path, join(root, "engine/first.ts"), join(root, "engine/protocol.js"), join(buildDist, "fs_runtime_wasm.js")].map((f) => sha(readFileSync(f))),
      ...SOURCES.map((p) => sha(show(p))),
    ].join(" "),
  ).slice(0, 16);
  const file = join(root, ".cache", `aeronuc-${key}.json`);
  if (existsSync(file)) return (memo = JSON.parse(readFileSync(file, "utf8")));
  memo = compute();
  mkdirSync(join(root, ".cache"), { recursive: true });
  writeFileSync(file, JSON.stringify(memo));
  return memo;
}

if (import.meta.main) console.log(JSON.stringify(aeronuc(), null, 1));
