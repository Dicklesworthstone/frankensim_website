/** Reparameterize the campaign's finger.fsim, retaining the reflected mass,
 * lever length, damping, wire, integrator and time grid of the original fixture. */
export const tissues={
  soft:{name:"Reference",stress:100000, strain:.05,example:"finger"},
  rods:{name:"Polar rods",stress:33657.593, strain:.05287533,example:"rods_triple"},
  weak:{name:"Low stress",stress:30000, strain:.05,example:"finger_weak"}
} as const;
export type Tissue=keyof typeof tissues;
export type Layout={tissue:Tissue; area:number; radius:number; lag:number};
export const start:Layout={tissue:"soft",area:100,radius:15.4,lag:20};
export const radii=[12,13,14,15,15.4,16,17,18,19,20,21,22,23,24];
export const areas=Array.from({length:53},(_,i)=>40+i*5);
export const goal=1.5;
export const volume=(x:Layout)=>x.area*.05;
export const key=(x:Layout)=>[x.tissue,x.lag,Math.round(x.radius*10),x.area].join("-");
export function readDesign(hash:string):Layout|undefined {
  const match=/^#fit-(soft|rods|weak)-(\d{1,2})-(\d{3})-(\d{2,3})$/.exec(hash);
  if(!match)return;
  const [,tissue,ms,r,a]=match,area=Number(a),radius=Number(r)/10,lag=Number(ms);
  // The slider allows 0.1 mm increments between the 14 search radii.
  if(!areas.includes(area)||radius<12||radius>24||lag>40)return;
  return {tissue:tissue as Tissue,radius,area,lag};
}
const w=20*Math.PI;
// Transverse stiffness of the two segments of the 652 mm string, in N/m.
export const stringStiffness=(pointMM:number)=>70.20485265117246*(1000/pointMM+1000/(652-pointMM));
export function parameters(x:Layout) {
  const {stress,strain}=tissues[x.tissue];
  const gain=90/x.radius,force=stress*x.area*1e-6,lag=w*x.lag/1000;
  const spring=stringStiffness(100)+.45/.09**2+force/(.05*strain*gain**2);
  const mean=force/(2*gain);
  return {stress,strain,spring,mean,amplitude:mean/Math.hypot(1,lag),phase:-Math.PI/2-Math.atan(lag)};
}
export function assembly(text:string,x:Layout){
  const {stress,strain,spring,mean,amplitude,phase}=parameters(x);
  return text
    .replace(/; Assumed active stress .*/,`; Assumed active stress ${stress} Pa, area ${x.area} mm^2, length 50 mm, free strain ${strain}.\n; Moment arm ${x.radius} mm at the knuckle, 90 mm at the string.`)
    .replace(/; Activation lag [\d.]+ s/,`; Activation lag ${x.lag/1000} s`)
    .replace(/:stiffness [\d.]+N\/m/,`:stiffness ${spring}N/m`)
    .replace(/:history .*$/m,`:history (harmonic :amplitude ${amplitude}N :frequency 10Hz :phase ${phase} :offset ${mean}N))`);
}
// Independent steady harmonic check from analyses/read_probes.py. Use only
// to choose which area to test first. All displayed design limits use Rust.
export function steady(x:Layout) {
  const {spring:k,mean,amplitude}=parameters(x);
  return 1000*(mean/k+amplitude/Math.hypot(k-.008974609053497942*w*w,w*.005/.09**2));
}
export type Boundary={x:Layout;peak:number;smaller:number|null};
export async function threshold(x:Layout,run:(x:Layout)=>Promise<number>):Promise<Boundary> {
  // In this range the drive scales with area and stiffness is affine in
  // area. The passive stiffness exceeds mω², so the periodic peak increases
  // with area. Check the crossing and its neighbor on the sampled trace.
  const hint=areas.findIndex(area=>steady({...x,area})>=goal);
  let i=hint<0?areas.length-1:hint;
  const test=(j:number)=>run({...x,area:areas[j]!});
  let peak=await test(i),smaller:number|null=null;
  if(peak<goal){
    while(i<areas.length-1&&peak<goal){smaller=peak;peak=await test(++i);}
  }else{
    while(i>0) {
      const prev=await test(i-1);
      if(prev<goal){smaller=prev;break;}
      i--;peak=prev;
    }
  }
  return {x:{...x,area:areas[i]!},peak,smaller};
}

export type WindowLedger={
  schema:string; steps:number; duration_s:number; energy_color:{color:string};
  totals:{energy_residual_j:number};
  nodes:{name:string;stored_change_j:number;dissipated_j:number}[];
};
export function account(book:WindowLedger) {
  if(book.schema!=="frankensim.window_ledger.v1"||book.steps!==2000||!(Math.abs(book.duration_s-.5)<=1e-8))
    throw Error("Incomplete energy ledger");
  const entry=(name:string)=>book.nodes.find(n=>n.name===name)!;
  const input=-entry("source.tissue").stored_change_j;
  const spring=entry("joint.support.spring").stored_change_j;
  const motion=entry("index").stored_change_j;
  const heat=entry("joint.support.damper").dissipated_j;
  const difference=input-motion-spring-heat;
  const residual=Math.abs(book.totals.energy_residual_j);
  if(!(input>0&&Math.abs(difference)<=1e-10&&residual<=1e-10)||book.energy_color.color!=="verified")
    throw Error("Check energy balance");
  return {input,spring,motion,heat,residual};
}
