/**
 * Pick one item of a drawing and read it out: pointing at an item, tapping it, or moving through the items with the
 * arrow keys (Home and End, and Escape back to where the figure started) marks it `.on` and writes its row into the
 * readout's fields. Several elements may stand for one item (a visible stroke and a wider one to hit); they share
 * its `data-i`. Each `[data-k]` field takes that key's text, each `[data-kc]` its colour as `--c`, each `[data-kw]`
 * its width as `--w`. The readout is written by the build at its final size, and every row fits it, so a pick
 * changes text and classes and never moves the page. Nothing here runs while the page scrolls.
 *
 * The readout's live region (`[aria-live]` inside `root`) speaks for a key, a tap or a click; a mouse merely passing
 * over the drawing changes the readout silently, so a screen reader is not read every item the pointer crosses. A
 * mouse always passes over an item before it clicks it, so the click finds that item already shown and says nothing
 * more: a figure that must speak a mouse's click too does it in its own click listener (brake.ts).
 * An item that is itself a control (a button) is picked by its click too, so Enter and Space work on it, and when
 * the focus is on such an item the arrow keys carry the focus along with the pick.
 */
export type Row = Record<string, string>;
export function pick(o: {
  root: HTMLElement;
  /** The drawing that takes the pointer, and the keys when it (or a control inside it) has the focus. */
  plot: Element;
  items: Element[];
  rows: Row[];
  /** The item shown first: -1 for the summary row. */
  start: number;
  summary?: Row;
  /** Other items to mark with an item (a domain's links). */
  light?: (i: number) => number[];
  /** Go back to the start when the pointer leaves the drawing. */
  reset?: boolean;
  /** Called after each pick, with the item shown (-1: the summary) and whether the pick was deliberate (a key, a tap
   * or a click, which the live region speaks) or a mouse merely passing over the drawing (silent). */
  after?: (i: number, deliberate: boolean) => void;
}) {
  const byIndex = new Map<number, Element[]>();
  for (const el of o.items) {
    const i = Number((el as HTMLElement).dataset.i);
    byIndex.set(i, [...(byIndex.get(i) ?? []), el]);
  }
  const isItem = new Set(o.items);
  const fields = [...o.root.querySelectorAll<HTMLElement>("[data-k]")];
  const colours = [...o.root.querySelectorAll<HTMLElement>("[data-kc]")];
  const widths = [...o.root.querySelectorAll<HTMLElement>("[data-kw]")];
  const live = o.root.querySelector<HTMLElement>("[aria-live]");
  let current = Number.NaN;
  /** `speak`: whether the live region announces this pick (a key, a tap, a click), or not (a mouse passing over). */
  const show = (i: number, speak = true) => {
    if (i === current) return;
    const row = i < 0 ? o.summary : o.rows[i];
    if (!row) return;
    current = i;
    const say = speak ? "polite" : "off";
    if (live && live.getAttribute("aria-live") !== say) live.setAttribute("aria-live", say);
    for (const els of byIndex.values()) for (const el of els) el.classList.remove("on");
    const lit = i < 0 ? [] : [i, ...(o.light?.(i) ?? [])];
    for (const j of lit) for (const el of byIndex.get(j) ?? []) el.classList.add("on");
    o.root.toggleAttribute("data-picked", i >= 0);
    // Only the text that changes is written: an unchanged field neither repaints nor speaks again.
    for (const f of fields) {
      const v = row[f.dataset.k!];
      if (v !== undefined && f.textContent !== v) f.textContent = v;
    }
    for (const f of colours) f.style.setProperty("--c", row[f.dataset.kc!] ?? "");
    for (const f of widths) f.style.setProperty("--w", row[f.dataset.kw!] ?? "0%");
    o.after?.(i, speak);
  };
  // The first view is the build's: written silently.
  show(o.start, false);
  /** The item an event happened on: the nearest `[data-i]` that is one of this figure's items. */
  const target = (e: Event) => {
    const t = (e.target as Element).closest?.("[data-i]") as HTMLElement | null;
    return t && isItem.has(t) ? t : null;
  };
  o.plot.addEventListener("pointerover", (e) => {
    const t = target(e);
    if (t) show(Number(t.dataset.i), (e as PointerEvent).pointerType !== "mouse");
  });
  o.plot.addEventListener("pointerdown", (e) => {
    const t = target(e);
    if (t) show(Number(t.dataset.i));
  });
  // A click: a pointer's repeats its pointerdown (and changes nothing); a key's (Enter or Space on a button) picks.
  o.plot.addEventListener("click", (e) => {
    const t = target(e);
    if (t) show(Number(t.dataset.i));
  });
  if (o.reset) o.plot.addEventListener("pointerleave", (e) => (e as PointerEvent).pointerType === "mouse" && show(o.start, false));
  /** The control that stands for an item, if one does (a button), to carry the focus to. */
  const control = (i: number) => (byIndex.get(i) ?? []).find((el): el is HTMLElement => el instanceof HTMLElement && el.matches("button, a[href], [tabindex]"));
  o.plot.addEventListener("keydown", (e) => {
    const k = (e as KeyboardEvent).key;
    const n = o.rows.length;
    const from = Number.isNaN(current) || current < 0 ? -1 : current;
    let next: number;
    if (k === "ArrowRight" || k === "ArrowDown") next = (from + 1) % n;
    else if (k === "ArrowLeft" || k === "ArrowUp") next = from <= 0 ? n - 1 : from - 1;
    else if (k === "Home") next = 0;
    else if (k === "End") next = n - 1;
    else if (k === "Escape" && o.summary) next = o.start;
    else return;
    e.preventDefault();
    show(next);
    // The focus was on an item's own control: it moves to the item now picked.
    const at = document.activeElement;
    if (at instanceof HTMLElement && at !== o.plot && isItem.has(at)) control(next)?.focus({ preventScroll: true });
  });
  /** Picks an item from outside the drawing (a button beside it), announced. */
  return (i: number) => show(i);
}

/** The JSON a figure's build embedded for its script. */
export const embedded = <T>(el: HTMLElement, name: string) => JSON.parse(el.querySelector<HTMLScriptElement>(`script[data-embed="${name}"]`)!.textContent!) as T;

let figdata: Promise<Record<string, unknown>> | undefined;
/**
 * The data the build kept out of the page for a figure (parts.ts `share`): one file for the whole page, fetched once
 * when the first figure that needs it mounts. A fetch that fails is forgotten, so the next figure to mount asks again
 * (a dropped connection does not leave every later figure without its rows).
 */
export async function shared<T>(name: string): Promise<T> {
  figdata ??= (async () => {
    const url = document.querySelector<HTMLMetaElement>('meta[name="fs-figdata"]')?.content;
    if (!url) throw Error("The page names no figure data");
    const r = await fetch(url);
    if (!r.ok) throw Error(`${url}: ${r.status}`);
    return (await r.json()) as Record<string, unknown>;
  })();
  const asked = figdata;
  const all = await asked.catch((error: unknown) => {
    if (figdata === asked) figdata = undefined;
    throw error;
  });
  if (!(name in all)) throw Error(`The figure data has no ${name}`);
  return all[name] as T;
}
