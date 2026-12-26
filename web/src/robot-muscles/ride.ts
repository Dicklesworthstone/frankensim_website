/** Input shaping for the 2 kg linear pendulum in the carry experiment.
 * With u = h θ, the rotational assembly becomes a translating 2 kg mass
 * with stiffness mg/h and input m a(t). Only the rail travel is prescribed.
 */
import type {Ran} from "../../engine/client";
import type {Run} from "./study";
import type {WindowLedger} from "./sizing";

const weights={short:[1],wide:[1],zv:[.5,.5],zvd:[.25,.5,.25]};
export type Shape=keyof typeof weights;
export type Ride={mode:Shape;drop:number;spacing:number};
export const reference:Ride={mode:"short",drop:150,spacing:388};
export const params={dt:.0005,steps:6000,digest:true};
export const halfPeriod=(drop:number)=>Math.PI*Math.sqrt(drop/9810)*1000;
export const angleLabel=(a:number)=>a>0&&a<.000001?"≤0.000001":a.toFixed(a<.0001?6:a<.1?4:3);
export function pulses({mode,spacing}:Ride) {
  const parts=weights[mode];
  // Preserve both centroids, the 2 s window and the area of each pulse.
  // Beyond 400 ms spacing a three-part pulse needs a narrower triangle.
  const width=mode==="wide"?500:mode==="zvd"?Math.min(100,500-spacing):100;
  return [1,-1].flatMap(dir=>parts.map((p,i)=>({
    center:1000-dir*500+(i-(parts.length-1)/2)*spacing,
    width,peak:dir*p*100/width
  })));
}
export function knots(spec:Ride){
  const parts=pulses(spec);
  const times=new Set([0,2000,3000]);
  for(const {center:c,width:w} of parts){times.add(c-w);times.add(c);times.add(c+w);}
  return Array.from(times).sort((a,b)=>a-b).map(t=>[t,
    parts.reduce((a,p)=>a+p.peak*Math.max(0,1-Math.abs(t-p.center)/p.width),0)] as const);
}
export function rideSource(spec:Ride) {
  const h=spec.drop/1000;
  const table=knots(spec).map(([t,a])=>`(${t/1000}s ${2*a}N)`).join(" ");
  return `; 100 mm in two seconds. Positive travel is the load lagging behind the pivot.
; Small angles, ${spec.drop} mm drop. The box matches 2 kg at the card's 7800 kg/m^3.
; Divide travel by ${h} m to recover radians. The force table is twice the rail acceleration.
(assembly "carry_${spec.mode}"
  (version 1) (units "SI") (seed 0x24)
  (versions (constellation "2026-07") (workspace "quiet-muscles-v1"))
  (budget (wall 45s) (mem 128MiB))
  (capability :cores 1cores :mem 128MiB :wall 45s :ops (assembly.*))
  (reference-state unloaded) (environment earth-lab-air)
  (time-plan :horizon 3s :dt 0.0005s :sample-rate 2000Hz)
  (part "load" :kind rigid-body :geometry (box 0.1m 0.1m ${2/78}m)
    :material "steel-music-wire-ligo-p1400229" :query-temp 293.15K
    :physics (mechanics) :fidelity lumped)
  (joint "gravity" :kind prismatic :parent root :child "load"
    :axis (1.0 0.0 0.0) :damping 0N*s/m :stiffness ${19.62/h}N/m)
  (source "rail" :part "load" :port "mechanics" :history (table ${table}))
  (probe "travel" :kind field-quantity :target "load" :quantity "position"
    :dims (1 0 0 0 0 0) :sample-rate 2000Hz)
  (probe "speed" :kind field-quantity :target "load" :quantity "velocity"
    :dims (1 0 -1 0 0 0) :sample-rate 2000Hz)
)
`;
}
export function measured(spec:Ride,response:Ran,ledger:WindowLedger) {
  const {steps,t,trace,digest}=response;
  const k=180000/(Math.PI*spec.drop),w=Math.sqrt(9810/spec.drop);
  // Source knots may split a 0.5 ms sampling interval into internal steps.
  if(ledger.schema!=="frankensim.window_ledger.v1"||ledger.steps!==response.total_steps||ledger.energy_color.color!=="verified"||
     !(Math.abs(ledger.duration_s-3)<1e-9)||!(Math.abs(ledger.totals.energy_residual_j)<1e-9))
    throw Error("Incomplete pendulum ledger");
  if(response.halted||steps!==params.steps||t.length!==steps||!t.every((time,i)=>Math.abs(time-(i+1)*params.dt)<1e-9)||
     trace.travel?.length!==steps||!trace.travel.every(Number.isFinite)||trace.speed?.length!==steps||!trace.speed.every(Number.isFinite))
    throw Error("Incomplete pendulum trace");
  const angles=trace.travel!.map(x=>x*k),line=[0];
  let peak=0;
  for(let i=0;i<steps;i++){
    if(i<4000)peak=Math.max(peak,Math.abs(angles[i]!));
    if(i%20===19)line.push(angles[i]!);
  }
  const amplitude=Math.hypot(angles[3999]!,trace.speed![3999]!*k/w);
  if(!Number.isFinite(peak+amplitude))throw Error("Missing position or velocity");
  return {id:"ride",stepMs:10,residualJ:ledger.totals.energy_residual_j,digest:digest!.hex,
    metrics:{amplitude,peak},lines:{[spec.mode]:line}} satisfies Run;
}
