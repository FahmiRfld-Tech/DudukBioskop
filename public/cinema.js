/* DudukBioskop: original, instanced WebGL 2 auditorium renderer.
 * Metres and camera positions come directly from the Python Fuzzy API.
 * A lightweight Canvas2D renderer remains available on devices without WebGL 2. */
(() => {
'use strict';
const fallback = window.CinemaScene;
const views = new WeakMap();
const palettes = {
 regular:{name:'Regular',fabric:'#95312f',back:'#5a2423',side:'#414044',carpet:'#49302f',wall:'#373638',trim:'#a76539',satin:false},
 intimate:{name:'Satin',fabric:'#af7c5c',back:'#765040',side:'#393431',carpet:'#463934',wall:'#3d3532',trim:'#c9a46d',satin:true},
 grand:{name:'Starium',fabric:'#2e5a79',back:'#233d53',side:'#34373c',carpet:'#303541',wall:'#34373c',trim:'#8aa3bf',satin:false}
};
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
const scale=(a,k)=>a.map(v=>v*k), norm=a=>scale(a,1/(Math.hypot(...a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function rgb(hex){let n=parseInt(hex.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}
function varColor(hex,i){return rgb(hex).map(x=>x*(.96+(i%5)*.02))}
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 offset;
layout(location=3) in vec3 size;
layout(location=4) in vec3 tint;
layout(location=5) in vec2 rotationMaterial;
uniform vec3 eye, right, up, forward;
uniform float focal, aspect;
out vec3 world, nrm, color;
flat out float mat;
void main(){
 float a=rotationMaterial.x, c=cos(a), s=sin(a);
 vec3 p=position*size; p=vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);
 vec3 n=normal/max(size,vec3(.0001)); n=normalize(vec3(n.x,c*n.y-s*n.z,s*n.y+c*n.z));
 world=p+offset; nrm=n; color=tint; mat=rotationMaterial.y;
 vec3 v=world-eye; float z=dot(v,forward);
 float near=.045, far=130.;
 gl_Position=vec4(dot(v,right)*focal,dot(v,up)*focal*aspect,(far+near)/(far-near)*z-2.*near*far/(far-near),z);
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 world,nrm,color;
flat in float mat;
uniform vec3 eye,screenCenter;
uniform vec2 screenSize;
uniform float time,filmAspect;
uniform bool overview;
uniform sampler2D movie;
out vec4 frag;
float hash(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,38.719)))*43758.5453);}
void main(){
 if(mat>4.5&&mat<5.5){
  vec2 uv=vec2(world.x/screenSize.x+.5,(world.y-screenCenter.y)/screenSize.y+.5);
  float sx=screenSize.x/screenSize.y;
  uv.y=(uv.y-.5)*min(1.,filmAspect/sx)+.5;
  uv.x=(uv.x-.5)*min(1.,sx/filmAspect)+.5;
  uv=(uv-.5)*.965+.5+vec2(sin(time*.19)*.012,cos(time*.14)*.005);
  vec3 film=texture(movie,clamp(uv,vec2(.001),vec2(.999))).rgb;
  float grain=(hash(vec3(gl_FragCoord.xy,floor(time*12.)))-.5)*.018;
  frag=vec4(pow(max(film,vec3(.0)),vec3(.91))*.91+grain,1.);return;
 }
 if(mat>5.5){frag=vec4(color,1.);return;}
 vec3 n=normalize(nrm), v=normalize(eye-world);
 vec3 src=vec3(clamp(world.x,-screenSize.x*.4,screenSize.x*.4),screenCenter.y,0.);
 vec3 l=normalize(src-world);
 float soft=max(dot(n,l),0.);
 float ceiling=max(dot(n,normalize(vec3(-.21,.86,-.30))),0.);
 float distanceAtt=1./(1.+length(src-world)*.029);
 float flicker=.98+.018*sin(time*.85);
 float ambient=overview?.72:.40;
 float direct=soft*distanceAtt*.72*flicker+ceiling*(overview?.22:.17);
 float fibre=hash(floor(world*167.));
 float weave=sin(world.x*340.)*sin((world.y+world.z)*300.);
 float rough=mat>0.5&&mat<1.5?.10:mat>1.5&&mat<2.5?.035:.04;
 float spec=pow(max(dot(n,normalize(l+v)),0.),mat>1.5&&mat<2.5?26.:13.)*.16*distanceAtt;
 float rim=pow(1.-max(dot(n,v),0.),3.)*.045;
 vec3 lit=color*(ambient+direct+rough*(fibre-.5)+weave*rough*.12)+vec3(.9,.78,.66)*spec+vec3(.27,.30,.35)*rim;
 if(mat>2.5&&mat<3.5)lit*=.8+.2*hash(floor(world*52.));
 if(mat>3.5&&mat<4.5)lit+=vec3(.06,.046,.025)*max(0.,sin(world.y*8.));
 frag=vec4(clamp(lit,0.,1.),1.);
}`;
function meshRounded(r=.16,segments=5){
 const out=[];
 const h=.5, core=h-r;
 for(let axis=0;axis<3;axis++)for(let sign of [-1,1]){
  const u=(axis+1)%3,v=(axis+2)%3;
  const levels=[-.5,-core,core,.5];
  const vert=(i,j)=>{let q=[0,0,0];q[axis]=sign*h;q[u]=levels[i];q[v]=levels[j];let c=q.map(x=>clamp(x,-core,core)),n=norm(sub(q,c)),p=add(c,scale(n,r));return [...p,...n]};
  for(let i=0;i<levels.length-1;i++)for(let j=0;j<levels.length-1;j++){let a=vert(i,j),b=vert(i+1,j),c=vert(i+1,j+1),d=vert(i,j+1);out.push(...a,...b,...c,...a,...c,...d)}
 }
 return new Float32Array(out);
}
function meshCube(){const out=[];for(let ax=0;ax<3;ax++)for(const sign of [-1,1]){let u=(ax+1)%3,v=(ax+2)%3;let f=(a,b)=>{let p=[0,0,0],n=[0,0,0];p[ax]=sign*.5;p[u]=a;p[v]=b;n[ax]=sign;return [...p,...n]};let a=f(-.5,-.5),b=f(.5,-.5),c=f(.5,.5),d=f(-.5,.5);out.push(...a,...b,...c,...a,...c,...d)}return new Float32Array(out)}
function meshCylinder(ring=false){const out=[],steps=20;for(let i=0;i<steps;i++){let a=i/steps*Math.PI*2,b=(i+1)/steps*Math.PI*2;let f=(t,y,r=.5,ny=0)=>[Math.cos(t)*r,y,Math.sin(t)*r,ny?0:Math.cos(t),ny,ny?0:Math.sin(t)];let p=f(a,-.5),q=f(b,-.5),r=f(b,.5),s=f(a,.5);out.push(...p,...q,...r,...p,...r,...s);
 if(ring){let a1=f(a,.5,.5,1),b1=f(b,.5,.5,1),c=f(b,.5,.29,1),d=f(a,.5,.29,1);out.push(...a1,...b1,...c,...a1,...c,...d);let e=f(a,-.5,.29),g=f(b,-.5,.29);out.push(...d,...c,...g,...d,...g,...e)}
 else{out.push(...f(a,.5,.5,1),...f(b,.5,.5,1),0,.5,0,0,1,0,...f(a,-.5,.5,-1),...f(b,-.5,.5,-1),0,-.5,0,0,-1,0)}
 }return new Float32Array(out)}
const primitives={box:meshCube(),soft:meshRounded(),cylinder:meshCylinder(),ring:meshCylinder(true)};
function build(hall,seats){
 const P=palettes[hall.id]||palettes.regular, H=hall, groups={common:{},shell:{}}, maxX=Math.max(...seats.map(s=>Math.abs(s.x)))+1.15, lastZ=H.first_distance+(H.rows-1)*H.pitch+1.05;
 const top=H.screen_bottom+H.screen_h,cy=H.screen_bottom+H.screen_h/2,sw=H.screen_w/2;
 const ceiling=Math.max(top+1.3,(H.rows-1)*H.riser+3.1);
 function item(kind,p,s,color,mat=0,rot=0,group='common'){let arr=groups[group][kind]||=([]);arr.push(...p,...s,...(Array.isArray(color)?color:rgb(color)),rot,mat)}
 const box=(p,s,c,m=0,g='common')=>item('box',p,s,c,m,0,g);
 const soft=(p,s,c,m=0,rot=0)=>item('soft',p,s,c,m,rot);
 // Floor and each carpeted riser are at the exact row heights.
 box([0,-.2,H.first_distance/2-.18],[2*maxX,.4,H.first_distance-.45],P.carpet,3);
 for(let r=0;r<H.rows;r++){
  let z=H.first_distance+r*H.pitch, y=r*H.riser;
  box([0,y-.17,z],[2*maxX,.34,H.pitch+.003],P.carpet,3);
  box([0,y+.002,z-H.pitch/2+.017],[H.aisle*.87,.012,.035],P.trim,4);
  for(let x of [-H.aisle*.36,H.aisle*.36,-maxX+.35,maxX-.35]){
   box([x,y+.016,z-H.pitch/2+.04],[.18,.029,.07],'#bd935b',6);
   box([x,y+.006,z-H.pitch/2+.10],[.34,.01,.17],'#76573b',4);
  }
 }
 box([0,(H.rows-1)*H.riser-.15,lastZ],[2*maxX,.3,1.7],P.carpet,3);
 // Matte black front baffle, screen surround and drapes. Screen dimensions remain unchanged.
 box([0,ceiling/2,-.40],[2*maxX,ceiling,.3],'#1a1b1d');
 box([0,cy,-.15],[H.screen_w+.35,H.screen_h+.35,.13],'#17191b');
 box([0,cy,-.065],[H.screen_w+.105,H.screen_h+.105,.06],'#b4b9b8');
 box([0,cy,-.006],[H.screen_w,H.screen_h,.012],'#f0f0ed',5);
 for(let x of [-sw-.25,sw+.25]){box([x,cy,.18],[.18,H.screen_h+.4,.28],'#252426',1)}
 // Curtain valance and small dark front panels.
 box([0,top+.32,.05],[Math.min(2*maxX,H.screen_w+.6),.24,.27],'#2a2728',1);
 for(let x=-maxX+.18;x<maxX;x+=.24){if(Math.abs(x)>sw+.22)box([x,cy,.015],[.11,Math.min(ceiling,top+.6),.09],'#3a3233',1)}
 // Side acoustic wall panels, speakers and ceiling (hidden in cutaway overview).
 for(const side of [-1,1]){
   const x=side*maxX;
   box([x,ceiling/2,lastZ/2],[.22,ceiling,lastZ+.5],P.wall,3,'shell');
   for(let k=0;k<Math.ceil(lastZ/1.15);k++){
    let z=.65+k*1.15;
    box([x-side*.14,ceiling*.53,z],[.13,ceiling*.89,1.02],k%2===0?'#414043':'#353438',1,'shell');
    box([x-side*.22,ceiling*.53,z-.495],[.035,ceiling*.89,.025],'#1f2022',0,'shell');
    if(k%3===1){box([x-side*.29,ceiling*.69,z],[.25,.52,.72],'#16171b',0,'shell');box([x-side*.43,ceiling*.69,z],[.025,.41,.59],'#2e2e32',3,'shell')}
    if(k%2===0){box([x-side*.24,1.05+Math.max(0,(z-H.first_distance)/H.pitch)*H.riser,z],[.12,.13,.4],'#2a2723',0,'shell');box([x-side*.31,1.05+Math.max(0,(z-H.first_distance)/H.pitch)*H.riser,z],[.016,.045,.26],'#dfb178',6,'shell')}
   }
 }
 box([0,ceiling+.09,lastZ/2],[2*maxX,.2,lastZ+.5],'#29292b',0,'shell');
 for(let z=1.8;z<lastZ;z+=2.2){box([0,ceiling-.015,z],[2*maxX,.08,.27],'#353538',1,'shell');for(let x of [-maxX*.78,-maxX*.3,maxX*.3,maxX*.78])item('cylinder',[x,ceiling-.08,z],[.13,.07,.13],'#6e6657',4,0,'shell')}
 // Rear wall, projector window and doors.
 box([0,ceiling/2,lastZ+1],[2*maxX,ceiling,.2],P.wall,1,'shell');
 box([0,ceiling*.78,lastZ+.865],[1.45,.66,.08],'#18191d',0,'shell');
 box([0,ceiling*.78,lastZ+.812],[.95,.31,.015],'#515963',4,'shell');
 for(const side of [-1,1]){
  box([side*(maxX-.75),Math.max(1.05,(H.rows-1)*H.riser+1.05),lastZ+.86],[.9,2.1,.12],'#2e2d2c',0,'shell');
  box([side*(maxX-.75),Math.max(2.3,(H.rows-1)*H.riser+2.3),lastZ+.79],[.48,.11,.025],'#4e9163',6,'shell');
 }
 // Rounded upholstered seats; the eye height and seat centre do not move.
 for(const s of seats){
  const x=s.x,z=s.z,y=s.row*H.riser,w=H.seat_pitch*(P.satin?.90:.82);
  const color=varColor(P.fabric,s.row*9+s.col), back=varColor(P.back,s.row*9+s.col), m=P.satin?2:1;
  // Anchor / plinth, recessed mechanical shell.
  soft([x,y+.16,z+.035],[w*.70,.32,.49],P.side,0);
  soft([x,y+.35,z+.015],[w*.88,.16,.59],back,m);
  soft([x,y+.445,z-.075],[w*.96,.15,P.satin?.64:.58],color,m);
  // Reclined shell, contoured padded back and headrest. Facing -Z.
  soft([x,y+.76,z+.235],[w*.95,P.satin?.76:.65,.15],back,m,.10);
  soft([x,y+.775,z+.176],[w*.83,P.satin?.69:.59,.18],color,m,.10);
  soft([x,y+(P.satin?1.105:1.02),z+.225],[w*.83,P.satin?.22:.18,.18],color,m,.10);
  // Thin dark side panels, armrests, cup wells; matte plastic rings.
  for(const side of [-1,1]){
   let ax=x+side*w*.48;
   soft([ax,y+.58,z-.025],[.095,.22,.66],P.side,0);
   soft([ax,y+.69,z-.12],[P.satin?.13:.104,.075,.47],P.satin?back:'#272729',P.satin?2:0);
   item('ring',[ax,y+.733,z-.29],[.096,.034,.096],'#262625',0);
   item('cylinder',[ax,y+.719,z-.29],[.054,.015,.054],'#111215',0);
  }
  if(P.satin){soft([x,y+.37,z-.36],[w*.84,.14,.26],color,2,.12);soft([x,y+.67,z+.074],[w*.71,.25,.09],color,2,.10)}
 }
 return {groups,ceiling,lastZ,maxX,screenCenter:[0,cy,0],screenSize:[H.screen_w,H.screen_h]};
}
function compile(gl,type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
const film=new Image();film.src=window.CINEMA_FILM||'';

// Low-power CPU path uses the same detailed auditorium model, exact eye and lens.
// Back-face & frustum culling keep it responsive without relying on WebGL.
function faceSet(soft=false){
 const faces=[],h=.5,k=soft?.37:.5;
 for(let axis=0;axis<3;axis++)for(let sign of [-1,1]){
  const u=(axis+1)%3,v=(axis+2)%3,n=[0,0,0];n[axis]=sign;
  function q(a,b){const p=[0,0,0];p[axis]=sign*h;p[u]=a;p[v]=b;return p}
  faces.push({n,p:[q(-k,-k),q(k,-k),q(k,k),q(-k,k)]});
 }
 if(soft){
  for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)for(let a of [-1,1])for(let b of [-1,1]){
   const l=3-i-j,n=[0,0,0];n[i]=a;n[j]=b;
   function q(t,v){const p=[0,0,0];p[i]=a*(t?h:k);p[j]=b*(t?k:h);p[l]=v*k;return p}
   faces.push({n:norm(n),p:[q(0,-1),q(1,-1),q(1,1),q(0,1)]});
  }
  for(let a of [-1,1])for(let b of [-1,1])for(let c of [-1,1]){const n=[a,b,c];faces.push({n:norm(n),p:[[a*h,b*k,c*k],[a*k,b*h,c*k],[a*k,b*k,c*h]]})}
 }
 return faces;
}
const cpuCube=faceSet(),cpuSoft=faceSet(true);
function cylinderFaces(ring=false){
 const out=[],N=10;
 for(let i=0;i<N;i++){
  const a=i/N*Math.PI*2,b=(i+1)/N*Math.PI*2;
  const q=(t,y,r=.5)=>[Math.cos(t)*r,y,Math.sin(t)*r];
  out.push({n:[Math.cos((a+b)/2),0,Math.sin((a+b)/2)],p:[q(a,-.5),q(b,-.5),q(b,.5),q(a,.5)]});
  out.push({n:[0,1,0],p:ring?[q(a,.5),q(b,.5),q(b,.5,.29),q(a,.5,.29)]:[q(a,.5),q(b,.5),[0,.5,0]]})
 }
 return out;
}
const cpuCylinder=cylinderFaces(),cpuRing=cylinderFaces(true);
function cpuModel(model){
 if(model.cpu)return model.cpu;
 const out=[];
 for(let [group,items] of Object.entries(model.groups))for(let [kind,arr] of Object.entries(items))for(let i=0;i<arr.length;i+=11){
  const p=arr.slice(i,i+3),sz=arr.slice(i+3,i+6),color=arr.slice(i+6,i+9),a=arr[i+9],mat=arr[i+10],radius=Math.hypot(...sz)*.5;
  if(mat===5)continue;
  out.push({kind,group,p,sz,color,a,mat,radius});
 }
 model.cpu=out;return out;
}
function filmTriangle(ctx,src,dst){
 const [a,b,c]=src,[p,q,r]=dst;
 const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1],den=ux*vy-uy*vx;
 if(Math.abs(den)<.001)return;
 const dx=q[0]-p[0],dy=q[1]-p[1],ex=r[0]-p[0],ey=r[1]-p[1];
 const m11=(dx*vy-ex*uy)/den,m12=(dy*vy-ey*uy)/den,m21=(ex*ux-dx*vx)/den,m22=(ey*ux-dy*vx)/den;
 const mid=[(p[0]+q[0]+r[0])/3,(p[1]+q[1]+r[1])/3];const expanded=dst.map(t=>{const d=Math.hypot(t[0]-mid[0],t[1]-mid[1])||1;return [t[0]+1.8*(t[0]-mid[0])/d,t[1]+1.8*(t[1]-mid[1])/d]});ctx.save();ctx.beginPath();ctx.moveTo(...expanded[0]);ctx.lineTo(...expanded[1]);ctx.lineTo(...expanded[2]);ctx.closePath();ctx.clip();
 ctx.transform(m11,m12,m21,m22,p[0]-m11*a[0]-m21*a[1],p[1]-m12*a[0]-m22*a[1]);ctx.drawImage(film,0,0);ctx.restore();
}
function softwareRender(canvas,hall,seats,seat,opts={}){
 const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
 let model=modelCache.get(hall.id);if(!model){model=build(hall,seats);modelCache.set(hall.id,model)}
 const dpr=Math.min(devicePixelRatio||1,1.35),w=Math.round(rect.width*dpr),h=Math.round(rect.height*dpr);
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 const ctx=canvas.getContext('2d');if(!ctx)return;
 ctx.fillStyle='#0c0d10';ctx.fillRect(0,0,w,h);
 let eye,target;
 if(opts.overview){eye=[0,model.ceiling+5.8,model.lastZ+8.2];target=[0,Math.max(hall.rows*hall.riser*.5,model.screenCenter[1]*.55),model.lastZ*.45]}
 else{eye=[seat.x,seat.y,seat.z];target=model.screenCenter}
 const f0=norm(sub(target,eye)),a=Math.atan2(f0[0],-f0[2])+(opts.yaw||0),b=clamp(Math.asin(f0[1])+(opts.pitch||0),-1.45,1.45);
 const f=[Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b)],right=norm(cross(f,[0,1,0])),up=norm(cross(right,f));
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],focal=opts.overview?h/(2*Math.tan(56*Math.PI/360)):w/(2*Math.tan(76*Math.PI/360)),near=.045;
 function cam(p){const v=sub(p,eye);return [dot(v,right),dot(v,up),dot(v,f)]}
 function project(p){return [w/2+p[0]*focal/p[2],h/2-p[1]*focal/p[2]]}
 function clip(poly){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ai=a[2]>=near,bi=b[2]>=near;if(ai)out.push(a);if(ai!==bi){let t=(near-a[2])/(b[2]-a[2]);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),near])}}return out}
 const faces=[];
 function submit(poly,color,mat,screen=false,layer=3){
  const pts=clip(poly.map(cam));if(pts.length<3)return;
  const d=pts.reduce((a,p)=>a+p[2],0)/pts.length,xy=pts.map(project);
  if(xy.every(p=>p[0]<0)||xy.every(p=>p[0]>w)||xy.every(p=>p[1]<0)||xy.every(p=>p[1]>h))return;
  faces.push({xy,d,color,mat,screen,layer});
 }
 for(const o of cpuModel(model)){
  if(opts.overview&&o.group==='shell')continue;
  const center=cam(o.p),r=o.radius;
  if(center[2]+r<near)continue;
  if(Math.abs(center[0])>Math.max(0,center[2])*w/(2*focal)+r*1.6||Math.abs(center[1])>Math.max(0,center[2])*h/(2*focal)+r*1.6)continue;
  let mesh=o.kind==='soft'?(center[2]<13||opts.overview?cpuSoft:cpuCube):o.kind==='ring'?(center[2]<6?cpuRing:cpuCube):o.kind==='cylinder'?(center[2]<6?cpuCylinder:cpuCube):cpuCube;
  const c=Math.cos(o.a),s=Math.sin(o.a),transform=p=>{let x=p[0]*o.sz[0],y=p[1]*o.sz[1],z=p[2]*o.sz[2];return [x+o.p[0],c*y-s*z+o.p[1],s*y+c*z+o.p[2]]};
  for(const face of mesh){
   const n0=face.n.map((n,i)=>n/Math.max(.0001,o.sz[i])),n=norm([n0[0],c*n0[1]-s*n0[2],s*n0[1]+c*n0[2]]),p=transform(face.p[0]);
   if(dot(n,sub(eye,p))<=0)continue;
   let light=norm([clamp(o.p[0],-hall.screen_w*.4,hall.screen_w*.4)-o.p[0],model.screenCenter[1]-o.p[1],-o.p[2]]);
   let atten=1/(1+Math.hypot(o.p[0]*.3,o.p[1]-model.screenCenter[1],o.p[2])*.029);
   let intensity=(opts.overview?.72:.49)+Math.max(0,dot(n,light))*.74*atten+Math.max(0,dot(n,[-.21,.86,-.3]))*.15;
   if(o.mat===6)intensity=1.12;
   const col=o.color.map(v=>clamp(v*intensity,0,1));submit(face.p.map(transform),col,o.mat,false,o.group==='shell'?0:o.p[2]<.34?1:3);
  }
 }
 const sw=hall.screen_w/2,sh=hall.screen_h,bot=hall.screen_bottom;
 const screen=[[-sw,bot,0],[sw,bot,0],[sw,bot+sh,0],[-sw,bot+sh,0]];
 if(eye[2]>0)submit(screen,[.52,.48,.4],5,true,2);
 faces.sort((a,b)=>a.layer-b.layer||b.d-a.d);
 function color(col,k=1){return 'rgb('+col.map(n=>Math.min(255,Math.round(n*255*k))).join(',')+')'}
 for(const face of faces){
  ctx.beginPath();face.xy.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();
  if(face.screen){
   ctx.fillStyle='#181513';ctx.fill();
   if(film.complete&&film.naturalWidth){
    ctx.save();ctx.clip();
    const fw=film.naturalWidth,fh=film.naturalHeight,sa=hall.screen_w/sh,ia=fw/fh,uw=Math.min(1,sa/ia),vh=Math.min(1,ia/sa);
    const pos=(u,v)=>cam([-sw+u*hall.screen_w,bot+(1-v)*sh,0]);
    const source=(u,v)=>[fw*((1-uw)/2+u*uw),fh*((1-vh)/2+v*vh)];
    const N=9,M=4;
    for(let ix=0;ix<N;ix++)for(let iy=0;iy<M;iy++){
      let uv=[[ix/N,iy/M],[(ix+1)/N,iy/M],[(ix+1)/N,(iy+1)/M],[ix/N,(iy+1)/M]];
      let cp=uv.map(([u,v])=>pos(u,v));if(cp.some(p=>p[2]<near))continue;
      let src=uv.map(([u,v])=>source(u,v)),dst=cp.map(project);
      filmTriangle(ctx,[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]]);
      filmTriangle(ctx,[src[0],src[2],src[3]],[dst[0],dst[2],dst[3]]);
    }
    ctx.restore();
   }
   continue;
  }
  const xs=face.xy.map(p=>p[0]),ys=face.xy.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  // Rounded upholstered surfaces get a gentle directional gradient instead of flat blocks.
  if((face.mat===1||face.mat===2)&&face.d<9&&maxX-minX>9&&maxY-minY>8){
   const g=ctx.createLinearGradient(minX,minY,maxX,maxY);g.addColorStop(0,color(face.color,1.11));g.addColorStop(.5,color(face.color));g.addColorStop(1,color(face.color,.81));ctx.fillStyle=g;
  }else ctx.fillStyle=color(face.color);
  ctx.fill();
  ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.5;ctx.stroke();
 }
 const vignette=ctx.createRadialGradient(w*.5,h*.48,h*.16,w*.5,h*.47,Math.max(w,h)*.69);vignette.addColorStop(0,'rgba(0,0,0,0)');vignette.addColorStop(1,'rgba(0,0,0,.48)');ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
}
function setup(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'low-power',depth:true,preserveDrawingBuffer:false});
 if(!gl)return null;
 const program=gl.createProgram(),vs=compile(gl,gl.VERTEX_SHADER,vertex),fs=compile(gl,gl.FRAGMENT_SHADER,fragment);
 gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.deleteShader(vs);gl.deleteShader(fs);gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 const uniforms={};for(const u of ['eye','right','up','forward','aspect','focal','screenCenter','screenSize','time','filmAspect','overview','movie'])uniforms[u]=gl.getUniformLocation(program,u);
 const primitiveBuffers={};for(let [key,array] of Object.entries(primitives)){let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,array,gl.STATIC_DRAW);primitiveBuffers[key]={b,count:array.length/6}}
 const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([190,170,126,255]));
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 return {gl,program,uniforms,primitiveBuffers,texture,uploaded:false,hallId:null,buffers:[],ctxLost:false,lastArgs:null};
}
function buffersFor(state,model){
 const {gl,primitiveBuffers}=state;
 for(const b of state.buffers){gl.deleteVertexArray(b.vao);gl.deleteBuffer(b.instance)}
 state.buffers=[];
 for(const [group,items] of Object.entries(model.groups))for(const [kind,instances] of Object.entries(items)){
  const base=primitiveBuffers[kind],vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,base.b);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
  const instance=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,instance);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(instances),gl.STATIC_DRAW);
  let off=0;for(let [i,n] of [[2,3],[3,3],[4,3],[5,2]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,44,off);gl.vertexAttribDivisor(i,1);off+=n*4}
  state.buffers.push({vao,instance,group,count:base.count,instances:instances.length/11});
 }
 gl.bindVertexArray(null);state.model=model;
}
const modelCache=new Map();
function draw(state,canvas,hall,seats,seat,opts={}){
 const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height||state.ctxLost)return;
 const {gl,uniforms:u}=state;
 // Native GPU instancing, no external assets/scripts or post-processing passes.
 const dpr=Math.min(window.devicePixelRatio||1,canvas.id==='view'?1.6:1.25),w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 if(state.hallId!==hall.id){let model=modelCache.get(hall.id);if(!model){model=build(hall,seats);modelCache.set(hall.id,model)}buffersFor(state,model);state.hallId=hall.id;}
 gl.viewport(0,0,w,h);gl.clearColor(.025,.026,.032,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(state.program);
 let eye,target;const model=state.model;
 if(opts.overview){eye=[0,model.ceiling+5.8,model.lastZ+8.2];target=[0,Math.max(hall.rows*hall.riser*.5,model.screenCenter[1]*.55),model.lastZ*.45]}
 else{eye=[seat.x,seat.y,seat.z];target=model.screenCenter;}
 const f0=norm(sub(target,eye)),a=Math.atan2(f0[0],-f0[2])+(opts.yaw||0),b=clamp(Math.asin(f0[1])+(opts.pitch||0),-1.45,1.45),
 forward=[Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b)],right=norm(cross(forward,[0,1,0])),up=norm(cross(right,forward));
 gl.uniform3fv(u.eye,eye);gl.uniform3fv(u.right,right);gl.uniform3fv(u.up,up);gl.uniform3fv(u.forward,forward);
 gl.uniform1f(u.aspect,w/h);gl.uniform1f(u.focal,opts.overview?(h/w)/Math.tan(56*Math.PI/360):1/Math.tan(76*Math.PI/360));
 gl.uniform3fv(u.screenCenter,model.screenCenter);gl.uniform2fv(u.screenSize,model.screenSize);gl.uniform1i(u.overview,opts.overview?1:0);
 gl.uniform1f(u.time,opts.time||0);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,state.texture);
 if(!state.uploaded&&film.complete&&film.naturalWidth){gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,film);state.uploaded=true}
 gl.uniform1f(u.filmAspect,film.naturalWidth?film.naturalWidth/film.naturalHeight:16/9);gl.uniform1i(u.movie,0);
 for(let batch of state.buffers){if(opts.overview&&batch.group==='shell')continue;gl.bindVertexArray(batch.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,batch.count,batch.instances)}
 gl.bindVertexArray(null);
 canvas.dataset.renderer='webgl2';
}
let play=true, movieClock=0, motionReduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches, primary=null, frame=0,last=0;
function render(canvas,hall,seats,seat,opts={}){
 if(!canvas||!hall||!seat)return;
 if(canvas.id==='view')primary=canvas;
 let state=views.get(canvas);
 if(!state){
  try{state=setup(canvas)}catch(e){console.warn('Auditorium WebGL initialization:',e.message);state=null;}
  if(!state){canvas.dataset.renderer='canvas2d';let target=canvas;try{if(!canvas.getContext('2d')){target=document.createElement('canvas');target.setAttribute('aria-hidden','true');target.className='fallback-view';canvas.parentElement.append(target);canvas.style.opacity='0';}}catch(e){}views.set(canvas,{unsupported:true,target,lastArgs:[hall,seats,seat,opts]});try{softwareRender(target,hall,seats,seat,opts)}catch(e){console.warn('Detailed CPU renderer unavailable',e.message);fallback.render(target,hall,seats,seat,opts)}return}
  views.set(canvas,state);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();state.ctxLost=true});
  canvas.addEventListener('webglcontextrestored',()=>{views.delete(canvas);if(state.lastArgs)render(canvas,...state.lastArgs)});
 }
 if(state.unsupported){state.lastArgs=[hall,seats,seat,opts];try{softwareRender(state.target||canvas,hall,seats,seat,opts)}catch(e){fallback.render(state.target||canvas,hall,seats,seat,opts)}return}
 state.lastArgs=[hall,seats,seat,opts];
 if(canvas.id==='view')primary=canvas;
 draw(state,canvas,hall,seats,seat,{...opts,time:canvas.id==='view'?movieClock:0});
}
function tick(now){frame=requestAnimationFrame(tick);if(!primary||!play||motionReduced||document.hidden||now-last<83)return;const state=views.get(primary);if(!state?.lastArgs||state.unsupported||state.ctxLost)return;const rect=primary.getBoundingClientRect();if(rect.bottom<0||rect.top>innerHeight||!rect.width)return;movieClock+=last?Math.min(.15,(now-last)/1000):0;last=now;const [hall,seats,seat,opts]=state.lastArgs;draw(state,primary,hall,seats,seat,{...opts,time:movieClock})}
film.addEventListener('load',()=>{if(primary){let s=views.get(primary);if(s?.lastArgs)render(primary,...s.lastArgs)}});
window.CinemaScene={render,setPlaying(value){play=value;last=0;if(primary){let s=views.get(primary);if(s?.lastArgs)render(primary,...s.lastArgs)}},isPlaying:()=>play&&!motionReduced};
if(!motionReduced)frame=requestAnimationFrame(tick);
})();
