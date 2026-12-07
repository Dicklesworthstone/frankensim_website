/**
 * The home page: the hero (src/hero.ts), then nine chapters, breadth and architecture first and the evidence after:
 * every physics in one system, what they share, the contract that couples them, how a device is described, the
 * behaviour that emerges, the checks against reality, the bits and the audits, what is built on it, and the one
 * repository. The close follows: the commands to run a device yourself.
 */
import { bits, renderBits } from "./chapters/bits";
import { computed, renderComputed } from "./chapters/computed";
import { describe, renderDescribe } from "./chapters/describe";
import { close } from "./chapters/frame";
import { kernelCh, renderKernel } from "./chapters/kernel";
import { physics, renderPhysics } from "./chapters/physics";
import { renderRust, rust } from "./chapters/rust";
import { renderShared, shared } from "./chapters/shared";
import { renderValidated, validated } from "./chapters/validated";
import { renderWorld, world } from "./chapters/world";
import { parity } from "./data";
import { hero } from "./hero";
import type { Chapter } from "./parts";

export const chapters: Chapter[] = [physics, shared, kernelCh, describe, computed, validated, bits, world, rust];
chapters.forEach((c, i) => {
  if (c.number !== String(i + 1).padStart(2, "0")) throw Error(`The chapter ${c.id} is numbered ${c.number} but stands ${i + 1}th`);
});

export const homeNav = chapters
  .map((c) => `<a href="#${c.id}" data-spy="${c.id}" style="--chapter:${c.colour}"><span class="joint" aria-hidden="true"></span>${c.short}</a>`)
  .join("");

if (!parity.tests.some((t) => /wasm matches native Rust bit-for-bit/.test(t))) throw Error("runtime.test.mjs no longer holds WebAssembly to native Rust bit for bit");

export function home() {
  return hero() + renderPhysics() + renderShared() + renderKernel() + renderDescribe() + renderComputed() + renderValidated() + renderBits() + renderWorld() + renderRust() + close();
}
