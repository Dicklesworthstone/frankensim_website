# engine/: FrankenSim's own runtime, in the page

The page's live figures run FrankenSim itself: `crates/fs-runtime-wasm` (`WasmRuntime`), the same
browser runtime FrankenSim tests against native Rust, compiled to WebAssembly from one commit of the
FrankenSim checkout (HEAD, or `FRANKENSIM_REV`). A figure loads a gallery device (its `.fsim`
description and the cited card packs it names), sets inputs, steps the engine and reads its probes.
Nothing on the page integrates or scales a physical quantity; FrankenSim's rule 2 ("behaviour is
computed, never put in") holds for the page too.

Two builds of the crate, from the same commit:

- **The shipped module** (`dist/`, published under `/engine/`): with fs-runtime's aero slice alone, which
  the live rotor lowers through. Every live figure's first view and the brake are computed with it at
  build, and the reader's tab runs it, so "same bits as the build" compares one module with itself.
- **The build-only module** (`dist-build/`, never published): with the aero, nuclear, conduction
  and machine slices, for the gallery devices no live figure runs (`src/aeronuc.ts`: the glider, the rotor's gallery
  tile, the two fuel pins, the gears, the four-bar linkage). Its receipt is recorded in the site's `/build.json`.

| File | What it is |
| --- | --- |
| `build.sh` | Builds the runtime from one FrankenSim commit into `dist/` (or `DIST_DIR`), with the receipt `BUILD.json` |
| `protocol.js` | The requests and their replies; the one place that calls `WasmRuntime` |
| `worker.js` | The page's engine thread: a module Worker that answers `protocol.js` requests |
| `client.ts` | A typed promise client for the Worker, and the reply types |
| `first.ts` | The same requests at build time (Bun, `initSync`): `ask` on the shipped module (each live figure's first view, the brake), `buildEngine()` on the build-only one (the gallery's runs), each a WebAssembly instance of its own. `ENGINE_DIST` and `ENGINE_BUILD_DIST` point them at other `build.sh` outputs |
| `devices.ts` | Bundles each demo device's `.fsim` and packs from the commit into `dist/devices/<name>.json` |
| `dist/` | The shipped module: `fs_runtime_wasm_bg.wasm`, its `wasm-bindgen` glue (`--target web`), `Cargo.lock` used, `BUILD.json`, `devices/` |
| `dist-build/` | The build-only module: the same files, without `devices/` |

## Build

```sh
engine/build.sh                      # FRANKENSIM_DIR, FRANKENSIM_REV, FEATURES, ASUPERSYNC_DIR, TARGET_DIR, SRC_DIR, DIST_DIR, JOBS, TIME_LIMIT, WASM_OPT, NODE_OUT
# The two modules at one commit, one cargo build at a time (they can share TARGET_DIR):
FRANKENSIM_REV=<sha> NODE_OUT=<dir> engine/build.sh          # shipped: FEATURES defaults to fs-runtime/aero-slices
FRANKENSIM_REV=<sha> NODE_OUT=<dir> DIST_DIR=engine/dist-build \
  FEATURES=fs-runtime/aero-slices,fs-runtime/nuclear-slices,fs-runtime/conduction-slices,fs-runtime/machine-slices engine/build.sh
bun engine/devices.ts                # demo devices -> engine/dist/devices/
bun engine/devices.ts --all --out <dir>   # every gallery device
```

A cold build needs about 2 GB under `TARGET_DIR` (0.56 GB of it the source copy), peaks near 7 GiB of
RAM across its processes (6.6 GB in one rustc) and took 6.3 minutes at `-j 6` on a shared Mac (cargo
4.5 minutes); with cargo up to date, a run is about 2 minutes (bindgen, wasm-opt, the tests, the
receipt). Point `TARGET_DIR` off a nearly full disk.

**The commit and the features.** `FRANKENSIM_REV` picks the commit (default HEAD); build the site with the
same one, or its build stops (`src/live.ts` and `src/aeronuc.ts` check each receipt's commit against the
site's). `FEATURES` is passed to cargo as `--features`: fs-runtime-wasm turns on none of fs-runtime's opt-in
owner slices, and without them the glider and rotor (flight bodies, rotors), the fuel pin (point-reactor
fuel) and the 3-D fuel pin (point-reactor fuel on a finite-element thermal body) are refused at load.
`BUILD.json` records both (`source.requested`, `build.cargo_features`). The site's build stops unless the
shipped module carries exactly `fs-runtime/aero-slices` and the build-only one all four, each with a
passing `runtime.test.mjs` in its receipt; `src/check.ts` holds the served module to the same and to the
hash the live figures were computed with, and finds the build-only module nowhere in the output.

At `a38e829d54` (2026-12-07), from a cold `TARGET_DIR` at `-j 8` on a shared Mac (load average 110 to 150):
cargo 11.1 minutes, the whole run 13.5 minutes, FrankenSim's `runtime.test.mjs` 5 of 5. What each slice
costs (the module after `wasm-opt -O3`; raw / brotli 11):

| Build | Raw | Brotli |
| --- | --- | --- |
| `c2470a9676`, no slices (the module before) | 5.86 MB | 1.479 MB |
| `a38e829d54`, no slices | 6.28 MB | 1.581 MB |
| `a38e829d54`, aero only | 6.62 MB | 1.667 MB |
| `a38e829d54`, nuclear only | 6.52 MB | 1.639 MB |
| `a38e829d54`, conduction only | 7.29 MB | 1.840 MB |
| `a38e829d54`, those three | 7.82 MB | 1.979 MB |
| `417cd3c5e7`, aero only (`dist/`, shipped) | 7.80 MB | 1.945 MB |
| `417cd3c5e7`, all four (`dist-build/`, build only) | 9.11 MB | 2.278 MB |

From `c2470a9676` to `a38e829d54` the module a reader downloads grew 0.19 MB brotli (1.479 to 1.667 MB):
0.10 MB was FrankenSim's own growth, 0.09 MB the aero slice the live rotor needs. The nuclear (0.06 MB) and
conduction (0.26 MB) slices stay in the build-only module, as the machine slice does. From there to
`417cd3c5e7` (2026-12-21) it grew another 0.28 MB with the same slice: FrankenSim's own growth. That build
took 25 minutes for the build-only module and under 3 more for the shipped one, at `-j 2` on a Mac at load
average 140 to 180. FrankenSim's `runtime.test.mjs` passes 5 of 5 on each `a38e829d54` build tested (no
slices, aero only, those three) and 6 of 6 on both at `417cd3c5e7`. The glue (`fs_runtime_wasm.js`) is byte-identical
across them, and every live figure gives the same digests on the shipped module as on the old one.

`build.sh` never writes to either checkout. It copies the FrankenSim commit (the runtime's path-dependency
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
  FrankenSim's own `crates/fs-runtime-wasm/tests/runtime.test.mjs` from the commit's copy against it, stops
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

Bundles at `417cd3c5e7` (raw / brotli): drum_strike 312 / 59 KB (its N2 card is 154 KB),
pocket_watch_escapement 73 / 17 KB, elevator 60 / 13 KB, block_on_belt 47 / 12 KB, forced_oscillator,
servo_mass 39 / 8 KB, thermostat_pair 20 / 8 KB; the build-time devices glider_phugoid 620 / 59 KB and
rotor_spinup_bearing 634 / 63 KB (both carry the 415 KB NACA 0012 polar card), each fuel pin 188 / 38 KB,
involute_gear_pair 43 / 9 KB, planar_four_bar_linkage 62 / 16 KB.

At `417cd3c5e7`, of the 36 gallery devices, 34 load and run their whole gallery plan in the build-only module.
Two are refused at load with `lowering-refused` (`pires_fonseca_laminar_fin_cht`, `turek_hron_fsi`:
lattice-Boltzmann parts need fs-runtime's `cht-slices`, which `build.sh` does not turn on).

A device with no row in the gallery README takes the packs its own test in fs-runtime
(`crates/fs-runtime/tests/<device>.rs`) loads, when that test names the committed file; the bundle's
`pack_list` says which. The description's `:section` (an airfoil's polar) and `:nuclear-data` names are
checked against the packs' header identities as `:material`, `:card` and `:fluid` are.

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
- **Spin the rotor** (`rotor_spinup_bearing`, the shipped module's aero slice): the description with the
  drive's `(constant 1.0N*m)` rewritten to 0.5, 0.75, 1.25 or 1.5 N·m, `load` (~80 ms; its bundle is 620 KB,
  60 KB brotli, most of it the NACA 0012 polar card), then `run {steps: 600, dt: 0.005, probes: "all",
  digest: true}`: 240 to 310 ms in desktop Chrome (a Worker, on a loaded machine), no main-thread task over
  50 ms. At 1.0 N·m it spins up to 158.90 rad/s with 21.12 N of thrust, 0.48% short of where the drive meets
  Petroff's oil drag and the blades' own torque; every torque stays within the rotor test's 1% of its own
  balance, and more torque gives more spin and thrust.

## Build-time runs: the gallery's aerodynamics, nuclear, gear and linkage devices

`src/aeronuc.ts` runs six gallery devices through `first.ts`'s build-only module (`buildEngine()`), each as its
committed file is written and for its file's whole horizon, and holds what emerges to a closed form within
the band its own test in fs-runtime uses (read from that test). Numbers at `417cd3c5e7`; at `a38e829d54` the two
pins and the gears gave the same bits, the glider and the rotor the same 14 digits. Times are under Bun on a machine at load average 110 to 180.

- **The glider** (`glider_phugoid`): `run {steps: 800, dt: 0.04, probes: "all", digest: true}` (9 to 21 s).
  The speed |v| from the `vx` and `vz` probes swings with a 9.35 s period; Lanchester's π√2·V/g at the run's
  own mean speed (20.1 m/s, g from fs-scenario's `earth_lab()`) gives 9.10 s, 2.7% apart (the test allows 5%).
  Its damping ζ 0.046 is 1.34× Lanchester's (D/L)/√2, with D/L the glide's own slope (the test allows
  0.6 to 1.4×; the runtime does not probe lift and drag, so D/L is mean sink over mean forward speed).
- **The rotor** (`rotor_spinup_bearing`): 600 steps of 5 ms (0.4 s). It spins up to 158.90 rad/s; Petroff's
  bearing drag c·Ω (Sommerfeld's factor at ε = 0.5, the Shell S2 card's ρ·ν at the oil's own 317.99 K) plus
  the rotor's own aerodynamic-torque probe K·Ω² balance the 1 N·m drive at 159.67 rad/s, 0.48% apart (the
  test allows 1%). Its 21.118 N of thrust is 0.03% from actuator-disk momentum 2ρπR²v_i², with its own
  induced-velocity probe and earth-lab-air's ideal dry-air and vapour mixture (1.1994 kg/m³).
- **The fuel pin** (`fuel_pin_reactivity_step`): 2,600 steps of 50 ms, one per request with the ledger read
  after each (5 s). The `pin.reactor` node's `dissipated_j` is the heat it hands the fuel; less the card's 23
  decay-heat groups (exact per step), it gives the fission rate back. The +0.2β step makes it jump ×1.2568,
  0.71% from β/(β − ρ) (the test allows 1%); the scram leaves 8.54% of it over the next step, 0.01% from the
  prompt drop with the delayed groups' decay and the prompt neutrons' own 0.25 ms fall (the test allows 3%).
  The fuel peaks at 629.66 K, short of the 668.38 K its feedback-set equilibrium would reach, within the
  slowest coupled mode's bound; it ends at 574.147 K, 0.006 K from T_c + P·R''/A.
- **The 3-D fuel pin** (`fuel_pin_fe_centreline`): 80 steps of 0.25 s, stepwise (3 to 6 s). The runtime probes
  the pin's volume-mean temperature, not its centreline. The heat leaving through its surface (the ledger's
  `sink_heat_j`) sets the surface temperature across R''/A and q′; Kirchhoff's transform with the UO₂ card's
  k(T) puts the mean 86.46 K above the surface, the run 86.22 K (0.27%; the test's band is 25%).
- **The gears** (`involute_gear_pair`): 500 steps of 2 µs. (z₂/z₁)·I₁ω₁ − I₂ω₂ holds its start value to
  1.6×10⁻¹⁵ (I₂/I₁ from the lowering's gear inertia, the same steel), while the teeth ring; the wheel turns
  −0.534× the pinion, inside the test's ±0.05 of −z₁/z₂.
- **The four-bar linkage** (`planar_four_bar_linkage`): 100 steps of 2 ms. The crank turns 2.166 rad and carries
  the rocker 0.7135 rad; closing the loop of the four link lengths gives 0.7139 rad, and the compliant coupler's
  twist allows 0.0088 rad of difference. Energy balances to 2.8×10⁻¹³ of the launch energy (the test allows 10⁻¹¹).
