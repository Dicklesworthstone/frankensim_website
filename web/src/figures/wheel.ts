/**
 * The hero's domain wheel: pointing at a domain or a chord, tapping it, or stepping with the arrow keys reads it out
 * (a domain lights the pairs it is part of; a pair lights its two domains). Leaving the wheel with the mouse, or
 * Escape, goes back to the summary. The wheel and its readout are drawn by the build (src/hero.ts) at their final
 * sizes; this swaps classes and text. The rows are fetched once (parts.ts `share`).
 */
import { pick, shared, type Row } from "./_pick";

export default async function wheel(el: HTMLElement) {
  const data = await shared<{ rows: Row[]; light: number[][]; summary: Row }>("wheel");
  const plot = el.querySelector(".wh-plot")!;
  const items = [...plot.querySelectorAll<SVGElement>("[data-i]")];
  // The contact band's own label belongs to the sector drawn in two bands (mechanics): it is lit and dimmed with it.
  const sub = plot.querySelector(".sl-sub");
  const bands = new Map<string, number>();
  for (const s of plot.querySelectorAll<SVGElement>(".sc")) bands.set(s.dataset.i!, (bands.get(s.dataset.i!) ?? 0) + 1);
  const banded = Number([...bands].find(([, n]) => n > 1)?.[0] ?? Number.NaN);
  pick({
    root: el,
    plot,
    items,
    rows: data.rows,
    start: -1,
    summary: data.summary,
    light: (i) => data.light[i] ?? [],
    reset: true,
    after: (i) => sub?.classList.toggle("on", i === banded || (i >= 0 && (data.light[i] ?? []).includes(banded))),
  });
}
