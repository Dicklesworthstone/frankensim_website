
import "../../static/site.js";
import data from "../../media/robot-muscles/runs.json";
import type { Run, Runs } from "./study";
import { fmt, heroPlot, heroStats, icon, notes } from "./charts";
import { faces, handle, material, overlap, reach } from "./diagrams";
import { labs, type Lab, result, swing } from "./panels";

const runs: Runs = Object.fromEntries((data.runs as unknown as Run[]).map(r => [r.id, r]));
const $ = <T extends HTMLElement = HTMLElement>(selector:string,scope:ParentNode=document) => scope.querySelector<T>(selector)!;
const value = (id:string) => $<HTMLInputElement>("#"+id).valueAsNumber;
const selected = (group:string) => $(`[data-select="${group}"] [aria-pressed="true"]`).dataset.option!;
const deck = $("#pulses");
const play = $<HTMLButtonElement>(".play",deck);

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
  input.setAttribute("aria-valuetext",label+" "+second);
}

let frame=0, pausedAt=0;
function stop(reset=false) {
  cancelAnimationFrame(frame);
  frame=0;
  if(reset) pausedAt=0;
  play.innerHTML=icon("play");
  play.title=pausedAt ? "Resume slow replay" : "Play slow replay";
  play.setAttribute("aria-label",play.title);
}
play.addEventListener("click",()=>{
  if(frame) return stop();
  const cursor=$<HTMLInputElement>("[data-scrub]",deck);
  play.innerHTML=icon("pause");
  play.title="Pause slow replay";
  play.setAttribute("aria-label",play.title);
  const t0=performance.now()-pausedAt;
  const step=(now:number)=>{
    pausedAt=Math.max(0, now-t0);
    cursor.valueAsNumber=Math.round(Number(cursor.max)*Math.min(1,pausedAt/6000));
    read(cursor);
    if(pausedAt>=6000) stop(true);
    else frame=requestAnimationFrame(step);
  };
  frame=requestAnimationFrame(step);
});
document.addEventListener("visibilitychange",()=>{ if(document.hidden && frame) stop(); });
new IntersectionObserver(entries=>{ if(!entries.at(-1)!.isIntersecting && frame) stop(); }).observe(deck);
window.addEventListener("scroll",()=>{if(frame)stop();},{passive:true});

function updateGrip() {
  const ledge=selected("support")==="ledge";
  $("#pad-controls").hidden=ledge;
  $("#contact").innerHTML=handle(value("mass"),value("offset"),value("friction"),selected("pad")==="fit"?1:0,ledge);
}
function adjust(input:HTMLInputElement) {
  const v=input.valueAsNumber;
  input.style.setProperty("--set",100*(v-Number(input.min))/(Number(input.max)-Number(input.min))+"%");
  $<HTMLOutputElement>("output",input.parentElement!).value=fmt(v,Number(input.dataset.precision))+input.dataset.unit;
  if(input.id==="stress") $("#response").innerHTML=material(v);
  else if(input.id==="registration") $("#lap").innerHTML=overlap(v);
  else if(["mass","offset","friction"].includes(input.id)) updateGrip();
  else $("#moment").innerHTML=reach(value("payload"),value("reach"),value("radius"));
}
document.addEventListener("input",event=>{
  const input=event.target;
  if(!(input instanceof HTMLInputElement)) return;
  if(input.hasAttribute("data-scrub")) {
    if(deck.contains(input)) {
      pausedAt=6000*input.valueAsNumber/Number(input.max);
      stop(pausedAt>=6000);
    }
    read(input);
  } else if(input.closest(".dial")) adjust(input);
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
    stop(true);
    $("[data-wave]",deck).innerHTML=heroPlot(runs,id);
    $("[data-peaks]",deck).innerHTML=heroStats(runs,id);
    $("[data-film-note]",deck).textContent=notes[id]!;
  } else if(key==="support"||key==="pad") updateGrip();
  else if(key==="motion") $("#pendulum").innerHTML=swing(runs,id);
  else if(key in labs) $("[data-results]",group.parentElement!).innerHTML=result(runs,key as Lab,id);
}));

const copy=$("[data-copy]");
copy.addEventListener("click",async()=>{
  const code=$(".cmd code");
  try {
    await navigator.clipboard.writeText(code.textContent!);
    copy.textContent="Copied";
    setTimeout(()=>{copy.textContent="Copy";},2000);
  } catch {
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
