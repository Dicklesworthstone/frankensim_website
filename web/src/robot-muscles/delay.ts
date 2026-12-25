import trial from "../../media/robot-muscles/rigs/control.json";
import {fmt,icon} from "./charts";
import {route} from "./study";

// Independent controller sweep from the campaign. Each group of eight varies
// the elastic modulus, gain and offset at a fixed mass and measurement delay.
const cases=trial.cases;
type Pass="initial"|"retimed";
const error=(i:number,k:Pass)=>Math.max(cases[i]![k].hand_mm,cases[i]![k].load_mm);
const largest=(k:Pass)=>cases.reduce((j,_,i)=>error(i,k)>error(j,k)?i:j,0);
const worst=largest("initial");
const count=(k:Pass)=>cases.filter((c,i)=>error(i,k)<1&&c[k].peak_V<=950&&c[k].accel<=1).length;
const pct=(n:number)=>fmt(100*(n-1),1)+"%";
function reading(i:number) {
  const c=cases[i]!;
  return `<span>${c.massKg} kg · ${c.delayMs} ms delay · stiffness ${pct(c.stiffnessRatio)} · gain ${pct(c.gainRatio)} · offset ${fmt(c.offsetV)} V</span>
    <b>${fmt(error(i,"initial"),3)} mm ${icon("go")} ${fmt(error(i,"retimed"),3)} mm</b>`;
}
function chart(k:Pass) {
  const x=(i:number)=>(i+.5)*10,y=(v:number)=>174-64*v;
  return `<svg viewBox="0 0 720 180" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 110h720M0 174h720M240 0v180M480 0v180" stroke="#dcfcff2a" fill="none"/>
    <path d="M0 110h720" stroke="#e9bd80" stroke-dasharray="6 6"/>
    ${cases.map((_,i)=>`<path d="M${x(i)} 174V${y(error(i,k))}" stroke="${error(i,k)>=1?"#ffb379":"#52e2c6"}" stroke-width="7" stroke-linecap="round"/>`).join("")}
  </svg>`;
}
export function delayStudy(){
  return `<figure class="delay-chart" id="delay">
    <figcaption><div><p class="micro">Controller study &nbsp; / &nbsp; ${cases.length} combinations</p><h3>Watch five outliers disappear.</h3></div>
    <p>Each bar shows the larger of the hand and payload errors. All five that cross 1 mm share two traits. The load is 1.6 kg and the reading arrives 8 ms late.</p></figcaption>
    <div class="filters" role="group" aria-label="Derivative filter duration">
      ${(["initial","retimed"] as const).map(k=>`<button type="button" data-filter="${k}" aria-pressed="${k==="initial"}">${k==="initial"?"30 ms filter":"Subtract the delay"} <b>${count(k)}/${cases.length}</b></button>`).join("")}
    </div>
    <div class="delays"><span>0 ms</span><span>4 ms</span><span>8 ms</span></div>
    <div class="delay-bars"><span>1 mm</span><div data-errors>${chart("initial")}</div>
    <i style="left:${100*(worst+.5)/cases.length}%"></i><input type="range" aria-label="Inspect a controller case" min="0" max="${cases.length-1}" value="${worst}"></div>
    <div class="delay-status"><div data-example>${reading(worst)}</div></div>
    <div class="footline"><span>Drag across the bars. Compare the original and retimed peak error in the same case.</span>
    <a href="${route}rigs/control.json" download>Results ${icon("download")}</a></div>
  </figure>`;
}
export function connectDelay() {
  const root=document.querySelector<HTMLElement>("#delay")!;
  const buttons=root.querySelectorAll<HTMLButtonElement>("[data-filter]");
  for(const b of buttons)b.addEventListener("click",()=>{
    for(const el of buttons)el.setAttribute("aria-pressed",String(el===b));
    root.querySelector("[data-errors]")!.innerHTML=chart(b.dataset.filter as Pass);
  });
  const input=root.querySelector("input")!, panel=root.querySelector<HTMLElement>("[data-example]")!;
  const inspect=()=>{
    const i=input.valueAsNumber;
    root.querySelector<HTMLElement>(".delay-bars i")!.style.left=100*(i+.5)/cases.length+"%";
    panel.innerHTML=reading(i);
    input.setAttribute("aria-valuetext",panel.innerText.replace("\n"," · ").replace("mm ","mm to "));
  };
  input.addEventListener("input",inspect);
  inspect();
}
