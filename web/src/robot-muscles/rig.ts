/** The browser and the static build feed the exact same assembly bytes into fs-runtime-wasm.
 * Edit the string contact point, the activation delay or the handoff duration.
 * Travel, velocity and sag all come from the engine's probes.
 */
import reference from "../../media/robot-muscles/rigs/peaks.json";
import { fingerPeak, fmt, icon, margin } from "./charts";
import { stringStiffness } from "./sizing";
import { route } from "./study";
import type { Ran } from "../../engine/client";

export const rigNames = {
  finger:"Reference", finger_lag:"Delayed", finger_fine:"Half step", finger_weak:"Soft pull",
  rods:"Polar rods", rods_triple:"Triple bundle", mirror_proxy:"Mirror pair", mirror_strong:"Strong mirror",
  hold_step:"Instant", hold_ramp:"Gradual",
} satisfies Record<keyof typeof reference,string>;
export type Rig = keyof typeof rigNames;
export type RigSet = "finger"|"elbow";
export const rigs = Object.keys(rigNames) as Rig[];
export const family = (id:Rig):RigSet => id.startsWith("hold_") ? "elbow" : "finger";
export const catalog = (key:RigSet)=>rigs.filter(id=>family(id)===key);
export const preset = (id:Rig) => id==="hold_ramp"?300:id==="finger_lag"||id==="rods_triple"?20:id==="mirror_strong"?5:0;
export const units = (key:RigSet) => key==="finger"?"mm":"°";
export const peak = (id:Rig) => reference[id].peak;
export const original = (id:Rig)=>route+"rigs/"+id+".fsim";
// Linearized transverse stiffness from the two segments of the taut string.
// Adjust only that part of the support, leaving the return and drive intact.
export const bridgePoint=100;
export function command(id:Rig,source:string,ms:number,point=bridgePoint) {
  if(family(id)==="finger"&&point!==bridgePoint){
    const k=Number(source.match(/:stiffness ([\d.]+)N\/m/)![1]);
    source=source.replace("load 100 mm from",`load ${point} mm from`)
      .replace(/:stiffness [\d.]+N\/m/,`:stiffness ${k+stringStiffness(point)-stringStiffness(bridgePoint)}N/m`);
  }
  if(ms===preset(id)) return source;
  if(family(id)==="elbow"){
    const ramp=ms===0?"(constant 23.544N)":`(table (0s 0N) (${ms/1000}s 23.544N) (${id==="hold_step"?2:60}s 23.544N))`;
    return source.replace(/; Transfer of gravitational load over [\d.]+ s/,`; Transfer of gravitational load over ${ms/1000} s`)
      .replace(/:history .*$/m,`:history ${ramp})`);
  }
  // Filter the harmonic part of the 10 Hz force by 1/(1+iωτ). Its DC offset is unchanged.
  const offset = Number(source.match(/:offset ([\d.]+)N/)![1]);
  const wTau = .02*Math.PI*ms;
  const amplitude = offset / Math.hypot(1,wTau);
  const phase = -Math.PI/2-Math.atan(wTau);
  return source.replace(/; Activation lag [\d.]+ s/,`; Activation lag ${ms/1000} s`)
    .replace(/:amplitude [\d.]+N/,`:amplitude ${amplitude}N`)
    .replace(/:phase [\d.-]+/,`:phase ${phase}`);
}
export function runParams(id:Rig,source:string) {
  const dt = Number(source.match(/:dt ([\d.]+)s/)![1]);
  return {dt,steps:Math.round((family(id)==="finger"?.5:1)/dt),digest:true};
}
export type Trace = {
  y:Float64Array; times:Float64Array; speed:Float64Array; steps:number;
  max:number; min:number; peakAt:number; digest:string; duration:number;
};
export function probe(id:Rig,r:Ran):Trace {
  const finger=family(id)==="finger";
  const y=r.trace[finger?"travel":"sag"]!.map(v=>finger?1000*v:180*v/(Math.PI*.30));
  const dt=(finger?.5:1)/r.steps;
  if(r.halted||r.t.length!==r.steps||!r.t.every((t,i)=>Math.abs(t-(i+1)*dt)<1e-9)||
     y.length!==r.steps||!y.every(Number.isFinite)||r.trace.speed?.length!==r.steps||!r.trace.speed.every(Number.isFinite))
    throw Error("Incomplete probe trace");
  const begin=finger?r.t.findIndex(t=>t>=.4-1e-9):0;
  let peakAt=begin,min=Infinity;
  for(let i=begin;i<y.length;i++){
    if(y[i]!>y[peakAt]!) peakAt=i;
    min=Math.min(min,y[i]!);
  }
  if(!Number.isFinite(y[peakAt]) || !Number.isFinite(min)) throw Error("Incomplete probe trace");
  return {y,times:r.t,speed:r.trace.speed!,steps:r.steps,max:y[peakAt]!,min,peakAt,digest:r.digest!.hex,duration:r.ms};
}

// The first probe is one step after release. Align different time steps on
// the same clock, including the unloaded starting point at zero.
export const timePercent=(r:Trace,i:number)=>100*r.times[i]!/r.times[r.steps-1]!;
export function graph(key:RigSet,r:Trace,pin?:Trace) {
  const finger=key==="finger", unit=units(key), hi=finger?2.5:2.1, lo=-.3;
  const top=(y:number)=>100*(hi-y)/(hi-lo);
  const grid=Array.from({length:6},(_,i)=>`M${120*i} 0V100M0 ${20*i}H600`).join("");
  const line=(t:Trace) => {
    const stride=Math.max(1,Math.floor(t.y.length/500));
    const p=[`0,${top(0)}`];
    for(let i=stride-1;i<t.steps-1;i+=stride) p.push(`${(6*timePercent(t,i)).toFixed(2)},${top(t.y[i]!).toFixed(3)}`);
    p.push(`600,${top(t.y.at(-1)!).toFixed(3)}`);
    return p.join(" ");
  };
  const points=line(r);
  const i=r.peakAt;
  const message=`${fmt(r.times[i]!*1000,2)} ms · ${fmt(r.max,3)} ${unit}`;
  return `<div class="real-plot" data-hi="${hi}" data-lo="${lo}">
    <div class="graph-heading"><span class="trace-name">${finger?"Fingertip travel":"Elbow rotation"}</span><span data-cursor>${message}</span></div>
    <div class="trace">
    <svg viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="fade-${key}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".42"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
      <path d="${grid}" class="grid"/>
      ${finger?`<path d="M480 0H600V100H480Z" fill="currentColor" opacity=".07"/>`:""}
      <path d="M0 ${top(finger?1.5:1.2646611)}H600" stroke="#f5b276" stroke-dasharray="5 5" opacity=".86"/>
      <polygon points="0,${top(0)} ${points} 600,${top(0)}" fill="url(#fade-${key})"/>
      ${pin?`<polyline class="pin-trace" points="${line(pin)}" stroke="#c9b8ff" stroke-dasharray="4 4"/>`:""}
      <polyline points="${points}" stroke="currentColor"/>
    </svg>
    <i class="needle" style="left:${timePercent(r,i)}%"><b style="top:${top(r.max)}%"></b></i>
    <input type="range" min="0" max="${r.steps-1}" value="${i}" aria-label="Inspect the ${finger?"finger":"elbow"} probes" data-probe aria-valuetext="${message}">
    </div>
    <div class="axis-labels">${Array.from({length:6},(_,j)=>`<span>${j*(finger?100:200)}${j===5?" ms":""}</span>`).join("")}</div>
  </div>`;
}
export function outcome(key:RigSet,r:Trace) {
  const finger=key==="finger";
  const saving=100*(1-r.max/peak("hold_step"));
  const elbow=Math.abs(saving)<.05?"Matches instant to 0.1%":`${fmt(Math.abs(saving),1)}% ${saving>0?"less":"more"} than instant`;
  return `<span class="micro">${finger?"Peak · fifth cycle":"Peak sag"}</span>
    <strong>${finger?fingerPeak(r.max):fmt(r.max,3)}<small> ${units(key)}</small></strong>
    <span class="rig-delta">${finger?margin(r.max,"1.5 mm"):elbow}</span>`;
}
export function sourceText(s:string) {
  return s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
    .split("\n").map(line=>line.includes(":history")||line.includes(":stiffness")?`<mark>${line}</mark>`:line).join("\n");
}
export type Live = {
  wasm:string; worker:string; pack:string; solver:string; revision:string; model:string;
  sweep:number[];
  first:Record<RigSet,{id:Rig; trace:Trace; source:string}>;
};
export function rig(key:RigSet,live:Live){
  const {id,trace,source}=live.first[key], finger=key==="finger";
  const quick:Rig[]=finger?["finger","finger_lag","rods_triple"]:["hold_step","hold_ramp"];
  return `<section class="rig" id="live-${key}" data-rig="${key}" data-worker="${live.worker}" data-wasm="${live.wasm}" data-pack="${live.pack}" aria-label="FrankenSim ${key} experiment">
  <div class="rig-top">
    <span class="engine-name"><i></i>FrankenSim <b>WASM</b></span>
    <span class="engine-state" role="status" data-state>Build preview · ${trace.steps.toLocaleString("en-US")} steps</span>
    <button type="button" data-retry hidden>Retry</button>
    <div class="rig-actions">
      <button data-pin type="button" aria-pressed="false" disabled><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 3 6 6m-7-5-5 5-4 1 9 9 1-4 5-5M4 20l5-5"/></svg><span>Pin run</span></button>
      <button data-link type="button" disabled><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 15 6-6M10 7l2-2a5 5 0 0 1 7 7l-2 2M14 17l-2 2a5 5 0 0 1-7-7l2-2"/></svg><span aria-live="polite">Copy link</span></button>
      <a href="#rig-info-${key}" data-open>See input ${icon("down")}</a>
    </div>
  </div>
  <input data-address aria-label="Link to this experiment" readonly hidden>
  <div class="rig-main">
    <div class="rig-choices">
      <div class="rig-tabs" role="group" aria-label="${key} presets">${quick.map(k=>`<button class="chip" type="button" data-preset="${k}" aria-pressed="${k===id}">${k==="rods_triple"?"Polar rods":k==="finger"?"Fast pull":k==="finger_lag"?"20 ms lag":rigNames[k]}</button>`).join("")}</div>
      <label class="dial"><span>${finger?"Muscle response time":"Load transfer time"}</span><output>${preset(id)} ms</output>
        <input type="range" data-lag min="0" max="${finger?40:500}" value="${preset(id)}" step="${finger?1:5}" style="--set:${finger?0:60}%" aria-label="${finger?"Muscle response time":"Load transfer time"} in milliseconds"></label>
      ${finger?`<label class="dial"><span>Distance from bridge</span><output>${bridgePoint} mm</output>
        <input type="range" data-distance min="60" max="140" value="${bridgePoint}" step="5" style="--set:50%" aria-label="Contact point in millimeters from the bridge"></label>`:""}
    </div>
    <div class="rig-view">
      <button class="rig-play" aria-label="Replay the ${key} motion" type="button">${icon("play")}</button>
      <div data-trace>${graph(key,trace)}</div>
    </div>
    <div class="rig-score" data-score>${outcome(key,trace)}</div>
  </div>
  <div class="pinned-run" data-comparison role="status" hidden></div>
  <details id="rig-info-${key}" class="rig-more"><summary>
    <span>${finger?"Compare all eight finger designs":"Inspect the two load cases"}</span><span data-digest>${id}.fsim</span>
  </summary>
  <div class="rig-inside">
    <div>
      <h3>${finger?"Five strokes in half a second.":"A two-kilogram handoff."}</h3>
      <p>${finger?"A 10 Hz force drives a knuckle against a guitar string. The finger stays in contact. Move away from the bridge and the string yields more easily. The last 100 ms, shaded above, give the fifth peak. The dashed line marks the 1.5 mm goal.":"The guide takes the weight of the arm and payload in one step or over a ramp. We run the first second of the assembly. The dashed line marks its equilibrium at 1.265°. The two starting inputs use steps of 1 and 2 ms."}</p>
      <label class="choose">Campaign assembly<select data-model>${catalog(key).map(k=>`<option value="${k}" ${k===id?"selected":""}>${rigNames[k]} · ${k}.fsim</option>`).join("")}</select></label>
      <p class="rig-readback" data-reading-info>Original native peak · ${fmt(peak(id),5)} ${units(key)}</p>
      <p class="rig-meta">fs-runtime-wasm · ${live.revision.slice(0,10)} · material pack from the same revision. The steel block represents the moving mass.</p>
      <div class="rig-files"><a data-source-file href="${original(id)}" download>Assembly ${icon("download")}</a>
      <a href="${live.pack}" download="wire.fsmcdpk">Material pack ${icon("download")}</a>
      <button data-csv type="button" disabled>Probe CSV ${icon("download")}</button></div>
    </div>
    <div class="code-window"><div><span data-label>${id}.fsim</span><span>Rust · f64</span></div><pre tabindex="0"><code data-assembly>${sourceText(source)}</code></pre></div>
  </div></details>
  </section>`;
}
