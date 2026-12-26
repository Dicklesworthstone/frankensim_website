/** Package exactly this page and its local dependencies, independent of the main site build. */
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {cutFonts} from "../fonts";

export async function kit(web:string,out:string,paths:Set<string>,html:string) {
  const root="robot-muscles-lab/";
  const files:Record<string,string|Uint8Array>={};
  const add=(name:string,location:string)=>{files[root+name]=readFileSync(resolve(web,location));};
  for(const path of paths) {
    if(path.endsWith("index.html")||path.endsWith(".jpg"))continue;
    add(path,resolve(out,path));
  }
  files[root+"robot-muscles/index.html"]=html.replace(/href="\/(docs\/|#machines|robot-muscles\/lab\.tar\.gz)?"/g,match=>match.replace('"/','"https://frankensim.org/'));
  add("icon.svg","static/icon.svg");
  add("FrankenSim-LICENSE.txt",resolve(process.env.FRANKENSIM_DIR??resolve(web,"../../frankensim"),"LICENSE"));
  for(const [name,pkg,stem] of [
    ["inter","@fontsource-variable/inter","inter-latin-opsz-normal"],
    ["mono","@fontsource-variable/jetbrains-mono","jetbrains-mono-latin-wght-normal"],
    ["serif","@fontsource/fraunces","fraunces-latin-600-italic"],
  ] as const) {
    const base="node_modules/"+pkg;
    add("fonts/"+name+"-license.txt",base+"/LICENSE");
    for(const part of name==="serif"?["italic"]:["latin","greek"])
      add("fonts/"+name+"-"+part+".woff2",base+"/files/"+(part==="greek"?stem.replace("latin","greek"):stem)+".woff2");
  }
  for(const cut of await cutFonts(web,readFileSync(resolve(web,"static/site.css"),"utf8"))) files[root+"fonts/"+cut.file]=cut.bytes;
  const allow=Object.keys(files).map(name=>"/"+name.slice(root.length));
  files[root+"serve.ts"]=`// Start this lab on loopback. Only serve files from the built page.
const files=new Set(${JSON.stringify(allow)});
const server=Bun.serve({hostname:"127.0.0.1",port:0,fetch(request) {
  const p=new URL(request.url).pathname;
  if(p==="/"||p==="/robot-muscles")return Response.redirect(new URL("/robot-muscles/",server.url));
  const file=p==="/robot-muscles/"?p+"index.html":p;
  if(!files.has(file))return new Response("Missing file",{status:404});
  return new Response(Bun.file(import.meta.dir+file));
}});
console.log(new URL("/robot-muscles/",server.url).href);
`;
  files[root+"README.txt"]=`FrankenSim | Robot muscles, without motors

From this directory, run "bun serve.ts" and open the printed address.
Bun serves the lab on this computer only. No installation of dependencies or
connection to the Internet is required once you have Bun. Ctrl+C stops it.
Opening the HTML as a local file prevents the browser from loading the worker.

Try three experiments
  Design       Select Find smallest muscle, then Load best design and Measure.
               Save the assembly, result image and mechanical energy ledger.
  Carry        Choose Three parts, set 120 mm and select Match the swing.
               The model reads a new 6,000-sample trace for each setting.
  Research     Press / and enter T-020 to follow the material experiment
               from a polymer network to a loaded fingertip.

The 3D view uses WebGL 2. The side elevation uses the same probe without it.
Copy link gives a public address. To replay a link offline, append its #
fragment to the printed local address.

Inside robot-muscles/
  rigs/*.fsim and wire.fsmcdpk  Finger and elbow assemblies for WebAssembly
  inputs/ and runs.json          Native scenes, modeled traces and build digests
  rigs/stacks.json               Network estimates, stack inputs and results
  rigs/handle.json               Inputs for the live FrankenRobotics comparisons
  rigs/control.json              All 72 controller cases before and after retiming
  study-map.json                 187 public readings, sources, links, scores and outcomes
  notices.txt                    FrankenRobotics and Three.js licenses

Choose any cell in the design search to open its inputs. The browser solves
those models from scratch. For a native replay, use a compatible build of
FrankenSim, for example "frankensim --json system robot-muscles/inputs/fixed.json".
The research links and the main site open online.
`;
  return new Bun.Archive(files,{compress:"gzip"}).bytes();
}
