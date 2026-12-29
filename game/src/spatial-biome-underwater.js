/*
 * Underwater: world-anchored giant kelp, encrusted rock, sea fans and a
 * small shoal. No collision proxies, blockers, visual fog, or external
 * dependencies. The dry trail and legacy courses do not call these hooks.
 */
(()=>{
  const TAU=Math.PI*2,add=(a,x,y,z)=>[a[0]+x,a[1]+y,a[2]+z],
    sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mix=(a,b,t)=>a.map((v,k)=>bm(v,b[k],t)),
    tint=(p,v)=>p.map(c=>c*v), seedOf=r=>Math.floor(4294967295*r()),
    cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
    unit=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n);},
    bank=uNaturalBank();

  function stalk(mesh,p,radii,sides,phase,color,mat=28){
    // Transport the cross-section along each bend. The seam duplicates the
    // first sample exactly, including its normal, with only the UV advanced.
    let axis;
    const ring=(q,i)=>{
      const lo=Math.max(0,i-1),hi=Math.min(i+1,p.length-1),along=sub(p[hi],p[lo]),T=unit(along),
        slope=(radii[hi]-radii[lo])/Math.max(.001,Math.hypot(...along)),
        X=axis?unit(cross(cross(T,axis),T)):unit(cross(T,Math.abs(T[2])<.84?[0,0,1]:[1,0,0])),Y=cross(T,X);
      axis=X;
      const row=Array.from({length:sides},(_,j)=>{
        const a=phase+j*TAU/sides,r=radii[i]*(1+.07*Math.cos(3*a+i*.61)),c=Math.cos(a),s=Math.sin(a);
        const radial=X.map((v,k)=>v*c+Y[k]*s),normal=unit(radial.map((v,k)=>v-T[k]*slope));
        return [...q.map((v,k)=>v+r*radial[k]),j/sides,i*.31,...normal];
      });
      const seam=row[0].slice();seam[3]=1;row.push(seam);
      return row;
    };
    let a=ring(p[0],0),base=tint(color,.73);
    for(let i=1;i<p.length;i++){
      const b=ring(p[i],i),tip=tint(color,.73+.31*i/(p.length-1));
      for(let j=0;j<sides;j++)uTrailFaceColors(mesh,a[j],a[j+1],b[j+1],b[j],mat,base,base,tip,tip);
      a=b;base=tip;
    }
  }

  function blade(mesh,p,theta,length,width,up,seed,steps,color){
    const r=stream(seed),d=Math.cos(theta),e=Math.sin(theta),phase=r()*TAU,
      lean=(r()-.47)*width*(1.15+.61*r()),cut=.41+.28*r(),rows=[],tones=[];
    // The stipe unfurls into a supple strap with a rolled edge. Anchor all
    // ripples at the base and keep each wave resolvable on the coarse ribbon.
    for(let i=0;i<=steps;i++){
      const t=i/steps,arc=Math.sin(Math.PI*t),lobe=t<cut?t/cut:(1-t)/(1-cut),
        taper=width*(.033+.78*Math.sin(.5*Math.PI*lobe)**.48)*(.85+.15*Math.sin(13*t+phase)),
        rise=up*t-.07*length*t*t+length*(.19*arc+.13*Math.sin(t*5.7+phase)*t),
        warp=lean*t*(1.48-.48*t)+width*1.12*Math.sin(6.3*t+phase)*arc,
        q=add(p,d*t*length-e*warp+.34*length*t*t,rise,e*t*length+d*warp+.12*length*t*t),
        roll=.68*Math.sin(3.9*t+phase)+.28*Math.sin(2.2*t+phase*.6),
        reach=taper*Math.cos(roll),lift=taper*Math.sin(roll),rib=taper*(.10+.07*Math.sin(5.1*t+phase));
      rows.push([-1,0,1].map(u=>[...add(q,-e*u*reach,u*lift-u*u*rib,d*u*reach),.5+.5*u,t]));
      tones.push(tint(color,.64+.31*t+.16*arc+.038*Math.sin(3.8*t+phase)));
    }
    // Both sides of a shared edge receive exactly the same colour and normal.
    // UVs preserve the continuous central vein under the marine material.
    for(let i=0;i<=steps;i++){
      const row=rows[i],lo=rows[Math.max(0,i-1)],hi=rows[Math.min(steps,i+1)];
      for(let k=0;k<3;k++){
        const across=sub(row[Math.min(2,k+1)],row[Math.max(0,k-1)]);
        row[k].push(...unit(cross(across,sub(hi[k],lo[k]))));
      }
      if(i)for(let k=0;k<2;k++)
        uTrailFaceColors(mesh,lo[k],row[k],row[k+1],lo[k+1],27,tones[i-1],tones[i],tones[i],tones[i-1]);
    }
    return rows[1][1].slice(0,3);
  }

  function kelp(mesh,f,g,mode){
    const {z,x,height:h,radius:s,k}=f,p=g(z,x),r=stream(k),d=mode==='near',
      angle=r()*TAU,lean=.49+.94*r(),freq=3.12+r()*3.77,current=.53*Math.sin(z*.106)+.31*Math.sin(x*.29);
    const at=t=>add(p,Math.cos(angle)*lean*t*t+.75*s*Math.sin(t*freq)*t+current*t*t+h*.21*t*t,h*(t-.11*t*t*t),
      Math.sin(angle)*lean*t*t+.68*s*Math.sin(t*freq+.74)*t+1.62*t*t);
    const amber=[.639,.443,.128],brown=[.253,.269,.091],green=[.131,.418,.247];
    const pigment=.5+.24*Math.cos(angle)+.26*Math.sin(.31*x+.18*z);
    const rings=d?6:3,pts=Array.from({length:rings+1},(_,i)=>at(i/rings));
    pts[0][1]-=.18;
    stalk(mesh,pts,pts.map((_,i)=>s*(.109-.089*i/rings)),d?5:3,angle,brown,27);
    if(d){
      // Holdfast strands crawl over the original stone at the base.
      for(let j=0;j<4;j++){
        const a=angle+j*TAU/4,reach=s*(.39+r()*.87),dx=Math.cos(a),dz=Math.sin(a);
        const q=g(z+dz*reach,x+dx*reach),c=mix(p,q,.46);
        c[1]+=.22*s;
        stalk(mesh,[add(p,0,.15,0),c,add(q,0,-.12,0)],[.10*s,.065*s,.023*s],3,a,brown,28);
      }
    }
    const leaves=d?11:9;
    for(let i=0;i<leaves;i++){
      if(!d&&i%3===0)continue;
      const rr=stream(k^Math.imul(i+109,0x68a932d5));
      // Long torn straps rise with buoyancy and turn together down-current.
      const t=clamp(.05+i/(leaves-1)*.86+(rr()-.5)*.084,.034,.97);
      const bearing=angle+i*2.39+(rr()-.5)*1.71;
      const az=Math.atan2(Math.sin(bearing)+.61*t,Math.cos(bearing)+.24+1.41*t+current*.22);
      const length=s*(.76+1.31*rr())*(.63+.82*t),width=(.182+.26*rr())*s;
      const h0=length*(1.57+.88*rr()-.99*t),j=Math.floor(t*rings),p0=mix(pts[j],pts[j+1],t*rings-j);
      const col=mix(amber,green,.48*pigment+.27*rr()+.23*(1-t));
      const split=blade(mesh,p0,az,length,width,h0,seedOf(rr),d?7:2,tint(col,.84+.31*rr()));
      if(d&&i%2===0&&t>.25){
        // A torn blade shares a real point on its parent ribbon.
        blade(mesh,split,az+.24+.31*rr(),length*.74,width*.70,h0*.87,seedOf(rr),4,tint(col,.92));
      }
    }
  }

  function fan(mesh,p,h,width,yaw,seed,mode){
    const r=stream(seed),d=mode==='near',dX=Math.cos(yaw),dZ=Math.sin(yaw);
    const place=(u,v,w=0)=>add(p,u*dX-w*dZ,v,u*dZ+w*dX);
    const tone=mix([.740,.336,.241],[.747,.562,.331],r()),trunk=[place(0,-.075),place(width*.13,h*.27),place(-width*.08,h*.69),place(width*.06,h*.93)];
    stalk(mesh,trunk,[h*.043,h*.029,h*.018,h*.010],d?5:3,yaw,tint(tone,.79));
    const kMax=d?9:5;
    for(let i=0;i<kMax;i++){
      const t=(i/(kMax-1)-.50)*1.76,j=(i%2===0?1:-1),x=t*width,
        hEnd=h*(.68+.46*Math.cos(t*1.57)+.11*r()),z0=(r()-.5)*width*.21;
      const start=mix(trunk[0],trunk[1],.71+Math.abs(t)*.24),elbow=place(x*.47,hEnd*.57,z0),
        joint=place(x*.69,hEnd*.76,z0*.72),tip=place(x,hEnd,z0*.6),th=h*(.026+.009*r());
      stalk(mesh,d?[start,elbow,joint,tip]:[start,elbow,tip],d?[th,th*.73,th*.47,th*.17]:[th,th*.67,th*.22],d?4:3,yaw,tint(tone,.86+.18*r()));
      if(!d)continue;
      for(let n=0;n<3;n++){
        const f=.34+n*.19,b=f<.5?mix(elbow,joint,2*f):mix(joint,tip,2*f-1),
          end=add(b,dX*j*width*(.16+.10*r()),h*(.12+.05*r()),dZ*j*width*(.16+.10*r()));
        const knot=mix(b,end,.59);knot[1]+=.038*h;
        stalk(mesh,[b,knot,end],[th*.51,th*.36,th*.11],3,yaw,tint(tone,1.07+n*.054));
      }
    }
  }

  function reef(mesh,p,z,x,w,seed,mode,g){
    const r=stream(seed),d=mode==='near',h=w*(.33+.61*r()),yaw=r()*TAU,n=d?8:6;
    const joints=[0,.47,.86],base=[.129,.241,.254],skin=[.424,.382,.276],grey=[.398,.533,.411];
    const rings=Array.from({length:3},(_,k)=>Array.from({length:n},(_,i)=>{
      const a=i*TAU/n+yaw,profile=1+.184*Math.sin(a*3+yaw)+.131*Math.cos(a*2-yaw);
      const rad=w*profile*((k===0?1.07:k===1?.79:.58)+.19*r());
      const dx=Math.cos(a)*rad,dz=Math.sin(a)*rad*.81;
      const q=g(z+dz,x+dx),jitter=r();
      if(!k)return add(q,0,-.094-h*(.085+.08*jitter),0);
      // The former interpolation pulled the entire upper ring almost
      // to the centre. Settle only its height against the seabed.
      const y=q[1]+(p[1]-q[1])*(k===1?.57:.76);
      return [q[0]+w*.09*k,y+h*(joints[k]+.148*(jitter-.47)+.16*Math.sin(2*a+yaw)),q[2]];
    }));
    const cap=add(p,w*(r()-.5)*.24+w*.15,h*.957,w*(r()-.5)*.26);
    const colors=Array.from({length:n},()=>mix(base,skin,.18+.66*r()));
    // Let the submerged flank turn gently into the sunlit, rounded crown.
    // Keep broad seeded mineral patches continuous across adjacent faces.
    for(let k=0;k<3;k++)for(let i=0;i<n;i++){
      const row=rings[k],a=sub(row[(i+1)%n],row[(i+n-1)%n]),
        b=sub(k<2?rings[k+1][i]:cap,rings[Math.max(0,k-1)][i]),
        normal=unit(cross(b,a)),q=row[i];
      q.push(0,0,...normal,0);
    }
    cap.push(0,0,0,1,0,0);
    for(let i=0;i<n;i++){
      const j=(i+1)%n,c=colors[i],v=colors[j],a=mix(c,grey,.43),b=mix(v,grey,.43);
      uTrailFaceColors(mesh,rings[0][i],rings[1][i],rings[1][j],rings[0][j],28,tint(c,.71),c,v,tint(v,.71));
      uTrailFaceColors(mesh,rings[1][i],rings[2][i],rings[2][j],rings[1][j],28,c,a,b,v);
      mesh.tri(rings[2][j],rings[2][i],cap,28,b,a,grey);
    }
    if(d)for(let n=0;n<4;n++){
      const a=yaw+n*TAU/4,mark=g(z+Math.sin(a)*w*.73,x+Math.cos(a)*w*.73),w0=w*(.064+.073*r());
      const shell=[.577,.512,.336],tip=add(mark,0,.071+w0*.39,0);
      for(let j=0;j<7;j++){
        const j1=j*TAU/7,j2=(j+1)*TAU/7;
        mesh.tri(add(mark,w0*Math.cos(j2),-.048,w0*Math.sin(j2)),add(mark,w0*Math.cos(j1),-.048,w0*Math.sin(j1)),tip,28,tint(shell,.83+j%2*.18));
      }
    }
  }

  // One rock window per 64 m, on a separate stream so detail promotion
  // cannot move either foot. Sample the bank below each pier, facing the
  // coral shelves towards the approaching rider. No tread or collision data.
  function arch(mesh,i,seed,near,limit,g,group){
    if(i<0||typeof ubBlenderProp!=='function'||typeof ubBlenderFaceCount!=='function')return 0;
    const block=Math.floor(i/4),r=stream(seed^Math.imul(block+71,0x6a09e667));
    if(i%4!==(block===0?1:1+Math.floor(r()*2)))return 0;
    const side=block===0?1:block===1?-1:r()<.5?1:-1,z=i*16+7.3+1.4*r(),x=side*(9.6+1.12*r()),
      turn=side*(.35+.19*r()),yaw=Math.PI+Math.atan(slopeX(z))+turn,
      w=5.41+1.57*r(),h=3.17+.91*r(),depth=2.05+.72*r();
    // Dense proxy cells need up to 426 triangles for kelp, small props
    // and the opposite mound. In sparse cells the middle tier also fits.
    const lod=near?2:group(-1)<.64&&group(1)<.64?1:0;
    const count=ubBlenderFaceCount('reefArch',lod);
    if(!count||count+mesh.triangles>limit)return 0;
    const p=g(z,x),c=Math.cos(yaw),s=Math.sin(yaw),span=.36*w,
      foot=t=>g.world(p[0]+c*t,p[2]-s*t,z,x)[1],
      a=foot(-span),b=foot(span),grade=(b-a)/(2*span);
    p[1]=(a+b)*.5-.25;
    // Both tiers share the same rigid placement. Where the ground falls
    // away in depth, extend only the bottom ring of each pier into the bed.
    // Fit before submission so UMesh computes the adjusted triangle normals.
    const feet=new Map();
    const seat=q=>{
      const localX=(q[0]-p[0])*c-(q[2]-p[2])*s;
      if(Math.abs(q[1]-p[1]-grade*localX)>.00001)return q;
      if(!feet.has(q)){
        const floor=g.world(q[0],q[2],z,x,-.06);
        feet.set(q,floor[1]<q[1]?floor:q);
      }
      return feet.get(q);
    };
    const anchored={tri(a,b,c,mat,ca,cb,cc){mesh.tri(seat(a),seat(b),seat(c),mat,ca,cb,cc);}};
    return ubBlenderProp(anchored,'reefArch',lod,p,yaw,w,h,depth,undefined,grade)?side:0;
  }

  function patch(mesh,i,seed,mode,limit){
    const d=mode==='near',r=stream(seed^Math.imul(i+913,0x918328fa));
    const g=bank,z0=i*16;
    const solid=f=>{
      if(mesh.triangles>=limit)return;
      const m=new UMesh();f(m);
      if(mesh.triangles+m.triangles<=limit)u27Combine(mesh,m);
    };
    const density=side=>uValeNoise((i+.5)*.37,side*1.75,seed^917721);
    const archSide=arch(mesh,i,seed,d,limit,g,density);
    for(const side of [-1,1]){
      const group=density(side);
      const n=group>.38?3:2,angle=r()*TAU;
      for(let j=0;j<n;j++){
        // Leave the opening clear of tall stems, retaining the cell's RNG.
        const z=z0+1.63+j*(group>.57?2.16:4.83)+r()*3.29,shift=(j*.88+.61*r())*2.9+(archSide===side?3.7:0),
          x=side*(8.46+shift+3.26*(1-group)),s=.51+.52*r()+.39*group,
          h=s*(2.19+5.23*r())*(.68+.72*group),k=seedOf(r);
        if(!d&&j>0&&group<.64)continue;
        if(!d&&j>1)continue;
        if(j>0&&group<.44)continue;
        solid(m=>kelp(m,{z,x,height:h,radius:s,k},g,mode));
      }
      // A low Blender-grown understory anchors the larger procedural scaffold.
      // Keep center, yaw and dimensions identical across LOD. It is an
      // optional authored accent, never a dependency of the live reef.
      if(typeof ubBlenderProp==='function'&&typeof ubBlenderFaceCount==='function'){
        const rr=stream(seed^Math.imul(i*2+(side>0?1:0)+733,0x29615bd9));
        const key=rr()<.57?'kelp':'seaFan',lod=d?2:0,
          z=z0+4.12+9.1*rr(),x=side*(8.54+3.46*rr()),yaw=rr()*TAU,
          w=1.12+.69*rr(),h=key==='kelp'?1.26+1.19*rr():1.0+.87*rr(),
          depth=key==='kelp'?w*.67:w*.19;
        if(mesh.triangles+ubBlenderFaceCount(key,lod)<=limit)
          solid(m=>ubBlenderProp(m,key,lod,add(g(z,x),0,-.077,0),yaw,w,h,depth,key==='kelp'?27:28));
      }
      const z=z0+5.9+r()*5.4,x=side*(7.68+r()*3.92),w=1.19+1.72*r();
      const stone=seedOf(r);
      if(side!==archSide)solid(m=>reef(m,g(z,x),z,x,w,stone,mode,g));
      if(d){
        const q=z0+2.8+r()*10.7,xx=side*(7.30+r()*3.10),h=1.11+1.74*r(),w=.86+1.09*r();
        const seed0=seedOf(r),seed1=seedOf(r);
        solid(m=>fan(m,g(q,xx),h,w,angle,seed0,mode));
        if(group>.53)solid(m=>fan(m,g(q+1.2,xx+side*.88),h*.63,w*.79,angle+.8,seed1,mode));
        for(let l=0;l<9;l++){
          const zz=q+(r()-.47)*6.8,xx2=side*(6.02+r()*4.88),b=g(zz,xx2,-.024),a=r()*TAU;
          const len=.32+r()*.61,w=.048+.064*r(),up=.19+.57*r(),k=seedOf(r),tone=tint([.264,.373,.192],.74+.61*r());
          solid(m=>blade(m,b,a,len,w,up,k,3,tone));
        }
      }
    }
  }
  function wide(mesh,i,seed){
    const r=stream(seed^Math.imul(i+131,0x75421913)),g=(z,x)=>uPoint(z,x,uValleyRidge(z,x,seed)-1.4);
    for(const side of [-1,1])for(let n=0;n<5;n++){
      const z=i*48+3.1+r()*40,x=side*(57+r()*16+n*(12.0+n*.33)),w=1.65+r()*3.8;
      if(r()<.19)continue;
      reef(mesh,g(z,x),z,x,w,seedOf(r),'valley',g);
      if(n<3&&mesh.triangles<1130)kelp(mesh,{z:z+1.1,x:x+.78*side,height:5.7+r()*5.3,radius:.97+r()*.61,k:seedOf(r)},g,'far');
    }
  }

  function fish(mesh,base,heading,scale,palette){
    const c=Math.cos(heading),s=Math.sin(heading),q=(x,y,z)=>add(base,scale*(c*x-s*z),scale*y,scale*(s*x+c*z));
    // The same 30 body triangles carry analytic flank normals, a
    // longitudinal pigment coordinate and a belly-to-back colour ramp.
    // Keep the vertex animation on UV.y for every moving fin.
    const dorsal=tint(palette,.45),belly=mix(palette,[.88,.89,.73],.71);
    const gold=[.92,.59,.18],sideColor=mix(palette,gold,.17);
    const V=(x,y,z,n=null)=>{
      const p=[...q(x,y,z),base[2],Math.max(0,z-.02)];
      if(n){
        const [u,v,w]=unit(n);
        p.push(c*u-s*w,v,s*u+c*w);
      }
      p[8]=Math.min(1,Math.max(0,(z+.446)/1.037));
      return p;
    };
    const section=(z,w,h,slope)=>{
      const row=[[0,1],[1,.29],[.86,-.46],[0,-.8],[-.86,-.46],[-1,.29]];
      return row.map(([x,y])=>V(x*w,y*h,z,[x,y*w/h,slope]));
    };
    const head=section(-.247,.097,.131,-.37),mid=section(-.057,.128,.189,.026),tail=section(.337,.023,.042,.38);
    const nose=V(0,-.009,-.446,[0,0,-1]),tones=[dorsal,sideColor,palette,belly,palette,sideColor];
    for(let i=0;i<6;i++){
      const j=(i+1)%6;
      mesh.tri(nose,head[i],head[j],29,sideColor,tones[i],tones[j]);
      mesh.tri(head[i],mid[i],mid[j],29,tones[i],tones[i],tones[j])
          .tri(mid[j],head[j],head[i],29,tones[j],tones[j],tones[i]);
      mesh.tri(mid[i],tail[i],tail[j],29,tones[i],gold,tones[j])
          .tri(tail[j],mid[j],mid[i],29,tones[j],tones[j],tones[i]);
    }
    const fork=V(0,0,.473);
    for(const dir of [-1,1]){
      const root=V(.107*dir,.019,-.098);
      mesh.tri(root,V(.196*dir,-.104,.097),V(.116*dir,-.012,.118),29,sideColor,dorsal,gold);
      // The eye is rigid. Its unused bend channel tags a small iris and
      // catchlight on the two original faces, without adding any geometry.
      const eye=(dy,dz)=>{
        const p=V((.106+.088*dz-.128*dy)*dir,.038+dy,-.241+dz,[dir,.08,-.14]);
        p[3]=dz/.041;p[4]=-2.2+dy/.041;
        return p;
      };
      mesh.tri(eye(.049,0),eye(0,.049),eye(0,-.049),29,tint(sideColor,.63),sideColor,sideColor)
          .tri(eye(-.049,0),eye(0,-.049),eye(0,.049),29,palette,sideColor,sideColor);
      mesh.tri(tail[0],tail[3],V(0,dir*.157,.591),29,sideColor,gold,gold)
          .tri(tail[dir>0?3:0],fork,V(0,dir*.157,.591),29,gold,sideColor,gold);
    }
    mesh.tri(mid[0],V(0,.248,.082),V(0,.045,.268),29,dorsal,gold,dorsal);
  }

  globalThis.uUnderwaterShoal=function uUnderwaterShoal(){
    const m=new UMesh(),r=stream(12813849);
    for(let j=0;j<21;j++){
      const x=(r()-.5)*4.47,y=(r()-.5)*1.87,z=(r()-.5)*4.30,angle=(r()-.5)*.44;
      const hue=mix([.094,.268,.475],[.67,.77,.71],r()*.85);
      fish(m,[x,y,z],angle,.34+r()*.44,hue);
    }
    return m;
  };
  u27Register(BIOME_UNDERWATER,{
    near(m,i,s,_soft,_crowns,room){patch(m,i,s,'near',Math.min(4410,room))},
    far(m,i,s,_soft,_crowns,room){patch(m,i,s,'far',Math.min(490,room))},
    valley(m,i,s){wide(m,i,s)}
  });
})();
