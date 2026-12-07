/**
 * The crate atlas: pointing at a crate (or tapping it, or the arrow keys) reads it out, and the tabs colour the
 * crates by their tests or by how many crates use them. Both drawings and the first readout are in the page at
 * their final sizes; this moves one highlight square, swaps text and links, and sets one attribute. The crates'
 * lines come from a file of their own, fetched when the figure comes near; until it arrives the highlight still
 * moves and the readout keeps the crate the build wrote.
 */
import { grid, type GridLayout } from "./_grid";
import { tabs } from "./_tabs";

type Row = [name: string, layer: string, line: string, tests: number, uses: number, usedBy: number];
interface Atlas {
  repo: string;
  layers: Record<string, string>;
  crates: Row[];
}
export default function atlas(el: HTMLElement) {
  const data = JSON.parse(el.querySelector<HTMLScriptElement>('script[data-embed="atlas"]')!.textContent!) as { src: string; start: number; w: GridLayout; n: GridLayout };
  const box = el.querySelector<HTMLElement>(".at")!;
  const field = (k: string) => el.querySelector<HTMLElement>(`[data-k="${k}"]`)!;
  const src = el.querySelector<HTMLAnchorElement>("[data-k-src]")!;
  const contract = el.querySelector<HTMLAnchorElement>("[data-k-contract]")!;
  const docs = el.querySelector<HTMLAnchorElement>("[data-k-docs]");
  let rows: Atlas | null = null;
  let wanted = data.start;
  const show = (i: number) => {
    wanted = i;
    if (!rows) return;
    const [name, layer, line, tests, uses, usedBy] = rows.crates[i]!;
    field("name").textContent = name;
    field("layer").textContent = `${layer} · ${rows.layers[layer] ?? ""}`;
    field("desc").textContent = line;
    field("tests").textContent = tests.toLocaleString("en-US");
    field("uses").textContent = String(uses);
    field("used").textContent = String(usedBy);
    src.href = `${rows.repo}/tree/main/crates/${name}/src`;
    contract.href = `${rows.repo}/blob/main/crates/${name}/CONTRACT.md`;
    if (docs) docs.href = `/docs/crates/#${name}`;
  };
  fetch(data.src)
    .then((r) => (r.ok ? (r.json() as Promise<Atlas>) : Promise.reject(r.status)))
    .then((a) => {
      rows = a;
      if (wanted !== data.start) show(wanted);
    })
    .catch((error) => console.warn("The crate atlas's lines did not load", error));
  tabs(el, (mode) => (box.dataset.mode = mode));
  grid({
    plot: el.querySelector<HTMLElement>(".at-plot")!,
    svgs: { w: el.querySelector<SVGSVGElement>(".at-w")!, n: el.querySelector<SVGSVGElement>(".at-n")! },
    layouts: { w: data.w, n: data.n },
    start: data.start,
    show,
    live: el.querySelector<HTMLElement>(".at-ro[aria-live]"),
  });
}
