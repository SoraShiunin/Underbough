/* V27 Birch Run: paper-bark scars and a bright regenerating northern grove.
 * Reference images are not assets: US Forest Service habitat and tree guide,
 * Betula papyrifera Fire Effects Information System and Figure 54.
 */
u27Register(2,(()=>{
  'use strict';
  const TAU=Math.PI*2;
  const add=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const tint=(a,f)=>a.map(n=>n*f);
  const vec=(a,b)=>a.map((v,i)=>v-b[i]);
  const unit=(p)=>{const s=Math.hypot(...p)||1;return p.map(n=>n/s)};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  // Match actual generated bank triangles and their interpolated shoulder seam.
  const ground=uNaturalBank();
  function leaf(mesh,p,a,w,h,leafTile,col,pitch){
    const dx=Math.cos(a),dz=Math.sin(a),nx=-dz,nz=dx;
    const u=(leafTile%2)*.5+.004,v=Math.floor(leafTile/2)*.5+.003,s=.493,layer=[];
    for(let i=0;i<3;i++){
      const d=(i-1)*w,depth=i===1?w*.16:0;
      const q=add(p,d*dx+depth*nx,(i-1)*h*.19,d*dz+depth*nz);
      layer.push([[...add(q,nx*pitch,h,nz*pitch),u+s*i*.5,v],
        [...add(q,-nx*pitch,-h,-nz*pitch),u+s*i*.5,v+s]]);
    }
    for(let i=0;i<2;i++)mesh.quad(layer[i][0],layer[i+1][0],layer[i+1][1],layer[i][1],10,col);
  }
  function trunk(m,axis,h,rad,phase,r,hero,dead=false){
    const cuts=hero?7:5,faces=hero?8:6;
    let last=null;
    const c=[.69+.06*r(),.68+.053*r(),.58+.048*r()];
    for(let i=0;i<=cuts;i++){
      const t=i/cuts,p=axis(t),dir=unit(vec(axis(Math.min(t+.021,1)),axis(Math.max(t-.021,0)))),
        E=unit(cross(dir,Math.abs(dir[1])<.84?[0,1,0]:[1,0,0])),F=cross(dir,E),row=[];
      const radius=rad*(dead?(1-.47*t):(1-t*.85))*(i===0?1.14:1);
      for(let j=0;j<faces;j++){
        const a=j*TAU/faces+phase,normal=E.map((v,k)=>v*Math.cos(a)+F[k]*Math.sin(a));
        const shape=1+.09*Math.sin(j*2.39+phase)*(1-.55*t);
        row.push([...p.map((v,k)=>v+normal[k]*radius*shape),...normal]);
      }
      if(i)for(let j=0;j<faces;j++){
        const K=(j+1)%faces,A=last[j].slice(0,3),B=row[j].slice(0,3),D=last[K].slice(0,3),C=row[K].slice(0,3);
        const first=i<=2?1-i*.38:0,knot=i===1&&j%3===0?.34:.22;
        const albedo=tint(c,.83+.14*r()+.16*Math.sin(j*1.79+i*.43)-knot*first);
        m.quad(A,B,C,D,0,albedo);
        // Dark, discontinuous horizontal lenticels, never full black bands.
        if(i<cuts&&r()<.83){
          const width=.24+.57*r(),where=.05+.13*r(),at=.16+.62*r(),rnd=.04+.08*r();
          const on=(u,v)=>mix(mix(A,D,u),mix(B,C,u),v);
          const raise=(p,l)=>p.map((v,k)=>v+row[j][k+3]*l);
          const p0=raise(on(where,at),.009),p1=raise(on(where+width,at+rnd*.11),.009),
            p2=raise(on(where+width*.88,at+rnd*.41),.010),p3=raise(on(where+.061,at+rnd*.59),.010);
          const col=hero?[.135+.078*r(),.132,.106]:[.229,.229,.173];
          m.tri(p0,p1,p2,0,col).tri(p0,p2,p3,0,col);
          if(hero&&i<4&&j%2&&r()<.68){
            const f=.17+.24*r(),g=.29+.42*r(),ym=.22+.54*r();
            const p=raise(on(f,ym),.008),q=raise(on(f+g,ym+.019),.048+.025*r()),
              z=raise(on(f+g*.67,ym+.09),.030),n=raise(on(f+.05,ym+.071),.009);
            m.tri(p,q,z,0,[.594,.548,.425],[.742,.680,.534],[.504,.430,.315]);
            m.tri(p,z,n,0,[.594,.548,.425],[.504,.430,.315],[.440,.379,.277]);
          }
        }
      }
      last=row;
    }
    if(dead){
      const tip=axis(1),inside=axis(.978);
      for(let j=0;j<faces;j++){
        const n=(j+1)%faces,a=last[j].slice(0,3),b=last[n].slice(0,3),
          c=mix(a,tip,.32),d=mix(b,tip,.32);
        m.quad(a,b,d,c,0,[.63,.536,.372]);
        m.tri(c,d,inside,0,[.413,.328,.200],[.449,.357,.220],[.245,.203,.147]);
      }
    }
  }
  function twig(m,p,q,radius,mul=1){
    const dir=unit(vec(q,p)),E=unit(cross(dir,Math.abs(dir[1])<.80?[0,1,0]:[1,0,0])),F=cross(dir,E);
    let at=[];
    for(let j=0;j<3;j++){
      const a=TAU*j/3,no=E.map((v,k)=>v*Math.cos(a)+F[k]*Math.sin(a));
      at.push(p.map((v,k)=>v+no[k]*radius));
    }
    for(let j=0;j<3;j++)m.tri(at[j],at[(j+1)%3],q,1,tint([.343,.273,.189],mul));
  }
  function birch(m,z,x,h,r,crowns,hero,side,young){
    const p=ground(z,x,-.09),a=r()*TAU,d=Math.cos(a),e=Math.sin(a),s=h*(.12+r()*.13),skew=side*(.33+.63*r());
    const axis=t=>add(p,skew*t+side*Math.abs(d*s*Math.sin(1.63*t)*t),h*t,e*s*Math.sin(1.74*t)*t);
    const radius=(.121+.103*r())*(hero?1.32:1),root=axis(0);
    trunk(m,axis,h,radius,a,r,hero);
    if(crowns)(crowns.wood??=[]).push([root,axis(.37),radius,radius*.81]);
    if(hero)for(let j=0;j<3;j++){
      const Q=j*2.39+a,dx=Math.cos(Q)*(radius*3.1),dz=Math.sin(Q)*(radius*3.1);
      twig(m,add(root,0,.37+.17*r(),0),ground(z+dz,x+dx,.015),radius*.41,1.10);
    }
    const N=hero?9:young?5:7;
    for(let i=0;i<N;i++){
      const f=i/(N-1),az=a+2.39*i+(r()-.5)*.51,
       p1=axis(.618+.317*f),w=h*(young?.128+.095*r():.17+.115*r())*(1-.59*f),dx=side>0?Math.max(-.27,Math.cos(az)):Math.min(.27,Math.cos(az)),dz=Math.sin(az),
        q=add(p1,dx*w,w*(.57+.39*r()),dz*w);
      const j=mix(p1,q,.56),color=[1.11+.19*r(),1.15+.16*r(),.67+.12*r()];
      twig(m,p1,j,radius*.29,.94);
      twig(m,j,q,radius*.18,1.08);
      leaf(m,q,az,w*.92,w*.61,1,color,w*.31);
      leaf(m,add(q,-dz*w*.28,-w*.31,dx*w*.28),az+1.24,w*.77,w*.51,1,tint(color,.94),w*.26);
      if(hero||i%3===1){
        const fork=add(q,-dz*w*.66,w*.062,dx*w*.66);
        twig(m,j,fork,radius*.151,1.04);
        leaf(m,fork,az-.86,w*.61,w*.49,1,tint(color,1.03),-w*.35);
      }
      if(crowns&&i%3===0)crowns.push([...q,az,w*.89,w*.64,w*.78]);
    }
  }
  function tallgrass(m,p,size,r){
    const turn=r()*TAU;
    for(let i=0;i<8;i++){
      const a=turn+i*2.399+(r()-.5)*.44,dx=Math.cos(a),dz=Math.sin(a),span=size*(.39+.74*r()),
        h=size*(.45+.70*r()),w=(.026+.032*r())*size,
        b=add(p,dx*span*.19,0,dz*span*.19),q=add(b,dx*span*.51,h*.71,dz*span*.51),
        top=add(b,dx*span,h*(.78+.18*r()),dz*span);
      const green=i%3===0?[.323,.309,.139]:[.321,.384,.176],tan=[.444,.418,.233];
      m.tri(add(b,w*dz,0,-w*dx),q,add(b,-w*dz,0,w*dx),3,tint(green,.75),green,tint(green,.72));
      m.tri(add(q,w*dz*.53,0,-w*dx*.53),top,add(q,-w*dz*.53,0,w*dx*.53),3,green,tan,green);
      if(i%3===0)m.tri(top,add(top,dx*.14,.12,dz*.14),add(top,-dz*.036,.055,dx*.036),3,tan,tint(tan,1.06),green);
    }
  }
  function deadfall(m,z,x,r,side){
    const reach=2.7+2.18*r(),run=(r()-.44)*1.69,phase=r()*TAU;
    const axis=t=>ground(z+reach*t,side<0?Math.min(-7.3,x+run*t):Math.max(uTrailCreek(z+reach*t)[1]+.35,x+run*t),.28+.18*Math.sin(t*2.55));
    trunk(m,axis,reach,.28+.075*r(),phase,r,true,true);
    for(let j=0;j<3;j++){
      const q=axis(.22+j*.21),a=phase+j*2.4,s=.46+.64*r();
      twig(m,q,add(q,Math.cos(a)*s*side,.36+.25*r(),Math.sin(a)*s),.067,.89);
    }
    for(let i=0;i<6;i++){
      const t=.1+.74*i/6,p=axis(t),w=.19+r()*.19;
      const a=add(p,-w,.218,-.22),b=add(p,w*.63,.24,-.20),q=add(p,.08,.23,.24);
      m.tri(a,b,q,4,[.23,.29,.12],[.19,.25,.109],[.31,.34,.15]);
      m.tri(a,q,add(p,-w*.71,.16,.28),4,[.23,.29,.12],[.31,.34,.15],[.17,.23,.116]);
    }
  }
  function near(m,index,seed,shade,crowns,room){
    const r=stream(seed^Math.imul(index+787,0x5529b6bd)),
       block=Math.floor(index/3),mark=stream(seed^Math.imul(block+71,0x78b27be1));
    const show=index===block*3+Math.floor(mark()*3),side=r()<.67?-1:1,
      z=index*16+3.1+r()*7.2,edge=(s,off)=>side<0?-7.38-off:uTrailCreek(s)[1]+.54+off;
    if(show&&room>=520){
      const x=edge(z,2.14+r()*.67);
      birch(m,z,x,9.7+r()*3.2,r,crowns,true,side,false);
      for(let i=0,n=2+Math.floor(r()*2);i<n&&room-m.triangles>=140;i++){
        const s=z+(i%2?1:-1)*(.59+r()*1.14),off=2.14+i*.73;
        birch(m,s,edge(s,off),4.6+r()*3.74,r,crowns,false,side,true);
      }
      if(r()<.73){const f=z-.93+r()*.74;u27Object(m,room,q=>deadfall(q,f,edge(f,.84+r()*.83),r,side));}
    }
    const n=show?10:4;
    for(let i=0;i<n;i++){
      const q=index*16+1.1+(i+r()*.68)*14.2/n;
      u27Object(m,room,part=>tallgrass(part,ground(q,edge(q,.30+r()*1.3),.015),.58+r()*.67,r));
    }
  }
  return {near};
})());
