/**
 * Delete one line, lose the catch: elevator.fsim as written and with the pawl's leaf spring deleted. Both runs are
 * in the page from the build. When the figure is first seen, the tab runs the description as written in its Worker
 * and reports the digest beside the build's; "Run it in your tab" runs the chosen one again and draws the fall as it
 * is computed, at most every 100 ms, over the build's curve. The run goes to the Worker in chunks, so other figures'
 * requests are not held up; the strip reports its progress at most every 100 ms, and the numbers are written once,
 * when it ends.
 */
import { device, get, latest, load, NO_ENGINE, onView, put, tab, unavailable } from "./_engine";
import { fallPath, ms, readFall, turnPath } from "./_plot";
import { tabs } from "./_tabs";

type View = "written" | "deleted";
interface Data {
  plan: { steps: number; dt: number; horizon: number };
  every: number;
  clause: string;
  runs: Record<View, { digest: string }>;
}
const DEVICE = "elevator";
const CHUNKS = 16;

export default function catchFigure(fig: HTMLElement) {
  const data = JSON.parse(fig.querySelector('[data-embed="catch"]')!.textContent!) as Data;
  const root = fig.querySelector<HTMLElement>(".ct")!;
  const o = (k: string) => fig.querySelector<HTMLElement>(`[data-o="${k}"]`);
  const say = tab(fig);
  const built = fig.querySelector(".lvs-r:not(.lvs-tab) .lvs-d");
  const button = fig.querySelector<HTMLButtonElement>("[data-run]")!;
  const live = o("live")!;
  const liveTurn = o("liveturn")!;
  const plan = { steps: data.plan.steps, dt_s: data.plan.dt, horizon_s: data.plan.horizon };
  let view: View = "written";
  let committed: string | null = null;

  const every = (xs: Float64Array, upto: number) => {
    const out: number[] = [];
    for (let i = data.every - 1; i < upto; i += data.every) out.push(xs[i]!);
    return out;
  };
  const clear = () => {
    live.removeAttribute("d");
    liveTurn.removeAttribute("d");
  };

  const run = latest(async ({ which, draw }: { which: View; draw: boolean }) => {
    const d = committed;
    if (!d) return;
    button.disabled = true;
    if (draw) clear();
    say({ say: "loading the description…", state: "run" });
    const L = await load(DEVICE, "elevator", which === "written" ? d : d.replace(data.clause, ""));
    if (!L.ok) {
      button.disabled = false;
      if (unavailable(L.refusal)) return say({ say: NO_ENGINE, state: "off" });
      return say({ ms: ms(L.ms ?? 0), say: `refused: ${L.refusal.message}`, state: "refused" });
    }
    const n = plan.steps;
    const fall = new Float64Array(n);
    const turn = new Float64Array(n);
    let done = 0;
    let took = L.ms;
    let digest = "";
    let drawn = 0;
    while (done < n) {
      const R = await get().run({ session: "elevator", steps: Math.min(Math.ceil(n / CHUNKS), n - done), dt: plan.dt_s, probes: ["fall", "turn"], digest: true });
      if (!R.ok) {
        button.disabled = false;
        if (unavailable(R.refusal)) {
          // The engine stopped mid-run: its partial line goes, and the build's curves stay.
          clear();
          return say({ say: NO_ENGINE, state: "off" });
        }
        return say({ ms: ms(took), say: `refused: ${R.refusal.message}`, state: "refused" });
      }
      fall.set(R.trace.fall!, done);
      turn.set(R.trace.turn!, done);
      done += R.steps;
      took += R.ms;
      digest = R.digest!.hex;
      if (which !== view) break;
      const now = performance.now();
      if (now - drawn >= 100 && done < n) {
        drawn = now;
        if (draw) {
          live.setAttribute("d", fallPath(every(fall, done), plan.dt_s, data.every, plan.horizon_s));
          liveTurn.setAttribute("d", turnPath(every(turn, done), turn[0]!, plan.dt_s, data.every, plan.horizon_s));
        }
        say({ ms: ms(took), say: `computing: ${((done * plan.dt_s) * 1000).toFixed(1)} of ${(plan.horizon_s * 1000).toFixed(1)} ms`, state: "run" });
      }
    }
    button.disabled = false;
    if (which !== view) return;
    // One update: the drawing, the card's numbers, the strip.
    const r = readFall(fall, turn, plan, data.every);
    const same = digest === data.runs[which].digest;
    // The same bits draw the build's curve exactly, so the overlay goes and the build's curve stays; a different
    // run keeps its own line over it.
    if (same) clear();
    else {
      live.setAttribute("d", r.fallPath);
      liveTurn.setAttribute("d", r.turnPath);
    }
    put(o(`${which}-max`), (r.max * 1000).toFixed(4));
    // Grouped by hand: a first toLocaleString call loads locale data, a long task on a slow phone.
    put(o(`${which}-at`), String(r.at).replace(/\B(?=(\d{3})+$)/g, ","));
    put(o(`${which}-sw`), r.swing.toFixed(3));
    say({ ms: ms(took), digest, say: same ? "same bits as the build" : "differs from the build", state: same ? "same" : "differs" });
  });

  tabs(fig, (v) => {
    view = v as View;
    root.dataset.view = view;
    put(built, data.runs[view].digest);
    clear();
    say({ say: "press Run it in your tab", state: "off" });
  });
  button.addEventListener("click", () => run({ which: view, draw: true }));

  onView(fig, async () => {
    say({ say: "starting the engine…", state: "run" });
    const d = await device(DEVICE);
    if (!d) return say({ say: NO_ENGINE, state: "off" });
    committed = d.bundle.fsim;
    run({ which: view, draw: false });
  });
}
