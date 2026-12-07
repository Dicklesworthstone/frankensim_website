/**
 * The shared substrate (chapter 02): pointing at a crate, tapping it or stepping with the arrow keys reads how many
 * crates build on it and which domains' own crates use it directly. The rows are fetched once (parts.ts `share`).
 */
import { pick, shared, type Row } from "./_pick";

export default async function substrate(el: HTMLElement) {
  const data = await shared<{ rows: Row[]; start: number }>("substrate");
  const plot = el.querySelector(".ss-rows")!;
  pick({ root: el, plot, items: [...plot.querySelectorAll("[data-i]")], rows: data.rows, start: data.start });
}
