// Seeded footprints are shared by rendering and contact effects, never WASM.
const WATER_CPU_POOLS=4,WATER_GL_POOLS=7, WATER_MIN=.105;
function uBasinLayout(route,index){
  if(index<0||uTrailHole(index))return [];
  const start=index*SCENE_CHUNK,end=start+SCENE_CHUNK;
  const legacy=route.contacts.filter(o=>o.kind==='puddle'&&o.z>=start&&o.z<end).map(o=>({
    z:o.z,x:o.x,r:o.r*.89,len:1.75,phase:(o.i%13)*.52,id:'p'+o.i,wear:1,hold:.10
  }));
  const r=stream(route.seed^Math.imul(index+1,0x36f8db15)^0x639462bd);
  if(r()>.46||legacy.length||(route.depth&&index<3))return legacy;
  const middle=r()<.17,side=r()<.5?-1:1;
  let best=null,quality=-10;
  for(let i=0;i<4;i++){
    const z=start+3+10*r(),pose=middle?(r()-.5)*2.1:side*(3.25+r()*.51);
    const len=middle?1.18+r()*.47:.91+r()*.60,radius=middle?.63+r()*.31:.46+r()*.32;
    const pass=middle?.25:.30,grade=(altitude(z-1.6)-altitude(z+1.6))/3.2;
    const terrace=uTrailWear(z,pose);
    if(z>route.limit-14||grade>pass||
       Math.abs(pose)+radius*1.12>Math.min(uTrailEdge(z-len,side),uTrailEdge(z+len,side))-.12||
       route.contacts.some(o=>Math.abs(o.z-z)<len+(o.kind==='hole'?(o.length??3.4)+2.5:o.kind==='branch'?3:2.1)&&
         (o.kind==='hole'||Math.abs(o.x-pose)<radius+o.r+.54)))continue;
    const score=(pass-grade)*2.6-.42*terrace+!middle*.1;
    if(score>quality){
      quality=score;best={z,x:pose,r:radius,len,phase:r()*6.283,id:'b'+index,wear:0,hold:.12+r()*.16};
    }
  }
  return best?[best]:legacy;
}
function uBasinLevel(pool,water){return UBlood.e.ub_pool_level(pool.hold,water);}
function uBasinRadius(level){return .27+.56*Math.sqrt(Math.max(0,level));}
function uBasinDistance(u,v,phase){
  return Math.hypot(u,v)+.066*Math.sin(u*9.6+phase)*Math.cos(v*6.8-phase)+.033*Math.sin((u+v)*10.8-phase);
}
function uBasinContact(pool,level,z0,x0,z1,x1){
  const t=UBlood.e.ub_pool(pool.z,pool.x,pool.len,pool.r,pool.phase,level,z0,x0,z1,x1);
  return t<0?null:{z:z0+(z1-z0)*t,x:x0+(x1-x0)*t};
}
// Clip the overlay to the same planar tread triangles; vertices stand 12 mm
// above their actual triangle, not above an analytic approximation or quad.
function uBasinMesh(pool){
  const mesh=new UMesh();
  const point=(z,x)=>[(x-pool.x)/pool.r,(z-pool.z)/pool.len,...uTrailVertex(z,x,uTreadHeight(z,x))];
  const faces=(a,b,c)=>{
    let poly=[a,b,c];
    for(const [axis,sign] of [[0,1],[0,-1],[1,1],[1,-1]]){
      const out=[];
      for(let j=0;j<poly.length;j++){
        const a=poly[j],b=poly[(j+1)%poly.length],k=sign*a[axis]-1.12,m=sign*b[axis]-1.12;
        if(k<=0)out.push(a);
        if((k<=0)!==(m<=0)){const t=k/(k-m);out.push(a.map((x,i)=>x+t*(b[i]-x)));}
      }
      poly=out;if(poly.length<3)return;
    }
    const p=poly.map(v=>[v[2],v[3]+.012,v[4],v[0],v[1],v[7],v[8],v[9]]);
    for(let j=2;j<p.length;j++)mesh.tri(p[0],p[j-1],p[j],12,[1,1,1]);
  };
  const max=pool.z+pool.len*1.12;
  for(let z=Math.floor((pool.z-pool.len*1.12)/2)*2;z<max;z+=2)for(const side of [-1,1]){
    if(uTrailHole(Math.floor(z/SCENE_CHUNK)))continue;
    const edge0=side*uTrailEdge(z,side),edge1=side*uTrailEdge(z+2,side);
    let p0=point(z,0),p1=point(z+2,0);
    for(const frac of [.25,.5,.75,1]){
      const q0=point(z,edge0*frac),q1=point(z+2,edge1*frac);
      if(side>0){faces(p0,p1,q1);faces(p0,q1,q0);}
      else{faces(q0,q1,p1);faces(q0,p1,p0);}
      p0=q0;p1=q1;
    }
  }
  return mesh;
}
