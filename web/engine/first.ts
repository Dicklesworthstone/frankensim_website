/**
 * The engine at build time. Two builds of FrankenSim's browser runtime, from the same commit, each instantiated here
 * with `initSync` and answering the same requests through the same protocol.js:
 *
 * - The shipped module (dist/, published under /engine/): the one the page's Worker runs. The site's build calls it for
 *   each live figure's first request and for the brake, and writes what it answered into the page, so a first view is
 *   computed by the very module the reader's tab downloads; the page asks its own Worker again when the figure comes
 *   near, and shows that the two carry the same digest. It is built with no optional slices (FEATURES=).
 * - The build-only module (dist-build/, never published): the same crate built with fs-runtime's aero, nuclear and
 *   conduction slices, for the gallery devices the browser does not run (src/aeronuc.ts). It is started on first use.
 *
 *   import { ask, loadDevice, receipt } from "../engine/first";
 *   const loaded = ask({ op: "load", ...loadDevice("drum_strike") });
 *   const strike = ask({ op: "run", steps: 240, dt: 1 / 48000, probes: ["mb", "mr"] });
 *
 * `ask` is synchronous: protocol.js never awaits. Times (`ms`, `us_per_step`) are this machine's,
 * under Bun's JavaScriptCore; a figure should show the reader's own times, not these.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Digest, Loaded, Ran, Read, Rendered, Reply } from "./client";
import { bundle } from "./devices";
// @ts-ignore: plain JS, typed by the replies in client.ts
import { createEngine } from "./protocol.js";

const folder = (env: string | undefined, fallback: string) => (env?.trim() ? resolve(env.trim()) : join(import.meta.dir, fallback));
/**
 * The shipped module's folder: engine/dist/, or ENGINE_DIST (a build.sh DIST_DIR) to try a fresh build before it
 * replaces engine/dist/. Everything the page gets of the engine (module, glue, BUILD.json) comes from here.
 */
export const dist = folder(process.env.ENGINE_DIST, "dist");
/** The build-only module's folder: engine/dist-build/, or ENGINE_BUILD_DIST. */
export const buildDist = folder(process.env.ENGINE_BUILD_DIST, "dist-build");

type Op = "info" | "load" | "run" | "render" | "read" | "digest" | "set_input" | "ledger" | "checkpoint" | "restore" | "free";
type Answer<O extends Op> = O extends "load" ? Loaded : O extends "run" ? Ran : O extends "render" ? Rendered : O extends "read" ? Read : O extends "digest" ? Digest : O extends "ledger" ? { ledger: any } : Record<string, any>;
type Asker = <O extends Op>(msg: { op: O; [field: string]: unknown }) => Reply<Answer<O>>;

/**
 * One build.sh output, started: its glue is loaded from its own folder (a module instance of its own, so two builds
 * never share a WebAssembly instance), and its BUILD.json must describe the module beside it.
 */
function start(dir: string) {
  const wasm = join(dir, "fs_runtime_wasm_bg.wasm");
  if (!existsSync(wasm)) throw Error(`${wasm} is missing: run engine/build.sh (see engine/README.md).`);
  const bytes = readFileSync(wasm);
  const receipt = JSON.parse(readFileSync(join(dir, "BUILD.json"), "utf8"));
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (receipt.artifacts?.["fs_runtime_wasm_bg.wasm"]?.sha256 !== sha256) throw Error(`${dir}/BUILD.json does not describe the module beside it`);
  // The glue holds no top-level await, so Bun loads it synchronously.
  const binding = require(join(dir, "fs_runtime_wasm.js"));
  binding.initSync({ module: bytes });
  const engine = createEngine(binding.WasmRuntime);
  const ask: Asker = (msg) => engine.answer(msg).reply;
  return { ask, receipt, sha256, features: (receipt.build?.cargo_features ?? null) as string[] | null };
}

const shipped = start(dist);
/** dist/BUILD.json: the commit, toolchain and hashes of the shipped module. */
export const receipt = shipped.receipt;
/** The shipped module's SHA-256: the module every live figure's first view and the brake were computed with. */
export const shippedSha256 = shipped.sha256;

/** One request, answered by the shipped module now. */
export const ask: Asker = (msg) => shipped.ask(msg);

let built: ReturnType<typeof start> | undefined;
/** The build-only module, started on first use (a build whose gallery runs are cached never starts it). */
export const buildEngine = () => (built ??= start(buildDist));

/**
 * A gallery device's `load` fields, read from the FrankenSim checkout's HEAD (devices.ts), or with an
 * edited description in place of the committed one.
 */
export function loadDevice(device: string, opts: { session?: string; fsim?: string } = {}) {
  const b = bundle(device);
  const fields = { fsim: opts.fsim ?? b.fsim, packs: new Uint8Array(Buffer.from(b.packs, "base64")), lengths: b.pack_lengths };
  // No `session: undefined` key: it would override one the caller spreads this into.
  return opts.session == null ? fields : { session: opts.session, ...fields };
}
