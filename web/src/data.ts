/**
 * Every number on the site, read from the FrankenSim checkout when the site is built. Nothing here is typed in.
 *
 * FRANKENSIM_DIR names the checkout (default ~/projects/frankensim). It is only read, never written. Files come
 * from one commit, REV below ("HEAD" in the comments: HEAD as the build starts, or FRANKENSIM_REV), through git (`git
 * show REV:path`, `git diff-tree` of REV against the empty tree, `git grep … REV`), never from the working tree or the index, so uncommitted edits in the checkout do not reach the page. Each reader checks the shape of what it reads and
 * stops the build when a file has changed in a way the page cannot follow.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { aeronuc } from "./aeronuc";

export const fsimDir = resolve(process.env.FRANKENSIM_DIR ?? join(process.env.HOME ?? "", "projects/frankensim"));
if (!existsSync(join(fsimDir, ".git"))) throw Error(`${fsimDir} is not a FrankenSim checkout (set FRANKENSIM_DIR)`);

const decoder = new TextDecoder();
export function git(...args: string[]): string {
  const p = Bun.spawnSync(["git", "-C", fsimDir, ...args], { stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) throw Error(`git ${args.join(" ")}: ${decoder.decode(p.stderr)}`);
  return decoder.decode(p.stdout);
}
/**
 * The commit every number is read from: HEAD as this process starts (or FRANKENSIM_REV, a commit to build from instead:
 * a full or short hash, a tag or any name git resolves to one commit), resolved once to its full hash. FrankenSim's
 * main moves every few minutes; read at "HEAD" on every call, one build could mix two commits. Passed on through the
 * environment to the engine's bundler (engine/devices.ts), and recorded in build.json, from which src/check.ts and
 * src/stills.ts take the commit a build was made from.
 */
export const REV = (() => {
  const want = process.env.FRANKENSIM_REV?.trim() || "HEAD";
  const p = Bun.spawnSync(["git", "-C", fsimDir, "rev-parse", "--verify", "--end-of-options", `${want}^{commit}`], { stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) throw Error(`${want === "HEAD" ? "HEAD" : `FRANKENSIM_REV=${want}`} names no single commit in ${fsimDir}: ${decoder.decode(p.stderr).trim()}`);
  const rev = decoder.decode(p.stdout).trim();
  // src/check.ts and src/stills.ts read a finished build, at the commit its build.json records (FRANKENSIM_BUILT): an
  // explicit FRANKENSIM_REV naming another one is refused here, before anything is read at it.
  const built = process.env.FRANKENSIM_BUILT?.trim();
  if (built && built !== rev) throw Error(`The build was made from frankensim@${built.slice(0, 10)}, but FRANKENSIM_REV=${want} names ${rev.slice(0, 10)}: unset FRANKENSIM_REV to read the build's own commit, or build again`);
  return rev;
})();
process.env.FRANKENSIM_REV = REV;
/** A file as committed at REV ("HEAD" in the comments: the commit the build started at). */
export const show = (path: string) => git("show", `${REV}:${path}`);
/** The empty tree: HEAD's files are listed as a diff against it, which takes git's pathspecs (`ls-tree` does not). */
const EMPTY_TREE = git("hash-object", "-t", "tree", "/dev/null").trim();
/** Paths committed at HEAD matching a pathspec (not the index's: a staged file is not committed yet). */
export const tracked = (...specs: string[]) => git("diff-tree", "-r", "-z", "--name-only", "--no-commit-id", EMPTY_TREE, REV, "--", ...specs).split("\0").filter(Boolean);
/** Many committed files in one git process. */
export function showMany(paths: string[]): Map<string, string> {
  const input = paths.map((p) => `${REV}:${p}`).join("\n") + "\n";
  const p = Bun.spawnSync(["git", "-C", fsimDir, "cat-file", "--batch"], { stdin: new TextEncoder().encode(input), stdout: "pipe" });
  const bytes = p.stdout;
  const out = new Map<string, string>();
  let at = 0;
  for (const path of paths) {
    const nl = bytes.indexOf(10, at);
    const header = decoder.decode(bytes.subarray(at, nl));
    const size = Number(header.split(" ")[2]);
    if (!/ blob \d+$/.test(header)) throw Error(`git cat-file: ${path}: ${header}`);
    out.set(path, decoder.decode(bytes.subarray(nl + 1, nl + 1 + size)));
    at = nl + 1 + size + 1;
  }
  return out;
}
export const json = <T>(path: string) => JSON.parse(show(path)) as T;
const jsonl = <T>(path: string) =>
  show(path)
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as T);
/** The one match of a pattern in a file's text, or the build stops: a sentence the page quotes has changed. */
export function find(text: string, re: RegExp, what: string): RegExpExecArray {
  const m = re.exec(text);
  if (!m) throw Error(`${what}: the pattern ${re} no longer matches; update src/data.ts`);
  return m;
}
const num = (s: string) => Number(s.replaceAll(",", ""));

/* ---------- The commit ---------- */
const [sha, date, subject] = git("log", "-1", "--format=%H%n%cI%n%s", REV).split("\n") as [string, string, string];
export const head = { sha, short: sha.slice(0, 10), date: date.slice(0, 10), subject };

/* ---------- What GitHub serves ---------- */
/**
 * The pages link into the repository on GitHub, which serves the branch HEAD tracks, not this checkout. When HEAD is
 * on that branch (as last fetched), `published` is null and every link is exact. When it is not yet (on 2026-12-07
 * FrankenSim's local main and GitHub's main had diverged), the links bend rather than break (layout.ts): a path GitHub
 * lacks links to the nearest folder it has, a line link to a file whose text differs there drops its line, and a
 * commit GitHub lacks links to the branch's history. The first build after a push links exactly again.
 */
export const published = (() => {
  const run = (...a: string[]) => Bun.spawnSync(["git", "-C", fsimDir, ...a], { stdout: "pipe", stderr: "pipe" });
  const up = run("rev-parse", "--abbrev-ref", "HEAD@{upstream}");
  const ref = (up.exitCode === 0 && decoder.decode(up.stdout).trim()) || "origin/main";
  if (run("rev-parse", "--verify", "-q", ref).exitCode !== 0) return null;
  if (run("merge-base", "--is-ancestor", REV, ref).exitCode === 0) return null;
  const ids = (rev: string) => {
    const m = new Map<string, string>();
    for (const rec of git("ls-tree", "-r", "-z", rev).split("\0")) {
      const tab = rec.indexOf("\t");
      if (tab > 0) m.set(rec.slice(tab + 1), rec.slice(0, tab).split(" ")[2]!);
    }
    return m;
  };
  const files = ids(ref);
  const headIds = ids(REV);
  const dirs = new Set([...files.keys()].flatMap((p) => p.split("/").slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join("/"))));
  const has = new Map<string, boolean>();
  /** Whether GitHub's branch has this commit. */
  const hasCommit = (sha: string) => {
    if (!has.has(sha)) has.set(sha, run("merge-base", "--is-ancestor", sha, ref).exitCode === 0);
    return has.get(sha)!;
  };
  return { ref, files, dirs, headIds, hasCommit };
})();
const firstCommit = git("rev-list", "--max-parents=0", REV).trim().split("\n").pop()!;
export const history = {
  commits: Number(git("rev-list", "--count", REV).trim()),
  since: git("log", "-1", "--format=%cI", firstCommit).trim().slice(0, 10),
};

/* Counts that take git a few seconds over the whole tree are kept in .cache/ (not committed), per commit and per
 * the code that counts them, so an edit to that code counts again. */
const cacheDir = resolve(import.meta.dir, "../.cache");
export function cached<T>(name: string, make: () => T): T {
  const file = join(cacheDir, `${name}-${head.short}-${Bun.hash(make.toString()).toString(16).slice(0, 8)}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as T;
  const value = make();
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(file, JSON.stringify(value));
  return value;
}

/* ---------- The repository's own facts (README's generated block and doc-facts-inventory.json) ---------- */
const readme = show("README.md");
const factsBlock = find(readme, /<!-- BEGIN GENERATED FRANKENSIM DOC FACTS -->([\s\S]*?)<!-- END GENERATED FRANKENSIM DOC FACTS -->/, "README facts block")[1]!;
const row = (label: string) => find(factsBlock, new RegExp(`\\| ${label.replace(/[.*+?^${}()|[\]\\`]/g, "\\$&")} \\| ([^|\\n]+)\\|`), `README facts: ${label}`)[1]!.trim();
const layerRow = row("`fs-*` layer inventory");
export const layers = Object.fromEntries([...layerRow.matchAll(/`(\w+)=(\d+)`/g)].map((m) => [m[1]!, Number(m[2])])) as Record<string, number>;
const inventory = json<{ manifests: string[]; contracts: string[]; integration_tests: string[] }>("doc-facts-inventory.json");
export const workspace = {
  native: Number(row("Native workspace `fs-*` crates")),
  standalone: Number(row("Standalone `fs-*` workspaces").split(" ")[0]),
  crates: inventory.manifests.length,
  contracts: inventory.contracts.length,
  integrationTests: inventory.integration_tests.length,
};
if (Number(row("Tracked `fs-*` crate directories")) !== workspace.crates) throw Error("README and doc-facts-inventory.json disagree on the crate count");
if (Object.values(layers).reduce((a, b) => a + b, 0) !== workspace.crates) throw Error("The layer inventory does not add up to the crate count");

/** A crate as its Cargo.toml at HEAD describes it. */
export interface Crate {
  name: string;
  /** Its folder in the repository, e.g. crates/fs-ports. */
  dir: string;
  layer: string;
  description: string;
  /** The fs-* crates it depends on at run time ([dependencies], and target-specific ones). */
  fsDeps: string[];
  /** Its other run-time dependencies. */
  extDeps: string[];
  /** Built on its own (a [workspace] of its own) rather than as a member of the root workspace. */
  standalone: boolean;
  contract: boolean;
}
/** A crate's Cargo.toml, read by a TOML parser, so that every way TOML allows of writing a table or a key is read. */
interface Manifest {
  package?: { name?: unknown; description?: unknown; metadata?: { frankensim?: { layer?: unknown; description?: unknown } } };
  dependencies?: Record<string, unknown>;
  target?: Record<string, { dependencies?: Record<string, unknown> }>;
  workspace?: unknown;
}
/** A path dependency inside the crate's own folder (fs-diaphragm-live's fma-shim) is part of the crate, not another one. */
const ownPart = (dep: unknown) => typeof dep === "object" && dep !== null && "path" in dep && !String(dep.path).startsWith("..");
/** Its run-time dependencies: [dependencies] and every target's. */
const runtimeDeps = (toml: Manifest) => [
  ...new Set(
    [toml.dependencies, ...Object.values(toml.target ?? {}).map((t) => t.dependencies)].flatMap((t) =>
      Object.entries(t ?? {})
        .filter(([, dep]) => !ownPart(dep))
        .map(([name]) => name),
    ),
  ),
];
/** The layers a crate's manifest may name: the README's layer inventory. */
const LAYER_IDS = new Set(Object.keys(layers));
/** Each crate's layer, description and run-time dependencies, from its Cargo.toml at HEAD. */
export const crates: Crate[] = (() => {
  const files = showMany(inventory.manifests);
  const contracts = new Set(inventory.contracts.map((c) => c.replace(/\/CONTRACT\.md$/, "")));
  const out = inventory.manifests.map((m) => {
    const toml = Bun.TOML.parse(files.get(m)!) as Manifest;
    const deps = runtimeDeps(toml);
    const dir = m.replace(/\/Cargo\.toml$/, "");
    const name = toml.package?.name;
    const layer = toml.package?.metadata?.frankensim?.layer;
    // A few manifests keep their description under [package.metadata.frankensim] instead.
    const text = toml.package?.description ?? toml.package?.metadata?.frankensim?.description ?? "";
    if (typeof name !== "string" || typeof layer !== "string" || !LAYER_IDS.has(layer) || typeof text !== "string")
      throw Error(`${m}: no name, a layer outside ${[...LAYER_IDS].join(" ")}, or a description that is not text; update src/data.ts`);
    return {
      name,
      dir,
      layer,
      // The Wright Flyer demo is kept off the site entirely (the owner's decision, 2026-12-07): its two crates, fs-flyer
      // and its browser binding fs-flyer-wasm, are listed by name only, and another description that names it ("… for
      // the Wright Flyer") is shown without those words. The build stops on a description that still names it.
      // A description that lists a building trade among its examples ("… mufflers, HVAC and waveguides …") is shown
      // without it: those words name private projects, which the site never names (check.ts scans for them).
      description: /^fs-flyer(?:-wasm)?$/.test(name) ? "" : text.replace(/\s*(?:for|of) the Wright Flyer/gi, "").replace(/, HVAC and /g, " and "),
      fsDeps: deps.filter((d) => d.startsWith("fs-")),
      extDeps: deps.filter((d) => !d.startsWith("fs-")),
      standalone: toml.workspace !== undefined,
      contract: contracts.has(dir),
    };
  });
  for (const c of out) if (/wright|flyer/i.test(c.description)) throw Error(`${c.dir}/Cargo.toml's description names the Wright Flyer, which the site does not show: update src/data.ts`);
  for (const c of out) if (/\bhvac\b|roofing|plumbing|sitework/i.test(c.description)) throw Error(`${c.dir}/Cargo.toml's description names a building trade the site keeps off its pages: update src/data.ts`);
  // Each layer's crates, counted from the manifests, must be the README's layer inventory.
  for (const l of LAYER_IDS) {
    const n = out.filter((c) => c.layer === l).length;
    if (n !== layers[l]) throw Error(`${n} manifests name layer ${l}; the README's layer inventory says ${layers[l]}`);
  }
  return out;
})();

/** `#[test]` functions and plug-in physics parts (`impl … Component for …` outside test files), at HEAD. */
export const counts = cached("counts", () => {
  const tests = git("grep", "-P", "-c", "^\\s*#\\[test\\]", REV, "--", "crates")
    .split("\n")
    .filter(Boolean)
    .reduce((n, l) => n + Number(l.slice(l.lastIndexOf(":") + 1)), 0);
  const impls = git("grep", "-P", "-n", "^\\s*impl\\b.*\\bComponent for\\b", REV, "--", "crates/*.rs", ":!crates/*/tests/*", ":!*_tests.rs", ":!*/tests.rs")
    .split("\n")
    .filter(Boolean);
  const componentCrates = new Set(impls.map((l) => l.split("/")[1]));
  return { tests, components: impls.length, componentCrates: componentCrates.size };
});

/** Cited material data sheets (one folder each in the seed database) and packed card files. */
export const cards = {
  // `:(glob)`: a `*` stays within one folder (a plain pathspec's `*` would also match a manifest further down).
  sheets: tracked(":(glob)data/matdb/seed-v1/*/manifest.tsv").length,
  packs: tracked("*.fsmcdpk", "*.fsintpk", "*.fsmatpk").length,
};

const cliSource = show("crates/fs-cli/src/lib.rs");
const verbs = [...new Set([...cliSource.matchAll(/verb == "([a-z0-9-]+)"/g)].map((m) => m[1]!))];
export const cli = { verbs: verbs.length, kitchenVerbs: verbs.filter((v) => v.startsWith("kitchen-")).length, names: verbs };

export const contractVersion = Number(find(show("crates/fs-ports/src/component.rs"), /pub const COMPONENT_CONTRACT_VERSION: u16 = (\d+);/, "Component contract version")[1]);
const schemaPolicy = json<{ frozen: { id: string; current_version: string }[] }>("schema-policy.json");
export const fsimVersion = Number(schemaPolicy.frozen.find((f) => f.id === "project.fsim")?.current_version);
if (!Number.isInteger(fsimVersion)) throw Error("schema-policy.json no longer gives project.fsim's current version as a whole number");

/* ---------- The tracker ---------- */
interface Bead {
  status: string;
  issue_type: string;
}
export const beads = (() => {
  const all = jsonl<Bead>(".beads/issues.jsonl").filter((b) => b.status !== "tombstone");
  const by = (s: string) => all.filter((b) => b.status === s).length;
  return { total: all.length, closed: by("closed"), open: by("open"), inProgress: by("in_progress"), epics: all.filter((b) => b.issue_type === "epic").length };
})();

/* ---------- Maturity ---------- */
interface Capability {
  id: string;
  title: string;
  level: string;
  crates: string[];
  last_review: string;
}
interface Promotion {
  capability: string;
  from: string;
  to: string;
  date: string;
  reason: string;
}
const maturityFile = json<{ capabilities: Capability[]; promotion_events: Promotion[] }>("capability-maturity.json");
/** The public names of the maturity levels. L1 (MATURITY_LEVELS.md's "experimental") reads as "In development". */
export const LEVEL_NAMES: Record<string, string> = { L1: "In development", L2: "Verified", L3: "Integrated", L4: "Validated", L5: "Supported" };
export const maturity = (() => {
  const caps = maturityFile.capabilities;
  const levels = Object.fromEntries(Object.keys(LEVEL_NAMES).map((l) => [l, caps.filter((c) => c.level === l).length])) as Record<string, number>;
  // The first promotion to L4: the page calls its capability the first at that level.
  const top = maturityFile.promotion_events.filter((e) => e.to === "L4").sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!top) throw Error("capability-maturity.json records no promotion to L4");
  const fitted = find(top.reason, /\b(zero|no|\d+) fitted parameters?\b/, "the L4 promotion's fitted parameters")[1]!;
  return {
    capabilities: caps.length,
    levels,
    promotions: maturityFile.promotion_events.length,
    validated: { id: top.capability, date: top.date, fitted: fitted === "zero" || fitted === "no" ? 0 : Number(fitted) },
    caps,
  };
})();

/* ---------- Comparisons with published experiments (Level C) ---------- */
interface LevelC {
  dataset_id: string;
  capability_id: string;
  metric: string;
  regime: string;
  verdict: string;
  grid_convergence_rel: number;
  model_form_discrepancy: string;
  acceptance_envelope: { basis: string; min_allowed_rel: number; max_allowed_rel: number; observed_max_rel: number };
  points: Record<string, number | string>[];
  ladder?: { cells: number; resolution: string; max_rel_err: number; mean_nu_computed: number; wall_s: number; energy_balance_residual: number }[];
  lane_script: string;
}
export const LEVEL_C_FILE = "data/vv-corpus/level-c/receipts-v1.jsonl";
export const levelC = jsonl<LevelC>(LEVEL_C_FILE);
const dataset = (id: string) => {
  const r = levelC.find((x) => x.dataset_id === id);
  if (!r) throw Error(`${LEVEL_C_FILE} has no ${id}`);
  return r;
};
/** Points read from a receipt, every value a number, or the build stops: a field the page plots was renamed. */
const numbers = <T extends Record<string, number>>(id: string, rows: T[]) => {
  if (!rows.length || rows.some((p) => Object.values(p).some((v) => !Number.isFinite(v)))) throw Error(`${LEVEL_C_FILE}: ${id}'s points are not the numbers src/data.ts reads`);
  return rows;
};
export const fins = (() => {
  const r = dataset("pires-fonseca-2024-flat-strip-fins");
  const points = numbers(
    r.dataset_id,
    r.points.map((p) => ({
      re: Number(p.re),
      computed: Number(p.nu_computed),
      measured: Number(p.nu_measured),
      err: Number(p.rel_err),
      envelope: Number(p.envelope_rel),
    })),
  );
  const bias = find(r.model_form_discrepancy, /\+([\d.]+)% to \+([\d.]+)% positive Nu bias/, "fin model-form bias");
  return { ...r, points, ladder: r.ladder ?? [], bias: [Number(bias[1]), Number(bias[2])] as [number, number] };
})();
export const contact = (() => {
  const r = dataset("atkins-1964-al6061t6-vacuum-contact");
  const pressureKPa = numbers(r.dataset_id, [{ kpa: Number(r.points[0]?.pressure_pa) / 1000 }])[0]!.kpa;
  return { ...r, pressureKPa, run: String(r.points[0]!.run_id) };
})();
export const panel = (() => {
  const r = dataset("olson-hazell-1977-stiffened-panel");
  return { ...r, modes: numbers(r.dataset_id, r.points.map((p) => ({ mode: Number(p.mode), computed: Number(p.freq_hz), measured: Number(p.measured_hz), err: Number(p.rel_err), mac: Number(p.mac) }))) };
})();
export const experimentsPassed = levelC.filter((r) => r.verdict === "pass" && r.acceptance_envelope.observed_max_rel <= r.acceptance_envelope.max_allowed_rel).length;

/* ---------- The gallery: every description in examples/assemblies, and what came out of each ---------- */
export const RECEIPT_FILE = "examples/assemblies/summary-receipt.json";
type Num = number;
interface ReceiptEntry {
  errors?: Record<string, Num | Num[] | Record<string, unknown>>;
  verdict?: { id: string; outcome: string };
  [k: string]: unknown;
}
const receiptFile = json<{
  assemblies: Record<string, ReceiptEntry>;
  drills: { refusals: string[]; replay_audit_clean: boolean; resume_idempotent: boolean };
  no_claim: string;
  authority: string;
}>(RECEIPT_FILE);
export const receipt = {
  families: Object.keys(receiptFile.assemblies).length,
  refusals: receiptFile.drills.refusals.length,
  replayClean: receiptFile.drills.replay_audit_clean,
  resumeIdempotent: receiptFile.drills.resume_idempotent,
  passes: Object.entries(receiptFile.assemblies).filter(([, a]) => a.verdict?.outcome === "pass").map(([k]) => k),
};
const R = receiptFile.assemblies;
const e = (id: string, key: string) => {
  const v = R[id]?.errors?.[key];
  if (typeof v !== "number") throw Error(`${RECEIPT_FILE}: ${id}.errors.${key} is not a number`);
  return v;
};
const f = (id: string, key: string) => {
  const v = R[id]?.[key];
  if (typeof v !== "number") throw Error(`${RECEIPT_FILE}: ${id}.${key} is not a number`);
  return v;
};

/** Every energy residual the receipt records (joules), by assembly: the books of every run, closed. */
export const residuals = (() => {
  const out: { id: string; key: string; j: number }[] = [];
  for (const [id, a] of Object.entries(R)) {
    const walk = (o: Record<string, unknown>, prefix: string) => {
      for (const [k, v] of Object.entries(o)) {
        if (typeof v === "number" && /energy_residual_j$/.test(k)) out.push({ id, key: prefix + k, j: Math.abs(v) });
        else if (v && typeof v === "object" && !Array.isArray(v)) walk(v as Record<string, unknown>, `${prefix}${k}.`);
      }
    };
    walk((a.errors ?? {}) as Record<string, unknown>, "");
  }
  return out.sort((a, b) => b.j - a.j);
})();
/** The largest of them, with what it is a residual of: the heat that run gives off, from the receipt's own ratio. */
export const worstResidual = (() => {
  const w = residuals[0]!;
  const rel = (R[w.id]?.errors as Record<string, unknown> | undefined)?.[w.key.replace(/_j$/, "_rel")];
  if (typeof rel !== "number" || !(rel > 0)) throw Error(`${RECEIPT_FILE}: ${w.id} has the largest energy residual and no relative one: the page cannot say what it is a residual of`);
  const heat = w.j / rel;
  return { ...w, rel, heat: heat >= 1000 ? `${Math.round(heat / 1000)} kJ` : `${heat.toPrecision(2)} J` };
})();

/* The six assemblies whose results a later commit's message records (no receipt carries them yet). */
const GALLERY_COMMIT = "12c894febc";
const galleryMessage = git("show", "-s", "--format=%B", GALLERY_COMMIT);
const fromCommit = (id: string) => {
  const m = find(galleryMessage, new RegExp(`${id}\\s+\\(([\\d.e+-]+)\\s+(<=|>=)\\s+([\\d.e+-]+)\\s+(\\w+)\\)`), `commit ${GALLERY_COMMIT}: ${id}`);
  return { value: Number(m[1]), relation: m[2]!, limit: Number(m[3]), unit: m[4]! };
};
const galleryReadme = show("examples/assemblies/README.md");
const readmeRow = (file: string) => find(galleryReadme, new RegExp("^\\| `" + file.replace(".", "\\.") + "`.*$", "m"), `examples/assemblies/README.md row ${file}`)[0];

/**
 * Where a gallery tile's number comes from: a recorded run, a test's assertion, the file itself, or a run of the file by
 * FrankenSim's runtime when this site was built ("engine", src/aeronuc.ts).
 */
export type Origin = "receipt" | "commit" | "readme" | "test" | "file" | "engine";
export interface Result {
  /** The number, as the page prints it. */
  value: string;
  /** What it is, in a few words. */
  label: string;
  /** Against what: the closed form, the requirement, the other run. */
  note: string;
  origin: Origin;
  /**
   * When no recorded run of the device's own file stands behind the tile: a test builds a Rust copy of it instead
   * ("twin"), or no run of the file has recorded a result yet ("none"). Unset, the file itself was run and its result
   * recorded (by the gallery's run, a commit's run, or the device's own test).
   */
  run?: "twin" | "none";
  /** For a result from a commit message other than the gallery's (GALLERY_COMMIT): that commit, as `commitLine` gives it. */
  commit?: string;
}
const sci = (x: number, digits = 1) => {
  if (x === 0) return "0";
  const [m, p] = x.toExponential(digits).split("e") as [string, string];
  return `${m}×10^${Number(p)}`.replace("^-", "^−");
};
const fx = (x: number, d: number) => x.toFixed(d);
/** The rubber's time-temperature shift factor in each of the two mounts' runs (one receipt entry holds both). */
const rubberShift = (): [number, number] => {
  const errs = R.rubber_mount_creep?.errors as Record<string, Record<string, number>> | undefined;
  const a288 = errs?.rubber_288k?.a_t;
  const a298 = errs?.rubber_298k?.a_t;
  if (typeof a288 !== "number" || typeof a298 !== "number") throw Error(`${RECEIPT_FILE}: rubber_mount_creep a_t`);
  return [a288, a298];
};
/** The result each gallery device is best known by, read from where it is recorded (by file, else by family). */
const RESULTS: Record<string, () => Result> = {
  forced_oscillator: () => ({ value: sci(e("forced_oscillator", "modal_fd_hz")) + " Hz", label: "damped frequency vs closed form", note: "modal, harmonic, stationary and transient runs", origin: "receipt" }),
  two_body_conduction: () => ({ value: sci(e("two_body_conduction", "hot_temp_k")) + " K", label: "hot block vs closed form", note: `energy closes to ${sci(e("two_body_conduction", "energy_residual_j"))} J`, origin: "receipt" }),
  thermo_mech_slider: () => ({ value: sci(e("thermo_mech_slider", "energy_residual_j")) + " J", label: "energy residual", note: "friction heat routed into the thermal account", origin: "receipt" }),
  shear_film_pair: () => ({ value: sci(e("shear_film_pair", "ledger_accounts_rel")), label: "ledger accounts, relative", note: "viscous film heats the aluminium it shears", origin: "receipt" }),
  srm1453_slab: () => {
    const v = (R.srm1453_slab as { verdict?: { outcome: string; unmeasured_terms: string[] } } | undefined)?.verdict;
    if (v?.outcome !== "indeterminate" || v.unmeasured_terms.length !== 1) throw Error(`${RECEIPT_FILE}: srm1453_slab's verdict has changed: say what it is now`);
    return { value: "holds", label: "requirement verdict", note: `heat rate within ${sci(e("srm1453_slab", "heat_rate_rel"))} of the NIST card, but one error term is unmeasured`, origin: "receipt" };
  },
  two_mass_chain: () => {
    const r = R.two_mass_chain?.errors?.half_step_error_ratio;
    if (!Array.isArray(r)) throw Error("two_mass_chain.half_step_error_ratio");
    return { value: `${fx(Math.min(...r), 2)}×`, label: "error drop when the step halves", note: "second-order, as the integrator promises", origin: "receipt" };
  },
  gas_pressure_regulator: () => {
    const c = fromCommit("gas_pressure_regulator");
    const set = find(readmeRow("gas_pressure_regulator.fsim"), /commands a compression volume rate towards (\d+) kPa/, "regulator setpoint")[1];
    return { value: `${(c.value / 1000).toFixed(1)} kPa`, label: "nitrogen pressure under control", note: `the regulator's setpoint is ${set} kPa`, origin: "commit" };
  },
  gas_piston: () => ({ value: sci(e("gas_piston", "ruchardt_freq_rel")), label: "Rüchardt frequency vs closed form", note: "a gas spring under a steel piston", origin: "receipt" }),
  block_on_belt: () => ({
    value: `${fx(e("block_on_belt", "peak_slip_speed_m_s") * 1000, 1)} mm/s`,
    label: "peak slip in stick-slip",
    note: `work per cycle closes to ${sci(e("block_on_belt", "work_per_cycle_rel"))}`,
    origin: "receipt",
  }),
  rubber_mount_creep_288k: () => {
    const [a288, a298] = rubberShift();
    return { value: fx(a288, 3), label: "rubber's time shift factor at 288 K", note: `creeps ${fx(a288 / a298, 2)}× slower than at 298 K`, origin: "receipt" };
  },
  rubber_mount_creep_298k: () => {
    const [a288, a298] = rubberShift();
    return { value: fx(a298, 3), label: "rubber's time shift factor at 298 K", note: `${fx(a288 / a298, 2)}× faster creep than at 288 K`, origin: "receipt" };
  },
  servo_mass: () => ({ value: `${fx(e("servo_mass", "final_offset_m") * 1000, 3)} mm`, label: "PID settling offset", note: `position matches the loop written out to ${sci(e("servo_mass", "pos_m"))} m`, origin: "receipt" }),
  thermostat_pair: () => ({ value: `${fx(e("thermostat_pair", "final_offset_k"), 3)} K`, label: "thermostat's final offset", note: `${f("thermostat_pair", "clamped_samples")} samples at the heater's limit`, origin: "receipt" }),
  diaphragm_pressure_step: () => {
    const row = readmeRow("diaphragm_pressure_step.fsim");
    const m = find(row, /rang at `(\d+) Hz`.*frames `(\d+)` and `(\d+)`/, "open diaphragm pitch and arrivals");
    return { value: `${m[1]} Hz`, label: "taut film after a pressure step", note: `sound reaches the two microphones at frames ${m[2]} and ${m[3]}`, origin: "readme" };
  },
  diaphragm_pickups: () => {
    const row = readmeRow("diaphragm_pickups.fsim");
    const m = find(row, /errors were below `([\d.e-]+) Pa` across `(\d+) frames`/, "opposing microphone errors");
    return { value: `< ${sci(Number(m[1]), 0)} Pa`, label: `peak error over ${Number(m[2]).toLocaleString("en-US")} frames`, note: "add the signals to recover pressure, subtract them for a figure-eight pickup", origin: "readme" };
  },
  diaphragm_gas_spring: () => {
    const row = readmeRow("diaphragm_gas_spring.fsim");
    const m = find(row, /raised the frequency to `(\d+) Hz`.*pressure change was `([\d.]+) Pa`/, "sealed diaphragm pitch and pressure");
    return { value: `${m[1]} Hz`, label: "film backed by sealed nitrogen", note: `the gas acts as a spring with a peak pressure change of ${m[2]} Pa`, origin: "readme" };
  },
  pneumatic_coupling: () => {
    const row = readmeRow("pneumatic_coupling.fsim");
    const m = find(row, /drives gave `(\d+) Hz`.*Reversing one drive gave `(\d+) Hz`/, "coupled diaphragm pitches");
    return { value: `${m[2]} Hz`, label: "two films moving apart and back", note: `the films move together at ${m[1]} Hz without compressing the gas`, origin: "readme" };
  },
  drum_strike: () => {
    const a = R.drum_strike?.arrival_samples as Record<string, number> | undefined;
    if (!a || typeof a.batter !== "number" || typeof a.expected_tof !== "number") throw Error("drum_strike.arrival_samples");
    return { value: `sample ${a.batter}`, label: "sound reaches the microphone", note: `time of flight predicts ${fx(a.expected_tof, 1)}`, origin: "receipt" };
  },
  steel316_heated_bar: () => {
    const c = fromCommit("steel316_heated_bar");
    const start = Number(find(show("examples/assemblies/steel316_heated_bar.fsim"), /:temperature ([\d.]+)K/, "steel316 start temperature")[1]);
    const m = find(readmeRow("steel316_heated_bar.fsim"), /rises by `(\d+) \/ \(([\d.]+) × ([\d.]+) × ([\d.]+)\)` K/, "steel316 closed form");
    const closed = Number(m[1]) / (Number(m[2]) * Number(m[3]) * Number(m[4]));
    return { value: `+${fx(c.value - start, 3)} K`, label: "mean rise from a 20 J pulse", note: `closed form: ${fx(closed, 4)} K`, origin: "commit" };
  },
  nonmatching_thermal_pair: () => ({
    value: `${fx(e("nonmatching_thermal_pair", "fe_crossed_heat_rel") * 100, 2)}%`,
    label: "finite elements vs exact crossing heat",
    note: `a lumped model misses by ${fx(e("nonmatching_thermal_pair", "lumped_crossed_heat_rel") * 100, 0)}% at Biot ${fx(f("nonmatching_thermal_pair", "biot_number"), 1)}`,
    origin: "receipt",
  }),
  elevator: () => ({
    value: `${fx((f("elevator", "plate_top_m") + e("elevator", "penetration_m")) * 1000, 2)} mm`,
    label: "fall before the pawl catches",
    note: "geometry and Hertz contact decide it",
    origin: "receipt",
  }),
  balance_hairspring: () => ({ value: `${fx(f("balance_hairspring", "beat_hz"), 3)} Hz`, label: "free balance frequency", note: "from the spring's geometry and steel card", origin: "receipt" }),
  pocket_watch_escapement: () => ({
    value: `${fx(f("pocket_watch_escapement", "beat_hz"), 3)} Hz`,
    label: "escapement beat",
    note: `free balance ${fx(f("pocket_watch_escapement", "free_hz"), 3)} Hz; the escapement shifts it`,
    origin: "receipt",
  }),
  gas_piston_double_acting: () => {
    const t = R.gas_piston_double_acting?.antiphase_temp_k as Record<string, number> | undefined;
    if (!t || typeof t.right_max !== "number" || typeof t.left_min !== "number") throw Error("gas_piston_double_acting.antiphase_temp_k");
    return { value: `${fx(t.right_max - t.left_min, 1)} K`, label: "spread between the two gas chambers", note: "they heat and cool in antiphase", origin: "receipt" };
  },
  joule_heated_wire: () => {
    const m = find(readmeRow("joule_heated_wire.fsim"), /closed-form `R\(T\)` integral to `([\d.e-]+) K`/, "joule_heated_wire README row");
    return { value: `${sci(Number(m[1]))} K`, label: "wire temperature vs exact R(T) integral", note: "resistance rises as it heats, so power falls", origin: "readme" };
  },
  sommerfeld_journal_bearing: () => {
    const m = find(readmeRow("sommerfeld_journal_bearing.fsim"), /observed_order = ([\d.]+)/, "sommerfeld README row");
    return { value: fx(Number(m[1]), 3), label: "observed order of accuracy", note: "oil thins as viscous heat warms the housing", origin: "readme" };
  },
  eddy_current_brake: () => {
    const m = find(readmeRow("eddy_current_brake.fsim"), /observed_order = ([\d.]+)/, "eddy_current_brake README row");
    return { value: fx(Number(m[1]), 3), label: "observed order of accuracy", note: "Joule heat fades the brake as the plate warms", origin: "readme" };
  },
  luikov_conjugate_plate: () => {
    const c = fromCommit("luikov_conjugate_plate");
    return { value: `${fx(c.value, 1)} K`, label: "heated face of a wet plate", note: "heat drives the moisture inward", origin: "commit" };
  },
  neumann_stefan_melting_front: () => {
    const m = find(readmeRow("neumann_stefan_melting_front.fsim"), /`s_num = ([\d.]+) mm` vs exact Neumann `([\d.]+) mm`/, "Stefan front position");
    return { value: `${m[1]} mm`, label: "how far the ice front moves", note: `Neumann's exact law: ${m[2]} mm`, origin: "readme" };
  },
  zener_thermoelastic_beam: () => {
    const c = fromCommit("zener_thermoelastic_beam");
    const start = Number(find(show("examples/assemblies/zener_thermoelastic_beam.fsim"), /:temperature ([\d.]+)K/, "zener start temperature")[1]);
    return { value: `+${Math.round((c.value - start) * 1e6)} µK`, label: "beam warmed by its own ringing", note: "bending energy turns into heat", origin: "commit" };
  },
  pires_fonseca_laminar_fin_cht: () => ({
    value: `${fx(f("pires_fonseca_laminar_fin_cht", "final_peak_temp_k"), 2)} K`,
    label: "fin peak temperature",
    note: `${f("pires_fonseca_laminar_fin_cht", "voxel_count")} voxels at Re ${Math.round(f("pires_fonseca_laminar_fin_cht", "reynolds_number"))}`,
    origin: "receipt",
  }),
  // The arm has no receipt or README row yet. fs-fsim's tests admit its file; fs-system's articulated_tree_lowering.rs
  // builds the same seven steel links in Rust, lowers them into one articulated-tree Component and steps it. That twin's
  // shoulder stop is tighter than the file's (±0.45 rad against ±1.6 rad), so the numbers its test records about the
  // stop catching the shoulder are not this device's: the tile says only what the file and the twin share.
  articulated_arm_7dof: () => {
    const file = show("examples/assemblies/articulated_arm_7dof.fsim");
    const test = show("crates/fs-system/tests/articulated_tree_lowering.rs");
    const joints = file.split(/\n(?= {2}\()/).filter((c) => /^\s*\(joint "/.test(c));
    const n = joints.length;
    if (!n || !joints.every((j) => j.includes(":damping") && j.includes(":limits"))) throw Error("articulated_arm_7dof.fsim: every joint was damped and stopped; its gallery tile says so");
    const links = [...file.matchAll(/\(part "(\w+)"[^\n]*\(cylinder ([\d.]+)m ([\d.]+)m\)/g)];
    const esc = (s: string) => s.replace(/\./g, "\\.");
    if (links.length !== n || !links.every((l) => new RegExp(`"${l[1]}",\\s*${esc(l[2]!)},\\s*${esc(l[3]!)},`).test(test))) throw Error("fs-system's 7-DOF test no longer builds the gallery arm's links");
    find(test, new RegExp(`assert_eq!\\(lowered\\.receipt\\.joints\\.len\\(\\), ${n}\\);[\\s\\S]{0,200}\\.expect\\("single ${n}-DOF articulated node"\\)`), "the arm's lowering into one Component, as its test asserts");
    find(show("crates/fs-fsim/src/codec.rs"), new RegExp(`expect\\("articulated_arm_7dof\\.fsim admits"\\);[\\s\\S]{0,120}joints\\.len\\(\\), ${n}\\)`), "fs-fsim's admission of the arm's file");
    return { value: `${n} joints`, label: "lowered whole into one Component", note: "an articulated tree, damped and stopped; its test steps these links", origin: "test", run: "twin" };
  },
  // The double pendulum: fs-system's test builds the file's two links (same boxes, angles, seed and step) in Rust,
  // seals a snapshot mid-swing, and requires the resumed run's joint angles and speeds to match the unbroken run's bits.
  double_pendulum: () => {
    const file = show("examples/assemblies/double_pendulum.fsim");
    const test = show("crates/fs-system/tests/articulated_tree_lowering.rs");
    const m = find(test, /Advance (\d+) steps, snapshot, continue (\d+) more, and compare against a fresh resumed system/, "the pendulum's resume, as its test describes it");
    find(test, /"snapshot\/resume qpos continuation must be bitwise identical"[\s\S]{0,400}"snapshot\/resume qvel continuation must be bitwise identical"/, "the pendulum's bitwise assertions");
    const lengths = [...file.matchAll(/\(box 0\.02m 0\.02m ([\d.]+)m\)/g)].map((x) => x[1]);
    const twin = find(test, /let \(l1, l2\) = \(([\d.]+)_f64, ([\d.]+)_f64\);/, "the pendulum's link lengths in its test");
    if (lengths.join() !== `${twin[1]},${twin[2]}` || !/:dt 0\.0005s/.test(file) || !/let dt = 5\.0e-4;/.test(test)) throw Error("fs-system's double-pendulum test no longer builds the gallery file's pendulum");
    find(show("crates/fs-fsim/src/codec.rs"), /expect\("double_pendulum\.fsim admits"\)/, "fs-fsim's admission of the pendulum's file");
    return { value: "0 bits", label: "apart after a snapshot and resume", note: `joint angles and speeds, ${m[2]} steps on from a seal at step ${m[1]}`, origin: "test", run: "twin" };
  },
  // The aerodynamics, nuclear, gear and linkage devices: run when this site is built by FrankenSim's own browser runtime, from
  // their committed files, and each held there to its closed form (src/aeronuc.ts, which stops the build if one strays).
  // A tile gives what emerged.
  glider_phugoid: () => {
    const g = aeronuc().glider;
    return { value: `${fx(g.period, 2)} s`, label: "phugoid period, in free flight", note: `Lanchester's π√2·V/g: ${fx(g.lanchester, 2)} s at its own ${fx(g.vTrim, 1)} m/s`, origin: "engine" };
  },
  rotor_spinup_bearing: () => {
    const r = aeronuc().rotor;
    return { value: `${fx(r.spin, 1)} rad/s`, label: `steady spin under a ${r.Q} N·m drive`, note: `${fx(r.spinErr * 100, 2)}% off its closed-form balance; ${fx(r.thrust, 2)} N of thrust`, origin: "engine" };
  },
  fuel_pin_reactivity_step: () => {
    const p = aeronuc().pin;
    return { value: `${fx(p.peak, 2)} K`, label: "peak fuel temperature", note: `a prompt jump of ×${fx(p.jump, 3)} (β/(β−ρ): ×${fx(p.jumpLaw, 3)}); ${fx(p.final, 2)} K after the scram`, origin: "engine" };
  },
  fuel_pin_fe_centreline: () => {
    const f = aeronuc().fe;
    return { value: `${fx(f.rise, 1)} K`, label: "mean rise above the pin's surface", note: `q′/(8πk) with the card's k(T): ${fx(f.law, 1)} K`, origin: "engine" };
  },
  involute_gear_pair: () => {
    const g = aeronuc().gears;
    return { value: sci(g.drift), label: "relative change in the gear-ratio momentum", note: `(z₂/z₁)·I₁ω₁ − I₂ω₂, over ${g.steps} steps of ringing teeth`, origin: "engine" };
  },
  planar_four_bar_linkage: () => {
    const b = aeronuc().bar;
    const deg = (x: number) => fx(Math.abs(x) * (180 / Math.PI), 1);
    return { value: `${deg(b.swing)}°`, label: `rocker swing as the crank turns ${deg(b.turned)}°`, note: `its closed loop of links gives ${deg(b.law)}°`, origin: "engine" };
  },
  turek_hron_fsi: () => {
    const m = find(readmeRow("turek_hron_fsi.fsim"), /flag tip deflection \(`([\d.e-]+) m` vs centered symmetry ablation `([\d.e-]+) m`\)/, "Turek-Hron deflection");
    return { value: `${(Number(m[1]) * 1e6).toFixed(1)} µm`, label: "flag tip pushed aside by the flow", note: `a centred cylinder: ${sci(Number(m[2]))} m`, origin: "readme" };
  },
};

/** A device's name in plain words. */
const TITLES: Record<string, string> = {
  forced_oscillator: "Forced oscillator",
  two_body_conduction: "Two blocks in contact",
  thermo_mech_slider: "Heated slider",
  shear_film_pair: "Oil film between discs",
  srm1453_slab: "NIST insulation board",
  two_mass_chain: "Two-mass chain",
  gas_pressure_regulator: "Nitrogen regulator",
  gas_piston: "Gas spring piston",
  block_on_belt: "Block on a belt",
  rubber_mount_creep_288k: "Rubber mount, 288 K",
  rubber_mount_creep_298k: "Rubber mount, 298 K",
  servo_mass: "Servo-held mass",
  thermostat_pair: "Thermostat",
  diaphragm_pressure_step: "Diaphragm in a baffle",
  diaphragm_pickups: "Opposing microphones",
  diaphragm_gas_spring: "Diaphragm over nitrogen",
  pneumatic_coupling: "Two diaphragms coupled by gas",
  drum_strike: "Two-headed drum",
  steel316_heated_bar: "Heated steel bar",
  nonmatching_thermal_pair: "Mismatched meshes",
  elevator: "Elevator safety catch",
  balance_hairspring: "Balance and hairspring",
  pocket_watch_escapement: "Watch escapement",
  gas_piston_double_acting: "Double-acting piston",
  joule_heated_wire: "Joule-heated wire",
  sommerfeld_journal_bearing: "Journal bearing",
  eddy_current_brake: "Eddy-current brake",
  luikov_conjugate_plate: "Drying wet plate",
  neumann_stefan_melting_front: "Melting ice front",
  zener_thermoelastic_beam: "Self-heating beam",
  pires_fonseca_laminar_fin_cht: "Finned heat sink",
  turek_hron_fsi: "Flag in a channel",
  articulated_arm_7dof: "Seven-joint steel arm",
  double_pendulum: "Double pendulum",
  glider_phugoid: "Balsa glider",
  rotor_spinup_bearing: "Rotor on an oil bearing",
  fuel_pin_reactivity_step: "Fuel pin, step and scram",
  fuel_pin_fe_centreline: "Fuel pin in 3-D",
  involute_gear_pair: "Spur gear pair",
  planar_four_bar_linkage: "Four-bar linkage",
};
const PHYSICS = ["mechanics", "thermal", "fluid", "electromagnetics", "acoustics"] as const;
export type Physics = (typeof PHYSICS)[number];

export interface Assembly {
  id: string;
  file: string;
  title: string;
  lines: number;
  text: string;
  physics: Physics[];
  materials: string[];
  result: Result;
  /** The receipt's family name, where it differs from the file (both rubber mounts share one entry). */
  family: string;
}
export const gallery: Assembly[] = (() => {
  const files = tracked(":(glob)examples/assemblies/*.fsim"); // the gallery's own files, not any in a folder below
  const texts = showMany(files);
  return files.map((file) => {
    const id = file.split("/").pop()!.replace(/\.fsim$/, "");
    const family = id.replace(/_\d+k$/, "");
    const text = texts.get(file)!;
    const result = RESULTS[id] ?? RESULTS[family];
    const title = TITLES[id];
    if (!result || !title) throw Error(`${file} is new: give it a title and a result in src/data.ts`);
    const physics = new Set<Physics>();
    for (const m of text.matchAll(/:physics \(([^)]*)\)/g)) for (const p of m[1]!.split(/\s+/)) if ((PHYSICS as readonly string[]).includes(p)) physics.add(p as Physics);
    if (/:kind (microphone)/.test(text)) physics.add("acoustics");
    const materials = [...new Set([...text.matchAll(/:material "([^"]+)"/g)].map((m) => m[1]!))];
    return { id, file, title, lines: text.trimEnd().split("\n").length, text, physics: PHYSICS.filter((p) => physics.has(p)), materials, result: result(), family };
  });
})();
export const galleryReceiptFiles = gallery.filter((a) => R[a.family]).length;

/** The pipeline's six durable stages, in order, as fs-cli names them. */
export const stages = (() => {
  const src = show("crates/fs-cli/src/assembly_run.rs");
  const names = find(src, /impl StageDescriptor for AssemblyStage \{[\s\S]*?fn name\(self\) -> &'static str \{\s*\[([^\]]+)\]/, "assembly stage names")[1]!;
  return [...names.matchAll(/"([a-z]+)"/g)].map((m) => m[1]!);
})();

/** The parts catalogue: every slot in the generated lowering-registry tables of docs/ASSEMBLY_REFERENCE.md. */
export const catalogue = (() => {
  const doc = show("docs/ASSEMBLY_REFERENCE.md");
  const block = find(doc, /<!-- BEGIN GENERATED: lowering-registry -->([\s\S]*?)<!-- END GENERATED: lowering-registry -->/, "lowering registry")[1]!;
  const groups: { name: string; slots: number }[] = [];
  for (const part of block.split(/\n### /).slice(1)) {
    const name = part.split("\n")[0]!.replace(/ \(.*$/, "").replace(/^Registered /, "");
    groups.push({ name, slots: part.split("\n").filter((l) => l.startsWith("| `")).length });
  }
  return { slots: groups.reduce((n, g) => n + g.slots, 0), groups };
})();

/* ---------- Instruments (the committed grade ledger) ---------- */
interface Grade {
  family: string;
  note_id: string;
  split: string;
  variant_status: string;
  commit: string;
  graded_utc: string;
  reference_id?: string;
  measures: { id: string; gap: number | null; ruler_strict_values: number[] }[];
  tally: { measures: number; strict: { inside: number; outside: number; no_ruler: number } };
}
export const GRADE_FILE = "data/instruments/grade-ledger.jsonl";
/** What is recorded of each note the ledger names held out, by family; its policy says such notes cannot establish independence. */
export const HELD_FILE = "data/instruments/held-out-notes.json";
/** That record in four words: tuned on earlier, render picked by comparing grades, history unclear, nothing recorded. */
export type HeldHistory = "tuned" | "picked" | "unclear" | "none";
const heldHistory = (() => {
  const file = json<{ families: Record<string, { held_out: string[]; development_history?: Record<string, string> }> }>(HELD_FILE);
  const read = (id: string, text?: string): HeldHistory => {
    if (text === undefined) return "none";
    if (/^Tuned in /.test(text)) return "tuned";
    if (/\b(grades?|graded|scoring)\b/.test(text)) return "picked";
    if (/^(No prior assignment|Absent from) /.test(text)) return "unclear";
    throw Error(`${HELD_FILE}: ${id}'s history "${text}" is none of the kinds the page names`);
  };
  return new Map(Object.entries(file.families).flatMap(([fam, f]) => f.held_out.map((n) => [`${fam}/${n}`, read(`${fam}/${n}`, f.development_history?.[n])] as const)));
})();
/** A note's pitch as a MIDI number, from the start of its id ("Bb4-stop" → 70); null for "crash", "s1-11-s-rig". */
const midi = (note: string) => {
  const m = /^([A-G])(b|#)?(-?\d)(?![\d])/.exec(note);
  if (!m) return null;
  const step = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1] as "C"]!;
  return 12 * (Number(m[3]) + 1) + step + (m[2] === "b" ? -1 : m[2] === "#" ? 1 : 0);
};
/** Single notes recorded from the instruments' own live pages and graded (apps/instrument-lab/tools/page_grades.py). */
export const PAGE_GRADE_FILE = "data/instruments/page-grades.jsonl";
export interface PageGrade {
  note: string;
  variant_status: string;
  page: { url: string };
  pitch_hz: { page: number; recording: number };
  summary: { inside: number; judged: number; against: "same note" | "neighbouring notes"; recordings: number; furthest_out: { measure: string; times_the_spread: number }[] };
}
/** The current grades by the first part of the page's address (`id` in src/studios.ts), and each instrument's total. */
export const pageGrades = (() => {
  const by = new Map<string, { notes: PageGrade[]; inside: number; judged: number }>();
  for (const g of jsonl<PageGrade>(PAGE_GRADE_FILE)) {
    if (g.variant_status !== "kept") continue;
    const id = new URL(g.page.url).pathname.split("/")[1]!;
    const s = g.summary;
    if (!(s.judged > 0 && s.inside <= s.judged && s.recordings > 1)) throw Error(`${PAGE_GRADE_FILE}: the summary of ${id} ${g.note} has changed shape`);
    const e = by.get(id) ?? { notes: [], inside: 0, judged: 0 };
    e.notes.push(g);
    e.inside += s.inside;
    e.judged += s.judged;
    by.set(id, e);
  }
  return by;
})();

/** One graded note: the share of its measures inside the spread between two real recordings (the strict ruler). */
export interface GradedNote {
  family: string;
  note: string;
  heldOut: boolean;
  /** For a note named held out, what HELD_FILE records of it. */
  history?: HeldHistory;
  inside: number;
  outside: number;
  /** Measures with no strict spread to grade against (an empty strict ruler in the ledger). */
  noRuler: number;
  commit: string;
  graded: string;
  reference: string;
}
export const instruments = (() => {
  const all = jsonl<Grade>(GRADE_FILE);
  const kept = all.filter((g) => g.variant_status === "kept");
  // A graded measure (one with a gap) counted as "no ruler" is one whose strict ruler is empty; the page calls it
  // "no spread to grade against".
  for (const g of kept) {
    const graded = g.measures.filter((m) => m.gap !== null && m.gap !== undefined);
    const empty = graded.filter((m) => !m.ruler_strict_values?.length).length;
    if (graded.length !== g.tally.measures || empty !== g.tally.strict.no_ruler)
      throw Error(`${GRADE_FILE}: ${g.family}/${g.note_id}'s tally no longer matches its measures (${graded.length} graded, ${empty} without a ruler)`);
  }
  const share = (rows: Grade[]) => {
    const i = rows.reduce((n, g) => n + g.tally.strict.inside, 0);
    const o = rows.reduce((n, g) => n + g.tally.strict.outside, 0);
    return { inside: i, measured: i + o, rate: i + o ? i / (i + o) : NaN };
  };
  const notes: GradedNote[] = kept.map((g) => ({
    family: g.family,
    note: g.note_id,
    heldOut: g.split === "held_out",
    history: g.split === "held_out" ? heldHistory.get(`${g.family}/${g.note_id}`) : undefined,
    inside: g.tally.strict.inside,
    outside: g.tally.strict.outside,
    noRuler: g.tally.strict.no_ruler,
    commit: g.commit,
    graded: g.graded_utc.slice(0, 10),
    reference: g.reference_id ?? "",
  }));
  if (kept.some((g) => g.split !== "held_out" && g.split !== "tuned")) throw Error(`${GRADE_FILE}: a kept row is neither held_out nor tuned`);
  if (notes.filter((n) => n.heldOut).length !== heldHistory.size || notes.some((n) => n.heldOut && !n.history)) throw Error(`${HELD_FILE} and ${GRADE_FILE} no longer name the same held-out notes`);
  const families = [...new Set(kept.map((g) => g.family))].sort();
  const byPitch = (a: GradedNote, b: GradedNote) => {
    const x = midi(a.note);
    const y = midi(b.note);
    return x === null && y === null ? a.note.localeCompare(b.note) : x === null ? 1 : y === null ? -1 : x - y || a.note.localeCompare(b.note);
  };
  // Families with a measured spread first, best share first; those with none yet last, by name.
  const byFamily = families
    .map((fam) => ({ family: fam, notes: kept.filter((g) => g.family === fam).length, ...share(kept.filter((g) => g.family === fam)), cells: notes.filter((n) => n.family === fam).sort(byPitch) }))
    .sort((a, b) => (Number.isNaN(a.rate) ? 2 : 0) - (Number.isNaN(b.rate) ? 2 : 0) || (Number.isNaN(a.rate) ? a.family.localeCompare(b.family) : b.rate - a.rate));
  return {
    notes: kept.length,
    families: families.length,
    heldOut: { notes: kept.filter((g) => g.split === "held_out").length, ...share(kept.filter((g) => g.split === "held_out")) },
    tuned: { notes: kept.filter((g) => g.split === "tuned").length, ...share(kept.filter((g) => g.split === "tuned")) },
    all: share(kept),
    /** The notes named held out, counted by what is recorded of them. */
    histories: Object.fromEntries((["tuned", "picked", "unclear", "none"] as const).map((k) => [k, notes.filter((n) => n.history === k).length])) as Record<HeldHistory, number>,
    byFamily,
    /** Every measure graded, and how many of them had a spread to be graded against. */
    measures: { all: kept.reduce((n, g) => n + g.tally.measures, 0), ruled: kept.reduce((n, g) => n + g.tally.strict.inside + g.tally.strict.outside, 0) },
    superseded: all.length - kept.length,
  };
})();

/* ---------- Same bits ---------- */
export const goldens = json<{ goldens: unknown[] }>("golden-couplings.json").goldens.length;
export const determinism = (() => {
  const cells = jsonl<{ cell: string; target: string; verdict: string }>("trust-root-determinism-matrix.jsonl");
  const run = cells.filter((c) => c.verdict === "pass" || c.verdict === "fail");
  return { executed: run.length, passed: run.filter((c) => c.verdict === "pass").length, targets: [...new Set(run.filter((c) => c.verdict === "pass").map((c) => c.target))] };
})();
const WORDS: Record<string, number> = { six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
/** The terms in the error budget every requirement verdict carries, as fs-cli's own doc comment counts them. */
export const budgetTerms = WORDS[find(show("crates/fs-cli/src/assembly_run.rs"), /full (\w+)-term QoI uncertainty budget/, "the QoI budget's term count")[1]!] ?? NaN;
if (!Number.isFinite(budgetTerms)) throw Error("The QoI budget's term count is not a number word src/data.ts knows");
export const wasmBits = (() => {
  const t = show("crates/fs-runtime-wasm/tests/runtime.test.mjs");
  const drum = find(t, /^test\("drum_strike\.fsim wasm matches native Rust[\s\S]*?^\}\);/m, "the drum test in runtime.test.mjs")[0];
  const bits = find(drum, /assert\.equal\(f32Bits\(block, \d+\), (0x[0-9a-f]{8})\)/, "the drum's f32 bits")[1]!;
  const tol = find(drum, /f64 <= (1e-\d+) Pa/, "the drum's f64 tolerance")[1]!;
  const osc = find(t, /^test\("(forced_oscillator\.fsim wasm matches native Rust bit-for-bit)"/m, "the oscillator test")[1]!;
  return { drumBits: bits, drumF64: tol, oscillator: osc, tests: [...t.matchAll(/^test\(/gm)].length };
})();

/* ---------- The live sub-sites: their own sources ---------- */
/** The FrankenSim crates an app's engine links: the fs-* entries of its manifest's [dependencies]. */
const engineDeps = (path: string) => {
  const n = Object.keys((Bun.TOML.parse(show(path)) as Manifest).dependencies ?? {}).filter((d) => d.startsWith("fs-")).length;
  if (!n) throw Error(`${path} lists no fs-* dependencies`);
  return n;
};
export const apps = (() => {
  const watch = show("apps/pocket-watch/README.md");
  const turbine = show("apps/steam-turbine/README.md");
  const kitchen = show("apps/kitchen-web/index.html");
  const kitchenTest = show("apps/kitchen-web/src/sim/physicsKernels.test.ts");
  const lab = show("apps/instrument-lab/index.html");
  const tm = find(turbine, /After every (\d+) ms sub-step the (\d+)-stage row-by-row meanline is solved at the plant's state \((\d+) µs natively\)/, "turbine README meanline");
  const k = find(kitchen, /the (\w+) kitchens here run ([\d,]+) to ([\d,]+) kW of cooking heat in rooms of ([\d,]+) to ([\d,]+) ft²/, "kitchen-web index.html");
  const tol = find(kitchenTest, /matches Rust-parity reference <(1e-\d+)/, "kitchen-web parity tolerance")[1]!;
  const piano = find(lab, /all (\d+) keys \/ (\d+) strings every step · ([\d,]+) string partials · (\d+) soundboard modes/, "instrument-lab piano line");
  const cost = find(lab, /the (\d+) s grand-piano clip took (\d+) minutes \((\d+)× slower than real time\)/, "instrument-lab cost line");
  return {
    watch: {
      vph: find(watch, /\(([\d,]+) vph beat rate emerges from explicit physical/, "pocket-watch README")[1]!,
      crates: engineDeps("apps/pocket-watch/engine-watch/Cargo.toml"),
    },
    turbine: {
      mw: num(find(turbine, /\*\*(\d+) MW industrial extraction-condensing steam turbine\*\*/, "turbine README MW")[1]!),
      stepMs: Number(tm[1]),
      stages: Number(tm[2]),
      meanlineUs: Number(tm[3]),
      components: Number(find(turbine, /\((\d+) coupled component instances audited every step/, "turbine components")[1]),
      crates: engineDeps("apps/steam-turbine/engine-turbine/Cargo.toml"),
    },
    kitchen: { count: k[1]!, kwLow: k[2]!, kwHigh: k[3]!, ftLow: k[4]!, ftHigh: k[5]!, tolerance: tol },
    music: { keys: Number(piano[1]), strings: Number(piano[2]), partials: piano[3]!, modes: Number(piano[4]), clipS: Number(cost[1]), minutes: Number(cost[2]), slower: Number(cost[3]) },
  };
})();

/** A command a reader can run, with its material packs checked to exist at HEAD. */
export const firstRun = (() => {
  const fsim = "examples/assemblies/two_body_conduction.fsim";
  const packs = ["examples/assemblies/packs/aluminum-pure-thermal-nbs-c447.fsmcdpk", "examples/system/atkins1964/al6061t6-lathe-0p30um-vacuum.fsintpk"];
  const have = new Set(tracked(fsim, ...packs));
  for (const p of [fsim, ...packs]) if (!have.has(p)) throw Error(`${p} is not tracked at HEAD: update the first-run command`);
  if (!tracked("tools/bootstrap/Cargo.toml").length) throw Error("tools/bootstrap is gone: update the first-run command");
  if (!verbs.includes("run") || !verbs.includes("explain")) throw Error("fs-cli no longer has run and explain");
  // The close prints these two command lines: fs-cli's own usage string must still accept them.
  const usage = find(cliSource, /const USAGE: &str = "([^"]*)";/, "fs-cli usage")[1]!;
  for (const form of ["run <project|assembly> <ledger.db> [--materials <pack>]... [--interfaces <pack>]...", "explain <run-id> [<ledger.db>]"])
    if (!usage.includes(form)) throw Error(`fs-cli's usage no longer reads "${form}"`);
  return { fsim, materials: packs[0]!, interfaces: packs[1]! };
})();

/** The commit message a number on the page comes from, as git prints it, for figures that cite one. */
export const commitLine = (rev: string) => git("show", "-s", "--format=%h %cs %s", rev).trim();
export const galleryCommit = commitLine(GALLERY_COMMIT);
export const receiptNoClaim = receiptFile.no_claim;
export const physicsList = PHYSICS;

/* =====================================================================================================================
 * Chapters 05–08 and the docs.
 * ===================================================================================================================*/

/* ---------- 06 Same bits: what the WebAssembly tests pin ---------- */
const runtimeTest = show("crates/fs-runtime-wasm/tests/runtime.test.mjs");
/** The bits the WebAssembly runtime's tests compare with native Rust, each as the test writes it. */
export const parity = (() => {
  const t = runtimeTest;
  const osc = find(t, /^test\("forced_oscillator\.fsim wasm matches native Rust bit-for-bit"[\s\S]*?^\}\);/m, "the oscillator test")[0];
  const pins = [...osc.matchAll(/assert\.equal\(f64Bits\((snap\d+), (pos|vel)\.offset\), (0x[0-9a-f]{16})n\)/g)].map((m) => ({
    step: Number(m[1]!.replace("snap", "")),
    probe: m[2] === "pos" ? "position" : "velocity",
    bits: m[3]!,
  }));
  if (pins.length !== 4) throw Error(`runtime.test.mjs: expected 4 f64 pins in the oscillator test, found ${pins.length}`);
  const steps = Number(find(osc, /for \(let k = 0; k < (\d+); k\+\+\) \{\s*assert\.equal\(rt\.step\(1e-3\)/, "oscillator steps")[1]);
  const reversal = find(osc, /rt\.set_input_by_name\("load", (-?[\d.]+)\);\s*for \(let k = 0; k < (\d+); k\+\+\)/, "oscillator load reversal");
  const load = Number(find(osc, /assert\.equal\(inputs\[0\]\.default_value, ([\d.]+)\)/, "oscillator default load")[1]);
  const oscF32 = find(osc, /assert\.equal\(f32Bits\(block, \d+\), (0x[0-9a-f]{8})\)/, "oscillator f32 sample")[1]!;
  const dt = Number(find(osc, /rt\.step\((1e-\d+)\)/, "oscillator dt")[1]);
  const drum = find(t, /^test\("drum_strike\.fsim wasm matches native Rust[\s\S]*?^\}\);/m, "the drum test")[0];
  const natives = [...drum.matchAll(/Math\.abs\((mbS|mrS)\[(\d+)\] - (-?[\d.]+)\) <= (1e-\d+)/g)].map((m) => ({
    mic: m[1] === "mbS" ? "batter" : "resonant",
    sample: Number(m[2]) + 1,
    pa: Number(m[3]),
    tol: m[4]!,
  }));
  if (natives.length !== 2) throw Error("runtime.test.mjs: expected the drum's two f64 comparisons with native Rust");
  if (!/Same-ISA bit-for-bit f64 determinism on independent WASM runtime instance/.test(drum)) throw Error("runtime.test.mjs: the drum's same-ISA determinism check has moved");
  return {
    file: "crates/fs-runtime-wasm/tests/runtime.test.mjs",
    tests: [...t.matchAll(/^test\("([^"]+)"/gm)].map((m) => m[1]!),
    oscillator: { pins, steps, dt, load, reversedTo: Number(reversal[1]), reversedFor: Number(reversal[2]), f32: oscF32 },
    drum: { f32: wasmBits.drumBits, natives },
  };
})();

/** The four header clauses every gallery description writes down, and how many of the files write each. */
export const explicits = (() => {
  const clauses = [
    ["units", /^\s*\(version \d+\) \(units "[^"]+"\)/m],
    ["seed", /\(seed 0x[0-9a-fA-F]+\)/],
    ["versions", /^\s*\(versions \(/m],
    ["budget", /^\s*\(budget \(wall [\d.]+s\) \(mem \d+\w+\)\)/m],
  ] as const;
  const counts = Object.fromEntries(clauses.map(([k, re]) => [k, gallery.filter((a) => re.test(a.text)).length])) as Record<(typeof clauses)[number][0], number>;
  const all = gallery.filter((a) => clauses.every(([, re]) => re.test(a.text))).length;
  return { counts, all, files: gallery.length };
})();

/** The frozen goldens and the versioned surfaces they are pinned to. */
export const goldenSet = (() => {
  const g = json<{ surfaces: { id: string }[]; goldens: { golden: string; file: string; depends_on: string }[] }>("golden-couplings.json");
  return {
    surfaces: g.surfaces.length,
    goldens: g.goldens.map((x) => ({
      id: x.golden,
      owner: x.golden.split(":")[0]!,
      file: x.file,
      pins: x.depends_on.split(",").map((s) => s.trim()),
      crossIsa: /cross.isa/i.test(x.golden + x.file),
    })),
  };
})();
/** The determinism matrix: every executed cell, with its target and profile. */
export const determinismCells = jsonl<{ cell: string; target: string; profile: string; verdict: string; batteries: string; toolchain: string }>("trust-root-determinism-matrix.jsonl");

/* ---------- 07 Evidence ---------- */
/** The maturity levels as docs/MATURITY_LEVELS.md defines them: each one's name and its one-line bar. */
export const levelDefs = (() => {
  const doc = show("docs/MATURITY_LEVELS.md");
  const out: Record<string, { title: string; bar: string }> = {};
  for (const m of doc.matchAll(/^### (L[1-5]) — ([^\n]+)\n\n([^\n]+)/gm)) out[m[1]!] = { title: m[2]!.trim(), bar: m[3]!.trim() };
  for (const l of Object.keys(LEVEL_NAMES)) if (!out[l]) throw Error(`docs/MATURITY_LEVELS.md no longer defines ${l}`);
  if (!/\*\*Demotions are always allowed\*\*/.test(doc)) throw Error("docs/MATURITY_LEVELS.md no longer says demotions are always allowed");
  return out;
})();
interface CapabilityFull extends Capability {
  notes: string;
  evidence: { kind: string; ref: string }[];
}
export const capabilities = (maturityFile.capabilities as CapabilityFull[]).map((c) => ({
  id: c.id,
  title: c.title,
  level: c.level,
  crates: c.crates,
  review: c.last_review,
  notes: c.notes,
  evidence: c.evidence,
  /** A short fingerprint of the registry's note, so the page's plain-English boundary is re-read when it changes. */
  noteHash: new Bun.CryptoHasher("sha256").update(c.notes).digest("hex").slice(0, 8),
}));
/** Capabilities the site leaves off every page, by the owner's decision (2026-12-07): the Wright Flyer demo. */
const HIDDEN = new Set(["demos.wright-flyer"]);
/** The capabilities the site shows, and their count by level. */
export const shownCapabilities = capabilities.filter((c) => !HIDDEN.has(c.id));
if (HIDDEN.has(maturity.validated.id)) throw Error("The first Validated capability is one the site hides");
export const MATURITY_FILE = "capability-maturity.json";
export const maturityNote = (maturityFile as unknown as { note: string }).note;

/** The eight terms of every requirement's error budget, in fs-evidence's own order and words. */
export const budgetKinds = (() => {
  const src = show("crates/fs-evidence/src/uncertainty.rs");
  const body = find(src, /pub enum EngineeringUncertaintyKind \{([\s\S]*?)\n\}/, "EngineeringUncertaintyKind")[1]!;
  const kinds = [...body.matchAll(/\/\/\/ ([^\n]+)\n\s+(\w+),/g)].map((m) => ({ variant: m[2]!, doc: m[1]!.trim() }));
  const names = find(src, /pub const fn name\(self\) -> &'static str \{\s*match self \{([\s\S]*?)\}\s*\}/, "EngineeringUncertaintyKind::name")[1]!;
  const named = Object.fromEntries([...names.matchAll(/Self::(\w+) => "([^"]+)"/g)].map((m) => [m[1]!, m[2]!]));
  const out = kinds.map((k) => ({ ...k, name: named[k.variant] ?? "" }));
  if (out.length !== budgetTerms || out.some((k) => !k.name)) throw Error(`fs-evidence lists ${out.length} uncertainty kinds; fs-cli's doc comment says ${budgetTerms}`);
  return out;
})();
/** The three kinds of answer (fs-evidence's colours), each with fs-evidence's own one-line definition. */
export const colours = (() => {
  const src = show("crates/fs-evidence/src/color.rs");
  const body = find(src, /pub enum Color \{([\s\S]*?)\n\}/, "fs-evidence Color")[1]!;
  const out = [...body.matchAll(/\n    \/\/\/ ([^\n]+)\n    (\w+) \{/g)].map((m) => ({ name: m[2]!, doc: m[1]!.trim() }));
  if (out.map((c) => c.name).join() !== "Verified,Validated,Estimated") throw Error("fs-evidence's colours have changed");
  if (!/an estimate can never be laundered\s*\/\/! into a certificate/.test(src)) throw Error("fs-evidence no longer states the no-laundering law");
  return out;
})();

const assembliesScript = show("scripts/e2e/assemblies.sh");
/** Every refusal drill the gallery run's script holds now, some perhaps added since the receipt was retained. */
const scriptDrills = [...assembliesScript.matchAll(/^expect_refusal (\w+) (\d+) "([^"]+)" (.+)$/gm)].map((m) => ({ tag: m[1]!, exit: Number(m[2]), says: m[3]!, args: m[4]! }));
/**
 * The refusal drills of the gallery run that its retained receipt records: what each one breaks, and the words it must
 * stop with (from the script, in the script's order). A drill added to the script since is not shown until a receipt
 * records it.
 */
export const drills = (() => {
  const ran = receiptFile.drills.refusals;
  const out = scriptDrills.filter((d) => ran.includes(d.tag));
  if (out.map((d) => d.tag).join() !== ran.join()) throw Error("The receipt's refusal drills are no longer the script's, in its order (scripts/e2e/assemblies.sh)");
  return out;
})();
/** Drills the script holds that the retained receipt does not record yet. */
export const drillsSinceReceipt = (() => {
  // The page says each was added since the receipt was retained: none may be in the script as of the receipt's commit.
  const extra = scriptDrills.filter((d) => !drills.some((x) => x.tag === d.tag));
  if (!extra.length) return 0;
  const retained = git("log", "-1", "--format=%H", REV, "--", RECEIPT_FILE).trim();
  const then = git("show", `${retained}:scripts/e2e/assemblies.sh`);
  const old = extra.filter((d) => new RegExp(`^expect_refusal ${d.tag} `, "m").test(then));
  if (old.length) throw Error(`scripts/e2e/assemblies.sh already held the refusal drills ${old.map((d) => d.tag).join(", ")} when ${RECEIPT_FILE} was retained (${retained.slice(0, 10)}), which does not record them: the page says each was added since`);
  return extra.length;
})();
/**
 * The NIST board's requirement as the gallery run drills it. With both faces held at exactly their set temperatures:
 * three limits, giving pass, fail and "won't say yet". As filed, each face may drift by its declared tolerance; the card
 * covers one temperature difference only, so the model-form term is unmeasured and the verdict is held back.
 */
export const verdictDrill = (() => {
  const slab = show("examples/assemblies/srm1453_slab.fsim");
  const limit = find(slab, /\(requirement "slab_heat_limit" [^)]*:limit ([\d.]+)W\)/, "srm1453 requirement")[1]!;
  find(assembliesScript, /^sed -e '\/envelope boundary-conditions\.\*"cold_face"\/d' .* "\$ASM_DIR\/srm1453_slab\.fsim" > "\$SRM_FIXED"$/m, "srm1453 fixed-face drill");
  const drill = (name: string) =>
    find(assembliesScript, new RegExp(`${name}=.*\\n.*sed 's/${limit.replace(".", "\\.")}W/([\\d.]+)W/' "\\$SRM_FIXED"`), `srm1453 ${name} drill`)[1]!;
  const fail = drill("SRM_FAIL");
  const ind = drill("SRM_IND");
  type Fixed = { pass_drill: string; fail_drill: string; indeterminate_drill: string };
  const v = (R.srm1453_slab as { verdict?: { outcome: string; unmeasured_terms: string[]; fixed_faces?: Fixed } } | undefined)?.verdict;
  const fixed = v?.fixed_faces;
  if (v?.outcome !== "indeterminate" || v.unmeasured_terms.join() !== "model-form" || fixed?.pass_drill !== "pass" || fixed.fail_drill !== "fail" || fixed.indeterminate_drill !== "indeterminate")
    throw Error(`${RECEIPT_FILE}: srm1453_slab's verdict drills have changed`);
  const drift = [...slab.matchAll(/\(envelope boundary-conditions :target "(?:hot|cold)_face" :half-width ([\d.]+)K /g)].map((m) => m[1]!);
  if (drift.length !== 2 || drift[0] !== drift[1]) throw Error("srm1453_slab.fsim: its two faces no longer declare one tolerance");
  const difference = find(slab, /temperature-difference (\d+)K/, "srm1453 temperature difference")[1]!;
  const declared = [...slab.matchAll(/\(envelope ([\w-]+) /g)].map((m) => m[1]!);
  return { limit: Number(limit), fail: Number(fail), indeterminate: Number(ind), declared: [...new Set(declared)], drift: drift[0]!, difference };
})();
/** How many of the receipt's requirement verdicts are a determinate pass, and how many wait on unmeasured terms. */
export const verdictCounts = (() => {
  let pass = 0;
  let waiting = 0;
  for (const a of Object.values(R)) {
    const vs = [a.verdict, ...Object.values((a.mode_verdicts ?? {}) as Record<string, { outcome: string }>)].filter(Boolean) as { outcome: string }[];
    for (const v of vs) {
      if (v.outcome === "pass") pass++;
      else if (v.outcome === "indeterminate") waiting++;
    }
  }
  return { pass, waiting };
})();

/* ---------- 08 Rust ---------- */
const agents = show("AGENTS.md");
/** The layers as AGENTS.md names them, with what each is for; utilities and tools as the manifests mark them. */
export const layerInfo = (() => {
  const rows = [...agents.matchAll(/^\| (L\d) \| ([A-Z]+) \| ([^|]+)\|/gm)].map((m) => ({ id: m[1]!, name: m[2]!, role: m[3]!.trim() }));
  if (rows.length !== 7) throw Error(`AGENTS.md's layer table has ${rows.length} rows; the page draws L0–L6`);
  const title = (s: string) => s[0] + s.slice(1).toLowerCase();
  return [
    { id: "UTIL", name: "Utilities", role: "shared by every layer", count: layers.UTIL ?? 0 },
    ...rows.map((r) => ({ id: r.id, name: title(r.name), role: r.role, count: layers[r.id] ?? 0 })),
    { id: "TOOL", name: "Tools", role: "outside the shipped graph", count: layers.TOOL ?? 0 },
  ];
})();
/** xtask's layer rule, mirrored: which layers a layer may depend on (TOOL may use anything; nothing uses TOOL). */
const mayUse: Record<string, string[]> = {
  UTIL: ["UTIL"],
  L0: ["UTIL", "L0"],
  L1: ["UTIL", "L0", "L1"],
  L2: ["UTIL", "L0", "L1", "L2"],
  L3: ["UTIL", "L0", "L1", "L2", "L3"],
  L4: ["UTIL", "L0", "L1", "L2", "L3", "L4"],
  L5: ["UTIL", "L0", "L1", "L2", "L3", "L5"],
  L6: ["UTIL", "L0", "L1", "L2", "L3", "L4", "L5", "L6"],
  TOOL: ["UTIL", "L0", "L1", "L2", "L3", "L4", "L5", "L6"],
};
const xtask = show("xtask/src/main.rs");
if (!/L5 => matches!\(dep, Util \| L0 \| L1 \| L2 \| L3 \| L5\)/.test(xtask) || !/L6 \| Tool => true/.test(xtask)) throw Error("xtask's layer rule has changed: update mayUse in src/data.ts");
const FAMILY_PREFIXES = [...find(xtask, /const CONSTELLATION_PREFIXES: &\[&str\] = &\[([\s\S]*?)\];/, "xtask's Franken prefixes")[1]!.matchAll(/"([^"]+)"/g)].map((m) => m[1]!);
const isFamily = (dep: string) => FAMILY_PREFIXES.some((p) => dep === p.replace(/-$/, "") || dep.startsWith(p));
/** The Franken family, as AGENTS.md lists the only run-time dependencies besides std. */
export const family = (() => {
  const list = find(agents, /Production runtime dependencies must stay Franken-only:\n\n((?:- `[^`]+`\n)+)/, "AGENTS.md's dependency policy")[1]!;
  const names = [...list.matchAll(/- `([^`]+)`/g)].map((m) => m[1]!).filter((n) => n !== "std");
  const prefixOf: Record<string, string> = { asupersync: "asupersync", FrankenSQLite: "fsqlite", FrankenNumpy: "fnp-", FrankenTorch: "ft-", FrankenScipy: "fsci-", FrankenPandas: "fp-", FrankenNetworkx: "fnx-" };
  return names.map((n) => {
    const p = prefixOf[n];
    if (!p || !FAMILY_PREFIXES.includes(p)) throw Error(`AGENTS.md names ${n}, which xtask's prefix list does not cover`);
    return { name: n, users: crates.filter((c) => c.extDeps.some((d) => d === p.replace(/-$/, "") || d.startsWith(p))).length };
  });
})();
/** Every run-time edge between fs-* crates, by direction; the build stops on one the layer rule forbids. */
export const edges = (() => {
  const layerOf = new Map(crates.map((c) => [c.name, c.layer]));
  let down = 0;
  let within = 0;
  for (const c of crates)
    for (const d of c.fsDeps) {
      const to = layerOf.get(d);
      if (!to) throw Error(`${c.name} depends on ${d}, which is not one of the ${crates.length} crates`);
      if (to === "TOOL" || !mayUse[c.layer]?.includes(to)) throw Error(`${c.name} (${c.layer}) depends on ${d} (${to}): the page says no dependency points up`);
      if (to === c.layer) within++;
      else down++;
    }
  // The root workspace's crates use only fs-* crates and the Franken family at run time (xtask check-deps).
  const ws = show("Cargo.toml");
  const members = new Set([...find(ws, /^members = \[([\s\S]*?)\]/m, "the root workspace's members")[1]!.matchAll(/"([^"]+)"/g)].map((m) => m[1]!));
  const native = crates.filter((c) => members.has(c.dir));
  for (const c of native) for (const d of c.extDeps) if (!isFamily(d)) throw Error(`${c.name} depends on ${d} at run time, outside the Franken family`);
  const standalone = crates.filter((c) => !members.has(c.dir));
  const bridgeDeps = [...new Set(standalone.flatMap((c) => c.extDeps.filter((d) => !isFamily(d))))].sort();
  if (native.length !== workspace.native || standalone.length !== workspace.standalone) throw Error("The root workspace's members disagree with the README's native and standalone counts");
  return { total: down + within, down, within, native: native.length, standalone: standalone.length, bridgeDeps };
})();
/** `#[test]` functions per crate, at HEAD. */
export const crateTests = cached("crate-tests", () => {
  const per: Record<string, number> = {};
  for (const l of git("grep", "-P", "-c", "^\\s*#\\[test\\]", REV, "--", "crates").split("\n").filter(Boolean)) {
    const path = l.slice(REV.length + 1, l.lastIndexOf(":"));
    const dir = path.split("/").slice(0, 2).join("/");
    per[dir] = (per[dir] ?? 0) + Number(l.slice(l.lastIndexOf(":") + 1));
  }
  return per;
});
/** The sections every CONTRACT.md must have, as xtask check-contracts requires them. */
export const contractSections = [...find(xtask, /const CONTRACT_SECTIONS: &\[&str\] = &\[([\s\S]*?)\];/, "xtask's contract sections")[1]!.matchAll(/"## ([^"]+)"/g)].map((m) => m[1]!);
/** What each xtask check does, in xtask's own words. */
export const xtaskDoc = (cmd: string) => find(xtask, new RegExp(`^//! - \`${cmd}\`\\s*— ([^\\n]+)`, "m"), `xtask ${cmd}`)[1]!.trim();

/** Commits and closed issues per week, from the first commit to HEAD (weeks counted from the first commit's day). */
export const activity = (() => {
  const day = (s: string) => Math.floor(Date.parse(`${s}T00:00:00Z`) / 86_400_000);
  const start = day(history.since);
  const weeks = Math.floor((day(head.date) - start) / 7) + 1;
  const commits = Array<number>(weeks).fill(0);
  for (const d of git("log", "--format=%cs", REV).split("\n").filter(Boolean)) {
    const w = Math.floor((day(d) - start) / 7);
    if (w >= 0 && w < weeks) commits[w]!++;
  }
  const closed = Array<number>(weeks).fill(0);
  for (const b of jsonl<{ status: string; closed_at?: string }>(".beads/issues.jsonl")) {
    if (b.status !== "closed" || !b.closed_at) continue;
    const w = Math.floor((day(b.closed_at.slice(0, 10)) - start) / 7);
    if (w >= 0 && w < weeks) closed[w]!++;
  }
  const dateOf = (w: number) => new Date((start + 7 * w) * 86_400_000).toISOString().slice(0, 10);
  return { weeks, start: history.since, commits, closed, dateOf, peak: Math.max(...commits) };
})();

/* ---------- The docs ---------- */
/** The authoring docs the site renders, as committed. */
export const DOCS = ["docs/ASSEMBLY_REFERENCE.md", "docs/WRITING_A_COMPONENT.md", "docs/EMERGENCE_CHECKLIST.md"] as const;
export const docSources = showMany([...DOCS]);
/** Every tracked path, to tell a link into the repository from a link to nowhere. */
export const trackedPaths = new Set(tracked("."));
