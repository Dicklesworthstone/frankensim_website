#!/usr/bin/env bash
# Builds FrankenSim's own browser runtime, crates/fs-runtime-wasm (`WasmRuntime`), from one commit
# of the FrankenSim checkout (HEAD, or FRANKENSIM_REV) into engine/dist/, and writes the receipt
# engine/dist/BUILD.json.
#
# Both checkouts are only read. `git archive` copies that commit of FrankenSim (the runtime's crates
# and the few files its build reads) and HEAD of its sibling asupersync into $TARGET_DIR/src/, and
# cargo builds that copy, so uncommitted work in either checkout never reaches the engine and no file
# in either checkout is written (not Cargo.lock, not target/, not pkg/).
#
#   FRANKENSIM_DIR  the FrankenSim checkout (default ~/projects/frankensim)
#   FRANKENSIM_REV  the FrankenSim commit to build (default HEAD). Build the site with the same
#                   FRANKENSIM_REV, so the page's devices and its engine come from one commit
#   FEATURES        Cargo features for the runtime's dependencies, passed to cargo as --features;
#                   fs-runtime-wasm turns none of fs-runtime's opt-in owner slices on. The default,
#                   fs-runtime/aero-slices (flight bodies and rotors), is the page's shipped module
#                   (engine/dist/): the live rotor needs it. The build-only module (DIST_DIR=engine/dist-build)
#                   takes fs-runtime/aero-slices,fs-runtime/nuclear-slices,fs-runtime/conduction-slices,
#                   fs-runtime/machine-slices for the
#                   gallery runs (see README.md). FEATURES= builds the crate as it declares itself
#   ASUPERSYNC_DIR  the asupersync checkout the runtime's path dependency names (default: beside it)
#   TARGET_DIR      cargo's target directory (default engine/target)
#   SRC_DIR         where the source copy goes (default $TARGET_DIR/src)
#   DIST_DIR        where the module, its glue and BUILD.json go (default engine/dist)
#   JOBS            cargo jobs, 1..8 (FrankenSim AGENTS.md RULE 1.1 allows 8 cores; default 8)
#   TIME_LIMIT      seconds the whole run may take, at most 3600 (RULE 1.1's hour; default 3600): cargo,
#                   wasm-bindgen, wasm-opt and the tests each run under `timeout` with what is left of it
#   WASM_OPT        wasm-opt level of the shipped module (default O3; see README.md for O3 against Oz)
#   NODE_OUT=<dir>  also write a `--target nodejs` binding of the same module there, run FrankenSim's
#                   own crates/fs-runtime-wasm/tests/runtime.test.mjs (the commit's) against it, and
#                   record each test's result in BUILD.json; a failing test stops the build
# RULE 1.1's 16 GiB is kept by a watchdog: it adds up the resident memory of every process the run
# starts, every 2 s, and stops the run when they hold more.
set -euo pipefail
started=$(date +%s)

here="$(cd "$(dirname "$0")" && pwd)"
fs="$(cd "${FRANKENSIM_DIR:-$HOME/projects/frankensim}" && pwd)"
as="$(cd "${ASUPERSYNC_DIR:-$(dirname "$fs")/asupersync}" && pwd)"
jobs="${JOBS:-8}"
limit="${TIME_LIMIT:-3600}"
level="${WASM_OPT:-O3}"
rev="${FRANKENSIM_REV:-HEAD}"
cargo_features="${FEATURES-fs-runtime/aero-slices}"
cargo_features="${cargo_features// /,}"
crate=crates/fs-runtime-wasm
[[ "$jobs" =~ ^[1-8]$ ]] || { echo "JOBS must be 1..8 (RULE 1.1)" >&2; exit 2; }
[[ "$cargo_features" =~ ^[A-Za-z0-9_/,-]*$ ]] || { echo "FEATURES must be crate/feature names, comma- or space-separated" >&2; exit 2; }
[[ "$limit" =~ ^[0-9]+$ ]] && ((limit <= 3600)) || { echo "TIME_LIMIT must be at most 3600 s (RULE 1.1)" >&2; exit 2; }
for tool in git python3 tar wasm-bindgen wasm-opt gzip brotli shasum timeout; do
  command -v "$tool" >/dev/null || { echo "build.sh needs $tool on PATH" >&2; exit 2; }
done
say() { printf '[engine] %s\n' "$*" >&2; }
ro() { git -C "$1" --no-optional-locks "${@:2}"; }

# Where the run writes, as absolute paths with every link resolved: it changes directory into the
# source copy below, and the --remap-path-prefix flags must match the paths rustc sees. None may lie
# inside either checkout, which are only read.
real() { python3 -I -c 'import os, sys; print(os.path.realpath(sys.argv[1]))' "$1"; }
target="$(real "${TARGET_DIR:-$here/target}")"
src_root="$(real "${SRC_DIR:-$target/src}")"
dist="$(real "${DIST_DIR:-$here/dist}")"
node_out="${NODE_OUT:+$(real "$NODE_OUT")}"
for d in "$target" "$src_root" "$dist" ${node_out:+"$node_out"}; do
  for checkout in "$(real "$fs")" "$(real "$as")"; do
    case "$d/" in "$checkout/"*) echo "build.sh only reads $checkout; it will not write to $d" >&2; exit 2 ;; esac
  done
done
mkdir -p "$target"

# RULE 1.1's hour: what is left of TIME_LIMIT, for the next step's `timeout`.
deadline=$((started + limit))
left() {
  local s=$((deadline - $(date +%s)))
  ((s > 0)) || { echo "build.sh used its ${limit} s (TIME_LIMIT, RULE 1.1)" >&2; return 1; }
  echo "$s"
}
# RULE 1.1's 16 GiB: macOS limits no process tree's memory, so a watchdog adds up the resident memory
# of every process below this script every 2 s, and stops them all when they hold more.
below() { # $1 = kb|pids: the resident KiB of every process below this script, or their ids
  ps -A -o pid= -o ppid= -o rss= | awk -v root=$$ -v want="$1" '
    { parent[$1] = $2; rss[$1] = $3 }
    END {
      for (p in parent) {
        q = p
        while (q != root && (q in parent) && q > 1) q = parent[q]
        if (q == root && p != root) { kb += rss[p]; ids = ids " " p }
      }
      print (want == "kb" ? kb + 0 : ids)
    }'
}
mem_limit_kb=$((16 * 1024 * 1024))
(
  while sleep 2; do
    kb="$(below kb)" || continue # (under set -e, a failed reading would end the watchdog)
    if ((kb > mem_limit_kb)); then
      say "the run holds $((kb / 1024)) MiB, over RULE 1.1's 16 GiB: stopping it"
      for p in $(below pids); do [[ "$p" == "$BASHPID" ]] || kill -TERM "$p" 2>/dev/null || true; done
      kill -TERM $$ 2>/dev/null || true
      exit 1
    fi
  done
) &
watchdog=$!
trap 'kill "$watchdog" 2>/dev/null || true' EXIT

fs_commit="$(ro "$fs" rev-parse --verify "${rev}^{commit}")" || { echo "FRANKENSIM_REV=$rev names no commit in $fs" >&2; exit 2; }
as_commit="$(ro "$as" rev-parse HEAD)"
src="$src_root/fs-${fs_commit:0:12}_as-${as_commit:0:12}"
say "FrankenSim $fs_commit, asupersync $as_commit"

# ---- 1. The source copy: the FrankenSim commit, and HEAD of asupersync --------------------------
if [[ ! -f "$src/.exported-2" ]]; then
  mkdir -p "$src/frankensim" "$src/asupersync"
  # The runtime's path-dependency closure, read from the commit's manifests (optional dependencies
  # included, so the copy is a superset of what cargo activates), and every file outside those
  # crates that their sources name in include_str!/include_bytes! (cited card data under data/,
  # gallery devices and packs under examples/, ...).
  python3 -I -c '
import subprocess, sys, tomllib, posixpath, re
repo, rev, root, crates_out, extra_out = sys.argv[1:6]
def git(*a):
    return subprocess.run(["git", "-C", repo, "--no-optional-locks", *a], capture_output=True)
def show(path):
    r = git("show", f"{rev}:{path}")
    return r.stdout.decode("utf8", "replace") if r.returncode == 0 else None
seen, todo = set(), [root]
while todo:
    d = todo.pop()
    if d in seen or d.startswith(".."):
        continue
    text = show(d + "/Cargo.toml")
    if text is None:
        continue
    seen.add(d)
    m = tomllib.loads(text)
    tables = [m.get("dependencies", {}), m.get("build-dependencies", {})]
    for t in m.get("target", {}).values():
        tables += [t.get("dependencies", {}), t.get("build-dependencies", {})]
    for t in tables:
        for spec in t.values():
            if isinstance(spec, dict) and "path" in spec:
                todo.append(posixpath.normpath(posixpath.join(d, spec["path"])))
crates = sorted(seen)
inside = lambda p: any(p == c or p.startswith(c + "/") for c in crates)
included = set()
hits = git("grep", "-l", "-E", "include_(str|bytes)!", rev, "--", *crates).stdout.decode().split("\n")
for hit in filter(None, hits):
    path = hit.split(":", 1)[1]
    if not path.endswith(".rs"):
        continue
    for m in re.finditer(r"include_(?:str|bytes)!\s*\(\s*\"([^\"]+)\"", show(path) or "", re.S):
        p = posixpath.normpath(posixpath.join(posixpath.dirname(path), m.group(1)))
        if not p.startswith("..") and not inside(p):
            included.add(p)
present = git("ls-tree", "-r", "--name-only", rev, "--", *sorted(included)).stdout.decode().split("\n")
open(crates_out, "w").write("\n".join(crates) + "\n")
open(extra_out, "w").write("\n".join(sorted(set(filter(None, present)))) + "\n")
' "$fs" "$fs_commit" "$crate" "$src/crates.txt" "$src/includes.txt"
  crates=()
  while read -r c; do crates+=("$c"); done <"$src/crates.txt"
  while read -r c; do [[ -n "$c" ]] && crates+=("$c"); done <"$src/includes.txt"
  (($(wc -l <"$src/crates.txt") > 1)) || { echo "found no path-dependency closure for $crate" >&2; exit 1; }
  say "copying ${fs_commit:0:12}: $(wc -l <"$src/crates.txt" | tr -d ' ') FrankenSim crates, $(wc -l <"$src/includes.txt" | tr -d ' ') files they include, and asupersync"
  # Besides those: the workspace manifest and lock (inherited fields; fs-la's build identity), the
  # toolchain pin and cargo config (FRANKENSIM_DEPGRAPH_SALT, -Z threads), the gallery.
  ro "$fs" archive --format=tar "$fs_commit" "${crates[@]}" Cargo.toml Cargo.lock constellation.lock \
    rust-toolchain.toml .cargo/config.toml examples |
    tar -xf - -C "$src/frankensim"
  ro "$as" archive --format=tar HEAD | tar -xf - -C "$src/asupersync"
  touch "$src/.exported-2"
fi

# ---- 2. The lock -------------------------------------------------------------------------------
# --locked is the rule. FrankenSim's committed lock for this crate can lag the sibling checkouts
# (it is a standalone workspace whose path dependency is ../../../asupersync); then cargo refreshes
# the COPY's lock offline, once, the build uses that lock with --locked, and the receipt names
# both locks and every package that moved.
lock="$src/frankensim/$crate/Cargo.lock"
cd "$src/frankensim" # rustup reads rust-toolchain.toml and cargo reads .cargo/config.toml from here
cargo_meta=(cargo metadata --format-version 1 --offline --manifest-path "$crate/Cargo.toml")
if ! "${cargo_meta[@]}" --locked >/dev/null 2>"$src/lock-check.log"; then
  grep -q 'cannot update the lock file' "$src/lock-check.log" || { cat "$src/lock-check.log" >&2; exit 1; }
  say "${fs_commit:0:12}'s $crate/Cargo.lock refuses --locked against these checkouts; refreshing the copy's lock offline"
  "${cargo_meta[@]}" >/dev/null 2>"$src/lock-refresh.log"
  "${cargo_meta[@]}" --locked >/dev/null
fi

# ---- 3. cargo ----------------------------------------------------------------------------------
# The `cargo` on this machine's PATH may be the rch shim, which sends `cargo build` to remote
# workers; they have neither this source copy nor the wasm32 target. Its `lbuild` alias (the
# pocket-watch app's `wasm` script uses it) runs the same build locally, capped by -j.
cargo_build=(cargo build)
if [[ "$(command -v cargo)" == */.rch/shims/cargo ]]; then
  if cargo --list 2>/dev/null | grep -qE '^ +lbuild\b'; then
    cargo_build=(cargo lbuild)
  else
    export RCH_SHIM_LOCAL_IDE=1
  fi
fi
cargo_home="${CARGO_HOME:-$HOME/.cargo}"
# Setting RUSTFLAGS replaces build.rustflags, so FrankenSim's own (-Z threads=4, .cargo/config.toml)
# is repeated here. The remaps keep this machine's paths out of the module's panic locations.
# rustc applies the last prefix that matches: with the default SRC_DIR the copy lies inside the
# target directory, so its files read /target/src/fs-<commit>_as-<commit>/...; with a SRC_DIR
# elsewhere they read /frankensim/... and /asupersync/...; registry sources read /cargo-registry/...
# The copy's absolute path also enters cargo's package ids, hence symbol hashes and data layout: two
# builds of the same commits at different SRC_DIRs differ in bytes, not in results.
rustflags="-Z threads=4 --remap-path-prefix=$src/frankensim=/frankensim --remap-path-prefix=$src/asupersync=/asupersync --remap-path-prefix=$cargo_home/registry/src=/cargo-registry --remap-path-prefix=$target=/target"
# With the rust-src component installed, rustc maps std's /rustc/<commit>/ paths back to this
# machine's sysroot; map them home again.
sysroot="$(rustc --print sysroot)"
rustc_hash="$(rustc -vV | sed -n 's/^commit-hash: //p')"
rustflags+=" --remap-path-prefix=$sysroot/lib/rustlib/src/rust=/rustc/$rustc_hash"
case "$src/" in
  "$target/"*) paths="/target/src/$(basename "$src")/{frankensim,asupersync}/..., /cargo-registry/... and /rustc/<commit>/..." ;;
  *) paths="/frankensim/..., /asupersync/..., /cargo-registry/... and /rustc/<commit>/..." ;;
esac
build_args=(--manifest-path "$crate/Cargo.toml" --locked --offline --lib --release
  --target wasm32-unknown-unknown -j "$jobs")
# The opt-in slices are features of fs-runtime, a dependency of this crate; cargo takes them as
# `fs-runtime/<feature>` on the command line of the package it builds.
[[ -z "$cargo_features" ]] || build_args+=(--features "$cargo_features")
budget="$(left)"
say "${cargo_build[*]} ${build_args[*]} (timeout ${budget}s)"
t0=$(date +%s)
env CARGO_TARGET_DIR="$target" CARGO_INCREMENTAL=0 CARGO_BUILD_JOBS="$jobs" RUSTFLAGS="$rustflags" \
  timeout "$budget" "${cargo_build[@]}" "${build_args[@]}"
t1=$(date +%s)
raw="$target/wasm32-unknown-unknown/release/fs_runtime_wasm.wasm"
[[ -f "$raw" ]] || { echo "cargo wrote no $raw" >&2; exit 1; }

# ---- 4. wasm-bindgen and wasm-opt ----------------------------------------------------------------
want="$(sed -n '/^name = "wasm-bindgen"$/{n;s/^version = "\(.*\)"/\1/p;}' "$lock")"
have="$(wasm-bindgen --version | cut -d' ' -f2)"
[[ "$want" == "$have" ]] || { echo "wasm-bindgen CLI $have does not match the lock's $want" >&2; exit 1; }
# Rust's wasm32 target emits these features by default; wasm-opt must be told it may keep them.
features=(--enable-bulk-memory --enable-sign-ext --enable-nontrapping-float-to-int
  --enable-mutable-globals --enable-reference-types --enable-multivalue)
bind() { # $1 = web|nodejs, $2 = output directory
  local stage="$target/bindgen-$1" budget
  mkdir -p "$stage" "$2"
  budget="$(left)"
  timeout "$budget" wasm-bindgen --target "$1" --out-dir "$stage" --out-name fs_runtime_wasm "$raw"
  budget="$(left)"
  timeout "$budget" wasm-opt "-$level" "${features[@]}" "$stage/fs_runtime_wasm_bg.wasm" -o "$2/fs_runtime_wasm_bg.wasm"
  for f in fs_runtime_wasm.js fs_runtime_wasm.d.ts fs_runtime_wasm_bg.wasm.d.ts; do
    cp "$stage/$f" "$2/$f"
  done
}
# binaryen otherwise starts a thread per core (RULE 1.1: at most 8).
export BINARYEN_CORES="$jobs"
bind web "$dist"
cp "$lock" "$dist/Cargo.lock"
tests=""
if [[ -n "$node_out" ]]; then
  bind nodejs "$node_out"
  cmp -s "$dist/fs_runtime_wasm_bg.wasm" "$node_out/fs_runtime_wasm_bg.wasm" ||
    { echo "the nodejs binding's module differs from the web one" >&2; exit 1; }
  say "nodejs binding of the same module: $node_out"
  # FrankenSim's own test of this crate, as committed (the copy's), against the module just built.
  if command -v node >/dev/null; then
    tests="$target/runtime-test.tap"
    budget="$(left)"
    ((budget <= 1800)) || budget=1800
    say "FrankenSim's $crate/tests/runtime.test.mjs (${fs_commit:0:12}'s) against it (timeout ${budget}s)"
    (cd "$src" && FS_RUNTIME_WASM_PKG="$node_out" timeout "$budget" node --test --test-reporter=tap \
      "$src/frankensim/$crate/tests/runtime.test.mjs") >"$tests" 2>&1 ||
      { cat "$tests" >&2; echo "FrankenSim's runtime test failed against this build" >&2; exit 1; }
  fi
fi

# ---- 5. The receipt ------------------------------------------------------------------------------
export R_FS_COMMIT="$fs_commit" R_AS_COMMIT="$as_commit" R_FS="$fs" R_CRATE="$crate" R_DIST="$dist" \
  R_LOCK="$lock" R_SRC="$src" R_JOBS="$jobs" R_LEVEL="$level" R_SECONDS=$((t1 - t0)) \
  R_CARGO="${cargo_build[*]} ${build_args[*]}" R_FEATURES="${features[*]}" R_RAW="$raw" \
  R_REV="$rev" R_CARGO_FEATURES="$cargo_features" \
  R_RUSTC="$(rustc -vV | tr '\n' ';')" R_CARGOV="$(cargo -V)" R_BINDGEN="$(wasm-bindgen --version)" \
  R_WASMOPT="$(wasm-opt --version)" R_HOST="$(uname -sm)" R_THREADS="-Z threads=4" \
  R_PATHS="$paths" R_TESTS="$tests" R_NODE="$(node --version 2>/dev/null || true)" R_TOTAL=$(($(date +%s) - started))
python3 -I "$here/receipt.py"
