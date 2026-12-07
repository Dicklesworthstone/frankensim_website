/**
 * The constellation of chapter 02: pointing at a project, tapping it or focusing it reads it out below the drawing.
 * Both drawings and the first readout are in the page at their final sizes; this moves one class and swaps text.
 * The arrow keys step through the projects in the readout's order.
 */
import { shared } from "./_pick";

interface Row {
  name: string;
  wire: string;
  line: string;
  role: string;
  takes: [string, string][];
  site: string;
}
export default async function constellation(el: HTMLElement) {
  // Every project's readout, kept out of the page (parts.ts `share`): fetched once, when the drawing comes near.
  const rows = await shared<Row[]>("constellation");
  const field = (k: string) => el.querySelector<HTMLElement>(`[data-k="${k}"]`)!;
  const site = field("site") as HTMLAnchorElement;
  const nodes = [...el.querySelectorAll<SVGGElement>(".cn")];
  // The readout speaks for a focus, a key, a tap or a click, and is silent while a mouse merely passes over projects.
  const live = el.querySelector<HTMLElement>(".cr[aria-live]");
  let current = 0;
  const pick = (i: number, speak = true) => {
    if (i === current || i < 0 || i >= rows.length) return;
    current = i;
    const say = speak ? "polite" : "off";
    if (live && live.getAttribute("aria-live") !== say) live.setAttribute("aria-live", say);
    const r = rows[i]!;
    for (const n of nodes) n.classList.toggle("on", Number(n.dataset.i) === i);
    field("name").textContent = r.name;
    const wire = field("wire");
    wire.textContent = r.line;
    wire.className = `cr-wire wk-${r.wire}`;
    field("role").textContent = r.role;
    const takes = field("takes");
    takes.replaceChildren(
      ...r.takes.map(([t, c]) => {
        const li = document.createElement("li");
        li.style.setProperty("--k", c);
        li.textContent = t;
        return li;
      }),
    );
    site.hidden = !r.site;
    if (r.site) {
      site.href = r.site;
      field("site-t").textContent = r.site.replace("https://", "");
    }
  };
  const at = (e: Event) => (e.target as Element).closest<SVGGElement>(".cn");
  const plot = el.querySelector<HTMLElement>(".cst-plot")!;
  plot.addEventListener("pointerover", (e) => {
    const n = at(e);
    if (n) pick(Number(n.dataset.i), e.pointerType !== "mouse");
  });
  plot.addEventListener("click", (e) => {
    const n = at(e);
    if (n) pick(Number(n.dataset.i));
  });
  plot.addEventListener("focusin", (e) => {
    const n = at(e);
    if (n) pick(Number(n.dataset.i));
  });
  plot.addEventListener("keydown", (e) => {
    const n = at(e);
    if (!n) return;
    // From the focused project, not the last one pointed at: the pointer may have read out another since.
    const here = Number(n.dataset.i);
    let next: number;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (here + 1) % rows.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (here - 1 + rows.length) % rows.length;
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      return pick(here);
    } else return;
    e.preventDefault();
    // Focus moves within the drawing the reader is using (the other one is hidden at this width).
    const svg = n.ownerSVGElement!;
    svg.querySelector<SVGGElement>(`.cn[data-i="${next}"]`)?.focus();
  });
}
