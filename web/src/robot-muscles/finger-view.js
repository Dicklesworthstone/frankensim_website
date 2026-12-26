// Units are millimeters. The solver reports the transverse displacement of one
// reflected mass. The drawing maps it back to the campaign's 90 mm moment arm.
// The shells, fixed distal joints and guide are a kinematic cutaway.
import * as T from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

const pi=Math.PI, tau=2*pi, {sin,cos}=Math, vec=(...v)=>new T.Vector3(...v);
function group(parent,x=0,y=0,z=0) {
  const g=new T.Group();
  parent.add(g);g.position.set(x,y,z);
  return g;
}
function solid(g,shape,mat,x=0,y=0,z=0) {
  const mesh=new T.Mesh(shape,mat);
  g.add(mesh);mesh.position.set(x,y,z);
  return mesh;
}
function shaft(g,x,y,z,r,len,m,axis="z",n=48){
  const a=solid(g,new T.CylinderGeometry(r,r,len,n),m,x,y,z);
  if(axis==="z")a.rotation.x=pi/2;
  if(axis==="x")a.rotation.z=pi/2;
  return a;
}
function ring(g,x,y,z,r,t,m,axis="z",n=64) {
  const a=solid(g,new T.TorusGeometry(r,t,8,n),m,x,y,z);
  if(axis==="x")a.rotation.y=pi/2;
  return a;
}
function cable(g,points,r,m,n=24,sides=8) {
  const path=new T.CatmullRomCurve3(points.map(p=>vec(...p)));
  return solid(g,new T.TubeGeometry(path,n,r,sides,false),m);
}
function turn(g,x,y,z,steps,m) {
  const shape=new T.LatheGeometry(steps.map(([u,r])=>new T.Vector2(r,u)),56);
  const o=solid(g,shape,m,x,y,z);
  o.rotation.z=-pi/2;
  return o;
}
// A sequence of rounded rectangular sections makes the ceramic shrouds.
// Rows specify axial distance, half height, half depth, and vertical offset.
function shroud(g,rows,m,curve=.66){
  const geo=new T.BufferGeometry(), xyz=[], indices=[],n=40;
  const f=a=>Math.sign(a)*Math.pow(Math.abs(a),curve);
  rows.forEach(([x,h,w,y=0],i)=>{
    for(let j=0;j<n;j++) {
      const a=j*tau/n;
      xyz.push(x,y+h*f(cos(a)),w*f(sin(a)));
      const p=i*n+j,q=i*n+(j+1)%n;
      if(i>0)indices.push(p-n,q-n,p,p,q-n,q);
    }
  });
  const end=(rows.length-1)*n;
  for(let j=1;j<n-1;j++)indices.push(0,j+1,j,end,end+j,end+j+1);
  geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return solid(g,geo,m);
}
// Batch each rigid piece by finish. The mechanism only needs a handful
// of transforms per sample, even with the braid and individual bolts.
function batch(g) {
  const parts=new Map();
  for(const o of [...g.children]) {
    if(!o.isMesh)continue;
    o.updateMatrix();
    const raw=o.geometry;
    const geo=raw.index?raw.toNonIndexed():raw;
    geo.applyMatrix4(o.matrix);geo.deleteAttribute("uv");
    if(!parts.has(o.material))parts.set(o.material,[]);
    parts.get(o.material).push(geo);
    g.remove(o);if(raw!==geo)raw.dispose();
  }
  for(const [mat,geos] of parts) {
    solid(g,mergeGeometries(geos),mat);
    for(const geo of geos)geo.dispose();
  }
  return g;
}
// A small procedural light tent. Broad strips read across satin shells,
// thin strips pick out the bevels and the helical conductors.
function studio(){
  const w=256,h=128,p=new Float32Array(4*w*h);
  for(let i=0;i<h;i++)for(let j=0;j<w;j++){
    const x=j/w,y=i/h;
    const panel=(u,v,dx,dy)=>Math.exp(-Math.pow((x-u)/dx,6)-Math.pow((y-v)/dy,6));
    const a=4.2*panel(.29,.74,.18,.065)+6*panel(.71,.64,.095,.038)+2*panel(.55,.16,.45,.045);
    const b=4.4*panel(.53,.52,.022,.31)+2.1*panel(.1,.54,.055,.19)+2.1*panel(.99,.74,.22,.03);
    const c=4*panel(.84,.29,.055,.16),ambient=.014+.08*y;
    p.set([ambient+a+.16*b+c,ambient+.99*a+.84*b+.58*c,ambient+1.05*a+1.3*b+.3*c,1],4*(w*i+j));
  }
  const tex=new T.DataTexture(p,w,h,T.RGBAFormat,T.FloatType);
  tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true;
  return tex;
}
function palette() {
  const finish=(color,metalness,roughness,emissive=0)=>new T.MeshStandardMaterial({color,metalness,roughness,emissive});
  return {
    ivory:finish(0xdbebe9,.5,.215), rim:finish(0xf3e9db,.7,.25), inlay:finish(0x1e2a3a,.74,.26),
    black:finish(0x0c161e,.48,.39), rubber:finish(0x101920,.04,.59),dark:finish(0x020608,.2,.51),
    copper:finish(0xbe5527,.8,.25), brass:finish(0xffad57,.83,.205), gold:finish(0xde7738,.79,.26),
    strand:finish(0x0b8789,.62,.24,0x01221f), silver:finish(0xa4b8c7,.88,.24),
    light:finish(0xc1fff7,.36,.22,0x2afef0), glow:finish(0x0b8a89,.61,.31,0x04a897)
  };
}
function bolt(g,x,y,z,r,p) {
  shaft(g,x,y,z,r,.5,p.dark,"z",24);
  shaft(g,x,y,z+.32,r*.77,.5,p.silver,"z",20);
  shaft(g,x,y,z+.61,r*.41,.08,p.black,"z",6);
}
function drum(g,p) {
  shaft(g,0,0,0,14.6,16,p.inlay);
  for(const s of [-1,1]) {
    shaft(g,0,0,s*7.7,16.1,2,p.silver);
    ring(g,0,0,s*8.6,15.6,.52,p.rim);
    shaft(g,0,0,s*9.2,15,1.6,p.black);
    ring(g,0,0,s*10,14.65,.38,p.copper);
    shaft(g,0,0,s*10,12.75,1.1,p.inlay);
    ring(g,0,0,s*10.42,12.45,.28,p.silver);
    ring(g,0,0,s*10.76,8.4,.58,p.brass);
    shaft(g,0,0,s*10.8,8.1,1.7,p.silver);
    shaft(g,0,0,s*11.51,7.2,1.2,p.black);
    ring(g,0,0,s*12.15,6,.32,p.light);
    shaft(g,0,0,s*12.12,5.25,1.2,p.inlay);
    ring(g,0,0,s*12.76,4.8,.2,p.silver);
    shaft(g,0,0,s*12.68,2.3,.22,p.dark,"z",6);
    for(let i=0;i<48;i++){
      const a=tau*i/48;
      const tick=solid(g,new T.BoxGeometry(i%4?.18:.42,i%4?.55:1.05,.15),i%4?p.silver:p.gold,13.61*sin(a),13.61*cos(a),s*10.05);
      tick.rotation.z=-a;
      if(i%6===0) bolt(g,10.54*sin(a),10.54*cos(a),s*10.52,.99,p);
    }
  }
  // The three wraps share one tendon slip coordinate.
  for(const z of [-2,0,2]){
    ring(g,0,0,z,15.4,.88,p.copper);
    ring(g,0,0,z+.35,16.12,.17,p.brass);
  }
  batch(g);
}
function phalanx(parent,p,start,end,w,taper,hook) {
  const [x,y]=start,dx=end[0]-x,dy=end[1]-y,l=Math.hypot(dx,dy);
  const g=group(parent,x,y);g.rotation.z=Math.atan2(dy,dx);
  const a=.06*l,b=.92*l,h=w*taper;
  shroud(g,[[0,.7*w,.63*w],[a,w*.82,w*.77],[b,h*.84,h*.74],[l,.69*h,.64*h]],p.black);
  // Outer porcelain, exposed flexor and two dorsal wires.
  const shell=group(g);
  shroud(shell,[[a,w*.40,w*.78,.21*w],[a+.8,w*.59,w*.96,.24*w],[a+2,w*.69,w*1.03,.26*w],
    [l*.42,w*.69,w*1.01,.28*w],[b-1.4,h*.67,h*1.02,.25*h],[b,h*.53,h*.92,.24*h],[b+.6,h*.32,h*.83,.24*h]],p.ivory,.75);
  for(const s of [1,-1]){
    const z=s*w;
    cable(shell,[[a+2,w*.49,z*.95],[l*.33,w*.56,z*.96],[b-1,h*.49,s*h*.97]],.34,p.rim);
    cable(g,[[0,-.47*w,z*.6],[l*.27,-.53*w,z*.76],[l*.74,-.49*h,s*h*.74],[l,-.47*h,s*h*.55]],.69,p.copper);
    cable(g,[[0,-.72*w,z*.43],[l*.27,-.79*w,z*.55],[l*.74,-.77*h,s*h*.56],[l,-.64*h,s*h*.45]],.45,p.brass);
  }
  for(let i=0;i<3;i++){
    const u=.40*l+i*1.02;
    const slot=solid(shell,new T.BoxGeometry(.51,1.69,.38),p.inlay,u,.19*w,w*(1.02-i*.012));
    slot.rotation.z=-.35;
  }
  if(hook) {
    shroud(g,[[l*.44,.22*w,.74*w,-.59*w],[l*.68,.38*h,.87*w,-.49*w],[l+.8,.56*h,.85*w,-.31*w],
      [l+2.3,.45*h,.7*w,-.19*w],[l+3.7,.2*h,.42*w,-.1*w]],p.rubber,.88);
  } else {
    shaft(g,l,0,0,.88*h,2*h,p.inlay);
    for(const s of [-1,1]){
      shaft(g,l,0,s*.94*h,.78*h,.32*h,p.ivory);
      ring(g,l,0,s*1.11*h,h*.65,.44,p.rim);
      shaft(g,l,0,s*1.11*h,.55*h,.095,p.inlay);
      ring(g,l,0,s*1.14*h,h*.43,.34,p.copper);
      bolt(g,l,0,s*1.15*h,h*.28,p);
    }
  }
  batch(g);batch(shell);
  return shell;
}

function actuator(parent,p) {
  const drive=group(parent,-86,0,0);
  const bundle=group(drive);
  const ferrule=group(drive);
  const tendons=group(drive,50,0,0);
  const cap=(g,x)=>{
    turn(g,x,0,0,[[-3,0],[-3,5.5],[-2,6.9],[-1.6,7.1],[.8,7.1],[1.3,6.9],[2.3,5.5],[2.3,0]],p.inlay);
    for(const [i,m] of [[-1.6,p.brass],[-.9,p.copper],[.55,p.silver],[1.2,p.rim]])ring(g,x+i,0,0,7.03,.22,m,"x",40);
    turn(g,x-3.9,0,0,[[-.8,5],[-.6,6.8],[0,6.8],[.6,6.3],[.9,5.2]],p.silver);
    ring(g,x-2.8,0,0,6.05,.35,p.glow,"x",36);
  };
  const cradle=group(drive);
  cap(cradle,0);cap(ferrule,0);
  shaft(drive,-12,0,0,5.7,22,p.black,"x");
  for(let x=-16;x<=-6;x+=2)ring(drive,x,0,0,5.68,.43,p.copper,"x",36);
  turn(ferrule,0,0,0,[[1.3,4.3],[2.6,4.1],[3.8,3.1],[4.2,3.1],[4.6,2.75],[4.6,0]],p.silver);
  shaft(bundle,25,0,0,4.5,50,p.inlay,"x");
  for(let i=0;i<26;i++){
    const a=tau*i/26,y=4.9*sin(a),z=4.9*cos(a);
    shaft(bundle,25,y,z,.55,50,i%3===1?p.glow:p.strand,"x",10);
    shaft(bundle,25,5.4*sin(a),5.4*cos(a),.105,50,i%3===0?p.light:p.strand,"x",6);
  }
  for(let i=0;i<2;i++)for(const s of [1,-1]){
    cable(bundle,Array.from({length:91},(_,j)=>{
      const a=pi*i+s*tau*j/24;
      return [j*50/90,5.62*sin(a),5.62*cos(a)];
    }),.14,s===1?p.brass:p.silver,110,5);
  }
  for(const z of [-2,0,2]){
    shaft(tendons,18,0,z,.78,36,p.copper,"x",12);
    for(let j=0;j<2;j++){
      cable(tendons,Array.from({length:111},(_,i)=>{
        const a=j*pi+tau*i/6;
        return [36*i/110,.73*sin(a),z+.73*cos(a)];
      }),.13,p.brass,148,4);
    }
  }
  for(const g of [drive,bundle,ferrule,tendons,cradle])batch(g);
  return (slip,r,size)=>{
    drive.position.y=-r;
    bundle.scale.set(1-slip/50,size,size);
    ferrule.position.x=50-slip;
    ferrule.scale.set(1,Math.max(.77,size*.95),Math.max(.77,size*.95));
    cradle.scale.copy(ferrule.scale);
    tendons.position.x=50-slip;tendons.scale.x=1+slip/36;
  };
}
function hand(scene,p){
  const fixed=group(scene);
  const finger=group(scene);
  const wheel=group(finger);
  drum(wheel,p);
  const axle=group(finger);
  shaft(axle,0,0,7,3.6,27,p.inlay);
  ring(axle,0,0,12,3.7,.5,p.brass);
  const pad=solid(finger,new T.SphereGeometry(4,36,20),p.rubber,90,-29,0);
  pad.scale.set(1.18,1,1.49);
  // The carriage runs on a fixed pair of side plates behind the spool.
  for(const z of [-7,7]){
    shroud(fixed,[[-108,16,4,-2],[-101,18,5,0],[-96,16,5,2],[-81,7,4,7],
      [-43,5.5,4,7],[-28,5.6,4,6],[-26,5.5,3,6],[-25,5.4,2.8,5.8]],p.ivory).position.z=z;
    shroud(fixed,[[-28,5.1,3,6],[-25,5,3,5.5],[-23,5,2,5.5],[-4,4.5,1.7,0]],p.inlay).position.z=z*.72;
    cable(fixed,[[-104,14,z],[-84,14,z],[-60,13,z],[-15,10,z],[0,4,z]],.72,p.silver);
    cable(fixed,[[-105,-6,z],[-97,-2,z],[-77,0,z],[-38,.2,z],[-15,-1,z]],.97,p.inlay);
  }
  for(let i=0;i<4;i++) {
    bolt(fixed,-77+12*i,7.1,10.97,1.35,p);
    const s=solid(fixed,new T.BoxGeometry(5.3,1.25,.32),i===0?p.glow:p.black,-71.5+12*i,7.2,11.02);
    s.rotation.z=-.06;
  }
  for(const z of [-4.5,0,4.5]){
    cable(fixed,[[-112,4,z],[-74,8,z],[-31,6,z],[-17,7,z],[-8,0,z]],2.15,p.rubber);
  }
  shaft(fixed,-104,-5,0,11,7,p.inlay,"y");
  shaft(fixed,-104,-16,0,9,24,p.black,"y");
  for(let y=-25;y<-8;y+=4)ring(fixed,-104,y,0,9.08,.58,p.silver,"z",36).rotation.x=pi/2;
  batch(fixed);
  const move=actuator(scene,p);
  const shells=[
    phalanx(finger,p,[0,0],[44,2],10,.88,false),
    phalanx(finger,p,[44,2],[71,-9],8.2,.94,false),
    phalanx(finger,p,[71,-9],[88,-28],7.8,.91,true)
  ];
  const cableCover=group(finger);
  for(const s of [-1,1]) {
    cable(cableCover,[[6,-5,s*6],[22,-7,s*7],[41,-6.4,s*6.5],[49,-6,s*5],[66,-12.5,s*5],[78,-26,s*3]],.56,p.brass);
  }
  batch(cableCover);
  // Contact point on the rounded fingertip. Each half of the string
  // has a stationary far end. The near end moves with the fingertip.
  const start=vec(90,-33,0),dir=vec(.62,0,-.785).normalize();
  const lengths=[-100,552];
  const wire=lengths.map((l,i)=>{
    const m=group(scene);
    shaft(m,l*.5,0,0,.33,Math.abs(l),p.copper,"x",16);
    shaft(m,l*.5,.2,.17,.13,Math.abs(l),p.brass,"x",10);
    if(!i) {
      for(let j=0;j<182;j++)ring(m,-j*.54,0,0,.34,.068,p.gold,"x",8);
    }
    return batch(m);
  });
  const basis=vec(1,0,0),tmp=vec(),tip=vec();
  const update=(mm,radius,area,spread)=>{
    const angle=-mm/90;
    finger.rotation.z=angle;
    wheel.scale.set(radius/15.4,radius/15.4,1);
    wheel.position.z=spread*16;
    axle.visible=spread>0;
    for(const [i,shell] of shells.entries())shell.position.set(0,spread*(13-i),spread*6);
    move(-angle*radius,radius,Math.sqrt(area/100));
    tip.copy(start).applyAxisAngle(vec(0,0,1),angle);
    for(let i=0;i<2;i++){
      const l=lengths[i];
      tmp.copy(dir).multiplyScalar(l).add(start).sub(tip).divideScalar(l);
      wire[i].scale.x=tmp.length();
      wire[i].quaternion.setFromUnitVectors(basis,tmp.normalize());
      wire[i].position.copy(tip);
    }
  };
  return update;
}

export function mount(canvas) {
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"low-power"});
  if(!gl)return null;
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.88;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(31,1,1,1550);
  const env=studio();
  scene.environment=env;
  scene.environmentIntensity=.46;
  const light=(x,y,z,c,i)=>{
    const a=new T.DirectionalLight(c,i);a.position.set(x,y,z).normalize().multiplyScalar(220);scene.add(a);
    return a;
  };
  const key=light(-3,5,3,0xf8ffff,2.1);
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-125,right:125,top:94,bottom:-94,near:30,far:395});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(1024,1024);
  key.shadow.bias=-.00015;key.shadow.normalBias=.21;
  light(1,2,-2,0x6de5ff,3.25);
  light(4,-3,-1,0xffaf71,.88);
  const set=hand(scene,palette());
  scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  let w=0,h=0;
  const aim=vec();
  const plate=new T.OrthographicCamera(-120,120,65,-71,1,1100);
  plate.position.set(0,0,450);
  function draw({area,radius,mm,yaw,pitch,view,open,measure},width=canvas.clientWidth,height=canvas.clientHeight) {
    if(!width || !height || gl.isContextLost())return;
    if(width!==w||height!==h){
      w=width;h=height;
      const ratio=Math.min(window.devicePixelRatio,2,1750/w,1150/h);
      renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
      camera.aspect=w/h;
      camera.updateProjectionMatrix();
      // Same extent and xMidYMid alignment as the dimensioned SVG.
      const half=Math.max(68,120/camera.aspect);
      plate.right=half*camera.aspect;plate.left=-plate.right;
      plate.top=half-3;plate.bottom=-half-3;
      plate.updateProjectionMatrix();
    }
    set(mm,radius,area,open?1:0);
    if(measure){renderer.render(scene,plate);return;}
    // Frame the entire magnified stroke, independent of the current sample.
    // In particular the tip can be 51 mm below the axis at the 4× setting.
    const [x,y,span,aspect]=view==="joint"?[-5,0,Math.max(100,radius*5.3),1.86]:
      view==="tip"?[85,-38,74,1.85]:view==="fiber"?[-61,-radius,96,2.15]:[-6,-12,225,2.2];
    aim.set(x,y,view==="joint"&&open?16:0);
    const slope=Math.tan(camera.fov*pi/360);
    let d=span/Math.min(camera.aspect,aspect)/(2*slope);
    const a=yaw*pi/180,b=pitch*pi/180;
    if(view==="wide"){
      // The mount and fingertip sweep toward the top and bottom of the
      // frame when viewed obliquely. Fit both in camera coordinates.
      for(const [u,v,r] of [[-102,8,15],[-102,-22,14],[45,open?14:2,13],[87,-42,16]]){
        const depth=(u-x)*sin(a)*cos(b)+(v-y)*sin(b);
        const vertical=(v-y)*cos(b)-(u-x)*sin(a)*sin(b);
        d=Math.max(d,depth+(Math.abs(vertical)+r*1.1)/slope,
          depth+(Math.abs((u-x)*cos(a))+r*1.1)/(slope*camera.aspect));
      }
    }
    camera.position.set(sin(a)*cos(b),sin(b),cos(a)*cos(b)).multiplyScalar(d).add(aim);
    camera.lookAt(aim);
    renderer.render(scene,camera);
  }
  // Render the same geometry at a fixed aspect for a result card even on
  // small screens. Copy immediately so WebGL can discard the drawing buffer.
  function portrait(pose,restore) {
    const picture=document.createElement("canvas");
    picture.width=1440;picture.height=760;
    try {
      draw(pose,picture.width,picture.height);
      picture.getContext("2d").drawImage(canvas,0,0,picture.width,picture.height);
    } finally { draw(restore); }
    return picture;
  }
  return {draw,portrait,dispose:()=>{
    scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
    key.shadow.dispose();env.dispose();renderer.dispose();
  }};
}
