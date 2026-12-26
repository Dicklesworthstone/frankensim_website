import {fmt,icon,openStudyLink,plot,stat} from "./charts";
import {swing} from "./panels";
import {setDrop} from "./apparatus";
import {runAssembly,energy} from "./instruments";
import {angleLabel,halfPeriod,knots,measured,params,reference,rideSource,type Ride,type Shape} from "./ride";
import {saveRide} from "./result-card";
import type {Run,Runs} from "./study";

async function run(spec:Ride){
  const source=rideSource(spec);
  const result=await runAssembly("pendulum",source,params);
  const ledger=await energy("pendulum");
  return {source,trace:measured(spec,result,ledger),spec};
}
type Trial=Awaited<ReturnType<typeof run>>;
function push(spec:Ride){
  const wave=knots(spec);
  const line=wave.map(([t,a])=>`${t/5},${35-32*a}`).join(" ");
  return `<div class="push">
    <p>Rail acceleration <b>±${fmt(Math.max(...wave.map(p=>p[1])),2)} m/s²</b></p>
    <div><svg viewBox="0 0 600 70" preserveAspectRatio="none" role="img" aria-label="Acceleration and braking pulses, followed by one second at rest">
      <rect x="400" width="200" height="70" fill="#ffffff0c"/>
      <path d="M0 35H600M200 0V70M400 0V70" stroke="#efffff33" fill="none"/>
      <polygon points="${line}" fill="#50eac92e"/><polyline points="${line}" fill="none" stroke="#77fcd9" stroke-width="1.8" vector-effect="non-scaling-stroke"/>
    </svg><i data-push-time></i></div></div>`;
}

function chart(runs:Runs,current:Trial,baseline:Trial){
  const {source,trace,spec}=current,{amplitude,peak}=trace.metrics;
  const pair=spec.mode!=="short";
  const previous=baseline.trace.metrics.amplitude;
  const scale=Math.max(2,2*Math.ceil(Math.max(peak,amplitude,previous,baseline.trace.metrics.peak)/2));
  const value=angleLabel(amplitude);
  const comparison=pair?`Short push · ${fmt(previous,3)}°`:"One second at rest";
  const result:Run={...trace,lines:{...trace.lines}};
  if(pair)result.lines.previous=baseline.trace.lines.short!;
  runs.ride=result;
  const name=`${spec.mode}-${spec.drop}-${spec.spacing}`;
  return `${push(spec)}${plot(runs,{id:"ride",line:spec.mode,label:"Swing",unit:"°",min:-scale,max:scale,
    digits:3,marks:["0","1","2","3 s"],guide:0,stop:2/3,compare:pair?["ride","previous","Short"]:undefined})}
    <div class="stats">${stat("In motion",fmt(peak,3),"°","Largest angle · 0–2 s")}
      ${stat("After stopping",value,"°",comparison)}</div>
    <div class="footline"><span>Shaded second at rest</span>
      <a href="data:text/plain;charset=utf-8,${encodeURIComponent(source)}" download="carry-${name}.fsim">${icon("download")}Assembly</a>
      <button type="button" data-ride-card>Save card ${icon("download")}</button>
      <button type="button" data-ride-link>Copy link</button></div>
    <input type="text" readonly hidden aria-label="Link to these timing settings" data-ride-address>`;
}

export function connectRide(runs:Runs,stop:()=>void,read:(input:HTMLInputElement)=>void){
  const root=document.getElementById("swing")!;
  const get=<T extends HTMLElement=HTMLElement>(q:string)=>root.querySelector<T>(q)!;
  const drop=get<HTMLInputElement>("#hang"),gap=get<HTMLInputElement>("#timing");
  const status=get("figcaption .source"),panel=get("#pendulum");
  const play=get<HTMLButtonElement>("[data-animate]");
  let next={...reference},short:Trial|undefined,revision=0,running=false,timer=0;
  const observer=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting))queue(next);
  },{rootMargin:"380px"});
  function display(){
    drop.valueAsNumber=next.drop;gap.valueAsNumber=next.spacing;
    for(const s of [drop,gap]){
      s.parentElement!.querySelector("output")!.value=s.value+s.dataset.unit;
      s.style.setProperty("--set",100*(s.valueAsNumber-Number(s.min))/(Number(s.max)-Number(s.min))+"%");
    }
    get("[data-match-hint]").textContent=`Half period · ${fmt(halfPeriod(next.drop))} ms${next.mode==="short"||next.mode==="wide"?" · Adjust spacing to split the push":""}`;
    for(const b of root.querySelectorAll<HTMLButtonElement>("[data-option]"))
      b.setAttribute("aria-pressed",String(b.dataset.option===next.mode));
  }
  function queue(spec:Ride,delay=0){
    observer.disconnect();stop();revision++;next=spec;
    display();play.disabled=true;
    root.setAttribute("aria-busy","true");
    panel.inert=true;status.textContent="Solving…";
    clearTimeout(timer);timer=window.setTimeout(solve,delay);
  }
  async function solve(){
    if(running)return;
    const rev=revision,spec=next;
    running=true;
    try{
      // A short push depends only on length. Keep just one baseline so both
      // ghosts and both lines always refer to the same physical load.
      if(short?.spec.drop!==spec.drop)short=await run({...spec,mode:"short",spacing:388});
      if(rev!==revision)return;
      const trial=spec.mode==="short"?{...short,spec}:await run(spec);
      if(rev!==revision)return;
      root.dataset.spacing=String(spec.spacing);
      setDrop(root,spec.drop,spec.mode!=="short");
      panel.innerHTML=chart(runs,trial,short);
      const address=get<HTMLInputElement>("[data-ride-address]");
      address.value=new URL(`#ride-${spec.mode}-${spec.drop}-${spec.spacing}`,document.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href).href;
      const b=get("[data-ride-link]");
      const image=get<HTMLButtonElement>("[data-ride-card]");
      const baseline=short.trace;
      image.addEventListener("click",async()=>{
        image.disabled=true;
        try{await saveRide(spec,trial.trace,baseline);}
        catch{image.textContent="Retry card";}
        finally{image.disabled=false;}
      });
      b.addEventListener("click",async()=>{
        try{
          await navigator.clipboard.writeText(address.value);
          b.textContent="Copied";setTimeout(()=>b.textContent="Copy link",2000);
        }catch{address.hidden=false;address.focus();address.select();}
      });
      read(get<HTMLInputElement>("[data-scrub]"));
      status.textContent="WASM · 6,000 samples";
    }catch(error){
      if(rev!==revision)return;
      console.warn("Swing model",error);
      next={...reference,mode:spec.mode};display();
      setDrop(root,next.drop,false);root.dataset.spacing=String(next.spacing);
      panel.innerHTML=swing(runs,next.mode);
      // Keep the native replay usable while the engine is unavailable,
      // but retain the requested geometry and pulse spacing for Retry.
      const retry=document.createElement("button");
      retry.type="button";retry.dataset.retryRide="";
      retry.textContent=`Retry live run · ${spec.drop} mm`+
        (spec.mode==="zv"||spec.mode==="zvd"?` · ${spec.spacing} ms`:"");
      retry.addEventListener("click",()=>queue(spec));
      get("#pendulum .footline").append(retry);
      read(get<HTMLInputElement>("[data-scrub]"));
      status.textContent="Native replay · 150 mm · 388 ms";
    }finally{
      running=false;
      if(rev!==revision){clearTimeout(timer);timer=window.setTimeout(solve,0);}
      else{root.removeAttribute("aria-busy");play.disabled=panel.inert=false;}
    }
  }
  function follow(){
    const m=/^#ride-(short|wide|zv|zvd)-(\d{2,3})-(\d{3})$/.exec(location.hash);
    if(!m)return;
    const mode=m[1] as Shape,h=Number(m[2]),spacing=Number(m[3]);
    if(h<80||h>180||spacing<200||spacing>450)return;
    queue({mode,drop:h,spacing});openStudyLink(root);
  }
  const split=():Shape=>next.mode==="zv"?"zv":"zvd";
  get("[data-ride-reset]").addEventListener("click",()=>queue({...reference}));
  get("[data-match]").addEventListener("click",()=>{
    queue({...next,mode:split(),spacing:Math.round(halfPeriod(next.drop))});
  });
  drop.addEventListener("input",()=>queue({...next,drop:drop.valueAsNumber},95));
  gap.addEventListener("input",()=>queue({...next,mode:split(),spacing:gap.valueAsNumber},95));
  observer.observe(root);
  window.addEventListener("hashchange",follow);follow();
  return (mode:Shape)=>queue({...next,mode});
}
