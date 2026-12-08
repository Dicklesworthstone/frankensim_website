/**
 * FrankenSim's breadth and the architecture behind it, counted from the checkout at HEAD when the site is built
 * (the counting rules are the architecture study's scripts, ported: count_components.sh, domains.sh and
 * gallery_matrix.sh). Nothing here is typed in but the judgment tables, each marked as one: which domain a Component
 * type belongs to, which crates are each domain's own, and the words the page uses for them. A new Component type the
 * tables do not place stops the build, so the page never guesses.
 *
 * Every sentence the page states about a domain's method or a striking fact names a file, and the build finds the
 * words that back it in that file at HEAD (cite), or stops.
 */
import { capabilities, crates, fins, find, fsimDir, gallery, git, LEVEL_NAMES, maturity, show, showMany, tracked, cached, catalogue, contractVersion, stages, type Assembly } from "./data";
import { ask, loadDevice } from "../engine/first";

const decoder = new TextDecoder();
/** `git grep` at a commit: no match is an empty answer, not an error. */
function grepAt(rev: string, pattern: string, ...specs: string[]): string[] {
  const p = Bun.spawnSync(["git", "-C", fsimDir, "grep", "-P", "-n", pattern, rev, "--", ...specs], { stdout: "pipe", stderr: "pipe" });
  if (p.exitCode === 1) return [];
  if (p.exitCode !== 0) throw Error(`git grep ${pattern} ${rev}: ${decoder.decode(p.stderr)}`);
  return decoder.decode(p.stdout).split("\n").filter(Boolean);
}

/** Where a sentence on the page is backed: the file at HEAD, and the line its words start on. */
export interface Cite {
  file: string;
  line: number;
}
/** The words that back a sentence, found in a file at HEAD, or the build stops: the source has changed. */
export function cite(file: string, re: RegExp, what: string): Cite {
  const text = show(file);
  const m = find(text, re, `${what} (${file})`);
  return { file, line: text.slice(0, m.index).split("\n").length };
}
export const at = (c: Cite) => `${c.file.replace(/^crates\//, "")}:${c.line}`;

/* =====================================================================================================================
 * 1. Components: every `impl … Component for …` outside test files (count_components.sh)
 * ===================================================================================================================*/
/** The rule, as count_components.sh writes it: one line in crates/<c>/src/**.rs, outside test files. */
const IMPL = String.raw`^\s*(unsafe\s+)?impl\b[^{;]*\bComponent\s+for\b`;
const TEST_PATH = /(^|\/)tests?(\/|\.rs$)|_tests?\.rs$/;
export interface Impl {
  crate: string;
  type: string;
  path: string;
  line: number;
}
function implsAt(rev: string): Impl[] {
  return grepAt(rev, IMPL, ":(glob)crates/*/src/**/*.rs")
    .map((l) => {
      const rest = l.slice(rev.length + 1);
      const [path, line] = rest.split(":", 2) as [string, string];
      const text = rest.slice(path.length + line.length + 2);
      const type = /Component\s+for\s+([^<{\s]+)/.exec(text)?.[1] ?? "";
      return { crate: path.split("/")[1]!, type, path, line: Number(line) };
    })
    .filter((i) => !TEST_PATH.test(i.path));
}
export const impls = implsAt("HEAD");

/* =====================================================================================================================
 * 2. Domains (domains.sh)
 * ===================================================================================================================*/
export type DomainId = "MECH" | "STRUCT" | "FLUID" | "AERO" | "HEAT" | "EM" | "ACOUS" | "THERMO" | "NUC" | "CHEM" | "CTRL";
export const DOMAIN_IDS: DomainId[] = ["MECH", "STRUCT", "FLUID", "AERO", "HEAT", "EM", "ACOUS", "THERMO", "NUC", "CHEM", "CTRL"];
type Bucket = DomainId | "KERNEL" | "APP";

/**
 * JUDGMENT TABLE (ported from the architecture study's domains.sh): a crate's Components default to its domain;
 * cross-cutting crates (fs-system, fs-material, fs-couple, fs-kitchen …) have none, and their Components are placed by
 * type below. Crates named *-wasm are the browser demos' own (APP), outside the physics count.
 */
const CRATE_DEFAULT: Record<string, Bucket> = {
  "fs-mbd": "MECH",
  "fs-contact": "MECH",
  "fs-dcontact": "MECH",
  "fs-tribo": "MECH",
  "fs-solid": "STRUCT",
  "fs-nlmodal": "STRUCT",
  "fs-lbm": "FLUID",
  "fs-airflow": "FLUID",
  "fs-gas": "FLUID",
  "fs-multiphase": "FLUID",
  "fs-porous": "FLUID",
  "fs-conduction": "HEAT",
  "fs-convection": "HEAT",
  "fs-thermal": "HEAT",
  "fs-em": "EM",
  "fs-control": "CTRL",
  // Mapped ahead of the aero and nuclear epics (frankensim-rc-1109-root-3gc12.11.20 and .11.21), so their first
  // Components counted in their domains as they landed (fs-airscrew's RotorComponent and fs-nuclear's PointReactor, on
  // 2026-12-07). Whether a description's clause lowers to a domain's Components is read from the registry's tables
  // (notYetLowered, below), and which gallery devices couple it from the gallery's files (deviceDomains).
  "fs-wing": "AERO",
  "fs-airscrew": "AERO",
  "fs-nuclear": "NUC",
  "fs-ports": "KERNEL",
  "fs-runtime": "KERNEL",
  "fs-couple": "KERNEL",
  "fs-system": "KERNEL",
};
/**
 * JUDGMENT TABLE (domains.sh's type overrides): where a Component type of a cross-cutting crate, or an exception in a
 * domain crate, belongs. Debatable calls, kept as the study made them: the thermoelastic beam and bar count as
 * structures, the voxel conjugate-heat domain as heat, the liquid pool and Stefan transfer as fluids, the gyrator (an
 * ideal DC machine) and the heater as electromagnetics, the refrigeration cycle as thermochemistry. `KERNEL` holds the
 * carrier-generic elements (a `Storage` is a compliance or a capacitance), junctions and adapters.
 */
const TYPE_TABLE: Record<Bucket, string> = {
  MECH: "Mass Spring Damper Force Slider BouncingBody Escapement PoseGap MultiportInertia LumpedChainBank CardViscousDamper",
  STRUCT: "ModalBank CohesiveZone ZenerThermoelasticBeam ThermoelasticPlasticBar",
  FLUID: "GasVolume Restriction LaminarPipeComponent CarreauPipeComponent PourValve GasManifoldComponent",
  AERO: "",
  HEAT: "HeatCapacity Conductance HeatNode PhaseChangeCell ConductanceMatrix UniformEnthalpyBody LayerConductor VoxelChtDomain ModulatedConductance",
  EM: "KirchhoffCircuit EquivalentCircuitBattery CommutatedBatteryMotorDrive MosfetSwitch IdealDiode IdealSwitch Heater Gyrator $name Resistance GapField ThresholdSwitch OhmicResistor PiezoTransducer BreakerPanelComponent",
  ACOUS: "ExteriorRadiationComponent",
  THERMO: "RefrigerationCompressorComponent CondenserEvaporatorHXComponent ExpansionThrottleComponent IceHarvesterComponent",
  NUC: "",
  CHEM: "CombustionBurnerComponent ReactionVolume MembraneSeparator",
  CTRL: "SignalSource AffineSignal SignalLimiter SampledController LookupSignal ControlledSource UtilityDemandMeterComponent HighLimitThermostat DryBoilCutoff",
  KERNEL: "Storage Admittance FlowSource PortHamiltonianComponent ExactPortHamiltonianComponent DiracJunction ModulatedTransformer StreamBasisEmbedder EnthalpyDatumAdapter",
  APP: "",
};
const TYPE_DOMAIN = new Map<string, Bucket>(Object.entries(TYPE_TABLE).flatMap(([d, ts]) => ts.split(" ").filter(Boolean).map((t) => [t, d as Bucket])));
const bucketOf = (i: Impl): Bucket | undefined => TYPE_DOMAIN.get(i.type) ?? CRATE_DEFAULT[i.crate] ?? (i.crate.endsWith("-wasm") ? "APP" : undefined);
{
  const unmapped = impls.filter((i) => !bucketOf(i));
  if (unmapped.length) throw Error(`New Component types the domain table does not place (src/physics.ts TYPE_TABLE): ${unmapped.map((i) => `${i.type} (${i.path}:${i.line})`).join(", ")}`);
}

/**
 * JUDGMENT TABLE (domains.sh's PRIMARY): each physics-owner crate in exactly one domain. Chemistry has no crate of its
 * own (its laws live in fs-thermochem, fs-gas, fs-porous and fs-material). Every crate must exist at HEAD; its layer is
 * read from its Cargo.toml.
 */
const PRIMARY: Record<DomainId, string[]> = {
  MECH: ["fs-mbd", "fs-mbd-material", "fs-contact", "fs-dcontact", "fs-tribo", "fs-motion"],
  STRUCT: ["fs-solid", "fs-plate", "fs-plate-transient", "fs-vkplate", "fs-truss", "fs-modal", "fs-nlmodal", "fs-iga", "fs-cutfem", "fs-modalid"],
  FLUID: ["fs-lbm", "fs-flux", "fs-gas", "fs-multiphase", "fs-porous", "fs-airflow"],
  AERO: ["fs-wing", "fs-airscrew", "fs-vpm", "fs-airfoil", "fs-aeroac", "fs-wakeref", "fs-atmo"],
  HEAT: ["fs-conduction", "fs-convection", "fs-thermal"],
  EM: ["fs-em", "fs-acnet"],
  ACOUS: ["fs-bem", "fs-duct", "fs-psycho"],
  THERMO: ["fs-thermochem"],
  NUC: ["fs-nuclear"],
  CHEM: [],
  CTRL: ["fs-control"],
};
const crateByName = new Map(crates.map((c) => [c.name, c]));
for (const [d, cs] of Object.entries(PRIMARY)) for (const c of cs) if (!crateByName.has(c)) throw Error(`${d}'s crate ${c} is not in the repository at HEAD: update PRIMARY in src/physics.ts`);

/** The page's words for each domain, and the file and words that back each sentence. */
interface DomainWords {
  name: string;
  short: string;
  colour: string;
  /** How it is solved, in one line. */
  method: string;
  methodCite: Cite;
  /** One striking fact, in one line. */
  fact: string;
  factCite: Cite;
  /** Capabilities of the public maturity registry that rest on this domain (a judgment, from the study's table). */
  caps: string[];
  /** Not yet a Component on the shared kernel: shown as standalone solvers. */
  note?: string;
  /** For a domain without crates of its own: where its code lives (each crate checked to exist). */
  lives?: string[];
}
const WORDS: Record<DomainId, DomainWords> = {
  MECH: {
    name: "Mechanics",
    short: "Mechanics",
    colour: "#60a5fa",
    method: "Rigid and articulated bodies (Featherstone, linear time), contact, friction, bearings and gears",
    methodCite: cite("crates/fs-mbd/src/lib.rs", /linear-time Featherstone articulated-body forward dynamics/, "fs-mbd's Featherstone lane"),
    fact: "A Unitree G1 29-joint humanoid and a KUKA LBR iiwa 7 arm are in its robot catalogue",
    factCite: cite("crates/fs-mbd/src/robot_models.rs", /UnitreeG1Mode11WholeBody29,[\s\S]{0,400}?KukaLbrIiwa7R800/, "the robot catalogue"),
    caps: [],
  },
  STRUCT: {
    name: "Structures & solids",
    short: "Structures",
    colour: "#a78bfa",
    method: "Locking-free elasticity to finite-strain hyperelasticity, plates, shells, rods and modal reduction",
    methodCite: cite("crates/fs-solid/src/lib.rs", /finite-strain hyperelasticity with a measured\s*\/\/! locking-free path/, "fs-solid's header"),
    fact: "Certifies that no vibration mode is missed: Sylvester's law counts the eigenvalues in a window exactly",
    factCite: cite("crates/fs-modal/src/lib.rs", /EXACTLY `neg\(K − b·M\) − neg\(K − a·M\)` by Sylvester's law/, "fs-modal's count certificate"),
    caps: ["instruments.struck-bars", "instruments.bowed-strings"],
  },
  FLUID: {
    name: "Fluids",
    short: "Fluids",
    colour: "#2dd4bf",
    method: "Lattice Boltzmann (D2Q9, D3Q19, D3Q27), H(div) Navier–Stokes in 2-D, gas dynamics, boiling, porous media",
    methodCite: cite("crates/fs-lbm/src/lib.rs", /lattice Boltzmann cores \(D2Q9, D3Q19 and D3Q27\)/, "fs-lbm's header"),
    fact: "Its Navier–Stokes velocities are exactly divergence-free, so their error does not depend on the pressure",
    factCite: cite("crates/fs-flux/src/lib.rs", /EXACTLY divergence-free discrete velocities, so\s*\/\/! velocity errors are independent of the pressure/, "fs-flux's header"),
    caps: ["cli.cooling-cht", "cli.electrothermal"],
  },
  AERO: {
    name: "Aerodynamics",
    short: "Aero",
    colour: "#7dd3fc",
    method: "Vortex-lattice lifting surfaces, blade-element propellers and vortex particles",
    methodCite: cite("crates/fs-airscrew/src/lib.rs", /[Bb]lade[- ]element/, "fs-airscrew's header"),
    fact: "fs-wing, fs-airscrew and fs-vpm, with aeroacoustic analogies beside them",
    factCite: cite("crates/fs-vpm/src/lib.rs", /[Vv]ortex[- ]particle|PSE/, "fs-vpm's header"),
    caps: [],
  },
  HEAT: {
    name: "Heat transfer",
    short: "Heat",
    colour: "#fb923c",
    method: "Conduction on FEEC tetrahedra, radiosity, enthalpy phase change, regime-bounded convection",
    methodCite: cite("crates/fs-conduction/src/lib.rs", /STEADY heat conduction on tetrahedral complexes/, "fs-conduction's header"),
    fact: "", // set below from the published-experiment receipt
    factCite: cite("capability-maturity.json", /"cli\.cooling-cht"/, "the cooling capability"),
    caps: ["cli.cooling-cht", "thermal.conduction-solve"],
  },
  EM: {
    name: "Electromagnetics",
    short: "EM",
    colour: "#facc15",
    method: "Magnetostatics, eddy currents and induction on FEEC, dielectric heating, circuits and AC networks",
    methodCite: cite("crates/fs-em/src/lib.rs", /planar magnetostatics/, "fs-em's header"),
    fact: "Its 3-D Maxwell cavity solver keeps curl(grad φ) = 0 exactly, so no spurious zero-frequency modes appear",
    factCite: cite("crates/fs-em/src/cavity.rs", /property `curl\(grad phi\) = 0` so zero spurious zero-frequency modes/, "fs-em's cavity solver"),
    caps: ["cli.electrothermal", "electrical.acnet-linear-phasor"],
  },
  ACOUS: {
    name: "Acoustics",
    short: "Acoustics",
    colour: "#f472b6",
    method: "Burton–Miller Helmholtz boundary elements, duct transfer matrices, modal radiation, loudness",
    methodCite: cite("crates/fs-bem/src/helmholtz.rs", /Burton–Miller combined formulation/, "fs-bem's Helmholtz header"),
    fact: "A clarinet bore and a muffler are the same object, every medium property derived from the gas state",
    factCite: cite("crates/fs-duct/src/lib.rs", /A clarinet bore, a muffler,[\s\S]{0,200}DERIVED/, "fs-duct's header"),
    caps: ["instruments.clarinet-reed", "instruments.struck-bars"],
  },
  THERMO: {
    name: "Thermochemistry & steam",
    short: "Thermo",
    colour: "#f87171",
    method: "NASA-9 standard states, IAPWS-IF97 water and steam, Peng–Robinson, Gibbs minimization",
    methodCite: cite("crates/fs-thermochem/src/water/if97.rs", /Implements Regions 1, 2 and 5, the Region 4 saturation equations/, "fs-thermochem's IF97 header"),
    fact: "The steam turbine runs IF97 steam, rotor dynamics, bearings and a generator on one System",
    // The engine's own header: IF97 steam beside Components composed through one SystemBuilder and audited every step.
    factCite: cite("apps/steam-turbine/engine-turbine/src/lib.rs", /`fs_thermochem::water::if97`[\s\S]{0,400}composed strictly through `fs_system::SystemBuilder`/, "the turbine engine's architecture"),
    caps: ["demos.steam-turbine"],
  },
  NUC: {
    name: "Nuclear",
    short: "Nuclear",
    colour: "#a3e635",
    method: "A conservative fission source with delayed-energy groups, and decay chains on the shared fs-la",
    methodCite: cite("crates/fs-nuclear/src/lib.rs", /parent\/daughter populations[\s\S]{0,80}on the shared `fs_la` propagator/, "fs-nuclear's header"),
    fact: "Finite fuel, prompt energy and delayed groups, each group solved analytically every step",
    factCite: cite("crates/fs-nuclear/src/lib.rs", /Each group solves dE\/dt = q F - lambda E\s*\/\/! analytically/, "fs-nuclear's header"),
    caps: [],
  },
  CHEM: {
    name: "Chemistry & reaction",
    short: "Chemistry",
    colour: "#4ade80",
    method: "Arrhenius, third-body and falloff kinetics with reverse rates from NASA-9; GRI-Mech 3.0 combustion",
    methodCite: cite("crates/fs-thermochem/src/kinetics.rs", /Reverse\s*\/\/! rates of reversible reactions follow the original NASA-9 Gibbs energies/, "fs-thermochem's kinetics header"),
    fact: "The kernel audits stoichiometry: a reacting part must prove A·(ṁ/M) = 0 and Σṁ = 0",
    factCite: cite("crates/fs-ports/src/component.rs", /can prove `A \* \(m_dot \/ M\) == 0` and\s*\/\/\/ `sum\(m_dot\) == 0`/, "the contract's reaction audit"),
    caps: [],
    lives: ["fs-thermochem", "fs-gas", "fs-porous", "fs-material"],
  },
  CTRL: {
    name: "Control",
    short: "Control",
    colour: "#cbd5e1",
    method: "Sampled PID, power-invariant d/q current control, limiters and scheduled policies",
    methodCite: cite("crates/fs-control/src/lib.rs", /power-invariant\s*\/\/! d\/q PI law/, "fs-control's header"),
    fact: "A controller's new state is accepted only when the plant's step succeeds, so a rejected step retries cleanly",
    factCite: cite("crates/fs-control/src/lib.rs", /accepts that state only after the corresponding held-input\s*\/\/! plant interval succeeds/, "fs-control's header"),
    caps: [],
  },
};
WORDS.HEAT.fact = `The first Validated capability: within ${(fins.acceptance_envelope.observed_max_rel * 100).toFixed(2)}% of a published fin experiment, with ${maturity.validated.fitted === 0 ? "zero" : maturity.validated.fitted} fitted parameters`;
if (maturity.validated.id !== "cli.cooling-cht") throw Error("The first Validated capability is no longer the cooling one: update the heat card in src/physics.ts");
for (const d of DOMAIN_IDS) for (const id of WORDS[d].caps) if (!capabilities.some((c) => c.id === id)) throw Error(`${d} names the capability ${id}, which capability-maturity.json no longer has`);
for (const d of DOMAIN_IDS) for (const c of WORDS[d].lives ?? []) if (!crateByName.has(c)) throw Error(`${d}'s code is said to live in ${c}, which is not in the repository at HEAD`);

const LEVEL_ORDER = ["L1", "L2", "L3", "L4", "L5"];
export interface Domain extends DomainWords {
  id: DomainId;
  /** Components on the shared kernel. */
  components: number;
  /** Component types, most frequent first. */
  types: string[];
  /** Crates that hold this domain's Components. */
  contributing: string[];
  /** The domain's own crates, with their layers. */
  primary: { name: string; layer: string }[];
  /** The highest public maturity level among its capabilities, and that capability. */
  top?: { level: string; name: string; id: string };
}
export const domains: Domain[] = DOMAIN_IDS.map((id) => {
  const mine = impls.filter((i) => bucketOf(i) === id);
  const caps = WORDS[id].caps.map((c) => capabilities.find((x) => x.id === c)!).sort((a, b) => LEVEL_ORDER.indexOf(b.level) - LEVEL_ORDER.indexOf(a.level));
  const best = caps[0];
  return {
    id,
    ...WORDS[id],
    components: mine.length,
    types: [...new Set(mine.map((i) => (i.type === "$name" ? "NonlinearStorage" : i.type)))],
    contributing: [...new Set(mine.map((i) => i.crate))],
    primary: PRIMARY[id].map((c) => ({ name: c, layer: crateByName.get(c)!.layer })),
    top: best ? { level: best.level, name: LEVEL_NAMES[best.level] ?? best.level, id: best.id } : undefined,
  };
});
export const domainOf = (id: DomainId) => domains.find((d) => d.id === id)!;
for (const d of domains) if (d.note && d.components) throw Error(`${d.name} now has Components on the kernel: drop its "standalone" note in src/physics.ts`);

const count = (b: Bucket) => impls.filter((i) => bucketOf(i) === b).length;
export const componentTotals = {
  all: impls.length,
  /** In physics and kernel crates: everything but the browser demos' own (*-wasm). */
  physics: impls.length - count("APP"),
  kernel: count("KERNEL"),
  app: count("APP"),
  inDomains: DOMAIN_IDS.reduce((n, d) => n + count(d), 0),
  crates: new Set(impls.filter((i) => bucketOf(i) !== "APP").map((i) => i.crate)).size,
};
/** Domains with at least one Component on the shared kernel; domains with code at all (a crate or a Component). */
export const domainsOnKernel = domains.filter((d) => d.components > 0).length;
export const domainsWithCode = domains.filter((d) => d.components > 0 || d.primary.length > 0).length;
export const primaryCrates = domains.reduce((n, d) => n + d.primary.length, 0);
/** The kernel's own generic elements (carrier-generic: one Storage is a spring's compliance or a capacitor). */
export const kernelTypes = [...new Set(impls.filter((i) => bucketOf(i) === "KERNEL").map((i) => i.type))];
/** Components in the apps' own engines (apps/*\/engine-*), outside crates/: reported, never counted above. */
export const appEngineComponents = (() => {
  const lines = grepAt("HEAD", IMPL, ":(glob)apps/*/engine-*/**/*.rs");
  const by: Record<string, number> = {};
  for (const l of lines) {
    const app = l.split(":")[1]!.split("/")[1]!;
    by[app] = (by[app] ?? 0) + 1;
  }
  return by;
})();

/* =====================================================================================================================
 * 3. The gallery's domains and the pairs it couples (gallery_matrix.sh)
 * ===================================================================================================================*/
/**
 * The gallery's domains: the `:physics` vocabulary, plus control, acoustics, contact and structures as the rule adds
 * them. Each is drawn in its wheel sector's colour (contact and friction in the second band of mechanics).
 */
export type G = "M" | "Tr" | "S" | "F" | "Ae" | "T" | "EM" | "A" | "Nu" | "K";
export const GDOMS: G[] = ["M", "Tr", "S", "F", "Ae", "T", "EM", "A", "Nu", "K"];
export const GWORDS: Record<G, { name: string; short: string; colour: string; sector: DomainId }> = {
  M: { name: "Mechanics", short: "Mech", colour: WORDS.MECH.colour, sector: "MECH" },
  Tr: { name: "Contact & friction", short: "Contact", colour: "#93c5fd", sector: "MECH" },
  S: { name: "Structures", short: "Struct", colour: WORDS.STRUCT.colour, sector: "STRUCT" },
  F: { name: "Fluids", short: "Fluid", colour: WORDS.FLUID.colour, sector: "FLUID" },
  Ae: { name: "Aerodynamics", short: "Aero", colour: WORDS.AERO.colour, sector: "AERO" },
  T: { name: "Heat", short: "Heat", colour: WORDS.HEAT.colour, sector: "HEAT" },
  EM: { name: "Electromagnetics", short: "EM", colour: WORDS.EM.colour, sector: "EM" },
  A: { name: "Acoustics", short: "Acoustics", colour: WORDS.ACOUS.colour, sector: "ACOUS" },
  Nu: { name: "Nuclear", short: "Nuclear", colour: WORDS.NUC.colour, sector: "NUC" },
  K: { name: "Control", short: "Control", colour: WORDS.CTRL.colour, sector: "CTRL" },
};
/** Each gallery domain's colour as a class (`gc-M` …), appended to the page's stylesheet by the build. */
export const gclass = (g: G) => `gc-${g}`;
export const gcss = () => GDOMS.map((g) => `.${gclass(g)}{--p:${GWORDS[g].colour}}`).join("\n");
const PHYSICS_TOKEN: Record<string, G> = { mechanics: "M", thermal: "T", fluid: "F", aerodynamics: "Ae", electromagnetics: "EM", acoustics: "A", nuclear: "Nu", structures: "S" };
/**
 * A device's domains, by gallery_matrix.sh's rule. A shell counts as structures unless it is a lifting surface's
 * planform: a glider's wing is a shell that its owner flies as a rigid body, with no structural model behind it.
 */
export function deviceDomains(text: string, file: string): G[] {
  const d = new Set<G>();
  for (const m of text.matchAll(/:physics \(([a-z ]*)\)/g))
    for (const t of m[1]!.split(" ").filter(Boolean)) {
      const g = PHYSICS_TOKEN[t];
      if (!g) throw Error(`${file} declares :physics ${t}, which src/physics.ts does not place in a domain`);
      d.add(g);
    }
  if (/\(controller/.test(text)) d.add("K");
  if (/:kind microphone/.test(text)) d.add("A");
  if (/:kind (hertz-contact|shear-film)|:family "(dry-friction|anchor-escapement|journal-bearing)"/.test(text)) d.add("Tr");
  const shells = text.split(/\n(?= {2}\()/).filter((c) => /^\s*\(part "[^"]*"\s+:kind shell\b/.test(c));
  if (shells.length !== (text.match(/:kind shell\b/g) ?? []).length) throw Error(`${file}: a shell part is not written as its own clause, (part "…" :kind shell …); src/physics.ts reads each one's geometry`);
  if (shells.some((c) => !/:geometry \(planform\b/.test(c)) || /:fidelity \(modal/.test(text)) d.add("S");
  return GDOMS.filter((g) => d.has(g));
}
export interface Device extends Assembly {
  doms: G[];
}
export const devices: Device[] = gallery.map((a) => ({ ...a, doms: deviceDomains(a.text, a.file) }));
export interface Pair {
  a: G;
  b: G;
  devices: Device[];
}
export const pairs: Pair[] = GDOMS.flatMap((a, i) => GDOMS.slice(i + 1).map((b) => ({ a, b, devices: devices.filter((d) => d.doms.includes(a) && d.doms.includes(b)) }))).filter((p) => p.devices.length);
export const possiblePairs = (GDOMS.length * (GDOMS.length - 1)) / 2;
export const coupledDevices = devices.filter((d) => d.doms.length >= 2).length;
/** Each domain as a word in a sentence ("mechanics, heat and nuclear"). */
export const DOMAIN_WORD: Record<DomainId, string> = { MECH: "mechanics", STRUCT: "structures", FLUID: "fluids", AERO: "aerodynamics", HEAT: "heat", EM: "electromagnetics", ACOUS: "acoustics", THERMO: "thermochemistry", NUC: "nuclear", CHEM: "reactions", CTRL: "control" };
/**
 * The domains that gallery devices couple with another in one System, each with Components on the kernel, in the
 * domain table's order: the hero's list of what shares one contract, and the home card's.
 */
export const coupledDomains = domains.filter((d) => d.components > 0 && devices.some((dev) => dev.doms.length >= 2 && dev.doms.some((g) => GWORDS[g].sector === d.id)));
if (coupledDomains.length < 2) throw Error("Fewer than two domains are coupled in gallery devices; the hero, the docs and the site's description say they share one contract");
/** Those domains in words, "mechanics, structures, … and control": every list of physics the site's prose gives. */
export const coupledWords = (() => {
  const w = coupledDomains.map((d) => DOMAIN_WORD[d.id]);
  return `${w.slice(0, -1).join(", ")} and ${w.at(-1)}`;
})();

/* =====================================================================================================================
 * 4. The shared substrate: reverse dependencies, and which domains use each layer directly
 * ===================================================================================================================*/
/** Crates that list `name` as a run-time dependency ([dependencies] or a target's), out of all of them. */
export const usersOf = (name: string) => crates.filter((c) => c.name !== name && c.fsDeps.includes(name));
export interface Layer {
  id: string;
  name: string;
  role: string;
  crates: { name: string; users: number; layer: string; domains: DomainId[] }[];
  fact: string;
  factCite: Cite;
}
/** Which of the eleven domains' own crates depend on a crate directly. */
const domainsUsing = (name: string): DomainId[] => DOMAIN_IDS.filter((d) => PRIMARY[d].some((c) => crateByName.get(c)!.fsDeps.includes(name)));
const chartImpls = grepAt("HEAD", String.raw`^\s*impl\b[^{;]*\bChart\s+for\b`, ":(glob)crates/*/src/**/*.rs").filter((l) => !TEST_PATH.test(l.split(":")[1]!));
const chartCrates = new Set(chartImpls.map((l) => l.split(":")[1]!.split("/")[1]!)).size;

/** The material and interface cards (data/matdb/seed-v1), read at HEAD. */
export const corpus = (() => {
  const files = tracked(":(glob)data/matdb/seed-v1/*/manifest.tsv");
  const texts = showMany(files);
  let iface = 0;
  let doi = 0;
  let nist = 0;
  let cited = 0;
  const props = new Set<string>();
  for (const t of texts.values()) {
    if (/interface-tsv-v1/.test(t)) iface++;
    if (/doi/i.test(t)) doi++;
    if (/nist|nbs|national bureau/i.test(t)) nist++;
    if (/^citation\t/m.test(t)) cited++;
    for (const m of t.matchAll(/^property\t([^\t\n]+)/gm)) props.add(m[1]!);
  }
  if (cited !== files.length) throw Error(`${files.length - cited} cards of data/matdb/seed-v1 have no citation line; the page says every card cites its source`);
  return { cards: files.length, interface: iface, doi, nist, properties: props.size };
})();

const layerOf = (n: string) => crateByName.get(n)?.layer ?? "?";
const sub = (names: string[]) =>
  names.map((n) => {
    if (!crateByName.has(n)) throw Error(`The substrate crate ${n} is not in the repository at HEAD`);
    return { name: n, users: usersOf(n).length, layer: layerOf(n), domains: domainsUsing(n) };
  });
export const substrate: Layer[] = [
  {
    id: "geometry",
    name: "Geometry",
    role: "One abstract Region, presented through charts; conversions carry their error",
    crates: sub(["fs-geom"]),
    fact: `${chartImpls.length} chart implementations in ${chartCrates} crates (SDF, mesh, voxel, F-rep …); the Rep Router composes their error receipts`,
    factCite: cite("crates/fs-geom/src/router.rs", /PARETO shortest-path problem/, "the Rep Router"),
  },
  {
    id: "discretization",
    name: "Discretization",
    role: "Fields as cochains on cell complexes: grad, curl and div identities hold by construction",
    crates: sub(["fs-feec"]),
    fact: "d∘d = 0 is checked entry by entry in integer arithmetic",
    factCite: cite("crates/fs-rep-mesh/tests/conformance.rs", /fn rmesh_006_incidence_satisfies_dd_zero/, "the incidence test"),
  },
  {
    id: "solvers",
    name: "Solvers",
    role: "Dense and sparse algebra, Krylov and Newton, multigrid, time schemes, adjoints",
    crates: sub(["fs-la", "fs-sparse", "fs-solver", "fs-time", "fs-adjoint"]),
    fact: "The kernel's own coupled loops are solved by fs-solver's Newton–Krylov",
    factCite: cite("crates/fs-system/src/system/modes.rs", /Monolithic Newton--Krylov via `fs-solver`/, "the kernel's solve modes"),
  },
  {
    id: "materials",
    name: "Materials",
    role: "Typed, cited cards; a query outside a card's validity is refused, never extrapolated",
    crates: sub(["fs-matdb"]),
    fact: `${corpus.cards} cited cards (${corpus.interface} of them interface cards), ${corpus.properties} distinct properties`,
    factCite: cite("crates/fs-matdb/src/query.rs", /never a silent extrapolation/, "fs-matdb's query rules"),
  },
  {
    id: "units",
    name: "Units",
    role: "SI dimensions as a type, on every port and parameter",
    crates: sub(["fs-qty"]),
    fact: "Six base exponents [m, kg, s, K, A, mol]; a port whose effort × flow is not watts is refused",
    factCite: cite("crates/fs-qty/src/lib.rs", /A dimension vector `\[m, kg, s, K, A, mol\]`/, "fs-qty's Dims"),
  },
  {
    id: "evidence",
    name: "Evidence",
    role: "Every value's certificate, provenance and uncertainty budget",
    crates: sub(["fs-evidence"]),
    fact: "A Certified value can only come from a validator; an estimate is never laundered into a certificate",
    factCite: cite("crates/fs-evidence/src/lib.rs", /pub struct Certified<T>\(Evidence<T>\);/, "fs-evidence's Certified"),
  },
  {
    id: "contract",
    name: "Contract & kernel",
    role: "One Component contract and the System that steps every owner together",
    crates: sub(["fs-ports", "fs-system"]),
    fact: `Component contract v${contractVersion}, frozen; chapter 03`,
    factCite: cite("crates/fs-ports/src/component.rs", /pub const COMPONENT_CONTRACT_VERSION: u16 = \d+;/, "the contract version"),
  },
];
/** The shared crates, widest-used first (the opener's bars). */
export const sharedCrates = substrate.flatMap((l) => l.crates.map((c) => ({ ...c, group: l.name }))).sort((a, b) => b.users - a.users);

/* =====================================================================================================================
 * 5. The contract: ports, carriers, connections, the System, the ledger
 * ===================================================================================================================*/
const portsLib = show("crates/fs-ports/src/lib.rs");
const componentRs = show("crates/fs-ports/src/component.rs");
/** A dimension vector as SI units, for the port kinds' efforts and flows. */
const UNIT: Record<string, string> = {
  "1,1,-2,0,0,0": "N",
  "-1,1,-2,0,0,0": "Pa",
  "0,0,0,1,0,0": "K",
  "2,1,-2,0,0,0": "N·m",
  "2,1,-3,0,-1,0": "V",
  "0,0,0,0,1,0": "A",
  "2,1,-2,0,0,-1": "J/mol",
  "1,0,-1,0,0,0": "m/s",
  "3,0,-1,0,0,0": "m³/s",
  "2,1,-3,-1,0,0": "W/K",
  "0,0,-1,0,0,0": "rad/s",
  "0,0,-1,0,0,1": "mol/s",
};
const qtyLib = show("crates/fs-qty/src/lib.rs");
/** A named quantity's dimensions, as fs-qty defines it (following one alias to another: Pressure = Stress). */
const qtyDims = (n: string, depth = 0): string => {
  const m = new RegExp(`^pub type ${n} = (\\w+)(?:<\\s*(-?\\d+),\\s*(-?\\d+),\\s*(-?\\d+),\\s*(-?\\d+),\\s*(-?\\d+),\\s*(-?\\d+)\\s*>)?;`, "m").exec(qtyLib);
  if (!m || depth > 3) throw Error(`fs-qty no longer defines ${n} as a quantity`);
  return m[1] === "Qty" ? m.slice(2).map(Number).join(",") : qtyDims(m[1]!, depth + 1);
};
const NAMED_DIMS: Record<string, string> = Object.fromEntries(["Force", "Pressure", "Temperature", "Velocity", "VolumetricFlowRate"].map((n) => [n, qtyDims(n)]));
const dimsOf = (fn: string, kind: string) => {
  const body = find(portsLib, new RegExp(`pub const fn ${fn}\\(self\\) -> Dims \\{[\\s\\S]*?\\n    \\}`), `PortKind::${fn}`)[0];
  const arm = find(body, new RegExp(`Self::${kind} => (Dims\\(\\[[^\\]]+\\]\\)|\\w+::DIMS),`), `${fn} for ${kind}`)[1]!;
  const named = /^(\w+)::DIMS$/.exec(arm);
  const dims = named ? NAMED_DIMS[named[1]!] : /Dims\(\[([^\]]+)\]\)/.exec(arm)?.[1]?.split(",").map((s) => Number(s.trim())).join(",");
  if (!dims) throw Error(`PortKind::${fn} for ${kind}: ${arm}`);
  return dims;
};
export interface PortKind {
  variant: string;
  domain: string;
  effort: string;
  flow: string;
  effortUnit: string;
  flowUnit: string;
}
/** The seven power kinds, each with its effort and flow in fs-ports' own words and units, checked to multiply to watts. */
export const portKinds: PortKind[] = (() => {
  const body = find(portsLib, /pub enum PortKind \{([\s\S]*?)\n\}/, "PortKind")[1]!;
  const out = [...body.matchAll(/\/\/\/ (\w+): ([^\n]+)\n\s+(\w+),/g)].map((m) => {
    const words = m[2]!.replace(/\.$/, "");
    const [effort, flow] = words.split(" × ").map((s) => s.replace(/ \((effort|flow)\)$/, "").trim()) as [string, string];
    const e = dimsOf("canonical_effort_dimensions", m[3]!);
    const f = dimsOf("canonical_flow_dimensions", m[3]!);
    const sum = e.split(",").map((x, i) => Number(x) + Number(f.split(",")[i]));
    if (sum.join(",") !== "2,1,-3,0,0,0") throw Error(`PortKind ${m[3]}: effort × flow is not watts`);
    if (!UNIT[e] || !UNIT[f]) throw Error(`PortKind ${m[3]}: no unit name for ${e} or ${f} in src/physics.ts`);
    // A magnetic port's effort is ampere-turns and its flow webers per second (fs-ports' own comments): the same
    // dimensions as an ampere and a volt, written the way a magnetic circuit is.
    const magnetic = m[3] === "MagneticMmfFluxRate";
    if (magnetic && !/Magnetomotive force is ampere-turn/.test(portsLib)) throw Error("fs-ports no longer calls magnetomotive force ampere-turns");
    return { variant: m[3]!, domain: m[1]!, effort, flow: flow!, effortUnit: magnetic ? "A·turn" : UNIT[e]!, flowUnit: magnetic ? "Wb/s" : UNIT[f]! };
  });
  if (out.length < 5) throw Error(`fs-ports lists ${out.length} power kinds; the page expects its doc comments to read "Kind: effort × flow"`);
  return out;
})();
/** The four carriers a port can have, in a line each; the build finds fs-ports' own words for each in its doc comment. */
export const carriers = (() => {
  const body = find(componentRs, /pub enum Carrier \{([\s\S]*?)\n\}/, "Carrier")[1]!;
  const names = [...body.matchAll(/\n    (\w+)(?:\(PortKind\))?,/g)].map((m) => m[1]!);
  if (names.join() !== "Power,Heat,Signal,Stream") throw Error(`fs-ports' carriers are now ${names.join(", ")}`);
  const words: [string, string, RegExp][] = [
    ["Power", "an effort × flow pair of one of the kinds below", /A power-conjugate pair of the given kind/],
    ["Heat", "temperature and heat rate; the kernel derives the entropy", /owners report heat and temperature, the kernel derives entropy/],
    ["Signal", "one way: no power and no conserved quantity", /It carries no power and no conserved quantity/],
    ["Stream", "matter: mass and enthalpy rates, and the species it carries", /A material stream between a storage and a transport element/],
  ];
  return words.map(([name, says, re]) => {
    find(body, re, `fs-ports' doc for the ${name} carrier`);
    return { name, says };
  });
})();

/** The connections a SystemBuilder offers, each checked to exist at HEAD with the line it is declared on. */
const systemRs = show("crates/fs-system/src/system.rs");
const lineOf = (text: string, idx: number) => text.slice(0, idx).split("\n").length;
const method = (name: string) => {
  const m = new RegExp(`\\n    pub fn ${name}\\b`).exec(systemRs);
  if (!m) throw Error(`fs-system's SystemBuilder no longer has ${name}`);
  return lineOf(systemRs, m.index + 1);
};
export const connections = [
  { name: "bond", says: "joins two ports, power out of one into the other", line: method("bond") },
  { name: "common_effort", says: "a junction where every member shares one effort", line: method("common_effort") },
  { name: "common_flow", says: "a junction where every member shares one flow", line: method("common_flow") },
  { name: "transformer", says: "lossless conversion across kinds, its ratio's SI dimensions checked", line: method("transformer") },
  { name: "power_map", says: "mapped field transfer between meshes that do not match, as an adjoint pair", line: method("power_map") },
  { name: "heat_route", says: "every dissipated joule sent to named heat ports, by fraction", line: method("heat_route") },
  { name: "signal", says: "a one-way signal: a sensor, a setpoint, a controller's command", line: method("signal") },
  { name: "boundary", says: "a prescribed input, held or scheduled", line: method("boundary") },
];
/** The System's step, in fs-system's own words, checked at HEAD. */
export const kernel = (() => {
  const systemDoc = cite("crates/fs-system/src/system.rs", /The system owns every state in two generations, accepted and candidate\. A\s*\/\/\/ step fills the candidates, audits and admits them, and only then publishes\s*\/\/\/ all of them by swapping; a failed step leaves every accepted state, the\s*\/\/\/ clock and the ledger untouched\./, "the System's doc");
  const stepDoc = cite("crates/fs-system/src/system.rs", /The step respects every component's `limit_dt_s` and `next_event_s`[\s\S]{0,200}All candidates are audited and admitted before\s*\/\/\/ any is published\./, "System::step's doc");
  const ledgerDoc = cite("crates/fs-system/src/ledger.rs", /Components write no accounting code\. Every account is kept in\s*\/\/! double-double/, "the ledger's header");
  const proposeDoc = cite("crates/fs-ports/src/component.rs", /fn propose\(/, "Component::propose");
  const trait = cite("crates/fs-ports/src/component.rs", /pub trait Component\b/, "the Component trait");
  const plan = show("crates/fs-system/src/system/plan.rs");
  const tear = [...find(plan, /pub enum TearStrategy \{([\s\S]*?)\n\}/, "TearStrategy")[1]!.matchAll(/\n    (\w+),/g)].map((m) => m[1]!);
  const registry = cite("crates/fs-system/src/lowering/registry.rs", /pub fn register_part_verified\b/, "the registry's oracle gate");
  const wasm = cite("crates/fs-runtime-wasm/src/lib.rs", /#!\[forbid\(unsafe_code\)\]/, "fs-runtime-wasm");
  const drivers = ["solve_stationary", "harmonic_response", "modal_analysis", "trajectory_adjoint"].filter((n) => grepAt("HEAD", String.raw`pub fn ${n}\b`, "crates/fs-system/src").length);
  if (drivers.length !== 4) throw Error("fs-system's analysis drivers have moved: update src/physics.ts");
  return { systemDoc, stepDoc, ledgerDoc, proposeDoc, trait, tear, registry, wasm, drivers, slots: catalogue.slots, groups: catalogue.groups, stages, contractVersion };
})();

/* =====================================================================================================================
 * 6. Compose, don't enumerate: the pairing ratchet over its history, beside the Components over the same commits
 * ===================================================================================================================*/
export interface RatchetPoint {
  sha: string;
  date: string;
  subject: string;
  withFns: number;
  lines: number;
  /** Physics Components at that commit, counted as the hero counts them: every Component but the browser demos' own. */
  components: number;
  /** The commit the page is built from, added after the ratchet's own commits. */
  head?: boolean;
}
export const RATCHET_FILE = "enumeration-ratchet.json";
/** The physics Components at a commit: chapter 01's rule, without the browser demos' own (the hero's count). */
const physicsAt = (rev: string) => implsAt(rev).filter((i) => bucketOf(i) !== "APP").length;
// The cache is keyed by the commit and by the counting code; the rule and the tables it reads live outside the
// function, so their text is part of the key too, and editing them counts again.
const RULE_KEY = Bun.hash([IMPL, TEST_PATH.source, JSON.stringify(TYPE_TABLE), JSON.stringify(CRATE_DEFAULT), implsAt.toString(), bucketOf.toString()].join("\n")).toString(16).slice(0, 8);
export const ratchet = cached(`ratchet-${RULE_KEY}`, () => {
  const log = git("log", "--format=%H%x09%cs%x09%s", "HEAD", "--", RATCHET_FILE).trim().split("\n").filter(Boolean).reverse();
  const points: RatchetPoint[] = [];
  for (const row of log) {
    const [sha, date, subject] = row.split("\t") as [string, string, string];
    const j = JSON.parse(git("show", `${sha}:${RATCHET_FILE}`)) as Record<string, unknown>;
    // The first version counted with an earlier rule (schema v1); the page draws the rule that is enforced now.
    if (j.schema !== "frankensim-enumeration-ratchet-v2") continue;
    const w = j["fs-couple.with_fns"];
    const l = j["fs-couple.lines"];
    if (typeof w !== "number" || typeof l !== "number") throw Error(`${RATCHET_FILE} at ${sha.slice(0, 10)} has no fs-couple counts`);
    points.push({ sha: sha.slice(0, 10), date, subject, withFns: w, lines: l, components: physicsAt(sha) });
  }
  // The commit the page is built from closes the line, when it is not itself the last change to the file.
  const last = points[points.length - 1];
  const headSha = git("rev-parse", "HEAD").trim();
  if (last && !headSha.startsWith(last.sha)) {
    const j = JSON.parse(show(RATCHET_FILE)) as Record<string, number>;
    const [date, subject] = git("log", "-1", "--format=%cs%x09%s", "HEAD").trim().split("\t") as [string, string];
    points.push({ sha: headSha.slice(0, 10), date, subject, withFns: j["fs-couple.with_fns"]!, lines: j["fs-couple.lines"]!, components: physicsAt("HEAD"), head: true });
  }
  const rule = find(show("AGENTS.md"), /Between (\d{4}-\d\d-\d\d) and (\d{4}-\d\d-\d\d)\s+`crates\/fs-couple\/src` gained ([\d,]+) lines and lost ([\d,]+) that way\./, "AGENTS.md's pairing history");
  const agreed = find(show("AGENTS.md"), /Operating Rules From The (\d{4}-\d\d-\d\d) Review/, "AGENTS.md's operating rules")[1]!;
  return { points, agreed, before: { from: rule[1]!, to: rule[2]!, gained: rule[3]!, lost: rule[4]! } };
});
if (ratchet.points.length < 2) throw Error(`${RATCHET_FILE} has fewer than two versions under the current rule`);
if (ratchet.points[ratchet.points.length - 1]!.components !== componentTotals.physics) throw Error("The ratchet's last point and the hero count different physics Components");
export const ratchetFlat = ratchet.points.every((p) => p.withFns === ratchet.points[0]!.withFns);
export const migrations = show("data/validation/migration_ledger.jsonl").split("\n").filter((l) => l.trim()).length;

/* =====================================================================================================================
 * 7. One part, one card, three physics: the eddy-current brake
 * ===================================================================================================================*/
const BRAKE = "eddy_current_brake";
const brakeFsim = gallery.find((g) => g.id === BRAKE)?.text;
if (!brakeFsim) throw Error(`The gallery has no ${BRAKE}.fsim`);
const CARD = "data/matdb/seed-v1/nickel-200-annealed-special-metals-2006";
const cardProps = show(`${CARD}/properties.tsv`);
const cardManifest = show(`${CARD}/manifest.tsv`);
const scalar = (id: string) => {
  const m = find(cardProps, new RegExp(`^scalar\\t${id}\\t[^\\t]+\\t(\\w+)\\t([\\d.e+-]+)\\t([^\\t]+)\\t`, "m"), `the Nickel 200 card's ${id}`);
  return { property: m[1]!, value: Number(m[2]), unit: m[3]! };
};
const resistivity = (() => {
  const m = find(cardProps, /^curve\tresistivity\t[^\t]+\telectrical_resistivity\ttemperature\tK\tOhm\*m\t([^\t]+)\tlinear$/m, "the Nickel 200 card's resistivity curve");
  const points = m[1]!.split(",").map((p) => p.split(":").map(Number) as [number, number]);
  const v = find(cardProps, /^validity\tresistivity\ttemperature\t([\d.]+)\t([\d.]+)\tK$/m, "the resistivity's validity window");
  return { points, lo: Number(v[1]), hi: Number(v[2]) };
})();
/** σ(T) = 1/ρ(T), by the card's own linear interpolation, between the card's first and last knots (the build stops outside them). */
export const sigmaAt = (T: number) => {
  const p = resistivity.points;
  if (!(T >= p[0]![0] && T <= p[p.length - 1]![0])) throw Error(`σ(${T} K) is outside the Nickel 200 card's resistivity curve (${p[0]![0]}–${p[p.length - 1]![0]} K)`);
  // The segment whose upper knot is the first at or above T.
  const i = Math.min(p.length - 2, Math.max(0, p.findIndex((q, k) => k > 0 && T <= q[0]) - 1));
  const [t0, r0] = p[i]!;
  const [t1, r1] = p[i + 1]!;
  return 1 / (r0 + ((r1 - r0) * (T - t0)) / (t1 - t0));
};
const box = find(brakeFsim, /\(part "plate" :kind solid :geometry \(box ([\d.]+)m ([\d.]+)m ([\d.]+)m\)/, "the brake's plate")
  .slice(1)
  .map(Number) as [number, number, number];
const B = Number(find(brakeFsim, /\(source "magnet" [^)]*\(constant ([\d.]+)T\)\)/, "the brake's magnet")[1]);
const v0 = Number(find(brakeFsim, /:linear-velocity \(([\d.]+)m\/s/, "the plate's start speed")[1]);
const T0 = Number(find(brakeFsim, /:temperature ([\d.]+)K\)\)/, "the plate's start temperature")[1]);
const horizon = Number(find(brakeFsim, /\(time-plan :horizon ([\d.]+)s :dt ([\d.]+)s/, "the brake's time plan")[1]);
const dt = Number(find(brakeFsim, /\(time-plan :horizon ([\d.]+)s :dt ([\d.]+)s/, "the brake's time plan")[2]);
const speedLimit = Number(find(brakeFsim, /\(requirement "braked_speed" [^)]*:limit ([\d.]+)m\/s\)/, "the brake's speed requirement")[1]);
const physicsSet = find(brakeFsim, /:physics \(([a-z ]+)\) :fidelity (\w+)/, "the plate's physics");
const LOWER = "crates/fs-system/src/lowering/owners/eddy_brake.rs";
const lowering = {
  density: cite(LOWER, /query_material\(&mut recorder, 0, "density"/, "the brake's density query"),
  cp: cite(LOWER, /query_material\(&mut recorder, 0, cp_prop/, "the brake's specific-heat query"),
  resistivity: cite(LOWER, /pick_property_name\(card, &\["electrical_resistivity"/, "the brake's resistivity query"),
  volume: cite(LOWER, /let vol_m3 = plate_lx \* plate_ly \* thickness;/, "the plate volume"),
  mass: cite(LOWER, /let mass_kg = rho\.value \* vol_m3;/, "the plate mass"),
  capacity: cite(LOWER, /let capacity_j_k = mass_kg \* cp\.value;/, "the plate heat capacity"),
  feec: cite(LOWER, /2-D FEEC PlanarConduction::solve_with_motion G_em/, "the FEEC braking factor"),
  live: cite("crates/fs-em/src/conduction/eddy_brake_component.rs", /conductivity_and_slope/, "the live σ(T) refresh"),
  brakeC: cite(LOWER, /let brake = EddyCurrentBrake::from_card\(/, "the brake Component"),
  massC: cite(LOWER, /let mass = Mass::new\(mass_kg\)/, "the Mass Component"),
  capC: cite(LOWER, /let cap = HeatCapacity::new\(capacity_j_k\)/, "the HeatCapacity Component"),
};
const mesh = (() => {
  const src = show(LOWER);
  const nx = Number(find(src, /const DEFAULT_MESH_NX: usize = (\d+);/, "the brake's mesh")[1]);
  const ny = Number(find(src, /const DEFAULT_MESH_NY: usize = (\d+);/, "the brake's mesh")[1]);
  return { nx, ny };
})();
const rho = scalar("rho");
const cp = scalar("cp");
if (rho.property !== "density" || cp.property !== "specific_heat_capacity") throw Error("The Nickel 200 card's scalars have changed");
const volume = box[0] * box[1] * box[2];
const mass = rho.value * volume;
/** Starting temperatures for the fade: the file as written, then hotter plates, all inside the card's validity. */
const STARTS = [T0, 373.15, 473.15, 673.15];
for (const s of STARTS) if (s < resistivity.lo || s + 5 > resistivity.hi) throw Error(`${s} K is outside the card's resistivity window`);
export interface BrakeRun {
  start: number;
  speed: number[];
  temp: number[];
  end: number;
  rise: number;
  dissipated: number;
  residual: number;
  digest: string;
}
/** The brake, run by FrankenSim's browser runtime under Bun when the page is built: as written, then started hotter. */
export const brakeRuns: BrakeRun[] = STARTS.map((start) => {
  const fsim = start === T0 ? brakeFsim : brakeFsim.replace(`:temperature ${T0}K))`, `:temperature ${start}K))`);
  if (start !== T0 && fsim === brakeFsim) throw Error("The brake's start temperature could not be rewritten");
  const session = `brake-${start}`;
  const loaded = ask({ op: "load", session, ...loadDevice(BRAKE, { fsim }) });
  if (!loaded.ok) throw Error(`The engine refused ${BRAKE} at ${start} K: ${JSON.stringify(loaded.refusal)}`);
  const steps = Math.round(horizon / dt);
  const run = ask({ op: "run", session, steps, dt, probes: ["plate_vel", "plate_temp"], digest: true });
  if (!run.ok) throw Error(`The engine stopped ${BRAKE} at ${start} K: ${JSON.stringify(run.refusal)}`);
  const ledger = ask({ op: "ledger", session }) as { ok: boolean; ledger?: { totals: { dissipated_j: number; energy_residual_j: number } } };
  ask({ op: "free", session });
  const speed = [v0, ...(run.trace as Record<string, Float64Array>).plate_vel!];
  const temp = [start, ...(run.trace as Record<string, Float64Array>).plate_temp!];
  if (!ledger.ok || !ledger.ledger) throw Error("The engine gave no ledger for the brake");
  return {
    start,
    speed,
    temp,
    end: speed[speed.length - 1]!,
    rise: temp[temp.length - 1]! - start,
    dissipated: ledger.ledger.totals.dissipated_j,
    residual: ledger.ledger.totals.energy_residual_j,
    digest: (run as unknown as { digest: { hex: string } }).digest.hex,
  };
});
{
  const [first, ...hotter] = brakeRuns;
  if (!(first!.end < speedLimit)) throw Error(`The brake as written no longer brakes below ${speedLimit} m/s`);
  hotter.forEach((r, i) => {
    if (!(r.end > (i ? hotter[i - 1]! : first!).end)) throw Error("A hotter plate no longer leaves faster: the fade the page shows is gone");
  });
}
export const brake = {
  file: `examples/assemblies/${BRAKE}.fsim`,
  card: { dir: CARD, citation: find(cardManifest, /^citation\t([^\n;]+)/m, "the card's citation")[1]!.trim(), rho, cp, resistivity },
  box,
  B,
  v0,
  T0,
  horizon,
  dt,
  speedLimit,
  physics: physicsSet[1]!.split(" "),
  fidelity: physicsSet[2]!,
  volume,
  mass,
  capacity: mass * cp.value,
  kinetic: 0.5 * mass * v0 * v0,
  mesh,
  lowering,
  runs: brakeRuns,
};

/* =====================================================================================================================
 * 8. The lowering registry: which Components a clause becomes (docs/ASSEMBLY_REFERENCE.md's generated tables)
 * ===================================================================================================================*/
const reference = find(show("docs/ASSEMBLY_REFERENCE.md"), /<!-- BEGIN GENERATED: lowering-registry -->([\s\S]*?)<!-- END GENERATED: lowering-registry -->/, "the lowering registry")[1]!;
const typeName = (path: string) => path.split("::").pop()!;
const lowered = (cell: string) => [...cell.matchAll(/`([\w:]+)`/g)].map((m) => typeName(m[1]!));
export const registry = {
  parts: [...reference.matchAll(/^\| `part:\((\w+), \{([\w, ]+)\}, (\w+)\)` \|[^\n]*\| ([^|\n]+) \|$/gm)].map((m) => ({ kind: m[1]!, physics: m[2]!.split(", "), rung: m[3]!, components: lowered(m[4]!) })),
  interfaces: [...reference.matchAll(/^\| `interface:\((\w+), family="([\w-]+)"\)` \|[^\n]*\| ([^|\n]+) \|$/gm)].map((m) => ({ kind: m[1]!, family: m[2]!, components: lowered(m[3]!) })),
};
if (!registry.parts.length || !registry.interfaces.length) throw Error("docs/ASSEMBLY_REFERENCE.md's registry tables have changed shape");

/**
 * Domains with Components behind the contract that no clause of a description lowers to yet (none of their types is
 * named anywhere in the registry's generated tables: parts, interfaces, joints, owner groups, acoustic families,
 * builtins), and so in no gallery device. Aerodynamics' first Component, a rotor, landed so on 2026-12-07, and was
 * lowered from descriptions the same day. With the Cargo features, if any, that gate every one of the domain's
 * Components. Chapter 01's disclosure says so; with no such domain, it says nothing.
 */
export const notYetLowered = (() => {
  const reached = new Set([...reference.matchAll(/`[a-z_]+(?:::[A-Za-z_0-9]+)+`/g)].map((m) => typeName(m[0].slice(1, -1))));
  if (!["Mass", "HeatCapacity", "SampledController"].every((t) => reached.has(t))) throw Error("docs/ASSEMBLY_REFERENCE.md's registry tables no longer name their Component types as paths");
  /** The `feature = "…"` gate on the module an impl's file belongs to, in its crate's lib.rs. */
  const featureOf = (i: Impl) => {
    const m = /^(crates\/[^/]+\/src)\/([^/.]+)/.exec(i.path);
    if (!m || m[2] === "lib") return undefined;
    const lib = tracked(`${m[1]}/lib.rs`).length ? show(`${m[1]}/lib.rs`) : "";
    return new RegExp(`#\\[cfg\\(feature = "([\\w-]+)"\\)\\]\\s*pub(?:\\([\\w ]+\\))? mod ${m[2]};`).exec(lib)?.[1];
  };
  // Only domains no gallery device touches either: acoustics' radiation Component is not lowered, but the drum's
  // microphones bring acoustics into a device another way.
  const inGallery = (d: Domain) => devices.some((dev) => dev.doms.some((g) => GWORDS[g].sector === d.id));
  return domains
    .filter((d) => d.components && !d.types.some((t) => reached.has(t)) && !inGallery(d))
    .map((d) => {
      const gates = impls.filter((i) => bucketOf(i) === d.id).map(featureOf);
      return { domain: d, features: gates.every(Boolean) ? [...new Set(gates as string[])] : [] };
    });
})();
const brakeSlot = registry.parts.find((p) => p.kind === "solid" && p.rung === brake.fidelity && p.physics.length === brake.physics.length && brake.physics.every((x) => p.physics.includes(x)));
if (!brakeSlot || brakeSlot.components.join() !== "EddyCurrentBrake,Mass,HeatCapacity") throw Error(`The brake's slot no longer lowers to EddyCurrentBrake, Mass and HeatCapacity: ${brakeSlot?.components.join(", ")}`);
export const brakeComponents = brakeSlot.components;

/** One description, clause by clause: each part, interface and probe, the registry slot it lands in and what it becomes. */
export interface TraceRow {
  clause: string;
  name: string;
  /** The clause as the figure shows it: its head and the words the registry dispatches on, the rest elided (…). */
  shown: string;
  slot: string;
  components: string[];
  /** The gallery domains this clause brings in. */
  doms: G[];
}
export function lowerTrace(id: string): TraceRow[] {
  const d = devices.find((x) => x.id === id);
  if (!d) throw Error(`The gallery has no ${id}`);
  const clauses = d.text.split(/\n(?=  \()/).map((c) => c.trim());
  const rows: TraceRow[] = [];
  for (const c of clauses) {
    const part = /^\(part "([^"]+)" :kind ([\w-]+)/.exec(c);
    const iface = /^\(interface "([^"]+)" :kind ([\w-]+)/.exec(c);
    const probe = /^\(probe "([^"]+)" :kind ([\w-]+)/.exec(c);
    if (part) {
      const kind = part[2]!.replaceAll("-", "_");
      const phys = find(c, /:physics \(([a-z ]+)\)/, `${id}'s part ${part[1]}`);
      const physics = phys[1]!.split(" ");
      const fid = find(c, /:fidelity (?:\((\w[\w-]*)[^)]*\)|(\w[\w-]*))/, `${id}'s part ${part[1]}`);
      const rung = (fid[1] ?? fid[2]!).replaceAll("-", "_");
      const slot = registry.parts.find((p) => p.kind === kind && p.rung === rung && p.physics.length === physics.length && physics.every((x) => p.physics.includes(x)));
      if (!slot) throw Error(`${id}'s part ${part[1]} (${kind}, {${physics}}, ${rung}) has no slot in the registry tables`);
      const shown = `${part[0]} … ${phys[0]} ${fid[0]} …)`;
      rows.push({ clause: "part", name: part[1]!, shown, slot: `part:(${kind}, {${slot.physics.join(", ")}}, ${rung})`, components: slot.components, doms: deviceDomains(c, id) });
    } else if (iface) {
      const kind = iface[2]!.replaceAll("-", "_");
      const fam = /:family "([\w-]+)"/.exec(c);
      const family = fam?.[1] ?? iface[2]!;
      const slot = registry.interfaces.find((p) => p.kind === kind && p.family === family);
      if (!slot) throw Error(`${id}'s interface ${iface[1]} (${kind}, ${family}) has no slot in the registry tables`);
      const ends = /^\(interface "[^"]+" :kind [\w-]+( :a "[^"]+" :b "[^"]+")?/.exec(c)![0];
      const shown = `${ends}${fam ? ` ${fam[0]}` : ""}${c.length > ends.length + 1 ? " …)" : ")"}`;
      rows.push({ clause: "interface", name: iface[1]!, shown, slot: `interface:(${kind}, "${family}")`, components: slot.components, doms: deviceDomains(c, id) });
    } else if (probe) {
      const head = /^\(probe "[^"]+" :kind [\w-]+( :target "[^"]+")?/.exec(c)![0];
      rows.push({ clause: "probe", name: probe[1]!, shown: `${head} …)`, slot: `probe:${probe[2]}`, components: [], doms: deviceDomains(c, id) });
    }
  }
  return rows;
}

/* =====================================================================================================================
 * 9. The hero's numbers
 * ===================================================================================================================*/
export const proof = {
  domainsOnKernel,
  domainsWithCode,
  components: componentTotals.physics,
  pairs: pairs.length,
  possiblePairs,
  devices: devices.length,
  cards: corpus.cards,
};
