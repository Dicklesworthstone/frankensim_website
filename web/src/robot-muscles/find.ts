import {icon} from "./charts";
import {records} from "./notebook";
import {assessments} from "./claims";
import {ideas} from "./ideas";

const lens=`<svg viewBox="0 0 24 24" class="i" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>`;
export const findButton=`<button type="button" class="find" aria-label="Search the study" aria-haspopup="dialog" aria-keyshortcuts="/ Control+K Meta+K">${lens}<span>Search</span><kbd>/</kbd></button>`;
export const finder=`<dialog class="finder" aria-label="Search Robot muscles">
  <div class="find-line">${lens}<input type="search" role="combobox" aria-label="Search experiments, designs, claims and EE" autocomplete="off" spellcheck="false" placeholder="Search the study…" aria-controls="matches" aria-expanded="true" aria-autocomplete="list" autofocus>
    <button type="button" aria-label="Close search"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg></button>
  </div>
  <p class="match-heading micro" role="status"></p>
  <div id="matches" role="listbox" aria-label="Study results"></div>
  <p class="find-examples">Try <button>polymer</button><button>ligament</button><button>2 kg</button><button>T-020</button></p>
  <p class="find-help"><span><kbd>↑</kbd> <kbd>↓</kbd> Move</span><span><kbd>Enter</kbd> Open</span><span><kbd>Esc</kbd> Close</span></p>
</dialog>`;

type Item={hash:string;title:string;detail:string;id:string;kind:string;color:string;image?:string};
// Six illustrated routes into the study when the box is empty.
const guide=[
  ["workshop","Build a muscle in 3D","Change the pulley and search for the smallest bundle.","Design","anatomy","finger 1.5 mm 20 ms 27% WASM model"],
  ["handover","Follow one recipe through three solvers","Turn polymer conversion into motion and grip.","Materials","film","frankenchemistry chemistry fchem polyurethane frankensim frankenrobotics network gel stacks"],
  ["contact-lab","Carry a vacuum cleaner","Move a 2 kg load from a pinch to a ledge.","Grip","grip","64 grasp wrench friction torque offset frankenrobotics squeeze"],
  ["run=finger.20.120~finger.20.100","Move the finger 20 mm along the string","Compare the same 20 ms muscle at two positions.","Touch","hand","guitar bridge 1.5 mm Rust WASM"],
  ["run=hold_step.300.100~hold_step.0.100","Steady a loaded arm","Compare a sudden handoff with a 300 ms ramp.","Arm","elbow","gravity hold elbow 2 kg rust wasm"],
  ["sensing","Weigh a load through voltage","Watch the carriage adjust to an extra 400 g.","Carry","carriage","2.4 kg electric estimate feedback mass"],
  ["live-finger","Play a guitar string at 10 Hz","Run the original finger assemblies in your tab.","Touch","","response delay polar rods rust wasm fsim"],
  ["design","Compare 25 ways to play a note","Sweep response time and distance from the bridge.","Touch","","grid search delay map"],
  ["fit-soft-20-230-80","Use 27% less muscle","Load the 4 cm³ design with a 23 mm pulley. Measure it in side view.","Design","","best minimum area volume sizing reference 80 mm2 20 ms 1.536 mm guitar"],
  ["work","Where did the work go?","Follow the energy into heat, motion and the spring.","Design","","ledger joules damping"],
  ["investigation","Three AI inventors, one hand","Follow the brief from independent ideas to peer review.","Study","","skills agents cass brennerbot ntm dueling idea wizards beads bv claude gemini codex modes of reasoning"],
  ["proposals","Compare designs and votes","See the sketches, scores and engineering tradeoffs.","Ideas","","23 proposals materials mechanisms 10 bench tests"],
  ["claims","Check 53 claims","Examine three rounds of criticism and revision.","Review","","modes of reasoning physics evidence"],
  ["memories","Explore the research graph","Follow 448 links between 187 Eidetic Engine records.","EE","","forecast archive notebook"],
  ["touch","Separate the fingertip from the string","Test two current pulses and watch for a second contact.","Touch","","release rebound damping pad dielectric charge heat"],
  ["materials","From a polymer to a pull","Explore the electrical and mechanical response of soft films.","Materials","","elastomer stack polar rods stress"],
  ["arm","Trace the load to the elbow","Trade tendon force for travel and explore a ribbed ligament.","Arm","","spring auxetic ribs negative poisson balance"],
  ["live-elbow","Take the weight off a latch","Run an elbow handoff at your own speed.","Arm","","gravity time ramp Rust WASM"],
  ["swing","Steer without the swing","Split one acceleration pulse into three.","Carry","","pendulum pivot shaping timing vibration"],
  ["ride-zvd-120-388","Retune a shorter pendulum","Try a 120 mm drop. Match the swing and compare the new residual.","Carry","","WASM 347 ms zvd input shaping pivot vibration"],
  ["carry","Drive a hand with current","Move a supported carriage 100 mm in two seconds.","Carry","","charge controller torque"],
  ["delay","Test the controller against delay","Explore 72 cases of sensor lag and load error.","Control","","feedback"],
  ["dwell","Hold still for a minute","Move charge between two muscles to correct drift.","Hold","","60 seconds leakage reserve"],
  ["evidence","Choose a first prototype","See the hardware tests the study points to.","Build","","plan measure"],
  ["yield","Unroll one muscle","Size the film and explore the $30 production target.","Build","","manufacturing price laminate square meter roll defect rate yield target cost 100 patches"],
  ["replay","Take the lab with you","Download the offline kit or replay an individual scene.","Files","","input source code json native cli rust wasm terminal command archive"],
] as const;
const normalize=(s:string)=>s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9.]+/g," ").trim();

function catalog(){
  const labs=guide.map(([hash,title,detail,kind,art,tags])=>({
    hash,title,detail,kind,id:"",color:"#70ecdb",tags,
    image:art?document.querySelector<HTMLImageElement>(`main img[src*="/${art}.webp"]`)?.src:""
  }));
  const concepts=Object.entries(ideas).map(([id,row])=>({
    hash:"idea-"+id,title:row[0]!,detail:row[1]!,kind:"Design",id,color:"#d1acff"
  }));
  return [...labs,...concepts,...assessments(),...records()].map((item:Item&{tags?:string})=>{
    const head=normalize(item.id+" "+item.title);
    return {item,head,words:head+" "+normalize([item.kind,item.detail,item.tags,item.id.replace("-","")].join(" "))};
  });
}
export function connectFinder(){
  const dialog=document.querySelector<HTMLDialogElement>(".finder")!;
  const input=dialog.querySelector("input")!,list=dialog.querySelector<HTMLElement>("#matches")!;
  const title=dialog.querySelector<HTMLElement>(".match-heading")!;
  const options=catalog();
  let active=-1;
  function select(i:number,scroll=false){
    const links=list.children;
    if(!links.length){input.removeAttribute("aria-activedescendant");return;}
    links[active]?.setAttribute("aria-selected","false");
    active=(i+links.length)%links.length;
    const el=links[active]!;
    input.setAttribute("aria-activedescendant",el.id);
    el.setAttribute("aria-selected","true");
    if(scroll)el.scrollIntoView({block:"nearest"});
  }
  function match(){
    const q=normalize(input.value),terms=q.split(" ");
    const rows=q?options.filter(o=>terms.every(t=>o.words.includes(t)))
      .sort((a,b)=>Number(b.head.includes(q))-Number(a.head.includes(q))):options.slice(0,6);
    title.textContent=!q?"Try an experiment":rows.length?rows.length+(rows.length===1?" result":" results"):"No match. Try a shorter phrase.";
    const items=rows.map(({item},i)=>{
      const a=document.createElement("a");
      a.href="#"+item.hash;a.id="match-"+i;a.tabIndex=-1;
      a.setAttribute("role","option");a.setAttribute("aria-selected","false");a.style.setProperty("--key",item.color);
      if(item.image){
        const thumb=document.createElement("img");
        thumb.src=item.image;thumb.alt="";a.append(thumb);
      }
      const info=document.createElement("span");
      for(const [tag,s] of [["small",[item.kind,item.id].filter(Boolean).join(" · ")],["b",item.title],["em",item.detail]] as const){
        if(!s)continue;
        const line=document.createElement(tag);
        line.textContent=s;info.append(line);
      }
      a.append(info);a.insertAdjacentHTML("beforeend",icon("go"));
      return a;
    });
    list.replaceChildren(...items);list.scrollTop=0;active=-1;select(0);
  }
  function open(){
    input.value="";match();dialog.showModal();input.focus();
  }
  document.querySelector(".top .find")!.addEventListener("click",open);
  dialog.querySelector(".find-line button")!.addEventListener("click",()=>dialog.close());
  dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
  dialog.querySelectorAll(".find-examples button").forEach(b=>b.addEventListener("click",()=>{
    input.value=b.textContent!;input.focus();match();
  }));
  input.addEventListener("input",match);
  list.addEventListener("click",e=>{
    const a=(e.target as Element).closest("a");
    if(!a||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
    dialog.close();
  });
  input.addEventListener("keydown",e=>{
    if(e.isComposing)return;
    if(e.key==="Escape")dialog.close();
    else if(e.key==="Enter")(list.children[active] as HTMLElement|undefined)?.click();
    else if(e.key==="ArrowDown")select(active+1,true);
    else if(e.key==="ArrowUp")select(active-1,true);
    else return;
    e.preventDefault();
  });
  window.addEventListener("keydown",e=>{
    if(dialog.open||e.isComposing||e.defaultPrevented||e.altKey)return;
    const target=e.target as HTMLElement;
    if((e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!target.closest("input,select,textarea,[contenteditable]"))||
        (e.key.toLowerCase()==="k"&&(e.metaKey||e.ctrlKey))){e.preventDefault();open();}
  });
}
