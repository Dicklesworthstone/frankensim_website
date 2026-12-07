/**
 * 07 Same bits, every answer audited: the browser runtime's answers against native Rust's, bit for bit where the
 * tests say so, with the frozen goldens, the written-down headers and the contracts as three short proofs; then the
 * evidence sections (src/chapters/evidence.ts): the maturity ladder, the verdict and the refusal drills.
 */
import { budgetTerms, contractSections, determinism, explicits, goldenSet, parity, shownCapabilities, wasmBits, workspace } from "../data";
import { blob, escape } from "../layout";
import { sameBits } from "../live";
import { strip } from "../liveparts";
import { chapterClose, chapterOpen, embed, figure, powers, section, tabList, tabPanel, type Chapter } from "../parts";
import { renderEvidence } from "./evidence";

/** A float's value from the bits a test pins: "0x3f78…" as an f64 (16 digits) or an f32 (8 digits). */
const value = (hex: string) => {
  const b = Buffer.from(hex.slice(2), "hex");
  return b.length === 8 ? b.readDoubleBE(0) : b.readFloatBE(0);
};
const bitsOf = (hex: string) =>
  BigInt(hex)
    .toString(2)
    .padStart((hex.length - 2) * 4, "0");
/**
 * A word drawn as a barcode: one cell per bit, lit for a one. Native and WebAssembly rows are drawn from the same
 * test constant, because the test asserts that the WebAssembly runtime produces exactly it.
 */
const barcode = (hex: string, cls = "") => {
  const bits = bitsOf(hex);
  const n = bits.length;
  const w = 4;
  // Each one-bit is a vertical stroke 3 units wide in its 4-unit slot: one short path for the whole word.
  let on = "";
  for (let i = 0; i < n; i++) if (bits[i] === "1") on += `M${i * w + 1.5} 0v10`;
  return `<svg class="bc ${cls}" viewBox="0 0 ${n * w - 1} 10" preserveAspectRatio="none" aria-hidden="true"><rect class="bc-0" width="${n * w - 1}" height="10"/><path class="bc-1" d="${on}"/></svg>`;
};
const osc = parity.oscillator;
const lead = osc.pins[0]!;

/* ---------- The opener's picture: 64 bits, twice ---------- */
const bitsArt = () => `<div class="op-vis"><p class="op-head"><span>forced_oscillator.fsim · position after ${lead.step} steps</span><span class="op-src">64 of 64 bits</span></p><div class="op-art bb-art">
<p class="bb-row"><span class="bb-k">Native Rust</span>${barcode(lead.bits)}</p><p class="bb-row"><span class="bb-k wasm">WebAssembly</span>${barcode(lead.bits, "wasm")}</p>
<p class="bb-hex"><code>${lead.bits}</code><span>= ${value(lead.bits).toPrecision(17)} m</span></p></div><p class="op-cap"><span class="op-k"><b>${parity.tests.length} tests</b> in fs-runtime-wasm</span><span class="op-k" style="--k:#fff"><b>${wasmBits.drumBits}</b> the drum's sample, both ways</span></p></div>`;

export const bits: Chapter = {
  id: "bits",
  number: "07",
  label: "Same bits, audited",
  short: "Audited",
  colour: "#60a5fa",
  title: "Same bits. *Every answer audited.*",
  thesis: `A browser tab runs the same Rust, compiled to WebAssembly, and tests hold it to native Rust's bits. Every capability carries a public maturity level, every verdict an ${budgetTerms}-term error budget, and bad input stops with its reason.`,
  sections: [
    ["parity", "Drum, in the browser", wasmBits.drumBits, "the same 32 bits in WebAssembly as in native Rust"],
    ["evidence", "Capabilities", `${shownCapabilities.length}`, "each at a public level, raised only by evidence"],
    ["verdict", "Error budget", `${budgetTerms} terms`, "behind the verdict on every requirement"],
  ],
  art: bitsArt(),
};

/* ---------- Three more proofs, each under the address it had when it was a figure of its own ---------- */
const proofs = () => {
  const pk = shownCapabilities.find((c) => c.id === "evidence.packaging");
  const cards: [id: string, value: string, label: string, detail: string, href: string][] = [
    ["goldens", `${goldenSet.goldens.length}`, "frozen goldens", `each pinned to the versioned code it depends on (${goldenSet.surfaces} surfaces); ${determinism.passed} of ${determinism.executed} determinism cells pass on ${determinism.targets.length} targets`, blob("golden-couplings.json")],
    ["pinned", `${explicits.all}/${explicits.files}`, "descriptions write it down", "their units, random seed, library versions and time and memory budget: the run's conditions, in the file itself", blob("examples/assemblies/forced_oscillator.fsim")],
    ["packages", `${workspace.contracts}/${workspace.crates}`, "crates carry a contract", `of ${contractSections.length} required sections; results travel as content-addressed packages${pk ? ` (${pk.crates.join(", ")})` : ""}, re-checked without the solver`, blob("crates/fs-ports/CONTRACT.md")],
  ];
  return `<ul class="proofs">${cards.map(([id, v, l, d, href]) => `<li id="${id}"><a href="${href}"><b>${escape(v)}</b><span class="pf-l">${escape(l)}</span><span class="pf-d">${escape(d)}</span></a></li>`).join("")}</ul>`;
};

/* ---------- Native against WebAssembly ---------- */
const row = (what: string, when: string, hex: string, unit: string, live: string) =>
  `<li class="pr"><p class="pr-what"><b>${escape(what)}</b><span>${escape(when)}</span></p><div class="pr-bits"><p class="pr-line"><span class="pr-k">native</span>${barcode(hex)}</p><p class="pr-line"><span class="pr-k w">wasm</span>${barcode(hex, "wasm")}</p></div><p class="pr-val"><code data-live="${live}">${hex}</code><span>${powers(escape(`${value(hex).toPrecision(hex.length > 10 ? 15 : 7)} ${unit}`))}</span></p><span class="pr-ok">bit-identical</span></li>`;
const parityFigure = () => {
  const oscRows = [
    ...osc.pins.map((p) =>
      row(
        `Mass ${p.probe}`,
        p.step === osc.steps ? `after ${p.step} steps of ${osc.dt * 1000} ms, ${osc.load} N load` : `step ${p.step}, the load reversed to ${String(osc.reversedTo).replace("-", "−")} N`,
        p.bits,
        p.probe === "position" ? "m" : "m/s",
        `osc-${p.probe}-${p.step}`,
      ),
    ),
    row("Audio sample, f32", "rendered for the AudioWorklet", osc.f32, "", "osc-audio"),
  ].join("");
  const near = parity.drum.natives
    .map(
      (n) =>
        `<li class="pr near"><p class="pr-what"><b>${n.mic === "batter" ? "Batter" : "Resonant"}-side microphone</b><span>sample ${n.sample} at 48 kHz, f64</span></p><p class="pr-num"><span class="pr-k">native</span><code>${n.pa} Pa</code></p><p class="pr-val"><span>${powers(`WebAssembly agrees within ${n.tol.replace("1e-", "10^-").replace("-", "−")} Pa`)}</span></p><span class="pr-ok near">${powers(`≤ ${n.tol.replace("1e-", "10^-").replace("-", "−")} Pa`)}</span></li>`,
    )
    .join("");
  const drumRows = row("Audio sample, f32", "the drum's 16th sample after 100 steps", parity.drum.f32, "", "drum-audio") + near + `<li class="pr"><p class="pr-what"><b>Two WebAssembly runs</b><span>independent instances, same machine</span></p><p class="pr-num"><span class="pr-k">f64</span><code>both microphones</code></p><p class="pr-val"><span>every bit equal at sample ${parity.drum.natives[0]!.sample}</span></p><span class="pr-ok">bit-identical</span></li>`;
  return figure({
    name: "parity",
    live: true,
    engine: true,
    result: `WebAssembly matches native Rust *bit for bit* on the tested devices`,
    hint: "Each bar is one number's bits; native above, WebAssembly below. Your tab checks them live.",
    kind: "repo",
    source: ["fsim", "engine"],
    caption: "The bits are the tests' own constants, asserted on every run.",
    chips: [`${parity.tests.length} runtime tests`, "f64 and f32", "drum f64: within 10^−10 Pa"],
    how: `From ${"`"}${parity.file}${"`"}. The oscillator test loads ${"`"}forced_oscillator.fsim${"`"} with its steel card into the WebAssembly runtime, steps it ${osc.steps} times, reverses the load to ${osc.reversedTo} N for ${osc.reversedFor} more steps, and asserts each probe's 64 bits equal the native Rust values written in the test; it also asserts one rendered audio sample's 32 bits. The drum test asserts its f32 audio sample bit for bit; its f64 microphone pressures agree with native Rust within 10^−10 Pa across instruction sets, and two WebAssembly instances on one machine agree bit for bit. Those are the tested pairs; this figure claims bit-identity only for them. Your tab then runs the same sequences on the same module, FrankenSim's ${"`"}fs-runtime-wasm${"`"} in a Worker, and writes the bits it computed into the WebAssembly cells; a value that differed would be shown as it came, marked. The oscillator's whole trace (${sameBits.snapshots} steps) is also hashed, FNV-1a 64 over every step's probe snapshot, and compared with the digest the build computed under Bun's JavaScriptCore. What has been checked: the oscillator is bit-identical to native, the drum's f32 sample is bit-identical, and each trace digest matches across V8 (Chrome, Node) and JavaScriptCore (Bun). Nothing is claimed for browsers that have not been tested; your tab shows its own result.`,
    body: `${tabList({ id: "pr", label: "Device", tabs: [["osc", "Forced oscillator"], ["drum", "Two-headed drum"]] })}
<div class="views pr-views stack"><div data-view="osc" ${tabPanel("pr", "osc")}><ol class="pr-list">${oscRows}</ol></div><div data-view="drum" data-hidden ${tabPanel("pr", "drum")}><ol class="pr-list">${drumRows}</ol></div></div>${strip({ digest: sameBits.digest, what: `${sameBits.snapshots} steps, Bun · JavaScriptCore` })}${embed("parity", { seq: sameBits.seq, digest: sameBits.digest, drum: { steps: sameBits.drum.steps, block: sameBits.drum.block, index: sameBits.drum.index, dt: sameBits.drum.dt } })}`,
  });
};

export function renderBits() {
  return (
    chapterOpen(bits) +
    section({
      id: "parity",
      eyebrow: "Native and WebAssembly",
      title: "One answer, *to the last bit*.",
      kicker: "The same description and the same Rust, in a web page or on a workstation, with tests that catch a single flipped bit.",
      more: ["The runtime's tests", blob(parity.file)],
      body: parityFigure() + proofs(),
    }) +
    renderEvidence() +
    chapterClose
  );
}
