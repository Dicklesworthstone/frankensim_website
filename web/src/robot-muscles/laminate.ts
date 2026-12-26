import {dial,fmt,icon} from "./charts";
import {start} from "./sizing";

// R-013 / T-006. A 50 × 10 mm patch at 5 µm occupies 2.5 mm³.
// Screen before wiring. Surviving banks may be pooled across assemblies.
export function fabrication(area:number,defects:number) {
  const patches=area*50/2.5, squareMeters=patches*.0005;
  const accepted=(n:number)=>{
    const yieldFraction=(1-defects/100)**n;
    return {yieldFraction,limit:(30-12)*yieldFraction/squareMeters};
  };
  return {patches,squareMeters,whole:accepted(patches),bank:accepted(100)};
}

const number=(n:number)=>n.toLocaleString("en-US");
function usage(area:number) {
  const {patches,squareMeters}=fabrication(area,0);
  return `Spread the <b>${fmt(area*.05)} cm³</b> from your <a href="#workshop">finger design</a> into 5 µm film. That’s <b>${fmt(squareMeters)} m²</b> of overlap, or <b>${number(patches)} patches</b> measuring 50 × 10 mm each.`;
}
function output(area:number,defects:number) {
  const {patches,whole,bank}=fabrication(area,defects);
  const row=(name:string,n:number,v:typeof bank)=>{
    const y=v.yieldFraction*100;
    return `<div class="good-film">
      <div><b>${name}</b><span>${number(n)} patches at a time</span></div>
      <strong>${v.limit<.01?"&lt; $0.01":"$"+fmt(v.limit)}<small> / m²</small></strong>
      <div class="film-roll" aria-hidden="true"><i style="width:${y}%"></i></div>
      <span>${y<.1?"&lt; 0.1":fmt(y,1)}% usable film</span>
    </div>`;
  };
  const save=100*(1-whole.yieldFraction/bank.yieldFraction);
  return row("Test the whole muscle",patches,whole)+row("Test smaller sections",100,bank)
    +`<p>${defects===0?"With perfect film both methods use the same amount.":`Pooling good sections cuts expected film use by <b>${save>99.9?"over 99.9":fmt(save,1)}%</b> per finished muscle.`}</p>`;
}
export function laminate(){
  return `<div class="research" id="yield">
    <div class="essay"><p class="micro">Manufacturing · $30 target</p>
      <h3>Unroll one muscle.</h3>
      <p data-unroll>${usage(start.area)}</p>
      <p>Allow $12 for the drive and wiring. What if you could test smaller sections and keep the good ones?</p>
      ${dial("defect","Chance of a defect per patch",.1,0,.2,.01,"%",2)}
    </div>
    <div><p class="micro">Film price ceiling · $18 budget</p>
      <div data-allowance>${output(start.area,.1)}</div>
    </div>
  </div>
  <details class="method"><summary>How does the film budget work?</summary>
    <div><p>Set aside $12 for electronics and connections installed after testing. At 75% yield, a design with 1 m² of active overlap can spend $18 × 0.75 = $13.50 per m² of incoming film.</p>
    <p>In this example every patch independently has the same chance p of a defect. The usable fraction of film tested in groups of n patches is (1 − p)ⁿ. Multiply it by $18 and divide by the active area of one muscle to get the price ceiling.</p>
    <p>Only volume carries over from the finger model. This comparison assumes pooled inventory and perfect final assembly. Real designs also pay for labor, margins and section connections. <a href="#ee-T-006">Read the test plan ${icon("up")}</a></p></div>
  </details>`;
}
export function updateFilm(){
  const area=document.querySelector<HTMLInputElement>('[data-fit="area"]')!.valueAsNumber;
  const p=document.querySelector<HTMLInputElement>("#defect")!.valueAsNumber;
  document.querySelector("[data-unroll]")!.innerHTML=usage(area);
  document.querySelector("[data-allowance]")!.innerHTML=output(area,p);
}
