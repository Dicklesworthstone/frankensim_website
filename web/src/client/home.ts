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
    // A live figure keeps the build's view, and its strip says the tab could not run it (NO_ENGINE in _engine.ts).
    const say = el.querySelector('[data-lvs="say"]');
    if (say) say.textContent = "the engine could not run in this tab";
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

// FrankenSim's engine, for the figures that run it ([data-engine]): its Worker starts, and fetches and compiles the
// module off this thread, when one of them comes within 1.5 screens, or when the browser is idle after load,
// whichever is first, and never before the page's first contentful paint. Nothing engine-related happens before then.
const engineFigs = document.querySelectorAll<HTMLElement>("[data-engine]");
if (engineFigs.length) {
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    soon.disconnect();
    // A script that cannot be fetched only means no warm start: each live figure says so itself when it mounts.
    import("../figures/_engine")
      .then((m) => m.warm())
      .catch(() => {});
  };
  const soon = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && start(), { rootMargin: "150% 0px" });
  const idle = () => ("requestIdleCallback" in window ? requestIdleCallback(start, { timeout: 4000 }) : setTimeout(start, 2000));
  // A reader who asked the browser to save data gets no warm-up at idle: the engine (the largest download on the
  // page, by far) is fetched only when a live figure comes near.
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  const armed = () => {
    for (const el of engineFigs) soon.observe(el);
    if (saveData) return;
    if (document.readyState === "complete") idle();
    else addEventListener("load", idle, { once: true });
  };
  if (performance.getEntriesByName("first-contentful-paint").length || !PerformanceObserver.supportedEntryTypes?.includes("paint")) armed();
  else {
    const paint = new PerformanceObserver((list) => {
      if (!list.getEntriesByName("first-contentful-paint").length) return;
      paint.disconnect();
      armed();
    });
    paint.observe({ type: "paint", buffered: true });
  }
}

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
  let shown = 0;
  b.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy!);
      b.dataset.done = "";
      // A second click restarts the mark's time rather than being cut short by the first click's.
      clearTimeout(shown);
      shown = window.setTimeout(() => delete b.dataset.done, 1600);
    } catch {
      // Without clipboard access the command stays selectable on the page.
    }
  });
}

// A chapter's Share link (parts.ts): the system's share sheet where the browser has one, or else the chapter's own
// address copied, with "Copied" on the link and in a status line a screen reader announces. Only a click runs this;
// the link's address, /<id>/, is what a link preview reads, and without either it is followed like any link.
const shares = document.querySelectorAll<HTMLAnchorElement>("a[data-share]");
if (shares.length) {
  // One status line for every Share link, made now (visually hidden, out of the flow) so it is in place before it speaks.
  // It goes first in the body: a hidden line placed after the footer still sits 1 px below it and makes the page 1 px
  // taller once this script runs; at the top it adds nothing.
  const status = document.createElement("p");
  status.className = "sr";
  status.setAttribute("role", "status");
  document.body.prepend(status);
  let shown = 0;
  for (const a of shares) {
    a.addEventListener("click", async (event) => {
      // A click with a modifier (a new tab, a new window, a download) is the reader's own: the link does what it says.
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const url = a.href;
      const id = new URL(url).pathname.replaceAll("/", "");
      const title = document.getElementById(`${id}-title`)?.textContent?.replace(/[.:]$/, "");
      if (navigator.share) {
        try {
          await navigator.share({ title: title ? `${title} · FrankenSim` : document.title, url });
          return;
        } catch (error) {
          if ((error as DOMException).name === "AbortError") return; // the reader closed the sheet
        }
      }
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        location.href = url;
        return;
      }
      for (const b of shares) delete b.dataset.done;
      a.dataset.done = "";
      status.textContent = `Link to the chapter copied: ${url}`;
      clearTimeout(shown);
      shown = window.setTimeout(() => {
        delete a.dataset.done;
        status.textContent = "";
      }, 1800);
    });
  }
}
