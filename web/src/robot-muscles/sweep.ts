import { fmt, icon } from "./charts";
import { rigNames, type Rig } from "./rig";

const points=[60,80,100,120,140];
const lags=[0,10,20,30,40];
const choices:Rig[]=["finger","rods_triple","mirror_strong"];
export const axes=lags.flatMap(ms=>points.map(point=>({ms,point})));
const cell=(value:number,index:number)=>{
  const {ms,point}=axes[index]!;
  const good=value>=1.5;
  const intensity=Math.min(1,Math.abs(value-1.5)/.72);
  return `<a href="#live-finger" data-test="${index}" data-value="${value}" class="${good?"yes":"no"}" style="--strength:${intensity.toFixed(3)}"
    aria-label="Inspect ${point} mm from the bridge at ${ms} ms, peak ${fmt(value,3)} mm, ${good?"meets":"below"} target">
    ${fmt(value,3)}${good?'<span aria-hidden="true">✓</span>':""}</a>`;
};
function matrix(peaks:number[]){
  return `<div class="sweep-grid"><span>ms</span>${points.map(x=>`<span>${x}</span>`).join("")}
    ${peaks.map((v,i)=>`${i%points.length?"":`<span>${axes[i]!.ms}</span>`}${cell(v,i)}`).join("")}</div>`;
}
const tally=(peaks:number[])=>`<strong>${peaks.filter(x=>x>=1.5).length} of ${axes.length}</strong> reach 1.5 mm`;
export function survey(peaks:number[]){
  return `<section id="design" class="survey" aria-labelledby="sweet">
    <div class="sweep-copy">
      <p class="micro"><i class="joint on"></i> Design search &nbsp; / &nbsp; 50,000 steps</p>
      <h2 id="sweet">Find the sweet spot.</h2>
      <p>Where should the finger land? The same string gives more as you move away from the bridge. Try five contact points at five response times.</p>
      <div class="sweep-form"><label><span>Muscle design</span><select data-sweep-design>${choices.map(id=>`<option value="${id}">${rigNames[id]}</option>`).join("")}</select></label>
      <button type="button" class="btn go" data-batch>Run ${axes.length} cases ${icon("go")}</button></div>
      <p class="sweep-state" role="status" data-sweep-state>FrankenSim · Reference grid computed in WebAssembly</p>
      <div class="sweep-bar" aria-hidden="true"><i></i></div>
    </div>
    <div class="sweep-panel">
      <div class="sweep-info"><b data-title>Reference</b><span data-tally>${tally(peaks)}</span></div>
      <div class="sweep-axis">Distance from bridge (mm) →</div>
      <div class="sweep-results">${matrix(peaks)}</div>
      <div class="sweep-tip"><p>Each cell shows peak travel in mm. Open one to inspect its live trace.</p><a data-grid-csv download="reference.csv">CSV ${icon("download")}</a></div>
    </div>
    <div class="sweep-pair"><span class="micro">Reference</span><p>At 20 ms, a shift of just 20 mm clears the target.
      <a class="overlay-runs" href="#run=finger.20.120~finger.20.100">Overlay both traces ${icon("up")}</a></p>
      <div><a href="#live-finger" data-compare-run="12">100 mm <b>${fmt(peaks[12]!,3)}</b></a>${icon("go")}<a href="#live-finger" data-compare-run="13">120 mm <b>${fmt(peaks[13]!,3)}</b></a></div>
    </div>
  </section>`;
}
type RunCell=(id:Rig,ms:number,point:number)=>Promise<number>;
export function connectSurvey(run:RunCell,inspect:(id:Rig,ms:number,point:number)=>void) {
  const root=document.querySelector<HTMLElement>("#design")!;
  const find=<T extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<T>(s)!;
  const choice=find<HTMLSelectElement>("[data-sweep-design]");
  const launch=find<HTMLButtonElement>("[data-batch]"),state=find("[data-sweep-state]");
  const grid=find(".sweep-results"),bar=find(".sweep-bar i"),csv=find<HTMLAnchorElement>("[data-grid-csv]");
  const setCSV=(id:Rig,values:number[])=>{
    const rows=values.map((p,i)=>[id,axes[i]!.ms,axes[i]!.point,p].join(","));
    csv.href="data:text/csv;charset=utf-8,"+encodeURIComponent(["design,response_ms,distance_mm,peak_mm",...rows].join("\r\n"));
    csv.download=id+"-grid.csv";
  };
  let showing:Rig="finger";
  setCSV(showing,Array.from(grid.querySelectorAll("a"),a=>Number(a.dataset.value)));
  root.addEventListener("click",e=>{
    const a=(e.target as Element).closest<HTMLAnchorElement>("[data-test],[data-compare-run]");
    if(!a || (e as MouseEvent).metaKey || (e as MouseEvent).ctrlKey)return;
    const pair=a.dataset.compareRun;
    const {ms,point}=axes[Number(pair??a.dataset.test)]!;
    inspect(pair?"finger":showing,ms,point);
  });

  let running=false, cancelled=false;
  async function sweep() {
    if(running) return;
    running=true;cancelled=false;
    const id=choice.value as Rig, name=rigNames[id], values:number[]=[];
    const t=performance.now();
    const cells=Array.from(grid.querySelectorAll<HTMLElement>("[data-test]"));
    choice.disabled=true;
    launch.textContent="Stop";
    state.textContent="Starting the Rust engine…";
    root.setAttribute("aria-busy","true");
    bar.style.width="0";
    try {
      for(const {ms,point} of axes){
        if(cancelled) break;
        const a=cells[values.length]!;
        a.classList.add("working");
        const peak=await run(id,ms,point);
        a.classList.remove("working");
        if(cancelled)break;
        values.push(peak);
        bar.style.width=100*values.length/axes.length+"%";
        state.textContent=`${name} · ${values.length} / ${axes.length} complete in this tab`;
      }
      if(cancelled) {
        state.textContent=`Stopped. Showing the last complete grid · ${rigNames[showing]}`;
        return;
      }
      showing=id;
      grid.innerHTML=matrix(values);
      find("[data-title]").textContent=name;
      find("[data-tally]").innerHTML=tally(values);
      setCSV(id,values);
      state.textContent=`${axes.length} cases · ${fmt((performance.now()-t)/1000,2)} s · Solved in this tab`;
    } catch(e) {
      state.textContent="Grid unchanged. Reconnect and run again.";
      console.warn("FrankenSim design search",e);
    } finally {
      root.removeAttribute("aria-busy");
      bar.style.width="0";
      for(const el of cells)el.classList.remove("working");
      choice.disabled=false;running=false;
      launch.innerHTML=`Run ${axes.length} cases ${icon("go")}`;
    }
  }
  launch.addEventListener("click",()=>{ if(running)cancelled=true; else void sweep(); });
  document.querySelector("[data-launch]")!.addEventListener("click",()=>{void sweep();});
}
