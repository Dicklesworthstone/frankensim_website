/**
 * The coupling matrix (chapter 05): pointing at a cell, tapping it or stepping with the arrow keys through the
 * coupled pairs lists the devices that couple those two domains. The rows are fetched once (parts.ts `share`).
 */
import { pick, shared, type Row } from "./_pick";

export default async function coupling(el: HTMLElement) {
  const data = await shared<{ rows: Row[]; start: number }>("coupling");
  const plot = el.querySelector<HTMLElement>(".cm-grid")!;
  const cells = [...plot.querySelectorAll<HTMLButtonElement>("button[data-i]")];
  // The grid is one stop for the Tab key, and the arrow keys step through its cells, as its label says; each cell
  // stays a button for a pointer, a tap or a screen reader's own cursor (a click picks it).
  for (const c of cells) c.tabIndex = -1;
  pick({ root: el, plot, items: cells, rows: data.rows, start: data.start });
}
