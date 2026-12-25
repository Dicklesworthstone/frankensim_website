/** After the mechanism review, several of the original force and speed estimates were withdrawn. */
const materials = [
  ["A polarized latch", "Let residual polarization hold two surfaces together. Check whether screening removes adhesion after the terminals are shorted."],
  ["A taut relaxor film", "Release a prestretched film electrically. Measure how much useful travel remains after elastic return."],
  ["Auxetic PTFE", "Squeeze the thickness of an unusual porous sheet to shorten its length. Check the sign of the capacitance slope under tension first."],
  ["A tilted nematic network", "Turn aligned polar groups inside an elastic solid. Verify rotation and shortening at the same temperature."],
  ["Cooling shape memory foil", "Use an electrocaloric layer for faster reset. Count the heat it can move and where that heat goes."],
  ["Two field directions", "Steer rotation with crossed electrodes. Check the optical angle and work against a one-direction control."],
  ["Ferroelastic tiles", "Use tension to reset the tiles. Fracture and noise at the switch could rule them out."],
  ["A fold switched by charge", "Pull together parts of a dry network. Compare with expansion from the same amount of charge and time the return."],
  ["A spin transition", "Use an interface to change the preferred molecular state. Keep it for occasional adjustment until the active depth and hysteresis are known."],
  ["Charged molecular pairs", "Pair viologen groups to shorten a network. The dry design excludes versions that need a liquid gel."],
  ["A silk clutch", "Retain charge on a fibrous surface. Compare a synthetic dielectric at matched roughness and humidity."],
  ["A responsive sheath", "Limit a change in local chemistry to a thin interface. Check the charge and delay required for a complete reset."],
  ["A change of molecular shape", "Test whether electrical bias could shift a helical segment. Rotation of an intact segment is a simpler explanation for the same motion."],
];
const mechanisms = [
  ["Torso support", "A yoke brings the load closer to the body. Measure what steering freedom it costs and how the arm picks up the load."],
  ["A spring charged between gestures", "Meter stored work into short bursts. Refilling 20 J in 10 s at an assumed 1% efficiency would take 200 W."],
  ["A wrap with an electrical clamp", "Trade tail force for friction around a stationary guide. Check the release force after dust or moisture changes the friction."],
  ["A layer clamp and dry zipper", "Advance contact along a thin sheet. Listen to the closing front and check edge peel."],
  ["A flexure with a holding film", "Separate rapid piezo motion and holding. With a linear 15 N blocked force and 1 mm free stroke, a matched constant load gets at most 3.75 mJ."],
  ["A piezoelectric stack and flexure", "Use it as the fast reference. Measure loaded travel after lever and cable compliance."],
  ["A partial lift in nickel titanium", "Size a single lift, then check heat and recovery before counting a second one."],
  ["Alternating wire bundles", "Rest some fibers while others pull. Three 50 µm wires at an assumed 200 MPa give only 1.18 N before return bias."],
  ["A film inside a braid", "Turn radial growth into axial pull. The braid must first cancel the film’s own lengthening."],
  ["An expanding film and yoke", "Reverse the direction of an expanding column. Check loaded work per layer before multiplying the layer count."],
];
const alternatives = [
  ["A separate pad", "Compare one stack and a broad mechanical stop with a larger bank pulling the whole finger."],
  ["A supporting strap", "Carry the handle on curled fingers and route load through the palm and arm. Test off-center release."],
  ["Slow posture adjustment", "Use thin shape memory strands only for adjustments. Measure cooldown inside a bundle."],
  ["A preloaded leaf", "Assist contact with a spring while retaining positive stiffness. Check what happens when the string slips away."],
  ["Film wedges", "Close successive dry gaps. Check pull-in, trapped charge and the sound of reopening."],
  ["Replaceable silicone tape", "Compare folded film against a purchased stack at the same loaded operating point. Include rejected parts."],
  ["A shear strap over active cloth", "Transfer the load gradually between overlapping layers and compare an abrupt catch."],
  ["Crossed fibers", "Change the winding angle on a film and check for a reversal of motion or an unwanted curl."],
  ["A release edge", "Use the small bending element only to free a loaded contact. Measure lateral force, timing scatter and sound."],
  ["A crimped web", "Let three strands engage at different extensions. Compare creep, release and residual stretch against ordinary webbing."],
];
export const concepts = materials.length + mechanisms.length;
export const controls = alternatives.length;
export function ideaBook() {
  return [[materials, "material concepts"], [mechanisms, "joint and transmission concepts"], [alternatives, "bench comparisons"]].map(pair=>{
    const rows=pair[0] as string[][];
    return `<details class="book"><summary>${rows.length} ${pair[1]}</summary>
    <dl>${rows.map(([term,text])=>`<div><dt>${term}</dt><dd>${text}</dd></div>`).join("")}</dl></details>`;
  }).join("");
}
