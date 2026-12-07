/**
 * What the live figures read from a run and how they draw it, shared by the build (src/live.ts, each figure's first
 * view) and the figures' scripts (the reader's own runs), so that the same trace gives the same numbers and the same
 * markup in both. Pure functions: no DOM, no engine. Nothing here computes physics; it reads probes and draws them.
 */

/** A probe trace drawn as an SVG path: the first point absolute, the rest as relative steps, each rounded to `d` decimals. */
export function path(pts: [number, number][], d = 1): string {
  if (!pts.length) return "";
  const k = 10 ** d;
  const r = (v: number) => Math.round(v * k);
  let [px, py] = [r(pts[0]![0]), r(pts[0]![1])];
  const num = (v: number) => {
    const s = d > 0 ? (v / k).toFixed(d).replace(/\.?0+$/, "") : String(v);
    return s === "-0" ? "0" : s;
  };
  let out = `M${num(px)} ${num(py)}l`;
  let first = true;
  // Numbers are separated by a space, or by nothing before a minus sign.
  const add = (s: string) => {
    out += first || s.startsWith("-") ? s : ` ${s}`;
    first = false;
  };
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = [r(pts[i]![0]), r(pts[i]![1])];
    if (x === px && y === py) continue;
    add(num(x - px));
    add(num(y - py));
    [px, py] = [x, y];
  }
  return first ? out.slice(0, -1) : out;
}

/** Ramer–Douglas–Peucker: drops points that lie within `tol` drawing units of the line through their neighbours. */
export function simplify(pts: [number, number][], tol: number): [number, number][] {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = pts[a]!;
    const [bx, by] = pts[b]!;
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    let worst = -1;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = pts[i]!;
      const dist = Math.abs(dy * (x - ax) - dx * (y - ay)) / len;
      if (dist > worst) [worst, at] = [dist, i];
    }
    if (worst > tol) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

/* ---------- The watch: four knobs on its description ---------- */

/**
 * One knob of the watch figure: a clause of pocket_watch_escapement.fsim (`from`, as committed) and the stops it can
 * be set to (in `unit`; `si` converts). The new clause is `pre` + the value in SI + `post`. `beat` and `swing` are the
 * knob's exponents in the closed-form scaling laws the figure shows beside each run (src/live.ts says which laws).
 */
export interface Knob {
  id: string;
  label: string;
  unit: string;
  si: number;
  values: number[];
  base: number;
  from: string;
  pre: string;
  post: string;
  law: string;
  beat: number;
  swing: number;
}
/** A value as the description writes it: a plain decimal, without an exponent or trailing zeros. */
export const decimal = (x: number) => x.toFixed(9).replace(/\.?0+$/, "");
/** The description with each knob's clause rewritten to its value. */
export function edit(fsim: string, knobs: Knob[], values: Record<string, number>) {
  let out = fsim;
  for (const k of knobs) out = out.replace(k.from, `${k.pre}${decimal(values[k.id]! * k.si)}${k.post}`);
  return out;
}
/** What the scaling laws predict for these values, as multiples of the as-written beat and swing. */
export function law(knobs: Knob[], values: Record<string, number>) {
  let beat = 1;
  let swing = 1;
  for (const k of knobs) {
    const x = values[k.id]! / k.base;
    beat *= x ** k.beat;
    swing *= x ** k.swing;
  }
  return { beat, swing };
}

/* ---------- The watch: beat and swing read from the balance's angle ---------- */

/**
 * The balance's swing, read from its angle sampled every `dt` seconds: every turning point's |angle| (one per
 * half-swing, with its time), the steady swing (the mean of the last eight) and the beat (eight upward zero crossings
 * over the time they span). This is how the gallery's receipt reads the same probe: the as-written run gives its
 * 3.3628 Hz and 1.5797 rad exactly.
 */
export function swing(turn: ArrayLike<number>, dt: number) {
  const peaks: [t: number, a: number][] = [];
  for (let i = 1; i + 1 < turn.length; i++) {
    const a = turn[i - 1]!;
    const c = turn[i]!;
    const n = turn[i + 1]!;
    if ((c > a && c >= n) || (c < a && c <= n)) peaks.push([(i + 1) * dt, Math.abs(c)]);
  }
  const last = peaks.slice(-8);
  const amp = last.length === 8 ? last.reduce((s, p) => s + p[1], 0) / 8 : NaN;
  const up: number[] = [];
  for (let i = 0; i + 1 < turn.length; i++) if (turn[i]! <= 0 && turn[i + 1]! > 0) up.push(i + 1);
  const beat = up.length > 8 ? 8 / ((up[up.length - 1]! - up[up.length - 9]!) * dt) : NaN;
  return { peaks, amp, beat };
}

/** The swing plot's drawing: 600 × 160 units, 10 s across, 0 to SWING_TOP rad up. */
export const SWING = { w: 600, h: 160, top: 4 };
export const swingY = (a: number) => SWING.h - (Math.min(a, SWING.top) / SWING.top) * SWING.h;
/** Each half-swing's amplitude over the run, as a path. */
export const swingPath = (peaks: [number, number][], horizon: number) => path(peaks.map(([t, a]) => [(t / horizon) * SWING.w, swingY(a)]), 1);

/* ---------- The elevator: the platform's fall and the pawl's angle ---------- */

export const FALL = { w: 600, h: 200, top: 2.5e-3, turnLo: 0.25, turnHi: 0.65, th: 70 };
/** The fall (m) every `every` steps of `dt`, as a path: time across, fall downward. Simplified to 0.35 units. */
export function fallPath(fall: ArrayLike<number>, dt: number, every: number, horizon: number) {
  const pts: [number, number][] = [[0, 0]];
  for (let i = 0; i < fall.length; i++) pts.push([(((i + 1) * every * dt) / horizon) * FALL.w, (Math.max(0, fall[i]!) / FALL.top) * FALL.h]);
  return path(simplify(pts, 0.35), 1);
}
/** The pawl's angle (rad) on its own small plot, 0.25 to 0.65 rad. */
export function turnPath(turn: ArrayLike<number>, first: number, dt: number, every: number, horizon: number) {
  const y = (a: number) => FALL.th - ((a - FALL.turnLo) / (FALL.turnHi - FALL.turnLo)) * FALL.th;
  const pts: [number, number][] = [[0, y(first)]];
  for (let i = 0; i < turn.length; i++) pts.push([(((i + 1) * every * dt) / horizon) * FALL.w, y(turn[i]!)]);
  return path(simplify(pts, 0.35), 1);
}

/**
 * The fall read from a run sampled every step: its deepest point and the step it came at, the pawl's swing, and the
 * two drawings (from every 16th step). The plan is the description's time plan.
 */
export function readFall(f: ArrayLike<number>, turn: ArrayLike<number>, plan: { steps: number; dt_s: number; horizon_s: number }, every = 16) {
  let max = -Infinity;
  let at = 0;
  let lo = Infinity;
  let hi = -Infinity;
  const fs: number[] = [];
  const ts: number[] = [];
  for (let i = 0; i < f.length; i++) {
    if (f[i]! > max) [max, at] = [f[i]!, i + 1];
    lo = Math.min(lo, turn[i]!);
    hi = Math.max(hi, turn[i]!);
    if ((i + 1) % every === 0) fs.push(f[i]!), ts.push(turn[i]!);
  }
  return {
    max,
    at,
    final: f[f.length - 1]!,
    falling: at === plan.steps,
    swing: hi - lo,
    fallPath: fallPath(fs, plan.dt_s, every, plan.horizon_s),
    turnPath: turnPath(ts, turn[0]!, plan.dt_s, every, plan.horizon_s),
  };
}

/* ---------- The drum: two microphones ---------- */

export const WAVE = { w: 480, h: 100, mid: 50, amp: 44 };
/** A microphone's pressure, one point per sample, scaled to its own peak. */
export function wavePath(p: ArrayLike<number>, peak: number) {
  const n = p.length;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) pts.push([(i / (n - 1)) * WAVE.w, WAVE.mid - (peak > 0 ? p[i]! / peak : 0) * WAVE.amp]);
  return path(pts, 0);
}
/** The first sample whose |pressure| passes a thousandth of the peak: the arrival, as the gallery's oracle reads it. */
export function arrival(p: ArrayLike<number>) {
  let peak = 0;
  for (let i = 0; i < p.length; i++) peak = Math.max(peak, Math.abs(p[i]!));
  for (let i = 0; i < p.length; i++) if (Math.abs(p[i]!) > 1e-3 * peak) return { index: i, peak };
  return { index: -1, peak };
}

/* ---------- Words and numbers ---------- */

/** A time the reader's tab took, for a `.tm` box. */
export const ms = (x: number) => (x < 10 ? `${x.toFixed(1)} ms` : x < 10_000 ? `${Math.round(x)} ms` : `${(x / 1000).toFixed(1)} s`);
/** A small signed number in scientific notation with a real minus: −5.4×10⁻²⁰. */
export function sci(x: number, d = 1) {
  if (x === 0) return "0";
  const [m, p] = x.toExponential(d).split("e") as [string, string];
  const sup = (s: string) => s.replace(/[-0-9]/g, (c) => "⁻⁰¹²³⁴⁵⁶⁷⁸⁹"["-0123456789".indexOf(c)]!);
  return `${m.replace("-", "−")}×10${sup(String(Number(p)))}`;
}
