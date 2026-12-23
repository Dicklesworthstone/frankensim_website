/* tslint:disable */
/* eslint-disable */

/**
 * Reusable in-memory save of one [`WasmRuntime`], including inputs and sensors.
 *
 * A checkpoint belongs to its originating runtime. It is not a serialized
 * browser-storage format; call `free()` from JavaScript when no longer needed.
 */
export class WasmCheckpoint {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Whether the runtime was halted when captured.
     */
    is_halted(): boolean;
    /**
     * Captured accepted kernel steps.
     */
    steps(): bigint;
    /**
     * Captured simulation time [s].
     */
    time_s(): number;
}

/**
 * Browser / Node / AudioWorklet wrapper around [`AssemblyRuntime`].
 */
export class WasmRuntime {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Save physics, inputs, sensors and refusal state for later rewind.
     *
     * Allocates; call outside an AudioWorklet render callback.
     */
    checkpoint(): WasmCheckpoint;
    /**
     * Canonical JSON array of `{"part":...,"rung":...}` pairs chosen during lowering.
     */
    chosenRungs(): string;
    /**
     * Canonical JSON array of interactive input descriptors.
     */
    inputs(): string;
    /**
     * Whether the runtime has halted after a refusal.
     */
    is_halted(): boolean;
    /**
     * Canonical JSON export of the kernel window ledger.
     */
    ledger(): string;
    /**
     * Load a `.fsim` assembly and concatenated `FSMCDPK\0`/`FSINTPK\0` packs
     * under an explicit precision (`"f64"`, `"f32"`, or `"mixed"`) and
     * optional fidelity-ladder rung index (`None` = first registered rung).
     */
    static loadWithConfig(fsim_bytes: Uint8Array, pack_bytes: Uint8Array, pack_lengths: Uint32Array, seed_override: bigint | null | undefined, precision: string, rung_index?: number | null): WasmRuntime;
    /**
     * Load a `.fsim` assembly and concatenated `FSMCDPK\0`/`FSINTPK\0` packs.
     */
    static load(fsim_bytes: Uint8Array, pack_bytes: Uint8Array, pack_lengths: Uint32Array, seed_override?: bigint | null): WasmRuntime;
    /**
     * Declared block arithmetic precision (`"f64"`, `"f32"`, or `"mixed"`).
     */
    precision(): string;
    /**
     * Canonical JSON snapshot descriptor (`SnapshotDescriptor`).
     */
    probes(): string;
    /**
     * Fill `out[..snapshot_len()]` with current flat probe values.
     */
    read_probes(out: Float64Array): number;
    /**
     * AudioWorklet block render into `out` (`Float32Array`), halting with silence on refusal.
     */
    render_f32(probe_index: number, dt_s: number, substeps: number, out: Float32Array): number;
    /**
     * Restore a reusable checkpoint from this runtime, including halt state.
     *
     * A foreign checkpoint refuses without changing the runtime. Allocates;
     * call outside an AudioWorklet render callback.
     */
    restore(checkpoint: WasmCheckpoint): void;
    /**
     * Set one interactive input by index.
     */
    set_input(index: number, value: number): void;
    /**
     * Set one interactive input by declared name.
     */
    set_input_by_name(name: string, value: number): void;
    /**
     * Required `Float64Array` length for [`Self::read_probes`].
     */
    snapshot_len(): number;
    /**
     * Advance by `dt_s` seconds and return total accepted steps.
     */
    step(dt_s: number): bigint;
    /**
     * Total accepted kernel steps.
     */
    steps(): bigint;
    /**
     * Poll and clear the refusal that halted the runtime, reported at most once.
     */
    take_refusal(): string | undefined;
    /**
     * Current accepted simulation time [s].
     */
    time_s(): number;
}

/**
 * Compile-time cryptographic build attestation for browser/Node schema and
 * freshness verification (`frankensim.wasm-build-attestation.v1`, Artifact M6).
 */
export function build_attestation(): string;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_wasmcheckpoint_free: (a: number, b: number) => void;
    readonly __wbg_wasmruntime_free: (a: number, b: number) => void;
    readonly build_attestation: () => [number, number];
    readonly wasmcheckpoint_is_halted: (a: number) => number;
    readonly wasmcheckpoint_steps: (a: number) => bigint;
    readonly wasmcheckpoint_time_s: (a: number) => number;
    readonly wasmruntime_checkpoint: (a: number) => [number, number, number];
    readonly wasmruntime_chosenRungs: (a: number) => [number, number];
    readonly wasmruntime_inputs: (a: number) => [number, number];
    readonly wasmruntime_is_halted: (a: number) => number;
    readonly wasmruntime_ledger: (a: number) => [number, number];
    readonly wasmruntime_load: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: bigint) => [number, number, number];
    readonly wasmruntime_loadWithConfig: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: bigint, i: number, j: number, k: number) => [number, number, number];
    readonly wasmruntime_precision: (a: number) => [number, number];
    readonly wasmruntime_probes: (a: number) => [number, number];
    readonly wasmruntime_read_probes: (a: number, b: number, c: number, d: any) => [number, number, number];
    readonly wasmruntime_render_f32: (a: number, b: number, c: number, d: number, e: number, f: number, g: any) => number;
    readonly wasmruntime_restore: (a: number, b: number) => [number, number];
    readonly wasmruntime_set_input: (a: number, b: number, c: number) => [number, number];
    readonly wasmruntime_set_input_by_name: (a: number, b: number, c: number, d: number) => [number, number];
    readonly wasmruntime_snapshot_len: (a: number) => number;
    readonly wasmruntime_step: (a: number, b: number) => [bigint, number, number];
    readonly wasmruntime_steps: (a: number) => bigint;
    readonly wasmruntime_take_refusal: (a: number) => [number, number];
    readonly wasmruntime_time_s: (a: number) => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
