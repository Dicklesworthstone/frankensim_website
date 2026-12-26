/** Short readings of the three Modes of Reasoning claim ledgers. Each round restarts at C001. */
import { book } from "./notebook";
import { icon } from "./charts";

const entries = [
  [
    ["Start with gravity","The example forearm and its 2 kg load make 7.0632 N·m. A tendon with a 40 mm moment arm needs 176.58 N."],
    ["Find the cost of 20 ms","At 10 Hz the fast finger reaches 1.738 mm. A response time of 20 ms brings it down to 1.405 mm."],
    ["Time the handoff","The elbow drops 1.931° on a sudden transfer. A 300 ms ramp cuts the peak to 1.336°."],
    ["Borrow a molecular hinge","A mirrored pair of polar rods might shorten together as a transverse field turns them. The next test is signed charge under tension."],
    ["Add thermal motion","The planar model predicts 5.29% unloaded shortening at 100 debye per rod. Alignment matters as much as the ideal geometry."],
    ["Specify a useful charge slope","In the two-lane finger model, reaching 1.5 mm requires a charge response of about 4.30 mC/m² per unit strain."],
    ["Set force and stiffness separately","One lane could supply a pull while a second lane changes stiffness around a chosen length. Measure whether each can be adjusted independently."],
    ["Turn a texture into a clutch","A tensioned rib thins. A recessed strip that thickens under tension could bring the valleys flush and increase real contact area."],
    ["Read the surface finish","A published ionoelastic grip reached 102 N/cm². The best holding force and the easiest switching occurred on different surfaces."],
    ["Locate the new question","Polar films, unusual capacitive responses and switchable stiffness already have precedents. The interesting test is how they work together under load."],
  ],[
    ["Choose the two jobs","The brief pairs musical touch with quiet household support. Both have to work on a dry electrical design."],
    ["Choose a reusable test","One instrumented pad could compare several materials. Its value depends on fixture cost and which designs it can distinguish."],
    ["Calculate the loaded point","For our static direct pad, 1.5 mm at the string calls for 1.896 N at 1.513 mm from the actuator."],
    ["Trace leverage back to the knuckle","At the same target, the modeled knuckle drive calls for 11.08 N at 0.334 mm. The required force rises as travel falls."],
    ["Test a lever against a real data point","Use the reported 1.98 mm at 1.962 N to bound useful mechanical advantage. A single point constrains only part of the force curve."],
    ["Calibrate before scaling up","Compare the direct pad with the passive spring and known weights first. This separates motion lost to slack from motion lost inside the film."],
    ["Separate reversal from field range","Allowing reverse bias reduced the modeled strip volume. Widening the field range accounted for much of the gain."],
    ["Reverse the field at equal strength","At 5 kPa preload, opposite fields of 10 MV/m gave rod projections of 8.785 and 8.362 nm. Even symmetry would predict the same length."],
    ["Count the lag twice","A 5 ms response time at 10 Hz changes both ends of the effective field cycle. It influences where the return spring should start."],
    ["Remove the string during return","A 5 cm³ strip reached 1.547 mm at the upper equilibrium. Whether the load stays in contact changes where the finger returns."],
    ["Price the extra polarity","Compare both signs on the same strip at the same temperature before paying for a drive that can reverse."],
    ["Look for two peaks","At 100 kPa tension the model shifts the electrical peak by 12.5 V in opposite directions for the two attachment choices."],
    ["Build a rival explanation","A hinged diamond can reproduce the electrical fingerprint of sliding. An image of the actual internal motion separates the two."],
    ["Decide what to measure first","A coupled electrical and mechanical response would justify the next experiment. Identifying a particular motion inside the material takes another measurement."],
    ["Follow the force through the lap","On aligned profiles the two load-dependent terms can cancel. The combined texture can then stay level as the force changes hands."],
    ["Spend a two-degree allowance","At a 40 mm radius, two degrees give 1.396 mm of travel. Stretch in the strap and overlap leaves only 0.266 mm for slip."],
    ["Calculate transfer along the joint","A linear overlap model turns the remaining 0.266 mm into a minimum transfer stiffness. This gives the coupon test a target."],
    ["Use both faces of a strap","Paired strain-sensitive ridges could increase contact under load and reopen when the force drops. Compare against a smooth surface."],
    ["Prototype the geometry passively","Passive strips can reveal a geometry problem cheaply if they reproduce the actual strain range. The powered contact still needs its own test."],
  ],[
    ["Swap two electrical connections","Equal and opposite responses can cancel on a shared node. Crossing the two strips instead adds 0.636 MPa in the example."],
    ["Count the stiffness of the string","The same material change adds 35.72% at a free tip and 4.32% while touching the string. The load changes the comparison."],
    ["Give the circuit a leak","With 631 pF and 10 MΩ the model retains 13.6% of the ideal stiffness increment at 10 Hz."],
    ["Match the signal another way","A biased ordinary capacitor can imitate the local stiffness change at a single setting. Sweep the bias to distinguish the mechanisms."],
    ["Use a control strip","Compare the same wiring on a polar film and an ordinary capacitor. Measure the response around positive, negative and zero bias."],
    ["Change the tendon radius","A 200 N/mm path sags 1.265° at a 40 mm radius. At 30 mm it sags 2.248°, crossing the two-degree budget."],
    ["Catch the load smoothly","For a 0.2° limit, the example tolerates a 13.96 N tension shortfall under gradual transfer. An undamped step halves that margin."],
    ["Trim while carrying","One degree of rotation stretches the engaged path by 0.698 mm at the larger radius. At 200 N/mm that changes tension by 139.63 N."],
    ["A 10 mm change caught a mistake","Three wraps at friction 0.20 gave a tempting 4.07 N holding force. That used the 40 mm arm. At 30 mm, 7.0632 N·m requires 235.44 N at the tendon and 5.43 N at the clamp."],
    ["Test the whole transfer","A supported elbow fixture can compare pickup, hold, adjustment and release. Its priority depends on the cost of building it."],
    ["Pull in a second direction","Two internal motions predict the same +12.5 V axial shift. Applying equal tension across the second axis separates them by 6.25 V."],
    ["Hold force, then hold length","The predicted capacitance is 2.961 nF under constant stress and 1.667 nF at fixed length. The mounting matters."],
    ["Budget charge per switch","For a model with one electron per site, the three assumed site densities and strains give peak shifts below 1 mV under 100 kPa."],
    ["Put heat in the rival model","Agreement between the electrical and mechanical slopes looked decisive. A thermal response can reproduce that agreement too. The follow-up separates temperature and stress."],
    ["Find a discriminating measurement","Free and restrained samples plus a second loading direction give a sharper test. Identifying sliding also calls for a view of the internal structure."],
    ["Compare equilibrium with a pulse","The two charge levels give static travels of 0.844 and 1.529 mm. Inertia takes the moving pad past both points."],
    ["Close the energy balance","The ideal source delivers 27.775 mJ and takes back 26.340 mJ. About 1.435 mJ goes into viscous heat."],
    ["Catch the extra tap","Halving damping raises the strong push to 1.847 mm. The pad then meets the load again 50.88 ms into the pulse, after charge has reached zero."],
    ["Store energy in the arm","One ideal spring cancels gravity through a 90° arc at the chosen load. It releases about 6.96 J over the move from ten degrees."],
    ["Take the weight away","A spring tuned for 2 kg has 5.886 N·m of surplus torque at the empty horizontal arm. The anchor needs to move."],
    ["Measure the edges","A 5% registration error hides at the center of the overlap and opens a 1.251 µm mismatch at the edges."],
    ["Reduce the radius again","At 30 mm the strap and overlap alone stretch more than the entire two-degree travel budget."],
    ["Offset a witness strip","A second pair shifted by a quarter pitch could turn the force split into an optical phase signal. Test it against known forces."],
    ["Select for clean separation","A compact pad fixture could measure contact, rebound and return in one run. Its usefulness depends on matching the mounting."],
  ],
];
const rounds=["First principles","Next experiment","Load paths"];
const types:Record<string,[string,string,string]> = {
  VERIFIED:["Checked","#50e4c6","✓"], PARTIALLY_SUPPORTED:["Partial","#ffbd70","◐"],
  HYPOTHESIS:["Hypothesis","#b6a0fe","?"], REJECTED:["Corrected","#ff8e99","×"]
};
export function assessments() {
  return entries.flatMap((items,r)=>items.map(([title,body],i)=>{
    const [verdict,color]=types[book.rounds[r]![i]!]!;
    return {hash:`claim-${r+1}-${i+1}`,kind:rounds[r]+" · "+verdict,id:"C"+String(i+1).padStart(3,"0"),
      title:title!,detail:body!,color};
  }));
}
function claim(round:number,i:number) {
  const [title,body]=entries[round]![i]!;
  const [label,color]=types[book.rounds[round]![i]!]!;
  const target=round===0?i===1?"live-finger":i===2?"live-elbow":i===0||i===7?"arm":"materials"
    :round===1?i<=5?"touch":i<=13?"materials":"arm":i>=15&&i<18?"touch":i<=4||i>=10&&i<=14?"materials":"arm";
  return `<div class="judgment" style="--tone:${color}"><span class="micro">${rounds[round]} · C${String(i+1).padStart(3,"0")} &nbsp;/&nbsp; ${label}</span>
    <h4>${title}</h4><p>${body}</p>
    <a class="inline" href="#${target}">See the ${({"live-finger":"live finger","live-elbow":"live elbow",materials:"materials",arm:"arm",touch:"touch test"})[target]} ${icon("go")}</a></div>`;
}
export function audits(){
  const all=book.rounds.flat();
  if(book.rounds.some((r,i)=>r.length!==entries[i]?.length)) throw Error("Mismatched review rounds");
  return `<div class="book-intro"><div><span class="micro">Modes of Reasoning</span><h3>What would change our minds?</h3></div>
    <p>We gave each reviewer a different job. One checked the constraints, one changed a single assumption, another tried to produce the same signal with a different mechanism. Select a claim to see the finding.</p></div>
    <div class="audit-body"><div class="matrix">
      <div class="verdicts">${Object.entries(types).map(([k,[s,c]])=>`<div style="--tone:${c}"><strong>${all.filter(t=>t===k).length}</strong>${s}</div>`).join("")}</div>
      ${book.rounds.map((r,i)=>`<div class="checks"><h5>0${i+1} &nbsp;/&nbsp; ${rounds[i]} <small>${r.length} claims</small></h5>
        <div>${r.map((t,j)=>`<button type="button" style="--tone:${types[t]![1]}" data-claim="${i},${j}" aria-label="${rounds[i]}, C${String(j+1).padStart(3,"0")}. ${entries[i]![j]![0]}, ${types[t]![0]}" title="${entries[i]![j]![0]}" aria-pressed="${i===2&&j===8}">${types[t]![2]}</button>`).join("")}</div></div>`).join("")}
    </div><div class="review-example" aria-live="polite">${claim(2,8)}</div></div>
    <div class="trail-footer"><p>Each round starts at C001. A check applies within the stated model or source. For the final cross-examination, reviewers first saw the arguments without the author’s name or reasoning method.</p></div>`;
}
export function connectClaims(root:HTMLElement) {
  const buttons=root.querySelectorAll<HTMLButtonElement>("[data-claim]");
  buttons.forEach(b=>b.addEventListener("click",()=>{
    const [r,i]=b.dataset.claim!.split(",").map(Number);
    buttons.forEach(el=>el.setAttribute("aria-pressed",String(b===el)));
    root.querySelector<HTMLElement>(".review-example")!.innerHTML=claim(r!,i!);
  }));
}
