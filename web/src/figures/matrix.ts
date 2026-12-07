/**
 * The grade matrix's readout: pointing at a cell (or tapping it, or moving with the arrow keys) shows that note's
 * grade. The build draws both versions of the matrix (wide and narrow) and the readout for one note, each at its
 * final size; this moves one highlight square and swaps the readout's text, so nothing on the page moves.
 */
import { tabs } from "./_tabs";

interface Layout {
  cols: number;
  pitch: number;
  cell: number;
  label: number;
  top: number;
  /** Each note's [row, column] in this drawing. */
  at: [number, number][];
}
interface Note {
  fam: string;
  note: string;
  split: string;
  held: string;
  big: string;
  what: string;
  w: string;
  foot: string;
}
export default function matrix(el: HTMLElement) {
  const data = JSON.parse(el.querySelector<HTMLScriptElement>('script[data-embed="matrix"]')!.textContent!) as { notes: Note[]; start: number; w: Layout; n: Layout };
  const plot = el.querySelector<HTMLElement>(".gm-plot")!;
  const svgs = { w: el.querySelector<SVGSVGElement>(".gm-w")!, n: el.querySelector<SVGSVGElement>(".gm-n")! };
  const fields = [...el.querySelectorAll<HTMLElement>("[data-k]")];
  const bar = el.querySelector<HTMLElement>("[data-k-w]");
  const held = el.querySelector<HTMLElement>("[data-k-held]");
  // Which drawing is showing: the narrow one below 700 px (home.css), read once per change, never per frame.
  const narrow = matchMedia("(max-width: 699px)");
  const layout = () => (narrow.matches ? "n" : "w");
  const index = (L: Layout) => {
    const m = new Map<string, number>();
    L.at.forEach(([r, c], i) => m.set(`${r},${c}`, i));
    return m;
  };
  const cells = { w: index(data.w), n: index(data.n) };
  let current = data.start;
  const box = el.querySelector<HTMLElement>(".gm")!;
  tabs(el, (view) => (box.dataset.view = view));

  const show = (i: number) => {
    const n = data.notes[i];
    if (!n) return;
    current = i;
    for (const f of fields) f.textContent = n[f.dataset.k as keyof Note];
    bar?.style.setProperty("--w", n.w);
    if (held) held.dataset.held = n.held;
    for (const k of ["w", "n"] as const) {
      const L = data[k];
      const [r, c] = L.at[i]!;
      svgs[k].querySelector(".gm-cur")!.setAttribute("transform", `translate(${c * L.pitch} ${r * L.pitch})`);
    }
  };
  show(current);

  // The cell under the pointer, from the drawing's own units; a pointer between cells keeps the last one.
  const pick = (e: PointerEvent) => {
    const k = layout();
    const L = data[k];
    const box = svgs[k].getBoundingClientRect();
    const scale = svgs[k].viewBox.baseVal.width / box.width;
    const x = (e.clientX - box.left) * scale - L.label;
    const y = (e.clientY - box.top) * scale - L.top;
    if (x < 0 || y < 0) return;
    const i = cells[k].get(`${Math.floor(y / L.pitch)},${Math.floor(x / L.pitch)}`);
    if (i !== undefined && i !== current) show(i);
  };
  plot.addEventListener("pointermove", pick);
  plot.addEventListener("pointerdown", pick);

  // Arrow keys: along a family's notes, and up or down to the nearest note of the next family.
  plot.addEventListener("keydown", (e) => {
    const k = layout();
    const L = data[k];
    const [r, c] = L.at[current]!;
    let next: number | undefined;
    if (e.key === "ArrowRight") next = current + 1 < data.notes.length ? current + 1 : undefined;
    else if (e.key === "ArrowLeft") next = current > 0 ? current - 1 : undefined;
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const step = e.key === "ArrowDown" ? 1 : -1;
      for (let row = r + step; row >= 0 && row < 200 && next === undefined; row += step) {
        let bestCol = -1;
        for (const [i, [rr, cc]] of L.at.entries()) if (rr === row && cc <= c && cc > bestCol) [next, bestCol] = [i, cc];
        if (next === undefined && !L.at.some(([rr]) => rr === row)) break;
      }
    } else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = data.notes.length - 1;
    else return;
    e.preventDefault();
    if (next !== undefined) show(next);
  });
}
