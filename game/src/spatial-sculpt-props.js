// Ground anchor, full extents, yaw in radians. All tiers use the bounds
// of the near model. Only the reef arch shears along its local X axis.
(() => {
  const materials={seaFan:3,kelp:3,cactus:3,sandstone:7,reefArch:28};
  const limits=[80,155,256];

  function model(key,lod){
    if(!Object.hasOwn(materials,key)||!Number.isInteger(lod)||lod<0||lod>2)return null;
    const part=globalThis.UNDERBOUGH_SCULPT_PROPS?.parts[key]?.[lod];
    return part&&part.f.length<=limits[lod]*3?part:null;
  }

  function ubSculptFaceCount(key,lod){
    const part=model(key,lod);
    return part?part.f.length/3:0;
  }

  function ubSculptProp(mesh,key,lod,point,yaw,width,height,depth,materialOverride,grade=0){
    if(typeof mesh?.tri!=='function'||!point||![point[0],point[1],point[2],yaw,width,height,depth,grade].every(Number.isFinite)
      ||width<=0||height<=0||depth<=0)return 0;
    const part=model(key,lod);
    if(!part)return 0;
    const {v,f,n,colors}=part,c=Math.cos(yaw),s=Math.sin(yaw),slope=key==='reefArch'?grade:0;
    const reef=(materialOverride===27&&key==='kelp')||(materialOverride===28&&key==='seaFan');
    const material=reef?materialOverride:materials[key],smooth=key==='sandstone'?.56:key==='reefArch'?.76:.92;
    const points=new Array(v.length);
    for(let i=0;i<v.length;i++){
      const x=v[i][0]*width,y=v[i][1]*height+slope*x,z=v[i][2]*depth;
      const p=points[i]=[point[0]+x*c+z*s,point[1]+y,point[2]+z*c-x*s];
      if(reef)p.push(v[i][0]+.5,v[i][1]);
      // Scale and shear the tangent plane with the instance, keeping the
      // generated normal perpendicular even on sloped, stretched arches.
      const ny=n[i][1]/height,nz=n[i][2]/depth,nx=n[i][0]/width-slope*ny;
      const inv=1/Math.hypot(nx,ny,nz);
      p[5]=(nx*c+nz*s)*inv;p[6]=ny*inv;p[7]=(nz*c-nx*s)*inv;p.smooth=smooth;
    }
    for(let i=0;i<f.length;i+=3){
      const a=f[i],b=f[i+1],d=f[i+2];
      mesh.tri(points[a],points[b],points[d],material,colors[a],colors[b],colors[d]);
    }
    return f.length/3;
  }

  globalThis.ubSculptFaceCount=ubSculptFaceCount;
  globalThis.ubSculptProp=ubSculptProp;
})();
