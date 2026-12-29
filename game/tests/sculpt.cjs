'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ctx=require('./blood-host.cjs').context({});
for(const name of ['sculpt','sculpt-trees','sculpt-strata']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'),ctx,{filename:name+'.js'});
}
const sculpt=vm.runInContext('UBSculpt',ctx),names=[...sculpt.names()];
for(const key of ['heartArch','swordFern','matriarch','aspen','maple','willow','mangrove','datePalm','fir','bamboo',
                  'ice','chalk','window','mesa','basalt','serac','slate','salt','jellycap','antler','tables']){
  assert(names.includes(key),'Missing habitat recipe '+key);
}
const budgets=[450,1600,3200],peaks=[0,0,0];
const finite=(v,n)=>v.length===n&&v.every(Number.isFinite);
for(const key of names){
  const snapshots=[];
  let previous=0;
  for(let lod=0;lod<budgets.length;lod++){
    const shape=sculpt.create(key,lod),{v,c,m,uv,f,normals,tips}=shape;
    const id=key+' LOD '+lod,n=v.length,triangles=f.length/3;
    assert(n>0&&n<65536&&Number.isInteger(triangles)&&triangles>0&&
      triangles>=previous&&triangles<=budgets[lod],id+' triangle budget or LOD ordering');
    previous=triangles;peaks[lod]=Math.max(peaks[lod],triangles);
    assert([c,m,uv,normals].every(a=>a.length===n),id+' mismatched vertex streams');
    assert(v.every(p=>finite(p,3))&&uv.every(t=>finite(t,2))&&m.every(Number.isFinite),id+' invalid vertex');
    assert(c.every(rgb=>finite(rgb,3)&&rgb.every(x=>x>=0&&x<=1)),id+' invalid colour');
    assert(normals.every(a=>finite(a,3)&&Math.abs(Math.hypot(...a)-1)<1e-5),id+' invalid normal');
    assert(f.every(i=>Number.isInteger(i)&&i>=0&&i<n),id+' invalid triangle index');
    for(let i=0;i<f.length;i+=3){
      assert(f[i]!==f[i+1]&&f[i+1]!==f[i+2]&&f[i]!==f[i+2],id+' repeated triangle corner');
    }
    for(const [x,y,z,size,kind,angle] of tips){
      assert([x,y,z,size,angle].every(Number.isFinite)&&size>0&&typeof kind==='string'&&kind,id+' invalid socket');
    }
    snapshots.push(JSON.stringify(shape));
  }
  // Regenerate in reverse to catch stale scratch data after a larger mesh.
  for(let lod=budgets.length-1;lod>=0;lod--){
    assert(JSON.stringify(sculpt.create(key,lod))===snapshots[lod],key+' LOD '+lod+' changed on regeneration');
  }
}
console.log(names.length+' deterministic Blood habitat models. Peak far, mid and near triangles',peaks);
