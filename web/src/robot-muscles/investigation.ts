import { conceptIds, ideas, materials, mechanisms } from "./ideas";
import { atlas, book, connectMap } from "./notebook";
import { audits, connectClaims } from "./claims";
import { sketch } from "./sketches";
import { icon } from "./charts";

const reviewers=["Claude Opus 5.6","Gemini Neon","Codex"];
const names=["Opus","Neon","Codex"];
const colors=["#ffb47d","#b79bff","#54e6e5"];
const groups=["Materials","Mechanisms","Bench tests"];
const roster=[conceptIds.slice(0,materials.length),conceptIds.slice(materials.length,materials.length+mechanisms.length),conceptIds.slice(materials.length+mechanisms.length)];
const initial=["CCM2","COD3","A1"];
const why:Record<string,string>={
  CCM2:"Review cut the estimate from 250 to 137 kPa. The more interesting idea was a ligament with valleys that rise under tension, bringing the whole surface into contact.",
  AGYM3:"The widest split in the review. How deep does the switch reach? The team moved it from fast strokes to occasional adjustments.",
  COD3:"The highest average. Bracing the arm against the body changes the task. We kept that insight and looked for a way to put the load directly on the hand’s structure.",
  CCM5:"The top material score went to a way of holding still. That pointed toward using different parts for a rapid stroke and a long hold.",
  AGY4:"A force measured at zero motion and a stroke measured with zero load are opposite ends of a curve. Plot the whole curve before sizing the muscle.",
  COD5:"A reviewer used the wrong tendon radius. Recomputing the smaller arm moved the tail force from 4.07 N to 5.43 N.",
  A1:"This comparison shaped the two-mass fingertip. It lets the string move independently and the pad break contact cleanly.",
};
const short:Record<string,string>={
  AGYM1:"Shape-changing helix",CCM1:"Cooling memory foil",CODM1:"Charge-driven fold",AGYM4:"Charged pairs",
  AGY5:"Spring reservoir",COD5:"Wrap and clamp",AGY3:"Dry zipper",AGY4:"Flexure and film",COD1:"Piezo stack",COD4:"Nickel titanium",AGY1:"Expanding column",
  M1:"Replaceable tape",M2:"Shear strap",A3:"Posture adjustment",AGYM2:"Tilted network",CCM4:"Taut relaxor",CCM5:"Polarized latch",CODM2:"Crossed fields",
};
const author=(id:string)=>id.startsWith("CC")?0:id.startsWith("AGY")?1:2;
const marker=(i:number)=>`<i style="--tone:${colors[i]}"></i>`;
function proposal(id:string) {
  const [title,copy]=ideas[id]!;
  const scores=book.reviews[id];
  return `<div class="diagram-paper"><span>${id} &nbsp; / &nbsp; Concept sketch</span>${sketch(id)}</div>
    <div class="case-copy"><span class="byline">${scores?`${marker(author(id))}${reviewers[author(id)]} · proposal`:"Follow-up comparison"}</span>
      <h4>${title}</h4><p>${copy}</p>
      ${scores?`<div class="scores">${scores.map((n,i)=>n==null?"":`<div>${marker(i)}${names[i]} <b>${n}</b></div>`).join("")}<small>out of 1,000</small></div>`:""}
      ${why[id]?`<p class="turn">${why[id]}</p>`:""}
      <button type="button" class="inline" data-trail="${id}">Follow ${id} in EE ${icon("go")}</button>
    </div>`;
}
function shortlist(group:number,id:string){
  const groupIds=roster[group]!;
  const review=group!==2;
  return `<div class="mobile-pick"><button type="button" data-move="-1" aria-label="Previous idea">${icon("go")}</button>
    <label class="choose"><select data-full-list aria-label="Choose a proposal">${groupIds.map(k=>`<option value="${k}" ${k===id?"selected":""}>${k} · ${short[k]??ideas[k]![0]}</option>`).join("")}</select></label>
    <button type="button" data-move="1" aria-label="Next idea">${icon("go")}</button></div>
    <div class="rankings"><div class="axis-title">${review?`<span>Peer scores</span><span>0</span><span>500</span><span>1,000</span>`:"<span>What to compare next</span>"}</div>
    ${groupIds.map(k=>{
      const scores=book.reviews[k];
      const s=scores?.filter((n):n is number=>n!=null)??[];
      const start=Math.min(...s)/10,width=(Math.max(...s)-Math.min(...s))/10;
      return `<button type="button" data-proposal="${k}" aria-pressed="${k===id}"><span>${short[k]??ideas[k]![0]}</span>
        ${scores?`<span class="dumbbell"><b style="left:${start}%;width:${width}%"></b>
          ${scores.map((n,i)=>n==null?"":`<i title="${names[i]} · ${n}" style="--tone:${colors[i]};left:${n/10}%"></i>`).join("")}</span>`:`<small>${k} &nbsp; →</small>`}</button>`;
    }).join("")}</div>
    ${review?`<div class="reviewers">${names.map((name,i)=>`<span>${marker(i)}${name}</span>`).join("")}</div>`:""}`;
}
function debate(){
  return `<div class="book-intro"><div><span class="micro">Dueling Idea Wizards</span><h3>Which ideas would you back?</h3></div>
    <p>Claude Opus 5.6, Gemini Neon and Codex worked independently, then scored each other’s designs before the inventors could respond. Pick an idea to see the tradeoff behind its score.</p></div>
    <div class="debate"><div class="proposals">
      <div class="facets" role="group" aria-label="Design family">${groups.map((g,i)=>`<button type="button" data-group="${i}" aria-pressed="${i===0}">${g} <b>${roster[i]!.length}</b></button>`).join("")}</div>
      <div data-rankings>${shortlist(0,initial[0]!)}</div>
    </div><div class="proposal" aria-live="polite">${proposal(initial[0]!)}</div></div>
    <div class="trail-footer"><p><b>42 peer scores.</b> A longer line means more disagreement. Each reviewer had 300 points for originality and small-team fit, 300 for physics and reset, 200 for cost and testability, and 200 for useful quiet motion or support. Four ideas received one score.</p></div>`;
}
const views=[["proposals","23","Ideas","Compare the designs"],["claims","53","Claims","Examine the reasoning"],["memories","187","EE records","Explore the study graph"]];
const journey=[
  ["BrennerBot + NTM","One brief, three independent sessions. Could the material that moves a finger also hold an arm still?","Read the brief","ee-Q-001","#94cdff",
    "M8 8h16v16H8zM10 12h12M11 17h3m-3 3h7M16 24v7m-10 0h20M6 31v5m10-5v5m10-5v5"],
  ["Dueling Idea Wizards","Two reviewers scored the same material 320 and 667. The disagreement led to a more precise job for it.","See the split vote","idea-AGYM3","#5cebd4",
    "M3 12h26M3 22h26M3 32h26M8 9v6m11 4v6m-6 4v6M24 9v6M12 19v6m13 4v6"],
  ["Modes of Reasoning","Could a smaller joint change the answer? Ten millimeters turned a 4.07 N holding force into 5.43 N.","Check the calculation","claim-3-9","#ffc078",
    "M16 7a12 12 0 1 0 12 12A12 12 0 0 0 16 7Zm0 6a6 6 0 1 0 6 6 6 6 0 0 0-6-6ZM16 19l9-9M1 31h15m0-6h14"],
  ["Eidetic Engine","We saved predictions before running experiments. Follow the links from a polymer recipe to a choice of grip.","Trace a forecast","ee-T-020","#c1a4ff",
    "M5 11l11 9 11-9M5 31l11-11 11 11M5 15v12M27 15v12"],
] as const;
const process=`<ol class="journey">${journey.map(([title,copy,action,hash,color,d],i)=>`<li style="--tone:${color}">
  <div><svg viewBox="0 0 32 42" aria-hidden="true"><path d="${d}"/>${i===3?[[5,11],[27,11],[16,20],[5,31],[27,31]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3"/>`).join(""):""}</svg>
  <span class="micro">0${i+1}</span></div><h3>${title}</h3><p>${copy}</p>
  <a href="#${hash}">${action} ${icon("go")}</a></li>`).join("")}</ol>`;
export function investigation(){
  return `<section id="investigation" class="chapter" style="--chapter:#a2c1ff" aria-labelledby="investigation-heading"><div class="wrap">
    <div class="opener"><p class="micro"><i class="joint on"></i>Inside the investigation</p>
    <h2 class="d2" id="investigation-heading">Three AI inventors. <em>One hand.</em></h2>
    <p class="lede">A guitar string needs a fast, quiet touch. A vacuum cleaner needs steady support. We ruled out motors, hydraulics and pneumatics, then gave three inventors the same two jobs.</p></div>
    ${process}
    <div class="story" id="notebook">
    <div class="archive-tabs" role="group" aria-label="Explore the investigation">
      ${views.map(([k,n,t,action],i)=>`<button type="button" aria-pressed="${i===0}" aria-controls="${k}" style="--tone:${["#6ce9ec","#ffc476","#bfa7ff"][i]}" data-view="${k}">
        <strong>${n}</strong><span>${t}<small>${action}</small></span>${icon("down")}</button>`).join("")}
    </div>
    <div id="proposals" class="sheet">${debate()}</div>
    <div id="claims" class="sheet" hidden>${audits()}</div>
    <div id="memories" class="sheet" hidden>${atlas()}</div>
    </div>
    <details class="method"><summary>From one design brief to a replayable experiment</summary>
    <div class="workflow">
      <div><b>Recover the design brief</b><p>We used <code>cass</code> to return to the original conversation about FrankenSim’s classical guitar. The brief asked for quiet electric tissue that could also carry a vacuum. We chose a 10 Hz push and a one-minute hold so every proposal faced the same two tests.</p></div>
      <div><b>Give each inventor a separate workspace</b><p>BrennerBot gave the team a shared question and a rule. Name a test that could overturn your idea. NTM ran the three agents in separate panes. Dueling Idea Wizards kept the proposals independent until peer review.</p></div>
      <div><b>Let the criticism change the design</b><p>The auxetic film’s estimated stress went from 250 to 137 kPa after review. That critique suggested a better use for sideways expansion. What if stretching a ligament raised tiny valleys between its ribs, creating a larger gripping surface just when a load arrived?</p></div>
      <div><b>Test the new idea first</b><p>Modes of Reasoning separated the surface geometry from the electrical effect. Watch contact area through a clear plate, then vary the electric field. Beads tracked the experiments and <code>bv</code> identified which tests unlocked the next decisions.</p></div>
      <div><b>Keep the forecast intact</b><p>In Eidetic Engine, <code>ee remember</code> saved the prediction before the run. We added the outcome as its own record. <code>ee memory link</code> connected the two, including outcomes that surprised us.</p></div>
      <div><b>Change one input and run again</b><p>The browser uses the same Rust assembly runtime and material pack as the reference comparison. Move the finger along the string and the input stiffness changes. Follow the resulting displacement in the probe CSV or download the edited <code>.fsim</code> assembly.</p></div>
    </div></details>
  </div></section>`;
}

export function connectBook() {
  const root=document.querySelector<HTMLElement>("#notebook")!;
  const list=root.querySelector<HTMLElement>("[data-rankings]")!;
  const show=connectMap(root.querySelector<HTMLElement>("#memories")!);
  connectClaims(root);
  function press(key:string,val:string) {
    root.querySelectorAll<HTMLButtonElement>("[data-"+key+"]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset[key]===val)));
  }
  function view(name:string) {
    press("view",name);
    root.querySelectorAll<HTMLElement>(".sheet").forEach(el=>el.hidden=el.id!==name);
  }
  let group=0,current=initial[0]!;
  function select(id:string){
    current=id;
    const full=root.querySelector<HTMLSelectElement>("[data-full-list]")!;
    full.value=id;
    press("proposal",id);
    root.querySelector<HTMLElement>(".proposal")!.innerHTML=proposal(id);
  }
  root.addEventListener("click",e=>{
    const b=(e.target as Element).closest<HTMLButtonElement>("button");
    if(!b) return;
    const k=b.dataset;
    if(k.view) view(k.view);
    if(k.group){
      group=Number(k.group); press("group",k.group);
      list.innerHTML=shortlist(group,initial[group]!);
      select(initial[group]!);
    }
    if(k.proposal) select(k.proposal);
    if(k.move) {
      const ids=roster[group]!;
      select(ids[(ids.indexOf(current)+Number(k.move)+ids.length)%ids.length]!);
    }
    if(k.trail) {
      view("memories"); show(k.trail);
      root.querySelector<HTMLButtonElement>('[data-view="memories"]')!.focus({preventScroll:true});
      root.scrollIntoView({block:"start"});
    }
  });
  list.addEventListener("change",e=>{if(e.target instanceof HTMLSelectElement)select(e.target.value);});
  function follow() {
    const hash=location.hash.slice(1);
    const record=hash.startsWith("ee-")?hash.slice(3):"";
    const idea=hash.startsWith("idea-")?hash.slice(5):"";
    const claim=hash.match(/^claim-(\d+)-(\d+)$/);
    let target:HTMLElement|undefined;
    if(book.nodes.includes(record)) {
      view("memories"); show(record);
      target=root.querySelector<HTMLElement>(".explore-map")!;
    } else if(ideas[idea]) {
      const index=roster.findIndex(ids=>ids.includes(idea));
      if(index<0)return;
      view("proposals");
      group=index; press("group",String(index));
      list.innerHTML=shortlist(group,idea);
      select(idea);
      target=root.querySelector<HTMLElement>(".proposal")!;
    } else if(claim) {
      const key=[Number(claim[1])-1,Number(claim[2])-1].join(",");
      const btn=root.querySelector<HTMLButtonElement>(`[data-claim="${key}"]`);
      if(!btn)return;
      view("claims");btn.click();
      target=root.querySelector<HTMLElement>(".review-example")!;
    } else if(views.some(([id])=>id===hash)) view(hash);
    else return;
    const dest=matchMedia("(max-width:760px)").matches&&target?target:root;
    dest.tabIndex=-1;dest.focus({preventScroll:true});
    dest.scrollIntoView({block:"start"});
  }
  window.addEventListener("hashchange",follow);
  document.addEventListener("click",e=>{
    if(e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;
    const a=(e.target as Element).closest<HTMLAnchorElement>("a[href^='#']");
    if(a && a.hash===location.hash && (a.closest("#investigation") || a.matches(".record-link")))follow();
  });
  follow();
}
