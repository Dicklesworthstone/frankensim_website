/**
 * Strike the drum: drum_strike.fsim with the stick's speed and the batter-side microphone's distance as edits to the
 * description. The first view is the build's strike of the file as written; when the figure is first seen, the tab
 * strikes it again in its Worker and compares digests, then renders 0.25 s of the batter-side microphone in the
 * background so that "Strike and listen" plays at once. Another speed or distance is a new description: the tab runs
 * it, moves the arrival against the time-of-flight line, and compares its digest with the build's run of the same
 * choice. Sound is rendered first and played after (the engine renders slower than real time), through WebAudio,
 * only on a press.
 */
import { device, get, latest, load, NO_ENGINE, onView, put, tab, unavailable } from "./_engine";
import { arrival, ms, wavePath } from "./_plot";

interface Data {
  plan: { steps: number; dt: number };
  gap: number;
  c: number;
  speed: string;
  mic: string;
  runs: { v: number; z: number; digest: string }[];
  audio: number;
}
const DEVICE = "drum_strike";
const pa = (x: number) => (x >= 100 ? x.toFixed(0) : x.toFixed(1));

export default function drum(fig: HTMLElement) {
  const data = JSON.parse(fig.querySelector('[data-embed="drum"]')!.textContent!) as Data;
  const o = (k: string) => fig.querySelector<HTMLElement>(`[data-o="${k}"]`);
  const say = tab(fig);
  const built = fig.querySelector(".lvs-r:not(.lvs-tab) .lvs-d");
  const n = data.plan.steps;
  const at = (s: number) => ((s / (n - 1)) * 100).toFixed(2);
  let v = 2;
  let z = 0.35;
  let committed: string | null = null;
  const describe = (d: string, v: number, z: number) => d.replace(data.speed, `:linear-velocity (-${v}m/s 0m/s 0m/s)`).replace(data.mic, data.mic.replace("0.35m)", `${z.toFixed(2)}m)`));

  const strike = latest(async (c: { v: number; z: number }) => {
    const d = committed;
    if (!d) return;
    const baked = data.runs.find((r) => r.v === c.v && r.z === c.z);
    put(built, baked?.digest ?? "·".repeat(16));
    say({ say: "striking it in your tab…", state: "run" });
    const L = await load(DEVICE, "drum", describe(d, c.v, c.z));
    if (!L.ok && unavailable(L.refusal)) return say({ say: NO_ENGINE, state: "off" });
    if (!L.ok) return say({ ms: ms(L.ms ?? 0), say: `refused: ${L.refusal.message}`, state: "refused" });
    const R = await get().run({ session: "drum", steps: n, dt: data.plan.dt, probes: ["mb", "mr"], digest: true });
    if (!R.ok && unavailable(R.refusal)) return say({ say: NO_ENGINE, state: "off" });
    if (!R.ok) return say({ ms: ms(L.ms + (R.ms ?? 0)), say: `refused: ${R.refusal.message}`, state: "refused" });
    if (c.v !== v || c.z !== z) return;
    const mb = arrival(R.trace.mb!);
    const mr = arrival(R.trace.mr!);
    // Time of flight: the stick closes its gap, then sound crosses to the microphone; sample k is at (k + 1) dt.
    const tof = (data.gap / c.v + c.z / data.c) / data.plan.dt - 1;
    // One update: both lanes, the markers, the numbers, the strip.
    const digest = R.digest!.hex;
    if (digest !== baked?.digest || o("wmb")?.dataset.at !== `${c.v}-${c.z}`) {
      o("wmb")?.setAttribute("d", wavePath(R.trace.mb!, mb.peak));
      o("wmr")?.setAttribute("d", wavePath(R.trace.mr!, mr.peak));
      o("wmb")!.dataset.at = `${c.v}-${c.z}`;
    }
    o("xmb")?.style.setProperty("--x", at(mb.index));
    o("xmr")?.style.setProperty("--x", at(mr.index));
    o("xtof")?.style.setProperty("--x", at(tof));
    put(o("mb"), String(mb.index));
    put(o("mr"), String(mr.index));
    put(o("tof"), tof.toFixed(2));
    put(o("pmb"), pa(mb.peak));
    put(o("pmr"), pa(mr.peak));
    const same = digest === baked?.digest;
    say({ ms: ms(L.ms + R.ms), digest, say: same ? "same bits as the build" : baked ? "differs from the build" : "computed here", state: same ? "same" : baked ? "differs" : "new" });
  });

  /* ---------- Sound: rendered by the engine, then played ---------- */
  const sounds = new Map<string, Promise<{ samples: Float32Array; ms: number } | null>>();
  const sound = (c: { v: number; z: number }) => {
    const key = `${c.v}-${c.z}`;
    let s = sounds.get(key);
    if (!s) {
      s = (async () => {
        const d = committed;
        if (!d) return null;
        // A session of its own: two sounds rendered at once (the background one and a press) would otherwise load
        // into one session between each other's load and render, and each render the other's drum.
        const session = `audio-${key}`;
        const L = await load(DEVICE, session, describe(d, c.v, c.z));
        if (!L.ok) return null;
        const r = await get().render({ session, probe: "mb", dt: data.plan.dt, n: Math.round(data.audio / data.plan.dt) });
        void get().free(session);
        return r.ok ? { samples: r.samples, ms: L.ms + r.ms } : null;
      })();
      sounds.set(key, s);
      s.then((x) => x || sounds.delete(key));
    }
    return s;
  };
  let audio: AudioContext | null = null;
  let playing: AudioBufferSourceNode | null = null;
  const status = o("snd");
  fig.querySelector<HTMLButtonElement>("[data-play]")!.addEventListener("click", async () => {
    try {
      // Made on the first press, a user gesture, and kept for the next.
      audio ??= new AudioContext();
      audio.resume().catch(() => {});
    } catch {
      return put(status, "no audio here");
    }
    const c = { v, z };
    put(status, "rendering…");
    const s = await sound(c);
    if (!s || !audio) return put(status, "no sound");
    // One strike at a time: a second press stops the first.
    try {
      playing?.stop();
    } catch {
      // It had ended.
    }
    let peak = 0;
    for (const x of s.samples) peak = Math.max(peak, Math.abs(x));
    const rate = Math.round(1 / data.plan.dt);
    const buffer = audio.createBuffer(1, s.samples.length, rate);
    const scaled = new Float32Array(s.samples.length);
    for (let i = 0; i < scaled.length; i++) scaled[i] = peak > 0 ? (s.samples[i]! / peak) * 0.8 : 0;
    buffer.copyToChannel(scaled, 0);
    const src = audio.createBufferSource();
    const gain = audio.createGain();
    const t = audio.currentTime;
    // A 20 ms fade at the end, so the cut does not click.
    gain.gain.setValueAtTime(1, t + data.audio - 0.02);
    gain.gain.linearRampToValueAtTime(0, t + data.audio);
    src.buffer = buffer;
    src.connect(gain).connect(audio.destination);
    src.start(t);
    playing = src;
    // The box is 19 characters wide: the time it took to render is what is new.
    put(status, `rendered in ${ms(s.ms)}`);
  });

  /* ---------- Choices ---------- */
  const choose = (attr: "speed" | "mic") => {
    const buttons = [...fig.querySelectorAll<HTMLButtonElement>(`[data-${attr}]`)];
    for (const b of buttons) {
      b.addEventListener("click", () => {
        for (const x of buttons) x.setAttribute("aria-pressed", String(x === b));
        if (attr === "speed") v = Number(b.dataset.speed);
        else z = Number(b.dataset.mic);
        put(status, "");
        strike({ v, z });
      });
    }
  };
  choose("speed");
  choose("mic");

  onView(fig, async () => {
    say({ say: "starting the engine…", state: "run" });
    const d = await device(DEVICE);
    if (!d) return say({ say: NO_ENGINE, state: "off" });
    committed = d.bundle.fsim;
    strike({ v, z });
    // The sound of the file as written, rendered in the background for the first press.
    void sound({ v: 2, z: 0.35 });
  });
}
