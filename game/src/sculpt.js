// The same recipes run on the Blood host and the scenery worker. They hold
// only dimensions, colour stops and attachment rules. Blood computes the
// ring frames, stone relief and smooth corner normals in reusable memory.
const UBSculpt=(()=>{
  'use strict';
  const recipes=new Map(),swatches=new Map(),scratch=[];
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul=(a,t)=>[a[0]*t,a[1]*t,a[2]*t];
  const unit=a=>mul(a,1/(Math.hypot(a[0],a[1],a[2])||1));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  const clamp=x=>Math.min(1,Math.max(0,x));
  function rgb(col){
    if(typeof col!=='number'&&typeof col!=='string')return col;
    let c=swatches.get(col);
    if(!c){
      const h=typeof col==='number'?col:parseInt(col,16);
      c=[(h>>16&255)/255,(h>>8&255)/255,(h&255)/255];
      swatches.set(col,c);
    }
    return c;
  }
  function tint(col,gain=1){
    const c=rgb(col);
    return [clamp(c[0]*gain),clamp(c[1]*gain),clamp(c[2]*gain)];
  }
  const mix=(a,b,t)=>lerp(rgb(a),rgb(b),t);
  function slot(i,n){
    let h=scratch[i];
    if(!h||h.n<n){
      if(h)h.dispose();
      scratch[i]=h=UBlood.block(2**Math.ceil(Math.log2(Math.max(32,n))));
    }
    return h;
  }
  function normals(points,indices){
    const n=points.length*3;
    if(!n)return [];
    const v=slot(0,n),f=slot(1,Math.ceil(indices.length/2)),out=slot(2,n),xyz=v.view();
    for(let i=0;i<points.length;i++){
      const p=points[i],j=i*3;
      xyz[j]=p[0];xyz[j+1]=p[1];xyz[j+2]=p[2];
    }
    new Uint32Array(f.bytes().buffer,f.p,indices.length).set(indices);
    UBlood.check(UBlood.e.ub_sculpt_normals(v.p,n,f.p,indices.length,out.p,n));
    const data=out.view(),result=new Array(points.length);
    for(let i=0;i<n;i+=3)result[i/3]=[data[i],data[i+1],data[i+2]];
    return result;
  }

  class Form{
    constructor(lod){
      this.lod=lod;this.v=[];this.c=[];this.m=[];this.uv=[];this.f=[];this.tips=[];
    }
    count(a,b,c){return this.lod===0?a:this.lod===1?b:c}
    point(p,col,mat,uv=[0,0]){
      this.c.push(rgb(col));this.m.push(mat);this.uv.push(uv);return this.v.push(p)-1;
    }
    socket(p,size,kind,angle){
      this.tips.push([+p[0].toFixed(4),+p[1].toFixed(4),+p[2].toFixed(4),+size.toFixed(3),kind,+angle.toFixed(4)]);
    }
    wall(a,b){
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length;
        this.f.push(a[i],a[j],b[j],a[i],b[j],b[i]);
      }
    }
    cap(row,flip=false){
      const last=row.length-1;
      for(let i=1;i<last;i++){
        if(flip)this.f.push(row[last],row[last-i],row[last-i-1]);
        else this.f.push(row[0],row[i],row[i+1]);
      }
    }
    // A ridge follows one continuous sweep. The shared first and last
    // rings carry the end caps, avoiding separate copies at the seams.
    rings(data,rows,sides,origin,mat,colors){
      let prev;
      for(let j=0,k=0;j<rows;j++){
        const row=new Array(sides);
        for(let i=0;i<sides;i++,k+=6){
          const q=[data[k]+origin[0],data[k+1]+origin[1],data[k+2]+origin[2]];
          row[i]=this.point(q,tint(colors[j],data[k+3]),mat,[data[k+4],data[k+5]]);
        }
        if(prev)this.wall(prev,row);else this.cap(row,true);
        prev=row;
      }
      return prev;
    }
    tube(path,width,sides,col,mat=1,end=null,flute=.03,flatten=1,phase=0){
      const n=path.length,input=slot(0,4*n),out=slot(1,6*n*sides),a=input.view(),colors=[];
      for(let i=0;i<n;i++){
        const p=path[i],k=i*4;
        a[k]=p[0];a[k+1]=p[1];a[k+2]=p[2];a[k+3]=width[i];
        colors.push(end==null?rgb(col):mix(col,end,i/(n-1)));
      }
      UBlood.check(UBlood.e.ub_sculpt_tube(input.p,4*n,out.p,out.n,sides,flute,flatten,phase));
      this.cap(this.rings(out.view(),n,sides,[0,0,0],mat,colors));
    }
    rock(p,rx,ry,rz,rows,sides,col,mat=7,phase=0,rough=.17,tilt=0,grain=null){
      const n=rows.length,input=slot(0,3*n),out=slot(1,6*n*sides),a=input.view(),colors=[];
      for(let i=0;i<n;i++){
        const row=rows[i],k=3*i;
        a[k]=row[0];a[k+1]=row[1];a[k+2]=row[2];
        colors.push(row[3]==null?rgb(col):mix(col,row[3],.9));
      }
      const kind=!grain?0:grain==='mesa'?1:grain==='salt'?2:grain==='basalt'?3:4;
      UBlood.check(UBlood.e.ub_sculpt_rock(input.p,3*n,out.p,out.n,sides,rx,ry,rz,phase,rough,tilt,kind));
      const rim=this.rings(out.view(),n,sides,p,mat,colors);
      if(!grain){this.cap(rim);return}
      // A central summit keeps the cap inside a chipped or concave rim.
      const q=[0,Math.min(.085*rx,.04*ry),0];
      for(const i of rim)for(let k=0;k<3;k++)q[k]+=this.v[i][k]/sides;
      const tip=this.point(q,tint(colors[n-1],rows[n-1][2]*1.04),mat,[q[0]*.19,q[1]*.23]);
      for(let i=0;i<sides;i++)this.f.push(rim[(i+sides-1)%sides],rim[i],tip);
    }
    blade(path,width,normal,c1,c2,mat=3){
      for(let i=0;i<path.length;i++){
        const c=mix(c1,c2,i/(path.length-1)),d=mul(normal,width[i]);
        const k=this.point(sub(path[i],d),tint(c,.925),mat);
        this.point(add(path[i],d),tint(c,1.075),mat);
        if(i)this.f.push(k-2,k-1,k+1,k-2,k+1,k);
      }
    }
  }
  function register(names,recipe){for(const key of names)recipes.set(key,recipe)}
  function create(name,lod){
    const m=new Form(lod);
    recipes.get(name)(m,name);
    m.normals=normals(m.v,m.f);
    return m;
  }
  return {rgb,tint,mix,add,sub,mul,lerp,unit,cross,normals,register,create,names:()=>recipes.keys()};
})();
