/**
 * The docs at /docs/: FrankenSim's own authoring docs as committed (docs/ASSEMBLY_REFERENCE.md,
 * WRITING_A_COMPONENT.md, EMERGENCE_CHECKLIST.md), and four pages this build writes from the repository: getting
 * started (the verified commands), the capabilities, the crate atlas and the glossary. Pagefind indexes each page's
 * article (`data-pagefind-body`); /search/ and the palette (static/docs.js) query that index.
 */
import MarkdownIt from "markdown-it";
import { capName, boundary } from "./boundaries";
import { layerCount, stepList } from "./chapters/frame";
import {
  budgetKinds,
  catalogue,
  cards,
  colours,
  contractSections,
  contractVersion,
  crates,
  crateTests,
  determinismCells,
  DOCS,
  docSources,
  family,
  fsimVersion,
  goldenSet,
  head,
  instruments,
  layerInfo,
  LEVEL_NAMES,
  levelDefs,
  MATURITY_FILE,
  PAGE_GRADE_FILE,
  pageGrades,
  shownCapabilities,
  stages,
  trackedPaths,
  workspace,
} from "./data";
import { highlight } from "./fsim";
import { blob, commitUrl, escape, tree } from "./layout";
import { grouped, icon } from "./parts";
import { coupledWords } from "./physics";
import { STUDIOS } from "./studios";

/** GitHub's anchor for a heading's text (inline code's backticks already removed). */
export const anchor = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");

export interface DocPage {
  slug: string;
  url: string;
  title: string;
  /** One line: under the title, in the index, and as the page's description. */
  deck: string;
  group: string;
  /** The page's article, and its sections for the contents rail. */
  html: string;
  toc: { id: string; text: string }[];
  /** Where the page comes from in the repository, if it is a file there. */
  source?: string;
}

/* ---------- FrankenSim's own docs, rendered ---------- */
const FROM_REPO: Record<(typeof DOCS)[number], { slug: string; deck: string }> = {
  "docs/ASSEMBLY_REFERENCE.md": { slug: "assembly-reference", deck: `Every clause of a .fsim description, every slot of the parts catalogue, and how to run one` },
  "docs/WRITING_A_COMPONENT.md": { slug: "writing-a-component", deck: `Adding a plug-in physics part behind the frozen Component contract v${contractVersion}` },
  "docs/EMERGENCE_CHECKLIST.md": { slug: "emergence-checklist", deck: "Behaviour is computed, never put in: what to check before a device or demo ships" },
};
const pathOf = Object.fromEntries(DOCS.map((d) => [d, `/docs/${FROM_REPO[d].slug}/`]));
/** Every tracked folder, so a link to one opens GitHub's folder view. */
const folders = new Set([...trackedPaths].flatMap((p) => p.split("/").slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join("/"))));
/** A link in a doc, resolved: another rendered doc, a file or folder on GitHub, or a heading on this page. */
function resolve(from: string, href: string, ids: Set<string>, broken: string[]) {
  if (/^[a-z]+:/i.test(href)) return href;
  if (href.startsWith("#")) {
    if (!ids.has(href.slice(1))) broken.push(href);
    return href;
  }
  const [rel, frag] = href.split("#") as [string, string | undefined];
  const parts = [...from.split("/").slice(0, -1)];
  for (const seg of rel.split("/")) {
    if (seg === "..") parts.pop();
    else if (seg && seg !== ".") parts.push(seg);
  }
  const path = parts.join("/");
  if (Object.hasOwn(pathOf, path)) return pathOf[path] + (frag ? `#${frag}` : "");
  if (trackedPaths.has(path)) return blob(path) + (frag ? `#${frag}` : "");
  if (folders.has(path)) return tree(path);
  broken.push(href);
  return blob(path);
}

const md = new MarkdownIt({ html: false, linkify: true, typographer: false });
// Headings carry GitHub's ids, so links into the repository's copy work here too.
md.renderer.rules.heading_open = (tokens, i) => {
  const t = tokens[i]!;
  return `<${t.tag} id="${escape(anchor(tokens[i + 1]!.content.replace(/`/g, "")))}">`;
};
md.renderer.rules.fence = (tokens, i) => {
  const t = tokens[i]!;
  const lang = t.info.trim().split(/\s+/)[0] ?? "";
  // A .fsim description (the docs mark them `lisp`) is coloured as on the home page.
  const body = /^(lisp|fsim|scheme)$/.test(lang) ? highlight(t.content) : `<code>${escape(t.content)}</code>`;
  return `<div class="code-wrap"><button type="button" class="copy" hidden>Copy</button><pre class="code${/^(lisp|fsim|scheme)$/.test(lang) ? " fsim" : ""}" tabindex="0"${lang ? ` data-lang="${escape(lang)}"` : ""}>${body}</pre></div>`;
};
// A wide table scrolls sideways, so it is a focusable region named by its columns.
md.renderer.rules.table_open = (tokens, i) => {
  const columns: string[] = [];
  for (let j = i + 1; j < tokens.length && tokens[j]!.type !== "thead_close"; j++) if (tokens[j]!.type === "inline") columns.push(tokens[j]!.content.replace(/[`*]/g, "").trim());
  return `<div class="table" tabindex="0" role="region" aria-label="${escape(`Table: ${columns.filter(Boolean).join(", ")}`)}"><table>`;
};
md.renderer.rules.table_close = () => "</table></div>";

const fromRepo: DocPage[] = DOCS.map((path) => {
  const text = docSources.get(path)!.replace(/<!--[\s\S]*?-->/g, "");
  const h1 = /^# (.+)$/m.exec(text);
  if (!h1) throw Error(`${path} has no title`);
  const body = text.replace(h1[0], "");
  const env = {};
  const tokens = md.parse(body, env);
  const ids = new Set<string>();
  const toc: DocPage["toc"] = [];
  tokens.forEach((t, i) => {
    if (t.type !== "heading_open") return;
    const id = anchor(tokens[i + 1]!.content.replace(/`/g, ""));
    ids.add(id);
    if (t.tag === "h2") toc.push({ id, text: tokens[i + 1]!.content.replace(/`/g, "").replace(/^\d+(\.\d+)*\.?\s+/, "") });
  });
  const broken: string[] = [];
  for (const t of tokens)
    for (const c of t.children ?? [])
      if (c.type === "link_open") {
        c.attrSet("href", resolve(path, String(c.attrGet("href") ?? ""), ids, broken));
        c.attrSet("class", "txt");
      }
  // A rendered doc must not link to nothing: the build stops, as it does for every other source it cannot follow.
  if (broken.length) throw Error(`${path} links to nothing in the repository at HEAD: ${broken.join(", ")}`);
  const { slug, deck } = FROM_REPO[path as (typeof DOCS)[number]];
  return {
    slug,
    url: `/docs/${slug}/`,
    title: h1[1]!.replace(/`/g, "").replace(/\s*\(.*\)\s*$/, "").replace(/^FrankenSim\s+/, ""),
    deck,
    group: "Write a device",
    html: md.renderer.render(tokens, md.options, env),
    toc,
    source: path,
  };
});

/* ---------- Getting started ---------- */
const gettingStarted: DocPage = {
  slug: "getting-started",
  url: "/docs/getting-started/",
  title: "Getting started",
  deck: "From a clean clone to a device's verdict and its evidence, in four commands",
  group: "Start here",
  toc: [
    { id: "run-a-device", text: "Run a device" },
    { id: "what-happens", text: "What happens" },
    { id: "next", text: "Next" },
  ],
  html: `<h2 id="run-a-device">Run a device</h2><p>Each command below is checked against the repository when this page is built: the files it names are tracked at <a class="txt" href="${commitUrl(head.sha)}">${head.short}</a>, and fs-cli's usage still accepts its form.</p>${stepList()}
<h2 id="what-happens">What happens</h2><p><code>frankensim run</code> takes the description through ${stages.length} durable stages, each recorded in the run's ledger:</p><ol class="stage-list">${stages.map((s) => `<li><code>${escape(s)}</code></li>`).join("")}</ol><p>The parts catalogue turns each clause into running physics (${catalogue.slots} registered slots), reading the cited material data sheets the command passes with <code>--materials</code> and <code>--interfaces</code>. <code>explain</code> prints every stage, its receipt, the energy ledger and the verdict on each requirement with its ${budgetKinds.length}-term error budget.</p>
<h2 id="next">Next</h2><ul class="next-cards"><li><a href="/docs/assembly-reference/"><b>Write a description</b><span>Every clause, with a minimal example of each.</span></a></li><li><a href="/docs/emergence-checklist/"><b>Check it computes</b><span>Test a quantity that was never an input.</span></a></li><li><a href="/docs/writing-a-component/"><b>Add physics</b><span>A new plug-in part behind Component contract v${contractVersion}.</span></a></li><li><a href="${blob("examples/assemblies/README.md")}"><b>Browse the gallery</b><span>Every device, its oracle and its recorded result.</span></a></li></ul>`,
};

/* ---------- Capabilities ---------- */
const LEVELS = Object.keys(LEVEL_NAMES).reverse();
const evidenceLink = (ref: string) => {
  const path = ref.replace(/::.*$/, "");
  const what = ref.includes("::") ? ref.split("::").pop()! : path;
  return trackedPaths.has(path) ? `<a class="txt" href="${blob(path)}">${escape(what)}</a>` : `<code>${escape(what)}</code>`;
};
const capabilitiesPage: DocPage = {
  slug: "capabilities",
  url: "/docs/capabilities/",
  title: "Capabilities",
  deck: `${shownCapabilities.length} capabilities, each at a public maturity level that only evidence can raise`,
  group: "Reference",
  toc: LEVELS.map((l) => ({ id: `level-${l.toLowerCase()}`, text: `${LEVEL_NAMES[l]} (${shownCapabilities.filter((c) => c.level === l).length})` })),
  html: `<p>Each entry of <a class="txt" href="${blob(MATURITY_FILE)}"><code>${MATURITY_FILE}</code></a> at this commit, by level, highest first. The levels are defined in <a class="txt" href="${blob("docs/MATURITY_LEVELS.md")}"><code>docs/MATURITY_LEVELS.md</code></a>; <code>xtask check-maturity</code> refuses a promotion whose cited evidence does not resolve, and lowering a claim is always allowed. Each entry's scope is restated in plain words; its evidence and the registry's own note are under it.</p>
${LEVELS.map((l) => {
  const caps = shownCapabilities.filter((c) => c.level === l);
  return `<h2 id="level-${l.toLowerCase()}">${LEVEL_NAMES[l]} <span class="lvl-tag">${l}</span></h2><p class="lvl-bar"><b>${escape(levelDefs[l]!.title)}.</b> ${escape(levelDefs[l]!.bar)}</p>${caps
    .map(
      (c) =>
        `<section class="cap" id="${escape(c.id)}"><h3>${escape(capName(c.id))}</h3><p class="cap-id"><code>${escape(c.id)}</code> · ${escape(c.title)}</p><p class="cap-scope">${escape(boundary(c.id))}</p><p class="cap-crates">${c.crates
          .map((k) => (crates.some((x) => x.name === k) ? `<a class="chip" href="/docs/crates/#${escape(k)}">${escape(k)}</a>` : `<code class="chip">${escape(k)}</code>`))
          .join("")}</p><details><summary>Evidence (${c.evidence.length}) and the registry's note</summary><ul class="cap-ev">${c.evidence.map((e) => `<li><span>${escape(e.kind)}</span>${evidenceLink(e.ref)}</li>`).join("")}</ul><p class="cap-note">${escape(c.notes)}</p><p class="cap-rev">Last reviewed ${escape(c.review)}</p></details></section>`,
    )
    .join("")}`;
}).join("")}`,
};

/* ---------- The crate atlas ---------- */
const usedBy = new Map<string, number>();
for (const c of crates) for (const d of c.fsDeps) usedBy.set(d, (usedBy.get(d) ?? 0) + 1);
const STACK = [...layerInfo].reverse();
const cratesPage: DocPage = {
  slug: "crates",
  url: "/docs/crates/",
  title: "Crate atlas",
  deck: `All ${workspace.crates} crates by layer, each with its description, tests, dependencies and contract`,
  group: "Reference",
  toc: STACK.map((l) => ({ id: `layer-${l.id.toLowerCase()}`, text: `${l.id} ${l.name} (${l.count})` })),
  html: `<p>Every crate in the repository at <a class="txt" href="${commitUrl(head.sha)}">${head.short}</a>, from the tools and the orchestration layer down to the shared utilities. A crate may depend on its own layer and the layers below it, never above (<code>xtask check-layers</code>); its description is its Cargo.toml's, and ${workspace.contracts === workspace.crates ? "each has" : `${workspace.contracts} of ${workspace.crates} have`} a <code>CONTRACT.md</code> with the ${contractSections.length} sections <code>xtask check-contracts</code> requires.</p>
${STACK.map((l) => {
  const list = crates.filter((c) => c.layer === l.id).sort((a, b) => a.name.localeCompare(b.name));
  return `<h2 id="layer-${l.id.toLowerCase()}">${l.id} · ${escape(l.name)} <span class="lvl-tag">${list.length}</span></h2><p class="lvl-bar">${escape(l.role[0]!.toUpperCase() + l.role.slice(1))}.</p><div class="table" tabindex="0" role="region" aria-label="${escape(`${l.id} ${l.name}: crate, description, tests, uses, used by`)}"><table class="crates"><thead><tr><th>Crate</th><th>Description</th><th>Tests</th><th>Uses</th><th>Used by</th></tr></thead><tbody>${list
    .map(
      (c) =>
        `<tr id="${escape(c.name)}"><td><a class="txt" href="${tree(`${c.dir}/src`)}"><code>${escape(c.name)}</code></a>${c.contract ? `<br><a class="ct" href="${blob(`${c.dir}/CONTRACT.md`)}">contract</a>` : ""}${c.standalone ? '<span class="ct">own workspace</span>' : ""}</td><td>${escape(c.description)}</td><td class="n">${grouped(crateTests[c.dir] ?? 0)}</td><td class="n">${c.fsDeps.length}</td><td class="n">${usedBy.get(c.name) ?? 0}</td></tr>`,
    )
    .join("")}</tbody></table></div>`;
}).join("")}`,
};

/* ---------- Glossary ---------- */
const determinismRun = determinismCells.filter((c) => c.verdict === "pass" || c.verdict === "fail");
/** FrankenSim's words in plain English. Each entry is true of the code at this commit; its numbers are read from it. */
const TERMS: [term: string, words: string][] = [
  [".fsim", `A short text file that describes a device: its parts and their geometry, cited material data sheets, how the parts touch, what drives them and what to measure. Format version ${fsimVersion} is frozen; every value carries its unit. See [the assembly reference](/docs/assembly-reference/).`],
  ["Assembly", "The device a `.fsim` file describes, written `(assembly \"name\" …)`. The gallery in `examples/assemblies/` holds one per file."],
  ["Part", "A body in an assembly: a rigid body, solid, shell, cavity and so on, with its geometry, material, physics and fidelity."],
  ["Interface", "How two parts meet: a contact, a conduction path, a piston face, a friction pair. Interface cards cite their measured data."],
  ["Source", "Something applied from outside the device: a force, a voltage, a temperature, with its history over time."],
  ["Probe", "What to measure, and how often: a microphone, a thermocouple, a position or any field quantity, at a stated sample rate."],
  ["Requirement", "A limit on a probe's statistic (its maximum, final value, mean…). Every run gives each requirement a verdict."],
  ["Component", `A plug-in physics part behind one frozen interface (Component contract v${contractVersion}, in fs-ports). See [writing a component](/docs/writing-a-component/).`],
  ["Port", "Where a component exchanges energy with another. Every transfer through a port is booked, so a run's energy books can close."],
  ["Parts catalogue", `The registry that turns each clause of a description into running components: ${catalogue.slots} registered slots, listed in the assembly reference.`],
  ["Material data sheet (card)", `A cited set of material or interface properties, named for its published source. The seed database holds ${grouped(cards.sheets)}; packed files (\`.fsmcdpk\`, \`.fsintpk\`, \`.fsmatpk\`) are passed to a run with \`--materials\` and \`--interfaces\`.`],
  ["Stages", `The ${stages.length} durable steps of \`frankensim run\`: ${stages.join(", ")}. Each is recorded, and a run can resume from the last one completed.`],
  ["Energy ledger", "A run's energy books: stored, injected, dissipated and numerical energy for every component. The residual is what the books cannot account for."],
  ["Design ledger", "The FrankenSQLite database a run writes: content-addressed artifacts, operations and lineage. `frankensim explain` reads it back."],
  ["Receipt", "A retained JSON record of a run or a check, kept in the repository: the gallery's `summary-receipt.json`, one receipt per published experiment."],
  ["Error budget", `The ${budgetKinds.length} terms every requirement's verdict accounts for: ${budgetKinds.map((k) => k.name).join(", ")}.`],
  ["Verdict", "Pass, fail, or held: when the limit lies inside the error budget, or a term that could flip the answer is unmeasured, FrankenSim does not guess."],
  ...colours.map((c): [string, string] => [c.name, `One of the three kinds of answer. fs-evidence defines it as: “${c.doc}” A combination of answers is never stronger than its weakest part.`]),
  ["Maturity level", `Each capability's public standing: ${Object.keys(LEVEL_NAMES).map((l) => LEVEL_NAMES[l]).join(", ")}. Only recorded evidence raises a level; see [capabilities](/docs/capabilities/).`],
  ["Layer", `Where a crate sits: L0 Substrate up to L6 Helm (${layerCount} layers), with shared utilities below and tools above. A crate may use its own layer and those below. See [the crate atlas](/docs/crates/).`],
  ["Contract", `Every crate's CONTRACT.md: ${contractSections.map((s) => s.toLowerCase()).join(", ")}. ${workspace.contracts} of ${workspace.crates} crates have one.`],
  ["Golden", `A frozen hash or bit pattern of a result, pinned to the versioned code it depends on. \`golden-couplings.json\` lists ${goldenSet.goldens.length}.`],
  ["Determinism matrix", `The record of the trust-root tests run on each target and build profile: ${determinismRun.length} executed cells, on ${new Set(determinismRun.map((c) => c.target)).size} targets.`],
  ["Refusal", "A run that meets bad input stops with an exit code and a typed reason, rather than returning a number."],
  ["Emergent quantity", "A result that was never an input: not in the description, a card or the code. The [emergence checklist](/docs/emergence-checklist/) asks for a test of one in every device."],
  ["Comparison with a published experiment", "A receipt that sets FrankenSim's prediction against a published measurement, inside the experiment's own error envelope."],
  ["Measured modelling bias", "How far a model's simplifications move its answer, measured and carried as evidence rather than assumed to be zero."],
  ["Held-out note", `A graded instrument note whose ledger row says \`held_out\`: ${instruments.heldOut.notes} of ${instruments.notes}. The project's record shows ${instruments.histories.tuned + instruments.histories.picked} of them were tuned on earlier or had their render picked by its grade, so they are not a blind test.`],
  ["Spread between recordings", `The distance between two real recordings of the same instrument. A measure of a render is inside when it is no farther from the recording than that; the grade ledger counts ${grouped(instruments.measures.ruled)} such measures across ${instruments.families} families.`],
  ["Browser runtime", "fs-runtime-wasm: the same runtime compiled to WebAssembly. It loads a description, steps it, reads its probes and renders audio in a web page."],
  ["Evidence package", "A content-addressed bundle of a result's claims and their provenance, re-checked by fs-checker without the solver."],
  ["Franken family", `The only libraries FrankenSim's crates use at run time besides Rust's std: ${family.map((f) => f.name).join(", ")}.`],
];
const glossaryPage: DocPage = {
  slug: "glossary",
  url: "/docs/glossary/",
  title: "Glossary",
  deck: "FrankenSim's words, in plain English",
  group: "Start here",
  toc: [],
  html: `<dl class="gloss">${TERMS.sort((a, b) => a[0].replace(/^\./, "").localeCompare(b[0].replace(/^\./, "")))
    .map(([t, w]) => `<div id="${anchor(t)}"><dt>${escape(t)}</dt><dd>${md.renderInline(w).replaceAll("<a href=", '<a class="txt" href=')}</dd></div>`)
    .join("")}</dl>`,
};

/* ---------- The instruments' grades ---------- */
/** Why an instrument on the front page has no grade yet. */
const UNGRADED: Record<string, string> = {
  organ: "The usable recordings are three notes set aside for a later check and one rank of 16-foot pipes.",
  duduk: "None of the recorded notes is clean enough to measure.",
  harpsichord: "The reference set has no recording of one.",
};
const graded = [...pageGrades]
  .map(([id, g]) => {
    const s = STUDIOS.find((x) => x.id === id);
    if (!s && id !== "music") throw Error(`${PAGE_GRADE_FILE} grades /${id}/, which src/studios.ts does not list`);
    return { id, name: s?.name ?? "Struck, the piano and drums page", ...g };
  })
  .sort((a, b) => b.inside / b.judged - a.inside / a.judged);
const ungraded = STUDIOS.filter((s) => !pageGrades.has(s.id));
for (const s of ungraded) if (!UNGRADED[s.id]) throw Error(`/${s.id}/ has no grade in ${PAGE_GRADE_FILE} and no reason in src/docs.ts`);
const mostMeasures = Math.max(...graded.flatMap((g) => g.notes.map((n) => n.summary.judged)));
const byNeighbours = graded.filter((g) => g.notes.some((n) => n.summary.against === "neighbouring notes")).map((g) => g.name.toLowerCase());
const gradesPage: DocPage = {
  slug: "instrument-grades",
  url: "/docs/instrument-grades/",
  title: "Instrument grades",
  deck: "How close each instrument sounds to a recording of a real one, and where it falls short",
  group: "Reference",
  toc: [...graded.map((g) => ({ id: g.id, text: g.name })), ...(ungraded.length ? [{ id: "not-graded", text: "Not graded yet" }] : []), { id: "reading", text: "Reading the tables" }],
  html: `<p>The instruments on frankensim.org can be played live in the browser. For these grades a program played single notes on each page, saved the sound and compared it with recordings of a real instrument playing the same note. Each comparison has up to ${mostMeasures} measures, among them pitch, brightness, resonances and the speed of the attack.</p>
<p>Two recordings of the same note on real instruments also differ. A measure counts as <b>within the spread</b> when the page is no farther from a recording than another recording of that note is. With only two or three recordings the spread is a rough guide, and a large multiple can mean that the recordings happened to agree.${byNeighbours.length ? ` For the ${byNeighbours.join(" and ")} there is one recording per note, so neighbouring notes set the spread.` : ""}</p>
<p>The recital on each page is computed ahead of time and is not graded here.</p>
${graded
  .map(
    (g) => `<h2 id="${escape(g.id)}">${escape(g.name)} <span class="lvl-tag">${g.inside} of ${g.judged}</span></h2><div class="table" tabindex="0" role="region" aria-label="${escape(`${g.name}: note, measures within the spread, recordings, furthest from a recording, pitch`)}"><table><thead><tr><th>Note</th><th>Within the spread</th><th>Recordings</th><th>Furthest from a recording</th><th>Pitch: page, recording</th></tr></thead><tbody>${g.notes
      .map(
        ({ note, summary: s, pitch_hz: p }) =>
          `<tr><td>${escape(note.replace("b", "♭"))}</td><td>${s.inside} of ${s.judged}</td><td>${s.recordings}</td><td>${s.furthest_out.map((m) => `${escape(m.measure)} (${m.times_the_spread.toFixed(1)}×)`).join(", ") || "all within"}</td><td>${p.page.toFixed(1)}, ${p.recording.toFixed(1)} Hz</td></tr>`,
      )
      .join("")}</tbody></table></div><p><a class="txt" href="/${escape(g.id)}/">Hear it and play it</a></p>`,
  )
  .join("\n")}
${ungraded.length ? `<h2 id="not-graded">Not graded yet</h2><ul>${ungraded.map((s) => `<li><b>${escape(s.name)}.</b> ${escape(UNGRADED[s.id]!)}</li>`).join("")}</ul>` : ""}
<h2 id="reading">Reading the tables</h2>
<p>A number such as 2.0× says how many times the spread the page is from the recording. The totals differ because some measures fit only some notes: a bowed note has no decay, for example. Pitch counts as a measure but has its own column, since a real instrument is often recorded sharp or flat. The recordings are the University of Iowa's Musical Instrument Samples and, for the tin whistle, notes that cernoel published on Freesound. Every measure, with the digest of the engine and of the sound it was taken from, is in <a class="txt" href="${blob(PAGE_GRADE_FILE)}"><code>${PAGE_GRADE_FILE}</code></a>.</p>`,
};

/* ---------- The book ---------- */
const GROUPS = ["Start here", "Write a device", "Reference"];
export const docPages: DocPage[] = [gettingStarted, glossaryPage, ...fromRepo, capabilitiesPage, gradesPage, cratesPage].sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group));
const slugs = new Set<string>();
for (const p of docPages) {
  if (slugs.has(p.slug)) throw Error(`Two docs pages share /docs/${p.slug}/`);
  slugs.add(p.slug);
}

const rail = (current?: DocPage) =>
  `<nav class="rail part" aria-label="The docs">${GROUPS.map(
    (g) =>
      `<p class="micro">${g}</p><ul>${docPages
        .filter((p) => p.group === g)
        .map((p) => `<li><a href="${p.url}"${p === current ? ' aria-current="page"' : ""}>${escape(p.title)}</a></li>`)
        .join("")}</ul>`,
  ).join("")}</nav>`;

/** A docs page's main content, between the header and the footer. */
export const docBody = (p: DocPage) => {
  const i = docPages.indexOf(p);
  const prev = docPages[i - 1];
  const next = docPages[i + 1];
  const toc = p.toc.length
    ? `<nav class="rail toc" aria-label="On this page"><p class="micro">On this page</p><ul>${p.toc.map((s) => `<li><a href="#${escape(s.id)}">${escape(s.text)}</a></li>`).join("")}</ul></nav>`
    : `<div class="rail toc"></div>`;
  return `<div class="reader wrap">${rail(p)}
<article class="reading" data-pagefind-body data-pagefind-meta="group:${escape(p.group)}"><p class="crumb"><a href="/docs/">Docs</a><span>/</span><b>${escape(p.group)}</b></p>
<h1 class="d3" data-pagefind-meta="title">${escape(p.title)}</h1><p class="deck">${escape(p.deck)}.</p>${
    p.toc.length > 1
      ? `<details class="toc-m"><summary>On this page <span>${p.toc.length} sections</span></summary><ul>${p.toc.map((s) => `<li><a href="#${escape(s.id)}">${escape(s.text)}</a></li>`).join("")}</ul></details>`
      : ""
  }${p.html}
${p.source ? `<p class="source"><a class="txt" href="${blob(p.source)}">${escape(p.source)} on GitHub</a>, as committed at ${head.short}</p>` : ""}
<nav class="turn" aria-label="Previous and next">${prev ? `<a href="${prev.url}" class="prev"><small>${icon("left")}Previous</small><b>${escape(prev.title)}</b></a>` : "<span></span>"}${next ? `<a href="${next.url}" class="next"><small>Next${icon("right")}</small><b>${escape(next.title)}</b></a>` : "<span></span>"}</nav></article>${toc}</div>`;
};

const card = (p: DocPage) => `<li><a class="card" href="${p.url}"><b>${escape(p.title)}</b><span>${escape(p.deck)}.</span></a></li>`;
export const docsIndex = `<div class="docs-home wrap"><p class="kick"><span class="joint on" aria-hidden="true"></span>FrankenSim's docs</p><h1 class="d2">Docs</h1>
<p class="lede">One kernel couples ${coupledWords}. These pages show how to describe a device, run it and read its evidence, with every capability and every crate. ${docPages.length} pages; press <kbd>/</kbd> to search them.</p>
${GROUPS.map((g) => `<section class="shelf"><h2 class="micro">${g}<span>${docPages.filter((p) => p.group === g).length} pages</span></h2><ul class="cards">${docPages.filter((p) => p.group === g).map(card).join("")}</ul></section>`).join("")}</div>`;

export const searchPage = `<div class="search-page wrap"><p class="kick"><span class="joint on" aria-hidden="true"></span>FrankenSim's docs</p><h1 class="d2">Search the docs</h1>
<form class="search-form" role="search"><label class="sr" for="query">Search the docs</label>${icon("search")}<input id="query" type="search" name="q" placeholder="A clause, a crate, a term" autocomplete="off" spellcheck="false"></form>
<p id="status" class="micro" aria-live="polite"></p><div id="results" class="results"></div></div>`;
