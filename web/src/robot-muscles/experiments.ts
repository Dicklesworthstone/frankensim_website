// The three proposed bench tests. The two reactions below come from the
// same 100 mm support span and 45 mm offset as the load transfer study.
import {g} from "./study";
const repeat=(n:number,f:(i:number)=>string)=>Array.from({length:n},(_,i)=>f(i)).join("");
const metal="url(#test-chrome)",face="url(#test-blue)";
const defs=`<defs>
 <linearGradient id="test-chrome" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#deeff5"/><stop offset=".22" stop-color="#8ba8b8"/><stop offset=".58" stop-color="#405866"/><stop offset=".88" stop-color="#192733"/><stop offset="1" stop-color="#6a8895"/></linearGradient>
 <linearGradient id="test-blue"><stop stop-color="#2a4452"/><stop offset=".4" stop-color="#daf0f7"/><stop offset=".62" stop-color="#7898a4"/><stop offset="1" stop-color="#182a36"/></linearGradient>
 <linearGradient id="test-copper"><stop stop-color="#4e2f1e"/><stop offset=".36" stop-color="#ffe4b7"/><stop offset=".57" stop-color="#cf8658"/><stop offset=".94" stop-color="#552d1a"/></linearGradient>
 <pattern id="test-mesh" patternUnits="userSpaceOnUse" width="3" height="3"><rect width="3" height="3" fill="#142730"/><circle cx="1" cy="1" r=".9" fill="#b4cbd1"/></pattern>
</defs>`;
const frame=(label:string,shape:string)=>`<svg class="bench-plate" viewBox="0 0 336 146" role="img" aria-label="${label}" fill="none" stroke-linecap="round" stroke-linejoin="round">
 <g stroke="currentColor" opacity=".24"><path d="M2 9h14M9 2v14m311-7h14m-7-7v14M2 137h14m-7-7v14m311-7h14m-7-7v14"/>
 ${repeat(5,i=>`<path stroke-dasharray="1 6" d="M${56*i+56} 12v122"/>`)}</g>
 ${shape}</svg>`;

const touch=frame("A fingertip above a spring. Two sensors track the moving surfaces across the initial gap.",defs+`
  <rect x="154" width="28" height="30" rx="3" fill="${face}"/>
  <path d="M155 4h26M155 8h26" stroke="#203b44" stroke-width="2"/>
  <rect x="141" y="19" width="54" height="32" rx="6" fill="#093d48" stroke="#79eded"/>
  ${repeat(8,i=>`<path d="M145 ${22+i*3.6}h46" stroke="currentColor" opacity="${.3+i*.09}"/>`)}
  <ellipse rx="35" ry="10" cx="168" cy="54" fill="#20343d" stroke="#88a2b3"/>
  <rect x="132" y="45" width="72" height="11" rx="3" fill="${metal}"/>
  <path d="M138 71h60v8h-60z" fill="${metal}"/><path d="M140 71h56" stroke="currentColor"/>
  <path d="M168 79v6l15 2-30 6 30 6-30 6 30 6-15 3v10" stroke="#536b76" stroke-width="4"/>
  <path d="M168 79v6l15 2-30 6 30 6-30 6 30 6-15 3v10" stroke="#c1dfde" stroke-width="1.3"/>
  <rect x="111" y="121" width="114" height="9" rx="3" fill="${metal}"/>
  <g stroke="currentColor"><path d="M52 47h37l18 17h61M52 88h37l18-17h61M223 41v37m-4-4 4 4 4-4"/>
  <circle cx="168" cy="64" r="2" fill="currentColor"/><circle cx="168" cy="71" r="2" fill="currentColor"/></g>
  <text x="51" y="39">9 g</text><text x="51" y="104">1 g</text><text x="235" y="64">0.10 mm</text>`);

const weight=2*g,share=45/100;
const reactions=[weight*(.5-share),weight*(.5+share)];
const support=frame(`2 kg on supports 100 mm apart with a 45 mm offset. Reactions of ${reactions.map(f=>f.toFixed(3)+" N").join(" and ")}.`,`
  <rect x="34" y="57" width="268" height="21" rx="10" fill="${metal}"/>
  <rect x="120" y="55" width="96" height="25" rx="8" fill="#142530" stroke="#455963"/>
  ${repeat(20,i=>`<path d="M${127+4.25*i} 58v19" stroke="#506272" stroke-width="1.7"/>`)}
  <path d="M49 61h67m105 0h66" stroke="#fff" opacity=".55"/>
  <path d="M240 12v36m-6-6 6 6 6-6" stroke="currentColor" stroke-width="2.5"/>
  <text x="201" y="25">2 kg</text>
  <path d="M88 39v10m0-5h160m0-5v10M168 10v24" stroke="#adc2cc" opacity=".7" stroke-dasharray="3 3"/>
  <text x="159" y="39" text-anchor="middle">100 mm</text>
  ${reactions.map((f,i)=>`<g transform="translate(${88+160*i} 78)">
    <path d="M-7 0h14l13 13h-40z" fill="url(#test-copper)"/>
    <rect x="-27" y="12" width="54" height="10" rx="2" fill="${metal}"/>
    <rect x="-27" y="24" width="54" height="5" rx="2.5" fill="#3c4e5c"/>
    <rect x="-27" y="24" width="${54*f/weight}" height="5" rx="2" fill="currentColor"/>
    <text x="0" y="48" text-anchor="middle">${f.toFixed(3)} N</text></g>`).join("")}`);

const listen=frame("Measure a muted joint at a fixed microphone position.",`
  <g transform="translate(58 62) rotate(-22)">
    <rect x="0" y="-17" width="62" height="34" rx="13" fill="${metal}"/>
    <path d="M14 5H78M0 18h80" stroke="#ecab6d" stroke-width="2"/>
    <circle r="29" fill="#0c1923" stroke="${face}" stroke-width="5"/>
    <circle r="23" stroke="#b57b4e" stroke-width="3"/>
    <circle r="16" stroke="#a6bdc6" stroke-dasharray="1 5" stroke-width="2.5"/>
    <circle r="11" fill="${face}"/><circle r="7" fill="#122731"/>
    <path d="M36-16v32m6-32v32m6-30v28" stroke="#05242c"/>
  </g>
  <g stroke="currentColor" stroke-width="2">${repeat(4,i=>`<path opacity="${1-i*.22}" d="M${133+11*i} ${41-i*6}q${12+5*i} ${17+i*6} 0 ${34+12*i}"/>`)}</g>
  <rect x="209" y="39" width="91" height="38" rx="8" fill="${metal}"/>
  <rect x="185" y="36" width="44" height="44" rx="17" fill="url(#test-mesh)" stroke="#779ca0"/>
  <rect x="220" y="36" width="9" height="44" rx="3" fill="${metal}"/>
  <path d="M240 41v34m4-34v34" stroke="#29323e" stroke-width="2"/>
  <path d="M300 58c29 0 1 49 23 49" stroke="#7894a3" stroke-width="4"/>
  <path d="M212 85v8h65V77m-16 16v33" stroke="#677f8c" stroke-width="4"/>
  <rect x="228" y="125" width="66" height="7" rx="3" fill="${metal}"/>
  <path d="M58 103v13m0-7h148m0-6v13" stroke="currentColor" opacity=".75"/>
  <text x="132" y="128" text-anchor="middle">Fixed distance</text>`);

export const plates={touch,support,listen};
