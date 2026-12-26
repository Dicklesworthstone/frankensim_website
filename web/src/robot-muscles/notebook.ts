/** Public study labels. The numbers retain their meaning within each series, including H-000. */
import snapshot from "../../media/robot-muscles/study-map.json";
import { ideas } from "./ideas";
import { icon, openStudyLink } from "./charts";
import { route } from "./study";
import { notes } from "./notes";

const links = snapshot.links.map(([a,b,s]):[string,string,boolean]=>{
  if(typeof a!=="string" || typeof b!=="string") throw Error("Missing study connection");
  return [a,b,s===1];
});
export const book = {...snapshot,links,files:snapshot.files as Record<string,number>,reviews:snapshot.reviews as Record<string,(number|null)[]>};
const series:[string,string,string][] = [
  ["Q","Brief","#faf4df"], ["P","Plan","#bbcadd"], ["B","Benchmark","#7ce2ff"], ["E","Source","#679dff"],
  ["I","Proposal","#b49bff"], ["H","Hypothesis","#f299ce"], ["T","Test","#ffc26b"], ["R","Result","#42e7ce"], ["D","Decision","#ecff8f"]
];
const labels:Record<string,string> = Object.fromEntries(Object.entries(ideas).map(([k,v])=>[k,v[0]!]));
function index(prefix:string, rows:string[], start=1){
  rows.forEach((s,i)=>{labels[prefix+"-"+String(start+i).padStart(3,"0")]=s;});
}
index("Q",["Can a quiet electric hand play a guitar and carry a vacuum?"]);
index("P",["How to compare candidate materials","First motion fixtures","Three independent slates and peer review","From polar rods to interacting groups",
  "Follow every load to the body","Cross-check the material shortlist","Check ten ways of transmitting force","Distinguish motion from heating",
  "Simulate the transfer between parts","Recover the original design brief","Index the competing designs","Replay a fingertip and elbow assembly",
  "Count energy in both directions","Plan a smoother path","Estimate load from terminal voltages","Budget the remaining charge"]);
index("B",["Define touch, support and speed","String tension and finger leverage","A 2 kg load at 300 mm","Travel under a 200 g weight"]);
index("E",["FrankenSim’s hand and contact models","Shape memory fabric and a clutch","Stroke of a commercial dielectric stack","Piezoelectric polypeptide films",
  "Field response of a thin helix film","Electrically active peptide gel","Programmable ferroelectric domains","Redox switching in a dry polymer",
  "Spin crossover at an interface","An ionoelastic holding surface","A foam that thickens under tension","Reciprocal effects in electrical materials",
  "Stiffness under electrical constraints","Electrocaloric actuator concepts","Hot twisted nylon bundles","A polymer piezoelectret",
  "Bound charge in prestin","Tension shifts the electrical response of hair cells","A sliding ferroelectric crystal","An elbow support mechanism",
  "Control of electroactive polymers","Variable gravity compensation","Charge localization in soft films","An example of actuator stack packaging"]);
index("H",["Separate fast motion from steady support","Two hinged polar rods","Switch the contact between fibers","Use charge to set force and stiffness",
  "A surface that flattens under tension","Reverse the field to extend first","Mirrored sliding ribbons","Pair two load-sensitive textures",
  "Read load from a quarter-pitch shift","Move the spring anchors together","Rigid grip or hanging pivot?"],0);
index("T",["Measure charge as the strip stretches","Switch between charge and voltage control","Watch contact area through a clear face","Cycle a loaded finger at 10 Hz",
  "Separate pickup, hold and steering","Count cost per useful cycle","Recheck reverse bias after aging","Compare opposite attachment points",
  "Compare a pad with a knuckle drive","Match opposite fields at one temperature","Apply the same load in different directions","Test passive textures first",
  "Compare electrical boundary conditions","Distinguish rotation from sliding","Watch release and rebound","Transfer the load onto the arm",
  "Sweep alignment and load split","Compare three ways to move the anchors","Measure force and capacitance together","Will the network leave enough stroke?",
  "How far off center can we grip?","Predict a pivot’s swing after stopping","Drive the carriage with two currents","Allow each film to expand",
  "Can a smoother move save voltage?","Infer a hidden mass from the drive","Compensate for charge leakage"]);
index("R",["A 10 Hz finger displaces the string","A 20 ms lag costs a fifth of the stroke","Polar rod alignment under thermal motion","Put the rod model under a load",
  "A gradual handoff reduces elbow dip","Charge needed in a 50 mm strip","Sensitivity to response speed","Stiffness at maximum pull",
  "Sizing a 5 cm³ strip","Charge cost of switching every site","Elbow motion and tendon leverage","Pickup alone costs 5.886 J for the load",
  "Film price and assembly yield","Reverse bias and tendon losses","Electrical recovery over a complete stroke","Tension separates two electrical peaks",
  "Sensitivity to the size of a switching group","Required leverage at the knuckle","A direct pad needs 1.896 N in the static test","Separate field range from direction",
  "Follow a 10 Hz command through a 5 ms delay","A hinge can imitate a sliding pair","Transfer of force across an overlap","Cancellation in mirrored strips",
  "Leakage changes the stiffness response","Tendon stretch consumes the angle budget","A smaller drum changes the holding force","An axial test can hide different motions",
  "Heating can mimic electrical coupling","Check two pulses against a second calculation","The faster pad touches twice","Spring balance depends on the payload",
  "A small alignment error opens the edges","Check the elbow transfer in FrankenSim","Replay the contact model","Discharge timing controls rebound",
  "Change the mounting conditions together","Compare releases across 81 mountings","Synchronize two moving anchors","Match angle to the transferred load",
  "Build the same capacitance from layers","Let the film spread sideways","Vary the mount with free expansion","Compare designs at equal starting force",
  "Two electrical laws in the same assembly","From conversion to strand density","The stiff network stops before contact","A passive energy bound includes rebound",
  "Size a softer stack from measured expansion","Four contact points need 32.7 N","Translate the wrist load to the elbow","Apply the simulated pad force to a handle",
  "Two larger designs pass both centered tasks","The front pair sets the offset limit","A displaced spring guide saves adjustment work","Shape the push to cancel residual swing",
  "Vary drop and damping in nine combinations","Scale the paired current drives","Run the expanding layer in FrankenSim","Transfer charge between the two sides",
  "Smooth the trajectory to reduce peak voltage","Use voltage to correct a 400 g surprise","A minute of hold with a leaking film","Moving outward adds elbow torque"]);
index("D",["Measure charge and real contact area first","Calibrate the finger before buying an array","Trace the load through release and support",
  "Give touch, lift, support and steering separate roles","Identify the mechanism behind the signal","Select the pad by its whole release cycle","Connect the complete investigation"]);
if(book.nodes.some(id=>!labels[id])) throw Error("Missing study label");

const family = (id:string)=>series.find(s=>s[0]===(id[1]==="-"?id[0]:"I"))!;
const featured:Record<string,[string,string,string]> = {
  ...notes,
  "Q-001":["Build a low-cost humanoid hand with electric muscles, tendons and ligaments. It should play an instrument and hold a vacuum cleaner quietly, without motors or fluid power. We chose 1.5 mm at 10 Hz and a 2 kg hold for 60 seconds as the two design tests.","live-finger","Run the first experiment"],
  "H-000":["A hand holding still does no external mechanical work. Its muscle can still burn power. Could a joint restraint take the weight while the electric tissue handles fine motion?","live-elbow","Run the handoff"],
  "H-004":["Raised ribs get thinner when pulled. A material with a negative Poisson ratio can fill the valleys between them as it stretches. Try two strips out of phase to distribute the load.","arm","See the load path"],
  "T-021":["Hold an object at its center, then shift its weight. The pinch can have enough total force while one end runs out of grip. Check both ends before sizing the pad.","contact-lab","Try an offset"],
  "R-054":["Two larger stacks can reach 32.7 N of combined squeeze. The smaller one has only 2.41 mm of room for a shift in load. The larger, stiffer one allows 0.95 mm.","contact-lab","Change the grip"],
  "R-057":["Across three load heights and three damping ratios the three-part command keeps the largest swing in the first second after stopping to 0.321°.","swing","Watch the pendulum"],
  "T-027":["The drive moves charge from one muscle to the other. Once the donor runs out, it can’t make up for the charge both layers have lost. How much time does that buy?","dwell","Watch the reserve"],
  "R-002":["The same string and tendon gave 1.738 mm with a fast pull and 1.405 mm with a 20 ms response time. Slide the lag control to find the crossing.","live-finger","Run the finger"],
  "R-005":["The load stays the same. Spreading the torque change over 300 ms cuts the modeled dip from 1.931° to 1.336°.","live-elbow","Try the handoff"],
  "R-031":["Reducing damping buys 0.09 mm of travel. On the way back the load catches up to the pad and makes a second contact. We made a clean release part of the goal.","touch","Inspect the rebound"],
  "R-053":["Both of the larger expanding designs can grip a centered load. Move it just a few millimeters and one pair of contacts takes most of the strain.","grip","Move the load"],
  "R-062":["The planned load was 2 kg. The real input was 2.4 kg. Estimating mass through voltage cut the peak tracking error from 7.137 to 0.274 mm.","sensing","Compare the traces"],
  "R-063":["The prediction was that even a tiny leak would cause drift. Moving up to 49.1 nA between the two stacks held the 60-second error to 0.156 mm.","hold","Try the minute hold"],
  "T-020":["Before running the network, we predicted that at 95% conversion even the lower stiffness estimate would exceed the pad’s 15.82 kPa reference. Follow R-046 and R-047 to the results.","materials","Explore the recipe"],
  "R-046":["The 95% network gave a phantom density of 255.70 mol/m³. Under the rubber elasticity assumption that implies 1,902 kPa. That number became the input to a mechanical test.","materials","Follow the handoff"],
  "R-047":["At 95% conversion the modeled pad moved 65.4 µm with free area and 33.2 µm with fixed area. Both left daylight across the 100 µm gap.","materials","Vary the conversion"],
  "R-056":["The same 100 mm trip produced a seven-degree residual in one command and less than a thousandth of a degree in another. The timing came from a pendulum’s half-period.","carry","Compare commands"],
  "R-061":["Planning the motion of both bodies together took the modeled peak from 1,212 to 944 V on the same pair of stacks.","shape","See the voltage"],
  "R-027":["At a 30 mm radius, three turns around a drum require a 5.43 N tail force. A previous 4.07 N estimate used the geometry of the 40 mm arm.","arm","Change the leverage"],
  "D-007":["We ended up with four different jobs for a single hand. Follow the linked decisions to the experiments behind each one.","evidence","See the designs"],
};
const stops = [["T-020","Polymer"],["R-031","Double tap"],["R-053","Grip"],["R-062","Hidden load"],["R-063","Hold"]];
const lookup = (id:string)=>book.links.flatMap(([a,b,s])=>a===id?[{key:b,direction:s?"supports":"related"}]:b===id?[{key:a,direction:s?"supported by":"related"}]:[]);
const ordered = series.flatMap(([familyKey])=>book.nodes.filter(id=>family(id)[0]===familyKey).sort());
function reading(id:string) {
  const [detail,target,action]=featured[id]??[ideas[id]?.[1],"idea-"+id,"Open the concept sketch"];
  if(!detail||!target||!action)throw Error("Missing public note for "+id);
  const href=target.startsWith("https://")?target:"#"+target;
  return {title:labels[id]!,detail,href,action};
}
export function records(){
  return ordered.map(id=>({hash:"ee-"+id,kind:"EE · "+family(id)[1],id,color:family(id)[2],...reading(id)}));
}
export function publicGraph(){
  return {...snapshot,readings:Object.fromEntries(ordered.map(id=>[id,reading(id)]))};
}
function point(k:number,r:number) {
  const radians = 2*Math.PI*k/ordered.length - Math.PI/2;
  return [r*Math.cos(radians),r*Math.sin(radians)].map(x=>Number(x.toFixed(1))).join(",");
}
const xy = (id:string,r=220)=>point(ordered.indexOf(id),r);

export function network(selected:string){
  const neighbors = new Set(lookup(selected).map(n=>n.key));
  const nodeColor = family(selected)[2];
  const lines = [false,true].map(active=>{
    let d="";
    for(const [a,b] of book.links) {
      if((a===selected||b===selected)!==active) continue;
      d+=`M${xy(a)}C${xy(a,114)} ${xy(b,114)} ${xy(b)}`;
    }
    return `<path d="${d}" stroke="${active?nodeColor:"#68ccef"}" stroke-width="${active?1.4:.6}" opacity="${active?.87:.19}" fill="none"/>`;
  }).join("");
  const nodes=ordered.map((id,i)=>{
    const hot=neighbors.has(id), on=selected===id, c=family(id)[2];
    return `<g transform="translate(${point(i,220)})" fill="${c}" data-memory="${id}"><title>${id} · ${labels[id]}</title>
      ${on||hot?`<circle r="${on?14:9}" opacity=".23"/>`:""}<circle r="${on?7:hot?4.4:2.38}" ${on?'stroke="#fff" stroke-width="2"':""}/></g>`;
  }).join("");
  const tracks=series.map(([key,,color])=>{
    const start=ordered.findIndex(id=>family(id)[0]===key),n=ordered.filter(id=>family(id)[0]===key).length;
    return `<path d="M${point(start-.2,235)} A235 235 0 0 1 ${point(start+n-.8,235)}" stroke="${color}" stroke-width="4.5" fill="none"/>`;
  }).join("");
  return `<svg aria-hidden="true" viewBox="-248 -248 496 496" class="constellation">
    <circle r="216" fill="#082029" opacity=".6"/><circle r="194" fill="none" stroke="#addfff38" stroke-dasharray="1 6"/>
    ${lines}${tracks}${nodes}<circle class="orbit" r="221" fill="none" stroke="transparent" stroke-width="48"/></svg>`;
}
export function inspect(id:string) {
  const {title,detail,href,action}=reading(id),links=lookup(id);
  return `<article class="memory" style="--tag:${family(id)[2]}">
    <div class="memory-id">${id} <i></i> ${family(id)[1]}${book.files[id]?`<span>${book.files[id]} file${book.files[id]===1?"":"s"}</span>`:""}</div>
    <h4>${title}</h4>
    <p>${detail}</p>
    <div class="read-actions"><a class="inline" href="${href}">${action} ${icon(href.startsWith("#")?"go":"out")}</a>
      <button type="button" data-copy-note>Copy note link</button></div>
    <input hidden readonly aria-label="Link to this note" data-note-address>
    <div class="connections"><h5>${links.length} connection${links.length===1?"":"s"}</h5>
    ${links.map(n=>`<button type="button" data-memory="${n.key}"><b style="color:${family(n.key)[2]}">${n.key}</b> <span>${n.direction!=="related"?n.direction+" · ":""}${labels[n.key]}</span>${icon("go")}</button>`).join("")}</div>
  </article>`;
}
export const initial="T-020";
export function atlas() {
  return `<div class="book-intro"><div><span class="micro">Eidetic Engine &nbsp;/&nbsp; ee</span><h3>Follow a prediction into the lab.</h3></div>
    <p>We wrote down forecasts before running a test, then linked each result to its inputs and the decision it changed. Pick a dot or follow a connection through the study.</p></div>
    <div class="atlas-body">
    <div class="cosmos"><div class="const-title">${book.nodes.length} records · ${book.links.length} links · ${Object.values(book.files).reduce((x,y)=>x+y,0)} artifacts</div>
      <div data-orbit>${network(initial)}</div>
      <div class="series-key">${series.map(([,name,c])=>`<span><i style="background:${c}"></i>${name}</span>`).join("")}</div>
    </div>
    <div class="explore-map">
      <div class="tours">${stops.map(([key,name])=>`<button type="button" data-memory="${key}" aria-pressed="${key===initial}">${name}</button>`).join("")}</div>
      <label class="choose"><select aria-label="Explore all 187 records" data-record>${ordered.map(id=>`<option value="${id}" ${id===initial?"selected":""}>${id} · ${labels[id]}</option>`).join("")}</select></label>
      <div data-inspector aria-live="polite">${inspect(initial)}</div>
    </div></div>
    <div class="trail-footer"><p>Beads tracked the next experiment. In EE, <code>remember</code> saved the forecast, <code>memory link</code> attached results and <code>graph export</code> supplied these connections. Labels are condensed for this edition.</p>
      <a download href="${route}study-map.json">Study graph JSON ${icon("download")}</a></div>`;
}

export function connectMap(root:HTMLElement) {
  const list=root.querySelector<HTMLSelectElement>("[data-record]")!;
  const orbit=root.querySelector<HTMLElement>("[data-orbit]")!;
  const panel=root.querySelector<HTMLElement>("[data-inspector]")!;
  function show(id:string,navigate=false) {
    const hash="#ee-"+id;
    if(navigate&&location.hash!==hash)history.pushState(history.state,"",hash);
    list.value=id;
    panel.innerHTML=inspect(id);
    orbit.innerHTML=network(id);
    root.querySelectorAll<HTMLButtonElement>(".tours button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.memory===id)));
  }
  list.addEventListener("change",()=>show(list.value,true));
  panel.addEventListener("click",async e=>{
    const b=(e.target as Element).closest<HTMLButtonElement>("[data-copy-note]");
    if(!b)return;
    const address=panel.querySelector<HTMLInputElement>("[data-note-address]")!;
    address.value=new URL("#ee-"+list.value,document.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href).href;
    try{
      await navigator.clipboard.writeText(address.value);
      b.textContent="Link copied";setTimeout(()=>b.textContent="Copy note link",2000);
    }catch{address.hidden=false;address.focus();address.select();}
  });
  const locate=(e:MouseEvent)=>{
    const box=orbit.getBoundingClientRect(), x=e.clientX-box.left-box.width/2, y=e.clientY-box.top-box.height/2;
    const t=Math.atan2(x,-y)/(2*Math.PI);
    return ordered[Math.round((t+1)*ordered.length)%ordered.length]!;
  };
  orbit.addEventListener("pointermove",e=>{
    if(!(e.target as Element).matches(".orbit")) return;
    const id=locate(e);
    orbit.title=id+" · "+labels[id];
  });
  root.addEventListener("click",e=>{
    const el=e.target as Element;
    const item=el.closest<HTMLElement>("[data-memory]");
    const id=el.matches(".orbit")?locate(e):item?.dataset.memory;
    if(!id) return;
    const restore=!!item&&panel.contains(item);
    show(id,true);
    if(restore) list.focus({preventScroll:true});
    const top=panel.getBoundingClientRect().top;
    if(top<80||top>innerHeight*.7)openStudyLink(list,"center");
  });
  return show;
}
