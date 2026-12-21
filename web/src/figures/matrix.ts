/**
 * The grade matrix: pointing at a note (or tapping it, or the arrow keys) reads out its grade, and the tabs light
 * all notes, the ones named held out or the ones used in tuning. The build draws both versions of the matrix and the readout for one
 * note at their final sizes; this moves one highlight square, swaps the readout's text and sets one attribute.
 */
import { grid, type GridLayout } from "./_grid";
import { shared } from "./_pick";
import { tabs } from "./_tabs";

type Row = [fam: string, note: string, group: number, inside: number, outside: number, noRuler: number, graded: string, render: string];
/** A note's readout, worded exactly as the build words its first one (readout() in src/chapters/instruments.ts). */
const GROUPS = ["Used in tuning", "Held out · tuned earlier", "Held out · picked by grade", "Held out · history unclear", "Held out · no record"];
const words = ([fam, note, group, inside, outside, noRuler, graded, render]: Row) => {
  const ruled = inside + outside;
  return {
    fam,
    note,
    split: GROUPS[group]!,
    held: group ? "1" : "0",
    big: ruled ? `${inside} of ${ruled}` : `${noRuler} measured`,
    what: ruled ? "measures inside the spread between real recordings" : "against one recording, with no second take to set a spread",
    w: ruled ? `${Math.round((inside / ruled) * 100)}%` : "0%",
    foot: `graded ${graded} · render ${render}`,
  };
};
export default async function matrix(el: HTMLElement) {
  const fields = [...el.querySelectorAll<HTMLElement>("[data-k]")];
  const bar = el.querySelector<HTMLElement>("[data-k-w]");
  const held = el.querySelector<HTMLElement>("[data-k-held]");
  const box = el.querySelector<HTMLElement>(".gm")!;
  tabs(el, (view) => (box.dataset.view = view));
  // Every note's grade, kept out of the page (parts.ts `share`): fetched once, when the matrix comes near.
  const data = await shared<{ notes: Row[]; start: number; w: GridLayout; n: GridLayout }>("matrix");
  grid({
    plot: el.querySelector<HTMLElement>(".gm-plot")!,
    svgs: { w: el.querySelector<SVGSVGElement>(".gm-w")!, n: el.querySelector<SVGSVGElement>(".gm-n")! },
    layouts: { w: data.w, n: data.n },
    start: data.start,
    live: el.querySelector<HTMLElement>(".gm-ro[aria-live]"),
    show(i) {
      const n = words(data.notes[i]!);
      for (const f of fields) f.textContent = n[f.dataset.k as keyof typeof n];
      bar?.style.setProperty("--w", n.w);
      if (held) held.dataset.held = n.held;
    },
  });
}
