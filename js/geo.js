// 形をつくる小道具
import * as T from 'three';
const _c=new T.Color();
// 部品をためて、材質ごとに1つの形へまとめる（描く回数を減らす）
export class Kit {
  constructor(){this.g={}}
  add(mat,geo,color,o={}) {
    const g=geo.index?geo.toNonIndexed():geo.clone();
    const m=new T.Matrix4().compose(new T.Vector3(...(o.p||[0,0,0])),new T.Quaternion().setFromEuler(new T.Euler(...(o.r||[0,0,0]))),new T.Vector3(...(typeof o.s==='number'?[o.s,o.s,o.s]:o.s||[1,1,1])));
    if(o.m)m.premultiply(o.m);
    g.applyMatrix4(m);
    const n=g.attributes.position.count,c=new Float32Array(n*3),p=g.attributes.position;let c2,fd;
    for(let i=0;i<n;i++){let k=typeof color==='function'?color(p.getX(i),p.getY(i),p.getZ(i)):color;
      // {a,b,f,w}: f>0 の所を b 色、w>0 の所を窓にする。境目は画面の点ごとに決めるので、くっきりする
      if(k&&k.a!==undefined){if(!c2){c2=new Float32Array(n*3);fd=new Float32Array(n*4).fill(-1)}_c.set(k.b??k.a);c2.set([_c.r,_c.g,_c.b],i*3);fd.set([k.f??-1,k.w??-1,k.h??0,k.g??0],i*4);k=k.a}
      _c.set(k);c[i*3]=_c.r;c[i*3+1]=_c.g;c[i*3+2]=_c.b}
    g.setAttribute('color',new T.BufferAttribute(c,3));if(c2){g.setAttribute('color2',new T.BufferAttribute(c2,3));g.setAttribute('aF',new T.BufferAttribute(fd,4))}
    if(!g.attributes.uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2),2));
    (this.g[mat]=this.g[mat]||[]).push(g);return this;
  }
  mirror(mat,geo,color,o){this.add(mat,geo,color,o);const q={...o,p:[-(o.p[0]),o.p[1],o.p[2]],r:o.r?[o.r[0],-o.r[1],-o.r[2]]:undefined};return this.add(mat,geo,color,q)}
  geo(mat){return merge(this.g[mat]||[])}
  mats(){return Object.keys(this.g)}
}
export function merge(list){
  let n=0;for(const g of list)n+=g.attributes.position.count;
  const o=new T.BufferGeometry();
  for(const [k,s] of [['position',3],['normal',3],['color',3],['uv',2]]){const a=new Float32Array(n*s);let i=0;for(const g of list){a.set(g.attributes[k].array,i);i+=g.attributes[k].array.length}o.setAttribute(k,new T.BufferAttribute(a,s))}
  if(list.some(g=>g.attributes.aF)){const c=new Float32Array(n*3),f=new Float32Array(n*4).fill(-1);let i=0;for(const g of list){const q=g.attributes;if(q.aF){c.set(q.color2.array,i*3);f.set(q.aF.array,i*4)}i+=q.position.count}o.setAttribute('color2',new T.BufferAttribute(c,3));o.setAttribute('aF',new T.BufferAttribute(f,4))}
  return o;
}
// 断面をつないだ丸い形。 secs: [z, 半分の幅, 下のy, 上のy, 角ばり(2=楕円)]
export function loft(secs,rings=26,seg=28,round=.32){
  const Z0=secs[0][0],Z1=secs[secs.length-1][0],pos=[],idx=[],L=Z1-Z0;
  const at=z=>{let i=0;while(i<secs.length-2&&z>secs[i+1][0])i++;const a=secs[Math.max(0,i-1)],b=secs[i],c=secs[i+1],d=secs[Math.min(secs.length-1,i+2)],t=(z-b[0])/(c[0]-b[0]);
    return [1,2,3,4].map(k=>{const m0=i>0?(c[k]-a[k])/(c[0]-a[0])*(c[0]-b[0]):(c[k]-b[k]),m1=i<secs.length-2?(d[k]-b[k])/(d[0]-b[0])*(c[0]-b[0]):(c[k]-b[k]);const t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*b[k]+(t3-2*t2+t)*m0+(-2*t3+3*t2)*c[k]+(t3-t2)*m1})};
  for(let r=0;r<=rings;r++){const u=r/rings,z=Z0+L*(.5-.5*Math.cos(Math.PI*u));const [w,y0,y1,e]=at(z);
    const e0=Math.min(z-Z0,Z1-z),k=e0<round?Math.sqrt(Math.max(0,1-(1-e0/round)**2)):1,kk=.0+k;
    const h=(y1-y0)/2*(.25*(e0<=1e-6?0:1)+.75*kk)*(e0<=1e-6?0:1),ym=(y0+y1)/2,ww=w*(.35+.65*kk)*(e0<=1e-6?0:1);
    for(let s=0;s<seg;s++){const a=s/seg*Math.PI*2,c=Math.cos(a),q=Math.sin(a);pos.push(ww*Math.sign(c)*Math.abs(c)**(2/e),ym+h*Math.sign(q)*Math.abs(q)**(2/e),z)}}
  for(let r=0;r<rings;r++)for(let s=0;s<seg;s++){const a=r*seg+s,b=r*seg+(s+1)%seg,c=a+seg,d=b+seg;idx.push(a,b,c,b,d,c)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
export const sph=(r=1,a=20,b=14)=>new T.SphereGeometry(r,a,b);
export const cyl=(a,b,h,s=16)=>new T.CylinderGeometry(a,b,h,s);
export const cone=(r,h,s=16)=>new T.ConeGeometry(r,h,s);
export const box=(x,y,z)=>new T.BoxGeometry(x,y,z);
export const tor=(r,t,a=Math.PI*2,s=20)=>new T.TorusGeometry(r,t,8,s,a);
export const tube=(pts,r,seg=20,taper,R=10)=>{const c=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),g=new T.TubeGeometry(c,seg,r,R,false);
  if(taper){const p=g.attributes.position;for(let i=0;i<=seg;i++){const o=c.getPointAt(i/seg),k=taper(i/seg);for(let j=0;j<=R;j++){const q=i*(R+1)+j;p.setXYZ(q,o.x+(p.getX(q)-o.x)*k,o.y+(p.getY(q)-o.y)*k,o.z+(p.getZ(q)-o.z)*k)}}g.computeVertexNormals()}return g};
