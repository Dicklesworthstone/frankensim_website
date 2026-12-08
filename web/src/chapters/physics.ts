/**
 * 01 Every physics, one system: the eleven domains FrankenSim has code for, each with its crates, its Components on
 * the shared kernel, how it is solved and one fact the build finds in the source (src/physics.ts).
 */
import { blobLine, escape } from "../layout";
import { chapterClose, chapterOpen, figure, section, type Chapter } from "../parts";
import { at, componentTotals, domains, domainsOnKernel, domainsWithCode, kernelTypes, notYetLowered, primaryCrates, type Cite, type Domain, type DomainId } from "../physics";

const href = (c: Cite) => blobLine(c.file, c.line);
/** A count spelled for a headline ("Eleven"), so no number is typed into prose. */
export const spell = (n: number) => ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen"][n] ?? String(n);
const standalone = domains.filter((d) => !d.components);
/** Each domain as a word in a sentence; the thesis lists the domains that have Components on the kernel. */
const PROSE: Record<DomainId, string> = { MECH: "mechanics", STRUCT: "structures", FLUID: "fluids", AERO: "aerodynamics", HEAT: "heat", EM: "electromagnetics", ACOUS: "acoustics", THERMO: "thermochemistry", NUC: "nuclear", CHEM: "reactions", CTRL: "control" };
const onKernel = domains.filter((d) => d.components > 0).map((d) => PROSE[d.id]);
/** "a, b and c". */
const listed = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const of = (w: string) => (w.endsWith("s") ? `${w}'` : `${w}'s`);
/**
 * The domain map's boundaries, computed so that a domain that lands needs no edit here: the domains still standalone,
 * the ones whose Components no clause of a description lowers to yet (and the Cargo feature that builds them, where
 * all of them sit behind one), and what the nuclear source is.
 */
const boundaries = [
  standalone.length === 1
    ? `${cap(PROSE[standalone[0]!.id])} has ${standalone[0]!.primary.length === 1 ? "a crate" : "crates"} of its own but no Component on the kernel yet, and runs as a standalone solver.`
    : standalone.length
      ? `${cap(listed(standalone.map((d) => PROSE[d.id])))} have crates of their own but no Component on the kernel yet, and run as standalone solvers.`
      : "",
  notYetLowered.length
    ? `${cap(listed(notYetLowered.map((x) => PROSE[x.domain.id])))} ${notYetLowered.length === 1 ? "has Components" : "have Components"} behind the contract that no clause of a description lowers to yet (the registry's generated tables name none of their types), so no gallery device couples ${notYetLowered.length === 1 ? "it" : "them"} yet${notYetLowered
        .filter((x) => x.features.length)
        .map((x) => `; ${of(PROSE[x.domain.id])} ${x.domain.components === 1 ? `first Component, \`${x.domain.types[0]}\`, is` : `${x.domain.components} Components are`} built with the Cargo feature${x.features.length === 1 ? "" : "s"} ${x.features.map((f) => `\`${f}\``).join(" and ")}`)
        .join("")}.`
    : "",
  "The nuclear source is a reduced model, not neutron transport or criticality.",
]
  .filter(Boolean)
  .join(" ");

/* ---------- The opener's picture: Components per domain ---------- */
const barsArt = () => {
  const max = Math.max(...domains.map((d) => d.components));
  const rows = [...domains]
    .sort((a, b) => b.components - a.components || b.primary.length - a.primary.length)
    .map((d) =>
      d.components
        ? `<li style="--d:${d.colour};--w:${((d.components / max) * 100).toFixed(1)}%"><span class="pb-n">${escape(d.short)}</span><span class="pb-bar"><i></i></span><b>${d.components}</b></li>`
        : `<li class="sa" style="--d:${d.colour}"><span class="pb-n">${escape(d.short)}</span><span class="pb-bar"><i></i><em>${d.primary.length} crate${d.primary.length === 1 ? "" : "s"}, ${escape(d.note!.toLowerCase())}</em></span><b>–</b></li>`,
    )
    .join("");
  return `<div class="op-vis"><p class="op-head"><span>Components on the kernel, by domain</span><span class="op-src">impl Component, at HEAD</span></p><div class="op-art pb-art"><ol class="pb">${rows}</ol></div><p class="op-cap"><span class="op-k"><b>${componentTotals.inDomains}</b> in domains</span><span class="op-k" style="--k:#fff"><b>${componentTotals.kernel}</b> generic kernel elements</span></p></div>`;
};

export const physics: Chapter = {
  id: "physics",
  number: "01",
  label: "Every physics",
  short: "Physics",
  colour: "#22d3ee",
  title: "Every physics, *one system*.",
  thesis: `Physics usually split across separate simulators lives in one Rust repository here: ${onKernel.join(", ").replace(/, ([^,]*)$/, " and $1")}. ${domainsOnKernel === domainsWithCode ? `All ${domainsWithCode} of its domains now have` : `${domainsOnKernel} of its ${domainsWithCode} domains already have`} Components behind one contract, on one kernel.`,
  sections: [
    ["domains", "Domains on one kernel", `${domainsOnKernel} of ${domainsWithCode}`, standalone.length ? `with ${listed(standalone.map((d) => d.short.toLowerCase()))} as standalone solvers` : "every domain with code in the repository"],
    ["domains", "Physics Components", `${componentTotals.physics}`, `behind one contract, in ${componentTotals.crates} crates`],
    ["domains", "Domain crates", `${primaryCrates}`, "each a physics owner in exactly one domain"],
  ],
  art: barsArt(),
};

/* ---------- The domain map ---------- */
const card = (d: Domain) => {
  const crates = d.primary.length ? `${d.primary.slice(0, 4).map((c) => `<code>${escape(c.name)}</code>`).join("")}${d.primary.length > 4 ? `<span>+${d.primary.length - 4}</span>` : ""}` : `<span class="dmc-none">in</span>${(d.lives ?? d.contributing).map((c) => `<code>${escape(c)}</code>`).join("")}`;
  const count = d.components ? `<span class="dmc-n"><b>${d.components}</b>Component${d.components === 1 ? "" : "s"}</span>` : `<span class="dmc-n sa">${escape(d.note!)}</span>`;
  const types = d.types.length ? `<p class="dmc-t">${d.types.slice(0, 4).map((t) => escape(t)).join(" · ")}${d.types.length > 4 ? ` <span>+${d.types.length - 4}</span>` : ""}</p>` : "";
  const level = d.top && d.top.level !== "L1" ? `<span class="dmc-l lv-${d.top.level}">${escape(d.top.name)}</span>` : "";
  return `<li class="dmc${d.components ? "" : " sa"}" style="--d:${d.colour}"><p class="dmc-top"><b class="dmc-name">${escape(d.name)}</b>${count}</p><p class="dmc-c">${crates}</p>${types}<p class="dmc-m">${escape(d.method)}</p><p class="dmc-f">${escape(d.fact)}</p><p class="dmc-foot">${level}<a class="dmc-src" href="${href(d.factCite)}">${escape(at(d.factCite))}</a></p></li>`;
};
const domainFigure = () =>
  figure({
    name: "domains",
    className: "fig-dm",
    result: `*${domainsWithCode} domains* of physics in one repository; *${domainsOnKernel}* run as Components on one kernel`,
    hint: "Each card's last line is a fact the build found in the file it names.",
    kind: "repo",
    source: ["code", "maturity"],
    caption: "Counted from the source at this commit, at every build.",
    chips: [`${componentTotals.physics} physics Components`, `${componentTotals.kernel} generic kernel elements`, `${primaryCrates} domain crates`],
    how: `A Component is one line in \`crates/*/src\` that implements \`fs_ports::component::Component\` (\`impl … Component for …\`), outside test files, at this commit: ${componentTotals.all} in all, ${componentTotals.physics} in physics and kernel crates, and ${componentTotals.app} more in the browser demos' own crates, which the page does not count. A table in this site's source places each Component type in one domain, by its crate or, for the cross-cutting crates (\`fs-system\`, \`fs-material\`, \`fs-couple\`, \`fs-kitchen\`), by its type; a new type the table does not place stops the build. The ${componentTotals.kernel} kernel elements are generic over what they carry (a \`Storage\` is a spring's compliance or a capacitor): ${kernelTypes.slice(0, 6).join(", ")} and more. Another table puts each physics-owner crate in one domain, with the layer its Cargo.toml declares. ${boundaries} Each method and fact is backed by the file named on its card (its line at this commit): the build finds those words there or stops. Some solvers are behind Cargo features (the 3-D Maxwell cavity among them). A level is the highest public maturity level among the capabilities that rest on the domain.`,
    body: `<ul class="dms">${domains.map(card).join("")}</ul>`,
  });

export function renderPhysics() {
  return (
    chapterOpen(physics) +
    section({
      id: "domains",
      eyebrow: "The domain map",
      title: `${spell(domainsWithCode)} kinds of physics, *one repository*.`,
      kicker: "Rigid bodies and robots, shells and plates, lattice Boltzmann and gas dynamics, conduction and radiation, eddy currents and circuits, boundary elements and ducts, steam tables, kinetics and controllers: written once, in Rust, to one set of rules.",
      body: domainFigure(),
    }) +
    chapterClose
  );
}
