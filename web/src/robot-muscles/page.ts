/** The study in reading order. The first view of each interactive is built from the same functions used for updates. */
import { chapters, elbow, grip, metric, pads, route, summary, type Runs, titles } from "./study";
import { control, dial, download, fmt, heroPlot, heroStats, icon, notes, plot, stat } from "./charts";
import { handle, material, overlap, reach } from "./diagrams";
import { bench, swing } from "./panels";
import { concepts, controls, ideaBook } from "./ideas";

const github = "https://github.com/Dicklesworthstone/frankensim";
const section = (index:number, headline:string, introduction:string) => {
  const [id,name,color]=chapters[index]!;
  return `<section class="chapter" id="${id}" style="--chapter:${color}" aria-labelledby="${id}-heading"><div class="wrap">
    <div class="opener"><p class="micro"><i class="joint on"></i>0${index+1} &nbsp;/&nbsp; ${name}</p>
      <h2 class="d2" id="${id}-heading">${headline}</h2><p class="lede">${introduction}</p></div>`;
};
const end="</div></section>";
const pair=(title:string,copy:string,figure:string) => `<div class="pair"><div class="essay"><h3>${title}</h3>${copy}</div>${figure}</div>`;
const detail=(label:string,body:string)=>`<details class="method"><summary>${label}</summary><div>${body}</div></details>`;
const table=(name:string,head:string[],rows:string[][])=>`<div class="table-wrap" role="region" aria-label="${name}" tabindex="0"><table>
  <thead><tr>${head.map(h=>`<th scope="col">${h}</th>`).join("")}</tr></thead>
  <tbody>${rows.map(([first,...rest])=>`<tr><th scope="row">${first}</th>${rest.map(v=>`<td>${v}</td>`).join("")}</tr>`).join("")}</tbody>
</table></div>`;
const figure=(title:string,kind:string,body:string)=>`<figure class="bench"><figcaption><strong>${title}</strong><span class="source">${kind}</span></figcaption>${body}</figure>`;
const nav=chapters.map(([id,label,c])=>`<a href="#${id}" style="--chapter:${c}"><i class="joint"></i>${label}</a>`).join("");
const header=`<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="bar">
  <a class="brand" href="/" aria-label="FrankenSim home"><img class="mark" width="32" height="32" src="/icon.svg" alt="">FrankenSim</a>
  <nav class="chapters" aria-label="Study">${nav}</nav>
  <div class="tools"><a class="btn ghost sm docs-link" href="/docs/">Docs</a>
  <a href="${github}" class="btn go sm">GitHub${icon("out")}</a>
  <details class="menu"><summary aria-label="Study navigation">${icon("menu")}</summary><nav aria-label="More">${nav}<a href="/">Overview</a><a href="/docs/">Docs</a></nav></details></div>
</div><span class="progress" aria-hidden="true"><i></i></span></header>`;

interface Images {hand: string; grip:string}
function hero(runs:Runs,art:Images) {
  return `<section class="opening" aria-labelledby="headline">
    <div class="cover"><div class="image-plane"><img src="${art.hand}" alt="Concept illustration of a ceramic robot finger touching a guitar string, with braided tendons exposed." width="1672" height="941" fetchpriority="high">
    <a class="pin tendon" href="#materials"><i></i>Braided tendon</a><a class="pin finger" href="#touch"><i></i>Moving pad <b>9 g</b></a></div></div>
    <div class="wrap intro">
      <div class="intro-copy"><p class="pill micro"><span class="joint on"></span>Design study <i></i> Robot muscles</p>
      <h1 class="d1" id="headline">Robot muscles<span>,</span><br><em>without motors</em>.</h1>
      <p class="lede">${summary}</p>
      <div class="actions"><a class="btn go" href="#touch">Test the fingertip ${icon("down")}</a><a href="#grip" class="btn">Try the grip ${icon("go")}</a></div></div>
    </div>
    <div class="wrap deck"><figure id="pulses" class="console">
      <div class="switch"><figcaption class="micro">Change the film</figcaption>${control("film","Fingertip comparison",["fixed","free","matched"],"fixed",{fixed:"Fixed area",free:"Free area",matched:"Same force"})}<p data-film-note>${notes.fixed}</p></div>
      <div class="scope"><button class="play" type="button" aria-label="Play slow replay" title="Play slow replay">${icon("play")}</button><div data-wave>${heroPlot(runs,"fixed")}</div></div>
      <div class="hero-stat" data-peaks aria-live="polite">${heroStats(runs,"fixed")}</div>
    </figure><div class="under"><p>Concept illustration · Simulated contact with a spring load</p><a href="#evidence"><i class="joint on"></i>FrankenSim replay · ${Object.keys(runs).length} scenes ${icon("down")}</a></div>
    </div>
  </section>`;
}
function touch(runs:Runs) {
  const n=(id:string,key:string)=>metric(runs,id,key);
  return section(0,"Touch the string. <em>Let it go.</em>",
    "Put a small moving pad inside a rigid fingertip. A thin tendon pulls the pad forward. A spring pulls it back. When the hand closes around a handle, a broad stop takes the weight.")
    +pair("Measure the load itself.",
      `<p>Each electrical pulse pulls a 9 g pad across a 0.10 mm gap. The pad can push a separate 1 g mass against a spring, then part company with it. The spring has the local stiffness of the string in our guitar example. We measure how far <strong>the load</strong> moves.</p>
      <p>The second pulse is stronger. It starts 100 ms after the first, with both masses still free to move. Our target for that second push is 1.5 mm and one clean contact.</p>
      <p>Halve the damping and the load travels farther. Drag across the force trace to see a magnified view of the gap. The charge hits zero at 145 ms. Watch the pad a few milliseconds later.</p>`,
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
      <p>The dynamic fixture above has its own 355.56 N/m return. A less damped pad with a gentler discharge avoided the nominal second touch, then passed 70 of 81 variations of pad damping, gap, load damping and load stiffness. The original 2 N·s/m setting passed all 81 in the fixed-area model. These are sampled design cases. They say nothing about production yield or audible noise.</p>`)+end;
}

function materials() {
  return section(1,"What could make a strip <em>pull?</em>",
    "We tried to separate three explanations for motion in a polymer. A film can spread as it thins, polar segments can turn, or neighboring segments could shift past one another. Each explanation suggests a different test.")
    +pair("Start with a material that might fail.",
    `<p>FrankenChemistry estimated how many strands in an illustrative polyurethane network would carry stress. Assuming ideal rubber elasticity at room temperature, the more compliant estimate at 95% conversion gives 1.90 MPa. In our expanding model the pad advances only 65 µm. It never crosses the 100 µm gap.</p>
    <p>Near the point where a network first forms, the calculated film is soft enough to push the load. Most of the mass at 68% conversion still sits outside the spanning network. Its durability is unknown.</p>`,
    figure("One recipe, three assumed conversions","Calculated",
    `${table("Conditional network predictions",["Conversion","Finite clusters","Modulus","Travel"],[
      ["68%","62.27%","12.78 kPa","1.991 mm"],["75%","25.91%","184.7 kPa","0.423 mm"],["95%","0.37%","1,902 kPa","0 mm"]])}
    <p class="key">Strong pulse, 85 µC. Travel is the peak displacement of the load as the film expands sideways. The recipe has no measured rubbery plateau.</p>
    ${detail("From strand density to stiffness",`<p>Use the phantom network estimate, which allows junctions to fluctuate. With strand density ν, E = 3νRT at 298.15 K. The assumed batch volume is 120 cm³. At 95% conversion, ν = 255.70 mol/m³. Holding junctions to the overall deformation instead gives three times that modulus in this example.</p>
    <p>Even a passive transmission is short of energy in the 95% case. With the two charges starting from rest, a bound on energy above the instantaneous minimum gives 0.875 mJ. The load spring alone needs ½kx² = 0.933 mJ. This bound assumes one uniform expanding layer with no initial energy or other power source.</p>`)}`))
    +pair("Two attachments, opposite signals.",
    `<p>Imagine two overlapping polymer segments that can slide a short distance. An electric field favors one alignment. Attach one pair of ends and that shift shortens the strip. Attach the other ends and it lengthens.</p>
    <p>Increase the tension in this two-state model. The peaks in switching capacitance separate. A reading at a single voltage can miss the change completely.</p>
    <p><strong>There’s a catch.</strong> The diagonals of a hinged diamond can give the same electrical signature. To identify sliding, we would have to see the segments move relative to each other and test whether blocking that movement removes the stroke.</p>`,
    figure("A signature to look for","Hypothesis",`<div id="response">${material(100)}</div>
      ${dial("stress","Tensile stress",100,0,150,5," kPa")}
      <p class="key">Illustrative 5 µm film. Each peak starts at 25 V and shifts by 0.125 V per kPa in opposite directions. The curves show the same normalized two-state response with a width of about 145 V at half height.</p>`))
    +detail("What can we learn from the ear?",`<p>The protein prestin helps outer hair cells change length. In <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7148382/">measurements on those cells</a>, tension shifts the voltage where nonlinear capacitance peaks. That suggested looking for a load-dependent electrical signal in a dry synthetic strip.</p>
      <p>The sliding example assumes a 10% change in length, a 4 mC/m² change in polarization and a switching group of 125 nm³. Making that group eight times smaller cuts the predicted best force times travel per volume from 11.22 to 0.423 kJ/m³. Whether enough segments would move together is unknown.</p>`)
    +detail("What if two polar rods turn instead?",`<p>Connect two stiff helices at a flexible hinge. A <a href="https://pubmed.ncbi.nlm.nih.gov/797240/">protein helix has an electrical dipole</a>. A synthetic polar polymer could play the same role. Arrange both dipoles to point toward the hinge. A field across the pair could tilt the rods, bringing their ends closer while the helices stay intact.</p>
      <p>At an assumed 100 debye per rod and 20 MV/m, a shift from 30° to 35° shortens the span by 5.4%. The change in field energy per pair is only 0.24 times the thermal energy kT at room temperature. A large change of shape can coexist with very little useful work.</p>
      <p>Look first for charge under tension. Mirroring orientation should reverse the signal. A locked hinge and a neutral strip test how much of it comes from ordinary deformation. Compare the two strips on separate electrical nodes before wiring them together, since opposite slopes can cancel.</p>
      <p>In a slow ideal calculation, using the opposite polarity before pulling reduced active volume from 10.38 to 4.49 cm³. Most of the change came from widening the field range. Keeping the span fixed at 20 MV/m and shifting the center reduced it only to 9.78 cm³. With a 20 ms response time, the wider bipolar sinusoid at 10 Hz required 11.53 cm³. Reversal, alignment, heat and aging are all open questions.</p>
      <p>A second track could adjust stiffness if capacitance peaks at a chosen length. First compare the simpler option of holding the strip at fixed voltage or isolating its charge. The illustrative stiffness increment falls to about 14% of its ideal value at 10 Hz with a 631 pF strip and a 10 MΩ leak.</p>`)
    +detail("Why switch a small part of the tendon?",`<p>If every site in 0.10 cm³ of a hypothetical material at one mole per liter changed state by one electron, one transition would take 9.65 coulombs. Doing that in 50 ms takes 193 A on average. Thinner fibers shorten the travel distance for ions but leave the total charge unchanged.</p>
      <p>Instead, a small electrical change at the overlap of two fibers could select which fiber takes the tension. Switching one thousandth as much material cuts the required charge by the same factor. Another source must do the lifting. Ordinary swelling, heating or a slow reset could rule out the idea.</p>`)
    +detail("Why the softer film has two size estimates",`<p><a href="https://doi.org/10.1021/acsami.2c23026">Adeli and colleagues, Table 3</a>, report 12.1% lateral strain for a 66 µm film at 1,000 V and a tensile value of 19 ± 5 kPa. Treating that tensile value as a small-strain modulus is an assumption. Fitting the ideal free-expansion law to that one strain gives 46.65 kPa. We carried both options forward.</p>
      <p>For the fit, thickness stretch λ = 1/1.121² and E = 3ε(1,000/d₀)²/(λ − λ⁴) with relative permittivity 3.02. The corrected thickness is 52.52 µm, giving 19.04 V/µm, different from the table’s 20.9. The simulations set charge density using the original thickness. No 10 Hz stack or operating rating follows from that measurement.</p>`)+end;
}

function carryWeight(art:Images) {
  return `<section id="grip" class="chapter grip-section" style="--chapter:${chapters[2][2]}" aria-labelledby="grip-heading">
  <div class="scene"><img alt="Concept illustration of a hand curled under the handle of a vacuum cleaner." src="${art.grip}" width="1672" height="941" loading="lazy">
  <div class="wrap"><div class="opener"><p class="micro"><i class="joint on"></i>03 &nbsp;/&nbsp; Grip</p>
  <h2 class="d2" id="grip-heading">Now pick up a <em>vacuum cleaner.</em></h2>
  <p class="lede">The muscles that feel a string have little margin for an awkward grip. Curl the fingers underneath the handle and the bones can take the weight directly.</p>
  <span class="art-note">Concept illustration · Supported grip</span></div></div></div><div class="wrap">
  ${pair("Move the weight off center.",
    `<p>Start with two opposing pads at each end of a 60 mm span. Friction must hold up a 2 kg load. All four pads together need 32.7 N of squeeze. At a 20 mm offset the total is unchanged, yet each forward pad needs 13.625 N.</p>
    <p>FrankenRobotics solved the forces and moments at the contacts. Checking each pad separately exposed how little room remained. The two large expanding stacks below allow just <strong>${pads.map(p=>fmt(grip(2,0,.6,p.capacity).allowance)).join(" and ")} mm</strong> of offset.</p>
    <p>Switch to support from below. Now the important question is whether the weight falls between the supports. Beyond the span the handle tips unless another contact restrains it.</p>`,
    figure("Can each contact carry its share?","Live calculation",`
      ${control("support","Contact type",["pinch","ledge"],"pinch",{pinch:"Pinch",ledge:"Support below"})}
      <div id="contact">${handle(2,20,.6,0,false)}</div>
      <div class="two">${dial("mass","Load",2,1,3,.1," kg",1)}${dial("offset","Offset",20,0,45,.5," mm",1)}</div>
      <div id="pad-controls">${dial("friction","Friction coefficient",.6,.25,1,.05,"",2)}
      ${control("pad","Stack stiffness",["soft","fit"],"soft",{soft:pads[0]!.name,fit:pads[1]!.name})}</div>
      <div class="footline"><span>Arrows show vertical reactions at rest.</span><button data-center>Center load ${icon("reset")}</button></div>`))}
  ${detail("How the grip calculation works",`<p>At offset e and half-span b, the vertical reactions are mg(1 ± e/b)/2. Divide the magnitude of each by twice the friction coefficient for the squeeze per opposed pad. With support below, both reactions must remain nonnegative. There is no allowance for side loads, vibration or shock here.</p>
    ${table("Model comparison for four contacts",["Per pad","Layers","Active volume","Free squeeze","Fixed squeeze"],pads.map((p,i)=>[p.name,String(p.layers),fmt(p.volume)+" cm³",fmt(4*p.capacity)+" N",(i?"16.04":"17.79")+" N"]))}
    <p>Squeeze is for four pads. Free expansion uses an ideal equilibrium against a 100 N/mm support with a compliant contact. The fixed-area runs use the least reaction in the final 20 ms of a 250 ms simulation. Keeping the area fixed roughly halves the force. The frame must allow lateral expansion for the first estimate to apply.</p>
    <p>In a separate steering case, accelerating at 1 m/s² with the center of mass 150 mm below the handle shifts a 20 mm offset to 35.29 mm. A 60 mm span then loses contact on one side. An 80 mm span held both contacts in the model.</p>`)}
  </div></section>`;
}


function arm(runs:Runs) {
  const base=elbow(2,300,40);
  return section(3,"The empty arm <em>matters too.</em>",
    "A spring can balance a loaded arm at every angle. Put the load down and the same spring tries to raise the empty hand. A second tendon would need to pull back with 147 N.")
    +pair("Give the springs a movable anchor.",
      `<p>A 2 kg weight at 300 mm and a uniform 0.8 kg forearm make ${fmt(base.torque,3)} N·m at the elbow. A tendon pulling 40 mm from the joint must supply <strong>${fmt(base.tension)} N</strong>. Shorten its lever arm and the required pull grows.</p>
      <p>Try two springs attached 100 mm along the forearm. Their other ends slide together on opposite sides of a circular guide. Raising the two attachment points, or eyes, from 5.33 to 32 mm changes the setting from empty to loaded.</p>
      <p>Try 2.4 kg and 350 mm. The eyes would have to rise through the top of the guide. A stronger fingertip can’t fix that.</p>`,
      figure("Where does the arm run out of room?","Live calculation",`<div id="moment">${reach(2,300,40)}</div>
        <div class="two">${dial("payload","Payload",2,0,3,.1," kg",1)}${dial("reach","Reach",300,250,350,5," mm")}</div>
        ${dial("radius","Tendon radius",40,30,40,1," mm")}
        <p class="key">The arrow shows the pull a tendon would supply on its own. The bar shows how much of the spring adjustment the same load uses.</p>`))
    +detail("Why change the setting with the forearm horizontal?",`<p>Each ideal spring pulls in proportion to its full length, with stiffness 1,103.625 N/m. If b is the attachment distance, k the rate and z the eye height, the pair’s torque is 2kbz sin θ with θ measured from straight down. Gravity has the same angle dependence for an inline load. The best single setting for 0 and 2 kg still needs ±73.575 N of correction at a 40 mm radius.</p>
      <p>At horizontal both springs stay 107.70 mm long throughout the change. Each already pulls with 118.86 N. The arm carries 220.73 N of compression. Move the eyes in proportion to transferred weight and lock them. A free selector can slip away from equilibrium. A finite relaxed length, guide friction, slack and the power to lift and reset still matter.</p>
      <p>Fix the load rigidly with its center 150 mm below the grip. The extra gravity term has amplitude 2.943 N·m and the loaded eyes move back 13.33 mm. Changing settings at constant radius takes 2.943 J. A guide centered on the forearm attachment can instead keep spring lengths constant. It requires 65.32 mm of empty-arm clearance and gives 250.16 N of compression under load.</p>`)
    +detail("What would it take to lift the load?",`<p>Raising the 2 kg load and forearm from 10° off vertical to horizontal takes 6.96 J against gravity. Assume an ideal linear actuator with 100 kPa blocked stress and 5% free contraction. Against a constant load it delivers at best one quarter of their product, or 1.25 kJ/m³. Lifting the payload alone by 300 mm takes 5.886 J and would use at least 4.71 liters of that material.</p>
      <p>Routing changes the peak pull. A straight tendon from 250 mm above the elbow to 50 mm along the forearm travels 44.4 mm. Its leverage nearly vanishes at the start. For a smooth one-second lift it peaks at 343 N. Wrapping around a 40 mm radius requires 55.9 mm of stroke and peaks near 177 N. These are calculated demands. No material in this study has demonstrated that cycle.</p>
      <p>With the grip 60 mm beyond the wrist, a horizontal 300 mm forearm and 250 mm upper arm of 1 kg, the centered case already needs 15.16 N·m at the shoulder. A mobile humanoid would have to balance that torque and brake each movement. We did not model walking.</p>`)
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


function motion(runs:Runs) {
  return section(4,"Move ten centimeters. <em>Then stop.</em>",
    "Let the object hang from a pivot above its center of mass. A horizontal guide takes the weight. The electric muscles have two seconds to move the hand and a third second to show whether the load keeps swinging.")
    +pair("Time the push to catch the swing.",
      `<p>First give the pivot a perfect path. A short push followed by a matching brake can leave the load swinging through 7° on each side. Split each push into three portions, a quarter, a half and a quarter. Space them 388 ms apart, about half the pendulum period.</p>
      <p>With the assumed 150 mm drop the remaining swing almost vanishes. Change the drop and the timing goes off. We checked 120, 150 and 180 mm at three damping levels in a separate nonlinear model.</p>
      <p>Two portions actually lose to the wider single push in the worst case. Three portions keep all nine below 0.33° after stopping.</p>`,
      figure("Change the push","Native replay",`${control("motion","Push profile",["short","wide","zv","zvd"],"short",{short:"Short",wide:"Wide",zv:"Two parts",zvd:"Three parts"})}
        <div id="pendulum">${swing(runs,"short")}</div>`))
    +pair("Now make the muscles do it.",
      `<p>Put the 0.8 kg hand between two stacks. As charge moves from one side to the other, one stack shortens and the other stretches. The only drive input is electrical current. Hand position and swing follow from the forces.</p>
      <p>With 17.98 cm³ of material per side and 2 kg hanging below, the three-part command demands 1,212 V on a layer. The muscle that must pull early is still stretched. That makes each unit of charge cost more voltage.</p>
      <p>Plan a smooth path for both bodies. Allow a little more swing and more current. The same pair now peaks at <strong>944 V</strong>. The 1,000 V line is a comparison value. All these voltages are model outputs, with no operating or safety rating.</p>`,
      bench(runs,"shape"))
    +detail("What changed between the first drive and the smooth path?",`<p>With fixed-area capacitors and an effective length of 636 mm, a 17.98 cm³ pair moved only 54.04 mm by 2 s. At 82.65 cm³ per side the larger pair could follow the 2 kg move. These tests used two separate current sources.</p>
      <p>With free expansion and 33.72 cm³ per side, two separate commands reached 1,017 V carrying a known 2.4 kg. Moving a fixed total charge between the same stacks cut the peak to 920 V. A single bidirectional source supplied 96.41 mJ and took back 89.81 mJ. Stored energy fell 0.86 mJ. That accounts for 7.46 mJ of heat. A practical driver would have losses of its own.</p>
      <p>For the smooth path, let z be a degree-six spline whose first four derivatives vanish at both ends. For a pendulum of length h and damping ratio ζ, set L = h/g and τ = 2ζ√L. The payload follows y = z + τz′, while the hand follows x = y + Lz″. Both reach rest together in the small-angle equations. A search over the spline coefficients penalized pulling while stretched. We checked voltage afterward.</p>
      <p>At 2.4 kg the smaller soft pair reached 1,026 V on this path. Reducing travel gain from 6 to 5.71 gave 980 V. Keeping gain 6 and increasing volume to 20.23 cm³ gave 944 V. Both sizes assume a 19 kPa modulus, 1,000 parallel 66 µm layers per side and an ideal transmission. The fitted 46.65 kPa case needs another sizing calculation.</p>`)
    +pair("Hide 400 grams from the hand.",
      `<p>Use the 20.23 cm³ stacks. Tell the controller to expect 2 kg and hang 2.4 kg instead. At two seconds the hand has moved 97.92 mm. A second later it has gone nearly 107 mm.</p>
      <p>The voltage difference between the two muscles changes with position. Read it every 4 ms and use the known charge to infer the hand’s motion. From there, estimate the mass. The peak error of the hanging load falls from <strong>7.137 mm to 0.274 mm</strong>.</p>
      <p>Keeping the corrections on during the last second reduces the remaining motion. Gross electrical draw rises from 85.9 to 114.4 mJ. Both cases also return energy to the source.</p>`,
      bench(runs,"sensing"))
    +pair("How good must the reading be?",
      `<p>The electrical signal is hundreds of volts. Even so, a 0.56 V offset is enough for the load to miss the 1 mm target. A separate zero reading brings it back inside. Rounding to whole volts loses too much information.</p>
      <p>Five of 72 trials missed the target when we varied load, stiffness, gain, offset and delay. All five had the lightest load and an 8 ms delay. Shortening the derivative filter by the known delay brought all 72 inside.</p>
      <p>Another 32 trials came within 0.009 mm of the limit. A passing grid gives little room for unmodeled error.</p>`,
      bench(runs,"calibration"))
    +detail("How to read position from voltage",`<p>Use the charge difference divided by total charge, d, and the voltage difference divided by 1,000 V, e. For position x measured from center, write z = x/H, where H = 396 mm. Then e = d(1 + z²) − 2z. This decreases continuously with position in the operating range.</p>
      <p class="equation">x = H (d − e) / [1 + √(1 − d(d − e))]</p>
      <p>The model starts with a known hand position and a total of 124.18 µC. It assumes exact current delivery and no leakage. It infers load motion from the pendulum equation, integrates force twice to estimate mass and corrects the next current request. Its voltage readings round to 0.1 V. Its command limits are 1.5 mA and a predicted 950 V per layer.</p>
      <p>A separate calculation ran this controller. The downloadable FrankenSim cases replay its recorded commands. They test the forces and motion produced by those commands. Changing a scene’s mass alone will leave the commands unchanged.</p>`)+end;
}

function dwell(runs:Runs) {
  return section(5,"How long can the hand <em>hold still?</em>",
    "The current stops. Charge remains on the film and slowly escapes. After the first two seconds of movement, leave the hand and the load on their guide for a full minute.")
    +pair("Borrow from the other muscle.",
      `<p>Model a small leak across each stack. With a 30 minute time constant the hand and load drift more than 2 mm in one minute. Transfer up to 49.1 nA from the other side and the worst error is only 0.156 mm.</p>
      <p>Try a faster leak. Keep using the 30 minute command when the layers give only 20 minutes. The first breach comes at 51.94 seconds. Retune for the actual loss and the error falls to 0.190 mm.</p>
      <p>The donor finishes with just 0.642 µC. The drive can move charge between sides, but it cannot replace what escapes. It still does electrical work.</p>`,
      bench(runs,"dwell"))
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
      <li><span class="micro">01 / Touch</span><h3>Watch the release.</h3><p>Record contact force, pad and load position, voltage, charge and temperature on the same clock. Compare fixed and expanding mounts. Keep recording after discharge to catch the second touch.</p></li>
      <li><span class="micro">02 / Carry</span><h3>Weigh both ends.</h3><p>Use a supported dummy handle. Read both reactions, watch for slip and measure the angle as weight moves onto the hand and off again. Compare a pivot and a rigid grip during steering.</p></li>
      <li><span class="micro">03 / Listen</span><h3>Find the noise.</h3><p>Compare the electronics alone, the bare strip, the routed tendon and the complete finger with the string muted. Listen for clicks and tones at the same microphone position and room background.</p></li></ol>
      <div class="research"><div class="essay"><h3>Could it be cheaper?</h3><p>Take a hypothetical $30 actuator. Reserve $12 for the driver and connections after testing. At 75% yield, a part using one square meter of film can afford $13.50 per square meter before assembly labor. We have no supplier quote or service life for this design.</p></div>
      <div class="essay"><h3>What remains open?</h3><p>We set out to find a quiet electric alternative to motors, harmonic drives, hydraulics and pneumatics. We have calculations, simulations and ideas for experiments. Sound, fatigue, installation, safe operating limits, originality and the cost of a working robot all remain unproven.</p></div></div>
      <div class="register"><p class="micro">Design notebook</p><h3>What else did we consider?</h3>
      <p>${concepts} proposed mechanisms and ${controls} comparisons. Each entry includes a question or a reason it could fail. Several use familiar effects in a new arrangement.</p>${ideaBook()}</div>
      <div class="register" id="replay"><p class="micro">Reproduce the figures</p><h3>Run the ${size} scenes in FrankenSim.</h3>
      <p>Each panel marked “Native replay” shows results from the Rust simulator. The other sliders run the equations in this page. The hand illustrations show a proposed design. No physical robot was tested.</p>
      <div class="actions"><a class="btn go" href="${route}runs.json" download>All plotted data ${icon("download")}</a><a class="btn" href="${route}inputs/target.csv" download>Smooth target CSV ${icon("download")}</a></div>
      <p>Choose a scene, download it and run it with a compatible <a href="${github}">FrankenSim</a> build. The expanding cases need the <code>dielectric_layer</code> element.</p>
      <div class="cmd"><code>frankensim --json system fixed.json</code><button type="button" data-copy>Copy</button></div>
      <div class="files">${collections.map(([label,ids])=>`<div><strong>${label}</strong><div>${ids.map(id=>`<a href="${route}inputs/${id}.json" download>${titles[id]} ${icon("download")}</a>`).join("")}</div></div>`).join("")}</div>
      <p class="key">Recorded on an arm64 development build based on <code>${revision.slice(0,10)}</code> with local changes. The data file includes the build hash, each input’s SHA-256 digest, the displayed samples and peak measurements. The commit alone cannot reproduce the binary.</p>
      ${detail("Sampling and comparison rules",`<p>Fingertip points are 0.25 ms apart. The elbow plot uses every fifth 0.25 ms sample. The linear pendulum uses every twentieth 0.5 ms sample. The carriage traces show every tenth 1 ms sample. The minute-long holds show every tenth 20 ms sample. Peak measurements use the full saved sampling grid, so a peak can fall between plotted points.</p>
      <p>At each sample, compare each body to its own target. For the smooth move the two trajectories are in the CSV. For the hold use the larger absolute error from 100 mm. For the pendulum use the angle and angular velocity at the stop to compute the undamped residual amplitude. The nonlinear comparison comes from a separate integration.</p>`)}
      </div>`+end;
}

export function article(runs:Runs,art:Images,revision:string) {
  return header+`<main id="main">`+hero(runs,art)+touch(runs)+materials()+carryWeight(art)+arm(runs)+motion(runs)+dwell(runs)+evidence(runs,revision)+`</main>
  <footer class="closing"><div class="wrap"><a href="/" class="brand"><img class="mark" src="/icon.svg" width="30" height="30" alt="">FrankenSim</a>
  <a href="/docs/">Documentation</a><a href="${github}">Source on GitHub ${icon("out")}</a><a href="#main">Back to top ${icon("up")}</a></div></footer>`;
}
