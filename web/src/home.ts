import { computed, renderComputed } from "./chapters/computed";
import { describe, renderDescribe } from "./chapters/describe";
import { close, frame, renderFrame } from "./chapters/frame";
import { bench, MACHINES, machines, renderMachines } from "./chapters/machines";
import { renderValidated, validated } from "./chapters/validated";
import { apps, beads, cards, counts, experimentsPassed, fins, gallery, levelC, maturity, workspace } from "./data";
import { repo } from "./layout";
import { grouped, icon, pct, title, type Chapter } from "./parts";

export const chapters: Chapter[] = [machines, describe, computed, validated, ...frame];

export const homeNav = chapters
  .map((c) => `<a href="#${c.id}" data-spy="${c.id}" style="--chapter:${c.colour}"><span class="joint" aria-hidden="true"></span>${c.short}</a>`)
  .join("");

/** The numbers under the headline, each a link to the part of the page that shows it. */
const proof = (): [value: string, label: string, to: string, detail: string][] => [
  [`${gallery.length}`, "devices run from their descriptions", "#gallery", "the gallery, one file each"],
  [pct(fins.acceptance_envelope.observed_max_rel, 2), "worst error against a published experiment", "#fins", `${maturity.validated.fitted} fitted parameters`],
  [`${experimentsPassed}/${levelC.length}`, "published experiments matched", "#experiments", "each inside its envelope"],
  [`${workspace.contracts}/${workspace.crates}`, "crates with a contract", "#rust", "one Rust repository"],
];

/** The stats under the hero: what the proof bar does not already say. */
const stats = (): [string, string, string, string][] => [
  [MACHINES.length.toString(), "live machines", `A watch, a turbine, the Wright Flyer, ${apps.kitchen.count} kitchens and an orchestra, each its own site.`, "#machines"],
  [grouped(counts.components), "plug-in physics parts", `Types behind one frozen interface, in ${counts.componentCrates} crates.`, "#pipeline"],
  [grouped(cards.sheets), "cited material data sheets", "Each card named for its source: a NIST report, a NASA table, a maker's data sheet.", "#fsim"],
  [grouped(counts.tests), "#[test] functions", `Across ${workspace.crates} crates, plus ${grouped(beads.closed)} closed issues in the open tracker.`, "#rust"],
];

const hero = () => `
<section class="hero" aria-labelledby="hero-title">
<div class="wrap hero-grid">
<div class="hero-copy"><p class="pill"><span class="joint on" aria-hidden="true"></span>Simulation engine in Rust<i></i>native and WebAssembly<i></i><a href="${repo}">GitHub</a></p>
<h1 class="d1" id="hero-title"><span class="h1a">Describe the machine.</span> <span class="h1b">${title("FrankenSim _computes the rest._")}</span></h1>
<p class="lede">FrankenSim is a pure-Rust simulation engine. You describe a physical device as data; it computes the behaviour from physical laws, the same way natively and in the browser, and every answer carries its error budget and provenance.</p>
<ul class="proof">${proof()
  .map(([n, label, to, d]) => `<li><a href="${to}"><b class="pf-n">${n}</b><span class="pf-l">${label}</span><span class="pf-d">${d}</span></a></li>`)
  .join("")}</ul>
<div class="cta"><a class="btn go" href="#machines">See the machines${icon("down")}</a><a class="btn" href="#describe">Read a description${icon("right")}</a><a class="btn ghost" href="${repo}">GitHub${icon("out")}</a></div></div>
<div class="hero-art">${bench()}<p class="bench-cap">Seven live sites on frankensim.org, each its own app's picture. Tap one to open it.</p></div>
</div></section>
<div class="wrap"><ul class="stats">${stats()
  .map(([n, label, note, to]) => `<li><a href="${to}"><b>${n}</b><strong>${label}</strong><span>${note}</span></a></li>`)
  .join("")}</ul></div>`;

export function home() {
  return hero() + renderMachines() + renderDescribe() + renderComputed() + renderValidated() + renderFrame() + close();
}
