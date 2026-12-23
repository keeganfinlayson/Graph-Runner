// Run from repository root: node tests/princess-motion.cjs
// Pure Node regression test; no browser, dependencies or network required.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const noop=()=>{};
function createCanvas(){const g=new Proxy({createLinearGradient:()=>({addColorStop:noop}),measureText:t=>({width:String(t).length*7})},{get:(o,k)=>o[k]??noop});return {getContext:()=>g};}
function load(file){
 const elems=new Map(),el=(name='')=>({value:name==='costume'?'classic':'',checked:false,hidden:false,children:[],style:{},dataset:{},classList:{toggle(){},add(){},remove(){}},append(...x){this.children.push(...x)},appendChild(x){this.children.push(x)},replaceChildren(...x){this.children=x},addEventListener(){},setAttribute(){},querySelectorAll(){return []},getBoundingClientRect(){return {width:1280,height:660,left:0,top:0}}});
 const actor=createCanvas(1280,660),terrain=createCanvas(1280,660);
 for(const [id,c] of [['canvas',actor],['terrain',terrain]])elems.set(id,Object.assign(el(),{getContext:()=>c.getContext('2d')}));
 const doc={getElementById(id){if(!elems.has(id))elems.set(id,el(id));return elems.get(id)},querySelectorAll(){return []},querySelector(){return el()},createElement:el,createTextNode:el,addEventListener(){}};
 const env={console,document:doc,window:{addEventListener(){}},requestAnimationFrame(){},devicePixelRatio:1,performance:{now:()=>0},localStorage:{getItem(){},setItem(){}},setTimeout(){}};
 vm.createContext(env);
 let src=fs.readFileSync(file,'utf8').split('<script>')[1].split('</script>')[0];
 src=src.replace('installExamples();Object.entries','window.TEST={presets,loadPreset,makePlan,sample,mappedMotion,render,start,edit,runner,drawPrincess,get script(){return script},setScript(s){script=s},setPaths(k){paths=presets[k].paths;plotted=false;},seek(t){elapsed=t;playing=false;render()},'+(file==='v2.4.html'?'':'PrincessMotion,')+'};installExamples();Object.entries');
 vm.runInContext(src,env);
 return {T:env.window.TEST,actor,terrain,doc};
}
const old=load('v2.4.html'),now=load(process.argv[2]||'index.html'),counts={},bad=[],worst={};let samples=0;
for(const key of Object.keys(now.T.presets)){
 for(const a of [old,now]){a.T.loadPreset(key);a.T.start();a.T.seek(0)}
 const s=now.T.script,prev=old.T.script;assert.equal(JSON.stringify(s),JSON.stringify(prev),key+' plan mismatch');
 for(const c of s.clips){
  counts[c.type]=(counts[c.type]||0)+1;
  for(let j=0;j<16;j++){
   const t=c.t+c.d*j/16,q=now.T.sample(s,t),v=old.T.sample(prev,t),P=now.T.mappedMotion(q,false);
   assert.equal(JSON.stringify(P),JSON.stringify(old.T.mappedMotion(v)),key+' classic mismatch');
   const N=now.T.mappedMotion(q,true),p=N.P,dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
   const values=[p.hip,p.sh,p.head,...p.limbs.flatMap(l=>[l.legRoot,l.k,l.f,l.root,l.el,l.hand])];
   if(values.flat().some(v=>!Number.isFinite(v)))bad.push([key,q.type,j,'nonfinite']);
   let err=Math.max(...p.limbs.flatMap(l=>[Math.abs(dist(l.legRoot,l.k)-42),Math.abs(dist(l.k,l.f)-42),Math.abs(dist(l.root,l.el)-29),Math.abs(dist(l.el,l.hand)-26)]));
   worst[q.type]=Math.max(worst[q.type]||0,err);if(err>2)bad.push([key,q.type,j,err]);samples++;
  }
 }
}
const PM=now.T.PrincessMotion,eps=1e-6;
let stanceMax=0,stanceSlip=0,climbGripError=0,climbFootError=0;
for(let i=0;i<1000;i++){
 const ph=i/1000,A=PM.gait(ph,0),B=PM.gait(ph+1e-5,0);
 for(let l=0;l<2;l++)if(A.limbs[l].contact&&B.limbs[l].contact){
  stanceMax=Math.max(stanceMax,Math.abs(A.limbs[l].f[1]+10));
  stanceSlip=Math.max(stanceSlip,Math.abs(B.limbs[l].f[0]-A.limbs[l].f[0]+PM.period*1e-5));
 }
 for(const rung of [22,30,38]){
  const C=PM.climbPose(0,ph,rung),D=PM.climbPose(0,ph+1e-5,rung);
  climbGripError=Math.max(climbGripError,Math.hypot(...C.limbs[0].hand.map((v,i)=>v-D.limbs[0].hand[i])));
  climbFootError=Math.max(climbFootError,Math.hypot(...C.limbs[0].f.map((v,i)=>v-D.limbs[0].f[i])));
 }
}
console.log({samples,counts,worst,bad:bad.slice(0,10),stanceMax,stanceSlip,climbGripError,climbFootError});
assert(stanceMax<1 && stanceSlip<.01 && climbGripError<.01 && climbFootError<.01,'contact regression');
if(bad.length)process.exitCode=1;
