/**
 * A small typed client for the engine Worker (worker.js): each method posts one request from
 * protocol.js and resolves with its reply. Requests run one at a time, in order, on the worker's
 * thread, so a long run never holds up the page.
 *
 * Nothing starts until the first request (or `warm()`): the page builds this client when a live
 * figure comes near, after first paint. A reply always arrives: a refusal, an engine trap and a
 * worker that will not start all resolve as `{ ok: false, refusal }`, never as a rejection. After
 * a trap the worker is replaced, so every session must be loaded again.
 */

/** One probe of a loaded device, as the runtime's `SnapshotDescriptor` declares it. */
export interface Probe {
  index: number;
  name: string;
  kind: string;
  target: string;
  quantity: string;
  unit: string;
  dims: number[];
  offset: number;
  len: number;
  shape: number[];
}

/** One interactive input (a `source` the device declares), as `WasmRuntime.inputs()` lists it. */
export interface Input {
  name: string;
  unit: string;
  default_value: number;
  [key: string]: unknown;
}

/** The runtime's refusal (`RuntimeRefusal` JSON, kept verbatim in `json`), or the protocol's own. */
export interface Refusal {
  code: string;
  stage: string;
  message: string;
  json: string | null;
  /** The runtime instance trapped (a Rust panic); load the device again. */
  fatal?: boolean;
}

export type Reply<T> = ({ ok: true } & T) | ({ ok: false; refusal: Refusal } & Partial<T>);

export interface Loaded {
  session: string;
  assembly: string;
  inputs: Input[];
  probes: Probe[];
  snapshot_len: number;
  precision: string;
  /** Milliseconds `WasmRuntime.load` took: parsing, admission, card lookup and lowering. */
  ms: number;
}

export interface Ran {
  refusal: Refusal | null;
  /** Steps this request took (fewer than asked when a refusal or `budget_ms` stopped it). */
  steps: number;
  /** All steps since load. */
  total_steps: number;
  time_s: number;
  halted: boolean;
  /** Simulation time of each kept sample [s]. */
  t: Float64Array;
  /** Each kept probe's values, `len` per sample, sample-major. */
  trace: Record<string, Float64Array>;
  every: number;
  ms: number;
  us_per_step: number | null;
  digest?: { hex: string; snapshots: number; bytes: number };
}

export interface Rendered {
  refusal: Refusal | null;
  samples: Float32Array;
  written: number;
  probe: string;
  time_s: number;
  halted: boolean;
  ms: number;
}

export interface Read {
  time_s: number;
  steps: number;
  halted: boolean;
  values: Record<string, number | number[]>;
  /** Each value's IEEE-754 bit pattern, 16 hex digits. */
  bits: Record<string, string | string[]>;
}

export interface Digest {
  hex: string;
  snapshots: number;
  bytes: number;
  snapshot_len: number;
  algorithm: string;
}

/** One device as devices.ts bundles it (dist/devices/<name>.json). */
export interface DeviceBundle {
  schema: "frankensim-website-device-bundle-v1";
  device: string;
  source: {
    repo: string;
    commit: string;
    fsim: { path: string; bytes: number; sha256: string };
    packs: { path: string; identity: string; bytes: number; sha256: string }[];
    pack_list: string;
  };
  /** The `.fsim` description, as committed. */
  fsim: string;
  /** The packs, concatenated in order, base64. */
  packs: string;
  pack_lengths: number[];
  time_plan: { horizon_s: number; dt_s: number; steps: number; sample_rate_hz: number | null } | null;
}

/** A bundle's packs as bytes, for `load`. */
export function packsOf(bundle: DeviceBundle): { packs: Uint8Array; lengths: number[] } {
  const bin = atob(bundle.packs);
  const packs = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) packs[i] = bin.charCodeAt(i);
  return { packs, lengths: bundle.pack_lengths };
}

type Pending = (reply: any) => void;

export interface EngineOptions {
  /** URL of worker.js (or the site's bundled copy of it). */
  worker: string | URL;
  /** URL of fs_runtime_wasm_bg.wasm, or a compiled module; default: beside the binding. */
  wasm?: string | URL | WebAssembly.Module;
}

export class Engine {
  #opts: EngineOptions;
  #worker: Worker | null = null;
  #ids = 0;
  #waiting = new Map<number, Pending>();
  #init: Promise<Reply<{ init_ms: number }>> | null = null;

  constructor(opts: EngineOptions) {
    this.#opts = opts;
  }

  #thread(): Worker | null {
    if (this.#worker) return this.#worker;
    try {
      const w = new Worker(this.#opts.worker, { type: "module", name: "frankensim-engine" });
      w.onmessage = (e: MessageEvent<any>) => {
        const done = this.#waiting.get(e.data?.id);
        if (!done) return;
        this.#waiting.delete(e.data.id);
        done(e.data);
        // A trap (a Rust panic) leaves the module's one instance, shared by every session, in an unknown state:
        // the next request starts a new worker rather than ask that instance again.
        if (e.data.refusal?.code === "engine-trap" && w === this.#worker) this.#lost("the engine stopped on a trap; it restarts on the next request");
      };
      // Only the current worker's failure counts: one already replaced (after a trap) must not stop its successor.
      w.onerror = w.onmessageerror = () => {
        if (w === this.#worker) this.#lost("the engine worker stopped");
      };
      this.#worker = w;
    } catch (err) {
      this.#lost(`the engine worker did not start: ${err instanceof Error ? err.message : String(err)}`);
      return null;
    }
    return this.#worker;
  }

  /** Answers everything still waiting with a refusal and forgets the worker; the next request starts a new one. */
  #lost(message: string) {
    this.#worker?.terminate();
    this.#worker = null;
    this.#init = null;
    for (const [id, done] of this.#waiting) {
      this.#waiting.delete(id);
      done({ id, ok: false, refusal: { code: "engine-unavailable", stage: "worker", message, json: null, fatal: true } });
    }
  }

  #post<T>(msg: Record<string, unknown>): Promise<Reply<T>> {
    const w = this.#thread();
    if (!w) return Promise.resolve({ ok: false, refusal: { code: "engine-unavailable", stage: "worker", message: "no worker", json: null, fatal: true } } as Reply<T>);
    const id = ++this.#ids;
    return new Promise((done) => {
      this.#waiting.set(id, done);
      try {
        w.postMessage({ ...msg, id });
      } catch (err) {
        // A request that cannot be sent (one that cannot be cloned) is refused here, so it never waits forever.
        this.#waiting.delete(id);
        done({ ok: false, refusal: { code: "bad-request", stage: "client", message: err instanceof Error ? err.message : String(err), json: null } } as Reply<T>);
      }
    });
  }

  #ask<T>(msg: Record<string, unknown>): Promise<Reply<T>> {
    void this.warm();
    return this.#post<T>(msg);
  }

  /** Starts the worker and the module's fetch and compile, for a figure about to need them. */
  warm() {
    if (!this.#init) this.#init = this.#post({ op: "init", wasm: this.#opts.wasm instanceof URL ? this.#opts.wasm.href : this.#opts.wasm });
    return this.#init;
  }

  /** Loads a device (replacing whatever the session held). `fsim` may be an edited description. */
  load(req: { session?: string; fsim: string | Uint8Array; packs: Uint8Array | Uint8Array[]; lengths?: number[]; seed?: number | bigint; precision?: "f64" | "f32" | "mixed"; rung?: number }) {
    return this.#ask<Loaded>({ op: "load", ...req });
  }
  /** Loads a bundled device, or the same device with an edited description. */
  loadBundle(bundle: DeviceBundle, opts: { session?: string; fsim?: string } = {}) {
    const { packs, lengths } = packsOf(bundle);
    return this.load({ session: opts.session, fsim: opts.fsim ?? bundle.fsim, packs, lengths });
  }
  run(req: { session?: string; steps: number; dt: number; probes?: string[] | "all" | "none"; every?: number; digest?: boolean; budget_ms?: number }) {
    return this.#ask<Ran>({ op: "run", ...req });
  }
  render(req: { session?: string; probe: string | number; dt: number; n: number; substeps?: number }) {
    return this.#ask<Rendered>({ op: "render", ...req });
  }
  read(session?: string) {
    return this.#ask<Read>({ op: "read", session });
  }
  digest(session?: string) {
    return this.#ask<Digest>({ op: "digest", session });
  }
  setInput(req: { session?: string; name?: string; index?: number; value: number }) {
    return this.#ask<{}>({ op: "set_input", ...req });
  }
  ledger(session?: string) {
    return this.#ask<{ ledger: any }>({ op: "ledger", session });
  }
  checkpoint(tag: string, session?: string) {
    return this.#ask<{ tag: string; time_s: number; steps: number }>({ op: "checkpoint", tag, session });
  }
  restore(tag: string, session?: string) {
    return this.#ask<{ time_s: number; steps: number }>({ op: "restore", tag, session });
  }
  free(session?: string) {
    return this.#ask<{}>({ op: "free", session });
  }
  /** Stops the worker; anything still waiting resolves as a refusal. */
  terminate() {
    this.#lost("the engine was stopped");
  }
}
