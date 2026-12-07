/** subset-font ships no types: the part src/fonts.ts uses (HarfBuzz's subsetter over a font file's bytes). */
declare module "subset-font" {
  export default function subsetFont(
    font: Uint8Array,
    text: string,
    options?: {
      targetFormat?: "sfnt" | "truetype" | "woff" | "woff2";
      /** Name-table records kept besides HarfBuzz's default ones (0–6). */
      preserveNameIds?: number[];
      variationAxes?: Record<string, number | { min: number; max: number; default?: number }>;
    },
  ): Promise<Uint8Array>;
}
