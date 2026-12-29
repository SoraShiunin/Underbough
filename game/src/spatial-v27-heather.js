/* Heather Coast: short salt-scoured turf, gorse, and erosion-resistant slate reefs.
 * Photo references only: National Trust (Zennor Head, Lizard Peninsula) and
 * the Geological Survey, Hell's Mouth. All geometry is seeded and original. */
(() => {
  const TAU=Math.PI*2, mix=(a,b,t)=>a+(b-a)*t, tint=(a,f)=>a.map(v=>v*f);
  const c0=[.242,.288,.149],c1=[.37,.432,.206],c2=[.177,.221,.128],
    scruff=[.328,.301,.177],
    sl=[.387,.420,.411],quartz=[.544,.532,.478],shadow=[.247,.273,.268],gold=[.87,.635,.151];
  const lerp=(a,b,f)=>a.map((v,i)=>mix(v,b[i],f));
  function coord(z,x,s){return x*s<0?(s<0?-5.62:uTrailCreek(z)[1]+.58):(s<0?Math.min(x,-5.62):Math.max(x,uTrailCreek(z)[1]+.58));}
  const ground=uNaturalBank();
  function patchParams(index,seed){
    const r=stream(seed^Math.imul(index+340,412439)),base=index*16,a=[];
    // The positive bank is open surf. Colonies root on the windward slope.
    for(const side of [-1]) {
      const z=base+3+r()*8,edge=side<0?5.67:uTrailCreek(z)[1]+.63;
      let quality=r();a.push({side,z,x:side*(edge+1.6+r()*2.9),rz:3.1+r()*2.7,rx:1.75+r()*2.9,quality,seed:(r()*0x100000000)|0});
      if(r()<.88){const zz=base+11+r()*3;quality=r();a.push({side,z:zz,x:side*(edge+3.1+r()*4.1),rz:2.6+r()*2.6,rx:1.8+r()*2.15,quality,seed:(r()*0x100000000)|0});}
    }
    return a;
  }
  function turf(m,a,grade){
    const r=stream(a.seed),s=a.side,rings=grade===2?3:2,n=grade===2?16:9;
    const hue=lerp(c0,c1,a.quality*.58),pts=[],colors=[];
    // Wind and sparse soil make patch edges scalloped, not a row of polygons.
    const stretches=Array.from({length:n},(_,i)=>.68+r()*.32-(i%3===0?.12:0));
    const cap=(u,v)=>ground(a.z+v,coord(a.z+v,a.x+u,s),.055);
    const mid=cap(0,0); mid[1]+=.14;
    const spin=r()*TAU;
    for(let k=0;k<rings;k++){
      const radius=(k+1)/rings;pts[k]=[];colors[k]=[];
      for(let j=0;j<n;j++){
        const angle=j*TAU/n+spin,q=stretches[j]*radius,u=Math.cos(angle)*q*a.rx,v=Math.sin(angle)*q*a.rz;
        const p=cap(u,v);p[1]+=(1-radius)*(.135+r()*.155)+Math.max(0,Math.sin(j*1.6))* .078;
        pts[k][j]=p;const green=tint(lerp(hue,c2,r()*.34),.78+r()*.38);
        colors[k][j]=radius>.99?lerp(green,scruff,.57+r()*.24):green;
      }
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;m.tri(mid,pts[0][j],pts[0][i],3,hue,colors[0][j],colors[0][i]);
      for(let k=1;k<rings;k++){
        m.tri(pts[k-1][i],pts[k-1][j],pts[k][i],3,colors[k-1][i],colors[k-1][j],colors[k][i])
          .tri(pts[k-1][j],pts[k][j],pts[k][i],3,colors[k-1][j],colors[k][j],colors[k][i]);
      }
    }
    if(grade!==2)return;
    for(let j=0;j<21;j++){
      const f=r()*TAU,q=.16+.72*Math.sqrt(r()),z=a.z+Math.sin(f)*a.rz*q,x=coord(z,a.x+Math.cos(f)*a.rx*q,s);
      const p=ground(z,x,.127),h=.14+.26*r(),width=h*(.12+r()*.14),l=h*(.27+r()*.25),tone=lerp(c0,c1,r());
      for(let blade=0;blade<3;blade++){
        const ang=f+blade*TAU/3,wx=Math.cos(ang)*width,wz=Math.sin(ang)*width,dx=.35*l+Math.sin(ang)*l*.43,dz=l+Math.cos(ang)*l*.37;
        const b=[p[0]+wx,p[1]-.035,p[2]+wz],a=[p[0]-wx,p[1]-.035,p[2]-wz],
          l1=[p[0]+dx*.3+wx*.39,p[1]+h*.60,p[2]+dz*.26+wz*.39],r1=[p[0]+dx*.3-wx*.39,p[1]+h*.60,p[2]+dz*.26-wz*.39],tip=[p[0]+dx,p[1]+h,p[2]+dz];
        m.tri(a,b,l1,3,c2,c0,tone).tri(a,l1,r1,3,c2,tone,tone).tri(r1,l1,tip,3,tone,tone,lerp(tone,c1,.71));
      }
    }
  }
  function bush(m,z,x,seed,side,grade){
    const r=stream(seed),p=ground(z,coord(z,x,side),-.012),n=grade===2?7:5,pt=r()*TAU;
    const h=.55+.47*r(),wide=h*(1.17+.28*r()),spell=r(),s=.32+.32*r();
    for(let k=0;k<(grade===2?5:3);k++){
      const a=pt+k*2.39996,l=wide*(.19+.45*r()),q=[p[0]+Math.cos(a)*l+h*s*.15,p[1]+h*(.37+.20*r()),p[2]+Math.sin(a)*l+h*s*.42];
      const cap=[q[0]+h*s*.24,q[1]+h*(.14+.27*r()),q[2]+h*s*.43],ri=h*(.31+.22*r()),spoke=Array.from({length:n},(_,j)=>{
        const theta=a+j*TAU/n,w=ri*(.78+.22*r());
        return [q[0]+Math.cos(theta)*w,q[1]+(r()-.53)*ri*.44,q[2]+Math.sin(theta)*w];
      });
      const base=[q[0]-.17,q[1]-.55*h,q[2]-.26];
      for(let j=0;j<n;j++){
        const next=spoke[(j+1)%n],now=spoke[j],color=lerp(c2,c0,.28+.56*r());
        m.tri(now,next,base,3,c2,c2,tint(c2,.78)).tri(next,now,cap,3,color,color,tint(color,1.14));
        if(grade!==2||r()<.38)continue;
        const f=.28+.64*r(),b=now.map((v,i)=>mix(v,cap[i],f));b[0]+=Math.cos(a+j*TAU/n)*.029;b[1]+=.04;b[2]+=Math.sin(a+j*TAU/n)*.029;
        const w=.026+r()*.027,sun=spell>.63?[.623,.389,.561]:gold;
        m.tri([b[0]-w,b[1],b[2]],[b[0]+w,b[1],b[2]+w],[b[0],b[1]+w*1.37,b[2]-w*.37],3,tint(sun,.82),tint(sun,.93),sun);
      }
    }
  }
  // An erosion-resistant bed projects a ledge at a dipping angle. The ribs
  // follow one field, capped with turf, and end underground rather than float.
  function reef(m,a,grade,sample){
    const r=stream(a.seed),n=grade===2?13:grade===1?10:7,steps=grade===2?8:grade===1?6:5,front=[],top=[];
    const bend=(r()-.5)*.81,cut=.32+r()*.31,roll=r()*TAU;
    const cols=[shadow,sl,quartz,sl,shadow,sl,quartz,sl,sl];
    for(let j=0;j<=n;j++){
      const t=j/n,v=2*t-1,span=Math.sin(Math.PI*t)**.43,rib=.5*Math.sin(t*TAU*1.89+roll)+.27*Math.cos(t*TAU*4.43+roll*.67),
        gap=Math.exp(-((t-cut)**2)*170),z=a.z+v*a.rz;
      const offset=a.x+a.side*((.44*v+rib*.23+gap*.14)*a.rx),base=sample(z,offset);
      const height=a.h*(.50+span*(.46+.085*rib-.17*gap)),lip=height*span;
      front[j]=[];
      for(let k=0;k<=steps;k++){
        const f=k/steps,bench=k%3===0?-.082:k%3===1?.061:.021;
        const width=a.rx*(.21+.11*rib),xx=offset+a.side*(f*width+bench*width*span),
          p=uPoint(z+Math.sin(f*3.1)*span*rib*.63,xx,0);
        p[1]=base[1]-.34+f*(lip+rib*.16+v*bend*height);
        front[j][k]=p;
      }
      const raw=sample(z,offset+a.side*a.rx*(.82+.13*rib)),ridge=sample(z,offset+a.side*a.rx*(.59+.09*rib));
      ridge[1]=Math.max(ridge[1]-.22,front[j].at(-1)[1]-.14*a.h);raw[1]-=.33;
      top[j]=[ridge,raw];
    }
    const quad=(p,q,r,s,ca,cb,cc,cd,mat=7)=>m.tri(p,q,s,mat,ca,cb,cd).tri(q,r,s,mat,cb,cc,cd);
    for(let j=0;j<n;j++){
      const p=front[j],q=front[j+1],s=top[j],t=top[j+1],a1=tint(c0,.87+.19*Math.sin(j+roll));
      for(let k=0;k<steps;k++){
        const l=cols[Math.round(k*8/steps)],h=cols[Math.round((k+1)*8/steps)],d=.91+.115*Math.sin(j*2.07+k*.4+roll);
        if(a.side>0)quad(p[k],q[k],q[k+1],p[k+1],tint(l,d),l,h,tint(h,d));
        else quad(q[k],p[k],p[k+1],q[k+1],l,tint(l,d),tint(h,d),h);
      }
      if(a.side>0){
        quad(p[steps],q[steps],t[0],s[0],sl,quartz,a1,a1);
        quad(s[0],t[0],t[1],s[1],a1,a1,c2,c2,3);
      }else{
        quad(q[steps],p[steps],s[0],t[0],quartz,sl,a1,a1);
        quad(t[0],s[0],s[1],t[1],a1,a1,c2,c2,3);
      }
    }
  }
  function reefsAt(index,seed){
    const r=stream(seed^Math.imul(index+13,0x4ab561c1));
    if(r()>.44)return null;
    const z=index*16+6+r()*4,s=r()>.62?1:-1,edge=s<0?7.8:uTrailCreek(z)[1]+3.7;
    return {side:s,z,x:s*(edge+2.6+r()*4.7),rz:3.2+r()*3.2,rx:3.5+r()*3.9,h:.8+r()*1.8,seed:(r()*4294967296)|0};
  }
  function near(mesh,index,seed,shade,crowns,room){
    const params=patchParams(index,seed);
    for(const [i,p] of params.entries()){
      u27Object(mesh,room,q=>turf(q,p,2));
      if(i%2===0&&p.quality>.38)u27Object(mesh,room,q=>bush(q,p.z+.62,p.x+p.side*1.07,p.seed,p.side,2));
    }
    const a=reefsAt(index,seed);if(a)u27Object(mesh,room,q=>reef(q,a,2,ground));
  }
  function far(mesh,index,seed){
    const params=patchParams(index,seed);for(const [i,p] of params.entries())if(i%2===0)turf(mesh,p,0);
    const a=reefsAt(index,seed);if(a)reef(mesh,a,0,ground);
  }
  function valley(mesh,index,seed){
    const r=stream(seed^Math.imul(index+8,0xda710ee3));
    const at=(z,x)=>uPoint(z,x,uValleyRidge(z,x,seed)-.38);
    for(let j=0;j<2;j++){
      const side=j===0?1:-1,z=index*VALLEY_SECTION+8+r()*32;
      // The landform follows local terrain and south-west exposure, not a
      // global ocean plane that would slice across the endless course.
      reef(mesh,{z,side,x:side*(67+r()*22),rz:12+r()*8,rx:13+r()*10,h:4.7+r()*3.4,seed:(r()*4294967296)|0},1,at);
    }
  }
  u27Register(9,{near,far,valley});
})();
