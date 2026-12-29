/* Granite Shelf: original local geometry after Yosemite's polished bedrock, erratics
   and Sentinel Dome exfoliation shell, NPS YOSE RL_00730. No reference pixels shipped. */
(() => {
  const TAU=Math.PI*2, mix=(a,b,t)=>a+(b-a)*t, scale=(c,k)=>c.map(x=>x*k);
  const granite=[.597,.609,.629],warm=[.563,.534,.50],lichen=[.462,.513,.357],trunk=[.46,.372,.287];
  const unit=(x,y,z)=>{let l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l]};
  const add=(a,x,y,z)=>[a[0]+x,a[1]+y,a[2]+z];
  // Intersect actual near-bank triangles. The small independent mesh never
  // touches the tread or changes any terrain/collision inputs.
  const ground=uNaturalBank(true);
  // A glacial rib has a shallow windward ramp and a plucked, split lee.
  // Keep the large fracture on the same side at both mesh resolutions.
  function tor(m,p,rx,rz,h,angle,key,n,profile,col,wear,footY){
    const r=stream(key),ca=Math.cos(angle),sa=Math.sin(angle),a0=r()*TAU,dip=(r()-.47)*.44;
    const harm=r()*TAU,rot=r()*TAU,large=rx>1.3,slant=Math.sin(rot)*.18;
    const outline=Array.from({length:n},(_,i)=>{
      const a=i*TAU/n+a0,w=1+.113*Math.sin(3*a+harm)+.078*Math.cos(5*a+rot);
      const x=Math.cos(a),z=Math.sin(a),cut=Math.max(0,Math.cos(a*2+harm))**9;
      const face=Math.min(.74+.091*Math.sin(3*a+harm),x*w);
      const shoulder=Math.sin(a+rot)*.63+Math.sin(3*a+harm)*.37;
      return [face,z*w,.91+.093*shoulder+.07*r(),cut,shoulder];
    });
    let last=null;
    for(let row=0;row<profile.length;row++){
      const [radius,y,ny,light]=profile[row];
      const ring=outline.map(([x,z,shade,cut,shoulder],i)=>{
        const liftSide=large?Math.min(1,Math.max(0,y*1.6)):0;
        const peel=liftSide*(.14*shoulder-.19*cut-.21*x+.047*Math.sin(12*y+rot));
        const localX=radius*rx*x*(1+peel),localZ=radius*rz*z*(1+peel),dx=ca*localX-sa*localZ,dz=sa*localX+ca*localZ;
        const top=1-radius,lift=h*(y+dip*x*radius+slant*z*radius+
          liftSide*radius*(.21*shoulder-.18*cut)+.073*shoulder*Math.sin(Math.PI*y));
        const nn=unit((ca*x/rx-sa*z/rz)*(1-ny),ny/Math.max(.35,h),(sa*x/rx+ca*z/rz)*(1-ny));
        const X=p[0]+dx+top*rx*(.13+.18*Math.cos(harm)),Z=p[2]+dz+top*rz*.21*Math.sin(rot);
        const Y=row===0&&footY?Math.min(p[1]+lift,footY(X,Z)-.10):p[1]+lift;
        const v=[X,Y,Z,.22*X+.04*Z+.064*Y,.212*Z+.142*Y,...nn];
        v.smooth=large?.66-.38*cut:.49;
        const patch=wear*Math.max(0,Math.sin(i*TAU/n*2+harm)*.77+Math.cos(i*TAU/n+row*.36)*.24-.25);
        const tint=col.map((t,ch)=>mix(t,lichen[ch],patch));
        return [v,scale(tint,light*shade*(1.-cut*.33*liftSide))];
      });
      if(last)for(let i=0;i<n;i++){const j=(i+1)%n,[a,A]=last[i],[b,B]=last[j],[c,C]=ring[j],[d,D]=ring[i];m.tri(a,d,b,24,A,D,B).tri(d,c,b,24,D,C,B);
        // Faint interrupted sheet joint, not a solid dark stripe wrapping the stone.
        if(profile===sheet&&rx>1.8&&row===3&&Math.cos((i+.5)*TAU/n+harm)>.1){
          const inset=(A,B,t)=>{const v=A.map((x,k)=>mix(x,B[k],t));return [...v.slice(0,3).map((x,k)=>x+v[k+5]*.012),...v.slice(3)];};
          const f=.47+.12*Math.sin(i*TAU/n*2+harm),f1=.47+.12*Math.sin(j*TAU/n*2+harm);
          const edge=Math.min(.115,.05+.04*Math.cos(i*TAU/n+harm));
          m.quad(inset(a,d,f),inset(b,c,f1),inset(b,c,f1+edge),inset(a,d,f+edge),24,scale(col,.60));
        }}
      last=ring;
    }
    const X=p[0]+rx*(.13+.18*Math.cos(harm)),Y=p[1]+h*1.014,Z=p[2]+rz*.21*Math.sin(rot),crown=[X,Y,Z,.22*X+.04*Z+.064*Y,.212*Z+.142*Y,0,1,0];
    for(let i=0;i<n;i++){const [a,A]=last[i],[b,B]=last[(i+1)%n];m.tri(b,a,crown,24,B,A,col);}
  }
  const sheet=[[1.03,-.57,.14,.56],[1,.13,.14,.7],[.81,.39,.59,.98],[.82,.5,.21,.76],[.60,.84,.56,.99],[.30,.98,.93,1.04]];
  const erratic=[[.88,-.41,.03,.53],[1,.11,.08,.72],[.87,.31,.36,.95],[.81,.65,.16,.82],[.70,.86,.54,.96],[.28,.971,.94,1.05]];
  const chip=[[.86,-.38,0,.68],[1,.28,.16,.82],[.72,.76,.44,.95],[.34,.97,.90,1.01]];
  const coarse=rows=>[rows[0],rows[Math.floor(rows.length/2)],rows.at(-2)];
  function limb(m,a,b,ra,rb,col,n=5){
    const u=unit(b[0]-a[0],b[1]-a[1],b[2]-a[2]),v=unit(u[1],-u[0],0),w=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const rings=[a,b].map((p,t)=>Array.from({length:n},(_,i)=>{const ph=i*TAU/n,dir=v.map((n,j)=>n*Math.cos(ph)+w[j]*Math.sin(ph));
      return [...p.map((s,j)=>s+(t?rb:ra)*dir[j]),i/n,t,...dir];}));
    for(let i=0;i<n;i++){const j=(i+1)%n;m.quad(rings[0][i],rings[0][j],rings[1][j],rings[1][i],1,scale(col,.93+.13*Math.cos(i*2.7)));}
  }
  function tuft(m,p,az,w,h,coarse){
    // Local photographic needle atlas. Open sprays, not opaque cone tiers.
    const n=coarse?2:3;
    for(let t=0;t<n;t++){
      const color=scale([.68,.78,.67],.81+.14*t);
      uAttachedSpray(m,p,az+t*1.37,w*(1-.12*t),h*(1+.18*t),.31*w,0,color,-.14*h,.22,coarse);
    }
  }
  function pine(m,p,h,key,lod,shade,crowns){
    const r=stream(key),az=r()*TAU,dx=Math.cos(az),dz=Math.sin(az),tilt=(.075+r()*.13)*h;
    const knots=[p,add(p,dx*tilt*.23,h*.24,dz*tilt*.23),add(p,dx*tilt*.68,h*.5,dz*tilt*.68),add(p,dx*tilt*.93,h*.77,dz*tilt*.93),add(p,dx*tilt*.87,h,dz*tilt*.87)];
    const rr=[.041,.029,.021,.012,.001];for(let i=1;i<5;i++)limb(m,knots[i-1],knots[i],h*rr[i-1],h*rr[i],trunk,lod?3:6);
    if(crowns)(crowns.wood??=[]).push([knots[0],knots[2],h*.041,h*.024]);
    const mks=lod?6:11;
    for(let j=0;j<mks;j++){
      const t=(j+.2)/mks,l=(lod?1.12:1)*h*(.256*(1-t)+.099)*(.73+.32*r()),a=az+j*2.40+(r()-.5)*.51;
      const k=1.09+2.75*t,i=Math.floor(k),f=k-i,base=knots[i].map((v,n)=>mix(v,knots[i+1][n],f)),ex=Math.cos(a),ez=Math.sin(a);
      const elbow=add(base,ex*l*.49,-h*.019,ez*l*.49),end=add(base,ex*l+dx*tilt*.11,h*(.018+r()*.053),ez*l+dz*tilt*.11);
      if(!lod){limb(m,base,elbow,h*.016,h*.009,trunk,3);limb(m,elbow,end,h*.010,.016,trunk,3);}
      else uTreeTwig(m,base,end,a,Math.max(.038,h*.014),trunk);
      tuft(m,end,a+.75,l*1.16,h*(.118+.064*(1-t)),lod);
      if(!lod)tuft(m,elbow,a-1.6,l*.78,h*.105,true);
      if(crowns&&j%2===0)crowns.push([...end,a,l*.95,h*.19,l*.87]);
    }
    tuft(m,knots[4],az,h*.143,h*.136,lod);
  }
  function field(index,seed){
    const group=Math.floor(index/3),r=stream(seed^Math.imul(group+91,0x598531a1)),skip=Math.floor(r()*3);
    const s=r()<.5?-1:1,offset=((index%3)+3)%3;
    const q=stream(seed^Math.imul(index+73,0x7740a23d)),side=offset===skip?-s:s;
    const z=16*index+4.4+q()*7.2,x=side*(side>0?uTrailCreek(z)[1]+2.7+q()*2.2:7.8+q()*2.6);
    return {q,side,z,x,quiet:offset===skip,root:1+Math.floor(q()*0x3fffffff)};
  }
  function scenery(m,i,seed,lod,shade,crowns){
    const {q,side,z,x,quiet,root}=field(i,seed),angular=q()*1.34+.23;
    const g=ground(z,x),rx=(.87+.34*q())*(quiet?1.7:2.9),rz=(.89+.26*q())*(quiet?2.45:4.15),h=(quiet?.72:1.55)*(.94+.26*q());
    const rng=stream(root^0x617b2c),key=()=>Math.floor(rng()*0x3fffffff),S=lod?coarse(sheet):sheet,E=lod?coarse(erratic):erratic;
    // Chunky erratics occupy a minority of cells. Bedrock ribs are broadly
    // aligned along the ice flow, not lined up like an artificial retaining wall.
    const contact=(cx,cz)=>ground.world(cx,cz,z+cz-g[2],x+cx-g[0])[1];
    const foot=add(g,0,-.17*h,0);tor(m,foot,rx,rz,h,angular,root,lod?7:15,S,granite,.62,contact);
    if(!quiet){
      const sub=ground(z+1.5,x+side*1.65);tor(m,add(sub,0,-.32,0),rx*.86,rz*.94,h*1.15,angular+.075,key(),lod?7:13,S,warm,.53,contact);
      if(q()<.73){
        const dz=rz*.49,dx=side*rx*.53;
        const b=ground(z-dz,x+dx);
        tor(m,add(b,0,-.17*h,0),rx*.86,rz*.62,h*(.78+.79*q()),angular+.57,key(),lod?8:15,E,scale(granite,.97),.61,contact);
      }
    }
    const treeZ=z+2.6+q()*3,treeX=x+side*(1.45+q()*2.4),treeP=ground(treeZ,treeX),tall=(quiet?1.85:5.25)+q()*3.2;
    if(!quiet||q()<.71)pine(m,add(treeP,0,-.085,0),tall,root^0x62744,lod,shade,crowns);
    if(lod)return;
    // A talus tongue grows below an exposed joint in the connected outcrop.
    // Large blocks anchor its toe, interspersed with the ordinary chips.
    if(!quiet&&q()<.73)for(let k=0;k<2;k++){
      const dz=(k-.7)*(1.08+q())+q()*.69,zz=z+dz;
      const xx=side*Math.max(side<0?6.24:uTrailCreek(zz)[1]+.78,Math.abs(x)-1.77-q()*1.7);
      const rib=.49+q()*.43,g0=ground(zz,xx);
      tor(m,g0,rib,rib*(1+.33*q()),rib*(.64+.34*q()),angular+q()*.82,key(),8,chip,
        scale(granite,.89+.12*q()),.52,(cx,cz)=>ground.world(cx,cz,zz+cz-g0[2],xx+cx-g0[0])[1]);
    }
    const scat=quiet?3:7;
    for(let j=0;j<scat;j++){const zz=z+(rng()-.5)*6.8,xx=side*Math.max(side<0?5.8:uTrailCreek(zz)[1]+.26,Math.abs(x)-1.4+rng()*1.8);
      const d=.105+.51*rng()**2;tor(m,ground(zz,xx),d,d*(1.1+rng()*.52),d*(.45+rng()*.46),angular+rng(),key(),6,chip,scale(granite,.85+.14*rng()),.44,
        (px,pz)=>ground.world(px,pz,zz,xx)[1]);}
  }
  function valley(m,i,seed,shade,crowns,room){
    // Offset, dipping shoulders and plucked buttresses. Each has a real
    // rooted skirt, even where an outer bank turns under an overhang.
    const r=stream(seed^Math.imul(i+179,19772621));
    // Isles of subalpine timber rooted in cracks below the distant granite
    // are intentionally discontinuous. Keep the two sides at different levels.
    const trees=stream(seed^Math.imul(i+17,88711531));
    for(const side of [-1,1]){
      if(trees()<.24)continue;
      const station=i*48+9+trees()*29,dist=side*(21+trees()*15),n=2+Math.floor(trees()*3);
      for(let j=0;j<n;j++){
        const zz=station+(j-(n-1)*.5)*(2.4+trees()*2.9),xx=dist+side*(trees()-.42)*6.8;
        const p=ground(zz,xx,-.18),h=3.7+trees()*5,key=Math.floor(trees()*1e8);
        if(m.triangles+64<=room)pine(m,p,h,key,true,null,null);
      }
    }
    if(r()<.40)return;
    const s=r()<.5?-1:1,z=i*48+19+r()*11,x=s*(62+32*r());
    const a=r()*1.73,rx=12+r()*12,rz=16+r()*12,h=8+r()*15;
    function bed(dz,dx,w,l,height,angle,profile,col,n){
      const zz=z+dz,xx=x+s*dx,p=ground(zz,xx,-.21*height),key=Math.floor(r()*1e8);
      const fit=(X,Z)=>ground.world(X,Z,zz+Z-p[2],xx+X-p[0])[1];
      if(m.triangles+n*(2*profile.length+1)<=room)
        tor(m,p,w,l,height,angle,key,n,profile,col,.54,fit);
    }
    bed(0,0,rx,rz,h,a,sheet,scale(granite,.87),15);
    bed(.49*rz,rx*.47,.63*rx,rz*.72,h*(.59+.42*r()),a+.21,erratic,warm,11);
    bed(-.48*rz,-rx*.57,rx*.53,rz*.66,h*.56,a-.17,erratic,scale(granite,.76),10);
    bed(-.17*rz,-rx*.83,rx*.38,rz*.52,h*.31,a+.65,chip,warm,8);
  }
  u27Register(3,{near:(m,i,s,shade,crowns)=>scenery(m,i,s,false,shade,crowns),far:(m,i,s)=>scenery(m,i,s,true),valley});
})();
