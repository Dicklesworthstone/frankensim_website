// The docs pages' script: search (the palette on "/" or the header's search button, and the /search/ page), copy
// buttons, and the contents rail marking the section being read. Search loads Pagefind's index on first use; the
// contents rail follows the page with an IntersectionObserver, so nothing runs while the page scrolls.
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) if (value !== undefined && value !== false) node.setAttribute(name, value === true ? "" : value);
  node.append(...children.filter((c) => c !== undefined));
  return node;
}
const SEARCH_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>';

/* ---------- The search engine ---------- */
let engine;
let attempts = 0;
// Some browsers remember a failed module fetch for the life of the page, so each retry asks for a new address.
function pagefind() {
  engine ??= import(`/pagefind/pagefind.js${attempts ? `?r=${attempts}` : ""}`).then(async (module) => {
    await module.options({ excerptLength: 24 });
    await module.init();
    return module;
  });
  return engine;
}
async function find(term) {
  try {
    return (await (await pagefind()).search(term)).results;
  } catch (error) {
    engine = undefined;
    attempts++;
    throw error;
  }
}
async function load(results, from, to) {
  try {
    return await Promise.all(results.slice(from, to).map((r) => r.data()));
  } catch (error) {
    engine = undefined;
    attempts++;
    throw error;
  }
}
/** Pagefind escapes the source text and wraps matching words in mark elements. */
function excerpt(html) {
  const fragment = document.createDocumentFragment();
  const decoder = document.createElement("textarea");
  let parent = fragment;
  for (const part of html.split(/(<\/?mark>)/i)) {
    if (part === "<mark>") {
      parent = document.createElement("mark");
      fragment.append(parent);
    } else if (part === "</mark>") parent = fragment;
    else {
      decoder.innerHTML = part.replaceAll("<", "&lt;").replaceAll(">", "&gt;");
      parent.append(document.createTextNode(decoder.value));
    }
  }
  return fragment;
}
function hit(doc) {
  const best = doc.sub_results?.[0];
  const heading = best?.title && best.title !== doc.meta.title ? best.title : doc.meta.title;
  const text = el("p");
  text.append(excerpt(best?.excerpt || doc.excerpt));
  return el(
    "a",
    { class: "hit", href: best?.url || doc.url },
    el("span", { class: "where" }, el("b", {}, doc.meta.group ?? "Docs"), heading !== doc.meta.title ? el("span", {}, doc.meta.title) : undefined),
    el("strong", {}, heading),
    text,
  );
}
function failure(retry) {
  const again = el("button", { type: "button", class: "btn sm go" }, "Try again");
  again.addEventListener("click", retry);
  return el("div", { class: "note" }, el("p", {}, "The search index could not be fetched."), again);
}

/* ---------- The palette ---------- */
let palette;
function buildPalette() {
  const input = el("input", {
    type: "search",
    "aria-label": "Search the docs",
    role: "combobox",
    "aria-expanded": "true",
    "aria-controls": "palette-hits",
    "aria-autocomplete": "list",
    placeholder: "Search the docs: a clause, a crate, a term",
    autocomplete: "off",
    spellcheck: "false",
    maxlength: "240",
  });
  const hits = el("div", { class: "hits", id: "palette-hits", role: "listbox", "aria-label": "Results" });
  const all = el("a", { href: "/search/" }, "All results");
  const q = el("div", { class: "q" });
  q.innerHTML = SEARCH_ICON;
  q.append(input);
  const close = el("button", { type: "button", class: "esc", "aria-label": "Close search" }, matchMedia("(hover: none)").matches ? "Close" : "Esc");
  q.append(close);
  const key = (k, what) => el("span", {}, el("kbd", {}, k), ` ${what}`);
  const dialog = el("dialog", { class: "palette", "aria-label": "Search the docs" }, q, hits, el("div", { class: "keys" }, key("↑ ↓", "choose"), key("↵", "open"), all));
  document.body.append(dialog);
  let revision = 0;
  let timer = 0;
  let active = -1;
  const options = () => $$(".hit", hits);
  const choose = (i) => {
    const list = options();
    if (!list.length) return;
    active = (i + list.length) % list.length;
    list.forEach((o, j) => o.setAttribute("aria-selected", String(j === active)));
    input.setAttribute("aria-activedescendant", list[active].id);
    list[active].scrollIntoView({ block: "nearest" });
  };
  const show = (nodes) => {
    hits.replaceChildren(...nodes);
    options().forEach((o, i) => {
      o.id = `hit-${i}`;
      o.setAttribute("role", "option");
      o.setAttribute("aria-selected", "false");
      o.tabIndex = -1;
      o.addEventListener("pointermove", () => active !== i && choose(i));
    });
    active = -1;
    if (options().length) choose(0);
    else input.removeAttribute("aria-activedescendant");
  };
  const idle = () => {
    const row = el("div", { class: "suggest" });
    for (const term of ["probe", "requirement", "hertz-contact", "Component", "energy ledger", "fs-system", "Validated", "seed"]) {
      const b = el("button", { type: "button" }, term);
      b.addEventListener("click", () => {
        input.value = term;
        input.focus();
        run();
      });
      row.append(b);
    }
    show([el("p", { class: "note" }, "Every page of the docs: clauses, capabilities, crates and terms."), row]);
  };
  async function search(term, mine) {
    // Earlier hits stay until the new ones replace them, so the box does not shrink and grow on every key.
    if (!options().length) show([el("p", { class: "note" }, "Searching…")]);
    try {
      const docs = await load(await find(term), 0, 10);
      if (mine !== revision) return;
      show(docs.length ? docs.map(hit) : [el("p", { class: "note" }, "Nothing matches. Try a shorter phrase.")]);
    } catch {
      if (mine === revision) show([failure(run)]);
    }
  }
  function run() {
    const term = input.value.trim();
    const mine = ++revision;
    clearTimeout(timer);
    all.href = term ? `/search/?q=${encodeURIComponent(term)}` : "/search/";
    if (!term) return idle();
    timer = setTimeout(() => search(term, mine), 130);
  }
  input.addEventListener("input", run);
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      choose(active + (e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "Escape") {
      e.preventDefault();
      dialog.close();
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = options()[active];
      if (target) target.click();
      else if (input.value.trim()) location.assign(all.href);
    }
  });
  hits.addEventListener("click", (e) => e.target.closest(".hit") && dialog.close());
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => e.target === dialog && dialog.close());
  idle();
  return { dialog, input };
}
function openPalette() {
  palette ??= buildPalette();
  if (palette.dialog.open) return;
  palette.dialog.showModal();
  palette.input.focus();
  palette.input.select();
}
const query = $("#query");
for (const link of $$("[data-palette]"))
  link.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    if (query) query.focus();
    else openPalette();
  });
addEventListener("keydown", (e) => {
  const slash = e.key === "/" && !e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey;
  const k = e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey;
  if (!slash && !k) return;
  if (slash && e.target.closest?.("input, textarea, select, [contenteditable]")) return;
  e.preventDefault();
  if (query) query.focus();
  else openPalette();
});

/* ---------- The search page ---------- */
if (query) {
  const results = $("#results");
  const status = $("#status");
  let revision = 0;
  let timer = 0;
  async function search(term, mine) {
    if (!term) return;
    try {
      const list = await find(term);
      if (mine !== revision) return;
      let offset = 0;
      // The earlier results stay until the new ones are ready, then are replaced in one update.
      const more = async (first) => {
        const docs = await load(list, offset, offset + 12);
        if (mine !== revision) return;
        const nodes = docs.map(hit);
        offset += docs.length;
        if (offset < list.length) {
          const button = el("button", { type: "button", class: "btn" }, "Show more");
          button.addEventListener("click", () => {
            button.remove();
            more(false).catch(() => fail(mine));
          });
          nodes.push(button);
        }
        if (first) results.replaceChildren(...nodes);
        else results.append(...nodes);
        status.textContent = list.length ? `${offset} of ${list.length} matching pages` : "No matching pages. Try a shorter phrase.";
      };
      await more(true);
    } catch {
      fail(mine);
    }
  }
  function fail(mine) {
    if (mine !== revision) return;
    status.textContent = "";
    results.replaceChildren(failure(() => update(true)));
  }
  function update(now = false) {
    const term = query.value.trim();
    const mine = ++revision;
    clearTimeout(timer);
    if (!term) results.replaceChildren();
    status.textContent = term ? "Searching…" : "";
    if (now) void search(term, mine);
    else timer = setTimeout(() => search(term, mine), 160);
  }
  function remember() {
    const url = new URL(location.href);
    if (query.value.trim()) url.searchParams.set("q", query.value.trim());
    else url.searchParams.delete("q");
    history.replaceState(null, "", url);
  }
  query.addEventListener("input", () => {
    remember();
    update();
  });
  query.form.addEventListener("submit", (e) => {
    e.preventDefault();
    remember();
    update(true);
  });
  const restore = () => {
    query.value = new URL(location.href).searchParams.get("q") ?? "";
    update(true);
  };
  addEventListener("popstate", restore);
  restore();
}

/* ---------- Copy buttons ---------- */
// A second click restarts the mark's time rather than being cut short by the first click's.
for (const button of $$(".code-wrap .copy")) {
  button.hidden = false;
  let shown = 0;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("pre", button.parentElement).textContent);
      button.textContent = "Copied";
    } catch {
      button.textContent = "Copy failed";
    }
    clearTimeout(shown);
    shown = setTimeout(() => (button.textContent = "Copy"), 1600);
  });
}
for (const b of $$("[data-copy]")) {
  let shown = 0;
  b.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
      b.dataset.done = "";
      clearTimeout(shown);
      shown = setTimeout(() => delete b.dataset.done, 1600);
    } catch {
      // Without clipboard access the command stays selectable on the page.
    }
  });
}

/* ---------- The contents rail ---------- */
const links = $$(".rail.toc a");
if (links.length) {
  const target = (a) => decodeURIComponent(a.hash.slice(1));
  const marks = links.map((a) => document.getElementById(target(a))).filter(Boolean);
  // The last heading above a line 30% down the window is marked. The observer's root ends at that line, so the
  // browser calls back only when a heading crosses it; the headings are measured then, never per scroll frame.
  const seen = new IntersectionObserver(
    () => {
      const line = innerHeight * 0.3;
      const last = marks.filter((m) => m.getBoundingClientRect().top < line).pop();
      for (const a of links) {
        if (last && target(a) === last.id) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      }
    },
    { rootMargin: "0px 0px -70% 0px" },
  );
  for (const m of marks) seen.observe(m);
}
const part = $(".rail.part");
const here = part && $("[aria-current]", part);
if (here) part.scrollTop = here.offsetTop - part.clientHeight * 0.35;
