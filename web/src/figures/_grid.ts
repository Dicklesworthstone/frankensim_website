/**
 * A grid of cells drawn at build time in two versions (wide, and narrow below 700 px), with one highlight square:
 * pointing at a cell, tapping it or moving with the arrow keys picks it, and the figure shows that cell's numbers.
 * Nothing is drawn or measured per frame: a pick moves the highlight with one transform and the readout swaps text.
 */
export interface GridLayout {
  pitch: number;
  cell: number;
  /** Where the first column starts, in the drawing's units. */
  label: number;
  /** The top of each row, in the drawing's units. */
  rowY: number[];
  /** Each item's [row, column]. */
  at: [number, number][];
}

export function grid(o: {
  plot: HTMLElement;
  svgs: { w: SVGSVGElement; n: SVGSVGElement };
  layouts: { w: GridLayout; n: GridLayout };
  start: number;
  show: (i: number) => void;
}) {
  const narrow = matchMedia("(max-width: 699px)");
  const which = () => (narrow.matches ? "n" : "w");
  const lookup = (L: GridLayout) => new Map(L.at.map(([r, c], i) => [`${r},${c}`, i]));
  const cells = { w: lookup(o.layouts.w), n: lookup(o.layouts.n) };
  const count = o.layouts.w.at.length;
  let current = -1;

  const pick = (i: number) => {
    if (i === current || i < 0 || i >= count) return;
    current = i;
    for (const k of ["w", "n"] as const) {
      const L = o.layouts[k];
      const [r, c] = L.at[i]!;
      o.svgs[k].querySelector(".g-cur")?.setAttribute("transform", `translate(${c * L.pitch} ${L.rowY[r]! - L.rowY[0]!})`);
    }
    o.show(i);
  };
  pick(o.start);

  const point = (e: PointerEvent) => {
    const k = which();
    const L = o.layouts[k];
    const svg = o.svgs[k];
    const box = svg.getBoundingClientRect();
    const scale = svg.viewBox.baseVal.width / box.width;
    const x = (e.clientX - box.left) * scale - L.label;
    const y = (e.clientY - box.top) * scale;
    if (x < 0) return;
    const r = L.rowY.findIndex((top) => y >= top && y < top + L.pitch);
    if (r < 0) return;
    const i = cells[k].get(`${r},${Math.floor(x / L.pitch)}`);
    if (i !== undefined) pick(i);
  };
  o.plot.addEventListener("pointermove", point);
  o.plot.addEventListener("pointerdown", point);

  // Left and right walk the items in order; up and down go to the nearest item in the row above or below.
  o.plot.addEventListener("keydown", (e) => {
    const L = o.layouts[which()];
    const [r, c] = L.at[current]!;
    let next: number | undefined;
    if (e.key === "ArrowRight") next = current + 1;
    else if (e.key === "ArrowLeft") next = current - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = count - 1;
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const row = r + (e.key === "ArrowDown" ? 1 : -1);
      let col = -1;
      L.at.forEach(([rr, cc], i) => {
        if (rr === row && cc <= c && cc > col) [next, col] = [i, cc];
      });
    } else return;
    e.preventDefault();
    if (next !== undefined) pick(next);
  });
}
