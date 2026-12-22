// けむり・火花・タイヤあと・スピード線
import * as T from 'three';
import { clamp } from './track.js';
import { glow } from './world.js';
export class Fx{
  constructor(scene,fogC){this.n=420;const n=this.n;this.p=new Float32Array(n*3);this.c=new Float32Array(n*4);this.s=new Float32Array(n);this.d=Array.from({length:n},()=>({l:0}));this.i=0;
    const g=this.g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(this.p,3).setUsage(T.DynamicDrawUsage));g.setAttribute('aC',new T.BufferAttribute(this.c,4).setUsage(T.DynamicDrawUsage));g.setAttribute('aS',new T.BufferAttribute(this.s,1).setUsage(T.DynamicDrawUsage));
    this.m=new T.ShaderMaterial({uniforms:{t:{value:glow()},h:{value:500}},vertexShader:'attribute vec4 aC;attribute float aS;varying vec4 v;uniform float h;void main(){v=aC;vec4 q=modelViewMatrix*vec4(position,1.);gl_PointSize=min(aS*h/-q.z,h*.6);gl_Position=projectionMatrix*q;}',fragmentShader:'uniform sampler2D t;varying vec4 v;void main(){float a=texture2D(t,gl_PointCoord).a*v.a;if(a<.01)discard;gl_FragColor=vec4(v.rgb,a);\n#include <colorspace_fragment>\n}',transparent:true,depthWrite:false});
    const q=new T.Points(g,this.m);q.frustumCulled=false;q.renderOrder=5;scene.add(q);
    // タイヤあと
    this.sn=700;this.sp=new Float32Array(this.sn*12);this.sa=new Float32Array(this.sn*16);const sg=this.sg=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(this.sp,3).setUsage(T.DynamicDrawUsage));sg.setAttribute('color',new T.BufferAttribute(this.sa,4).setUsage(T.DynamicDrawUsage));const I=[];for(let i=0;i<this.sn;i++)I.push(i*4,i*4+1,i*4+2,i*4+1,i*4+3,i*4+2);sg.setIndex(I);this.si=0;
    const sm=new T.Mesh(sg,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));sm.frustumCulled=false;sm.renderOrder=1;scene.add(sm);
    // スピード線
    const L=this.ln=70;this.lp=new Float32Array(L*6);this.ld=Array.from({length:L},()=>({a:Math.random()*6.28,r:1.4+Math.random()*2.6,z:-Math.random()*30}));const lg=this.lg=new T.BufferGeometry();lg.setAttribute('position',new T.BufferAttribute(this.lp,3).setUsage(T.DynamicDrawUsage));this.lm=new T.LineBasicMaterial({color:'#ffffff',transparent:true,opacity:0,depthTest:false,fog:false,blending:T.AdditiveBlending});this.lines=new T.LineSegments(lg,this.lm);this.lines.frustumCulled=false;this.lines.renderOrder=9}
  add(x,y,z,vx,vy,vz,life,s0,s1,col,a=1,g=0,dr=1){const i=this.i=(this.i+1)%this.n,d=this.d[i];this.p[i*3]=x;this.p[i*3+1]=y;this.p[i*3+2]=z;Object.assign(d,{vx,vy,vz,l:life,L:life,s0,s1,a,g,dr});_c.set(col);this.c[i*4]=_c.r;this.c[i*4+1]=_c.g;this.c[i*4+2]=_c.b}
  smoke(x,y,z,vx,vz,col='#ffffff',a=.35){const r=()=>Math.random()-.5;this.add(x+r()*.4,y+.2,z+r()*.4,vx*.25+r()*2,1+Math.random()*1.4,vz*.25+r()*2,.55+Math.random()*.5,.9,3.4,col,a,0,1.5)}
  sparks(x,y,z,vx,vz,n=10,col='#ffd98a'){for(let i=0;i<n;i++)this.add(x,y+.5,z,vx*.6+(Math.random()-.5)*12,2+Math.random()*6,vz*.6+(Math.random()-.5)*12,.3+Math.random()*.4,.36,.05,col,1,18,.4)}
  confetti(x,y,z,n=60){const C=['#ffd21f','#f23b4e','#3f8fe0','#48b36b','#ff8fb0','#ffffff'];for(let i=0;i<n;i++){const a=Math.random()*6.28,s=4+Math.random()*9;this.add(x,y,z,Math.cos(a)*s,5+Math.random()*9,Math.sin(a)*s,2.2+Math.random()*1.6,.5,.4,C[i%6],1,8,1.6)}}
  skid(k,x0,y0,z0,x1,y1,z1,w,a){const i=this.si=(this.si+1)%this.sn,dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz)||1,nx=dz/l*w,nz=-dx/l*w,o=i*12,P=this.sp;P.set([x0+nx,y0,z0+nz,x0-nx,y0,z0-nz,x1+nx,y1,z1+nz,x1-nx,y1,z1-nz],o);for(let j=0;j<4;j++){this.sa.set([.05,.04,.06,a],i*16+j*4)}this.sg.attributes.position.needsUpdate=true;this.sg.attributes.color.needsUpdate=true}
  step(dt,h,inten){this.m.uniforms.h.value=h;const P=this.p,C=this.c;for(let i=0;i<this.n;i++){const d=this.d[i];if(d.l<=0){if(this.s[i]){this.s[i]=0;C[i*4+3]=0}continue}d.l-=dt;const k=1-d.l/d.L,f=1-Math.min(.9,d.dr*dt);d.vx*=f;d.vz*=f;d.vy=d.vy*f-d.g*dt;P[i*3]+=d.vx*dt;P[i*3+1]+=d.vy*dt;P[i*3+2]+=d.vz*dt;this.s[i]=d.s0+(d.s1-d.s0)*k;C[i*4+3]=d.a*(1-k)*(d.l>0?1:0)}
    this.g.attributes.position.needsUpdate=this.g.attributes.aC.needsUpdate=this.g.attributes.aS.needsUpdate=true;
    this.lm.opacity=clamp(inten*.42,0,.5);this.lines.visible=inten>.02;if(inten>.02){const L=this.lp;for(let i=0;i<this.ln;i++){const d=this.ld[i];d.z+=dt*(70+90*inten);if(d.z>-2){d.z=-26-Math.random()*8;d.a=Math.random()*6.28;d.r=1.6+Math.random()*3}const x=Math.cos(d.a)*d.r*1.5,y=Math.sin(d.a)*d.r;L.set([x,y,d.z,x,y,d.z-1.2-inten*2.4],i*6)}this.lg.attributes.position.needsUpdate=true}}
}
const _c=new T.Color();
