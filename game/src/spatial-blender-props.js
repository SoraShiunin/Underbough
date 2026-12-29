/* Browser-side import of first-party props baked in Blender. No GPU textures or
 * new shader branches are required. Transfer Blender normals with the inverse
 * transpose of the instance transform, preserving creases in stone.
 *
 * The anchor is a world-space ground point, +X width, +Y up, +Z depth;
 * width/height/depth are full extents, yaw is radians. The near bounds are
 * exact, mid/far keep that same anchor and preserve the primary silhouette.
 * 0/1/2 = far/mid/near. Optional material override 27 for kelp, 28 for sea fan;
 * only use those where the underwater shader exists. Arch grade is rise per
 * metre along local X, applied before normal calculation. Return submitted triangles. */
(() => {
  const pack=globalThis.UNDERBOUGH_BLENDER_PROPS;
  const materials=Object.freeze({seaFan:3,kelp:3,cactus:3,sandstone:7,reefArch:28});
  const maxFaces=Object.freeze([80,155,256]);
  const verticesPerPoint=6;

  function ubBlenderFaceCount(key,lod){
    if(pack?.schema!==1||pack.scale!==4096||!Object.hasOwn(materials,key)||!Number.isInteger(lod)||lod<0||lod>2)
      return 0;
    const model=pack.parts?.[key]?.[lod];
    if(!model||!Array.isArray(model.v)||!Array.isArray(model.f)||!model.v.length||!model.f.length
      ||model.v.length%verticesPerPoint||model.f.length%3||model.f.length/3>maxFaces[lod])
      return 0;
    return model.f.length/3;
  }

  function ubBlenderProp(mesh,key,lod,point,yaw,width,height,depth,materialOverride,grade=0){
    const count=ubBlenderFaceCount(key,lod);
    if(!count||typeof mesh?.tri!=='function'||!point||![point[0],point[1],point[2],yaw,width,height,depth].every(Number.isFinite)
      ||width<=0||height<=0||depth<=0||!Number.isFinite(grade))return 0;
    const {v,f,n:normals}=pack.parts[key][lod], scale=pack.scale,c=Math.cos(yaw),s=Math.sin(yaw);
    const sx=width/scale,sy=height/scale,sz=depth/scale,n=v.length/verticesPerPoint,t=new Array(n),rgb=new Array(n);
    const reef=(materialOverride===27&&key==='kelp')||(materialOverride===28&&key==='seaFan');
    for(let i=0,k=0;i<n;i++,k+=verticesPerPoint){
      const x=v[k]*sx,y=v[k+1]*sy+(key==='reefArch'?grade*x:0),z=v[k+2]*sz;
      t[i]=[point[0]+x*c+z*s,point[1]+y,point[2]+z*c-x*s];
      if(reef)t[i].push(v[k]/scale+.5,v[k+1]/scale);
      if(normals?.length===n*3){
        const ny=normals[3*i+1]/height,nz=normals[3*i+2]/depth;
        const nx=normals[3*i]/width-(key==='reefArch'?grade*ny:0);
        const mag=Math.hypot(nx,ny,nz);
        if(mag>0){
          t[i][5]=(nx*c+nz*s)/mag;t[i][6]=ny/mag;t[i][7]=(nz*c-nx*s)/mag;
          t[i].smooth=key==='sandstone'?.56:key==='reefArch'?.76:.92;
        }
      }
      rgb[i]=[v[k+3]/255,v[k+4]/255,v[k+5]/255];
    }
    const material=reef?materialOverride:materials[key];
    for(let i=0;i<f.length;i+=3){
      const a=f[i],b=f[i+1],c=f[i+2];
      mesh.tri(t[a],t[b],t[c],material,rgb[a],rgb[b],rgb[c]);
    }
    return count;
  }

  globalThis.ubBlenderFaceCount=ubBlenderFaceCount;
  globalThis.ubBlenderProp=ubBlenderProp;
})();
