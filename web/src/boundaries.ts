/**
 * Each capability's boundary in plain words: what its public level covers. capability-maturity.json words each
 * claim for engineers; these say the same scope for a reader. Each is keyed by the capability's id and a fingerprint
 * of the registry's note it was written from (`noteHash` in data.ts): when the note changes, the build stops until
 * the boundary here is read against the new note and its fingerprint updated.
 */
import { capabilities, shownCapabilities } from "./data";

export const BOUNDARIES: Record<string, [note: string, boundary: string]> = {
  "evidence.colour-algebra": ["891aa703", "Combining results can never claim more confidence than the weakest input; the algebraic laws behind that are tested."],
  "evidence.packaging": ["a4005a88", "Evidence packages are content-addressed and re-checked without re-running a solver; trusting who made one uses a separate verifier."],
  "geometry.chart-conversion": ["7e3ccf8b", "Converting a shape between representations records the error each conversion may add; exact-distance sources earn a guaranteed enclosure."],
  "geometry.import-formats": ["822b30b8", "STL, OBJ and PLY meshes enter through a quarantine, and one strict faceted subset of STEP; units and part groups come from the project."],
  "geometry.topology-certificates": ["9784e2ef", "Certifies that a triangle mesh is free of self-intersections and manifold, deciding every pair with exact predicates."],
  "numerics.sparse-assembly": ["3646621c", "Sparse matrices assemble deterministically, and four independent storage formats give bit-equal products."],
  "numerics.certified-arithmetic": ["cc76fb30", "Intervals that round outward and exact geometric predicates, checked by containment on random expression trees, on fs-math's stated error budgets."],
  "solvers.krylov": ["d21148a0", "Resumable Krylov solves whose reports name the residual norm they measured."],
  "gradients.adjoint-verification": ["91304a6e", "Gradients through the converged solution, each checked against finite differences along informative directions."],
  "campaign.quality-diversity": ["3d9bcadd", "A certify-or-escalate design campaign for a point-vortex thruster, with its drift numbers labelled as estimates."],
  "governance.claim-integrity": ["6f7ffc90", "A defined class of claim defects, a live inventory, and a gate that holds a promotion while a matching defect is open."],
  "governance.capability-maturity": ["88af4420", "This registry: every change of level is an event that xtask check-maturity inspects, and higher levels need retained end-to-end receipts."],
  "thermal.conduction-solve": ["748e309e", "Steady heat conduction in solids by finite elements, checked against manufactured solutions, analytic slabs and adjoint gradients; it can also give a verified interval for a region's mean temperature."],
  "ledger.design-ledger": ["6181dd41", "The design ledger on FrankenSQLite: content-addressed artifacts, operations, lineage and time travel, with one end-to-end run that replays, audits and refuses a tampered package."],
  "wasm.browser-flagships": ["25dddef6", "Reduced flagship design campaigns compiled to WebAssembly and served from frankensim.org/fs-wasm/."],
  "coupled.multiphysics": ["cb8e62a0", "The composition kernel (fs-ports, fs-system, fs-fsim, fs-runtime) and the gallery's no-mock end-to-end run, with the older per-pairing physics moving onto the kernel."],
  "coupled.declarative-assembly": ["655aac9b", "A device or a parameter study written as a file, run from the command line and explained term by term, checked end to end on the gallery; its results stay estimates while any error term is unmeasured."],
  "instruments.bowed-strings": ["80259840", "Violin, viola, cello and double bass rendered from string, bow and body physics, with committed gate tests and sweep tables."],
  "instruments.clarinet-reed": ["1749088d", "The clarinet and its single-reed bore, from cane-reed card tests and a committed grade ledger."],
  "instruments.struck-bars": ["40b86bad", "Xylophone, marimba and vibraphone bars modelled in 3-D, struck and radiating, with declared wood and mallet losses."],
  "instruments.ungraded-families": ["de34293e", "Descriptions and self-consistency tests for flutes and flue pipes, brass, guitar and piano, drums and voice."],
  "cli.cooling-cht": ["a82431aa", "Laminar air through flat-strip aluminium fins, Reynolds 820 to 2,000, solved with the metal in 3-D and matched to a published experiment with zero fitted parameters."],
  "cli.electrothermal": ["92929f12", "Current, Joule heating and temperature solved together from cited resistivity and conductivity cards."],
  "demos.pocket-watch": ["e097ea3c", "The chronometer at /chronometer/: FrankenSim's crates in WebAssembly, with its escapement and audio models disclosed on the page."],
  "demos.observatory": ["afccbef1", "A showcase pairing reduced fs-wasm kernels with browser visualisers, each module's origin disclosed."],
  "demos.instrument-lab": ["0b5ec602", "The music site at /music/: a WebAssembly drum engine, kit presets and an in-app piano, each part's origin disclosed."],
  "demos.instrument-explorer": ["aa02f3f7", "The instrument tests at /instrument-tests/: offline renders played back beside real recordings."],
  "cli.kitchen-suite": ["80a1fd1a", "Commercial-kitchen commands built on fs-thermal's facility components, for engineering design screens."],
  "demos.kitchen-explorer": ["f0490d66", "A static dashboard of precomputed kitchen verification results."],
  "demos.kitchen-lab": ["be9db8ce", "A browser workbench on a WebAssembly kitchen kernel, for engineering design screens."],
  "demos.kitchen-studio": ["26efb443", "A 3-D kitchen twin across five archetypes on the shared WebAssembly kitchen kernel."],
  "demos.kitchen-web": ["3f6326cf", "The Kitchen Lab site at /kitchen-lab/: TypeScript models held to the Rust engines, with fitted constants marked as fitted."],
  "demos.steam-turbine": ["c8c787ef", "The turbine at /turbine/: a WebAssembly plant on the composition kernel, with its fitted efficiencies and losses disclosed."],
  "electrical.acnet-linear-phasor": ["e8c524a6", "Linear single-frequency AC phasor networks, checked against closed-form circuits and conservation laws."],
};

/** Each capability's name in a few plain words; the registry's own title stays beside it on the docs page. */
export const NAMES: Record<string, string> = {
  "evidence.colour-algebra": "Evidence colours",
  "evidence.packaging": "Evidence packages",
  "geometry.chart-conversion": "Shape conversion",
  "geometry.import-formats": "Mesh and STEP import",
  "geometry.topology-certificates": "Mesh certificates",
  "numerics.sparse-assembly": "Sparse assembly",
  "numerics.certified-arithmetic": "Certified arithmetic",
  "solvers.krylov": "Krylov solvers",
  "gradients.adjoint-verification": "Adjoint gradients",
  "campaign.quality-diversity": "Thruster design campaign",
  "governance.claim-integrity": "Claim integrity",
  "governance.capability-maturity": "This maturity registry",
  "thermal.conduction-solve": "Heat conduction in solids",
  "ledger.design-ledger": "Design ledger",
  "wasm.browser-flagships": "Flagships in the browser",
  "coupled.multiphysics": "Composition kernel",
  "coupled.declarative-assembly": "Devices written as files",
  "instruments.bowed-strings": "Bowed strings",
  "instruments.clarinet-reed": "Clarinet and reed",
  "instruments.struck-bars": "Struck bars",
  "instruments.ungraded-families": "Flutes, brass, keys, drums, voice",
  "cli.cooling-cht": "Air and metal heat flow, 3-D",
  "cli.electrothermal": "Electrothermal solve",
  "demos.pocket-watch": "Chronometer",
  "demos.observatory": "Observatory",
  "demos.instrument-lab": "Music (Struck)",
  "demos.instrument-explorer": "Instrument tests",
  "cli.kitchen-suite": "Kitchen commands",
  "demos.kitchen-explorer": "Kitchen explorer",
  "demos.kitchen-lab": "Kitchen workbench",
  "demos.kitchen-studio": "Kitchen studio",
  "demos.kitchen-web": "Kitchen Lab site",
  "demos.steam-turbine": "Steam turbine",
  "electrical.acnet-linear-phasor": "AC power networks",
};
export const capName = (id: string) => NAMES[id] ?? capabilities.find((c) => c.id === id)?.title ?? id;

/** The plain-words boundary of a capability; the build stops if the registry's note has changed since it was written. */
export function boundary(id: string) {
  const cap = capabilities.find((c) => c.id === id);
  const entry = BOUNDARIES[id];
  if (!cap || !entry) throw Error(`capability-maturity.json has ${id}: write its boundary in src/boundaries.ts`);
  if (entry[0] !== cap.noteHash) throw Error(`The registry's note for ${id} has changed (now ${cap.noteHash}): re-read it and update its boundary in src/boundaries.ts`);
  return entry[1];
}

// Every capability the site shows has a boundary and a name here, and nothing the site does not show is described.
{
  const shown = new Set(shownCapabilities.map((c) => c.id));
  for (const id of [...Object.keys(BOUNDARIES), ...Object.keys(NAMES)]) if (!shown.has(id)) throw Error(`src/boundaries.ts describes ${id}, which the site does not show`);
  for (const id of shown) boundary(id);
}
