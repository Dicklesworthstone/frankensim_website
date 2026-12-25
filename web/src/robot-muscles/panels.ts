import { control, download, fmt, notes, plot, stat } from "./charts";
import { metric, type Runs, titles } from "./study";
import { faces } from "./diagrams";

export const labs = {
  release: ["light", "fixed"], shape:["triangles","spline"],
  sensing:["estimate","feedback","learn","follow"], calibration:["biased","zeroed","coarse"],
  dwell:["passive","transfer","mistuned","retuned"],
};
export type Lab = keyof typeof labs;
const names = { release: "Pad damping", shape:"Acceleration profile", sensing:"Control method", calibration:"Voltage measurement", dwell:"Leakage model" };
const motionMarks = ["0","1","2","3 s"];
const three = (runs:Runs,id:string,k:string) => fmt(metric(runs,id,k),3);
export function result(runs:Runs,k:Lab,id:string) {
  const m = (s:string) => metric(runs,id,s);
  let stats:string, chart:string, text:string;
  if (k==="release") {
    // This detail starts 43 ms into the second pulse. The first part of its contact is outside the plot.
    chart=`<div class="faces" data-faces>${faces(runs[id]!,606)}</div>`+
      plot(runs,{id,line:"force",label:"Contact force",min:0,max:60,digits:1,unit:"mN",factor:1000,
        marks:["143","145","147","149","151","153 ms"],start:572,end:613,stop:.2,cursor:34});
    stats=stat("Peak travel",three(runs,id,"second"),"mm")+stat("After cutoff",fmt(m("rebound"),1),"mN");
    text=id==="light"?"At 145 ms the charge reaches zero. About 6 ms later the pad rebounds into the load.":"The more heavily damped pad stays clear after cutoff, at the cost of some peak travel.";
  } else if (k==="shape") {
    chart=plot(runs,{id,line:"voltage",label:"Higher layer voltage",unit:"V",min:0,max:1300,digits:0,marks:motionMarks,guide:1000,stop:2/3});
    stats=stat("Peak",fmt(m("voltage"),0),"V")+stat("Transfer",fmt(m("mA"),2),"mA")+stat("Peak lag",fmt(m("lag")),"mm");
    text=id==="spline"?"More current and room for swing let the same two stacks finish at lower voltage.":"The stretched layer needs too much voltage early in the move. The command hits its charge limit.";
  } else if(k==="dwell") {
    chart=plot(runs,{id,line:"drift",label:"Larger position error",unit:"mm",min:0,max:2.5,digits:3,marks:["0","15","30","45","60 s"],guide:1});
    const t=m("crossing");
    stats=stat("Worst drift",fmt(m("max"),3),"mm")+stat("At 60 seconds",fmt(m("end"),3),"mm")+stat("First 1 mm",t<0?"Never":fmt(t),t<0?"":"s");
    text=notes[id]!;
  } else {
    const range=k==="calibration"?2:8;
    chart=plot(runs,{id,line:"loadError",label:"Payload error",unit:"mm",min:-range,max:range,digits:3,
      marks:motionMarks,guide:0,stop:2/3,compare:[id,"handError","Hand"]});
    stats=stat("Payload peak",fmt(m("load"),3),"mm")+stat("Hand peak",fmt(m("hand"),3),"mm")+stat("At rest¹",fmt(m("rest"),3),"mm");
    text=notes[id]!;
  }
  return `${chart}<div aria-live="polite" aria-atomic="true"><div class="stats">${stats}</div>
    <p class="verdict ${(k==="sensing"||k==="calibration")?m("load")>1?"fail":"":k==="dwell"?m("max")>1?"fail":"":id==="triangles"||id==="light"?"fail":""}">${text}</p></div>
    <div class="footline"><span>${k==="sensing"||k==="calibration"?"¹ Worst error of either body in the last second.":k==="shape"?"Dashed line at the 1,000 V comparison ceiling.":k==="dwell"?"Elapsed time after the 2 s move.":"Detail of the second pulse. Time from the first onset."}</span>${download(id)}</div>`;
}
export function bench(runs:Runs,k:Lab) {
  const id=labs[k][0]!;
  return `<figure class="bench" id="${k}" data-bench="${k}"><figcaption><strong>${names[k]}</strong><span class="source">Native replay</span></figcaption>
    ${control(k,names[k],labs[k],id,k==="release"?{light:"1 N·s/m",fixed:"2 N·s/m"}:titles)}
    <div data-results>${result(runs,k,id)}</div></figure>`;
}
export function swing(runs:Runs,mode:string) {
  const amplitude=metric(runs,"swing",mode);
  return `${plot(runs,{id:"swing",line:mode,label:"Pendulum angle",unit:"°",min:-8,max:8,digits:2,marks:motionMarks,guide:0,stop:2/3})}
    <div class="stats">${stat("Residual amplitude",fmt(amplitude,mode==="zvd"?6:4),"°","Ideal linear pendulum")}
    ${stat("Worst after stop",({short:"9.683",wide:"1.468",zv:"1.762",zvd:"0.321"} as Record<string,string>)[mode]!,"°","Nine nonlinear cases")}</div>
    <div class="footline"><span>Shading marks the second at rest.</span>${download("swing")}</div>`;
}
