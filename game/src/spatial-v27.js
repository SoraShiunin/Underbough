// One contributor per ecology. Append whole authored objects only while the
// existing streaming cell still has capacity; never slice a mesh silhouette.
const u27Ecologies=new Map();
const u27Limits=Object.freeze({near:5499,far:519,valley:1799});
function u27Register(id,parts){
  if(!Number.isInteger(id)||id<0||id>=BIOMES.length||u27Ecologies.has(id)||
      !Object.keys(parts).some(k=>typeof parts[k]==='function'&&k in u27Limits)){
    throw Error('Invalid or duplicate ecology artwork: '+id);
  }
  u27Ecologies.set(id,Object.freeze({...parts}));
}
function u27Combine(target,addition){
  const vertices=addition.vertices;if(!vertices.length)return;
  if(target.appendVertices)target.appendVertices(vertices);
  else for(let i=0;i<vertices.length;i++)target.vertices.push(vertices[i]);
  for(let i=0;i<3;i++){target.min[i]=Math.min(target.min[i],addition.min[i]);target.max[i]=Math.max(target.max[i],addition.max[i]);}
  target.triangles+=addition.triangles;
  target.transmission=target.transmission||addition.transmission;
}
// Artists are synchronous. u27Combine copies every live vertex, so only the
// scratch meshes can be reused. A nested artist gets its own empty mesh.
function u27Scratch(capacity){
  let idle=null;
  return {
    take(){const mesh=idle;idle=null;return mesh||new UMesh();},
    release(mesh){
      if(!(mesh.values instanceof Float64Array)||mesh.values.length>capacity*36)return;
      if(idle&&idle.values.length>=mesh.values.length)return;
      mesh.triangles=0;mesh.transmission=false;
      mesh.min.fill(Infinity);mesh.max.fill(-Infinity);
      idle=mesh;
    }
  };
}
const u27Stage=u27Scratch(8192),u27Piece=u27Scratch(4096),u27Shade=u27Scratch(128);
function u27Finite(vertices){
  for(let i=0;i<vertices.length;i++)if(!Number.isFinite(vertices[i]))return false;
  return true;
}
function u27Render(phase,mesh,index,seed,id,shade,crowns){
  const art=u27Ecologies.get(id)?.[phase],limit=u27Limits[phase];
  if(!art||(!activeRoute.biome&&!activeRoute.trailheadArt))return 0;
  // Old Redwood already needs its own higher ceiling. Grant its artist a
  // tightly bounded *delta*, keeping fixed legacy races wholly untouched.
  const room=id===0&&phase==='near'?260:limit-mesh.triangles;
  if(room<=0)return 0;
  const fresh=u27Stage.take(),marks=crowns?[]:null;
  let soft=null;
  try{
    if(shade)soft=u27Shade.take();
    fresh.software=mesh.software;
    fresh.garden=mesh.garden;
    art(fresh,index,seed,soft,marks,room);
    if(phase==='near')u27GroundGrowth(fresh,index,seed,id,room);
    if(fresh.triangles>room||!fresh.triangles||!u27Finite(fresh.vertices))return 0;
    u27Combine(mesh,fresh);
    if(soft&&soft.triangles<=96&&u27Finite(soft.vertices))u27Combine(shade,soft);
    if(marks){
      const append=(dest,source,cap)=>{for(const t of source?.slice(0,cap)||[])if(Array.isArray(t)&&t.flat().every(Number.isFinite))dest.push(t);};
      append(crowns,marks,32);
      if(marks.wood)append(crowns.wood??=[],marks.wood,8);
    }
    return fresh.triangles;
  }finally{
    u27Stage.release(fresh);
    if(soft)u27Shade.release(soft);
  }
}

// Add only complete objects, in order of what is visible closest to the rider.
function u27Object(mesh,room,paint){
  if(mesh.triangles>=room)return false;
  const item=u27Piece.take();
  try{
    paint(item);
    if(mesh.triangles+item.triangles>room)return false;
    u27Combine(mesh,item);return true;
  }finally{u27Piece.release(item);}
}

// Small ground-layer colonies follow wet creases and sheltered faces. Only
// representative silhouettes are modeled. Habitat is continuous in metres,
// and at an ecology seam individual patches take the old or the new recipe.
const u27GroundGrowth=(()=>{
  const bank=uNaturalBank(),TAU=2*Math.PI;
  const color={
    0:[[.205,.291,.120],[.366,.425,.196],[.464,.508,.248]],
    1:[[.194,.270,.103],[.305,.419,.146],[.435,.495,.224]],
    2:[[.311,.367,.158],[.528,.539,.282],[.695,.648,.352]],
    3:[[.271,.317,.193],[.418,.450,.314],[.683,.708,.535]],
    4:[[.318,.334,.146],[.525,.413,.225],[.645,.507,.233]],
    5:[[.167,.250,.119],[.402,.461,.194],[.426,.301,.145]],
    6:[[.399,.352,.207],[.554,.466,.267],[.735,.601,.335]],
    7:[[.229,.321,.222],[.360,.443,.335],[.660,.709,.675]],
    8:[[.219,.325,.135],[.415,.489,.177],[.588,.595,.292]],
    9:[[.252,.323,.187],[.424,.456,.279],[.558,.327,.440]],
    10:[[.227,.293,.154],[.432,.421,.261],[.664,.632,.581]]
  };
  const strength=[.79,1,.92,.44,.74,.98,.30,.40,.84,.81,.82];
  const add=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
  const tint=(c,t)=>c.map(x=>x*t);
  function blade(m,p,a,h,run,w,col,stiff=false){
    const dx=Math.cos(a),dz=Math.sin(a),s=[-dz*w,0,dx*w];
    const mid=add(p,dx*run*.34,h*.64,dz*run*.34),tip=add(p,dx*run,h*(stiff?1:.92),dz*run);
    const l=add(mid,s[0]*.78,0,s[2]*.78),q=add(mid,-s[0]*.90,-h*.042,-s[2]*.90);
    const l0=add(p,s[0]*.22,0,s[2]*.22),q0=add(p,-s[0]*.25,0,-s[2]*.25);
    m.tri(l0,l,q0,3,col[0],col[1],tint(col[0],.83));
    m.tri(l,q,q0,3,col[1],tint(col[1],.71),col[0]);
    m.tri(l,tip,q,3,col[1],stiff?col[2]:tint(col[1],1.14),tint(col[1],.81));
    return tip;
  }
  function seedhead(m,tip,a,h,w,col){
    const x=Math.cos(a),z=Math.sin(a),e=add(tip,x*h*.4,h,z*h*.4);
    for(let i=0;i<3;i++){
      const t=(i+1)/4,c=add(tip,x*h*t*.4,h*t,z*h*t*.4),l=add(c,-z*w*(1-t),-.015,x*w*(1-t)),r=add(c,z*w*(1-t),-.015,-x*w*(1-t));
      m.tri(tip,e,l,3,col[0],col[2],col[1]).tri(tip,r,e,3,col[0],col[1],col[2]);
    }
  }
  function frond(m,p,a,h,col,fern,r){
    const x=Math.cos(a),z=Math.sin(a),n=fern?6:5,l=h*(fern?1.21:.93);
    const point=t=>add(p,l*x*t,h*(1.95*t-1.07*t*t),l*z*t);
    for(let k=0;k<n;k++){
      const t=(k+.88)/n,q=point(t),s=point(k/n),w=h*.014*(1-.59*t),V=h*(.12+.27*Math.sin(t*Math.PI))*(1-.76*t);
      m.tri(add(s,-z*w,0,x*w),q,add(s,z*w,0,-x*w),3,col[0],col[2],col[0]);
      for(const side of [-1,1]){
        const v=V*(.87+.27*r()),u=add(q,(.59*x-z*side)*v,-.07*v,(.59*z+x*side)*v);
        const mid=add(q,(x*.52-z*side*.41)*v,.08*v,(z*.52+x*side*.41)*v);
        m.tri(s,mid,u,3,col[0],col[1],tint(col[1],.92)).tri(s,u,q,3,col[0],tint(col[1],.91),col[1]);
      }
    }
  }
  function cap(m,p,h,a,col){
    const dx=Math.cos(a),dz=Math.sin(a),top=add(p,dx*h*.12,h,dz*h*.12),base=add(p,0,-.055,0),radius=h*.50;
    const ring=(y,w)=>Array.from({length:7},(_,i)=>{
      const theta=a+i*TAU/7,l=w*(.94+.14*Math.sin(i*2.35+a));
      return add(top,l*Math.cos(theta),y+h*.064*Math.sin(theta*2+a),l*Math.sin(theta));
    });
    const rim=ring(-h*.065,radius),middle=ring(h*.081,radius*.61),peak=add(top,-dx*.067*h,h*.142,-dz*.061*h);
    m.tri(add(base,-dz*h*.08,0,dx*h*.08),top,add(base,dz*h*.08,0,-dx*h*.08),0,col[0],col[2],col[1]);
    m.tri(add(base,dx*h*.08,0,dz*h*.08),top,add(base,-dx*h*.08,0,-dz*h*.08),0,col[0],col[2],col[1]);
    for(let i=0;i<7;i++){
      const j=(i+1)%7,edge=tint(col[2],.70+.18*Math.sin(i*1.59+a)**2),topColor=tint(col[2],.95+.13*Math.cos(i*.55+a));
      m.tri(rim[i],middle[i],middle[j],0,edge,topColor,topColor)
        .tri(rim[i],middle[j],rim[j],0,edge,topColor,edge)
        .tri(middle[i],peak,middle[j],0,topColor,col[2],topColor);
      if(i%2===0)m.tri(rim[j],top,rim[i],0,edge,col[1],edge);
    }
  }
  function blossom(m,tip,a,h,col,type){
    const n=type===9?4:5,w=h*(type===9?.085:.103),inside=tint(col[1],1.16);
    for(let j=0;j<n;j++){
      const a2=a+j*TAU/n+type*.37,dx=Math.cos(a2),dz=Math.sin(a2),base=add(tip,0,-w*.46,0);
      const seam=add(tip,dx*w*.72,w*.30,dz*w*.72),edge=add(tip,dx*w-dz*w*.48,w*.52,dz*w+dx*w*.48);
      m.tri(base,seam,edge,3,col[1],col[2],inside);
      m.tri(base,add(tip,dx*w+dz*w*.49,w*.36,dz*w-dx*w*.49),seam,3,col[1],col[2],inside);
    }
  }
  function colony(m,z,x,id,r,size,wind){
    const col=color[id],p=bank(z,x,-.044),heading=r()*TAU;
    if(id===10){
      for(let j=0;j<3;j++){
        const a=heading+j*2.39,d=j?size*.52:0;
        cap(m,bank(z+Math.sin(a)*d,x+Math.cos(a)*d,-.028),size*(j===0?.81:.37+.19*r()),a,col);
      }
    }else if(id===0||id===1||id===4){
      const n=id===1?4:3;
      for(let j=0;j<n;j++)frond(m,p,heading+j*2.26+(r()-.5)*.51,size*(.57+.56*r()),col,id!==4,r);
    }else{
      const n=id===2?9:id===5||id===8?7:id===7?4:6;
      for(let j=0;j<n;j++){
        const a=heading+j*2.399+(r()-.5)*.44;
        const radius=size*(.10+r()*.34),xx=x+radius*Math.cos(a),zz=z+radius*Math.sin(a);
        const base=bank(zz,xx,-.042),h=size*(.47+.53*r()),turn=a*(1-wind)+wind*(heading+.56);
        const run=h*(id===5?.26:id===7?.64:.43+.32*r()),width=h*(id===8?.071:id===2?.030:id===5?.047:.042);
        const tip=blade(m,base,turn,h,run,width,col,id===5&&j%3===0);
        if((id===2||id===3||id===5||id===6)&&j%3===0)seedhead(m,tip,a,h*(id===5?.29:.19),h*.057,col);
        if(id===9&&j%2===0)blossom(m,tip,a,h,col,id);
        if(id===8&&j%2===0)blade(m,add(base,0,h*.53,0),a+1.23,h*.29,h*.52,h*.112,col);
      }
    }
  }
  return function(m,index,seed,id,room){
    // No additional scatter on legacy timing routes or the first 48 m of
    // freshly landed branch catch ramps (the course already gates this pass).
    if(!(id in color))return;
    const remaining=Math.min(room-m.triangles,id===0?102:192);
    if(remaining<32)return;
    const from=index*SCENE_CHUNK, growthLimit=m.triangles+remaining;
    const hollow=uTrailHole(index),mark=stream(seed^Math.imul(index+153,0x195d2f3d));
    const prefer=mark()<.57?-1:1;
    for(let group=0;group<4;group++){
      const r=stream(seed^Math.imul(index+797,0x65e6c6df)^Math.imul(group+17,0x768ac63f));
      const z=from+1.4+(group+r()*.83)*(SCENE_CHUNK-2.6)/4,side=group%2===0?prefer:-prefer;
      const field=activeRoute.biome?biomeField(activeRoute,z):null;
      // This seed does not contain the biome ID. Moving through the 72 m mix
      // changes which species occupy the same footholds, not their positions.
      const which=r(),bio=field?(which<field[2]?field[1]:field[0]):id;
      if(!(bio in color)||hollow&&Math.abs(z-hollow.z)<(hollow.length??2.9)+1.85)continue;
      const pocket=uTrailHabitat(z,side),audience=.36+strength[bio]*.41+pocket*.21;
      if(r()>audience)continue;
      const [inner,outer]=uTrailCreek(z),near=Math.max(6.06,uTrailEdge(z,side)+1.53);
      let x=side<0?-near-.16-r()*1.28:Math.max(near,outer+.25+r()*.77);
      if(side>0&&inner>near+.82&&r()<.72)x=near+.18+Math.max(0,inner-near-.47)*r();
      if(bio===5&&side>0&&inner>near+.67)x=inner-.28-r()*.27;
      const size=(bio===1?.76:bio===5?.70:bio===8?.61:bio===6?.42:bio===7?.31:.58)+r()*(bio===1?.51:.53);
      const wind=bio===2||bio===6||bio===9?.57:.19;
      u27Object(m,growthLimit,part=>colony(part,z,x,bio,r,size,wind));
    }
  };
})();
