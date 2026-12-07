/**
 * A grid of cells drawn at build time in two versions (wide, and narrow below 700 px), with one highlight square:
 * pointing at a cell, tapping it or moving with the arrow keys picks it, and the figure shows that cell's numbers.
 * Nothing is drawn per frame and nothing runs while the page scrolls: a pointer moving over the drawing measures it
 * once per move (before anything is written), and a pick moves the highlight with one transform and swaps text.
 */
export interface GridLayout {
  pitch: number;
  cell: number;
  /** Where the first column starts, in the drawing's units. */
  label: number;
  /** The top of each row, in the drawing's units. */
  rowY: number[];
  /** Each item's [row, column]; or, for a drawing whose bands each fill their rows in order (the crate atlas), `cols`
   * and each band's item count, from which `cells` writes the same list. */
  at?: [number, number][];
  cols?: number;
  bands?: number[];
}
type Placed = GridLayout & { at: [number, number][] };
/** A layout's [row, column] for each item: as given, or written out band by band, each band starting a new row. */
function cellsOf(L: GridLayout): [number, number][] {
  if (L.at) return L.at;
  const at: [number, number][] = [];
  let row = 0;
  for (const n of L.bands ?? []) {
    for (let k = 0; k < n; k++) at.push([row + Math.floor(k / L.cols!), k % L.cols!]);
    row += Math.max(1, Math.ceil(n / L.cols!));
  }
  return at;
}

export function grid(o: {
  plot: HTMLElement;
  svgs: { w: SVGSVGElement; n: SVGSVGElement };
  layouts: { w: GridLayout; n: GridLayout };
  start: number;
  show: (i: number) => void;
  /**
   * The readout's live region: it speaks for a key or a press, and is silent while a pointer merely moves across
   * the cells, so a screen reader is not read every cell the pointer crosses.
   */
  live?: HTMLElement | null;
}) {
  const narrow = matchMedia("(max-width: 699px)");
  const which = () => (narrow.matches ? "n" : "w");
  const layouts: { w: Placed; n: Placed } = { w: { ...o.layouts.w, at: cellsOf(o.layouts.w) }, n: { ...o.layouts.n, at: cellsOf(o.layouts.n) } };
  const lookup = (L: Placed) => new Map(L.at.map(([r, c], i) => [`${r},${c}`, i]));
  const cells = { w: lookup(layouts.w), n: lookup(layouts.n) };
  const count = layouts.w.at.length;
  let current = -1;

  const pick = (i: number, speak = true) => {
    if (i === current || i < 0 || i >= count) return;
    current = i;
    const say = speak ? "polite" : "off";
    if (o.live && o.live.getAttribute("aria-live") !== say) o.live.setAttribute("aria-live", say);
    for (const k of ["w", "n"] as const) {
      const L = layouts[k];
      const [r, c] = L.at[i]!;
      o.svgs[k].querySelector(".g-cur")?.setAttribute("transform", `translate(${c * L.pitch} ${L.rowY[r]! - L.rowY[0]!})`);
    }
    o.show(i);
  };
  pick(o.start, false);

  const point = (e: PointerEvent) => {
    const k = which();
    const L = layouts[k];
    const svg = o.svgs[k];
    const box = svg.getBoundingClientRect();
    const scale = svg.viewBox.baseVal.width / box.width;
    const x = (e.clientX - box.left) * scale - L.label;
    const y = (e.clientY - box.top) * scale;
    if (x < 0) return;
    const r = L.rowY.findIndex((top) => y >= top && y < top + L.pitch);
    if (r < 0) return;
    const i = cells[k].get(`${r},${Math.floor(x / L.pitch)}`);
    if (i !== undefined) pick(i, e.type === "pointerdown");
  };
  o.plot.addEventListener("pointermove", point);
  o.plot.addEventListener("pointerdown", point);

  // Left and right walk the items in order; up and down go to the nearest item in the row above or below.
  o.plot.addEventListener("keydown", (e) => {
    const L = layouts[which()];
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
