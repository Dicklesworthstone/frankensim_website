/**
 * The two small font files that finish the page's own fonts. fontsource's latin and Greek files (src/build.ts) leave
 * out signs the page prints: an arrow, ≤, √, ✓, the superscript digits past ³ and the superscript minus, a subscript
 * e and ṁ. Without these files the browser draws each in a system font, which mixes glyph styles ("6.0×10⁻¹⁴") and
 * costs font lookups while the page is laid out. They are cut here, when the site is built, from the same families:
 *
 * - Inter, from inter-ui (Inter's own release of 4.001, the version fontsource ships, with the same opsz and wght
 *   axes; for these signs its glyphs are the ones fontsource's build draws).
 * - JetBrains Mono, from @expo-google-fonts/jetbrains-mono: Google Fonts' own instances of the 2.211 build fontsource
 *   ships. It has no variable file, so the cut is the SemiBold instance: the page sets these signs at 500 to 650.
 * - What JetBrains Mono has no glyph for (✓, ₑ, ṁ, ⁻) is drawn in mono text from the Inter cut, which static/site.css
 *   also declares for the mono cut's family. ∝ is in neither family, and ∘ is in JetBrains Mono only (the mono cut
 *   holds it); the font stacks in static/site.css name the system fonts that draw them elsewhere.
 *
 * Both families are under the SIL Open Font License 1.1 with no reserved font name, so a subset may keep its name. Each
 * cut keeps its source's copyright, licence and licence-address records (name IDs 0, 13 and 14), and the build serves
 * the licence beside the fonts (/fonts/inter-license.txt, /fonts/jetbrains-mono-license.txt).
 *
 * Each cut is a family of its own ("Inter Symbols", "JetBrains Mono Symbols"), named in the font stacks right after
 * the family it completes: the browser reaches it only for text that needs one of its signs. Declared as further
 * faces of Inter and JetBrains Mono, the cuts were consulted for every run of text, and the page's layout at load
 * took 13% longer (6x CPU); as families of their own it takes no longer than without them.
 *
 * HarfBuzz's subsetter (subset-font, pinned) makes each cut. The build checks that each cut holds every sign it is
 * declared for, keeps Inter's axes, and that static/site.css declares exactly these signs for it.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

export interface Cut {
  /** Served at /fonts/<file>. */
  file: string;
  /** The families static/site.css declares it for, each with the signs it draws for that family. */
  faces: { family: string; signs: string }[];
  /** The source font, in node_modules. */
  from: string;
  /** Axes the cut must keep (the shipped faces are variable). */
  axes: string[];
}
const SUPERSCRIPTS = "⁰⁴⁵⁶⁷⁸⁹";
/** The licence's description and address in the name table, kept besides HarfBuzz's defaults (0–6, the copyright first). */
const LICENCE_NAME_IDS = [13, 14];
export const CUTS: Cut[] = [
  {
    file: "inter-symbols.woff2",
    faces: [
      { family: "Inter Symbols", signs: `→✓≤√ₑṁ⁻${SUPERSCRIPTS}` },
      { family: "JetBrains Mono Symbols", signs: "✓ₑṁ⁻" },
    ],
    from: "inter-ui/variable/InterVariable.woff2",
    axes: ["opsz", "wght"],
  },
  {
    file: "mono-symbols.woff2",
    faces: [{ family: "JetBrains Mono Symbols", signs: `→∘≤√${SUPERSCRIPTS}` }],
    from: "@expo-google-fonts/jetbrains-mono/600SemiBold/JetBrainsMono_600SemiBold.ttf",
    axes: [],
  },
];

/** The signs as a CSS unicode-range, in code point order with runs joined: "U+2070, U+2074-2079, U+2192". */
export function unicodeRange(signs: string) {
  const cps = [...new Set([...signs].map((c) => c.codePointAt(0)!))].sort((a, b) => a - b);
  const hex = (n: number) => n.toString(16).toUpperCase().padStart(4, "0");
  const runs: [number, number][] = [];
  for (const c of cps) {
    const last = runs[runs.length - 1];
    if (last && c === last[1] + 1) last[1] = c;
    else runs.push([c, c]);
  }
  return runs.map(([a, b]) => (a === b ? `U+${hex(a)}` : `U+${hex(a)}-${hex(b)}`)).join(", ");
}

/** Each cut's bytes, checked. `css` is static/site.css, whose @font-face rules must declare each cut as above. */
export async function cutFonts(root: string, css: string) {
  // Loaded here, not at the top: the table above is light to import (a page could preload these files from it).
  const { Blob, Face } = await import("harfbuzzjs");
  const { default: subsetFont } = await import("subset-font");
  const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1]!);
  const out: { file: string; bytes: Uint8Array }[] = [];
  for (const cut of CUTS) {
    const signs = [...new Set(cut.faces.flatMap((f) => [...f.signs]))].join("");
    const source = readFileSync(join(root, "node_modules", cut.from));
    const sfnt = await subsetFont(source, signs, { targetFormat: "sfnt", preserveNameIds: LICENCE_NAME_IDS });
    const face = new Face(new Blob(new Uint8Array(sfnt)));
    const has = new Set(face.collectUnicodes());
    const missing = [...signs].filter((c) => !has.has(c.codePointAt(0)!));
    if (missing.length) throw Error(`${cut.from} has no glyph for ${missing.join(" ")}: src/fonts.ts declares it for /fonts/${cut.file}`);
    const names = new Set(face.listNames().map((n) => n.nameId));
    const dropped = [0, ...LICENCE_NAME_IDS].filter((id) => !names.has(id));
    if (dropped.length) throw Error(`/fonts/${cut.file} lost its copyright or licence records (name IDs ${dropped.join(", ")}), which the OFL asks each copy to carry`);
    const axes = Object.keys(face.getAxisInfos());
    if (cut.axes.some((a) => !axes.includes(a))) throw Error(`/fonts/${cut.file} lost its ${cut.axes.join(" and ")} axes (it has ${axes.join(", ") || "none"})`);
    for (const f of cut.faces) {
      const rule = faces.find((r) => r.includes(`url(/fonts/${cut.file})`) && r.replace(/"/g, "").includes(`font-family: ${f.family};`));
      const range = rule?.match(/unicode-range:\s*([^;]*);/)?.[1]?.replace(/\s+/g, " ").trim();
      if (range !== unicodeRange(f.signs)) throw Error(`static/site.css must declare /fonts/${cut.file} for ${f.family} with unicode-range: ${unicodeRange(f.signs)} (it has ${range ?? "no such rule"})`);
    }
    out.push({ file: cut.file, bytes: new Uint8Array(await subsetFont(source, signs, { targetFormat: "woff2", preserveNameIds: LICENCE_NAME_IDS })) });
  }
  return out;
}
