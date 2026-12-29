// Fixed 16 m mesh cells use route coordinates for their seams, wood grain and hollow cuts.
const U_TRAIL_CELL=SCENE_CHUNK;
const U_TRAIL_HOLE_SCALE=1.013;
const U_TRAIL_HOLE_STEPS=22;
const BIOME_DECK_TONE=[[1,1,1],[.85,.94,.76],[1.055,1.01,.88],[.84,.93,1.06],[1.08,.91,.72],[.80,.96,.93],
  [.88,.82,.77],[.93,.97,1.01],[.92,1.04,.78],[.95,.99,1.12],[.92,.94,1.15],[1.20,.99,.73],[.92,.98,1.12],[.90,1.12,1.19],[1.14,.91,.59],[1.16,.83,.72],[1.17,1.12,1.01]];
function uTrailNoise(z,x){return UBlood.e.ub_grain(z,x)}
function uTreadHeight(z,x){
  return UBlood.e.ub_tread(z,x,activeRoute?.expedition?UTraverse.rise(activeRoute,z,x):0);
}
function uTrailEdge(z,side){return UBlood.e.ub_verge(z,side)}
function uTrailWear(z,x){return UBlood.e.ub_wear(z,x)}
function uTrailHeartTint(z,x,wear=uTrailWear(z,x),damp=uTrailHabitat(z,Math.sign(x)||1)){
  const side=smooth(2.6,4.8,Math.abs(x));
  const film=smooth(.02,.58,wear+.29*side), tone=.96+.11*wear-.085*side;
  const pocket=damp*smooth(2.35,4.7,Math.abs(x));
  const rgb=[tone*(1-.18*film)*(1-.59*pocket),tone*(.98-.07*film)*(1-.37*pocket),tone*(.93-.14*film)*(1-.63*pocket)];
  if(!activeRoute.biome)return rgb;
  const [a,b,t]=biomeField(activeRoute,z);
  if(!a&&!b)return rgb;
  return rgb.map((v,k)=>v*bm(BIOME_DECK_TONE[a][k],BIOME_DECK_TONE[b][k],t));
}
// Water, humus and moss settle in pockets at the sides of the timber, rather
// than forming two continuous stripes. The worn center stays open and legible.
function uTrailHabitat(z,side){return UBlood.e.ub_habitat(z,side)}
function uTrailVertex(z,x,height){
  const across=(uTreadHeight(z,x+.18)-uTreadHeight(z,x-.18))/.36;
  const along=(altitude(z+.18)+uTreadHeight(z+.18,x)-altitude(z-.18)-uTreadHeight(z-.18,x))/.36;
  const turn=slopeX(z);
  return uTrailFrame(z,x,height,across,along,turn,1/Math.hypot(1,turn));
}
function uTrailFrame(z,x,height,across,along,turn,f){
  const p=uPoint(z,x,height);
  // The new scan is tileable in both axes; sample in local trail coordinates.
  const meander=.28*Math.sin(z*.19)+.17*Math.sin(z*.39+.73);
  p[3]=(x+meander)*.153;p[4]=z*.126+.019*x;
  // Consistent analytical-frame normals across each pair of tread triangles.
  // Geometry and collision samples stay at exactly the same positions.
  const n=1/Math.hypot(1,across,along);
  p[5]=-(across+along*turn)*f*n;p[6]=n;p[7]=(across*turn-along)*f*n;
  return p;
}
function uTrailIntervals(index,hole){
  const start=index*U_TRAIL_CELL,end=start+U_TRAIL_CELL,rows=[];
  for(let z=start;z<=end;z+=2){
    // Within a hollow the regular rows are replaced by angular lip samples.
    if(!hole||z===start||z===end||Math.abs(z-hole.z)>=(hole.length??2.9)*U_TRAIL_HOLE_SCALE)rows.push(z);
  }
  if(hole){
    const length=(hole.length??2.9)*U_TRAIL_HOLE_SCALE;
    for(let i=0;i<=U_TRAIL_HOLE_STEPS;i++){
      const z=hole.z-length*Math.cos(Math.PI*i/U_TRAIL_HOLE_STEPS);
      if(z>start+1e-6&&z<end-1e-6)rows.push(z);
    }
  }
  rows.sort((a,b)=>a-b);
  return rows.filter((z,i)=>!i||z-rows[i-1]>1e-6);
}
function uTrailHoleHalf(o,z){
  const dz=(z-o.z)/((o.length??2.9)*U_TRAIL_HOLE_SCALE);
  return Math.abs(dz)>=1-1e-10?0:o.r*U_TRAIL_HOLE_SCALE*Math.sqrt(1-dz*dz);
}
function uTrailLipOffset(o,z,side){
  const half=uTrailHoleHalf(o,z),angle=Math.acos(clamp((z-o.z)/((o.length??2.9)*U_TRAIL_HOLE_SCALE),-1,1));
  // Broken sidewall bites instead of a symmetrical, saw-cut oval. Never put
  // extra material back into the opening; at an outer shoulder, end at the
  // wood's edge rather than drawing a self-intersecting reversed tread strip.
  const roll=.48+.31*Math.sin(angle*3.35+side*2.08+o.z)+.23*Math.sin(angle*9.3-side*1.1+o.i*.17);
  const split=smooth(.24,.91,roll),nick=Math.max(0,Math.sin(angle*15.3+o.z*.73+side*2))**3;
  const raw=half*(.012+.117*split+.039*nick);
  const fray=activeRoute.biome&&typeof UContactArt!=='undefined'?UContactArt.rimProfile(o,z,side,half,raw):raw;
  const room=Math.max(0,uTrailEdge(z,side)-side*o.x);
  return side*Math.min(room,half+fray);
}
// Cut a shallow crumbling bevel into the actual tread triangles. The shaft
// must use this very same first row; no floating "rim" decal or extra lip cap.
function uMouthSurface(o,z,side,x,f){
  const top=uTreadHeight(z,x);
  if(!o||f>=.45)return top;
  const half=uTrailHoleHalf(o,z);
  if(half<.0001)return top;
  const n=uTrailNoise(z*1.43,side*7.7+o.i*.21),shelf=smooth(.02,.42,half/o.r);
  const worn=(.100+.068*n+.052*Math.max(0,Math.sin(z*1.9+side*2.7)))*
    (1-smooth(0,.29+.065*n,f));
  return top-worn*shelf;
}
function uMouthVertex(o,z,side,x,f){
  const y=uMouthSurface(o,z,side,x,f),p=uTrailVertex(z,x,y);
  if(!o||f>.40||uTrailHoleHalf(o,z)<.001)return p;
  const at=(z,x)=>{
    const rim=o.x+uTrailLipOffset(o,z,side);
    const width=Math.max(.001,uTrailEdge(z,side)-side*rim);
    return uMouthSurface(o,z,side,x,clamp(side*(x-rim)/width,0,1));
  };
  const across=(at(z,x+.065)-at(z,x-.065))/.13;
  const along=(altitude(z+.09)+at(z+.09,x)-altitude(z-.09)-at(z-.09,x))/.18;
  const turn=slopeX(z),facing=1/Math.hypot(1,turn),n=1/Math.hypot(1,across,along);
  p[5]=-(across+along*turn)*facing*n;p[6]=n;p[7]=(across*turn-along)*facing*n;
  return p;
}
function uMouthColor(o,z,side,x,f,lipX){
  const native=uTrailHeartTint(z,x);
  const field=o&&typeof uPassageBypassTint==='function'?uPassageBypassTint(activeRoute,o,z,x,native):native;
  if(!o||f>=.43)return field;
  const half=uTrailHoleHalf(o,z)/Math.max(.01,o.r),a=smooth(.01,.37,half);
  if(!a)return field;
  if(activeRoute.biome&&typeof uWorldAt==='function'&&biomeId(activeRoute,o.z)){
    const h=uWorldAt(activeRoute,o.z),stain=.5+.5*uTrailWear(z*1.52,x*.87);
    const exposed=UBForm.mix(h.edge,h.bed,.23+.47*stain);
    return UBForm.mix(field,exposed,a*(1-smooth(.015,.22,f))*.87);
  }
  const q=uTrailNoise(z*1.29,side*6.6+o.i*.31),scab=uTrailWear(z*1.38,x*.83);
  const rot=smooth(.08,.72,.51+.32*q+.26*scab);
  const jag=.5+.5*Math.sin(z*5.7+side*1.8);
  const nearest=1-smooth(.012,.13+.047*q,f),wash=1-smooth(.08,.33+.091*q,f);
  const naked=[.908+.056*q,.644+.060*q,.379+.055*q],wet=[.421,.306,.224],
    grit=[.489+.057*scab,.442+.058*q,.296+.043*scab];
  const bark=naked.map((c,i)=>c+(wet[i]-c)*rot*(.66+.34*jag));
  const ash=bark.map((c,i)=>c+(grit[i]-c)*(1-nearest)*.83);
  const shade=field.map((v,i)=>v+(ash[i]-v)*a*wash);
  return lipX===undefined?shade:uPassageLip(o,z,x,lipX,shade,a*wash);
}
// Width (metres) of the uneven transition, in biome order. A value affects
// only the surface finish. Driving, holes and contacts use the same tread.
const U_VERGE_WIDTH=[2.42,2.88,2.32,3.22,2.72,2.91,2.52,2.61,2.67,2.98,2.67,2.91,2.92,2.68,2.91,2.66,2.61];
function uTrailMargin(z,x,edge,damp){
  const side=x<0?-1:1,dist=Math.abs(edge)-Math.abs(x);
  if(dist<=1e-6)return 1;
  if(dist>=4.03)return 0;
  const f=activeRoute.biome?biomeField(activeRoute,z):null;
  const span=f?bm(U_VERGE_WIDTH[f[0]],U_VERGE_WIDTH[f[1]],f[2]):U_VERGE_WIDTH[0];
  // One side can gather drift while the other wears back to bare ground.
  const sweep=.61*Math.sin(z*.131+side*2.7)+.29*Math.sin(z*.41-side*3.1);
  const reach=span+(sweep+.68*((damp??uTrailHabitat(z,side))-.5))*clamp(span-1.86,.72,1);
  return Math.max(0,1-dist/Math.min(4.02,reach));
}
function uBackwaterShore(z){return -8.2-.66*Math.sin(z*.264)}
// The second tidal channel flows west of the ride. Move terrestrial plants
// onto either shore, keeping the in-water species in their own habitat.
function uBackwaterRoot(z,x){
  if(x> -7.1||x< -19.55||uEstuaryBackchannel(z)<.22)return x;
  const shore=uBackwaterShore(z)+.36;
  if(x>=shore)return x;
  return x< -12.8 ? -19.55+.42*(x+12.8) :
    shore+.44+.33*Math.sin(1.7*x+.67*z)+.28*uTrailHabitat(z,-1);
}
function uTrailBorder(z,side,damp=uTrailHabitat(z,side),grain=uTrailNoise(.46*z,side*5)){
  const f=activeRoute.biome?biomeField(activeRoute,z):null;
  const tone=.94+.15*grain;
  const c=[(.65-.13*damp)*tone,(.61+.03*damp)*tone,(.46-.11*damp)*tone];
  return f?biomeTint(c,f,'soil',.63):c;
}
function uBankEdge(z,side){
  const x=side*uTrailEdge(z,side),p=uTrailVertex(z,x,uTreadHeight(z,x));
  p.insideBank=x;p.bankLane=side>0?0:7;p.joined=true;
  return p;
}
function uTrailTint(rgb,factor){
  return [rgb[0]*factor,rgb[1]*factor,rgb[2]*factor];
}
function uTrailFaceColors(mesh,a,b,c,d,material,ac,bc,cc,dc){
  mesh.tri(a,b,c,material,ac,bc,cc);mesh.tri(a,c,d,material,ac,cc,dc);
}
const uMouthFractions=[0,.035,.10,.19,.33,.53,.74,1];
const uTreadStations=UBlood.block(21),uTreadSamples=UBlood.block(60);
function uTrailRow(z,hole,layer,slate){
  const width=hole?uMouthFractions.length:5;
  const points=new Array(width*2),colors=new Array(width*2);
  let samples,turn,facing;
  if(!hole){
    if(activeRoute.expedition)UTraverse.riseRow(activeRoute,z,uTreadStations);
    else uTreadStations.view().fill(0);
    turn=slopeX(z);facing=1/Math.hypot(1,turn);
    UBlood.check(UBlood.e.ub_tread_row(uTreadStations.p,uTreadStations.n,uTreadSamples.p,uTreadSamples.n,
      z,altitude(z+.18),altitude(z-.18)));
    samples=uTreadSamples.view();
  }
  const middle=hole&&Math.abs(z-hole.z)<=(hole.length??2.9)*U_TRAIL_HOLE_SCALE+1e-8?hole.x:0;
  for(let base=0;base<width*2;base+=width){
    const side=base===0?-1:1;
    const inner=hole?middle+uTrailLipOffset(hole,z,side):0;
    const edge=hole?side*uTrailEdge(z,side):samples[(base+4)*6];
    for(let j=0;j<width;j++){
      const i=base+j,k=i*6;
      let x,p,damp;
      if(hole){
        // The angular lip uses its own profile and narrower normal stencil.
        const f=uMouthFractions[j];
        x=j===0?inner:f===1?edge:inner+(edge-inner)*f;
        p=uMouthVertex(hole,z,side,x,f);
        colors[i]=f===1?uTrailBorder(z,side):uMouthColor(hole,z,side,x,f,slate?inner:undefined);
      }else{
        // Blood emits x, height, both derivatives, wear or edge grain, damp.
        x=samples[k];damp=samples[k+5];
        p=uTrailFrame(z,x,samples[k+1],samples[k+2],samples[k+3],turn,facing);
        colors[i]=j===4?uTrailBorder(z,side,damp,samples[k+4]):uTrailHeartTint(z,x,samples[k+4],damp);
      }
      const margin=uTrailMargin(z,x,edge,damp);
      if(layer)p=v26Stamp(p,z,x,layer,true,margin);
      else p[8]=margin;
      points[i]=p;
    }
  }
  return {points,colors,width,layer};
}
function uTrailTop(mesh,z0,z1,hole,last){
  const slate=hole&&typeof uSinkSlate!=='undefined'&&uSinkSlate&&uPassageMouth(activeRoute,hole);
  const layer=typeof v26FaceType==='function'?v26FaceType((z0+z1)*.5,true):0;
  const material=layer||((activeRoute.biome||activeRoute.trailheadArt)?2.33:2);
  // Only consecutive intervals within one cell share a row. A change of
  // surface family needs an independent material stamp at the same seam.
  const a=last?.layer===layer?last:uTrailRow(z0,hole,layer,slate),b=uTrailRow(z1,hole,layer,slate);
  const p=a.points,q=b.points,c=a.colors,d=b.colors;
  for(let i=1;i<a.width;i++)uTrailFaceColors(mesh,p[i],q[i],q[i-1],p[i-1],material,c[i],d[i],d[i-1],c[i-1]);
  for(let i=a.width+1;i<p.length;i++)uTrailFaceColors(mesh,p[i-1],q[i-1],q[i],p[i],material,c[i-1],d[i-1],d[i],c[i]);
  return b;
}
function uTrailHollow(mesh,o,z0,z1){
  const length=(o.length??2.9)*U_TRAIL_HOLE_SCALE;
  if((z0+z1)*.5<=o.z-length||(z0+z1)*.5>=o.z+length)return;
  const paint=typeof UObstacleArt!=='undefined'?UObstacleArt.profile(biomeId(activeRoute,o.z),'hole'):null;
  const habitat=paint?.model||0;
  const passage=typeof uPassageMaterial==='function'?uPassageMaterial(activeRoute,o):0;
  const slate=passage&&typeof uSinkSlate!=='undefined'&&uSinkSlate;
  // Carve a rear undercut where the chase view turns onto the lower
  // trail. Ease the downhill side up towards an arch above the exit.
  // Leave the entire rim, tread and the playable contact ellipse alone.
  const axis=uPoint(o.z,o.x,uTreadHeight(o.z,o.x));
  function outlet(row,i){
    if(i<2)return row;
    const p=row.p,x=p[0]-axis[0],z=p[2]-axis[2];
    const aft=clamp(.26-z/length,0,1);
    const depth=clamp((axis[1]-p[1]-2.03)/3.42,0,1);
    const flare=depth*depth*(1.9-.9*depth);
    p[2]-=4.26*flare*aft;
    p[0]+=x*flare*aft*.69;
    const rise=smooth(3,8,i)*smooth(-.36,.41,z/length);
    p[1]+=Math.max(0,axis[1]-4.22-p[1])*rise;
    // Reflected light from the two open ends. Keep the grain visible even
    // on the unlit side, preserving the material and weather of this biome.
    const light=habitat?.10+.17*smooth(4,8,i):.35+.32*smooth(3,6,i);
    row.tint=row.tint.map(v=>Math.min(1,v*(1+light)));
    return row;
  }
  // Keep the drivable aperture and the first ring exactly on the surface;
  // variation begins below it, where split end grain turns to longitudinal fibre.
  const ring=(z,side)=>{
    const x=uTrailLipOffset(o,z,side),dz=z-o.z,lipX=o.x+x;
    const top=uMouthSurface(o,z,side,lipX,0);
    const angle=Math.atan2(x/Math.max(.1,o.r),dz/length);
    const streak=.53*Math.sin(13*angle+o.i*.47)+.32*Math.sin(27*angle-.8);
    const flake=.35*Math.sin(7*angle+.48*o.i)+.30*Math.sin(17*angle+.77);
    const bed=slate?uPassageStratum(activeRoute,o,angle):null;
    const rings=[[1,top],[.995,top-.15],[.972,-.85],[.945,-1.62],[.91,-2.62],[.884,-3.45],[.86,-4.55],[.831,-5.09],[.81,-5.45]];
    return rings.map(([k,y],i)=>{
      const depth=i/8;
      const relief=i<2?0:(.012+.019*Math.sin(Math.PI*depth))*flake;
      if(habitat)return UContactArt.wall(habitat,o,i,angle,x,dz,y,k,relief,paint);
      const p=uPoint(o.z+dz*(k+relief),o.x+x*(k+relief),y);
      if(bed)return {p,tint:uPassageWall(p,bed,angle,y,i,streak)};
      // The coordinate repeats exactly at both shared polar seams.
      p[3]=angle/Math.PI*2+.035*streak*depth;p[4]=y*.43+.038*Math.cos(4*angle+y*.67)*depth;
      const sky=.68+.32*smooth(-.32,.93,Math.cos(angle-.96));
      const bank=smooth(-4.3,-1.72,y),exit=1-smooth(-5.45,-3.0,y);
      const grit=.92+.13*streak+.08*Math.sin(9*angle+y*2.7);
      const amber=[.39,.257,.152],deep=[.238,.155,.095],bounce=[.115,.143,.120];
      const fibre=amber.map((v,k)=>(deep[k]+(v-deep[k])*bank+
        bounce[k]*exit*(.56+.44*Math.cos(angle+.61)))*grit*(.68+.32*sky));
      const tint=i<2?uTrailTint(i===0?[.58,.433,.289]:[.46,.326,.207],.93+.12*streak):fibre;
      return {p,tint};
    }).map(outlet);
  };
  for(const side of [-1,1]){
    const a=ring(z0,side),b=ring(z1,side);
    for(let i=0;i<a.length-1;i++){
      // A single continuous material includes the overhanging bark strip.
      // Splitting the top ring would create an artificial lighting seam.
      const mat=habitat?a[i].mat:slate?U_SINK_SLATE:i<2&&passage?passage:i<4?1:9;
      const ap=a[i],bp=b[i],aq=a[i+1],bq=b[i+1];
      if(side>0)uTrailFaceColors(mesh,bq.p,bp.p,ap.p,aq.p,mat,bq.tint,bp.tint,ap.tint,aq.tint);
      else uTrailFaceColors(mesh,aq.p,ap.p,bp.p,bq.p,mat,aq.tint,ap.tint,bp.tint,bq.tint);
    }
    // A few very narrow, relief-cut strips of pulled fibre follow the wall,
    // where the ball and camera clearance already reserve room for the bark.
    const rng=stream(o.i^Math.imul(Math.round(z0*739),0x51af4017)^Math.imul(side,5393));
    if(!habitat&&rng()<.54&&z1-z0>.15){
      const offset=side*(.018+rng()*.020),fraction=.24+rng()*.42;
      const at=(i,t)=>{
        const pa=a[i].p,pb=b[i].p,p=[0,1,2].map(n=>pa[n]+(pb[n]-pa[n])*t);
        p[0]-=offset;p[3]=pa[3]+(pb[3]-pa[3])*t;p[4]=pa[4]+(pb[4]-pa[4])*t;
        if(slate)p[8]=pa[8]+(pb[8]-pa[8])*t;
        return p;
      };
      const grain=slate?U_SINK_SLATE:1;
      const along=i=>a[i].tint.map((c,j)=>c+(b[i].tint[j]-c)*fraction);
      const tint=slate?along(2):[.42,.264,.14],base=slate?along(6):[.25,.211,.152],mid=slate?along(4):tint;
      mesh.tri(at(2,fraction),at(4,fraction-.07),at(6,fraction-.027),grain,tint,mid,base);
      mesh.tri(at(4,fraction-.07),at(6,fraction+.012),at(6,fraction-.027),grain,mid,base,base);
    }
  }
  // Real air below the timber neck: the lower trail, not a painted base cap.
}
function uTrailCreek(z){
  const [a,b]=creekEdges(z);
  const twist=.82*Math.sin(z*.139+.58)*Math.cos(z*.038-.91);
  const scallop=.21*Math.sin(z*.61+.6)+.14*Math.sin(z*.99);
  const shoal=1.44*Math.max(0,Math.sin(z*.209+.7))**3;
  const base=Math.max(6.08,a+twist+scallop+shoal);
  const old=[base,Math.max(base+1.25,b+twist+.63*Math.sin(z*.197-1.2)-.31*Math.sin(z*.633))];
  const f=activeRoute.biome?biomeField(activeRoute,z):null;
  if(!f||(!f[0]&&!f[1])||typeof v26Rill!=='function')return old;
  const r=v26Rill(z),scene=bm(Number(f[0]>0),Number(f[1]>0),f[2]);
  const sinuous=(2.6*Math.sin(z*.051+.55)+1.4*Math.cos(z*.123))*Math.min(1,r+.39);
  const inner=Math.max(6.08,base+sinuous),spread=clamp(r,.13,1.8);
  const outer=inner+spread*(Math.max(1.7,b-a)+.68*Math.cos(z*.287));
  const tidal=bm(Number(f[0]===BIOME_ESTUARY),Number(f[1]===BIOME_ESTUARY),f[2]);
  const salt=bm(Number(f[0]===BIOME_BASALT),Number(f[1]===BIOME_BASALT),f[2]);
  const bank=bm(old[0],inner,scene);
  // Room for muddy intertidal shelves and broken stone shoals without
  // changing tread clearance or letting the outer bank rows fold.
  const tideEdge=clamp(bank+6+4.0*Math.sin(z*.039)+2.7*Math.cos(z*.105)+4.0,bank+4.1,23.5);
  const saltEdge=clamp(bank+5.25+2.10*Math.cos(z*.084),bank+2.55,23.5);
  const headland=bm(Number(f[0]===9),Number(f[1]===9),f[2]),coast=headland+salt;
  const shore=bm(bank,7.15+.67*Math.sin(.124*z)+.27*Math.cos(.51*z)+.79*shoal,coast);
  const channel=bm(bm(bm(old[1],outer,scene),tideEdge,tidal),saltEdge,salt);
  return [shore,Math.max(shore+1.23,bm(channel,shore+6.5+3.1*Math.sin(z*.09),coast))];
}
// The foreshore follows the grade of the descent, then continues out to sea.
// Hydrology, run seed and collision samples are independent of this mesh.
function uCoastRatio(f){
  return f?bm(+(f[0]===9||f[0]===12),+(f[1]===9||f[1]===12),f[2]):0;
}
function uTidalLevel(z){
  return -1.32-.33*Math.sin(z*.037+.25)-.094*Math.cos(z*.135);
}
function uChannelVertex(p,shore,span){
  const q=p.slice();q[3]=shore;q[4]=span;
  return q;
}
function uEstuaryBackchannel(z){
  const f=activeRoute.biome?biomeField(activeRoute,z):null;
  if(!f)return 0;
  const w=bm(Number(f[0]===BIOME_ESTUARY),Number(f[1]===BIOME_ESTUARY),f[2]);
  return w*smooth(.22,.62,.48+.41*Math.sin(z*.039)+.18*Math.cos(z*.11));
}
// A spring erodes a bowl in the lee of a dune. Its waterline is fixed in
// world metres. Taper the bowl away before another biome begins.
function uDuneSpring(z,seed){
  const group=Math.round((z-30)/192),mid=group*192+30+(group?12*Math.sin(seed+group):0);
  if(Math.abs(mid-z)>23||!activeRoute.biome)return null;
  for(const sample of [mid-22,mid,mid+22]){
    const f=biomeField(activeRoute,sample);
    if(!f||bm(+(f[0]===14),+(f[1]===14),f[2])<.98)return null;
  }
  // Sink the *whole* water plane below its downstream shoulder. At a
  // grade change, mid-height alone leaves an artificial raised embankment.
  const level=Math.min(altitude(mid)-1.21,altitude(mid+9)-.65);
  return {z:mid,x:-18.8,level,phase:seed*.07+group*.91};
}
const uWestSpans=[0,.38,.7,.85,1,1.3,1.61,2,2.38,2.65,3,3.54,4,5,6,7];
function uPanHeight(z,x,lip,lump){
  return lip-.039+.093*lump+.047*Math.sin(z*.29+x*.79);
}
// A bank has at most 16 lanes. Only the current synchronous row uses these
// two blocks. Projected points own their values after this function returns.
const uBankInputs=UBlood.block(21),uBankSamples=UBlood.block(66);
function uTrailBanks(z,side){
  const [a,b]=uTrailCreek(z),mid=(a+b)*.5,back=side<0?uEstuaryBackchannel(z):0;
  const xs=side<0?[-52,-32,-19,-12,uBackwaterShore(z),-6.57-.35*Math.cos(z*.47),-5.43,-4.40]:
    [4.40,5.38,Math.min(a-.35,6.45),a-.19,a,a+(b-a)*.22,mid,b-(b-a)*.22,b,b+.32+.15*Math.sin(z*.42),b+1.54+.23*Math.cos(z*.33),b+3.0,b+7,b+15,39,54];
  const newBanks=typeof v26Rill==='function'&&activeRoute.biome;
  const rill=newBanks?v26Rill(z):1,dry=1-smooth(.09,.30,rill);
  const buried=newBanks?v26EarthAmount(z):0;
  const land=activeRoute.biome?biomeField(activeRoute,z):null;
  const field=newBanks?land:null,coast=uCoastRatio(field);
  const weight=k=>field?bm(+(field[0]===k),+(field[1]===k),field[2]):0;
  const wetland=weight(5)+weight(11),salt=weight(16),dune=weight(14);
  const earth=buried>.001,edge=uTrailEdge(z,side),lip=uTreadHeight(z,edge*side);
  const aeolian=dune+.78*weight(15)+.87*salt;
  if(dune>.001){
    // Reuse the dry streambed rows to resolve the crest and its steep lee.
    const spacing=side>0?[4.4,5.46,6.43,7.01,7.74,8.63,9.78,11.02,12.41,14.2,16.3,18.79,22.64,28,38,54]:
      [52,24.8,16.3,11.4,8.56,6.62,5.43,4.4];
    for(let i=0;i<xs.length;i++)xs[i]=bm(xs[i],side*spacing[i],dune);
  }
  // The bank starts on the last tread vertex. Preserve the creek and the
  // next terrain column, including on narrow bends and at biome transitions.
  const inset=side<0?7:0,next=side<0?6:1;
  const rag=newBanks&&typeof v26RaggedRim==='function'?v26RaggedRim(z,side):uTrailHabitat(z,side);
  xs[inset]=side*edge;
  const span=Math.min(side<0?6.01:xs[2]-.16,edge+.55+.54*rag);
  const panSpan=Math.min(side<0?5.86:xs[2]-.07,edge+.31+.44*rag);
  xs[next]=side*(span+(panSpan-span)*salt);
  const tangent=salt===1?0:clamp((lip-uTreadHeight(z,side*(edge-.43)))/.43,-.32,.42);
  const spring=dune>.98&&side<0?uDuneSpring(z,activeRoute.seed):null;
  const west=side<0&&newBanks?uWestSpans:null;
  const lanes=west||xs,inputs=uBankInputs.view();
  // Match biomeMass and biomeWater, mixing the ridge profile only once.
  if(land&&(land[0]||land[1])){
    const lo=BIOMES[land[0]].land,hi=BIOMES[land[1]].land;
    inputs[0]=(activeRoute.seed%997)*.0123;
    for(let j=0;j<3;j++)inputs[1+j]=bm(lo[j],hi[j],land[2]);
    inputs[4]=side>0?biomeWater(activeRoute,z):0;
  }else inputs.fill(0,0,5);
  if(west)for(let j=0;j<west.length;j++){
    const band=west[j];
    inputs[5+j]=bm(xs[Math.floor(band)],xs[Math.ceil(band)],band%1);
  }else inputs.set(xs,5);
  UBlood.check(UBlood.e.ub_bank_row(uBankInputs.p,5+lanes.length,uBankSamples.p,uBankSamples.n,
    z,side,mid,edge,+earth,+(salt===1),dry,back));
  const samples=uBankSamples.view(),depth=samples[0],cut=samples[1];
  const altered=typeof v26BankRoll==='function'&&activeRoute.biome;
  const rock=weight(3)+weight(6)+weight(12)+weight(15);
  const mud=.76*wetland+.19*weight(10),leeward=weight(7)+dune;
  const row=lanes.map((value,k)=>{
    const i=west?value:k,x=inputs[5+k],j=2+4*k;
    if(i===inset)return uBankEdge(z,side);
    const offset=Math.abs(x)-edge;
    const lump=samples[j+1];
    // Inside the playa both blend factors below are one. Skip calculating
    // the riverbed, buried soil and bank profile that the crust replaces.
    if(earth&&salt===1&&offset>=.65&&Math.abs(x)<=28){
      const p=uPoint(z,x,uPanHeight(z,x,lip,lump));
      p.insideBank=x;p.bankLane=i;return p;
    }
    const bed=samples[j],grain=samples[j+2],channel=side>0&&i>=3&&i<=9;
    const roll=altered&&(!channel||dry>0)?v26BankRoll(z,x):0;
    let bowl=false,y;
    if(channel){
      y=i===3||i===9?bed+.066+.023*grain:
        bed+.044+(altered?-.055*Math.sin(z*.67+i)*Math.max(0,.22-rill):0);
      if(dry>.001){
        const frac=(x-xs[2])/(xs[10]-xs[2]);
        const fill=bm(samples[2+4*2],samples[2+4*10],clamp(frac,0,1))-.11+.126*samples[j+3]+roll*.30;
        y=bm(y,fill,dry*.93);
      }
    }else{
      const under=1-smooth(5.15,6.68,Math.abs(x));
      const shape=side<0?smooth(5.9,8.0,Math.abs(x))*(1-smooth(14,32,Math.abs(x)))*
        (.54+.37*Math.sin(z*.171+.38*x)+.15*Math.cos(z*.47+x*.69)):
        smooth(0,4,x-b)*(1-smooth(5,16,x-b))*(.32+.41*Math.sin(z*.233+x*.64));
      y=bed+shape-under*depth+roll;
      if(back>0&&i>=2&&i<=4)y=bm(y,cut+(i===2?.07:0),back*.92);
    }
    if(earth){
      const shelf=lip+(.17+.75*rag+.31*lump)*(1-.70*mud);
      // The bank and the shoulder meet at grade. Low hummocks break up
      // the long straight shadow line without changing the riding surface.
      const ramp=smooth(-.21,1.53,offset);
      const soil=bm(lip-.108,shelf,ramp)+(.097*grain+.165*lump)*ramp;
      if(channel&&dry>0){
        // Keep intermittent dry washes connected to the rest of the hillside.
        const fan=bm(soil,roll+.27*lump-.13,smooth(1.1,5.3,offset));
        y=bm(y,fan,dry*buried);
      }
      const contact=(side<0?1:1-smooth(1,3,i))*(1-smooth(.56,4.1+1.6*rock,offset));
      const bankLevel=bm(soil+(.21*rock+.15*leeward)*ramp,
        lip-.068-.09*Math.min(.61,offset)+ramp*(.13+.28*rag+.24*lump),aeolian);
      y=bm(y,bankLevel,buried*contact);
      if(wetland>.001){
        // A shallow floodplain and the water share one local tide.
        const tide=-.81+.14*Math.sin(z*.091);
        const pool=side>0&&i>=4&&i<=8?1:side<0&&i>=2&&i<=4?back:0;
        const marsh=tide+(1-pool)*(.13+.21*lump+.082*Math.sin(z*.41+x*.62));
        y=bm(y,marsh,wetland*smooth(.28,side>0?Math.max(.5,a-edge):3.1,offset)*(1-smooth(19,44,Math.abs(x))));
      }
      if(salt>.001){
        const pan=uPanHeight(z,x,lip,lump);
        y=bm(y,pan,salt*smooth(-.06,.65,offset)*(1-smooth(28,53,Math.abs(x))));
      }
      if(dune>.001){
        const lee=lip+.087+.18*lump+uDesertNearHeight(z,x,activeRoute.seed,14)*.86+.84;
        y=bm(y,lee,dune*smooth(.04,2.1,offset)*(1-smooth(35,52,Math.abs(x))));
        if(spring&&x< -6.68){
          const dz=z-spring.z,dx=x-spring.x+1.12*Math.sin(dz*.26+spring.phase);
          const rr=Math.hypot(dx/11.73,dz/12.96)+.089*Math.sin(x*.81+dz*.46+spring.phase)
            +.056*Math.cos(dz*.71-x*.41+spring.phase)+.023*Math.sin(dz*3.1+x);
          const base=spring.level-altitude(z)-1.49+2.32*smooth(.28,1.12,rr);
          y=bm(y,base,(1-smooth(.97,1.72,rr))*smooth(6.7,10,-x));
          // A downhill slope beyond the protecting berm can also be below
          // water level. Only depressions inside the lip belong to this pool.
          const berm=smooth(7.7,8.52,-x)*(1-smooth(1.13,1.52,rr));
          y=bm(y,Math.max(y,spring.level-altitude(z)+.21),berm*smooth(.85,.96,rr));
          bowl=rr<.95&&x< -8.48;
        }
      }
      if(coast>.001&&side>0&&i>=2){
        const beach=i===2?lip-.081+.16*lump:uTidalLevel(z)+(i===3?.071:0);
        y=bm(y,beach,coast);
      }
    }
    if(activeRoute.expedition)y=UTraverse.banks(activeRoute,z,x,y);
    // Ease out of the tread's slope before following the bank. This also
    // prevents a second application of the split route's height at the join.
    // The saline crust already has a continuous, low relief of its own.
    if(salt<1&&(side<0?i>=5:i<=2)){
      const flat=.71*wetland+.31*coast;
      const hummock=(.052+.153*rag+.067*lump)*(1-flat);
      const toe=lip+offset*(.54*tangent+.023)+hummock*offset*offset;
      const follow=i===next?.11:.13+.87*smooth(.8,2.82,offset);
      const eased=toe+(lip+clamp(y-lip,-.63*offset,.67*offset)-toe)*follow;
      y=eased+(y-eased)*salt;
    }
    const p=uPoint(z,x,y);
    p.insideBank=x;p.bankLane=i;if(bowl)p.bowl=true;return p;
  });
  // The headwater cut and the shoulder previously stopped on either
  // side of sample 2. Carry the filled wash across this last dry lane.
  // Leave flowing channels, loose dune sand and the salt surface intact.
  if(side>0&&earth&&dry>0&&aeolian<.99){
    const l=row[1],v=row[2],r=row[3],u=(v.insideBank-l.insideBank)/(r.insideBank-l.insideBank);
    const y=bm(l[1],r[1],clamp(u,0,1));
    const wear=.033*uTrailNoise(.65*z,v.insideBank);
    v[1]=bm(v[1],y+wear,buried*dry*(1-smooth(.22,.96,aeolian)));
  }
  return row;
}
function uBankLightNormals(row,z,side,lookup=uTrailBanks){
  if(row.lit)return;
  row.lit=true;
  const id=activeRoute.biome?biomeId(activeRoute,z):0;
  const taper=id===3||id===6||id===9,delta=2;
  const before=lookup(z-delta,side),after=lookup(z+delta,side);
  for(let i=0;i<row.length;i++){
    const p=row[i],a=row[Math.max(0,i-1)],b=row[Math.min(row.length-1,i+1)],c=before[i],d=after[i];
    if(p.joined)continue; // keep the exact visible tread normal
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-c[0],vy=d[1]-c[1],vz=d[2]-c[2];
    let x=vy*uz-vz*uy,y=vz*ux-vx*uz,h=vx*uy-vy*ux;
    if(taper){y+=Math.sign(y)*Math.hypot(x,y,h)*.15;}
    const sign=(y<0?-1:1)/(Math.hypot(x,y,h)||1);
    p.push(p[0]*.23,p[2]*.23,x*sign,y*sign,h*sign);
  }
}
// Clip against the two rendered triangles of each bank quad. The pond never
// protrudes over the uphill edge, even where an outer LOD uses coarser rows.
function uSpringFilm(m,a,b,level){
  const deep=[.047,.451,.49],shore=[.28,.68,.59],edge=level+.012;
  const cut=(v,w)=>{
    const t=(edge-v[1])/(w[1]-v[1]);
    return [bm(v[0],w[0],t),edge,bm(v[2],w[2],t)];
  };
  function face(p,q,r){
    if(!p.bowl&&!q.bowl&&!r.bowl)return;
    const tri=[p,q,r],poly=[];
    for(let i=0;i<3;i++){
      const v=tri[i],w=tri[(i+1)%3];
      if(v[1]<edge)poly.push(v);
      if((v[1]<edge)!==(w[1]<edge))poly.push(cut(v,w));
    }
    if(poly.length<3)return;
    const points=poly.map(p=>[p[0],edge,p[2],(edge-p[1])*3.6,9,0,1,0]);
    const tint=points.map(p=>UBForm.mix(shore,deep,smooth(.0,3.8,p[3])));
    for(let j=2;j<points.length;j++)m.tri(points[0],points[j-1],points[j],5,tint[0],tint[j-1],tint[j]);
  }
  for(let i=2;i<12;i++){
    face(a[i],b[i],b[i+1]);face(a[i],b[i+1],a[i+1]);
  }
}
// Thin headwaters taper across the existing bank faces. Split a triangle at
// the waterline in both materials with the same interpolated position. This
// leaves the bank sampler exact and avoids extra surfaces fighting for depth.
function uTaperRill(mesh,mat,depth,land,dry,water,wet){
  for(const tri of [[0,1,2],[0,2,3]]){
    for(let fluid=0;fluid<=1;fluid++){
      const verts=fluid?water:land,colors=fluid?wet:dry,points=[],paint=[];
      for(let j=0;j<3;j++){
        const i=tri[j],k=tri[(j+1)%3],inside=depth[i]>0;
        if(inside===!!fluid){points.push(verts[i]);paint.push(colors[i]);}
        if(inside===(depth[k]>0))continue;
        const f=depth[i]/(depth[i]-depth[k]);
        const v=verts[i].map((n,l)=>bm(n,verts[k][l],f));
        if(fluid)v[3]=0; // shallow margin for the water shader
        points.push(v);
        paint.push(colors[i].map((n,l)=>bm(n,colors[k][l],f)*(fluid?1.13:.76)));
      }
      for(let j=2;j<points.length;j++)
        mesh.tri(points[0],points[j-1],points[j],fluid?5:mat,paint[0],paint[j-1],paint[j]);
    }
  }
}
// A hole uses angular tread samples, while its banks still advance in
// two-metre steps. Zip just the first dry strip. Both meshes keep all of
// their boundary vertices, including an opening crossing a cell boundary.
function uJoinHollowBank(mesh,rows,z0,z1,side,layer,a,b,ac,bc){
  const at=z=>{
    let k=0;
    while(k+1<rows.length&&rows[k]+rows[k+1]<=2*z)k++;
    return k;
  };
  const paint=(p,z)=>layer?v26Stamp(p,z,p.insideBank,layer,false):p;
  const edge=k=>paint(uBankEdge(rows[k],side),rows[k]);
  const first=at(z0),last=at(z1);
  // On a tie use the same diagonal as the unsplit ground on that side.
  const middle=first+1===last&&rows[first]===z0&&rows[last]===z1?
    (side>0?first:last):at((z0+z1)*.5);
  const A=paint(a,z0),B=paint(b,z1),mat=layer||4;
  let p=edge(first),c=uTrailBorder(rows[first],side);
  for(let k=first;k<=last;k++){
    if(k===middle){
      if(side>0)mesh.tri(p,B,A,mat,c,bc,ac);
      else mesh.tri(A,B,p,mat,ac,bc,c);
    }
    if(k===last)break;
    const q=edge(k+1),d=uTrailBorder(rows[k+1],side);
    const outer=k<middle?A:B,tone=k<middle?ac:bc;
    if(side>0)mesh.tri(p,q,outer,mat,c,d,tone);
    else mesh.tri(outer,q,p,mat,tone,d,c);
    p=q;c=d;
  }
}
function uTrailGround(mesh,z0,z1,mouthRows=null){
  // A row used to be regenerated for the top, both adjacent tiles and each
  // normal derivative. Own the cache only as long as this one CPU mesh.
  const rows=mesh.bankRows??=new Map();
  const lookup=(z,side)=>{
    const key=z+(side===1?.5:0);
    let row=rows.get(key);
    if(!row){row=uTrailBanks(z,side);rows.set(key,row);}
    return row;
  };
  const ecological=typeof v26FaceType==='function'&&v26FaceType((z0+z1)*.5,false);
  const stamp=(p,z)=>{
    if(p.tile!==ecological){
      p.coat=v26Stamp(p,z,p.insideBank,ecological,false);
      p.tile=ecological;
    }
    return p.coat;
  };
  const head=typeof v26Rill==='function'?v26Rill(z0):1,tail=typeof v26Rill==='function'?v26Rill(z1):1;
  const hydrology=(head+tail)*.5;
  const middle=activeRoute.biome?biomeId(activeRoute,(z0+z1)*.5):0;
  const taper=ecological&&[1,2,3,4,7,8].includes(middle);
  const depth=(z,j,flow)=>flow-.232-.043*(j-6)**2+.046*uTrailNoise(z*.73,j*2.7);
  const tidal=(uEstuaryBackchannel(z0)+uEstuaryBackchannel(z1))>.78;
  for(const side of [-1,1]){
    const a=lookup(z0,side),b=lookup(z1,side);
    uBankLightNormals(a,z0,side,lookup);uBankLightNormals(b,z1,side,lookup);
    if(side<0&&ecological===31){
      const spring=uDuneSpring((z0+z1)/2,activeRoute.seed);
      if(spring&&Math.abs(z0-spring.z)<16)uSpringFilm(mesh,a,b,spring.level);
    }
    for(let i=0;i<a.length-1;i++){
      const lane=a[i].bankLane;
      const back=side<0&&lane>=2&&lane<4&&tidal;
      const shore=side>0&&(middle===9||middle===12);
      const flow=taper&&side>0&&i>=4&&i<8&&Math.max(head,tail)>.16?
        [depth(z0,i,head),depth(z1,i,tail),depth(z1,i+1,tail),depth(z0,i+1,head)]:null;
      const water=flow?Math.max(...flow)>0:back||(side>0&&i>=4&&(shore||(i<8&&hydrology>.22)));
      const split=water&&flow&&Math.min(...flow)<=0;
      let channel,film;
      const gravel=side>0&&(i===3||i===8||i===9);
      if(water){
        if(side>0)mesh.eastWater=Math.max(mesh.eastWater||0,i+1);
        else mesh.westWater=Math.min(mesh.westWater??i,i);
        const waterColor=(z,band)=>{
          const bank=back||band===4||band===8;
          let blue=bank?[.118,.137,.105]:[.137,.186,.158];
          const f=activeRoute.biome?biomeField(activeRoute,z):null;
          if(f){
            const w=bm(Number(f[0]===BIOME_ESTUARY),Number(f[1]===BIOME_ESTUARY),f[2]);
            const salt=bm(Number(f[0]===BIOME_BASALT),Number(f[1]===BIOME_BASALT),f[2]);
            if(w||salt){
              const sediment=.69+.36*smooth(-.8,.8,Math.sin(z*.30+band*.61)),bankColor=bank?[.314,.264,.169]:[.150,.254,.215];
              blue=blue.map((v,k)=>bm(bm(v,bankColor[k]*sediment,w),(bank?[.147,.243,.226]:[.149,.337,.329])[k],salt));
            }
          }
          if(f&&typeof U_HABITATS!=='undefined'){
            const weight=bm(+(f[0]>0),+(f[1]>0),f[2]);
            const pigment=UBForm.mix(U_HABITATS[f[0]].film,U_HABITATS[f[1]].film,f[2]);
            blue=UBForm.mix(blue,UBForm.tint(pigment,bank?.59:.77),.64*weight);
          }
          return uTrailTint(blue,.98+.20*uTrailNoise(z*.73,band*1.72));
        };
        const wetTint=(z,j)=>(z===z0?a:b)[j].waterTint??=waterColor(z,j);
        const wet=(row,j)=>{
          const w=row[j].insideBank,l=back?uWestSpans.indexOf(2):4,h=back?uWestSpans.indexOf(4):8;
          const inward=w-row[l].insideBank,outward=row[h].insideBank-w;
          return uChannelVertex(row[j],inward,shore?100:outward);
        };
        if(split){
          channel=[wet(a,i),wet(b,i),wet(b,i+1),wet(a,i+1)];
          film=[wetTint(z0,i),wetTint(z1,i),wetTint(z1,i+1),wetTint(z0,i+1)];
        }else uTrailFaceColors(mesh,wet(a,i),wet(b,i),wet(b,i+1),wet(a,i+1),5,wetTint(z0,i),wetTint(z1,i),wetTint(z1,i+1),wetTint(z0,i+1));
      }
      if(!water||split){
        const groundColor=(z,band)=>{
          if(band===(side<0?7:0))return uTrailBorder(z,side);
          const x=(side<0?-1:1)*band*1.4, shade=uTrailNoise(z*.6,x);
          const damp=gravel?0:smooth(-.44,.63,uTrailWear(z,x));
          const base=gravel?[.315,.338,.299]:[.59-.15*damp,.54+.02*damp,.45-.16*damp];
          const c=uTrailTint(base,.83+.17*shade);
          const f=activeRoute.biome?biomeField(activeRoute,z):null;
          const ground=f?biomeTint(c,f,gravel?'stone':'soil',.74):c;
          if(!f)return ground;
          const w=bm(Number(f[0]===BIOME_ESTUARY),Number(f[1]===BIOME_ESTUARY),f[2]);
          const salt=bm(Number(f[0]===BIOME_BASALT),Number(f[1]===BIOME_BASALT),f[2]);
          if(!w&&!salt)return ground;
          const shore=side>0?smooth(1.7,5.3,band)*(1-smooth(8,13,band)):
            smooth(.65,3.8,band)*(1-smooth(4.0,6.45,band));
          const n=smooth(-.63,.88,.57*Math.sin(z*.56+band*.92)+.43*Math.sin(z*.183+1.23*band));
          return ground.map((v,k)=>bm(bm(v,[.299+.17*n,.275+.16*n,.177+.137*n][k],w*shore*.74),
            [.27+.14*n,.291+.139*n,.296+.151*n][k],salt*(.12+shore*.68)));
        };
        // A vertex belongs to up to four faces. The opposite side of a
        // gravel seam needs its own soil tint at the very same position.
        const tint=(z,p)=>gravel?(p.gravelTint??=groundColor(z,p.bankLane)):(p.soilTint??=groundColor(z,p.bankLane));
        const mat=ecological;
        if(mouthRows&&(side>0?i===0:i===a.length-2)){
          const k=side>0?i+1:i;
          uJoinHollowBank(mesh,mouthRows,z0,z1,side,mat,a[k],b[k],tint(z0,a[k]),tint(z1,b[k]));
          continue;
        }
        if(mat){
          const q0=stamp(a[i],z0),q1=stamp(b[i],z1),q2=stamp(b[i+1],z1),q3=stamp(a[i+1],z0);
          if(split)uTaperRill(mesh,mat,flow,[q0,q1,q2,q3],[tint(z0,a[i]),tint(z1,b[i]),tint(z1,b[i+1]),tint(z0,a[i+1])],channel,film);
          else uTrailFaceColors(mesh,q0,q1,q2,q3,mat,tint(z0,a[i]),tint(z1,b[i]),tint(z1,b[i+1]),tint(z0,a[i+1]));
        }else uTrailFaceColors(mesh,a[i],b[i],b[i+1],a[i+1],gravel?0:4,
          tint(z0,a[i]),tint(z1,b[i]),tint(z1,b[i+1]),tint(z0,a[i+1]));
      }
    }
  }
}
let uDecorSurface;
function uDecorBank(z,x,lift){
  if(typeof uNaturalBank==='function')return (uDecorSurface??=uNaturalBank())(z,x,lift);
  return uPoint(z,x,terrainFloor(z,x)+lift);
}
function uTrailStone(mesh,z,x,wide,long,high,rng,inWater){
  const base=uDecorBank(z,x,-Math.min(high*.24,inWater?.095:.068))[1]-altitude(z);
  const biome=activeRoute.biome?biomeId(activeRoute,z):0;
  const mineral=biome>=13||[3,6,7,9].includes(biome);
  const sides=6,angle=rng()*Math.PI,offset=(rng()-.5)*.24;
  const lower=[],upper=[],cap=[];
  for(let i=0;i<sides;i++){
    const t=angle+2*Math.PI*i/sides,w=wide*(.78+rng()*.30),l=long*(.79+rng()*.26);
    const dx=Math.cos(t)*w,dz=Math.sin(t)*l;
    const foot=uDecorBank(z+dz,x+dx,-.072);
    const rim=uPoint(z+dz*.82,x+dx*.84+offset*wide,base+high*(.39+rng()*.21));
    const crown=uPoint(z+dz*(.29+rng()*.14)-.13*long,x+dx*.4+offset*wide,base+high*(.81+rng()*.13));
    foot[1]=Math.min(foot[1],rim[1]-.02);
    const turn=slopeX(z),cx=dx/(wide*wide),cz=dz/(long*long);
    const f=1/Math.hypot(1,turn),nx=(cx+cz*turn)*f,nz=(cz-cx*turn)*f;
    for(const [p,up] of [[foot,-.09],[rim,.48],[crown,1.93]]){
      const ny=up/high,d=Math.hypot(nx,ny,nz);
      p[5]=nx/d;p[6]=ny/d;p[7]=nz/d;
    }
    lower.push(foot);upper.push(rim);cap.push(crown);
  }
  const top=uPoint(z-long*.13,x+offset*wide,base+high);
  top[5]=0;top[6]=1;top[7]=0;
  const grey=.24+rng()*.19,moss=[.193,.247,.111];
  const wet=biome>=13?uTrailTint([[.53,.56,.45],[.64,.45,.27],[.56,.31,.20],[.81,.77,.68]][biome-13]||moss,.69+.76*grey):
    [grey*.89,grey*.96,grey*.91];
  for(let i=0;i<sides;i++){
    const j=(i+1)%sides,weathered=!mineral&&(i+1)%4<2&&high>.29;
    mesh.quad(lower[i],upper[i],upper[j],lower[j],0,uTrailTint(wet,.78+.13*Math.cos(i)));
    mesh.quad(upper[i],cap[i],cap[j],upper[j],weathered?3:0,weathered?uTrailTint(moss,.93):uTrailTint(wet,1.04));
    mesh.tri(cap[j],cap[i],top,weathered?3:0,weathered?moss:uTrailTint(wet,1.16));
  }
  if(inWater&&high>.19){
    const end=z+long*2.45;
    for(const side of [-1,1]){
      const head=uDecorBank(z+long*.06,x+side*wide*.88,.014);
      const hip=uDecorBank(z+long*.93,x+side*wide*.72,.014);
      const centre=uDecorBank(z+long*.81,x+side*wide*.64,.014);
      const tail=uDecorBank(end,x+side*wide*.16,.014);
      mesh.tri(head,hip,centre,8,[.32,.38,.35]);
      mesh.tri(centre,hip,tail,8,[.24,.31,.29]);
    }
  }
}
function uTrailRiffle(mesh,z,x,width,skew,shade){
  // Standing ripples form in the stream after every rough outcrop. The bowed
  // leading edge catches the moving water material differently from the shadows.
  const point=(along,flow)=>{
    const xx=x+width*along,zz=z+skew*along+.18*width*(1-along*along)+flow;
    return uDecorBank(zz,xx,.016);
  };
  const tip=point(-1,0),b=point(-.43,-.028),c=point(.32,-.035),end=point(1,0);
  const d=point(.25,.029),e=point(-.38,.043);
  mesh.tri(tip,e,b,5,uTrailTint([.40,.53,.49],shade));
  mesh.quad(e,d,c,b,5,uTrailTint([.47,.60,.57],shade));
  mesh.tri(d,end,c,5,uTrailTint([.35,.49,.48],shade));
}
function uTrailMossPatch(mesh,z0,z1,side,phase){
  // A low island of moss on the surveyed tread, tucked into the soil.
  const point=(along,band,height)=>{
    const z=z0+(z1-z0)*along,x=side*(uTrailEdge(z,side)-.69+band*.37);
    return typeof uDetailTread==='function'?uDetailTread(z,x,height):uPoint(z,x,uTreadHeight(z,x)+height);
  };
  const band=.39*Math.sin(phase),bite=.26+.12*Math.cos(phase*3.1);
  const center=point(.45,band+.15,.055),edge=[[.03,band+.11],[.20,band-.48],[.37,band-bite],
    [.59,band-.56],[.88,band-.24],[.94,band+.15],[.78,band+.56],[.57,band+.36],[.36,band+.81],[.14,band+.50]];
  const shades=[[.268,.321,.136],[.148,.208,.083],[.224,.286,.113]];
  const first=point(...edge[0],-.018);
  let a=first;
  for(let i=0;i<edge.length;i++){
    const b=i+1<edge.length?point(...edge[i+1],-.018):first;
    if(side>0)mesh.tri(center,a,b,3,shades[0],shades[(i+1)%3],shades[(i+2)%3]);
    else mesh.tri(center,b,a,3,shades[0],shades[(i+2)%3],shades[(i+1)%3]);
    a=b;
  }
}
function uTimberDetail(z,x,lift){
  const p=uTrailVertex(z,x,uTreadHeight(z,x)+lift);
  p[8]=uTrailMargin(z,x,uTrailEdge(z,x<0?-1:1));
  if(typeof uDetailTread==='function'){
    const q=uDetailTread(z,x,lift);
    p[0]=q[0];p[1]=q[1];p[2]=q[2];
  }
  return p;
}
function uTrailRib(mesh,start,length,side,rng){
  // A curled plate of bark remains attached to one shoulder but sweeps inward
  // over the planed heartwood. Split butt and tapered tip give it a forked grain.
  const wave=rng()*6.28,turn=.20+rng()*.43,girth=.095+rng()*.18;
  const wood=activeRoute.biome||activeRoute.trailheadArt;
  let previous=null;
  for(let i=0;i<=6;i++){
    const t=i/6,z=start+t*length,bulge=.15+.85*Math.sin(Math.PI*t)**.65;
    const edge=uTrailEdge(z,side),x=side*(edge-.17-turn*Math.sin(Math.PI*t)+.07*Math.sin(t*7+wave));
    const halfWidth=girth*bulge;
    const crest=uTimberDetail(z,x,(wood?.059:.11)*bulge-.012);
    const rightX=x+halfWidth*(.70+.3*t),leftX=x-halfWidth;
    const left=uTimberDetail(z,leftX,-.016);
    const right=uTimberDetail(z,rightX,-.016);
    const row=[left,crest,right];
    if(previous){
      if(wood){
        const rim=uTrailBorder(z,side),russet=[.50,.34,.19],light=[.83,.72,.49];
        uTrailFaceColors(mesh,previous[0],left,crest,previous[1],2.33,rim,rim,russet,russet);
        uTrailFaceColors(mesh,previous[1],crest,right,previous[2],2.33,light,light,rim,rim);
      }else{
        mesh.quad(previous[0],left,crest,previous[1],1,[.238,.140,.075]);
        mesh.quad(previous[1],crest,right,previous[2],1,[.338,.208,.108]);
      }
    }
    previous=row;
  }
}
function uTrailWoodCheck(mesh,z,side,rng){
  const wood=activeRoute.biome||activeRoute.trailheadArt;
  const x=side*(1.15+rng()*1.7),long=wood?.52+rng()*.74:.65+rng()*.86;
  const wide=wood?.009+rng()*.019:.045+rng()*.046,turn=rng()*.1-.05;
  const point=(s,d)=>{
    const zz=z+s*long,xx=x+turn*s+.11*Math.sin(s*3.8)*s+d;
    return uTimberDetail(zz,xx,.004);
  };
  const a=point(-1,0),b=point(-.47,-wide*.72),c=point(.19,-wide),d=point(1,0);
  const e=point(.20,wide*.65),f=point(-.47,wide*.32);
  if(!wood){
    mesh.tri(a,b,f,1,[.313,.190,.097]);mesh.quad(b,c,e,f,1,[.218,.133,.071]);
    mesh.tri(c,d,e,1,[.272,.164,.081]);return;
  }
  // A fine split in a stave, with faded ends. A broad black decal reads
  // as a gap in the course when looking along the grain.
  const end=[.66,.35,.17],core=[.37,.19,.076];
  mesh.tri(a,b,f,1.32,end,core,core);mesh.quad(b,c,e,f,1.32,core);
  mesh.tri(c,d,e,1.32,core,end,core);
}
function uTrailSpur(mesh,z,side,rng){
  const root=side*(uTrailEdge(z,side)-.08);
  const dx=1.18+rng()*1.75,dz=.55+rng()*1.25,dy=.62+rng()*.94;
  const axis=[side*dx,dy,dz],across=[dz,0,-axis[0]];
  const n=Math.hypot(across[0],across[2]);across[0]/=n;across[2]/=n;
  const up=[dy*across[2],axis[2]*across[0]-axis[0]*across[2],-dy*across[0]];
  const uy=Math.hypot(...up);for(let i=0;i<3;i++)up[i]/=uy;
  const rings=[];
  for(const [t,r] of [[0,.34],[.51,.24],[1,.126]]){
    const ring=[];
    for(let i=0;i<7;i++){
      const a=i/7*2*Math.PI,radius=r*(.86+rng()*.29);
      const wall=(k)=>radius*(Math.cos(a)*across[k]+Math.sin(a)*up[k]);
      ring.push(uPoint(z+dz*t+wall(2),root+axis[0]*t+wall(0),-.73+dy*t+.15*Math.sin(Math.PI*t)+wall(1)));
    }
    rings.push(ring);
  }
  for(let j=0;j<7;j++){
    const k=(j+1)%7;
    for(let i=0;i<2;i++)mesh.quad(rings[i][k],rings[i+1][k],rings[i+1][j],rings[i][j],1,[.32,.21,.115]);
    mesh.tri(rings[2][j],rings[2][k],uPoint(z+dz,root+axis[0],-.73+dy),0,[.477,.357,.22]);
  }
}
function uTrailHole(index){
  return contacts.find(o=>o.kind==='hole'&&Math.abs(o.z-(index*U_TRAIL_CELL+8))<8+(o.length??2.9)*U_TRAIL_HOLE_SCALE);
}
// Rocks and short torn roots belong to one cell each. Every sample stays on
// the bank side of the visible edge (which also clears the swept opening).
function uMouthFragments(mesh,o,index){
  if(typeof UObstacleArt!=='undefined'){
    const paint=UObstacleArt.profile(biomeId(activeRoute,o.z),'hole');
    UObstacleArt.lip(mesh,o,index,paint);
    if(paint.model)return UContactArt.rim(mesh,o,index,paint.model,paint);
  }
  const len=(o.length??2.9)*U_TRAIL_HOLE_SCALE,from=index*U_TRAIL_CELL,to=from+U_TRAIL_CELL;
  const rand=stream(Math.imul(o.i+733,2246822507)^(o.z*947|0));
  const lip=(z,side)=>o.x+uTrailLipOffset(o,z,side);
  const bark=typeof uSinkSlate!=='undefined'&&uSinkSlate&&uPassageMaterial(activeRoute,o);
  for(const side of [-1,1]){
    const ctx=(z,setback,lift=0)=>{
      const rim=lip(z,side),room=Math.max(.0001,uTrailEdge(z,side)-side*rim);
      const x=rim+side*clamp(setback,0,room);
      const f=clamp(setback/room,0,1);
      return uPoint(z,x,uMouthSurface(o,z,side,x,f)+lift);
    };
    for(let i=0;i<5;i++){
      const dz=(-.73+i*.33+(rand()-.5)*.24)*len,z=o.z+dz;
      const fork=.09+rand()*.082,spread=.32+rand()*.49,stray=(rand()-.5)*.62;
      const room=uTrailEdge(z,side)-side*lip(z,side);
      if(z<from||z>=to||room<.22||i===2&&rand()<.52)continue;
      const t=clamp((room-.14)/spread,.12,1),reach=spread*t;
      const rings=[];
      for(const [k,h,scale] of [[0,-.015,1],[.38,.025,.75],[.79,.005,.54],[1,-.12,.25]]){
        const row=[],sz=z+stray*(1-k);
        for(let j=0;j<5;j++){
          const a=j*Math.PI*.4,w=scale*fork;
          const station=clamp(sz+Math.cos(a)*w,o.z-len*.94,o.z+len*.94);
          const setback=.012+reach*(1-k);
          const point=ctx(station,setback,h+Math.sin(a)*w*.67);
          point[3]=bark?(z*.17)%1+.078*Math.cos(a):z*.17+j*.16;
          point[4]=bark?k*.29+.031*Math.sin(a):k*.41;
          row.push(point);
        }
        rings.push(row);
      }
      const vein=bark ? .5+.5*Math.sin(z*1.94+o.i) : 0;
      const dark=bark?[.39+.32*vein,.32+.14*vein,.21]:[.326,.203,.119];
      const growth=bark?[1.29+.17*vein,1.14-.14*vein,.77-.18*vein]:[.420,.318,.183];
      const rootTint=(k,j)=>k!==0&&k!==3&&(j===1||j===2)?growth:dark;
      for(let j=0;j<5;j++)for(let k=0;k<3;k++){
        const a=rings[k][j],b=rings[k+1][j],c=rings[k+1][(j+1)%5],d=rings[k][(j+1)%5];
        if(bark){
          const next=(j+1)%5;
          uTrailFaceColors(mesh,a,b,c,d,bark,rootTint(k,j),rootTint(k+1,j),rootTint(k+1,next),rootTint(k,next));
        }else uTrailFaceColors(mesh,a,b,c,d,1,k===0?dark:growth,dark,growth,dark);
      }
    }
    for(let i=0;i<10;i++){
      const z=o.z+len*((i+.10+rand()*.83)/10*1.72-.86);
      const base=.055+.19*rand(),r=.035+.071*rand(),turn=rand()*6.283;
      const room=uTrailEdge(z,side)-side*lip(z,side);
      if(z<from||z>=to||room<base+r+.03)continue;
      const top=ctx(z+.025,base,.018+r*.82),rim=[];
      for(let j=0;j<5;j++){
        const a=turn+j*Math.PI*.4,w=r*(.73+.27*rand());
        rim.push(ctx(z+Math.sin(a)*w,base+Math.cos(a)*w,-.017));
      }
      if(bark){
        // Broken flakes share the wet bed material. Existing chip geometry
        // stays planted at exactly the original coordinates.
        for(const p of [top,...rim]){
          const dz=p[2]-top[2];
          p[3]=.59*(p[0]-top[0])+.13*dz+turn;
          p[4]=.64*(p[1]-top[1]+dz)+r*7;p[8]=.97;
        }
        const foot=[.56,.52,.33],tip=[1.54,1.39,1.07],worn=[.99,.86,.61];
        for(let j=0;j<5;j++){
          const next=(j+1)%5;
          mesh.tri(rim[j],top,rim[next],U_SINK_SLATE,j%2?foot:worn,tip,next%2?foot:worn);
        }
        continue;
      }
      const c=[.32,.30,.264],lit=[.44,.419,.348],edge=[.281,.299,.229];
      for(let j=0;j<5;j++)mesh.tri(rim[j],top,rim[(j+1)%5],0,j%2?edge:c,lit,c);
    }
  }
}
// Freecam and rain use the same uploaded floor triangles. Index only cells
// reached by a sample. Four reusable Wasm slots bound the cache even on a
// long ride. Weak keys never keep a retired cell or its GPU buffers alive.
const UFloor=(()=>{
  let stamp=0,single,raw,index;
  const slots=[],tickets=new WeakMap();
  function surface(h){
    const ticket=tickets.get(h);
    if(ticket&&ticket.slot.owner===ticket){
      ticket.slot.used=++stamp;
      return ticket.slot.faces;
    }
    let slot;
    if(slots.length<4){
      slots.push(slot={faces:new UBRender.Stream(Float32Array)});
    }else{
      slot=slots[0];
      for(let i=1;i<slots.length;i++)if(slots[i].used<slot.used)slot=slots[i];
    }
    const stride=h.shade?6:12,n=h.floorCount,faces=slot.faces;
    raw??=new UBRender.Stream(Float32Array);
    index??=new UBRender.Stream(Uint16Array);
    raw.set(h.index?h.data:h.data.subarray(0,n*stride));
    index.set(h.index?.subarray(0,n));
    faces.reserve(n*3+4*Math.ceil(n/24));
    UBlood.check(UBlood.e.ub_floor_mesh(raw.p,raw.n,index.p,index.n,faces.p,faces.n,stride));
    slot.owner={slot};slot.used=++stamp;tickets.set(h,slot.owner);
    return faces;
  }
  function sample(layer,pts,count,x0,z0,x1,z1){
    for(const h of layer.cells.values()){
      if(!h.floorCount||!h.data)continue;
      const b=h.box,x=b?h.center[0]:0,z=b?h.center[2]:0,rx=b?b[0]:Infinity,rz=b?b[2]:Infinity;
      if(x0-x>rx||x-x1>rx||z0-z>rz||z-z1>rz)continue;
      const a=surface(h);
      UBlood.check(UBlood.e.ub_floor_sample(a.p,a.n,pts.p,count*3,x,z,rx,rz));
    }
  }
  function height(layer,x,z){
    single??=UBlood.block(3);
    const pt=single.view();
    pt[0]=x;pt[1]=z;pt[2]=-Infinity;
    sample(layer,single,1,x,z,x,z);
    return single.view()[2];
  }
  return {sample,height};
})();
function uFloorHeight(layer,x,z){return UFloor.height(layer,x,z)}

function uTrailChunk(mesh,index){
  const steps=uTrailSteps(mesh,index);
  while(!steps.next().done){}
}
// Only suspend between completed rows. A tread row owns its points and
// colours, so another layer may reuse Blood's scratch buffers between steps.
function* uTrailSteps(mesh,index){
  const start=index*U_TRAIL_CELL,end=start+U_TRAIL_CELL,hole=uTrailHole(index);
  const rows=uTrailIntervals(index,hole);
  // A contiguous range lets the camera keep just the inside walls once
  // below the upper road. No duplicate geometry or new buffer per fall.
  if(hole){
    const from=mesh.triangles*3;
    for(let i=1;i<rows.length;i++){
      uTrailHollow(mesh,hole,rows[i-1],rows[i]);
      if(i%8===0&&i+1<rows.length)yield;
    }
    mesh.shaftRange={from,count:mesh.triangles*3-from};
    yield;
  }
  let last;
  for(let i=1;i<rows.length;i++){
    last=uTrailTop(mesh,rows[i-1],rows[i],hole,last);
    if(hole&&i%8===0&&i+1<rows.length)yield;
  }
  yield;
  for(let z=start;z<end;z+=2){
    uTrailGround(mesh,z,z+2,hole?rows:null);
    if(z+2===start+U_TRAIL_CELL/2)yield;
  }
  // Only the continuous surface belongs to the camera floor. Leave out
  // the contact props and all subsequent scenery on this upload.
  mesh.floorCount=mesh.triangles*3;
  if(activeRoute.expedition&&typeof UBankCover!=='undefined')UBankCover.capture(mesh,start);
  if(hole){yield;uMouthFragments(mesh,hole,index);}
}
// Redwood sorrel is low, not a row of fern billboards. Folded heart-shaped
// leaflets, litter and moss feather onto sheltered shoulders in irregular
// colonies. Plants share the already-streamed decor mesh, never a collider.
function uTrailSorrel(mesh,index,seed,hole) {
  const rand=stream((Math.imul(index+1203,1566083941)^seed)>>>0),start=index*U_TRAIL_CELL;
  for(const side of [-1,1]) {
    const z0=start+1.9+rand()*12.2,habitat=uTrailHabitat(z0,side);
    if(habitat<.16)continue;
    const shoots=4+Math.floor(habitat*8),edge=uTrailEdge(z0,side),inset=.13+rand()*.45;
    for(let i=0;i<shoots;i++) {
      const z=z0+(rand()-.5)*(1.3+2.7*habitat),x=side*Math.min(uTrailEdge(z,side)-.05,edge-inset+(rand()-.5)*.81);
      if(hole&&Math.abs(z-hole.z)<(hole.length+1)&&Math.abs(x-hole.x)<hole.r+.55)continue;
      const sz=.12+rand()*.12,rise=.06+rand()*.12,tilt=rand()*6.283;
      const g=uTrailVertex(z,x,uTreadHeight(z,x)),root=[g[0],g[1]+.014,g[2]];
      const hub=[root[0]+Math.cos(tilt)*sz*.18,root[1]+rise,root[2]+Math.sin(tilt)*sz*.19];
      const tone=.79+rand()*.31,deep=[.127*tone,.208*tone,.078*tone],
        leaf=[.225*tone,.339*tone,.117*tone],sun=[.372*tone,.462*tone,.197*tone];
      for(let j=0;j<3;j++){
        const a=tilt+j*2.094+(rand()-.5)*.23,dx=Math.cos(a),dz=Math.sin(a),s=sz*(.83+rand()*.26);
        const point=(r,w,h)=>[hub[0]+s*(dx*r-dz*w),hub[1]+s*h,hub[2]+s*(dz*r+dx*w)];
        const mid=point(.59,0,.19),notch=point(.81,0,.35),L=point(.92,-.31,.48),R=point(.92,.31,.48);
        const l=point(.53,-.42,.19),r=point(.53,.42,.21);
        mesh.tri(hub,l,mid,3,deep,leaf,leaf); mesh.tri(l,L,mid,3,leaf,sun,leaf);
        mesh.tri(L,notch,mid,3,sun,leaf,leaf);mesh.tri(mid,notch,R,3,leaf,leaf,sun);
        mesh.tri(mid,R,r,3,leaf,sun,leaf);mesh.tri(mid,r,hub,3,leaf,leaf,deep);
      }
      mesh.tri(root,[root[0]+.018,root[1],root[2]+.01],hub,3,deep,deep,leaf);
    }
  }
}
// Wind, water and feet leave irregular groups of grit where tread gives way
// to the verge. Place only on the already-existing exact playable surface.
function uTrailMarginalGrain(mesh,index,seed,hole){
  const anchorPoint=typeof uDetailTread==='function'?uDetailTread:(z,x,lift)=>uPoint(z,x,uTreadHeight(z,x)+lift);
  const r=stream(seed^Math.imul(index+301,0x24ad67d1));
  for(const side of [-1,1]){
    for(let p=0;p<3;p++){
      const anchor=index*U_TRAIL_CELL+1.6+p*4.43+r()*2,rag=v26RaggedRim(anchor,side);
      const id=biomeId(activeRoute,anchor);
      if(!id||id===BIOME_DUNES||id===BIOME_SALT||r()>.33+.58*rag||hole&&Math.abs(hole.z-anchor)<hole.length+2.6)continue;
      const col=id===BIOME_BADLANDS?[.528,.299,.212]:
        id===6?[.435,.273,.185]:id===7?[.465,.507,.505]:
        id===3||id===9?[.438,.443,.386]:[.248,.269,.183];
      const count=3+Math.floor(r()*6);
      for(let j=0;j<count;j++){
        const z=anchor+(r()-.5)*(1.14+rag*1.72),edge=uTrailEdge(z,side);
        const x=side*(edge-(.12+1.35*r()**1.41)),length=.029+.10*r(),wide=length*(.55+.58*r());
        const a=anchorPoint(z+length,x,-.009),b=anchorPoint(z,x+wide,-.009);
        const c=anchorPoint(z-length,x-wide*.43,-.009);
        const peak=anchorPoint(z,x,.012+length*.21);
        const pigment=typeof U_HABITATS!=='undefined'?U_HABITATS[id].bed:col;
        const tint=uTrailTint(pigment.map((v,k)=>bm(v,col[k],.72)),.81+.34*r());
        mesh.tri(a,b,peak,7,tint,tint,tint).tri(b,c,peak,7,tint,tint,tint).tri(c,a,peak,7,tint,tint,tint);
      }
    }
  }
}
function uTrailDecorChunk(mesh,index,seed){
  const start=index*U_TRAIL_CELL,hole=uTrailHole(index);
  const rng=stream((Math.imul(index+391,2246822507)^seed)>>>0);
  if(!activeRoute.biome||biomeId(activeRoute,start+8)===0)uTrailSorrel(mesh,index,seed,hole);
  const stones=[start+1.1+rng()*5.6,start+9.1+rng()*4.6];
  for(let i=0;i<(hole?4:7);i++){
    const z=stones[i<3?0:1]+(rng()-.5)*2.1,[a,b]=uTrailCreek(z);
    const inWater=i!==2&&i!==6&&(typeof v26Rill!=='function'||v26Rill(z)>.26);
    const fraction=i<3?.19:.74,x=inWater?a+(fraction+(rng()-.5)*.34)*(b-a):i===6?b+.17+rng()*.60:a-.22-rng()*.43;
    const wide=(i===0||i===3?.53:.15)+rng()*(i===0||i===3?.71:.37);
    const id=activeRoute.biome?biomeId(activeRoute,z):0;
    if(id===9||id===12){
      // Long clear stretches of surf interrupted by a single cluster at
      // the foot of the beach. The opposite lip is no longer dry land.
      const shelf=uValeNoise(z*.058,2.1,seed^0x559931);
      if(shelf>.48&&i<4)uHabitatForeshore(mesh,id,z,a+(i===2?-.12:.12+1.3*rng()),wide,rng,i!==2);
    }else if(id&&typeof uHabitatForeshore==='function')uHabitatForeshore(mesh,id,z,x,wide,rng,inWater);
    else uTrailStone(mesh,z,x,wide,wide*(.76+rng()*.65),wide*(.41+rng()*.42),rng,inWater);
  }
  for(let i=0;i<(hole?2:4);i++){
    const z=stones[i%2]+.45+rng()*2.38,[a,b]=uTrailCreek(z);
    const x=a+(b-a)*(.18+rng()*.64);
    if(typeof v26Rill==='function'&&v26Rill(z)<.28)continue;
    if(!activeRoute.biome||biomeId(activeRoute,z)===0)uTrailRiffle(mesh,z,x,.105+rng()*.34,(rng()-.5)*.39,.45+rng()*.20);
  }
  const timber=!activeRoute.biome||biomeId(activeRoute,start+8)===0;
  if(timber&&!hole){
    for(let k=0;k<4;k++){
      const z=start+2*k*2,side=rng()<.5?-1:1;
      if(uTrailNoise(z*.73,side*3.31)>-.47){
        uTrailMossPatch(mesh,z,z+2,side,rng()*8);
      }
    }
    for(const side of [-1,1]){
      if(rng()<.82)uTrailRib(mesh,start+1+rng()*8,2.4+rng()*3.8,side,rng);
    }
    if(rng()<.61)uTrailWoodCheck(mesh,start+2+rng()*12,rng()<.5?-1:1,rng);
  }
  // The spur has a fixed root height and can break through a banked
  // shoulder. Leave the attached grain, checks and moss on adaptive roads.
  if(timber&&!hole&&!activeRoute.expedition&&rng()<.45)uTrailSpur(mesh,start+2+rng()*11,rng()<.5?-1:1,rng);
  if(activeRoute.biome&&typeof v26EarthAmount==='function')uTrailMarginalGrain(mesh,index,seed,hole);
}

// Coarse route cells share the exact terminal cross-section with the dense
// cells. The seam is kept outside a hollow's angular mouth samples.
function uTrailDistance(mesh,index){
  const first=index*SCENE_CHUNK;
  let last;
  for(let z=first;z<first+SCENE_CHUNK;z+=8){
    last=uTrailTop(mesh,z,z+8,null,last);
    uTrailGround(mesh,z,z+8);
  }
}
function uTrailSafeSeam(index){
  // A hollow's dense cell uses different cross-tread fractions even outside
  // the actual opening. Move the join to a regular row shared by both meshes.
  return !uTrailHole(index-1)&&!uTrailHole(index);
}
