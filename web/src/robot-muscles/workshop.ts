import {fingerPeak,fmt,icon,margin,openStudyLink} from "./charts";
import {account,areas,goal,key,parameters,radii,readDesign,start,threshold,tissues,volume,type Boundary,type Layout,type Tissue,type WindowLedger} from "./sizing";
import {timePercent,type Live,type Trace} from "./rig";
import {fit,playback} from "./instruments";
import {cutaway} from "./cutaway";
import {saveCard} from "./result-card";

const micro=(x:number)=>fmt(x*1e6,x>=1e-4?1:x>=1e-6?2:3);

function flow(ledger:WindowLedger){
  const {input,spring,motion,heat,residual}=account(ledger);
  const slices=[
    ["Heat",heat,"#ffa86f","Through damping"],
    ["Elastic",spring,"#77e3d3","In the spring"],
    ["Motion",motion,"#bda5ff","In the finger"]
  ] as const;
  // Each ribbon has the same thickness at both ends. Even a tiny kinetic
  // term has a separate number, so it can still be read at phone width.
  let y=65;
  const bands=slices.map(([name,v,color],i)=>{
    const t=84*v/input, a=y, b=36+73*i-t/2;y+=t;
    return `<path fill="${color}" fill-opacity=".82" d="M0 ${a}H48C190 ${a} 210 ${b} 356 ${b}H400v${t}h-44C210 ${b+t} 190 ${a+t} 48 ${a+t}H0Z"><title>${name} · ${micro(v)} µJ</title></path>`;
  });
  return `<div class="net-work"><span>Net work in</span><b>${micro(input)}<small> µJ</small></b><p>Muscle force</p></div>
   <svg viewBox="0 0 400 216" preserveAspectRatio="none" role="img" aria-label="Shares of net work going into damping, elastic storage and motion">${bands.join("")}</svg>
   <div class="split-work">${slices.map(([name,v,color,where])=>`<div style="--ink-color:${color}"><span>${name} <small>· ${where}</small></span><b>${micro(v)} µJ</b></div>`).join("")}</div>
   <p class="fit-residual"><span>Energy balance</span><b>${residual===0?"0":residual.toExponential(2)} J</b><span>absolute residual across ${ledger.steps.toLocaleString("en-US")} steps</span></p>`;
}

const cameras=[["wide","Assembly"],["fiber","Muscle"],["joint","Knuckle"],["tip","String"]] as const;
function dial(id:string,title:string,lo:number,hi:number,step:number,v:number,unit:string) {
  return `<label class="dial"><span>${title}</span><output>${v} ${unit}</output>
    <input type="range" aria-label="${title}" data-fit="${id}" min="${lo}" max="${hi}" step="${step}" value="${v}" style="--set:${100*(v-lo)/(hi-lo)}%"></label>`;
}
const isolate=`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 7 9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4"/></svg>`;

export function workshop(live:Live) {
  return `<section id="workshop" class="chapter lab" data-model-src="${live.model}" style="--chapter:#65eadc" aria-labelledby="shop-title"><div class="wrap">
    <div class="shop-intro"><div><p class="micro"><i class="joint on"></i> Design lab &nbsp; / &nbsp; One moving joint</p>
    <h2 class="d2" id="shop-title">How little muscle<br> <em>does it take?</em></h2></div>
    <p class="lede">Give a finger half a second to press a guitar string five times. Can it reach <b>1.5 mm</b> on the fifth push? Change the material, widen the tendon pulley or let FrankenSim search for the smallest muscle.</p></div>
    <div class="workbench">
      <div class="display">
        <div class="plate-nav">
          <div class="viewports" role="group" aria-label="Inspection view">${cameras.map(([id,label],i)=>`<button type="button" data-camera="${id}" aria-pressed="${i===0}">${label}</button>`).join("")}</div>
          <button type="button" data-spread aria-pressed="false">${isolate} <span>Explode</span></button>
        </div>
        <div class="specimen" data-viewer>
          <div data-cut></div>
          <canvas tabindex="0" role="img" aria-label="Rotatable 3D cutaway of an electric muscle turning a knuckle. Drag or use the arrow keys to rotate and Home to reset." hidden></canvas>
          <div data-draft hidden></div>
          <button type="button" data-measure aria-pressed="false" title="Show dimensions in side elevation">
            <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 14 14 2l8 8-12 12zM6 10l4 4m0-8 2 2m-9 5 2 2"/></svg>
            Measure
          </button>
          <span class="model-label" data-view-label>90 mm finger · Side elevation</span>
          <button type="button" data-recenter aria-label="Reset camera">${icon("reset")}</button>
        </div>
        <div class="reading-strip" aria-label="Current probe sample">
          <div><span>Finger travel</span><b data-tip>—</b></div><div><span>Tendon travel</span><b data-tendon>—</b></div>
          <div><span>Rotation</span><b data-angle>—</b></div>
          <button type="button" data-magnify aria-pressed="true" title="Toggle between actual travel and a magnified view">Motion ×4</button>
        </div>
        <div class="sample-rail">
          <button type="button" class="rig-play" data-stroke aria-label="Play five strokes in slow motion" disabled>${icon("play")}</button>
          <div data-ribbon><div data-ribbon-line></div><i></i><input aria-label="Inspect finger position over time" type="range" data-tick min="0" max="1999" value="0" disabled></div>
          <output data-seconds>0 ms</output>
        </div>
      </div>
      <div class="design-panel">
        <div class="shop-top"><b class="micro">FrankenSim · <span data-solve-state>WASM</span></b><button type="button" data-fit-retry hidden>Retry</button><button type="button" data-default>Reset ${icon("reset")}</button></div>
        <div class="shop-score"><div><span>Fifth peak</span><strong data-peak-fit>—</strong></div><div><span>Active volume</span><strong data-volume>5.00 <small>cm³</small></strong></div></div>
        <div class="fit-meter"><i></i></div>
        <p data-verdict aria-live="polite">Target &nbsp; 1.5 mm</p>
        <label class="fit-tissue">Muscle model
        <select data-grade aria-label="Muscle model">${Object.entries(tissues).map(([id,t])=>`<option value="${id}">${t.name} · ${Number((t.stress/1000).toFixed(2))} kPa</option>`).join("")}</select></label>
        ${dial("area","Bundle area",40,300,5,start.area,"mm²")}
        ${dial("radius","Pulley radius",12,24,.1,start.radius,"mm")}
        ${dial("lag","Response time",0,40,1,start.lag,"ms")}
        <button class="btn go" type="button" data-optimize>Find smallest muscle ${icon("go")}</button>
      </div>
      <div class="fit-status"><p data-size-note>The model follows the fingertip travel probe.</p>
        <div><button type="button" data-share-fit disabled>Copy design link</button>
          <button type="button" data-card-fit disabled>Save card ${icon("download")}</button>
          <a data-file-fit download hidden>Assembly ${icon("download")}</a></div>
        <span data-card-note role="status" hidden></span>
        <input data-shared-fit readonly aria-label="Link to this design" hidden>
      </div>
    </div>
    <div class="design-results" hidden>
      <div class="fit-head"><b class="micro">Minimum area at each radius · mm²</b><p data-seeking role="status"></p></div>
      <div class="radii" aria-label="Compare pulley sizes"></div>
      <div class="fit-head"><p class="fit-axis">Radius in mm · Select a bar to load the design.</p><a data-front-csv hidden download="pulley-comparison.csv">Results ${icon("download")}</a></div>
      <div data-recommendation></div>
    </div>
    <div class="work-flow" id="work">
      <div><p class="micro">From the solver · 500 ms</p><h3>Where did the work go?</h3>
        <p>Follow the mechanical work from the muscle to the joint. At the end of five presses, some remains in the spring and the moving finger. The damper converts the rest to heat.</p>
        <a data-energy-file hidden download="joint-energy.json">Download the energy ledger ${icon("download")}</a></div>
      <div data-accounts>Run the finger to see its energy ledger.</div>
    </div>
    <details class="method"><summary>Inside the model and the size search</summary><div>
      <p>The original finger experiment uses a 90 mm moment arm and a 50 mm muscle. The tendon pulls on a circular drum. At small angles a 1 mm pull produces 90/r mm of tip travel for radius r in mm. A larger pulley trades that travel for more force at the string.</p>
      <p>One equivalent mass of 8.975 g moves against the string, the joint and the muscle’s own stiffness. The other joints stay fixed. The string spans 652 mm at 70.205 N. Its two segments meet 100 mm from the bridge. The force cycles at 10 Hz. The response time sets the attenuation and phase of that force.</p>
      <p>Reference and low-stress muscles shorten 5% unloaded. The paired polar rods use the campaign’s 5.29% estimate. Changing area affects both force and stiffness. The search holds the moving mass fixed and counts active material only. Each assembly has 2,000 steps of 0.25 ms.</p>
      <p>We consider ${areas.length} sizes from 40 to 300 mm² in 5 mm² steps at ${radii.length} pulley radii, including the original 15.4 mm. An independent harmonic calculation picks the first size to try. The Rust engine then checks the fifth peak and tests the adjacent size to locate the crossing. The smallest passing volume wins. A tie favors the smaller pulley.</p>
      <p>The model keeps contact with the string. The cutaway illustrates the geometry and shows the calculated motion at actual or enlarged scale. The energy ledger measures net mechanical work. The next experiment adds electrical charge and lets the finger <a href="#touch">break contact</a>. You can also <a href="#yield">unroll this volume into film</a> to compare manufacturing options.</p>
    </div></details>
  </div></section>`;
}

function spark(trace:Trace){
  const hi=Math.max(2,...trace.y),lo=Math.min(0,...trace.y),y=(v:number)=>38-36*(v-lo)/(hi-lo);
  const points=[`0,${y(0)}`];
  for(let i=4;i<trace.steps;i+=5)points.push(`${4*timePercent(trace,i)},${y(trace.y[i]!).toFixed(2)}`);
  return `<svg viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true">
    <rect x="320" width="80" height="40" fill="#7cfff5" opacity=".075"/>
    <path stroke="#ffb872" stroke-width=".8" stroke-dasharray="4 4" d="M0 ${y(goal)}H400"/>
    <polygon fill="#75edcf19" points="${points.join(" ")} 400,${y(0)}"/>
    <polyline fill="none" stroke="#78fae3" stroke-width="1.5" points="${points.join(" ")}"/>
  </svg>`;
}
function boundary(row:Boundary) {
  const {x,peak}=row,ok=peak>=goal;
  const label=`${x.radius} mm pulley · ${ok?"Minimum area "+x.area+" mm²":"Target outside tested range"} · ${fingerPeak(peak)} mm travel`;
  return `<button type="button" class="size-column ${ok?"meets":"short"}" title="${label}" aria-label="${label}" aria-pressed="false">
    <span style="height:${100*x.area/300}%"><b>${ok?x.area:"×"}</b></span><em>${x.radius}</em></button>`;
}
export function connectWorkshop(onSize:()=>void){
  const root=document.getElementById("workshop")!;
  const get=<T extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<T>(s)!;
  const defaults=get<HTMLButtonElement>("[data-default]"),opt=get<HTMLButtonElement>("[data-optimize]");
  const retry=get<HTMLButtonElement>("[data-fit-retry]");
  const share=get<HTMLButtonElement>("[data-share-fit]"),address=get<HTMLInputElement>("[data-shared-fit]");
  const grade=get<HTMLSelectElement>("[data-grade]");
  const sliders=root.querySelectorAll<HTMLInputElement>("[data-fit]");
  const play=get<HTMLButtonElement>("[data-stroke]"),tick=get<HTMLInputElement>("[data-tick]");
  const mag=get<HTMLButtonElement>("[data-magnify]"),line=get("[data-ribbon] i");
  const src=get<HTMLAnchorElement>("[data-file-fit]"),ledger=get<HTMLAnchorElement>("[data-energy-file]");
  const results=get(".design-results"),bars=get(".radii"),progress=get("[data-seeking]");
  const choose=get("[data-recommendation]"),csv=get<HTMLAnchorElement>("[data-front-csv]");
  const {sample,portrait,showMotion}=cutaway(root);
  const card=get<HTMLButtonElement>("[data-card-fit]"),note=get("[data-card-note]");
  const state=get("[data-solve-state]"),verdict=get("[data-verdict]");
  let x={...start},valid:Layout|undefined,trace:Trace|undefined,mult=4,current=0;
  let request=0,answer=0,timer=0,busy=false,search=0,running=false,linkTimer=0;
  function inspect(i:number) {
    if(!trace||!valid)return;
    const mm=trace.y[i]!,angle=mm/90,t=trace.times[i]!*1000;
    current=i;
    get("[data-tip]").textContent=fmt(mm,3)+" mm";
    get("[data-tendon]").textContent=fmt(angle*valid.radius,3)+" mm";
    get("[data-angle]").textContent=fmt(angle*180/Math.PI,2)+"°";
    get("[data-seconds]").textContent=fmt(t,2)+" ms";
    tick.valueAsNumber=i;
    tick.setAttribute("aria-valuetext",fmt(t,2)+" ms, "+fmt(mm,3)+" mm");
    line.style.left=timePercent(trace,i)+"%";
    sample(mult*mm,valid.radius,valid.area);
  }
  const stop=playback(root,play,"the muscle in slow motion",p=>{
    if(trace)inspect(Math.round(p*(trace.steps-1)));
  });
  get("[data-measure]").addEventListener("click",()=>stop());
  play.addEventListener("click",showMotion);
  tick.addEventListener("input",()=>{
    showMotion();
    const q=tick.valueAsNumber;stop(q===Number(tick.max)?0:q/Number(tick.max));inspect(q);
  });
  mag.addEventListener("click",()=>{
    showMotion();
    mult=mult===4?1:4;
    mag.setAttribute("aria-pressed",String(mult===4));
    mag.textContent="Motion ×"+mult;
    inspect(current);
  });
  let filmArea=start.area;
  function display(){
    grade.value=x.tissue;
    for(const s of sliders){
      const n=x[s.dataset.fit as "radius"|"area"|"lag"];
      const unit=s.dataset.fit==="area"?"mm²":s.dataset.fit==="radius"?"mm":"ms";
      s.valueAsNumber=n;
      s.style.setProperty("--set",100*(n-Number(s.min))/(Number(s.max)-Number(s.min))+"%");
      s.parentElement!.querySelector("output")!.value=n+" "+unit;
      s.setAttribute("aria-valuetext",n+" "+unit);
    }
    get("[data-volume]").innerHTML=fmt(volume(x))+" <small>cm³</small>";
    if(filmArea!==x.area){filmArea=x.area;onSize();}
    for(const b of bars.querySelectorAll<HTMLButtonElement>("button"))b.setAttribute("aria-pressed",String(b.dataset.fitKey===key(x)));
    share.textContent="Copy design link";
    address.hidden=true;
  }
  function queue(delay=0) {
    observer.disconnect();
    request++;stop(0);
    play.disabled=tick.disabled=share.disabled=card.disabled=mag.disabled=true;src.hidden=ledger.hidden=note.hidden=retry.hidden=true;
    root.dataset.ready="loading";
    state.textContent="Solving…";display();clearTimeout(timer);
    timer=window.setTimeout(solve,delay);
  }
  async function solve(){
    if(busy||answer===request)return;
    const ticket=request,spec={...x};
    busy=true;
    try{
      const result=await fit(spec);
      if(ticket!==request)return;
      const energy=flow(result.ledger);
      valid=spec;trace=result.trace;
      const hit=trace.max>=goal;
      root.dataset.ready="live";root.dataset.goal=String(hit);
      state.textContent="WASM · "+trace.steps.toLocaleString("en-US")+" steps";
      get("[data-peak-fit]").innerHTML=fingerPeak(trace.max)+" <small>mm</small>";
      get(".fit-meter i").style.width=Math.min(100,trace.max*100/(goal*1.5))+"%";
      verdict.textContent=margin(trace.max,`the ${goal} mm target`);
      get("[data-size-note]").textContent=`${fmt(parameters(spec).strain*100)}% free contraction · 50 mm bundle · 10 Hz`;
      get("[data-ribbon-line]").innerHTML=spark(trace);
      get("[data-accounts]").innerHTML=energy;
      ledger.href="data:application/json;charset=utf-8,"+encodeURIComponent(JSON.stringify(result.ledger,null,2));
      src.href="data:text/plain;charset=utf-8,"+encodeURIComponent(result.fsim);
      src.download="finger-"+key(spec)+".fsim";ledger.download="energy-"+key(spec)+".json";
      src.hidden=ledger.hidden=false;
      play.disabled=tick.disabled=share.disabled=card.disabled=mag.disabled=false;
      address.value=new URL("#fit-"+key(spec),document.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href).href;
      inspect(trace.peakAt);
    }catch(error){
      if(ticket!==request)return;
      state.textContent="Paused";root.dataset.ready="paused";delete root.dataset.goal;
      retry.hidden=false;
      valid=trace=undefined;
      get("[data-peak-fit]").textContent="—";
      get(".fit-meter i").style.width="0";
      for(const el of root.querySelectorAll("[data-tip],[data-tendon],[data-angle],[data-seconds]"))el.textContent="—";
      get("[data-ribbon-line]").replaceChildren();line.style.left="0";
      get("[data-accounts]").textContent="Retry the solve to update the energy ledger.";
      get("[data-size-note]").textContent="Showing the design at rest.";
      sample(0,spec.radius,spec.area);
      verdict.textContent="Reconnect and retry to run these settings.";
      console.warn("Finger assembly",error);
    }finally{
      busy=false;answer=ticket;
      if(request!==ticket){clearTimeout(timer);timer=window.setTimeout(solve,0);}
    }
  }
  function finish(){
    running=false;
    opt.innerHTML="Find smallest muscle "+icon("go");
    results.removeAttribute("aria-busy");
  }
  function cancel(){
    search++;finish();results.hidden=true;bars.replaceChildren();
  }
  function apply(next:Layout) {
    if(next.tissue!==x.tissue||next.lag!==x.lag)cancel();
    x={...next};queue();
  }
  function renderFront(rows:Boundary[],base:Layout){
    const best=rows.filter(b=>b.peak>=goal).sort((a,b)=>a.x.area-b.x.area||a.x.radius-b.x.radius)[0];
    csv.href="data:text/csv;charset=utf-8,"+encodeURIComponent("model,lag_ms,radius_mm,area_mm2,peak_mm,meets_target,peak_at_previous_area_mm\n"+rows.map(({x,peak,smaller})=>[x.tissue,x.lag,x.radius,x.area,peak,peak>=goal,smaller??""].join(",")).join("\n")+"\n");
    csv.hidden=false;
    if(best){
      bars.querySelector(`[data-fit-key="${key(best.x)}"]`)?.classList.add("winner");
      const from=rows.find(b=>b.x.radius===15.4)!;
      const diff=100*(1-best.x.area/from.x.area);
      const delta=from.peak>=goal&&diff>0?` At the original 15.4 mm radius it takes ${fmt(volume(from.x))} cm³. The wider joint saves <b>${fmt(diff,0)}%</b> of the muscle.`:"";
      choose.innerHTML=`<p><b>${fmt(volume(best.x))} cm³</b> at a ${best.x.radius} mm radius reaches <b>${fingerPeak(best.peak)} mm</b>.${delta}</p>
        <button type="button" class="btn go" data-best>Load best design ${icon("up")}</button>`;
      get("[data-best]").addEventListener("click",()=>{apply(best.x);reveal();});
    }else{
      choose.innerHTML=`<p>Even the biggest bundle falls short at ${base.lag} ms. Try the faster 20 ms response with the same material.</p><button type="button" class="btn" data-faster>Search at 20 ms ${icon("go")}</button>`;
      get("[data-faster]").addEventListener("click",()=>{apply({...base,lag:20});void optimize();});
    }
  }
  const reveal=()=>get(".workbench").scrollIntoView({block:"start"});
  async function optimize(){
    if(running){cancel();return;}
    const ticket=++search,base={...x};
    const rows:Boundary[]=[];
    running=true;results.hidden=false;
    bars.replaceChildren();choose.replaceChildren();csv.hidden=true;
    results.setAttribute("aria-busy","true");
    opt.textContent="Stop search";
    progress.textContent="Testing the first radius…";
    results.scrollIntoView({block:"nearest"});
    let n=0;
    try{
      for(const radius of radii){
        const row=await threshold({...base,radius},async q=>{
          if(ticket!==search)throw Error("Stopped");
          const r=await fit(q,true);
          account(r.ledger);n++;
          return r.trace.max;
        });
        if(ticket!==search)return;
        rows.push(row);
        bars.insertAdjacentHTML("beforeend",boundary(row));
        const b=bars.lastElementChild as HTMLButtonElement;
        b.dataset.fitKey=key(row.x);
        b.setAttribute("aria-pressed",String(key(row.x)===key(x)));
        b.addEventListener("click",()=>{apply(row.x);reveal();});
        progress.textContent=`${tissues[base.tissue].name} · ${base.lag} ms · ${rows.length}/${radii.length} radii · ${n} Rust runs`;
      }
      renderFront(rows,base);
      const box=results.getBoundingClientRect();
      if(box.top<innerHeight&&box.bottom>0)results.scrollIntoView({block:"nearest"});
    }catch(error){
      if(ticket!==search)return;
      progress.textContent="Incomplete search. Reconnect and run again.";
      console.warn("Sizing",error);
    }finally{if(ticket===search)finish();}
  }
  for(const s of sliders)s.addEventListener("input",()=>{
    if(s.dataset.fit==="lag")cancel();
    x={...x,[s.dataset.fit!]:s.valueAsNumber};queue(80);
  });
  defaults.addEventListener("click",()=>{cancel();apply(start);});
  retry.addEventListener("click",()=>queue());
  grade.addEventListener("change",()=>apply({...x,tissue:grade.value as Tissue}));
  opt.addEventListener("click",()=>{void optimize();});
  card.addEventListener("click",async()=>{
    if(!trace||!valid)return;
    card.disabled=true;note.hidden=true;
    const ticket=request;
    try{
      await saveCard(valid,trace,portrait(trace.max,valid.radius,valid.area));
    }catch {
      if(ticket===request){note.textContent="Use Copy design link to share this result.";note.hidden=false;}
    }finally{if(ticket===request)card.disabled=false;}
  });
  share.addEventListener("click",async()=>{
    const url=address.value;clearTimeout(linkTimer);
    try {
      await navigator.clipboard.writeText(url);
      if(share.disabled||address.value!==url)return;
      share.textContent="Copied";
      linkTimer=window.setTimeout(()=>share.textContent="Copy design link",2200);
    }catch {
      if(share.disabled||address.value!==url)return;
      address.hidden=false;address.focus();address.select();
    }
  });
  const observer=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting))queue();
  },{rootMargin:"430px"});
  observer.observe(root);
  function follow(){
    const target=readDesign(location.hash);
    if(target){apply(target);openStudyLink(get(".workbench"));}
  }
  window.addEventListener("hashchange",follow);follow();
}
