/* Procedural 3D scene: world-space geometry -> camera basis -> clipped perspective.
   No third-party assets; every coordinate is in the same metre system as Python. */
(() => {
const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,k)=>a.map(x=>x*k);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/(Math.hypot(...a)||1));
const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
const shade=(hex,k)=>{const n=parseInt(hex.slice(1),16), values=[n>>16&255,n>>8&255,n&255];return 'rgb('+values.map(x=>Math.round(Math.min(255,x*k))).join(',')+')'};
const cache=new WeakMap();
function geometry(hall,seats){
 if(cache.has(hall))return cache.get(hall);
 const faces=[], H=hall, maxX=Math.max(...seats.map(s=>Math.abs(s.x)))+1.25, lastZ=H.first_distance+(H.rows-1)*H.pitch+1.2;
 const ceiling=Math.max(H.screen_bottom+H.screen_h+1.1,(H.rows-1)*H.riser+4);
 function face(pts,fill,stroke=null){faces.push({pts,fill,stroke})}
 function quad(x1,y1,x2,y2,z,fill){face([[x1,y1,z],[x2,y1,z],[x2,y2,z],[x1,y2,z]],fill)}
 function box(x,y,z,w,h,d,color){
  const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2,top=y+h;
  const p=[[a,y,c],[b,y,c],[b,top,c],[a,top,c],[a,y,e],[b,y,e],[b,top,e],[a,top,e]];
  [[0,1,2,3],[4,7,6,5],[0,3,7,4],[1,5,6,2],[3,2,6,7]].forEach((f,i)=>face(f.map(j=>p[j]),shade(color,[.82,.73,.7,.92,1.15][i])));
 }
 // Stage and individual stepped floor tiles keep depth sorting stable.
 box(0,-.38, H.first_distance/2-0.1,maxX*2,.35,H.first_distance,'#282328');
 for(let r=0;r<H.rows;r++){let z=H.first_distance+r*H.pitch;
   box(0,r*H.riser-.32,z,maxX*2,.32,H.pitch+.02,'#2a2227');
   // aisle marker on each level
   box(0,r*H.riser+.016,z-H.pitch*.48,H.aisle*.84,.035,.07,'#c08a4c');
 }
 // Side acoustic walls split into short panels. The projection surface is front.
 quad(-maxX,0,maxX,ceiling,-.07,'#111218');
 face([[-maxX,0,0],[-maxX,ceiling,0],[-maxX,ceiling,lastZ],[-maxX,0,lastZ]],'#17161e');
 face([[maxX,0,0],[maxX,0,lastZ],[maxX,ceiling,lastZ],[maxX,ceiling,0]],'#18171e');
 face([[-maxX,ceiling,0],[maxX,ceiling,0],[maxX,ceiling,lastZ],[-maxX,ceiling,lastZ]],'#131319');
 for(let i=0;i<12;i++){
   let z=1+i*(lastZ-1)/12;
   for(let x of [-maxX+.012,maxX-.012]){
     face([[x,.2,z],[x,ceiling-.25,z],[x,ceiling-.25,z+.045],[x,.2,z+.045]],'#28272e');
     face([[x,1.5,z+.14],[x,1.68,z+.14],[x,1.68,z+.32],[x,1.5,z+.32]],'#d3a566');
   }
 }
 const sw=H.screen_w/2, bot=H.screen_bottom, top=bot+H.screen_h;
 quad(-sw-.12,bot-.12,sw+.12,top+.12,.03,'#3d3f45');
 quad(-sw,bot,sw,top,.05,'#152b48');
 // Original geometric landscape on virtual projection screen, not a copyrighted film.
 const sy=f=>bot+H.screen_h*f, sx=f=>-sw+H.screen_w*f;
 const colors=['#16243e','#253957','#3f4e66','#6c6370','#b78b78','#e0ae8f'];
 for(let i=0;i<colors.length;i++)quad(-sw,sy(i/colors.length),sw,sy((i+1)/colors.length),.06+i*.0001,colors[colors.length-1-i]);
 const sun=[];for(let i=0;i<32;i++){let a=i*Math.PI*2/32;sun.push([sx(.69)+Math.cos(a)*H.screen_h*.16,sy(.61)+Math.sin(a)*H.screen_h*.16,.069])}
 face(sun,'#ffd7a0');
 face([[sx(0),sy(.05),.073],[sx(0),sy(.35),.073],[sx(.17),sy(.68),.073],[sx(.36),sy(.35),.073],[sx(.51),sy(.52),.073],[sx(.75),sy(.19),.073],[sx(1),sy(.55),.073],[sx(1),sy(.05),.073]],'#303e55');
 face([[sx(0),sy(0),.075],[sx(0),sy(.21),.075],[sx(.18),sy(.29),.075],[sx(.4),sy(.13),.075],[sx(.58),sy(.31),.075],[sx(.8),sy(.12),.075],[sx(1),sy(.27),.075],[sx(1),sy(0),.075]],'#192534');
 // Seat bases, cushions, backrests, arms. Seats face screen (negative z).
 for(const s of seats){const floor=s.row*H.riser,x=s.x,z=s.z, w=H.seat_pitch*.83;
  let color=s.occupied?'#442733':'#70363b';
  box(x,floor+.04,z,w*.65,.34,.60,'#222126');
  box(x,floor+.37,z-.075,w,.13,.59,color);
  box(x,floor+.49,z+.26,w,.49,.12,color);
  box(x-w*.52,floor+.48,z-.02,.075,.16,.61,'#33282c');
  box(x+w*.52,floor+.48,z-.02,.075,.16,.61,'#33282c');
 }
 cache.set(hall,faces);return faces;
}
function render(canvas,hall,seats,seat,opts={}){
 if(!canvas||!hall||!seat)return;
 const rect=canvas.getBoundingClientRect(); if(!rect.width||!rect.height)return;
 const dpr=Math.min(window.devicePixelRatio||1,1.8);
 const w=Math.round(rect.width*dpr),h=Math.round(rect.height*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 const ctx=canvas.getContext('2d');ctx.fillStyle='#08090e';ctx.fillRect(0,0,w,h);
 let eye,target;
 if(opts.overview){eye=[0,hall.screen_bottom+hall.screen_h+hall.rows*hall.riser+4.8,hall.first_distance+hall.rows*hall.pitch+5.0];target=[0,1.0,hall.first_distance+hall.rows*hall.pitch*.36]}
 else{eye=[seat.x,seat.y,seat.z];target=[0,hall.screen_bottom+hall.screen_h/2,0]}
 const f0=norm(sub(target,eye)),yaw=opts.yaw||0,pitch=opts.pitch||0;
 const yaw0=Math.atan2(f0[0],-f0[2]), pitch0=Math.asin(f0[1]);
 const f=[Math.sin(yaw0+yaw)*Math.cos(pitch0+pitch),Math.sin(pitch0+pitch),-Math.cos(yaw0+yaw)*Math.cos(pitch0+pitch)];
 const right=norm(cross(f,[0,1,0])),up=norm(cross(right,f));
 const focal=h/(2*Math.tan((opts.overview?48:53)*Math.PI/360)),near=.075;
 const project=p=>{const a=sub(p,eye);return [dot(a,right),dot(a,up),dot(a,f)]};
 // Sutherland–Hodgman clipping at near plane before perspective divide.
 function clip(poly){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ia=a[2]>=near,ib=b[2]>=near;if(ia)out.push(a);if(ia!==ib)out.push(mix(a,b,(near-a[2])/(b[2]-a[2])))}return out}
 const rendered=[];
 for(const face of geometry(hall,seats)){
   // In overview hide ceiling and side walls where they would occlude the room.
   if(opts.overview&&['#131319','#17161e','#18171e','#28272e'].includes(face.fill))continue;
   const pts=clip(face.pts.map(project));if(pts.length<3)continue;
   let projected=pts.map(p=>[w/2+p[0]*focal/p[2],h/2-p[1]*focal/p[2]]);
   if(projected.every(p=>p[0]<0)||projected.every(p=>p[0]>w)||projected.every(p=>p[1]<0)||projected.every(p=>p[1]>h))continue;
   const depth=pts.reduce((s,p)=>s+p[2],0)/pts.length;
   rendered.push({pts:projected,fill:face.fill,depth});
 }
 rendered.sort((a,b)=>b.depth-a.depth);
 for(const face of rendered){ctx.beginPath();face.pts.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fillStyle=face.fill;ctx.fill();}
 const gradient=ctx.createRadialGradient(w*.5,h*.48,h*.12,w*.5,h*.48,w*.66);gradient.addColorStop(0,'rgba(0,0,0,0)');gradient.addColorStop(1,'rgba(0,0,0,.58)');ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
}
window.CinemaScene={render};
})();
