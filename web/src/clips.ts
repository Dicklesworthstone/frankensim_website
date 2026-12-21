/**
 * `bun run clips`: copies the listening pairs of chapter 06 into media/clips/, with a record of where each file came
 * from. Run it by hand when the pairs should change; the build only copies its output (media/clips/clips.json says
 * what is there, and the build stops if a file is not the one recorded).
 *
 * Each pair is one note the committed grade ledger names held out (a name, not a blind test: see chapter 06): FrankenSim's offline
 * render of it, and the real recording it is graded against, as the /instrument-tests/ app plays them, with the
 * app's spectrogram of each. The files are read from that app's built data in the FrankenSim checkout
 * (apps/instrument-explorer/dist-cf/instrument-tests/data), which the app builds from its own pipeline; the
 * checkout does not commit audio. Before copying, the script checks that the app's pair is the render the committed
 * ledger graded: the same render commit and the same strict tally.
 *
 * It needs ImageMagick and cwebp (the spectrograms are re-encoded at quality 72); the audio is copied byte for byte.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const fsim = resolve(process.env.FRANKENSIM_DIR ?? join(process.env.HOME ?? "", "projects/frankensim"));
const app = "apps/instrument-explorer/dist-cf/instrument-tests/data";
const data = join(fsim, app);
const dest = join(root, "media/clips");
mkdirSync(dest, { recursive: true });

/** The pairs: three ways of making a sound (struck, bowed, blown), each a note the grade ledger names held out. */
const PAIRS: [family: string, note: string][] = [
  ["xylophone", "B4"],
  ["violin", "D4"],
  ["trombone", "G2"],
];

const sha256 = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const git = (...args: string[]) => {
  const p = Bun.spawnSync(["git", "-C", fsim, ...args], { stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) throw Error(`git ${args.join(" ")}: ${p.stderr.toString()}`);
  return p.stdout.toString();
};
const ledger = git("show", "HEAD:data/instruments/grade-ledger.jsonl")
  .split("\n")
  .filter((l) => l.trim())
  .map((l) => JSON.parse(l) as { family: string; note_id: string; split: string; variant_status: string; commit: string; tally: { strict: { inside: number; outside: number } } });

interface Pair {
  id: string;
  note: string;
  split: string;
  duration_s: number;
  audio: { ours: string; real: string };
  level_match: string;
  ours: { git_sha: string; observer: string; rendered_utc?: string; sample_rate?: number };
  real: { reference_id: string; file: string; segment_s: [number, number]; credit: string; licence: string; url: string };
  tally: { strict: { inside: number; outside: number; no_ruler: number } };
  figures: { spectrogram: { img: { real: string; ours: string }; f_lo_hz: number; f_hi_hz: number; span_db: number } };
  f0_hz: { real: number; ours: number };
}

const index = JSON.parse(readFileSync(join(data, "index.json"), "utf8")) as { built_utc: string; ref_sha: string };
const out: Record<string, unknown>[] = [];
for (const [family, note] of PAIRS) {
  const fam = JSON.parse(readFileSync(join(data, "family", `${family}.json`), "utf8")) as { title: string; pairs: Pair[] };
  const p = fam.pairs.find((x) => x.id === note);
  if (!p) throw Error(`${family}.json has no pair ${note}`);
  const row = ledger.find((g) => g.family === family && g.note_id === note && g.variant_status === "kept");
  if (!row) throw Error(`The committed ledger keeps no grade for ${family} ${note}`);
  if (row.split !== "held_out") throw Error(`${family} ${note} is not a held-out note in the committed ledger`);
  if (!row.commit.startsWith(p.ours.git_sha.slice(0, 9)) && !p.ours.git_sha.startsWith(row.commit.slice(0, 9)))
    throw Error(`${family} ${note}: the app plays a render of ${p.ours.git_sha}; the committed ledger graded ${row.commit}`);
  if (row.tally.strict.inside !== p.tally.strict.inside || row.tally.strict.outside !== p.tally.strict.outside)
    throw Error(`${family} ${note}: the app's tally is not the committed ledger's`);
  if (!/free to use without restriction/.test(p.real.licence)) throw Error(`${family} ${note}: the recording's licence (${p.real.licence}) is not one this site copies`);

  const files: Record<string, { file: string; from: string; sha256: string; bytes: number; width?: number; height?: number }> = {};
  for (const side of ["ours", "real"] as const) {
    const rel = p.audio[side].split("?")[0]!;
    const bytes = readFileSync(join(data, rel));
    if (bytes.length > 150_000) throw Error(`${rel} is ${bytes.length} bytes; a clip stays under about 150 KB`);
    const file = `${family}-${note}-${side}.m4a`;
    writeFileSync(join(dest, file), bytes);
    files[`audio-${side}`] = { file, from: `${app}/${rel}`, sha256: sha256(bytes), bytes: bytes.length };

    const img = p.figures.spectrogram.img[side].split("?")[0]!;
    const src = readFileSync(join(data, img));
    const pic = `${family}-${note}-${side}.webp`;
    const png = Bun.spawnSync(["magick", join(data, img), "png:-"], { stdout: "pipe", stderr: "pipe" });
    if (png.exitCode !== 0) throw Error(`magick: ${png.stderr.toString()}`);
    const enc = Bun.spawnSync(["cwebp", "-quiet", "-q", "72", "-o", join(dest, pic), "--", "-"], { stdin: png.stdout, stdout: "pipe", stderr: "pipe" });
    if (enc.exitCode !== 0) throw Error(`cwebp: ${enc.stderr.toString()}`);
    const size = Bun.spawnSync(["magick", "identify", "-format", "%w %h", join(dest, pic)], { stdout: "pipe" }).stdout.toString().split(" ").map(Number);
    if (size.length !== 2 || !size.every((n) => n > 0)) throw Error(`magick identify could not size ${pic}`);
    const made = readFileSync(join(dest, pic));
    files[`spectrogram-${side}`] = { file: pic, from: `${app}/${img} (sha256 ${sha256(src)}, re-encoded as WebP at quality 72)`, sha256: sha256(made), bytes: made.length, width: size[0], height: size[1] };
  }
  out.push({
    family,
    title: fam.title,
    note,
    duration_s: p.duration_s,
    tally: p.tally.strict,
    render: { commit: p.ours.git_sha, observer: p.ours.observer, rendered: p.ours.rendered_utc ?? null, f0_hz: p.f0_hz.ours },
    recording: { ...p.real, f0_hz: p.f0_hz.real },
    level_match: p.level_match,
    spectrogram: { f_lo_hz: p.figures.spectrogram.f_lo_hz, f_hi_hz: p.figures.spectrogram.f_hi_hz, span_db: p.figures.spectrogram.span_db },
    files,
  });
}
writeFileSync(
  join(dest, "clips.json"),
  JSON.stringify({ app: "/instrument-tests/ (apps/instrument-explorer)", built: index.built_utc, appRef: index.ref_sha, copied: new Date().toISOString().slice(0, 10), pairs: out }, null, 1) + "\n",
);
console.log(`Copied ${out.length} pairs into media/clips/ from the instrument-tests build of ${index.built_utc} (${index.ref_sha}).`);
