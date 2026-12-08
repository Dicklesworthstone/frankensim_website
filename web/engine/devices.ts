/**
 * The engine's devices: each live figure's `.fsim` description and the card packs it names, read
 * from the FrankenSim checkout's HEAD (`git show HEAD:path`, so uncommitted work never reaches the
 * page) and written as one JSON bundle per device, with SHA-256 provenance.
 *
 *   bun engine/devices.ts                     the demo devices -> engine/dist/devices/
 *   bun engine/devices.ts --all --out <dir>   every gallery device
 *   bun engine/devices.ts drum_strike ...     named devices
 *
 * Which packs a device takes is what FrankenSim's gallery README (examples/assemblies/README.md)
 * lists in that device's row; header identities alone are ambiguous (two packs are `N2`, two are
 * `aluminum-pure-nbs-c447`). A device with no row yet takes the packs its own test in fs-runtime
 * (crates/fs-runtime/tests/<device>.rs, which reads the committed file) loads. The bundle is checked
 * both ways against the description: every pack's header identity is a `:material`, `:card`,
 * `:fluid`, `:section` or `:nuclear-data` the `.fsim` names, and every name it uses is some pack's
 * identity. A mismatch stops the build.
 */
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, posix } from "node:path";
import { brotliCompressSync, gzipSync, constants } from "node:zlib";
import type { DeviceBundle } from "./client";

export const FRANKENSIM_DIR = process.env.FRANKENSIM_DIR ?? join(homedir(), "projects/frankensim");
const REPO = "https://github.com/Dicklesworthstone/frankensim";
const GALLERY = "examples/assemblies";

/** The devices the page runs live (see README.md, "Demos"). */
export const DEMO_DEVICES = [
  "drum_strike", // strike the drum: impact, two heads, a gas cavity, two microphones, audio
  "elevator", // delete one line, lose the catch
  "forced_oscillator", // same bits as native Rust
  "pocket_watch_escapement", // edit the description: beat and amplitude emerge and move as physics says
  "servo_mass", // a PID controller acting on a body
  "block_on_belt", // stick-slip from a measured friction card
  "thermostat_pair", // a controller on contact conduction
];

function git(args: string[]): Buffer {
  const r = spawnSync("git", ["-C", FRANKENSIM_DIR, "--no-optional-locks", ...args], { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw Error(`git ${args.join(" ")}: ${r.stderr.toString().trim()}`);
  return r.stdout;
}
const sha256 = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

let commit: string | undefined;
/**
 * The commit every bundle is read from, resolved once: the site build's own (src/data.ts sets FRANKENSIM_REV as it
 * starts), else HEAD now. Read at "HEAD" on every call, a FrankenSim commit landing mid-build could mix two commits.
 */
export const headCommit = () => (commit ??= git(["rev-parse", "--verify", `${process.env.FRANKENSIM_REV?.trim() || "HEAD"}^{commit}`]).toString().trim());

/** Every gallery device at HEAD. */
export function galleryDevices(): string[] {
  return git(["ls-tree", "--name-only", headCommit(), `${GALLERY}/`])
    .toString()
    .split("\n")
    .filter((p) => p.endsWith(".fsim"))
    .map((p) => posix.basename(p, ".fsim"))
    .sort();
}

/**
 * A device the README has no row for: the packs its own test in fs-runtime loads, as the test names them
 * (`examples/assemblies/packs/<file>` literals), provided the test reads the committed description (names its path).
 */
function testPacks(device: string): string[] | undefined {
  const path = `crates/fs-runtime/tests/${device}.rs`;
  let test: string;
  try {
    test = git(["show", `${headCommit()}:${path}`]).toString();
  } catch {
    return undefined;
  }
  if (!test.includes(`"${GALLERY}/${device}.fsim"`)) return undefined;
  const paths = [...new Set([...test.matchAll(/"(examples\/assemblies\/packs\/[^"]+\.fs(?:mcd|int|mat)pk)"/g)].map((m) => m[1]!))];
  return paths.length ? paths : undefined;
}
/** Where each device's pack list came from, for its bundle's provenance. */
const listedBy = new Map<string, string>();

/** Device -> repo-relative pack paths, from the gallery README's table at the commit (or the device's own test). */
let readmeRows: Map<string, string[]> | undefined;
export function packList(device: string): string[] {
  if (!readmeRows) {
    readmeRows = new Map();
    const cells = new Map<string, string>();
    for (const line of git(["show", `${headCommit()}:${GALLERY}/README.md`]).toString().split("\n")) {
      if (!line.startsWith("| `")) continue;
      const [, names = "", packs = ""] = line.split("|");
      for (const [, n] of names.matchAll(/`([a-z0-9_]+)\.fsim`/g)) cells.set(n!, packs);
    }
    for (const [n, cell] of cells) {
      let paths = [...cell.matchAll(/`([^`]*\.fs(?:mcd|int|mat)pk)`/g)].map((m) => m[1]!);
      const same = /the cards of `([a-z0-9_]+)\.fsim`/.exec(cell);
      if (!paths.length && same) paths = [...(cells.get(same[1]!) ?? "").matchAll(/`([^`]*\.fs(?:mcd|int|mat)pk)`/g)].map((m) => m[1]!);
      readmeRows.set(n, paths.map((p) => posix.normalize(posix.join(GALLERY, p))));
    }
  }
  const packs = readmeRows.get(device);
  if (packs) {
    listedBy.set(device, `${GALLERY}/README.md, the ${device}.fsim row`);
    return packs;
  }
  const tested = testPacks(device);
  if (!tested) throw Error(`${GALLERY}/README.md has no row for ${device}.fsim, and no test in fs-runtime loads it with named packs`);
  listedBy.set(device, `crates/fs-runtime/tests/${device}.rs, the packs that test loads with the committed ${device}.fsim (${GALLERY}/README.md has no row for it)`);
  return tested;
}

/** A pack's header identity: magic `FSMCDPK\0` or `FSINTPK\0` or `FSMATPK\0`, u32 version, u32 length, the identity. */
export function packIdentity(b: Uint8Array): string {
  const magic = new TextDecoder().decode(b.subarray(0, 8));
  if (!/^FS(MCD|INT|MAT)PK\0$/.test(magic)) throw Error(`not a card pack (magic ${JSON.stringify(magic)})`);
  const n = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(12, true);
  return new TextDecoder().decode(b.subarray(16, 16 + n));
}

/** The `:material`, `:card`, `:fluid`, `:section` and `:nuclear-data` names a description uses. */
export const cardNames = (fsim: string) => [...new Set([...fsim.matchAll(/:(?:material|card|fluid|section|nuclear-data) "([^"]+)"/g)].map((m) => m[1]!))].sort();

const seconds = (q: string) => {
  const m = /^([-+0-9.eE]+)\s*(s|ms|us)$/.exec(q);
  if (!m) return NaN;
  return Number(m[1]) * ({ s: 1, ms: 1e-3, us: 1e-6 } as const)[m[2] as "s" | "ms" | "us"];
};
/** The description's fixed-step time plan (null for an adaptive plan). */
export function timePlan(fsim: string): DeviceBundle["time_plan"] {
  const plan = /\(time-plan([^\n]*)\)/.exec(fsim)?.[1] ?? "";
  const horizon = seconds(/:horizon\s+(\S+)/.exec(plan)?.[1] ?? "");
  const dt = seconds(/:dt\s+(\S+)/.exec(plan)?.[1] ?? "");
  if (!(horizon > 0 && dt > 0)) return null;
  const rate = /:sample-rate\s+([-+0-9.eE]+)Hz/.exec(plan)?.[1];
  return { horizon_s: horizon, dt_s: dt, steps: Math.round(horizon / dt), sample_rate_hz: rate ? Number(rate) : null };
}

export function bundle(device: string): DeviceBundle {
  const fsimPath = `${GALLERY}/${device}.fsim`;
  const fsimBytes = git(["show", `${headCommit()}:${fsimPath}`]);
  const fsim = fsimBytes.toString("utf8");
  const names = cardNames(fsim);
  const packs = packList(device).map((path) => {
    const bytes = git(["show", `${headCommit()}:${path}`]);
    return { path, bytes, identity: packIdentity(bytes) };
  });
  for (const p of packs) {
    if (!names.includes(p.identity)) throw Error(`${device}: pack ${p.path} is "${p.identity}", which ${fsimPath} does not name (${names.join(", ")})`);
  }
  for (const n of names) {
    if (!packs.some((p) => p.identity === n)) throw Error(`${device}: ${fsimPath} names "${n}", which no listed pack provides`);
  }
  return {
    schema: "frankensim-website-device-bundle-v1",
    device,
    source: {
      repo: REPO,
      commit: headCommit(),
      fsim: { path: fsimPath, bytes: fsimBytes.length, sha256: sha256(fsimBytes) },
      packs: packs.map((p) => ({ path: p.path, identity: p.identity, bytes: p.bytes.length, sha256: sha256(p.bytes) })),
      pack_list: `${listedBy.get(device)}; each pack's header identity checked against the description's :material/:card/:fluid/:section/:nuclear-data names`,
    },
    fsim,
    packs: Buffer.concat(packs.map((p) => p.bytes)).toString("base64"),
    pack_lengths: packs.map((p) => p.bytes.length),
    time_plan: timePlan(fsim),
  };
}

/** Writes each bundle to `<out>/<device>.json`; returns the sizes (bytes, gzip -9, brotli 11). */
export function writeBundles(devices: string[], out: string) {
  mkdirSync(out, { recursive: true });
  return devices.map((d) => {
    const json = JSON.stringify(bundle(d));
    writeFileSync(join(out, `${d}.json`), json);
    const raw = Buffer.from(json);
    return {
      device: d,
      bytes: raw.length,
      gzip: gzipSync(raw, { level: 9 }).length,
      brotli: brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
      sha256: sha256(raw),
    };
  });
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const at = args.indexOf("--out");
  const out = at >= 0 ? args.splice(at, 2)[1]! : join(import.meta.dir, "dist/devices");
  const all = args.includes("--all");
  const devices = all ? galleryDevices() : args.length ? args : DEMO_DEVICES;
  const rows = writeBundles(devices, out);
  console.log(`FrankenSim ${headCommit()} -> ${out}`);
  for (const r of rows) console.log(`${r.device.padEnd(32)} ${String(r.bytes).padStart(8)} B  gzip ${String(r.gzip).padStart(7)}  brotli ${String(r.brotli).padStart(7)}`);
}
