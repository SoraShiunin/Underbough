// A temporary specimen on Freecam's isolated single-biome route. The rider,
// real contact generator, run history and journal never see this cell.
const WorkshopTrail=(()=>{
  const station=23,cell=1;
  let source,original,active='',stamp='',generation=0;
  function fit(f,kind,close=true){
    const hole=kind==='hole',barrier=kind==='branch';
    const target=withRoute(f.route,()=>uPoint(station,0,uTreadHeight(station,0)+(hole?-.28:barrier?.21:.07)));
    const extra=Math.max(1,(barrier?1.39:1.16)*f.world.height/f.world.width);
    const distance=extra*(hole?7.2:barrier?5.75:4.65);
    const angle=barrier?.53:hole?-.18:.07;
    const elevation=hole?.80:barrier?.54:.76;
    const radius=distance*Math.cos(elevation);
    f.eye=[target[0]+radius*Math.sin(angle),target[1]+distance*Math.sin(elevation),
      target[2]-radius*Math.cos(angle)];
    f.yaw=-angle;f.pitch=-elevation;f.lastX=f.lastZ=f.minY=undefined;
    f.stop();f.zoom(close?55:76);f.still=null;
  }
  function display(f,kind,key,pose){
    if(!f?.previewing)return;
    const route=f.route;
    if(source!==route){
      source=route;original=route.contacts;active=stamp='';
    }
    const token=kind?kind+'|'+key:'';
    if(stamp!==token){
      const o={i:kind==='branch'?1:kind==='leaf'?0:kind==='hole'?10:3,z:station,
        x:0,kind,r:kind==='branch'?1.48:kind==='hole'?1.68:1.55,
        length:kind==='hole'?3.1:kind==='puddle'?2:kind==='leaf'?1.55:undefined};
      route.contacts=kind?[o,...original.filter(c=>c.z>=32)]:original;
      const v=f.view,l=v.layer,old=l.cells.get(cell);
      if(kind!=='hole'&&v.lower)v.discardLower();
      if(kind==='hole'&&!v.lower){
        const shaft=withRoute(route,()=>shaftDrop(o,{rot:0,speed:14,vx:0},{z:o.z,x:o.x},l.offset,route));
        shaft.lower.biome=route.biome;
        shaft.lower.biomeOffset=Math.round(((route.biomeOffset||0)+o.z-15)/48)*48;
        const lower=v.lower=v.newLayer(shaft.lower,shaft.below);
        withRoute(shaft.lower,()=>{
          for(const j of [-1,0,1]){
            const m=new UMesh(1024);
            uTrailChunk(m,j);lower.cells.set(j,v.device.upload(m));
          }
        });
      }
      if(old){
        const replacement=withRoute(route,()=>{
          const mesh=new UMesh(1024);
          mesh.small=v.device.mode==='software'||v.worldCoarse;
          uTrailChunk(mesh,cell);uPropsChunk(mesh,cell,route.seed,'contacts');
          return v.device.upload(mesh);
        });
        l.cells.set(cell,replacement);v.device.dispose(old);
        f.lastX=f.lastZ=f.minY=undefined;
      }
      generation++;stamp=token;
    }
    if(kind&&(active!==kind||pose==='object'))fit(f,kind);
    active=kind;
    f.still=null;f.wake();
  }
  return {display,fit,status:()=>({kind:active,generation})};
})();
