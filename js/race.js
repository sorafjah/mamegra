// レースの進行と相手の運転（絵や音は使わない）
import { Track, clamp, lerp } from './track.js';
import { Car, collide, wrap, PHY, BEANS } from './physics.js';

export const DIFF = {
  easy:  { name:'のんびり', skill:[.80,.875], power:.95, band:.10 },
  normal:{ name:'ふつう',   skill:[.90,.95], power:.985, band:.055 },
  hard:  { name:'本気',     skill:[.965,1.0], power:1.0,  band:.015 },
};
export const POINTS=[15,12,10,8,6,4,2,1];

export class Driver {
  constructor(car, skill, i){this.c=car;this.k=skill;this.off=0;this.offT=0;this.seed=i*1.7+1;this.t=0;this.want=0;this.lookL={};this.mis=0}
  think(dt, cars, out) {
    const c=this.c,T=c.track,q=c.q,v=Math.max(3,c.speed);this.t+=dt;
    // 前の車をよける・ねらう
    let tgt=0,slow=1e9;const lineD=T.line[q.near];
    for(const o of cars){if(o===c)continue;let ds=o.prog-c.prog;
      if(ds>-2.5&&ds<8+v*.55){const od=o.q.d,dd=od-q.d;
        if(Math.abs(ds)<3.6&&Math.abs(dd)<3.4){tgt+=dd>0?-1.5:1.5}
        else if(ds>0&&c.speed>o.speed-1&&Math.abs(od-(lineD+this.off))<2.6){const room=od>0?-1:1;tgt+=room*3.1; if(Math.abs(dd)<1.9&&ds<4+ (c.speed-o.speed)*.9)slow=Math.min(slow,o.speed+ds*.35)}}}
    this.off+=clamp(clamp(tgt,-4,4)-this.off,-3.6*dt,3.6*dt);
    const lim=T.hw-1.2;
    const La=5+.42*v,s=q.s+La,i=Math.floor(s/T.ds)%T.n;
    const d=clamp(T.line[i]+this.off+Math.sin(this.t*.37+this.seed)*.35,-lim,lim);
    const p=T.at(s,d,this.lookL),dx=p.x-c.x,dz=p.z-c.z,D=Math.hypot(dx,dz);
    const al=wrap(Math.atan2(dx,dz)-Math.atan2(c.vx+Math.sin(c.yaw)*2,c.vz+Math.cos(c.yaw)*2));
    const kap=2*Math.sin(al)/D, need=v*v*kap, g=PHY.lat*c.spec.grip*c.gripK;
    out.steer=clamp(need/g*.88+(al*.5*clamp(1-v/14,0,1)),-1,1);
    const ia=(q.near+Math.round(v*.10/T.ds)+1)%T.n;
    let vt=T.vmax[ia]*this.k*Math.sqrt(c.spec.grip);
    if(T.vmax[ia]>56)vt=99;
    // ラインを外れているときは少しおさえる
    const err=Math.abs(q.d-T.line[q.near]-this.off);if(err>2&&T.vmax[ia]<50)vt*=1-clamp((err-2)*.02,0,.10);
    vt=Math.min(vt,slow);
    const e=vt-c.speed;out.throttle=e>0?1:clamp(1+e*.5,0,1);out.brake=e<-1?clamp(-e*.28,0,1):0;out.drift=false;
    // ターボは長い直線で
    let straight=true;for(let j=10;j<65;j+=9)if(T.vmax[(q.near+j)%T.n]<53){straight=false;break}
    out.turbo=straight&&c.beans>0&&c.turboT<=0&&c.speed>24&&Math.sin(this.t*.9+this.seed*3)>.3;
    c.gain(dt*.035*this.k);
    return out;
  }
}

export class Race {
  // opt: {course, laps, diff, players:[carIndex], roster, tt, assist}
  constructor(opt){
    this.opt=opt;this.track=opt.track||new Track(opt.course);this.laps=opt.laps;this.time=-4.2;this.state='count';this.cars=[];this.drv=[];this.fin=[];this.ev=[];
    const D=DIFF[opt.diff||'normal'],n=opt.roster.length;
    opt.roster.forEach((sp,i)=>{const c=new Car(sp,this.track);c.idx=i;c.isP=i===opt.player;
      const g=opt.grid?opt.grid[i]:i;
      if(opt.tt)c.place(-6,0);else c.place(-(5+g*7.5),(g%2?-1:1)*2.6);
      c.prog=c.q.s-this.track.len;c.laps=[];c.lapT0=0;c.done=false;
      const rk=opt.rank?opt.rank[i]:i;const sk=lerp(D.skill[1],D.skill[0],n>1?rk/(n-1):0);
      if(!c.isP)c.power=D.power;
      this.cars.push(c);this.drv.push(new Driver(c,c.isP?.97:sk,i));this.inp=this.inp||[];this.inp.push({steer:0,throttle:0,brake:0,turbo:false,drift:false})});
    this.p=this.cars[opt.player];this.rank();
    if(opt.tt){this.p.beans=BEANS;}
  }
  rank(){this.order=[...this.cars].sort((a,b)=>(a.done&&b.done)?a.total-b.total:a.done?-1:b.done?1:b.prog-a.prog);this.order.forEach((c,i)=>c.pos=i+1)}
  step(dt, pin) {
    const D=DIFF[this.opt.diff||'normal'];const was=this.time;this.time+=dt;
    if(was<0&&this.time>=0){this.state='run';this.ev.push(['go']);
      for(const c of this.cars){if(c.isP&&this.opt.assist!==undefined){const a=this.startPress;if(a!==undefined&&a>-.42&&a<=.12){c.turboT=c.turboLen=1.1;this.ev.push(['rocket'])}}
        else if(!c.isP&&Math.sin(c.idx*9.1+this.opt.seed)>.2)c.turboT=c.turboLen=.6}}
    const run=this.time>=0;
    for(let i=0;i<this.cars.length;i++){const c=this.cars[i],I=this.inp[i];
      const ai=this.drv[i].think(dt,this.cars,I);
      if(c.isP&&!c.done&&pin&&!this.auto){this.player(c,I,pin,dt)}
      else if(!c.isP&&this.p&&!this.opt.tt){ // 差が開きすぎないように、ほんの少しだけ
        const gap=c.prog-this.p.prog;c.power=D.power*(1-clamp(gap/260,-1,1)*D.band)}
      if(c.done){I.throttle=Math.min(I.throttle,.55);I.turbo=false}
      if(!run){I.throttle=c.isP&&pin?pin.throttle*.8:.4+.4*Math.sin(this.time*5+i);const r=I.throttle;c.rpm=lerp(c.rpm,.14+r*.6,dt*5);c.steer=0;I.turbo=false;continue}
      // スリップストリーム
      let dr=0;if(c.speed>24)for(const o of this.cars){if(o===c)continue;const dx=o.x-c.x,dz=o.z-c.z,sx=Math.sin(c.yaw),sz=Math.cos(c.yaw),f=dx*sx+dz*sz,l=Math.abs(dx*sz-dz*sx);if(f>2.5&&f<24&&l<1.2+f*.045)dr=Math.max(dr,1-(f-2.5)/24)}
      c.draft=lerp(c.draft,dr>0?.4+.6*dr:0,1-Math.exp(-dt*3))*(1);
      if(c.isP&&c.draft>.3)c.gain(dt*.2*(c.spec.draft||1)*c.draft);
      c.step(dt,I);
      if(c.surf===2&&c.isP&&c.speed<2&&I.throttle>.3)c.stuck+=dt;else if(c.speed>4)c.stuck=0;else if(I.throttle>.3)c.stuck+=dt*.8;
      const back=c.vx*c.q.tx+c.vz*c.q.tz;c.wrong=back<-4?(c.wrong||0)+dt:0;
      if(c.stuck>2.2||c.wrong>3.5&&!c.isP){this.reset(c)}
      const L=Math.floor(c.prog/this.track.len);
      if(L>c.lap){c.lap=L;const t=this.time-c.lapT0;c.lapT0=this.time;c.laps.push(t);
        if(L>=this.laps){c.done=true;c.total=this.time;this.fin.push(c);this.ev.push(['finish',c])}else this.ev.push(['lap',c,t])}
    }
    if(run)collide(this.cars,(a,b,v)=>this.ev.push(['bump',a,b,v]));
    this.rank();
  }
  reset(c){const s=c.q.s;const pr=c.prog;c.place(s,clamp(c.track.line[c.q.near],-3,3));c.prog=pr;c.lastS=c.q.s;c.vx=Math.sin(c.yaw)*9;c.vz=Math.cos(c.yaw)*9;this.ev.push(['reset',c])}
  player(c,I,p,dt){
    const a=this.opt.assist,ai={steer:I.steer,brake:I.brake,throttle:I.throttle};
    let st=p.steer;
    if(a===2)st=clamp(ai.steer*.85+p.steer*.55,-1,1);
    else if(a===1&&!c.drift){const f=1-Math.abs(p.steer);st=clamp(p.steer+ai.steer*.30*f*(Math.sign(ai.steer)===Math.sign(p.steer)||Math.abs(p.steer)<.1?1:.2),-1,1)}
    I.steer=st;I.throttle=p.throttle;I.brake=p.brake;I.turbo=p.turbo;I.drift=p.brake>.3;
    if(a===2){I.throttle=Math.min(p.throttle,ai.throttle);I.brake=Math.max(p.brake,ai.brake);I.drift=p.brake>.3}
    if(a===1&&p.brake<.1&&!c.drift){const v=c.track.vmax[(c.q.near+Math.round(c.speed*.12/c.track.ds)+1)%c.track.n]*1.03;const e=c.speed-v;if(e>0){I.throttle*=clamp(1-e*.12,.15,1)}
      if(e>3)I.brake=clamp((e-3)*.09,0,.6)}
  }
}
