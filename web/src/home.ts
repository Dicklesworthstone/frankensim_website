import { bits, renderBits } from "./chapters/bits";
import { computed, renderComputed } from "./chapters/computed";
import { describe, renderDescribe } from "./chapters/describe";
import { evidence, renderEvidence } from "./chapters/evidence";
import { close } from "./chapters/frame";
import { instrumentsCh, renderInstruments } from "./chapters/instruments";
import { bench, machines, renderMachines } from "./chapters/machines";
import { renderRust, rust } from "./chapters/rust";
import { renderValidated, validated } from "./chapters/validated";
import { renderWorld, world } from "./chapters/world";
import { budgetTerms, experimentsPassed, fins, gallery, levelC, maturity, parity, residuals } from "./data";
import { repo } from "./layout";
import { icon, pct, powers, title, type Chapter } from "./parts";
import { projects } from "./world";

export const chapters: Chapter[] = [machines, world, describe, computed, validated, instrumentsCh, bits, evidence, rust];

export const homeNav = chapters
  .map((c) => `<a href="#${c.id}" data-spy="${c.id}" style="--chapter:${c.colour}"><span class="joint" aria-hidden="true"></span>${c.short}</a>`)
  .join("");

/** 2.7e-12 → "2.7×10^−12". */
const sci = (x: number) => {
  const [m, e] = x.toExponential(1).split("e");
  return `${m}×10^${Number(e) < 0 ? "−" : ""}${Math.abs(Number(e))}`;
};
if (!parity.tests.some((t) => /wasm matches native Rust bit-for-bit/.test(t))) throw Error("runtime.test.mjs no longer holds WebAssembly to native Rust bit for bit");

/**
 * What sets FrankenSim apart, in five lines, each with its hardest number and a link to the chapter that shows it.
 * Every number is computed (src/data.ts, src/world.ts).
 */
const edge = (): { ic: Parameters<typeof icon>[0]; phrase: string; value: string; detail: string; to: string; colour: string }[] => [
  {
    ic: "globe",
    phrase: "Same bits everywhere, browser included",
    value: "0 ULP",
    detail: "WebAssembly against native Rust, in its tests",
    to: "#bits",
    colour: bits.colour,
  },
  {
    ic: "shield",
    phrase: "Every answer says how far to trust it",
    value: `${budgetTerms} terms`,
    detail: "in the error budget on every verdict",
    to: "#evidence",
    colour: evidence.colour,
  },
  {
    ic: "flask",
    phrase: "Checked against real experiments, nothing tuned",
    value: `${experimentsPassed}/${levelC.length}`,
    detail: `matched · worst ${pct(fins.acceptance_envelope.observed_max_rel, 2)} · ${maturity.validated.fitted} fitted`,
    to: "#validated",
    colour: validated.colour,
  },
  {
    ic: "file",
    phrase: "Describe the machine; its energy books close",
    value: `${gallery.length} devices`,
    detail: `every joule booked, to ${sci(residuals[0]!.j)} J`,
    to: "#describe",
    colour: describe.colour,
  },
  {
    ic: "nodes",
    phrase: "The trusted core under other projects",
    value: `${projects.length}`,
    detail: "projects build on it, robots to mines",
    to: "#world",
    colour: world.colour,
  },
];

const hero = () => `
<section class="hero" aria-labelledby="hero-title">
<div class="wrap hero-grid">
<div class="hero-copy"><p class="pill"><span class="joint on" aria-hidden="true"></span>Simulation engine in Rust<i></i><span class="pill-mid">native and WebAssembly</span><i></i><a href="${repo}">GitHub</a></p>
<h1 class="d1" id="hero-title"><span class="h1a">Describe the machine.</span> <span class="h1b">${title("FrankenSim _computes the rest._")}</span></h1>
<p class="lede">A pure-Rust simulation engine: describe a device as data, and it computes the behaviour from physical laws, bit for bit the same natively and in your browser, with every answer saying how far to trust it.</p>
<div class="cta"><a class="btn go" href="#machines">See the machines${icon("down")}</a><a class="btn" href="#world">Who builds on it${icon("right")}</a><a class="btn ghost" href="${repo}">GitHub${icon("out")}</a></div></div>
<ul class="edge" aria-label="What sets FrankenSim apart">${edge()
  .map(
    (e) =>
      `<li style="--chapter:${e.colour}"><a href="${e.to}"><span class="eg-ic">${icon(e.ic)}</span><span class="eg-p">${e.phrase}</span><b class="eg-n">${powers(e.value)}</b><span class="eg-d">${powers(e.detail)}</span></a></li>`,
  )
  .join("")}</ul>
<div class="hero-art">${bench()}<p class="bench-cap">Live on frankensim.org, each in its app's own picture. Tap one to open it.</p></div>
</div></section>`;

export function home() {
  return hero() + renderMachines() + renderWorld() + renderDescribe() + renderComputed() + renderValidated() + renderInstruments() + renderBits() + renderEvidence() + renderRust() + close();
}
