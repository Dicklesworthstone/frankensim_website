/** Standalone sub-site. Like /chronometer/, the only files it owns are beneath its route. */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { article } from "./page";
import { publicGraph } from "./notebook";
import { kit } from "./kit";
import { buildRigs } from "./rig-build";
import { type Run, route, summary, titre, titles } from "./study";

const web = resolve(import.meta.dir, "../..");
const out = resolve(web, "out-robot-muscles");
const media = resolve(web,"media/robot-muscles");
const base = route.slice(1);
const url = "https://frankensim.org"+route;
const published = new Set<string>();
const hash = (file:Uint8Array|string) => new Bun.CryptoHasher("sha256").update(file).digest("hex");
for(const dir of ["inputs","rigs"]) mkdirSync(resolve(out,base,dir),{recursive:true});
function publish(name:string, data:Uint8Array|string) {
  const rel=base+name;
  published.add(rel);
  writeFileSync(resolve(out,rel),data);
  return route+name+"?v="+hash(data).slice(0,12);
}
const asset=(name:string)=>publish(name,readFileSync(resolve(media,name)));
const inputs=readFileSync(resolve(media,"runs.json"));
const {engine,runs:records}=JSON.parse(inputs.toString()) as {engine:{commit:string;dirty:boolean};runs:Run[]};
const runs=Object.fromEntries(records.map(r=>[r.id,r]));
assert.deepEqual(Object.keys(runs).sort(),Object.keys(titles).sort());
for(const run of records) {
  const name="inputs/"+run.id+".json";
  const bytes=readFileSync(resolve(media,name));
  assert.equal(hash(bytes),run.digest,run.id+" inputs have changed. Refresh the traces before publishing.");
  publish(name,bytes);
}
publish("runs.json",inputs);
asset("inputs/target.csv");
publish("study-map.json",JSON.stringify(publicGraph())+"\n");
asset("rigs/control.json");
const art={hand:asset("hand.webp"),grip:asset("grip.webp"),anatomy:asset("anatomy.webp"),film:asset("film.webp"),elbow:asset("elbow.webp"),carriage:asset("carriage.webp")};
const live=await buildRigs(media,publish,runs.swing!);
// Preserve existing preview URLs for links shared from the first edition.
asset("share-630.jpg");
asset("share-600.jpg");
const share=(kind:"og"|"twitter")=>"https://frankensim.org"+asset(kind+"-muscles.jpg");
const css=publish("study.css",[resolve(web,"static/site.css"),...["styles","experience","sweep","investigation","bridge","apparatus","workshop","find"].map(s=>resolve(import.meta.dir,s+".css"))].map(s=>readFileSync(s,"utf8")).join("\n"));
const bundle=await Bun.build({entrypoints:[resolve(import.meta.dir,"client.ts")],target:"browser",minify:true,format:"esm"});
if(!bundle.success) throw new AggregateError(bundle.logs);
assert.equal(bundle.outputs.length,1);
const js=publish("study.js",await bundle.outputs[0]!.text());
const alt="Robot muscles, without motors. A braided robot hand touches a guitar string beside a simulated 10 Hz stroke peaking at 1.738 mm.";
const title=titre+" · FrankenSim";
const html=`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<link rel="canonical" href="${url}"><meta name="description" content="${summary}">
<meta name="theme-color" content="#04090d"><link rel="icon" href="/icon.svg" type="image/svg+xml">
<meta property="og:type" content="article"><meta property="og:site_name" content="FrankenSim">
<meta property="og:title" content="${title}"><meta property="og:description" content="${summary}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${share("og")}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:type" content="image/jpeg"><meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${share("twitter")}">
<meta name="twitter:image:alt" content="${alt}"><meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${summary}">
<link rel="preload" href="/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/mono-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${art.anatomy}" as="image" fetchpriority="high">
<link rel="stylesheet" href="${css}">
<script type="module" src="${js}"></script>
</head><body>${article(runs,art,engine.commit,live)}</body></html>`;
assert(!/NaN|undefined|Infinity|\/Users\/|\[object Object\]/.test(html));
publish("index.html",html);
publish("lab.tar.gz",await kit(web,out,published,html));
for(const file of readdirSync(out,{recursive:true,withFileTypes:true})) {
  if(file.isDirectory()) continue;
  const path=resolve(file.parentPath,file.name).slice(out.length+1);
  assert(published.has(path) && file.isFile(),"Unexpected file in upload: "+path);
}
console.log(`${published.size} files in ${out}, ${records.length} scenes, ${Buffer.byteLength(html)} bytes of HTML.`);
