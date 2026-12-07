/**
 * Native against WebAssembly: the tabs switch between the oscillator's and the drum's checks. Both views are in the
 * page from the build, stacked in one box, so a switch changes nothing but which one is seen.
 *
 * When the figure is first seen, this tab runs runtime.test.mjs's own oscillator sequence on FrankenSim's runtime in
 * the page's Worker (50 steps, the load reversed, 25 more, one rendered block) and writes the bits it computed into
 * the cells marked `data-live`, in the same boxes, then compares the whole trace's digest with the build's. The drum's
 * f32 sample is checked the same way the first time its tab is opened.
 */
import { get, load, NO_ENGINE, onView, put, tab, unavailable } from "./_engine";
import { ms } from "./_plot";
import { switchViews } from "./_tabs";

interface Data {
  seq: { steps: number; dt: number; input: string; value: number; more: number; block: number; index: number; f32: string; pins: { at: string; probe: string; bits: string }[] };
  digest: string;
  drum: { steps: number; block: number; index: number; dt: number };
}
const f32hex = (x: number) => {
  const v = new DataView(new ArrayBuffer(4));
  v.setFloat32(0, x);
  return v.getUint32(0).toString(16).padStart(8, "0");
};

export default function parity(el: HTMLElement) {
  const data = JSON.parse(el.querySelector('[data-embed="parity"]')!.textContent!) as Data;
  const say = tab(el);
  /** Writes the bits this tab computed into a cell, marked by whether they are the pinned ones. */
  const mark = (key: string, got: string, want: string) => {
    const cell = el.querySelector(`code[data-live="${key}"]`);
    put(cell, `0x${got}`);
    const row = cell?.closest(".pr");
    row?.classList.toggle("live", got === want);
    row?.classList.toggle("off", got !== want);
    // A pill never says "bit-identical" over bits that are not.
    if (got !== want) put(row?.querySelector(".pr-ok"), "differs here");
    return got === want;
  };

  let drumChecked = false;
  const drum = async () => {
    const L = await load("drum_strike", "bits-drum");
    if (!L.ok) return;
    const r = await get().run({ session: "bits-drum", steps: data.drum.steps, dt: data.drum.dt, probes: "none" });
    const blk = r.ok ? await get().render({ session: "bits-drum", probe: "mb", dt: data.drum.dt, n: data.drum.block }) : null;
    // The pinned bits: the test's constant, as the build wrote it in the cell this tab is about to write into.
    if (blk?.ok) mark("drum-audio", f32hex(blk.samples[data.drum.index]!), el.querySelector('code[data-live="drum-audio"]')!.textContent!.slice(2));
    void get().free("bits-drum");
  };
  switchViews(el, (view) => {
    if (view !== "drum" || drumChecked) return;
    drumChecked = true;
    void drum();
  });

  onView(el, async () => {
    say({ say: "starting the engine…", state: "run" });
    const s = data.seq;
    const L = await load("forced_oscillator", "bits");
    if (!L.ok) return unavailable(L.refusal) ? say({ say: NO_ENGINE, state: "off" }) : say({ say: `refused: ${L.refusal.message}`, state: "refused" });
    const a = await get().run({ session: "bits", steps: s.steps, dt: s.dt, probes: "none", digest: true });
    const r1 = await get().read("bits");
    const set = await get().setInput({ session: "bits", name: s.input, value: s.value });
    const b = await get().run({ session: "bits", steps: s.more, dt: s.dt, probes: "none", digest: true });
    const r2 = await get().read("bits");
    const blk = await get().render({ session: "bits", probe: "mass_pos", dt: s.dt, n: s.block });
    // The sequence is the test's only when every step of it ran: a refused input would leave the load unreversed.
    const replies = [a, r1, set, b, r2, blk];
    const failed = replies.find((x) => !x.ok);
    if (failed && !failed.ok) {
      void get().free("bits");
      return say(unavailable(failed.refusal) ? { say: NO_ENGINE, state: "off" } : { say: `refused: ${failed.refusal.message}`, state: "refused" });
    }
    if (!a.ok || !b.ok || !r1.ok || !r2.ok || !blk.ok) return;
    // One update: every cell, then the strip.
    let same = 0;
    for (const p of s.pins) {
      const step = Number(p.at.replace("snap", ""));
      const got = (step === s.steps ? r1 : r2).bits[p.probe] as string;
      if (mark(`osc-${p.probe === "mass_pos" ? "position" : "velocity"}-${step}`, got, p.bits)) same++;
    }
    if (mark("osc-audio", f32hex(blk.samples[s.index]!), s.f32)) same++;
    const all = s.pins.length + 1;
    const digest = b.digest!.hex;
    const ok = same === all && digest === data.digest;
    say({ ms: ms(L.ms + a.ms + b.ms + blk.ms), digest, say: `${same}/${all} native · ${digest === data.digest ? "same digest" : "digest differs"}`, state: ok ? "same" : "differs" });
    void get().free("bits");
  });
}
