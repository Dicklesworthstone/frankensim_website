/** The picture, numbers and all 2,000 samples come from one completed design. */
import {fmt} from "./charts";
import {goal,key,tissues,volume,type Layout} from "./sizing";
import type {Trace} from "./rig";

export async function saveCard(x:Layout,run:Trace,portrait:Promise<CanvasImageSource>) {
  const [picture]=await Promise.all([portrait,document.fonts.ready]);
  const art=document.createElement("canvas");
  art.width=1800;art.height=945;
  const g=art.getContext("2d")!;
  g.scale(1.5,1.5);
  const white="#effafa",mute="#b6cbd1",mint="#79f6df",gold="#ffbd7e";
  const text=(s:string,l:number,y:number,size:number,color:string,weight=550,mono=false,right=false)=>{
    g.font=`${weight} ${size}px ${mono?'"JetBrains Mono",monospace':'Inter,sans-serif'}`;
    g.textAlign=right?"right":"left";g.fillStyle=color;
    g.fillText(s,l,y);
  };
  const rule=(a:number,b:number,c:number,d:number,color:string)=>{
    g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.strokeStyle=color;g.lineWidth=1;g.stroke();
  };
  const dot=(u:number,v:number,r:number,color:string)=>{
    g.fillStyle=color;g.beginPath();g.arc(u,v,r,0,Math.PI*2);g.fill();
  };
  const air=g.createRadialGradient(800,188,10,800,188,570);
  air.addColorStop(0,"#24535a");air.addColorStop(.57,"#0b232d");air.addColorStop(1,"#061218");
  g.fillStyle=air;g.fillRect(0,0,1200,630);
  for(let i=454;i<1200;i+=22)for(let j=20;j<390;j+=22)dot(i,j,.9,"#d2ffff26");
  const mark=document.querySelector<HTMLImageElement>(".brand .mark");
  if(mark?.naturalWidth)g.drawImage(mark,54,39,37,37);
  text("FrankenSim",101,68,28,white,760);
  text(" / ",273,68,28,"#6b858e",450);
  text("Robot muscles",308,68,28,mute,550);
  text("DESIGN LAB    /    RUST + WASM",1146,64,17,mint,540,true,true);
  // Let the wire fade out before the fifth cycle graph begins.
  const layer=document.createElement("canvas");
  layer.width=1440;layer.height=760;
  const k=layer.getContext("2d")!;
  k.drawImage(picture,0,0,1440,760);
  k.globalCompositeOperation="destination-in";
  const fade=k.createLinearGradient(0,626,0,696);
  fade.addColorStop(0,"#fff");fade.addColorStop(1,"#ffffff00");
  k.fillStyle=fade;k.fillRect(0,0,1440,760);
  g.drawImage(layer,446,25,752,397);
  text("FINGERTIP TRAVEL    /    PRESS 5",56,153,18,mint,570,true);
  g.letterSpacing="-5px";
  text(fmt(run.max,3),49,260,108,white,740);
  const unit=61+g.measureText(fmt(run.max,3)).width;
  g.letterSpacing="-2px";text("mm",unit,260,48,mint,680);g.letterSpacing="0px";
  text(`${fmt(volume(x))} cm³ muscle   ·   ${x.radius} mm pulley`,56,308,24,white,620);
  text(`${tissues[x.tissue].name}   /   ${x.area} mm²   /   ${x.lag} ms response`,56,345,18,mute,500,true);

  // A common vertical range for the five cycles, including the initial transient.
  const high=Math.max(goal,...run.y),low=Math.min(0,...run.y);
  const t=(i:number)=>56+1088*run.times[i]!/.5;
  const y=(d:number)=>515-105*(d-low)/(high-low);
  g.fillStyle="#76ffdd0e";g.fillRect(t(1599),390,1144-t(1599),140);
  for(let i=0;i<=5;i++)rule(56+i*217.6,390,56+i*217.6,530,"#97d3dd38");
  g.setLineDash([6,5]);rule(56,y(goal),1144,y(goal),"#ffc186b0");g.setLineDash([]);
  const area=g.createLinearGradient(0,406,0,525);
  area.addColorStop(0,"#40dfcd55");area.addColorStop(1,"#40dfcd01");
  g.beginPath();g.moveTo(56,y(0));
  for(let i=0;i<run.steps;i++)g.lineTo(t(i),y(run.y[i]!));
  g.lineWidth=3;g.strokeStyle=mint;g.stroke();
  g.lineTo(1144,530);g.lineTo(56,530);g.closePath();g.fillStyle=area;g.fill();
  dot(t(run.peakAt),y(run.max),13,"#affff744");dot(t(run.peakAt),y(run.max),6,white);
  text("1.5 mm target",56,390,16,gold,500,true);
  rule(56,550,1144,550,"#b5f0fb40");
  text("10 Hz  /  500 ms  /  2,000 steps",56,595,19,mute,540,true);
  text("frankensim.org/robot-muscles/#fit-"+key(x),1144,595,19,mint,540,true,true);

  const blob=await new Promise<Blob>((yes,no)=>art.toBlob(b=>b?yes(b):no(Error("No image")),"image/png"));
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download="frankensim-"+key(x)+".png";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
