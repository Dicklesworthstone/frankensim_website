// The section drawing is also interactive on devices without WebGL 2.
export type Camera="wide"|"fiber"|"joint"|"tip";
export const descriptions={
  wide:"Drag to rotate · One moving knuckle",
  fiber:"50 mm active bundle",
  joint:"Tendon on a variable-radius drum",
  tip:"Contact 100 mm from the bridge"
};
type Pose={mm:number;radius:number;area:number;yaw:number;pitch:number;view:Camera;open:boolean;measure?:boolean};
type Renderer={draw:(s:Pose)=>void;portrait:(pose:Pose,restore:Pose)=>HTMLCanvasElement;dispose:()=>void};
function elevation(){
  const steel="url(#ceramic)",edge="#9bb6c4";
  const screw=(x:number,y:number,r:number)=>`<g transform="translate(${x} ${y})"><circle fill="${steel}" r="${r}"/><circle fill="#102637" r="${r*.74}"/><circle r="${r*.45}" fill="#20424e" stroke="#ffc581" stroke-width=".9"/><path d="M-1.5 0h3" stroke="#b4efee" stroke-width=".66"/></g>`;
  return `<svg class="section-view" role="img" aria-label="Side view of a tendon pulling a pulley, with the finger pressed against a taut string" viewBox="-117 -61 232 128">
    <defs>
    <linearGradient id="ceramic" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".42" stop-color="#bccbd1"/><stop offset=".83" stop-color="#82969d"/><stop offset="1" stop-color="#4c656e"/></linearGradient>
    <linearGradient id="strand" x2="0" y2="1"><stop stop-color="#135d66"/><stop offset=".32" stop-color="#92fcf5"/><stop offset="1" stop-color="#008a97"/></linearGradient>
    </defs>
    <path d="M-106 29V-10Q-106-18-97-18L-73-13-28-12-2-5V5L-27-2-77-2Q-94-2-94 7V29Z" fill="${steel}" stroke="${edge}" stroke-width=".7"/>
    <path d="M-99-12L-78-8H-32" stroke="#19373f" fill="none" stroke-width="1.3" stroke-dasharray="4 2"/>
    <g data-act><path d="M-101 0H0" stroke="#eea863" stroke-width="2.25"/><g data-strip>
      <rect x="-86" y="-5" width="50" height="10" rx="1" fill="url(#strand)"/>
      <path d="${Array.from({length:9},(_,i)=>`M-86 ${i-4}h50`).join("")}" stroke="#174a4e" stroke-width=".34"/>
      <path d="${Array.from({length:10},(_,i)=>`M${-85+i*4.65} 5l4-10`).join("")}" stroke="#ffc583" stroke-width=".55"/>
      <path d="M-86-6V6M-36-6V6" stroke="${edge}" stroke-width="4"/></g>
    </g>
    <path data-span d="" fill="none" stroke="#ffac6d" stroke-width="1"/>
    <g data-bone>
      <path d="M0 0L44-2 71 9 88 28" stroke="#152a39" stroke-width="14" fill="none" stroke-linecap="round"/>
      <path d="M6 7L44 5 68 15 83 30" stroke="#ffc780" stroke-width="1.5" fill="none"/>
      <path data-case d="M10-8L43-9M46-8L72 3M74 4L90 22" stroke="${steel}" stroke-width="7" fill="none" stroke-linecap="round"/>
      ${screw(44,-2,8)}${screw(71,9,6.6)}
      <g data-gear><circle r="15.4" fill="#10242c" stroke="#ea9d62" stroke-width="1.3"/>
        <circle r="13" fill="none" stroke="#b6d7de" stroke-width="1.65" stroke-dasharray=".6 2.8"/>
        ${screw(0,0,9.4)}
        <path d="M0 -14v4" stroke="#67fcde" stroke-width="1.8"/>
      </g>
    </g>
  </svg>`;
}
const views:Record<Camera,string>={wide:"-117 -61 232 128",fiber:"-108 -16 92 54",joint:"-47 -29 90 62",tip:"46 10 76 54"};
const extent="-120 -65 240 136";
// These dimensions belong to the neutral assembly. Probe readings below
// the view describe the current sample, even when motion is magnified.
function drawing(){
  return `<svg viewBox="${extent}" role="img" aria-label="Rest dimensions" focusable="false">
    <g stroke-opacity=".65" stroke-dasharray="3 3">
      <path d="M0 -37V0M90 -37V30M-86 23V51M-36 23V51"/>
    </g>
    <path d="M0 -33H90M3-35 0-33 3-31M87-35 90-33 87-31M-86 47H-36M-83 45-86 47-83 49M-39 45-36 47-39 49"/>
    <text x="45" y="-33" dy=".34em">90 mm</text><text x="-61" y="47" dy=".34em">50 mm</text>
    <path data-bundle-line/><circle cx="-62" data-bundle-point r="1.6" fill="currentColor" stroke="#0a2531" stroke-width=".6"/>
    <text x="-54" y="-33" dy=".34em" data-bundle-value></text>
    <g color="#ffc488">
      <path data-drum-line/><circle r="1.25" fill="currentColor" stroke="#322518" stroke-width=".48"/>
      <text x="40" y="47" dy=".34em" data-drum-value></text>
    </g>
  </svg>`;
}
function section(div:HTMLElement){
  div.innerHTML=elevation();
  const get=(s:string)=>div.querySelector(s)!;
  const svg=get("svg"),gear=get("[data-gear]"),act=get("[data-act]"),span=get("[data-span]"),arm=get("[data-bone]"),skin=get("[data-case]");
  const strip=get("[data-strip]");
  return (p:Pose)=>{
    const a=p.mm/90;
    svg.setAttribute("viewBox",p.measure?extent:views[p.view]);
    strip.setAttribute("transform",`translate(-86 0) scale(${1-a*p.radius/50} ${Math.sqrt(p.area/100)}) translate(86 0)`);
    act.setAttribute("transform",`translate(0 ${p.radius})`);
    gear.setAttribute("transform",`scale(${p.radius/15.4})`);
    skin.setAttribute("transform",`translate(0 ${p.open?-12:0})`);
    arm.setAttribute("transform",`rotate(${a*180/Math.PI})`);
    span.setAttribute("d",`M-10 33L${90*Math.cos(a)-33*Math.sin(a)} ${90*Math.sin(a)+33*Math.cos(a)}L642 33`);
  };
}
export function cutaway(root:HTMLElement) {
  const canvas=root.querySelector("canvas")!,div=root.querySelector<HTMLElement>("[data-cut]")!;
  const label=root.querySelector<HTMLElement>("[data-view-label]")!;
  const s:Pose={mm:0,area:100,radius:15.4,view:"wide",yaw:16,pitch:18,open:false};
  const flat=section(div);
  const view=root.querySelector<HTMLElement>("[data-viewer]")!;
  const recenter=root.querySelector<HTMLButtonElement>("[data-recenter]")!;
  const cameras=root.querySelectorAll<HTMLButtonElement>("[data-camera]");
  const spread=root.querySelector<HTMLButtonElement>("[data-spread]")!;
  const measure=root.querySelector<HTMLButtonElement>("[data-measure]")!;
  const draft=root.querySelector<HTMLElement>("[data-draft]")!;
  draft.innerHTML=drawing();
  const part=(name:string)=>draft.querySelector("[data-"+name+"]")!;
  let measured="";
  function annotate(){
    const {radius:r,area}=s;
    const {clientWidth:w,clientHeight:h}=view;
    const key=[r,area,w,h].join("/");
    if(key===measured||!w||!h)return;
    measured=key;
    const scale=Math.min(w/240,h/136);
    draft.style.setProperty("--blueprint",Math.min(9,Math.max(11,Math.min(14,w/45))/scale)+"px");
    part("bundle-line").setAttribute("d",`M-62 ${r}V-22L-54-30`);
    part("bundle-point").setAttribute("cy",String(r));
    part("bundle-value").textContent=area+" mm²";
    part("drum-line").setAttribute("d",`M0 0V${r}L0 33 12 47H40M-2 ${r-3}L0 ${r}L2 ${r-3}`);
    part("drum-value").textContent="R "+r+" mm";
    draft.querySelector("svg")!.setAttribute("aria-label",`Rest dimensions. 50 mm bundle, ${area} square mm in section. ${r} mm pulley radius and 90 mm lever.`);
  }
  let live:Renderer|undefined,visible=false,loading=false,dirty=false;
  const pose=()=>s.measure?{...s,mm:0}:s;
  function draw() {
    if(!visible)return;
    if(live)live.draw(pose());else flat(pose());
    if(s.measure)annotate();
  }
  function paint() {
    if(!visible||dirty)return;
    dirty=true;requestAnimationFrame(()=>{dirty=false;draw();});
  }
  function update(){
    label.textContent=s.measure?"At rest · Scrub to see motion":!live&&s.view==="wide"?"90 mm finger · Side elevation":descriptions[s.view];
    draft.hidden=!s.measure;
    measure.setAttribute("aria-pressed",String(!!s.measure));
    for(const el of cameras)el.setAttribute("aria-pressed",String(!s.measure&&el.dataset.camera===s.view));
    recenter.hidden=!live;
    canvas.hidden=!live;
    div.hidden=!!live;
    paint();
  }
  const showMotion=()=>{
    if(s.measure){s.measure=false;update();}
  };
  const orbit=(dx:number,dy:number)=>{
    showMotion();
    s.yaw=Math.max(-57,Math.min(57,s.yaw+dx));
    s.pitch=Math.max(-38,Math.min(62,s.pitch+dy));
    paint();
  };
  const home=()=>{
    s.measure=false;
    s.yaw=s.view==="tip"?6:s.view==="joint"?-14:16;
    s.pitch=s.view==="tip"?9:s.view==="fiber"?-6:18;
    update();
  };
  for(const b of cameras)b.addEventListener("click",()=>{
    s.view=b.dataset.camera as Camera;
    home();
  });
  measure.addEventListener("click",()=>{s.measure=!s.measure;update();});
  spread.addEventListener("click",()=>{
    s.open=!s.open;spread.setAttribute("aria-pressed",String(s.open));
    spread.querySelector("span")!.textContent=s.open?"Assemble":"Explode";
    paint();
  });
  let x=0,y=0;
  canvas.addEventListener("pointerdown",e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    x=e.clientX;y=e.clientY;
  });
  canvas.addEventListener("pointermove",e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return;
    orbit((x-e.clientX)*.31,(e.clientY-y)*.31);
    x=e.clientX;y=e.clientY;
  });
  recenter.addEventListener("click",home);
  canvas.addEventListener("keydown",e=>{
    const dir:Record<string,[number,number]>={ArrowRight:[5,0],ArrowLeft:[-5,0],ArrowUp:[0,5],ArrowDown:[0,-5]};
    if(e.key==="Home")home();
    else if(dir[e.key])orbit(...dir[e.key]!);
    else return;
    e.preventDefault();
  });
  const release=()=>{live?.dispose();live=undefined;update();};
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();release();});
  canvas.addEventListener("webglcontextrestored",()=>{if(visible)void mount();});
  async function mount() {
    if(live||loading||!window.WebGL2RenderingContext)return;
    loading=true;
    try{
      const module=await import(root.dataset.modelSrc!);
      if(visible)live=module.mount(canvas)??undefined;
    }catch(error){console.info("Using the joint section",error);}
    finally {loading=false;update();}
  }
  new ResizeObserver(paint).observe(view);
  let cooldown=0;
  new IntersectionObserver(entries=>{
    visible=!!entries.at(-1)?.isIntersecting;
    clearTimeout(cooldown);
    if(visible){draw();void mount();}
    else cooldown=window.setTimeout(release,45000);
  },{rootMargin:"260px"}).observe(view);
  update();
  const sample=(mm:number,radius:number,area:number)=>{
    s.mm=mm;s.radius=radius;s.area=area;draw();
  };
  async function portrait(mm:number,radius:number,area:number){
    const snapshot:Pose={mm,radius,area,yaw:15,pitch:16,view:"wide",open:false};
    if(live)return live.portrait(snapshot,pose());
    const picture=new Image(),holder=document.createElement("div");
    section(holder)(snapshot);
    const svg=holder.querySelector("svg")!;
    svg.setAttribute("width","1440");svg.setAttribute("height","760");
    picture.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await picture.decode();
    return picture;
  }
  return {sample,portrait,showMotion};
}
