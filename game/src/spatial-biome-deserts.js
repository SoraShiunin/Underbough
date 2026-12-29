/*
 * The three desert families share a seeded wind direction but not a silhouette,
 * ecology or drainage regime. These are native world meshes, not decals that
 * turn to face the rider. Only the biome profiles alter the course recipe;
 * there are no new physics contacts or rewards.
 */
const uDesertMix=(a,b,t)=>a.map((v,k)=>bm(v,b[k],t));
// A sedimentary escarpment is a connected line of spurs with a buried
// alluvial foot. All three distances sample the same erosion functions.
// Width is across the valley, depth is along the face. The inner edge stays
// outside the course even when one side of the fin is deeply undercut.
const uErodedBluff=(()=>{
  let bank;
  const palettes={
    3:['383d3a','686c68','959187','aaa69b','575c59'],
    6:['5e3926','935332','c7864e','d9b084','81472e'],
    9:['3d443d','756f5d','adac94','c8c0a3','626b50'],
    12:['182128','303d43','455359','657374','222c34'],
    13:['183c43','375757','69796a','969b78','6a5057'],
    14:['663822','925831','b47a4f','e3b078','81472d'],
    15:['604137','99553e','b67554','d6b68d','694653'],
    16:['806759','a4917c','d0c4aa','f2ebd8','8e786f']
  };
  return function(m,z,x,width,depth,height,yaw,key,id,grade=2,sideLobe=false){
    const {offset,mix,tint,C,S,tau}=UBForm;
    bank??=uNaturalBank(true);
    const rng=stream(key),world=grade===3,small=grade===0;
    const chert=id===15||id===6,halite=id===16;
    // Keep the salt crest, ledges and embedded foot. Thin halite plates
    // need fewer intermediate rings than a full-height sandstone cliff.
    const n=halite?(small?10:20):small?12:world?22:grade===1?20:m.small?24:36;
    const levels=halite?(small?[0,.34,.62,.89,1]:[0,.16,.34,.45,.62,.83,.88,.95,1]):
      small?[0,.16,.34,.47,.63,.77,.89,.967,1]:
      world||grade===1?[0,.10,.19,.29,.34,.45,.52,.62,.68,.77,.83,.88,.95,.98,1]:
      [0,.064,.13,.19,.246,.295,.33,.365,.414,.46,.49,.517,.569,.61,.654,.703,.77,.806,.84,.89,.921,.953,.978,1];
    const [foot,dark,roan,cap,band]=palettes[id].map(uPigment);
    const q=bank(z,x),cy=C(yaw),sy=S(yaw),phase=tau*rng(),tilt=.34*(rng()-.5),run=.42*(rng()-.5);
    const slim=rng(),reach=(sideLobe?.31:.18)+.36*rng(),flank=.68+.24*rng();
    const dip=(rng()-.5)*.381,shift=.11+.54*rng(),seed=key^0x46e753;
    const profile=Array.from({length:n},(_,i)=>{
      const a=i*tau/n,cs=C(a),sn=S(a);
      const points=.57+.43*S(3*a+phase)*C(a*2-phase);
      const nose=Math.abs(S(4*a+phase+.62*S(3*a+phase)));
      const fracture=.46+.37*C(7*a+1.91*phase)+.17*S(13*a-phase);
      const fan=.74+.24*points+.084*C(a*3+phase);
      const crest=1-.069*points-.034*fracture+.104*sn*dip;
      const seam=1-Math.pow(Math.abs(C(2*a+phase+.38*S(5*a))),14);
      const tooth=chert?.108+.036*sideLobe:.067;
      const crag=crest-(1-seam)*tooth-(1-nose)*.061-(1-sn*sn)*.084*slim+dip*sn;
      return {cs,sn,nose,fracture,fan,seam,crag,angle:a};
    });
    const row=levels.map(t=>profile.map(lobe=>{
      const {cs,sn,angle,nose,fracture,fan,seam,crag}=lobe;
      const shelf=smooth(.18,.37,t)*.22+smooth(.44,.48,t)*.051+smooth(.80,.86,t)*.047;
      const joint=.91+.105*nose+.068*fracture-(1-seam)*.17;
      const fault=.029*S(t*24+phase)+.023*C(t*49+2*sn)+.014*S(61*t+phase+angle*3);
      const edge=1-(1-flank)*t-shelf+fault*(.32+.68*smooth(.12,.21,t));
      const radius=fan*(edge+.20*(1-smooth(0,.27,t)))*bm(1,joint,smooth(.06,.38,t));
      const size=radius*(1-reach*Math.pow(t,3.8))*(1-smooth(.94,1,t)*.41);
      const bx=width*(cs*size+tilt*t*(.71+.28*sn)+.092*S(3*angle+phase)*t);
      const bz=depth*(sn*radius*(1-.12*t)+run*t);
      const dx=bx*cy-bz*sy,dz=bx*sy+bz*cy;
      // Roll broad outcrops off before they hit the safety margin.
      // Hard clipping all the inner vertices together made sheer slabs.
      const max=Math.max(.08,Math.abs(x)-5.87),k=Math.abs(dx)/max;
      const lean=k<=.69?dx:Math.sign(dx)*max*(.69+.31*(k-.69)/(k-.38));
      const cut=(.18*sn+.08*cs)*t*(1-t);
      const h=height*(t*(1+(crag-1)*(.78+.22*t))+cut);
      const v=offset(q,lean,h,dz);
      if(t===0)v[1]=Math.min(q[1]-.31,bank.world(v[0],v[2],z+dz,x+lean,-.44)[1]-.08*height);
      const bed=(v[1]+.052*v[0]+.021*v[2])/(world?9.8:4.7);
      const iron=uValeNoise(bed*.83,shift,seed),ash=uValeNoise(bed*2.7,.32*shift,seed^179);
      const seamTone=smooth(.38,.47,ash)*(1-smooth(.5,.57,ash));
      let color=mix(dark,roan,.18+.66*iron);
      color=mix(color,band,.48*seamTone+.32*(1-iron));
      const exposure=.79+.136*seam+.064*fracture+.068*nose;
      color=mix(color,cap,.66*smooth(.79,.99,t)+.27*smooth(.57,.84,ash));
      color=mix(foot,color,smooth(.03,.34,t));
      v.shade=tint(color,exposure*(halite?1.05:1));
      return v;
    }));
    for(let j=0;j<row.length;j++)for(let i=0;i<n;i++){
      const a=row[j][(i+n-1)%n],b=row[j][(i+1)%n],v=row[j][i];
      const l=row[Math.max(0,j-1)][i],u=row[Math.min(j+1,row.length-1)][i];
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
      const x=u[0]-l[0],y=u[1]-l[1],z=u[2]-l[2];
      const nx=y*dz-z*dy,ny=z*dx-x*dz,nz=x*dy-y*dx;
      const inv=1/(Math.hypot(nx,ny,nz)||1);
      v.push(0,0,nx*inv,ny*inv,nz*inv);
    }
    const mat=halite?7.132:7.024;
    for(let j=1;j<row.length;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n;
      const a=row[j-1][i],b=row[j][i],c=row[j][k],d=row[j-1][k];
      uTrailFaceColors(m,a,b,c,d,mat,a.shade,b.shade,c.shade,d.shade);
    }
    // A cap follows the broken crest and closes every last edge.
    const top=row.at(-1),center=top.reduce((p,v)=>offset(p,v[0]/n,v[1]/n,v[2]/n),[0,0,0]);
    center[1]+=.019*height;
    for(let i=0;i<n;i++){
      const a=top[i],b=top[(i+1)%n];
      m.tri(a.slice(0,3),center,b.slice(0,3),mat,a.shade,cap,b.shade);
    }
  };
})();
function uDesertDune(z,x,seed,spread){
  const wind=(seed%1231)*.025,x0=x*1.10+z*.37+.70*Math.sin(z*.033+wind),
    ripple=uValeNoise(x*.024+5.68,z*.019,seed^0x15c9dd),
    phase=x0/spread+(ripple-.5)*.49+wind;
  const p=phase-Math.floor(phase);
  // Long shallow stoss side, steep lee face, rounded crest in both meshes.
  return smooth(.02,.74,p)*(1-smooth(.74,.988,p))*(.42+.70*ripple);
}
function uDesertNearHeight(z,x,seed,id){
  const a=Math.abs(x),side=Math.sign(x),sheet=uValeNoise(z*.034,side*3.1+x*.041,seed^0x573cd9);
  if(id===BIOME_DUNES){
    // Build a broad breaking crest into the bank itself. The tongue curls
    // towards the rider and tapers into the surrounding sand at both ends.
    const wind=z*.073+side*.61+(seed%1013)*.51;
    const axis=11.6+2.06*Math.sin(wind)+1.62*Math.cos(.39*wind+side);
    const reach=1-smooth(0,a>axis?6.7:4.7,Math.abs(a-axis));
    const slip=reach*(.42+.58*smooth(-.62,.55,Math.sin(wind*1.73+.83*side)));
    return smooth(6.6,17.4,a)*(1.4+5.1*uDesertDune(z,x,seed,24.5)+3.6*sheet)
      +smooth(15,35,a)*3.1*uDesertDune(z+77,x,seed^367,33.2)+1.63*slip-1.0;
  }
  if(id===BIOME_BADLANDS){
    const g=uValeNoise(z*.081+side*.37,x*.135,seed^0x147457);
    const wash=1-Math.abs(2*g-1);
    return smooth(6.9,19.1,a)*(4.1*(sheet-.35)+1.85*(1-wash*wash));
  }
  return smooth(8,28,a)*(-2.87+.28*(2*sheet-1));
}
// Measured from the already-resolved bank seam. An arid vista doesn't inherit a
// green-range silhouette behind a dry foreground. Keep relief at the first
// cross-section exactly zero; the renderer blends this at both biome boundaries.
function uDesertRidge(z,x,seed,id,shore){
  const d=Math.abs(x),side=Math.sign(x),r=uValeNoise(d*.0082,z*.0077+side*.93,seed^0x46fe63),
    fringe=uValeNoise(d*.018,z*.0185+side*.77,seed^0x3fca73),edge=side<0?52:54,
    from=Math.max(0,d-edge),join=smooth(0,20,from);
  if(id===BIOME_DUNES){
    const bend=(r-.5)*31+11*Math.sin(z*.023+side*2.7),dune=uDesertDune(z,x+bend,seed,58.4);
    const distant=uDesertDune(z+110,x-1.42*bend,seed^451,119);
    const swale=uDesertDune(z+25,x+.51*bend,seed^17,87.6);
    return shore+join*(dune*(8.1+9.4*smooth(54,224,d))+(7.1*r-6.3)+swale*6.37
      +smooth(120,414,d)*(6.1+18.0*distant));
  }
  if(id===BIOME_BADLANDS){
    // A catchment branches down the talus, cutting through each softer
    // ledge. Space the vertical flutes in metres to survive the distant LOD.
    const gullies=uValeNoise(d*.051+.72*fringe,z*.058+side*.46,seed^0x2d0b41);
    const flutes=1-Math.abs(2*gullies-1);
    const wash=smooth(.14,.46,fringe)*(1-smooth(.64,.82,fringe));
    const rim=smooth(.29,.64,r+.15*(gullies-.5));
    const plateau=smooth(.58,.79,r+.13*(fringe-.47))*smooth(141,236,d);
    const cut=flutes*flutes*(1.9+5.7*rim)+3.1*(.52-gullies);
    const bench=smooth(.19,.62,fringe+.22*r)*smooth(12,65,from);
    return shore+join*(5.1+21.4*rim-5.73*wash+39*plateau
      +(fringe-.5)*16.2+5.82*bench-cut+(9.1+22.1*r)*smooth(179,430,d));
  }
  // An almost level salt crust ends at a low alluvial fan. Dark, broken
  // transverse spurs climb out behind it along the tectonic basin wall.
  const spur=1.-Math.abs(2*uValeNoise(d*.013+side*.4,z*.0098,seed^0x1556)-1);
  const fan=(.36+r*.59)*smooth(180,282,d),range=fan*(8+20*fringe+22*spur*spur)
    +smooth(254,444,d)*(8+39*r+17*fringe);
  return shore+join*(-1.11+.42*(fringe-.47)+range);
}
(()=>{
  const TAU=Math.PI*2, bank=uNaturalBank(),mix=uDesertMix,
    shift=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z],
    tint=(p,v)=>p.map(c=>clamp(c*v,0,1.20)),kof=r=>Math.floor(4294967295*r());
  const gold=[.708,.450,.227], buff=[.851,.610,.347], shadeS=[.544,.320,.152],
    dry=[.393,.383,.231], chalk=[.797,.768,.674], clay=[.604,.533,.438];

  function blade(m,p,a,h,length,w,palette,high){
    const dx=Math.cos(a),dz=Math.sin(a), tip=shift(p,dx*length,h*.68,dz*length),
      mid=shift(p,dx*length*.46,h,dz*length*.46),
      left=shift(mid,-dz*w,-.13*h,dx*w),right=shift(mid,dz*w,-.18*h,-dx*w),
      base=shift(p,-dz*w*.15,0,dx*w*.15);
    m.tri(p,left,mid,3,tint(palette,.64),palette,tint(palette,1.16));
    m.tri(p,mid,right,3,tint(palette,.59),tint(palette,1.15),tint(palette,.82));
    m.tri(left,tip,mid,3,palette,high,tint(palette,1.18));
    m.tri(right,mid,tip,3,tint(palette,.84),tint(palette,1.08),high);
    if(w>.035)m.tri(base,left,p,3,tint(palette,.69));
  }
  function plant(m,z,x,size,key,mode,kind){
    const r=stream(key),p=bank(z,x,-.035),a=r()*TAU,d=mode==='near',
      n=kind===1?(d?15:6):kind===2?(d?9:4):(d?12:5);
    if(kind===1){
      // Low woody scrub spreads in sheltered pockets. Attach the leaf sprays
      // at the end of real twigs so no leaves hang above the eroded floor.
      const forks=d?7:3;
      for(let j=0;j<forks;j++){
        const yaw=a+j*2.39,q=shift(p,Math.cos(yaw)*size*(.15+.38*r()),size*(.14+.39*r()),Math.sin(yaw)*size*.36);
        uTreeTwig(m,p,q,yaw,size*.066,[.31,.243,.16]);
        uAttachedSpray(m,q,yaw,.41*size,.29*size,.24*size,1,[1.15,.924,.69],-.07*size,.15,!d);
      }
      return;
    }
    for(let i=0;i<n;i++){
      const phi=a+i*2.39996+(r()-.5)*.7;
      const t=r(),l=(.32+.67*r())*size,h=(kind===1?.37+.60*t:.18+.51*t)*size,w=size*(kind===1?.044+.064*r():.010+.015*r());
      const b=shift(p,(r()-.5)*size*.38,r()*size*.08,(r()-.5)*size*.35);
      b[1]=bank.world(b[0],b[2],z,x,-.024)[1];
      const base=kind===1?mix([.216,.284,.182],[.414,.492,.291],r()):kind===2?
        mix([.277,.296,.238],[.529,.535,.401],r()):mix(dry,[.713,.619,.325],r()*.60);
      if(kind===2){
        // A two-sided ribbon keeps the bent tip without an extra midrib.
        const dx=Math.cos(phi),dz=Math.sin(phi),mid=shift(b,dx*l*.46,h*.9,dz*l*.46);
        const left=shift(mid,-dz*w,0,dx*w),right=shift(mid,dz*w,-h*.05,-dx*w);
        const tip=shift(b,dx*l,h*.68,dz*l);
        m.tri(b,left,right,3,tint(base,.64),base,tint(base,.88));
        m.tri(left,tip,right,3,base,tint(base,1.14),tint(base,.88));
      }else blade(m,b,phi,h,l,w,base,tint(base,1.14));
    }
  }
  function block(m,p,wide,long,h,a,key,mode,z,x,salt=false){
    const r=stream(key),c=Math.cos(a),s=Math.sin(a),n=mode==='near'?7:5,
      dune=[.493,.390,.261],tone=salt?mix(clay,chalk,r()*.60):mix(dune,[.706,.481,.310],r()*.63);
    const ring=(t,off)=>Array.from({length:n},(_,i)=>{
      const th=(i+off)*TAU/n,w=(.79+.21*r())*(1-t*.43);
      const x=Math.cos(th)*w*wide,z=Math.sin(th)*w*long;
      return shift(p,x*c-z*s,h*t*(.82+.21*r()),x*s+z*c);
    });
    const low=ring(0,0),tip=shift(p,-wide*.17,h,0);
    if(salt&&wide<.34){
      // Small, half-buried flakes only need an irregular top.
      for(const v of low)v[1]=Math.min(v[1],bank.world(v[0],v[2],z,x,-.016)[1]);
      for(let i=0;i<n;i++)m.tri(low[i],tip,low[(i+1)%n],7,tone,tint(tone,1.20),tint(tone,.86+.18*r()));
      return;
    }
    const high=ring(.82,.18);
    for(const v of low)v[1]=Math.min(v[1],bank.world(v[0],v[2],z,x,-.052)[1]);
    for(let i=0;i<n;i++){
      const j=(i+1)%n,c1=tint(tone,.78+.31*r());
      uTrailFaceColors(m,low[i],high[i],high[j],low[j],7,tint(c1,.77),c1,tint(c1,1.08),tint(c1,.82));
      m.tri(high[i],tip,high[j],7,tint(c1,1.12),tint(tone,1.20),c1);
    }
  }
  function arroyoRubble(m,z,x,w,l,h,az,key,mode,room){
    const b=bank(z,x,-.31);
    // Sink the lowest ring into the cut. Varying the proportions lets
    // a sandstone block read as a displaced slab when it rolls downslope.
    const feet=new Set();
    function fit(v){
      if(v[1]<b[1]+.25*h&&!feet.has(v)){
        feet.add(v);
        v[1]=Math.min(v[1],bank.world(v[0],v[2],z,x,-.13)[1]);
      }
      return v;
    }
    const wrap=q=>({tri(a,b,c,mat,ca,cb,cc){
      q.tri(fit(a),fit(b),fit(c),mat,ca,cb,cc);
    }});
    if(typeof ubBlenderProp==='function'&&u27Object(m,room,q=>{
      if(!ubBlenderProp(wrap(q),'sandstone',mode==='near'?2:1,b,az,w,h,l))
        block(q,b,w*.5,l*.5,h,az,key,mode,z,x);
    }))return;
    u27Object(m,room,q=>block(q,b,w*.5,l*.5,h,az,key,mode,z,x));
  }
  function grassField(m,i,seed,mode,room,kind){
    const r=stream(seed^Math.imul(i+7757,0x6513df33)),n=mode==='near'?9:3,base=i*SCENE_CHUNK;
    for(let j=0;j<n;j++){
      const side=r()<.5?-1:1,z=base+1.5+r()*13,x=side*(6.34+r()*(kind===1?8:6.4));
      const patch=uValeNoise(z*.055,x*.093,seed^0x41531),key=kof(r);
      if(kind===2&&(Math.abs(x)<8.6||patch<.57)||kind!==2&&patch<.38)continue;
      const s=(kind===1?.37:kind===2?.22:.24)+r()*(kind===1?.72:.46);
      u27Object(m,room,q=>plant(q,z,x,s,key,mode,kind));
    }
  }
  function sandRidges(m,i,seed,room){
    const r=stream(seed^Math.imul(i+199,0x16a8f4d5)),base=i*SCENE_CHUNK,s=r()<.52?-1:1;
    const z=base+3.1+r()*4.1,x=s*(9.1+r()*2.9),a=.29+r()*.27,c=Math.cos(a),e=Math.sin(a);
    // Geometry exists only in occasional patches, never on the riding line.
    // Tiny leading and trailing fillets soften the highlighted sand lips.
    u27Object(m,room,q=>{
      const strips=5+(r()*4|0);
      for(let j=0;j<strips;j++){
        const span=1.35+r()*.81,seeded=r()*2.9;
        let prev=null;
        for(let l=0;l<=5;l++){
          const t=l/5-.5,along=t*span,bend=.15*Math.cos(4*t+seeded),
            g=(offset,h)=>bank(z+along*c+(j*.44+bend+offset)*e,x+s*(along*e-(j*.44+bend+offset)*c),h);
          const edge=Math.sin(Math.PI*l/5),rows=[g(-.105,-.008),g(.008,.019*edge),g(.149,-.008)];
          const v=.82+.15*edge+.055*Math.sin(j*.77+l*.44);
          if(prev){
            const dark=mix(gold,shadeS,.27*edge),light=mix(gold,buff,.39+.20*edge);
            uTrailFaceColors(q,prev[0],rows[0],rows[1],prev[1],7,tint(dark,v),tint(dark,v),tint(gold,v),tint(gold,v));
            uTrailFaceColors(q,prev[1],rows[1],rows[2],prev[2],7,tint(light,v),tint(light,v),tint(gold,v),tint(gold,v));
          }
          prev=rows;
        }
      }
    });
  }
  function cactus(m,p,h,w,a,key,mode,room){
    u27Object(m,room,q=>{
      if(typeof ubBlenderProp==='function'&&ubBlenderProp(q,'cactus',mode==='near'?2:1,p,a,w,h,w*.66))return;
      const col=[.278,.401,.273],r=stream(key),x=Math.cos(a)*w,z=Math.sin(a)*w;
      const emit=(points,rs,n)=>{
        const vertex=(p,tr,ang)=>[...shift(p,Math.cos(ang)*tr,0,Math.sin(ang)*tr),ang/TAU,p[1],Math.cos(ang),0,Math.sin(ang)];
        for(let k=1;k<points.length;k++)for(let j=0;j<n;j++){
          const v=j*TAU/n,w=(j+1)*TAU/n,g=tint(col,.83+.17*Math.sin(j*2.4)+.065*k);
          q.quad(vertex(points[k-1],rs[k-1],v),vertex(points[k-1],rs[k-1],w),
            vertex(points[k],rs[k],w),vertex(points[k],rs[k],v),3,g);
        }
      };
      emit([p,shift(p,-x*.04,h*.58,-z*.05),shift(p,0,h*.95,0),shift(p,0,h,0)],[w*.133,w*.143,w*.13,0],mode==='near'?10:6);
      for(const s of [-1,1]){
        const t=.39+.21*r(),h0=h*(.69+.20*r());
        emit([shift(p,0,h*t,0),shift(p,x*s*.35,h*(t+.07),z*s*.35),shift(p,x*s*.46,h0,z*s*.46),shift(p,x*s*.46,h0+h*.05,z*s*.46)],
          [w*.092,w*.105,w*.077,0],mode==='near'?7:5);
      }
    });
  }
  // A small Voronoi colony expresses the irregular 3-way contractions of
  // evaporite crust. Including the neighboring sites keeps the clipped edges
  // shared; deliberately omit a few to leave fresher salt in the same patch.
  function saltCracks(m,i,seed,room){
    const base=i*SCENE_CHUNK;
    for(const side of [-1,1]){
      const r=stream(seed^Math.imul(i+731,0x512cd4af)^side),cx=(side<0?7.90:9.55)+r()*1.60,cz=base+5.2+r()*5.6,
        dx=.68+r()*.12,dz=.81+r()*.16,k=kof(r),site=(u,v)=>{
          const s=stream(k^Math.imul(u+71,0x1b052733)^Math.imul(v+193,0x6eed0e9d));
          return [cx+(u+.48*(s()-.5))*dx,cz+(v+.61*(s()-.5))*dz];
        };
      if(uValeNoise(cz*.046,side*2.8,seed^8651)<.27)continue;
      u27Object(m,room,q=>{
        for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++){
          const p=site(u,v),polygon=[[-1.2,-1.2],[1.2,-1.2],[1.2,1.2],[-1.2,1.2]].map(a=>[a[0]+p[0],a[1]+p[1]]);
          let poly=polygon;
          for(let du=-1;du<=1;du++)for(let dv=-1;dv<=1;dv++){
            if(!du&&!dv)continue;
            const n=site(u+du,v+dv),ax=n[0]-p[0],az=n[1]-p[1],c0=.5*(ax*(n[0]+p[0])+az*(n[1]+p[1]));
            const plane=t=>ax*t[0]+az*t[1]-c0, clipped=[];
            for(let l=0;l<poly.length;l++){
              const a=poly[l],b=poly[(l+1)%poly.length],sa=plane(a),sb=plane(b);
              if(sa<=0)clipped.push(a);
              if((sa>0)!==(sb>0))clipped.push(a.map((x,j)=>bm(x,b[j],sa/(sa-sb))));
            }
            poly=clipped;
          }
          for(let l=0;l<poly.length;l++){
            const a=poly[l],b=poly[(l+1)%poly.length],pad=(r()-.5)*.25;
            const px=(a[0]+b[0])*.5,pz=(a[1]+b[1])*.5;
            if(((px-cx)/(dx*2.55))**2+((pz-cz)/(dz*2.54))**2>1+pad||r()<.21)continue;
            // Each edge from its lexically earlier cell, to avoid coplanar overlap.
            let owns=true;
            for(let du=-1;du<=1&&owns;du++)for(let dv=-1;dv<=1&&owns;dv++){
              if(du>0||du===0&&dv>=0)continue;
              const n=site(u+du,v+dv),di=(px-n[0])**2+(pz-n[1])**2,pi=(px-p[0])**2+(pz-p[1])**2;
              if(Math.abs(di-pi)<1e-5)owns=false;
            }
            if(!owns)continue;
            const length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<.1)continue;
            const width=.011+.014*r(),ux=(b[1]-a[1])*width/length,uz=(a[0]-b[0])*width/length,
              vtx=(p,n,k)=>bank(p[1]+uz*n,side*(p[0]+ux*n),.024+.016*k),
              tone=mix([.436,.414,.366],clay,r()*.55);
            q.quad(vtx(a,.41,0),vtx(b,.45,0),vtx(b,-.44,0),vtx(a,-.42,0),7,tone);
            if(r()<.48)q.tri(vtx(a,.50,0),vtx(b,.5,0),vtx(b,1.9,1),7,tint(chalk,.89));
          }
        }
      });
    }
  }
  function dunes(m,i,seed,mode,room){
    if(mode==='valley')return;
    const r=stream(seed^Math.imul(i+349,0x673e5a89)),z=i*SCENE_CHUNK+3.3+r()*8.9,side=r()<.58?-1:1;
    const hard=uValeNoise(z*.029,side*9.2,seed^0x9875);
    if(hard<.39&&r()<.34){
      const x=side*(9.38+r()*3.41),p=bank(z,x,-.16),h=1.4+r()*2.3,w=h*(.29+r()*.2);
      cactus(m,p,h,w,r()*TAU,kof(r),mode,room);
      for(let j=0;j<(mode==='near'?4:2);j++){
        const zz=z+(r()-.5)*2.1,xx=x+(r()-.5)*1.62,q=bank(zz,xx,-.09),w=.22+r()*.51,k=kof(r),a=r()*TAU;
        u27Object(m,room,n=>block(n,q,w,w*.64,w*.52,a,k,mode,zz,xx));
      }
    }
    if(mode==='near'&&hard>.71)sandRidges(m,i,seed,room);
    grassField(m,i,seed,mode,room,0);
  }
  function badlands(m,i,seed,mode,room){
    const v=mode==='valley',step=v?VALLEY_SECTION:SCENE_CHUNK;
    const r=stream(seed^Math.imul(i+603,v?0x61bb528b:0x552ad3c5));
    const z=i*step+step*(.18+.59*r()),side=r()<.53?-1:1;
    const spread=uValeNoise(z*.025,side*2.7,seed^0xc209);
    const shape=r(),wide=v?(15+16*r()):(4.8+3.46*r());
    const deep=v?(18+18*r()):(6.1+5.88*r());
    const tall=(v?13.5+24*spread:4.5+9.3*spread)*(.61+.82*shape);
    const x=side*(v?84+56*r():10.7+wide+11.8*r());
    const yaw=-.31+r()*.73,main=kof(r);
    const grade=v?3:mode==='near'?2:0;
    // Leave broad alluvial fans open between the long ribs.
    if(spread>.36||i%4===0){
      const emit=(q,level)=>uErodedBluff(q,z,x,wide,deep,tall,yaw,main,15,level);
      if(!u27Object(m,room,q=>emit(q,grade))&&grade===2)
        u27Object(m,room,q=>emit(q,1));
      const cut=side*(v?11.8:3.71),zz=z+(r()-.47)*deep*1.53,k=kof(r);
      const H=tall*(.41+.36*r()),W=wide*(.49+.46*r());
      u27Object(m,room,q=>uErodedBluff(q,zz,x-cut,W,deep*.71,H,yaw+.21,k,15,grade===2?1:grade,true));
    }
    if(v)return;
    const x2=side*(7.8+1.02*r()),zz=z+(r()-.5)*3.8;
    if(shape>.39)arroyoRubble(m,zz,x2,1.6+r()*1.23,1.47+r()*1.18,.66+r()*.51,-.66+r()*1.92,kof(r),mode,room);
    grassField(m,i,seed,mode,room,1);
  }
  function flats(m,i,seed,mode,room){
    // Thin grass and loose chips fade out with the near layer. Keep the
    // pressure ridges and crystal clusters as the distant silhouettes.
    if(mode!=='near')return;
    // Both WebGL paths already shade the fissures in the surface itself.
    // Keep the sparse geometric colony only for the canvas rasterizer.
    if(m.software)saltCracks(m,i,seed,room);
    const r=stream(seed^Math.imul(i+5899,0x5413fbdf));
    for(let j=0;j<6;j++){
      const side=j%2?-1:1,z=i*SCENE_CHUNK+2.0+r()*12.0,x=side*(9.6+r()*7.89),w=.073+.67*r()**2,
        p=bank(z,x,-.037),k=kof(r),a=r()*TAU;
      if(r()<.22)continue;
      u27Object(m,room,q=>block(q,p,w,w*(.45+r()*.59),w*(.20+r()*.13),a,k,mode,z,x,true));
    }
    grassField(m,i,seed,mode,room,2);
  }

  for(const [id,shape] of [[BIOME_DUNES,dunes],[BIOME_BADLANDS,badlands],[BIOME_SALT,flats]]){
    const part=mode=>(m,i,s,_shade,_crowns,room)=>shape(m,i,s,mode,room);
    u27Register(id,{near:part('near'),far:part('far'),valley:part('valley')});
  }
})();
