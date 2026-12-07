/**
 * The engine at build time: the same WebAssembly module the page runs (dist/fs_runtime_wasm_bg.wasm),
 * instantiated here with `initSync`, answering the same requests through the same protocol.js. The
 * site's build calls it for each live figure's first request and writes what the figure shows with
 * that reply into the page, so the first view is computed by this engine, not drawn by hand. The
 * page asks its own Worker again when the figure comes near and draws its own reply over it.
 *
 *   import { ask, loadDevice, receipt } from "../engine/first";
 *   const loaded = ask({ op: "load", ...loadDevice("drum_strike") });
 *   const strike = ask({ op: "run", steps: 240, dt: 1 / 48000, probes: ["mb", "mr"] });
 *
 * `ask` is synchronous: protocol.js never awaits. Times (`ms`, `us_per_step`) are this machine's,
 * under Bun's JavaScriptCore; a figure should show the reader's own times, not these.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Digest, Loaded, Ran, Read, Rendered, Reply } from "./client";
import { bundle } from "./devices";
// @ts-ignore: plain JS, typed by the replies in client.ts
import { createEngine } from "./protocol.js";

const dist = join(import.meta.dir, "dist");
const wasm = join(dist, "fs_runtime_wasm_bg.wasm");
if (!existsSync(wasm)) throw Error(`${wasm} is missing: run engine/build.sh first.`);
const binding = await import("./dist/fs_runtime_wasm.js");
binding.initSync({ module: readFileSync(wasm) });
const engine = createEngine(binding.WasmRuntime);

/** dist/BUILD.json: the commit, toolchain and hashes of the module answering. */
export const receipt = JSON.parse(readFileSync(join(dist, "BUILD.json"), "utf8"));

type Op = "info" | "load" | "run" | "render" | "read" | "digest" | "set_input" | "ledger" | "checkpoint" | "restore" | "free";
type Answer<O extends Op> = O extends "load" ? Loaded : O extends "run" ? Ran : O extends "render" ? Rendered : O extends "read" ? Read : O extends "digest" ? Digest : O extends "ledger" ? { ledger: any } : Record<string, any>;

/** One request, answered by the engine now. */
export function ask<O extends Op>(msg: { op: O; [field: string]: unknown }): Reply<Answer<O>> {
  return engine.answer(msg).reply;
}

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
