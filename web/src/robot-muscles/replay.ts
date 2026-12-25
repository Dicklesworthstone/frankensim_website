/** Optional refresh of the published measurements. The page builds from the checked-in traces. */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import type { Run } from "./study";

const input = resolve(import.meta.dir, "../../media/robot-muscles/inputs");
const cli = process.env.FRANKENSIM || "frankensim";
const command = (...args: string[]) => {
  const child = Bun.spawnSync([cli, "--json", ...args], { timeout: 100_000, maxBuffer: 72 << 20 });
  if (child.exitCode !== 0) throw Error(child.stderr.toString() || child.stdout.toString().slice(0, 480));
  return JSON.parse(child.stdout.toString());
};
const { commit, dirty, build_hash, target } = command("--version");
const reference = readFileSync(resolve(input, "target.csv"), "utf8").trim().split("\n").slice(1)
  .map(row => row.split(",").map(Number));
assert.equal(reference.length, 3001);
type Row = { time_s: number; values: Record<string, number> };
type Measures = Pick<Run, "lines" | "metrics">;
const runs: Run[] = [];
const record = (id: string, n: number, dt: number, skip: number, extract: (rows: Row[], sim: { totals: { boundary_energy_in_j: number } }) => Measures) => {
  const path = resolve(input, id + ".json");
  const sim = command("system", path);
  const rows: Row[] = sim.samples;
  assert.equal(rows.length, n);
  rows.forEach((r, i) => assert(Math.abs(r.time_s * 1000 - i * dt) < 1e-6));
  const residualJ = sim.totals.energy_residual_j;
  assert(Math.abs(residualJ) < 1e-7, id + " energy balance");
  const { lines, metrics } = extract(rows, sim);
  for (const [key, values] of Object.entries(lines)) {
    assert(values.every(Number.isFinite), id + "/" + key);
    lines[key] = values.filter((_, i) => !(i % skip)).map(v => +v.toFixed(5));
  }
  assert(Object.values(metrics).every(Number.isFinite));
  const digest = new Bun.CryptoHasher("sha256").update(readFileSync(path)).digest("hex");
  console.log(id, metrics);
  runs.push({ id, digest, residualJ, stepMs: dt * skip, metrics, lines });
};
const peak = (xs: number[]) => Math.max(...xs.map(Math.abs));
for (const id of ["fixed", "free", "matched", "light"]) {
  record(id, 801, .25, 1, (rows, sim) => {
    const load = rows.map(r => -1000 * r.values["load.position_m"]!);
    const pad = rows.map(r => -1000 * r.values["pad.position_m"]!);
    const force = rows.map(r => r.values["tip.reaction_n"]!);
    const charge = rows.map(r => 1e6 * r.values["film.charge_c"]!);
    return { lines: { load, pad, force, charge }, metrics: {
      first: Math.max(...load.slice(0,400)), second: Math.max(...load.slice(400)),
      force: peak(force), charge: peak(charge), net: 1000 * sim.totals.boundary_energy_in_j,
      rebound: 1000 * peak(force.slice(580)),
    } };
  });
}
for (const id of ["estimate", "feedback", "learn", "follow", "coarse", "biased", "zeroed", "triangles", "spline"]) {
  record(id, 3001, 1, 10, (rows): Measures => {
    const hand = rows.map(r => -1000 * r.values["hand.position_m"]!);
    const load = rows.map(r => -1000 * r.values["load.position_m"]!);
    const props = JSON.parse(readFileSync(resolve(input, id + ".json"), "utf8")).elements.right;
    // Endpoint voltage, not the last internal step's interval average.
    const voltage = rows.map(({values: y}) => Math.max(...["left","right"].map(side =>
      Math.abs(y[side+".charge_c"]!) * y[side+".gap_m"]! ** 2 / (props.epsilon_area_f_m * props.reference_gap_m))));
    const charge = rows.map(({values:y}) => 1e6 * y["right.charge_c"]!);
    const metrics = { stop: hand[2000]!, end: hand[3000]!, voltage: peak(voltage),
      lag: peak(load.map((v,i) => v-hand[i]!)), mA: peak(charge.slice(1).map((v,i)=>v-charge[i]!)) };
    // The earlier triangular command follows a different path. Never grade it on the spline.
    if (id === "triangles") return { lines: { hand, load, voltage, charge }, metrics };
    const handError = hand.map((v,i) => v-reference[i]![1]!);
    const loadError = load.map((v,i) => v-reference[i]![2]!);
    return { lines: { hand, load, voltage, charge, handError, loadError }, metrics: {
      ...metrics, hand: peak(handError), load: peak(loadError), rest: Math.max(peak(handError.slice(2000)),peak(loadError.slice(2000))),
    } };
  });
}
for (const id of ["passive","transfer","mistuned","retuned"]) {
  record(id, 3101, 20, 10, rows => {
    const hold = rows.slice(100);
    const drift = hold.map(({values:y}) => Math.max(...["hand","load"].map(k => Math.abs(100+1000*y[k+".position_m"]!))));
    const donor = hold.map(r => 1e6 * r.values["left.charge_c"]!);
    return { lines: { drift, donor }, metrics: { max: peak(drift), end: drift.at(-1)!, left: donor.at(-1)!, crossing: drift.findIndex(v => v >= 1)*.02 } };
  });
}
record("handoff",2001,.25,5, rows => {
  const angles = (k: string) => rows.map(r => r.values[k+".angle_rad"]!*180/Math.PI);
  const step = angles("abrupt"), ramp = angles("gradual");
  return { lines:{ step, ramp }, metrics:{step:peak(step),ramp:peak(ramp)} };
});
record("swing",6001,.5,20, rows => {
  const lines: Record<string,number[]> = {}, metrics: Record<string,number> = {};
  for (const k of ["short","wide","zv","zvd"]) {
    lines[k] = rows.map(r => r.values[k+".angle_rad"]!*180/Math.PI);
    const stop = rows[4000]!.values;
    metrics[k] = 180/Math.PI * Math.hypot(stop[k+".angle_rad"]!,stop[k+".angular_velocity_rad_s"]!/Math.sqrt(9.81/.15));
  }
  return { lines, metrics };
});
const output = process.argv[2] ?? resolve(input,"../runs.json");
writeFileSync(output, JSON.stringify({ engine: {commit,dirty,build_hash,target}, runs })+"\n", {flag:"wx"});
