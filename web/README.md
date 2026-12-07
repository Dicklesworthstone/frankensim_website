# frankensim.org

The website for FrankenSim: one home page in chapters (the machines, how a device is described, what it computes, how it compares with published experiments), the live sub-sites linked from it, and the addresses the old site served. It is a static build, served by a Cloudflare Worker. The old Next.js app at the repository root is separate and untouched.

## Build and preview

Run these in `web/` with Bun.

```sh
bun install --frozen-lockfile
bun run build      # src/build.ts writes out/, then src/check.ts checks it
bun run serve      # out/ through worker.js at http://localhost:4410 (PORT, OUT_DIR)
```

`FRANKENSIM_DIR` names the FrankenSim checkout to read (default `~/projects/frankensim`). The build only reads it.

`src/check.ts` requires one `h1` per page, unique ids, every internal link and anchor resolving, the share tags, every address the old site served, no file written under a sub-site's path, the home page under its size budget, and every redirect in `worker.js` answering as listed below. It runs the Worker's own `fetch` against the built folder, through the same stand-in for Workers static assets that `src/serve.ts` uses.

The build never removes files. It overwrites what it writes and reports what an earlier build left in `out/`; start from an empty folder before a deploy.

## Where the numbers come from

Nothing on the page is typed in by hand. `src/data.ts` reads every number from the FrankenSim checkout when the site is built, from the commit at HEAD (`git show HEAD:path`, `git ls-files`, `git grep … HEAD`), so uncommitted work in the checkout never reaches the page. The footer names the commit. Each reader checks the shape of what it reads and stops the build if a file has changed in a way the page cannot follow.

| Source in the FrankenSim repository | What it gives the page |
| --- | --- |
| `README.md` (generated facts block), `doc-facts-inventory.json` | Crates, contracts, integration-test files, the layer inventory |
| `crates/*/Cargo.toml` | Each crate's layer and description |
| `git grep '#[test]'`, `git grep 'impl … Component for'` | Test functions; plug-in physics part types and the crates they live in |
| `data/matdb/seed-v1/*/manifest.tsv`, `*.fsmcdpk`, `*.fsintpk`, `*.fsmatpk` | Cited material data sheets and packed cards |
| `crates/fs-cli/src/lib.rs`, `assembly_run.rs` | CLI verbs, the usage the close quotes, the six stage names, the error budget's term count |
| `crates/fs-ports/src/component.rs`, `schema-policy.json` | The Component contract version, the `.fsim` schema version |
| `examples/assemblies/*.fsim` | The 28 gallery devices, their physics, cited materials and line counts; the three descriptions shown in full |
| `examples/assemblies/summary-receipt.json` | Most gallery results, the emergent numbers, every energy residual, refusal drills |
| `examples/assemblies/README.md` | Results its rows record for devices the receipt does not cover yet |
| commit `12c894febc` (its message, read with `git show -s`) | Results for the remaining gallery devices, which only that message records |
| `docs/ASSEMBLY_REFERENCE.md` (generated registry tables) | The parts catalogue's 46 slots, by kind |
| `data/vv-corpus/level-c/receipts-v1.jsonl` | The three comparisons with published experiments: points, envelopes, mesh ladder, verdicts |
| `capability-maturity.json` | Capabilities and their levels, the first Validated promotion and its fitted-parameter count |
| `data/instruments/grade-ledger.jsonl` | Graded notes, families, and the share of measures inside the spread between two recordings |
| `golden-couplings.json`, `trust-root-determinism-matrix.jsonl`, `crates/fs-runtime-wasm/tests/runtime.test.mjs` | Frozen goldens, determinism cells, the drum's bit-identical sample |
| `.beads/issues.jsonl`, `git rev-list` | Issues and closed issues, commits since the first |
| `apps/*/README.md`, `apps/*/index.html`, the apps' engine manifests | Each machine card's numbers (beat rate, meanline cost, kitchens, piano), its FrankenSim crate count, the Flyer's ground-effect lift |

Results the receipt does not record are labelled on their tile by origin (README, commit), and the figure's "How we measured" names the file or commit.

## The machines

`media/posters/` holds one picture per live sub-site, each cut from that app's own image: its share image, its poster render, or a photograph of the running app. `bun run posters` (`src/posters.ts`) makes them and records in `media/posters/posters.json` where each came from, its SHA-256 and the crop. It needs network access, Chrome, ImageMagick and `cwebp`; the build only copies its output. `bun src/icons.ts` draws `static/favicon.ico` and `static/apple-touch-icon.png` from `static/icon.svg`.

## Layout

| Path | Holds |
| --- | --- |
| `src/home.ts`, `src/chapters/` | The hero, then one file per chapter; `frame.ts` holds chapters 05–08 (openers only, for now) and the close |
| `src/figures/` | Scripts for the few figures that respond to the reader, mounted when they come near (`src/client/home.ts`) |
| `src/styles/` | One stylesheet per chapter, appended to `static/home.css` at build time |
| `src/fsim.ts` | The `.fsim` highlighter |
| `src/assets.ts` | The posters' content-hashed addresses |
| `static/` | The shared stylesheet and script, the icons |
| `media/legacy/` | The old site's share images and icon, fetched once, served at their old addresses |

The issue viewer (`/beads/`) and the fs-wasm engine (`/fs-wasm/`) are copied from the repository's `public/` folder.

## Serving

`wrangler.jsonc` puts the Worker `frankensim-site` on the zone route `frankensim.org/*`. Each sub-site is its own Worker on more specific routes (`frankensim.org/<path>` and `frankensim.org/<path>/*`), which Cloudflare prefers, so they keep working; this Worker never serves or redirects anything inside them. `worker.js` runs before the assets:

| Request | Answer |
| --- | --- |
| `/architecture`, `/kernel` | 301 to `/#rust` |
| `/epistemics` | 301 to `/#evidence` |
| `/flagships`, `/e2e`, `/lab` | 301 to `/#machines` |
| `/roadmap` | 301 to `/beads/` |
| `/getting-started` | 302 to `/#get-started` |
| `/glossary` | 302 to `/#describe` |
| `/kitchen`, `/kitchen-tests` | 302 to `/kitchen-lab/` |
| `/chronometer?…` and the six other sub-site paths with a query | 301 to `/<path>/?…` |
| `/beads`, `/beads/issues`, `/beads/insights` | the issue viewer's page |
| `/opengraph-image`, `/twitter-image`, `/icon`, `/beads/graph/*-image` | served as `image/png` |
| `*.wasm` | served as `application/wasm` |

Files under `/assets/` carry a content hash and are cached for a year; fonts for a week; a 404 is never cached. Deploying is a separate, deliberate step (`bunx wrangler deploy` after a clean build).
