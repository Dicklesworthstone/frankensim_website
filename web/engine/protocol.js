/**
 * The engine's requests, answered by FrankenSim's own browser runtime: `WasmRuntime` from
 * crates/fs-runtime-wasm, built by build.sh. worker.js answers them in the page's Worker and
 * first.ts answers them when the site is built; both call `createEngine(WasmRuntime).answer`, so
 * one request gets the same reply in both places.
 *
 * Every number in a reply comes from the runtime: the page sets inputs, steps it and reads its
 * probes. Nothing here integrates, fits or scales a physical quantity.
 *
 * A request is `{ op, ...fields }`; the reply is `{ ok: true, ... }`, or `{ ok: false, refusal }`
 * when the engine refused it. A refusal is the runtime's own `RuntimeRefusal` JSON, parsed
 * (`code`, `stage`, `message`) and kept verbatim (`json`). README.md lists the ops.
 */

export const PROTOCOL = "frankensim-website-engine-v1";

/** The runtime's refusal, parsed; anything that is not refusal JSON becomes `engine-error`. */
export function toRefusal(raw) {
  if (raw instanceof WebAssembly.RuntimeError) {
    // A Rust panic (panic = abort on wasm32) or another trap: this runtime instance is unusable.
    return { code: "engine-trap", stage: "wasm", message: String(raw.message || raw), json: null, fatal: true };
  }
  const text = raw instanceof Error ? raw.message : String(raw ?? "");
  try {
    const j = JSON.parse(text);
    if (j && typeof j.code === "string") {
      return { code: j.code, stage: typeof j.stage === "string" ? j.stage : "runtime", message: typeof j.message === "string" ? j.message : text, json: text };
    }
  } catch {
    // not JSON
  }
  return { code: "engine-error", stage: "runtime", message: text, json: null };
}

const fail = (code, message) => ({ ok: false, refusal: { code, stage: "protocol", message, json: null } });

/**
 * FNV-1a, 64-bit, over bytes, in four 16-bit limbs (no BigInt in the loop). A fingerprint for
 * display, not a cryptographic hash.
 */
export class Fnv64 {
  constructor() {
    this.h = [0x2325, 0x8422, 0x9ce4, 0xcbf2]; // 0xcbf29ce484222325, low limb first
    this.bytes = 0;
  }
  update(u8) {
    let [h0, h1, h2, h3] = this.h;
    for (let i = 0; i < u8.length; i++) {
      h0 ^= u8[i];
      // h *= 0x100000001b3 (mod 2^64), i.e. h * 0x1b3 + (h << 40)
      let t0 = h0 * 0x1b3;
      let t1 = h1 * 0x1b3;
      let t2 = h2 * 0x1b3 + (h0 << 8);
      let t3 = h3 * 0x1b3 + (h1 << 8);
      t1 += t0 >>> 16;
      t2 += t1 >>> 16;
      t3 += t2 >>> 16;
      h0 = t0 & 0xffff;
      h1 = t1 & 0xffff;
      h2 = t2 & 0xffff;
      h3 = t3 & 0xffff;
    }
    this.h = [h0, h1, h2, h3];
    this.bytes += u8.length;
    return this;
  }
  hex() {
    return this.h.slice().reverse().map((x) => x.toString(16).padStart(4, "0")).join("");
  }
}

const LITTLE_ENDIAN = new Uint8Array(new Float64Array([1]).buffer)[7] === 0x3f;

/** The IEEE-754 bit pattern of a double, as 16 hex digits. */
export function f64Hex(x) {
  const v = new DataView(new ArrayBuffer(8));
  v.setFloat64(0, x);
  return v.getBigUint64(0).toString(16).padStart(16, "0");
}

/** Concatenates packs into the length-framed buffer `WasmRuntime.load` takes. */
export function framePacks(packs) {
  const lengths = packs.map((p) => p.byteLength);
  const bytes = new Uint8Array(lengths.reduce((a, b) => a + b, 0));
  let at = 0;
  for (const p of packs) {
    bytes.set(p, at);
    at += p.byteLength;
  }
  return { bytes, lengths };
}

const u8 = (x) => (x instanceof Uint8Array ? x : x instanceof ArrayBuffer ? new Uint8Array(x) : ArrayBuffer.isView(x) ? new Uint8Array(x.buffer, x.byteOffset, x.byteLength) : null);

/**
 * @param {any} WasmRuntime the class exported by fs_runtime_wasm.js, after its module is initialized
 * @param {{ now?: () => number }} [options]
 */
export function createEngine(WasmRuntime, options = {}) {
  const now = options.now ?? (() => performance.now());
  /** @type {Map<string, any>} */
  const sessions = new Map();

  function session(msg) {
    const s = sessions.get(msg.session ?? "main");
    if (!s) throw fail("no-session", `no device is loaded in session "${msg.session ?? "main"}"`);
    if (s.dead) throw fail("session-dead", `session "${s.name}" stopped on an engine trap; load it again`);
    return s;
  }
  function probeOf(s, key) {
    const p = typeof key === "number" ? s.probes[key] : s.probes.find((q) => q.name === key);
    if (!p) throw fail("no-probe", `no probe ${JSON.stringify(key)}; probes: ${s.probes.map((q) => q.name).join(", ")}`);
    return p;
  }
  function free(s) {
    for (const c of s.checkpoints.values()) c.free();
    s.checkpoints.clear();
    s.rt.free();
    sessions.delete(s.name);
  }

  const ops = {
    info() {
      return { ok: true, protocol: PROTOCOL, sessions: [...sessions.keys()] };
    },

    /** { session?, fsim: string|bytes, packs: bytes|bytes[], lengths?: number[], seed?, precision?, rung? } */
    load(msg) {
      const name = msg.session ?? "main";
      const fsim = typeof msg.fsim === "string" ? new TextEncoder().encode(msg.fsim) : u8(msg.fsim);
      if (!fsim) return fail("bad-request", "load needs fsim (text or bytes)");
      let packs, lengths;
      if (Array.isArray(msg.packs)) ({ bytes: packs, lengths } = framePacks(msg.packs.map(u8)));
      else {
        packs = u8(msg.packs ?? new Uint8Array(0));
        lengths = msg.lengths ?? (packs.byteLength ? [packs.byteLength] : []);
      }
      const seed = msg.seed == null ? undefined : BigInt(msg.seed);
      const old = sessions.get(name);
      if (old) free(old);
      const t0 = now();
      let rt;
      try {
        rt =
          msg.precision != null || msg.rung != null
            ? WasmRuntime.loadWithConfig(fsim, packs, new Uint32Array(lengths), seed, msg.precision ?? "f64", msg.rung ?? undefined)
            : WasmRuntime.load(fsim, packs, new Uint32Array(lengths), seed);
      } catch (e) {
        return { ok: false, refusal: toRefusal(e), ms: now() - t0 };
      }
      const ms = now() - t0;
      const desc = JSON.parse(rt.probes());
      const s = {
        name,
        rt,
        desc,
        probes: desc.probes,
        inputs: JSON.parse(rt.inputs()),
        snap: new Float64Array(rt.snapshot_len()),
        digest: new Fnv64(),
        digestSnapshots: 0,
        checkpoints: new Map(),
        dead: false,
      };
      sessions.set(name, s);
      return { ok: true, session: name, assembly: desc.assembly, inputs: s.inputs, probes: s.probes, snapshot_len: s.snap.length, precision: rt.precision(), ms };
    },

    /**
     * { session?, steps, dt, probes?: string[] | "all" | "none", every?: 1, digest?: false, budget_ms? }
     * Steps the runtime `steps` times by `dt` seconds. Every `every` steps it reads the snapshot and
     * keeps the named probes (all by default); with `digest` every snapshot it reads (after each
     * step) also goes into the session's digest. `budget_ms` stops early, between steps.
     */
    run(msg) {
      const s = session(msg);
      const steps = msg.steps | 0;
      const dt = Number(msg.dt);
      const every = Math.max(1, msg.every | 0 || 1);
      const want = msg.probes === "none" ? [] : msg.probes == null || msg.probes === "all" ? s.probes : msg.probes.map((k) => probeOf(s, k));
      const digest = !!msg.digest;
      const samples = Math.floor(steps / every);
      const trace = {};
      for (const p of want) trace[p.name] = new Float64Array(samples * p.len);
      const t = new Float64Array(want.length ? samples : 0);
      const snapBytes = new Uint8Array(s.snap.buffer);
      if (digest && !LITTLE_ENDIAN) return fail("big-endian", "the digest is defined over little-endian bytes");
      const t0 = now();
      let done = 0;
      let k = 0;
      let refusal = null;
      try {
        for (; done < steps; ) {
          s.rt.step(dt);
          done++;
          const keep = want.length && done % every === 0;
          if (keep || digest) s.rt.read_probes(s.snap);
          if (digest) {
            s.digest.update(snapBytes);
            s.digestSnapshots++;
          }
          if (keep) {
            for (const p of want) trace[p.name].set(s.snap.subarray(p.offset, p.offset + p.len), k * p.len);
            t[k++] = s.rt.time_s();
          }
          if (msg.budget_ms != null && now() - t0 > msg.budget_ms) break;
        }
      } catch (e) {
        refusal = toRefusal(e);
        if (refusal.fatal) s.dead = true;
      }
      const ms = now() - t0;
      for (const p of want) trace[p.name] = trace[p.name].subarray(0, k * p.len);
      return {
        ok: refusal === null,
        refusal,
        steps: done,
        total_steps: Number(s.rt.steps()),
        time_s: s.rt.time_s(),
        halted: s.rt.is_halted(),
        t: t.subarray(0, k),
        trace,
        every,
        ms,
        us_per_step: done ? (ms * 1000) / done : null,
        digest: digest ? { hex: s.digest.hex(), snapshots: s.digestSnapshots, bytes: s.digest.bytes } : undefined,
      };
    },

    /** { session?, probe: name|index, dt, n, substeps?: 1 } -> 32-bit samples from render_f32 */
    render(msg) {
      const s = session(msg);
      const p = probeOf(s, msg.probe);
      const out = new Float32Array(msg.n | 0);
      const t0 = now();
      let written;
      try {
        written = s.rt.render_f32(p.index, Number(msg.dt), msg.substeps ?? 1, out);
      } catch (e) {
        const refusal = toRefusal(e);
        if (refusal.fatal) s.dead = true;
        return { ok: false, refusal };
      }
      const ms = now() - t0;
      const raw = written < out.length ? s.rt.take_refusal() : undefined;
      return {
        ok: raw === undefined,
        refusal: raw === undefined ? null : toRefusal(raw),
        samples: out,
        written,
        probe: p.name,
        time_s: s.rt.time_s(),
        halted: s.rt.is_halted(),
        ms,
      };
    },

    /** { session? } -> the probes now, with each value's bit pattern */
    read(msg) {
      const s = session(msg);
      s.rt.read_probes(s.snap);
      const values = {};
      const bits = {};
      for (const p of s.probes) {
        const v = Array.from(s.snap.subarray(p.offset, p.offset + p.len));
        values[p.name] = p.len === 1 ? v[0] : v;
        bits[p.name] = p.len === 1 ? f64Hex(v[0]) : v.map(f64Hex);
      }
      return { ok: true, time_s: s.rt.time_s(), steps: Number(s.rt.steps()), halted: s.rt.is_halted(), values, bits };
    },

    /** { session? } -> the session's digest: FNV-1a 64 over every snapshot a `run` with `digest` read */
    digest(msg) {
      const s = session(msg);
      return { ok: true, hex: s.digest.hex(), snapshots: s.digestSnapshots, bytes: s.digest.bytes, snapshot_len: s.snap.length, algorithm: "FNV-1a 64 over the little-endian IEEE-754 bytes of the whole probe snapshot after each step, in order" };
    },

    /** { session?, name | index, value } */
    set_input(msg) {
      const s = session(msg);
      try {
        if (msg.name != null) s.rt.set_input_by_name(String(msg.name), Number(msg.value));
        else s.rt.set_input(msg.index | 0, Number(msg.value));
      } catch (e) {
        return { ok: false, refusal: toRefusal(e) };
      }
      return { ok: true };
    },

    /** { session? } -> the kernel's window ledger (energy, entropy and mass accounts) */
    ledger(msg) {
      const s = session(msg);
      return { ok: true, ledger: JSON.parse(s.rt.ledger()) };
    },

    /** { session?, tag } */
    checkpoint(msg) {
      const s = session(msg);
      try {
        const c = s.rt.checkpoint();
        s.checkpoints.get(msg.tag)?.free();
        s.checkpoints.set(msg.tag, c);
        return { ok: true, tag: msg.tag, time_s: c.time_s(), steps: Number(c.steps()) };
      } catch (e) {
        return { ok: false, refusal: toRefusal(e) };
      }
    },

    /** { session?, tag } */
    restore(msg) {
      const s = session(msg);
      const c = s.checkpoints.get(msg.tag);
      if (!c) return fail("no-checkpoint", `no checkpoint "${msg.tag}"`);
      try {
        s.rt.restore(c);
      } catch (e) {
        return { ok: false, refusal: toRefusal(e) };
      }
      return { ok: true, time_s: s.rt.time_s(), steps: Number(s.rt.steps()) };
    },

    /** { session? } */
    free(msg) {
      const s = sessions.get(msg.session ?? "main");
      if (s) free(s);
      return { ok: true };
    },
  };

  /** Transferable buffers in a reply, so a Worker can hand them over without copying. */
  function transfers(reply) {
    const out = [];
    const add = (a) => a && ArrayBuffer.isView(a) && a.byteLength && !out.includes(a.buffer) && out.push(a.buffer);
    add(reply.samples);
    add(reply.t);
    if (reply.trace) for (const v of Object.values(reply.trace)) add(v);
    return out;
  }

  return {
    /** Answers one request; never throws. */
    answer(msg) {
      const op = ops[msg?.op];
      if (!op) return { reply: fail("bad-request", `unknown op ${JSON.stringify(msg?.op)}`), transfer: [] };
      let reply;
      try {
        reply = op(msg);
      } catch (e) {
        if (e && e.ok === false) reply = e;
        else {
          const refusal = toRefusal(e);
          if (refusal.fatal) for (const s of sessions.values()) s.dead = true;
          reply = { ok: false, refusal };
        }
      }
      // Each trace array gets its own buffer, so a transfer leaves nothing shared behind.
      if (reply.trace) for (const k of Object.keys(reply.trace)) reply.trace[k] = reply.trace[k].slice();
      if (reply.t) reply.t = reply.t.slice();
      return { reply, transfer: transfers(reply) };
    },
    sessions,
  };
}
