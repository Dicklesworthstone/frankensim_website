/**
 * Spin the rotor: rotor_spinup_bearing.fsim with its drive torque as an edit to the description. The first view is the
 * build's run of the file as written; when the figure is first seen, the tab runs it again in its Worker (the page's
 * own module, with fs-runtime's aero slice) and compares digests. Another torque is a new description: the tab runs its
 * whole time plan, redraws the spin-up, reads the spin, thrust and warming at the end, and compares its digest with the
 * build's run of the same torque. The dashed line, where drive and drags balance, is the build's closed form for that
 * torque (src/live.ts): with the same digest, the tab's run is the build's, bit for bit.
 */
import { device, get, latest, load, NO_ENGINE, onView, put, tab, unavailable } from "./_engine";
import { ms } from "./_plot";
import { readRotor, SPIN, spinPath, spinY, torqueClause } from "./_rotor";

interface Data {
  plan: { steps: number; dt: number; horizon: number };
  clause: string;
  torque0: number;
  oilStart: number;
  top: number;
  runs: { q: number; digest: string; balance: number }[];
}
const DEVICE = "rotor_spinup_bearing";
/** A torque as the buttons write it: "0.5", "1.0", "1.25". */
const nm = (q: number) => (Math.round(q * 100) % 10 ? q.toFixed(2) : q.toFixed(1));

export default function rotor(fig: HTMLElement) {
  const data = JSON.parse(fig.querySelector('[data-embed="rotor"]')!.textContent!) as Data;
  const o = (k: string) => fig.querySelector<HTMLElement>(`[data-o="${k}"]`);
  const say = tab(fig);
  const built = fig.querySelector(".lvs-r:not(.lvs-tab) .lvs-d");
  let q = data.torque0;
  let committed: string | null = null;

  const spin = latest(async (c: { q: number; announce: boolean }) => {
    const d = committed;
    if (!d) return;
    const baked = data.runs.find((r) => r.q === c.q);
    put(built, baked?.digest ?? "·".repeat(16));
    say({ say: "spinning it up in your tab…", state: "run" });
    const L = await load(DEVICE, "rotor", d.replace(data.clause, torqueClause(c.q)));
    if (!L.ok && unavailable(L.refusal)) return say({ say: NO_ENGINE, state: "off" });
    if (!L.ok) return say({ ms: ms(L.ms ?? 0), say: `refused: ${L.refusal.message}`, state: "refused" });
    const R = await get().run({ session: "rotor", steps: data.plan.steps, dt: data.plan.dt, probes: "all", digest: true });
    if (!R.ok && unavailable(R.refusal)) return say({ say: NO_ENGINE, state: "off" });
    if (!R.ok) return say({ ms: ms(L.ms + (R.ms ?? 0)), say: `refused: ${R.refusal.message}`, state: "refused" });
    if (c.q !== q) return;
    // One update: the curve, the balance line, the readouts, the clause, the strip.
    const end = readRotor(R.trace, data.oilStart);
    const path = spinPath(R.trace.rotor_spin!, data.plan.dt, data.plan.horizon, data.top);
    const line = o("spin");
    if (line && line.getAttribute("d") !== path) line.setAttribute("d", path);
    if (baked) {
      const y = spinY(baked.balance, data.top).toFixed(1);
      const bal = o("bal");
      if (bal && bal.getAttribute("y1") !== y) {
        bal.setAttribute("y1", y);
        bal.setAttribute("y2", y);
      }
      o("baltag")?.style.setProperty("--y", `${((Number(y) / SPIN.h) * 100).toFixed(2)}%`);
      put(o("balv"), baked.balance.toFixed(1));
    }
    put(o("spin-v"), end.spin.toFixed(1));
    put(o("thrust-v"), end.thrust.toFixed(2));
    put(o("warm-v"), end.warm.toFixed(2));
    put(o("clause"), torqueClause(c.q));
    const digest = R.digest!.hex;
    const same = digest === baked?.digest;
    say({ ms: ms(L.ms + R.ms), digest, say: same ? "same bits as the build" : baked ? "differs from the build" : "computed here", state: same ? "same" : baked ? "differs" : "new" });
    // Announced only for a torque the reader picked, not for the run that starts when the figure is first seen.
    if (c.announce) put(o("say"), `${nm(c.q)} N·m: steady spin ${end.spin.toFixed(1)} rad/s, thrust ${end.thrust.toFixed(2)} N, the bearing ${end.warm.toFixed(2)} K warmer.`);
  });

  const buttons = [...fig.querySelectorAll<HTMLButtonElement>("[data-q]")];
  for (const b of buttons) {
    b.addEventListener("click", () => {
      for (const x of buttons) x.setAttribute("aria-pressed", String(x === b));
      q = Number(b.dataset.q);
      spin({ q, announce: true });
    });
  }

  onView(fig, async () => {
    say({ say: "starting the engine…", state: "run" });
    const d = await device(DEVICE);
    if (!d) return say({ say: NO_ENGINE, state: "off" });
    committed = d.bundle.fsim;
    spin({ q, announce: false });
  });
}
