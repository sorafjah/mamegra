// かわいい車たち。ぜんぶコードで形を作っている
import * as T from 'three';
import { Kit, loft, sph, cyl, cone, box, tor, tube } from './geo.js';
import { CARS } from './physics.js';

let M=null;
function mats(){
  if(M)return M;
  M={paint:new T.MeshStandardMaterial({vertexColors:true,roughness:.24,metalness:.0,envMapIntensity:1.0}),
    soft:new T.MeshStandardMaterial({vertexColors:true,roughness:.85,envMapIntensity:.6}),
    chrome:new T.MeshStandardMaterial({vertexColors:true,roughness:.18,metalness:.85,envMapIntensity:1.3}),
    glass:new T.MeshStandardMaterial({color:'#4c86ad',roughness:.08,envMapIntensity:1.1}),
    lamp:new T.MeshStandardMaterial({vertexColors:true,roughness:.2,emissive:'#ffffff',emissiveIntensity:0}),
    eye:new T.MeshStandardMaterial({color:'#ffffff',roughness:.12,envMapIntensity:.8,emissive:'#ffffff',emissiveIntensity:.14}),
    pupil:new T.MeshStandardMaterial({color:'#15131c',roughness:.08,envMapIntensity:1.2}),
    glint:new T.MeshBasicMaterial({color:'#ffffff'}),
    tyre:new T.MeshStandardMaterial({vertexColors:true,roughness:.7,envMapIntensity:.5})};
  for(const k of['paint','soft'])crisp(M[k]);
  return M;
}
// 塗り分けと窓を、ぼかさずに描く
function crisp(m){m.onBeforeCompile=s=>{
  s.vertexShader='attribute vec3 color2;attribute vec4 aF;varying vec3 vC2;varying vec4 vF;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvC2=color2;vF=aF;');
  s.fragmentShader='varying vec3 vC2;varying vec4 vF;float win=0.;float aa(float d){return clamp(d/max(fwidth(d),1e-5)+.5,0.,1.);}\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    diffuseColor.rgb=mix(diffuseColor.rgb,vC2,aa(vF.x));
    float seal=aa(vF.y+.020);win=aa(vF.y);
    vec3 gl=mix(vec3(.075,.205,.36),vec3(.30,.58,.78),clamp(vF.z,0.,1.));
    gl=mix(gl,vec3(.62,.84,.95),.55*aa(.050-abs(vF.w-.10))+.45*aa(.018-abs(vF.w-.21)));
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.30+vec3(.012,.012,.02),seal);diffuseColor.rgb=mix(diffuseColor.rgb,gl,win);`)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.10,win);')};m.customProgramCacheKey=()=>'crisp'}
const smin=(a,b,k=.055)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
const mixc=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t);
const two=(top,bot,y)=>(x,yy)=>({a:bot,b:top,f:yy-y});

// 車ごとの形と飾り
const SHAPE={
  piyo:{ col:'#ffcf14', rim:'#ff8a1f', eye:'#15131c', plate:'ぴよ',
    body:[[-1.5,.80,.30,1.02,2.6],[-.7,.93,.26,1.14,2.8],[.5,.94,.26,1.10,2.8],[1.5,.80,.32,.96,2.5]], cab:[[-1.18,.66,.85,1.52,2.7],[-.5,.76,.85,1.80,2.6],[.25,.75,.85,1.78,2.6],[.86,.64,.85,1.30,2.6]],
    deco(k,tail){ k.add('paint',cone(.17,.36,14),'#ff8a1f',{p:[0,.74,1.60],r:[Math.PI/2,0,0],s:[1.35,1,.75]});
      for(const [x,a] of[[-.12,.45],[0,.0],[.12,-.45]])k.add('soft',tube([[x*.3,1.72,.1],[x,1.98,.02],[x*2.3,2.14,-.16]],.055,10,u=>1.15-u*.75),'#ffcf14');
      k.mirror('paint',sph(1),'#ffdf5c',{p:[.95,.80,-.10],r:[.35,0,.25],s:[.10,.22,.42]});
      for(const x of[-.2,0,.2])tail.add('soft',sph(1),'#ffcf14',{p:[x,.14,-.10],r:[.8,x*1.6,0],s:[.12,.10,.32]}) }, tailP:[0,.95,-1.42] },
  neko:{ col:'#34303f', rim:'#ff6f91', eye:'#ffd84a', plate:'クロ',
    body:[[-1.5,.82,.28,.95,2.8],[-.8,.95,.24,1.06,3.0],[.6,.95,.24,.98,3.0],[1.55,.82,.28,.82,2.6]], cab:[[-1.25,.62,.80,1.30,2.7],[-.6,.74,.80,1.60,2.6],[.10,.72,.80,1.60,2.6],[.86,.60,.80,1.08,2.6]],
    deco(k,tail){ k.mirror('paint',cone(.25,.46,4),'#34303f',{p:[.44,1.72,-.18],r:[-.08,.75,-.24]});k.mirror('soft',cone(.15,.30,4),'#ff8fa8',{p:[.435,1.70,-.10],r:[-.02,.75,-.24]});
      k.add('soft',sph(1),'#ff8fa8',{p:[0,.66,1.62],s:[.09,.06,.06]});for(const y of[.62,.54])k.mirror('soft',cyl(.012,.012,.5,5),'#ffffff',{p:[.62,y+.02,1.50],r:[0,-.35,Math.PI/2+(y-.58)*2.4]});
      tail.add('soft',tube([[0,0,0],[0,.10,-.34],[0,.55,-.52],[.04,.98,-.36],[.08,1.16,-.50]],.085,26,u=>1.1-u*.3),'#34303f');tail.add('soft',sph(.09),'#34303f',{p:[.08,1.16,-.50]});
      k.add('paint',box(1.5,.07,.34),'#ff6f91',{p:[0,1.38,-1.42],r:[-.12,0,0]});k.mirror('soft',box(.06,.34,.22),'#1f1c28',{p:[.55,1.20,-1.38]}) }, tailP:[0,.62,-1.46] },
  kuji:{ col:'#3b8ee6', rim:'#ffffff', eye:'#15131c', plate:'くじら',
    body:[[-1.62,.62,.42,1.05,2.4],[-.9,.90,.26,1.30,2.6],[.3,1.02,.24,1.42,2.7],[1.6,.94,.28,1.22,2.5]], bcol:two('#3b8ee6','#f4fbff',.60), cab:[[-1.0,.62,1.05,1.62,2.5],[-.4,.80,1.05,1.92,2.5],[.5,.82,1.05,1.88,2.5],[1.12,.70,1.0,1.42,2.5]], cabc:'#3b8ee6',
    deco(k,tail){ k.mirror('paint',sph(1),'#2f7dd2',{p:[1.10,.62,-.12],r:[0,.35,-.45],s:[.36,.07,.24]});
      k.add('soft',cyl(.09,.13,.10,14),'#2b6db8',{p:[0,1.93,.10]});for(const a of[-1,1])k.add('lampw',tube([[0,1.94,.1],[a*.05,2.18,.1],[a*.22,2.32,.1],[a*.36,2.20,.1]],.045,12,u=>1.2-u*.5),'#dff6ff');
      for(let i=-3;i<=3;i++)k.add('soft',box(.035,.02,.7),'#c6dcec',{p:[i*.16,.315,1.02],r:[-.22,0,0]});
      tail.add('paint',tube([[0,0,.12],[0,.16,-.22],[0,.46,-.40]],.24,12,u=>1.1-u*.55),'#3b8ee6');tail.mirror('paint',sph(1),'#3b8ee6',{p:[.30,.58,-.46],r:[.3,.35,.35],s:[.40,.07,.22]}) }, tailP:[0,.78,-1.52] },
  ichi:{ col:'#ee3347', rim:'#8ed14b', eye:'#15131c', plate:'いち号',
    body:[[-1.42,.76,.28,.98,2.4],[-.6,.92,.25,1.12,2.6],[.5,.90,.25,1.04,2.6],[1.48,.62,.32,.80,2.3]], cab:[[-1.10,.62,.82,1.42,2.4],[-.45,.74,.82,1.70,2.4],[.2,.72,.82,1.68,2.4],[.80,.58,.82,1.16,2.4]],
    deco(k,tail){ for(let i=0;i<6;i++){const a=i/6*Math.PI*2+.3;k.add('soft',sph(1,12,8),'#5fb53a',{p:[Math.sin(a)*.34,1.685,-.14+Math.cos(a)*.36],r:[Math.cos(a)*.30,0,-Math.sin(a)*.30],s:[.10+.13*Math.abs(Math.sin(a)),.045,.10+.13*Math.abs(Math.cos(a))]})}
      k.add('soft',tube([[0,1.68,-.14],[.02,1.86,-.16],[.10,1.98,-.22]],.05,8),'#7cc94f');
      const sd=[[.84,.88,.55],[.90,.62,.10],[.90,.92,-.30],[.86,.66,-1.18],[.34,1.02,.95],[.0,.98,1.16],[.62,.92,.95],[.88,.46,.45],[.66,1.03,-1.02]];for(const s of sd){k.mirror('soft',sph(1,8,6),'#ffe27a',{p:s,s:[.03,.05,.03]})}
      for(const s of[[-.45,.86],[0,.72],[.45,.86],[-.24,.60],[.24,.60]])k.add('soft',sph(1,8,6),'#ffe27a',{p:[s[0],s[1],-1.385],s:[.032,.05,.03]});
      tail.add('paint',tube([[0,.0,0],[0,.06,-.10]],.02,4),'#ee3347') }, tailP:[0,.4,-1.3] },
  purin:{ col:'#ffdf8c', rim:'#8a4a1f', eye:'#15131c', plate:'ぷりん',
    body:[[-1.42,.88,.26,1.02,3.4],[-.6,.96,.24,1.12,3.4],[.5,.96,.24,1.10,3.4],[1.46,.86,.28,.98,3.2]], bcol:'#ffdc80', cab:[[-1.12,.80,.85,1.50,3.2],[-.5,.84,.85,1.72,3.0],[.25,.82,.85,1.72,3.0],[.86,.76,.85,1.36,3.0]], cabc:(x,y,z)=>{const e=1.55+.055*Math.sin(Math.atan2(x,z+.15)*7)+.03*Math.sin(Math.atan2(x,z+.15)*3+1);return {a:'#ffdc80',b:'#8a4212',f:y-e}},
    deco(k,tail){ 
      k.add('soft',sph(1),'#fffaf0',{p:[0,1.74,-.12],s:[.34,.10,.34]});k.add('soft',sph(1),'#fffaf0',{p:[0,1.84,-.12],s:[.24,.10,.24]});k.add('soft',sph(1),'#fffaf0',{p:[0,1.93,-.12],s:[.13,.09,.13]});
      k.add('paint',sph(.125),'#e3203c',{p:[0,2.05,-.12]});k.add('soft',tube([[0,2.14,-.12],[.04,2.27,-.14],[.13,2.33,-.18]],.016,8),'#6b8f2c');
      tail.add('soft',sph(.01,4,3),'#fff') }, tailP:[0,.4,-1.3] },
  kame:{ col:'#5cc06a', rim:'#ffd21f', eye:'#15131c', plate:'かめ',
    body:[[-1.45,.80,.28,.92,2.5],[-.7,.98,.25,.98,2.7],[.5,.98,.25,.95,2.7],[1.55,.78,.30,.98,2.4]], cab:null,
    deco(k,tail){ const sh=loft([[-1.36,.80,.74,1.28,2.2],[-.6,1.0,.74,1.74,2.2],[.25,.98,.74,1.70,2.2],[.98,.74,.74,1.20,2.2]],80,96,.5);const pc=[[0,1.74,-.18],[.60,1.58,.08],[-.60,1.58,.08],[.60,1.55,-.55],[-.60,1.55,-.55],[0,1.62,-.80],[0,1.6,.45],[.92,1.2,.35],[-.92,1.2,.35],[.98,1.2,-.25],[-.98,1.2,-.25],[.85,1.15,-.9],[-.85,1.15,-.9],[.35,1.2,-1.3],[-.35,1.2,-1.3],[.5,1.2,.9],[-.5,1.2,.9]];
      k.add('paint',sh,(x,y,z)=>{if(y<.98)return {a:'#f1dba0',f:-1};let a=9,b=9;for(const c of pc){const d=Math.hypot(x-c[0],y-c[1],z-c[2]);if(d<a){b=a;a=d}else if(d<b)b=d}return {a:'#f1dba0',b:mixc('#c98544','#97572a',Math.min(1,a/.42)),f:b-a-.05}});
      k.add('paint',tor(1,.055,Math.PI*2,30),'#f1dba0',{p:[0,.96,-.18],r:[Math.PI/2,0,0],s:[1.0,1.20,1]});
      k.add('glass_',sph(1,20,12),'#fff',{p:[0,1.26,.56],r:[.35,0,0],s:[.56,.26,.50]});
      tail.add('soft',cone(.13,.38,12),'#5cc06a',{p:[0,0,-.12],r:[-Math.PI/2-.2,0,0]}) }, tailP:[0,.62,-1.44] },
  panda:{ col:'#f7f5ef', rim:'#5fb53a', eye:'#15131c', plate:'パンダ', fender:'#24222b', patch:'#24222b',
    body:[[-1.48,.84,.28,1.04,2.9],[-.7,.96,.25,1.16,2.9],[.5,.96,.25,1.14,2.9],[1.5,.86,.28,1.02,2.7]], cab:[[-1.12,.70,.85,1.56,2.7],[-.5,.80,.85,1.86,2.7],[.30,.80,.85,1.84,2.7],[.94,.70,.85,1.36,2.7]],
    deco(k,tail){ k.mirror('soft',sph(1),'#24222b',{p:[.60,1.86,-.10],s:[.25,.25,.13]});k.add('soft',sph(1),'#24222b',{p:[0,.72,1.55],s:[.10,.07,.06]});
      for(const x of[-.16,0,.16]){k.add('soft',cyl(.055,.055,1.25,10),'#6fbf45',{p:[x,1.92+Math.abs(x)*.0,-.34],r:[Math.PI/2,0,x*.5]});for(const z of[-.75,-.34,.08])k.add('soft',cyl(.064,.064,.035,10),'#4c9430',{p:[x+x*.5*(z+.34)*-1,1.92,z],r:[Math.PI/2,0,x*.5]})}
      k.add('soft',box(.62,.04,.08),'#d9402f',{p:[0,1.95,-.34]});tail.add('soft',sph(.17),'#24222b',{p:[0,.02,-.06]}) }, tailP:[0,.98,-1.46] },
  kon:{ col:'#f28326', rim:'#ffffff', eye:'#15131c', plate:'こん',
    body:[[-1.48,.80,.28,.96,2.6],[-.7,.93,.25,1.08,2.8],[.5,.92,.25,1.00,2.8],[1.62,.60,.32,.78,2.3]], bcol:two('#f28326','#fff4e4',.52), cab:[[-1.16,.62,.82,1.40,2.6],[-.5,.74,.82,1.66,2.6],[.18,.72,.82,1.64,2.6],[.86,.58,.82,1.10,2.6]],
    deco(k,tail){ k.mirror('paint',cone(.24,.58,4),two('#3a2a28','#f28326',1.98),{p:[.42,1.84,-.18],r:[-.06,.78,-.16]});k.mirror('soft',cone(.14,.36,4),'#fff4e4',{p:[.41,1.78,-.095],r:[0,.78,-.16]});
      k.add('soft',sph(1),'#2a1f22',{p:[0,.66,1.68],s:[.09,.07,.07]});
      tail.add('soft',tube([[0,0,.05],[0,.10,-.30],[0,.42,-.58],[0,.84,-.60],[0,1.14,-.44]],.24,30,u=>.42+1.05*Math.sin(Math.PI*Math.min(1,.12+u*.80))),two('#fff4e4','#f28326',.74));tail.add('soft',sph(.13),'#fff4e4',{p:[0,1.14,-.44]}) }, tailP:[0,.62,-1.44] },
};

const wheelGeo={};
function wheel(rim){
  if(wheelGeo[rim])return wheelGeo[rim];
  const k=new Kit(),pr=[[.0,.15],[.30,.15],[.385,.155],[.425,.11],[.435,0],[.425,-.11],[.385,-.155],[.30,-.15],[0,-.15]].map(p=>new T.Vector2(Math.max(p[0],.001),p[1]));
  k.add('t',new T.LatheGeometry(pr.reverse(),24),'#232129',{r:[0,0,Math.PI/2]});
  for(const s of[1,-1]){k.add('t',cyl(.27,.27,.03,20),'#f4f2ea',{p:[s*.150,0,0],r:[0,0,Math.PI/2]});
    for(let i=0;i<5;i++){const a=i/5*Math.PI*2;k.add('t',box(.035,.20,.10),rim,{p:[s*.165,Math.cos(a)*.13,Math.sin(a)*.13],r:[a,0,0]})}
    k.add('t',sph(1,12,8),rim,{p:[s*.165,0,0],s:[.04,.085,.085]})}
  return wheelGeo[rim]=k.geo('t');
}
function plateTex(txt,col){const c=document.createElement('canvas');c.width=128;c.height=56;const g=c.getContext('2d');g.fillStyle='#fffdf5';g.beginPath();g.roundRect(2,2,124,52,12);g.fill();g.lineWidth=5;g.strokeStyle=col;g.stroke();g.fillStyle='#23202c';g.font='34px "Dela Gothic One","BIZ UDPGothic",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,64,31,108);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
const cache={};
export function carModel(id){
  const S=SHAPE[id],m=mats();let C=cache[id];
  if(!C){
    const k=new Kit(),tail=new Kit();
    k.add('paint',loft(S.body,22,28,.34),S.bcol||S.col);
    if(S.cab){ // 窓は色で塗り分ける（柱が残って見える）
      const cz=S.cab,top=Math.max(...cz.map(q=>q[3])),wl=Math.max(...S.body.map(q=>q[3])),z1=cz[cz.length-1][0],z0=cz[0][0];
      const wAt=z=>{let i=0;while(i<cz.length-2&&z>cz[i+1][0])i++;const t=Math.max(0,Math.min(1,(z-cz[i][0])/(cz[i+1][0]-cz[i][0])));return cz[i][1]+(cz[i+1][1]-cz[i][1])*t};
      const base=S.cabc||S.col;
      const f=(x,y,z)=>{const c=typeof base==='function'?base(x,y,z):{a:base},ax=Math.abs(x),w=wAt(z);
        const zf=z1-.10-(y-wl)*1.0,zb=z0+.10+(y-wl)*.75; // 前と後ろの柱の線
        const side=smin(smin(ax-w*.86,z-(zb+.045)),smin(zf-.065-z,Math.abs(z+.36)-.045));
        const fr=Math.min(w*.79-ax,Math.max(z-(zf-.27),zb+.235-z));
        const win=smin(smin(y-(wl-.02),top-.205-y),Math.max(side,fr));
        return {a:c.a,b:c.b,f:c.f,w:win,h:(y-wl)/(top-.2-wl),g:(fr>side?x*.8:z*.8)+(y-(wl+top-.2)/2)*-.55}};
      k.add('paint',loft(cz,56,72,.36),f)}
    // タイヤまわり
    const fz=[.98,-.94];for(const z of fz){k.mirror('paint',sph(1,20,12),S.fender||S.col2||(typeof S.bcol==='string'?S.bcol:S.col),{p:[.79,.54,z],s:[.25,.49,.57]});}
    // バンパー・ライト・マフラー
    const zf=S.body[S.body.length-1][0],zr=S.body[0][0],wf=S.body[S.body.length-1][1],wr=S.body[0][1];
    k.add('soft',loft([[zr-.05,wr*.92,.24,.42,3],[0,.86,.22,.36,3],[zf+.05,wf*.92,.25,.42,3]],12,16,.2),'#2b2834');
    for(const x of[.26])k.mirror('chrome',cyl(.085,.085,.20,14),'#e8e8ee',{p:[x,.34,zr-.06],r:[Math.PI/2,0,0]}).mirror('soft',cyl(.06,.06,.205,12),'#111',{p:[x,.34,zr-.063],r:[Math.PI/2,0,0]});
    const yr=(S.body[0][2]+S.body[0][3])/2+.13;
    k.mirror('chrome',cyl(.165,.165,.10,20),'#f2f2f6',{p:[wr*.74,yr,zr+.035],r:[Math.PI/2,0,0]});k.mirror('lampr',sph(1,16,10),'#ff2a3c',{p:[wr*.74,yr,zr-.01],s:[.135,.135,.07]});
    // ほっぺ・口
    const ey=S.body[S.body.length-1][3]-.12+(id==='kuji'?-.12:0);
    k.mirror('soft',sph(1,14,8),'#ff9fb0',{p:[wf*.80,ey-.31,zf-.02],r:[0,.5,0],s:[.115,.075,.05]});
    if(!['piyo'].includes(id))k.add('soft',tube([[-.13,ey-.27,zf+.055],[-.065,ey-.325,zf+.075],[0,ey-.285,zf+.08],[.065,ey-.325,zf+.075],[.13,ey-.27,zf+.055]],.019,16),id==='neko'?'#ffffff':'#3a2a33');
    if(S.patch)k.mirror('soft',sph(1,18,12),S.patch,{p:[wf*.60,ey+.0,zf-.10],r:[0,.25,-.5],s:[.31,.36,.17]});
    S.deco(k,tail);
    C=cache[id]={k:{},tail:{},ey,zf,wf,zr,yr,S,plate:plateTex(S.plate,S.rim==='#ffffff'?S.col:S.rim)};
    // 塗り分けのない部品にも「塗り分けなし」の印をつける
    const mark=g=>{const n=g.attributes.position.count;if(!g.attributes.aF){g.setAttribute('aF',new T.BufferAttribute(new Float32Array(n*4).fill(-1),4));g.setAttribute('color2',new T.BufferAttribute(new Float32Array(n*3),3))}return g};
    for(const a of k.mats())C.k[a]=mark(k.geo(a));for(const a of tail.mats())C.tail[a]=mark(tail.geo(a));
    C.eyeW=sph(1,22,16);C.shadow=true;
  }
  const root=new T.Group(),body=new T.Group();root.add(body);
  const mm={paint:m.paint,soft:m.soft,chrome:m.chrome,glass_:m.glass};
  const lampR=m.lamp.clone();lampR.emissive.set('#ff1830');lampR.emissiveIntensity=.35;const lampW=m.lamp.clone();lampW.emissiveIntensity=.25;
  for(const a in C.k){const q=new T.Mesh(C.k[a],mm[a]||(a==='lampr'?lampR:lampW));q.castShadow=a==='paint'||a==='soft';q.receiveShadow=false;body.add(q)}
  const tail=new T.Group();tail.position.set(...S.tailP);for(const a in C.tail){const q=new T.Mesh(C.tail[a],mm[a]||lampW);q.castShadow=true;tail.add(q)}body.add(tail);
  // 目（ハンドルを切った方を見る・まばたき）
  const eyes=[];for(const s of[1,-1]){const e=new T.Group();e.position.set(s*C.wf*.56,C.ey,C.zf-.055);e.rotation.y=s*.16;
    const w=new T.Mesh(C.eyeW,m.eye);w.scale.set(.215,.245,.13);e.add(w);
    const lid=new T.Mesh(C.eyeW,m.paint);
    const p=new T.Group();const pc=S.eye==='#15131c'?null:S.eye;
    if(pc){const i=new T.Mesh(C.eyeW,new T.MeshStandardMaterial({color:pc,roughness:.15}));i.scale.set(.165,.195,.05);i.position.z=.085;p.add(i)}
    const b=new T.Mesh(C.eyeW,m.pupil);b.scale.set(pc?.075:.128,pc?.165:.160,.05);b.position.z=pc?.105:.092;p.add(b);
    const g1=new T.Mesh(C.eyeW,m.glint);g1.scale.set(.044,.052,.02);g1.position.set(-.045,.065,.138);p.add(g1);const g2=new T.Mesh(C.eyeW,m.glint);g2.scale.set(.021,.024,.015);g2.position.set(.045,-.055,.138);p.add(g2);
    e.add(p);body.add(e);eyes.push({e,p})}
  const pl=new T.Mesh(new T.PlaneGeometry(.50,.22),new T.MeshStandardMaterial({map:C.plate,roughness:.5}));pl.position.set(0,C.yr-.20,C.zr-.075);pl.rotation.y=Math.PI;body.add(pl);
  const wheels=[];for(const [x,z] of[[.905,.98],[-.905,.98],[.905,-.94],[-.905,-.94]]){const st=new T.Group();st.position.set(x,.43,z);const w=new T.Mesh(wheel(S.rim),m.tyre);w.castShadow=true;st.add(w);root.add(st);wheels.push({st,w,y:.43})}
  // ターボの炎
  const fl=[];for(const x of[.26,-.26]){const f=new T.Mesh(cone(.13,1,12).rotateX(-Math.PI/2).translate(0,0,-.5),new T.MeshBasicMaterial({color:'#7fd8ff',transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false}));f.position.set(x,.34,C.zr-.12);const i=new T.Mesh(f.geometry,new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}));i.scale.set(.5,.5,.6);f.add(i);f.visible=false;body.add(f);fl.push(f)}
  root.userData={body,tail,eyes,wheels,fl,lampR,id,t:Math.random()*9,bl:2+Math.random()*3,sq:0,sv:0,roll:0,pitch:0,zr:C.zr};
  return root;
}
// 毎コマの動き: かたむき・はずみ・目・しっぽ
export function animCar(o,c,dt,time){
  const U=o.userData;U.t+=dt;
  const roll=c?Math.max(-1,Math.min(1,c.ay/17))*(c.drift?.13:.095):0,pit=c?Math.max(-1,Math.min(1,c.ax/16))*.055:0;
  U.roll+=(roll-U.roll)*Math.min(1,dt*8);U.pitch+=(pit-U.pitch)*Math.min(1,dt*7);
  // ばね
  if(c&&c.land>.05&&!U.ld){U.sv-=c.land*5;U.ld=1}else if(!c||c.land<.05)U.ld=0;if(c&&c.air)U.sv+=dt*3;
  if(c&&c.hit>.3)U.sv-=1.2*dt*20*.1;
  U.sv+=(-U.sq*190-U.sv*9)*dt;U.sq+=U.sv*dt;U.sq=Math.max(-.22,Math.min(.22,U.sq));
  const v=c?c.speed:0,idle=c&&v<2?Math.sin(U.t*48)*.004*(1+c.throttle):0,bump=c&&!c.air?(Math.sin(U.t*31)+Math.sin(U.t*47))*.0035*Math.min(1,v/30)*(c.surf?5:1):0;
  U.body.position.y=U.sq*.8+idle+bump;U.body.scale.set(1-U.sq*.45,1+U.sq*.9,1-U.sq*.45);
  U.body.rotation.set(-U.pitch+0,0,-U.roll);
  const st=c?c.steer:Math.sin(U.t*.8)*.5;
  // 目
  U.bl-=dt;const b=U.bl<.13?Math.max(.08,Math.abs(U.bl/.065-1)):1;if(U.bl<0)U.bl=1.6+Math.random()*3.5;
  for(const e of U.eyes){e.p.position.x+=((st*.058)-e.p.position.x)*Math.min(1,dt*10);e.p.position.y=c&&c.brake>.3?-.02:.004;const sq=c&&(c.turboT>0)?.82:c&&c.hit>0?.35:1;e.e.scale.y=b*sq}
  U.tail.rotation.y=-st*.45+Math.sin(U.t*(3+v*.12))*.13;U.tail.rotation.x=Math.min(.5,v*.004)*-1+Math.sin(U.t*2.3)*.05;
  for(let i=0;i<4;i++){const w=U.wheels[i];if(c)w.w.rotation.x=c.wheel;if(i<2)w.st.rotation.y=(c&&c.drift?-c.beta*.8:0)+st*.38;w.st.position.y=w.y+(c&&c.air?-.10:0)}
  const T_=c&&c.turboT>0?Math.min(1,c.turboT*4):0;for(const f of U.fl){f.visible=T_>0;if(T_)f.scale.set(1+.2*Math.random(),1+.2*Math.random(),(1.2+Math.random()*.7)*T_)}
  U.lampR.emissiveIntensity=c&&c.brake>.15?2.6:.45;
}
