/** subset-font ships no types: the part src/fonts.ts uses (HarfBuzz's subsetter over a font file's bytes). */
declare module "subset-font" {
  export default function subsetFont(font: Uint8Array, text: string, options?: { targetFormat?: "sfnt" | "truetype" | "woff" | "woff2"; variationAxes?: Record<string, number | { min: number; max: number; default?: number }> }): Promise<Uint8Array>;
}
