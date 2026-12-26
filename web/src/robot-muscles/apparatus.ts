import { control, dial, fmt, icon, peakIndex } from "./charts";
import {pulses,reference,type Shape} from "./ride";
import { labs, result, swing } from "./panels";
import { titles, type Run, type Runs } from "./study";

type Station="swing"|"shape"|"dwell";
const setups={
  swing:["Push profile","Prescribe the path","Guide position","Swing angle","2 kg pendulum · 150 mm drop"],
  shape:["Current command","Drive the hand","Left stack","Right stack","Charge per stack · 17.98 cm³ each"],
  dwell:["Charge loss","Track the hold","Donor charge","Worst drift now","2.4 kg load · Horizontal guide"],
} as const;

// Exact double integral of the triangular accelerations in the pendulum fixture.
// Only the rail position is prescribed. The angular probe comes from the solver.
export function rail(t:number, mode:string,spacing=reference.spacing) {
  const cube=(v:number)=>Math.max(v,0)**3;
  let x=0;
  for(const p of pulses({...reference,mode:mode as Shape,spacing})){
    const w=p.width/1000,u=t-p.center/1000;
    x+=1000*p.peak/(6*w)*(cube(u+w)-2*cube(u)+cube(u-w));
  }
  return Math.max(0,Math.min(100,x));
}
const pairCharge=110.38415023719632; // µC, sum of the two initial charges in triangles and spline.
function frame(station:Station,run:Run,line:string,i:number,spacing=reference.spacing) {
  const read=(key:string)=>run.lines[key]![i]!;
  const s=i*run.stepMs/1000;
  if(station==="swing") {
    const x=rail(s,line,spacing), phi=read(line);
    return {station,a:fmt(x,1)+" mm",b:fmt(phi,3)+"°",s,x:194+1.08*x,phi} as const;
  }
  if(station==="shape") {
    const q=read("charge"), v=read("hand")-50;
    return {station,a:fmt(pairCharge-q)+" µC",b:fmt(q)+" µC",s,
      f:q/pairCharge,ratio:v/396,x:248+v*180/396,hand:read("hand"),load:read("load")} as const;
  }
  const d=read("donor");
  return {station,a:fmt(d,3)+" µC",b:fmt(read("drift"),3)+" mm",s,frac:d/run.lines.donor![0]!} as const;
}
const marks=(n:number,f:(i:number)=>string)=>Array.from({length:n},(_,i)=>f(i)).join("");
const defs=`<svg class="parts" width="0" height="0" aria-hidden="true"><defs>
  <linearGradient id="rail-metal" x2="0" y2="1"><stop stop-color="#9db5c0"/><stop offset=".07" stop-color="#edf9ff"/><stop offset=".19" stop-color="#8fabb4"/><stop offset=".48" stop-color="#374a57"/><stop offset=".72" stop-color="#1f2d35"/><stop offset="1" stop-color="#70919f"/></linearGradient>
  <linearGradient id="rail-amber" x2=".36" y2="1"><stop stop-color="#fff0bf"/><stop offset=".22" stop-color="#eeaa68"/><stop offset=".57" stop-color="#82371a"/><stop offset=".76" stop-color="#ec9b52"/><stop offset="1" stop-color="#572b11"/></linearGradient>
  <radialGradient id="rail-bob" fx=".32" fy=".25"><stop stop-color="#596c75"/><stop offset=".44" stop-color="#213140"/><stop offset=".86" stop-color="#0f1923"/><stop offset="1" stop-color="#354759"/></radialGradient>
  <linearGradient id="rail-film" x2="0" y2="1"><stop stop-color="#f4ffff"/><stop offset=".12" stop-color="#68feef"/><stop offset=".48" stop-color="#26bca8"/><stop offset=".87" stop-color="#118179"/><stop offset="1" stop-color="#bdfff6"/></linearGradient>
  <g id="rail-bearing"><circle r="15" fill="url(#rail-amber)" stroke="#462a18" stroke-width="2"/><circle r="10" fill="url(#rail-bob)"/><circle r="6" fill="url(#rail-metal)"/><path d="M-3 0h6" stroke="#040b10" stroke-width="2"/></g>
</defs></svg>`;
const slide=(x:number,y:number)=>`translate(${x} ${y})`;
const slider=`<rect x="-43" y="-24" width="86" height="48" rx="9" fill="url(#rail-metal)" stroke="#14222c" stroke-width="2"/>
  <rect x="-31" y="-21" width="62" height="42" rx="6" fill="url(#rail-bob)" stroke="#8ba0a6"/>
  <path d="M-38-18v36M38-18v36" stroke="#52e8d6" stroke-width="3"/><use href="#rail-bearing"/>`;
function model(station:Station,f:ReturnType<typeof frame>) {
  if(f.station==="swing") return `<path d="M194 38V19h108v19m0-12H194" class="tick"/>
    <text x="248" y="17">100 mm</text>
    <rect x="42" y="57" width="412" height="20" rx="5" fill="url(#rail-metal)"/>
    ${[35,441].map(x=>`<rect x="${x}" y="43" width="20" height="48" rx="5" fill="url(#rail-bob)" stroke="#5b7c88"/><circle cx="${x+10}" cy="67" r="5" fill="url(#rail-metal)"/>`).join("")}
    <path data-rule d="M83 67v162m-7 0h15m-15-162h15" class="tick"/>
    <text x="83" y="5" data-length transform="translate(0 148) rotate(-90 83 0)" class="knock">150 mm</text>
    <g data-before opacity="0" stroke="#ffbc71" stroke-dasharray="5 4" stroke-width="2.7" fill="none">
      <path d="M0 0v162"/><circle r="35" cy="162" fill="#ffac5019"/>
    </g>
    <g data-slide transform="${slide(f.x,67)}">
      <g data-arc transform="scale(.84375)">
        <path d="M-64 181 Q0 203 64 181 M0 34V232" class="tick" stroke-dasharray="4 5"/>
        <path d="M-23.5 190.56 Q0 193.44 23.5 190.56" stroke="#67eed9" stroke-width="4" fill="none"/>
      </g>
      <g data-bob transform="rotate(${f.phi})">
        <g data-cord transform="scale(1 .84375)">
        <path d="M0 0v192" stroke="#163444" stroke-width="8"/><path d="M0 0v192" stroke="#77929a" stroke-width="4"/><path d="M-1 0v192" stroke="#e8fbff"/>
        </g>
        <g data-payload transform="translate(0 -30)">
        <rect x="-11" y="141" width="22" height="24" rx="5" fill="url(#rail-amber)"/>
        <circle cy="192" r="35" fill="url(#rail-bob)" stroke="url(#rail-amber)" stroke-width="5"/>
        <circle cy="192" r="28" fill="none" stroke="#a7d1ed" stroke-opacity=".25"/>
        <text x="0" y="198" class="bob-label">2 kg</text>
        </g>
      </g>
      ${slider}
    </g>`;
  if(f.station==="shape") return `<text x="99" y="38" class="film-label">Left muscle</text><text x="397" y="38" class="film-label">Right muscle</text>
    <path d="M99 52v21m298-21v21M248 27V202" class="tick" stroke-dasharray="4 4"/>
    <rect x="30" y="114" width="436" height="20" rx="4" fill="url(#rail-metal)"/>
    ${[1,-1].map(sign=>`<g transform="translate(${248-sign*218} 124) scale(${sign} 1)">
      <rect x="-9" y="-55" width="18" height="110" rx="4" fill="url(#rail-metal)"/>
      <g data-film transform="scale(${1+sign*f.ratio} 1)">
        <rect x="8" y="-36" width="174" height="72" fill="#101e23" rx="6" stroke="#97d1d6" stroke-opacity=".3"/>
        <path d="${marks(22,j=>`M${12+j*8} -36v72`)}" stroke="url(#rail-film)" stroke-width="6" opacity="${.22+.78*(sign===1?1-f.f:f.f)}"/>
        <path d="M10-40h170M10 40h170" stroke="#d48b44" stroke-width="2"/>
      </g></g>`).join("")}
    <g data-slide transform="${slide(f.x,124)}">${slider}</g>
    <path d="M72 240H424" class="tick"/>
    ${marks(21,i=>`<path d="M${72+i*17.6} 236v${i%5?8:14}" class="tick"/>`)}
    <text x="72" y="275">0</text><text x="248" y="275">50</text><text x="424" y="275">100 mm</text>
    <g data-hand transform="${slide(72+3.52*f.hand,240)}"><path d="M0 0l-8-15H8Z" fill="#6ee8d4"/><text x="0" y="-24" fill="#6ee8d4">Hand</text></g>
    <path data-load transform="${slide(72+3.52*f.load,240)}" d="M0 2l-7 12H7Z" fill="#ffc07c"/>
    <text x="248" y="302" class="load-label">▲ Payload</text>`;
  return `<g transform="translate(248 154)">
    <circle r="140" fill="#0c1c26" stroke="#5d7f943b" stroke-width="2"/>
    <circle r="130" fill="none" stroke="#36618e66" stroke-width="6"/>
    <circle data-clock r="130" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${1-f.s/60}" transform="rotate(-90)" fill="none" stroke="#80c1ff" stroke-width="6" stroke-linecap="round"/>
    <circle r="108" fill="#06111b" stroke="#8298b236"/>
    <path d="${marks(60,j=>{const c=Math.cos(j*Math.PI/30),s=Math.sin(j*Math.PI/30),r=j%5?117:110;return `M${r*c} ${r*s}L${123*c} ${123*s}`})}" stroke="#b6d3e9" stroke-width="1.5"/>
    <text x="0" y="-52" class="clock-heading">HOLD TIME</text><text x="0" y="2" class="clock-time" data-time>${fmt(f.s,1)} s</text>
    <rect x="-65" y="24" width="130" height="12" rx="2" fill="#2c4150"/>
    <rect data-reserve x="-65" y="24" width="${130*f.frac}" height="12" fill="#6ee8d4" rx="2"/>
    <path d="${marks(9,j=>`M${13*j-52} 23v15`)}" stroke="#06111b" stroke-width="2"/>
    <text x="0" y="62">Donor reserve</text>
    <circle data-clock-hand cy="-130" r="7" transform="rotate(${6*f.s})" fill="white" stroke="#74c7ff" stroke-width="3"/>
  </g>`;
}

const rideControls=`<div class="ride-settings">
    ${dial("hang","Pivot to load",150,80,180,1," mm")}
    ${dial("timing","Pulse spacing",388,200,450,1," ms")}
    <div><button class="btn go sm" type="button" data-match>Match the swing ${icon("go")}</button>
      <button type="button" data-ride-reset>Reset ${icon("reset")}</button></div>
    <span data-match-hint>Half period · 388.47 ms</span>
  </div>`;

export function setDrop(root:HTMLElement,mm:number,showShort:boolean){
  const px=mm*1.08, el=(id:string)=>root.querySelector(`[data-${id}]`)!;
  el("rule").setAttribute("d",`M83 67v${px}m-7 0h15m-15-${px}h15`);
  el("length").setAttribute("transform",`translate(0 ${67+px/2}) rotate(-90 83 0)`);
  el("length").textContent=mm+" mm";
  el("arc").setAttribute("transform",`scale(${px/192})`);
  el("cord").setAttribute("transform",`scale(1 ${px/192})`);
  el("payload").setAttribute("transform",slide(0,px-192));
  el("before").setAttribute("opacity",showShort?".86":"0");
  el("before").querySelector("circle")!.setAttribute("cy",String(px));
  el("before").querySelector("path")!.setAttribute("d","M0 0v"+px);
  root.querySelector(".instrument-view>p")!.textContent=`2 kg · ${mm} mm drop${showShort?" · Amber outline shows the short push":""}`;
}
export function apparatus(runs:Runs,k:Station){
  const [label,name,a,b,info]=setups[k];
  const id=k==="swing"?"short":labs[k][0]!,line=k==="swing"?id:k==="shape"?"voltage":"drift";
  const run=runs[k==="swing"?k:id]!, f=frame(k,run,line,peakIndex(run.lines[line]!));
  const buttons=k==="swing"?control("motion",label,["short","wide","zv","zvd"],id,
    {short:"Short",wide:"Wide",zv:"Two parts",zvd:"Three parts"}):control(k,label,labs[k],id,titles);
  return `${k==="swing"?defs:""}<figure class="apparatus bench" id="${k}" data-station="${k}" ${k==="swing"?"":`data-bench="${k}"`}>
    <figcaption><strong>${name}</strong><span class="source">Native replay</span></figcaption>
    <div class="instrument-view"><div class="meters">
      <span>${a}<b data-a>${f.a}</b></span>
      <button class="play" type="button" data-animate aria-label="Replay ${label.toLowerCase()}">${icon("play")}</button>
      <span>${b}<b data-b>${f.b}</b></span>
    </div><svg viewBox="0 0 496 310" aria-hidden="true">${model(k,f)}</svg>
    <p>${info}</p>${k==="swing"?rideControls:""}</div>
    <div class="readout">${buttons}<div ${k==="swing"?'id="pendulum"':"data-results"}>${k==="swing"?swing(runs,id):result(runs,k,id)}</div></div>
  </figure>`;
}

// Move a few SVG elements at the chart's current sample, never re-integrate a scene to animate it.
export function position(root:HTMLElement,run:Run,line:string,i:number) {
  const f=frame(root.dataset.station as Station,run,line,i,Number(root.dataset.spacing??reference.spacing));
  const node=(key:string)=>root.querySelector(`[data-${key}]`)!;
  const move=(key:string,x:number,y:number)=>node(key).setAttribute("transform",slide(x,y));
  node("a").textContent=f.a;
  node("b").textContent=f.b;
  if(f.station==="swing") {
    move("slide",f.x,67);
    node("bob").setAttribute("transform",`rotate(${f.phi})`);
    if(run.lines.previous){
      node("before").setAttribute("transform",`${slide(194+1.08*rail(f.s,"short"),67)} rotate(${run.lines.previous[i]})`);
    }
    const cursor=root.querySelector<HTMLElement>("[data-push-time]");
    if(cursor)cursor.style.left=100*f.s/3+"%";
  } else if(f.station==="shape"){
    move("slide",f.x,124);
    root.querySelectorAll("[data-film]").forEach((film,j)=>{
      film.setAttribute("transform",`scale(${1+(j?-1:1)*f.ratio} 1)`);
      film.querySelector("path")!.setAttribute("opacity",String(.22+.78*(j?f.f:1-f.f)));
    });
    move("hand",72+3.52*f.hand,240);
    move("load",72+3.52*f.load,240);
  } else {
    node("clock").setAttribute("stroke-dashoffset",String(1-f.s/60));
    node("clock-hand").setAttribute("transform",`rotate(${6*f.s})`);
    node("reserve").setAttribute("width",String(130*f.frac));
    node("time").textContent=fmt(f.s,1)+" s";
  }
}
