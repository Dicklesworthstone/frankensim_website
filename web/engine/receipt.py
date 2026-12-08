"""Writes engine/dist/BUILD.json, the receipt of one build.sh run: the source commits, the toolchain,
the exact command and flags, both lockfiles, and the size and SHA-256 of every artifact. build.sh runs
it last and passes everything it knows in R_* environment variables."""
import datetime
import hashlib
import json
import os
import re
import subprocess

E = os.environ


def sha(b):
    return hashlib.sha256(b).hexdigest()


def git(*a):
    return subprocess.run(["git", "-C", E["R_FS"], "--no-optional-locks", *a], capture_output=True, check=True).stdout


def lines(path):
    return [x for x in open(path).read().split("\n") if x]


head_lock = git("show", f"{E['R_FS_COMMIT']}:{E['R_CRATE']}/Cargo.lock")
used_lock = open(E["R_LOCK"], "rb").read()
refresh = os.path.join(E["R_SRC"], "lock-refresh.log")
moved = []
if os.path.exists(refresh):
    for line in open(refresh):
        m = re.match(r"\s*(Updating|Adding|Removing)\s+(\S+)\s+(v\S+)(?:\s+\([^)]*\))?(?:\s+->\s+(v\S+))?", line)
        if m:
            moved.append(" ".join(x for x in (m[1].lower(), m[2], m[3], "->" if m[4] else "", m[4] or "") if x))
try:
    tree_lock = open(os.path.join(E["R_FS"], E["R_CRATE"], "Cargo.lock"), "rb").read()
except OSError:
    tree_lock = b""
rustc = dict(x.split(": ", 1) for x in E["R_RUSTC"].split(";") if ": " in x)


def sizes(path):
    b = open(path, "rb").read()
    gz = subprocess.run(["gzip", "-9", "-c", path], capture_output=True, check=True).stdout
    br = subprocess.run(["brotli", "-q", "11", "-c", path], capture_output=True, check=True).stdout
    return {"bytes": len(b), "gzip_9": len(gz), "brotli_11": len(br), "sha256": sha(b)}


arts = {
    f: sizes(os.path.join(E["R_DIST"], f))
    for f in ["fs_runtime_wasm_bg.wasm", "fs_runtime_wasm.js", "fs_runtime_wasm.d.ts", "fs_runtime_wasm_bg.wasm.d.ts", "Cargo.lock"]
}
raw = open(E["R_RAW"], "rb").read()


def tap(path):
    """Each test's result and duration from node --test's TAP output."""
    out, cur = [], None
    for line in open(path):
        m = re.match(r"(not ok|ok) \d+ - (.*)", line)
        if m:
            cur = {"test": m[2].strip(), "result": "pass" if m[1] == "ok" else "fail"}
            out.append(cur)
        d = re.match(r"\s+duration_ms: ([0-9.]+)", line)
        if d and cur is not None and "ms" not in cur:
            cur["ms"] = round(float(d[1]), 1)
    return out


tests = None
if E.get("R_TESTS"):
    results = tap(E["R_TESTS"])
    tests = {
        "file": f"{E['R_CRATE']}/tests/runtime.test.mjs at the source commit (the copy's), unchanged",
        "runner": f"node {E.get('R_NODE', '')} --test, FS_RUNTIME_WASM_PKG = a --target nodejs binding of this same module (byte-identical .wasm)",
        "passed": sum(r["result"] == "pass" for r in results),
        "failed": sum(r["result"] == "fail" for r in results),
        "results": results,
    }
crates = lines(os.path.join(E["R_SRC"], "crates.txt"))
includes = lines(os.path.join(E["R_SRC"], "includes.txt"))
receipt = {
    "schema": "frankensim-website-engine-build-v1",
    "source": {
        "repo": "https://github.com/Dicklesworthstone/frankensim",
        "commit": E["R_FS_COMMIT"],
        "crate": E["R_CRATE"],
        "requested": E.get("R_REV", "HEAD"),
        "copy": f"git archive of the commit: the crate's path-dependency closure ({len(crates)} crates, optional dependencies included), "
        f"the {len(includes)} files outside them that their sources name in include_str!/include_bytes!, Cargo.toml, Cargo.lock, "
        "constellation.lock, rust-toolchain.toml, .cargo/config.toml and examples/. Uncommitted work in the checkout is not in the build.",
        "asupersync": {
            "repo": "https://github.com/Dicklesworthstone/asupersync",
            "commit": E["R_AS_COMMIT"],
            "copy": "git archive of HEAD, whole tree, at ../asupersync beside the FrankenSim copy (the runtime's path dependency ../../../asupersync)",
        },
    },
    "build": {
        "toolchain": f"{rustc.get('release', '?')} ({rustc.get('commit-hash', '?')[:9]} {rustc.get('commit-date', '?')}), from FrankenSim's rust-toolchain.toml",
        "cargo": E["R_CARGOV"],
        "host": E["R_HOST"],
        "command": E["R_CARGO"],
        "cargo_features": [f for f in E.get("R_CARGO_FEATURES", "").split(",") if f],
        "cargo_features_note": "build.sh's FEATURES, passed to cargo as --features: opt-in features of the crate's dependencies that "
        "fs-runtime-wasm does not turn on itself (fs-runtime's aero-slices lowers flight bodies and rotors, nuclear-slices point-reactor "
        "fuel, conduction-slices finite-element thermal bodies). Empty: the crate as it declares itself.",
        "rustflags": f"{E['R_THREADS']} and --remap-path-prefix for the source copy, the cargo registry, the target directory and the toolchain's rust-src "
        f"(module paths read {E['R_PATHS']}). FrankenSim's .cargo/config.toml sets build.rustflags = {E['R_THREADS']!r}; "
        "RUSTFLAGS replaces it, so it is repeated.",
        "env": {"CARGO_INCREMENTAL": "0", "CARGO_BUILD_JOBS": E["R_JOBS"], "FRANKENSIM_DEPGRAPH_SALT": "from FrankenSim's .cargo/config.toml [env]"},
        "profile": "release as the crate's own workspace declares it (no [profile] section: opt-level 3, codegen-units 16, no LTO)",
        "cargo_seconds": int(E["R_SECONDS"]),
        "build_sh_seconds_before_receipt": int(E["R_TOTAL"]),
        "lockfile": {
            "committed_sha256": sha(head_lock),
            "used_sha256": sha(used_lock),
            "used_equals_committed": head_lock == used_lock,
            "used_equals_checkout_working_tree": used_lock == tree_lock,
            "refreshed": moved,
            "note": "The build ran with --locked --offline against the lock named used_sha256 (dist/Cargo.lock). When FrankenSim's committed "
            "lock refuses --locked against the sibling checkouts, `cargo metadata --offline` refreshes the copy's lock once and `refreshed` "
            "lists what moved; the checkout's lock is never written.",
        },
        "bindgen": f"{E['R_BINDGEN']} --target web --out-name fs_runtime_wasm (CLI version equals the lock's wasm-bindgen)",
        "wasm_opt": f"{E['R_WASMOPT']}: -{E['R_LEVEL']} {E['R_FEATURES']}",
        "raw_wasm": {"bytes": len(raw), "sha256": sha(raw)},
    },
    "artifacts": arts,
    "tests": tests,
    "built_at": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
}
with open(os.path.join(E["R_DIST"], "BUILD.json"), "w") as f:
    json.dump(receipt, f, indent=2)
    f.write("\n")
w = arts["fs_runtime_wasm_bg.wasm"]
print(f"fs_runtime_wasm_bg.wasm {w['bytes']} bytes (gzip {w['gzip_9']}, brotli {w['brotli_11']}), sha256 {w['sha256']}")
