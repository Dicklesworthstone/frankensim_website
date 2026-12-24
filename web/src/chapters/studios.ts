import { poster } from "../assets";
import { pageGrades } from "../data";
import { escape } from "../layout";
import { icon, section } from "../parts";
import { STUDIOS, type Studio } from "../studios";
import { spell } from "./physics";

// The first picture spans the page below 1100 px; above, the first two and the last two each take half of it (styles/studios.css).
const SIZES = ["(min-width: 1100px) 46vw, 92vw", "46vw", "(min-width: 1100px) 30vw, 46vw"];

const card = (s: Studio, i: number) => {
  const { sm, lg, alt } = poster(s.id);
  if (!alt) throw Error(`The picture of ${s.id} carries no alt text: run \`bun run posters ${s.id}\``);
  const play = `<a class="studio-play" href="${s.play ?? `/${s.id}/`}" aria-label="Play it yourself: ${escape(s.name)}">${icon("play")}Play it yourself</a>`;
  const g = pageGrades.get(s.id);
  const grade = g
    ? `<a class="studio-grade" href="/docs/instrument-grades/#${s.id}" aria-label="${escape(s.name)}: ${g.inside} of ${g.judged} sound measures within the spread of real recordings">${g.inside} of ${g.judged} measures match real recordings</a>`
    : `<a class="studio-grade" href="/docs/instrument-grades/#not-graded" aria-label="${escape(s.name)}: not graded against real recordings yet">Not graded yet</a>`;
  const sizes = SIZES[i >= STUDIOS.length - 2 ? 1 : Math.min(i, 2)];
  return `<li class="studio" style="--mc:${s.accent}"><div class="studio-pic"><img src="${sm.url}" srcset="${sm.url} ${sm.width}w, ${lg.url} ${lg.width}w" sizes="${sizes}" width="${sm.width}" height="${sm.height}" alt="${escape(alt)}" loading="lazy" decoding="async"></div>
<div class="studio-body"><h4 class="studio-name"><a href="/${s.id}/">${escape(s.name)}</a></h4><p class="studio-piece">${escape(s.piece)}</p><p class="studio-line">${escape(s.line)}</p>${grade}${play}</div></li>`;
};

/** Chapter 08's second section: the instruments, each on a site of its own. */
export const renderStudios = () =>
  section({
    id: "studios",
    eyebrow: "The instruments",
    title: `${spell(STUDIOS.length)} instruments, *played by physics*.`,
    // FrankenSim's rule for demos: say where the behaviour comes from.
    kicker: "FrankenSim computes performances from the physics of strings, reeds, air and wood. The guitar runs in your browser from instrument states saved once a second. Play the instruments yourself with touch, a keyboard or MIDI.",
    body: `<ul class="studios">${STUDIOS.map(card).join("")}</ul>`,
  });
