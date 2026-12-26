
import "../../static/site.js";
import data from "../../media/robot-muscles/runs.json";
import type { Run, Runs } from "./study";
import { fmt, heroPlot, heroStats, notes } from "./charts";
import { faces, handle, material, overlap, reach } from "./diagrams";
import { labs, type Lab, result } from "./panels";
import {connectRide} from "./tuning";
import type {Shape} from "./ride";
import { instruments, playback } from "./instruments";
import { position } from "./apparatus";
import { connectBook } from "./investigation";
import { connectDelay } from "./delay";
import { connectWorkshop } from "./workshop";
import { updateFilm } from "./laminate";
import { connectFinder } from "./find";
import { connectBridge } from "./bridge";
import { solve, type Solver } from "./grasp";
import { pads } from "./study";

const runs: Runs = Object.fromEntries((data.runs as unknown as Run[]).map(r => [r.id, r]));
const $ = <T extends HTMLElement = HTMLElement>(selector:string,scope:ParentNode=document) => scope.querySelector<T>(selector)!;
const value = (id:string) => $<HTMLInputElement>("#"+id).valueAsNumber;
const selected = (group:string) => $(`[data-select="${group}"] [aria-pressed="true"]`).dataset.option!;
const deck = $("#pulses");
const play = $<HTMLButtonElement>(".play",deck);
instruments();
connectWorkshop(updateFilm);
connectBook();
connectFinder();
connectDelay();

function read(input:HTMLInputElement) {
  const plot=input.closest<HTMLElement>(".plot")!, d=plot.dataset;
  const run=runs[d.run!]!, i=input.valueAsNumber;
  const sample=i+Number(d.start), v=run.lines[d.line!]![sample]!*Number(d.factor), ms=sample*run.stepMs;
  const time=d.secs==="true" ? fmt(ms/1000,2)+" s" : fmt(ms,ms%1?2:0)+" ms";
  const label=time+" · "+fmt(v,Number(d.digits))+" "+d.unit;
  const needle=$(".needle",plot);
  needle.style.left=(100*i/Number(input.max))+"%";
  $("b",needle).style.top=100*(Number(d.hi)-v)/(Number(d.hi)-Number(d.lo))+"%";
  $("[data-reading]",plot).textContent=label;
  const second=d.compare ? d.name+" "+fmt(run.lines[d.compare]![sample]!*Number(d.factor),Number(d.digits))+" "+d.unit:"";
  if(second) $("[data-secondary]",plot).textContent=second;
  if(d.line==="force") $("[data-faces]").innerHTML=faces(run,sample);
  const station=input.closest<HTMLElement>("[data-station]");
  if(station) position(station,run,d.line!,sample);
  input.setAttribute("aria-valuetext",label+" "+second);
}

const stopMotion=new Map<HTMLElement,(at:number)=>void>();
for(const root of document.querySelectorAll<HTMLElement>("[data-station]")) {
  const btn=$<HTMLButtonElement>("[data-animate]",root);
  const name=$(".options",root).getAttribute("aria-label")!.toLowerCase();
  stopMotion.set(root,playback(root,btn,name,p=>{
    const range=$<HTMLInputElement>("[data-scrub]",root);
    const index=Math.round(Number(range.max)*p);
    if(index===range.valueAsNumber) return;
    range.valueAsNumber=index;
    read(range);
  }));
}

const tuneRide=connectRide(runs,()=>stopMotion.get($("#swing"))!(0),read);
const stop=playback(deck,play,"fingertip contact in slow motion",position=>{
  const cursor=$<HTMLInputElement>("[data-scrub]",deck);
  cursor.valueAsNumber=Math.round(Number(cursor.max)*position);
  read(cursor);
});

let solver:Solver | undefined;
let selectedLimit:number|undefined;
let chosen="";
function setOption(group:string,id:string){
  document.querySelectorAll<HTMLButtonElement>(`[data-select="${group}"] button`).forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.option===id)));
}
function setValues(values:Record<string,number>){
  for(const [id,n] of Object.entries(values)) {
    const input=$<HTMLInputElement>("#"+id);
    input.valueAsNumber=n;
    adjust(input,false);
  }
}
connectBridge((run,c,expand,center)=>{
  solver=run;
  if(c) {
    selectedLimit=(expand?c.free:c.fixed).hold.minN;
    chosen=(c.chem?c.id+"% PU":fmt(c.volumeCM3)+" cm³")+" · "+(expand?"expanding":"fixed");
    setOption("support","pinch");setOption("pad","chosen");
    if(center)setValues({mass:2,offset:0,friction:.6});
  }
  updateGrip();
});
$("[data-steer]").addEventListener("click",()=>{
  setOption("support","ledge");
  setValues({mass:2,offset:20,span:60,acceleration:1});
  updateGrip();
  $("#contact").scrollIntoView({block:"center"});
});
function updateGrip() {
  const ledge=selected("support")==="ledge";
  const choice=selected("pad");
  const pad=choice==="fit"?1:0;
  const cap=choice==="chosen"&&selectedLimit!==undefined?selectedLimit:pads[pad]!.capacity;
  const mass=value("mass"),offset=value("offset"),mu=ledge ? .6 : value("friction");
  const span=ledge?value("span"):60, acceleration=ledge?value("acceleration"):0;
  $("#pad-controls").hidden=ledge;
  $("#seat-controls").hidden=!ledge;
  $("#contact").innerHTML=handle(mass,offset,mu,pad,ledge,span,acceleration,cap);
  if(!solver) return;
  const r=solve(solver,{grip:ledge?"shelf":"pinch",mass,offset:offset/1000,span:span/1000,mu,acceleration,limit:ledge?90:4*cap});
  const material=ledge?"Support below · μ 0.6":choice==="chosen"?chosen:pads[pad]!.name+" · expanding";
  $("[data-live-contact]").innerHTML=`<span class="micro">FrankenRobotics · Live</span>
    <strong>${r.ok?fmt(r.torque,3)+" N·m at the wrist":ledge?"Move the supports apart":"Increase the grip or add support"}</strong>
    <span>${material}</span>
    <small>${r.ok?`${fmt(r.normal)} N total normal force. ${ledge?"Both support reactions are nonnegative.":"Check each pad against its own limit too."}`:
        ledge?"This span needs another point of contact.":"The required squeeze exceeds the combined capacity of the pads."}</small>`;
}
function adjust(input:HTMLInputElement,recalculate=true) {
  const v=input.valueAsNumber;
  input.style.setProperty("--set",100*(v-Number(input.min))/(Number(input.max)-Number(input.min))+"%");
  $<HTMLOutputElement>("output",input.parentElement!).value=fmt(v,Number(input.dataset.precision))+input.dataset.unit;
  if(!recalculate) return;
  if(input.id==="stress") $("#response").innerHTML=material(v);
  else if(input.id==="registration") $("#lap").innerHTML=overlap(v);
  else if(input.id==="defect") updateFilm();
  else if(["mass","offset","friction","acceleration","span"].includes(input.id)) updateGrip();
  else $("#moment").innerHTML=reach(value("payload"),value("reach"),value("radius"));
}
document.addEventListener("input",event=>{
  const input=event.target;
  if(!(input instanceof HTMLInputElement)) return;
  if(input.hasAttribute("data-scrub")) {
    const station=input.closest<HTMLElement>("[data-station]");
    if(station) stopMotion.get(station)!(input.valueAsNumber===Number(input.max)?0:input.valueAsNumber/Number(input.max));
    if(deck.contains(input)) {
      stop(input.valueAsNumber===Number(input.max)?0:input.valueAsNumber/Number(input.max));
    }
    read(input);
  } else if(input.hasAttribute("data-precision") && input.closest(".dial") && !input.closest(".rig,.ride-settings")) adjust(input);
});
$("[data-center]").addEventListener("click",()=>{
  const offset=$<HTMLInputElement>("#offset");
  offset.value="0";
  adjust(offset);
});
document.querySelectorAll<HTMLElement>("[data-select]").forEach(group=>group.addEventListener("click",event=>{
  const button=(event.target as HTMLElement).closest<HTMLButtonElement>("button[data-option]");
  if(!button || button.getAttribute("aria-pressed")==="true") return;
  const key=group.dataset.select!, id=button.dataset.option!;
  group.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
  if(key==="film") {
    stop(0);
    $("[data-wave]",deck).innerHTML=heroPlot(runs,id);
    $("[data-peaks]",deck).innerHTML=heroStats(runs,id);
    $("[data-film-note]",deck).textContent=notes[id]!;
  } else if(key==="support"||key==="pad") updateGrip();
  else if(key==="motion") return tuneRide(id as Shape);
  else if(key in labs) $("[data-results]",group.parentElement!).innerHTML=result(runs,key as Lab,id);
  const station=group.closest<HTMLElement>("[data-station]");
  if(station) {
    stopMotion.get(station)!(0);
    read($<HTMLInputElement>("[data-scrub]",station));
  }
}));

const copy=$("[data-copy]");
const code=$(".cmd code");
let copyRevision=0;
// Results and note links are replaced whenever the selected case changes.
document.addEventListener("click",event=>{
  if(event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const link=(event.target as Element).closest<HTMLAnchorElement>("a");
  if(!link)return;
  if(link.matches('a[download][href^="/robot-muscles/inputs/"][href$=".json"]')){
    copyRevision++;
    code.textContent="frankensim --json system "+link.pathname.split("/").pop();
    copy.textContent="Copy";
    for(const a of document.querySelectorAll(".files a"))a.toggleAttribute("data-current",a.getAttribute("href")===link.getAttribute("href"));
  }else if(link.matches('a[href^="#"]')&&link.hash===location.hash&&
      /^#(run=|fit-|ride-|ee-|claim-|idea-|proposals$|claims$|memories$)/.test(link.hash)){
    // Browsers do not emit hashchange for a second visit to the same URL.
    event.preventDefault();
    window.dispatchEvent(new HashChangeEvent("hashchange",{oldURL:location.href,newURL:location.href}));
  }
});
copy.addEventListener("click",async()=>{
  // A permission prompt can outlive the command or a second copy attempt.
  const revision=++copyRevision;
  try {
    await navigator.clipboard.writeText(code.textContent!);
    if(revision!==copyRevision)return;
    copy.textContent="Copied";
    setTimeout(()=>{if(revision===copyRevision)copy.textContent="Copy";},2000);
  } catch {
    if(revision!==copyRevision)return;
    getSelection()?.selectAllChildren(code);
    copy.textContent="Selected";
  }
});

const sections = Array.from(document.querySelectorAll(".chapter"));
let current:IntersectionObserver;
function markChapter() {
  current?.disconnect();
  const y=Math.floor(innerHeight*.28);
  current=new IntersectionObserver(()=>{
    const section=sections.findLast(s=>s.getBoundingClientRect().top<=y);
    document.querySelectorAll<HTMLAnchorElement>(".top nav a[href^='#']").forEach(a=>{
      if(a.hash.slice(1)===section?.id) a.setAttribute("aria-current","location");
      else a.removeAttribute("aria-current");
    });
  },{rootMargin:`-${y}px 0px -${innerHeight-y-1}px 0px`});
  sections.forEach(s=>current.observe(s));
}
markChapter();
window.addEventListener("resize",markChapter);
