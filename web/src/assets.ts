/**
 * Files the pages point at by content hash: the machines' posters (made by `bun run posters`, see src/posters.ts) and
 * the listening pairs (`bun run clips`). Their addresses are known here, before any page is written; build.ts copies
 * the bytes to those addresses.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
export const hash = (bytes: string | Uint8Array) => Bun.hash(bytes).toString(16).padStart(16, "0").slice(0, 10);

interface PosterFile {
  file: string;
  width: number;
  height: number;
  bytes: number;
}
interface PosterEntry {
  from: string;
  alt?: string;
  sha256: string;
  files: { lg: PosterFile; "-sm": PosterFile };
}
const ledger = JSON.parse(readFileSync(join(root, "media/posters/posters.json"), "utf8")) as Record<string, PosterEntry>;

export interface Image {
  url: string;
  width: number;
  height: number;
  disk: string;
}
/** One poster in two sizes, and where its picture came from. */
export interface Poster {
  lg: Image;
  sm: Image;
  from: string;
  /** A whole share card's alt text, in its own page's words. */
  alt?: string;
}
const image = (f: PosterFile): Image => {
  const disk = join(root, "media/posters", f.file);
  const bytes = readFileSync(disk);
  if (bytes.length !== f.bytes) throw Error(`${f.file} is not the file posters.json describes: run \`bun run posters\``);
  return { url: `/assets/posters/${f.file.replace(/\.webp$/, "")}.${hash(bytes)}.webp`, width: f.width, height: f.height, disk };
};
/** Posters the site never shows: the Wright Flyer is kept off the site (the owner's decision, 2026-12-07). Its files
 * stay in media/posters/ but are not published. */
const UNSHOWN = new Set(["wright-flyer"]);
export const posters: Record<string, Poster> = Object.fromEntries(
  Object.entries(ledger)
    .filter(([id]) => !UNSHOWN.has(id))
    .map(([id, p]) => [id, { lg: image(p.files.lg), sm: image(p.files["-sm"]), from: p.from, alt: p.alt }]),
);
export const poster = (id: string) => {
  const p = posters[id];
  if (!p) throw Error(`No poster for ${id}: run \`bun run posters\``);
  return p;
};

/* ---------- The listening pairs of chapter 06 (made by `bun run clips`, see src/clips.ts) ---------- */
interface ClipFile {
  file: string;
  from: string;
  sha256: string;
  bytes: number;
  width?: number;
  height?: number;
}
interface ClipPair {
  family: string;
  title: string;
  note: string;
  duration_s: number;
  tally: { inside: number; outside: number; no_ruler: number };
  render: { commit: string; observer: string; rendered: string | null; f0_hz: number };
  recording: { reference_id: string; file: string; segment_s: [number, number]; credit: string; licence: string; url: string; f0_hz: number };
  level_match: string;
  spectrogram: { f_lo_hz: number; f_hi_hz: number; span_db: number };
  files: Record<"audio-ours" | "audio-real" | "spectrogram-ours" | "spectrogram-real", ClipFile>;
}
const clipLedger = JSON.parse(readFileSync(join(root, "media/clips/clips.json"), "utf8")) as { built: string; appRef: string; app: string; pairs: ClipPair[] };
export const clipsMeta = { built: clipLedger.built, appRef: clipLedger.appRef, app: clipLedger.app };
/** A copied file at its content-hashed address, checked against the SHA-256 that clips.json records. */
export interface ClipAsset extends ClipFile {
  url: string;
  disk: string;
}
const clipAsset = (f: ClipFile): ClipAsset => {
  const disk = join(root, "media/clips", f.file);
  const bytes = readFileSync(disk);
  if (new Bun.CryptoHasher("sha256").update(bytes).digest("hex") !== f.sha256) throw Error(`${f.file} is not the file clips.json records: run \`bun run clips\``);
  const dot = f.file.lastIndexOf(".");
  return { ...f, disk, url: `/assets/clips/${f.file.slice(0, dot)}.${hash(bytes)}${f.file.slice(dot)}` };
};
export const clips = clipLedger.pairs.map((p) => ({
  ...p,
  files: Object.fromEntries(Object.entries(p.files).map(([k, f]) => [k, clipAsset(f)])) as Record<keyof ClipPair["files"], ClipAsset>,
}));
