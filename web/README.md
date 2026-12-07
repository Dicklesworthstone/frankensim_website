# frankensim.org

The website for FrankenSim: one home page in chapters (the machines, the projects that build on FrankenSim and its own applications, how a device is described, what it computes, how it compares with published experiments, its instruments graded against recordings, the same bits in the browser, the evidence behind every answer, and the repository itself), the docs at `/docs/`, the live sub-sites linked from them, and the addresses the old site served. It is a static build, served by a Cloudflare Worker. The old Next.js app at the repository root is separate and untouched.

## Build and preview

Run these in `web/` with Bun.

```sh
bun install --frozen-lockfile
bun run build      # src/build.ts writes out/ and Pagefind's index, then src/check.ts checks it
bun run serve      # out/ through worker.js at http://localhost:4410 (PORT, OUT_DIR)
```

`FRANKENSIM_DIR` names the FrankenSim checkout to read (default `~/projects/frankensim`). The build only reads it.

`src/check.ts` requires one `h1` per page, unique ids, every internal link and anchor resolving (the docs included), the share tags, every address the old site served, no file written under a sub-site's path, the docs indexed for search and nothing else, the home page under its size budget, and every redirect in `worker.js` answering as listed below. It runs the Worker's own `fetch` against the built folder, through the same stand-in for Workers static assets that `src/serve.ts` uses.

The build never removes files. It overwrites what it writes and reports what an earlier build left in `out/`; start from an empty folder before a deploy.

## Where the numbers come from

Nothing on the page is typed in by hand. `src/data.ts` reads every number from the FrankenSim checkout when the site is built, from the commit at HEAD (`git show HEAD:path`, `git ls-files`, `git grep … HEAD`), so uncommitted work in the checkout never reaches the page. The footer names the commit. Each reader checks the shape of what it reads and stops the build if a file has changed in a way the page cannot follow.

| Source in the FrankenSim repository | What it gives the page |
| --- | --- |
| `README.md` (generated facts block), `doc-facts-inventory.json` | Crates, contracts, integration-test files, the layer inventory |
| `crates/*/Cargo.toml`, the root `Cargo.toml` | Each crate's layer, description and run-time dependencies; which crates the root workspace holds; the crate atlas and the dependency counts |
| `AGENTS.md`, `xtask/src/main.rs` | The layers' names and roles, the Franken family, the layer rule (mirrored and checked on every edge), the contract sections, what `check-layers` and `check-deps` do |
| `git grep '#[test]'`, `git grep 'impl … Component for'` | Test functions, in all and per crate; plug-in physics part types and the crates they live in |
| `data/matdb/seed-v1/*/manifest.tsv`, `*.fsmcdpk`, `*.fsintpk`, `*.fsmatpk` | Cited material data sheets and packed cards |
| `crates/fs-cli/src/lib.rs`, `assembly_run.rs` | CLI verbs, the usage the commands are checked against, the six stage names, the error budget's term count |
| `crates/fs-evidence/src/uncertainty.rs`, `color.rs` | The eight budget terms and the three kinds of answer, in fs-evidence's own words |
| `crates/fs-ports/src/component.rs`, `schema-policy.json` | The Component contract version, the `.fsim` schema version |
| `examples/assemblies/*.fsim` | The 28 gallery devices, their physics, cited materials and line counts; the descriptions shown in full; the header clauses every file writes |
| `examples/assemblies/summary-receipt.json`, `scripts/e2e/assemblies.sh` | Gallery results, emergent numbers, energy residuals; the refusal drills and the words each must stop with; the NIST board's pass, fail and held verdicts |
| `examples/assemblies/README.md`, commit `12c894febc` (read with `git show -s`) | Results for gallery devices the receipt does not cover yet |
| `docs/ASSEMBLY_REFERENCE.md`, `WRITING_A_COMPONENT.md`, `EMERGENCE_CHECKLIST.md` | The parts catalogue's slots; the three docs pages rendered from them |
| `docs/MATURITY_LEVELS.md`, `capability-maturity.json` | The levels and their bars; capabilities, their levels, crates, evidence and notes; the first Validated promotion |
| `data/vv-corpus/level-c/receipts-v1.jsonl` | The three comparisons with published experiments |
| `data/instruments/grade-ledger.jsonl` | Every graded note: the grade matrix, held out against tuned, the best families |
| `golden-couplings.json`, `trust-root-determinism-matrix.jsonl`, `crates/fs-runtime-wasm/tests/runtime.test.mjs` | Frozen goldens and their pins, determinism cells, the bits the WebAssembly runtime is held to |
| `.beads/issues.jsonl`, `git log`, `git rev-list` | Issues and closed issues (in all and per week), commits per week since the first |
| `apps/*/README.md`, `apps/*/index.html`, the apps' engine manifests | Each machine card's numbers and its FrankenSim crate count |

Chapter 02 ("In the real world") also reads FrankenSim's own `data/kitchens/grades/*/receipt.jsonl` (the kitchen lab-test grades) and the projects that build on FrankenSim. `src/world.ts` reads those from `FRANKEN_PROJECTS` (default `~/projects`): one checkout per GitHub repository (the one named after it; clones, worktrees and a frozen repository that says where it continues are skipped), each at its commit at HEAD, only read. A project links FrankenSim's crates (an `fs-*` dependency in a Cargo.toml, from a FrankenSim path, its git URL or a vendored copy whose UPSTREAM.md names FrankenSim), copies audited files (rows of `registries/lifts.toml` that cite a FrankenSim file and its hash), or pins a commit (rows of `franken-stack.lock`); `pins/frankensim.json` marks one that runs FrankenSim's pinned binary. Only repositories on the `PUBLIC` list in `src/world.ts` (public on GitHub) are counted, drawn or named; private projects stay off the site. The featured cards read FrankenRobotics' `tests/fixtures/oracle/fsim/g1_fd_digest.toml` and `crates/frob-core/src/evidence.rs`, FrankenMining's `docs/delivery/GATE-DET-01.md`, `KILL-PUSH-PDLP.md` and its winding fixtures, and JazzChords.org's `physical/parameter-packs/piano-v2-soundboard.json`, its generator's Cargo.toml, `dsp/concert-grand/src/piano_v2.rs` and the pack's hash test; the two pictures are those sites' own `web/media/lineup.webp`, copied with their SHA-256. The scan is cached in `.cache/world-scan.json` by each repository's HEAD.

Results the receipt does not record are labelled on their tile by origin (README, commit), and the figure's "How we measured" names the file or commit. Each capability's plain-words scope is written in `src/boundaries.ts` against a fingerprint of the registry's note; when the note changes, the build stops until the scope is read again.

## The machines and the listening pairs

`media/posters/` holds one picture per live sub-site, each cut from that app's own image. `bun run posters` (`src/posters.ts`) makes them and records in `media/posters/posters.json` where each came from, its SHA-256 and the crop. It needs network access, Chrome, ImageMagick and `cwebp`; the build only copies its output. `bun src/icons.ts` draws `static/favicon.ico` and `static/apple-touch-icon.png` from `static/icon.svg`.

`media/clips/` holds chapter 05's listening pairs: for three notes never used for tuning, FrankenSim's offline render, the real recording it is graded against, and the /instrument-tests/ app's spectrogram of each. `bun run clips` (`src/clips.ts`) copies them from that app's built data in the FrankenSim checkout (`apps/instrument-explorer/dist-cf/instrument-tests/data`; the checkout does not commit audio), after checking that each render is the one the committed grade ledger graded, and records each file's source path and SHA-256 in `media/clips/clips.json`. The build checks every file against that record and only copies.

## Layout

| Path | Holds |
| --- | --- |
| `src/home.ts`, `src/chapters/` | The hero (five differences, each with its number and chapter), then one file per chapter (`machines`, `world` … `instruments`, `bits`, `evidence`, `rust`); `frame.ts` holds the close and its verified commands |
| `src/world.ts` | Chapter 02's numbers: the scan of the projects that build on FrankenSim, the three featured projects' results and pictures, FrankenSim's own applications |
| `src/figures/` | Scripts for the figures that respond to the reader, mounted when they come near (`src/client/home.ts`); `_grid.ts` and `_tabs.ts` are shared by several |
| `src/styles/` | One stylesheet per chapter, appended to `static/home.css` at build time |
| `src/docs.ts`, `static/docs.css`, `static/docs.js` | The docs pages, the docs index and `/search/`; the reader's styles; search (Pagefind), copy buttons and the contents rail |
| `src/boundaries.ts` | Each capability's name and scope in plain words |
| `src/fsim.ts` | The `.fsim` highlighter |
| `src/assets.ts` | The posters' and the listening pairs' content-hashed addresses |
| `static/` | The shared stylesheet and script, the icons |
| `media/legacy/` | The old site's share images and icon, fetched once, served at their old addresses |

The issue viewer (`/beads/`) and the fs-wasm engine (`/fs-wasm/`) are copied from the repository's `public/` folder.

## The live figures

Four figures run FrankenSim itself in the reader's tab: editing the watch escapement (03 Describe, `#edit`), the elevator with one clause deleted (04 Computed, `#catch`), striking the drum (`#drum`), and the native-against-WebAssembly bits (07 Same bits, `#parity`). The engine is FrankenSim's own browser runtime, `crates/fs-runtime-wasm`, built from the checkout's HEAD into `engine/dist/` by `engine/build.sh` (see `engine/README.md`; the build does not run it, and it reuses `engine/dist/` as long as its `BUILD.json` names the module it holds).

| Path | Holds |
| --- | --- |
| `src/live.ts` | Each live figure's first view, computed when the site is built by the same module under Bun (`engine/first.ts`): the runs, their digests, refusals and the closed-form checks, cached in `.cache/live-<key>.json` by the module's hash, the device bundles and its own source. It also publishes the engine under `/engine/` |
| `src/liveparts.ts` | Markup the live figures share: the strip comparing the build's digest with the tab's, the description excerpts |
| `src/figures/_engine.ts`, `_plot.ts` | The page's one engine Worker and per-device bundle fetches; reading and drawing a run, shared with the build so both draw the same thing |
| `src/figures/escapement.ts`, `catch.ts`, `drum.ts`, `parity.ts` | The four figures' scripts |
| `src/styles/live.css` | Their styles |

The build stops if a run strays from what the page says about it: the watch's knobs must keep to their scaling laws at both ends of their ranges, the bad edits must be refused, the elevator must catch as written and fall without its leaf spring, every drum choice must hear the strike within a sample of its time of flight, and the oscillator and the drum must give `runtime.test.mjs`'s pinned bits.

Published under `/engine/`: `fs_runtime_wasm_bg.<hash>.wasm` (5.86 MB, about 1.48 MB with the brotli Cloudflare applies), `worker.<hash>.js` (`engine/worker.js` bundled with its glue and `protocol.js`), `devices/<name>.<hash>.json` (each device's description and card packs from `engine/devices.ts`) and `BUILD.json`, the engine's receipt. `worker.js` keeps the hashed names a year. Nothing engine-related loads before the page's first paint: `src/client/home.ts` starts the Worker when a live figure comes within 1.5 screens, or when the browser is idle after load, and the module is fetched and compiled inside the Worker. Each figure's first view is the build's; when it is first seen, the tab runs the same request and shows its time and whether its digest (FNV-1a 64 over every step's probe snapshot) is the build's.

## Serving

`wrangler.jsonc` puts the Worker `frankensim-site` on the zone route `frankensim.org/*`. Each sub-site is its own Worker on more specific routes (`frankensim.org/<path>` and `frankensim.org/<path>/*`), which Cloudflare prefers, so they keep working; this Worker never serves or redirects anything inside them. `worker.js` runs before the assets:

| Request | Answer |
| --- | --- |
| `/architecture`, `/kernel` | 301 to `/#rust` |
| `/epistemics` | 301 to `/#evidence` |
| `/flagships`, `/e2e`, `/lab` | 301 to `/#machines` |
| `/roadmap` | 301 to `/beads/` |
| `/getting-started` | 301 to `/docs/getting-started/` |
| `/glossary` | 301 to `/docs/glossary/` |
| `/kitchen`, `/kitchen-tests` | 302 to `/kitchen-lab/` |
| `/chronometer?…` and the six other sub-site paths with a query | 301 to `/<path>/?…` |
| `/beads`, `/beads/issues`, `/beads/insights` | the issue viewer's page |
| `/opengraph-image`, `/twitter-image`, `/icon`, `/beads/graph/*-image` | served as `image/png` |
| `*.wasm` | served as `application/wasm` |

Files under `/assets/` carry a content hash and are cached for a year; fonts for a week; a 404 is never cached. Deploying is a separate, deliberate step (`bunx wrangler deploy` after a clean build).
