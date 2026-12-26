import { metric, reveal, type Runs, titles } from "./study";

// Parameterized links select a chart or record with no matching DOM id.
// WebKit may restore the old scroll offset after the module handles a
// reload. A different open chapter can put that offset far from the link.
export function openStudyLink(target:HTMLElement,block:ScrollLogicalPosition="start"){
  const hash=location.hash;
  const move=()=>target.scrollIntoView({block,behavior:"instant"});
  move();
  if(document.readyState==="complete")return;
  const initial=new AbortController();
  for(const intent of ["pointerdown","keydown","wheel"])
    window.addEventListener(intent,()=>initial.abort(),{passive:true,signal:initial.signal});
  window.addEventListener("load",()=>requestAnimationFrame(()=>{
    if(initial.signal.aborted)return;
    initial.abort();
    if(location.hash!==hash)return;
    const top=target.getBoundingClientRect().top;
    if(top<48||top>innerHeight*.6)move();
  }),{once:true});
}

export const fmt = (n: number, p = 2) => n.toFixed(p).replace(/^-(?=0(?:\.0+)?$)/, "").replace("-", "−");
// Avoid a rounded “1.500 mm” on the wrong side of the pass threshold.
export const fingerPeak=(mm:number)=>mm!==1.5&&fmt(mm,3)==="1.500"?(mm<1.5?"<":">")+"1.500":fmt(mm,3);
export function margin(mm:number,target:string) {
  const delta=mm-1.5;
  if(delta===0)return "On target";
  const amount=Math.abs(delta)<.0005?"Less than 0.001":fmt(Math.abs(delta),3);
  return `${amount} mm ${delta<0?"below":"above"} ${target}`;
}
export const icon = (name: "down"|"up"|"out"|"go"|"menu"|"download"|"play"|"pause"|"reset") => {
  const d = {down:"M12 4v16m-7-7 7 7 7-7", up:"M12 20V4m-7 7 7-7 7 7",out:"M5 19 19 5M6 5h13v13",go:"M4 12h16m-7-7 7 7-7 7",
    menu:"M3 6h18M3 12h18M3 18h18",download:"M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
    play:"M6 4v16l13-8z",pause:"M8 5v14m8-14v14",reset:"M4 3v6h6M4 9a8.5 8.5 0 1 1-.5 5"}[name];
  return `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
};
export const control = (id:string, label:string, options:string[], active:string, labels=titles) =>
  `<div class="options" data-select="${id}" role="group" aria-label="${label}">${options.map(k =>
    `<button type="button" data-option="${k}" aria-pressed="${k===active}">${labels[k]}</button>`).join("")}</div>`;
export const dial = (id:string,label:string,value:number,min:number,max:number,step:number,unit:string,decimals=0) =>
  `<label class="dial" for="${id}"><span>${label}</span><output for="${id}">${value.toFixed(decimals)}${unit}</output>
   <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}" data-unit="${unit}" data-precision="${decimals}" style="--set:${(value-min)*100/(max-min)}%"></label>`;
export const stat = (label: string,value: string, unit: string, hint="") =>
  `<div class="stat"><span class="micro">${label}</span><b>${value}<small> ${unit}</small></b>${hint ? `<span>${hint}</span>` : ""}</div>`;
export const download = (id:string) => `<a href="${reveal(id)}" download>${icon("download")}Scene JSON</a>`;

type Plot = { id:string; line:string; label:string; unit:string; max:number; min:number; digits:number; marks:string[];
  compare?: [string,string,string]; guide?: number; stop?:number; factor?:number; start?:number; end?:number; cursor?:number };
const cyan = "#4ee7f2", amber="#ffc07c";
export const peakIndex=(v:number[])=>v.reduce((best,y,j)=>Math.abs(y)>Math.abs(v[best]!)?j:best,0);
// The same scale is kept when swapping cases. The axes are HTML so that the type stays legible at phone widths.
export function plot(runs:Runs, opt:Plot) {
  const { id, line, label, unit, max, min, digits, compare, marks, guide, stop, factor=1, start=0 } = opt;
  const run = runs[id]!;
  const one = run.lines[line]!.slice(start,opt.end).map(v=>v*factor);
  const two = compare ? runs[compare[0]]!.lines[compare[1]]!.slice(start,opt.end).map(v=>v*factor) : [];
  const y = (v:number)=>100*(max-v)/(max-min);
  const points = (xs:number[])=>xs.map((v,i)=>`${(i*600/(xs.length-1)).toFixed(2)},${y(v).toFixed(3)}`).join(" ");
  const path = points(one);
  const i = opt.cursor ?? peakIndex(one);
  const ms = (i+start)*run.stepMs;
  const t = (one.length-1)*run.stepMs>1000;
  const tick = t ? fmt(ms/1000,2)+" s" : fmt(ms,ms%1?2:0)+" ms";
  const grid = Array.from({length:5},(_,j)=>`M0 ${25*j}H600`).join("")+marks.map((_,j)=>`M${600*j/(marks.length-1)} 0V100`).join("");
  const key = id+line+start;
  const second=compare?`${compare[2]} ${fmt(two[i]!,digits)} ${unit}`:"";
  return `<div class="plot" data-run="${id}" data-line="${line}" data-lo="${min}" data-hi="${max}" data-factor="${factor}" data-digits="${digits}" data-unit="${unit}" data-start="${start}" data-secs="${t}" ${compare?`data-compare="${compare[1]}" data-name="${compare[2]}"`:""}>
    <div class="legend"><span><i></i>${label}</span>${compare ? `<span><i style="background:${amber}"></i><span data-secondary>${second}</span></span>` : ""}<span data-reading>${tick} · ${fmt(one[i]!,digits)} ${unit}</span></div>
    <div class="axis"><span class="top-value">${max}</span><span class="bottom-value">${min}</span><div class="trace">
      <svg viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="${key}" x2="0" y2="1"><stop stop-color="${cyan}" stop-opacity=".28"/><stop offset="1" stop-color="${cyan}" stop-opacity=".015"/></linearGradient></defs>
        <path d="${grid}" class="grid"/>
        ${stop===undefined?"":`<rect x="${600*stop}" y="0" width="${600*(1-stop)}" height="100" fill="white" opacity=".036"/><path d="M${600*stop} 0v100" class="guide"/>`}
        ${guide===undefined?"":`<path d="M0 ${y(guide)}h600" class="guide"/>`}
        <polygon points="0,${y(0)} ${path} 600,${y(0)}" fill="url(#${key})"/>
        ${two.length?`<polyline points="${points(two)}" stroke="${amber}"/>`:""}
        <polyline points="${path}" stroke="${cyan}"/>
      </svg>
      <i class="needle" style="left:${100*i/(one.length-1)}%"><b style="top:${y(one[i]!)}%"></b></i>
      <input type="range" data-scrub aria-label="Inspect ${label.toLowerCase()} over time" min="0" max="${one.length-1}" value="${i}" aria-valuetext="${tick}, ${fmt(one[i]!,digits)} ${unit} ${second}">
    </div></div>
    <div class="axis-labels">${marks.map(m=>`<span>${m}</span>`).join("")}</div>
  </div>`;
}
export const notes: Record<string,string> = {
  fixed:"A spring reopens the pad. Both pulses clear the load before the next one.",
  free:"Same charge, twice the starting pull. The film can spread sideways as it shortens.",
  matched:"Match the starting pull and the expanding film falls short of the target.",
  light:"Half the damping buys more travel, then the pad touches the load again.",
  estimate:"The controller expects 2 kg. It reaches almost the right spot at 2 s, then keeps moving.",
  feedback:"Correcting hand position alone brings the payload inside the 1 mm band.",
  learn:"By 1 s the controller estimates 2.4006 kg. It stops correcting at 2 s.",
  follow:"Correction continues while the hand rests. Check the last second of the trace.",
  coarse:"Rounding voltage to 1 V obscures small changes in position.",
  biased:"A 0.56 V offset biases the inferred mass. The payload misses its target.",
  zeroed:"One zero reading reduces the effect of the same 0.56 V offset.",
  passive:"A 30 minute time constant. The charged pair relaxes after the drive turns off.",
  transfer:"A transfer command for the modeled 30 minute loss keeps the carriage near its target.",
  mistuned:"The pair leaks faster than expected. The plan assumes 30 minutes, the layers give 20.",
  retuned:"Plan for the actual 20 minute loss and the donor has little charge left at the end.",
};
export const heroPlot = (runs:Runs,id:string) => plot(runs,{id,line:"load",label:"Load travel",unit:"mm",max:2.5,min:-.5,digits:2,marks:["0","50","100","150","200 ms"],guide:1.5});
export function heroStats(runs:Runs,id:string) {
  const v = metric(runs,id,"second");
  return `<span class="micro">Strong pulse · peak</span><strong>${fmt(v,3)} <small>mm</small></strong><span class="margin ${v<1.5?"short":""}">${fmt(Math.abs(v-1.5),3)} mm ${v<1.5?"below":"above"} target</span>`;
}
