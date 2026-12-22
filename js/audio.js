// 音: 曲（2トラック）、エンジン（回転数で音をつなぐ）、効果音
import { clamp, lerp } from './track.js';
let ctx,master,mus,sfx,muLP,wet,dry,clips={},rpmT=[],MJ={},cur=null,bufs={},vol={bgm:.8,se:.9},ready=null;
const base='audio/';
export const audio={
  get ok(){return !!ctx&&ctx.state==='running'},get ctx(){return ctx},get master(){return master},get sfxBus(){return sfx},get musBus(){return muLP},vol,
  init(){ // 最初にさわったときに呼ぶ
    if(!ctx){const A=window.AudioContext||window.webkitAudioContext;if(!A)return;ctx=new A({latencyHint:'interactive'});
      master=ctx.createDynamicsCompressor();master.threshold.value=-9;master.knee.value=8;master.ratio.value=5;master.attack.value=.004;master.release.value=.16;master.connect(ctx.destination);
      mus=ctx.createGain();muLP=ctx.createBiquadFilter();muLP.type='lowpass';muLP.frequency.value=20000;muLP.Q.value=.6;mus.connect(muLP);muLP.connect(master);
      sfx=ctx.createGain();dry=ctx.createGain();sfx.connect(dry);dry.connect(master);
      // トンネルのひびき
      wet=ctx.createGain();wet.gain.value=0;const cv=ctx.createConvolver(),n=ctx.sampleRate*1.1|0,b=ctx.createBuffer(2,n,ctx.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);let lp=0;for(let i=0;i<n;i++){lp+=((Math.random()*2-1)-lp)*.45;d[i]=lp*Math.exp(-i/ctx.sampleRate*4.6)*(i<900?0:1)}for(let k=1;k<7;k++)d[Math.floor(ctx.sampleRate*(.013*k+c*.003))]+=.6/k}cv.buffer=b;sfx.connect(cv);cv.connect(wet);wet.connect(master);
      this.setVol();ready=load();ready.then(()=>{if(this.want&&!cur)this.music(this.want)}).catch(()=>{})}
    if(ctx.state!=='running')ctx.resume().catch(()=>{});return ready},
  setVol(){if(!ctx)return;mus.gain.setTargetAtTime(vol.bgm*.92,ctx.currentTime,.05);sfx.gain.setTargetAtTime(vol.se*1.0,ctx.currentTime,.05)},
  suspend(){ctx&&ctx.suspend().catch(()=>{})},resume(){ctx&&ctx.resume().catch(()=>{})},
  play(n,o={}){if(!ctx||!clips[n]||ctx.state!=='running')return;const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=clips[n].b;s.playbackRate.value=o.rate||1;g.gain.value=o.vol??.7;s.connect(g);
    if(o.pan&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=clamp(o.pan,-1,1);g.connect(p);p.connect(sfx)}else g.connect(sfx);s.start(ctx.currentTime+(o.at||0));return s},
  loop(n){if(!ctx||!clips[n])return null;const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=clips[n].b;s.loop=true;g.gain.value=0;s.connect(g);g.connect(sfx);s.start(0,Math.random()*clips[n].b.duration);return {g:g.gain,r:s.playbackRate,set(v,r){this.g.setTargetAtTime(v,ctx.currentTime,.05);if(r)this.r.setTargetAtTime(r,ctx.currentTime,.05)},stop(){try{g.gain.setTargetAtTime(0,ctx.currentTime,.05);s.stop(ctx.currentTime+.3)}catch(e){}}}},
  engine(type,full){return ctx&&clips[type+'_0_on']?new Engine(type,full):null},
  // ---- 曲 ----
  async music(id,o={}){this.want=id;if(!ctx)return;await ready;const L=o.oneShot?[id]:id==='menu'?['menu_base']:[id+'_base',id+'_lead'];const B=await Promise.all(L.map(get)).catch(()=>null);
    if(!B||this.want!==id)return;if(cur&&cur.id===id&&!o.restart)return;this.stopMusic(o.fade??.5,true);
    const g=ctx.createGain();g.gain.value=1;g.connect(mus);const t=ctx.currentTime+.06+(o.delay||0),S=[],G=[];B.forEach((b,i)=>{const s=ctx.createBufferSource(),q=ctx.createGain();s.buffer=b;if(!o.oneShot){const j=MJ[id];s.loop=true;s.loopStart=j.loopStart;s.loopEnd=j.loopEnd}q.gain.value=i?(o.lead??1):1;s.connect(q);q.connect(g);s.start(t);S.push(s);G.push(q.gain)});
    cur={id,g,S,G};for(const k in bufs)if(!L.includes(k)&&!/^(menu|win|lose)/.test(k))delete bufs[k];return true},
  prefetch(id){(id==='menu'?['menu_base']:[id+'_base',id+'_lead']).forEach(k=>ctx?get(k).catch(()=>{}):raw(k).catch(()=>{}))},
  stopMusic(f=.5,keep){if(!keep)this.want=null;if(!cur)return;const c=cur,t=ctx.currentTime;cur=null;c.g.gain.setTargetAtTime(0,t,f/3);c.S.forEach(s=>{try{s.stop(t+f+.1)}catch(e){}})},
  lead(v,t=.4){cur&&cur.G[1]&&cur.G[1].setTargetAtTime(v,ctx.currentTime,t)},
  speed(r){cur&&cur.S.forEach(s=>s.playbackRate.setTargetAtTime(r,ctx.currentTime,.25))},
  muffle(f,t=.12){ctx&&muLP.frequency.setTargetAtTime(f,ctx.currentTime,t)},
  duck(v,t=.1){cur&&cur.g.gain.setTargetAtTime(v,ctx.currentTime,t)},
  tunnel(v){ctx&&wet.gain.setTargetAtTime(v,ctx.currentTime,.12)},
};
const raws={};
async function raw(k){if(!raws[k])raws[k]=fetch(base+k+'.mp3').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).catch(e=>{delete raws[k];throw e});return raws[k]}
async function get(k){if(!bufs[k])bufs[k]=raw(k).then(a=>new Promise((y,n)=>ctx.decodeAudioData(a.slice(0),y,n))).catch(e=>{delete bufs[k];throw e});return bufs[k]}
async function load(){
  const [j,m,w]=await Promise.all([fetch(base+'sfx.json').then(r=>r.json()),fetch(base+'music.json').then(r=>r.json()),fetch(base+'sfx.wav').then(r=>r.arrayBuffer())]);
  MJ=m;rpmT=j.rpm;const d=new Int16Array(w,44);for(const k in j.clips){const [a,n,l]=j.clips[k],b=ctx.createBuffer(1,n,j.sr),c=b.getChannelData(0);for(let i=0;i<n;i++)c[i]=d[a+i]/32768;clips[k]={b,l}}
}
class Engine{
  constructor(type,full){this.full=full;this.out=ctx.createGain();this.out.gain.value=0;this.lp=ctx.createBiquadFilter();this.lp.type='lowpass';this.lp.frequency.value=full?9000:3200;this.pan=ctx.createStereoPanner?ctx.createStereoPanner():null;this.lp.connect(this.out);if(this.pan){this.out.connect(this.pan);this.pan.connect(sfx)}else this.out.connect(sfx);
    this.v=[];const idx=full?[0,1,2,3,4]:[1,3];for(const i of idx)for(const on of full?[1,0]:[1]){const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=clips[`${type}_${i}_${on?'on':'off'}`].b;s.loop=true;g.gain.value=0;s.connect(g);g.connect(this.lp);s.start(0,Math.random()*s.buffer.duration);this.v.push({s,g:g.gain,r:rpmT[i],on})}
    this.rs=idx.map(i=>rpmT[i]);this.load=0}
  set(rpm,load,vol,pan=0,dop=1){const t=ctx.currentTime,R=950+rpm*6900,k=.03;this.load=lerp(this.load,load,.35);
    const rs=this.rs;let a=0;while(a<rs.length-2&&R>rs[a+1])a++;const f=clamp((Math.log(R)-Math.log(rs[a]))/(Math.log(rs[a+1])-Math.log(rs[a])),0,1);
    for(const v of this.v){const i=rs.indexOf(v.r);let w=i===a?Math.cos(f*1.5708):i===a+1?Math.sin(f*1.5708):0;if(this.full)w*=v.on?Math.sqrt(this.load):Math.sqrt(1-this.load)*.8;v.g.setTargetAtTime(w,t,k);v.s.playbackRate.setTargetAtTime(clamp(R/v.r*dop,.3,3),t,k)}
    this.out.gain.setTargetAtTime(vol,t,.04);if(this.full)this.lp.frequency.setTargetAtTime(2200+6500*this.load,t,.05);if(this.pan)this.pan.pan.setTargetAtTime(clamp(pan,-1,1),t,.05)}
  stop(){this.out.gain.setTargetAtTime(0,ctx.currentTime,.06);const t=ctx.currentTime+.4;this.v.forEach(v=>{try{v.s.stop(t)}catch(e){}})}
}
