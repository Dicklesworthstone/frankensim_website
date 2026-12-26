# frankensim.org

The website for FrankenSim, one simulator for all of physics: one home page that opens on the domain wheel and then tells the project in nine chapters, breadth and architecture first and the evidence after (every physics in one system; what the domains share; the one contract that couples them; how a device is described, live; the behaviour that emerges in the gallery's devices; the checks against published experiments and real recordings; the same bits in the browser and the audit behind every answer; the machines and projects built on it; the one Rust repository), the docs at `/docs/`, the live sub-sites linked from them, and the addresses the old site served. It is a static build, served by a Cloudflare Worker. The old Next.js app at the repository root is separate and untouched.

## Build and preview

Run these in `web/` with Bun.

```sh
bun install --frozen-lockfile
bun run build      # src/build.ts writes out/ and Pagefind's index, then src/check.ts checks it
bun run serve      # out/ through worker.js at http://localhost:4410 (PORT, OUT_DIR)
bun run stills     # photographs the share cards whose drawing changed (--all for every one); then build again
```

## Share cards and chapter addresses

Every page has two share cards in `media/share/`: `<id>.jpg` at 1200 × 630 for Open Graph and `<id>-wide.jpg` at 1200 × 600 for X/Twitter, JPEG at quality 89 and under 150 KB. `src/cards.ts` draws each one as HTML and SVG from the same data the page reads: the home page's domain wheel (the hero's own drawing) and five numbers, then one card per chapter (the domain tiles, the brake's one part and one card read by three physics, the seven power kinds, the watch's description and its beat, the coupling matrix, the fin experiment, the bits native Rust and WebAssembly agree on, the projects built on FrankenSim, the crate atlas), and one per docs page. Headlines, numbers and sub-lines are the page's own words: the chapters' titles, theses and opener tiles, read from the chapter objects. `bun run stills` (`src/stills.ts`) photographs them in Chrome at twice the size, with the build's own fonts (it serves `OUT_DIR` itself, or uses a preview at `STILLS_BASE`), halves them with ImageMagick, and writes `media/share/manifest.json`, the drawing each photograph was taken of (a photograph it reports a problem with is not recorded, so the card stays stale until a clean one replaces it); `--contact=<dir>` also writes contact sheets at 1200 and at 600 wide. It also draws the old site's three addresses as the PNGs they always were (the home cards and the mark at 32 px). The build copies the cards and links each page to its own two with a `?v=` content hash and an alt text that says what the card shows; `src/check.ts` warns when a card's drawing has changed since it was photographed. A fresh checkout builds once for the fonts, runs `bun run stills`, and builds again.

Each chapter has an address of its own to share, `/physics/`, `/shared/`, `/kernel/`, `/describe/`, `/computed/`, `/validated/`, `/bits/`, `/world/` and `/rust/` (`/kernel` without the slash answers the same, from `worker.js`). Each is the home page itself with the chapter's title, description and cards in its head, so a link preview shows the chapter whether or not the previewer runs scripts or follows refreshes. Its canonical address is the home page's. For a reader, the first script in its head turns the address into `/#<id>` in the same history entry (so Back never lands on it), and the last line of its body asks for that fragment, so the browser lands on the chapter exactly as for a link to `/#<id>`. Each chapter's opener has a Share link to its address: a click opens the system's share sheet, or copies the address.

`FRANKENSIM_DIR` names the FrankenSim checkout to read (default `~/projects/frankensim`). The build only reads it. It reads one commit throughout: HEAD as it starts, resolved once, or `FRANKENSIM_REV` when set (any name git resolves to one commit; the build stops on one it cannot), so a FrankenSim commit that lands mid-build cannot mix two commits into one page. `build.json` records that commit, and `src/check.ts` and `src/stills.ts` read FrankenSim at it, whatever HEAD is by then, so `bun run build` holds when FrankenSim commits land between the build and the check. Each refuses a `FRANKENSIM_REV` that names another commit than its build's.

`src/check.ts` requires one `h1` per page, unique ids, every internal link and anchor resolving (the docs included), every link into the FrankenSim repository naming a file or folder committed at HEAD (and a line it has, for a `#L…` link), every address the home page has ever given a part of itself (an id may move to another chapter, never disappear), the share tags on every page and chapter address (`og:title`, `og:description`, `og:url`, `og:image` absolute with its own content hash, its type, width, height and alt text, `twitter:card` as `summary_large_image`, `twitter:image` pointing at the 1200 × 600 twin, and its alt text, each image in `out/`, of its declared size and under 150 KB), each chapter's address (in the home page's order, clear of every sub-site's path, landing on its chapter, answered with and without its slash), every address the old site served, nothing written, served or redirected under a sub-site's path, the docs indexed for search and nothing else, the home page under its size budget, no `NaN`, `undefined`, `Infinity` or `[object …]` printed on the home page or in the figures' data, every redirect, content type and cache lifetime in `worker.js` answering as listed below (`HEAD` included), and no file it wrote naming a private project or the Wright Flyer, or carrying a path on this machine. It runs the Worker's own `fetch` against the built folder, through the same stand-in for Workers static assets that `src/serve.ts` uses. It warns, without stopping, when FrankenSim's HEAD is not on the branch it tracks (as last fetched): GitHub then has neither the commit the footer links to nor the files added since, so push FrankenSim, or build from a pushed commit, before a deploy.

The build never removes files. It overwrites what it writes and reports what an earlier build left in `out/`; start from an empty folder before a deploy.

## Where the numbers come from

Nothing on the page is typed in by hand. `src/data.ts` reads every number from the FrankenSim checkout when the site is built, from one commit (HEAD as the build starts, or `FRANKENSIM_REV`; called HEAD below) through git (`git show <commit>:path`, `git diff-tree` of it against the empty tree, `git grep … <commit>`), so uncommitted work in the checkout, staged or not, never reaches the page. The footer names the commit. Each reader checks the shape of what it reads and stops the build if a file has changed in a way the page cannot follow.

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
| `examples/assemblies/*.fsim` | The gallery devices, their physics, cited materials and line counts; the descriptions shown in full; the header clauses every file writes |
| `examples/assemblies/summary-receipt.json`, `scripts/e2e/assemblies.sh` | Gallery results, emergent numbers, energy residuals; the refusal drills and the words each must stop with; the NIST board's pass, fail and held verdicts |
| `examples/assemblies/README.md`, commit `12c894febc` (read with `git show -s`) | Results for gallery devices the receipt does not cover yet |
| `crates/fs-system/tests/articulated_tree_lowering.rs`, `crates/fs-fsim/src/codec.rs` | Results for the two gallery devices whose tests build them in Rust (the seven-joint arm, the double pendulum), each checked against its file; fs-fsim's test that admits each file |
| `glider_phugoid.fsim`, `rotor_spinup_bearing.fsim`, `fuel_pin_reactivity_step.fsim`, `fuel_pin_fe_centreline.fsim`, `involute_gear_pair.fsim`, `planar_four_bar_linkage.fsim`, run by `src/aeronuc.ts` at build; each device's own test in `crates/fs-runtime/tests/`; the cards' source tables in `data/matdb/seed-v1/`; `crates/fs-material/src/gas.rs`, `crates/fs-scenario/src/scenario.rs` and `assembly/draft.rs`, `crates/fs-system/src/lowering.rs` | The aerodynamics, nuclear, gear and linkage devices' results, run from their committed files by the build-only engine module (the page's own runtime with fs-runtime's aero, nuclear, conduction and machine slices, `engine/dist-build/`): the glider's phugoid period against Lanchester's π√2·V/g, the rotor's spin against its drive balanced by Petroff's oil drag and its blades' torque and its thrust against actuator-disk momentum, the fuel pin's peak and final temperatures, its prompt jump against β/(β − ρ) and its fission rate after the scram (its heat, less the card's decay-heat groups) against the prompt drop, the 3-D pin's mean rise above its surface against q′/(8πk) with the card's k(T), the gears' momentum in their tooth ratio, the four-bar's rocker swing against its closed loop; each with its energy residual and digest. The bands are each device's own test's, read from it; constants (g, the air's state, the gas constant, Buck's fit, the gear inertia) come from FrankenSim's source; a run the engine refuses or a result outside its band stops the build. Cached in `.cache/aeronuc-<key>.json` |
| `docs/ASSEMBLY_REFERENCE.md`, `WRITING_A_COMPONENT.md`, `EMERGENCE_CHECKLIST.md` | The parts catalogue's slots; the three docs pages rendered from them |
| `docs/MATURITY_LEVELS.md`, `capability-maturity.json` | The levels and their bars; capabilities, their levels, crates, evidence and notes; the first Validated promotion |
| `data/vv-corpus/level-c/receipts-v1.jsonl` | The three comparisons with published experiments |
| `data/instruments/grade-ledger.jsonl` | Every graded note: the grade matrix, the best families |
| `data/instruments/page-grades.jsonl` | Single notes graded from the live instrument pages: `/docs/instrument-grades/` and the line on each instrument card |
| `data/instruments/held-out-notes.json` | What is recorded of the notes the ledger names held out |
| `golden-couplings.json`, `trust-root-determinism-matrix.jsonl`, `crates/fs-runtime-wasm/tests/runtime.test.mjs` | Frozen goldens and their pins, determinism cells, the bits the WebAssembly runtime is held to |
| `.beads/issues.jsonl`, `git log`, `git rev-list` | Issues and closed issues (in all and per week), commits per week since the first |
| `apps/*/README.md`, `apps/*/index.html`, the apps' engine manifests | Each machine card's numbers and its FrankenSim crate count |

`src/physics.ts` holds the breadth and the architecture (the hero and chapters 01 to 05), with the counting rules of the architecture study ported from its scripts and run at HEAD:

| Source in the FrankenSim repository | What it gives the page |
| --- | --- |
| `git grep 'impl … Component for'` in `crates/*/src` (not test files), at HEAD and at each ratchet commit | Every Component, its crate and type; per domain, through two judgment tables in `src/physics.ts` (a type's domain, a crate's domain); the build stops on a type they do not place |
| The domain table's crates (`crates/*/Cargo.toml`) and each domain's cited source line | The eleven domains, their crates and layers, and each card's method and fact, whose words the build finds in the file it names |
| `examples/assemblies/*.fsim` (the gallery's rule: `:physics`, controllers, microphones, contact interfaces, shells other than a lifting surface's planform, and modal parts) | Each device's domains, the coupled pairs, the wheel's chords, the coupling matrix |
| `data/matdb/seed-v1/*/manifest.tsv`, the Nickel 200 card's `properties.tsv` | Cards, interface cards, properties; the brake's density, specific heat and resistivity curve |
| `crates/fs-system/src/lowering/owners/eddy_brake.rs`, `docs/ASSEMBLY_REFERENCE.md` (generated registry tables) | The lines that derive the brake's mass, heat capacity and braking factor; which Components each clause lowers to |
| `eddy_current_brake.fsim`, run by `engine/first.ts` at build | The brake's speed and temperature as written and started hotter, its dissipated heat, residual and digest |
| `crates/fs-ports/src/lib.rs`, `component.rs`, `crates/fs-qty/src/lib.rs` | The power kinds with their effort and flow dimensions (checked to multiply to watts), the four carriers |
| `crates/fs-system/src/system.rs`, `system/plan.rs`, `ledger.rs`, `lowering/registry.rs`, `fs-cli`'s stages | The connections, the step, the tear strategies, the ledger, the oracle gate: each name checked at HEAD with its line |
| `enumeration-ratchet.json` at every commit that changed it (`git log`), `AGENTS.md`, `data/validation/migration_ledger.jsonl` | The pairing ratchet beside the physics Components over the same commits (chapter 01's rule, without the browser demos' own, so the line ends on the hero's number); the rule it enforces |
| Every crate's run-time dependencies | How many crates use each shared crate, and which domains' crates use it directly |

Data a figure needs only once a reader points at it (each readout's other rows) is kept out of the page, in one content-hashed file, `/assets/figdata.<hash>.json`, named in the page's `fs-figdata` meta tag and fetched once.

Chapter 08 ("Built on it") also reads FrankenSim's own `data/kitchens/grades/*/receipt.jsonl` (the kitchen lab-test grades) and the projects that build on FrankenSim. `src/world.ts` reads those from `FRANKEN_PROJECTS` (default `~/projects`): one checkout per GitHub repository (the one named after it; clones, worktrees and a frozen repository that says where it continues are skipped), each at its commit at HEAD, only read. A project links FrankenSim's crates (an `fs-*` dependency in a Cargo.toml, from a FrankenSim path, its git URL or a vendored copy whose UPSTREAM.md names FrankenSim), copies audited files (rows of `registries/lifts.toml` that cite a FrankenSim file and its hash), or pins a commit (rows of `franken-stack.lock`); `pins/frankensim.json` marks one that runs FrankenSim's pinned binary. Only repositories on the `PUBLIC` list in `src/world.ts` (public on GitHub) are counted, drawn or named; private projects stay off the site. The featured cards read FrankenRobotics' `tests/fixtures/oracle/fsim/g1_fd_digest.toml` and `crates/frob-core/src/evidence.rs`, FrankenMining's `docs/delivery/GATE-DET-01.md`, `KILL-PUSH-PDLP.md` and its winding fixtures, and JazzChords.org's `physical/parameter-packs/piano-v2-soundboard.json`, its generator's Cargo.toml, `dsp/concert-grand/src/piano_v2.rs` and the pack's hash test; the two pictures are those sites' own `web/media/lineup.webp`, copied with their SHA-256. The scan is cached in `.cache/world-scan.json` by each repository's HEAD and a fingerprint of the scan's own code.

Results the receipt does not record are labelled on their tile by origin (README, commit), and the figure's "How we measured" names the file or commit. Each capability's plain-words scope is written in `src/boundaries.ts` against a fingerprint of the registry's note; when the note changes, the build stops until the scope is read again.

## The machines, the instruments and the listening pairs

`src/studios.ts` lists the instrument studios, each a site of its own at `frankensim.org/<id>/`. Chapter 08's cards (`#studios`), the footer, the sitemap and `worker.js` all read that list. To add an instrument once its page is public: add its row there, run `bun src/posters.ts <id>`, and write the new count in `src/chapters/studios.ts`, whose title spells it (the build stops when the two disagree).

`media/posters/` holds one picture per live sub-site, each cut from that app's own image, and one per instrument: its page's share card, whole, with that page's own alt text. `bun run posters` (`src/posters.ts`) makes them and records in `media/posters/posters.json` where each came from, its SHA-256 and the crop. It needs network access, Chrome, ImageMagick and `cwebp`; the build only copies its output. `bun src/icons.ts` draws `static/favicon.ico` and `static/apple-touch-icon.png` from `static/icon.svg`.

`media/clips/` holds chapter 06's listening pairs: for three graded notes, FrankenSim's offline render, the real recording it is graded against, and the /instrument-tests/ app's spectrogram of each. `bun run clips` (`src/clips.ts`) copies them from that app's built data in the FrankenSim checkout (`apps/instrument-explorer/dist-cf/instrument-tests/data`; the checkout does not commit audio), after checking that each render is the one the committed grade ledger graded, and records each file's source path and SHA-256 in `media/clips/clips.json`. The build checks every file against that record and only copies.

## Layout

| Path | Holds |
| --- | --- |
| `src/home.ts`, `src/hero.ts` | The chapter order; the hero: the thesis, the domain wheel, five numbers and the usual way beside FrankenSim's |
| `src/physics.ts` | The breadth and the architecture: Components and domains, the gallery's domains and pairs, the substrate, the contract, the ratchet, the brake and its runs, the registry |
| `src/chapters/` | One file per chapter: `physics` (01), `shared` (02), `kernel` (03), `describe` (04), `computed` (05), `validated` (06, with `instruments`), `bits` (07, with `evidence`), `world` (08, with `machines` and `studios`), `rust` (09); `frame.ts` holds the close and its verified commands |
| `src/world.ts` | Chapter 08's numbers: the scan of the projects that build on FrankenSim, the three featured projects' results and pictures, FrankenSim's own applications |
| `src/studios.ts` | The instrument studios: address, piece, what the page shows, where to play |
| `src/figures/` | Scripts for the figures that respond to the reader, mounted when they come near (`src/client/home.ts`); `_grid.ts` and `_tabs.ts` are shared by several |
| `src/styles/` | One stylesheet per chapter, appended to `static/home.css` at build time |
| `src/docs.ts`, `static/docs.css`, `static/docs.js` | The docs pages, the docs index and `/search/`; the reader's styles; search (Pagefind), copy buttons and the contents rail |
| `src/boundaries.ts` | Each capability's name and scope in plain words |
| `src/fsim.ts` | The `.fsim` highlighter |
| `src/assets.ts` | The posters' and the listening pairs' content-hashed addresses |
| `static/` | The shared stylesheet and script, the icons |
| `src/fonts.ts` | Two small symbol cuts of Inter and JetBrains Mono (an arrow, ≤, √, ✓, superscript digits and minus, ₑ, ṁ: the signs fontsource's latin and Greek files leave out), cut by HarfBuzz when the site is built and checked against the `@font-face` rules in `static/site.css`, each keeping its source's copyright and Open Font License records (the licences are served beside the fonts); `src/layout.ts` preloads each on the pages that print one of its signs, so it is in hand by the first layout |
| `src/cards.ts`, `src/stills.ts` | The share cards' drawings, and the script that photographs them |
| `media/share/` | The share cards, the old addresses' PNGs (`opengraph-image.png`, `twitter-image.png`, `icon.png`) and `manifest.json` |
| `media/legacy/` | The old site's share images and icon, fetched once: the issue graph's cards, and the fallback before the first photographs |

The issue viewer (`/beads/`) and the fs-wasm engine (`/fs-wasm/`) are copied from the repository's `public/` folder.

## The live figures

Five figures run FrankenSim itself in the reader's tab: editing the watch escapement (04 Describe it, `#edit`), the elevator with one clause deleted (05 Behaviour emerges, `#catch`), striking the drum (`#drum`), spinning the rotor at another drive torque (`#rotor`), and the native-against-WebAssembly bits (07 Same bits, `#parity`). The eddy-current brake (02 Shared by design, `#brake`) is run by the same module when the page is built. The engine is FrankenSim's own browser runtime, `crates/fs-runtime-wasm`, built from one FrankenSim commit (HEAD, or `FRANKENSIM_REV`) by `engine/build.sh` twice: the shipped module (`engine/dist/`, published under `/engine/`), with fs-runtime's aero slice alone, which the live rotor needs; and a build-only module (`engine/dist-build/`, never published), with the aero, nuclear and conduction slices, which runs the gallery's glider, rotor, two fuel pins and gears at build (`src/aeronuc.ts`). See `engine/README.md`; the site's build does not run `build.sh`, and reuses both folders as long as their `BUILD.json` names the module each holds. The build stops unless both are the site's own commit (build all with the same `FRANKENSIM_REV`), the shipped module carries the aero slice alone and the build-only one all three; `build.json` records both modules, and `src/check.ts` holds the served module to its record.

| Path | Holds |
| --- | --- |
| `src/live.ts` | Each live figure's first view, computed when the site is built by the same module under Bun (`engine/first.ts`): the runs, their digests, refusals and the closed-form checks, cached in `.cache/live-<key>.json` by the module's hash, the device bundles, the code that asks (its own source, `_plot.ts`, `engine/first.ts`, `protocol.js`, the module's glue) and what the runs are checked against (`runtime.test.mjs`, the receipt). It also publishes the engine under `/engine/` |
| `src/liveparts.ts` | Markup the live figures share: the strip comparing the build's digest with the tab's, the description excerpts |
| `src/aeronuc.ts` | The glider, rotor, fuel pins and gears, run at build by the build-only module: probes and the window ledger (node by node, after every step for the pins), each result held to its closed form within its own test's band, cached in `.cache/aeronuc-<key>.json` by the module, the device bundles, the code that asks and every source the closed forms read |
| `src/figures/_engine.ts`, `_plot.ts` | The page's one engine Worker and per-device bundle fetches; reading and drawing a run, shared with the build so both draw the same thing |
| `src/figures/escapement.ts`, `catch.ts`, `drum.ts`, `rotor.ts`, `parity.ts` | The five figures' scripts (`_rotor.ts`: the rotor's reading and drawing, shared with the build) |
| `src/styles/live.css`, `rotor.css` | Their styles |

The build stops if a run strays from what the page says about it: the watch's knobs must keep to their scaling laws at both ends of their ranges, the bad edits must be refused, the elevator must catch as written and fall without its leaf spring, every drum choice must hear the strike within a sample of its time of flight, the oscillator and the drum must give `runtime.test.mjs`'s pinned bits, and every rotor torque must end within its test's 1% of where its drive meets Petroff's oil drag and its blades' torque, spinning faster with more thrust as the torque grows.

Published under `/engine/`: `fs_runtime_wasm_bg.<hash>.wasm`, the shipped module (6.62 MB, about 1.67 MB with the brotli Cloudflare applies; the build-only one, 7.82 MB and 1.98 MB, is not published), `worker.<hash>.js` (`engine/worker.js` bundled with its glue and `protocol.js`), `devices/<name>.<hash>.json` (each device's description and card packs from `engine/devices.ts`) and `BUILD.json`, the engine's receipt. `worker.js` keeps the hashed names a year. Nothing engine-related loads before the page's first paint: `src/client/home.ts` starts the Worker when a live figure comes within 1.5 screens, or when the browser is idle after load, and the module is fetched and compiled inside the Worker. Each figure's first view is the build's; when it is first seen, the tab runs the same request and shows its time and whether its digest (FNV-1a 64 over every step's probe snapshot) is the build's.

## Robot muscles

The [electric muscle study](https://frankensim.org/robot-muscles/) uses the main site’s header styles, fonts and icon. Build it independently with `bun run build:muscles`. It writes only `out-robot-muscles/robot-muscles/`. Its Worker uses `wrangler.robot-muscles.jsonc`. The wildcard includes shared links with a query on the bare address. Assets are served first and other paths with the same prefix go back to `frankensim-site`. To preview the deployment without publishing, run `bunx --no-install wrangler deploy --config wrangler.robot-muscles.jsonc --dry-run`.

The build uses the site's shipped `engine/dist` module and receipt. It expects the sibling `frankensim` and `franken_robotics` projects, with the Robotics web dependencies installed. Set `FRANKENSIM_DIR` and `FRANKEN_ROBOTICS_DIR` to use other locations. Run `bun run test` for the TypeScript check. The standalone build also packages `lab.tar.gz` with the engine, inputs, article, fonts and research graph. Extract it and run `bun serve.ts` in the extracted folder to use the lab offline.

| Experiment | What runs | Where the inputs live under `media/robot-muscles/` |
| --- | --- | --- |
| Finger, elbow and 25-case sweeps | The browser Worker runs FrankenSim in WebAssembly. The build compares all ten assemblies with the native reference peaks. | `rigs/*.fsim`, `rigs/wire.fsmcdpk` and `rigs/peaks.json` |
| Design lab | `sizing.ts` changes the drive and reflected stiffness in the finger assembly. Rust checks the fifth peak and neighboring areas at 14 pulley radii. The Three.js cutaway and the SVG elevation read the same travel probe. | `rigs/finger.fsim` and the three muscle settings in `src/robot-muscles/sizing.ts` |
| Pendulum | `ride.ts` converts the linear angle to travel using the drop. The browser solves the assembly at 0.5 ms intervals. The build compares all four original profiles to the native angular traces. | `inputs/swing.json` and `runs.json` |
| Polymer to grip | Eight FrankenChemistry network estimates and four film geometries feed 48 native FrankenSim replays. The build verifies the input hashes, energy balances and static grip results. | `rigs/stacks.json` and its named JSON scenes |
| Handle | The browser runs the TypeScript `solveGraspWrench` from FrankenRobotics. The build checks the source digest and replays all 64 reference cases. | `rigs/handle.json` |
| Transfer, control and hold | Nineteen native replays include fingertip and arm scenes. The drive scenes replay recorded currents. The 72-case comparison uses the separate controller calculation. | `inputs/`, `runs.json` and `rigs/control.json` |

To compare fresh readings from a compatible native executable against those 19 traces, run `FRANKENSIM=/path/to/frankensim bun src/robot-muscles/replay.ts .cache/new-readings.json`. Choose an unused output path. The public research graph in `study-map.json` uses study references, proposal scores and claim outcomes. Captions link to individual records with `#ee-R-031` and similar anchors.

Open [the 4 cm³ design](https://frankensim.org/robot-muscles/#fit-soft-20-230-80) to inspect its dimensions, scrub the five strokes or download its input, energy ledger and result card. The link encodes the muscle, delay in ms, radius in tenths of a mm and area in mm². The film budget uses the selected volume and independent patch yields. [The shorter pendulum](https://frankensim.org/robot-muscles/#ride-zvd-120-388) encodes the three-part pulse, drop in mm and spacing in ms. Both links trigger new solves.

Press `/` to search experiments, design proposals, review findings and all 187 public study records. The offline edition includes the same search, links between records and solver inputs. Links copied for sharing point at the public study.

## Serving

`wrangler.jsonc` puts the Worker `frankensim-site` on the zone route `frankensim.org/*`. Each sub-site is its own Worker on more specific routes (`frankensim.org/<path>` and `frankensim.org/<path>/*`), which Cloudflare prefers, so they keep working; this Worker never serves or redirects anything inside them. `worker.js` runs before the assets:

| Request | Answer |
| --- | --- |
| `/architecture` | 301 to `/#shared` |
| `/physics`, `/kernel` … each chapter's id | its share page, as at `/kernel/` (which lands the reader on `/#kernel`) |
| `/epistemics` | 301 to `/#evidence` |
| `/e2e` | 301 to `/#gallery` |
| `/flagships`, `/lab` | 301 to `/#machines` |
| `/roadmap` | 301 to `/beads/` |
| `/getting-started` | 301 to `/docs/getting-started/` |
| `/glossary` | 301 to `/docs/glossary/` |
| `/kitchen`, `/kitchen-tests` | 302 to `/kitchen-lab/` |
| `/instruments` | 302 to `/#studios` |
| `/guitar`, `/whistle` | 302 to `/classical-guitar/`, `/tin-whistle/` |
| `/chronometer?…`, `/robot-muscles?…` and the other sub-site paths with a query | 301 to `/<path>/?…` |
| `/beads`, `/beads/issues`, `/beads/insights` | the issue viewer's page |
| `/opengraph-image`, `/twitter-image`, `/icon`, `/beads/graph/*-image` | served as `image/png`: the home page's cards (1200 × 630 and 1200 × 600) and the mark at 32 px, as PNGs; the issue graph's old cards |
| `*.wasm` | served as `application/wasm` |

Files under `/assets/`, and the engine's files under `/engine/` but its `BUILD.json`, carry a content hash and are cached for a year; fonts for a week; a 404 is never cached, and a 304 (which may revalidate a stored 404) keeps the lifetime the browser already holds. Deploying is a separate, deliberate step (`bunx wrangler deploy` after a clean build).
