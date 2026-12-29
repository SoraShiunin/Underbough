/* Alder carr: exposed, living coppice stools on firm bank toes, with young
 * sedge tussocks giving way to patchy reed/rush and sheltered floating leaves.
 * Form references: Woodland Trust "Wet woodland" and "Alder"; UK wet woodland
 * site photographs, not included. Mesh and field layouts are original. */
(()=>{
  const tau=Math.PI*2, add=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z],mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t),
    sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=v=>{const d=Math.hypot(...v)||1;return v.map(w=>w/d)},
    tint=(p,v)=>p.map(c=>c*v),bark=[.51,.469,.36],rootcol=[.307,.275,.205],olive=[.74,.94,.61];
  // P and Q exactly follow the production two-metre bank surface. For pads,
  // intersect only the four material-5 water strips; reject dry or edge-clipped pads.
  function ground(z,x,cache,water=false){
    const P=uPoint(z,x,terrainFloor(z,x)),s=Math.sign(x),k=Math.floor(z/2);
    if(water&&(s<0||(v26Rill(k*2)+v26Rill(k*2+2))*.5<=.22))return null;
    function row(v){const id=2*v+(s>0?1:0);let r=cache.get(id);if(!r)cache.set(id,r=uTrailBanks(2*v,s));return r}
    const A=row(k),B=row(k+1);
    function tri(a,b,c){const U=a[0]-c[0],V=b[0]-c[0],W=a[2]-c[2],Y=b[2]-c[2],det=U*Y-V*W;if(Math.abs(det)<1e-8)return;
      const X=P[0]-c[0],Z=P[2]-c[2],u=(X*Y-Z*V)/det,v=(Z*U-X*W)/det,w=1-u-v;
      if(Math.min(u,v,w)>-.00001)return u*a[1]+v*b[1]+w*c[1];}
    for(let i=water?4:0;i<(water?8:A.length-1);i++){
      const y=tri(A[i],B[i],B[i+1])??tri(A[i],B[i+1],A[i+1]);if(y!==undefined){P[1]=y;return P}}
    return water?null:P;
  }
  function bole(m,pts,rs,n,col,phase){
    let axis=unit(sub(pts.at(-1),pts[0])),u=unit(cross(axis,Math.abs(axis[1])<.84?[0,1,0]:[0,0,1])),v=cross(axis,u);
    const rings=pts.map((p,j)=>Array.from({length:n},(_,k)=>{
      const a=phase+tau*k/n,normal=u.map((x,i)=>x*Math.cos(a)+v[i]*Math.sin(a));
      const q=normal.map((x,i)=>p[i]+x*rs[j]*(1+.075*Math.cos(a*4.4+phase)));
      return [...q,k/n,j*.76,...normal]}));
    for(let j=1;j<pts.length;j++)for(let k=0;k<n;k++){
      const l=(k+1)%n;m.quad(rings[j-1][k],rings[j][k],rings[j][l],rings[j-1][l],1,tint(col,.92+.08*Math.sin(k*2.7+phase)));}
    return rings.at(-1);
  }
  // With the already packed broadleaf atlas, build spreading, overlapping
  // *branch sprays*, not a geometric sphere over each end of the bole.
  function leaves(m,p,az,w,h,col){
    const dx=Math.cos(az),dz=Math.sin(az),nx=-dz,nz=dx;
    const strip=[-1,0,1].map((t)=>{const u=.503+.489*(t+1)*.5,depth=(1-t*t)*w*.36;
      const q=add(p,t*w*dx+nx*depth,t*h*.16,t*w*dz+nz*depth);
      return [[...add(q,nx*.14*w,h*(1-.18*Math.abs(t)),nz*.14*w),u,.004],[...add(q,-nx*.33*w,-h,nz*-.33*w),u,.492]]});
    for(let j=0;j<2;j++)m.quad(strip[j][0],strip[j+1][0],strip[j+1][1],strip[j][1],10,col);
  }
  function form(index,seed){
    const r=stream(seed^Math.imul(index+1134,0x5238a27f)),z=index*16+3+r()*8;
    const spread=uTrailCreek(z),side=r()<.20?-1:1,young=r()<.24,stand=r()<.65,sign=r()<.5?1:-1;
    return {z,x:side<0?-8.8-r()*2.9:spread[1]+.55+r()*1.25,sign,side,young,stand,sz:(young?.55:1)*(.87+.34*r()),turn:r()*tau,key:Math.floor(r()*4294967295)};
  }
  function stool(m,d,g,detail){
    const R=stream(d.key),s=d.sz,sign=d.sign,side=d.side,p=g(d.z,d.x);
    const rad=s*(d.young?.50:1.04),base=add(p,0,-.17*s,0);
    // Eroded stool interior and root knuckles: bark flutes rise above muddy
    // toes, then roots bend out and disappear in the *sampled* bank.
    const n=detail?7:4,pr=Array.from({length:n},(_,i)=>{const a=i*tau/n+d.turn,
      x=d.x+rad*Math.cos(a),z=d.z+rad*Math.sin(a),q=g(z,x);return add(q,0,-.13,0);});
    const up=pr.map((q,i)=>add(mix(q,p,.42),0,(.59+.14*Math.sin(i*2.3+d.turn))*s,0));
    const middle=add(p,0,.79*s,0);
    for(let i=0;i<n;i++){let j=(i+1)%n;
      m.quad(pr[i],up[i],up[j],pr[j],1,tint(rootcol,.89+.12*Math.sin(i+3)));
      m.tri(up[i],middle,up[j],13,[.435,.48,.305]);}
    if(detail)for(let i=0;i<5;i++){
      const a=d.turn+i*2.4,reach=(1.34+.87*R())*s,dx=Math.cos(a),dz=Math.sin(a);
      const q=add(g(d.z+dz*reach,d.x+dx*reach),0,-.13,0),
        start=add(p,rad*.28*dx,s*(.63+.11*R()),rad*.28*dz),bend=mix(start,q,.46);
      bend[1]+=.22*s;bole(m,[start,bend,q],[.21*s,.125*s,.036*s],4,rootcol,a);
    }
    const crownBase=add(base,0,.68*s,0),branches=d.young?2:3;
    for(let i=0;i<branches;i++){
      const a=d.turn+(i+1)*2.12,lateral=Math.cos(a),long=Math.sin(a),lean=i===0,
        h=(lean?(3.2+.65*R()):(4.7+1.65*R()))*s,
        t=add(crownBase,lateral*.38*s,.04*s,long*.38*s),
        bend=add(t,(lean?-.48*side:lateral*.63)*s,h*.41,(lean?1.46*sign:long*.7)*s),
        upper=add(t,(lean?-1.30*side:lateral*1.35)*s,h*.79,(lean?3.4*sign:long*1.01)*s),
        tip=add(t,(lean?-1.49*side:lateral*1.98)*s,h,(lean?4.7*sign:long*1.96)*s);
      const radius=(lean?.265:.195)*s;
      bole(m,detail?[t,bend,upper,tip]:[t,upper,tip],detail?[radius,radius*.79,radius*.43,.031*s]:[radius,radius*.53,.04*s],detail?6:3,bark,a);
      // One oft-damaged spear peels at the broken shoulder, exposing light
      // sapwood. Other stems carry soft, asymmetrical, leaf-bearing forks.
      if(lean&&!d.young&&detail){
        const a1=add(upper,.13*s,.79*s,.11*s),a2=add(upper,-.17*s,1.08*s,.29*s);
        m.tri(upper,a1,a2,0,[.61,.426,.268]);
      }
      const kMax=detail?5:3;
      for(let j=0;j<kMax;j++){
        const heading=a+j*2.37,dx=Math.cos(heading),dz=Math.sin(heading),
          k=(j+.37)/kMax,stem=k<.51?mix(bend,upper,k*1.72):mix(upper,tip,(k-.5)*1.8);
        const reach=(lean?1.65:2.17)*s*(1.22-k*.48)*(.77+.40*R());
        const l=add(stem,dx*reach,.47*s+reach*.31,dz*reach);
        if(detail){const elbow=mix(stem,l,.51);elbow[1]-=.18*s;bole(m,[stem,elbow,l],[radius*.35,.063*s,.016*s],3,bark,heading)}
        const w=s*(.87+.28*R())*(1.12-.33*k),col=tint(olive,.75+.29*R());
        leaves(m,l,heading+.48,w,w*.60,col);if(detail)leaves(m,add(l,dx*.32*s,-.22*s,dz*.32*s),heading+1.73,w*.84,w*.58,tint(col,.89));
      }
    }
  }
  function reedbed(m,d,cache,detail){
    const r=stream(d.key^0x186daf09),g=(z,x)=>ground(z,x,cache),span=2+2.6*r();
    const inverse=r()<.52,groups=detail?5:2,seedHeads=detail&&r()<.83;
    for(let i=0;i<groups;i++){
      const z=d.z+(i/(groups-1)-.5)*span*2+(r()-.5)*.8,[a,b]=uTrailCreek(z),outer=inverse?b:a,
        landsign=inverse?1:-1,x=outer+landsign*(r()-.43)*.94;
      const p=add(g(z,x),0,-.08,0),spin=r()*tau,scale=.65+r()*.64;
      // Bottle sedge has narrow, outward-arching blades with a rib in each
      // blade. Distribute by moisture zone rather than scattering over the slope.
      const kMax=detail?13:7;
      for(let k=0;k<kMax;k++){
        const angle=spin+k*2.4+(r()-.5)*.42,dx=Math.cos(angle),dz=Math.sin(angle),h=(.61+r()*.65)*scale,
          w=(.027+.034*r())*scale,len=(.28+.57*r())*scale,j=(.08+.24*r())*scale,
          bottom=add(p,dx*j,0,dz*j),mid=add(bottom,dx*len*.31,h*.68,dz*len*.31),
          A=add(bottom,-dz*w*.54,0,dx*w*.54),B=add(bottom,dz*w*.54,0,-dx*w*.54),
          C=add(mid,-dz*w,0,dx*w),D=add(mid,dz*w,0,-dx*w),T=add(bottom,dx*len,h*(.78+.22*r()),dz*len);
        const col=k%6===0?[.47,.431,.237]:[.246+.09*r(),.36+.14*r(),.133+.078*r()];
        m.quad(A,C,D,B,3,tint(col,.87));m.tri(C,T,D,3,tint(col,1.15));
      }
      if(seedHeads&&i%2===0)for(let k=0;k<3;k++){
        const h=(1.36+.55*r())*scale,w=.014*scale,lean=(r()-.5)*.35,p0=add(p,(r()-.5)*.35,0,(r()-.5)*.45),t=add(p0,lean,h,lean*.41);
        m.quad(add(p0,-w,0,0),add(t,-w,0,0),add(t,w,0,0),add(p0,w,0,0),3,[.38,.396,.219]);
        const end=add(t,lean*.24,.18*scale,0),s=w*2.6;m.quad(add(t,-s,-.06*scale,0),add(end,-s*.55,0,0),add(end,s*.55,0,0),add(t,s,-.06*scale,0),3,[.355,.265,.123]);
      }
    }
    if(!detail)return;
    const [a,b]=uTrailCreek(d.z);if(b-a<2.1)return;
    // Tiny, separate heart-cleft leaves lie on the water's actual facets.
    const pads=4+Math.floor(r()*6),f=inverse?.75:.25;
    for(let i=0;i<pads;i++){
      const zz=d.z+(r()-.5)*4.7,[aa,bb]=uTrailCreek(zz);
      const xx=aa+(bb-aa)*f+(r()-.5)*.49;
      const mid=ground(zz,xx,cache,true);if(!mid)continue;mid[1]+=.023;
      const l=.11+.14*r(),ang=r()*tau,ring=[];
      for(let k=0;k<8;k++){const a=ang+.23+(tau-.46)*k/7,pad=ground(zz+Math.sin(a)*l,xx+Math.cos(a)*l*.87,cache,true);
        if(!pad)break;pad[1]+=.024+.009*Math.sin(k*1.51);ring.push(pad);}
      if(ring.length!==8)continue;
      for(let k=0;k<7;k++)m.tri(mid,ring[k],ring[k+1],3,k%3?[.32,.42,.222]:[.37,.46,.255]);
    }
  }
  function scene(m,i,seed,detail,room=Infinity){
    const d=form(i,seed),cache=new Map();
    if(d.stand)u27Object(m,room,q=>stool(q,d,(z,x)=>ground(z,x,cache),detail));
    if(v26Rill(d.z)>.30)u27Object(m,room,q=>reedbed(q,d,cache,detail));
  }
  u27Register(5,{
    near(m,i,seed,shade,crowns,room){scene(m,i,seed,true,room)},far(m,i,seed,shade,crowns,room){scene(m,i,seed,false,room)},
    valley(m,i,seed){const r=stream(seed^Math.imul(i+781,0x39e12abf)),side=r()<.5?-1:1;
      // A clump follows a moist catchment; not a line of identical isolated trees.
      if(r()<.32)return;
      const z=i*48+9+r()*29,x=side*(57+r()*21),count=r()<.60?2:1,seedKey=Math.floor(r()*4294967295);
      const g=(z,x)=>uPoint(z,x,uValleyRidge(z,x,seed)-.67);
      for(let k=0;k<count;k++)stool(m,{z:z+k*2.9,x:x+k*.9*side,side,sign:1,sz:1.13+r()*.66,young:!!k,turn:r()*tau,key:seedKey+k},g,false);
    }
  });
})();
