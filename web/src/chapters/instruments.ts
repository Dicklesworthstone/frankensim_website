/**
 * Instruments, as acoustics checked against reality (chapter 06): every graded note of the committed grade ledger as
 * one matrix, what is recorded of the notes it names held out, and three notes to hear, computed beside recorded.
 */
import { clips, clipsMeta } from "../assets";
import { GRADE_FILE, HELD_FILE, instruments, type GradedNote, type HeldHistory } from "../data";
import { blob, escape } from "../layout";
import { figure, grouped, icon, pct, section, share as shareData, tabList, tabPanel } from "../parts";

const { heldOut, tuned, histories } = instruments;
const ruledFamilies = instruments.byFamily.filter((f) => !Number.isNaN(f.rate));
const best = ruledFamilies.slice(0, 3);
/** A family's name as a reader writes it: "double-bass" → "Double bass". */
export const familyName = (id: string) => (id[0]!.toUpperCase() + id.slice(1)).replaceAll("-", " ");
const share = (n: GradedNote) => (n.inside + n.outside ? n.inside / (n.inside + n.outside) : NaN);

const specImg = (c: (typeof clips)[number], side: "ours" | "real", sizes: string, alt: string) => {
  const f = c.files[`spectrogram-${side}`];
  return `<img src="${f.url}" width="${f.width}" height="${f.height}" sizes="${sizes}" alt="${escape(alt)}" loading="lazy" decoding="async">`;
};
/** The numbers chapter 06's opener quotes. */
export const graded = { notes: instruments.notes, families: instruments.families, all: instruments.all };
// The ledger's "held_out" is a name, not a history: HELD_FILE records that most of those notes were tuned on earlier or
// had their render picked by its grade. The section says so; if that stops being true of most, the build stops.
const mixed = histories.tuned + histories.picked;
if (!(mixed * 2 > heldOut.notes)) throw Error(`${mixed} of ${heldOut.notes} held-out notes were tuned on or picked by grade: chapter 06 says most were`);
/** The end of chapter 06's thesis. */
export const gradedSentence = "Instruments are graded against real recordings, measure by measure; no note there counts as a blind test yet.";
/** A note's group as its readout names it; src/figures/matrix.ts has the same words by the same codes. */
const HISTORIES: HeldHistory[] = ["tuned", "picked", "unclear", "none"];
const GROUPS = ["Used in tuning", "Held out · tuned earlier", "Held out · picked by grade", "Held out · history unclear", "Held out · no record"];
const groupOf = (n: GradedNote) => (n.history ? HISTORIES.indexOf(n.history) + 1 : 0);

/* ---------- The grade matrix ---------- */
/** One drawing of the matrix: how many cells a row holds, and the drawing's measurements in its own units. */
interface Layout {
  name: "w" | "n";
  cols: number;
  pitch: number;
  cell: number;
  label: number;
  shareW: number;
  top: number;
  font: number;
}
const WIDE: Layout = { name: "w", cols: Math.max(...instruments.byFamily.map((f) => f.cells.length)), pitch: 22, cell: 18, label: 122, shareW: 50, top: 6, font: 12.5 };
const NARROW: Layout = { name: "n", cols: 12, pitch: 18, cell: 15, label: 80, shareW: 34, top: 4, font: 11.5 };
/** The share buckets, darkest to brightest; a note with no spread to grade against is drawn apart. */
const BUCKETS = [0.2, 0.4, 0.6, 0.8, 1.0001];
const bucket = (s: number) => BUCKETS.findIndex((b) => s < b);

const allNotes = instruments.byFamily.flatMap((f) => f.cells);
const placed = (L: Layout) => {
  const at: { i: number; row: number; col: number }[] = [];
  const rows: { family: string; row: number; first: boolean }[] = [];
  let row = 0;
  let i = 0;
  for (const f of instruments.byFamily) {
    f.cells.forEach((_, k) => {
      if (k && k % L.cols === 0) row++;
      if (k % L.cols === 0) rows.push({ family: f.family, row, first: k === 0 });
      at.push({ i: i++, row, col: k % L.cols });
    });
    row++;
  }
  return { at, rows, height: row };
};
const f1 = (x: number) => +x.toFixed(1);
const matrixSvg = (L: Layout) => {
  const { at, rows, height } = placed(L);
  const W = L.label + L.cols * L.pitch + L.shareW;
  const H = L.top + height * L.pitch;
  const x0 = L.label;
  const rect = (row: number, col: number, inset = 0) => {
    const x = x0 + col * L.pitch + inset;
    const y = L.top + row * L.pitch + inset;
    const s = L.cell - 2 * inset;
    return `M${f1(x)} ${f1(y)}h${f1(s)}v${f1(s)}h${f1(-s)}z`;
  };
  // One path per brightness and group (held out or tuned), so a tab can light one group without touching cells.
  const paths = { h: BUCKETS.map(() => ""), t: BUCKETS.map(() => "") };
  const none = { h: "", t: "" };
  let ring = "";
  for (const { i, row, col } of at) {
    const n = allNotes[i]!;
    const s = share(n);
    const g = n.heldOut ? "h" : "t";
    if (Number.isNaN(s)) none[g] += rect(row, col);
    else paths[g][bucket(s)] += rect(row, col);
    if (n.heldOut) ring += rect(row, col, -2);
  }
  const labels = rows
    .filter((r) => r.first)
    .map((r) => {
      const fam = instruments.byFamily.find((f) => f.family === r.family)!;
      const y = L.top + r.row * L.pitch + L.cell / 2;
      const rate = Number.isNaN(fam.rate) ? "–" : `${Math.round(fam.rate * 100)}%`;
      return `<text class="gm-fam" x="${x0 - 10}" y="${f1(y)}">${escape(familyName(r.family))}</text><text class="gm-pc${Number.isNaN(fam.rate) ? " none" : ""}" x="${W - 2}" y="${f1(y)}">${rate}</text>`;
    })
    .join("");
  const group = (g: "h" | "t") =>
    `<g class="gm-g${g}">${paths[g].map((d, b) => (d ? `<path class="gm-b${b}" d="${d}"/>` : "")).join("")}${none[g] ? `<path class="gm-none" d="${none[g]}"/>` : ""}</g>`;
  // The square starts where the script would put it (_grid.ts: one pitch per column and per row), so the page shows the
  // start note before the script mounts, without JavaScript, and in print.
  const s = at.find((p) => p.i === START)!;
  const cursor = `<rect class="gm-cur g-cur" x="${x0 - 3}" y="${L.top - 3}" width="${L.cell + 6}" height="${L.cell + 6}" rx="4" transform="translate(${s.col * L.pitch} ${s.row * L.pitch})"/>`;
  return `<svg class="gm-svg gm-${L.name}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true" style="--fs:${L.font}px">${labels}${group("t")}${group("h")}<path class="gm-ring" d="${ring}"/>${cursor}</svg>`;
};
/** The cell a reader starts on: the held-out note with the best grade (most measures inside, then fewest outside). */
const START = allNotes.reduce((b, n, i) => {
  const o = allNotes[b]!;
  return n.heldOut && (n.inside > o.inside || (n.inside === o.inside && n.outside < o.outside) || !o.heldOut) ? i : b;
}, 0);
const readout = (i: number) => {
  const n = allNotes[i]!;
  const ruled = n.inside + n.outside;
  return {
    fam: familyName(n.family),
    note: n.note,
    split: GROUPS[groupOf(n)]!,
    held: n.heldOut ? "1" : "0",
    big: ruled ? `${n.inside} of ${ruled}` : `${n.noRuler} measured`,
    what: ruled ? "measures inside the spread between real recordings" : "against one recording, with no second take to set a spread",
    w: ruled ? pct(n.inside / ruled, 0) : "0%",
    foot: `graded ${n.graded} · render ${n.commit.slice(0, 10)}`,
  };
};
const matrixFigure = () => {
  const r = readout(START);
  // What the figure's script needs of each drawing (src/figures/_grid.ts): where each note's cell is.
  const place = (L: Layout) => {
    const { at, height } = placed(L);
    return { pitch: L.pitch, cell: L.cell, label: L.label, rowY: Array.from({ length: height }, (_, r) => L.top + r * L.pitch), at: at.map((p) => [p.row, p.col]) };
  };
  const legend = `<ul class="gm-key" aria-hidden="true"><li><span class="gm-ramp">${BUCKETS.map((_, b) => `<i class="gm-b${b}"></i>`).join("")}</span>0–100% of a note's measures inside</li><li><i class="gm-k-ring"></i>named held out</li><li><i class="gm-k-none"></i>measured against one recording</li></ul>`;
  const tabs = tabList({
    id: "gm",
    label: "Which notes to light",
    className: "gm-tabs",
    tabs: [
      ["all", `All ${instruments.notes} notes`],
      ["held", `${heldOut.notes} named held out`],
      ["tuned", `${tuned.notes} used in tuning`],
    ],
    panel: () => "gm-panel-plot",
  });
  return figure({
    name: "matrix",
    live: true,
    result: `*${instruments.notes} notes* in *${instruments.families} families*, each graded measure by measure against real recordings`,
    hint: "Pick a note to read its grade; arrow keys move between notes.",
    kind: "data",
    source: ["ledger"],
    caption: "Brighter: more measures inside the spread. Rings: notes named held out.",
    chips: [`${grouped(instruments.measures.ruled)} measures with a spread`, "strict ruler", `${grouped(instruments.superseded)} earlier renders superseded`],
    how: `Every kept row of ${"`"}${GRADE_FILE}${"`"} at this commit, one cell per note. Each note's render is compared with a real recording of the same instrument on up to ${Math.max(...allNotes.map((n) => n.inside + n.outside + n.noRuler))} measures (spectrum, envelope, partials, pitch, attack, brightness and more). A measure counts as inside when the render's distance from the recording is within the spread between that recording and another real recording (the strict ruler). Families are sorted by the share of their measures inside; those with no such spread yet are last, in grey. A ring marks a note whose row says ${"`"}held_out${"`"}; its readout adds what ${"`"}${HELD_FILE}${"`"} records of it. Superseded rows (earlier renders of the same notes) stay in the ledger and are not counted.`,
    body: `${tabs}<div class="gm" data-view="all" ${tabPanel("gm", "plot", "all", false)}><div class="gm-plot" tabindex="0" role="group" aria-label="The grade matrix: ${instruments.notes} notes in ${instruments.families} families. Arrow keys move between notes; the grade is read out beside it." aria-describedby="gm-ro">${matrixSvg(WIDE)}${matrixSvg(NARROW)}</div>
<div class="gm-side"><div class="gm-ro" id="gm-ro" aria-live="polite"><p class="gm-who"><b data-k="fam">${escape(r.fam)}</b> <span data-k="note">${escape(r.note)}</span></p><p class="gm-split" data-held="${r.held}" data-k-held><span data-k="split">${r.split}</span></p><p class="gm-big" data-k="big">${r.big}</p><p class="gm-what" data-k="what">${r.what}</p><p class="gm-bar"><i data-k-w style="--w:${r.w}"></i></p><p class="gm-foot" data-k="foot">${escape(r.foot)}</p></div>${legend}</div></div>${shareData("matrix", {
      // Compact: [family, note, group, inside, outside, no spread, graded, render]; src/figures/matrix.ts words it as readout() does.
      notes: allNotes.map((n) => [familyName(n.family), n.note, groupOf(n), n.inside, n.outside, n.noRuler, n.graded, n.commit.slice(0, 10)]),
      start: START,
      w: place(WIDE),
      n: place(NARROW),
    })}`,
  });
};

/* ---------- What is recorded of the notes named held out ---------- */
const heldOutFigure = () => {
  const bar = (label: string, n: number, cls: string) =>
    `<li class="ho-row ${cls}"><p class="ho-l"><b>${label}</b></p><p class="ho-track" role="img" aria-label="${label}: ${n} of ${heldOut.notes} notes"><i style="--w:${pct(n / heldOut.notes, 2)}"></i><b>${n}</b></p></li>`;
  const top = ruledFamilies.slice(0, 5);
  return figure({
    name: "heldout",
    result: `Of *${heldOut.notes} notes* named held out, *${mixed}* were tuned on or picked by grade`,
    hint: "Each bar counts notes by what the project recorded of them.",
    kind: "data",
    source: ["ledger"],
    caption: "A blind test needs notes set aside before any tuning.",
    chips: [`${heldOut.notes} named held out`, `${tuned.notes} used in tuning`],
    how: `The split is each kept row's ${"`"}split${"`"} field in ${"`"}${GRADE_FILE}${"`"}: it names ${heldOut.notes} notes ${"`"}held_out${"`"}. The histories are the ${"`"}development_history${"`"} entries of ${"`"}${HELD_FILE}${"`"}, whose policy says such notes cannot establish independence. Notes named held out have ${pct(heldOut.rate, 1)} of their measures inside and notes used in tuning ${pct(tuned.rate, 1)}; with ${mixed} of the ${heldOut.notes} tuned on or picked by grade, that comparison cannot rule out overfitting. The best families are ranked by the share of measures inside over all their notes.`,
    body: `<div class="ho"><ul class="ho-bars">${bar("Tuned on earlier", histories.tuned, "held")}${bar("Render picked by its grade", histories.picked, "held")}${bar("History unclear", histories.unclear, "tuned")}${bar("Nothing recorded", histories.none, "tuned")}</ul>
<div class="ho-best"><p class="micro">Best families</p><ol>${top
      .map((f) => `<li><span class="hb-n">${escape(familyName(f.family))}</span><span class="hb-t"><i style="--w:${pct(f.rate, 1)}"></i></span><b>${Math.round(f.rate * 100)}%</b><small>${f.notes} notes</small></li>`)
      .join("")}</ol></div></div>`,
  });
};

/* ---------- Hear it ---------- */
const KIND: Record<string, string> = { xylophone: "Struck", violin: "Bowed", trombone: "Blown" };
// media/clips/clips.json was written once by `bun run clips`; the ledger at HEAD may have moved on since. Each card
// quotes its note's tally and render: both must still be the ledger's.
for (const c of clips) {
  const n = allNotes.find((x) => x.family === c.family && x.note === c.note);
  if (!n) throw Error(`The listening pair ${c.family} ${c.note} is no longer a kept note of ${GRADE_FILE}: run \`bun run clips\``);
  if (n.inside !== c.tally.inside || n.outside !== c.tally.outside || !(n.commit.startsWith(c.render.commit.slice(0, 9)) || c.render.commit.startsWith(n.commit.slice(0, 9))))
    throw Error(`${c.family} ${c.note}: the ledger now grades ${n.inside} of ${n.inside + n.outside} at render ${n.commit}; the clip is ${c.tally.inside} of ${c.tally.inside + c.tally.outside} at ${c.render.commit}: run \`bun run clips\``);
}
const KINDS_SHOWN = clips.map((c) => KIND[c.family]).filter(Boolean).map((k) => k!.toLowerCase());
const hearFigure = () => {
  const cards = clips
    .map((c) => {
      const play = (side: "ours" | "real", label: string) => {
        const f = c.files[`audio-${side}`];
        return `<button type="button" class="hr-play" data-src="${f.url}" aria-label="Play the ${label.toLowerCase()} ${c.title.toLowerCase()} ${c.note}" aria-pressed="false"><span class="hr-i">${icon("play")}</span><span class="hr-ii" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg></span>${label}</button>`;
      };
      const ruled = c.tally.inside + c.tally.outside;
      return `<li class="hr-card"><p class="hr-kind">${KIND[c.family] ?? ""}</p><h4 class="hr-name">${escape(c.title)} <span>${escape(c.note)}</span></h4><p class="hr-grade"><b>${c.tally.inside} of ${ruled}</b> measures inside the spread</p>
<div class="hr-pair"><div class="hr-side"><span class="hr-pic">${specImg(c, "ours", "(min-width: 1100px) 28vw, (min-width: 700px) 44vw, 90vw", `Spectrogram of the computed ${c.title.toLowerCase()} ${c.note}.`)}</span>${play("ours", "Computed")}</div><div class="hr-side"><span class="hr-pic">${specImg(c, "real", "(min-width: 1100px) 28vw, (min-width: 700px) 44vw, 90vw", `Spectrogram of the recorded ${c.title.toLowerCase()} ${c.note}.`)}</span>${play("real", "Recorded")}</div></div>
<p class="hr-foot">${c.duration_s.toFixed(1)} s · render <code>${escape(c.render.commit.slice(0, 10))}</code> · recording: Univ. of Iowa MIS</p></li>`;
    })
    .join("");
  const c0 = clips[0]!;
  return figure({
    name: "hear",
    live: true,
    result: `*${clips.length} notes* computed by FrankenSim, *beside their recordings*`,
    hint: "Play one, then the other. Sound starts when you press.",
    kind: "data",
    source: ["ledger", "apps"],
    caption: "Single notes, offline renders, level-matched to their recordings.",
    chips: ["offline render", "no crossfades", "one shared gain per pair"],
    how: `Each computed clip is the offline render that the committed grade ledger graded for that note (the same render commit and the same tally); each recording is the take it was graded against, from the University of Iowa Musical Instrument Samples (free to use without restriction). As the /instrument-tests/ app plays them, a pair shares one gain, and the render's level was matched to the recording's RMS beforehand; for the ${c0.title.toLowerCase()}: “${c0.level_match}” The clips and the app's spectrograms (${Math.round(c0.spectrogram.f_lo_hz)} Hz to ${Math.round(c0.spectrogram.f_hi_hz / 1000)} kHz, ${c0.spectrogram.span_db} dB) were copied from that app's build of ${clipsMeta.built.slice(0, 10)} (${clipsMeta.appRef}); each file's path and SHA-256 are in this site's media/clips/clips.json.`,
    body: `<ul class="hr">${cards}</ul>`,
  });
};
/** Chapter 06's instrument sections: the grade matrix (once its own chapter, #instruments and #grades), what
 * is recorded of the notes named held out, and the listening pairs. */
export function renderInstruments() {
  return (
    section({
      id: "instruments",
      alias: ["grades"],
      eyebrow: "Acoustics, against recordings",
      title: "Instruments graded against *real recordings*.",
      kicker: `Strings, bores, reeds, lips, bars and voices, computed from their physics and compared with real recordings of the same instrument, measure by measure: ${instruments.families} families on one scale.`,
      more: ["The grade ledger", blob(GRADE_FILE)],
      body: matrixFigure(),
    }) +
    section({
      id: "heldout",
      eyebrow: "Not yet a blind test",
      title: "Most held-out notes *were not kept apart*.",
      kicker: `The grade ledger names ${heldOut.notes} notes held out. The project's own record shows ${histories.tuned} were tuned on earlier and ${histories.picked} had their render picked by its grade, so their grades do not rule out overfitting. Best families: ${best.map((f) => `${familyName(f.family).toLowerCase()} ${Math.round(f.rate * 100)}%`).join(", ")}.`,
      body: heldOutFigure(),
    }) +
    section({
      id: "hear",
      eyebrow: "Hear it",
      title: "Computed, *beside the recording*.",
      kicker: `${clips.length === 3 ? "Three" : clips.length} ways to make a sound: ${KINDS_SHOWN.join(", ").replace(/, ([^,]*)$/, " and $1")}. Each pair is one graded note.`,
      more: ["Play the instruments", "#studios"],
      body: hearFigure(),
    })
  );
}
