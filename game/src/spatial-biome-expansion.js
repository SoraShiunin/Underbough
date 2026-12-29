/*
 * Two original route-coordinate recipes. No geometry below drives collisions:
 * the exact timed tread, seed, fall apertures and older ecology emitters stay
 * intact. Detail, distance and ridge passes share deterministic form families.
 */
(()=>{
  const TAU=Math.PI*2, mix=(a,b,t)=>a.map((v,k)=>bm(v,b[k],t)),
    add=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z],
    sub=(a,b)=>a.map((v,k)=>v-b[k]),
    cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
    unit=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n);},
    tint=(p,v)=>p.map(c=>c*v), key=(r)=>Math.floor(r()*4294967295);
  function bankPoint(z,x,cache){
    // Solve the actual bank triangle, not the ideal floor under rippled banks.
    // Each draw cell caches at most the bank rows it touches.
    const p=uPoint(z,x,terrainFloor(z,x)),k=Math.floor(z/2),s=x<0?-1:1;
    const get=i=>{
      const id=i*2+(s>0?1:0);
      if(!cache.has(id))cache.set(id,uTrailBanks(2*i,s));
      return cache.get(id);
    };
    const A=get(k),B=get(k+1);
    const y=(a,b,c)=>{
      const u=sub(a,c),v=sub(b,c),w=sub(p,c),det=u[0]*v[2]-u[2]*v[0];
      if(Math.abs(det)<.00001)return;
      const i=(w[0]*v[2]-w[2]*v[0])/det,j=(u[0]*w[2]-u[2]*w[0])/det;
      if(Math.min(i,j,1-i-j)>-.0001)return c[1]+i*u[1]+j*v[1];
    };
    for(let i=0;i<A.length-1;i++){
      const n=y(A[i],B[i],B[i+1])??y(A[i],B[i+1],A[i+1]);
      if(n!==undefined){p[1]=n;break;}
    }
    return p;
  }
  function tube(mesh,p,radii,sides,phase,color){
    const row=(v,j)=>{
      const T=unit(sub(p[Math.min(j+1,p.length-1)],p[Math.max(0,j-1)])),
        X=unit(cross(T,Math.abs(T[2])<.9?[0,0,1]:[1,0,0])),Y=cross(T,X);
      return Array.from({length:sides},(_,i)=>{
        const a=phase+i*TAU/sides,g=radii[j]*(1+.08*Math.sin(3*a+j*.83));
        const q=v.map((w,k)=>w+g*(X[k]*Math.cos(a)+Y[k]*Math.sin(a)));
        return [...q,i*2.7/sides,v[1]*.32];
      });
    };
    let a=row(p[0],0);
    for(let k=1;k<p.length;k++){
      const b=row(p[k],k);
      for(let j=0;j<sides;j++){
        const w=(j+1)%sides,c=tint(color,.79+.23*Math.cos(j*2.25+phase)+.013*k);
        // Keep longitudinal grain continuous across the wrap.
        const end=(p)=>w===0?[...p.slice(0,3),2.7,p[4]]:p;
        if(radii[k]===0)mesh.tri(a[j],end(a[w]),b[j],1,c);
        else mesh.quad(a[j],end(a[w]),end(b[w]),b[j],1,c);
      }
      a=b;
    }
  }
  function leaf(mesh,p,angle,lean,long,wide,col){
    const a=Math.sin(angle),b=Math.cos(angle),side=(w,l,h)=>add(p,b*l-a*w,h,b*w+a*l);
    const tip=side(0,long,lean*.66+.019),ridge=side(0,long*.54,lean+.044);
    const l=side(wide,long*.43,lean*.67),r=side(-wide,long*.43,lean*.70);
    const l2=side(wide*.64,long*.73,lean*.79),r2=side(-wide*.69,long*.74,lean*.84);
    mesh.tri(p,l,ridge,3,tint(col,.62),col,tint(col,1.15));
    mesh.tri(l,l2,ridge,3,col,col,tint(col,1.15));
    mesh.tri(l2,tip,ridge,3,col,tint(col,1.30),tint(col,1.15));
    mesh.tri(p,ridge,r,3,tint(col,.66),tint(col,1.07),tint(col,.87));
    mesh.tri(r,ridge,r2,3,tint(col,.87),tint(col,1.07),col);
    mesh.tri(r2,ridge,tip,3,col,tint(col,1.07),tint(col,1.30));
  }

  // Branch clusters terminate at the painted attachment texel, including
  // the coarse silhouette. The greenery is porous all the way to its centre.
  function canopy(mesh,p,heading,w,h,depth,keyValue,close,distant,sprays=5){
    const r=stream(keyValue),n=close?12:sprays;
    for(let i=0;i<n;i++){
      const a=heading+i*2.39996+.26*r(),span=.31+.55*r(),lift=h*(r()-.19);
      const q=add(p,w*span*Math.cos(a),lift,depth*span*Math.sin(a));
      const leaf=[.61+.28*r(),.81+.27*r(),.52+.22*r()];
      (distant?uDistantTwig:uTreeTwig)(mesh,p,q,a,w*.047,[.243,.208,.152]);
      const tile=mesh.garden?(i%3?23:18):1;
      uAttachedSpray(mesh,q,a,w*(.48+.21*span),h*(.58+.32*span),depth*.47,tile,leaf,-h*.19,.28,!close);
      if(close)uAttachedSpray(mesh,q,a+1.54,w*.55,h*.69,-depth*.44,mesh.garden?18:1,tint(leaf,.88),.12*h,.24,true);
    }
  }
  function mangrove(mesh,form,ground,mode,crowns){
    const {z,x,h:height,s,k}=form,r=stream(k),d=mode==='near',hero=d&&form.detailed!==false;
    const habit=stream(k^73917)(), tall=habit>.65, saltBrush=habit<.27;
    const broad=saltBrush?1.12:tall?.93:1, stemLean=tall?.61:saltBrush?.19:.36;
    const b=ground(z,x),pivot=add(b,.17*s,(.94+.10*r())*s,.32*s),phase=r()*TAU,
      bark=[.40,.33,.23],brown=[.36,.272,.167],h=height;
    // Stilt roots split high on the stem, arch out of water and key into the mud.
    // Curvature is shared by near/mid forms; the near rings add ribs, not width.
    const roots=7;
    for(let j=0;j<roots;j++){
      const r=stream(k^Math.imul(j+173,0x514392a9));
      const az=phase+j*TAU/roots+(r()-.5)*.24,
        reach=s*(1.38+1.24*r()),xx=x+Math.sin(az)*reach,zz=z+Math.cos(az)*reach,
        end=add(ground(zz,xx),0,-.17*s,0),a=add(pivot,Math.sin(az)*.085*s,(.30+.24*r())*s,Math.cos(az)*.16*s),
        elbow=mix(a,end,.39),low=mix(a,end,.76);
      const curl=.19*s*Math.cos(az*3+phase);
      elbow[0]+=curl*Math.cos(az);elbow[2]-=curl*Math.sin(az);
      low[0]+=.78*curl*Math.cos(az);low[2]-=.78*curl*Math.sin(az);
      elbow[1]+=(.36+.28*r())*s;low[1]+=.22*s;
      const rr=(.13+.074*r())*s;
      if(!d&&j%2)continue;
      if(d&&crowns)(crowns.wetFeet??=[]).push([end,.12*s]);
      tube(mesh,d?[a,elbow,low,end]:[a,elbow,end],d?[rr,rr*.79,rr*.45,.038*s]:[rr,rr*.62,0],d?5:3,az,tint(brown,.80+.36*r()));
      if(d&&j%3===0){
        const fork=ground(zz+(.4+r()*.65)*s,xx+(.4+r()*.42)*Math.sign(xx-x)*s),edge=mix(elbow,fork,.65);
        edge[1]+=.16*s;
        tube(mesh,[elbow,edge,add(fork,0,-.09,0)],[rr*.64,rr*.37,.026*s],3,az,tint(brown,.88));
      }
    }
    const a=add(pivot,.19*s,h*.20,.19*s),b2=add(pivot,stemLean*s*1.12,h*.48,-.43*s),
      head=add(pivot,stemLean*s*1.75,h*.76,-.34*s),
      tr=[b,pivot,a,b2,head],rs=[.31*s,.32*s,.255*s,.155*s,.077*s];
    tube(mesh,tr,rs,d?7:4,phase,bark);
    if(crowns)(crowns.wood??=[]).push([b,a,rs[0],rs[2]]);
    for(let i=0;i<4;i++){
      const r=stream(k^Math.imul(i+993,0x6a280393));
      const az=phase+i*2.31+i%2*.18,xdir=Math.sin(az),zdir=Math.cos(az),
        p=i===0?a:i===1?mix(a,b2,.53):b2,
        reach=(1.40+.44*r()+i*.28)*s*broad,stem=add(p,xdir*reach*.58,h*(.12+i*.045),zdir*reach*.56),
        tip=add(p,xdir*reach,h*(.26+i*.034),zdir*reach),
        k2=key(r),w=s*(1.17+.66*r()),hh=s*(.55+.45*r()),depth=w*(.60+.22*r());
      const crook=mix(p,stem,.57);
      crook[0]-=zdir*.21*s;crook[1]+=.18*s;crook[2]+=xdir*.21*s;
      tube(mesh,d?[p,crook,stem,tip]:[p,stem,tip],d?[.148*s,.121*s,.082*s,.03*s]:[.16*s,.089*s,.02*s],d?4:3,az,bark);
      const c=tip;
      canopy(mesh,c,az,w*1.27,hh*1.41,depth*1.33,k2,hero,!d);
      if(crowns)crowns.push([...c,az,w*.92,hh*.81,depth*.94]);
      if(hero&&i<3){
        const elbow=add(stem,-zdir*.42*s,.60*s,xdir*.66*s),
          lobe=add(tip,-zdir*.95*s,.68*s,xdir*1.12*s);
        tube(mesh,[stem,elbow,lobe],[.072*s,.049*s,.021*s],3,az,tint(bark,.85));
        canopy(mesh,lobe,az+.96,w*.82,hh*.97,depth*.99,k2^17323,true);
      }
    }
  }
  function estuaryForms(i,seed){
    const r=stream(seed^Math.imul(i+2081,0x972d39bd)),z=i*16+3+r()*8.9,[a,b]=uTrailCreek(z);
    const side=r()<.51?1:-1,bank=side===1?b+(.1+r()*1.58):-(8.61+r()*2.38),
      // A low bright gap remains among the groves; the same clearings exist
      // when the near mesh is replaced by its simpler mid-distance silhouette.
      grove=uValeNoise(z*.025,side*1.69,seed^448294),s=.74+.48*r()+grove*.24;
    return {z,x:bank,a,b,side,h:(4.12+2.35*r())*s,s,k:key(r),grown:r()<.84+.13*grove};
  }
  function mudflat(mesh,f,ground,seed,close){
    const r=stream(f.k^0x6882a289);
    for(let i=0;i<(close?5:2);i++){
      const z=f.z+(r()-.5)*10,[a,b]=uTrailCreek(z);
      const x=b+(r()-.47)*.76,root=ground(z,x),az=r()*TAU;
      // Silt bars interrupt the water edge in nested crescents. They are actual
      // raised meshes and will sometimes be hidden by root knots or water.
      const along=.41+r()*.93,wide=.27+r()*.44,tops=[];
      for(let n=0;n<7;n++){
        const j=n*TAU/7,zz=z+Math.cos(j)*along,xx=x+Math.sin(j)*wide;
        tops.push(add(ground(zz,xx),0,.017+.065*r(),0));
      }
      const top=add(root,0,.14+.042*r(),0),color=mix([.232,.240,.144],[.389,.345,.216],r());
      for(let n=0;n<tops.length;n++)mesh.tri(tops[(n+1)%7],tops[n],top,3,tint(color,.86+.18*r()));
      if(!close)continue;
      // Avicennia breathing roots and salt-marsh blades are short and irregular,
      // not reeds spread uniformly over every ribbon of water.
      for(let n=0;n<8;n++){
        const t=az+n*2.4,radius=.18+r()*.69,xx=x+.55*radius*Math.cos(t),zz=z+radius*Math.sin(t);
        const p=ground(zz,xx),h=.14+.36*r(),w=.021+.023*r();
        const q=add(p,.040*Math.cos(t),h,.041*Math.sin(t));
        const B=add(p,-w,0,0),C=add(p,w,0,0),D=add(p,0,0,w);
        const shade=tint([.307,.275,.170],.77+r()*.41);
        mesh.tri(B,q,C,1,shade);mesh.tri(C,q,D,1,shade);mesh.tri(D,q,B,1,shade);
      }
    }
  }
  function valleyPoint(z,x,seed){
    // Use the *drawn* six-metre terrain triangles, including their cross-bank
    // diagonal, to avoid "hovering" scrub on the polygonal far silhouette.
    const side=Math.sign(x),u=Math.abs(x),q=Math.floor(z/6)*6,edge=side<0?52:54,
      xs=uValleyColumns(edge,true),
      j=xs.findIndex(n=>n>u)-1;
    const g=(z,x)=>uPoint(z,x,uValleyRidge(z,x,seed)-(Math.abs(x)<edge?.79:0));
    const P=g(z,x);if(j<0)return P;
    const a=g(q,xs[j]*side),b=g(q+6,xs[j]*side),c=g(q+6,xs[j+1]*side),d=g(q,xs[j+1]*side);
    const tri=(a,b,c)=>{
      const u=sub(a,c),v=sub(b,c),w=sub(P,c),det=u[0]*v[2]-u[2]*v[0];
      if(Math.abs(det)<.00001)return;
      const i=(w[0]*v[2]-w[2]*v[0])/det,j=(u[0]*w[2]-u[2]*w[0])/det;
      if(Math.min(i,j,1-i-j)>-.0001)return c[1]+i*u[1]+j*v[1];
    };
    P[1]=(side>0?tri(a,b,c)??tri(a,c,d):tri(d,c,b)??tri(d,b,a))??P[1];
    return P;
  }
  function marshCoppice(mesh,z,x,span,seed,g,distant,sprays){
    const r=stream(seed),phase=r()*TAU;
    for(let n=0;n<3;n++){
      const p=g(z+(n-1)*span*.92,x+(r()-.51)*span);
      const tip=add(p,span*.39*Math.cos(phase+n),span*(.59+.47*r()),span*.30*Math.sin(phase+n));
      (distant?uDistantTwig:uTreeTwig)(mesh,add(p,0,-.39,0),tip,phase+n,span*.084,[.22,.19,.15]);
      canopy(mesh,tip,phase+n*2.4,span*.89,span*.63,span*.75,key(r),false,distant,sprays);
    }
  }
  function estuary(mesh,i,seed,mode,shade,crowns){
    if(mode==='valley'){
      const r=stream(seed^Math.imul(711+i,0x62c97817)),z=i*48+8+r()*32,side=r()<.60?1:-1;
      const ground=(z,x)=>add(valleyPoint(z,x,seed),0,-.25,0);
      for(let n=0;n<3;n++){
        const zz=z+(n-2)*4.67+(r()-.5)*3.1,x=side*(57+r()*34+n*11.7),s=1.09+r()*.49;
        if(r()<.88)mangrove(mesh,{z:zz,x,h:(3.7+r()*2)*s,s,k:key(r)},ground,'valley',null);
      }
      for(const side of [-1,1])for(let n=0;n<10;n++){
        const xx=(69+n*(14.2+n*1.03)+r()*(17.0+n*.48))*side,zz=i*48+4+r()*39;
        const line=uValeNoise(zz*.022,xx*.024,seed^0x715cbf);
        if(line<.30||n<3&&line<.44)continue;
        // Even a full double bank leaves room for the second tree layer.
        // Keep all three clumps on each islet with fewer inner sprays.
        marshCoppice(mesh,zz,xx,1.62+line*3.1+(n>4?r()*2.9:0),key(r),ground,true,n<2?4:2);
      }
      return;
    }
    const f=estuaryForms(i,seed),cache=new Map(),ground=(z,x)=>bankPoint(z,x,cache);
    if(f.grown)mangrove(mesh,f,ground,mode,crowns);
    if(uValeNoise(f.z*.043,7.36,seed^232231)>.47){
      const r=stream(f.k^0x7d349a2f),z=f.z+4.3+r()*1.7,[a,b]=uTrailCreek(z),s=.56+.28*r();
      const f2={z,x:f.side===1?-(8.48+3.1*r()):b-1.6+r()*2.4,h:(3.9+1.6*r())*s,s,k:key(r),detailed:false};
      if(mode==='near'||mesh.triangles<250)mangrove(mesh,f2,ground,mode,crowns);
    }
    // Wooded islets on the far lip of the two channels, with occasional
    // openings through to the tidal flat. The same patches persist at distance.
    for(const side of [-1,1]){
      const seedling=f.k^(side>0?0x49cc7e1:0x709a4a8);
      const q=stream(seedling),zz=f.z+(q()-.5)*12;
      if(uValeNoise(zz*.027,side*3.1,seed^0x5ca7a1)<.27)continue;
      const xx=side>0?uTrailCreek(zz)[1]+1.7+q()*8.9:-20-q()*9.7;
      marshCoppice(mesh,zz,xx,2.38+q()*3.41,seedling,ground,mode!=='near');
    }
    mudflat(mesh,f,ground,seed,mode==='near');
    if(mode==='near'){
      const r=stream(f.k^0x12aa74d);
      for(let n=0;n<3;n++){
        const z=f.z+(r()-.48)*13.2,[a,b]=uTrailCreek(z),x=n===1?-8.97-r()*1.60:b+.72+r()*3.26;
        const p=ground(z,x),shade=[.239,.278,.169];
        for(let l=0;l<9;l++){
          const a=r()*TAU,v=r()*.55,root=add(p,Math.cos(a)*v,-.035,Math.sin(a)*v),
            end=add(root,Math.cos(a)*(.12+r()*.37),.19+r()*.47,Math.sin(a)*(.12+r()*.32));
          leaf(mesh,root,a,end[1]-root[1],.25+r()*.31,.023+.023*r(),tint(shade,.87+.51*r()));
        }
      }
    }
  }
  // Jointed lava flow: edge-sheared hex sections with shared fracture
  // orientations and a strata height, not individual upright crystal props.
  const rockBed=uNaturalBank();
  function column(mesh,p,radius,h,az,seed,mode,wall,z,x){
    const r=stream(seed),d=mode==='near',sides=6,up=[.044*Math.sin(az),0,.071*Math.cos(az)],
      pitch=(r()-.5)*radius*.48,skew=(r()-.5)*radius*.35,
      rock=mix([.225,.265,.255],[.402,.427,.394],r()*.67),
      grove=[.433,.443,.338],core=[.219,.251,.250],
      jag=Array.from({length:sides},(_,i)=>.88+r()*.23+.065*Math.cos(i*2));
    const at=(i,t,bump=0)=>{
      const a=az+(i%sides)*TAU/sides;
      const f=i%sides,notch=.061*(1+Math.cos(1.3*f+az))*Math.sin(7.5*t+f*.42)*t;
      const floor=radius*jag[f]*(1-t*.07+bump-notch);
      const w=floor*(f===4&&t>.6?.81:1);
      const q=add(p,Math.cos(a)*w+pitch*t+up[0]*h*t,h*t+radius*(.21*Math.sin(a*1.95)+.11*Math.cos(3*a+az))*t*t,
        Math.sin(a)*w+skew*t+up[2]*h*t);
      // Sink every corner of the footprint into its actual bank triangle.
      if(t===0&&z!==undefined)q[1]=Math.min(q[1],rockBed.world(q[0],q[2],z+q[2]-p[2],x+q[0]-p[0],-.12)[1]);
      const upwash=.68+.22*smooth(.0,.49,t),freckle=.10*Math.cos(i*1.19+t*7.4);
      return [...q,(i/sides)*Math.PI*radius,q[1]*.35,NaN,NaN,NaN,upwash+freckle];
    };
    const steps=d?[0,.157,.345,.617,.786,.945,1]:[0,.62,1],rings=steps.map((t,j)=>Array.from({length:sides+1},(_,i)=>at(i,t,j===4?-.024:j===3?.025:0)));
    for(let j=1;j<rings.length;j++){
      const A=rings[j-1],B=rings[j];
      for(let i=0;i<sides;i++){
        const v=1+.13*Math.cos(i*1.9+az)+(.11*r()-.055)+(j===2?-.11:0);
        const band=j===2||j===5;
        const c=tint(band?mix(core,rock,.55):rock,v);
        const over=tint(mix(c,grove,band?.12:.29),band?.92:1.04);
        uTrailFaceColors(mesh,A[i],B[i],B[i+1],A[i+1],24,c,over,tint(over,.94),tint(c,.87));
      }
    }
    const ring=rings.at(-1),top=add(p,pitch+up[0]*h,h*(.993+r()*.012),skew+up[2]*h);
    top.push(.36,.52,NaN,NaN,NaN,.75);
    for(let i=0;i<sides;i++){
      const weather=r();
      const c=wall?tint(mix(rock,grove,weather*.35),1.09):tint(mix(rock,grove,weather*.63),1.19);
      mesh.tri(ring[i+1],ring[i],top,24,c);
    }
  }
  function lavaBench(mesh,z,x,length,width,height,ground,seed,mode){
    const r=stream(seed),stations=mode==='near'?6:4,rows=[];
    const rock=[.302,.342,.330],patina=[.466,.454,.367];
    for(let i=0;i<stations;i++){
      const dz=(i/(stations-1)-.50)*length,zz=z+dz+(r()-.5)*.81;
      const cut=1.1-.55*smooth(.28,.50,Math.abs(i/(stations-1)-.5)),w=width*cut,
        step=height*cut*(.57+.56*r()),front=x+w*.58+r()*.33;
      const crest=front-w*(.15+.19*r());
      rows.push([[front,0],[front-.23*w,step*.27],[crest,step],[x-w*.58,step*(.88+.20*r())],[x-w*.89,0]].map(([xx,y],band)=>{
        const q=ground(zz,xx);
        const skirt=i===0||i===stations-1||band===0||band===4;
        return [...add(q,0,skirt?-.57:y-.03,0),q[2]*.36,q[1]*.70,NaN,NaN,NaN,.73+.24*r()];
      }));
    }
    for(let i=1;i<rows.length;i++)for(let j=0;j<4;j++){
      const a=rows[i-1][j],b=rows[i][j],c=rows[i][j+1],d=rows[i-1][j+1];
      const shade=mix(rock,patina,(j>=2?.29:.11)+r()*.24);
      uTrailFaceColors(mesh,a,d,c,b,24,tint(shade,.87),shade,tint(shade,1.13),shade);
    }
  }
  function basaltSite(i,seed){
    const r=stream(seed^Math.imul(i+1771,0x56b6ad49)),z=i*16+3.2+r()*8.8,
      broad=uValeNoise(z*.019,-3.1,seed^0xad1b3),pocket=uValeNoise(z*.047,1.7,seed^0x264018e),
      a=.36+Math.sin((seed%73)*.19)*.40, x=-9.2-3.8*pocket-r()*1.1;
    return {r,z,x,broad,pocket,az:a,form:key(r)};
  }
  function basalt(mesh,i,seed,mode){
    const d=mode==='near',v=mode==='valley';
    if(v){
      const r=stream(seed^Math.imul(i+7,0xb42ec042)),z=i*48+8+r()*34,stone=uValeNoise(z*.014,77,seed^8834),x=-(60+21*r());
      for(let k=0;k<8;k++){
        if(r()<.16)continue;
        const zz=z+(k-4)*2.8,xx=x-(k%3)*1.95;
        const h=(3.5+7.5*stone+3.7*r())*(.62+.38*Math.sin(k*.40));
        const p=uPoint(zz,xx,uValleyRidge(zz,xx,seed)-1.9);
        column(mesh,p,2.1+1.3*r(),h,.52,key(r),mode,true);
      }
      return;
    }
    const f=basaltSite(i,seed),cache=new Map(),g=(z,x)=>bankPoint(z,x,cache),r=stream(f.form);
    if(f.pocket>.25){
      // A low dark flow wraps two compact, unevenly denuded joint fields.
      // Shared height envelope across neighboring joints avoids a picket fence.
      const crest=(3.1+9.1*smooth(.15,.83,f.broad))*(.79+.31*f.pocket);
      lavaBench(mesh,f.z-.27,f.x-2,10.6+f.broad*6.3,5.9,crest*.54,g,f.form^61223,mode);
      const n=10;
      for(let k=0;k<n;k++){
        if(!d&&![0,2,4,6,8].includes(k))continue;
        const rr=stream(f.form^Math.imul(k+377,0x1d753717)),back=k>=6,j=back?k-6:k,
          z=f.z+(back?-3.36:-4.6)+j*(back?1.99:1.75)+.35*rr(),
          x=f.x-(back?2.45:.61)+.64*Math.sin(1.47*j+f.pocket),width=.83+.24*rr(),
          height=crest*(back?1:.77)*(.51+.32*rr()+.28*Math.sin((k+1)*1.71+f.pocket));
        if(rr()<.12&&k>2)continue;
        column(mesh,add(g(z,x),0,-.52,0),width,height,f.az+.17*rr(),key(rr),mode,true,z,x);
      }
    }
    if(f.broad>.44&&f.pocket>.30){
      // A broken tongue of cooling lava continues underwater. A shared
      // fracture angle keeps even the smaller teeth part of the same flow.
      const q=stream(f.form^517236),z0=f.z+2.6,x0=uTrailCreek(z0)[1]+.87+q()*3;
      const crest=1.17+2.39*q(),lean=q()-.5;
      for(let j=0;j<5;j++){
        const z=z0+(j-2)*1.24,x=x0+lean*j+q()*.66;
        const w=.85+q()*.35,h=crest*(1-.23*Math.abs(j-2))*(.63+.55*q());
        if(!d&&(j===0||j===4))continue;
        column(mesh,add(g(z,x),0,-.83,0),w,h+.57,f.az+.13,key(q),'far',true,z,x);
      }
    }
    for(let j=0;j<(d?8:2);j++){
      const z=f.z+(r()-.50)*10.7,[a,b]=uTrailCreek(z),shore=r()<.35,x=shore?b+(r()-.45)*1.78:-(6.98+r()*3.05);
      column(mesh,add(g(z,x),0,-.22,0),.21+r()*.55,.22+r()*(shore?.81:1.75),f.az+r()*.92,key(r),mode,false,z,x);
    }
  }
  u27Register(BIOME_ESTUARY,{
    near(m,i,s,shade,crowns){estuary(m,i,s,'near',shade,crowns)},
    far(m,i,s){estuary(m,i,s,'far')},
    valley(m,i,s){estuary(m,i,s,'valley')}
  });
  u27Register(BIOME_BASALT,{
    near(m,i,s){basalt(m,i,s,'near')},
    far(m,i,s){basalt(m,i,s,'far')},
    valley(m,i,s){basalt(m,i,s,'valley')}
  });
})();
