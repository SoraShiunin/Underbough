// The same two silhouettes are available in the staging worker and on the
// main thread. Build each once, on its first Redwood placement.
const U_PASSAGE_ROOT_MAT=25;
const U_PASSAGE_ROOT_LIMIT=360,U_PASSAGE_FLOWER_LIMIT=156;
const uPassageParts={root:true,flowerA:true},uPassageModels=[];
function uPassageModel(key,form=0){
  const root=key==='root',slot=root?0:1+form;
  if(uPassageModels[slot])return uPassageModels[slot];
  const points=[],colors=[],indices=[],tau=Math.PI*2;
  function point(x,y,z,color){
    colors.push(color);return points.push([x,y,z])-1;
  }
  function join(a,b){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      indices.push(a[i],b[i],b[j],a[i],b[j],a[j]);
    }
  }
  if(root){
    // Buttresses twist up through a hooked bole. The torn rim rolls back
    // into the dark centre, so the top still reads from above in Freecam.
    const n=16,inside=[];
    let last;
    for(let row=0;row<=9;row++){
      const ring=[],t=row/9,y=t*(.48+.52*t),foot=Math.max(0,1-y/.24)**2;
      const cx=-(.083+.232*Math.sin(y*Math.PI)**2)*(1-foot),cz=-.085*Math.sin(tau*y);
      for(let i=0;i<n;i++){
        const a=tau*i/n,turn=a+.48*y+.07*Math.sin(a*3+4*y);
        const flute=.5+.5*Math.cos(a*7+.47*Math.sin(a*3));
        const flare=foot*(.21+.29*flute),grain=.87+.23*flute+.08*Math.sin(3*a+y);
        const x=Math.cos(turn)*(flare+(1-foot)*(.156-.068*y)*grain);
        const z=Math.sin(turn)*(flare+(1-foot)*(.097-.051*y)*grain);
        const top=row===9?1-.056*(1-Math.cos(5*a))-.019*Math.abs(Math.sin(3*a)):y;
        const shade=(.79+.24*flute+.06*Math.sin(3*a+y))*(1-.39*foot);
        ring.push(point(cx+x,top,cz+z,[1.05*shade,shade,.92*shade]));
        if(row===9)inside.push(point(cx+x*.58,top-.022,cz+z*.58,[1.23,.99,.67]));
      }
      if(last)join(last,ring);
      last=ring;
    }
    join(last,inside);
    const core=point(-.083,.81,0,[.28,.21,.16]);
    for(let i=0;i<n;i++)indices.push(inside[i],core,inside[(i+1)%n]);
  }else{
    // Three veined leaves below three waxy petals. Shared ridges give
    // each blade a cupped cross section without doubling its back faces.
    const stem=[.19,.35,.105],gold=[.92,.65,.14];
    let last;
    for(const y of [0,.28,.74]){
      const ring=[],r=.023-.013*y;
      for(let i=0;i<4;i++)ring.push(point(.061*y+r*Math.cos(i*tau/4),y,-.04*y+r*Math.sin(i*tau/4),stem));
      if(last)join(last,ring);
      last=ring;
    }
    for(let k=0;k<6;k++){
      const petal=k>=3,y=petal?.74:.28,a=k*tau/3+(petal?1.03:0)+.16*form;
      const dx=Math.cos(a),dz=Math.sin(a),length=(petal?.355+.023*form:.45)-.021*(k%3);
      const base=petal?[.78,.74,.48]:stem,edge=petal?[.88,.89,.76]:[.21,.4,.12];
      const vein=petal?[.94,.92,.81]:[.34,.51,.19];
      const vertex=(t,w,lift,color)=>{
        const rise=petal?.082*t+(.17-.033*form)*t*t:.085*Math.sin(Math.PI*t)-.119*t;
        return point(.061*y+dx*length*t-dz*w,y+rise+lift,-.04*y+dz*length*t+dx*w,color);
      };
      let prev;
      for(let row=0;row<=4;row++){
        const t=row/4,bow=Math.sin(t*Math.PI),width=(petal?.107:.135)*bow;
        const mid=vertex(t,0,bow*(petal?-.022:.043),row?vein:base);
        const next=row===0||row===4?[mid,mid,mid]:[vertex(t,-width,0,edge),mid,vertex(t,width,0,edge)];
        if(prev)for(let i=0;i<2;i++){
          if(row>1)indices.push(prev[i],prev[i+1],next[i]);
          if(row<4)indices.push(prev[i+1],next[i+1],next[i]);
        }
        prev=next;
      }
    }
    const tip=point(.045,.852,-.03,gold),heart=[];
    for(let i=0;i<6;i++)heart.push(point(.045+.047*Math.cos(i*tau/6),.744,-.03+.047*Math.sin(i*tau/6),gold));
    for(let i=0;i<6;i++)indices.push(heart[i],tip,heart[(i+1)%6]);
  }
  // The standalone terrain fixtures also support UMesh's face normals.
  const normals=typeof UBSculpt==='undefined'?null:UBSculpt.normals(points,indices);
  return uPassageModels[slot]={points,indices,colors,normals};
}
let uPassageBark=!!globalThis.UNDERBOUGH_ASSETS?.['redwood-passage-bark.webp'];
const U_SINK_SLATE=26;
let uSinkSlate=false;
function uPassageDecoded(images){
  uPassageBark=!!images?.['redwood-passage-bark.webp'];
  uSinkSlate=uPassageBark&&!!images?.['redwood-wet-slate.webp'];
}
const uPassageClip='redwood-passage-creak';
const uPassageSound=!!globalThis.UNDERBOUGH_SOUND?.[uPassageClip];
function uPassageEnabled(){return true;}

function uPassageRedwood(route,z,around=0){
  if(!route?.passageArt||route.depth!==0||route.edition!==ROUTE_EDITION)return false;
  if(!route.biome)return true;
  const away=around?[z-around,z,z+around]:[z];
  // Do not put an installation on an ecology transition. Both midpoint and
  // shoulders must still be solid Redwood at the authored landmark.
  return away.every(p=>{
    const f=biomeField(route,p);
    return f[0]===0&&f[1]===0||f[0]===0&&f[2]<=.10||f[1]===0&&f[2]>=.90;
  });
}
function uPassageMouth(route,hole){
  if(!hole||hole.kind!=='hole'||Math.abs(hole.x)<1.9)return false;
  return uPassageRedwood(route,hole.z,5);
}
function uPassageMaterial(route,hole){
  return uPassageBark&&uPassageMouth(route,hole)?U_PASSAGE_ROOT_MAT:0;
}
// Circumferential rock courses, baked into existing wall vertices only.
// Phase belongs to the opening, not its owning tile. All harmonics close at
// both poles, and the ellipse correction avoids stretched grain at the sides.
function uPassageStratum(route,o,angle){
  const key=Math.imul(route.seed^Math.imul(o.i+17,0x59d3315),0x51af4017)>>>0;
  const phase=(key&65535)*Math.PI/32768,length=o.length??2.9;
  const bands=4+(key>>>31),ecc=(o.r-length)/(o.r+length);
  const u=(angle+.5*ecc*Math.sin(2*angle))*bands/(2*Math.PI)+phase*.76;
  const dip=.10*Math.sin(angle+phase)+.033*Math.cos(4*angle+phase*.87);
  const seam=.53*Math.cos(3*angle-phase)+.25*Math.sin(7*angle+phase)+.18*Math.cos(11*angle+phase*.7);
  const seep=smooth(.15,.80,.61*Math.cos(4*angle+phase)+.37*Math.cos(9*angle-phase));
  return {u,dip,seam,seep,v:(key>>>16)/65536,density:bands/((o.r+length)*Math.PI)};
}
function uPassageWall(p,bed,angle,y,i,streak){
  // UV, stock material-blend channel and vertex light only. No new mesh,
  // silhouette, collision, course data, frame allocation or texture unit.
  const k=bed.density,depth=-y;
  p[3]=bed.u+.019*Math.sin(angle*5+y*.79)+.010*streak;
  p[4]=bed.v+y*k*1.14+bed.dip+.022*Math.sin(3*angle+y*.84)+.014*streak;
  p[8]=i<2 ? .03 : .03+.94*smooth(.48,2.38,depth+.82*bed.seam);
  const lip=1-smooth(.09,.88,depth),bounce=smooth(3.2,5.48,depth);
  const sun=.5+.5*Math.cos(angle-.83),wet=bed.seep*(1-bounce*.47);
  const accent=.18*streak+.10*bed.seam+.06*Math.sin(6*angle+y*2.7);
  const light=(.68+.54*sun+.51*bounce+.53*lip+accent)*(1-.26*wet);
  const stain=1-p[8],iron=stain*(.62+.43*bed.seam);
  return [light*(1.02+.26*iron-.15*wet),light*(1.02-.21*iron+.035*wet),light*(1.03-.57*iron-.13*wet)];
}
// Follow the irregular setback to the mouth in metres; never paint a band
// across the escape line. A broken warm edge gives way to moist wood behind.
function uPassageLip(o,z,x,lipX,field,extent){
  const margin=Math.abs(x-lipX);
  if(margin>1.0)return field;
  const phase=o.i*.41+lipX*2.7;
  const streak=.52*Math.sin(z*1.77+phase)+.30*Math.sin(z*4.77-phase)+.18*Math.cos(z*10+phase);
  const reach=extent*(1-smooth(.03,.62+.35*streak,margin));
  if(reach<=0)return field;
  const bright=.5+.5*streak;
  const exposed=[.63+.75*bright,.38+.39*bright,.15+.26*bright];
  return field.map((v,k)=>v+reach*(exposed[k]-v));
}
function uPassageBypassTint(route,hole,z,x,input){
  if(!uPassageMouth(route,hole))return input;
  // Only a subtle warm worn patch on the intact shoulder, never a new mark
  // across the aperture. The existing screen guide and physical tread stay.
  const length=hole.length??2.9,w=1-smooth(.16,1,Math.abs(z-hole.z)/length);
  const local=-Math.sign(hole.x)*x;
  const weight=w*smooth(.65,1.58,local)*(1-smooth(2.4,3.8,local));
  if(weight<=0)return input;
  return [input[0]*(1+.17*weight),input[1]*(1+.11*weight),input[2]*(1+.035*weight)];
}
function uPassageBank(z,x,rows){
  // Match the triangles already rendered by uTrailGround. This keeps small
  // plants rooted on a rolling bank even when the analytic base is lower.
  const p=uPoint(z,x,terrainFloor(z,x)),row=2*Math.floor(z/2),side=Math.sign(x)||-1;
  function bank(at){
    if(!rows)return uTrailBanks(at,side);
    if(!rows.has(at))rows.set(at,uTrailBanks(at,side));
    return rows.get(at);
  }
  const a=bank(row),b=bank(row+2);
  function face(l,m,n){
    const d=(m[2]-n[2])*(l[0]-n[0])+(n[0]-m[0])*(l[2]-n[2]);
    if(Math.abs(d)<1e-10)return null;
    const dx=p[0]-n[0],dz=p[2]-n[2],i=((m[2]-n[2])*dx+(n[0]-m[0])*dz)/d;
    const j=((n[2]-l[2])*dx+(l[0]-n[0])*dz)/d,k=1-i-j;
    return Math.min(i,j,k)<-.000001?null:i*l[1]+j*m[1]+k*n[1];
  }
  for(let i=0;i<a.length-1;i++){
    const y=face(a[i],b[i],b[i+1])??face(a[i],b[i+1],a[i+1]);
    if(y!==null){p[1]=y;break;}
  }
  return p;
}
function uPassagePlan(route,chunk,parts=uPassageParts){
  if(!parts||chunk<0||!route.passageArt||route.depth)return [];
  const base=chunk*SCENE_CHUNK,plan=[];
  // Section queries are stateless and do not advance the rider's bounded
  // contacts window or change course physics/RNG. A mouth is owned by one cell.
  const candidates=sectionContacts(route,Math.floor(base/ROUTE_SECTION));
  if(Math.floor((base+SCENE_CHUNK)/ROUTE_SECTION)!==Math.floor(base/ROUTE_SECTION))
    candidates.push(...sectionContacts(route,Math.floor((base+SCENE_CHUNK)/ROUTE_SECTION)));
  const hole=candidates.find(h=>h.z>=base&&h.z<base+SCENE_CHUNK&&uPassageMouth(route,h));
  if(parts.root&&hole){
    // Let the top break the far shoulder silhouette before the near lip
    // hides the base. Keep the entire footprint beyond the playable tread.
    const side=-Math.sign(hole.x),z=hole.z+(hole.length??2.9)+2.4;
    const x=side*Math.max(TRACK_HALF+1.01,uTrailEdge(z,side)+1.08);
    plan.push({key:'root',z,x,w:1.48,h:2.65,l:2.66,yaw:.070*side,bury:.11});
  }
  if(!parts.flowerA)return plan;
  // Avoid a planted row: at most one patch in each irregular 2-cell band.
  // Some open cells stay empty regardless of LOD so silhouettes are seeded.
  const band=Math.floor(chunk/2),r=stream(route.seed^Math.imul(band+722,0x498c29c9));
  if(chunk-band*2!==Math.floor(r()*2)||r()<.21)return plan;
  const z=base+3.4+r()*8.6;
  if(!uPassageRedwood(route,z,2))return plan;
  const side=r()<.82?-1:1,edge=Math.max(6.25,uTrailEdge(z,side)+1.16);
  const x=side*(side<0?edge+r()*1.8:Math.max(edge,uTrailCreek(z)[1]+.94)+r()*1.35);
  r(); // Keep the species draw so the same seeds retain their scale and yaw.
  if(hole&&Math.abs(z-hole.z)<2.1)return plan;
  const scale=.75+r()*.29,age=r()*.98;
  const form=Math.min(2,Math.floor(age*3)),[w,h,l]=[[.79,.30,.68],[.74,.44,.73],[.72,.50,.78]][form];
  plan.push({key:'flowerA',x,z,w:w*scale,h:h*scale,l:l*scale,yaw:(age-.5)*Math.PI*2,bury:.038,form});
  return plan;
}
function uPassageDecor(mesh,index,route,parts=uPassageParts,useBark=uPassageBark){
  if(!parts)return 0;
  let added=0,plantBudget=U_PASSAGE_FLOWER_LIMIT;
  for(const p of uPassagePlan(route,index,parts)){
    const model=uPassageModel(p.key,p.form),count=model.indices.length/3;
    const root=p.key==='root',cap=root?U_PASSAGE_ROOT_LIMIT:plantBudget;
    if(count>cap)continue;
    if(!root)plantBudget-=count;
    const rows=root?new Map():null;
    const base=uPassageBank(p.z,p.x,rows)[1]-p.bury,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
    const angle=p.yaw+Math.atan(slopeX(p.z)),cs=Math.cos(angle),sn=Math.sin(angle);
    const points=model.points.map(([x,y,z],i)=>{
      const dx=x*p.w,dz=z*p.l,along=p.z+dz*c-dx*s,over=p.x+dx*c+dz*s;
      const raised=uPoint(along,over,0);
      // Only pull the feet down. Uphill roots remain buried, while
      // downhill tips meet the exact triangles of the rendered bank.
      raised[1]=root&&y===0?Math.min(base,uPassageBank(along,over,rows)[1]-p.bury):base+y*p.h;
      raised[3]=root&&useBark?z*1.14+x*.48:x+.5;
      raised[4]=root&&useBark?1-y*1.15:1-y;
      if(model.normals){
        const n=model.normals[i],nx=n[0]/p.w,ny=n[1]/p.h,nz=n[2]/p.l,inv=1/(Math.hypot(nx,ny,nz)||1);
        raised[5]=(cs*nx+sn*nz)*inv;raised[6]=ny*inv;raised[7]=(cs*nz-sn*nx)*inv;
        raised.smooth=root?.68:.39;
      }
      return raised;
    });
    const material=root?(useBark?U_PASSAGE_ROOT_MAT:1):3;
    const colors=root&&!useBark?(model.wood??=model.colors.map(([r,g,b])=>[.47*r,.41*g,.34*b])):model.colors;
    for(let i=0;i<model.indices.length;i+=3){
      const a=model.indices[i],b=model.indices[i+1],d=model.indices[i+2];
      mesh.tri(points[a],points[b],points[d],material,colors[a],colors[b],colors[d]);
    }
    added+=count;
  }
  return added;
}

class RedwoodPassageCue{
  constructor(enabled=uPassageSound){this.enabled=enabled;this.reset();}
  reset(){this.route=null;this.last=null;}
  sample(route,contacts,state){
    if(!this.enabled||!route?.passageArt||route.depth!==0||state.hop>0)return null;
    if(route!==this.route){this.route=route;this.last=null;}
    const earshot=clamp(state.speed*.76,12,28);
    // Contacts are ordered and bounded in the active course. Mark until the
    // next genuine mouth, even if muted, so no queue plays at resume.
    for(const hole of contacts){
      const beforeLip=hole.z-(hole.length??2.9)-state.z;
      if(beforeLip>earshot)break;
      if(beforeLip<5||this.last===hole.i||!uPassageMouth(route,hole))continue;
      this.last=hole.i;
      return {id:hole.i,pan:clamp((hole.x-state.x)*.18,-.71,.71),speed:state.speed};
    }
    return null;
  }
}
