/**
 * The kernel diagram (chapter 03): pointing at a stage or a host, tapping it or stepping with the arrow keys (the
 * stage list takes the focus; the keys go on past the last stage to the two hosts) reads what it does and the line
 * of FrankenSim's source that does it. The rows are fetched once (parts.ts `share`).
 */
import { pick, shared, type Row } from "./_pick";

export default async function kernel(el: HTMLElement) {
  const data = await shared<{ rows: Row[]; start: number }>("kernel");
  const plot = el.querySelector(".kd-main")!;
  pick({ root: el, plot, items: [...plot.querySelectorAll("[data-i]")], rows: data.rows, start: data.start });
}
