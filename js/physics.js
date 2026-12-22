// 車の走り。全車（自分も相手も）同じ計算で走る。
import { clamp, lerp } from './track.js';

export const CARS = [
  { id:'piyo',  name:'ぴよまる',     sub:'なんでもできる優等生', color:'#ffd21f', top:1.000, acc:1.00, grip:1.00, drift:1.00, mass:1.00, eng:'i4' },
  { id:'neko',  name:'くろすけ',     sub:'すべらせてナンボ',     color:'#3a3644', top:1.005, acc:.98,  grip:.98,  drift:1.30, mass:.95,  eng:'i6' },
  { id:'kuji',  name:'くじらん',     sub:'直線番長。あたりに強い', color:'#3f8fe0', top:1.045, acc:.88,  grip:.965, drift:.95,  mass:1.40, eng:'v8' },
  { id:'ichi',  name:'いちごう',     sub:'軽くてコーナーが速い', color:'#f23b4e', top:.970,  acc:1.10, grip:1.035,drift:1.00, mass:.80,  eng:'i3' },
  { id:'purin', name:'ぷりんす',     sub:'ぷるぷるなのに安定',   color:'#f7c95c', top:.985,  acc:1.00, grip:1.045,drift:.80,  mass:1.05, eng:'f4' },
  { id:'kame',  name:'かめきち',     sub:'ターボのもちがいい',   color:'#48b36b', top:.985,  acc:.95,  grip:1.01, drift:1.05, mass:1.15, eng:'i4', turbo:1.35 },
  { id:'panda', name:'ぱんだっしゅ', sub:'スタートダッシュの鬼', color:'#f5f3ee', top:.990,  acc:1.14, grip:.99,  drift:1.05, mass:1.10, eng:'v8' },
  { id:'kon',   name:'こんたろ',     sub:'後ろにつくのが大好き', color:'#f58a2c', top:1.020, acc:1.00, grip:.99,  drift:1.10, mass:.92,  eng:'i6', draft:1.6 },
];

export const PHY = { A:.95, B:.95, lat:17.2, acc:10.5, top:57, roll:.35, brake:16.5, grav:21 };
const L = PHY.A + PHY.B;
export const BEANS = 3;

export class Car {
  constructor(spec, track) {
    this.spec = spec; this.track = track;
    this.x=0;this.y=0;this.z=0;this.yaw=0;this.vx=0;this.vz=0;this.vy=0;this.r=0;
    this.u=0;this.w=0;this.speed=0;this.steer=0;this.ax=0;this.ay=0;
    this.h=-1;this.q={};this.lap=0;this.prog=0;
    this.drift=0;this.beta=0;this.betaV=0;this.dT=0;this.dOff=0;this.recover=0;this.charge=0;this.driftScore=0;
    this.beans=1;this.meter=0;this.turboT=0;this.turboLen=1.5;this.draft=0;
    this.air=false;this.airT=0;this.land=0;this.surf=0;this.slip=0;this.hit=0;this.hitX=0;
    this.gear=1;this.rpm=.15;this.shiftT=0;this.ev=[];this.power=1;this.gripK=1;this.stuck=0;this.wheel=0;this.throttle=0;this.brake=0;
  }
  place(s, d) {
    const p=this.track.at(s,d);this.x=p.x;this.y=p.y;this.z=p.z;this.yaw=p.yaw;this.vx=this.vz=this.vy=this.r=0;
    this.h=-1;this.track.locate(this.x,this.z,-1,this.q);this.h=this.q.near;this.lastS=this.q.s;this.drift=0;this.turboT=0;this.air=false;this.stuck=0;
  }
  step(dt, inp) {
    const S=this.spec,T=this.track,q=this.q;
    let sx=Math.sin(this.yaw),sz=Math.cos(this.yaw);
    let u=this.vx*sx+this.vz*sz, w=this.vx*sz-this.vz*sx; // w: 左向きの速さ
    const sp=Math.hypot(u,w);this.speed=sp;
    // ハンドル（速いほど切れ角は小さい）
    const rate=dt*(Math.abs(inp.steer)<Math.abs(this.steer)?9:6.2);
    this.steer+=clamp(inp.steer-this.steer,-rate,rate);
    const th=clamp(inp.throttle,0,1),br=clamp(inp.brake,0,1);this.throttle=th;this.brake=br;
    // 路面
    const ad=Math.abs(q.d),edge=T.hw;
    this.surf = this.air?3 : ad<edge-.2?0 : ad<edge+1.1?1 : 2;
    let mu = (this.surf===2?.72:1)*S.grip*this.gripK;
    const g=PHY.lat*mu;
    // ターボ
    if(inp.turbo&&!this._tb&&this.beans>0&&this.turboT<=0.25&&!inp.lock){this.beans--;this.turboLen=1.45*(S.turbo||1);this.turboT=this.turboLen;this.ev.push(['turbo'])}
    this._tb=inp.turbo;
    const tb=this.turboT>0?1:0;this.turboT=Math.max(0,this.turboT-dt);
    // エンジン
    const top=(PHY.top*S.top*this.power)*(1+.17*tb)*(1+.055*this.draft);
    const amax=PHY.acc*S.acc*(tb?1.55:1);
    const P=amax*.36*top; // この速さまでは全力、そこから先はパワー一定
    const cd=(P/top-PHY.roll)/(top*top);
    let drive=th*Math.min(amax,P/Math.max(1,Math.abs(u)));
    if(this.shiftT>0){this.shiftT-=dt;drive*=.45}
    let drag=(cd*u*u+PHY.roll)*Math.sign(u)+(th<.05?1.2*Math.sign(u):0);
    if(this.surf===2)drag+=u*(tb?.05:.16);
    const slopeA=-G2(T,q,sx,sz)*9.8;
    this.recover=Math.max(0,this.recover-dt);

    if(this.air){
      this.r*=1-1.2*dt;this.yaw+=(this.r+this.steer*.35)*dt;
      this.airT+=dt;
    } else if(this.drift){
      // ドリフト: 進む向きと車の向きを別々に動かす
      const D=this.drift,st=clamp(this.steer*D,-1,1),in01=(st+1)/2;
      const phi0=Math.atan2(this.vx,this.vz);
      const v=Math.max(sp,6);
      const phiRate=D*Math.min(g*1.07/v,1.7)*lerp(.18,1.12,in01);
      const bt=D*lerp(.16,.62,in01);
      this.betaV+=((bt-this.beta)*46-this.betaV*11.5)*dt;this.beta+=this.betaV*dt;
      let nv=sp+(drive*lerp(1,.80,Math.abs(this.beta))-drag*.9-Math.abs(this.beta)*12.5-br*1.5+slopeA)*dt;
      nv=Math.max(0,nv);const phi=phi0+phiRate*dt;
      this.vx=Math.sin(phi)*nv;this.vz=Math.cos(phi)*nv;
      const ny=phi+this.beta;this.r=wrap(ny-this.yaw)/dt;this.r=clamp(this.r,-4,4);this.yaw=ny;
      this.dT+=dt;this.slip=clamp(Math.abs(this.beta)*2.2,0,1);
      this.ay=phiRate*v;this.ax=lerp(this.ax,-3,.1);
      this.gain(dt*Math.abs(this.beta)*v/17*S.drift*.44,'d');
      if(st<.08)this.dOff+=dt*(st<-.45?2.4:1);else this.dOff=0;
      if(this.dOff>.2||sp<11||this.surf===2){this.endDrift()}
    } else {
      // グリップ: 前後のタイヤのすべり角から力を出す
      const au=Math.max(Math.abs(u),.1);
      // 前タイヤが「ハンドルの分だけ」踏んばる角度にする（指でも細かく操れる）
      const aw_=Math.tan(Math.asin(clamp(Math.abs(this.steer),0,1)*.985)/1.45)/9.5*Math.sign(this.steer);
      const de=au<9?lerp(this.steer*.5,clamp(Math.atan2(w+PHY.A*this.r,au)+aw_,-.6,.6),clamp((au-4)/5,0,1)):clamp(Math.atan2(w+PHY.A*this.r,au)+aw_,-.6,.6);
      const lt=clamp(this.ax*.02,-.2,.16); // 荷重移動: ブレーキで前、加速で後ろ
      const Ff=.5*(1-lt),Fr=.5*(1+lt);
      let fx=drive-drag; 
      const bA=br*PHY.brake*(this.surf===2?.55:1);
      const long=clamp(Math.abs((br>0?bA:drive*.55))/ (g*1.12),0,.93);
      const latK=Math.sqrt(1-long*long*.8);
      const lo=au<5?au/5:1;
      const af=Math.atan2(w+PHY.A*this.r,au)-de*Math.sign(u||1), ar=Math.atan2(w-PHY.B*this.r,au);
      const tyre=a=>Math.sin(1.45*Math.atan(9.5*a));
      const bankA=9.8*q.bank*(1-0); // 傾いた路面が内側へ引く
      const Fyf=-tyre(af)*g*Ff*latK, Fyr=-tyre(ar)*g*Fr*latK*1.28;
      const cs=Math.cos(de);
      let au2=fx - Fyf*Math.sin(de)*.55 + slopeA + this.r*w;
      if(u>.3)au2-=bA;else if(br>.1&&th<.1){au2-= u>-7?4.5*br:0}
      let aw=(Fyf*cs+Fyr) + bankA*(T_dot(q,sx,sz)) - this.r*u;
      const Iz=PHY.A*PHY.B*1.05;
      let rr=(PHY.A*Fyf*cs-PHY.B*Fyr)/Iz;
      const rRef=clamp((Fyf*2)/Math.max(au,5),-2.6,2.6);
      rr-=(this.r-rRef)*(5+this.recover*10);
      const pu=u;u+=au2*dt;w+=aw*dt;this.r+=rr*dt;
      if(lo<1){const kr=u*Math.tan(de)/L;this.r=lerp(kr,this.r,lo);w*=lerp(.8,1,lo)}
      if(th<.02&&br<.02&&Math.abs(u)<.4){u*=.9}
      this.ax=lerp(this.ax,(u-pu)/dt,.12);this.ay=lerp(this.ay,Fyf+Fyr,.15);
      this.slip=clamp((Math.max(Math.abs(af),Math.abs(ar))-.12)*3.2,0,1)*clamp(sp/12,0,1);
      if(br>.6&&u>12)this.slip=Math.max(this.slip,.35*br);
      this.yaw+=this.r*dt;sx=Math.sin(this.yaw);sz=Math.cos(this.yaw);
      this.vx=u*sx+w*sz;this.vz=u*sz-w*sx;
      // ブレーキ＋ハンドルでドリフトに入る
      if(inp.drift&&Math.abs(this.steer)>.3&&u>17&&this.surf<2&&!this._db){this.drift=Math.sign(this.steer);this.beta=wrap(this.yaw-Math.atan2(this.vx,this.vz));this.betaV=this.drift*1.2;this.dT=0;this.dOff=0;this.ev.push(['drift'])}
    }
    this._db=inp.drift&&Math.abs(this.steer)<=.3?false:inp.drift&&!this.drift?this._db:false;
    // 進む
    this.x+=this.vx*dt;this.z+=this.vz*dt;
    T.locate(this.x,this.z,this.h,q);this.h=q.near;
    let ds=q.s-this.lastS;if(ds>T.len/2)ds-=T.len;if(ds<-T.len/2)ds+=T.len;this.prog+=ds;this.lastS=q.s;
    // 高さ
    if(!this.air){const vyg=(q.y-this.y)/dt;const fall=this.vy-PHY.grav*dt;
      if(fall>vyg+.9&&sp>20&&dt>0){this.air=true;this.airT=0;this.vy=fall;this.y+=this.vy*dt;if(this.drift)this.endDrift();}
      else{this.y=q.y;this.vy=clamp(vyg,-14,14)}}
    else{this.vy-=PHY.grav*dt;this.y+=this.vy*dt;if(this.y<=q.y){this.y=q.y;this.air=false;const imp=q.slope*sp-this.vy;this.land=clamp(imp/9,0,1);this.recover=.4;if(this.airT>.22)this.ev.push(['land',this.land,this.airT]);this.vy=clamp(q.slope*sp,-9,9)}}
    // 壁
    const lim=T.wall-.95;
    if(Math.abs(q.d)>lim){const sd=Math.sign(q.d),nx=q.tz*sd,nz=-q.tx*sd,ov=Math.abs(q.d)-lim;this.x-=nx*ov;this.z-=nz*ov;
      const vn=this.vx*nx+this.vz*nz;
      if(vn>0){const e=1.28;this.vx-=nx*vn*e;this.vz-=nz*vn*e;const f=clamp(1-vn*.014,.6,1);this.vx*=f;this.vz*=f;
        const ta=Math.atan2(q.tx,q.tz),dy=wrap(ta-this.yaw);this.r=clamp(dy*3.2,-2.4,2.4);this.recover=.35;
        if(vn>2.2){this.ev.push(['wall',clamp(vn/14,0,1),sd]);if(this.drift)this.endDrift(true);this.hit=.35;this.hitX=sd}else this.ev.push(['scrape',0])}
      T.locate(this.x,this.z,this.h,q)}
    this.hit=Math.max(0,this.hit-dt);this.land*=1-6*dt;
    // ギア・回転数
    const GR=[0,.20,.34,.49,.65,.82,1.04],vr=Math.abs(this.vx*sx+this.vz*sz)/(PHY.top*S.top);
    const rp=vr/GR[this.gear];
    if(this.shiftT<=0){if(rp>.97&&this.gear<6&&!this.air){this.gear++;this.shiftT=.13;this.ev.push(['up'])}else if(this.gear>1&&vr/GR[this.gear-1]<.80){this.gear--;this.ev.push(['down'])}}
    let tr=clamp(vr/GR[this.gear],.14,1.08);if(this.air)tr=Math.min(1.1,tr+.25);if(this.drift)tr=Math.min(1.08,tr+.1);
    if(vr<.03)tr=.14+th*.62;
    this.rpm=lerp(this.rpm,tr,1-Math.exp(-dt*(vr<.03?6:20)));
    this.wheel+=sp*dt/.42;
    this.speed=Math.hypot(this.vx,this.vz);
  }
  gain(a,why){if(this.beans>=BEANS){this.meter=0;return}this.meter+=a;if(this.meter>=1){this.meter-=1;this.beans++;this.ev.push(['bean'])}}
  endDrift(bad){const D=this.drift;this.drift=0;this.recover=.45;this.r=D*Math.min(PHY.lat/Math.max(8,this.speed),1)*.35;this._db=true;this.beta=0;this.betaV=0;
    // 向きを進む向きへ少しだけ寄せる（スピンしない）
    if(!bad&&this.dT>.7)this.ev.push(['exit',this.dT])}
}
function G2(T,q,sx,sz){return (q.slope||0)*(sx*q.tx+sz*q.tz)}
function T_dot(q,sx,sz){return q.tx*sx+q.tz*sz}
export function wrap(a){while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a}

// 車どうしのぶつかり（1台を前後2つの丸で考える）
export function collide(cars, onHit) {
  const R=1.02,O=.72;
  for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){const a=cars[i],b=cars[j];
    const dx=b.x-a.x,dz=b.z-a.z;if(dx*dx+dz*dz>16||Math.abs(a.y-b.y)>1.6)continue;
    let best=0,nx=0,nz=0;
    for(const p of[-O,O])for(const q of[-O,O]){const ex=b.x+Math.sin(b.yaw)*q-a.x-Math.sin(a.yaw)*p,ez=b.z+Math.cos(b.yaw)*q-a.z-Math.cos(a.yaw)*p,d=Math.hypot(ex,ez);
      if(2*R-d>best){best=2*R-d;const k=d||1;nx=ex/k;nz=ez/k}}
    if(best<=0)continue;
    const ma=a.spec.mass,mb=b.spec.mass,t=ma+mb;
    a.x-=nx*best*mb/t;a.z-=nz*best*mb/t;b.x+=nx*best*ma/t;b.z+=nz*best*ma/t;
    const vn=(b.vx-a.vx)*nx+(b.vz-a.vz)*nz;
    if(vn<0){const J=-1.35*vn/(1/ma+1/mb);a.vx-=J/ma*nx;a.vz-=J/ma*nz;b.vx+=J/mb*nx;b.vz+=J/mb*nz;
      if(-vn>1){a.recover=b.recover=.3;a.hit=b.hit=.2;onHit&&onHit(a,b,-vn)}}
  }
}
