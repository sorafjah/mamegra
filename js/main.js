// ぴよグランプリ 全体の流れ・カメラ・操作・画面
import * as T from 'three';
import { COURSES, Track, clamp, lerp, smooth } from './track.js';
import { CARS, BEANS, wrap, PHY } from './physics.js';
import { Race, POINTS, DIFF } from './race.js';
import { World, THEME } from './world.js';
import { carModel, animCar } from './cars.js';
import { Fx } from './fx.js';
import { audio } from './audio.js';
import { glow } from './world.js';

const $=s=>document.querySelector(s),ui=$('#ui'),hud=$('#hud');
const TOUCH=matchMedia('(pointer:coarse)').matches||'ontouchstart' in window;
// ---------------- 保存 ----------------
const KEY='mamegp1',S=Object.assign({diff:'normal',assist:1,line:1,auto:0,ver:0,laps:3,bgm:.8,se:.9,q:0,cam:0,car:0,course:0,best:{},ghost:{},gp:{},seen:0},(()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return {}}})());
if(S.ver<2){S.ver=2;S.auto=0} // アクセルは「自分で」が基本（前の版で遊んだ人も切りかえる）
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
audio.vol.bgm=S.bgm;audio.vol.se=S.se;
const fmt=t=>{if(t==null||!isFinite(t))return '-:--.--';const m=Math.floor(t/60),s=t-m*60;return `${m}:${s.toFixed(2).padStart(5,'0')}`};
const MED={umi:[53.0,56.5,62],momiji:[59.0,63,70],hoshi:[58.0,62,69]},MN=['金','銀','銅'];
const medal=(id,t)=>{const i=MED[id].findIndex(m=>t<=m);return i<0?'':MN[i]+'メダル'};

// ---------------- 描画のじゅんび ----------------
const renderer=new T.WebGLRenderer({canvas:$('#view'),antialias:true,powerPreference:'high-performance'});
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const cam=new T.PerspectiveCamera(65,1,.12,2600);let W=1,H=1,scale=1,pr=1;
const maxPR=()=>Math.min(devicePixelRatio||1,S.q===2?1:2);
function resize(){W=innerWidth;H=innerHeight;pr=maxPR()*scale;renderer.setPixelRatio(pr);renderer.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix()}
addEventListener('resize',resize);
// 重いときは解像度を少しずつ下げる
let ftA=16,ftT=0;function autoQ(ms){if(ms>200||S.q===1)return;ftA=lerp(ftA,ms,.04);ftT+=ms;if(ftT<2200)return;if(ftA>22&&scale>.55){scale=Math.max(.55,scale*.86);ftT=0;resize();if(scale<.66&&world)world.sun.castShadow=false}else if(ftA<17.4&&scale<1&&ftT>9000){scale=Math.min(1,scale*1.08);ftT=0;resize()}}

// ---------------- 状態 ----------------
let mode='boot',world=null,race=null,models=[],fx=null,time=0,last=0,paused=false,gp=null,sess=null,engs=null,loops=null,ghost=null,rec=null;
const G=window.__G={get mode(){return mode},get race(){return race},get world(){return world},S,audio,cam,renderer,fast:0,noRender:false};
const tracks={};const track=i=>tracks[i]=tracks[i]||new Track(COURSES[i]);

// 描画がとぎれたとき（スマホで別のアプリに行ったあとなど）は景色を作り直す
renderer.domElement.addEventListener('webglcontextrestored',()=>setTimeout(()=>{room=null;if(!world||mode==='boot')return;if(show&&mode==='menu'){fade(()=>title());return}
  const old=world,ci=COURSES.findIndex(c=>c.id===old.id);world=null;loadWorld(ci);fx=world.fx;for(const m of models)world.scene.add(m);if(ghost)world.scene.add(ghost.m);if(lamp)world.scene.add(lamp);world.scene.add(cam);cam.clear();cam.add(fx.lines);if(race?.time>0)world.signal(9)},50));

// ---------------- 操作 ----------------
const inp={steer:0,throttle:1,brake:0,turbo:false,key:{},pad:0,tb:false,br:false,acc:false,tch:false};
addEventListener('keydown',e=>{if(e.repeat)return;inp.key[e.code]=1;audio.init();
  if(mode==='race'&&(e.code==='Escape'||e.code==='KeyP')){paused?resume():pause()}
  if(/Arrow|Space/.test(e.code)&&(mode==='race'))e.preventDefault()});
addEventListener('keyup',e=>{inp.key[e.code]=0});
{const pad=$('#pad'),knob=$('#knob');let id=null,ox=0,oy=0;const R=()=>clamp(Math.min(W,H)*.15,46,80);
  // 画面の左がわなら、どこをさわってもハンドルになる
  const down=e=>{if(mode!=='race'||paused||id!==null)return;if(e.target.closest('button,#ui>*'))return;if(e.clientX>W*.52)return;id=e.pointerId;ox=e.clientX;inp.pad=0;inp.tch=true;pad.classList.add('on')};
  const move=e=>{if(e.pointerId!==id)return;const r=R();let d=e.clientX-ox;if(Math.abs(d)>r*1.15){ox=e.clientX-Math.sign(d)*r*1.15;d=Math.sign(d)*r*1.15}const v=clamp(d/r,-1,1);inp.pad=Math.sign(v)*Math.pow(Math.abs(v),1.25);knob.style.transform=`translateX(${v*pad.clientWidth*.32}px)`};
  const up=e=>{if(e.pointerId!==id)return;id=null;inp.pad=0;knob.style.transform='';pad.classList.remove('on')};
  addEventListener('pointerdown',down);addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',up);
  // ボタンは親指をすべらせて押しかえられる。2つの間に置くと両方押せる
  const B=[[$('#bTrb'),'tb'],[$('#bBrk'),'br'],[$('#bAcc'),'acc']],P=new Map();
  const show_=()=>{for(const [el,k] of B){inp[k]=[...P.values()].some(l=>l.includes(k));el.classList.toggle('on',inp[k])}};
  const hit=e=>{let near=null,nd=1e9;const l=[];for(const [el,k] of B){if(el.hidden)continue;const r=el.getBoundingClientRect(),d=Math.hypot(e.clientX-r.x-r.width/2,e.clientY-r.y-r.height/2)/(r.width/2);if(d<1.13)l.push(k);if(d<nd){nd=d;near=k}}return l.length?l:[near]};
  $('#btns').addEventListener('pointerdown',e=>{e.preventDefault();P.set(e.pointerId,hit(e));show_()});
  addEventListener('pointermove',e=>{if(P.has(e.pointerId)){P.set(e.pointerId,hit(e));show_()}});
  for(const n of['pointerup','pointercancel'])addEventListener(n,e=>{if(P.delete(e.pointerId))show_()});
  inp.release=()=>{P.clear();show_()};
  for(const n of['touchstart','touchmove'])document.addEventListener(n,e=>{if(mode==='race'&&!e.target.closest('.sheet')&&e.cancelable&&!e.target.closest('button'))e.preventDefault()},{passive:false});
  addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('gesturestart',e=>e.preventDefault());document.addEventListener('dblclick',e=>e.preventDefault())}
addEventListener('pointerup',()=>audio.init(),true);addEventListener('touchend',()=>audio.init(),true);
let gpT=0;
function readInput(){const k=inp.key;let s=inp.pad,th=S.auto?1:(inp.acc?1:0),br=inp.br?1:0,tb=inp.tb;
  if(k.ArrowLeft||k.KeyA)s=-1;if(k.ArrowRight||k.KeyD)s=(k.ArrowLeft||k.KeyA)?0:1;if(k.ArrowUp||k.KeyW)th=1;if(k.ArrowDown||k.KeyS||k.Space)br=1;if(k.ShiftLeft||k.ShiftRight||k.Enter||k.KeyX)tb=true;
  const g=navigator.getGamepads?[...navigator.getGamepads()].find(p=>p&&p.connected&&p.mapping==='standard'):null;
  if(g){const a=g.axes[0]||0;if(Math.abs(a)>.12)s=clamp(a*1.1,-1,1);if(g.buttons[14]?.pressed)s=-1;if(g.buttons[15]?.pressed)s=1;if(g.buttons[7]?.value>.1)th=1;if(g.buttons[6]?.value>.2||g.buttons[1]?.pressed)br=1;if(g.buttons[0]?.pressed||g.buttons[2]?.pressed||g.buttons[5]?.pressed)tb=true;if(g.buttons[9]?.pressed&&time-gpT>.5&&mode==='race'){gpT=time;paused?resume():pause()}}
  if(br&&!(inp.br&&Math.abs(s)>.3))th=S.auto&&br?0:th; // まっすぐのブレーキ中はアクセルを切る
  if(race?.p?.drift||(tb&&!br))th=1;
  inp.steer=-s;inp.throttle=th;inp.brake=br;inp.turbo=tb;return inp}
if(G)G.inp=inp;

// ---------------- レースを作る ----------------
function clearRace(){stopSound();if(world){for(const m of models)world.scene.remove(m);if(ghost)world.scene.remove(ghost.m)}models=[];ghost=null;race=null;lamp&&lamp.parent?.remove(lamp);lamp=null;cam.parent?.remove(cam)}
let lamp=null;
function loadWorld(ci){const id=COURSES[ci].id;if(world&&world.id===id)return;if(world){world.dispose();world=null}world=new World(track(ci),renderer,{shadow:S.q===2||scale<.7?512:TOUCH?1024:2048});renderer.toneMappingExposure=THEME[id].exp;world.fx=new Fx(world.scene);world.sun.castShadow=S.q!==2&&scale>.62}
function setupRace(o){ // o:{course,laps,player,tt,attract,grid,rank}
  clearRace();loadWorld(o.course);fx=world.fx;
  const roster=o.tt?[CARS[o.player]]:CARS;const seed=Math.random()*99;
  const n=roster.length,sh=[...Array(n).keys()].sort((a,b)=>Math.sin(a*12.9+seed)-Math.sin(b*12.9+seed));
  let grid=o.grid;if(!grid&&!o.tt){const q=sh.filter(i=>i!==o.player);grid=[];q.forEach((i,k)=>grid[i]=k);if(o.player>=0)grid[o.player]=n-1}
  let rank=o.rank||sh.map((_,i)=>sh.indexOf(i));
  race=new Race({course:COURSES[o.course],track:track(o.course),laps:o.laps,diff:o.attract?'normal':S.diff,roster,player:o.tt?0:o.player,tt:o.tt,assist:o.attract?undefined:S.assist,grid,rank,seed});
  models=race.cars.map(c=>{const m=carModel(c.spec.id);m.traverse(q=>q.userData.car=true);world.scene.add(m);return m});
  world.scene.add(cam);cam.add(fx.lines);
  if(world.th.night){lamp=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:glow(),color:'#ffe9c0',transparent:true,opacity:.42,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-7,polygonOffsetUnits:-7}));lamp.scale.set(9,1,19);world.scene.add(lamp)}
  if(o.tt){rec=[];const id=COURSES[o.course].id,g=S.ghost[id];if(g){const m=carModel(g.car);m.traverse(q=>{q.userData.car=true;if(q.material){q.material=q.material.clone();q.material.transparent=true;q.material.opacity=.32;q.material.depthWrite=false;q.castShadow=false}});m.visible=false;world.scene.add(m);ghost={m,d:g.d,t:g.t}}}
  camS.init=true;fx.step(5,500,0);
}
// ---------------- 音 ----------------
function startSound(){stopSound();if(!audio.ctx)return;engs={p:race.p?audio.engine(race.p.spec.eng,true):null,r:[]};loops={};for(const k of['squeal','gravel','curb','wind','scrape','crowd'])loops[k]=audio.loop(k)}
function stopSound(){if(engs){engs.p?.stop();engs.r.forEach(e=>e.e.stop())}if(loops)for(const k in loops)loops[k]?.stop();engs=loops=null;audio.tunnel(0);audio.muffle(20000)}
let scr=0;
function sound(dt){if(!engs||!loops?.wind)return;const p=race.p,v=p.speed;
  engs.p?.set(p.rpm,clamp(p.throttle*(p.shiftT>0?.1:1)*(p.air?.4:1),0,1),(.24+.20*p.rpm)*(p.turboT>0?1.15:1));
  // 近い3台
  const near=race.cars.filter(c=>c!==p).map(c=>[c,Math.hypot(c.x-cam.position.x,c.z-cam.position.z)]).filter(a=>a[1]<75).sort((a,b)=>a[1]-b[1]).slice(0,3);
  for(const e of engs.r)if(!near.some(a=>a[0]===e.c)){e.e.stop();e.dead=1}engs.r=engs.r.filter(e=>!e.dead);
  const rx=Math.cos(camS.yaw),rz=-Math.sin(camS.yaw);
  for(const [c,d] of near){let e=engs.r.find(q=>q.c===c);if(!e){const E=audio.engine(c.spec.eng,false);if(!E)continue;engs.r.push(e={c,e:E})}const dx=c.x-cam.position.x,dz=c.z-cam.position.z,vr=((p.vx-c.vx)*dx+(p.vz-c.vz)*dz)/(d||1);e.e.set(c.rpm,1,.55/(1+d*d*.016),-(dx*rx+dz*rz)/(d||1)*.8,1+clamp(vr/340*1.4,-.2,.2))}
  const sl=p.air?0:clamp((p.slip-.18)*1.3,0,1)*clamp(v/14,0,1),g=p.surf===2&&!p.air;
  loops.squeal.set(g?0:sl*(p.drift?.62:.40),.86+v*.004+Math.abs(p.beta)*.18);loops.gravel.set(g?clamp(v/30,0,1)*.8:0,.7+v*.012);loops.curb.set(p.surf===1&&!p.air?clamp(v/25,0,1)*.75:0,.6+v*.014);loops.wind.set(clamp((v-18)/45,0,1)**1.6*.62,.8+v*.007);
  scr=Math.max(0,scr-dt);loops.scrape.set(scr>0?.5:0);
  const L=track_().len,s=p.q.s,ds=Math.min(s,L-s);loops.crowd.set(clamp(1-ds/130,0,1)*.55+(p.done?.25:0));
  const tun=world.inR(track_().def.tunnel,p.q.near);audio.tunnel(tun?.55:world.th.night?.10:.03);if(tun!==sound.t){sound.t=tun;audio.muffle(tun?2600:20000,.15)}
}
const track_=()=>race.track;

// ---------------- カメラ ----------------
const camS={init:true,x:0,y:0,z:0,yaw:0,fov:65,shake:0,roll:0};const _v=new T.Vector3();
function chase(c,dt){const night=0,port=W<H;let ty=c.speed>3?Math.atan2(c.vx,c.vz):c.yaw;const back=wrap(ty-c.yaw);if(Math.abs(back)>1.6)ty=c.yaw;ty=c.yaw+wrap(ty-c.yaw)*(c.drift?.62:.5);
  // 少し先のカーブへ向く
  const t=c.track,la=t.at(c.q.s+14+c.speed*.35,0,chase.o=chase.o||{});ty+=clamp(wrap(la.yaw-ty),-.5,.5)*.22;
  if(camS.init){camS.yaw=ty;camS.y=c.y;camS.init=false;camS.fov=62}
  camS.yaw+=wrap(ty-camS.yaw)*(1-Math.exp(-dt*(c.drift?5.2:7.5)));
  const tb=c.turboT>0?1:0,near=S.cam===1,hood=S.cam===2;const D=hood?-.3:(near?4.9:6.9)+tb*.7+clamp(c.ax*-.03,-.35,.35),hh=hood?1.75:near?2.2:3.05;
  camS.y=lerp(camS.y,c.y,1-Math.exp(-dt*(c.air?6:16)));camS.shake=Math.max(0,camS.shake-dt*2.4);
  const sh=camS.shake**2*.38+(c.surf===2&&!c.air?.02*Math.min(1,c.speed/20):0)+(c.surf===1?.012:0)+tb*.012,rx=()=>(Math.random()-.5)*2*sh;
  const sx=Math.sin(camS.yaw),cz=Math.cos(camS.yaw);cam.position.set(c.x-sx*D+rx(),camS.y+hh+rx(),c.z-cz*D+rx());
  const la2=hood?14:7.5;cam.up.set(0,1,0);cam.lookAt(c.x+sx*la2,camS.y+(hood?1.35:1.05)+c.q.slope*(sx*c.q.tx+cz*c.q.tz)*la2*.6,c.z+cz*la2);
  camS.roll=lerp(camS.roll,clamp(-c.ay/17,-1,1)*.035,dt*4);cam.rotateZ(-camS.roll);
  const f=(hood?70:62)+clamp(c.speed/62,0,1.15)*13+tb*9;camS.fov=lerp(camS.fov,f,1-Math.exp(-dt*5));setFov(port?camS.fov+14:camS.fov)}
function setFov(f){if(Math.abs(cam.fov-f)>.02){cam.fov=f;cam.updateProjectionMatrix()}}
// テレビ中継のようなカメラ（タイトル・ゴール後）
const tv={k:-1,t:0,m:0};
function tvCam(c,dt,list){tv.t-=dt;const t=c.track;if(tv.t<=0||tv.c!==c){tv.t=6.5;tv.c=c;tv.m=(tv.m+1)%4;const s=c.q.s+c.speed*1.9+12,sd=Math.random()<.5?1:-1,p=t.at(s,sd*(t.wall-1.4));tv.p=[p.x,p.y+(tv.m===1?5.5:1.5),p.z];tv.a=Math.random()*6.28}
  if(tv.m===0||tv.m===1){cam.position.set(...tv.p);const d=Math.hypot(c.x-tv.p[0],c.z-tv.p[2]);if(d>90)tv.t=Math.min(tv.t,.2);cam.up.set(0,1,0);cam.lookAt(c.x,c.y+.9,c.z);setFov(clamp(1500/Math.max(14,d+6),18,62))}
  else if(tv.m===2){const y=c.yaw+Math.PI+.42;cam.position.set(c.x-Math.sin(y)*4.6,c.y+1.35,c.z-Math.cos(y)*4.6);cam.up.set(0,1,0);cam.lookAt(c.x,c.y+.95,c.z);setFov(52)}
  else{const y=tv.a+time*.35;cam.position.set(c.x+Math.sin(y)*7,c.y+3.2,c.z+Math.cos(y)*7);cam.up.set(0,1,0);cam.lookAt(c.x,c.y+.7,c.z);setFov(54)}}

// ---------------- 毎コマ ----------------
const sk=new Map();
function effects(dt){const p=race.p;for(let i=0;i<race.cars.length;i++){const c=race.cars[i],me=c===p,d=me?0:Math.hypot(c.x-cam.position.x,c.z-cam.position.z);if(d>70)continue;
    const sx=Math.sin(c.yaw),cz=Math.cos(c.yaw),rx=c.x-sx*1.0,rz=c.z-cz*1.0,lx=cz*.85,lz=-sx*.85,slip=!c.air&&c.slip>.42&&c.speed>8;
    // タイヤあと
    if(slip&&c.surf!==2){const o=sk.get(c);const a=clamp(c.slip*.5,.12,.5);if(o){const dd=Math.hypot(rx-o[0],rz-o[2]);if(dd>.7){if(dd<4)for(const s of[1,-1])fx.skid(0,o[0]+o[3]*s,o[1]+.035,o[2]+o[4]*s,rx+lx*s,c.y+.035,rz+lz*s,.13,a);sk.set(c,[rx,c.y,rz,lx,lz])}}else sk.set(c,[rx,c.y,rz,lx,lz])}else sk.delete(c);
    if(slip&&Math.random()<dt*(c.drift?46:16)*(me?1:.5))for(const s of[1,-1])fx.smoke(rx+lx*s,c.y,rz+lz*s,c.vx,c.vz,c.surf===2?world.th.verge:'#f4f4fa',c.drift?.34:.2);
    if(c.surf===2&&c.speed>5&&Math.random()<dt*34)fx.smoke(rx+lx*(Math.random()<.5?1:-1),c.y,rz,c.vx,c.vz,world.id==='momiji'?'#c9824a':world.id==='umi'?'#d9c88a':'#8f93c8',.42);
    if(c.turboT>0&&Math.random()<dt*50)fx.add(rx-sx*.9,c.y+.4,rz-cz*.9,c.vx*.5,.5,c.vz*.5,.35,.9,.2,Math.random()<.5?'#7fd8ff':'#ffd98a',.8);
    if(me&&c.drift&&c.dT>.25&&Math.random()<dt*30)fx.sparks(rx+lx*c.drift*-1,c.y-.3,rz+lz*c.drift*-1,c.vx,c.vz,1,c.meter>.6?'#a8f26b':'#ffd98a');
    // 出来ごと
    for(const e of c.ev){const [k,a,b]=e,vol=me?1:.35/(1+d*.06),pan=0;
      if(k==='wall'){fx.sparks(c.x+c.q.tz*b,c.y,c.z-c.q.tx*b,c.vx,c.vz,8+a*14);audio.play('wall',{vol:(.35+a*.6)*vol,rate:.9+Math.random()*.25});if(me){camS.shake=Math.max(camS.shake,.45+a*.55);buzz(40)}}
      else if(k==='scrape'){if(me){scr=.12;if(Math.random()<.4)fx.sparks(c.x+c.q.tz*Math.sign(c.q.d),c.y,c.z-c.q.tx*Math.sign(c.q.d),c.vx,c.vz,1)}}
      else if(k==='land'){audio.play('land',{vol:(.3+a*.6)*vol});if(me){camS.shake=Math.max(camS.shake,a*.5);if(b>.45)say('ナイスジャンプ！')}for(let j=0;j<5;j++)fx.smoke(c.x,c.y,c.z,c.vx,c.vz,'#e8e4dc',.3)}
      else if(k==='turbo'){audio.play('turbo',{vol:.85*vol});if(me){camS.shake=Math.max(camS.shake,.4);buzz(25)}}
      else if(me){if(k==='up'){audio.play('shift',{vol:.34});if(c.throttle>.5&&Math.random()<.8)audio.play('pop',{vol:.22,rate:.9+Math.random()*.3,at:.05})}
        else if(k==='down')audio.play('pop',{vol:.16,rate:1.2+Math.random()*.4});
        else if(k==='bean'){audio.play('bean',{vol:.6});beanNew=c.beans-1}
        else if(k==='exit'&&a>1.6)say(a>3?'すごいドリフト！':'ナイスドリフト！')}}
    c.ev.length=0}
  if(p&&!p.done){if(p.draft>.45&&p.speed>30&&!effects.d){effects.d=1;sub('スリップストリーム！',1.1)}else if(p.draft<.1)effects.d=0}
  if(world.leaves&&Math.random()<dt*26){const a=Math.random()*6.28,r=6+Math.random()*24,s=Math.sin(camS.yaw),z=Math.cos(camS.yaw);fx.add(cam.position.x+s*18+Math.cos(a)*r,cam.position.y+6+Math.random()*4,cam.position.z+z*18+Math.sin(a)*r,(Math.random()-.5)*5,-1.6,(Math.random()-.5)*5,3.4,.34,.34,['#e8432e','#f7a823','#f0712a'][Math.random()*3|0],.95,.2,.1)}}
const buzz=n=>{try{navigator.vibrate&&navigator.vibrate(n)}catch(e){}};

let beanNew=-1,lastCount=9,hudC={};
function raceEvents(){const p=race.p;for(const e of race.ev){const [k,a,b,c]=e;if(mode!=='race')continue;
    if(k==='go'){world.signal(9);audio.play('go',{vol:.8});msg('GO!',1);sess.t0=1}
    else if(k==='rocket'){audio.play('turbo',{vol:.95});sub('ロケットスタート！',1.6);camS.shake=.6}
    else if(k==='bump'&&(a===p||b===p)){audio.play('bump',{vol:clamp(.25+c*.06,0,.85),rate:.9+Math.random()*.3});camS.shake=Math.max(camS.shake,clamp(c*.05,.1,.5));fx.sparks((a.x+b.x)/2,a.y,(a.z+b.z)/2,p.vx,p.vz,4,'#ffffff')}
    else if(k==='reset'&&a===p){audio.play('reset',{vol:.5});sub('コースにもどったよ',1.2);camS.init=true}
    else if(k==='lap'&&a===p){const left=race.laps-p.lap;if(sess.tt)ttLap(b);else if(left===1){msg('ファイナルラップ！');audio.play('final',{vol:.75});audio.speed(1.05946);audio.duck(.45,.05);setTimeout(()=>audio.duck(1,.5),900)}else{audio.play('lap',{vol:.55});sub(fmt(b),1.8)}}
    else if(k==='finish'&&a===p){if(sess.tt)ttLap(b??p.laps[p.laps.length-1]);finish()}
    else if(k==='finish'&&p.done)sess.late=1}
  race.ev.length=0}
function ttLap(t){const id=COURSES[sess.course].id,L=p_().laps,lt=L[L.length-1];audio.play('lap',{vol:.6});const old=S.best[id];
  if(!old||lt<old.t){S.best[id]={t:lt,car:race.p.spec.id};if(rec&&rec.length>20)S.ghost[id]={car:race.p.spec.id,t:lt,d:rec.map(r=>[+r[0].toFixed(2),+r[1].toFixed(2),+r[2].toFixed(2),+r[3].toFixed(3)])};save();sub(`${fmt(lt)}　ベストラップ！${medal(id,lt)?' '+medal(id,lt):''}`,2.6);sess.newBest=1;
    const g=S.ghost[id];if(ghost){ghost.d=g.d;ghost.t=g.t}}
  else sub(`${fmt(lt)}（ベスト +${(lt-old.t).toFixed(2)}）`,2.4);rec=[]}
const p_=()=>race.p;
function finish(){sess.fin=time;sess.pos=race.p.pos;const win=race.p.pos<=3||sess.tt;msg(sess.tt?'フィニッシュ！':race.p.pos===1?'1位でゴール！':'ゴール！');audio.stopMusic(.35);audio.music(win?'win':'lose',{oneShot:true,delay:.25});audio.play('cheer',{vol:.8});
  hud.classList.add('fin');['#pad','#btns','#meter','#pause'].forEach(s=>$(s).hidden=true);
  for(let i=0;i<4;i++)setTimeout(()=>{if(race?.p&&sess?.fin){const c=race.p;fx.confetti(c.x+c.vx*.8,c.y+5,c.z+c.vz*.8,46);audio.play('fire',{vol:.5,rate:.9+Math.random()*.3})}},350+i*650);
  setTimeout(()=>{if(mode==='race'&&sess?.fin)results()},sess.tt?3600:4600)}

// ---------------- 画面の数字 ----------------
let msgT=0,subT=0;
function msg(t,go){const m=$('#msg');m.className='';m.textContent=t;void m.offsetWidth;m.className='go'+(t.length<=3?' big':'')}
function sub(t,s=1.5){const m=$('#sub');m.textContent=t;m.classList.add('on');subT=s}
let sayT=0;function say(t){if(time-sayT<1.2)return;sayT=time;sub(t,1.2)}
const tach=$('#tach').getContext('2d'),mapC=$('#map').getContext('2d');let mapBg=null,mapF=null;
function makeMap(cv,t,o={}){const g=cv.getContext('2d'),w=cv.width,h=cv.height;let a=1e9,b=-1e9,c=1e9,d=-1e9;for(let i=0;i<t.n;i++){a=Math.min(a,-t.x[i]);b=Math.max(b,-t.x[i]);c=Math.min(c,-t.z[i]);d=Math.max(d,-t.z[i])}const k=Math.min(w/(b-a),h/(d-c))*(o.pad||.84),X=x=>(-x-(a+b)/2)*k+w/2,Y=z=>(-z-(c+d)/2)*k+h/2;
  const path=()=>{g.beginPath();for(let i=0;i<=t.n;i+=2){const j=i%t.n;g.lineTo(X(t.x[j]),Y(t.z[j]))}g.closePath()};g.lineJoin='round';for(const [lw,c2] of o.st||[[16,'#17141f'],[9,'#fffaf0']]){g.lineWidth=lw;g.strokeStyle=c2;path();g.stroke()}
  g.save();g.translate(X(t.x[0]),Y(t.z[0]));g.rotate(-Math.atan2(t.tx[0],t.tz[0]));const q=o.fl||1;g.fillStyle='#f0323c';g.fillRect(-10*q,-2.5*q,20*q,5*q);g.restore();return{X,Y}}
function hudStart(){hud.hidden=false;hudC={};['#pad','#btns','#meter','#pause'].forEach(s=>$(s).hidden=false);$('#pad').hidden=!TOUCH;$('#btns').hidden=!TOUCH;$('#bAcc').hidden=!!S.auto;$('#btns').classList.toggle('acc',!S.auto);$('#pos').hidden=sess.tt;mapBg=document.createElement('canvas');mapBg.width=mapBg.height=240;mapF=makeMap(mapBg,race.track);$('#msg').className='';$('#sub').classList.remove('on')}
const set=(k,el,v)=>{if(hudC[k]!==v){hudC[k]=v;el.textContent=v;return true}};
const elT=$('#time'),beans=[...document.querySelectorAll('#beans i')];
function hudTick(dt){const p=race.p;if(!p)return;subT-=dt;if(subT<=0&&subT>-9){$('#sub').classList.remove('on');subT=-10}
  if(!sess.tt){const o=hudC.pos;if(set('pos',$('#posN'),String(p.pos))){const e=$('#pos');$('#posN').className=p.pos===1?'p1':'';if(o&&race.time>1&&!p.done){e.classList.remove('up','dn');void e.offsetWidth;const up=p.pos<+o;e.classList.add(up?'up':'dn');audio.play(up?'up':'down',{vol:.4})}}set('n',$('#posT'),'/'+race.cars.length)}
  set('lap',$('#lapN'),String(Math.min(race.laps,p.lap+1)));set('lt',$('#lapT'),'/'+race.laps);
  const t=p.done?p.total:Math.max(0,sess.tt?race.time-p.lapT0:race.time),ts=fmt(t);if(hudC.t!==ts){hudC.t=ts;if(!elT.c||elT.c.length!==ts.length){elT.innerHTML='';elT.c=[...ts].map(c=>{const s=document.createElement('span');if(':.'.includes(c))s.className='c';elT.append(s);return s})}[...ts].forEach((c,i)=>{if(elT.c[i].textContent!==c)elT.c[i].textContent=c})}
  if((hudC.gt=(hudC.gt||0)-dt)<=0){hudC.gt=.25;let s='';if(sess.tt){const b=S.best[COURSES[sess.course].id];s=b?'ベスト '+fmt(b.t):''}else if(race.time>2&&!p.done){const a=race.order[p.pos-2],b=race.order[p.pos];const g=(x)=>(Math.abs(x.prog-p.prog)/Math.max(12,p.speed)).toFixed(1);s=a?`前 ${a.spec.name} ${g(a)}秒`:b?`うしろ ${b.spec.name} ${g(b)}秒`:''}set('gap',$('#gap'),s)}
  if(!S.auto&&!p.done&&race.time>1.2&&p.speed<3&&!inp.throttle&&subT<0)sub(TOUCH?'緑のアクセルを押してね':'↑キーを押すと走るよ',1.5);
  set('k',$('#kmh'),String(Math.round(p.speed*3.6)));
  // タコメーター
  {const g=tach,w=360,h=200,cx=180,cy=182,R=150;g.clearRect(0,0,w,h);g.lineCap='butt';const A=u=>Math.PI*(1+u);g.lineWidth=24;g.strokeStyle='rgba(23,20,31,.55)';g.beginPath();g.arc(cx,cy,R,A(.02),A(.98));g.stroke();const u=clamp(p.rpm,0,1.08)/1.08;g.lineWidth=16;const n=26;for(let i=0;i<n;i++){const q=(i+.5)/n;if(q>u)break;g.strokeStyle=q>.86?'#ff3b45':q>.68?'#ff9a2b':'#ffd21f';g.beginPath();g.arc(cx,cy,R,A(.03+.94*i/n),A(.03+.94*(i+.72)/n));g.stroke()}g.font='34px "Dela Gothic One",sans-serif';g.textAlign='center';g.lineWidth=8;g.strokeStyle='#17141f';g.fillStyle='#fff';g.lineJoin='round';const gt=p.speed<.5?'N':String(p.gear);g.strokeText(gt,cx,88);g.fillText(gt,cx,88)}
  for(let i=0;i<3;i++){const f=i<p.beans?1:i===p.beans?p.meter:0,k='b'+i,v=f>=1?1:Math.round(f*20)/20;if(hudC[k]!==v){hudC[k]=v;beans[i].style.setProperty('--f',v);beans[i].classList.toggle('full',v>=1);if(v>=1&&beanNew===i){beans[i].classList.remove('new');void beans[i].offsetWidth;beans[i].classList.add('new');beanNew=-1}}}
  const st=p.turboT>0?'fire':p.beans?'':'none';if(hudC.st!==st){hudC.st=st;const b=$('#bTrb');b.classList.remove('fire','none');st&&b.classList.add(st)}
  // 地図
  mapC.clearRect(0,0,240,240);mapC.drawImage(mapBg,0,0);const dot=(c,r,me)=>{mapC.beginPath();mapC.arc(mapF.X(c.x),mapF.Y(c.z),r,0,7);mapC.fillStyle=c.spec.color;mapC.fill();mapC.lineWidth=me?5:3;mapC.strokeStyle=me?'#f0323c':'#17141f';mapC.stroke()};for(const c of race.cars)if(c!==p)dot(c,8);dot(p,12,true)}

// ---------------- ループ ----------------
let show=null,over=0;
function frame(now){requestAnimationFrame(frame);const ms=now-last;last=now;if(document.hidden)return;if(!paused)autoQ(ms);step(Math.min(.05,ms/1000))}
function step(dt){time+=dt;if(mode==='boot')return;
  if(show){show.tick(dt);if(!G.noRender)renderer.render(show.scene,cam);return}
  if(!race)return;
  if(!paused){
    const reps=1+(G.fast|0);for(let r=0;r<reps;r++){
      const pin=race.p?readInput():null;
      if(mode==='race'&&race.time<0){if(sess.hold){race.time=-4.2;sess.hold-=dt;if(sess.hold<=0){sess.hold=0;introEnd()}}
        const n=Math.ceil(-race.time);if(!sess.hold&&n!==lastCount&&n<=3&&n>0){lastCount=n;msg(String(n));world.signal(4-n);audio.play('count',{vol:.6})}
        if(pin.turbo&&!sess.tbh){race.startPress=race.time;sess.tbh=1}else if(!pin.turbo)sess.tbh=0;race.p._tb=pin.turbo}
      const N=Math.max(1,Math.ceil(dt*120-.01)),h=dt/N;for(let i=0;i<N;i++){race.step(h,pin)}
      if(rec&&race.time>0&&sess?.tt&&!race.p.done){const lt=race.time-race.p.lapT0;while(rec.length*.1<=lt)rec.push([race.p.x,race.p.y,race.p.z,race.p.yaw])}
      raceEvents()}
    race.cars.forEach((c,i)=>{const m=models[i];m.position.set(c.x,c.y,c.z);const a=c.air?0:1,q=c.q,sx=Math.sin(c.yaw),cz=Math.cos(c.yaw),pt=-Math.atan(q.slope*(sx*q.tx+cz*q.tz)-q.bank*(sx*q.tz-cz*q.tx)),rl=-Math.atan(q.slope*(cz*q.tx-sx*q.tz)-q.bank*(cz*q.tz+sx*q.tx));const U=m.userData;U.gp=lerp(U.gp??pt,c.air?clamp(-c.vy*.03,-.3,.3):pt,Math.min(1,dt*12));U.gr=lerp(U.gr??rl,a?rl:0,Math.min(1,dt*12));m.rotation.set(U.gp,c.yaw,-U.gr,'YXZ');animCar(m,c,dt,time)});
    if(ghost&&race.time>0&&!race.p.done){const f=(race.time-race.p.lapT0)*10,i=Math.floor(f),d=ghost.d;ghost.m.visible=i<d.length-1;if(ghost.m.visible){const a=d[i],b=d[i+1],t=f-i;ghost.m.position.set(lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t));ghost.m.rotation.y=a[3]+wrap(b[3]-a[3])*t;const p=race.p,near=Math.hypot(p.x-ghost.m.position.x,p.z-ghost.m.position.z);if(near<2.2)ghost.m.visible=false}}
    // カメラ
    const p=race.p;let focus=p;
    if(mode==='title'){if(!step.tc||(step.tt-=dt)<0){step.tt=13;step.tc=race.order[Math.random()*4|0]}focus=step.tc;if(!race.cars.includes(focus))focus=step.tc=race.order[0];tvCam(focus,dt)}
    else if(mode==='race'&&sess.hold){introCam(dt)}
    else if(p.done&&time-sess.fin>1.1)tvCam(p,dt);
    else chase(p,dt);
    effects(dt);
    fx.step(dt,H*pr/(2*Math.tan(cam.fov*.00873))*1.0,mode==='race'&&!p.done&&S.cam>=0?clamp((p.speed-46)/22,0,.55)+(p.turboT>0?.65:0):0);
    if(lamp){const q=p||focus;lamp.visible=!!p;if(p){const sx=Math.sin(p.yaw),cz=Math.cos(p.yaw);lamp.position.set(p.x+sx*9.5,p.y+.12+p.q.slope*9.5,p.z+cz*9.5);lamp.rotation.set(-Math.atan(p.q.slope),p.yaw,0,'YXZ')}}
    world.updateGuide(p||focus,mode==='race'&&!!S.line&&!p.done&&!sess.hold);
    world.tick(time,dt,focus);if(mode==='race'&&!sess.hold){hudTick(dt);sound(dt)}
  }
  if(!G.noRender)renderer.render(world.scene,cam)}
G.step=step;
document.addEventListener('visibilitychange',()=>{if(document.hidden){audio.suspend();if(mode==='race'&&!paused&&!race?.p?.done)pause()}else if(!paused)audio.resume()});

// ---------------- 画面づくり ----------------
const h=(html)=>{const d=document.createElement('div');d.innerHTML=html.trim();return d.firstChild};
const tap=(el,f,s='ok')=>el.addEventListener('click',e=>{e.stopPropagation();audio.init();audio.play(s,{vol:.5});f(e)});
const fade=f=>new Promise(r=>{const e=$('#fade');e.classList.add('on');setTimeout(async()=>{await f();requestAnimationFrame(()=>requestAnimationFrame(()=>{e.classList.remove('on');r()}))},300)});
const LOGO=`<svg class="logo" viewBox="0 0 780 200" role="img" aria-label="ぴよグランプリ"><g transform="skewX(-9) translate(26 0)" font-family="'Dela Gothic One','BIZ UDPGothic',sans-serif" text-anchor="middle" stroke-linejoin="round"><g font-size="104"><text x="385" y="138" stroke="#fff" stroke-width="40" fill="#fff" textLength="660" lengthAdjust="spacingAndGlyphs">ぴよグランプリ</text><text x="385" y="138" stroke="#17141f" stroke-width="22" fill="#17141f" textLength="660" lengthAdjust="spacingAndGlyphs">ぴよグランプリ</text><text x="385" y="138" fill="#f0323c" textLength="660" lengthAdjust="spacingAndGlyphs"><tspan fill="#ffd21f">ぴよ</tspan><tspan>グランプリ</tspan></text></g></g></svg>`;
async function title(first){mode='title';paused=false;sess=null;gp=null;stopSound();hud.hidden=true;hud.classList.remove('fin');show=null;
  const c=Math.random()*3|0;setupRace({course:first?0:world?COURSES.findIndex(q=>q.id===world.id):c,laps:99,player:-1,attract:true});for(let i=0;i<1100;i++)race.step(1/60);race.ev.length=0;race.cars.forEach(c=>c.ev.length=0);step.tc=null;tv.t=0;
  ui.innerHTML='';const n=h(`<div class="scr" id="title"><div style="display:grid;justify-items:center;width:100%">${LOGO}<p class="tag">見た目はぴよぴよ、走りは本気。</p></div><div class="modes">
    <button class="st red" data-m="gp">グランプリ<small>3コースの合計ポイントで勝負</small></button><button class="st" data-m="one">1レース<small>すきなコースで8台レース</small></button><button class="st blue" data-m="tt">タイムアタック<small>ゴーストと競争</small></button></div><button class="bk gear" aria-label="せってい">せってい</button></div>`);
  ui.append(n);n.querySelectorAll('[data-m]').forEach(b=>tap(b,()=>{const go=()=>fade(()=>carSelect(b.dataset.m));if(!S.seen){S.seen=1;save();how(go)}else go()}));tap(n.querySelector('.gear'),()=>settings());
  audio.speed(1);audio.music('menu')}

function how(done){const s=h(`<div class="sheet"><div><h2>あそびかた</h2><div class="how">
  <p>${TOUCH?'<b>ハンドル</b>　画面の左がわを、指を置いたまま左右に動かす。':'<b>ハンドル</b>　←→キー。ブレーキは↓かスペース、ターボはShiftかEnter。'}</p>
  <p><b>アクセル</b>　${TOUCH?'緑のボタンを押している間、走る。親指をずらすと、ターボやブレーキに押しかえられる。':'↑キー（Wキー）を押している間、走る。'}せっていで自動にもできる。</p>
  <p><b>ドリフト</b>　カーブでハンドルを切って「ブレーキ」。すべっている間、ターボまめがたまる。</p>
  <p><b>ターボ</b>　まめを1つ使って加速。まっすぐな所で使うのがコツ。</p>
  <p><b>スリップストリーム</b>　前の車の真うしろは空気の抵抗がへって速くなり、まめもたまる。</p>
  <p><b>ロケットスタート</b>　「1」が消える直前にターボをおす。</p>
  <p><b>走行ライン</b>　路面の矢印が赤くなったら、スピードの出しすぎ。</p></div><div class="acts"><button class="st">わかった</button></div></div></div>`);ui.append(s);tap(s.querySelector('.st'),()=>{s.remove();done&&done()})}

function settings(inRace){const seg=(k,o)=>`<div class="seg" data-k="${k}">${o.map(([v,t])=>`<button data-v="${v}" class="${String(S[k])===String(v)?'on':''}">${t}</button>`).join('')}</div>`;
  const s=h(`<div class="sheet"><div><h2>せってい</h2><div class="opt">
   ${inRace?'':`<span>相手の強さ</span>${seg('diff',[['easy','のんびり'],['normal','ふつう'],['hard','本気']])}<span>周回数</span>${seg('laps',[[2,'2周'],[3,'3周'],[5,'5周']])}`}
   <span>運転のおてつだい</span>${seg('assist',[[2,'おまかせ'],[1,'すこし'],[0,'なし']])}<span>走行ライン</span>${seg('line',[[1,'出す'],[0,'出さない']])}<span>アクセル</span>${seg('auto',[[0,'自分で'],[1,'自動']])}<span>カメラ</span>${seg('cam',[[0,'うしろ'],[1,'近め'],[2,'運転席']])}<span>がしつ</span>${seg('q',[[0,'自動'],[1,'きれい'],[2,'軽い']])}
   <span>音楽</span><input type="range" min="0" max="1" step=".05" data-r="bgm" aria-label="音楽の大きさ" value="${S.bgm}"><span>車・効果音</span><input type="range" min="0" max="1" step=".05" data-r="se" aria-label="効果音の大きさ" value="${S.se}"></div>
   <div class="acts"><button class="st wh" data-a="how">あそびかた</button><button class="st" data-a="x">とじる</button></div></div></div>`);ui.append(s);
  s.querySelectorAll('.seg button').forEach(b=>tap(b,()=>{const k=b.parentNode.dataset.k,v=b.dataset.v;S[k]=isNaN(+v)?v:+v;b.parentNode.querySelectorAll('button').forEach(q=>q.classList.toggle('on',q===b));save();if(k==='q'){scale=1;resize();if(world)world.sun.castShadow=S.q!==2}if(race&&k==='assist'&&race.p)race.opt.assist=S.assist;if(k==='auto'){$('#bAcc').hidden=!!S.auto;$('#btns').classList.toggle('acc',!S.auto)}},'tap'));
  s.querySelectorAll('[data-r]').forEach(r=>r.addEventListener('input',()=>{S[r.dataset.r]=+r.value;audio.vol.bgm=S.bgm;audio.vol.se=S.se;audio.setVol();save()}));tap(s.querySelector('[data-a=how]'),()=>how());tap(s.querySelector('[data-a=x]'),()=>s.remove(),'back')}

// ---- ショールーム（車えらび・表彰台） ----
let room=null;
function showroom(){if(room)return room;const s=new T.Scene();const es=new T.Scene();es.background=new T.Color('#ffe9b0');const add=(c,w,hh,p,r)=>{const m=new T.Mesh(new T.PlaneGeometry(w,hh),new T.MeshBasicMaterial({color:c}));m.position.set(...p);m.rotation.set(...r);es.add(m)};add('#ffffff',14,14,[0,9,0],[Math.PI/2,0,0]);add('#ffffff',5,9,[-12,3,2],[0,Math.PI/2,0]);add('#ffb347',60,60,[0,-6,0],[-Math.PI/2,0,0]);
  const pm=new T.PMREMGenerator(renderer);s.environment=pm.fromScene(es,.03).texture;pm.dispose();s.environmentIntensity=.75;
  const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d');g.fillStyle='#ffc928';g.fillRect(0,0,1024,1024);g.translate(512,512);for(let i=0;i<24;i+=2){g.fillStyle='#ffd955';g.beginPath();g.moveTo(0,0);g.arc(0,0,900,i/24*6.283,(i+1)/24*6.283);g.fill()}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
  const bg=new T.Mesh(new T.PlaneGeometry(46,46),new T.MeshBasicMaterial({map:t,toneMapped:false,depthWrite:false}));bg.position.set(0,2.4,-12);bg.renderOrder=-5;s.add(bg);
  s.add(new T.HemisphereLight('#fff6e0','#ffb84a',1.2));const d=new T.DirectionalLight('#ffffff',2.4);d.position.set(4,8,7);d.castShadow=true;d.shadow.mapSize.set(1024,1024);Object.assign(d.shadow.camera,{left:-7,right:7,top:7,bottom:-7});d.shadow.normalBias=.03;s.add(d);
  const st=new T.Group();s.add(st);room={scene:s,st,bg,fx:new Fx(s)};return room}
function carSelect(m){mode='menu';clearRace();const R=showroom();R.st.clear();R.bg.rotation.z=0;let i=S.car;
  const base=new T.Mesh(new T.CylinderGeometry(2.6,2.75,.28,56),new T.MeshStandardMaterial({color:'#fffaf0',roughness:.45}));base.position.y=-.14;base.receiveShadow=true;const ring=new T.Mesh(new T.TorusGeometry(2.62,.09,10,64).rotateX(Math.PI/2),new T.MeshStandardMaterial({color:'#f0323c',roughness:.35}));R.st.add(base,ring);
  let model=null,rot=.5,pop=0,vx=0,drag=null;const put=(d)=>{if(model)R.st.remove(model);model=carModel(CARS[i].id);model.traverse(q=>q.userData.car=true);R.st.add(model);pop=1;vx=d*3};put(0);
  ui.innerHTML='';const n=h(`<div class="scr" id="car"><div class="row"><button class="bk">もどる</button><div class="hd">車をえらぶ</div><span style="width:56px"></span></div><div class="mid"><button class="ar l" aria-label="前の車"></button><button class="ar r" aria-label="次の車"></button></div><div class="dots"></div><div class="spec"></div></div>`);ui.append(n);
  const draw=()=>{const c=CARS[i],q=(v,a,b)=>Math.round(clamp((v-a)/(b-a),.12,1)*100);n.querySelector('.dots').innerHTML=CARS.map((_,j)=>`<i class="${j===i?'on':''}"></i>`).join('');n.querySelector('.spec').innerHTML=`<div><h2>${c.name}</h2><p>${c.sub}</p></div><div class="bars"><span>最高速</span><i style="--v:${q(c.top,.95,1.05)}%"></i><span>加速</span><i style="--v:${q(c.acc,.82,1.16)}%;--c:#ff8a1f"></i><span>コーナー</span><i style="--v:${q(c.grip,.94,1.055)}%;--c:var(--blue)"></i><span>ドリフト</span><i style="--v:${q(c.drift,.6,1.32)}%;--c:var(--mint)"></i></div><button class="st red">この車で走る</button>`;
    tap(n.querySelector('.spec .st'),()=>{S.car=i;save();audio.play('v_'+c.id,{vol:.7});m==='gp'?(startGP()):fade(()=>courseSelect(m))})};draw();
  const mv=d=>{i=(i+d+CARS.length)%CARS.length;put(d);draw();audio.play('v_'+CARS[i].id,{vol:.6})};tap(n.querySelector('.l'),()=>mv(-1),'tap');tap(n.querySelector('.r'),()=>mv(1),'tap');tap(n.querySelector('.bk'),()=>fade(()=>title()),'back');
  n.addEventListener('pointerdown',e=>{if(!e.target.closest('button'))drag=[e.clientX,rot,0]});n.addEventListener('pointermove',e=>{if(drag){rot=drag[1]+(e.clientX-drag[0])*.012}});n.addEventListener('pointerup',()=>drag=null);
  renderer.toneMappingExposure=1;show={scene:R.scene,tick(dt){if(!drag)rot+=dt*.55;model.rotation.y=rot;pop=Math.max(0,pop-dt*2.6);const b=Math.sin(pop*Math.PI*2)*pop*.22;model.scale.set(1-b,1+b,1-b);vx*=1-Math.min(1,dt*6);model.position.x=vx;animCar(model,null,dt,time);R.bg.rotation.z-=dt*.05;R.fx.step(dt,300,0);const po=W<H;cam.position.set(0,2.5,po?11.5:8.6);cam.up.set(0,1,0);cam.lookAt(0,po?.1:.30,0);setFov(po?46:37)}};
  audio.music('menu');audio.prefetch(COURSES[m==='gp'?0:S.course].id)}
function courseSelect(m){mode='menu';ui.innerHTML='';const n=h(`<div class="scr" id="course"><div class="row"><button class="bk">もどる</button><div class="hd">${m==='tt'?'タイムアタック':'コースをえらぶ'}</div><span style="width:56px"></span></div><div class="cs"></div></div>`);
  COURSES.forEach((c,i)=>{const b=S.best[c.id],e=h(`<button class="cd"><canvas width="560" height="400"></canvas><div><h3>${c.name}</h3><p>${c.sub}・${'★'.repeat(c.level)}${'☆'.repeat(3-c.level)}</p><p class="bt">${b?`ベスト ${fmt(b.t)} ${medal(c.id,b.t)}`:m==='tt'?`金メダル ${fmt(MED[c.id][0])}`:''}</p></div></button>`);const cv=e.querySelector('canvas'),g=cv.getContext('2d'),th=THEME[c.id],gr=g.createLinearGradient(0,0,0,400);gr.addColorStop(0,th.sky[0]);gr.addColorStop(1,c.id==='hoshi'?'#8a3f96':c.id==='umi'?'#8fdcf0':'#f7a04a');g.fillStyle=gr;g.fillRect(0,0,560,400);makeMap(cv,track(i),{pad:.80,st:[[30,'#17141f'],[20,'#fffaf0'],[4,c.id==='hoshi'?'#ff4fb0':'#f0323c']],fl:2});
    tap(e,()=>{S.course=i;save();start({course:i,tt:m==='tt'})});n.querySelector('.cs').append(e)});ui.append(n);tap(n.querySelector('.bk'),()=>fade(()=>carSelect(m)),'back');COURSES.forEach(c=>0)}

// ---- レース ----
function startGP(){const r=[...CARS.keys()].sort(()=>Math.random()-.5);gp={i:0,pts:CARS.map(()=>0),rank:CARS.map((_,i)=>r.indexOf(i)),wins:0};start({course:0})}
function start(o){return fade(async()=>{ui.innerHTML='';show=null;hud.classList.remove('fin');$('#boot').classList.remove('off');$('#bar').style.width='30%';await new Promise(r=>setTimeout(r,60));
  sess={...o,hold:4.4};setupRace({course:o.course,laps:S.laps,player:S.car,tt:o.tt,grid:o.grid,rank:gp?.rank});mode='race';paused=false;lastCount=9;world.signal(0);beanNew=-1;sk.clear();$('#bar').style.width='70%';
  const id=COURSES[o.course].id;await Promise.race([audio.ctx?audio.music(id,{lead:0,fade:.4,restart:true}):0,new Promise(r=>setTimeout(r,6000))]);audio.speed(1);audio.duck(.7);renderer.compile(world.scene,cam);$('#boot').classList.add('off');
  hud.hidden=true;const c=COURSES[o.course],n=h(`<div class="intro"><h2>${c.name}</h2><br><p>${gp?`グランプリ 第${gp.i+1}戦・`:''}${o.tt?'タイムアタック':DIFF[S.diff].name}・${S.laps}周</p></div>`);ui.append(n);const sk_=e=>{if(sess?.hold>.3&&mode==='race')sess.hold=.01};setTimeout(()=>addEventListener('pointerdown',sk_,{once:true}),500);introT=0})}
let introT=0;
function introCam(dt){introT+=dt;const t=race.track,k=introT/4.4;const c=race.p;if(k<.5){const u=k*2,s=lerp(t.len*.30,t.len*.36,u),p=t.at(s,lerp(-14,10,u));const q=t.at(s+46,0);cam.position.set(p.x,p.y+lerp(15,8,u),p.z);cam.up.set(0,1,0);cam.lookAt(q.x,q.y+1,q.z);setFov(58)}else{const u=(k-.5)*2,a=lerp(2.5,.35,u*u*(3-2*u)),y=c.yaw+a;cam.position.set(c.x+Math.sin(y)*6.5,c.y+lerp(1.3,2.3,u),c.z+Math.cos(y)*6.5);cam.up.set(0,1,0);cam.lookAt(c.x+Math.sin(c.yaw)*2*u,c.y+.9,c.z+Math.cos(c.yaw)*2*u);setFov(50)}camS.init=true}
function introEnd(){ui.innerHTML='';hudStart();startSound();camS.init=true;audio.duck(1,.3);setTimeout(()=>{if(mode==='race')audio.lead(1,.15)},4150);if(sess.tt)sub('まめは満タン。1周の速さで勝負！',2.4);else sub(S.auto?'「1」が消える直前にターボでロケットスタート':'アクセルを押して待とう。「1」が消える直前にターボ！',3)}
function pause(){if(mode!=='race'||paused||sess.hold||race.p.done)return;paused=true;inp.release();audio.suspend();const s=h(`<div class="sheet"><div><h2>ポーズ中</h2><div class="acts"><button class="st" data-a="go">つづける</button><button class="st wh" data-a="re">やりなおす</button><button class="st wh" data-a="set">せってい</button><button class="st wh" data-a="q">メニューへ</button></div></div></div>`);ui.append(s);
  tap(s.querySelector('[data-a=go]'),resume);tap(s.querySelector('[data-a=re]'),()=>{audio.resume();s.remove();start(sess.src||{course:sess.course,tt:sess.tt,grid:sess.grid})});tap(s.querySelector('[data-a=set]'),()=>settings(true));tap(s.querySelector('[data-a=q]'),()=>{audio.resume();fade(()=>title())})}
function resume(){paused=false;ui.innerHTML='';audio.resume();last=performance.now()}
tap($('#pause'),()=>pause(),'tap');

function results(){hud.hidden=true;stopSound();const tt=sess.tt,id=COURSES[sess.course].id;let n;
  if(tt){const L=race.p.laps,b=Math.min(...L);n=h(`<div class="scr"><div class="res"><h2>${sess.newBest?'ベスト更新！':'おつかれさま！'}</h2><div class="tb">${L.map((t,i)=>`<div class="${t===b?'me':''}"><b>${i+1}</b><u style="background:${race.p.spec.color}"></u><span>${i+1}周目</span><span>${fmt(t)}</span><span>${medal(id,t).slice(0,1)}</span></div>`).join('')}</div><p class="hd" style="font-size:17px;text-align:center">金 ${fmt(MED[id][0])}　銀 ${fmt(MED[id][1])}　銅 ${fmt(MED[id][2])}</p><div class="acts"></div></div></div>`)}
  else{ // まだ走っている車は今の位置から見積もる
    const T0=race.p.total,R=race.order.map(c=>({c,t:c.done?c.total:race.time+(race.laps*race.track.len-c.prog)/43}));R.sort((a,b)=>a.t-b.t);const me=R.findIndex(r=>r.c===race.p)+1;if(gp)R.forEach((r,i)=>gp.pts[r.c.idx]+=POINTS[i]);if(gp&&me===1)gp.wins++;sess.order=R.map(r=>r.c.idx);
    n=h(`<div class="scr"><div class="res"><h2>${me===1?'優勝！':me+'位'}</h2><div class="tb">${R.map((r,i)=>`<div class="${r.c===race.p?'me':''}"><b>${i+1}</b><u style="background:${r.c.spec.color}"></u><span>${r.c.spec.name}</span><span>${i?'+'+(r.t-R[0].t).toFixed(2):fmt(r.t)}</span><span>${gp?'+'+POINTS[i]+'点':''}</span></div>`).join('')}</div><div class="acts"></div></div></div>`)}
  ui.innerHTML='';ui.append(n);const a=n.querySelector('.acts'),bt=(t,c,f)=>{const b=h(`<button class="st ${c}">${t}</button>`);tap(b,f);a.append(b)};
  if(gp){bt(gp.i<2?'ポイントを見る':'表彰式へ','red',()=>gp.i<2?standings():fade(()=>podium()))}
  else{bt('もう一度','red',()=>start({course:sess.course,tt:tt}));bt('コースをえらぶ','',()=>fade(()=>{toMenu();courseSelect(tt?'tt':'one')}));bt('メニュー','wh',()=>fade(()=>title()))}
  mode='result'}
function toMenu(){const m=sess?.tt?'tt':'one';carSelect(m);ui.innerHTML=''}
const gpOrder=()=>CARS.map((c,i)=>i).sort((a,b)=>gp.pts[b]-gp.pts[a]||(a===S.car?-1:b===S.car?1:gp.rank[a]-gp.rank[b]));
function standings(){const o=gpOrder();ui.innerHTML='';const n=h(`<div class="scr"><div class="res"><h2>第${gp.i+1}戦まで</h2><div class="tb">${o.map((k,i)=>`<div class="${k===S.car?'me':''}"><b>${i+1}</b><u style="background:${CARS[k].color}"></u><span>${CARS[k].name}</span><span></span><span>${gp.pts[k]}点</span></div>`).join('')}</div><div class="acts"><button class="st red">次のコースへ</button></div></div></div>`);ui.append(n);
  tap(n.querySelector('.st'),()=>{const prev=sess.order;gp.i++;const grid=[];prev.forEach((k,i)=>grid[k]=7-i);start({course:gp.i,grid})})}
function podium(){mode='menu';const o=gpOrder(),me=o.indexOf(S.car);clearRace();const R=showroom();R.st.clear();const hs=[1.5,1.0,.65],xs=[0,-3.1,3.1],cl=['#ffd21f','#dfe3ea','#e09a5a'];const ms=[];o.slice(0,3).forEach((k,i)=>{const b=new T.Mesh(new T.BoxGeometry(2.9,hs[i],3.4),new T.MeshStandardMaterial({color:cl[i],roughness:.4}));b.position.set(xs[i],hs[i]/2-.8,0);b.receiveShadow=true;R.st.add(b);const m=carModel(CARS[k].id);m.traverse(q=>q.userData.car=true);m.position.set(xs[i],hs[i]-.8,0);m.scale.setScalar(.86);R.st.add(m);ms.push(m)});
  let ct=0;renderer.toneMappingExposure=1;show={scene:R.scene,tick(dt){ms.forEach((m,i)=>{m.rotation.y=Math.sin(time*.8+i)*.5;m.position.y=hs[i]-.8+Math.abs(Math.sin(time*(3.4-i*.3)+i))*(i?.12:.28);animCar(m,null,dt,time)});R.bg.rotation.z-=dt*.08;if((ct-=dt)<0){ct=.7;R.fx.confetti((Math.random()-.5)*8,4.4,-1,34)}R.fx.step(dt,H*pr/(2*Math.tan(cam.fov*.00873)),0);const po=W<H;cam.position.set(0,2.7,po?17:11.5);cam.up.set(0,1,0);cam.lookAt(0,po?-.6:.35,0);setFov(po?46:38)}};
  if(me===0&&!S.gp[S.diff]){S.gp[S.diff]=1;save()}
  ui.innerHTML='';const n=h(`<div class="scr" style="justify-content:space-between;align-items:center"><div class="res" style="margin:0"><h2>${me===0?'総合優勝！':`総合${me+1}位`}</h2><p class="hd" style="text-align:center;font-size:18px">${me===0?`${CARS[S.car].name}、${gp.wins}勝 ${gp.pts[S.car]}点`:`優勝は${CARS[o[0]].name}（${gp.pts[o[0]]}点）　あなたは${gp.pts[S.car]}点`}</p></div><div class="acts" style="width:min(520px,100%)"><button class="st red" data-a="r">もう一度</button><button class="st wh" data-a="m">メニュー</button></div></div>`);ui.append(n);tap(n.querySelector('[data-a=r]'),()=>startGP());tap(n.querySelector('[data-a=m]'),()=>fade(()=>title()));
  audio.play('cheer',{vol:.8});audio.stopMusic(.2);audio.music(me<3?'win':'lose',{oneShot:true,delay:.2});setTimeout(()=>{if(show&&show.pod)audio.music('menu')},8500);show.pod=1}
Object.assign(G,{start,title,carSelect,courseSelect,startGP,podium,setGP:g=>gp=g,skipIntro(){if(sess)sess.hold=.001}});

// ---------------- 起動 ----------------
(async()=>{resize();const bar=$('#bar');bar.style.width='20%';
  await Promise.race([Promise.all(['ぴよグランプリぴよクロくじらいち号ぷりんかめパンダこんラーメカオケでんきゲムすしボウリングおでん堂湯ねこフェ0123456789'].flatMap(t=>[document.fonts.load('400 40px "Dela Gothic One"',t),document.fonts.load('700 16px "BIZ UDPGothic"',t)])),new Promise(r=>setTimeout(r,3500))]).catch(()=>{});
  bar.style.width='55%';await new Promise(r=>setTimeout(r,40));audio.prefetch('menu');
  await title(true);bar.style.width='100%';last=performance.now();requestAnimationFrame(frame);setTimeout(()=>$('#boot').classList.add('off'),120)})().catch(e=>{console.error(e);$('#boot p').textContent='読みこめませんでした';});
