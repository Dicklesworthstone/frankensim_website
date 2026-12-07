/**
 * Tabs inside a figure: a row of `[role=tab]` buttons, each with a `data-view`. Choosing one (click, the arrow keys
 * along the row, Home or End) marks it selected and reports its view; the figure decides what changes. The build
 * writes the first tab selected, and every view of a figure has the same height, so switching never moves the page.
 */
/** Tabs over stacked views (`.views > [data-view]`, home.css): the chosen view is shown, the rest keep their space. */
export function switchViews(root: HTMLElement, also?: (view: string) => void) {
  const views = [...root.querySelectorAll<HTMLElement>(".views > [data-view]")];
  tabs(root, (view) => {
    for (const v of views) v.toggleAttribute("data-hidden", v.dataset.view !== view);
    also?.(view);
  });
}

export function tabs(root: HTMLElement, choose: (view: string) => void) {
  const list = root.querySelector<HTMLElement>('[role="tablist"]');
  if (!list) return;
  const all = [...list.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const select = (b: HTMLButtonElement, focus = false) => {
    for (const t of all) {
      const on = t === b;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
    }
    if (focus) b.focus();
    choose(b.dataset.view!);
  };
  all.forEach((b, i) => {
    b.tabIndex = b.getAttribute("aria-selected") === "true" ? 0 : -1;
    b.addEventListener("click", () => select(b));
    b.addEventListener("keydown", (e) => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      const to = e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : step ? (i + step + all.length) % all.length : -1;
      if (to < 0) return;
      e.preventDefault();
      select(all[to]!, true);
    });
  });
}
