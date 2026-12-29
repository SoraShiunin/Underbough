/* Generated reef and desert props, from Blood normals through UMesh. */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),code=f=>fs.readFileSync(path.join(root,'src',f+'.js'),'utf8').replace(/\r\n/g,'\n');
const env=require('./blood-host.cjs').context({});
const evalModule=(f,inEnv=env)=>vm.runInContext(code(f),inEnv,{filename:f+'.js'});
// Definitions are inert until a part is requested, even before the sculpt host loads.
for(const mod of ['sculpt-props','spatial-sculpt-props','sculpt','spatial-renderer'])evalModule(mod);
const pack=env.UNDERBOUGH_SCULPT_PROPS;
const budgets={seaFan:[66,122,246],kelp:[64,154,232],cactus:[64,122,208],sandstone:[36,114,198],reefArch:[60,148,252]};
assert.deepEqual(Object.keys(pack.parts),Object.keys(budgets));
const base=[6.7,1.3,-4.4],width=2.19,height=3.12,depth=.68;
const near=(a,b,tol=1e-5)=>assert(Math.abs(a-b)<tol,`${a} vs ${b}`);
for(const [key,lods] of Object.entries(pack.parts)) {
  assert.equal(lods.length,3);
  for(const [lod,part] of lods.entries()){
    const {v,f,n,colors}=part;
    assert.equal(part,lods[lod],'tier geometry is cached');
    assert.equal(n.length,v.length);
    assert.equal(colors.length,v.length);
    for(const normal of n)near(Math.hypot(...normal),1);
    // Compare the instance normal against the tangent plane after yaw,
    // anisotropic scaling, and the optional reef-arch slope.
    let smoothCount=0;
    const yaw=.73,grade=key==='reefArch'?.32:0;
    const sink={tri(a,b,c){
      for(const p of [a,b,c]){
        assert(p.smooth>0);
        near(Math.hypot(...p.slice(5,8)),1);
        const [nx,ny,nz]=n[f[smoothCount++]];
        const tx=ny*width,ty=-nx*height+grade*tx;
        near(p[5]*tx*Math.cos(yaw)+p[6]*ty-p[7]*tx*Math.sin(yaw),0);
        const uz=ny*depth;
        near(p[5]*uz*Math.sin(yaw)-p[6]*nz*height+p[7]*uz*Math.cos(yaw),0);
      }
    }};
    env.ubSculptProp(sink,key,lod,base,yaw,width,height,depth,undefined,grade);
    assert.equal(smoothCount,f.length);
    assert.equal(f.length/3,budgets[key][lod]);
    assert.equal(env.ubSculptFaceCount(key,lod),budgets[key][lod]);
    assert(v.length>=8);
    for(let i=0;i<v.length;i++){
      const [x,y,z]=v[i];
      assert(Math.abs(x)<=.508&&y>=-.008&&y<=1.001&&Math.abs(z)<=.508);
      assert(colors[i].every(q=>q>=0&&q<=1));
    }
    for(let i=0;i<f.length;i+=3){
      const [a,b,c]=f.slice(i,i+3);
      assert([a,b,c].every(x=>Number.isInteger(x)&&x>=0&&x<v.length));
      const [A,B,C]=[v[a],v[b],v[c]];
      const U=A.map((x,k)=>B[k]-x),V=A.map((x,k)=>C[k]-x);
      assert(U.some((x,k)=>x*V[(k+1)%3]!==U[(k+1)%3]*V[k]),key+' nondegenerate face');
    }
    for(const yaw of [0,.45,Math.PI/2,Math.PI,4.76]){
      const mesh=new env.UMesh();
      assert.equal(env.ubSculptProp(mesh,key,lod,base,yaw,width,height,depth),f.length/3);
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
  const floor=v.filter(p=>p[1]===0).map(p=>p[0]);
  assert.equal(Math.min(...floor),-.5);assert.equal(Math.max(...floor),.5);
  const hits=(x,y)=>{
    for(let i=0;i<f.length;i+=3){
      const a=v[f[i]],b=v[f[i+1]],c=v[f[i+2]];
      const edge=(u,w)=>(w[0]-u[0])*(y-u[1])-(w[1]-u[1])*(x-u[0]);
      const sides=[edge(a,b),edge(b,c),edge(c,a)];
      if(sides.some(Boolean)&&(Math.min(...sides)>=0||Math.max(...sides)<=0))return true;
    }
    return false;
  };
  for(const x of [-.122,0,.122])for(const y of [.122,.293,.415])assert(!hits(x,y));
  assert(hits(-.34,.122)&&hits(.34,.122)&&hits(0,.855),'solid piers and crown');
}
for(const [key,material] of [['kelp',27],['seaFan',28]]) {
  const mesh=new env.UMesh();
  assert.equal(env.ubSculptProp(mesh,key,0,base,0,width,height,depth,material),budgets[key][0]);
  for(let i=0;i<mesh.vertices.length;i+=12){
    assert.equal(Math.floor(mesh.vertices[i+11]),material+32);
    assert(mesh.vertices[i+9]>=-.008&&mesh.vertices[i+9]<=1.008);
    assert(mesh.vertices[i+10]>=-.009&&mesh.vertices[i+10]<=1.001);
  }
  const ordinary=new env.UMesh();
  env.ubSculptProp(ordinary,'cactus',0,base,0,width,height,depth,material);
  assert.equal(ordinary.vertices[11],3,'Unknown material override can never hit an arbitrary shader');
}
const absent=require('./blood-host.cjs').context({});
evalModule('spatial-sculpt-props',absent);
assert.equal(absent.ubSculptProp({tri(){assert.fail('recipe absent')}},'cactus',0,base,0,1,1,1),0);
for(const [key,lod,p,yaw,w,h,d] of [
  ['__proto__',2,base,1,1,1,1],['kelp',3,base,1,1,1,1],['cactus',1,base,Infinity,1,1,1],
  ['kelp',0,base,1,0,1,1],['cactus',2,[0,0],0,1,1,1]]){
  assert.equal(env.ubSculptProp({tri(){assert.fail('bad input') }},key,lod,p,yaw,w,h,d),0);
}
const bundle=process.argv[2];
if(bundle){
  const html=fs.readFileSync(bundle,'utf8').replace(/\r\n/g,'\n');
  assert.equal(html.split(code('spatial-sculpt-props')).length,2);
  assert.equal(html.split(code('sculpt-props')).length,2);
  const a=html.indexOf('globalThis.UNDERBOUGH_SCULPT_PROPS='),b=html.indexOf('function ubSculptProp'),c=html.indexOf('class UMesh');
  assert(a>0&&a<b&&b<c,'Recipes and placement helper each appear once, before the game');
}
console.log('Verified 15 generated models, 75 UMesh placements, aperture, normals, material, bounds and fallback.',budgets);
