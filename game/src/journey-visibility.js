// Conservative visibility against whole, opaque bank strips. The perimeter
// of a triangulated disk projects to a polygon. If a box avoids every edge,
// nonzero winding at its centre guarantees coverage of the entire box, even
// on a folded bank. Require the WHOLE bank to be nearer. Never mask a rider,
// sky, ground, cut-out, shaft, shadow caster or tracked camera with this test.
class UBankCover {
  // The host draws one view synchronously, including split-level shots.
  // Reuse a single eight-strip buffer across rides and layer changes.
  static frame=UBlood.block(1824);
  static strip=UBlood.block(336);
  constructor(){this.ready=0;this.hits=0}
  static capture(mesh,start){
    if(!mesh.bankRows||!U_JOURNEY.render.occlusion)return;
    const bands=mesh.shells=[];
    for(const sign of [-1,1]){
      const row=z=>mesh.bankRows.get(z+(sign>0?.5:0));
      const stop=start+16,p=row(start),length=p.length;
      const lo=sign>0?(mesh.eastWater||0):0,hi=sign<0?(mesh.westWater??length-1):length-1;
      if(hi-lo<1)continue;
      const count=2*(hi-lo)+16;
      const out=new Float32Array(count*3);
      let i=0;
      const push=p=>{
        const a=p.coat||p;out[i++]=a[0];out[i++]=a[1];out[i++]=a[2];
      };
      for(let j=lo;j<hi;j++)push(p[j]);
      let ok=true;
      for(let z=start;z<stop;z+=2){
        const r=row(z);if(r?.length!==length){ok=false;break}
        push(r[hi]);
      }
      if(!ok||row(stop)?.length!==length)continue;
      for(let j=hi;j>lo;j--)push(row(stop)[j]);
      for(let z=stop;z>start;z-=2)push(row(z)[lo]);
      // Interior vertices can be closer or further than the perimeter.
      const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
      for(let z=start;z<=stop;z+=2){
        const r=row(z);
        for(let j=lo;j<=hi;j++){
          const a=r[j].coat||r[j];
          for(let k=0;k<3;k++){
            bounds[k]=Math.min(a[k],bounds[k]);bounds[k+3]=Math.max(a[k],bounds[k+3]);
          }
        }
      }
      bands.push({out,bounds});
    }
  }
  begin(layer,c,z){
    this.ready=this.hits=0;
    const frame=UBankCover.frame,strip=UBankCover.strip,a=frame.view(),scratch=strip.view();
    const cell=Math.floor(z/16)+1;
    for(let i=0;i<3;i++)a[i]=layer.offset[i]-c.eye[i];
    a.set(c.f,3);a.set(c.right,6);a.set(c.up,9);
    a[12]=c.fx;a[13]=c.fy;a[14]=c.far;a[15]=0;
    for(let i=cell;i<=cell+3;i++){
      const bands=layer.cells.get(i)?.shells;
      if(!bands)continue;
      for(const {out,bounds} of bands){
        if(out.length>330||this.ready===8)continue;
        scratch.set(bounds);scratch.set(out,6);
        this.ready=UBlood.check(UBlood.e.ub_cover(frame.p,frame.n,strip.p,out.length+6));
      }
    }
    c.cover=this;
  }
  hidden(c,t,x,y,dz,z){
    if(!this.ready||t.nearest<12||t.radius>34)return false;
    const frame=UBankCover.frame;
    const hit=UBlood.check(UBlood.e.ub_hidden(frame.p,frame.n,x,y,dz,z,t.radius,+!!t.box));
    this.hits+=hit;
    return !!hit;
  }
}
