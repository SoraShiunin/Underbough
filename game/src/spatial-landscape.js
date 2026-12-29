// The outer valley is real opaque geometry. Coordinates, derivatives, and
// colour are sampled from the same functions on both sides of every tile.
const VALLEY_SECTION=48, BIOME_VALLEY_RELIEF=[0,5,-11,28,-6,-37,39,45,-8,-34,11,-29,19,-13,-59,-21,-70];
function uValeNoise(x,z,seed){
  const i=Math.floor(x),j=Math.floor(z),s=smooth(0,1,x-i),t=smooth(0,1,z-j);
  const a=(u,v)=>{
    let n=(Math.imul(i+u,0x68e31da5)^Math.imul(j+v,0x19349663)^seed)|0;
    n=Math.imul(n^(n>>>16),0x45d9f3b);
    return ((n^(n>>>16))>>>0)/4294967295;
  };
  return (a(0,0)*(1-s)+a(1,0)*s)*(1-t)+(a(0,1)*(1-s)+a(1,1)*s)*t;
}
function uValeCover(z,x,seed){
  const c=uValeNoise(x*.022,z*.017,seed^85337)*.68+uValeNoise(x*.083,z*.059,seed^23711)*.32;
  return smooth(.23,.71,c);
}
// Fold the terrain outside the bank. Sample at the same coordinates for
// vertices, normals, and roots, including the last row of the previous tile.
// The open sea and the floor of a salt basin must stay level.
function uValleySpurs(z,x,seed,f){
  const d=Math.abs(x);
  if(d<=55||!f||typeof U_SCENES==='undefined')return 0;
  const weight=id=>{
    if(x>0&&(id===9||id===12))return 0;
    const skirt=id===16?smooth(180,259,d):smooth(55,114,d);
    return U_SCENES[id].ridgeRelief*skirt;
  };
  const gain=f[0]===f[1]?weight(f[0]):bm(weight(f[0]),weight(f[1]),f[2]);
  if(!gain)return 0;
  // Tributaries meet the main divide at an angle. A broad catchment
  // determines whether a spur is exposed or buried under the apron.
  const catchment=uValeNoise(.007*x-.003*z,.006*z+.004*x,seed^0x51af1);
  const stream=z+.31*x+42*catchment;
  const rib=1-Math.abs(2*uValeNoise(x*.009,stream*.018,seed^0x1838d)-1);
  const gully=1-Math.abs(2*uValeNoise(.015*x,.028*stream-.018*x,seed^0x371ab)-1);
  const slope=.57+.43*smooth(95,245,d);
  return gain*slope*((.23+.82*catchment)*(.23+.82*rib*rib)-.29*gully*gully-.08);
}
function uValleyRidge(z,x,seed,shore){
  const d=Math.abs(x),side=Math.sign(x),edge=side<0?52:54;
  if(shore===undefined)shore=terrainFloor(z,edge*side);
  const f=activeRoute.biome?biomeField(activeRoute,z):null;
  const spurs=uValleySpurs(z,x,seed,f);
  // A desert ridge replaces the inherited valley completely. Skip the
  // forest and tidal samplers except on a seam where both families meet.
  if(f&&uDesertId(f[0])&&uDesertId(f[1])){
    const a=uDesertRidge(z,x,seed,f[0],shore);
    return spurs+(f[0]===f[1]?a:bm(a,uDesertRidge(z,x,seed,f[1],shore),f[2]));
  }
  const shelf=smooth(edge,120,d),inner=smooth(85,196,d),outer=smooth(167,407,d);
  // Overlapping catchments: broad rounded shoulders, a meandering ravine in
  // front of the upper fold, and fine relief only where it can be resolved.
  const roll=uValeNoise(d*.006+side*2.7,z*.011,seed^67);
  const massif=uValeNoise(d*.0032, z*.0057+side*2.1,seed^15453);
  const gulley=uValeNoise(d*.017+side*.9,z*.012,seed^6671);
  const folds=1-Math.abs(2*gulley-1);
  const crown=.67*uValeNoise(d*.039,z*.031,seed^273)+.33*uValeNoise(d*.091,z*.082,seed^783);
  const wood=uValeCover(z,x,seed);
  const original=shore+shelf*(6.8+10.2*roll)+inner*(10+31*roll-9*folds*folds)+
    outer*(18+66*massif)+shelf*((crown-.43)*(3.6+5.1*wood)-3.4*(1-wood));
  if(!f)return original;
  const r=bm(BIOME_VALLEY_RELIEF[f[0]],BIOME_VALLEY_RELIEF[f[1]],f[2]);
  let form=0;
  if(typeof v26DistantLand==='function'){
    form=f[0]?v26DistantLand(z,x,seed,f[0]):0;
    if(f[0]!==f[1])form=bm(form,f[1]?v26DistantLand(z,x,seed,f[1]):0,f[2]);
  }
  const initial=original+(r*outer*(.76+massif*.48)+r*.53*inner*(.55+.45*roll))+form;
  const coast=side>0?uCoastRatio(f):0;
  const inherited=coast?bm(initial,uTidalLevel(z),coast):initial;
  const a=uDesertId(f[0]),b=uDesertId(f[1]);
  if(!a&&!b)return inherited+spurs;
  return spurs+bm(a?uDesertRidge(z,x,seed,f[0],shore):inherited,b?uDesertRidge(z,x,seed,f[1],shore):inherited,f[2]);
}
// The root sampler in uNaturalBank and the renderer must triangulate the
// same ridge. Spend the extra columns on the first visible set of folds.
function uValleyColumns(edge,detailed){
  return detailed?[edge-1.5,edge+3.4,edge+8,edge+13,edge+19,edge+26,86,94,104,115,128,142,159,180,201,232,277,338,398,460]:
    [edge-1.5,edge+3.4,edge+15,96,132,180,244,326,460];
}
function uValleyStride(z){
  // The salt basin is broad and bare beyond the banks. Sample its long
  // slopes at 12 m while keeping all columns on the shared section ends.
  // Any neighbouring ecology or mixed section keeps the 6 m grid.
  const start=Math.floor(z/VALLEY_SECTION)*VALLEY_SECTION;
  const pan=activeRoute.biome&&[0,.5,1].every(t=>{
    const f=biomeField(activeRoute,start+VALLEY_SECTION*t);
    return f&&f[0]===16&&f[1]===16;
  });
  return pan?12:6;
}
function uValleySection(index,seed,device){
  // Cold starts, Freecam and live biome repairs still complete in one call.
  const steps=uValleySteps(index,seed,device);
  let step;
  do{step=steps.next();}while(!step.done);
  return step.value;
}
function* uValleySteps(index,seed,device){
  const mesh=new UMesh(),start=index*VALLEY_SECTION,stride=uValleyStride(start);
  const rng=stream(Math.imul(index+811,660293)^(seed|0));
  // All columns on a bank meet exactly the same shore at a given z.
  // Cache exact samples for one section only, including normal offsets.
  const west=new Map(),east=new Map();
  const point=(z,x,lift=0)=>{
    const bank=x<0?west:east;
    let shore=bank.get(z);
    if(shore===undefined){shore=terrainFloor(z,x<0?-52:54);bank.set(z,shore);}
    return uPoint(z,x,uValleyRidge(z,x,seed,shore)+lift);
  };
  function vertex(z,x,lift){
    const f=activeRoute.biome?biomeField(activeRoute,z):null;
    const rocky=f?bm(Number([3,6,9,BIOME_BASALT].includes(f[0])),Number([3,6,9,BIOME_BASALT].includes(f[1])),f[2]):0;
    const width=.72+2.42*rocky*smooth(50,165,Math.abs(x));
    const p=point(z,x,lift),a=point(z,x-width),b=point(z,x+width);
    const c=point(z-width,x),d=point(z+width,x);
    const X=b.map((v,i)=>v-a[i]),Z=d.map((v,i)=>v-c[i]);
    const n=[Z[1]*X[2]-Z[2]*X[1],Z[2]*X[0]-Z[0]*X[2],Z[0]*X[1]-Z[1]*X[0]],l=Math.hypot(...n)||1;
    const wood=uValeCover(z,x,seed),lichen=uValeNoise(x*.077,z*.090,seed^73137);
    const exposed=smooth(.04,.58,1-(n[1]/l)**3)*(1-wood*.74);
    const soil=[.278+.044*lichen,.334+.046*lichen,.204+.034*lichen];
    const forest=[.095+.059*lichen,.181+.064*lichen,.112+.046*lichen];
    const slate=[.32,.353,.321];
    const c0=soil.map((v,i)=>v+(forest[i]-v)*wood);
    // Reserve the same two UV components across the earth, salt and rock
    // materials. Negative v distinguishes the outer bank from the road.
    const detail=f&&typeof U_SCENES!=='undefined'?bm(U_SCENES[f[0]].ridgeDetail,U_SCENES[f[1]].ridgeDetail,f[2]):0;
    p.push(detail,-1000-Math.abs(x),n[0]/l,n[1]/l,n[2]/l);
    const color=c0.map((v,i)=>v+(slate[i]-v)*exposed*.45);
    if(f&&typeof v26ValleyColor==='function'){
      const a=v26ValleyColor(z,x,seed,f[0],n[1]/l,wood)||color;
      if(f[0]===f[1])return [p,a];
      const b=v26ValleyColor(z,x,seed,f[1],n[1]/l,wood)||color;
      return [p,a.map((v,k)=>bm(v,b[k],f[2]))];
    }
    return [p,f?biomeTint(color,f,'soil',.55):color];
  }
  for(const side of [-1,1]){
    const edge=side<0?52:54;
    const v26=typeof v26DistantLand==='function'&&!!activeRoute.biome;
    const columns=uValleyColumns(edge,v26);
    let row=columns.map(x=>vertex(start,side*x,x<edge?-.79:0));
    for(let dz=stride;dz<=VALLEY_SECTION;dz+=stride){
      const next=columns.map(x=>vertex(start+dz,side*x,x<edge?-.79:0));
      const mid=start+dz-stride*.5,id=activeRoute.biome?biomeId(activeRoute,mid):0;
      // The valley is a continuous surface. Keep it out of the two-sided foliage shader.
      const ground=uDesertId(id)?31+.16*(id-BIOME_DUNES):30;
      const openWater=side>0&&(id===9||id===12);
      for(let j=0;j<columns.length-1;j++){
        const [a,A]=row[j],[b,B]=next[j],[c,C]=next[j+1],[d,D]=row[j+1];
        if(openWater){
          // The horizon shares the water normal of the last beach row.
          // Discard the submerged terrain skirt's steep normal.
          const distant=v=>{
            const q=uChannelVertex(v,43,100);
            q[5]=q[7]=0;q[6]=1;
            return q;
          };
          uTrailFaceColors(mesh,distant(a),distant(b),distant(c),distant(d),5,A,B,C,D);
          continue;
        }
        if(ground>=31){
          // The same sand or salt surface crosses the near/far skirt. Let it
          // taper to distant colour only where relief becomes subpixel.
          const cover=d=>.05+.232*(1-smooth(63,147,d));
          a[8]=b[8]=cover(columns[j]);c[8]=d[8]=cover(columns[j+1]);
        }
        if(ground===30&&v26&&id&&columns[j]<128){
          const skin=v26FaceType(mid,false);
          if(skin){
            // Continue real foreground soil onto the first hills. Use the same
            // world scan there, then fade into the distant albedo in the shader.
            const stamp=(p,z,x)=>v26Stamp(p,z,x*side,skin,false);
            const z=start+dz,x=columns[j],end=columns[j+1];
            const w=stamp(a,z-stride,x),u=stamp(b,z,x),v=stamp(c,z,end),t=stamp(d,z-stride,end);
            if(side>0)uTrailFaceColors(mesh,w,u,v,t,skin,A,B,C,D);
            else uTrailFaceColors(mesh,t,v,u,w,skin,D,C,B,A);
            continue;
          }
        }
        if(side>0)uTrailFaceColors(mesh,a,b,c,d,ground,A,B,C,D);
        else uTrailFaceColors(mesh,d,c,b,a,ground,D,C,B,A);
      }
      row=next;
      // On a moving trail prepare at most one half-bank per idle slice.
      // Hold the previous row and seeded stream across the suspension.
      if(dz===VALLEY_SECTION||dz===VALLEY_SECTION/2)yield;
    }
  }
  mesh.forestStart=mesh.triangles*3;
  const id=activeRoute.biome?biomeId(activeRoute,start+VALLEY_SECTION*.5):0;
  const living=typeof UUnderstory!=='undefined'&&uJourneyArt(activeRoute);
  if(living&&device?.renderPass&&device.textures?.garden){
    mesh.garden=true;mesh.habitatId=id;
  }
  if(id&&typeof uBiomeValley==='function'){
    uBiomeValley(mesh,index,seed,id);
    if(typeof u27Render==='function')u27Render('valley',mesh,index,seed,id);
    if(living)UUnderstory.valley(mesh,index,seed,id);
    return mesh;
  }
  // Clusters occupy hollows and flanks instead of dotting the skyline in a
  // uniform row. Tall trees partly hide smaller juveniles within each clump.
  // Eight faces per silhouette, geometrically shaded and rooted on the hills.
  for(let i=0;!living&&i<76;i++){
    const side=i%2?-1:1,band=(i>>1)%5;
    const d=band===0?57+rng()*28:band===1?77+rng()*42:band===2?111+rng()*47:band===3?152+rng()*72:202+rng()*123;
    const z=start+1.35+rng()*(VALLEY_SECTION-2.7),x=side*d;
    const wood=uValeCover(z,x,seed);
    if(rng()<.24-.24*wood+([0,.09,.05,.33,.06,.36,.71,.24,.14,.62,.22][id]||0))continue;
    const alder=rng()<.24,h=(alder?4.7:8.7)+9.3*rng()+wood*3.1,r=h*(alder?.23:.14)*( .88+.4*rng());
    const ground=point(z,x,-.92),az=rng()*6.283,lean=(rng()-.5)*r*.69;
    const [a,b,c]=ground,top=[a+lean,b+h,c+r*.10],root=[a,b-.42,c],lo=[];
    const hue=.80+.33*rng();
    for(let j=0;j<4;j++){
      const a0=az+j*Math.PI*.5,w=r*(.81+.35*rng());
      lo.push([a+Math.cos(a0)*w,b+h*(.38+.14*rng()),c+Math.sin(a0)*w]);
    }
    const raw=alder?[.128,.223,.126]:[.104,.198,.136],base=id?biomeTint(raw,[id,id,0],'soil',.38):raw;
    const dark=base.map(q=>q*.72*hue);
    const light=base.map((q,k)=>q*hue*(k===1?1.31:1.16));
    for(let j=0;j<4;j++){
      const n=(j+1)%4;
      mesh.tri(lo[j],top,lo[n],3,base,light,base);
      mesh.tri(lo[n],root,lo[j],3,dark,dark,base);
    }
  }
  if((activeRoute.biome||activeRoute.trailheadArt)&&typeof u27Render==='function')u27Render('valley',mesh,index,seed,0);
  if(living)UUnderstory.valley(mesh,index,seed,0);
  return mesh;
}
