/**
 * 06 Same bits: the browser runtime's answers against native Rust's, bit for bit where the tests say so; the frozen
 * goldens and the determinism matrix; and the header clauses every description writes down.
 */
import { determinism, determinismCells, explicits, gallery, goldens, goldenSet, parity, wasmBits } from "../data";
import { highlight } from "../fsim";
import { blob, escape } from "../layout";
import { sameBits } from "../live";
import { strip } from "../liveparts";
import { chapterClose, chapterOpen, embed, figure, powers, section, type Chapter } from "../parts";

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
  label: "Same bits",
  short: "Same bits",
  colour: "#60a5fa",
  title: "Same bits, *everywhere*.",
  thesis: "A device runs in a browser tab on the same Rust, compiled to WebAssembly, and its tests hold it to the native answer bit for bit. Every frozen result names exactly what it depends on.",
  sections: [
    ["parity", "Drum, in the browser", wasmBits.drumBits, "the same 32 bits in WebAssembly as in native Rust"],
    ["goldens", "Frozen goldens", `${goldens}`, "results pinned, each to the code it depends on"],
    ["goldens", "Determinism cells", `${determinism.passed} of ${determinism.executed}`, `executed cells pass, on ${determinism.targets.length} targets, debug and release`],
  ],
  art: bitsArt(),
};

/* ---------- Native against WebAssembly ---------- */
const row = (what: string, when: string, hex: string, unit: string, live: string) =>
  `<li class="pr"><p class="pr-what"><b>${escape(what)}</b><span>${escape(when)}</span></p><div class="pr-bits"><p class="pr-line"><span class="pr-k">native</span>${barcode(hex)}</p><p class="pr-line"><span class="pr-k w">wasm</span>${barcode(hex, "wasm")}</p></div><p class="pr-val"><code data-live="${live}">${hex}</code><span>${powers(escape(`${value(hex).toPrecision(hex.length > 10 ? 15 : 7)} ${unit}`))}</span></p><span class="pr-ok">bit-identical</span></li>`;
const parityFigure = () => {
  const oscRows = [
    ...osc.pins.map((p) =>
      row(
        `Mass ${p.probe}`,
        p.step === osc.steps ? `after ${p.step} steps of ${osc.dt * 1000} ms, ${osc.load} N load` : `step ${p.step}, the load reversed to ${osc.reversedTo} N`,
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
    body: `<div class="tabs" role="tablist" aria-label="Device"><button type="button" role="tab" aria-selected="true" data-view="osc">Forced oscillator</button><button type="button" role="tab" aria-selected="false" data-view="drum">Two-headed drum</button></div>
<div class="views pr-views"><ol class="pr-list" data-view="osc">${oscRows}</ol><ol class="pr-list" data-view="drum" data-hidden>${drumRows}</ol></div>${strip({ digest: sameBits.digest, what: `${sameBits.snapshots} steps, Bun · JavaScriptCore` })}${embed("parity", { seq: sameBits.seq, digest: sameBits.digest, drum: { steps: sameBits.drum.steps, block: sameBits.drum.block, index: sameBits.drum.index, dt: sameBits.drum.dt } })}`,
  });
};

/* ---------- Goldens and the determinism matrix ---------- */
const goldensFigure = () => {
  const owners = [...new Set(goldenSet.goldens.map((g) => g.owner))];
  const groups = owners
    .map((o) => ({ o, gs: goldenSet.goldens.filter((g) => g.owner === o) }))
    .sort((a, b) => b.gs.length - a.gs.length || a.o.localeCompare(b.o));
  const tiles = groups
    .map(
      ({ o, gs }) =>
        `<li class="gd-g"><p class="gd-o">${escape(o)}<span>${gs.length}</span></p><ul>${gs
          .map((g) => `<li class="gd${g.crossIsa ? " x" : ""}" title="${escape(`${g.id}: pinned to ${g.pins.join(", ")}`)}">${escape(g.id.slice(g.owner.length + 1))}</li>`)
          .join("")}</ul></li>`,
    )
    .join("");
  const run = determinismCells.filter((c) => c.verdict === "pass" || c.verdict === "fail");
  const targets = [...new Set(run.map((c) => c.target))];
  const profiles = [...new Set(run.map((c) => c.profile))];
  const grid = `<table class="dm"><caption class="micro">Determinism matrix</caption><thead><tr><th><span class="sr">Target</span></th>${profiles.map((p) => `<th>${escape(p)}</th>`).join("")}</tr></thead><tbody>${targets
    .map(
      (t) =>
        `<tr><th>${escape(t)}</th>${profiles
          .map((p) => {
            const c = run.find((x) => x.target === t && x.profile === p);
            return `<td>${c ? `<span class="dm-c ${c.verdict}">${c.verdict === "pass" ? "pass" : escape(c.verdict)}</span>` : ""}</td>`;
          })
          .join("")}</tr>`,
    )
    .join("")}</tbody></table>`;
  const batteries = run[0]?.batteries ?? "";
  return figure({
    name: "goldens",
    result: `*${goldenSet.goldens.length} frozen goldens*, each pinned to the versioned code it depends on; *${determinism.passed} of ${determinism.executed}* determinism cells pass`,
    hint: "Hover a golden to see what it is pinned to. Marked ones are checked across instruction sets.",
    kind: "repo",
    source: ["tree"],
    caption: `${goldenSet.surfaces} versioned surfaces; a change upstream re-freezes its goldens deliberately.`,
    chips: [`${owners.length} crates`, `${goldenSet.goldens.filter((g) => g.crossIsa).length} cross-ISA`, `${targets.length} targets`],
    how: `From ${"`"}golden-couplings.json${"`"}: every golden (a frozen hash or bit pattern of a result) declares the semantic surfaces it depends on and the version it was frozen against, and ${"`"}xtask check-goldens${"`"} fails when a surface's version constant drifts without its goldens being re-frozen. The matrix is ${"`"}trust-root-determinism-matrix.jsonl${"`"}: each executed cell ran ${"`"}${batteries}${"`"} on its target and profile (toolchain ${run[0]?.toolchain ?? ""}).`,
    body: `<div class="gd-wrap"><ul class="gd-groups">${tiles}</ul><div class="gd-side">${grid}<p class="gd-note"><span class="gd x"></span>checked across instruction sets</p></div></div>`,
  });
};

/* ---------- Always written down ---------- */
const pinnedFigure = () => {
  const file = gallery.find((a) => a.id === "forced_oscillator")!;
  const head = file.text.split("\n").slice(0, 7).join("\n");
  // The lines that carry the four clauses are marked.
  const marked = highlight(head, (line) => (/\((units|seed|versions|budget) /.test(line) ? "hl" : undefined));
  const stat = (k: string, label: string) =>
    `<li><b>${explicits.counts[k as keyof typeof explicits.counts]}<small>/${explicits.files}</small></b><span>${label}</span></li>`;
  return figure({
    name: "pinned",
    result: `*${explicits.all} of ${explicits.files}* gallery descriptions write down their units, seed, versions and budget`,
    hint: "The four marked clauses open every description.",
    kind: "repo",
    source: ["fsim"],
    caption: "The header of forced_oscillator.fsim, the bit-identical device above.",
    chips: ["units", "seed", "versions", "budget"],
    how: `Counted over ${"`"}examples/assemblies/*.fsim${"`"} at this commit: a file counts for a clause when its header carries ${"`"}(units …)${"`"}, ${"`"}(seed 0x…)${"`"}, ${"`"}(versions …)${"`"} and ${"`"}(budget (wall …) (mem …))${"`"}. The seed fixes every random draw, the versions name the library states the run was built against, and the budget bounds its time and memory.`,
    body: `<div class="pn-wrap"><pre class="code fsim pn-code" tabindex="0" aria-label="The first lines of forced_oscillator.fsim">${marked}</pre><ul class="pn-stats">${stat("units", "declare their units")}${stat("seed", "fix their random seed")}${stat("versions", "name their versions")}${stat("budget", "bound time and memory")}</ul></div>`,
  });
};

export function renderBits() {
  return (
    chapterOpen(bits) +
    section({
      id: "parity",
      eyebrow: "Native and WebAssembly",
      title: "One answer, *to the last bit*.",
      kicker: "Put a simulation in a web page and it gives your workstation's answer: the same description, the same Rust, and tests that catch a single flipped bit.",
      more: ["The runtime's tests", blob(parity.file)],
      body: parityFigure(),
    }) +
    section({
      id: "goldens",
      eyebrow: "Frozen, and pinned",
      title: "Results that *cannot drift*.",
      kicker: "Every frozen result names the code it depends on, so a change upstream must re-freeze it on purpose.",
      more: ["golden-couplings.json", blob("golden-couplings.json")],
      body: goldensFigure(),
    }) +
    section({
      id: "pinned",
      eyebrow: "Always written down",
      title: "Units, seed, versions, budget: *in the file*.",
      kicker: "Nothing about a run is implicit, so the same file gives the same run anywhere.",
      body: pinnedFigure(),
    }) +
    chapterClose
  );
}
