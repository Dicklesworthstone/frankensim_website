/**
 * Markup the live figures share (src/live.ts computes what goes in it). Every box a live run writes into is written
 * here at its final size: digests are 16 characters of a monospace face, times sit in `.tm` boxes, and each line of
 * the strip neither wraps nor grows, so a reply from the reader's own engine never moves the page.
 */
import { escape } from "./layout";

/**
 * The strip under a live figure: the build's answer (Bun's JavaScriptCore, when the page was built) above the reader's
 * own (this tab's Worker). The tab's line starts blank and is filled by the figure's script with the run's time, its
 * digest and whether the two agree; without JavaScript nothing runs, and the line says so. The blank is a no-break
 * space, not nothing: on a phone the words are a line of their own, which must keep its height before they come.
 */
export const strip = (o: { digest: string; what: string }) =>
  `<div class="lvs" data-lvs><p class="lvs-r"><span class="lvs-k">Built</span><code class="lvs-d">${o.digest}</code><span class="lvs-n">${escape(o.what)}</span></p><p class="lvs-r lvs-tab"><span class="lvs-k">Your tab</span><code class="lvs-d" data-lvs="digest">${"·".repeat(16)}</code><span class="lvs-n"><span class="tm" data-lvs="ms"></span><span class="lvs-say" data-lvs="say"><noscript>needs JavaScript to run here</noscript>&nbsp;</span></span></p></div>`;

/** Lines of a description around the clauses that hold `values`: each clause from its opening line, with gaps marked. */
export function excerpt(text: string, values: string[]) {
  const lines = text.split("\n");
  const want = new Set<number>();
  for (const v of values) {
    const at = lines.findIndex((l) => l.includes(v));
    if (at < 0) throw Error(`The description has no "${v}"`);
    let open = at;
    while (open > 0 && !/^ {2}\(/.test(lines[open]!)) open--;
    for (let i = open; i <= at; i++) want.add(i);
  }
  const keep = [...want].sort((a, b) => a - b);
  const out: string[] = [];
  keep.forEach((n, i) => {
    if (i > 0 && n !== keep[i - 1]! + 1) out.push("  ; …");
    out.push(lines[n]!);
  });
  return out.join("\n");
}
