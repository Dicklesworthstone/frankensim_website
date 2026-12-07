/**
 * The page's one engine: FrankenSim's browser runtime in a Worker (engine/worker.js, bundled by src/live.ts), shared
 * by every live figure, with each figure's device bundle fetched once. Nothing here starts before something asks:
 * client/home.ts calls `warm()` when a live figure comes within 1.5 screens, or when the browser is idle after load.
 * The module is fetched and compiled inside the Worker, off this thread; requests then run there one at a time.
 *
 * Also the strip under each live figure (src/liveparts.ts writes it): the reader's run, its time and its digest,
 * written into boxes that already have their final size.
 */
import { Engine, packsOf, type DeviceBundle, type Refusal } from "../../engine/client";

declare const FS_ENGINE: string;
const manifest = JSON.parse(FS_ENGINE) as { worker: string; wasm: string; devices: Record<string, string> };

let engine: Engine | undefined;
/** The engine, started on first use. */
export const get = () => (engine ??= new Engine({ worker: manifest.worker, wasm: manifest.wasm }));
/** Starts the Worker and the module's fetch and compile, so the first figure to ask does not wait for them. */
export const warm = () => painted.then(() => get().warm());

export interface Device {
  bundle: DeviceBundle;
  packs: Uint8Array;
  lengths: number[];
}
const devices = new Map<string, Promise<Device | null>>();
/** A device's bundle (its description and card packs), fetched once; null when it cannot be fetched. */
export function device(name: string): Promise<Device | null> {
  let d = devices.get(name);
  if (!d) {
    const url = manifest.devices[name];
    d = url
      ? fetch(url)
          .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
          .then((bundle: DeviceBundle) => ({ bundle, ...packsOf(bundle) }))
          .catch(() => {
            devices.delete(name);
            return null;
          })
      : Promise.resolve(null);
    devices.set(name, d);
  }
  return d;
}
/** Loads a device (or an edited description of it) into a session. */
export async function load(name: string, session: string, fsim?: string) {
  const d = await device(name);
  if (!d) return { ok: false as const, refusal: { code: "engine-unavailable", stage: "fetch", message: `the ${name} description could not be fetched`, json: null } as Refusal };
  return get().load({ session, fsim: fsim ?? d.bundle.fsim, packs: d.packs, lengths: d.lengths });
}

/**
 * Whether a refusal means the engine could not run in this tab at all (no WebAssembly, a blocked download, a Worker
 * that would not start or stopped), rather than FrankenSim refusing what it was asked. A figure then keeps the
 * build's view and says so (`NO_ENGINE`), instead of showing it as the engine's refusal.
 */
export const unavailable = (r: Refusal) => r.code === "engine-unavailable";
export const NO_ENGINE = "the engine could not run in this tab";

/**
 * Runs `work` at most once at a time per figure: a request made while one is running replaces any that is waiting,
 * so dragging a knob runs the latest position, not each one. (A figure's first request waits for it to be seen:
 * `onView` below.)
 */
export function latest<T>(work: (arg: T) => Promise<void>) {
  let running = false;
  let next: { arg: T } | null = null;
  const pump = async () => {
    if (running || !next) return;
    running = true;
    const { arg } = next;
    next = null;
    try {
      await work(arg);
    } catch (error) {
      console.error(error);
    } finally {
      running = false;
      void pump();
    }
  };
  return (arg: T) => {
    next = { arg };
    void pump();
  };
}

/** Sets an element's text only when it changes, so an identical reply repaints nothing. */
export function put(el: Element | null | undefined, text: string) {
  if (el && el.textContent !== text) el.textContent = text;
}

/** The strip's "Your tab" line: the run's time, its digest and what that digest says. */
export function tab(fig: HTMLElement) {
  const strip = fig.querySelector<HTMLElement>("[data-lvs]");
  const at = (k: string) => strip?.querySelector<HTMLElement>(`[data-lvs="${k}"]`);
  return (o: { ms?: string; digest?: string; say: string; state: "run" | "same" | "new" | "differs" | "refused" | "off" }) => {
    put(at("ms"), o.ms ?? "");
    put(at("digest"), o.digest ?? "·".repeat(16));
    put(at("say"), o.say);
    if (strip && strip.dataset.state !== o.state) strip.dataset.state = o.state;
  };
}

/** Settles after the page's first contentful paint (at once where the browser does not report paints). */
const painted = new Promise<void>((done) => {
  if (performance.getEntriesByName("first-contentful-paint").length || !PerformanceObserver.supportedEntryTypes?.includes("paint")) return done();
  const po = new PerformanceObserver((list) => {
    if (!list.getEntriesByName("first-contentful-paint").length) return;
    po.disconnect();
    done();
  });
  po.observe({ type: "paint", buffered: true });
});

/**
 * Called when the figure's box first comes into view (not merely near), and not before the page's first paint: a
 * live run waits for the reader to look, and the page shows the build's view until then.
 */
export function onView(el: Element, go: () => void) {
  void painted.then(() => {
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      go();
    });
    io.observe(el);
  });
}
