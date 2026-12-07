/**
 * Chapter 08's numbers: the projects beside FrankenSim that build on it, and how. Read when the site is built from
 * the repositories in FRANKEN_PROJECTS (default ~/projects), each at its commit at HEAD (`git diff-tree` of HEAD
 * against the empty tree, then `git cat-file` on HEAD:path), never from a working tree or an index, so local edits
 * never reach the page. Nothing is written
 * to any of them. FrankenSim's own applications come from the FrankenSim checkout (src/data.ts).
 *
 * A project counts once, from the checkout named after its GitHub repository (clones and worktrees beside it are
 * skipped), and is grouped by the strongest way it is wired to FrankenSim:
 * - **links its crates**: a Cargo.toml declares an `fs-*` crate from FrankenSim (a path into a FrankenSim checkout,
 *   its git URL, or a vendored copy whose UPSTREAM.md names FrankenSim);
 * - **copies audited files**: rows in registries/lifts.toml that cite a FrankenSim file and its hash;
 * - **pins a commit**: rows in a franken-stack.lock that pin FrankenSim at a commit, to run its binary or read its
 *   data (no crate linked, no file copied yet).
 * The scan is cached in .cache/world-scan.json by each repository's HEAD commit, so a rebuild reads only the
 * repositories that moved.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { hash } from "./assets";
import { capabilities, cli, crates as fsCrates, instruments, show, tracked } from "./data";

export const projectsDir = resolve(process.env.FRANKEN_PROJECTS ?? join(homedir(), "projects"));
const root = resolve(import.meta.dir, "..");
const cacheFile = join(root, ".cache/world-scan.json");
const decoder = new TextDecoder();

/* ---------- Reading a sibling repository at HEAD ---------- */
const gitIn = (dir: string, args: string[], input?: Uint8Array) => {
  const p = Bun.spawnSync(["git", "-C", dir, ...args], { stdin: input, stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) throw Error(`git -C ${dir} ${args.join(" ")}: ${decoder.decode(p.stderr)}`);
  return p.stdout;
};
/** Committed files at HEAD, in one git process; a path that is not at HEAD is left out. */
function readAt(dir: string, paths: string[]): Map<string, Uint8Array> {
  const out = new Map<string, Uint8Array>();
  if (!paths.length) return out;
  const bytes = gitIn(dir, ["cat-file", "--batch"], new TextEncoder().encode(paths.map((p) => `HEAD:${p}`).join("\n") + "\n"));
  let at = 0;
  for (const path of paths) {
    const nl = bytes.indexOf(10, at);
    const header = decoder.decode(bytes.subarray(at, nl));
    if (!/ blob \d+$/.test(header)) {
      at = nl + 1;
      continue;
    }
    const size = Number(header.split(" ")[2]);
    out.set(path, bytes.subarray(nl + 1, nl + 1 + size));
    at = nl + 1 + size + 1;
  }
  return out;
}
const text = (m: Map<string, Uint8Array>, p: string) => (m.has(p) ? decoder.decode(m.get(p)) : "");
/** HEAD's commit, read from .git without starting git. */
function headOf(gitDir: string): string | null {
  const h = readFileSync(join(gitDir, "HEAD"), "utf8").trim();
  if (!h.startsWith("ref: ")) return /^[0-9a-f]{40}$/.test(h) ? h : null;
  const ref = h.slice(5);
  const loose = join(gitDir, ref);
  if (existsSync(loose)) return readFileSync(loose, "utf8").trim();
  const packed = join(gitDir, "packed-refs");
  if (!existsSync(packed)) return null;
  return new RegExp(`^([0-9a-f]{40}) ${ref.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "m").exec(readFileSync(packed, "utf8"))?.[1] ?? null;
}

/* ---------- One repository ---------- */
interface PinRow {
  posture: string;
  status: string;
  /** What the row says the pin is for, in its own words. */
  scope: string;
}
interface Unit {
  /** Where it lives, relative to FRANKEN_PROJECTS: the repository, or a folder in one. */
  id: string;
  /** Its README's first heading. */
  heading: string;
  /** FrankenSim crates its Cargo.toml files declare, and those it builds by default (not optional, not dev-only). */
  declared: string[];
  used: string[];
  /** FrankenSim files it copies under a lift registry row with a hash, and the crates they come from. */
  liftedFiles: number;
  liftedFrom: string[];
  /** Rows of its stack lock that pin FrankenSim. */
  pins: PinRow[];
  /** A pinned FrankenSim binary it runs, checked by its BLAKE3 (pins/frankensim.json). */
  binary: { commit: string; blake3: string; command: string } | null;
  /** The commit of FrankenSim its Cargo.toml files or pins name (git dependencies, pins). */
  rev: string;
}
interface RepoScan {
  sha: string;
  /** "Frozen on …; continues as <name> in the private repository `<repo>`, under `<dir>/`". */
  continues: { name: string; repo: string; under: string } | null;
  units: Unit[];
}
const SPECS = ["*Cargo.toml", "*franken-stack.lock", "registries/lifts.toml", "pins/frankensim.json", "vendor/fs-*/UPSTREAM.md", "README.md"];
const fixture = (p: string) => /(^|\/)(tests?|fixtures?|testdata|target)\//.test(p);
const FS_DEP = /frankensim\/crates\/(fs-[a-z0-9-]+)|github\.com\/[^/]+\/frankensim\b/;

function scanRepo(dir: string, sha: string): RepoScan {
  // HEAD's files (not the index's), as a diff against the empty tree, which takes git's pathspecs.
  const empty = decoder.decode(gitIn(dir, ["hash-object", "-t", "tree", "/dev/null"])).trim();
  const listed = decoder
    .decode(gitIn(dir, ["diff-tree", "-r", "-z", "--name-only", "--no-commit-id", empty, "HEAD", "--", ...SPECS]))
    .split("\0")
    .filter((p) => p && !fixture(p));
  const files = readAt(dir, listed);
  const readme = text(files, "README.md");
  // A README's opening, its block-quote marks and line breaks read as one line.
  const opening = readme.slice(0, 2000).replace(/\n>?\s*/g, " ");
  const frozen = /\*\*Frozen on [^*]+\*\* .*?continues as ([^.]+?) in the private repository `([^`]+)`, under `([^`/]+)\/?`/.exec(opening);
  const continues = frozen ? { name: frozen[1]!.trim(), repo: frozen[2]!, under: frozen[3]! } : null;

  // Units: the repository, and any folder holding a stack lock of its own (a product inside a larger repository).
  const unitDirs = new Set<string>([""]);
  for (const p of listed) if (p.endsWith("/franken-stack.lock")) unitDirs.add(p.slice(0, -"/franken-stack.lock".length));
  const extra = [...unitDirs].filter(Boolean).map((d) => `${d}/README.md`);
  const more = readAt(dir, extra);
  const unitOf = (p: string) => [...unitDirs].filter((d) => d === "" || p.startsWith(`${d}/`)).sort((a, b) => b.length - a.length)[0]!;
  const units = new Map<string, Unit>();
  const unit = (d: string) => {
    if (!units.has(d)) {
      const md = d ? text(more, `${d}/README.md`) : readme;
      units.set(d, { id: d, heading: /^# (.+)$/m.exec(md)?.[1]?.trim() ?? "", declared: [], used: [], liftedFiles: 0, liftedFrom: [], pins: [], binary: null, rev: "" });
    }
    return units.get(d)!;
  };

  const vendored = (name: string) => /frankensim/i.test(text(files, `vendor/${name}/UPSTREAM.md`));
  for (const [p, bytes] of files) {
    const body = decoder.decode(bytes);
    if (p.endsWith("Cargo.toml") && !p.startsWith("vendor/")) {
      let toml: Record<string, unknown>;
      try {
        toml = Bun.TOML.parse(body) as Record<string, unknown>;
      } catch {
        continue;
      }
      const u = unit(unitOf(p));
      const defaults = new Set<string>();
      const features = (toml.features ?? {}) as Record<string, string[]>;
      const enable = (f: string, seen = new Set<string>()) => {
        if (seen.has(f)) return;
        seen.add(f);
        for (const x of features[f] ?? []) x.startsWith("dep:") ? defaults.add(x.slice(4)) : enable(x.split("/")[0]!, seen);
      };
      enable("default");
      const tables: [Record<string, unknown> | undefined, boolean][] = [
        [toml.dependencies as Record<string, unknown>, true],
        [toml["build-dependencies"] as Record<string, unknown>, true],
        [toml["dev-dependencies"] as Record<string, unknown>, false],
        [(toml.workspace as Record<string, unknown> | undefined)?.dependencies as Record<string, unknown>, false],
        ...Object.values((toml.target ?? {}) as Record<string, Record<string, unknown>>).map((t) => [t.dependencies as Record<string, unknown>, true] as [Record<string, unknown>, boolean]),
      ];
      for (const [table, runtime] of tables) {
        for (const [name, spec] of Object.entries(table ?? {})) {
          if (!name.startsWith("fs-") || !spec || typeof spec !== "object") continue;
          const s = spec as { path?: string; git?: string; rev?: string; optional?: boolean; workspace?: boolean };
          const from = (s.path && (/frankensim\/crates\/fs-/.test(s.path) || (/(^|\/)vendor\/fs-/.test(s.path) && vendored(name)))) || (s.git && FS_DEP.test(s.git));
          if (!from) continue;
          if (!u.declared.includes(name)) u.declared.push(name);
          if (runtime && (!s.optional || defaults.has(name)) && !u.used.includes(name)) u.used.push(name);
          if (s.rev && !u.rev) u.rev = s.rev;
        }
      }
    } else if (p === "registries/lifts.toml") {
      let rows: Record<string, unknown>[] = [];
      try {
        rows = ((Bun.TOML.parse(body) as { lift?: Record<string, unknown>[] }).lift ?? []) as Record<string, unknown>[];
      } catch {
        continue;
      }
      const u = unit("");
      for (const row of rows) {
        const s = JSON.stringify(row);
        // A FrankenSim file: the row names FrankenSim, or (in a registry kept for FrankenSim alone) cites an fs-* path.
        const fromFs = /frankensim/i.test(s) || (/"(source|path|upstream_path)":"crates\/fs-/.test(s) && !/"(source_repo|origin|upstream_repo)":/.test(s));
        if (!fromFs || !/sha256|blob/i.test(s)) continue;
        const n = Array.isArray(row.paths) ? row.paths.length : Array.isArray(row.file) ? row.file.length : 1;
        u.liftedFiles += n;
        for (const m of s.matchAll(/crates\/(fs-[a-z0-9-]+)\//g)) if (!u.liftedFrom.includes(m[1]!)) u.liftedFrom.push(m[1]!);
        if (!u.rev) u.rev = String(row.commit ?? row.rev ?? row.upstream_commit ?? "");
      }
    } else if (p.endsWith("franken-stack.lock")) {
      const u = unit(unitOf(p));
      const take = (o: Record<string, unknown>) => {
        const names = ["name", "repo", "origin", "repository", "source", "locator"].map((k) => o[k]).filter((v): v is string => typeof v === "string");
        const pinned = o.pin && typeof o.pin === "object" && /frankensim/i.test(JSON.stringify(o.pin));
        if (!names.some((v) => /^frankensim$|\/frankensim(\.git)?$|frankensim\.git/i.test(v)) && !pinned) return;
        const words = [o.boundary, o.why, o.use_scope, o.notes].filter((v) => typeof v === "string").join(" ");
        const posture = typeof o.posture === "string" ? o.posture : /\bCLI\b|out of process|subprocess/i.test(words) ? "subprocess" : "";
        if (!posture && !/[0-9a-f]{7,40}/.test(JSON.stringify(o))) return;
        // Its status, or (for a lock that keeps none) whether its proof-of-life run is still owed.
        const status = typeof o.status === "string" ? o.status : typeof o.proof_of_life_receipt === "string" && /^UNRUN/i.test(o.proof_of_life_receipt) ? "planned" : "";
        u.pins.push({ posture: posture.toLowerCase(), status, scope: words.slice(0, 240) });
        const rev = /\b[0-9a-f]{40}\b/.exec(JSON.stringify(o))?.[0];
        if (rev && !u.rev) u.rev = rev;
      };
      const walk = (v: unknown): void => {
        if (Array.isArray(v)) v.forEach(walk);
        else if (v && typeof v === "object") {
          take(v as Record<string, unknown>);
          Object.values(v as Record<string, unknown>).forEach(walk);
        }
      };
      try {
        walk(Bun.TOML.parse(body));
      } catch {
        // A lock in a TOML dialect Bun cannot read: it counts only if it names FrankenSim, and then only as a pin.
        if (/frankensim/i.test(body)) u.pins.push({ posture: /posture\s*=\s*"([^"]+)"/.exec(body.slice(body.search(/frankensim/i)))?.[1]?.toLowerCase() ?? "pin", status: "", scope: "" });
      }
    } else if (p === "pins/frankensim.json") {
      const pin = JSON.parse(body) as { frankensim_commit?: string; binary_blake3?: string; command?: string };
      if (pin.binary_blake3 && pin.frankensim_commit) unit("").binary = { commit: pin.frankensim_commit, blake3: pin.binary_blake3.replace(/^blake3:/, ""), command: pin.command ?? "" };
    }
  }
  return { sha, continues, units: [...units.values()].filter((u) => u.declared.length || u.liftedFiles || u.pins.length || u.binary) };
}

/* ---------- All of them ---------- */
/** The scan's own code, fingerprinted: when it reads differently, every repository is read again. */
const SCAN_VERSION = hash([scanRepo, readAt, text, fixture, String(SPECS), FS_DEP].map(String).join("\n"));
const scans = (() => {
  const stored = (existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, "utf8")) : {}) as { version?: number | string; repos?: Record<string, RepoScan> };
  const cache = stored.version === SCAN_VERSION ? (stored.repos ?? {}) : {};
  const now: Record<string, RepoScan> = {};
  if (!existsSync(projectsDir)) throw Error(`FRANKEN_PROJECTS: ${projectsDir} does not exist`);
  for (const name of readdirSync(projectsDir).sort()) {
    if (name === "frankensim" || name === "frankensim_website") continue;
    const dir = join(projectsDir, name);
    const gitDir = join(dir, ".git");
    // A worktree's .git is a file: its repository is counted from its own checkout.
    if (!existsSync(gitDir) || !statSync(gitDir).isDirectory()) continue;
    const config = readFileSync(join(gitDir, "config"), "utf8");
    const url = /\[remote "origin"\][^[]*?url\s*=\s*(\S+)/.exec(config)?.[1] ?? "";
    // One checkout per GitHub repository: the one named after it. Clones beside it (franken_x_fix, …) are skipped.
    const gh = /github\.com[:/]([^/]+)\/([^/\s]+?)(?:\.git)?\/?$/.exec(url);
    if (!gh || gh[2] !== name) continue;
    // A repository whose refs git keeps another way (reftable) is asked through git; one with no commit is skipped.
    const sha = headOf(gitDir) ?? (Bun.spawnSync(["git", "-C", dir, "rev-parse", "--verify", "-q", "HEAD"], { stdout: "pipe", stderr: "pipe" }).stdout.toString().trim() || null);
    if (!sha) continue;
    now[name] = cache[name]?.sha === sha ? cache[name]! : scanRepo(dir, sha);
  }
  mkdirSync(join(root, ".cache"), { recursive: true });
  writeFileSync(cacheFile, JSON.stringify({ version: SCAN_VERSION, repos: now }));
  return now;
})();

/* ---------- What each project takes ---------- */
export const TAKES = ["physics", "deterministic math", "evidence", "sparse solvers", "certified geometry", "material cards"] as const;
export type Take = (typeof TAKES)[number];
/** What a FrankenSim crate gives a project that takes it: by name first, then by its layer in FrankenSim. */
const giveOf = (crate: string): Take | null => {
  if (/^fs-(sparse|solver|la|krylov|lin)/.test(crate)) return "sparse solvers";
  if (/^fs-(ivl|rep-|query|geom|topo|mesh|scene)/.test(crate)) return "certified geometry";
  if (/^fs-matdb/.test(crate)) return "material cards";
  if (/^fs-(math|rand|ad|ga|det|cheb)\b/.test(crate)) return "deterministic math";
  if (/^fs-(evidence|vvreg|blake3|qty|ledger|obs|propcheck|casebook|uq|session|package|recompute)\b/.test(crate)) return "evidence";
  const layer = fsCrates.find((c) => c.name === crate)?.layer;
  if (layer === "L3" || crate === "fs-cli") return "physics";
  if (layer === "L2") return "certified geometry";
  if (layer === "L0") return "deterministic math";
  if (layer === "UTIL") return "evidence";
  return null;
};

export type Wiring = "link" | "copy" | "pin";
export const WIRING: Record<Wiring, [short: string, long: string]> = {
  link: ["links its crates", "A Cargo.toml declares FrankenSim crates: from a FrankenSim checkout, its git URL at a commit, or a byte-for-byte vendored copy."],
  copy: ["copies audited files", "A lift registry lists each FrankenSim file it copies, the commit it came from and the file's hash, checked by a test."],
  pin: ["pins a commit", "A stack lock pins FrankenSim at a commit, to run its binary or read its data, with no crate linked."],
};

export interface Project {
  id: string;
  name: string;
  wiring: Wiring;
  takes: Take[];
  /** FrankenSim crates declared (link), files copied (copy), or pin rows (pin). */
  count: number;
  /** The crates it builds by default, or copies from. */
  crates: string[];
  binary: RepoScan["units"][number]["binary"];
  /** "planned" when every pin row says so. */
  planned: boolean;
  rev: string;
  role: string;
  site?: string;
}

/**
 * Named only if public on GitHub (checked with gh repo view, 2026-12-07); private projects stay off the site until
 * the owner chooses to show them. The scan above still reads every repository, but only these are counted, drawn,
 * tallied or named anywhere on the site: a repository missing from this list contributes nothing to any number.
 */
export const PUBLIC = new Set([
  "franken_robotics",
  "franken_mining",
  "franken_chemistry",
  "franken_oil_refining",
  "jazz_chord_progression_editor_html",
  "franken_forestry",
  "franken_concrete",
  "franken_railroads",
  "franken_deathcare",
  "franken_aggregates",
]);

/** A display name from a README heading: "franken_chemistry" → "FrankenChemistry", "FrankenOilRefining (FORL)" → "FrankenOilRefining". */
const nameOf = (heading: string, fallback: string) => {
  const h = heading.replace(/`[^`]*`/g, "").replace(/\s*\([^)]*\)\s*$/, "").split(/ [—–-] /)[0]!.trim() || fallback;
  const snake = /^franken_([a-z_]+)$/.exec(h);
  return snake ? "Franken" + snake[1]!.split("_").map((w) => w[0]!.toUpperCase() + w.slice(1)).join("") : h;
};

/**
 * Each project's role in one line, in plain words, written against its repository (the chapter's method names the
 * files). A public project the scan finds that has no line here is shown with its README's heading instead.
 */
const ROLES: Record<string, string> = {
  franken_robotics: "AI agents design and rank robot bodies; FrankenSim's humanoid dynamics are the referee the fast tiers answer to.",
  franken_mining: "A system of record for gold and copper mines; pit volumes and block models on FrankenSim's exact geometry and deterministic math.",
  franken_chemistry: "A virtual chemistry lab; molar masses as FrankenSim's certified intervals, with its units, identities and evidence.",
  franken_oil_refining: "A refinery simulation for AI agents; FrankenSim's deterministic math and BLAKE3 identities.",
  jazz_chord_progression_editor_html: "A jazz chord studio building a sample-free concert grand, its soundboard computed by FrankenSim's plate and modal solvers.",
  franken_forestry: "A timberland simulation; FrankenSim's hashing and counter-based random numbers, lifted with their hashes.",
  franken_deathcare: "A deathcare-industry twin; FrankenSim's hashing and deterministic math, lifted file by file.",
  franken_concrete: "A cement and concrete industry simulation; FrankenSim's BLAKE3, lifted with its hash.",
  franken_railroads: "A freight-railroad simulation; FrankenSim's counter-based random numbers, lifted with known-answer tests.",
  franken_aggregates: "A construction-aggregates gym; pins FrankenSim's material cards as a known-answer oracle.",
};
const SITES: Record<string, string> = {
  franken_robotics: "https://frankenrobotics.com",
  franken_mining: "https://frankenmining.com",
  jazz_chord_progression_editor_html: "https://jazzchords.org",
};

export const projects: Project[] = (() => {
  const out: Project[] = [];
  for (const [repo, s] of Object.entries(scans)) {
    if (!PUBLIC.has(repo)) continue;
    if (s.continues) continue; // frozen here; it continues elsewhere
    for (const u of s.units) {
      const id = u.id ? `${repo}/${u.id}` : repo;
      const wiring: Wiring = u.declared.length ? "link" : u.liftedFiles ? "copy" : "pin";
      const fromCrates = wiring === "link" ? u.used : wiring === "copy" ? u.liftedFrom : [];
      const takes = new Set<Take>(fromCrates.map(giveOf).filter((t): t is Take => !!t));
      if (u.binary) takes.add("physics");
      if (wiring === "pin") {
        for (const p of u.pins) {
          if (/data|oracle/.test(p.posture) || /matdb|material|card/i.test(p.scope)) takes.add("material cards");
          if (/subprocess|airlock|cli|worker/.test(p.posture)) takes.add("physics");
        }
      }
      out.push({
        id,
        name: nameOf(u.heading, repo),
        wiring,
        takes: TAKES.filter((t) => takes.has(t)),
        count: wiring === "link" ? u.declared.length : wiring === "copy" ? u.liftedFiles : u.pins.length,
        crates: fromCrates,
        binary: u.binary,
        planned: u.pins.length > 0 && u.pins.every((p) => /planned|candidate|unrun/i.test(p.status + " " + p.scope)),
        rev: u.rev,
        role: ROLES[id] ?? (u.heading || repo),
        site: SITES[id],
      });
    }
  }
  const order: Wiring[] = ["link", "copy", "pin"];
  return out.sort((a, b) => order.indexOf(a.wiring) - order.indexOf(b.wiring) || b.count - a.count || a.name.localeCompare(b.name));
})();
if (projects.length < 3) throw Error(`The scan of ${projectsDir} found ${projects.length} projects that build on FrankenSim; chapter 08 needs its three featured ones`);
{
  // A public project the scan did not find is missing from every count on the page: say so.
  const absent = [...PUBLIC].filter((r) => !scans[r]?.units.length);
  if (absent.length) console.warn(`src/world.ts: ${absent.join(", ")} (public) not found in ${projectsDir} as a checkout that builds on FrankenSim; chapter 08 counts without them`);
}
/** The names of the projects that build on FrankenSim but are not on PUBLIC: never shown, only for src/check.ts to
 * make sure that none of them reaches a page. */
export const unshown = Object.entries(scans)
  .filter(([repo, s]) => !PUBLIC.has(repo) && s.units.length)
  .flatMap(([repo, s]) => [repo, ...s.units.map((u) => nameOf(u.heading, repo))]);
export const wiringCounts = Object.fromEntries((["link", "copy", "pin"] as Wiring[]).map((w) => [w, projects.filter((p) => p.wiring === w).length])) as Record<Wiring, number>;
/** How many projects take each thing FrankenSim gives today (a planned pin is not counted). */
export const takeCounts = TAKES.map((t) => [t, projects.filter((p) => !p.planned && p.takes.includes(t)).length] as const);
const project = (id: string) => {
  const p = projects.find((x) => x.id === id);
  if (!p) throw Error(`${id} no longer builds on FrankenSim, or is not in ${projectsDir}: chapter 08 features it`);
  return p;
};

/* ---------- The three featured projects, from the files that hold their results ---------- */
const repoFiles = (repo: string, paths: string[]) => {
  const m = readAt(join(projectsDir, repo), paths);
  for (const p of paths) if (!m.has(p)) throw Error(`${repo}: ${p} is not committed at HEAD; chapter 08 reads it`);
  return m;
};
const must = (s: string, re: RegExp, what: string) => {
  const m = re.exec(s);
  if (!m) throw Error(`${what}: the pattern ${re} no longer matches; update src/world.ts`);
  return m;
};

/** A WebP's pixel size, from its header. */
function webpSize(b: Uint8Array): [number, number] {
  const tag = decoder.decode(b.subarray(12, 16));
  const u24 = (i: number) => b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16);
  if (tag === "VP8X") return [u24(24) + 1, u24(27) + 1];
  if (tag === "VP8L") {
    const bits = b[21]! | (b[22]! << 8) | (b[23]! << 16) | (b[24]! << 24);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  if (tag === "VP8 ") return [(b[26]! | (b[27]! << 8)) & 0x3fff, (b[28]! | (b[29]! << 8)) & 0x3fff];
  throw Error("not a WebP file");
}
export interface WorldImage {
  url: string;
  bytes: Uint8Array;
  width: number;
  height: number;
  sha256: string;
  from: string;
}
const picture = (repo: string, path: string, files: Map<string, Uint8Array>): WorldImage => {
  const bytes = files.get(path)!;
  const [width, height] = webpSize(bytes);
  return { url: `/assets/world/${repo.replace(/^franken_/, "")}-${path.split("/").pop()!.replace(/\.webp$/, "")}.${hash(bytes)}.webp`, bytes, width, height, sha256: createHash("sha256").update(bytes).digest("hex"), from: `${repo}/${path}` };
};

export const robotics = (() => {
  const P = {
    digest: "tests/fixtures/oracle/fsim/g1_fd_digest.toml",
    tiers: "crates/frob-core/src/evidence.rs",
    image: "web/media/lineup.webp",
  };
  const f = repoFiles("franken_robotics", Object.values(P));
  const d = Bun.TOML.parse(text(f, P.digest)) as { pin: string; tolerance_note: string; captured: string; payload: { rollout_steps: number; rollout_h: [number, number]; links: number; actuators: number; mass_kg: string; nv: number } };
  const p = d.payload;
  if (typeof d.pin !== "string" || typeof d.captured !== "string" || ![p?.rollout_steps, p?.rollout_h?.[0], p?.rollout_h?.[1], p?.links, p?.actuators, Number(p?.mass_kg), p?.nv].every((x) => Number.isFinite(x)))
    throw Error(`${P.digest} has changed shape: update src/world.ts`);
  const ulp = Number(must(d.tolerance_note, /bit-exact \((\d+) ULP\)/, `${P.digest} tolerance`)[1]);
  const tiers = text(f, P.tiers);
  must(tiers, /`Static` > `Referee` > mutually incomparable fast tiers/, `${P.tiers} tier order`);
  const variants = must(tiers, /pub enum FastTier \{([^}]*)\}/, `${P.tiers} FastTier`)[1]!.match(/\w+/g) ?? [];
  const fastTiers = variants.map((v) => must(tiers, new RegExp(`Self::${v} => "([a-z-]+)"`), `${P.tiers} FastTier::${v}`)[1]!);
  return {
    files: P,
    pin: d.pin.slice(0, 10),
    captured: d.captured,
    steps: d.payload.rollout_steps,
    dt: d.payload.rollout_h,
    seconds: (d.payload.rollout_steps * d.payload.rollout_h[0]) / d.payload.rollout_h[1],
    links: d.payload.links,
    actuators: d.payload.actuators,
    massKg: Number(d.payload.mass_kg),
    dof: d.payload.nv,
    ulp,
    fastTiers,
    image: picture("franken_robotics", P.image, f),
    ...project("franken_robotics"),
  };
})();

export const mining = (() => {
  const P = {
    gate: "docs/delivery/GATE-DET-01.md",
    families: "fixtures/det/bitwise_portable_families.txt",
    delta: "fixtures/fmine-geom/winding_corpus_aarch64_darwin_delta.txt.capture.toml",
    corpus: "fixtures/fmine-geom/winding_corpus.txt.capture.toml",
    winding: "crates/fmine-geom/src/winding.rs",
    pdlp: "docs/delivery/KILL-PUSH-PDLP.md",
    image: "web/media/lineup.webp",
  };
  const f = repoFiles("franken_mining", Object.values(P));
  const gate = text(f, P.gate);
  must(gate, /^Verdict: PASS/m, `${P.gate} verdict`);
  const families = text(f, P.families)
    .split("\n")
    .filter((l) => l.trim() && !l.startsWith("#")).length;
  const legs = [...gate.matchAll(/^\| `[^`]+` \| `([^`]+)` \| `(dev|release)` \| `\d+` \| `success` \| (\d+) \/ (\d+) \|$/gm)];
  if (!legs.length || legs.some((l) => Number(l[3]) !== families || Number(l[4]) !== families)) throw Error(`${P.gate}: not every CI leg matched all ${families} families`);
  const targets = [...new Set(legs.map((l) => l[1]!))];
  const delta = text(f, P.delta);
  const dm = must(delta, /(\d+) answers in (\d+) rows differ, by at most (\d+(?:\.\d+)?e[+-]?\d+)/, `${P.delta} differences`);
  const queries = Number(must(text(f, P.corpus), /([\d,]+) query points/, `${P.corpus} queries`)[1]!.replaceAll(",", ""));
  const winding = text(f, P.winding);
  must(winding, /`atan2` is `det::atan2`/, `${P.winding}: the lift's atan2`);
  must(winding, /fn upstream_answers_differ_by_host_and_the_lift_matches_both\(\)/, `${P.winding}: the host test`);
  const pdlp = text(f, P.pdlp);
  must(pdlp, /^Verdict: PASS/m, `${P.pdlp} verdict`);
  const rows = [...pdlp.matchAll(/^\| (\w+) \| ([\d,]+) \| [^|]+ \| ([\d.e+-]+) \|/gm)].map((m) => ({ instance: m[1]!, nnz: Number(m[2]!.replaceAll(",", "")), gap: Number(m[3]) }));
  if (rows.length < 5) throw Error(`${P.pdlp}: the MineLib table has changed shape`);
  const minelib = { instances: rows.length, maxNnz: Math.max(...rows.map((r) => r.nnz)), worstGap: Math.max(...rows.map((r) => r.gap)), eps: must(pdlp, /at ε = (1e-\d+) with a 30-minute limit/, `${P.pdlp} epsilon`)[1]! };
  return {
    files: P,
    families,
    legs: legs.length,
    targets,
    answers: Number(dm[1]),
    rows: Number(dm[2]),
    maxDiff: dm[3]!,
    queries,
    minelib,
    image: picture("franken_mining", P.image, f),
    ...project("franken_mining"),
  };
})();

/**
 * JazzChords.org's concert-grand piano: its soundboard modes, computed offline by FrankenSim's plate, modal and
 * sparse crates (the generator in tools/piano-v2-soundboard-pack) and committed as a parameter pack that names the
 * FrankenSim commit and every input by hash. The piano engine's own doc comment says where its soundboard comes from.
 */
export const jazz = (() => {
  const P = {
    pack: "physical/parameter-packs/piano-v2-soundboard.json",
    engine: "dsp/concert-grand/src/piano_v2.rs",
    tool: "tools/piano-v2-soundboard-pack/Cargo.toml",
    test: "dsp/concert-grand/tests/piano_v2_soundboard_pack.rs",
  };
  const f = repoFiles("jazz_chord_progression_editor_html", Object.values(P));
  must(text(f, P.engine), /The soundboard is an offline FrankenSim `fs-plate` DKT reduction/, `${P.engine}: the soundboard's origin`);
  for (const c of ["fs-plate", "fs-modal", "fs-sparse"]) must(text(f, P.tool), new RegExp(`^${c} = \\{ path = "[^"]*frankensim/crates/${c}"`, "m"), `${P.tool}: ${c}`);
  must(text(f, P.test), /fn generated_pack_is_bound_to_the_reviewed_frankensim_input\(\)/, `${P.test}: the pack's hash test`);
  const pack = JSON.parse(text(f, P.pack)) as {
    frankensimCommit: string;
    geometry: { lengthM: number; widthM: number; thicknessM: number; ribCount: number; bridgeCount: number; support: string };
    work: { freeDofs: number; triangleCount: number; modeCount: number; maximumEigenResidual: number; certifiedSliceCount: number };
    modes: { frequencyHz: number }[];
  };
  const hz = pack.modes.map((m) => m.frequencyHz).sort((a, b) => a - b);
  if (hz.length !== pack.work.modeCount) throw Error(`${P.pack}: ${hz.length} modes listed, ${pack.work.modeCount} counted`);
  const g = pack.geometry;
  const w = pack.work;
  if (typeof pack.frankensimCommit !== "string" || hz.length < 2 || ![...hz, g.lengthM, g.widthM, g.thicknessM, g.ribCount, g.bridgeCount, w.freeDofs, w.triangleCount, w.maximumEigenResidual, w.certifiedSliceCount].every((x) => Number.isFinite(x)))
    throw Error(`${P.pack} has changed shape: update src/world.ts`);
  // The modes per band on a log scale, for the card's drawing: 40 bands from the lowest mode to the highest.
  const lo = Math.log10(hz[0]!);
  const hi = Math.log10(hz[hz.length - 1]!);
  const BANDS = 40;
  const bands = Array.from({ length: BANDS }, () => 0);
  for (const x of hz) bands[Math.min(BANDS - 1, Math.floor(((Math.log10(x) - lo) / (hi - lo)) * BANDS))]!++;
  return {
    files: P,
    commit: pack.frankensimCommit.slice(0, 10),
    board: pack.geometry,
    modes: hz.length,
    lowHz: hz[0]!,
    highHz: hz[hz.length - 1]!,
    freeDofs: pack.work.freeDofs,
    triangles: pack.work.triangleCount,
    residual: pack.work.maximumEigenResidual,
    slices: pack.work.certifiedSliceCount,
    bands,
    ...project("jazz_chord_progression_editor_html"),
  };
})();

/* ---------- FrankenSim's own applications ---------- */
export const KITCHEN_GRADES = "data/kitchens/grades/*/receipt.jsonl";
export const ownApps = (() => {
  const verbs = new Set(cli.names);
  for (const v of ["cooling-cht", "electrothermal", "acnet", "kitchen-run"]) if (!verbs.has(v)) throw Error(`fs-cli no longer has the ${v} verb`);
  // The kitchen grades: one receipt per scenario, each graded against a published lab test.
  interface Grade {
    scenario_id: string;
    partition: string;
    verdict: string;
    command: string[];
    conservation: { energy_residual_rel: number; mass_residual_rel: number; passed: boolean };
    null_baselines: { static_nameplate: { beaten: boolean } };
  }
  const grades = tracked(`:(glob)${KITCHEN_GRADES}`).flatMap((p) =>
    show(p)
      .split("\n")
      .filter((l) => l.trim())
      .map((l) => JSON.parse(l) as Grade),
  );
  if (!grades.length) throw Error(`${KITCHEN_GRADES}: no kitchen grades at HEAD`);
  const standards = [...new Set(grades.map((g) => must(g.command.join(" "), /references\/([a-z0-9-]+)\//, `kitchen grade ${g.scenario_id}`)[1]!))].sort();
  const cap = (id: string) => {
    const c = capabilities.find((x) => x.id === id);
    if (!c) throw Error(`capability-maturity.json has no ${id}`);
    return c;
  };
  const acnet = cap("electrical.acnet-linear-phasor");
  const oracles = must(acnet.notes ?? "", /closed-form oracles independent of the nodal solve \(([^)]+)\)/, "the acnet oracle list")[1]!.split(/,\s*/);
  const laws = must(acnet.notes ?? "", /plus O0 laws \(([^)]+)\)/, "the acnet O0 laws")[1]!.split(/,\s*/);
  const et = cap("cli.electrothermal");
  const fields = must(et.notes ?? "", /solving coupled ([^.]+?) with pinned/, "the electrothermal fields")[1]!.split(/,\s*(?:and\s+)?|\s+and\s+/);
  return {
    kitchen: {
      verbs: cli.kitchenVerbs,
      scenarios: grades.length,
      heldOut: grades.filter((g) => g.partition === "holdout").length,
      beatNameplate: grades.filter((g) => g.null_baselines.static_nameplate.beaten).length,
      closed: grades.filter((g) => g.conservation.passed).length,
      energy: Math.max(...grades.map((g) => g.conservation.energy_residual_rel)),
      mass: Math.max(...grades.map((g) => g.conservation.mass_residual_rel)),
      standards,
      astm: standards.filter((s) => s.startsWith("astm-")).length,
    },
    acnet: { oracles, laws },
    electrothermal: { fields },
    instruments: { families: instruments.families, notes: instruments.notes },
  };
})();
