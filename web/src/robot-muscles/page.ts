/** The study in reading order. The first view of each interactive is built from the same functions used for updates. */
import { chapters, elbow, grip, metric, pads, route, summary, type Runs, titles } from "./study";
import { control, dial, download, fmt, heroPlot, heroStats, icon, notes, plot, stat } from "./charts";
import { handle, material, overlap, reach } from "./diagrams";
import { bench } from "./panels";
import { apparatus } from "./apparatus";
import { survey } from "./sweep";
import { delayStudy } from "./delay";
import { investigation } from "./investigation";
import { rig, rigs, type Live } from "./rig";
import suite from "../../media/robot-muscles/rigs/stacks.json";
import { bridge } from "./bridge";
import { trialBench } from "./grasp";
import { workshop } from "./workshop";
import { laminate } from "./laminate";
import { plates } from "./experiments";
import { finder, findButton } from "./find";

const github = "https://github.com/Dicklesworthstone/frankensim";
const record=(id:string)=>`<a class="record-link" href="#ee-${id}">Research notes · ${id} ${icon("up")}</a>`;
const section = (index:number, headline:string, introduction:string) => {
  const [id,name,color]=chapters[index]!;
  return `<section class="chapter" id="${id}" style="--chapter:${color}" aria-labelledby="${id}-heading"><div class="wrap">
    <div class="opener"><p class="micro"><i class="joint on"></i>0${index+1} &nbsp;/&nbsp; ${name}</p>
      <h2 class="d2" id="${id}-heading">${headline}</h2><p class="lede">${introduction}</p>${id==="hold"?record("R-063"):""}</div>`;
};
const end="</div></section>";
const pair=(title:string,copy:string,figure:string) => `<div class="pair"><div class="essay"><h3>${title}</h3>${copy}</div>${figure}</div>`;
const detail=(label:string,body:string)=>`<details class="method"><summary>${label}</summary><div>${body}</div></details>`;
const table=(name:string,head:string[],rows:string[][])=>`<div class="table-wrap" role="region" aria-label="${name}" tabindex="0"><table>
  <thead><tr>${head.map(h=>`<th scope="col">${h}</th>`).join("")}</tr></thead>
  <tbody>${rows.map(([first,...rest])=>`<tr><th scope="row">${first}</th>${rest.map(v=>`<td>${v}</td>`).join("")}</tr>`).join("")}</tbody>
</table></div>`;
const figure=(title:string,kind:string,body:string)=>`<figure class="bench"><figcaption><strong>${title}</strong><span class="source">${kind}</span></figcaption>${body}</figure>`;
const nav=[["workshop","Design","#65eadc"],["investigation","Investigation","#a2c1ff"],...chapters].map(([id,label,c])=>`<a href="#${id}" style="--chapter:${c}"><i class="joint"></i>${label}</a>`).join("");
const header=`<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="bar">
  <a class="brand" href="/" aria-label="FrankenSim home"><img class="mark" width="32" height="32" src="/icon.svg" alt="">FrankenSim</a>
  <nav class="chapters" aria-label="Study">${nav}</nav>
  <div class="tools">${findButton}<a class="btn ghost sm docs-link" href="/docs/">Docs</a>
  <a href="${github}" class="btn go sm">GitHub${icon("out")}</a>
  <details class="menu"><summary aria-label="Study navigation">${icon("menu")}</summary><nav aria-label="More">${nav}<a href="/">Overview</a><a href="/docs/">Docs</a></nav></details></div>
</div><span class="progress" aria-hidden="true"><i></i></span></header>${finder}`;

interface Images {hand:string; grip:string; anatomy:string; film:string; elbow:string; carriage:string}
function hero(art:Images,live:Live) {
  return `<section class="opening" aria-labelledby="headline">
    <div class="cover"><div class="image-plane"><img src="${art.anatomy}" alt="A robot hand with exposed copper tendons and turquoise artificial muscle fibers plucking a single string. Concept illustration." width="1672" height="941" fetchpriority="high">
    <a class="pin tendon" href="#materials"><i></i>Electric muscle</a><a class="pin finger" href="#touch"><i></i>String <b>70.2 N</b></a>
    <a class="pin wrist" href="#arm"><i></i>Braided tendon</a></div></div>
    <div class="wrap intro">
      <div class="intro-copy"><p class="pill micro"><span class="joint on"></span>FrankenSim Labs <i></i> Electric actuation</p>
      <h1 class="d1" id="headline">Robot muscles<span>,</span><br><em>without motors</em>.</h1>
      <p class="lede">${summary}</p>
      <div class="actions"><a class="btn go" href="#workshop">Design in 3D ${icon("go")}</a><a data-launch class="btn" href="#design">Run 25 cases ${icon("down")}</a></div></div>
    </div>
    <div class="wrap deck">${rig("finger",live)}
      <div class="under"><p>Concept illustration · Guitar string under a 10 Hz fingertip load</p><a href="#investigation">Inside the study ${icon("down")}</a><a href="#replay">Get the scenes ${icon("down")}</a></div>
      ${survey(live.sweep)}
    </div>
  </section>`;
}
function pulses(runs:Runs){
  return `<figure id="pulses" class="console">
      <div class="switch"><figcaption class="micro">Change the film</figcaption>${control("film","Fingertip comparison",["fixed","free","matched"],"fixed",{fixed:"Fixed area",free:"Free area",matched:"Same force"})}<p data-film-note>${notes.fixed}</p></div>
      <div class="scope"><button class="play" type="button" aria-label="Play slow replay" title="Play slow replay">${icon("play")}</button><div data-wave>${heroPlot(runs,"fixed")}</div></div>
      <div class="hero-stat" data-peaks aria-live="polite">${heroStats(runs,"fixed")}</div>
    </figure>`;
}
function touch(runs:Runs,art:Images) {
  const n=(id:string,key:string)=>metric(runs,id,key);
  return photo(0,art.hand,"A tendon-driven fingertip meeting the strings of a classical guitar.","Touch the string. <em>Let it go.</em>",
    "The first model kept the finger against the string. Now give the fingertip its own moving pad, a return spring and room to break contact.")
    +pulses(runs)
    +pair("Catch the second touch.",
      `<p>An electrical pulse pulls a 9 g pad across a 0.10 mm gap. It taps a separate 1 g load on a spring as stiff as the guitar string.</p>
      <p>A stronger pulse follows 100 ms later. Can it move the load <strong>1.5 mm</strong> in one clean touch?</p>
      <p>Halve the damping and the load travels farther. Now drag from <strong>145 to 151 ms</strong>. The charge is gone, yet a fresh spike appears in the contact force.</p>`,
      bench(runs,"release"))
    +pair("Hold one thing constant.",
      `<p>A stack of thin, soft dielectric sheets shortens when its electrodes attract. Let the sheets spread sideways and the initial pull doubles at the same charge in the ideal model.</p>
      <p>Reduce charge by a factor of √2 to give both designs the same starting force. The expanding stack now ranks last. As it shortens, the electrical pull falls and the material pushes back harder.</p>
      <a class="inline" href="#pulses">Compare the two pulses ${icon("up")}</a>`,
      figure("What changed at the fingertip","Native replay",
        `<div class="bars">${["fixed","free","matched"].map(id=>`<div><p>${titles[id]} <span>${fmt(n(id,"second"),3)} mm</span></p><div class="scale"><i style="width:${n(id,"second")*40}%"></i></div></div>`).join("")}</div>
         <p class="key">The mark at 1.5 mm is the travel target.</p>
         ${table("Charge, travel and contact force",["Case","Charge","Weak push","Peak force"],["fixed","free","matched"].map(id=>[titles[id]!,fmt(n(id,"charge"),1)+" µC",fmt(n(id,"first"),3)+" mm",fmt(n(id,"force"),3)+" N"]))}
         <p class="key">Charge and force refer to the stronger pulse. The force is what the load feels.</p>`))
    +detail("Why move the pad instead of the knuckle?",`<p>A <a href="https://www.mdpi.com/2076-0825/13/10/381">published stack test</a> reported about 1.98 mm of shortening under a 200 g weight at 800 V. That gives one simultaneous force and travel point. The blocked force belongs to a different test.</p>
      <p>For a first comparison, take a 1.5 mm push, an 829.23 N/m string, a 55.56 N/m return, 70% force transmission and 100 N/mm of series stiffness. The direct pad needs 1.896 N at 1.513 mm from the source. The knuckle with 90 mm reach and a 15.4 mm tendon arm needs 11.08 N at 0.334 mm before a lever. Trading six units of stroke for one leaves only 0.330 mm. A little lost travel changes the choice.</p>
      <p>The dynamic fixture above has its own 355.56 N/m return. A less damped pad with a gentler discharge avoided the nominal second touch, then passed 70 of 81 variations of pad damping, gap, load damping and load stiffness. The original 2 N·s/m setting passed all 81 in the fixed-area model. That made the original design our pick for a listening test.</p>`)+end;
}

function photo(index:number,image:string,alt:string,title:string,copy:string){
  const [id,name,color]=chapters[index]!;
  return `<section id="${id}" class="chapter plate" style="--chapter:${color}" aria-labelledby="${id}-heading">
    <div class="scene"><img alt="${alt}" src="${image}" width="1672" height="941" loading="lazy">
      <div class="wrap"><div class="opener"><p class="micro"><i class="joint on"></i>0${index+1} &nbsp;/&nbsp; ${name}</p>
      <h2 class="d2" id="${id}-heading">${title}</h2><p class="lede">${copy}</p>
      <span class="art-note">Concept illustration ${record(["R-031","T-020","R-054","R-005","R-057"][index]!)}</span></div></div></div><div class="wrap">`;
}
function materials(art:Images,live:Live) {
  return photo(1,art.film,"Thin sheets of an electric muscle separated to show the layers.","From a polymer <em>to a pull.</em>",
    "As more molecules join a polymer network, the muscle stiffens. A two-point change in conversion can move the fingertip from one side of the travel target to the other.")
    +bridge(live.solver)
    +detail("How a material recipe reaches a robot hand",`<p><b>FrankenChemistry.</b> Eight runs of <code>fchem network</code> on the illustrative polyurethane recipe <code>illustrative-2k-pu-a</code> estimate the density ν of effective strands. Conversion measures progress of the reaction. The sol fraction counts mass in finite clusters. We assume a batch volume of 120 cm³ and apply the ideal rubber relation E = 3νRT at 298.15 K to the phantom estimate, which allows junctions to fluctuate.</p>
      <p><b>FrankenSim.</b> We give the pad that stiffness and run two scenes. One sends two electrical pulses into the finger. The other holds the same pad against a 100 N/mm handle. Select another mounting to compare a fixed-area capacitor and return spring with a freely expanding dielectric layer. The traces show native Rust runs sampled every 0.5 ms, with peaks taken every 50 µs.</p>
      <p><b>FrankenRobotics.</b> The smallest reaction over the final 20 ms of the 250 ms handle run sets each pad’s capacity. We pass four times that value to <code>solveGraspWrench</code>, the kitchen robot’s contact solver, running here in TypeScript. The next chapter checks the limit on each finger separately.</p>
      <p>The four larger designs use a different, published film. They keep the same starting field as each other and change geometry and total charge. <a href="${route}rigs/stacks.json" download>Download all 48 results</a>.</p>`)
    +detail("Why a stiffer network changes the design",`<p>At 95% conversion, ν = 255.70 mol/m³, giving a conditional modulus of 1,902 kPa. The expanding pad advances 65 µm toward a 100 µm gap. At 68% the same geometry moves the separate load nearly 2 mm.</p>
    <p>Could a passive lever rescue the 95% case? Starting relaxed and uncharged, the two pulses bound the available energy above the moving minimum at 0.875 mJ. The target spring needs ½kx² = 0.933 mJ. That result steered us toward softer films.</p>`)
    +pair("Two attachments, opposite signals.",
    `<p>Imagine two overlapping polymer segments that can slide a short distance. An electric field favors one alignment. Attach one pair of ends and that shift shortens the strip. Attach the other ends and it lengthens.</p>
    <p>Increase the tension in this two-state model. The peaks in switching capacitance separate. A reading at a single voltage can miss the change completely.</p>
    <p>A hinged diamond can give the same signal. The decisive experiment is to watch the segments, block their relative motion and look for a change in stroke.</p>`,
    figure("A signature to look for","Hypothesis",`<div id="response">${material(100)}</div>
      ${dial("stress","Tensile stress",100,0,150,5," kPa")}
      <p class="key">Illustrative 5 µm film. Each peak starts at 25 V and shifts by 0.125 V per kPa in opposite directions. The curves show the same normalized two-state response with a width of about 145 V at half height.</p>`))
    +detail("What can we learn from the ear?",`<p>The protein prestin helps outer hair cells change length. In <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7148382/">measurements on those cells</a>, tension shifts the voltage where nonlinear capacitance peaks. That suggested looking for a load-dependent electrical signal in a dry synthetic strip.</p>
      <p>The sliding example assumes a 10% change in length, a 4 mC/m² change in polarization and a switching group of 125 nm³. Making that group eight times smaller cuts the predicted best force times travel per volume from 11.22 to 0.423 kJ/m³. That makes the size of the switching group a key measurement.</p>`)
    +detail("What if two polar rods turn instead?",`<p>Connect two stiff helices at a flexible hinge. A <a href="https://pubmed.ncbi.nlm.nih.gov/797240/">protein helix has an electrical dipole</a>. A synthetic polar polymer could play the same role. Arrange both dipoles to point toward the hinge. A field across the pair could tilt the rods, bringing their ends closer while the helices stay intact.</p>
      <p>At an assumed 100 debye per rod and 20 MV/m, a shift from 30° to 35° shortens the span by 5.4%. The change in field energy per pair is only 0.24 times the thermal energy kT at room temperature. A large change of shape can coexist with very little useful work.</p>
      <p>Look first for charge under tension. Mirroring orientation should reverse the signal. A locked hinge and a neutral strip test how much of it comes from ordinary deformation. Compare the two strips on separate electrical nodes before wiring them together, since opposite slopes can cancel.</p>
      <p>In a slow ideal calculation, using the opposite polarity before pulling reduced active volume from 10.38 to 4.49 cm³. Most of the change came from widening the field range. Keeping the span fixed at 20 MV/m and shifting the center reduced it only to 9.78 cm³. With a 20 ms response time, the wider bipolar sinusoid at 10 Hz required 11.53 cm³. A cycling test would track alignment, heat and stroke through each reversal.</p>
      <p>A second track could adjust stiffness if capacitance peaks at a chosen length. First compare the simpler option of holding the strip at fixed voltage or isolating its charge. The illustrative stiffness increment falls to about 14% of its ideal value at 10 Hz with a 631 pF strip and a 10 MΩ leak.</p>`)
    +detail("Why switch a small part of the tendon?",`<p>If every site in 0.10 cm³ of a hypothetical material at one mole per liter changed state by one electron, one transition would take 9.65 coulombs. Doing that in 50 ms takes 193 A on average. Thinner fibers shorten the travel distance for ions but leave the total charge unchanged.</p>
      <p>Instead, a small electrical change at the overlap of two fibers could select which fiber takes the tension. Switching one thousandth as much material cuts the required charge by the same factor. Another source must do the lifting. Ordinary swelling, heating or a slow reset could rule out the idea.</p>`)
    +detail("Why the softer film has two size estimates",`<p><a href="https://doi.org/10.1021/acsami.2c23026">Adeli and colleagues, Table 3</a>, report 12.1% lateral strain for a 66 µm film at 1,000 V and a tensile value of 19 ± 5 kPa. Treating that tensile value as a small-strain modulus is an assumption. Fitting the ideal free-expansion law to that one strain gives 46.65 kPa. We carried both options forward.</p>
      <p>For the fit, thickness stretch λ = 1/1.121² and E = 3ε(1,000/d₀)²/(λ − λ⁴) with relative permittivity 3.02. The corrected thickness is 52.52 µm, giving 19.04 V/µm, different from the table’s 20.9. The simulations set charge density using the original thickness. A 10 Hz test on a mounted stack would distinguish the two estimates.</p>`)+end;
}

function carryWeight(art:Images) {
  return `<section id="grip" class="chapter grip-section" style="--chapter:${chapters[2][2]}" aria-labelledby="grip-heading">
  <div class="scene"><img alt="Concept illustration of a hand curled under the handle of a vacuum cleaner." src="${art.grip}" width="1672" height="941" loading="lazy">
  <div class="wrap"><div class="opener"><p class="micro"><i class="joint on"></i>03 &nbsp;/&nbsp; Grip</p>
  <h2 class="d2" id="grip-heading">Now pick up a <em>vacuum cleaner.</em></h2>
  <p class="lede">The muscles that feel a string have little margin for an awkward grip. Curl the fingers underneath the handle and the bones can take the weight directly.</p>
  <span class="art-note">Concept illustration ${record("R-054")}</span></div></div></div><div class="wrap">
  <div id="contact-lab">${pair("Slide the load twenty millimeters.",
    `<p>A centered 2 kg load needs <strong>32.7 N</strong> of total squeeze. Shift the load by 20 mm. The total stays the same, yet each forward pad now needs 13.625 N.</p>
    <p>Our two expanding stacks tolerate offsets of <strong>${pads.map(p=>fmt(grip(2,0,.6,p.capacity).allowance)).join(" and ")} mm</strong>. Give the handle a ledge to rest on and friction drops out of the vertical balance.</p>
    <button type="button" data-steer class="inline">Try steering on a ledge ${icon("go")}</button>
    <div data-live-contact role="status"></div>`,
    figure("Can each contact carry its share?","Live calculation",`
      ${control("support","Contact type",["pinch","ledge"],"pinch",{pinch:"Pinch",ledge:"Support below"})}
      <div id="contact">${handle(2,20,.6,0,false)}</div>
      <div class="two">${dial("mass","Load",2,1,3,.1," kg",1)}${dial("offset","Offset",20,0,45,.5," mm",1)}</div>
      <div id="pad-controls">${dial("friction","Friction coefficient",.6,.25,1,.05,"",2)}
      ${control("pad","Stack stiffness",["soft","fit","chosen"],"soft",{soft:pads[0]!.name,fit:pads[1]!.name,chosen:"From materials"})}</div>
      <div id="seat-controls" hidden><div class="two">${dial("span","Support span",60,60,100,5," mm")}${dial("acceleration","Steering",0,-1,1,.1," m/s²",1)}</div></div>
      <div class="footline"><span>Arrows show vertical reactions.</span><button data-center>Center load ${icon("reset")}</button></div>`))}</div>
  ${trialBench()}
  ${detail("How the grip calculation works",`<p>At offset e and half-span b, the vertical reactions are mg(1 ± e/b)/2. Divide the magnitude of each by twice the friction coefficient for the squeeze per opposed pad. With support below, both reactions must remain nonnegative. There is no allowance for side loads, vibration or shock here.</p>
    ${table("Model comparison for four contacts",["Per pad","Layers","Active volume","Free squeeze","Fixed squeeze"],pads.map((p,i)=>[p.name,String(p.layers),fmt(p.volume)+" cm³",fmt(4*p.capacity)+" N",(i?"16.04":"17.79")+" N"]))}
    <p>Squeeze is for four pads. Free expansion uses an ideal equilibrium against a 100 N/mm support with a compliant contact. The fixed-area runs use the least reaction in the final 20 ms of a 250 ms simulation. Keeping the area fixed roughly halves the force. The frame must allow lateral expansion for the first estimate to apply.</p>
    <p>In a separate steering case, accelerating at 1 m/s² with the center of mass 150 mm below the handle shifts a 20 mm offset to 35.29 mm. A 60 mm span then loses contact on one side. An 80 mm span held both contacts in the model.</p>`)}
  </div></section>`;
}


function arm(runs:Runs,live:Live,art:Images) {
  const base=elbow(2,300,40);
  return photo(3,art.elbow,"A cutaway of a robotic elbow showing braided tendons routed through a guide.","Hand the load <em>to a ligament.</em>",
    "A tendon can pull hard. A ligament can hold tension while the muscle relaxes. Try handing off a 2 kg load in a single step, then spread the transfer over 300 milliseconds.")
    +rig("elbow",live)
    +pair("Tune the arm to its load.",
      `<p>A 2 kg weight at 300 mm and a uniform 0.8 kg forearm make ${fmt(base.torque,3)} N·m at the elbow. A tendon pulling 40 mm from the joint must supply <strong>${fmt(base.tension)} N</strong>. Shorten its lever arm and the required pull grows.</p>
      <p>Attach two springs 100 mm along the forearm. Slide the other ends up opposite sides of a circular guide. Raising them from 5.33 to 32 mm balances the extra 2 kg.</p>
      <p>Try <strong>2.4 kg at 350 mm</strong>. How far must you bring the load back to fit the guide?</p>
      <a href="#run=hold_step.300.100~hold_step.0.100" class="inline">Overlay the 2 kg handoffs ${icon("up")}</a>`,
      figure("Where does the arm run out of room?","Live calculation",`<div id="moment">${reach(2,300,40)}</div>
        <div class="two">${dial("payload","Payload",2,0,3,.1," kg",1)}${dial("reach","Reach",300,250,350,5," mm")}</div>
        ${dial("radius","Tendon radius",40,30,40,1," mm")}
        <p class="key">The arrow shows the pull a tendon would supply on its own. The bar shows how much of the spring adjustment the same load uses.</p>`))
    +detail("Why change the setting with the forearm horizontal?",`<p>Each ideal spring pulls in proportion to its full length, with stiffness 1,103.625 N/m. If b is the attachment distance, k the rate and z the eye height, the pair’s torque is 2kbz sin θ with θ measured from straight down. Gravity has the same angle dependence for an inline load. The best single setting for 0 and 2 kg still needs ±73.575 N of correction at a 40 mm radius.</p>
      <p>At horizontal both springs stay 107.70 mm long throughout the change. Each already pulls with 118.86 N. The arm carries 220.73 N of compression. Move the eyes in proportion to transferred weight and lock them. A free selector can slip away from equilibrium. A finite relaxed length, guide friction, slack and the power to lift and reset still matter.</p>
      <p>Fix the load rigidly with its center 150 mm below the grip. The extra gravity term has amplitude 2.943 N·m and the loaded eyes move back 13.33 mm. Changing settings at constant radius takes 2.943 J. A guide centered on the forearm attachment can instead keep spring lengths constant. It requires 65.32 mm of empty-arm clearance and gives 250.16 N of compression under load.</p>`)
    +detail("What would it take to lift the load?",`<p>Raising the 2 kg load and forearm from 10° off vertical to horizontal takes 6.96 J against gravity. Assume an ideal linear actuator with 100 kPa blocked stress and 5% free contraction. Against a constant load it delivers at best one quarter of their product, or 1.25 kJ/m³. Lifting the payload alone by 300 mm takes 5.886 J and would use at least 4.71 liters of that material.</p>
      <p>Routing changes the peak pull. A straight tendon from 250 mm above the elbow to 50 mm along the forearm travels 44.4 mm. Its leverage nearly vanishes at the start. For a smooth one-second lift it peaks at 343 N. Wrapping around a 40 mm radius requires 55.9 mm of stroke and peaks near 177 N. The longer stroke nearly halves the peak force the actuator has to deliver.</p>
      <p>With the grip 60 mm beyond the wrist, a horizontal 300 mm forearm and 250 mm upper arm of 1 kg, the centered case already needs 15.16 N·m at the shoulder. That sets a starting torque for sizing the shoulder and its brake.</p>`)
    +pair("Take the weight gradually.",
      `<p>As the support lets go, suppose a 10 N shortage in tendon pull leaves 0.40 N·m for the joint to absorb. The final angular error is only 0.143°. The peak depends on how the weight arrives.</p>
      <p>Hand it over in one step and the elbow swings past our 0.2° limit. Spread the same change over 150 ms and it stays inside. In this comparison the load inertia is already present. Only the residual torque changes.</p>`,
      figure("Elbow motion during transfer","Native replay",`
      ${plot(runs,{id:"handoff",line:"step",label:"Step",compare:["handoff","ramp","Ramp"],min:0,max:.25,unit:"°",marks:["0","100","200","300","400","500 ms"],digits:3,guide:.2})}
      <div class="stats">${["step","ramp"].map((k,i)=>stat(i?"Ramp peak":"Step peak",fmt(metric(runs,"handoff",k),3),"°")).join("")}</div>
      <div class="footline"><span>Dashed line at the 0.2° study limit.</span>${download("handoff")}</div>`))
    +pair("Can a ligament hold quietly?",
      `<p>One idea gives two overlapping straps shallow ribs that change shape under tension. As the first strap passes its load to the other, one set of ridges could sink to match the other.</p>
      <p>The center is deceptive. With a 5% registration error the two strips line up exactly at equal load, yet separate by 1.25 µm at the edges. A camera trained on the center would miss it.</p>
      <p>A separate pair offset a quarter pitch might reveal the load split from the phase of the two profiles. That idea needs a blind test against known forces.</p>`,
      figure("Slide the ribs out of alignment","Hypothesis",`<div id="lap">${overlap(5)}</div>
      ${dial("registration","Offset as a share of pitch",5,0,25,.5,"%",1)}
      <p class="key">At 176.58 N, the assumed mismatch is 8 |1 − 2f| |sin(πδ)| µm. One strip carries fraction f and δ is the pitch offset as a fraction. The 1 µm tolerance is illustrative.</p>`))
    +detail("Where the tendon can lose its travel",`<p>At 30 mm radius a 2° joint budget leaves 1.047 mm. A 200 N/mm strap and the axial stretch in a 20 mm overlap already use 1.507 mm before slip. At 40 mm they leave 0.266 mm. A softer joint helps with small changes in angle but costs more travel.</p>
    <p>A separate idea wraps a tendon around a drum. Three turns at friction coefficient 0.20 reduce the ideal holding force to 4.07 N at 40 mm radius, or 5.43 N at 30 mm. Drop the coefficient to 0.15 and those rise to 10.45 and 13.93 N. Wear, creep and the sound of release need measurement.</p>`)+end;
}


function motion(runs:Runs,art:Images) {
  return photo(4,art.carriage,"Two opposing elastomer stacks move a carriage with a suspended brass weight.","Move ten centimeters. <em>Then stop.</em>",
    "Suspend the load from a pivot. The hand now has two seconds to move and one second to show how much the weight keeps swinging.")
    +`<div class="experiment-lead"><h3>Time the push to catch the swing.</h3>
    <p>The <b>Short</b> push leaves a 7° swing. Pick <b>Three parts</b> to catch it. Then change the hanging length to <b>120 mm</b> and hit <b>Match the swing</b>. The same hand now needs a different rhythm.</p></div>`
    +apparatus(runs,"swing")
    +detail("Why 388 milliseconds? Try nine different pendulums.",`<p>The pivot follows a prescribed path. A 150 mm pendulum takes 388.47 ms to swing from one side to the other at small angles. Splitting the acceleration and braking pulses at that interval cancels the residual swing. Each profile moves the pivot 100 mm from rest to rest.</p>
      <p>FrankenSim solves the small-angle model in your tab. Multiply the angle in radians by the drop h to get the relative displacement. The same equation describes a mass on a spring of stiffness mg/h, driven by the mass times the rail’s acceleration. Each run samples the motion 6,000 times at 0.5 ms intervals. The plot shows a sample every 10 ms. Position and speed at the stop give the remaining amplitude.</p>
      <p>Choose <b>Three parts</b> to send a quarter of the push, half, then the last quarter. <b>Match the swing</b> rounds the half period to the nearest millisecond. For three parts spaced more than 400 ms apart, we narrow the pulses to keep the two-second move. The original two- and three-part commands used 388 ms spacing.</p>
      <p>What if the handle hangs a little higher or the pivot rubs? We compared the linear Rust result to a separate nonlinear calculation with drops of 120, 150 and 180 mm and damping ratios of 0, 0.05 and 0.10. Two pushes can lose to a single wider push. Three kept all nine cases below 0.33° in the second after stopping.</p>
      ${table("Swing after stopping",["Push","Linear at 150 mm","Worst of nine"],[["Short","7.016°","9.683°"],["Wide","1.469°","1.468°"],["Two parts","0.0134°","1.762°"],["Three parts","0.000026°","0.321°"]])}`)
    +`<div class="experiment-lead"><h3>Now make the muscles do it.</h3>
    <p>Give a pair of electric muscles <b>only current</b>. FrankenSim finds the motion of the 0.8 kg hand and 2 kg load. The bright layers carry more charge. Select <b>Smooth path</b> to cut the peak from <b>1,212 to 944 volts</b> with the same two stacks.</p></div>`
    +apparatus(runs,"shape")
    +detail("What changed between the first drive and the smooth path?",`<p>With fixed-area capacitors and an effective length of 636 mm, a 17.98 cm³ pair moved only 54.04 mm by 2 s. At 82.65 cm³ per side the larger pair could follow the 2 kg move. These tests used two separate current sources.</p>
      <p>With free expansion and 33.72 cm³ per side, two separate commands reached 1,017 V carrying a known 2.4 kg. Moving a fixed total charge between the same stacks cut the peak to 920 V. A single bidirectional source supplied 96.41 mJ and took back 89.81 mJ. Stored energy fell 0.86 mJ. That accounts for 7.46 mJ of heat. A practical driver would have losses of its own.</p>
      <p>For the smooth path, let z be a degree-six spline whose first four derivatives vanish at both ends. For a pendulum of length h and damping ratio ζ, set L = h/g and τ = 2ζ√L. The payload follows y = z + τz′, while the hand follows x = y + Lz″. Both reach rest together in the small-angle equations. A search over the spline coefficients penalized pulling while stretched. We checked voltage afterward.</p>
      <p>At 2.4 kg the smaller soft pair reached 1,026 V on this path. Reducing travel gain from 6 to 5.71 gave 980 V. Keeping gain 6 and increasing volume to 20.23 cm³ gave 944 V. Both sizes assume a 19 kPa modulus, 1,000 parallel 66 µm layers per side and an ideal transmission. The fitted 46.65 kPa case needs another sizing calculation.</p>`)
    +pair("Hide 400 grams from the hand.",
      `<p>Tell the controller to expect 2 kg. Hang 2.4 kg instead. With 20.23 cm³ per stack, the hand travels 97.92 mm in two seconds, then coasts to almost 107 mm.</p>
      <p><strong>The muscle can double as a sensor.</strong> Read the voltage difference every 4 ms and use the known charge to infer position, then mass. Select <b>Estimate mass</b> to see the change.</p>
      <p class="impact"><b>${fmt(metric(runs,"estimate","load")/metric(runs,"learn","load"),0)}×</b><span>smaller peak payload error<small>${fmt(metric(runs,"estimate","load"),3)} mm to ${fmt(metric(runs,"learn","load"),3)} mm</small></span></p>`,
      bench(runs,"sensing"))
    +pair("Zero the voltage reading.",
      `<p>The signals are hundreds of volts. A bias of <strong>0.56 V</strong> still moves the payload outside the 1 mm target. Take one reading at a known position and subtract that offset.</p>
      <p>Now try rounding to whole volts. The hand needs the tiny differences between readings to track its motion.</p>`,
      bench(runs,"calibration"))
    +delayStudy()
    +detail("How the 72-case comparison works",`<p>We ran the controller model at 1.6, 2 and 2.4 kg with stiffness errors of ±1%, voltage gain errors of ±0.1%, offsets of ±0.56 V and delays of 0, 4 and 8 ms. Within each delay group the mass increases every eight bars. We checked the position error every millisecond, the voltage against 950 V and the acceleration against 1 m/s².</p>
      <p>Shortening the 30 ms derivative filter by the measured delay brings the largest position error down from 2.384 to 0.750 mm across this grid. A further 32 cases with intermediate settings put the largest error at 0.991 mm. These are separate closed-loop calculations. Each native replay above tests the recorded current commands on the Rust model.</p>`)
    +detail("How to read position from voltage",`<p>Use the charge difference divided by total charge, d, and the voltage difference divided by 1,000 V, e. For position x measured from center, write z = x/H, where H = 396 mm. Then e = d(1 + z²) − 2z. This decreases continuously with position in the operating range.</p>
      <p class="equation">x = H (d − e) / [1 + √(1 − d(d − e))]</p>
      <p>The model starts with a known hand position and a total of 124.18 µC. It assumes exact current delivery and no leakage. It infers load motion from the pendulum equation, integrates force twice to estimate mass and corrects the next current request. Its voltage readings round to 0.1 V. Its command limits are 1.5 mA and a predicted 950 V per layer.</p>
      <p>Keeping the corrections active through the last second reduces the remaining motion. Gross electrical draw rises from 85.9 to 114.4 mJ. Both runs return energy to the source.</p>`)+end;
}

function dwell(runs:Runs) {
  return section(5,"Borrow charge. <em>Hold still.</em>",
    "Leave the carriage at its destination for one minute. As the charge leaks away it drifts 2.16 mm. Can we hold it within a millimeter using only the charge left in the two muscles?")
    +apparatus(runs,"dwell")
    +`<div class="reserve-story">
      <div><span>01 / Transfer</span><strong>49.1 nA</strong><p>Move this tiny current or less from one stack to the other. The worst drift drops to 0.156 mm.</p></div>
      <div><span>02 / Wrong loss</span><strong>51.94 s</strong><p>Shorten the leakage time constant from 30 to 20 minutes. Keep the old command and drift reaches 1 mm just before the minute ends.</p></div>
      <div><span>03 / Retuned</span><strong>0.190 mm</strong><p>Match the command to the faster leak. The pair holds its position within this band with just 0.642 µC left on the donor side.</p></div>
    </div>`
    +detail("Why there is a time limit",`<p>Start a separate test exactly at rest at +50 mm. Write the two charges as fractions u and v of the original total. Let p = 1 − 50/396 and n = 1 + 50/396. Force balance requires p u² − n v² = 0.798630. The initial values are 0.957283 and 0.042717. With v down to zero, u must still be at least 0.956054. Losing just 4.395% of the original total exhausts the reserve.</p>
      <p>With identical shunt resistance R, the time constant τ = R C₀ uses the 124.18 nF undeformed capacitance. The loss rate is (p²u + n²v)/τ. Integrating along the force balance gives a maximum exact hold of 0.0580381 τ. Sixty seconds needs τ of at least 1,034 seconds under these assumptions. Permitting motion, adding charge or using a mechanical support changes the question.</p>
      <p>These runs measure horizontal drift. A vertical hold would require a separate load path. Sliding 2.4 kg another 100 mm along an outstretched arm adds 2.354 N·m at the elbow alone.</p>`)+end;
}


function evidence(runs:Runs,revision:string) {
  const collections: [string,string[]][] = [
    ["Fingertip",["fixed","free","matched","light"]], ["Joint and pivot",["handoff","swing"]],
    ["Drive",["triangles","spline"]], ["Load estimate",["estimate","feedback","learn","follow"]],
    ["Calibration",["biased","zeroed","coarse"]], ["Charge loss",["passive","transfer","mistuned","retuned"]],
  ];
  const size=Object.keys(runs).length;
  return section(6,"What would we <em>build first?</em>",
    "A single moving fingertip with an instrumented spring. Then a handle supported from below. The strongest design uses a different part of the hand for each job.")
    +`<ol class="steps">
      <li><span class="micro">01 / Touch</span>${plates.touch}<h3>Watch the release.</h3><p>Track both moving surfaces, contact force and charge on one clock. Watch for rebound after discharge in each mounting.</p></li>
      <li><span class="micro">02 / Carry</span>${plates.support}<h3>Weigh both ends.</h3><p>Measure both support forces as the hand takes the weight. Compare slip and tilt while steering with a pivot and a rigid grip.</p></li>
      <li><span class="micro">03 / Listen</span>${plates.listen}<h3>Find the noise.</h3><p>Keep the microphone still and the string muted. Start with the electronics. Add the strip, tendon and finger one at a time to locate each click.</p></li></ol>
      ${laminate()}
      <div class="register" id="replay">
      <div class="takeaway">
        <div><p class="micro">FrankenSim &nbsp; / &nbsp; Offline edition</p><h3>Take the lab with you.</h3>
          <p>Get the Rust engine in WebAssembly, the grip solver, all the scenes and the research graph. Unpack the archive, run <code>bun serve.ts</code> and open the address it prints.</p>
          <div class="actions"><a class="btn go" href="${route}lab.tar.gz" download>Download the lab ${icon("download")}</a><a class="btn" href="/#machines">Explore more machines ${icon("go")}</a></div>
        </div>
        <div class="kit-files">
          <a href="#live-finger"><b>${rigs.length}</b><span>Live assemblies<small>Knuckle and elbow · .fsim</small></span>${icon("up")}</a>
          <a href="${route}rigs/stacks.json" download><b>${suite.cases.length*4}</b><span>Stack simulations<small>Two mountings, two loads · JSON</small></span>${icon("download")}</a>
          <a href="${route}runs.json" download><b>${size}</b><span>Native replays<small>Probes and reference peaks · JSON</small></span>${icon("download")}</a>
        </div>
      </div>
      <h3>Replay a scene from the terminal.</h3>
      <p>Download a scene below to update the command, then run it with <a href="${github}">FrankenSim</a>. The expanding layers use the <code>dielectric_layer</code> element. For the carriage, compare both trajectories with the <a href="${route}inputs/target.csv" download>smooth target CSV</a>.</p>
      <div class="cmd"><code>frankensim --json system fixed.json</code><button type="button" data-copy>Copy</button></div>
      <div class="files">${collections.map(([label,ids])=>`<div><strong>${label}</strong><div>${ids.map(id=>`<a href="${route}inputs/${id}.json" download>${titles[id]} ${icon("download")}</a>`).join("")}</div></div>`).join("")}</div>
      <p class="key">The native replays come from an arm64 build based on <code>${revision.slice(0,10)}</code> with local changes. Each record includes the build hash, input digest, plotted samples and peaks. <a href="${route}notices.txt">Software credits</a></p>
      ${detail("Sampling and comparison rules",`<p>Fingertip points are 0.25 ms apart. The elbow plot uses every fifth 0.25 ms sample. The linear pendulum uses every twentieth 0.5 ms sample. The carriage traces show every tenth 1 ms sample. The minute-long holds show every tenth 20 ms sample. Peak measurements use the full saved sampling grid, so a peak can fall between plotted points.</p>
      <p>At each sample, compare each body to its own target. For the smooth move the two trajectories are in the CSV. For the hold use the larger absolute error from 100 mm. For the pendulum use the angle and angular velocity at the stop to compute the undamped residual amplitude. The nonlinear comparison comes from a separate integration.</p>`)}
      </div>`+end;
}

export function article(runs:Runs,art:Images,revision:string,live:Live) {
  return header+`<main id="main">`+hero(art,live)+workshop(live)+investigation()+touch(runs,art)+materials(art,live)+carryWeight(art)+arm(runs,live,art)+motion(runs,art)+dwell(runs)+evidence(runs,revision)+`</main>
  <footer class="closing"><div class="wrap"><a href="/" class="brand"><img class="mark" src="/icon.svg" width="30" height="30" alt="">FrankenSim</a>
  <a href="/docs/">Documentation</a><a href="${github}">Source on GitHub ${icon("out")}</a><a href="#main">Back to top ${icon("up")}</a></div></footer>`;
}
