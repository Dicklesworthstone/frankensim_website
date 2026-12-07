/**
 * The page's engine thread: a module Worker that runs FrankenSim's own browser runtime
 * (`WasmRuntime`, crates/fs-runtime-wasm, built into dist/ by build.sh) and answers the requests in
 * protocol.js, one at a time, in the order they arrive.
 *
 *   new Worker(new URL("./worker.js", import.meta.url), { type: "module" })
 *
 * The module is fetched and compiled once. The first message may be `{ op: "init", wasm }` with
 * the module's URL or a compiled `WebAssembly.Module` (a site that renames files content-hashes
 * the module); without it the worker fetches dist/fs_runtime_wasm_bg.wasm beside the binding.
 * The module named by `init` is the one every later request starts, so a request after a failed
 * start fetches that module again, not the default. Every message carries an `id`; its reply
 * carries the same `id`, always: a request that fails in a way the protocol does not foresee is
 * answered with a refusal, and the requests after it are still answered.
 */
import init, { WasmRuntime } from "./dist/fs_runtime_wasm.js";
import { createEngine } from "./protocol.js";

let engine;
let starting;
let wasm;
function start() {
  if (!starting) {
    const t0 = performance.now();
    starting = init(wasm ? { module_or_path: wasm } : undefined).then(() => {
      engine = createEngine(WasmRuntime);
      return performance.now() - t0;
    });
  }
  return starting;
}

async function answer(msg) {
  let initMs;
  try {
    initMs = await start();
  } catch (err) {
    starting = undefined; // a later request may try again
    self.postMessage({ id: msg.id, ok: false, refusal: { code: "engine-unavailable", stage: "init", message: String(err?.message ?? err), json: null, fatal: true } });
    return;
  }
  if (msg.op === "init") {
    self.postMessage({ id: msg.id, ok: true, init_ms: initMs });
    return;
  }
  const { reply, transfer } = engine.answer(msg);
  self.postMessage({ id: msg.id, ...reply }, transfer);
}

let queue = Promise.resolve();
self.onmessage = (e) => {
  const msg = e.data ?? {};
  if (msg.op === "init" && msg.wasm) wasm = msg.wasm;
  // Each request settles, whatever happens in it, so one failure never stops the queue.
  queue = queue.then(() =>
    answer(msg).catch((err) => {
      try {
        self.postMessage({ id: msg.id, ok: false, refusal: { code: "engine-error", stage: "worker", message: String(err?.message ?? err), json: null } });
      } catch {
        // Nothing more can be sent; the page's client answers its own requests if the worker stops.
      }
    }),
  );
};
