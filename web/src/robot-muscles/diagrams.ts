import { elbow, grip, mismatch, pads, peakVoltage, g, type Run } from "./study";
import { fmt,stat } from "./charts";

const cool="#5ee8e2", warm="#ffc076", danger="#ff8c7f";
const metal = (id:string, hues:string[])=>`<linearGradient id="${id}" x2="0" y2="1">${hues.map((c,i)=>`<stop offset="${i/(hues.length-1)}" stop-color="${c}"/>`).join("")}</linearGradient>`;
const chrome=(id:string)=>metal(id,["#354858","#a2b9c9","#425465","#202f3e","#131b24","#344654"]);
const label=(x:number,y:number,t:string,c="#bdd1da",anchor="middle")=>
  `<text x="${x}" y="${y}" fill="${c}" text-anchor="${anchor}" font-size="14" font-weight="600">${t}</text>`;
const svg=(name:string,height:number,drawing:string)=>`<svg class="diagram" viewBox="0 0 520 ${height}" role="img" aria-label="${name}">${drawing}</svg>`;
const lines=(n:number,fn:(i:number)=>string)=>Array.from({length:n},(_,i)=>fn(i)).join("");
const bolt=(x:number,y:number,r:number)=>`<g transform="translate(${x} ${y})"><circle r="${r}" fill="#10181e" stroke="#93a4b0"/><circle r="${r*.69}" fill="#a7bcc7"/><path d="M-${r*.42} 0H${r*.42}" stroke="#142634" stroke-width="2" transform="rotate(-35)"/></g>`;
const forceArrow=(x:number, y:number, dy:number, color:string)=> `<g transform="translate(${x},${y}) scale(1 ${dy<0?-1:1})" fill="${color}"><rect x="-1.6" width="3.2" height="${Math.max(0,Math.abs(dy)-4)}"/><path transform="translate(0 ${Math.abs(dy)})" d="M0 0l-6 -10h12z"/></g>`;
// Close-up centered on the 0.1 mm clearance. Show the contact compliance as a
// compressed pad face, so neither surface passes through the other.
export function faces(run:Run,i:number) {
  const p=run.lines.pad![i]!, l=run.lines.load![i]!, gap=.1+l-p;
  const a=220+800*p, b=300+800*l, edge=Math.min(a,b);
  const color=gap<=0?warm:cool;
  const text=(gap<=0?"Compression ":"Gap ")+fmt(1000*Math.abs(gap),1)+" µm";
  const spring=(x:number,to:number)=>`<path d="M${x} 55 ${lines(15,j=>
    `L${x+(to-x)*(j+1)/16} ${55+(j===0||j===14?0:(j%2?-11:11))} `)}L${to} 55" stroke="#819da6" stroke-width="2.4" stroke-linejoin="round" fill="none"/>`;
  return svg("Magnified pad and spring load. "+text,111,`
    <defs>${chrome("padSteel")}</defs>
    <path d="M6 28v54m508-54v54" stroke="#758894" stroke-width="6"/>
    ${spring(9,a-113)}${spring(b+90,511)}
    <rect x="${a-113}" y="32" width="96" height="46" rx="8" fill="url(#padSteel)"/>
    <rect x="${a-99}" y="38" width="74" height="34" rx="5" fill="#122933"/>
    ${label(a-62,60,"9 g pad",cool)}
    <rect x="${a-20}" y="34" width="${edge-a+20}" height="42" rx="4" fill="${color}"/>
    <rect x="${b}" y="27" width="90" height="56" rx="5" stroke="#ffc07c" fill="#39291d"/>
    ${label(b+45,60,"1 g load",warm)}
    <path d="M${edge} 22v-6H${b}v6" stroke="${color}" stroke-width="2" fill="none"/>
    ${label(260,105,text,color)}
    ${label(13,105,fmt(run.lines.charge![i]!,2)+" µC","#a2b8c4","start")}`);
}
export function handle(mass:number,offset:number,mu:number,index:number,bearing:boolean,span=60,acceleration=0,capacity=pads[index]!.capacity) {
  const effective=offset+150*acceleration/g, q=grip(mass,effective,mu,capacity,span), ok=bearing?Math.min(q.near,q.far)>=-1e-8:q.fits;
  const x=260+offset*3.5, left=260-1.75*span, right=260+1.75*span;
  const station = (force:number, pos:number)=>{
    const per=Math.abs(force)/(2*mu), overload=bearing?force<0:per>capacity;
    const c=overload?danger:cool;
    return `<g transform="translate(${pos} 0)">
      ${bearing?`<path d="M-29 139v34l9 9h40l9-9v-34Z" fill="url(#grSteel)" stroke="#7994a2"/>
        <rect x="-34" y="133" width="68" height="10" rx="3" fill="${c}"/>`:
        `<rect x="-29" width="58" y="91" height="60" rx="11" fill="url(#grSteel)" stroke="#8aa7b7"/>
        <rect x="-21" y="98" width="42" height="46" rx="8" fill="#111e25" stroke="${c}"/>
        ${lines(6,i=>`<path d="M-13 ${105+i*6}h26" stroke="${c}" opacity=".56" stroke-width="2"/>`)}`}
        ${forceArrow(0,force>=0?88:47,force>=0?-15-Math.abs(force)*.9:34,c)}
        ${label(0,28,bearing?fmt(force)+" N":fmt(per,3)+" N",c)}
      </g>`;
  };
  const picture=svg(`Handle with two stations ${span} mm apart. The gold arrow locates the load.`,260,`<defs>${chrome("grSteel")}</defs>
    <path d="M260 45v188" stroke="#8ba4b0" stroke-dasharray="3 5"/>
    <rect x="30" y="106" width="460" height="29" rx="14.5" fill="url(#grSteel)" stroke="#8a9aa5"/>
    ${lines(49,i=>`<path d="M${66+i*8} 108l-6 25" stroke="#02070a" opacity=".35" stroke-width="2"/>`)}
    <path d="M48 120H472" stroke="white" opacity=".19"/>
    <path d="M${left} 212v16m0-8H${right}m0-8v16" stroke="#6a8394"/>
    ${label(260,245,span+" mm span")}
    ${station(q.near,left)}${station(q.far,right)}
    ${acceleration?`<path d="M${260+3.5*effective} 95v65" stroke="#ffd596" stroke-width="3" stroke-dasharray="4 3"/>`:""}
    <g transform="translate(${x},0)"><circle cy="121" r="6" fill="${warm}" stroke="#14212b" stroke-width="2"/>
    ${forceArrow(0,125,68,warm)}
    <rect x="-42" y="183" width="84" height="29" rx="9" fill="#39281d" stroke="#9f7443"/>
    ${label(0,202,fmt(mass,1)+" kg",warm)}</g>`);
  const result=bearing?(q.near<0?"The near end lifts. Widen the span to bring the load back over the support.":q.near<1e-6?"The near support just loses contact.":acceleration?"Both contacts carry load. The dashed line shows where the combined reaction acts.":"Both stations push upward. The weight rests directly on the ledge."):
    q.fits?"Both pairs stay within their force limits.":q.total<=4*capacity?"The hand has enough squeeze overall. The forward pair needs more than it can supply.":"Try support from below to carry this load directly.";
  return `<p class="micro read-label">${bearing?"Vertical reaction at each seat":"Squeeze per pad · two pads per station"}</p>${picture}
    <div class="stats">${bearing?stat("Weight",fmt(mass*g),"N")+stat("Effective offset",fmt(effective),"mm")+stat("Tipping margin",fmt(span/2-Math.abs(effective),1),"mm"):
      stat("Total required",fmt(q.total),"N")+stat("Per pad limit",fmt(capacity),"N")+stat("Most loaded",fmt(q.peak,3),"N")}</div>
    <p class="verdict ${ok?"":"fail"}">${result}</p>`;
}
export function reach(mass:number,mm:number,radius:number) {
  const arm=elbow(mass,mm,radius);
  const x=79+mm, fits=arm.height<=40, c=fits?cool:danger;
  const a=79+radius;
  const picture=svg("Horizontal elbow with a weight at the specified reach and an upward tendon force.",262,`
  <defs>${chrome("armMetal")}</defs>
  <path d="M79 156V42H${x}v114M79 34v16M${x} 34v16" fill="none" stroke="#668193"/>
  ${label((79+x)/2,29,mm+" mm reach")}
  <path d="M36 111h43a31 31 0 1 1 0 62H36z" fill="url(#armMetal)" stroke="#a2b6c0"/>
  <path d="M79 125h290l59 9v16l-59 9H79z" stroke="#7a97a7" fill="url(#armMetal)"/>
  <rect x="156" y="134" width="203" height="16" rx="8" fill="#06171f"/>
  ${lines(18,i=>`<path d="M${168+i*10} 138l-4 8" stroke="#3f6476" stroke-width="3"/>`)}
  <circle cx="79" cy="142" r="30" fill="#284353" stroke="#b1cacd"/>${bolt(79,142,20)}
  ${forceArrow(a,140,-78,cool)}${label(a+11,80,fmt(arm.tension,1)+" N pull",cool,"start")}
  ${forceArrow(229,154,49,"#91adbb")}${label(229,224,"Forearm")}
  <path d="M${x} 142v49" stroke="#eebb82" stroke-width="3"/>
  <rect x="${x-41}" y="190" width="82" height="43" rx="9" fill="#402e20" stroke="#eebb82"/>
  ${label(x,216,fmt(mass,1)+" kg",warm)}
  ${label(76,193,"Elbow")}<circle cx="${x}" cy="142" r="6" fill="${warm}"/>
  <path d="M35 252h440" stroke="#28404f" stroke-width="5"/><path d="M35 252h${Math.min(440,440*arm.torque/arm.limit)}" stroke="${c}" stroke-width="5"/>
  `);
  return `${picture}<div class="stats">${stat("Elbow moment",fmt(arm.torque,3),"N·m") + stat("Eye height",fmt(arm.height),"mm")+stat("Available", "40","mm")}</div>
    <p class="verdict ${fits?"":"fail"}">${fits?"Within the ideal guide radius.":"The spring eyes would need to leave the guide."} ${mass ? `At this mass the pair reaches ${fmt(arm.reachLimit,0)} mm with zero clearance.` : "Only the forearm contributes to the moment."}</p>`;
}

/** The illustrative differential-capacitance shape is proportional to p(1-p) in a two-state model. */
export function material(stress:number) {
  const a=peakVoltage(stress,1), b=peakVoltage(stress,-1);
  const curve=(v:number,c:string)=>{
    const points=lines(201,i=>{
      const p=1/(1+Math.exp(-((i-75)-v)*3.52549/145));
      return `${38+2.22*i},${(183-125*4*p*(1-p)).toFixed(2)} `;
    });
    const x=38+2.22*(v+75);
    return `<polyline points="${points}" stroke="${c}" fill="none" stroke-width="3"/>
      <path d="M${x} 58V183" stroke="${c}" stroke-dasharray="4 5"/><circle cx="${x}" cy="58" r="5" fill="${c}"/>`;
  };
  return `${svg("Oppositely attached samples have equal height peaks at different voltages.",222,
    `<path d="M38 40v143h444M260 40v143" fill="none" stroke="#466775"/>
    ${label(38,23,"Switching response · normalized","#c5c1f2","start")}
    ${curve(a,cool)}${curve(b,warm)}${label(38,210,"−75 V")}${label(260,210,"25 V")}${label(482,210,"125 V")}`)}
    <div class="stats">${stat("Shortening",fmt(a,1),"V")+stat("Lengthening",fmt(b,1),"V")+stat("Separation",fmt(a-b,1),"V")}</div>
    <p class="verdict">${stress===0?"With no applied tension, both peaks sit at 25 V.":"At 25 V the two curves still cross. Measuring only there misses the split."}</p>`;
}
export function overlap(percent:number) {
  const side=mismatch(percent,0);
  const wave=(s:number,c:string,base:number)=>`<polyline fill="none" stroke="${c}" stroke-width="2.6" points="${lines(401,i=>`${60+i},${(base+15*Math.cos((i/50+s)*2*Math.PI)).toFixed(2)} `)}"/>`;
  return `${svg("Phase shift between two ribbed strips. The free edges retain more relief than the equal load center.",174,
    `${label(58,24,"Uncompressed profiles","#abc4ce","start")}${wave(0,cool,61)}${wave(percent/100,warm,61)}
    <path d="M60 111H460" stroke="#355664"/><path d="M60 111L60 ${111-side*12}L260 111L460 ${111-side*12}V111Z" fill="#ffc07633" stroke="#ffc076"/>
    ${label(60,146,"Edge")}${label(260,146,"Equal split")}${label(460,146,"Edge")}`)}
    <p class="verdict ${side>1?"fail":""}">Edge mismatch <b>${fmt(side,3)} µm</b>. At the center the mismatch stays zero. ${side>1?"The edges exceed the 1 µm screen.":"Both edges meet the 1 µm screen."}</p>`;
}
