/**
 * The fin chart's readout: choosing a flow rate (pointer, focus or Enter) shows its four numbers. The readout's
 * markup is written by the build for the worst point, at its final size; this only swaps its text and one bar's
 * width, so nothing moves.
 */
interface Row {
  re: string;
  measured: string;
  computed: string;
  err: string;
  env: string;
  used: string;
}
export default function fins(el: HTMLElement) {
  const rows = JSON.parse(el.querySelector<HTMLScriptElement>('script[data-embed="fins"]')!.textContent!) as Row[];
  const points = [...el.querySelectorAll<SVGGElement>("g.fins-pt")];
  const fields = [...el.querySelectorAll<HTMLElement>("[data-k]")];
  const bar = el.querySelector<HTMLElement>("[data-k-w]");
  const show = (i: number) => {
    const r = rows[i];
    if (!r) return;
    for (const f of fields) f.textContent = r[f.dataset.k as keyof Row];
    bar?.style.setProperty("--w", r.used);
    points.forEach((p, j) => {
      p.classList.toggle("on", j === i);
      p.setAttribute("aria-pressed", String(j === i));
    });
  };
  for (const p of points) {
    const i = Number(p.dataset.i);
    p.addEventListener("pointerenter", () => show(i));
    p.addEventListener("focus", () => show(i));
    p.addEventListener("click", () => show(i));
    p.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        show(i);
      }
    });
  }
}
