/** Concept sketches for the proposal browser. Schematic geometry only. */
const times=(n:number,f:(i:number)=>string)=>Array.from({length:n},(_,i)=>f(i)).join("");
const path=(d:string,c="url(#sk-blue)",w=2,fill="none")=>`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="${fill}" stroke-linejoin="round" stroke-linecap="round"/>`;
const point=(x:number,y:number,r=5,c="url(#sk-orb)")=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const bundle=(n:number)=>times(n,i=>{
  const y=101+(i-(n-1)/2)*11;
  const d=`M75 ${y+3} C135 ${y+15} 270 ${y-14} 345 ${y-3}`;
  return path(d,"#011318",9)+path(d,i%3?"url(#sk-blue)":"url(#sk-gold)",6)+path(d,"#ffffff60",1);
});
const film=(y:number,i:number,angle=0)=>{
  const hue=i%2?"#8a86e5":"#31cfd7";
  return `<g transform="translate(0 ${y}) skewY(${angle})">${path("M74 0l48 -23h222l-48 23v8H74ZM296 8l48 -23v-8",hue,1.2,hue+"33")}
    ${path("M74 0L296 0L344 -23L122 -23Z",hue,1.1,"url(#sk-face)")}
    ${times(15,j=>path(`M${85+j*14} -1l44 -21`,hue+"6c",.75))}
    ${path("M74 0H296L344 -23","url(#sk-gold)",1.5)}</g>`;
};
const fixture=()=>times(2,i=>`<g transform="translate(${i?342:51} 0)">${path("M0 58l12 -7h24v90l-12 7H0ZM0 58h24l12 -7M24 58v90","#acdbee",1.2,"url(#sk-body)")}${point(12,73,4)}${point(12,132,4)}</g>`);
function sample(id:string){
  switch(id){
    case "CCM2":
      return times(4,i=>times(6,j=>{
        const x=65+j*48, y=22+i*40;
        const d=`M${x} ${y}l24 8 24 -8v40l-24 8 -24 -8ZM${x+24} ${y+8}v40`;
        return path(d,"#00272b",8)+path(d,i%2?"url(#sk-gold)":"url(#sk-blue)",4.7)+path(d,"#fff6",1)+point(x,y,3.6)+point(x+24,y+8,3.6);
      })) +path("M38 63v66m-7 -59 7 -12 7 12m-14 52 7 12 7 -12M382 63v66m-7 -59 7 -12 7 12m-14 52 7 12 7 -12","#80e8ee");
    case "COD3":
      return path("M74 166l16 -110 60 -23 42 33 -19 100","#77bcd7",2,"#16445750")+
        path("M86 75l72 27 27 -32M150 38l54 93 124 -14", "#568195",19)+
        path("M150 38l54 93 124 -14","#c6dce5",12)+path("M92 56L303 115","url(#sk-gold)",6)+
        path("M308 120v30h38v-30M343 151v26m-7 -7 7 7 7 -7","#ffd698",2)+
        point(151,39,13)+point(204,131,12)+point(314,118,7);
    case "COD5": case "A2":
      return point(210,101,79,"#192b3e")+point(210,101,68,"url(#sk-body)")+
        times(4,i=>path(`M${145+i*10} 101a65 65 0 1 1 130 0a65 65 0 1 1 -130 0`,i%2?"url(#sk-blue)":"url(#sk-gold)",4))+
        path("M42 36h169M241 166h133","url(#sk-gold)",5)+point(224,101,19)+point(224,101,10,"#02161e")+
        path("M317 153h38v8h-38zM317 171h38v8h-38z","#8fcad7",2,"#236078");
    case "AGY5": case "A4":
      return (id==="A4"?path("M82 122 Q212 -40 342 122 M82 127 Q212 -32 342 127","url(#sk-gold)",4):
        times(12,i=>path(`M${79+i*20} 99c2 -84 44 -84 32 0s-36 84 -12 0`,"url(#sk-blue)",5)))+fixture();
    case "COD2": case "M4":
      return path("M79 70Q208 19 341 70v60Q208 181 79 130z","#8882e0",1,"url(#sk-face)")+times(2,i=>times(9,j=>{
        const d=`M${76+j*31} 99c11 ${i?88:-88} 48 ${i?-87:87} 64 0`;
        return path(d,i?"url(#sk-blue)":"url(#sk-gold)",3.4);
      }))+fixture();
    case "AGY2": case "COD4": case "A3": case "M2": case "M5": case "CODM3":
      return bundle(id==="M5"?3:id==="AGY2"?6:9)+fixture();
    case "AGYM2": case "CODM2": case "AGYM1": case "AGYM3": case "AGYM4": case "AGYM5": case "CODM1":
      return path("M47 24H373M47 170H373","url(#sk-gold)",5)+times(3,i=>times(8,j=>{
        const x=64+j*39, y=i*44+70, q=({AGYM2:18,CODM2:i===1?-21:20,AGYM1:(i%2?24:-24),AGYM3:j%2?20:-13,AGYM4:i===1?12:-12,AGYM5:9,CODM1:j%2?-19:19} as Record<string,number>)[id]!;
        return path(`M${x+12} ${y}l${q} -28`,"url(#sk-blue)",5)+point(x+12,y,6)+point(x+12+q,y-28,7,"url(#sk-copper)");
      }));
    case "AGY3": case "M3": case "A5":
      return film(129,0)+path("M74 119C216 119 231 87 296 40L343 17Q237 97 122 96Z","#bba8ff",2,"url(#sk-face)")+
        path("M292 64v39m-7 -7 7 8 7 -8","#ffcc87",2);
    case "COD1": case "AGY4": case "M5-flex":
      return path("M62 100L211 24 358 100 211 176Z","url(#sk-gold)",8)+times(18,i=>path(`M${101+i*13} 77v46`,i%2?"#97bced":"#71e0ee",10))+
        point(211,24,9)+point(211,176,9)+point(62,100,9)+point(358,100,9);
    case "CCM3":
      return times(3,i=>times(5,j=>path(`M${63+j*57} ${57+i*51}l20 -30h41l-20 30v10h-41Z`,i%2?"#ffa76d":"#86eeef",2,"url(#sk-face)")));
    default: {
      const count=({CCM5:2,CCM1:3,CCM4:2,AGY1:7,M1:6,A1:5} as Record<string,number>)[id]??4;
      const plates = times(count,i=>film(157-i*(102/(count-1)),i));
      return plates+ (id==="CCM5"?times(5,i=>path(`M${117+39*i} 78v35m-6 -8 6 8 6 -8`,"#ffce90",2)):fixture());
    }
  }
}
export function sketch(id:string){
  const stacks=[["blue","#2e708f","#9cfff1","#399de4"],["gold","#ae613a","#ffdd9b","#d47741"],["face","#303065","#3c6a84","#11283c"],["body","#061f2d","#38718a","#083042"]];
  return `<svg class="draft" viewBox="0 0 420 202" aria-hidden="true"><defs>
    ${stacks.map(([n,a,b,c])=>`<linearGradient id="sk-${n}" gradientUnits="userSpaceOnUse" x1="45" y1="20" x2="352" y2="155"><stop stop-color="${a}"/><stop offset=".54" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join("")}
    <radialGradient id="sk-orb" cx=".35" cy=".3" r=".74"><stop stop-color="#fff"/><stop offset=".55" stop-color="#7fe3fa"/><stop offset="1" stop-color="#29618d"/></radialGradient>
    <radialGradient id="sk-copper" cx=".36" cy=".3" r=".74"><stop stop-color="#fff7dc"/><stop offset=".6" stop-color="#ee9965"/><stop offset="1" stop-color="#7f504e"/></radialGradient>
    </defs>${sample(id)}</svg>`;
}
