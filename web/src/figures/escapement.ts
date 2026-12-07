/**
 * Edit the watch: four knobs, each one clause of pocket_watch_escapement.fsim, and the whole file to type into. Every
 * change sends the new description to FrankenSim's runtime in the page's Worker, which loads it, steps 10 s of watch
 * and returns the balance's angle; the figure reads the beat and the swing from it (src/figures/_plot.ts, as the
 * build did) and sets them beside the scaling laws' prediction. A bad edit comes back as the engine's refusal.
 *
 * The first view is the build's run of the file as written. When the figure is first seen, the tab runs that file
 * again and reports its digest beside the build's. Every reply is written in one update, into boxes that keep their
 * size: nothing here moves the page, and nothing runs while nothing changes.
 */
import type { Refusal } from "../../engine/client";
import { device, get, latest, load, NO_ENGINE, onView, put, tab, unavailable } from "./_engine";
import { decimal, edit, law, ms, sci, swing, swingPath, swingY, type Knob } from "./_plot";
import { tabs } from "./_tabs";

interface Data {
  knobs: Pick<Knob, "id" | "unit" | "si" | "values" | "base" | "from" | "pre" | "post" | "beat" | "swing">[];
  base: { beat: number; amp: number; digest: string };
  plan: { steps: number; dt: number; horizon: number };
  cap: number;
  /** The build's refusal of each bad edit: its code and message, which the tab's refusal is compared with. */
  bad: { id: string; from: string; to: string; refusal: Pick<Refusal, "code" | "message"> }[];
}
type Ask = { kind: "knobs" } | { kind: "free" } | { kind: "bad"; id: string };
const DEVICE = "pocket_watch_escapement";
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export default async function escapement(fig: HTMLElement) {
  const data = JSON.parse(fig.querySelector('[data-embed="escapement"]')!.textContent!) as Data;
  const knobs = data.knobs as Knob[];
  const o = (k: string) => fig.querySelector<HTMLElement>(`[data-o="${k}"]`);
  const say = tab(fig);
  const values: Record<string, number> = Object.fromEntries(knobs.map((k) => [k.id, k.base]));
  const read = fig.querySelector<HTMLElement>('.es-out > [data-view="read"]')!;
  const ref = fig.querySelector<HTMLElement>('.es-out > [data-view="ref"]')!;
  const lines = fig.querySelector<HTMLElement>('.es-views > [data-view="lines"]')!;
  const free = fig.querySelector<HTMLElement>('.es-views > [data-view="free"]')!;
  const ta = fig.querySelector<HTMLTextAreaElement>(".es-ta")!;
  let committed: string | null = null;
  let mode: "lines" | "free" = "lines";
  let shown = data.base.digest;
  /** The run typing in the whole file waits 450 ms to ask for; any newer request cancels it. */
  let typing = 0;

  /** The knob values a description holds, when the knobs' four clauses are all it changes; otherwise null. */
  const valuesOf = (text: string) => {
    if (!committed) return null;
    const v: Record<string, number> = {};
    for (const k of knobs) {
      const m = new RegExp(`${escapeRe(k.pre)}([0-9.]+)${escapeRe(k.post)}`).exec(text);
      if (!m) return null;
      v[k.id] = Number(m[1]) / k.si;
    }
    return edit(committed, knobs, v) === text ? v : null;
  };

  const refused = (r: Refusal, took: number, same: boolean | null) => {
    put(o("rcode"), r.code);
    put(o("rstage"), ` at ${r.stage}`);
    put(o("rmsg"), r.message);
    put(o("rjson"), r.json ?? JSON.stringify({ code: r.code, stage: r.stage, message: r.message }));
    read.toggleAttribute("data-hidden", true);
    ref.toggleAttribute("data-hidden", false);
    say({ ms: ms(took), say: same === true ? "same refusal as the build" : "refused, with its reason", state: "refused" });
  };

  const run = latest(async (ask: Ask) => {
    const d = committed;
    if (!d) return;
    // The knobs as they are now: a knob dragged while this runs must not lend its new law to this run's numbers.
    const at = { ...values };
    const text = ask.kind === "knobs" ? edit(d, knobs, at) : ta.value;
    say({ say: "running in your tab…", state: "run" });
    const L = await load(DEVICE, "watch", text);
    // An engine that cannot run here is not FrankenSim refusing the file: the readout keeps what it shows.
    if (!L.ok && unavailable(L.refusal)) return say({ say: NO_ENGINE, state: "off" });
    if (!L.ok) {
      const baked = ask.kind === "bad" ? data.bad.find((b) => b.id === ask.id)?.refusal : undefined;
      return refused(L.refusal, L.ms ?? 0, baked ? baked.code === L.refusal.code && baked.message === L.refusal.message : null);
    }
    const R = await get().run({ session: "watch", steps: data.plan.steps, dt: data.plan.dt, probes: ["turn"], digest: true });
    if (!R.ok && unavailable(R.refusal)) return say({ say: NO_ENGINE, state: "off" });
    if (!R.ok) return refused(R.refusal, L.ms + (R.ms ?? 0), null);
    const led = await get().ledger("watch");
    const s = swing(R.trace.turn ?? [], data.plan.dt);
    const v = ask.kind === "knobs" ? at : valuesOf(text);
    const lw = v ? law(knobs, v) : null;
    const asWritten = text === d;
    const digest = R.digest!.hex;
    // One update: the numbers, the drawing (only when the run differs from what is drawn), the strip.
    put(o("beat"), Number.isFinite(s.beat) ? s.beat.toFixed(4) : "—");
    put(o("amp"), Number.isFinite(s.amp) ? s.amp.toFixed(4) : "—");
    put(o("beatx"), Number.isFinite(s.beat) ? (s.beat / data.base.beat).toFixed(3) : "—");
    put(o("ampx"), Number.isFinite(s.amp) ? (s.amp / data.base.amp).toFixed(3) : "—");
    put(o("beatl"), lw ? lw.beat.toFixed(3) : "—");
    put(o("ampl"), lw ? lw.swing.toFixed(3) : "—");
    if (digest !== shown) {
      o("path")?.setAttribute("d", swingPath(s.peaks, data.plan.horizon));
      shown = digest;
    }
    // The law's line follows the law, which can change when the run does not (an edit the knobs do not describe).
    const lawline = o("lawline");
    const y = lw ? swingY(lw.swing * data.base.amp).toFixed(1) : null;
    if (lawline && y && lawline.getAttribute("y1") !== y) {
      lawline.setAttribute("y1", y);
      lawline.setAttribute("y2", y);
    }
    lawline?.toggleAttribute("data-off", !lw);
    if (led.ok) put(o("res"), `${sci(led.ledger.totals.energy_residual_j)} J`);
    put(o("cap"), Number.isFinite(s.amp) ? (s.amp <= data.cap ? "met" : "over") : "—");
    read.toggleAttribute("data-hidden", false);
    ref.toggleAttribute("data-hidden", true);
    const took = ms(L.ms + R.ms);
    if (asWritten) say({ ms: took, digest, say: digest === data.base.digest ? "same bits as the build" : "differs from the build", state: digest === data.base.digest ? "same" : "differs" });
    else say({ ms: took, digest, say: "your edit, computed here", state: "new" });
  });

  /* ---------- The knobs ---------- */
  for (const input of fig.querySelectorAll<HTMLInputElement>("[data-knob]")) {
    const k = knobs.find((x) => x.id === input.dataset.knob)!;
    const token = fig.querySelector<HTMLElement>(`[data-kv="${k.id}"]`);
    const out = fig.querySelector<HTMLOutputElement>(`#kv-${k.id}`);
    const suffix = k.post.replace(/\)$/, "");
    input.addEventListener("input", () => {
      const v = k.values[Number(input.value)]!;
      values[k.id] = v;
      const label = `${v} ${k.unit}`;
      put(out, label);
      input.setAttribute("aria-valuetext", label);
      put(token, `${decimal(v * k.si)}${suffix}`);
      token?.classList.toggle("on", v !== k.base);
      if (mode === "lines") return run({ kind: "knobs" });
      // In the whole file, a knob rewrites its clause where the reader left it, if it is still there.
      const re = new RegExp(`${escapeRe(k.pre)}[0-9.]+${escapeRe(k.post)}`);
      if (!re.test(ta.value)) return;
      clearTimeout(typing);
      ta.value = ta.value.replace(re, `${k.pre}${decimal(v * k.si)}${k.post}`);
      run({ kind: "free" });
    });
  }

  /* ---------- The whole file ---------- */
  ta.addEventListener("input", () => {
    clearTimeout(typing);
    typing = window.setTimeout(() => mode === "free" && run({ kind: "free" }), 450);
  });
  for (const b of fig.querySelectorAll<HTMLButtonElement>("[data-bad]")) {
    b.addEventListener("click", () => {
      if (!committed) return;
      clearTimeout(typing);
      const bad = data.bad.find((x) => x.id === b.dataset.bad);
      ta.value = bad ? committed.replace(bad.from, bad.to) : committed;
      // Show the changed line near the top of the box, selected (one read of the line height, on a click).
      const at = bad ? committed.indexOf(bad.from) : 0;
      const line = ta.value.slice(0, at).split("\n").length - 1;
      ta.scrollTop = Math.max(0, (line - 2) * (parseFloat(getComputedStyle(ta).lineHeight) || 19));
      if (bad) ta.setSelectionRange(at, at + bad.to.length);
      run(bad ? { kind: "bad", id: bad.id } : { kind: "free" });
    });
  }
  tabs(fig.querySelector<HTMLElement>(".es-desc")!, (view) => {
    clearTimeout(typing);
    mode = view === "free" ? "free" : "lines";
    lines.toggleAttribute("data-hidden", mode !== "lines");
    free.toggleAttribute("data-hidden", mode !== "free");
    if (!committed) return;
    if (mode === "free") {
      // The file opens as the knobs left it.
      ta.value = edit(committed, knobs, values);
      return;
    }
    run({ kind: "knobs" });
  });

  /* ---------- The first run in this tab ---------- */
  onView(fig, async () => {
    say({ say: "starting the engine…", state: "run" });
    const d = await device(DEVICE);
    if (!d) return say({ say: NO_ENGINE, state: "off" });
    committed = d.bundle.fsim;
    if (mode === "free" && !ta.value) ta.value = edit(committed, knobs, values);
    run(mode === "free" ? { kind: "free" } : { kind: "knobs" });
  });
}
