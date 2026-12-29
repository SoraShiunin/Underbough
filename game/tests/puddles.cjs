const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=process.argv[2]||path.join(__dirname,'../src'),ctx=require('./blood-host.cjs').context({check:assert});
for(const f of ['route','weather','spatial-trail','spatial-renderer','spatial-water','hollow-shaft','spatial-course'])vm.runInContext(fs.readFileSync(path.join(src,f+'.js'),'utf8'),ctx);
vm.runInContext(`
const rainV23=(seconds,rootSeed)=>{
  const t=Math.max(0,seconds);
  const c=Math.floor(t/222),p=t-c*222;
  const r=stream(rootSeed^Math.imul(c+1,0x3784cab1)^0x4abc719b);
  const start=156+20*r(),end=start+37+5*r();
  return p<=start||p>=end?0:(.70+.12*r())*smooth(start,start+4,p)*(1-smooth(end-5,end,p));
};
for(let seed=1;seed<70;seed++){
  const first=rainSpell(seed,0),at=t=>trailAtmosphere(t,230,seed),peak=at(first.end-9),after=at(first.end+12);
  check.equal(at(first.start-1).ground,0);check.equal(at(first.start+.01).pools,0);
  check(peak.pools>.66&&peak.ground>.6);check.equal(after.rain,0);
  check(after.pools>.65&&after.ground>.6);check.equal(at(first.end+70.1).pools,0);
  const during=[at(first.start+11),at(first.start+19),at(first.end+23)];
  check(during[0].pools<during[1].pools&&during[2].pools<after.pools);
  for(let f=0;f<=2400;f+=3)check.equal(trailRain(f,seed),rainV23(f,seed),'v23 rain clock unchanged');
  for(const t of [170,190,235,613])for(const context of [trailAtmosphere(t,30,seed,true),trailAtmosphere(t,30,seed,false,true)]) {
    check.equal(context.pools,0);check.equal(context.ground,0);check.equal(context.rain,0);
  }
  for(const t of [221,442,664]){
    const a=at(t-.001),b=at(t+.001);
    check(Math.abs(a.ground-b.ground)<.001&&Math.abs(a.pools-b.pools)<.001,'cycle boundary must not dry the wood instantly');
  }
}
function exactTread(z,x){
  const zz=Math.floor(z/2)*2,h=uTrailHole(Math.floor(zz/16));
  if(h)return [];
  const m=new UMesh();uTrailTop(m,zz,zz+2,null);
  return m.vertices;
}
const expose=(route,index)=>{refreshContacts(route,index*16);return withRoute(route,()=>uBasinLayout(route,index));};
let count=0,middle=0,totalMeshes=0,vertices=0,maxTris=0,checked=new Set();
for(let seed=1;seed<=36;seed++)for(const depth of [0,2]){
  const route=makeRoute(seed*93201,depth),all=[];
  for(let index=0;index<111;index++)for(const item of expose(route,index)){
    if(item.wear)continue;
    all.push(item);count++;if(Math.abs(item.x)<1.9)middle++;
    check(item.z>index*16+2&&item.z<index*16+14);
    for(const o of route.contacts)if(o.kind==='hole')check(Math.abs(o.z-item.z)>item.len+o.length+2.49);
    check.deepEqual(item,expose(route,index)[0],'seed is stable under route look-ahead');
    check(uBasinContact(item,1,item.z-7,item.x,item.z+7,item.x),'14 m swept pass must hit center');
    check.equal(uBasinContact(item,1,item.z-7,item.x+item.r*1.35,item.z+7,item.x+item.r*1.35),null);
    check.equal(uBasinContact(item,0,item.z-7,item.x,item.z+7,item.x),null);
    if(checked.size<65){
      const m=withRoute(route,()=>uBasinMesh(item));check(m.triangles>0&&m.triangles<55);
      check(m.vertices.every(Number.isFinite));check(m.transmission);maxTris=Math.max(maxTris,m.triangles);totalMeshes++;
      for(let i=0;i<m.vertices.length;i+=12){
        const [x,y,z,,,normalZ,,,,u,v,material]=m.vertices.slice(i,i+12);
        check(Math.abs(u)<=1.12001&&Math.abs(v)<=1.12001);
        check.equal(material,44);
        const station=item.z+v*item.len,road=withRoute(route,()=>exactTread(station+(v<0?1e-8:-1e-8),item.x+u*item.r));
        let on=false;
        for(let j=0;j<road.length;j+=36){
          if((Math.floor(road[j+11])&31)!==2)continue;
          const [a,b,c]=[0,12,24].map(k=>road.slice(j+k,j+k+3));
          const B=[b[0]-a[0],b[2]-a[2]],C=[c[0]-a[0],c[2]-a[2]],D=[x-a[0],z-a[2]],det=B[0]*C[1]-B[1]*C[0];
          if(Math.abs(det)<1e-7)continue;
          const U=(D[0]*C[1]-D[1]*C[0])/det,V=(B[0]*D[1]-B[1]*D[0])/det;
          if(U<-1e-6||V<-1e-6||U+V>1.000001)continue;
          const base=a[1]+(b[1]-a[1])*U+(c[1]-a[1])*V;
          if(Math.abs(y-base-.012)<1e-7){on=true;break;}
        }
        check(on,'overlay lies 12 mm above an actual visible terrain triangle');
        vertices++;
      }
      checked.add(seed+':'+depth+':'+index);
    }
  }
  for(let j=1;j<all.length;j++)check(all[j].z-all[j-1].z>all[j].len+all[j-1].len,'pools never overlap');
}
check(count>600&&middle/count<.24,'sparse pools, predominantly on shoulders');
const c=Object.create(SpatialCourse.prototype),disposals=[],draw=[],solid=new Map();
c.effects={};c.bits=[];c.freeBits=[];c.sprays=0;c.lastWetHit=null;
c.device={mode:'software',upload(m){return {count:m.vertices.length/12};},draw(h,o){draw.push([h,o]);},dispose(h){disposals.push(h);}};
const route=setRoute(makeRoute(70311));c.layer=c.newLayer(route);
let found=null,slot=0;
for(let j=0;j<140&&!found;j++){
 const list=expose(route,j);if(list.some(v=>!v.wear)){slot=j;found=list[0];}
}
check(found&&slot>=0);refreshContacts(route,found.z);c.layer.cells.set(slot,{count:3});
const at={pools:.95,ground:.74,reduced:false};
c.drawBasins(c.layer,found.z-6,at);
const [handle]=draw.at(-1),first={...draw.at(-1)[1]};c.drawBasins(c.layer,found.z-4,at);
check.equal(draw.at(-1)[0],handle,'camera movement reuses the anchored puddle handle');
check.deepEqual(draw.at(-1)[1].offset,first.offset);
const amount=c.waterContact(found.z-5,found.x,{z:found.z+1,x:found.x,speed:37},at);
check(amount>.2);check.equal(c.sprays,1);check(c.bits.length>0&&c.bits.length<=12);
const old=c.bits.slice();c.drawBits(0);check(c.bits.every((v,i)=>v===old[i]&&v.age===0),'paused draw freezes particles');
check.equal(c.waterContact(found.z-1,found.x,{z:found.z+1,x:found.x,speed:37},at),0,'same crossing cannot retrigger');
c.drawBits(2);check.equal(c.bits.length,0);check.equal(c.freeBits.length,old.length);
c.lastWetHit=null;c.reducedMotion=true;c.waterContact(found.z-1,found.x,{z:found.z+1,x:found.x,speed:37},at);
check.equal(c.bits.length,0,'reduced motion keeps water without spray');
c.invalidateChunk(c.layer,slot);check(disposals.includes(handle));check.equal(c.layer.basinMeshes.size,0);
report={count,middle,totalMeshes,vertices,maxTris};
`,ctx);
console.log('Puddles: v23 rain exact and retention continuous, route-anchored surfaces, cap and reuse, swept spray, pause, reduced motion and eviction:',ctx.report);
