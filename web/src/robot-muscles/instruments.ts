import {Engine} from "../../engine/client";
import {fmt, icon, openStudyLink} from "./charts";
import {bridgePoint, catalog, command, graph, original, outcome, peak, preset, probe, rigNames, runParams, sourceText, timePercent, units,
        type Rig, type RigSet, type Trace} from "./rig";
import {connectSurvey} from "./sweep";
import {assembly, type Layout, type WindowLedger} from "./sizing";

// A shared run contains only the controls. Each browser solves both assemblies locally.
type Settings={id:Rig;lag:number;point:number};
type Sample=Settings & {trace:Trace};
const keyOf=({id,lag,point}:Settings)=>[id,lag,point].join(".");
function settings(key:RigSet,raw:string):Settings|undefined {
  const m=/^([a-z_]+)\.(\d{1,3})\.(\d{1,3})$/.exec(raw);
  if(!m)return;
  const id=catalog(key).find(k=>k===m[1]);
  if(!id)return;
  const lag=Number(m[2]),point=Number(m[3]);
  if(key==="finger"?lag>40||point<60||point>140||point%5:lag>500||lag%5||point!==bridgePoint)return;
  return {id,lag,point};
}

const texts=new Map<Rig,string>();
let engine:Engine|undefined, pack:Promise<Uint8Array>|undefined;
async function fetchOK(url:string) {
  const r=await fetch(url);
  if(!r.ok) throw Error(`Input unavailable (${r.status})`);
  return r;
}
function downloadCSV(name:string,data:Trace) {
  const lines=["time_s,position_m,velocity_m_s"];
  const factor=name.startsWith("hold")?Math.PI*.30/180:.001;
  for (let i=0;i<data.steps;i++) lines.push([data.times[i],data.y[i]!*factor,data.speed[i]].join(","));
  const a=document.createElement("a");
  a.download=name+".csv";
  a.href=URL.createObjectURL(new Blob([lines.join("\n")+"\n"],{type:"text/csv"}));
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}

// Only a user-initiated replay runs a clock. Keep the simulation worker off the animation path.
export function playback(root:HTMLElement, button:HTMLButtonElement, label:string, draw:(v:number)=>void) {
  let frame=0, position=0, idle=0;
  const stop=(at=position)=>{
    cancelAnimationFrame(frame);
    window.clearTimeout(idle);
    window.removeEventListener("scroll",suspend);
    frame=idle=0; position=at;
    button.innerHTML=icon("play");
    button.title=(at?"Resume ":"Replay ")+label;
    button.setAttribute("aria-label",button.title);
  };
  function start(){
    idle=0;
    const t0=performance.now()-position*6000;
    const render=(now:number)=>{
      position=Math.max(0,Math.min((now-t0)/6000,1));
      draw(position);
      if(position===1) stop(0);
      else frame=requestAnimationFrame(render);
    };
    frame=requestAnimationFrame(render);
  }
  // Stop drawing during scroll. If the reader moves from a moving part to
  // its trace on a small screen, resume at the same sample once settled.
  function suspend(){
    cancelAnimationFrame(frame);frame=0;
    window.clearTimeout(idle);
    idle=window.setTimeout(start,140);
  }
  button.addEventListener("click",()=>{
    if(frame||idle)return stop();
    button.innerHTML=icon("pause");
    button.title="Pause "+label;
    button.setAttribute("aria-label",button.title);
    window.addEventListener("scroll",suspend,{passive:true});
    start();
  });
  const freeze=()=>{if(frame||idle)stop();};
  document.addEventListener("visibilitychange",()=>{if(document.hidden)freeze();});
  new IntersectionObserver(e=>{if(!e.at(-1)?.isIntersecting)freeze();}).observe(root);
  return stop;
}
// Each interactive owns a separate session in the same Worker.
export async function runAssembly(session:string,fsim:string,req:{dt:number;steps:number;digest:boolean}) {
  const root=document.getElementById("live-finger")!;
  engine??=new Engine({worker:root.dataset.worker!,wasm:new URL(root.dataset.wasm!,location.href).href});
  const thread=engine;
  pack??=fetchOK(root.dataset.pack!).then(async r=>new Uint8Array(await r.arrayBuffer()))
    .catch(e=>{pack=undefined;throw e;});
  // Engine.warm caches its reply, including a refused module download.
  // Discard just that instance so Retry can start a fresh worker.
  const [,bytes]=await Promise.all([thread.warm().then(ready=>{
    if(!ready.ok){
      if(engine===thread){engine=undefined;thread.terminate();}
      throw Error(ready.refusal.message);
    }
  }),pack]);
  const loaded=await thread.load({session,fsim,packs:bytes});
  if(!loaded.ok) throw Error(loaded.refusal.message);
  const steps=await thread.run({session,...req});
  if(!steps.ok) throw Error(steps.refusal.message);
  if(steps.steps!==req.steps) throw Error("Truncated assembly");
  return steps;
}
async function simulate(session:string,id:Rig,lag:number,point:number,layout?:Layout) {
  const text=texts.get(id)??await (await fetchOK(original(id))).text();
  if(!text)throw Error("Empty assembly "+id);
  texts.set(id,text);
  const fsim=layout?assembly(text,layout):command(id,text,lag,point);
  const steps=await runAssembly(session,fsim,runParams(id,fsim));
  return {fsim,trace:probe(id,steps)};
}
async function solveDesign(x:Layout,session:string) {
  const r=await simulate(session,"finger",x.lag,bridgePoint,x);
  return {...r,ledger:await energy(session)};
}
export async function energy(session:string){
  const ledger=await engine!.ledger(session);
  if(!ledger.ok)throw Error(ledger.refusal.message);
  return ledger.ledger as WindowLedger;
}
// Each load, run and ledger read must stay together when the user stops
// and immediately restarts a search. Keep the manual controls independent.
let sizing:Promise<void>=Promise.resolve();
export function fit(x:Layout,search=false) {
  if(!search)return solveDesign(x,"prototype");
  const result=sizing.then(()=>solveDesign(x,"sizing"));
  sizing=result.then(()=>{},()=>{});
  return result;
}
function instrument(root:HTMLElement){
  const find=<T extends HTMLElement=HTMLElement>(selector:string)=>root.querySelector<T>(selector)!;
  const key=root.dataset.rig as RigSet;
  const distance=root.querySelector<HTMLInputElement>("[data-distance]");
  const status=find("[data-state]"), input=find<HTMLInputElement>("[data-lag]");
  const choice=find<HTMLSelectElement>("[data-model]"), graphBox=find("[data-trace]");
  const retry=find<HTMLButtonElement>("[data-retry]"), csv=find<HTMLButtonElement>("[data-csv]");
  const sourceLink=find<HTMLAnchorElement>("[data-source-file]"), details=find<HTMLDetailsElement>(".rig-more");
  const presets=Array.from(root.querySelectorAll<HTMLButtonElement>("[data-preset]"));
  const play=find<HTMLButtonElement>(".rig-play");
  const pin=find<HTMLButtonElement>("[data-pin]"),link=find<HTMLButtonElement>("[data-link]");
  const address=find<HTMLInputElement>("[data-address]"),comparison=find("[data-comparison]");
  let current:Sample|undefined,pinned:Sample|undefined,requested:Settings|undefined,reset=0;
  let selected=choice.value as Rig, data:Trace|undefined, timer=0, revision=0, busy=false;
  function compare(){
    if(!current)return;
    graphBox.innerHTML=graph(key,current.trace,pinned?.trace);
    pin.setAttribute("aria-pressed",String(!!pinned));
    find("[data-pin] span").textContent=pinned?"Unpin":"Pin run";
    comparison.hidden=!pinned;
    address.hidden=true;
    address.value=new URL("#run="+keyOf(current)+(pinned?"~"+keyOf(pinned):""),document.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href).href;
    find("[data-link] span").textContent="Copy link";
    if(!pinned)return;
    const delta=current.trace.max-pinned.trace.max;
    const label=`${rigNames[pinned.id]} · ${pinned.lag} ms${distance?" · "+pinned.point+" mm":""}`;
    const change=keyOf(pinned)===keyOf(current)?"Change a setting to compare peaks":
      `Peak change &nbsp; ${delta>0?"+":""}${fmt(delta,3)} ${units(key)}`;
    comparison.innerHTML=`<span>Pinned · ${label} <b>${fmt(pinned.trace.max,3)} ${units(key)}</b></span><strong>${change}</strong>`;
  }
  pin.addEventListener("click",()=>{
    stop(0);
    pinned=pinned?undefined:current;
    compare();
  });
  link.addEventListener("click",async()=>{
    const url=address.value;
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(url);
      if(link.disabled||address.value!==url)return;
      find("[data-link] span").textContent="Copied";
      reset=window.setTimeout(()=>{find("[data-link] span").textContent="Copy link";},2200);
    } catch {
      if(link.disabled||address.value!==url)return;
      address.hidden=false;address.focus();address.select();
    }
  });
  const inspect=(i:number)=>{
    if(!data)return;
    const y=data.y[i]!,time=data.times[i]!*1000;
    const reading=`${fmt(time,2)} ms · ${fmt(y,3)} ${units(key)}`;
    find("[data-cursor]").textContent=reading;
    const slider=find<HTMLInputElement>("[data-probe]");
    slider.valueAsNumber=i; slider.setAttribute("aria-valuetext",reading);
    find(".needle").style.left=timePercent(data,i)+"%";
    const scale=find(".real-plot").dataset;
    find(".needle b").style.top=100*(Number(scale.hi)-y)/(Number(scale.hi)-Number(scale.lo))+"%";
  };
  const stop=playback(root,play,key+" motion",p=>{if(data)inspect(Math.round(p*(data.steps-1)));});
  graphBox.addEventListener("input",ev=>{
    const slider=ev.target as HTMLInputElement;
    stop(slider.valueAsNumber===Number(slider.max)?0:slider.valueAsNumber/Number(slider.max));
    inspect(slider.valueAsNumber);
  });
  find("[data-open]").addEventListener("click",()=>{details.open=true;});
  play.disabled=true;
  const select=(id:Rig,ms=preset(id),point=bridgePoint)=>{
    selected=id; choice.value=id; input.valueAsNumber=ms;
    if(distance)distance.valueAsNumber=point;
    queue(0);
  };
  if(distance){
    distance.addEventListener("input",()=>queue(65));
    connectSurvey(async(id,ms,point)=>(await simulate("search",id,ms,point)).trace.max,select);
  }
  choice.addEventListener("change",()=>select(choice.value as Rig));
  for(const b of presets)b.addEventListener("click",()=>select(b.dataset.preset as Rig));
  input.addEventListener("input",()=>queue(65));
  retry.addEventListener("click",()=>queue(0));

  function queue(ms:number){
    observer.disconnect();
    revision++;
    stop(0);
    clearTimeout(timer);
    find<HTMLOutputElement>("output").value=input.value+" ms";
    input.style.setProperty("--set",100*input.valueAsNumber/Number(input.max)+"%");
    if(distance) {
      distance.style.setProperty("--set",100*(distance.valueAsNumber-Number(distance.min))/(Number(distance.max)-Number(distance.min))+"%");
      distance.parentElement!.querySelector("output")!.value=distance.value+" mm";
    }
    const unchanged=preset(selected)===input.valueAsNumber && (!distance||distance.valueAsNumber===bridgePoint);
    for(const b of presets) b.setAttribute("aria-pressed",String(b.dataset.preset===selected && unchanged));
    root.setAttribute("aria-busy","true");
    retry.hidden=address.hidden=true; pin.disabled=link.disabled=csv.disabled=play.disabled=true;
    status.textContent=engine?"Solving in this tab…":"Loading Rust engine…";
    timer=window.setTimeout(solve,ms);
  }
  async function solve(){
    if(busy)return;
    const ticket=revision,id=selected,lag=input.valueAsNumber,point=distance?.valueAsNumber??bridgePoint;
    busy=true;
    try{
      if(requested){
        const spec=requested, other=await simulate(key,spec.id,spec.lag,spec.point);
        if(ticket!==revision)return;
        pinned={...spec,trace:other.trace};
        requested=undefined;
      }
      const {fsim,trace}=await simulate(key,id,lag,point);
      if(ticket!==revision)return;
      data=trace;
      const reference=preset(id)===lag&&point===bridgePoint;
      root.dataset.peak=String(data.max);
      current={id,lag,point,trace};
      compare();
      find("[data-score]").innerHTML=outcome(key,data);
      const name=reference?id:`${id}-${lag}ms`+(distance?`-${point}mm`:"");
      find("[data-digest]").textContent=`${name}.fsim · ${data.digest}`;
      find("[data-label]").textContent=name+".fsim";
      find("[data-assembly]").innerHTML=sourceText(fsim);
      const ref=peak(id), delta=data.max-ref;
      find("[data-reading-info]").textContent=reference && Math.abs(delta)<1e-6?
        `Native and browser peaks agree at ${fmt(ref,5)} ${units(key)}.`:
        `${rigNames[id]} reference · ${fmt(ref,5)} ${units(key)}. Change · ${delta>0?"+":""}${fmt(delta,5)} ${units(key)}.`;
      sourceLink.download=name+".fsim";
      sourceLink.href=reference?original(id):"data:text/plain;charset=utf-8,"+encodeURIComponent(fsim);
      csv.onclick=()=>{if(data) downloadCSV(name,data);};
      pin.disabled=link.disabled=csv.disabled=play.disabled=false;
      status.textContent=`${data.steps.toLocaleString("en-US")} steps · ${fmt(data.duration,data.duration<10?1:0)} ms`;
      root.dataset.state="live";
    } catch(error){
      if(ticket!==revision)return;
      status.textContent="Last trace shown · reconnect to run";
      retry.hidden=false; root.dataset.state="offline";
      console.warn("FrankenSim runtime",error);
    } finally {
      busy=false;
      if(ticket===revision) root.removeAttribute("aria-busy");
      else {clearTimeout(timer);timer=window.setTimeout(solve,0);}
    }
  }
  const observer=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting))queue(0);
  },{rootMargin:"320px"});
  observer.observe(root);
  const openLink=()=>{
    if(!location.hash.startsWith("#run="))return;
    const parts=location.hash.slice(5).split("~");
    if(parts.length>2)return;
    const next=settings(key,parts[0]!),base=settings(key,parts[1]??"");
    if(!next || (parts.length===2&&!base))return;
    pinned=undefined;requested=base;
    select(next.id,next.lag,next.point);
    openStudyLink(root,"center");
  };
  window.addEventListener("hashchange",openLink);
  openLink();
}
export function instruments(){
  document.querySelectorAll<HTMLElement>("[data-rig]").forEach(instrument);
}
