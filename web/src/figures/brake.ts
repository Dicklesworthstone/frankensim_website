/**
 * The eddy-current brake (chapter 02): pointing at a box of the fan-out reads where it comes from and lights what
 * feeds it and what it feeds; choosing a starting temperature lights that run's speed curve, its point on the card's
 * σ(T) and its numbers. Every run was computed by FrankenSim's runtime when the page was built (src/physics.ts).
 */
import { embedded, pick, shared, type Row } from "./_pick";

export default async function brake(el: HTMLElement) {
  // The runs first: their four rows are in the page, so the buttons work at once. A run is chosen by its button (a
  // click, Enter or Space; the arrow keys move along the buttons and choose as they go) or by pointing at its curve
  // or its point on σ(T). Passing the mouse over a button does not choose it.
  const run = el.querySelector<HTMLElement>(".bk-run")!;
  const plots = run.querySelector<HTMLElement>(".bk-plots")!;
  const buttons = [...run.querySelectorAll<HTMLButtonElement>(".bk-ctl button[data-i]")];
  const rows = embedded<Row[]>(run, "brake-run");
  // The run's numbers in a sentence, in a status line (a polite live region) that only a deliberate choice rewrites:
  // a button, a key, a tap or a click on a curve. The mouse passing over a curve shows its numbers and says nothing.
  const status = run.querySelector<HTMLElement>(".bk-say");
  const say = (i: number) => {
    const s = rows[i]?.say;
    if (status && s && status.textContent !== s) status.textContent = s;
  };
  let chosen = 0;
  const choose = pick({
    root: run,
    plot: plots,
    items: [...plots.querySelectorAll("[data-i]")],
    rows,
    start: 0,
    after: (i, deliberate) => {
      chosen = i;
      for (const b of buttons) b.setAttribute("aria-pressed", String(Number(b.dataset.i) === i));
      if (deliberate) say(i);
    },
  });
  // A button's click (or Enter, or Space) speaks even when the mouse has already shown that run by passing over it.
  for (const b of buttons)
    b.addEventListener("click", () => {
      choose(Number(b.dataset.i));
      say(Number(b.dataset.i));
    });
  // So does a click on a curve or its point on σ(T): the mouse always passes over a curve before it clicks it, and that
  // pass has already shown the run, silently, so the pick itself would not speak again. (A tap spoke as it picked.)
  plots.addEventListener("click", (e) => {
    const t = (e.target as Element).closest("[data-i]");
    if (t && plots.contains(t)) say(Number(t.getAttribute("data-i")));
  });
  run.querySelector(".bk-ctl")!.addEventListener("keydown", (e) => {
    const k = (e as KeyboardEvent).key;
    const n = buttons.length;
    const at = buttons.indexOf(e.target as HTMLButtonElement);
    if (at < 0) return;
    const next = k === "ArrowRight" || k === "ArrowDown" ? (at + 1) % n : k === "ArrowLeft" || k === "ArrowUp" ? (at - 1 + n) % n : k === "Home" ? 0 : k === "End" ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    buttons[next]!.focus();
    if (next !== chosen) choose(next);
  });
  const fan = el.querySelector<HTMLElement>(".bk-fanwrap")!;
  const data = await shared<{ rows: Row[]; light: number[][]; summary: Row }>("brake-fan");
  const plot = fan.querySelector(".bk-fan")!;
  pick({ root: fan, plot, items: [...plot.querySelectorAll("[data-i]")], rows: data.rows, start: -1, summary: data.summary, light: (i) => data.light[i] ?? [], reset: true });
}
