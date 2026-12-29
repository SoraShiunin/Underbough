/* Tests the packed Blender output and its real browser-mesh entry point. */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),code=f=>fs.readFileSync(path.join(root,'src',f+'.js'),'utf8');
const env=require('./blood-host.cjs').context({});
const evalModule=(f,inEnv=env)=>vm.runInContext(code(f),inEnv,{filename:f+'.js'});
for(const mod of ['blender-prop-pack','spatial-blender-props','spatial-renderer'])evalModule(mod);
const pack=env.UNDERBOUGH_BLENDER_PROPS;
assert.equal(pack.scale,4096);assert.equal(pack.schema,1);
const budgets={seaFan:[66,122,246],kelp:[64,154,232],cactus:[64,122,208],sandstone:[36,114,198],reefArch:[60,148,252]};
assert.deepEqual(Object.keys(pack.parts),Object.keys(budgets));
const base=[6.7,1.3,-4.4],width=2.19,height=3.12,depth=.68;
const near=(a,b,tol=1e-5)=>assert(Math.abs(a-b)<tol,`${a} vs ${b}`);
for(const [key,lods] of Object.entries(pack.parts)) {
  assert.equal(lods.length,3);
  for(const [lod,{v,f,n}] of lods.entries()){
    assert.equal(n.length,v.length/2);
    assert(n.every(c=>Number.isInteger(c)&&Math.abs(c)<=127));
    for(let i=0;i<n.length;i+=3)near(Math.hypot(n[i],n[i+1],n[i+2]),127,.87);
    // Compare the instance normal against the tangent plane after yaw,
    // anisotropic scaling, and the optional reef-arch slope.
    let smoothCount=0;
    const yaw=.73,grade=key==='reefArch'?.32:0;
    const sink={tri(a,b,c){
      for(const p of [a,b,c]){
        assert(p.smooth>0);
        near(Math.hypot(...p.slice(5,8)),1);
        const index=f[smoothCount++]*3;
        const nx=n[index],ny=n[index+1],nz=n[index+2];
        const tx=ny*width,ty=-nx*height+grade*tx;
        near(p[5]*tx*Math.cos(yaw)+p[6]*ty-p[7]*tx*Math.sin(yaw),0);
        const uz=ny*depth;
        near(p[5]*uz*Math.sin(yaw)-p[6]*nz*height+p[7]*uz*Math.cos(yaw),0);
      }
    }};
    env.ubBlenderProp(sink,key,lod,base,yaw,width,height,depth,undefined,grade);
    assert.equal(smoothCount,f.length);
    assert.equal(f.length/3,budgets[key][lod]);
    assert.equal(env.ubBlenderFaceCount(key,lod),budgets[key][lod]);
    assert(v.length/6>=8);
    const points=[];
    for(let i=0;i<v.length;i+=6){
      const [x,y,z,r,g,b]=v.slice(i,i+6);
      assert([x,y,z,r,g,b].every(Number.isInteger));
      assert(Math.abs(x)<=2080&&y>=-32&&y<=4097&&Math.abs(z)<=2080);
      assert([r,g,b].every(q=>q>=0&&q<=255));
      points.push([x,y,z]);
    }
    for(let i=0;i<f.length;i+=3){
      const [a,b,c]=f.slice(i,i+3);
      assert([a,b,c].every(x=>Number.isInteger(x)&&x>=0&&x<points.length));
      const [A,B,C]=[a,b,c].map(x=>points[x]);
      const U=A.map((x,k)=>B[k]-x),V=A.map((x,k)=>C[k]-x);
      assert(U.some((x,k)=>x*V[(k+1)%3]!==U[(k+1)%3]*V[k]),key+' nondegenerate face');
    }
    for(const yaw of [0,.45,Math.PI/2,Math.PI,4.76]){
      const mesh=new env.UMesh();
      assert.equal(env.ubBlenderProp(mesh,key,lod,base,yaw,width,height,depth),f.length/3);
      assert.equal(mesh.triangles,f.length/3);assert.equal(mesh.vertices.length,mesh.triangles*3*12);
      for(let i=0;i<mesh.vertices.length;i+=12){
        const vx=mesh.vertices;
        near(Math.hypot(...vx.slice(i+3,i+6)),1);
        assert.equal(Math.floor(vx[i+11]),key==='sandstone'?7:key==='reefArch'?28:3);
        assert(Math.abs((vx[i]-base[0])*Math.cos(yaw)-(vx[i+2]-base[2])*Math.sin(yaw))<=width*.509);
        assert(Math.abs((vx[i]-base[0])*Math.sin(yaw)+(vx[i+2]-base[2])*Math.cos(yaw))<=depth*.509);
        assert(vx[i+1]>=base[1]-.023 && vx[i+1]<=base[1]+height+.003);
        assert(vx.slice(i,i+12).every(Number.isFinite));
      }
      if(lod===2){
        near(mesh.min[1],base[1]);near(mesh.max[1],base[1]+height);
        if(yaw===0){near(mesh.max[0]-mesh.min[0],width);near(mesh.max[2]-mesh.min[2],depth);}
      }
    }
  }
}
// A front-to-back ray through the centre must see open water. Test the
// projected triangles, including cap faces that might span the aperture.
for(const {v,f} of pack.parts.reefArch){
  const floor=[];
  for(let i=0;i<v.length;i+=6)if(v[i+1]===0)floor.push(v[i]);
  assert.equal(Math.min(...floor),-2048);assert.equal(Math.max(...floor),2048);
  const hits=(x,y)=>{
    for(let i=0;i<f.length;i+=3){
      const a=6*f[i],b=6*f[i+1],c=6*f[i+2];
      const edge=(u,w)=>(v[w]-v[u])*(y-v[u+1])-(v[w+1]-v[u+1])*(x-v[u]);
      const sides=[edge(a,b),edge(b,c),edge(c,a)];
      if(sides.some(Boolean)&&(Math.min(...sides)>=0||Math.max(...sides)<=0))return true;
    }
    return false;
  };
  for(const x of [-500,0,500])for(const y of [500,1200,1700])assert(!hits(x,y));
  assert(hits(-1390,500)&&hits(1390,500)&&hits(0,3500),'solid piers and crown');
}
for(const [key,material] of [['kelp',27],['seaFan',28]]) {
  const mesh=new env.UMesh();
  assert.equal(env.ubBlenderProp(mesh,key,0,base,0,width,height,depth,material),budgets[key][0]);
  for(let i=0;i<mesh.vertices.length;i+=12){
    assert.equal(Math.floor(mesh.vertices[i+11]),material+32);
    assert(mesh.vertices[i+9]>=-.008&&mesh.vertices[i+9]<=1.008);
    assert(mesh.vertices[i+10]>=-.009&&mesh.vertices[i+10]<=1.001);
  }
  const ordinary=new env.UMesh();
  env.ubBlenderProp(ordinary,'cactus',0,base,0,width,height,depth,material);
  assert.equal(ordinary.vertices[11],3,'Unknown material override can never hit an arbitrary shader');
}
const absent=require('./blood-host.cjs').context({});
evalModule('spatial-blender-props',absent);
assert.equal(absent.ubBlenderProp({tri(){assert.fail('pack absent')}},'cactus',0,base,0,1,1,1),0);
for(const [key,lod,p,yaw,w,h,d] of [
  ['__proto__',2,base,1,1,1,1],['kelp',3,base,1,1,1,1],['cactus',1,base,Infinity,1,1,1],
  ['kelp',0,base,1,0,1,1],['cactus',2,[0,0],0,1,1,1]]){
  assert.equal(env.ubBlenderProp({tri(){assert.fail('bad input') }},key,lod,p,yaw,w,h,d),0);
}
const bundle=process.argv[2];
if(bundle){
  const html=fs.readFileSync(bundle,'utf8');
  assert.equal(html.split(code('spatial-blender-props')).length,2);
  assert.equal(html.split(code('blender-prop-pack')).length,2);
  const a=html.indexOf('globalThis.UNDERBOUGH_BLENDER_PROPS='),b=html.indexOf('function ubBlenderProp'),c=html.indexOf('class UMesh');
  assert(a>0&&a<b&&b<c,'Pack and helper each appear once, before the game');
}
console.log('Blender pack: 15 models, 75 real UMesh placements, aperture, normals, material/bounds, static fallback and optional bundle validated.',budgets);
