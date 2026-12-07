/**
 * The ratchet (chapter 03): pointing at a commit, tapping it or stepping with the arrow keys reads its date, its
 * subject, the pairing entry points it allowed and the Components it held. The rows are fetched once (parts.ts
 * `share`).
 */
import { pick, shared, type Row } from "./_pick";

export default async function ratchet(el: HTMLElement) {
  const data = await shared<{ rows: Row[]; start: number }>("ratchet");
  const plot = el.querySelector(".rt-plot")!;
  pick({ root: el, plot, items: [...plot.querySelectorAll("[data-i]")], rows: data.rows, start: data.start });
}
