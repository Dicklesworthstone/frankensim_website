/** Use FrankenRobotics' kitchen contact solver in its original z-up frame.
 * A single hand has two stations. Each station has either opposing pads or a bearing surface.
 * The solver constrains the sum across a hand. The static per-finger check remains separate.
 */
import trials from "../../media/robot-muscles/rigs/handle.json";
import { fmt, icon, stat } from "./charts";
import { g, route } from "./study";

type Vec=[number,number,number];
type Pad={hand:"L"|"R";link:string;point:Vec;normalIntoTray:Vec;gapM:number};
type Demand={grip:string; mass?:number; offset:number; span:number; mu:number; acceleration:number;
  lostEnd?:boolean; limit:number; rays?:number; upper?:boolean};
type Reaction={summedPinchN:number; wristTorqueNm:Vec; resultantForceN:Vec};
export type Solver=(problem:{
  dynamics:{massKg:number; comKitchen:Vec; gravityMps2:number; linearAccelKitchen:Vec};
  rollerSupports:never[]; padContacts:Pad[]; wrists:{R:Vec;L?:Vec}; freeCarry:true;
  capacity:{padMu:number;maxPinchN:number;coneRays:number;outerCone:boolean;calibration:"modeled";maxPadGapM:0;torsionalCoeff:0}
})=>{feasible:boolean;hands:{R:Reaction;L:Reaction};forceResidualN:number;momentResidualNm:number};

export function solve(solver:Solver,d:Demand) {
  const contacts:Pad[]=[], b=d.span/2;
  for(const x of [-b,b]) {
    const hand=d.grip==="pair"&&x<0?"L":"R";
    function pad(y:number,z:number,normal:Vec) {
      contacts.push({hand,link:"pad"+contacts.length,point:[x,y,z],normalIntoTray:normal,gapM:d.lostEnd&&x>0 ? .003 : 0});
    }
    if(d.grip==="pinch") {
      for(const side of [-1,1]) pad(.015*side,0,[0,-side,0]);
    } else {
      pad(0,0,[0,0,1]);
      if(d.grip==="capture") pad(0,.03,[0,0,-1]);
    }
  }
  const w=solver({
    dynamics:{massKg:d.mass??2,comKitchen:[d.offset,0,-.15],gravityMps2:g,linearAccelKitchen:[d.acceleration,0,0]},
    rollerSupports:[],padContacts:contacts,freeCarry:true,
    wrists:d.grip==="pair"?{R:[b-.06,0,0],L:[-b-.06,0,0]}:{R:[-.06,0,0]},
    capacity:{padMu:d.mu,maxPinchN:d.limit,coneRays:d.rays??16,outerCone:!!d.upper,
      calibration:"modeled",maxPadGapM:0,torsionalCoeff:0},
  });
  return {ok:w.feasible, normal:w.hands.R.summedPinchN+w.hands.L.summedPinchN, torque:-w.hands.R.wristTorqueNm[1],
    forceError:w.forceResidualN, momentError:w.momentResidualNm};
}
export const trialCount=trials.length;
const kind:Record<string,string>={pinch:"Pinch",shelf:"Support below",capture:"Upper restraint",pair:"Two hands"};
function description(d:Demand){
  return `${kind[d.grip]} · ${d.span*1000} mm span · ${d.offset*1000} mm offset · μ ${d.mu}${d.acceleration?` · ${d.acceleration} m/s²`:""}${d.lostEnd?" · one end open":""}${d.limit!==90?` · ${d.limit} N cap`:""}${d.upper?" · outer cone":""}`;
}
export function verifySolver(solver:Solver) {
  const results=trials.map(row=>solve(solver,row));
  results.forEach((r,i)=>{
    const trial=trials[i]!;
    if(r.ok!==trial.feasible||r.ok&&!(Math.abs(r.normal-trial.expected!)<1e-6 && r.forceError<1e-6 && r.momentError<1e-6))
      throw Error("Changed handle result for "+trial.name);
  });
  return results;
}
export function trialBench(){
  return `<div class="trial-window"><header><span class="micro">Original handle study</span><span>FrankenRobotics · TypeScript</span></header>
    <h3>Balance ${trialCount} different grips.</h3>
    <p>Try a smooth handle, open a pair of fingers, add an upper restraint or share the weight between two hands. Each square represents a different set of contacts and limits for the same 2 kg load.</p>
    <div class="trial-buttons"><button type="button" data-trials>Run all ${trialCount} in this tab ${icon("play")}</button><span role="status" data-trial-state>Choose a case to inspect its forces.</span></div>
    <div class="trial-grid">${trials.map((d,i)=>`<button type="button" data-trial="${i}" aria-label="Case ${i+1}. ${description(d)}" title="${description(d)}" aria-pressed="false">${i+1}</button>`).join("")}</div>
    <div data-trial-result aria-live="polite"></div>
    <div class="footline"><span>Turquoise balances the load. Amber needs another support or more grip.</span><a href="${route}rigs/handle.json" download>Cases ${icon("download")}</a></div></div>`;
}
export function trialControls(solver:Solver) {
  const btn=document.querySelector<HTMLButtonElement>("[data-trials]")!;
  const dots=Array.from(document.querySelectorAll<HTMLButtonElement>("[data-trial]"));
  const info=document.querySelector<HTMLElement>("[data-trial-result]")!;
  const state=document.querySelector<HTMLElement>("[data-trial-state]")!;
  const cache=new Map<number,ReturnType<typeof solve>>();
  const inspect=(i:number)=>{
    const d=trials[i]!,r=cache.get(i)??solve(solver,d);
    cache.set(i,r);
    dots.forEach((b,j)=>b.setAttribute("aria-pressed",String(i===j)));
    dots[i]!.dataset.balanced=String(r.ok);
    info.innerHTML=`<strong>${i+1} &nbsp; ${description(d)}</strong>
    ${r.ok?`<div class="stats">${stat("Total normal",fmt(r.normal),"N")}${stat("Right wrist",fmt(r.torque,3),"N·m")}${stat("Force residual",r.forceError.toExponential(1),"N")}</div>`:
      `<p>The solver found no balance with this combination of loads, friction and contact limits.</p>`}`;
  };
  dots.forEach((el,i)=>el.addEventListener("click",()=>inspect(i)));
  btn.addEventListener("click",()=>{
    const start=performance.now();
    const results=verifySolver(solver);
    const elapsed=performance.now()-start;
    results.forEach((r,i)=>{cache.set(i,r);dots[i]!.dataset.balanced=String(r.ok);});
    state.textContent=`${results.filter(r=>r.ok).length} balanced · ${results.filter(r=>!r.ok).length} outside limits · ${fmt(elapsed,1)} ms`;
    inspect(trials.length-1);
  });
}
