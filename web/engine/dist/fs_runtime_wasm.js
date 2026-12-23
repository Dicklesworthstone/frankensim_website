/* @ts-self-types="./fs_runtime_wasm.d.ts" */

/**
 * Reusable in-memory save of one [`WasmRuntime`], including inputs and sensors.
 *
 * A checkpoint belongs to its originating runtime. It is not a serialized
 * browser-storage format; call `free()` from JavaScript when no longer needed.
 */
export class WasmCheckpoint {
    static __wrap(ptr) {
        const obj = Object.create(WasmCheckpoint.prototype);
        obj.__wbg_ptr = ptr;
        WasmCheckpointFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        WasmCheckpointFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_wasmcheckpoint_free(ptr, 0);
    }
    /**
     * Whether the runtime was halted when captured.
     * @returns {boolean}
     */
    is_halted() {
        const ret = wasm.wasmcheckpoint_is_halted(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Captured accepted kernel steps.
     * @returns {bigint}
     */
    steps() {
        const ret = wasm.wasmcheckpoint_steps(this.__wbg_ptr);
        return BigInt.asUintN(64, ret);
    }
    /**
     * Captured simulation time [s].
     * @returns {number}
     */
    time_s() {
        const ret = wasm.wasmcheckpoint_time_s(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) WasmCheckpoint.prototype[Symbol.dispose] = WasmCheckpoint.prototype.free;

/**
 * Browser / Node / AudioWorklet wrapper around [`AssemblyRuntime`].
 */
export class WasmRuntime {
    static __wrap(ptr) {
        const obj = Object.create(WasmRuntime.prototype);
        obj.__wbg_ptr = ptr;
        WasmRuntimeFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        WasmRuntimeFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_wasmruntime_free(ptr, 0);
    }
    /**
     * Save physics, inputs, sensors and refusal state for later rewind.
     *
     * Allocates; call outside an AudioWorklet render callback.
     * @returns {WasmCheckpoint}
     */
    checkpoint() {
        const ret = wasm.wasmruntime_checkpoint(this.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return WasmCheckpoint.__wrap(ret[0]);
    }
    /**
     * Canonical JSON array of `{"part":...,"rung":...}` pairs chosen during lowering.
     * @returns {string}
     */
    chosenRungs() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.wasmruntime_chosenRungs(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Canonical JSON array of interactive input descriptors.
     * @returns {string}
     */
    inputs() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.wasmruntime_inputs(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Whether the runtime has halted after a refusal.
     * @returns {boolean}
     */
    is_halted() {
        const ret = wasm.wasmruntime_is_halted(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Canonical JSON export of the kernel window ledger.
     * @returns {string}
     */
    ledger() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.wasmruntime_ledger(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Load a `.fsim` assembly and concatenated `FSMCDPK\0`/`FSINTPK\0` packs
     * under an explicit precision (`"f64"`, `"f32"`, or `"mixed"`) and
     * optional fidelity-ladder rung index (`None` = first registered rung).
     * @param {Uint8Array} fsim_bytes
     * @param {Uint8Array} pack_bytes
     * @param {Uint32Array} pack_lengths
     * @param {bigint | null | undefined} seed_override
     * @param {string} precision
     * @param {number | null} [rung_index]
     * @returns {WasmRuntime}
     */
    static loadWithConfig(fsim_bytes, pack_bytes, pack_lengths, seed_override, precision, rung_index) {
        const ptr0 = passArray8ToWasm0(fsim_bytes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passArray8ToWasm0(pack_bytes, wasm.__wbindgen_malloc);
        const len1 = WASM_VECTOR_LEN;
        const ptr2 = passArray32ToWasm0(pack_lengths, wasm.__wbindgen_malloc);
        const len2 = WASM_VECTOR_LEN;
        const ptr3 = passStringToWasm0(precision, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len3 = WASM_VECTOR_LEN;
        const ret = wasm.wasmruntime_loadWithConfig(ptr0, len0, ptr1, len1, ptr2, len2, !isLikeNone(seed_override), isLikeNone(seed_override) ? BigInt(0) : seed_override, ptr3, len3, isLikeNone(rung_index) ? Number.MAX_SAFE_INTEGER : (rung_index) >>> 0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return WasmRuntime.__wrap(ret[0]);
    }
    /**
     * Load a `.fsim` assembly and concatenated `FSMCDPK\0`/`FSINTPK\0` packs.
     * @param {Uint8Array} fsim_bytes
     * @param {Uint8Array} pack_bytes
     * @param {Uint32Array} pack_lengths
     * @param {bigint | null} [seed_override]
     * @returns {WasmRuntime}
     */
    static load(fsim_bytes, pack_bytes, pack_lengths, seed_override) {
        const ptr0 = passArray8ToWasm0(fsim_bytes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passArray8ToWasm0(pack_bytes, wasm.__wbindgen_malloc);
        const len1 = WASM_VECTOR_LEN;
        const ptr2 = passArray32ToWasm0(pack_lengths, wasm.__wbindgen_malloc);
        const len2 = WASM_VECTOR_LEN;
        const ret = wasm.wasmruntime_load(ptr0, len0, ptr1, len1, ptr2, len2, !isLikeNone(seed_override), isLikeNone(seed_override) ? BigInt(0) : seed_override);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return WasmRuntime.__wrap(ret[0]);
    }
    /**
     * Declared block arithmetic precision (`"f64"`, `"f32"`, or `"mixed"`).
     * @returns {string}
     */
    precision() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.wasmruntime_precision(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Canonical JSON snapshot descriptor (`SnapshotDescriptor`).
     * @returns {string}
     */
    probes() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.wasmruntime_probes(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Fill `out[..snapshot_len()]` with current flat probe values.
     * @param {Float64Array} out
     * @returns {number}
     */
    read_probes(out) {
        var ptr0 = passArrayF64ToWasm0(out, wasm.__wbindgen_malloc);
        var len0 = WASM_VECTOR_LEN;
        const ret = wasm.wasmruntime_read_probes(this.__wbg_ptr, ptr0, len0, out);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    /**
     * AudioWorklet block render into `out` (`Float32Array`), halting with silence on refusal.
     * @param {number} probe_index
     * @param {number} dt_s
     * @param {number} substeps
     * @param {Float32Array} out
     * @returns {number}
     */
    render_f32(probe_index, dt_s, substeps, out) {
        var ptr0 = passArrayF32ToWasm0(out, wasm.__wbindgen_malloc);
        var len0 = WASM_VECTOR_LEN;
        const ret = wasm.wasmruntime_render_f32(this.__wbg_ptr, probe_index, dt_s, substeps, ptr0, len0, out);
        return ret >>> 0;
    }
    /**
     * Restore a reusable checkpoint from this runtime, including halt state.
     *
     * A foreign checkpoint refuses without changing the runtime. Allocates;
     * call outside an AudioWorklet render callback.
     * @param {WasmCheckpoint} checkpoint
     */
    restore(checkpoint) {
        _assertClass(checkpoint, WasmCheckpoint);
        const ret = wasm.wasmruntime_restore(this.__wbg_ptr, checkpoint.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Set one interactive input by index.
     * @param {number} index
     * @param {number} value
     */
    set_input(index, value) {
        const ret = wasm.wasmruntime_set_input(this.__wbg_ptr, index, value);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Set one interactive input by declared name.
     * @param {string} name
     * @param {number} value
     */
    set_input_by_name(name, value) {
        const ptr0 = passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.wasmruntime_set_input_by_name(this.__wbg_ptr, ptr0, len0, value);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Required `Float64Array` length for [`Self::read_probes`].
     * @returns {number}
     */
    snapshot_len() {
        const ret = wasm.wasmruntime_snapshot_len(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Advance by `dt_s` seconds and return total accepted steps.
     * @param {number} dt_s
     * @returns {bigint}
     */
    step(dt_s) {
        const ret = wasm.wasmruntime_step(this.__wbg_ptr, dt_s);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return BigInt.asUintN(64, ret[0]);
    }
    /**
     * Total accepted kernel steps.
     * @returns {bigint}
     */
    steps() {
        const ret = wasm.wasmruntime_steps(this.__wbg_ptr);
        return BigInt.asUintN(64, ret);
    }
    /**
     * Poll and clear the refusal that halted the runtime, reported at most once.
     * @returns {string | undefined}
     */
    take_refusal() {
        const ret = wasm.wasmruntime_take_refusal(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getStringFromWasm0(ret[0], ret[1]);
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        }
        return v1;
    }
    /**
     * Current accepted simulation time [s].
     * @returns {number}
     */
    time_s() {
        const ret = wasm.wasmruntime_time_s(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) WasmRuntime.prototype[Symbol.dispose] = WasmRuntime.prototype.free;

/**
 * Compile-time cryptographic build attestation for browser/Node schema and
 * freshness verification (`frankensim.wasm-build-attestation.v1`, Artifact M6).
 * @returns {string}
 */
export function build_attestation() {
    let deferred1_0;
    let deferred1_1;
    try {
        const ret = wasm.build_attestation();
        deferred1_0 = ret[0];
        deferred1_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
}
function __wbg_get_imports() {
    const import0 = {
        __proto__: null,
        __wbg___wbindgen_copy_to_typed_array_cccd104be8cf0b8d: function(arg0, arg1, arg2) {
            new Uint8Array(arg2.buffer, arg2.byteOffset, arg2.byteLength).set(getArrayU8FromWasm0(arg0, arg1));
        },
        __wbg___wbindgen_throw_5d9e815e6fdf150f: function(arg0, arg1) {
            throw new Error(getStringFromWasm0(arg0, arg1));
        },
        __wbg_now_d1fb6650485d7f3e: function() {
            const ret = Date.now();
            return ret;
        },
        __wbindgen_generic_0000000000000001: function(arg0, arg1) {
            // Cast intrinsic for `Ref(String) -> Externref`.
            const ret = getStringFromWasm0(arg0, arg1);
            return ret;
        },
        __wbindgen_init_externref_table: function() {
            const table = wasm.__wbindgen_externrefs;
            const offset = table.grow(4);
            table.set(0, undefined);
            table.set(offset + 0, undefined);
            table.set(offset + 1, null);
            table.set(offset + 2, true);
            table.set(offset + 3, false);
        },
    };
    return {
        __proto__: null,
        "./fs_runtime_wasm_bg.js": import0,
    };
}

const WasmCheckpointFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_wasmcheckpoint_free(ptr, 1));
const WasmRuntimeFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_wasmruntime_free(ptr, 1));

function _assertClass(instance, klass) {
    if (!(instance instanceof klass)) {
        throw new Error(`expected instance of ${klass.name}`);
    }
}

function getArrayU8FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getUint8ArrayMemory0().subarray(ptr / 1, ptr / 1 + len);
}

let cachedFloat32ArrayMemory0 = null;
function getFloat32ArrayMemory0() {
    if (cachedFloat32ArrayMemory0 === null || cachedFloat32ArrayMemory0.byteLength === 0) {
        cachedFloat32ArrayMemory0 = new Float32Array(wasm.memory.buffer);
    }
    return cachedFloat32ArrayMemory0;
}

let cachedFloat64ArrayMemory0 = null;
function getFloat64ArrayMemory0() {
    if (cachedFloat64ArrayMemory0 === null || cachedFloat64ArrayMemory0.byteLength === 0) {
        cachedFloat64ArrayMemory0 = new Float64Array(wasm.memory.buffer);
    }
    return cachedFloat64ArrayMemory0;
}

function getStringFromWasm0(ptr, len) {
    return decodeText(ptr >>> 0, len);
}

let cachedUint32ArrayMemory0 = null;
function getUint32ArrayMemory0() {
    if (cachedUint32ArrayMemory0 === null || cachedUint32ArrayMemory0.byteLength === 0) {
        cachedUint32ArrayMemory0 = new Uint32Array(wasm.memory.buffer);
    }
    return cachedUint32ArrayMemory0;
}

let cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
    if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
        cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
    }
    return cachedUint8ArrayMemory0;
}

function isLikeNone(x) {
    return x === undefined || x === null;
}

function passArray32ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 4, 4) >>> 0;
    getUint32ArrayMemory0().set(arg, ptr / 4);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArray8ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 1, 1) >>> 0;
    getUint8ArrayMemory0().set(arg, ptr / 1);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArrayF32ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 4, 4) >>> 0;
    getFloat32ArrayMemory0().set(arg, ptr / 4);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArrayF64ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 8, 8) >>> 0;
    getFloat64ArrayMemory0().set(arg, ptr / 8);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passStringToWasm0(arg, malloc, realloc) {
    if (realloc === undefined) {
        const buf = cachedTextEncoder.encode(arg);
        const ptr = malloc(buf.length, 1) >>> 0;
        getUint8ArrayMemory0().subarray(ptr, ptr + buf.length).set(buf);
        WASM_VECTOR_LEN = buf.length;
        return ptr;
    }

    let len = arg.length;
    let ptr = malloc(len, 1) >>> 0;

    const mem = getUint8ArrayMemory0();

    let offset = 0;

    for (; offset < len; offset++) {
        const code = arg.charCodeAt(offset);
        if (code > 0x7F) break;
        mem[ptr + offset] = code;
    }
    if (offset !== len) {
        if (offset !== 0) {
            arg = arg.slice(offset);
        }
        ptr = realloc(ptr, len, len = offset + arg.length * 3, 1) >>> 0;
        const view = getUint8ArrayMemory0().subarray(ptr + offset, ptr + len);
        const ret = cachedTextEncoder.encodeInto(arg, view);

        offset += ret.written;
        ptr = realloc(ptr, len, offset, 1) >>> 0;
    }

    WASM_VECTOR_LEN = offset;
    return ptr;
}

function takeFromExternrefTable0(idx) {
    const value = wasm.__wbindgen_externrefs.get(idx);
    wasm.__externref_table_dealloc(idx);
    return value;
}

let cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true, fatal: true });
cachedTextDecoder.decode();
const MAX_SAFARI_DECODE_BYTES = 2146435072;
let numBytesDecoded = 0;
function decodeText(ptr, len) {
    numBytesDecoded += len;
    if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
        cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true, fatal: true });
        cachedTextDecoder.decode();
        numBytesDecoded = len;
    }
    return cachedTextDecoder.decode(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}

const cachedTextEncoder = new TextEncoder();

if (!('encodeInto' in cachedTextEncoder)) {
    cachedTextEncoder.encodeInto = function (arg, view) {
        const buf = cachedTextEncoder.encode(arg);
        view.set(buf);
        return {
            read: arg.length,
            written: buf.length
        };
    };
}

let WASM_VECTOR_LEN = 0;

let wasmModule, wasmInstance, wasm;
function __wbg_finalize_init(instance, module) {
    wasmInstance = instance;
    wasm = instance.exports;
    wasmModule = module;
    cachedFloat32ArrayMemory0 = null;
    cachedFloat64ArrayMemory0 = null;
    cachedUint32ArrayMemory0 = null;
    cachedUint8ArrayMemory0 = null;
    wasm.__wbindgen_start();
    return wasm;
}

async function __wbg_load(module, imports) {
    if (typeof Response === 'function' && module instanceof Response) {
        if (!module.ok) {
            throw new Error(`failed to fetch Wasm: ${module.status} ${module.statusText} fetching '${module.url}'`);
        }

        if (typeof WebAssembly.instantiateStreaming === 'function') {
            try {
                return await WebAssembly.instantiateStreaming(module, imports);
            } catch (e) {
                const validResponse = expectedResponseType(module.type);

                if (validResponse && module.headers.get('Content-Type') !== 'application/wasm') {
                    console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", e);

                } else { throw e; }
            }
        }

        const bytes = await module.arrayBuffer();
        return await WebAssembly.instantiate(bytes, imports);
    } else {
        const instance = await WebAssembly.instantiate(module, imports);

        if (instance instanceof WebAssembly.Instance) {
            return { instance, module };
        } else {
            return instance;
        }
    }

    function expectedResponseType(type) {
        switch (type) {
            case 'basic': case 'cors': case 'default': return true;
        }
        return false;
    }
}

function initSync(module) {
    if (wasm !== undefined) return wasm;


    if (module !== undefined) {
        if (Object.getPrototypeOf(module) === Object.prototype) {
            ({module} = module)
        } else {
            console.warn('using deprecated parameters for `initSync()`; pass a single object instead')
        }
    }

    const imports = __wbg_get_imports();
    if (!(module instanceof WebAssembly.Module)) {
        module = new WebAssembly.Module(module);
    }
    const instance = new WebAssembly.Instance(module, imports);
    return __wbg_finalize_init(instance, module);
}

async function __wbg_init(module_or_path) {
    if (wasm !== undefined) return wasm;


    if (module_or_path !== undefined) {
        if (Object.getPrototypeOf(module_or_path) === Object.prototype) {
            ({module_or_path} = module_or_path)
        } else {
            console.warn('using deprecated parameters for the initialization function; pass a single object instead')
        }
    }

    if (module_or_path === undefined) {
        module_or_path = new URL('fs_runtime_wasm_bg.wasm', import.meta.url);
    }
    const imports = __wbg_get_imports();

    if (typeof module_or_path === 'string' || (typeof Request === 'function' && module_or_path instanceof Request) || (typeof URL === 'function' && module_or_path instanceof URL)) {
        module_or_path = fetch(module_or_path);
    }

    const { instance, module } = await __wbg_load(await module_or_path, imports);

    return __wbg_finalize_init(instance, module);
}

export { initSync, __wbg_init as default };
