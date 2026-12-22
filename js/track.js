// コースの形と、理想の走行ライン（計算だけ。絵は world.js）
// 座標: y が上。 d は中心線から左が＋。 yaw は +z が 0 で左回りが＋。
export const G = 9.8;
export const STEP = 2;

export const COURSES = [
  {
    id: 'umi', name: 'うみかぜサーキット', sub: '海ぞいの高速コース', level: 1, hw: 7.5, run: 7,
    pts: [ // x, z, 高さ
      [0,-60,3],[0,60,3],[0,180,3],[6,290,4],[42,372,7],[120,398,11],[196,360,14],[214,282,14],[186,214,12],[196,146,10],
      [262,112,8],[340,128,7],[408,176,8],[474,160,9],[500,92,8],[476,24,6],[412,-6,5],[340,-22,5],[300,-78,5],[322,-150,5],
      [318,-226,4],[250,-268,3],[166,-262,3],[84,-272,3],[22,-232,3],[2,-160,3]],
    tunnel: [[.262,.318]], bridge: [[.80,.885]], bumps: [],
  },
  {
    id: 'momiji', name: 'もみじとうげ', sub: '上って下るヘアピンの山道', level: 2, hw: 6.4, run: 4,
    pts: [
      [0,-70,10],[0,30,10],[2,140,11],[30,226,14],[104,254,19],[164,214,24],[164,140,28],[128,82,32],[146,26,35],[206,22,38],
      [240,74,41],[238,150,45],[256,226,48],[318,250,48],[364,208,45],[360,140,40],[318,92,36],[318,34,32],[372,0,28],[392,-60,24],
      [352,-108,21],[284,-96,19],[222,-74,17],[172,-106,15],[176,-166,13],[142,-218,11],[76,-226,10],[20,-196,10],[2,-140,10]],
    tunnel: [[.545,.60]], bridge: [], bumps: [[.055,14,1.15],[.735,14,1.3]],
  },
  {
    id: 'hoshi', name: 'ほしぞらシティ', sub: '夜の街をかけぬける超高速コース', level: 3, hw: 7.5, run: 3.2,
    pts: [
      [0,-120,4],[0,0,4],[0,130,4],[0,260,4],[14,340,4],[70,376,4],[150,376,5],[214,352,7],[238,292,9],[288,252,10],[352,270,10],
      [410,316,10],[478,300,10],[506,230,12],[508,140,17],[508,40,19],[508,-60,17],[504,-146,12],[466,-204,9],[396,-212,7],[346,-176,6],[330,-112,5],
      [282,-72,4],[222,-96,4],[200,-160,4],[178,-232,4],[116,-268,4],[44,-262,4],[6,-212,4]],
    tunnel: [[.255,.30]], bridge: [[.475,.655]], bumps: [[.115,15,1.3]],
  },
];

const cr = (a,b,c,d,t)=>{const t2=t*t,t3=t2*t;return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3)};
export const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};

function blurRing(a, sig) {
  const n=a.length, r=Math.ceil(sig*3), k=[]; let s=0;
  for(let i=-r;i<=r;i++){const w=Math.exp(-i*i/(2*sig*sig));k.push(w);s+=w}
  const o=new Float64Array(n);
  for(let i=0;i<n;i++){let v=0;for(let j=-r;j<=r;j++)v+=a[(i+j+n*4)%n]*k[j+r];o[i]=v/s}
  return o;
}

export class Track {
  constructor(def) {
    this.def=def;
    const P=def.pts, m=P.length, raw=[];
    for(let i=0;i<m;i++){const a=P[(i+m-1)%m],b=P[i],c=P[(i+1)%m],d=P[(i+2)%m];
      for(let j=0;j<40;j++){const t=j/40;raw.push([cr(a[0],b[0],c[0],d[0],t),cr(a[2],b[2],c[2],d[2],t),cr(a[1],b[1],c[1],d[1],t)])}}
    const cum=[0];for(let i=1;i<=raw.length;i++){const a=raw[i-1],b=raw[i%raw.length];cum.push(cum[i-1]+Math.hypot(b[0]-a[0],b[2]-a[2]))}
    const tot=cum[raw.length], N=Math.round(tot/STEP);
    this.n=N;this.len=tot;this.ds=tot/N;
    let x=new Float64Array(N),y=new Float64Array(N),z=new Float64Array(N);
    let j=0;for(let i=0;i<N;i++){const s=i*this.ds;while(cum[j+1]<s)j++;const t=(s-cum[j])/(cum[j+1]-cum[j]),a=raw[j],b=raw[(j+1)%raw.length];
      x[i]=lerp(a[0],b[0],t);y[i]=lerp(a[1],b[1],t);z[i]=lerp(a[2],b[2],t)}
    // なめらかにする（曲がり具合の急な変化をなくす）
    x=blurRing(x,3.5);z=blurRing(z,3.5);y=blurRing(y,9);
    for(const b of def.bumps||[]){for(let i=0;i<N;i++){let e=((i/N-b[0]+1.5)%1-.5)*tot;y[i]+=b[2]*Math.exp(-e*e/(2*b[1]*b[1]))}}
    this.x=x;this.y=y;this.z=z;
    this.tx=new Float64Array(N);this.tz=new Float64Array(N);this.sl=new Float64Array(N);
    let k=new Float64Array(N);
    for(let i=0;i<N;i++){const a=(i+N-1)%N,b=(i+1)%N;const dx=x[b]-x[a],dz=z[b]-z[a],h=Math.hypot(dx,dz);this.tx[i]=dx/h;this.tz[i]=dz/h;this.sl[i]=(y[b]-y[a])/h}
    for(let i=0;i<N;i++){const a=(i+N-1)%N,b=(i+1)%N;k[i]=(this.tz[a]*this.tx[b]-this.tx[a]*this.tz[b])/(2*this.ds)}
    this.k=blurRing(k,2); // ＋が左コーナー
    this.bank=blurRing(this.k.map(v=>clamp(v*3.2,-.11,.11)),8); // 内側が低い
    this.hw=def.hw;this.wall=def.hw+def.run;
    this.makeLine();
  }
  makeLine() {
    const N=this.n,st=3,M=Math.floor(N/st),lim=this.hw-1.35,d=new Float64Array(M);
    const X=i=>this.x[i*st]+this.tz[i*st]*d[i],Z=i=>this.z[i*st]-this.tx[i*st]*d[i];
    for(let gap of [12,6,3,1]) for(let it=0;it<500;it++) for(let q=0;q<M;q++){const i=q,
      a2=(i-2*gap+4*M)%M,a=(i-gap+4*M)%M,b=(i+gap)%M,b2=(i+2*gap)%M;
      const nx=this.tz[i*st],nz=-this.tx[i*st];
      // 4次の差分を小さくする = 曲がりをいちばんゆるく
      const gx=(4*(X(a)+X(b))-X(a2)-X(b2))/6-this.x[i*st],gz=(4*(Z(a)+Z(b))-Z(a2)-Z(b2))/6-this.z[i*st];
      d[i]=clamp(d[i]+.9*((gx*nx+gz*nz)-d[i]),-lim,lim)}
    let L=new Float64Array(N);for(let i=0;i<N;i++){const f=i/st,a=Math.floor(f)%M,b=(a+1)%M;L[i]=lerp(d[a],d[b],f-Math.floor(f))}
    this.line=blurRing(L,3);
    const lx=i=>this.x[(i+N)%N]+this.tz[(i+N)%N]*this.line[(i+N)%N],lz=i=>this.z[(i+N)%N]-this.tx[(i+N)%N]*this.line[(i+N)%N];
    let kk=new Float64Array(N);const g=3;
    for(let i=0;i<N;i++){const ax=lx(i)-lx(i-g),az=lz(i)-lz(i-g),bx=lx(i+g)-lx(i),bz=lz(i+g)-lz(i);const la=Math.hypot(ax,az),lb=Math.hypot(bx,bz);
      kk[i]=(az*bx-ax*bz)/(la*lb)/((la+lb)/2)}
    this.lk=blurRing(kk,2);
    this.vmax=this.profile(16.2,13.5,60);
  }
  profile(lat,brk,top) {
    const N=this.n,v=new Float64Array(N);
    for(let i=0;i<N;i++){const lt=lat+Math.abs(this.bank[i])*G*(this.bank[i]*this.lk[i]>0?1:-1);v[i]=Math.min(top,Math.sqrt(lt/Math.max(1e-4,Math.abs(this.lk[i]))))}
    for(let p=0;p<2;p++)for(let i=N-1;i>=0;i--){const n=v[(i+1)%N],u=clamp(v[i]*v[i]*Math.abs(this.lk[i])/lat,0,1),b=brk*Math.sqrt(Math.max(.12,1-u*u));v[i]=Math.min(v[i],Math.sqrt(n*n+2*b*this.ds))}
    return v;
  }
  // 位置→コース上の場所。 h は前回の番号
  locate(px,pz,h,out) {
    const N=this.n;let bi=h,bd=1e18;
    const lo=h<0?0:-12,hi=h<0?N:12;
    for(let o=lo;o<hi;o++){const i=((h<0?0:h)+o+N)%N,dx=px-this.x[i],dz=pz-this.z[i],q=dx*dx+dz*dz;if(q<bd){bd=q;bi=i}}
    let f=(px-this.x[bi])*this.tx[bi]+(pz-this.z[bi])*this.tz[bi], i=bi;
    if(f<0){i=(bi+N-1)%N;f=(px-this.x[i])*this.tx[i]+(pz-this.z[i])*this.tz[i]}
    const t=clamp(f/this.ds,0,1),j=(i+1)%N;
    let tx=lerp(this.tx[i],this.tx[j],t),tz=lerp(this.tz[i],this.tz[j],t);const q=Math.hypot(tx,tz);tx/=q;tz/=q;
    const cx=lerp(this.x[i],this.x[j],t),cz=lerp(this.z[i],this.z[j],t);
    out.i=i;out.near=bi;out.t=t;out.s=(i+t)*this.ds;out.d=(px-cx)*tz-(pz-cz)*tx;out.tx=tx;out.tz=tz;
    out.bank=lerp(this.bank[i],this.bank[j],t);out.slope=lerp(this.sl[i],this.sl[j],t);
    out.y=lerp(this.y[i],this.y[j],t)-out.d*out.bank;
    return out;
  }
  at(s,d,out={}) {
    const N=this.n;s=((s%this.len)+this.len)%this.len;const f=s/this.ds,i=Math.floor(f)%N,j=(i+1)%N,t=f-Math.floor(f);
    const tx=lerp(this.tx[i],this.tx[j],t),tz=lerp(this.tz[i],this.tz[j],t);
    out.tx=tx;out.tz=tz;out.x=lerp(this.x[i],this.x[j],t)+tz*d;out.z=lerp(this.z[i],this.z[j],t)-tx*d;
    out.bank=lerp(this.bank[i],this.bank[j],t);out.y=lerp(this.y[i],this.y[j],t)-d*out.bank;out.yaw=Math.atan2(tx,tz);out.i=i;return out;
  }
}
