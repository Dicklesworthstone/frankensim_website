/**
 * The home page's behaviour: the chapter marker in the header, copy buttons, and the few figures with a script,
 * started when they come near. Nothing here runs while the page scrolls: the browser reports crossings to the
 * observers below, and every figure's first view is already in the page, at its final height.
 */
import { figures } from "virtual:figures";

async function mount(el: HTMLElement) {
  const load = figures[el.dataset.fig as keyof typeof figures];
  if (!load) return;
  try {
    await (await load()).default(el);
    el.dataset.ready = "";
  } catch (error) {
    console.error(`Figure ${el.dataset.fig} did not start`, error);
  }
}
const near = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      near.unobserve(e.target);
      void mount(e.target as HTMLElement);
    }
  },
  { rootMargin: "900px 0px" },
);
for (const el of document.querySelectorAll<HTMLElement>("[data-fig]")) near.observe(el);

// Marks the chapter being read in the header: the chapter whose box holds a line 42% of the way down the window.
// The observer's root is that line, so the browser reports only when a chapter's edge crosses it.
const spies = [...document.querySelectorAll<HTMLElement>("[data-spy]")];
const chapters = [...document.querySelectorAll<HTMLElement>("[data-chapter]")];
const crossing = new Set<Element>();
let current = "";
const spy = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (e.isIntersecting) crossing.add(e.target);
      else crossing.delete(e.target);
    }
    const id = chapters.find((c) => crossing.has(c))?.dataset.chapter ?? "";
    if (id === current) return;
    current = id;
    for (const a of spies) {
      if (a.dataset.spy === id) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    }
  },
  { rootMargin: "-42% 0px -58% 0px" },
);
for (const c of chapters) spy.observe(c);

// Copy buttons: the text to copy is the data-copy attribute.
for (const b of document.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
  b.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy!);
      b.dataset.done = "";
      setTimeout(() => delete b.dataset.done, 1600);
    } catch {
      // Without clipboard access the command stays selectable on the page.
    }
  });
}
