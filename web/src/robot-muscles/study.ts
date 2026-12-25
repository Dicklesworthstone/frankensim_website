/** The assumptions belong to these fixtures, not to a material specification. All lengths below are in mm. */
export type Run = {
  id: string; digest: string; residualJ: number; stepMs: number;
  metrics: Record<string, number>; lines: Record<string, number[]>;
};
export type Runs = Record<string, Run>;
export const route = "/robot-muscles/";
export const chapters = [
  ["touch", "Touch", "#56e5ef"], ["materials", "Materials", "#b5a0ff"],
  ["grip", "Grip", "#ffb872"], ["arm", "Arm", "#ffc85f"],
  ["carry", "Carry", "#5de3bd"], ["hold", "Hold", "#79baff"],
  ["evidence", "Evidence", "#b8ccd4"],
] as const;
export const titles: Record<string,string> = {
  fixed: "Fixed area", free: "Free expansion", matched: "Matched force", light: "Lighter damping",
  estimate: "No feedback", feedback: "Position", learn: "Estimate mass", follow: "Keep correcting",
  coarse: "1 V rounding", biased: "Sensor offset", zeroed: "Zero corrected",
  passive: "Drive off", transfer: "Transfer", mistuned: "Wrong loss", retuned: "Retuned",
  handoff: "Torque handoff", swing: "Pendulum", triangles: "Three pulses", spline: "Smooth path",
};
export const reveal = (name: string) => route + "inputs/" + name + ".json";
export const metric = (runs: Runs, id: string, key: string) => {
  const v = runs[id]?.metrics[key];
  if (v === undefined || !Number.isFinite(v)) throw Error("Missing result for " + id + "." + key);
  return v;
};
export const g = 9.81, halfSpan = 30, friction = .6, material = 19;
const thickness = 66e-6, pressure = 3.02 * 8.8542e-12 * (1000 / thickness) ** 2;
const lambda = (1 + .121) ** -2;
const modulusFit = 3 * pressure / (lambda - lambda ** 4) / 1000;
// Equilibrium of a freely expanding stack bearing on a stiff handle. Pad travel includes
// clearance, movement of the support and a Hertz-type contact. Same volume units as the paper.
export function padCapacity(youngKPa: number, layers: number, volumeCm3: number) {
  const h = layers * thickness;
  const area = volumeCm3 * 1e-6 / h;
  let lo = 0, hi = 40;
  for (let i = 0; i < 60; i++) {
    const f = (lo + hi) / 2;
    const travel = .0001 + f/100000 + .00025 * (f/5) ** (2/3);
    const stretch = 1 - travel/h;
    const available = area * (pressure*stretch - youngKPa*1000/3 * (stretch**-2 - stretch));
    if (f < available) lo = f; else hi = f;
  }
  return (lo+hi)/2;
}
export const pads = [
  { name: "19 kPa", volume: 17.982013491005624, layers: 141, young: material },
  { name: "46.65 kPa fit", volume: 33.71627529563555, layers: 274, young: modulusFit },
].map(s => ({...s, capacity:padCapacity(s.young, s.layers, s.volume)}));
export function grip(mass: number, offset: number, mu: number, cap: number, span=halfSpan*2) {
  const far = mass*g/2 * (1+2*offset/span), near = mass*g-far;
  const peak = Math.max(Math.abs(far),Math.abs(near))/(2*mu);
  return {
    far, near, peak, total: (Math.abs(far)+Math.abs(near))/mu, fits: peak<=cap,
    allowance: span/2*(cap*4*mu/(mass*g)-1),
  };
}
export function elbow(mass: number, reach: number, radius: number) {
  const forearm = .8*g*.15, torque = mass*g*reach/1000+forearm;
  const limit = 2*1103.625*.1*.04;
  return { torque, tension: 1000*torque/radius, height: 40*torque/limit, limit,
    reachLimit: 1000*(limit-forearm)/(g*mass), reverse: mass*g*reach/radius };
}
// Signed relief mismatch in the uncompressed overlap, at 176.58 N total. The two
// surfaces have opposite phases when one becomes a trough instead of a crest.
export const mismatch = (offsetPct: number, share: number) =>
  8 * Math.abs(1-2*share) * Math.abs(Math.sin(Math.PI*offsetPct/100));
export const peakVoltage = (stressKPa: number, sign: -1 | 1) => 25 + sign*.125*stressKPa;
export const titre = "Robot muscles, without motors.";
export const summary = "Can the same hand pluck a guitar string and carry a vacuum cleaner? Design the muscle, change the load and run FrankenSim’s Rust engine in your browser.";
