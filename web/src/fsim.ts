import { escape } from "./layout";

/**
 * A `.fsim` description, coloured for reading: comments, strings, `:keywords`, the clause each parenthesis opens
 * (`part`, `interface`, `probe`…), and quantities with their units (`0.25s`, `293.15K`, `2500N/m`). The text is the
 * file as committed, unchanged; only spans are added. Each line is its own element so a figure can mark one.
 */
export function highlight(text: string, mark?: (line: string, n: number) => string | undefined): string {
  const lines = text.trimEnd().split("\n");
  return lines
    .map((line, i) => {
      let out = "";
      let at = 0;
      let afterParen = false;
      while (at < line.length) {
        const rest = line.slice(at);
        let m: RegExpExecArray | null;
        if (rest[0] === ";") {
          out += `<span class="t-c">${escape(rest)}</span>`;
          break;
        } else if ((m = /^"[^"]*"/.exec(rest))) {
          out += `<span class="t-s">${escape(m[0])}</span>`;
        } else if ((m = /^:[\w-]+/.exec(rest))) {
          out += `<span class="t-k">${escape(m[0])}</span>`;
        } else if ((m = /^[()]/.exec(rest))) {
          out += `<span class="t-p">${m[0]}</span>`;
          afterParen = m[0] === "(";
          at += 1;
          continue;
        } else if ((m = /^-?\d[\d.]*(?:e-?\d+)?(?:[A-Za-z%][\w*/^%-]*)?/.exec(rest))) {
          out += `<span class="t-n">${escape(m[0])}</span>`;
        } else if (afterParen && (m = /^[a-z][\w-]*/.exec(rest))) {
          out += `<span class="t-h">${escape(m[0])}</span>`;
        } else if ((m = /^\s+/.exec(rest))) {
          out += m[0];
          at += m[0].length;
          continue;
        } else {
          m = /^[^\s()";:]+|^./.exec(rest)!;
          out += escape(m[0]);
        }
        afterParen = false;
        at += m[0].length;
      }
      const cls = mark?.(line, i + 1);
      return `<span class="ln${cls ? ` ${cls}` : ""}">${out || " "}</span>`;
    })
    .join("");
}
