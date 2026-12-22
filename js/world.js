// コースの景色
import * as T from 'three';
import { Kit, merge, sph, cyl, cone, box, tor, tube } from './geo.js';
import { clamp, lerp, smooth } from './track.js';

export const THEME = {
  umi:{ sky:['#1f78d1','#5fb4ee','#cfeefb'], sun:[.55,.72,.42], sunC:'#fff2d6', sunI:2.7, amb:'#bfe3ff', gnd:'#8aa56a', ambI:1.7, fog:'#c4e7f6', fogD:[190,820], env:.75,
    grass:['#86d25c','#5fb653'], verge:'#8fd965', wallC:['#ffffff','#2a7de1'], road:'#5b5e68', curb:['#f23b3b','#ffffff'], water:'#1fa7c9', exp:1.0 },
  momiji:{ sky:['#4a6fb5','#f0a86b','#ffe2b0'], sun:[-.62,.42,.48], sunC:'#ffd9a0', sunI:3.0, amb:'#ffd8b8', gnd:'#8a6040', ambI:1.0, fog:'#f3cfa2', fogD:[120,640], env:.7,
    grass:['#b5a144','#8f8f3c'], verge:'#a89a45', wallC:['#d9402f','#fff3dc'], road:'#5a5658', curb:['#d9402f','#fff6e6'], water:'#4f8fa8', exp:1.0 },
  hoshi:{ sky:['#060a24','#1b1f57','#6b3a86'], sun:[-.4,.75,-.35], sunC:'#a9bcff', sunI:1.7, amb:'#a4a8f5', gnd:'#5a4a86', ambI:2.3, fog:'#241d4e', fogD:[130,760], env:.75,
    grass:['#2a3a66','#232d5a'], verge:'#343c6e', wallC:['#20264f','#20264f'], road:'#4d5170', curb:['#ff4fa0','#e9ecff'], water:'#0c1440', exp:1.12, night:true },
};
let seed=1;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647},rr=(a,b)=>a+(b-a)*rnd();
const cv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c};
const tex=(c,rep,srgb=true)=>{const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t};
const hsh=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
const vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return lerp(lerp(hsh(i,j),hsh(i+1,j),u),lerp(hsh(i,j+1),hsh(i+1,j+1),u),v)};
const fbm=(x,y)=>vn(x,y)*.55+vn(x*2.1+5,y*2.1)*.28+vn(x*4.3,y*4.3+9)*.17;

function skyCanvas(th,id){return cv(2048,1024,(g,w,h)=>{
  const H=h*.5,gr=g.createLinearGradient(0,0,0,H*1.02);gr.addColorStop(0,th.sky[0]);gr.addColorStop(.62,th.sky[1]);gr.addColorStop(1,th.sky[2]);g.fillStyle=gr;g.fillRect(0,0,w,h);
  g.fillStyle=th.fog;g.fillRect(0,H*1.0,w,h);
  if(th.night){for(let i=0;i<900;i++){const y=Math.pow(rnd(),.8)*H*.95,a=.3+rnd()*.7;g.fillStyle=`rgba(${220+rnd()*35|0},${225+rnd()*30|0},255,${a*(1-y/H*.7)})`;const r=rnd()<.06?2.2:rr(.5,1.3);g.beginPath();g.arc(rnd()*w,y,r,0,7);g.fill()}
    // 天の川
    for(let i=0;i<240;i++){const x=rnd()*w,y=H*.34+Math.sin(x/w*6.28)*H*.18+rr(-34,34);const q=g.createRadialGradient(x,y,0,x,y,rr(20,60));q.addColorStop(0,'rgba(160,170,255,.05)');q.addColorStop(1,'rgba(160,170,255,0)');g.fillStyle=q;g.fillRect(x-60,y-60,120,120)}
    const mx=w*.62,my=H*.32;let q=g.createRadialGradient(mx,my,20,mx,my,170);q.addColorStop(0,'rgba(255,244,200,.55)');q.addColorStop(1,'rgba(255,244,200,0)');g.fillStyle=q;g.fillRect(mx-180,my-180,360,360);g.fillStyle='#fff6d6';g.beginPath();g.arc(mx,my,40,0,7);g.fill();g.fillStyle='rgba(230,210,160,.6)';for(const [a,b,r] of[[-12,-8,8],[10,12,11],[14,-14,5]]){g.beginPath();g.arc(mx+a,my+b,r,0,7);g.fill()}
    for(let l=0;l<3;l++){g.fillStyle=['#2b2668','#201d54','#17163f'][l];for(let x=0;x<w;){const bw=rr(14,46),bh=rr(18,78-l*14)*(.6+.8*vn(x/170,l*9));g.fillRect(x,H-bh,bw+1,bh+6);if(l){for(let yy=H-bh+5;yy<H-3;yy+=7)for(let xx=x+3;xx<x+bw-3;xx+=6)if(rnd()<.34){g.fillStyle=rnd()<.7?'rgba(255,214,130,.75)':'rgba(130,220,255,.7)';g.fillRect(xx,yy,2.6,3.2)}g.fillStyle=['#2b2668','#201d54','#17163f'][l]}x+=bw}}
  } else {
    const sx=w*(.5+Math.atan2(th.sun[0],th.sun[2])/6.283),sy=H*(1-Math.asin(th.sun[1]/Math.hypot(...th.sun))/1.5708);
    // 太陽（左右反転は球の内側にはるため）
    const X=w-sx;let q=g.createRadialGradient(X,sy,6,X,sy,330);q.addColorStop(0,'rgba(255,255,240,1)');q.addColorStop(.09,'rgba(255,248,214,.95)');q.addColorStop(.16,'rgba(255,240,200,.42)');q.addColorStop(1,'rgba(255,235,190,0)');g.fillStyle=q;g.fillRect(X-330,sy-330,660,660);
    const puff=(x,y,s,c)=>{const B=[];for(let i=0;i<26;i++){const a=rnd()*6.28,d=rnd();B.push([Math.cos(a)*d*s*1.7,Math.abs(Math.sin(a))*d*s*.62,s*rr(.24,.5)*(1.15-d*.6)])}for(const o of[0,-w,w]){for(const [bx,by,r] of B){const px=x+o+bx,py=y-by;const q=g.createRadialGradient(px,py-r*.25,r*.1,px,py,r);q.addColorStop(0,c[0]);q.addColorStop(.5,c[1]);q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.beginPath();g.arc(px,py,r,0,7);g.fill()}}};
    const cc=id==='umi'?['rgba(255,255,255,.95)','rgba(246,251,255,.55)']:['rgba(255,240,222,.42)','rgba(255,214,180,.20)'];
    for(let i=0;i<22;i++)puff(rnd()*w,H*rr(.45,.86),rr(26,74),cc);
    if(id==='umi'){for(let i=0;i<9;i++)puff(rnd()*w,H*.965,rr(60,120),cc);
      g.fillStyle='#2f9dc6';g.fillRect(0,H*.985,w,h)}
    else{ // 富士山ふうの山と山なみ
      const fx=w*.24,fw=330,fh=190;g.fillStyle='#7f86b4';g.beginPath();g.moveTo(fx-fw,H);g.quadraticCurveTo(fx-90,H-fh*.62,fx-34,H-fh);g.lineTo(fx+34,H-fh);g.quadraticCurveTo(fx+90,H-fh*.62,fx+fw,H);g.fill();g.fillStyle='#fff4ea';g.beginPath();g.moveTo(fx-34,H-fh);g.lineTo(fx+34,H-fh);g.lineTo(fx+72,H-fh*.68);g.lineTo(fx+46,H-fh*.74);g.lineTo(fx+30,H-fh*.60);g.lineTo(fx+4,H-fh*.72);g.lineTo(fx-22,H-fh*.58);g.lineTo(fx-46,H-fh*.73);g.lineTo(fx-72,H-fh*.68);g.fill();
      for(let l=0;l<3;l++){g.fillStyle=['#b58a8c','#a86c5a','#8f5238'][l];g.beginPath();g.moveTo(0,h);for(let x=0;x<=w;x+=8){const u=x/w*6.283;g.lineTo(x,H-(34-l*8)-22*Math.sin(u*(3+l)+l*2)-14*Math.sin(u*(7+l*2)+l)-6*Math.sin(u*19+l))}g.lineTo(w,h);g.fill()}}
  }})}

export class World {
  constructor(track, renderer, q) {
    this.track=track;this.id=track.def.id;const th=this.th=THEME[this.id];this.q=q;this.scene=new T.Scene();this.upd=[];seed=track.def.level*7919+11;
    const s=this.scene;s.fog=new T.Fog(th.fog,...th.fogD);
    // 空
    const sc=skyCanvas(th,this.id),st=tex(sc);st.mapping=T.EquirectangularReflectionMapping;
    const sky=new T.Mesh(new T.SphereGeometry(1400,40,24),new T.MeshBasicMaterial({map:tex(sc),side:T.BackSide,fog:false,depthWrite:false,toneMapped:false}));sky.renderOrder=-10;this.sky=sky;s.add(sky);
    const pm=new T.PMREMGenerator(renderer);this.env=pm.fromEquirectangular(st).texture;s.environment=this.env;s.environmentIntensity=th.env;pm.dispose();st.dispose();
    // 光
    this.hemi=new T.HemisphereLight(th.amb,th.gnd,th.ambI);s.add(this.hemi);
    const d=this.sun=new T.DirectionalLight(th.sunC,th.sunI);this.sd=new T.Vector3(...th.sun).normalize();d.castShadow=true;d.shadow.mapSize.set(q.shadow,q.shadow);const e=34;Object.assign(d.shadow.camera,{left:-e,right:e,top:e,bottom:-e,near:1,far:160});d.shadow.bias=-.0006;d.shadow.normalBias=.04;s.add(d,d.target);
    this.dist=this.makeTerrain();this.makeRoad();this.makeWalls();this.makeStart();this.signs();
    this[this.id]();
    this.tick(0,0,{x:track.x[0],y:track.y[0],z:track.z[0]});
  }
  inR(list,i){const f=((i+this.track.n)%this.track.n)/this.track.n;return (list||[]).some(r=>f>=r[0]&&f<=r[1])}
  bridge(i){return this.inR(this.track.def.bridge,i)}
  natural(x,z){const c=this.c,r=Math.hypot(x-c.x,z-c.z);
    if(this.id==='umi'){const h=2.5+fbm(x*.008+3,z*.008)*13;return lerp(h,-9,smooth(c.r*.98,c.r*1.18,r+40*(fbm(x*.006,z*.006)-.5)))}
    if(this.id==='momiji')return 6+fbm(x*.006+1,z*.006+4)*30+smooth(c.r,c.r*1.6,r)*50*fbm(x*.01,z*.01);
    return 3.2+fbm(x*.01,z*.01)*.8}
  makeTerrain(){
    const t=this.track,N=t.n;let a=1e9,b=-1e9,c=1e9,d=-1e9;for(let i=0;i<N;i++){a=Math.min(a,t.x[i]);b=Math.max(b,t.x[i]);c=Math.min(c,t.z[i]);d=Math.max(d,t.z[i])}
    this.c={x:(a+b)/2,z:(c+d)/2,r:Math.hypot(b-a,d-c)/2+45};const pad=280,x0=a-pad,z0=c-pad,W=b-a+pad*2,D=d-c+pad*2,G=150,nx=G+1,sx=W/G,sz=D/G,H=new Float32Array(nx*nx),DD=new Float32Array(nx*nx);
    const pos=new Float32Array(nx*nx*3),col=new Float32Array(nx*nx*3),uv=new Float32Array(nx*nx*2),c1=new T.Color(this.th.grass[0]),c2=new T.Color(this.th.grass[1]),sand=new T.Color('#f0dba0'),k=new T.Color();
    const wl=t.wall;
    for(let j=0;j<=G;j++)for(let i=0;i<=G;i++){const x=x0+i*sx,z=z0+j*sz;let bd=1e12,bi=0;for(let q=0;q<N;q+=3){const e=(x-t.x[q])**2+(z-t.z[q])**2;if(e<bd){bd=e;bi=q}}const ds=Math.sqrt(bd),n=j*nx+i;let h=this.natural(x,z);
      const br=this.bridge(bi);
      if(br){const dep=this.id==='umi'?-7:-3;h=lerp(dep,h,smooth(26,80,ds))}
      else{const cut=t.y[bi]-1.7;h=lerp(cut,h,smooth(wl+9,wl+(this.id==='momiji'?52:60),ds));if(ds<wl+9)h=cut-.6}
      H[n]=h;DD[n]=br?-ds:ds;pos.set([x,h,z],n*3);uv.set([x/14,z/14],n*2);
      const f=fbm(x*.03,z*.03);k.copy(c1).lerp(c2,smooth(.3,.7,f));if(this.id==='umi')k.lerp(sand,1-smooth(1.2,3.4,h+f*1.6));if(this.id==='momiji'){k.lerp(new T.Color('#c9642e'),smooth(.52,.72,fbm(x*.05+7,z*.05))*.6)}col.set([k.r,k.g,k.b],n*3)}
    const idx=[];for(let j=0;j<G;j++)for(let i=0;i<G;i++){const p=j*nx+i;idx.push(p,p+nx,p+1,p+1,p+nx,p+nx+1)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(col,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    this.gtex=tex(cv(256,256,(g,w,h)=>{g.fillStyle='#e9e9e9';g.fillRect(0,0,w,h);for(let i=0;i<2600;i++){const v=200+rnd()*55|0;g.fillStyle=`rgba(${v},${v},${v},.55)`;const x=rnd()*w,y=rnd()*h;g.fillRect(x,y,rr(1,3),rr(2,7))}}),true);
    const m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,map:this.gtex}));m.receiveShadow=true;this.scene.add(m);
    const smp=(A,x,z)=>{const u=clamp((x-x0)/sx,0,G-.001),v=clamp((z-z0)/sz,0,G-.001),i=u|0,j=v|0,f=u-i,g=v-j,n=j*nx+i;return lerp(lerp(A[n],A[n+1],f),lerp(A[n+nx],A[n+nx+1],f),g)};
    this.hAt=(x,z)=>smp(H,x,z);
    if(this.id!=='momiji'){const w=new T.Mesh(new T.PlaneGeometry(3200,3200),new T.MeshStandardMaterial({color:this.th.water,roughness:.12,metalness:.1,envMapIntensity:this.th.night?1.6:1.0,normalMap:this.waveTex(),normalScale:new T.Vector2(.5,.5)}));w.rotation.x=-Math.PI/2;w.position.set(this.c.x,this.id==='umi'?0:-1.2,this.c.z);this.scene.add(w);this.upd.push(time=>{w.material.normalMap.offset.set(time*.012,time*.008)})}
    return (x,z)=>Math.abs(smp(DD,x,z));
  }
  waveTex(){const n=256,h=(x,y)=>{let s=0;for(const [a,b,p,m] of[[2,1,0,1],[-1,3,1,.8],[4,-2,2,.5],[3,5,4,.4],[-6,4,1,.3],[7,3,3,.22]])s+=Math.sin((x*a+y*b)/n*6.283+p)*m;return s};
    const t=tex(cv(n,n,g=>{const im=g.createImageData(n,n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=(h(x-1,y)-h(x+1,y))*3.2,b=(h(x,y-1)-h(x,y+1))*3.2,l=Math.hypot(a,b,1),i=(y*n+x)*4;im.data.set([(a/l*.5+.5)*255,(b/l*.5+.5)*255,(1/l*.5+.5)*255,255],i)}g.putImageData(im,0,0)}),true,false);t.repeat.set(170,170);return t}
  // コースにそった帯。 prof: [d, y(高さの差), u] の並び
  ribbon(prof,mat,o={}){const t=this.track,N=t.n,st=o.step||1,P=[],U=[],C=o.color?[]:null,I=[],m=prof.length;let r=0;
    const a=o.from??0,b=o.to??N;const col=new T.Color();
    for(let i=a;i<=b;i+=st){const q=((i%N)+N)%N;for(let j=0;j<m;j++){const pr=typeof prof[j]==='function'?prof[j](q):prof[j],d=pr[0];P.push(t.x[q]+t.tz[q]*d,t.y[q]-clamp(d,-t.wall,t.wall)*t.bank[q]+pr[1],t.z[q]-t.tx[q]*d);U.push(pr[2]||0,i*t.ds/(o.vlen||16));if(C){col.set(o.color(q,j));C.push(col.r,col.g,col.b)}}
      if(r>0&&!(o.skip&&o.skip(q)))for(let j=0;j<m-1;j++){const A=(r-1)*m+j,B=A+1,D=r*m+j,E=D+1;I.push(A,B,D,B,E,D)}r++}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));if(C)g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setIndex(I);g.computeVertexNormals();
    const q=new T.Mesh(g,mat);q.receiveShadow=o.shadow!==false;this.scene.add(q);return q}
  makeRoad(){
    const t=this.track,th=this.th,w=t.hw;
    const rt=tex(cv(512,1024,(g,W,H)=>{g.fillStyle=th.road;g.fillRect(0,0,W,H);
      for(let i=0;i<16000;i++){const v=rnd();g.fillStyle=v<.5?'rgba(0,0,0,.10)':'rgba(255,255,255,.085)';g.fillRect(rnd()*W,rnd()*H,rr(1,2.6),rr(1,2.6))}
      for(const x of[W*.30,W*.70]){const q=g.createLinearGradient(x-70,0,x+70,0);q.addColorStop(0,'rgba(10,8,16,0)');q.addColorStop(.5,'rgba(10,8,16,.17)');q.addColorStop(1,'rgba(10,8,16,0)');g.fillStyle=q;g.fillRect(x-70,0,140,H)}
      for(let i=0;i<5;i++){g.strokeStyle='rgba(20,18,26,.16)';g.lineWidth=rr(1,2);g.beginPath();let x=rnd()*W,y=rnd()*H;g.moveTo(x,y);for(let k=0;k<7;k++){x+=rr(-26,26);y+=rr(8,34);g.lineTo(x,y)}g.stroke()}
      g.fillStyle=th.night?'#cfd6ff':'#fbfbf6';g.fillRect(9,0,11,H);g.fillRect(W-20,0,11,H)}),true);
    const m=new T.MeshStandardMaterial({map:rt,roughness:th.night?.34:.86,metalness:0,envMapIntensity:th.night?1.25:.55});
    this.ribbon([[w,0,0],[w*.5,.03,.25],[0,.04,.5],[-w*.5,.03,.75],[-w,0,1]],m,{vlen:28});
    // 縁石
    const ct=tex(cv(32,128,(g)=>{g.fillStyle=th.curb[0];g.fillRect(0,0,32,64);g.fillStyle=th.curb[1];g.fillRect(0,64,32,64)}),true);
    const cm=new T.MeshStandardMaterial({map:ct,roughness:.6,envMapIntensity:.6});if(th.night){cm.emissive=new T.Color('#ffffff');cm.emissiveMap=ct;cm.emissiveIntensity=.32}
    const need=[];for(let i=0;i<t.n;i++){let k=0;for(let o=-9;o<=9;o++)k=Math.max(k,Math.abs(t.lk[(i+o+t.n)%t.n]));need[i]=k>.0075}
    for(const s of[1,-1])this.ribbon(s>0?[[w+1.25,.10,0],[w+.5,.10,.5],[w-.05,.012,1]]:[[-w+.05,.012,0],[-w-.5,.10,.5],[-w-1.25,.10,1]],cm,{vlen:4,skip:q=>!need[q]});
    // 路肩と、外へつながる坂
    const vm=new T.MeshLambertMaterial({color:'#ffffff',vertexColors:true,map:this.gtex}),wl=t.wall,V=new T.Color(th.verge),V2=V.clone().multiplyScalar(.90),g1=new T.Color(th.grass[0]);const sk=q=>this.bridge(q)||this.bridge(q-1);
    const stripe=(q,j)=>(Math.floor(q/7)%2?V:V2);
    for(const s of[1,-1]){const A=[[w-.02,-.012,0],[wl+.4,-.02,1.1]],B=[[wl+.4,-.02,1.1],[wl+5,-.5,1.6],[wl+13,-3.4,2.4]];const F=a=>s>0?a.slice().reverse():a.map(p=>[-p[0],p[1],p[2]]);
      this.ribbon(F(A),vm,{vlen:14,color:stripe,skip:sk});this.ribbon(F(B),vm,{vlen:14,step:2,color:()=>g1,skip:sk})}
    // 橋
    for(const r of t.def.bridge||[]){const a=Math.floor(r[0]*t.n)-1,b=Math.ceil(r[1]*t.n)+1,bm=new T.MeshStandardMaterial({color:th.night?'#4a4f86':'#c9d2da',roughness:.7});
      this.ribbon([[wl+.7,.0,0],[w-.05,-.012,1]],bm,{from:a,to:b});this.ribbon([[-w+.05,-.012,1],[-wl-.7,.0,0]],bm,{from:a,to:b});
      this.ribbon([[-wl-.7,.0,0],[-wl-.7,-1.5,0],[wl+.7,-1.5,0],[wl+.7,.0,0]],bm,{from:a,to:b,shadow:false});
      const k=new Kit();for(let i=a+8;i<b;i+=22){const p=t.at(i*t.ds,0),h=p.y+12;for(const d of[-w*.7,w*.7]){const e=t.at(i*t.ds,d);k.add('a',cyl(1.0,1.25,h,12),th.night?'#5a60a0':'#dfe5ec',{p:[e.x,p.y-1.4-h/2,e.z]})}}this.scene.add(new T.Mesh(k.geo('a'),new T.MeshLambertMaterial({vertexColors:true})))
      this.bridgeR=[a,b]}
    // 走行ライン（お手本）
    const n=this.gn=56,g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*6),3).setUsage(T.DynamicDrawUsage));g.setAttribute('color',new T.BufferAttribute(new Float32Array(n*8),4).setUsage(T.DynamicDrawUsage));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*4),2));const I=[];for(let i=0;i<n-1;i++)I.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);g.setIndex(I);
    const at=tex(cv(64,128,(g)=>{g.fillStyle='#fff';g.beginPath();g.moveTo(32,10);g.lineTo(62,58);g.lineTo(62,108);g.lineTo(32,60);g.lineTo(2,108);g.lineTo(2,58);g.fill()}),true);
    this.guide=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,map:at,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));this.guide.frustumCulled=false;this.guide.renderOrder=2;this.scene.add(this.guide);
  }
  updateGuide(car,on){this.guide.visible=on;if(!on)return;const t=this.track,g=this.guide.geometry,p=g.attributes.position,c=g.attributes.color,u=g.attributes.uv,n=this.gn,o={};const i0=car.q.near+3;
    let v=car.speed;for(let k=0;k<n;k++){const i=(i0+k)%t.n,d=t.line[i];t.at(i*t.ds,d,o);const w=.95,nx=o.tz,nz=-o.tx,y=o.y+.075;p.setXYZ(k*2,o.x+nx*w,y,o.z+nz*w);p.setXYZ(k*2+1,o.x-nx*w,y,o.z-nz*w);
      // ここまでにブレーキしたら間に合うか
      const vb=Math.sqrt(Math.max(0,v*v-2*11*k*t.ds)),e=v-t.vmax[i],f=clamp(e/9+.15,0,1);const r=lerp(.12,1,smooth(0,.45,f)),G=lerp(.78,.16,smooth(.35,1,f)),b=lerp(1,.12,smooth(0,.4,f));const a=.92*smooth(0,6,k)*(1-smooth(n*.6,n-1,k));c.setXYZW(k*2,r,G,b,a);c.setXYZW(k*2+1,r,G,b,a);const s=(i0+k)*t.ds/4;u.setXY(k*2,0,s);u.setXY(k*2+1,1,s)}
    p.needsUpdate=c.needsUpdate=u.needsUpdate=true}
  makeWalls(){
    const t=this.track,th=this.th,wl=t.wall+.1;
    if(th.night){const m=new T.MeshStandardMaterial({color:'#2b3166',roughness:.45,envMapIntensity:1.2}),gl=(c)=>new T.MeshBasicMaterial({color:c,fog:true});
      for(const s of[1,-1]){const F=a=>s>0?a:a.map(p=>[-p[0],p[1],p[2]]).reverse();this.ribbon(F([[wl+.35,-.3,0],[wl+.35,1.05,0],[wl+.05,1.05,0],[wl,-.05,0]].reverse()),m,{step:1});this.ribbon(F([[wl+.03,.96,0],[wl+.01,.74,0]].reverse()).reverse?F([[wl-.01,.72,0],[wl+.03,.96,0]]):0,gl(s>0?'#36e0ff':'#ff4fb0'),{shadow:false}).material.side=T.DoubleSide}
      return}
    const wt=tex(cv(256,64,(g)=>{g.fillStyle=th.wallC[0];g.fillRect(0,0,256,64);if(this.id==='umi'){g.fillStyle=th.wallC[1];g.fillRect(0,40,256,24);g.fillStyle='#ffd21f';g.fillRect(0,34,256,6)}else{g.fillStyle='#b83225';for(let i=0;i<4;i++)g.fillRect(i*64,0,8,64);g.fillStyle=th.wallC[1];g.fillRect(0,24,256,12)}}),true);wt.rotation=Math.PI/2;wt.center.set(.5,.5);
    const m=new T.MeshLambertMaterial({map:wt,side:T.DoubleSide});
    for(const s of[1,-1]){const mm=this.ribbon([[s*(wl+.15),-.1,0],[s*wl,.95,1],[s*(wl+.3),.98,1.0],[s*(wl+.35),-.5,0]],m,{vlen:8});mm.castShadow=false}
  }
  makeStart(){
    const t=this.track,w=t.hw,k=new Kit(),th=this.th;
    const lt=tex(cv(512,96,(g)=>{for(let y=0;y<4;y++)for(let x=0;x<21;x++){g.fillStyle=(x+y)%2?'#16141d':'#ffffff';g.fillRect(x*24.4,y*24,24.4,24)}}));
    const o=t.at(0,0),ln=new T.Mesh(new T.PlaneGeometry(w*2,2.2),new T.MeshStandardMaterial({map:lt,roughness:.7,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));ln.rotation.set(-Math.PI/2,0,o.yaw);ln.position.set(o.x,o.y+.05,o.z);ln.receiveShadow=true;this.scene.add(ln);
    const gm=new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.85,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});const gk=[];for(let i=0;i<8;i++){const p=t.at(-(5+i*7.5)+2,(i%2?-1:1)*2.6);for(const [a,b,c,d] of[[0,0,2.6,.14],[-1.23,-.6,.14,1.2],[1.23,-.6,.14,1.2]]){const g=new T.PlaneGeometry(c,d).rotateX(-Math.PI/2).translate(a,0,b).rotateY(p.yaw).translate(p.x,p.y+.055,p.z);gk.push(g.toNonIndexed())}}
    for(const g of gk){g.setAttribute('color',new T.BufferAttribute(new Float32Array(18).fill(1),3))}this.scene.add(new T.Mesh(merge(gk),gm));
    // ゲート
    const G=new T.Group(),H=8.2,W=t.wall+1.4;for(const s of[1,-1]){k.add('a',box(1.1,H+1.2,1.1),'#ffd21f',{p:[s*W,H/2,0]});k.add('a',box(1.5,.7,1.5),'#23202c',{p:[s*W,.2,0]});k.add('a',sph(.75),'#f23b3b',{p:[s*W,H+1.1,0]})}
    k.add('a',box(W*2+1.1,2.3,.7),'#23202c',{p:[0,H-.6,0]});const gt=new T.Mesh(k.geo('a'),new T.MeshStandardMaterial({vertexColors:true,roughness:.5}));gt.castShadow=true;G.add(gt);
    const bt=tex(cv(1536,164,(g,w,h)=>{g.fillStyle='#ffd21f';g.fillRect(0,0,w,h);for(let i=0;i<2;i++)for(let x=0;x<9;x++)for(let y=0;y<4;y++)if((x+y)%2){g.fillStyle='#16141d';g.fillRect(i?w-(x+1)*41:x*41,y*41,41,41)}g.fillStyle='#16141d';g.font='112px "Dela Gothic One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('ぴよグランプリ',w/2,h/2+6)}));
    for(const s of[0,1]){const b=new T.Mesh(new T.PlaneGeometry(W*2-.6,1.95),new T.MeshBasicMaterial({map:bt,toneMapped:false,color:th.night?'#ffffff':'#f2f2f2'}));b.position.set(0,H-.6,s?.37:-.37);b.rotation.y=s?0:Math.PI;G.add(b)}
    // 信号
    this.lights=[];for(let i=0;i<4;i++){const m=new T.MeshBasicMaterial({color:'#40202a'});for(const z of[-.42]){const b=new T.Mesh(sph(.42,18,12),m);b.position.set((1.5-i)*1.15,H-2.35,z);G.add(b)}this.lights.push(m)}const hb=new T.Mesh(box(5.2,1.15,.5),new T.MeshStandardMaterial({color:'#16141d',roughness:.5}));hb.position.set(0,H-2.35,-.1);G.add(hb);
    G.position.set(o.x,o.y,o.z);G.rotation.y=o.yaw;this.scene.add(G);
    // 観客席
    if(this.id!=='x')this.stands();
  }
  signal(n){const C=['#40202a','#ff2d3f','#28e07a'];this.lights.forEach((m,i)=>m.color.set(n===9?C[2]:i<n?C[1]:C[0]))}
  stands(){
    const t=this.track,k=new Kit(),ppl=[],cols=['#ffd21f','#f23b4e','#3f8fe0','#48b36b','#f58a2c','#ffffff','#ff8fb0','#8f6fe0'];
    const place=(i,side,len)=>{const p=t.at(i*t.ds,side*(t.wall+4.5)),y=p.y-.4,m=new T.Matrix4().makeRotationY(p.yaw+(side>0?0:Math.PI)).setPosition(p.x,y,p.z);
      // 進む向き=+z、外側=+x
      const L=len;for(let r=0;r<5;r++){k.add('a',box(1.5,.8*(r+1)+.8,L),r%2?'#e8eaf0':'#d5dae4',{p:[r*1.45,.4*(r+1),0],m});for(let z=-L/2+.6;z<L/2-.4;z+=.92)if(rnd()<.88){const v=new T.Vector3(r*1.45,.8*(r+1)+.42,z+rr(-.12,.12)).applyMatrix4(m);ppl.push([v,p.yaw+(side>0?-Math.PI/2:Math.PI/2),cols[rnd()*8|0]])}}
      for(const z of[-L/2,0,L/2])k.add('a',cyl(.12,.12,7.4,8),'#f3f4f8',{p:[6.9,3.7,z],m});k.add('a',box(8.6,.22,L+1.4),this.th.night?'#6a4fd0':'#f23b4e',{p:[3.0,7.2,0],r:[0,0,.10],m});k.add('a',box(8.7,.10,1.2),'#ffffff',{p:[3.0,7.36,L/2-1.6],r:[0,0,.10],m});k.add('a',box(8.7,.10,1.2),'#ffffff',{p:[3.0,7.36,-L/2+1.6],r:[0,0,.10],m})};
    const n=t.n;for(const [i,s,l] of this.id==='momiji'?[[-14,1,20],[20,1,20],[-2,-1,18]]:[[-22,1,26],[8,1,26],[-8,-1,26],[24,-1,24]])if(!this.bridge(i))place((i+n)%n,s,l);
    const m=new T.Mesh(k.geo('a'),new T.MeshLambertMaterial({vertexColors:true}));this.scene.add(m);
    // お客さん（まるい どうぶつ）
    const pk=new Kit();pk.add('a',sph(1,8,5),'#ffffff',{p:[0,.32,0],s:[.30,.38,.27]});pk.add('a',sph(1,8,6),'#ffe9d2',{p:[0,.80,0],s:[.27,.25,.25]});for(const s of[1,-1]){pk.add('a',sph(1,5,3),'#ffe9d2',{p:[s*.18,1.02,0],s:[.09,.11,.06]});pk.add('a',sph(1,4,3),'#23202c',{p:[s*.10,.83,.225],s:[.035,.045,.03]})}
    const im=new T.InstancedMesh(pk.geo('a'),this.wob(new T.MeshLambertMaterial({vertexColors:true}),'hop'),ppl.length),M=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),c=new T.Color();ppl.forEach((p,i)=>{q.setFromAxisAngle(up,p[1]);M.compose(p[0],q,new T.Vector3(1.15,1.15,1.15));im.setMatrixAt(i,M);im.setColorAt(i,c.set(p[2]))});this.scene.add(im);
  }
  // 頂点シェーダーでゆらす
  wob(m,kind,amt=1){m.onBeforeCompile=s=>{s.uniforms.uT=this.uT=this.uT||{value:0};s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef USE_INSTANCING
      float ph=instanceMatrix[3].x*1.7+instanceMatrix[3].z*2.3;
      #else
      float ph=0.;
      #endif
      ${kind==='hop'?'transformed.y+=abs(sin(uT*5.2+ph))*.24;transformed.x+=sin(uT*2.6+ph)*.05*position.y;':`transformed.x+=sin(uT*1.6+ph)*.035*${amt.toFixed(2)}*position.y;transformed.z+=cos(uT*1.3+ph)*.025*${amt.toFixed(2)}*position.y;`}`)};m.customProgramCacheKey=()=>kind+amt;return m}
  inst(kit,list,o={}){const g=kit.geo('a');o.mat=o.mat||this.wob(new T.MeshLambertMaterial({vertexColors:true}),'sway',o.sway??1);
    if(o.blob){this.blobs=this.blobs||[];for(const p of list)this.blobs.push([p[0],p[1],p[2],o.blob*p[4]])}
    const cell=new Map();for(const p of list){const k=Math.floor(p[0]/190)+','+Math.floor(p[2]/190);(cell.get(k)||cell.set(k,[]).get(k)).push(p)}for(const l of cell.values())this.inst1(g,l,o)}
  inst1(g,list,o){const m=new T.InstancedMesh(g,o.mat||this.wob(new T.MeshLambertMaterial({vertexColors:true}),'sway',o.sway??1),list.length),M=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),c=new T.Color();
    list.forEach((p,i)=>{q.setFromAxisAngle(up,p[3]);M.compose(new T.Vector3(p[0],p[1],p[2]),q,new T.Vector3(p[4],p[4]*(p[5]||1),p[4]));m.setMatrixAt(i,M);if(p[6])m.setColorAt(i,c.set(p[6]))});m.castShadow=!!o.shadow;m.computeBoundingSphere();this.scene.add(m);(this.chunks=this.chunks||[]).push(m);return m}
  flushBlobs(){if(!this.blobs)return;const bt=tex(cv(64,64,g=>{const q=g.createRadialGradient(32,32,4,32,32,32);q.addColorStop(0,'rgba(10,14,30,.62)');q.addColorStop(1,'rgba(10,14,30,0)');g.fillStyle=q;g.fillRect(0,0,64,64)}));
    const m=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:bt,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),this.blobs.length),M=new T.Matrix4(),n=new T.Vector3(),q=new T.Quaternion(),up=new T.Vector3(0,1,0);
    this.blobs.forEach((b,i)=>{const h=this.hAt,e=2;n.set(h(b[0]-e,b[2])-h(b[0]+e,b[2]),2*e,h(b[0],b[2]-e)-h(b[0],b[2]+e)).normalize();q.setFromUnitVectors(up,n);M.compose(new T.Vector3(b[0]-this.sd.x*b[3]*.4,b[1]+.22,b[2]-this.sd.z*b[3]*.4),q,new T.Vector3(b[3],1,b[3]));m.setMatrixAt(i,M)});this.scene.add(m)}
  scatter(n,min,max,sc,o={}){const L=[],t=this.track;let g=0;while(L.length<n&&g++<n*30){const i=rnd()*t.n|0,s=rnd()<.5?1:-1,d=t.wall+min+(max-min)*Math.pow(rnd(),o.pow||1.6),p=t.at(i*t.ds,s*d);if(this.dist(p.x,p.z)<t.wall+min-1.5||this.bridge(i))continue;const y=this.hAt(p.x,p.z);if(y<(o.ymin??1.6))continue;if(o.gap&&L.some(q=>(q[0]-p.x)**2+(q[2]-p.z)**2<o.gap*o.gap))continue;L.push([p.x,y-.15,p.z,rnd()*6.28,rr(sc[0],sc[1]),rr(.9,1.15),o.cols?o.cols[rnd()*o.cols.length|0]:0])}return L}
  along(step,d,o={}){const t=this.track,L=[];for(let i=0;i<t.n;i+=step)for(const s of o.side||[1,-1]){if(o.skip&&o.skip(i))continue;const p=t.at(i*t.ds,s*(t.wall+d));L.push([p.x,p.y+(o.y||-.4),p.z,p.yaw+(s>0?0:Math.PI),o.s||1])}return L}
  // カーブの矢印かんばん
  signs(){const t=this.track,c=cv(128,64,g=>{g.fillStyle=this.th.night?'#ff4fb0':'#ffd21f';g.fillRect(0,0,128,64);g.fillStyle='#16141d';for(const x of[14,72]){g.beginPath();g.moveTo(x,8);g.lineTo(x+20,8);g.lineTo(x+42,32);g.lineTo(x+20,56);g.lineTo(x,56);g.lineTo(x+22,32);g.fill()}}),tx=tex(c),k=[],pl=new T.PlaneGeometry(2.6,1.3);let last=-99;
    for(let i=0;i<t.n;i++){if(Math.abs(t.k[i])>.0165&&i-last>=5&&!this.inR(t.def.tunnel,i)){last=i;const s=t.k[i]>0?-1:1,p=t.at(i*t.ds,s*(t.wall+1.2));// 右カーブ(k<0)は外側=左(+)
        const g=pl.clone();if(t.k[i]>0){const u=g.attributes.uv;for(let j=0;j<4;j++)u.setX(j,1-u.getX(j))}g.rotateY(p.yaw+Math.PI+(s>0?.55:-.55)).translate(p.x,p.y+1.75,p.z);const q=g.toNonIndexed();q.setAttribute('color',new T.BufferAttribute(new Float32Array(18).fill(1),3));k.push(q)}}
    const m=new T.Mesh(merge(k),this.th.night?new T.MeshBasicMaterial({map:tx,side:T.DoubleSide}):new T.MeshLambertMaterial({map:tx,side:T.DoubleSide}));this.scene.add(m)}

  // ---------------- うみかぜサーキット ----------------
  umi(){
    const t=this.track,s=this.scene;
    // やしの木
    let k=new Kit();k.add('a',tube([[0,0,0],[.25,2.4,0],[.9,5.0,0]],.24,10,u=>1.25-u*.6),'#a9764a');for(let i=0;i<9;i++){const a=i/9*6.283,c=Math.cos(a),q=Math.sin(a);const L=tube([[.9,5,0],[.9+c*1.2,5.7,q*1.2],[.9+c*2.5,5.2,q*2.5],[.9+c*3.3,3.9,q*3.3]],.34,5,u=>.25+1.0*Math.sin(Math.PI*Math.min(1,.1+u*.9)),5);k.add('a',L,(x,y)=>y>5.2?'#6fd05a':'#3f9e46',{s:[1,1,1]})}for(const p of[[.75,4.8,.25],[1.1,4.75,-.15],[.8,4.75,-.25]])k.add('a',sph(.21,8,6),'#7a4a2a',{p});
    this.inst(k,this.scatter(150,3,60,[.9,1.45],{gap:5}),{blob:2.6,sway:.5});
    // まるい木
    k=new Kit();k.add('a',cyl(.22,.3,1.8,8),'#8a5f3d',{p:[0,.9,0]});for(const [x,y,z,r] of[[0,2.9,0,1.5],[.8,2.4,.4,1.0],[-.8,2.5,-.3,1.05],[.1,3.9,-.1,1.0]])k.add('a',sph(r,9,6),(a,b)=>b>3.2?'#8fdc62':b>2.2?'#5fbb4d':'#3f9545',{p:[x,y,z]});
    this.inst(k,this.scatter(230,6,150,[.9,1.9],{gap:4,pow:1.1}),{blob:2.4,sway:.4});
    // 花
    k=new Kit();for(let i=0;i<5;i++){const a=i*1.256+.3,x=Math.cos(a)*.4,z=Math.sin(a)*.4,h=.55+.2*(i%3);k.add('a',cone(.05,h,3),'#a8f08a',{p:[x,h/2,z]});k.add('a',cone(.2,.16,6),'#ffffff',{p:[x,h,z],r:[Math.PI,0,0]});k.add('a',cone(.07,.08,4),'#ffd21f',{p:[x,h+.1,z]})}
    this.inst(k,this.scatter(520,.8,16,[.9,1.5],{cols:['#ffffff','#ff8fb0','#ffd21f','#ff6f61','#c79bff'],pow:1.2}),{sway:.6});
    // 白い家
    k=new Kit();k.add('a',box(8,6,7),'#fffdf6',{p:[0,3,0]});k.add('a',box(8.6,.5,7.6),'#ffffff',{p:[0,6.1,0]});k.add('a',cyl(2.2,2.2,3,16),'#fffdf6',{p:[-1.4,7.4,0]});k.add('a',new T.SphereGeometry(2.25,18,9,0,6.3,0,1.57),'#2f7fd6',{p:[-1.4,8.8,0]});for(const x of[-2.4,0,2.4])for(const y of[1.8,4.4]){k.add('a',box(1.1,1.4,.1),'#3b8ad8',{p:[x,y,3.55]});k.add('a',box(1.1,1.4,.1),'#3b8ad8',{p:[x,y,-3.55]})}k.add('a',box(5.6,.15,1.6),'#ff7a59',{p:[0,3.05,4.2],r:[.25,0,0]});
    this.inst(k,this.scatter(26,18,80,[.9,1.5],{gap:16}),{blob:6,mat:new T.MeshLambertMaterial({vertexColors:true})});
    // 風車
    const wm=new T.MeshLambertMaterial({vertexColors:true}),bl=[];k=new Kit();for(let i=0;i<3;i++)k.add('a',box(.55,7.5,.14),'#ffffff',{p:[Math.sin(i*2.094)*3.9,Math.cos(i*2.094)*3.9,0],r:[0,0,-i*2.094]});k.add('a',sph(.6),'#f23b4e',{});const bg=k.geo('a');k=new Kit();k.add('a',cyl(.35,.75,17,12),'#ffffff',{p:[0,8.5,0]});const tg=k.geo('a');
    for(const p of this.scatter(8,34,110,[1,1.5],{gap:40})){const a=new T.Mesh(tg,wm);a.position.set(p[0],p[1],p[2]);a.scale.setScalar(p[4]);const b=new T.Mesh(bg,wm);b.position.set(0,17,.9);a.add(b);a.rotation.y=.7;s.add(a);bl.push(b)}this.upd.push(time=>bl.forEach((b,i)=>b.rotation.z=time*1.1+i));
    // 気球
    const cs=[['#f23b4e','#ffffff'],['#ffd21f','#3f8fe0'],['#ff8fb0','#fff3b0'],['#48b36b','#ffffff'],['#8f6fe0','#ffd21f']],bs=[];cs.forEach((c,i)=>{const k=new Kit();k.add('a',new T.SphereGeometry(5,24,16),(x,y,z)=>Math.floor((Math.atan2(x,z)+3.15)/6.284*12)%2?c[0]:c[1],{s:[1,1.12,1]});k.add('a',cyl(2.2,.9,2.6,16),c[0],{p:[0,-5.6,0]});k.add('a',box(1.5,1.2,1.5),'#a9764a',{p:[0,-8.6,0]});const m=new T.Mesh(k.geo('a'),wm);const q=t.at(t.len*(.06+i*.19),(i%2?-1:1)*(70+i*9));m.position.set(q.x,42+i*7,q.z);s.add(m);bs.push([m,m.position.y])});this.upd.push(time=>bs.forEach((b,i)=>{b[0].position.y=b[1]+Math.sin(time*.4+i*2)*2.2;b[0].rotation.y=time*.08+i}));
    // 灯台・ヨット・くじら
    k=new Kit();for(let i=0;i<5;i++)k.add('a',cyl(2.7-i*.28,2.98-i*.28,4,20),i%2?'#f23b4e':'#ffffff',{p:[0,2+i*4,0]});k.add('a',cyl(2.1,2.1,.4,20),'#23202c',{p:[0,20.2,0]});k.add('a',cyl(1.1,1.1,2,14),'#ffe98a',{p:[0,21.3,0]});k.add('a',cone(1.7,1.8,18),'#f23b4e',{p:[0,23.2,0]});const lh=new T.Mesh(k.geo('a'),wm),lp=t.at(t.len*.93,-58);lh.position.set(lp.x,Math.max(1,this.hAt(lp.x,lp.z))-1,lp.z);s.add(lh);
    k=new Kit();k.add('a',sph(1,14,8),'#ffffff',{p:[0,.2,0],s:[1.2,.8,3.6]});k.add('a',cyl(.08,.08,8,6),'#a9764a',{p:[0,4,0]});const tri=(a,b,c)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...a,...c,...b],3));g.computeVertexNormals();return g};k.add('a',tri([0,8,.1],[0,1,.1],[.3,1,3.2]),'#ff7a59');k.add('a',tri([0,7,-.1],[0,1,-.1],[.2,1,-2.4]),'#ffffff');
    const bt=[];for(let i=0;i<26;i++){const a=rnd()*6.283,r=this.c.r*rr(1.35,1.9);bt.push([this.c.x+Math.cos(a)*r,0,this.c.z+Math.sin(a)*r,rnd()*6.28,rr(1,2.2)])}for(let i=0;i<7;i++){const p=t.at(t.len*rr(.805,.88),(rnd()<.5?1:-1)*rr(26,56));if(this.hAt(p.x,p.z)<-2)bt.push([p.x,0,p.z,rnd()*6,rr(.8,1.2)])}this.inst(k,bt,{mat:wm});
    // 水族館トンネル
    this.aqua(t.def.tunnel[0]);this.bunting(20,['#f23b4e','#ffd21f','#3f8fe0','#48b36b','#ffffff']);this.flushBlobs();
  }
  aqua(r){const t=this.track,a=Math.floor(r[0]*t.n),b=Math.ceil(r[1]*t.n),R=t.wall+.6,pr=[];for(let i=0;i<=14;i++){const u=i/14*Math.PI;pr.push([Math.cos(u)*R,Math.sin(u)*R*.72,i/14])}
    const m=new T.MeshStandardMaterial({color:'#38b6ec',transparent:true,opacity:.34,roughness:.05,side:T.DoubleSide,envMapIntensity:1.4,depthWrite:false});this.ribbon(pr,m,{from:a,to:b,step:2,shadow:false}).renderOrder=3;
    const k=new Kit(),rib=tor(R+.15,.24,Math.PI,28);for(let i=a;i<=b;i+=9){const p=t.at(i*t.ds,0);k.add('a',rib,i===a||i+9>b?'#ff7a59':'#ffffff',{p:[p.x,p.y-.1,p.z],r:[0,p.yaw,0],s:[1,.74,i===a||i+9>b?3:1]})}const rm=new T.Mesh(k.geo('a'),new T.MeshLambertMaterial({vertexColors:true}));rm.castShadow=true;this.scene.add(rm);
    // 泳ぐ魚
    const f=new Kit();f.add('a',sph(1,12,8),'#ffffff',{s:[.22,.42,.8]});f.add('a',cone(.4,.6,4),'#ffffff',{p:[0,0,-.95],r:[Math.PI/2,0,0],s:[.3,1,1]});for(const s of[1,-1])f.add('a',sph(.08,6,5),'#16141d',{p:[s*.19,.1,.48]});const n=44,im=new T.InstancedMesh(f.geo('a'),new T.MeshLambertMaterial({vertexColors:true}),n),o=[],c=new T.Color();for(let i=0;i<n;i++){o.push([rr(a,b)*t.ds,rr(.18,.82)*Math.PI,rr(R+1.6,R+6),rr(2,6)*(rnd()<.5?1:-1),rr(.8,2.2),rnd()*6]);im.setColorAt(i,c.set(['#ff8a1f','#ffd21f','#ff6f91','#7be0ff','#b48bff'][i%5]))}this.scene.add(im);const M=new T.Matrix4(),q=new T.Quaternion(),E=new T.Euler(),P={},L=(b-a)*t.ds;im.frustumCulled=false;
    this.upd.push(time=>{o.forEach((v,i)=>{const s=a*t.ds+(((v[0]-a*t.ds+time*v[3])%L)+L)%L,ds=Math.cos(v[1])*v[2];t.at(s,ds,P);q.setFromEuler(E.set(0,P.yaw+(v[3]>0?0:Math.PI)+Math.sin(time*5+v[5])*.22,0));M.compose(new T.Vector3(P.x,P.y+Math.sin(v[1])*v[2]*.78+Math.sin(time+v[5])*.5,P.z),q,new T.Vector3(v[4],v[4],v[4]));im.setMatrixAt(i,M)});im.instanceMatrix.needsUpdate=true})}
  // 三角の旗
  bunting(n,cols){const t=this.track,k=[],c=new T.Color();const tri=(p,a,col)=>{const g=new T.BufferGeometry(),w=.55,h=1.0,x=Math.cos(a)*w,z=-Math.sin(a)*w;g.setAttribute('position',new T.Float32BufferAttribute([p[0]-x,p[1],p[2]-z,p[0],p[1]-h,p[2],p[0]+x,p[1],p[2]+z],3));g.computeVertexNormals();c.set(col);g.setAttribute('color',new T.Float32BufferAttribute([c.r,c.g,c.b,c.r,c.g,c.b,c.r,c.g,c.b],3));g.setAttribute('uv',new T.Float32BufferAttribute(new Array(6).fill(0),2));k.push(g)};
    const pk=new Kit();for(const i of[-34,40,64]){const p0=t.at(i*t.ds,t.wall+1),p1=t.at(i*t.ds,-t.wall-1);for(const p of[p0,p1])pk.add('a',cyl(.13,.16,9,8),'#ffffff',{p:[p.x,p.y+4,p.z]});for(let j=1;j<n;j++){const u=j/n;tri([lerp(p0.x,p1.x,u),lerp(p0.y,p1.y,u)+8.3-Math.sin(u*Math.PI)*1.5,lerp(p0.z,p1.z,u)],p0.yaw,cols[j%cols.length])}}
    this.scene.add(new T.Mesh(merge(k),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})),new T.Mesh(pk.geo('a'),new T.MeshLambertMaterial({vertexColors:true})))}

  // ---------------- もみじとうげ ----------------
  momiji(){
    const t=this.track,s=this.scene,lm=new T.MeshLambertMaterial({vertexColors:true});
    let k=new Kit();k.add('a',tube([[0,0,0],[.1,1.2,.05],[0,2.4,0]],.26,8,u=>1.2-u*.4),'#6b4630');for(const [x,y,z,r] of[[0,3.6,0,1.55],[1.1,2.9,.4,1.05],[-1.0,3.0,.5,1.1],[.1,3.0,-1.1,1.0],[-.3,4.6,-.1,1.0]])k.add('a',new T.IcosahedronGeometry(r,1),(a,b)=>b>4.2?'#ffffff':b>3?'#f2e0d8':'#c9a8a0',{p:[x,y,z]});
    this.inst(k,this.scatter(430,2.6,95,[.95,1.9],{gap:3.6,cols:['#e8432e','#f0712a','#f7a823','#d92b3a','#ffc93a','#e8582e'],pow:1.35}),{blob:2.4,sway:.35});
    k=new Kit();k.add('a',cyl(.2,.3,1.6,7),'#5b3c2a',{p:[0,.8,0]});for(let i=0;i<4;i++)k.add('a',cone(1.7-i*.34,2.4,9),(a,b)=>b>1.4+i*1.35+.6?'#4f8a4a':'#2f6a3e',{p:[0,2.4+i*1.35,0]});
    this.inst(k,this.scatter(260,14,170,[1.1,2.2],{gap:5,pow:1}),{blob:2,sway:.2});
    // 石どうろう
    k=new Kit();k.add('a',cyl(.42,.5,.3,6),'#9a958c',{p:[0,.15,0]});k.add('a',cyl(.16,.2,1.0,8),'#a8a298',{p:[0,.8,0]});k.add('a',cyl(.36,.3,.2,6),'#9a958c',{p:[0,1.4,0]});k.add('a',box(.42,.42,.42),'#ffe2a0',{p:[0,1.7,0]});k.add('a',cone(.62,.42,6),'#8c877e',{p:[0,2.12,0]});k.add('a',sph(.1,8,6),'#8c877e',{p:[0,2.38,0]});this.inst(k,this.along(24,1.8,{skip:i=>this.inR(t.def.tunnel,i)}),{mat:lm});
    // 千本鳥居
    const [r0,r1]=t.def.tunnel[0],a=Math.floor(r0*t.n),b=Math.ceil(r1*t.n);k=new Kit();const W=t.wall+.9;for(const x of[1,-1]){k.add('a',cyl(.36,.42,8.2,12),'#e0402a',{p:[x*W,3.9,0],r:[0,0,x*.02]});k.add('a',cyl(.52,.56,.9,12),'#23202c',{p:[x*W,.2,0]})}k.add('a',box(W*2+2.6,.55,.62),'#e0402a',{p:[0,6.6,0]});k.add('a',box(W*2+4,.55,.8),'#e0402a',{p:[0,8.1,0]});k.add('a',box(W*2+4.6,.32,1.05),'#23202c',{p:[0,8.5,0]});k.add('a',box(1.1,1.2,.3),'#ffd98a',{p:[0,7.35,0]});
    const L=[];for(let i=a;i<=b;i+=5){const p=t.at(i*t.ds,0);L.push([p.x,p.y-.2,p.z,p.yaw,1])}this.inst(k,L,{mat:lm,shadow:true});
    // 五重塔
    k=new Kit();k.add('a',box(9,1,9),'#b8b0a4',{p:[0,.5,0]});for(let i=0;i<5;i++){const w=6.4-i*.75,y=1+i*3.3;k.add('a',box(w,2.3,w),'#f6ead2',{p:[0,y+1.15,0]});for(const x of[-1,1])for(const z of[-1,1])k.add('a',box(.3,2.3,.3),'#d9402f',{p:[x*w/2,y+1.15,z*w/2]});k.add('a',cone((w+3.4)*.75,1.3,4),'#3a4250',{p:[0,y+2.9,0],r:[0,.785,0]});k.add('a',box(w+.8,.16,w+.8),'#d9402f',{p:[0,y+2.2,0]})}k.add('a',cyl(.09,.14,4.4,6),'#d8b04a',{p:[0,19.5,0]});const pg=k.geo('a');for(const [f,d] of[[.12,-46],[.47,-44],[.80,42]]){const p=t.at(f*t.len,d),m=new T.Mesh(pg,lm);m.position.set(p.x,this.hAt(p.x,p.z)-.8,p.z);m.rotation.y=p.yaw;m.scale.setScalar(1.25);s.add(m)}
    // 茶屋と赤いかさ
    k=new Kit();k.add('a',box(8,3,5),'#7a5236',{p:[0,1.5,0]});k.add('a',box(7,1.6,.1),'#fff3dc',{p:[0,1.7,2.55]});k.add('a',box(9.6,.3,4.2),'#4a4038',{p:[0,3.7,1.7],r:[.42,0,0]});k.add('a',box(9.6,.3,4.2),'#4a4038',{p:[0,3.7,-1.7],r:[-.42,0,0]});for(let i=-2;i<=2;i++)k.add('a',box(1.2,1,.06),i%2?'#2f5a8c':'#d9402f',{p:[i*1.35,2.65,2.75]});k.add('a',cone(2.0,.7,14),'#e0402a',{p:[6.2,2.8,2.4]});k.add('a',cyl(.06,.06,2.8,6),'#6b4630',{p:[6.2,1.4,2.4]});k.add('a',box(2.4,.4,1),'#d9402f',{p:[6.2,.5,2.4]});
    this.inst(k,[[.03,34],[.30,-30],[.40,28],[.60,-30],[.90,30],[.97,-32]].map(([f,d])=>{const p=t.at(f*t.len,d);return[p.x,this.hAt(p.x,p.z)-.3,p.z,p.yaw+(d>0?-1.57:1.57),1.2]}),{mat:lm,blob:7});
    // ちょうちん
    k=new Kit();k.add('a',sph(1,12,8),(x,y)=>Math.abs(y)>.36?'#23202c':'#ff5a3a',{s:[.42,.55,.42]});const lm2=new T.MeshLambertMaterial({vertexColors:true,emissive:'#ff5a2a',emissiveIntensity:.35}),ll=[],pk=new Kit();for(const i of[-34,44,66]){const p0=t.at(i*t.ds,t.wall+1),p1=t.at(i*t.ds,-t.wall-1);for(const p of[p0,p1])pk.add('a',cyl(.13,.16,9,8),'#6b4630',{p:[p.x,p.y+4,p.z]});for(let j=1;j<11;j++){const u=j/11;ll.push([lerp(p0.x,p1.x,u),lerp(p0.y,p1.y,u)+7.9-Math.sin(u*Math.PI)*1.2,lerp(p0.z,p1.z,u),0,1])}}this.inst(k,ll,{mat:lm2});s.add(new T.Mesh(pk.geo('a'),lm));
    this.leaves=true;this.flushBlobs();
  }

  // ---------------- ほしぞらシティ ----------------
  hoshi(){
    const t=this.track,s=this.scene,lm=new T.MeshLambertMaterial({vertexColors:true});
    const wt=(c1,c2)=>tex(cv(128,256,(g,w,h)=>{g.fillStyle='#000';g.fillRect(0,0,w,h);for(let y=8;y<h-8;y+=16)for(let x=8;x<w-8;x+=16){const v=rnd();if(v<.62){g.fillStyle=v<.38?c1:c2;g.globalAlpha=rr(.45,1);g.fillRect(x,y,9,10)}g.globalAlpha=1}}),true);
    const styles=[['#4a4f96','#ffd98a','#fff3cf'],['#3b3f80','#7be0ff','#d6f4ff'],['#5a4490','#ff9fd0','#ffe0f0']];
    const unit=new T.BoxGeometry(1,1,1).translate(0,.5,0);
    const spots=this.scatter(210,11,150,[1,1],{gap:15,pow:1.15});const groups=[[],[],[]];spots.forEach((p,i)=>groups[i%3].push(p));
    const caps=[];groups.forEach((G,gi)=>{const m=new T.MeshLambertMaterial({color:styles[gi][0],emissive:'#ffffff',emissiveMap:wt(styles[gi][1],styles[gi][2]),emissiveIntensity:1.15});
      m.onBeforeCompile=q=>{q.vertexShader=q.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
        #ifdef USE_INSTANCING
        vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vec2 uvs=abs(normal.y)>.5?vec2(0.):vec2(uv.x*floor((abs(normal.x)>.5?sc.z:sc.x)/2.+.5)/8.,uv.y*floor(sc.y/2.6+.5)/16.);vEmissiveMapUv=uvs;
        #endif`)};m.customProgramCacheKey=()=>'bld';
      const im=new T.InstancedMesh(unit,m,G.length),M=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0);G.forEach((p,i)=>{const d=this.dist(p[0],p[2]),h=rr(9,22)+smooth(20,90,d)*rr(6,52),w=rr(8,13),dd=rr(8,13);const near=t.locate(p[0],p[2],-1,{});q.setFromAxisAngle(up,Math.atan2(near.tx,near.tz));M.compose(new T.Vector3(p[0],p[1]-1,p[2]),q,new T.Vector3(w,h,dd));im.setMatrixAt(i,M);if(i%3===0)caps.push([p[0],p[1]+h-1,p[2]])});this.scene.add(im)});
    // 屋上の赤い灯
    const cm=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(caps.flatMap(c=>[c[0],c[1]+1.4,c[2]]),3)),new T.PointsMaterial({color:'#ff5060',size:3.2,map:glow(),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));s.add(cm);this.upd.push(time=>cm.material.opacity=.5+.5*Math.sin(time*2.2));
    // ネオンかんばん
    const words=[['ラーメン','#ff5a3a'],['カラオケ','#ff4fb0'],['ぴよでんき','#36e0ff'],['ゲーム','#b48bff'],['すし','#ffd21f'],['ボウリング','#6dff9e'],['おでん','#ff8a1f'],['ぷりん堂','#ffe27a'],['くじら湯','#5fb4ff'],['ねこカフェ','#ff8fc8']];const nk=[];
    const atlas=tex(cv(512,1280,(g)=>words.forEach(([w,c],i)=>{const y=i*128;g.fillStyle='#120d2c';g.fillRect(0,y,512,128);g.strokeStyle=c;g.lineWidth=7;g.shadowColor=c;g.shadowBlur=22;g.strokeRect(16,y+16,480,96);g.fillStyle='#fff';g.font='62px "Dela Gothic One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=4;g.strokeText(w,256,y+68,440);g.fillText(w,256,y+68,440);g.shadowBlur=0})));
    let n=0;const psts=new Kit();for(let i=14;i<t.n;i+=19){if(this.bridge(i)||this.inR(t.def.tunnel,i))continue;const sd=n%2?1:-1,p=t.at(i*t.ds,sd*(t.wall+3.2)),w=n%words.length;const g=new T.PlaneGeometry(6.4,1.6),u=g.attributes.uv;for(let j=0;j<4;j++)u.setY(j,1-(w+1-u.getY(j))/10);g.rotateY(p.yaw+Math.PI+(sd>0?.45:-.45)).translate(p.x,p.y+4.4+(n%3)*.8,p.z);const q=g.toNonIndexed();q.setAttribute('color',new T.BufferAttribute(new Float32Array(18).fill(1),3));nk.push(q);psts.add('a',cyl(.14,.14,6,6),'#4a4f86',{p:[p.x,p.y+2,p.z]});n++}
    s.add(new T.Mesh(merge(nk),new T.MeshBasicMaterial({map:atlas,side:T.DoubleSide,toneMapped:false})),new T.Mesh(psts.geo('a'),lm));
    // 街灯と、ぬれた路面にのびる光
    let k=new Kit();k.add('a',cyl(.10,.15,8,8),'#5a60a0',{p:[0,4,0]});k.add('a',cyl(.07,.07,2.6,6),'#5a60a0',{p:[-1.2,7.9,0],r:[0,0,1.45]});const lp=this.along(13,.9);this.inst(k,lp,{mat:lm});
    const lampP=[],rf=[];lp.forEach((p,i)=>{const x=p[0]-Math.cos(p[3])*2.5,z=p[2]+Math.sin(p[3])*2.5;lampP.push(x,p[1]+8.0,z);const a=t.locate(p[0],p[2],-1,{}),sd=Math.sign(a.d),o=t.at(a.s,sd*(t.hw-2.2));rf.push([o.x,o.y+.09,o.z,o.yaw,i,t.sl[o.i],o.bank])});
    s.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lampP,3)),new T.PointsMaterial({color:'#ffe2a8',size:5.2,map:glow(),transparent:true,depthWrite:false,blending:T.AdditiveBlending})));
    const rm=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:glow(),transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.55,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}),rf.length),M=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),c=new T.Color();rf.forEach((r,i)=>{q.setFromEuler(new T.Euler(-Math.atan(r[5]),r[3],-Math.atan(r[6]),'YXZ'));M.compose(new T.Vector3(r[0],r[1],r[2]),q,new T.Vector3(6.5,1,11));rm.setMatrixAt(i,M);rm.setColorAt(i,c.set(['#ffd9a0','#ff7ac0','#6fe6ff'][i%3]))});s.add(rm);
    // ネオンの輪トンネル
    {const [a,b]=t.def.tunnel[0].map(f=>Math.floor(f*t.n)),cs=['#36e0ff','#7b7bff','#ff4fb0','#ffd21f'],R=t.wall+1,ms=cs.map(c=>new T.MeshBasicMaterial({color:c})),rg=tor(R,.2,Math.PI,36);let j=0;for(let i=a;i<=b;i+=4){const p=t.at(i*t.ds,0),m=new T.Mesh(rg,ms[j%4]);m.position.set(p.x,p.y,p.z);m.rotation.y=p.yaw;m.scale.y=.72;s.add(m);j++}this.upd.push(time=>ms.forEach((m,i)=>m.color.set(cs[i]).multiplyScalar(.45+.75*Math.pow(.5+.5*Math.sin(time*6-i*1.57),2))));}
    // つり橋
    {const [a,b]=this.bridgeR,k=new Kit(),lt=[];const tw=[.22,.78];const H=26,W=t.wall+1.3;const P=u=>t.at((a+(b-a)*u)*t.ds,0);for(const u of tw){const p=P(u);for(const x of[1,-1])k.add('a',box(1.3,H+14,1.6),'#7b83e0',{p:[p.x+Math.cos(p.yaw)*W*x,p.y+H/2-7,p.z-Math.sin(p.yaw)*W*x],r:[0,p.yaw,0]});for(const y of[9.5,H-1])k.add('a',box(W*2,1.1,1.1),'#7b83e0',{p:[p.x,p.y+y,p.z],r:[0,p.yaw,0]})}
      for(const x of[1,-1])for(let i=0;i<=80;i++){const u=i/80,e=t.at((a+(b-a)*u)*t.ds,W*x);let y;if(u<tw[0])y=lerp(1.5,H,(u/tw[0])**1.6);else if(u>tw[1])y=lerp(1.5,H,((1-u)/(1-tw[1]))**1.6);else{const v=(u-.5)/(tw[1]-.5);y=lerp(4,H,v*v)}lt.push(e.x,e.y+y,e.z);if(i%4===0)k.add('a',cyl(.045,.045,y,4),'#9aa2ff',{p:[e.x,e.y+y/2,e.z]})}
      const tm=new T.Mesh(k.geo('a'),new T.MeshLambertMaterial({vertexColors:true,emissive:'#3a3f9c',emissiveIntensity:.5}));s.add(tm);s.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lt,3)),new T.PointsMaterial({color:'#9fe8ff',size:2.4,map:glow(),transparent:true,depthWrite:false,blending:T.AdditiveBlending})))}
    // 観覧車
    {const G=new T.Group(),R=30,k=new Kit();k.add('a',tor(R,.45,6.3,48),'#ff4fb0');k.add('a',tor(R*.7,.25,6.3,40),'#36e0ff');for(let i=0;i<12;i++)k.add('a',cyl(.16,.16,R*2,5),'#8f8fff',{r:[0,0,i*Math.PI/12]});const w=new T.Mesh(k.geo('a'),new T.MeshBasicMaterial({vertexColors:true}));G.add(w);const gd=[];for(let i=0;i<16;i++){const m=new T.Mesh(sph(1.7,12,9),new T.MeshBasicMaterial({color:['#ffd21f','#ff6f91','#6dff9e','#7be0ff'][i%4]}));G.add(m);gd.push(m)}const st=new Kit();for(const x of[1,-1])st.add('a',cyl(.7,.9,40,8),'#7b83e0',{p:[x*9,-17,0],r:[0,0,x*.48]});G.add(new T.Mesh(st.geo('a'),lm));const p=t.at(t.len*.985,-88);G.position.set(p.x,40,p.z);G.rotation.y=p.yaw+.5;s.add(G);this.upd.push(time=>{w.rotation.z=time*.10;gd.forEach((m,i)=>{const a=time*.10+i/16*6.283;m.position.set(Math.cos(a)*R,Math.sin(a)*R-1.2,0)})})}
    this.upd.push(()=>0);
  }
  tick(time,dt,f){if(this.uT)this.uT.value=time;const far=this.th.fogD[1]+20;for(const m of this.chunks||[]){const b=m.boundingSphere;m.visible=Math.hypot(b.center.x-f.x,b.center.z-f.z)-b.radius<far}this.sky.position.set(f.x,0,f.z);for(const u of this.upd)u(time);
    const st=.5,x=Math.round(f.x/st)*st,z=Math.round(f.z/st)*st;this.sun.target.position.set(x,f.y,z);this.sun.position.set(x+this.sd.x*80,f.y+this.sd.y*80,z+this.sd.z*80)}
  dispose(){this.scene.traverse(o=>{if(o.userData.keep)return;o.geometry?.dispose?.();const m=o.material;if(m&&!o.userData.car)(Array.isArray(m)?m:[m]).forEach(k=>{for(const p of['map','emissiveMap','normalMap'])k[p]?.dispose?.();k.dispose()})});this.env.dispose();this.sun.shadow.map?.dispose()}
}
let _g;export function glow(){if(_g)return _g;_g=tex(cv(64,64,g=>{const q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.25,'rgba(255,255,255,.55)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64)}));_g.dispose=()=>{};return _g}
