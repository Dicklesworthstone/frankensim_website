import { contact, experimentsPassed, fins, LEVEL_C_FILE, LEVEL_NAMES, levelC, maturity, panel } from "../data";
import { blob, escape } from "../layout";
import { chapterClose, chapterOpen, embed, figure, grouped, pct, section, type Chapter } from "../parts";
import { graded, renderInstruments } from "./instruments";

const env = fins.acceptance_envelope;
if (!fins.points.every((p) => p.err <= p.envelope)) throw Error("A fin point lies outside its envelope: the Validated chapter's copy says every point is inside");
// The chapter's thesis and the experiments' title say every comparison passes, inside its envelope.
if (experimentsPassed !== levelC.length) throw Error(`${experimentsPassed} of ${levelC.length} published comparisons pass: the Validated chapter says all of them do`);
const fitted = maturity.validated.fitted;
const level = maturity.caps.find((c) => c.id === maturity.validated.id)?.level ?? "";

/** The three comparisons, each as error against the envelope it had to land in. */
const COMPARISONS = [
  {
    id: fins.dataset_id,
    name: "Finned heat sink",
    who: "Pires-Fonseca & Carrasco-Altemani, 2024",
    what: `Average Nusselt number of laminar air over aluminium fins, ${fins.points.length} flow rates`,
    err: env.observed_max_rel,
    lo: env.min_allowed_rel,
    hi: env.max_allowed_rel,
    verdict: fins.verdict,
  },
  {
    id: contact.dataset_id,
    name: "Contact in vacuum",
    who: "Atkins, NASA TM X-56300, 1964",
    what: `Heat crossing two Al 6061-T6 blocks pressed at ${grouped(Math.round(contact.pressureKPa))} kPa, ${contact.run.replace("run-", "run ")}`,
    err: contact.acceptance_envelope.observed_max_rel,
    lo: contact.acceptance_envelope.min_allowed_rel,
    hi: contact.acceptance_envelope.max_allowed_rel,
    verdict: contact.verdict,
  },
  {
    id: panel.dataset_id,
    name: "Stiffened panel",
    who: "Olson & Hazell, 1977",
    what: `First ${panel.modes.length} vibration modes of a clamped aluminium plate with a rib`,
    err: panel.acceptance_envelope.observed_max_rel,
    lo: panel.acceptance_envelope.min_allowed_rel,
    hi: panel.acceptance_envelope.max_allowed_rel,
    verdict: panel.verdict,
  },
];
const SCALE = 0.16;
const bar = (c: (typeof COMPARISONS)[number]) =>
  `<div class="eb" role="img" aria-label="error ${pct(c.err, 2)} against an envelope of ${c.lo === c.hi ? pct(c.hi, 1) : `${pct(c.lo, 1)} to ${pct(c.hi, 1)}`}"><span class="eb-env" style="--lo:${((c.lo / SCALE) * 100).toFixed(2)}%;--hi:${((c.hi / SCALE) * 100).toFixed(2)}%"></span><span class="eb-err" style="--w:${((c.err / SCALE) * 100).toFixed(2)}%"></span></div>`;

const barsArt = () =>
  `<div class="op-vis"><p class="op-head"><span>Worst error against each envelope</span><span class="op-src">${LEVEL_C_FILE.split("/").pop()}</span></p><div class="op-art bars-art"><ul>${COMPARISONS.map(
    (c) => `<li><span class="ba-name">${escape(c.name)}</span>${bar(c)}<b>${pct(c.err, 2)}</b></li>`,
  ).join("")}</ul><p class="ba-axis"><span>0%</span><span>${pct(SCALE / 2, 0)}</span><span>${pct(SCALE, 0)}</span></p></div><p class="op-cap"><span class="op-k" style="--k:var(--chapter)"><b>error</b></span><span class="op-k" style="--k:rgb(255 255 255 / .22)"><b>envelope</b> the experiment allows</span></p></div>`;

export const validated: Chapter = {
  id: "validated",
  number: "06",
  label: "Checked against reality",
  short: "Validated",
  colour: "#fbbf24",
  title: "Checked against *the real world*.",
  thesis: `Heat in air and metal, computed together, predicts a published fin experiment within ${pct(env.observed_max_rel, 2)} with ${fitted === 0 ? "zero" : fitted} fitted parameters, and all ${levelC.length} published comparisons pass. Instruments graded against real recordings score as well on notes they never saw.`,
  sections: [
    ["fins", "Worst error", pct(env.observed_max_rel, 2), `against a ${pct(env.min_allowed_rel, 1)}–${pct(env.max_allowed_rel, 1)} measurement envelope, ${fitted} fitted`],
    ["experiments", "Published experiments", `${experimentsPassed} of ${levelC.length}`, "comparisons pass, each with its receipt"],
    ["instruments", "Graded notes", `${graded.notes}`, `in ${graded.families} instrument families; held out ${pct(graded.heldOut.rate, 1)} inside, tuned ${pct(graded.tuned.rate, 1)}`],
  ],
  art: barsArt(),
};

/* ---------- The fin chart ---------- */
const W = 720;
const H = 380;
const X0 = 64;
const X1 = W - 24;
const Y0 = H - 46;
const Y1 = 24;
const reLo = 700;
const reHi = 2100;
const nuLo = 3;
const nuHi = 7.5;
const xr = (re: number) => X0 + ((re - reLo) / (reHi - reLo)) * (X1 - X0);
const yn = (nu: number) => Y0 - ((nu - nuLo) / (nuHi - nuLo)) * (Y0 - Y1);
const f2 = (x: number) => x.toFixed(1);

const readout = (i: number) => {
  const p = fins.points[i]!;
  return { re: grouped(p.re), measured: p.measured.toFixed(2), computed: p.computed.toFixed(2), err: pct(p.err, 2), env: pct(p.envelope, 1), used: pct(p.err / p.envelope, 0) };
};
const finsFigure = () => {
  const worst = fins.points.reduce((w, p, i) => (p.err > fins.points[w]!.err ? i : w), 0);
  const grid =
    [3, 4, 5, 6, 7].map((nu) => `<g transform="translate(0 ${f2(yn(nu))})"><line x1="${X0}" x2="${X1}"/><text x="${X0 - 12}" y="4">${nu}</text></g>`).join("") +
    [800, 1200, 1600, 2000].map((re) => `<g transform="translate(${f2(xr(re))} 0)"><line y1="${Y1}" y2="${Y0}"/><text y="${Y0 + 22}">${grouped(re)}</text></g>`).join("");
  const line = `M${fins.points.map((p) => `${f2(xr(p.re))} ${f2(yn(p.computed))}`).join("L")}`;
  const pts = fins.points
    .map((p, i) => {
      const x = xr(p.re);
      const top = yn(p.measured * (1 + p.envelope));
      const bot = yn(p.measured * (1 - p.envelope));
      const r = readout(i);
      return `<g class="fins-pt${i === worst ? " on" : ""}" tabindex="0" role="button" aria-pressed="${i === worst}" data-i="${i}" aria-label="${pct(p.err, 1)} error at Re ${r.re}: measured ${r.measured}, computed ${r.computed}, inside a ${r.env} envelope"><rect class="env" x="${f2(x - 11)}" y="${f2(top)}" width="22" height="${f2(bot - top)}" rx="5"/><line class="meas" x1="${f2(x - 15)}" x2="${f2(x + 15)}" y1="${f2(yn(p.measured))}" y2="${f2(yn(p.measured))}"/><circle class="comp" cx="${f2(x)}" cy="${f2(yn(p.computed))}" r="7"/><text class="pe" x="${f2(x + 16)}" y="${f2(yn(p.computed) - 10)}">${pct(p.err, 1)}</text><rect class="hit" x="${f2(x - 40)}" y="${Y1}" width="80" height="${Y0 - Y1}"/></g>`;
    })
    .join("");
  const r = readout(worst);
  const ladder = fins.ladder
    .map((l) => `<tr><td>${grouped(l.cells)}</td><td><code>${escape(l.resolution)}</code></td><td>${pct(l.max_rel_err, 2)}</td><td>${l.wall_s.toFixed(1)} s</td></tr>`)
    .join("");
  return figure({
    name: "fins",
    live: true,
    result: `Worst error *${pct(env.observed_max_rel, 2)}*, inside the experiment's *${pct(env.min_allowed_rel, 1)}–${pct(env.max_allowed_rel, 1)}* envelope at every flow rate`,
    hint: "Pick a flow rate to read its numbers.",
    kind: "data",
    source: ["levelc", "maturity"],
    caption: "Bars: measurement plus its uncertainty. Dots: FrankenSim's prediction.",
    chips: [`${fins.points.length} flow rates`, `${fins.ladder.length}-rung mesh ladder`, `grid drift ${pct(fins.grid_convergence_rel, 3)}`, `${fitted} fitted parameters`],
    how: `The receipt for ${"`"}${fins.dataset_id}${"`"} in ${"`"}${LEVEL_C_FILE}${"`"}, written by ${"`"}${fins.lane_script}${"`"}. Envelope: ${fins.acceptance_envelope.basis}. The model is one periodic aluminium fin channel with an isothermal base, its laminar air flow computed once and then carrying the heat (one way, no buoyancy); leaving out the experiment's two bypass walls and the base's resistance gives a measured modelling bias of +${fins.bias[0]}% to +${fins.bias[1]}%, which the errors above include. The receipt raised ${"`"}${maturity.validated.id}${"`"} to ${LEVEL_NAMES[level] ?? level} (${level}) on ${maturity.validated.date}, the first capability at that level in ${"`"}capability-maturity.json${"`"}.`,
    body: `<div class="fins"><div class="fins-plot"><svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Average Nusselt number against Reynolds number: measured with its envelope, and computed"><g class="grid">${grid}</g><text class="ax" x="${X1}" y="${H - 4}">Reynolds number</text><text class="ax" x="${X0 - 10}" y="${Y1 - 8}" text-anchor="start">Nu</text><path class="cl" d="${line}"/>${pts}</svg></div>
<div class="fins-side"><div class="ro" data-ro><p class="micro">At Re <b data-k="re">${r.re}</b></p><dl><div><dt>Measured</dt><dd data-k="measured">${r.measured}</dd></div><div><dt>Computed</dt><dd data-k="computed" class="c">${r.computed}</dd></div><div><dt>Error</dt><dd data-k="err">${r.err}</dd></div><div><dt>Envelope</dt><dd data-k="env">${r.env}</dd></div></dl><p class="ro-use"><span class="ro-bar"><i data-k-w style="--w:${r.used}"></i></span><span><b data-k="used">${r.used}</b> of the envelope used</span></p></div>
<table class="ladder"><caption class="micro">Mesh ladder</caption><thead><tr><th>Cells</th><th>Grid</th><th>Worst</th><th>Time</th></tr></thead><tbody>${ladder}</tbody></table>
<p class="lvl"><span class="lvl-chip">${LEVEL_NAMES[level] ?? level}</span>the first capability at this level, since ${maturity.validated.date}</p></div></div>${embed("fins", fins.points.map((_, i) => readout(i)))}`,
  });
};

/* ---------- The three comparisons ---------- */
const panelChart = () => {
  const w = 300;
  const h = 120;
  const max = Math.max(...panel.modes.map((m) => Math.max(m.computed, m.measured)));
  const bw = w / panel.modes.length;
  return `<svg class="modes" viewBox="0 0 ${w} ${h}" role="img" aria-label="${panel.modes.map((m) => `mode ${m.mode}: measured ${m.measured} Hz, computed ${m.computed} Hz`).join("; ")}">${panel.modes
    .map((m, i) => {
      const x = i * bw + bw / 2;
      const hm = (m.measured / max) * (h - 26);
      const hc = (m.computed / max) * (h - 26);
      return `<g><rect class="mm" x="${f2(x - 13)}" y="${f2(h - 16 - hm)}" width="12" height="${f2(hm)}" rx="2"/><rect class="mc2" x="${f2(x + 1)}" y="${f2(h - 16 - hc)}" width="12" height="${f2(hc)}" rx="2"/><text x="${f2(x)}" y="${h - 3}">${m.mode}</text></g>`;
    })
    .join("")}</svg>`;
};
const experimentsFigure = () => {
  const biot = /Bi = ([\d.]+)/.exec(contact.regime)?.[1];
  const cards = COMPARISONS.map((c) => {
    const extra =
      c.id === panel.dataset_id
        ? `${panelChart()}<p class="ex-k"><span class="k-m">measured</span><span class="k-c">computed</span> Hz by mode</p>`
        : c.id === fins.dataset_id
          ? `<ul class="ex-pts">${fins.points
              .map((p) => `<li><span>Re ${grouped(p.re)}</span>${bar({ ...c, err: p.err, lo: p.envelope, hi: p.envelope })}<b>${pct(p.err, 1)}</b></li>`)
              .join("")}</ul><p class="ex-k">each flow rate against its own envelope</p>`
          : `<dl class="ex-dl"><div><dt>Contact pressure</dt><dd>${grouped(Math.round(contact.pressureKPa))} kPa</dd></div>${biot ? `<div><dt>Biot number</dt><dd>${biot}</dd></div>` : ""}<div><dt>Mesh check</dt><dd>${pct(contact.grid_convergence_rel, 2)}</dd></div><div><dt>Setting</dt><dd>vacuum, dry</dd></div></dl>`;
    return `<li class="ex"><div class="ex-top"><p class="ex-who">${escape(c.who)}</p><span class="ex-v v-${c.verdict}">${c.verdict === "pass" ? "Pass" : escape(c.verdict)}</span></div><h4 class="ex-name">${escape(c.name)}</h4><p class="ex-what">${escape(c.what)}</p>${bar(c)}<p class="eb-l"><span>error <b>${pct(c.err, 2)}</b></span><span>envelope <b>${c.lo === c.hi ? pct(c.hi, 1) : `${pct(c.lo, 1)}–${pct(c.hi, 1)}`}</b></span></p>${extra}</li>`;
  }).join("");
  return figure({
    name: "experiments",
    result: `*${experimentsPassed} of ${levelC.length}* comparisons with published experiments pass, each inside its own envelope`,
    hint: "The bright bar is the error; the band is what the experiment allows.",
    kind: "data",
    source: ["levelc"],
    caption: "Heat flow, contact resistance and vibration, each with a receipt.",
    chips: ["one receipt per experiment", "mesh ladder per case", "measured modelling bias stated"],
    how: `Each card is one line of ${"`"}${LEVEL_C_FILE}${"`"}: the dataset, the metric, the points compared, the acceptance envelope with its basis, the grid-convergence check and the verdict. The contact case is read from the Atkins 1964 data card (Table II, runs 23–28) and checked on run 28; the panel's frequencies are Olson and Hazell's, verified against two later sources. Each receipt also names the modelling bias it measured.`,
    body: `<ul class="exs">${cards}</ul>`,
  });
};

export function renderValidated() {
  return (
    chapterOpen(validated) +
    section({
      id: "fins",
      eyebrow: "A published experiment",
      title: "Computed, *then checked*.",
      kicker: `Laminar air through aluminium fins at ${fins.points.length} flow rates, Re ${grouped(fins.points[0]!.re)} to ${grouped(fins.points[fins.points.length - 1]!.re)}, computed in 3-D from the fin's geometry and material data alone.`,
      more: ["The receipt", blob(LEVEL_C_FILE)],
      body: finsFigure(),
    }) +
    section({
      id: "experiments",
      eyebrow: "Three experiments",
      title: "Heat, contact, vibration: *all inside the envelope*.",
      kicker: "Each comparison names its dataset, its envelope and its verdict, and lives in the repository as a receipt.",
      body: experimentsFigure(),
    }) +
    renderInstruments() +
    chapterClose
  );
}
