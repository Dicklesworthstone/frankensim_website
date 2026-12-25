/** Two native experiments per candidate and mounting. In the second experiment
 * the stiff handle replaces the string. Its settled reaction caps each pad in the live solve.
 */
import dataset from "../../media/robot-muscles/rigs/stacks.json";
import {solve, trialControls, type Solver} from "./grasp";
import {fmt, icon} from "./charts";
import {route} from "./study";

type Case=typeof dataset.cases[number];
const byId=(id:string)=>dataset.cases.find(row=>row.id===id)!;
const groups=[dataset.cases.filter(c=>c.chem).sort((a,b)=>Number(a.id)-Number(b.id)),dataset.cases.filter(c=>!c.chem).sort((a,b)=>a.volumeCM3-b.volumeCM3)];
const repeated=(n:number,fn:(i:number)=>string)=>Array.from({length:n},(_,i)=>fn(i)).join("");
function solid(c:Case){
  if(c.chem) {
    const gel=1-c.chem.sol;
    return `<svg viewBox="0 0 310 147" role="img" aria-label="${fmt(gel*100,1)} percent in the spanning network. Each dot represents about one percent of the modeled input mass.">
      <defs><radialGradient id="bead" cx=".35" cy=".26" r=".77"><stop stop-color="#f7f6ff"/><stop offset=".42" stop-color="#c4adff"/><stop offset="1" stop-color="#7350dd"/></radialGradient></defs>
      ${repeated(100,i=>`<circle cx="${13+14.9*(i%20)}" cy="${25+21*Math.floor(i/20)}" r="5.35" fill="${i<Math.round(100*gel)?"url(#bead)":"#263247"}"/>`)}
      <text x="8" y="138">Network ${fmt(100*gel,1)}%</text><text text-anchor="end" x="302" y="138">Sol ${fmt(100*c.chem.sol,1)}%</text>
    </svg>`;
  }
  const layers=Math.round(c.layers/40);
  return `<svg viewBox="0 0 310 147" role="img" aria-label="Layer stack with active thickness ${fmt(c.thicknessMM,2)} millimeters. Schematic.">
    <defs><linearGradient id="lam"><stop stop-color="#4f5394"/><stop offset=".65" stop-color="#ac9bff"/><stop offset="1" stop-color="#594c91"/></linearGradient></defs>
    ${repeated(layers,i=>`<path d="M42 ${114-7*i}l43 -15h177l-41 15v5H42ZM42 ${114-7*i}h179" fill="url(#lam)" stroke="#101830" stroke-linejoin="round"/>`)}
    <path d="M44 ${107-7*layers}l41 -15h177l-41 15Z" fill="#ccbaff" stroke="#fff5eb" />
    <text x="155" y="141" text-anchor="middle">${c.layers} layers · ${fmt(c.thicknessMM)} mm</text>
    </svg>`;
}
function strokePlot(trace:number[]) {
  const y=(v:number)=>113-v*40;
  const line=trace.map((v,i)=>`${fmt(i*294/(trace.length-1)+8,1)},${fmt(y(v),2)}`).join(" ");
  return `<svg viewBox="0 0 310 147" role="img" aria-label="Computed travel on two pulses with a dashed line at 1.5 millimeters">
    <defs><linearGradient id="travel-fill" x2="0" y2="1"><stop stop-color="#46f3eb" stop-opacity=".42"/><stop offset="1" stop-color="#46f3eb" stop-opacity="0"/></linearGradient></defs>
    <path d="M8 13h294M8 33h294M8 73h294M8 93h294M8 113h294M8 13v100m73.5 -100v100m73.5 -100v100m73.5 -100v100m73.5 -100v100" stroke="#9af3ed1a"/>
    <path d="M8 53h294" stroke="#efffff66" stroke-dasharray="4 4"/>
    <path fill="url(#travel-fill)" d="M8 113 L${line} 302 113Z"/>
    <polyline points="${line}" fill="none" stroke="#6be9f2" stroke-width="2.5" stroke-linejoin="round"/>
    <text x="302" y="45" text-anchor="end">1.5 mm</text>
    <text x="8" y="138">0</text><text x="155" y="138" text-anchor="middle">100</text><text x="302" y="138" text-anchor="end">200 ms</text>
  </svg>`;
}
function budget(amount:number,required:number) {
  const line=(y:number,n:number,c:string)=>`<path d="M10 ${y}h290" stroke="#ccc4be19" stroke-width="13"/>
    <path d="M10 ${y}h${n*7.25}" stroke="${c}" stroke-width="13"/>`;
  return `<svg viewBox="0 0 310 147" role="img" aria-label="${fmt(amount)} newtons of squeeze compared with ${fmt(required)} newtons needed">
    <text x="9" y="27">Four pads</text><text x="300" y="27" text-anchor="end">${fmt(amount)} N</text>
    ${line(48,amount,"#ffc17c")}<text x="9" y="86">Required</text><text x="300" y="86" text-anchor="end">${fmt(required)} N</text>
    ${line(106,required,"#93a8bc")}<path d="M${10+required*7.25} 36v83" stroke="#f5ffff" stroke-dasharray="3 3"/>
    <text x="9" y="138">0</text><text x="300" y="138" text-anchor="end">40 N</text></svg>`;
}
const stat=(value:string,units:string)=>`<strong>${value}<small> ${units}</small></strong>`;
function chain(c:Case,expand:boolean,solver?:Solver) {
  const {hold,stroke}=expand?c.free:c.fixed;
  const cap=4*hold.minN;
  const grip={grip:"pinch",mu:.6,span:.06,offset:0,acceleration:0,limit:90};
  const need=solver?solve(solver,grip).normal:2*9.81/.6;
  const works=solver?solve(solver,{...grip,limit:cap}).ok:cap>=need;
  const extra=c.chem?`${fmt(c.chem.phantom,3)} mol/m³ of effective strands at ${c.id}% conversion.`:
    `${c.layers} layers of 66 µm film. We used the ${c.youngKPa===19?"reported tensile modulus":"modulus fitted to free expansion"}.`;
  const info=stroke.touches===0?"The pad stays inside the starting gap.":stroke.touches===1?"One clean contact on the strong pulse.":`${stroke.touches} contacts on the strong pulse.`;
  return `<div class="chain-step" style="--tone:#bba5ff">
      <h4>${c.chem?"FrankenChemistry":"Published film"}<small>${c.chem?"Network estimate":"Sizing comparison"}</small></h4>
      ${solid(c)}<span>Young’s modulus</span>${stat(fmt(c.youngKPa,2),"kPa")}
      <p>${extra}</p>
    </div>
    <div class="chain-step" style="--tone:#56e5ef">
      <h4>FrankenSim<small>Native replay</small></h4>
      ${strokePlot(stroke.loadTrace)}<span>String travel</span>${stat(fmt(stroke.loadMM,3),"mm")}
      <p>${info} The same pad against a stiff handle gives <b>${fmt(hold.minN,3)} N</b>.</p>
    </div>
    <div class="chain-step" style="--tone:#ffbd7b">
      <h4>FrankenRobotics<small>${solver?"Live solver":"Centered grip"}</small></h4>
      ${budget(cap,need)}<span>Squeeze available</span>${stat(fmt(cap),"N")}
      <p>${works?`The four pads balance 2 kg, with <b>${fmt(cap-need)} N</b> to spare. Move the load off center to find the first limit.`:
        `At 2 kg the pinch needs <b>${fmt(need-cap)} N</b> more. A ledge under the handle lets the structure carry the weight.`}</p>
    </div>`;
}
const modes=(active:string)=>`<div class="case-options" role="group" aria-label="Choose a material sample">
  ${groups.map((group,i)=>`<div><span>${i===0?"PU conversion":"Soft film volume per pad"}</span>
    <div>${group.map(c=>`<button type="button" data-stack="${c.id}" aria-pressed="${c.id===active}">${c.chem?c.id+"%":fmt(c.volumeCM3,2)+" cm³"}</button>`).join("")}</div></div>`).join("")}</div>`;
const sources=(c:Case,expand:boolean)=>{
  const {stroke,hold}=expand?c.free:c.fixed;
  return `<span>${fmt(c.volumeCM3,3)} cm³ per pad · ${fmt(c.chargeUC,2)} µC · ${c.layers} layers</span>
    <div><a download href="${route}rigs/${stroke.scene}.json">Touch input ${icon("download")}</a>
    <a download href="${route}rigs/${hold.scene}.json">Grip input ${icon("download")}</a></div>`;
};
export function bridge(solverURL:string) {
  const c=byId("68");
  return `<div id="handover" data-solver="${solverURL}">
    <div class="bridge-head"><h3>One hand, three solvers.</h3>
      <div role="group" aria-label="Film mounting"><button type="button" aria-pressed="true" data-mount="free">Free expansion</button><button type="button" aria-pressed="false" data-mount="fixed">Fixed area</button></div>
    </div>
    <p class="bridge-try">Raise the polymer conversion from <button type="button" data-pick="68">68%</button> to <button type="button" data-pick="70">70%</button>. Then try the <button type="button" data-pick="8x">141-layer film</button> and lock its area.</p>
    ${modes(c.id)}
    <div class="bridge-cards" aria-live="polite">${chain(c,true)}</div>
    <div class="bridge-links">${sources(c,true)}</div>
    <div class="bridge-handoff"><p>Four identical pads. A centered 2 kg load. Friction coefficient 0.6.</p><a class="inline" href="#contact-lab" data-send-grip>Test this grip ${icon("go")}</a></div>
  </div>`;
}
export function connectBridge(onGrip:(solve:Solver,candidate?:Case,expand?:boolean,center?:boolean)=>void){
  const root=document.querySelector<HTMLElement>("#handover")!;
  let active=byId("68"), expand=true, solver:Solver|undefined;
  function draw(){
    for(const b of root.querySelectorAll<HTMLButtonElement>("[data-stack]")) b.setAttribute("aria-pressed",String(b.dataset.stack===active.id));
    for(const b of root.querySelectorAll<HTMLButtonElement>("[data-mount]")) b.setAttribute("aria-pressed",String((b.dataset.mount==="free")===expand));
    root.querySelector<HTMLElement>(".bridge-cards")!.innerHTML=chain(active,expand,solver);
    root.querySelector<HTMLElement>(".bridge-links")!.innerHTML=sources(active,expand);
  }
  const load=async()=>{
    if(!solver){
      const mod=await import(root.dataset.solver!) as {solveGraspWrench:Solver};
      if(!solver) {
        solver=mod.solveGraspWrench;
        trialControls(solver);
        onGrip(solver);
        draw();
      }
    }
    return solver;
  };
  function unavailable(){
    document.querySelector<HTMLElement>("[data-trial-state]")!.textContent="Reconnect to load the solver. You can retry the study below.";
    document.querySelector<HTMLElement>("[data-live-contact]")!.innerHTML='<button type="button" data-reload>Reload the contact solver</button>';
  }
  const watcher=new IntersectionObserver(entries=>{
    if(!entries.some(e=>e.isIntersecting))return;
    watcher.disconnect();
    void load().catch(unavailable);
  },{rootMargin:"800px"});
  watcher.observe(root);
  watcher.observe(document.querySelector("#grip")!);
  document.addEventListener("click",event=>{
    const b=(event.target as Element).closest<HTMLElement>("button,a");
    if(!b) return;
    const d=b.dataset;
    if(d.mount||d.stack||d.pick) {
      if(d.mount)expand=d.mount==="free";
      if(d.stack||d.pick)active=byId((d.stack??d.pick)!);
      draw();
    }
    const center=b.hasAttribute("data-send-grip");
    if(center||d.option==="chosen") void load().then(s=>onGrip(s,active,expand,center)).catch(unavailable);
    if(!solver&&(b.matches("[data-reload],[data-trial],[data-trials]"))) {
      void load().then(()=>{if(!b.hasAttribute("data-reload"))b.click();}).catch(unavailable);
    }
  });
}
