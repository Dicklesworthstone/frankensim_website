/**
 * What the rotor figure reads from a run of rotor_spinup_bearing.fsim and how it draws it, shared by the build (src/live.ts,
 * the figure's first view) and the figure's script (the reader's own run), so one trace gives the same numbers and the
 * same markup in both. Pure functions: no DOM, no engine. Nothing here computes physics; it reads probes and draws them.
 */
import { path, simplify } from "./_plot";

/** The drawing: time across (0 to the horizon), spin up (0 to `top` rad/s). */
export const SPIN = { w: 600, h: 200 };
export const spinY = (w: number, top: number) => SPIN.h - (Math.max(0, Math.min(w, top)) / top) * SPIN.h;

/** The rotor's spin, one probe value per step of `dt`, as a path; simplified to 0.35 drawing units. */
export function spinPath(spin: ArrayLike<number>, dt: number, horizon: number, top: number) {
  const pts: [number, number][] = [];
  for (let i = 0; i < spin.length; i++) pts.push([(((i + 1) * dt) / horizon) * SPIN.w, spinY(spin[i]!, top)]);
  return path(simplify(pts, 0.35), 1);
}

/** The run's end: the spin it settles toward, the thrust, and how far the oil warmed from its start temperature. */
export function readRotor(trace: Record<string, ArrayLike<number>>, oilStart: number) {
  const last = (k: string) => {
    const a = trace[k];
    if (!a || !a.length) throw Error(`the rotor's run has no ${k} probe`);
    return a[a.length - 1]!;
  };
  return { spin: last("rotor_spin"), thrust: last("rotor_thrust"), aero: last("rotor_aero_torque"), temp: last("housing_temp"), warm: last("housing_temp") - oilStart };
}

/** A drive torque as the description writes it: the file's own clause for its own value, else a plain decimal. */
export const torqueClause = (q: number) => `(constant ${q.toFixed(9).replace(/0+$/, "").replace(/\.$/, ".0")}N*m)`;
