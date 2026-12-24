/* Offline cel authoring: explicit, alternating limb key drawings. Playback uses only
 * the flattened sprite atlas, not a runtime skeleton, physics rig or limb warping. */
const fs=require('fs'),{createCanvas,loadImage}=require('@napi-rs/canvas');
const N=16,S=2,cell=160;
const keys=[
  // x/y of knee, x/y of ankle, shoe angle. Ground y=147 after registration.
  [17,21,29,43,-.10], [16,24,22,44,0], [12,25,14,44,0], [6,25,6,44,.04],
  [-1,25,-3,44,.19],[-9,23,-13,43,.70],[-15,21,-24,38,1.0],[-18,19,-30,27,1.15],
  [-13,18,-28,20,1.02],[-4,17,-23,20,.88],[8,16,-14,24,.54],[18,14,-3,27,.25],
  [24,13,9,28,-.16],[25,16,22,31,-.35],[24,19,29,36,-.32],[20,21,31,41,-.16],
];
// Alternating near/far support and counter-swing.
const contactPhase=i=>i%8<6;
const colors={line:'#522b30',near:'#f7b884',nearLight:'#ffd09d',nearShade:'#dc8b70',far:'#cf896c',farLight:'#e8a582',farShade:'#a96456',shoe:'#d74c66',shoeShade:'#a8324c',shoeLight:'#f28291',glove:'#fff5e7',gloveFar:'#e8d3c4'};
function P(x,y){return{x,y}}
function stroke(g,color,w){g.strokeStyle=color;g.lineWidth=w;g.lineJoin='round';g.lineCap='round';g.stroke()}
function filled(g,color,w=1.5){g.fillStyle=color;g.fill();stroke(g,colors.line,w)}
function tapered(g,a,b,c,ra,rb,rc,color,shade){
 // A closed drawn leg/arm silhouette with a smoothly rounded joint.
 const nn=(u,v)=>{let x=v.x-u.x,y=v.y-u.y,l=Math.hypot(x,y)||1;return{x:-y/l,y:x/l}};
 const n1=nn(a,b),n2=nn(b,c),m={x:(n1.x+n2.x)*.5,y:(n1.y+n2.y)*.5};let len=Math.hypot(m.x,m.y)||1;m.x/=len;m.y/=len;
 const L=(p,n,r,s=1)=>P(p.x+n.x*r*s,p.y+n.y*r*s);
 const A=L(a,n1,ra),B=L(b,m,rb),C=L(c,n2,rc),D=L(c,n2,rc,-1),E=L(b,m,rb,-1),F=L(a,n1,ra,-1);
 g.beginPath();g.moveTo(A.x,A.y);g.quadraticCurveTo(B.x,B.y,(B.x+C.x)/2,(B.y+C.y)/2);g.lineTo(C.x,C.y);g.quadraticCurveTo(c.x+(c.x-b.x)*.08,c.y+(c.y-b.y)*.08,D.x,D.y);g.lineTo((D.x+E.x)/2,(D.y+E.y)/2);g.quadraticCurveTo(E.x,E.y,F.x,F.y);g.quadraticCurveTo(a.x-2,a.y-2,A.x,A.y);g.closePath();filled(g,color,1.45);
 // Thin hand-inked shadow following inner lower leg.
 g.beginPath();g.moveTo((b.x+c.x)*.5+n2.x*rc*.56,(b.y+c.y)*.5+n2.y*rc*.56);g.lineTo(c.x+n2.x*rc*.42,c.y+n2.y*rc*.42);stroke(g,shade,1.2);
}
function shoe(g,a,angle,near){g.save();g.translate(a.x,a.y);g.rotate(angle);g.beginPath();g.moveTo(-4,-5);g.quadraticCurveTo(0,-7,4,-3);g.quadraticCurveTo(9,-3,13,0);g.quadraticCurveTo(15,4,10,7);g.quadraticCurveTo(3,9,-6,6);g.quadraticCurveTo(-10,3,-7,-1);g.closePath();filled(g,near?colors.shoe:colors.shoeShade,1.5);g.beginPath();g.moveTo(-4,-4);g.quadraticCurveTo(-1,1,5,-1);stroke(g,near?colors.shoeLight:'#de7884',1.5);g.restore();}
function leg(g,phase,near,hip){
 const k=keys[phase],side=near?3:-4;
 const a=P(hip.x+side,hip.y+3),b=P(hip.x+k[0]+side*.45,hip.y+k[1]),c=P(hip.x+k[2]+side*.45,hip.y+k[3]);
 tapered(g,a,b,c,7.4,6.0,4.2,near?colors.near:colors.far,near?colors.nearShade:colors.farShade);
 shoe(g,c,k[4],near);return c;
}
function glove(g,w,angle,near){g.save();g.translate(w.x,w.y);g.rotate(angle);g.beginPath();g.moveTo(-3,-4);g.quadraticCurveTo(-4,-8,0,-8);g.quadraticCurveTo(4,-10,7,-7);g.quadraticCurveTo(10,-3,7,1);g.quadraticCurveTo(4,5,0,5);g.quadraticCurveTo(-5,5,-6,2);g.quadraticCurveTo(-7,-2,-3,-4);g.closePath();filled(g,near?colors.glove:colors.gloveFar,1.4);g.beginPath();g.moveTo(-1,-4);g.quadraticCurveTo(2,-2,3,1);stroke(g,'#c7a89e',.8);g.restore()}
function arm(g,i,near,shoulder){
 // Arms oppose the ipsilateral leg. No arm pose is copied from the other half.
 const phase=i*Math.PI/8, swing=-Math.cos(phase),lift=Math.sin(phase);
 let a=shoulder,b=P(a.x+17*swing,a.y+15-3*lift),w=P(a.x+22*swing+5,a.y+8-8*swing+2*lift);
 tapered(g,a,b,w,5.6,4.7,3.8,near?colors.near:colors.far,near?colors.nearShade:colors.farShade);
 glove(g,w,-.15+.6*swing,near);
}
// Use the original artwork for the crown, face, hair, sleeves, dress and folds.
function paintTorso(g,src,hip,angle,i,onlySleeve=false){
 g.save();g.translate(hip.x,hip.y);g.rotate(angle);g.translate(-85,-96);
 g.beginPath();
 if(onlySleeve){g.moveTo(71,55);g.bezierCurveTo(80,51,91,53,92,64);g.bezierCurveTo(93,72,87,76,80,73);g.bezierCurveTo(71,71,69,63,71,55);}
 else{
 g.moveTo(32,14);g.lineTo(54,6);g.lineTo(84,0);g.lineTo(103,12);g.lineTo(118,42);g.lineTo(109,60);
 g.lineTo(101,64);g.lineTo(101,72);g.lineTo(98,78);g.lineTo(97,82);g.lineTo(115,110);g.lineTo(115,118);g.lineTo(94,121);g.lineTo(66,121);g.lineTo(47,111);g.lineTo(49,100);
 g.lineTo(72,84);g.lineTo(79,79);g.lineTo(80,73);g.lineTo(74,72);g.lineTo(69,67);g.lineTo(60,66);g.lineTo(35,67);g.lineTo(30,48);g.closePath();
 }
 g.clip();g.drawImage(src,480,480,160,160,0,0,160,160);g.restore();
}
(async()=>{
 const src=await loadImage('compiler-lab/atlas-0.png'),atlas=createCanvas(640*S,640*S),meta=[];
 for(let i=0;i<N;i++){
  const c=createCanvas(cell*S,cell*S),g=c.getContext('2d');g.scale(S*.90,S*.90);g.translate(8,8);
  const phase=i%8,bob=[0,2,3,3,1,-1,-4,-4][phase],hip=P(85,93+bob),angle=.105+Math.sin(i*Math.PI/8)*.025;
  const rot=(x,y)=>P(hip.x+(x-85)*Math.cos(angle)-(y-96)*Math.sin(angle),hip.y+(x-85)*Math.sin(angle)+(y-96)*Math.cos(angle));
  // Far arm and leg behind torso, near arm and leg on visible side.
  const far=leg(g,(i+8)%16,false,hip),near=leg(g,i,true,hip);
  arm(g,(i+8)%16,false,rot(96,64));paintTorso(g,src,hip,angle,i);
  arm(g,i,true,rot(81,65));paintTorso(g,src,hip,angle,i,true);
  // Find registered sole of supporting shoe or lowest pixel in airborne drawings.
  const data=g.getImageData(0,0,cell*S,cell*S).data;
  let foot= i%16<6?near:i%16>=8&&i%16<14?far:(near.y>far.y?near:far);
  const out=p=>P((p.x+8)*.90,(p.y+8)*.90);foot=out(foot);const root=out(hip);let maxY=0,xs=[];for(let y=Math.max(0,Math.floor((foot.y-5)*S));y<cell*S;y++)for(let x=Math.max(0,Math.floor((foot.x-11)*S));x<Math.min(cell*S,(foot.x+15)*S);x++)if(data[(y*cell*S+x)*4+3]>180){if(y>maxY){maxY=y;xs=[x]}else if(y===maxY)xs.push(x)}
  const ax=xs.length?xs.reduce((a,b)=>a+b)/xs.length/S:foot.x;
  // For flight register not to terrain; explicit clearance at the low point.
  meta.push({id:64+i,root:[root.x,root.y],anchor:[ax,maxY/S],kind:contactPhase(i)?'foot':'air',support:i<6?'near':i>=8&&i<14?'far':'air',flight:contactPhase(i)?0:phase===6?7:5});
  atlas.getContext('2d').drawImage(c,i%4*cell*S,Math.floor(i/4)*cell*S);
 }
 const small=createCanvas(640,640);small.getContext('2d').drawImage(atlas,0,0,640,640);
 fs.writeFileSync('compiler-lab/atlas-4.png',small.toBuffer('image/png'));fs.writeFileSync('compiler-lab/atlas-4.webp',small.toBuffer('image/webp',92));fs.writeFileSync('compiler-lab/run-registration.json',JSON.stringify(meta,null,2));
 // full atlas preview against cream background
 const p=createCanvas(640,640),g=p.getContext('2d');g.fillStyle='#fff9ef';g.fillRect(0,0,640,640);g.drawImage(small,0,0);fs.writeFileSync('/tmp/new-run-atlas.png',p.toBuffer('image/png'));
})();
