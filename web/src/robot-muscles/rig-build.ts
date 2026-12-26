import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import assert from "node:assert/strict";
import {ask,dist,receipt,shippedSha256} from "../../engine/first";
import {command, family, peak, probe, rigs, runParams, timePercent, type Live, type Rig} from "./rig";
import {fingerPeak,fmt} from "./charts";
import {axes} from "./sweep";
import {verifySolver} from "./grasp";
import {measured,params,reference,rideSource} from "./ride";
import type {Run} from "./study";
import {account,assembly,key,readDesign,start,steady,tissues,type Layout} from "./sizing";
import suite from "../../media/robot-muscles/rigs/stacks.json";

// Use the site's existing WebAssembly worker, including its probe framing and refusal handling.
export async function buildRigs(media:string,publish:(file:string,data:Uint8Array|string)=>string,swing:Run):Promise<Live>{
  const folder=resolve(media,"rigs");
  const worker=await Bun.build({
    entrypoints:[resolve(import.meta.dir,"../../engine/worker.js")],target:"browser",format:"esm",minify:true,
    plugins:[{name:"frankensim-glue",setup(b){
      b.onResolve({filter:/\/dist\/fs_runtime_wasm\.js$/},()=>({path:resolve(dist,"fs_runtime_wasm.js")}));
    }}]
  });
  assert(worker.success && worker.outputs.length===1,"Could not compile the assembly worker");
  const wasm=readFileSync(resolve(dist,"fs_runtime_wasm_bg.wasm"));
  const packs=readFileSync(resolve(folder,"wire.fsmcdpk"));
  const first={} as Live["first"];
  const revision=receipt.source.requested;
  for(const id of rigs){
    const file=id+".fsim",source=readFileSync(resolve(folder,file),"utf8");
    const req=runParams(id,source);
    const loaded=ask({op:"load",fsim:source,packs});
    if(!loaded.ok) throw Error(file+" · "+loaded.refusal.message);
    const ran=ask({op:"run",...req});
    if(!ran.ok) throw Error(file+" · "+ran.refusal.message);
    const trace=probe(id,ran);
    assert.equal(trace.steps,req.steps);
    assert(Math.abs(timePercent(trace,0)-100/req.steps)<1e-8);
    if(family(id)==="elbow"){
      const ramp=command(id,source,5);
      assert(ramp.includes("load over 0.005 s.")&&ramp.includes("(0.005s 23.544N)"));
    }
    assert(Math.abs(trace.max-peak(id))<1e-6,`${file} peak ${trace.max} differs from native ${peak(id)}`);
    if(id==="finger"||id==="hold_ramp") first[family(id)]={id,source,trace};
    publish("rigs/"+file,source);
    ask({op:"free"});
  }
  const sweep=axes.map(({ms,point})=>{
    const fsim=command("finger",first.finger.source,ms,point);
    const loaded=ask({op:"load",fsim,packs});
    if(!loaded.ok) throw Error(loaded.refusal.message);
    const ran=ask({op:"run",...runParams("finger",fsim)});
    if(!ran.ok) throw Error(ran.refusal.message);
    const v=probe("finger",ran).max;
    ask({op:"free"});
    return v;
  });
  assert(Math.abs(sweep[2]!-peak("finger"))<1e-6 && Math.abs(sweep[12]!-peak("finger_lag"))<1e-6);
  assert(sweep[12]!<1.5 && sweep[13]!>1.5,"Check the 20 mm comparison");
  // Compare the new design controls with four unmodified campaign inputs.
  const custom={...start,radius:15.7};
  assert.equal(fmt(-1e-8,3),"0.000");
  assert.equal(fingerPeak(1.49967),"<1.500");
  assert.equal(fingerPeak(1.50003),">1.500");
  assert.deepEqual(readDesign("#fit-"+key(custom)),custom);
  assert.equal(readDesign("#fit-soft-20-241-100"),undefined);
  for(const [id,x] of [
    ["finger_lag",start],["finger",{...start,lag:0}],
    [tissues.weak.example,{...start,tissue:"weak",lag:0}],
    [tissues.rods.example,{...start,tissue:"rods",area:300}],
  ] as const satisfies readonly (readonly [Rig,Layout])[]) {
    const fsim=assembly(first.finger.source,x);
    const loaded=ask({op:"load",fsim,packs});
    if(!loaded.ok) throw Error(loaded.refusal.message);
    const ran=ask({op:"run",...runParams("finger",fsim)});
    const ledger=ask({op:"ledger"});
    assert(ran.ok&&ledger.ok);
    const observed=probe("finger",ran).max;
    assert(Math.abs(observed-peak(id))<1e-6&&Math.abs(observed-steady(x))<.0001,id+" sizing model");
    assert(account(ledger.ledger).residual<1e-10);
    ask({op:"free"});
  }
  // The native rotational fixture stores angles to five decimal places.
  // Compare the translated assembly at every archived sample and at rest.
  for(const mode of ["short","wide","zv","zvd"] as const){
    const spec={...reference,mode};
    const loaded=ask({op:"load",fsim:rideSource(spec),packs});
    if(!loaded.ok)throw Error(loaded.refusal.message);
    const ran=ask({op:"run",...params});
    if(!ran.ok)throw Error(ran.refusal.message);
    const ledger=ask({op:"ledger"});
    assert(ledger.ok);
    const r=measured(spec,ran,ledger.ledger),expected=swing.lines[mode]!;
    assert.equal(r.lines[mode]!.length,expected.length);
    assert(expected.every((y,i)=>Math.abs(y-r.lines[mode]![i]!)<.000006),mode+" swing angles");
    assert(Math.abs(r.metrics.amplitude-swing.metrics[mode]!)<1e-7,mode+" residual swing");
    ask({op:"free"});
  }
  for(const file of ["contact.json","peaks.json","handle.json","stacks.json"]) publish("rigs/"+file,readFileSync(resolve(folder,file)));
  for(const candidate of suite.cases) for(const model of [candidate.fixed,candidate.free]){
    for(const run of [model.stroke,model.hold]){
      assert(/^[a-z0-9-]+$/.test(run.scene));
      const file=run.scene+".json", bytes=readFileSync(resolve(folder,file));
      assert.equal(new Bun.CryptoHasher("sha256").update(bytes).digest("hex"),run.sha256,file);
      assert(Math.abs(run.residual)<1e-8, file+" energy balance");
      publish("rigs/"+file,bytes);
    }
    assert(Math.abs(model.hold.minN-model.hold.staticN)<1e-6,model.hold.scene+" equilibrium");
  }
  const robotics=resolve(process.env.FRANKEN_ROBOTICS_DIR??resolve(media,"../../../../franken_robotics"));
  // Reuse the same Three.js installation as the Robotics web project. Only
  // import this bundle in the browser when the cutaway is on screen.
  const three=resolve(robotics,"web/node_modules/three");
  const drawing=await Bun.build({
    entrypoints:[resolve(import.meta.dir,"finger-view.js")],target:"browser",format:"esm",minify:true,
    plugins:[{name:"three",setup(b){
      b.onResolve({filter:/^three(\/|$)/},({path})=>({path:resolve(three,path==="three"?"build/three.module.js":path.replace("three/addons/","examples/jsm/"))}));
    }}]
  });
  if(!drawing.success) throw new AggregateError(drawing.logs);
  assert.equal(drawing.outputs.length,1);
  const model=publish("finger-view.js",await drawing.outputs[0]!.text());
  const wrench=resolve(robotics,"web/src/kitchen/pour_wrench.ts");
  assert.equal(new Bun.CryptoHasher("sha256").update(readFileSync(wrench)).digest("hex"),
    "056ad5bb98c7820d1865dcc0f9ee602e2c905ae07519892c70d2c8c78a88bf5a","Check the handle study against the new solver");
  const contact=await Bun.build({entrypoints:[wrench],target:"browser",format:"esm",minify:true});
  if(!contact.success) throw new AggregateError(contact.logs);
  assert.equal(contact.outputs.length,1);
  const results=verifySolver((await import(wrench)).solveGraspWrench);
  console.log(`${suite.cases.length*4} stack scenes · ${results.filter(r=>r.ok).length}/${results.length} balanced contact cases`);
  const solver=publish("wrench.js",await contact.outputs[0]!.text());
  const notices=["LICENSE","web/node_modules/three/LICENSE"].map(file=>readFileSync(resolve(robotics,file),"utf8"));
  publish("notices.txt","FrankenRobotics\n"+notices[0]+"\nThree.js\n"+notices[1]);
  console.log(`${rigs.length} native peaks matched in WASM · ${revision.slice(0,10)} · ${shippedSha256.slice(0,12)}`);
  return {wasm:publish("physics.wasm",wasm), worker:publish("physics.js",await worker.outputs[0]!.text()),
          pack:publish("rigs/wire.fsmcdpk",packs), model, solver, revision, first, sweep};
}
