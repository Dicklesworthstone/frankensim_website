# engine/: FrankenSim's own runtime, in the page

The page's live figures run FrankenSim itself: `crates/fs-runtime-wasm` (`WasmRuntime`), the same
browser runtime FrankenSim tests against native Rust, compiled to WebAssembly from the FrankenSim
checkout's HEAD. A figure loads a gallery device (its `.fsim` description and the cited card packs it
names), sets inputs, steps the engine and reads its probes. Nothing on the page integrates or scales a
physical quantity; FrankenSim's rule 2 ("behaviour is computed, never put in") holds for the page too.

| File | What it is |
| --- | --- |
| `build.sh` | Builds the runtime from FrankenSim's HEAD into `dist/`, with the receipt `dist/BUILD.json` |
| `protocol.js` | The requests and their replies; the one place that calls `WasmRuntime` |
| `worker.js` | The page's engine thread: a module Worker that answers `protocol.js` requests |
| `client.ts` | A typed promise client for the Worker, and the reply types |
| `first.ts` | The same requests at build time (Bun, `initSync`), for each figure's first view |
| `devices.ts` | Bundles each demo device's `.fsim` and packs from FrankenSim's HEAD into `dist/devices/<name>.json` |
| `dist/` | `fs_runtime_wasm_bg.wasm`, its `wasm-bindgen` glue (`--target web`), `Cargo.lock` used, `BUILD.json`, `devices/` |

## Build

```sh
engine/build.sh                      # FRANKENSIM_DIR, ASUPERSYNC_DIR, TARGET_DIR, SRC_DIR, DIST_DIR, JOBS, WASM_OPT, NODE_OUT
bun engine/devices.ts                # demo devices -> engine/dist/devices/
bun engine/devices.ts --all --out <dir>   # every gallery device
```

A cold build needs about 2 GB under `TARGET_DIR` (0.56 GB of it the source copy), peaks near 7 GiB of
RAM across its processes (6.6 GB in one rustc) and took 6.3 minutes at `-j 6` on a shared Mac (cargo
4.5 minutes); with cargo up to date, a run is about 2 minutes (bindgen, wasm-opt, the tests, the
receipt). Point `TARGET_DIR` off a nearly full disk.

`build.sh` never writes to either checkout. It copies HEAD of FrankenSim (the runtime's path-dependency
closure, every file outside it that its sources name in `include_str!`/`include_bytes!`, and the few
files its build reads) and HEAD of the sibling asupersync with `git archive` into `$TARGET_DIR/src/`,
and builds that copy:

- `cargo build --locked --offline --lib --release --target wasm32-unknown-unknown -j 8`, under
  `timeout` (FrankenSim's RULE 1.1: at most 8 cores, 16 GiB and an hour). `TIME_LIMIT` (at most 3600 s)
  is the whole run's: cargo, wasm-bindgen, wasm-opt and the tests each get what is left of it. A
  watchdog adds up the resident memory of every process the run starts and stops the run above
  16 GiB. `TARGET_DIR`, `SRC_DIR`, `DIST_DIR` and `NODE_OUT` may not lie inside either checkout. On a machine whose
  `cargo` is the rch shim, it runs as `cargo lbuild` (the alias the pocket-watch app uses), which keeps
  the build local; rch workers have neither the source copy nor the wasm32 target.
- From the copy's root, so rustup reads FrankenSim's `rust-toolchain.toml` and cargo reads its
  `.cargo/config.toml` (`FRANKENSIM_DEPGRAPH_SALT`, without which fs-la's build script refuses).
- FrankenSim's committed `crates/fs-runtime-wasm/Cargo.lock` can lag the sibling checkouts (at
  `c2470a9676` it pins asupersync 0.5.0 and lacks fs-em and fs-porous). Then cargo refreshes the
  copy's lock once, offline, and the build is `--locked` to that; `BUILD.json` names both locks and
  every package that moved, and `dist/Cargo.lock` is the one used.
- `wasm-bindgen --target web` (the CLI must equal the lock's wasm-bindgen, 0.2.128), then `wasm-opt -O3`
  with binaryen held to `JOBS` threads.
- `--remap-path-prefix` keeps this machine's paths (the copy, the cargo registry, the target directory
  and the toolchain's rust-src) out of the module's panic locations. The copy's absolute path still
  enters cargo's package ids, so builds of the same commits from different `SRC_DIR`s differ in bytes
  but not in results (checked: a clean build elsewhere gave other bytes and the same digests and pins).
- With `NODE_OUT`, it also writes a `--target nodejs` binding of the same `.wasm` (byte-checked), runs
  FrankenSim's own `crates/fs-runtime-wasm/tests/runtime.test.mjs` from the HEAD copy against it, stops
  on a failure, and records each test in `BUILD.json`.

**Why `-O3`.** All six levels (none, O2, O3, O4, Os, Oz) pass FrankenSim's runtime tests bit for bit, so
the level changes size and speed only. Measured at FrankenSim `c2470a9676`: raw 7.82 MB unoptimized,
5.86 MB at O3, 5.71 MB at Oz; after brotli 1.525, 1.479 and 1.475 MB. Step costs of the oscillator,
drum, escapement and elevator did not differ between levels beyond the noise of a loaded machine. O3
is the speed-oriented level and costs 4.7 KB of brotli over Oz, so it is the default.

## The protocol

A request is `{ op, ...fields }`, with an `id` when it goes to the Worker; the reply carries the same
`id` and is `{ ok: true, ... }` or `{ ok: false, refusal }`. A refusal is FrankenSim's own
`RuntimeRefusal` JSON, parsed (`code`, `stage`, `message`) and kept verbatim (`json`), so the page can
show the engine stopping and saying why. `fatal: true` marks an engine trap (a Rust panic) or a lost
Worker. A trap leaves the module's one instance, which every session shares, in an unknown state, so
`client.ts` drops that Worker and starts a new one on the next request: after a fatal reply every
session is gone and must be loaded again, not only the one that trapped. Several devices can be loaded
at once, each in a named `session` (default `"main"`); requests run one at a time, in order.

| op | fields | reply |
| --- | --- | --- |
| `init` | `wasm?` (URL or `WebAssembly.Module`) | `init_ms`. Optional; the first request starts the module either way |
| `load` | `session?`, `fsim` (text or bytes), `packs` (bytes, or an array of packs), `lengths?`, `seed?`, `precision?` (`f64`, `f32`, `mixed`), `rung?` | `assembly`, `inputs`, `probes` (the `SnapshotDescriptor`), `snapshot_len`, `precision`, `ms`; or the load refusal |
| `run` | `session?`, `steps`, `dt` [s], `probes?` (names, `"all"`, `"none"`), `every?`, `digest?`, `budget_ms?` | `trace` (one `Float64Array` per probe, `len` values per kept sample), `t`, `steps`, `total_steps`, `time_s`, `halted`, `ms`, `us_per_step`, `digest?`; a refusal mid-run returns the trace up to it |
| `render` | `session?`, `probe` (name or index), `dt`, `n`, `substeps?` | `samples` (`Float32Array` from `render_f32`, one runtime step per sample: audio), `written`; a halt is exact silence plus the refusal |
| `read` | `session?` | every probe's value now and its IEEE-754 bits (16 hex digits) |
| `digest` | `session?` | FNV-1a 64 over the little-endian bytes of the whole snapshot after every step of every `run` with `digest: true`, in order |
| `set_input` | `session?`, `name` or `index`, `value` | `{ ok }` or the refusal |
| `ledger` | `session?` | the kernel's window ledger (`frankensim.window_ledger.v1`: energy in, out, stored, residual) |
| `checkpoint` / `restore` | `session?`, `tag` | rewind a session to a saved state (in memory, same session only) |
| `free` | `session?` | releases the session |

`client.ts` wraps these as `engine.load(...)`, `engine.run(...)` and so on; `first.ts` exports `ask`
and `loadDevice` for the build. Typed arrays in replies are transferred, not copied.

## Device bundles

`devices.ts` writes one JSON file per device: the `.fsim` text, the packs (concatenated, base64) and
their lengths, the time plan, and provenance: FrankenSim's commit and each file's repository path,
size and SHA-256. Which packs a device takes is what the gallery README (`examples/assemblies/README.md`)
lists in its row, because header identities alone are ambiguous (two packs are `N2`, two are
`aluminum-pure-nbs-c447`). Every pack's header identity must be a `:material`, `:card` or `:fluid` the
description names, and every name must be some pack's identity, or the bundle is not written.

Bundles at `c2470a9676` (raw / brotli): drum_strike 304 / 58 KB (its N2 card is 154 KB),
pocket_watch_escapement 71 / 17 KB, elevator 58 / 13 KB, block_on_belt 46 / 12 KB, forced_oscillator,
servo_mass 38 / 8 KB, thermostat_pair 20 / 8 KB.

Of the 28 gallery devices, 24 load and run their whole gallery plan in this runtime. Four are refused
at load with `lowering-refused` (`nonmatching_thermal_pair`, `steel316_heated_bar`: finite-element
thermal bodies; `pires_fonseca_laminar_fin_cht`, `turek_hron_fsi`: lattice-Boltzmann parts): they need
constructors that `fs-runtime` registers only behind its opt-in `conduction-slices` and `cht-slices`
features, which `fs-runtime-wasm` does not enable.

## Demos: the requests

Each figure's quantities come from the runtime; the checks are against closed-form physics or
FrankenSim's own native pins. Times are uncontended estimates in headless Chrome (wasm in a Worker)
at `c2470a9676`.

- **Strike the drum** (`drum_strike`): `load` (~0.2 s: modal heads, N2 cavity, mics), then
  `run {steps: 240, dt: 1/48000, probes: ["mb", "mr"]}` (~10 ms). The sound reaches the batter-side mic at
  sample 53; time of flight predicts 52.75 (gap/(2|v|) + z/c, minus one); the two mics start with opposite
  signs. Audio: `render {probe: "mb", dt: 1/48000, n}` steps once per sample, about twice real time:
  render, then play; do not stream it from an AudioWorklet. Stick speed is the `:linear-velocity` in the
  description (an edit, then `load`); arrival moves as the gap term predicts (1 m/s: 58 against 57.5).
- **Delete one line, lose the catch** (`elevator`): two sessions, the description as written and with
  ` :stiffness 0.05N*m/rad :rest 0rad` removed from the `pin` joint. As written (23,552 steps of 2^-20 s,
  ~0.6 s) the pawl swings 0.30 rad and the platform stops at 1.8405 mm (step 21,403); without the spring
  the pawl moves 0.006 rad and the platform is still falling at 2.26 mm. Stepping by 2^-17 s (2,944
  steps; the kernel sub-steps inside each call) gives the same catch to 3e-6 mm in about an eighth of the
  time; say so on the page if it is used.
- **Same bits** (`forced_oscillator`): `load`, `run {steps: 50, dt: 0.001, probes: "all", digest: true}`,
  `read`: `mass_pos` = `3f78d8c356036c4c`, `mass_vel` = `3fcde0a297440182`, the values native Rust gives
  (pinned in `runtime.test.mjs` and fs-runtime's native test). The whole 50-step trace digests to
  `f23616c1ca0da05a` (FNV-1a 64 over the snapshot bytes) in Chrome, Node and Bun alike.
- **Edit the description**: replace a number in the `.fsim` text and `load` again (a few ms for small
  devices). A bad edit comes back as the engine's refusal JSON, e.g. `:stiffness 200N` on a prismatic
  joint: `lowering-refused`, "stiffness dimensions [1, 1, -2, 0, 0, 0] do not match prismatic joint
  dimensions [0, 1, -2, 0, 0, 0]".
- **The escapement** (`pocket_watch_escapement`): 10,000 steps of 1 ms (10 s of watch) in ~15 ms. The
  beat (3.3628 Hz, the free 3.3784 Hz less the Airy shift) and the steady amplitude (1.5797 rad) emerge;
  a 60 µm blade raises the beat ×1.316 (k ∝ t³ predicts ×1.315), and twice the mainspring torque or twice
  the pivot oil gap raises the amplitude ×1.41 (√2).
