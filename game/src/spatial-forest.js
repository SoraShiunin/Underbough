/* Scenic anchors sit on the rendered triangles. Sites, foliage and props all
 * read the same rows. The upper and lower routes can be sampled alternately
 * without rebuilding each other's rows or retaining discarded routes. */
const uScenicRows=new WeakMap();
function uNaturalBank(includeRidge=false){
  const offsets=[0,-2,2,-4,4];
  function row(rows,z,side,ridge=false){
    const key=z+(side>0?1:0)+(ridge?.5:0);
    let points=rows.get(key);
    if(points)return points;
    // Keep room for both the current detailed cell and the far proxy pass.
    if(rows.size>=96)rows.delete(rows.keys().next().value);
    if(!ridge)points=uTrailBanks(z,side);
    else {
      // Same columns as uValleySection through the last forest lane.
      // The inner skirt overlaps the bank and sits 79 cm below the rim.
      const edge=side<0?52:54,shore=terrainFloor(z,edge*side);
      const cols=uValleyColumns(edge,typeof v26DistantLand==='function'&&!!activeRoute.biome);
      points=[];
      for(const d of cols){
        points.push(uPoint(z,d*side,uValleyRidge(z,d*side,activeRoute.seed,shore)-(d<edge?.79:0)));
        if(d>=186)break;
      }
    }
    rows.set(key,points);
    return points;
  }
  function triangle(p,a,b,c){
    const u=a[0]-c[0],v=b[0]-c[0],w=a[2]-c[2],q=b[2]-c[2],d=u*q-v*w;
    if(Math.abs(d)<1e-8)return null;
    const x=p[0]-c[0],z=p[2]-c[2],f=(q*x-v*z)/d,g=(u*z-w*x)/d,h=1-f-g;
    return Math.min(f,g,h)>=-1e-7?a[1]*f+b[1]*g+c[1]*h:null;
  }
  function face(p,z,x){
    const bio=activeRoute.biome,offset=activeRoute.biomeOffset;
    let cache=uScenicRows.get(activeRoute);
    if(!cache||cache.plan!==bio||cache.revision!==bio?.rev||cache.offset!==offset||cache.first!==bio?.epochs?.[0]){
      cache={plan:bio,revision:bio?.rev,offset,first:bio?.epochs?.[0],rows:new Map()};
      uScenicRows.set(activeRoute,cache);
    }
    const rows=cache.rows;
    const side=x<0?-1:1,base=2*Math.floor(z/2),edge=side>0?54:52;
    // At sharp curves a longitudinal cross-section can shear into the adjacent
    // projected row. Find the visible triangle there instead of floating above it.
    if(Math.abs(x)>=4.31&&Math.abs(x)<=edge+(includeRidge?1.5:.15)){
      for(const delta of offsets){
        const q=base+delta,a=row(rows,q,side),b=row(rows,q+2,side);
        for(let i=0;i<a.length-1;i++){
          const h=triangle(p,a[i],b[i],b[i+1])??triangle(p,a[i],b[i+1],a[i+1]);
          if(h!==null)return h;
        }
      }
    }
    // Outer boles can straddle the last bank strip. Match the valley's
    // rows, with its triangulation mirrored on the left side of the trail.
    if(includeRidge&&Math.abs(x)>edge-2&&typeof uValleyRidge==='function'){
      const step=uValleyStride(z),start=step*Math.floor(z/step);
      for(let n=0;n<3;n++){
        const q=n===0?start:n===1?start-uValleyStride(start-1):start+step;
        const a=row(rows,q,side,true),b=row(rows,q+uValleyStride(q),side,true);
        for(let i=0;i<a.length-1;i++){
          const j=side>0?i:i+1,k=j+side;
          const h=triangle(p,a[j],b[j],b[k])??triangle(p,a[j],b[k],a[k]);
          if(h!==null)return h;
        }
      }
    }
    return null;
  }
  function point(z,x,lift=0){
    const p=uPoint(z,x);
    p[1]=(face(p,z,x)??(p[1]+terrainFloor(z,x)))+lift;
    return p;
  }
  // Recover the near route cross-section for a world-space root endpoint.
  point.world=function(px,pz,z,x,lift=0){
    // The projected foot is already known. Test those coordinates directly
    // against cached rows before doing any inverse route calculation.
    const projected=[px,0,pz],y=face(projected,z,x);
    if(y!==null){projected[1]=y+lift;return projected;}
    for(let i=0;i<5;i++){
      const p=uPoint(z,x);
      const dz=pz-p[2],dx=px-p[0];
      if(Math.abs(dz)+Math.abs(dx)<.0005)break;
      z+=dz;x+=dx;
    }
    const p=point(z,x,lift);
    return [px,p[1],pz];
  };
  return point;
}

// Seat each twig inside a dense fork of its 320 px spatial-foliage.webp tile.
// Skip the third tile's bare 96 px leader: its two-pixel painted stem vanishes
// in the mip chain long before the surrounding leaf blades disappear.
// Each panel is affine on both sides of the crease, so even a flat distant
// spray pins the same actual texel to the timber, without a transparent gap.
const uAttachedSpray=(()=>{
  const roots=[[93,199,.003],[126,241,.003],[137,169,96/640],[159,244,.003]].map(([x,y,left])=>
    [((x+.5)/640-left)/(.497-left),((y+.5)/640-.003)/.494,left]);
  // Root texels measured on the new 640px sheets. The lower two plants on
  // the coastal sheet begin above the halfway line. Give each a clean gutter.
  const field=[
    [139,305,14,316],[166,302,1,316],[146,300,9,316],[159,296,3,316],
    [159,270,5,309],[159,269,5,309],[156,272,4,311],[153,274,4,311],
    [166,261,8,282],[149,260,8,282],[166,583,289,629],[148,576,289,629],
    [160,136,18,304],[156,39,17,302],[159,282,16,302],[156,281,17,300],
    [153,583,336,610],[151,553,355,580],[159,591,330,610],[155,581,336,606]
  ].map(([x,y,y0,y1],i)=>{
    const top=i>=12?1280:i>=8?640:(i>=4?640:0)+(i&2)*160;
    const left=i>=12?i%4*320:(i>=4&&i<8?0:640)+(i%2)*320;
    return [(x-2)/316,(y-y0)/(y1-y0),(left+2)/640,(top+y0)/640,(top+y1)/640];
  });
  return function(mesh,p,az,w,h,lean,tile,col,tip=0,twist=.15,flat=false){
    // Keep every original fork and its LOD silhouette. Vary the actual
    // leaf blade, density and colour on the existing folded surfaces.
    // Landmark meshes can carry an id for bark even on a renderer that
    // only has the original four-tile atlas. Preserve their fallback UVs.
    const id=mesh.garden===false?null:mesh.habitatId;
    if(tile===1&&(id===1||id===2||id===4||id===5||id===11)){
      tile=id===4?9:id===5?10:id===1||id===11?18:8;
      w*=id===5?1.23:1.13;
      h*=id===5?1.26:1.13;
      col=id===4?[col[0]*.39,col[1]*1.17,col[2]*1.42]:
        [col[0]*.83,col[1]*.92,col[2]*.94];
    }else if(tile===2&&id===8){
      // The taller culms already extend the branch reach. Leave some
      // air between successive fans instead of stacking cutout layers.
      tile=11;w*=.98;h*=1.12;
    }
    // The shared fresh-grass scan is bright in direct sun. Salt spray
    // bleaches the tips on the coast, alpine grass is cooler and sparser.
    if(tile===7&&(id===12||id===9||id===3||id===11||id===5)){
      const exposure=.49+.13*Math.cos(p[0]*.78+p[2]*.43);
      const k=id===12?exposure*.68:id===3?exposure+.11:exposure+.21;
      col=[col[0]*k,col[1]*(k+.027),col[2]*1.18];
    }
    const garden=tile>=4;
    const [rx,ry,left,top,bottom]=garden?field[tile-4]:roots[tile];
    const dx=Math.cos(az),dz=Math.sin(az),u=garden?left:(tile%2)*.5+left,v=garden?top:(tile>>1)*.5+.003;
    const spanU=garden?.49375:.497-left,end=garden?bottom:v+.494;
    // Store the vertical coordinate of the attachment in the material's
    // fractional bits. Both depth and colour pivot around this same texel.
    const wind=garden&&(tile<=11||tile===17||tile===18||tile===19||tile===20||tile>=22);
    const mark=wind?10.1875+.1875*bm(v,end,ry):garden?10.125:10;
    let a,b;
    for(let i=0;i<=2;i+=flat?2:1){
      const span=i-2*rx,ridge=flat?0:((i===1?1:0)-2*Math.min(rx,1-rx))*twist*w;
      const d=span*w,y=p[1]+span*tip,x=p[0]+d*dx-ridge*dz,z=p[2]+d*dz+ridge*dx;
      const top=2*ry,low=top-2,s=u+i*.5*spanU;
      const c=[x-lean*top*dz,y+h*top,z+lean*top*dx,s,v];
      const e=[x-lean*low*dz,y+h*low,z+lean*low*dx,s,end];
      if(i)mesh.quad(a,c,e,b,mark,col);
      a=c;b=e;
    }
  };
})();

// Two crossed, tapered slivers keep slender twigs visible edge-on, at the
// cost of one card crease. Their common tip is the leaf's painted root.
function uTreeTwig(m,a,b,az,w,col,mat=1){
  const x=-Math.sin(az)*w,z=Math.cos(az)*w;
  m.tri([a[0]+x,a[1],a[2]+z],[a[0]-x,a[1],a[2]-z],b,mat,col);
  m.tri([a[0],a[1]+w,a[2]],[a[0],a[1]-w,a[2]],b,mat,col);
}
// A slim, two-sided diagonal ribbon for subpixel twigs. Its base straddles
// the same joint and its point is still the exact root of the spray.
function uDistantTwig(m,a,b,az,w,col,mat=1){
  const x=-Math.sin(az)*w*.77,z=Math.cos(az)*w*.77;
  m.tri([a[0]+x,a[1]+w,a[2]+z],[a[0]-x,a[1]-w,a[2]-z],b,mat,col);
}

// A pair of crossed, tapered ribbons retains the bent stem from every view.
// Each crown is cut from its native foliage atlas, pinned to the spine.
// Ribbons and crown panels are batched in the existing static cell.
function uFarStem(m,points,widths,phase,bark,mat=1){
  for(let f=0;f<2;f++){
    const a=phase+Math.PI*.5*f,X=Math.cos(a),Z=Math.sin(a);
    let left,right;
    for(let i=0;i<points.length;i++){
      const p=points[i],w=widths[i],y=p[1]-(i?0:.19);
      const l=[p[0]-X*w,y,p[2]-Z*w,0,i],r=[p[0]+X*w,y,p[2]+Z*w,1,i];
      if(i)m.quad(left,l,r,right,mat,bark);
      left=l;right=r;
    }
  }
}
function uFarCrown(m,base,h,r,c,con){
  const turn=r()*Math.PI*2,l=h*(.035+r()*.073),x=Math.cos(turn)*l,z=Math.sin(turn)*l;
  const point=f=>[base[0]+x*f,base[1]+h*f,base[2]+z*f];
  const stem=h*(con?.034:.024);
  uFarStem(m,[base,point(.52),point(.91)],[stem,stem*.68,stem*.17],turn,c.bark);
  for(let i=0;i<3;i++){
    const at=point((con?.33:.44)+i*(con?.231:.174));
    const w=h*(con?.227-.041*i:.268-.021*i);
    for(let j=0;j<2;j++){
      const phi=turn+2.35*i+j*1.72;
      uAttachedSpray(m,at,phi,w,h*(con?.13:.151),w*.25,con?0:1,c.leaf,w*.09,0,true);
    }
  }
}

/* World-space coastal redwoods and sword ferns. Each 16 m section owns a fixed set of meshes. */
const uForestChunk = (() => {
  const TAU = Math.PI * 2;
  const BARK = 1, NEEDLES = 3, STONE = 0;
  const darkBark = [.186,.116,.085], rootMoss = [.221,.289,.142];

  const scale = (c,s) => [c[0]*s,c[1]*s,c[2]*s];
  const blend = (a,b,t) => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  const offset = (p,x,y,z) => [p[0]+x,p[1]+y,p[2]+z];
  const between = (a,b,t) => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];

  // Positions for tree systems share one orthonormal ground frame. Sample terrain separately
  // under the running root tips, which may sit a metre lower than the upstream root collar.
  const sceneryBank=uNaturalBank();
  const livingEcology=()=>!!(activeRoute.biome||activeRoute.trailheadArt||activeRoute.passageArt);
  function forestSite(z, lateral) {
    const slope = slopeX(z), norm = 1/Math.hypot(1,slope);
    const grounded=livingEcology(), base=grounded?sceneryBank(z,lateral):uPoint(z,lateral,terrainFloor(z,lateral));
    return {
      base,
      groundWorld(dx,dz,height=0) {
        return this.ground((dx-dz*slope)*norm,(dx*slope+dz)*norm,height);
      },
      ground(across,along,height=0) {
        const sampleZ = z+along*norm;
        if(grounded)return sceneryBank.world(base[0]+(across+along*slope)*norm,base[2]+(along-across*slope)*norm,sampleZ,lateral+across,height);
        return [base[0]+(across+along*slope)*norm,
          altitude(sampleZ)+terrainFloor(sampleZ,lateral+across)+height,
          base[2]+(along-across*slope)*norm];
      }
    };
  }

  // Match shadow vertices to the triangles that the rider actually sees. Wide outer bank
  // strips interpolate between terrain samples, and the shoreline changes at each 2 m row.
  function bankShadowPainter(mesh) {
    const rows=new Map();
    function row(z,side) {
      const key=z*2+(side>0?1:0);
      if(!rows.has(key))rows.set(key,uTrailBanks(z,side));
      return rows.get(key);
    }
    function onFace(p,a,b,c) {
      const den=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);
      if(Math.abs(den)<1e-7)return null;
      const x=p[0]-c[0],z=p[2]-c[2];
      const fa=((b[2]-c[2])*x+(c[0]-b[0])*z)/den;
      const fb=((c[2]-a[2])*x+(a[0]-c[0])*z)/den,fc=1-fa-fb;
      return Math.min(fa,fb,fc)>=-.004 ? fa*a[1]+fb*b[1]+fc*c[1] : null;
    }
    function point(z,x) {
      const p=uPoint(z,x,terrainFloor(z,x)),side=x<0?-1:1;
      if(typeof uTrailBanks==='function') {
        const first=2*Math.floor(z/2),a=row(first,side),b=row(first+2,side);
        for(let i=0;i<a.length-1;i++){
          const h=onFace(p,a[i],b[i],b[i+1])??onFace(p,a[i],b[i+1],a[i+1]);
          if(h!==null){p[1]=h;break;}
        }
      }
      p[1]+=.048;
      return p;
    }
    const edgeAt=typeof uTrailCreek==='function'?uTrailCreek:creekEdges;
    return function shade(z,x,width,strength,throwLength) {
      const [inner,outer]=edgeAt(z);
      if(x>inner && x<outer)return;
      const innerBank=x>0 && x<=inner,side=x<0?-1:1;
      const turn=((z*.831+x*1.711)%TAU+TAU)%TAU;
      const slope=slopeX(z),inv=1/Math.hypot(1,slope);
      // The grove's sun is in world negative X, positive Z. Project away from it into
      // the lateral and station coordinates used by the downhill banks.
      const sunX=(.788+.615*slope)*inv,sunZ=(.788*slope-.615)*inv;
      const n=width>2.3?9:7,centre=point(z,x);
      const core=[strength,strength,strength],middle=scale(core,.57),clear=[0,0,0];
      const mid=[],rim=[];
      function cut(distance,along,across) {
        const station=z+distance*along*inv,[lo,hi]=edgeAt(station);
        let lateral=x+distance*across;
        if(side<0)lateral=Math.min(-6.48,lateral);
        else if(innerBank)lateral=Math.max(6.48,Math.min(lo-.09,lateral));
        else lateral=Math.max(hi+.09,lateral);
        return point(station,lateral);
      }
      for(let j=0;j<n;j++){
        const a=turn+j*TAU/n,dx=Math.cos(a),dz=Math.sin(a);
        const sunward=Math.max(0,dx*sunX+dz*sunZ);
        const base=width*(.96+.12*Math.cos(3*a+turn)+.067*Math.sin(5*a-turn));
        mid.push(cut(base*.53+throwLength*sunward**4*.22,dz,dx));
        rim.push(cut(base+throwLength*sunward**4,dz,dx));
      }
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        mesh.tri(centre,mid[j],mid[i],0,core,middle,middle);
        mesh.tri(mid[i],mid[j],rim[j],0,middle,middle,clear);
        mesh.tri(mid[i],rim[j],rim[i],0,middle,clear,clear);
      }
    };
  }

  // A tapered polygonal limb. A triangular or pentagonal section gives the bark a real
  // underside and lets a streak of light follow it as the ball passes below.
  function limb(mesh, from, elbow, end, radius, sides, bark, site=null) {
    const dx=end[0]-from[0], dy=end[1]-from[1], dz=end[2]-from[2];
    const length=Math.hypot(dx,dy,dz), flat=Math.hypot(dx,dz);
    if(length<.01 || flat<.01) return;
    const px=-dz/flat,pz=dx/flat;
    const vx=-dy*pz/length,vy=flat/length,vz=dy*px/length;
    const first=[],mid=[];
    for(let i=0;i<sides;i++){
      const a=i*TAU/sides+(sides===2?.79:0), c=Math.cos(a),s=Math.sin(a);
      const ox=radius*(px*c+vx*s),oy=radius*vy*s,oz=radius*(pz*c+vz*s);
      const start=offset(from,ox,oy,oz);
      if(site)start[1]=Math.min(start[1],site.groundWorld(ox,oz,-.12)[1]);
      first.push(start);mid.push(offset(elbow,ox*.53,oy*.53,oz*.53));
    }
    // At distance a narrow branch still bends through the same elbow.
    // Its two-sided strip needs only one face across the diameter.
    for(let i=0;i<(sides===2?1:sides);i++){
      const j=(i+1)%sides, color=scale(bark,.85+.15*Math.sin(i*TAU/sides));
      mesh.quad(first[i],mid[i],mid[j],first[j],BARK,color);
      mesh.tri(mid[i],end,mid[j],BARK,color);
    }
  }

  // Three transverse ribs warp a needle spray or leaf cluster around its supporting limb.
  // The cutout supplies individual leaf edges. The rib, orientation and fold stay fixed in
  // world space, including when the player steers around the tree.
  function leafFold(mesh, p, az, width, height, pitch, bulge, tile, color, skew=0) {
    const dx=Math.cos(az), dz=Math.sin(az), nx=-dz, nz=dx;
    const u=(tile%2)*.5+.002, v=Math.floor(tile/2)*.5+.002, size=.496;
    const albedo=color.map(value=>Math.min(1,value));
    const ribs=[];
    for(let i=0;i<3;i++){
      const side=i-1, ridge=i===1 ? bulge : 0;
      const x=p[0]+width*side*dx+ridge*nx, z=p[2]+width*side*dz+ridge*nz;
      const y=p[1]+skew*side;
      const top=[x+nx*pitch,y+height*(i===1?1.06:.84),z+nz*pitch,u+size*i/2,v];
      const bottom=[x-nx*pitch,y-height*(i===1?.83:.99),z-nz*pitch,u+size*i/2,v+size];
      ribs.push([top,bottom]);
    }
    for(let i=0;i<2;i++) {
      const [a,d]=ribs[i],[b,c]=ribs[i+1];
      mesh.quad(a,b,c,d,10,albedo);
    }
  }

  // Sew overlapping sectors around the woody core of a canopy lobe. The pinnae of a
  // neighboring lobe break each sector's outside silhouette. Width and depth differ per
  // lobe and the leaf skin folds inward toward the scaffold rather than facing the camera.
  function leafLobe(mesh,rng,p,az,width,height,depth,tile,tint,count,retained=count,anchor=null) {
    const dx=Math.cos(az),dz=Math.sin(az),nx=-dz,nz=dx;
    if(mesh.crowns)mesh.crowns.push([p[0],p[1],p[2],az,width,height,depth]);
    for(let i=0;i<count;i++){
      const a=az+(i===0?0:i===1?1.34:-.81)+(rng()-.5)*.39;
      const trail=i===0?0:i===1?.28:-.24;
      const pos=offset(p,nx*trail*depth+dx*(i===2?.22*width:0),
        (i===1?.12:i===2?-.21:0)*height,nz*trail*depth+dz*(i===2?.22*width:0));
      const light=tint*(.87+.22*rng());
      const h=height*(.84+.25*rng()),bulge=depth*(.22+.22*rng()),skew=(rng()-.5)*height*.7;
      if(i>=retained)continue;
      const w=width*(i===0?1:i===1?.68:.71),lean=depth*(i%2?-.45:.32);
      const color=[light*(tile===1?1.05:1),light,light*(tile===1?.78:.90)];
      if(anchor)uAttachedSpray(mesh,anchor,a,w,h,lean,tile,color,skew,bulge/w,retained===1);
      else leafFold(mesh,pos,a,w,h,lean,bulge,tile,color,skew);
    }
  }

  function buttress(mesh, site, azimuth, radius, reach, tall, shade, moss) {
    const ux=Math.cos(azimuth),uz=Math.sin(azimuth),vx=-uz,vz=ux;
    const p=(s,w,y)=>site.ground(ux*s+vx*w,uz*s+vz*w,y);
    const inside=radius*.57, hinge=radius*1.13;
    const wide=radius*.32;
    const a=p(inside,-wide,-.10), b=p(inside,wide,-.10), ridge=p(inside,0,tall);
    const c=p(hinge,-wide*.73,-.10), d=p(hinge,wide*.61,-.10);
    const spine=p(hinge,wide*.1,tall*.34);
    const end=p(reach,wide*.29,-.10);
    const albedo=scale(darkBark,shade), accent=scale(moss?rootMoss:[.35,.206,.117],shade);
    mesh.tri(a,ridge,spine,BARK,albedo,albedo,accent);
    mesh.tri(a,spine,c,BARK,albedo,accent,albedo);
    mesh.tri(ridge,b,d,BARK,albedo,albedo,accent);
    mesh.tri(ridge,d,spine,BARK,albedo,accent,accent);
    mesh.tri(c,spine,end,BARK,albedo,accent,moss?rootMoss:albedo);
    mesh.tri(spine,d,end,BARK,accent,albedo,moss?rootMoss:albedo);
    if(moss) {
      const shoulders=p(hinge,wide*.24,tall*.30+.02);
      const beginning=p(inside,wide*.04,tall+.026);
      mesh.tri(beginning,shoulders,offset(spine,0,.026,0),NEEDLES,scale(rootMoss,.70),rootMoss,scale(rootMoss,.89));
      mesh.tri(offset(spine,0,.026,0),shoulders,end,NEEDLES,rootMoss,scale(rootMoss,.81),scale(rootMoss,.62));
    }
  }

  // LODs share placement, root height, trunk lean, bark and girth exactly.
  // A separate shape stream prevents low-poly art from moving other trees.
  function redwoodShape(rng,z,lateral,tier){
    const veteran=tier===2;
    const rings=veteran?16:tier===1?12:7;
    const height=veteran?32+rng()*17:tier===1?23+rng()*17:19+rng()*16;
    const radius=veteran?1.48+rng()*1.04:tier===1?.79+rng()*.87:.56+rng()*.73;
    // Reserve room for the wide root flare, fluting and the new rolled lip.
    // Derive clearance from the same radius for every level of detail.
    if(tier&&livingEcology())lateral=Math.sign(lateral)*Math.max(Math.abs(lateral),7.25+radius*2.18);
    const site=forestSite(z,lateral),base=site.base;
    const axisX=(rng()-.5)*height*.184,axisZ=(rng()-.5)*height*.137;
    const phase=rng()*TAU,stretch=.87+rng()*.24,tint=.83+rng()*.39;
    const baseColor=scale(blend([.325,.211,.165],[.472,.290,.209],rng()),tint);
    const ages=veteran?[0,.063,.20,.53,.80,.970]:[0,.115,.48,.79,.965];
    const widths=veteran?[1.38,1.08,.90,.72,.47,.16]:[1.27,1.01,.71,.44,.12];
    const axis=t=>offset(base,axisX*t*t+radius*.59*Math.sin(t*5.2)*Math.cos(phase),t*height,axisZ*t*t+radius*.53*Math.sin(t*4.8)*Math.sin(phase));
    return {site,base,veteran,rings,height,radius,phase,stretch,tint,baseColor,ages,widths,axis,lateral};
  }
  function redwood(mesh,rng,z,lateral,tier,shade,coarse=false) {
    const info=redwoodShape(rng,z,lateral,tier);
    lateral=info.lateral;
    const {site,base,veteran,rings,height,radius,phase,stretch,tint,baseColor,ages,widths,axis}=info;
    if(shade)shade(z,lateral,radius*2.28,tier===0?.73:.97,radius*(tier===2?2.45:1.55));
    const fluting=Array.from({length:rings},(_,j)=>.96+.092*Math.cos(j*2.7+phase)+rng()*.060);
    const positions=[],ecology=livingEcology(),levels=[];
    if(mesh.crowns && tier>0){
      // Record two segments of this actual bent bole, not random light stripes.
      const shafts=mesh.crowns.wood || (mesh.crowns.wood=[]);
      shafts.push([axis(0),axis(.45),radius*1.03,radius*.73],[axis(.45),axis(.90),radius*.73,radius*.25]);
    }
    const onRing=(t,r,j)=>{
      const phi=phase+j*TAU/rings+.044*Math.sin(t*5+phase+j*.21);
      const amount=r*radius*fluting[j%rings];
      const dx=Math.cos(phi)*amount*stretch,dz=Math.sin(phi)*amount;
      if(t===0) {
        const pt=site.groundWorld(dx,dz,-.24);
        return ecology?[...pt,j/rings*1.3,0,Math.cos(phi),.003,Math.sin(phi)]:pt;
      }
      const p=offset(axis(t),dx,0,dz);
      return ecology?[...p,j/rings*1.3,t*height*.22,Math.cos(phi),.024+.11*t,Math.sin(phi)]:p;
    };
    const facets=coarse?Math.min(rings,4):rings;
    for(let k=0;k<ages.length;k++){
      if(coarse&&k>0&&k%2&&k<ages.length-1)continue;
      const ring=[];
      for(let j=0;j<facets;j++)ring.push(onRing(ages[k],widths[k],Math.floor(j*rings/facets)));
      positions.push(ring);
      levels.push(ages[k]);
    }
    const card=coarse&&mesh.impostors&&ecology;
    if(card)uFarStem(mesh,levels.map(axis),levels.map((t,i)=>radius*(i===0?1.18:1.04-.86*t)),phase,baseColor);
    if(!card)for(let k=0;k<positions.length-1;k++){
      for(let j=0;j<facets;j++){
        const next=(j+1)%facets;
        const stripe=ecology?.93+.065*Math.cos(j*1.71+phase)+.09*(fluting[j]-.9):.81+.18*Math.cos(j*1.7+phase)+.09*(fluting[j]-.9);
        const hue=scale(baseColor,stripe);
        const foot=k===0?blend(hue,rootMoss,.17+.18*(.5+.5*Math.sin(j+phase))):hue;
        const a=positions[k][j],b=positions[k+1][j],c=positions[k+1][next].slice(),d=positions[k][next].slice();
        if(ecology&&next===0)c[3]=d[3]=1.3;
        mesh.tri(a,b,c,BARK,foot,hue,hue);mesh.tri(a,c,d,BARK,foot,hue,foot);
      }
    }
    const last=positions[positions.length-1],top=axis(1);
    for(let j=0;j<facets;j++)mesh.tri(last[j],top,last[(j+1)%facets],BARK,baseColor);
    if(tier>0&&!coarse){
      // Slender, raised bark ridges cross two bole sections. Their faceted lip sits above the
      // interpolated trunk face, so the narrow umber creases survive close camera passes.
      for(let j=0;j<rings;j+=2){
        const next=(j+1)%rings, shown=veteran?3:2;
        const ridge=[];
        for(let k=0;k<=shown;k++){
          const a=positions[k][j],b=positions[k][next],p=between(a,b,.30);
          const ax=axis(ages[k]),dx=p[0]-ax[0],dz=p[2]-ax[2],extent=Math.hypot(dx,dz);
          const skin=offset(p,dx/extent*(.034*radius+.009),0,dz/extent*(.034*radius+.009));
          ridge.push([between(a,b,.10),skin,between(a,b,.44)]);
        }
        for(let k=1;k<ridge.length;k++){
          mesh.quad(ridge[k-1][0],ridge[k][0],ridge[k][1],ridge[k-1][1],BARK,scale(baseColor,1.06));
          mesh.quad(ridge[k-1][1],ridge[k][1],ridge[k][2],ridge[k-1][2],BARK,scale(baseColor,.71));
        }
      }
    }
    const rootCount=veteran?7:tier===1?5:3;
    for(let j=0;j<rootCount;j++){
      const angle=phase+TAU*(j+.21*rng())/rootCount;
      const reach=radius*(1.55+rng()*.63),rise=radius*(.90+rng()*1.25);
      if(!coarse)buttress(mesh,site,angle,radius,reach,rise,tint,j%3!==1&&tier>0);
      if(shade&&j%2===0&&tier>0)shade(z+Math.sin(angle)*reach*.70,lateral+Math.cos(angle)*reach*.70,radius*.73,.66,radius*.35);
    }
    // Coastal veterans often retain a low lateral branch and two asymmetric generations
    // of high limbs. Leaves sit on forked wood, with hanging needles beneath the branch.
    const trunk=t=>{
      if(!ecology)return axis(t);
      let i=1;
      while(i<levels.length-1&&levels[i]<t)i++;
      const a=levels[i-1],b=levels[i];
      return between(axis(a),axis(b),(t-a)/(b-a));
    };
    const count=veteran?9:tier===1?7:5, width=height*((ecology?.168:.21)+.068*rng());
    const asymmetry=phase+.7*rng(), first=(ecology?.34:.17)+.055*rng();
    for(let j=0;j<count;j++){
      const f=j/(count-1),t=j<2 ? first+j*(.075+.05*rng()) : .34+.59*f+(rng()-.5)*.066;
      const arm=trunk(t),az=phase+2.35*j+(rng()-.5)*1.02;
      const dx=Math.cos(az),dz=Math.sin(az),nx=-dz,nz=dx;
      const reach=width*(.72+.38*rng()+.19*Math.cos(asymmetry-az))*(1-.39*f);
      const bend=reach*(rng()-.5)*.30;
      const elbow=offset(arm,dx*reach*.46+nx*bend,-reach*(.012+.094*rng()),dz*reach*.46+nz*bend);
      const end=offset(arm,dx*reach,reach*(.13+.20*rng()),dz*reach);
      if(!card&&(!coarse||j<2))limb(mesh,arm,elbow,end,radius*(.12+.10*(1-f)),tier>0&&!coarse?4:coarse&&ecology&&j===1?2:3,scale(baseColor,.83));
      else if(ecology)uDistantTwig(mesh,arm,end,az,radius*(.12+.10*(1-f)),baseColor);
      // Drooping split fern-like sprays follow the outer branches.
      const light=(tier===0?.91:1.04)+.21*rng();
      const depth=reach*(.49+.12*rng()),drop=reach*(.24+.10*rng());
      const core=ecology&&coarse&&j>=2?between(arm,end,.72):between(elbow,end,.48);
      if(!card&&(!coarse||j<2)){
        const tint=[light*.84,light*.87,light*.79];
        if(ecology)uAttachedSpray(mesh,elbow,az,reach*.49,drop,reach*.24,2,tint,reach*.025,.21);
        else leafFold(mesh,offset(core,dx*reach*.04,-drop*.20,dz*reach*.04),az,
          reach*.55,drop,reach*.24,depth*.29,2,tint,reach*.10);
      }
      const forkSide=j%2?1:-1;
      const fork=offset(end,nx*depth*.57*forkSide,-drop*.14,nz*depth*.57*forkSide);
      const timberFork=!coarse&&veteran&&j%3===0;
      leafLobe(mesh,rng,fork,az+.46*forkSide,reach*((card?.49:.41)+.12*rng()),drop,
        depth,0,light,tier===0?2:3,coarse?1:undefined,ecology?(timberFork?fork:end):null);
      if(tier>0){
        const mate=offset(core,-nx*depth*.56*forkSide,-drop*.56,-nz*depth*.56*forkSide);
        leafLobe(mesh,rng,mate,az-.75*forkSide,reach*.44,drop*.87,depth*.72,0,light*.92,2,coarse?(j%2):2,ecology?core:null);
        // Only a few internal structural branches need timber geometry; foliage already
        // has softly feathered edges and its own per-needle highlights.
        if(timberFork)limb(mesh,elbow,core,fork,radius*.068,3,baseColor);
      }
    }
    if(ecology){
      const crown=trunk(.967);
      for(let j=0;j<(coarse?2:4);j++){
        const w=width*(.32+.094*Math.sin(j*4+phase));
        uAttachedSpray(mesh,crown,phase+2.4*j,w,w*.89,w*.23,2,[.87,1.04,.76],w*.17,.21,coarse);
      }
    }
    for(let j=0;j<(tier===0?2:3);j++){
      const t=.52+j*.17,a=asymmetry+j*2.15,w=width*(.70-j*.13);
      const p=offset(axis(t),Math.cos(a)*w*.22,w*.18,Math.sin(a)*w*.22);
      leafLobe(mesh,rng,p,a,w,w*(.50+.1*rng()),w*.76,0,1.02+.14*rng(),2,2,ecology?trunk(t):null);
    }
  }

  function companion(mesh,rng,z,lateral,size,far,shade,coarse=false) {
    const site=forestSite(z,lateral),base=site.ground(0,0,-.08),ecology=livingEcology();
    const turn=rng()*TAU,d=Math.cos(turn),s=Math.sin(turn);
    if(shade)shade(z,lateral,size*.15,.76,size*.18);
    const kink=offset(base,d*size*.10,size*.34,s*size*.10);
    const fork=offset(kink,-s*size*.11,size*.18,d*size*.11);
    const bark=scale([.34,.29,.208],.77+.38*rng());
    limb(mesh,base,kink,fork,size*(.052+.02*rng()),coarse?3:far?4:5,bark,ecology?site:null);
    const count=far?4:5;
    for(let i=0;i<count;i++){
      const a=turn+2.40*i+(rng()-.5)*.68,dx=Math.cos(a),dz=Math.sin(a);
      const reach=size*((i===0?.15:.34)+.18*rng());
      const at=i%2?kink:fork;
      const joint=offset(at,dx*reach*.49,size*(.16+.10*rng()),dz*reach*.49);
      const end=offset(at,dx*reach,size*(.31+.22*rng()),dz*reach);
      const stem=size*(.029+.009*rng());if(!coarse||i===0)limb(mesh,at,joint,end,stem,coarse&&ecology?2:3,bark);
      else if(ecology)uDistantTwig(mesh,at,end,a,stem,bark);
      const w=size*(.35+.12*rng()),h=w*(.45+.16*rng());
      leafLobe(mesh,rng,end,a,w,h,w*.85,1,1.10+.26*rng(),far?2:3,coarse?1:undefined,ecology?end:null);
      if(!far){
        const inner=offset(joint,-dz*w*.50,-h*.30,dx*w*.50);
        const anchor=coarse&&i!==0?between(at,end,.5):joint;
        leafLobe(mesh,rng,inner,a+1.66,w*.67,h*.73,w*.64,1,.94+.15*rng(),2,coarse?(i%2):2,ecology?anchor:null);
      }
    }
  }

  function fernClump(mesh,rng,z,lateral,size,tile,shade) {
    const rooted=livingEcology(),base=forestSite(z,lateral).ground(0,0,rooted?-.055:.02),az=rng()*TAU;
    if(shade)shade(z,lateral,size*.80,tile===3?.67:.72,size*.32);
    const height=size*(tile===3?.65:.85);
    for(let i=0;i<3;i++){
      const a=az+Math.PI*i/3+(rng()-.5)*.32;
      const rad=size*.15, p=offset(base,Math.cos(a)*rad,height*.73,Math.sin(a)*rad);
      const light=.98+.32*rng();
      const w=size*(.78+.22*rng()),lean=size*(.19+.23*rng()),skew=(rng()-.5)*height*.4;
      const color=[light*.96,light,light*.87];
      if(rooted)uAttachedSpray(mesh,base,a,w,height,lean,tile,color,skew,.27);
      else leafFold(mesh,p,a,w,height,lean,size*.30,tile,color,skew);
    }
  }

  function fern(mesh,rng,z,lateral,size,fronds) {
    const site=forestSite(z,lateral),base=site.ground(0,0,livingEcology()?-.042:.03),turn=rng()*TAU;
    const deep=[.117,.207,.086], middle=[.223,.341,.118], light=[.391,.455,.153];
    for(let i=0;i<fronds;i++){
      const angle=turn+i*2.40+(rng()-.5)*.51;
      const ux=Math.cos(angle),uz=Math.sin(angle),vx=-uz,vz=ux;
      const span=size*(.46+.63*rng()),arch=size*(.43+.36*rng()),droop=.36+.33*rng();
      const p=t=>offset(base,ux*span*t,
        arch*(1.9*t-droop*t*t*1.95)+.07*Math.sin(t*Math.PI),uz*span*t);
      const surfaces=fronds>=6?4:3, tint=.81+rng()*.30;
      for(let j=0;j<surfaces;j++){
        const a=p(j/surfaces),b=p((j+1)/surfaces),next=(j+1)/surfaces;
        const rib=.025*size*(1.13-next);
        const ridgeA=offset(a,vx*rib,0,vz*rib),ridgeB=offset(b,vx*rib*.75,0,vz*rib*.75);
        mesh.quad(a,b,ridgeB,ridgeA,NEEDLES,scale(middle,tint));
        const loc=between(a,b,.47),leafWidth=span*(.17+.13*Math.sin(next*Math.PI))*(1-.64*next);
        for(const side of [-1,1]){
          const leafTip=offset(loc,ux*leafWidth*.72+vx*leafWidth*side,
            leafWidth*(.024+.11*rng()),uz*leafWidth*.72+vz*leafWidth*side);
          const outer=offset(loc,ux*leafWidth*.26+vx*leafWidth*.53*side,
            leafWidth*.10,uz*leafWidth*.26+vz*leafWidth*.53*side);
          const vein=between(loc,leafTip,.56);
          vein[1]+=leafWidth*.14;
          mesh.tri(loc,vein,outer,NEEDLES,scale(deep,tint),scale(light,tint),scale(middle,tint));
          mesh.tri(outer,vein,leafTip,NEEDLES,scale(middle,tint),scale(light,tint),scale(middle,tint));
          mesh.tri(loc,offset(vein,ux*leafWidth*.22,-leafWidth*.1,uz*leafWidth*.22),leafTip,
            NEEDLES,scale(deep,tint),scale(middle,tint),scale(light,tint));
        }
      }
    }
  }

  function bankStone(mesh,rng,z,lateral,shade) {
    const site=forestSite(z,lateral),base=site.base;
    const radius=.37+.58*rng(),rise=radius*(.54+.33*rng()),sides=6,turn=TAU*rng();
    if(shade)shade(z,lateral,radius*1.37,.93,radius*.79);
    const low=[],upper=[];
    for(let i=0;i<sides;i++){
      const a=turn+TAU*i/sides, r=radius*(.80+.19*rng()),dx=Math.cos(a)*r,dz=Math.sin(a)*r*.83;
      low.push(site.groundWorld(dx,dz,-.11));
      upper.push(offset(base,dx*.72,rise*(.63+.23*rng()),dz*.67));
    }
    const crown=offset(base,radius*.14,rise,-radius*.09);
    const slate=[.242,.265,.232],moss=[.302,.344,.154];
    for(let i=0;i<sides;i++){
      const j=(i+1)%sides;
      mesh.quad(low[i],upper[i],upper[j],low[j],STONE,scale(slate,.79+.23*rng()));
      mesh.tri(upper[i],crown,upper[j],STONE,blend(slate,moss,.36+.45*rng()),moss,slate);
    }
  }

  function deadfall(mesh,rng,z,lateral){
    const site=forestSite(z,lateral),a=rng()*TAU,d=Math.cos(a),e=Math.sin(a);
    const reach=1.35+rng()*2.2,r=.13+rng()*.24;
    const foot=site.ground(-d*reach*.52,-e*reach*.52,r*.5);
    const hinge=site.ground(-d*reach*.14,-e*reach*.14,r*1.12);
    const tip=site.ground(d*reach*.51,e*reach*.51,r*.48);
    limb(mesh,foot,hinge,tip,r,6,[.26,.23,.17]);
    const fork=site.ground(d*reach*.11-e*.31,e*reach*.11+d*.31,r*1.14);
    limb(mesh,hinge,between(hinge,fork,.54),fork,r*.44,4,darkBark);
  }

  // The torn crown of a wind-thrown redwood marks a hollow without covering its
  // playable aperture. Build only in the contact's own streamed cell: no new
  // colliders, global landmark list, seed consumption, or per-frame geometry.
  function windthrow(mesh,rng,o,shade) {
    const z=o.z+3.0, left=o.i===2 || rng()<.62, sign=left?-1:1;
    const x=left?-(7.6+rng()*1.5):uTrailCreek(z)[1]+.9+rng()*1.1;
    const foot=forestSite(z,x),base=foot.ground(0,0,-.17),h=8.1+rng()*3.8;
    const r=1+rng()*.49,turn=rng()*TAU,facets=13, lean=left?1:-1;
    const ring=[],crown=[],ends=[];
    for(let j=0;j<facets;j++){
      const a=turn+j*TAU/facets;
      const seam=.95+.10*Math.sin(5*a+.6)+.08*Math.sin(3*a);
      const tear=.45+.40*Math.sin(a+.7)+.13*Math.cos(3*a);
      const height=h*(.59+.29*tear)+h*(j%3===0?.12+.11*rng():-.07*rng());
      const dx=Math.cos(a),dz=Math.sin(a);
      const p=(t,rad,dy)=>offset(base,lean*(.17*t+.52*t*t)*r+dx*rad*seam,dy,dz*rad*seam+.22*t*t*r);
      const lower=p(0,1.43*r,0);
      if(livingEcology())lower[1]=Math.min(lower[1],sceneryBank.world(lower[0],lower[2],z,x,-.18)[1]);
      ring.push([lower,p(.21,1.04*r,h*.16),p(.66,.83*r,h*.56),p(1,.70*r,height)]);
      crown.push(p(1,.48*r,height-.22*r));
      ends.push(p(1,.25*r,height*.83));
    }
    const inside=offset(base,lean*r*.5,h*.45,.09);
    for(let i=0;i<facets;i++){
      const j=(i+1)%facets,A=ring[i],B=ring[j],k=.92+.17*Math.sin(i*2.7+.3);
      // Caramel heartwood is confined to the fracture; wet exterior bark stays dark.
      for(let t=0;t<3;t++)mesh.quad(A[t],A[t+1],B[t+1],B[t],BARK,scale([.27,.184,.128],k));
      mesh.quad(A[3],crown[i],crown[j],B[3],0,scale([.57,.412,.255],k));
      mesh.quad(crown[i],ends[i],ends[j],crown[j],BARK,scale([.46,.292,.155],k));
      mesh.tri(ends[i],inside,ends[j],BARK,scale([.245,.164,.099],k));
      if(i%3===1){
        const ridge=between(crown[i],crown[j],.32);
        const point=offset(ridge,-Math.cos(turn+i*TAU/facets)*r*.08,h*(.04+.052*rng()),0);
        mesh.tri(A[3],point,ridge,0,scale([.67,.493,.305],k));
      }
    }
    if(shade)shade(z,x,r*2.05,.73,1.6*r);
    for(let i=0;i<5;i++){
      const ang=turn+i*TAU/5;
      buttress(mesh,foot,ang,r,1.9*r+rng()*.7,1.4*r,.87+.23*rng(),i!==2);
    }
    // A surviving fork leans over clear air. Its end stops high and short of centre
    // rather than forming an artificial arch or inviting a collision.
    const tipZ=rng()*1.9-1.6;
    const origin=offset(base,0,h*.56,0),knee=offset(origin,lean*2.14,h*.17,-.55);
    const outer=offset(knee,lean*2.65,h*.065,tipZ);
    limb(mesh,origin,knee,outer,.39*r,7,[.35,.245,.164]);
    const split=between(knee,outer,.64);
    limb(mesh,knee,offset(split,lean*.12,.75,-.2),offset(split,lean*.84,1.48,-.64),.14*r,5,[.39,.287,.174]);
    // Shelf fungi grow out from the shaded, camera-facing side of the stump; their
    // layered pale rims give a centimetre-scale reference beside the towering bole.
    for(let i=0;i<7;i++){
      const level=(.12+.05*i+.02*rng())*h,az=-1.52+.58*Math.sin(i*1.6),radius=r*(.99-.20*level/h);
      const dx=Math.cos(az),dz=Math.sin(az),w=r*(.19+.23*rng());
      const pivot=offset(base,radius*dx+lean*.12,level,radius*dz);
      const edge=[],mid=[];
      for(let j=0;j<=7;j++){
        const a=-1.52+3.04*j/7,l=Math.cos(a)*w,s=Math.sin(a)*w;
        edge.push(offset(pivot,dx*l-dz*s,-.035-w*.18*Math.cos(a),dz*l+dx*s));
        mid.push(offset(pivot,dx*l*.83-dz*s*.91,.013-w*.11*Math.cos(a),dz*l*.83+dx*s*.91));
      }
      for(let j=0;j<7;j++){
        mesh.tri(pivot,mid[j],mid[j+1],0,[.394,.292,.181]);
        mesh.quad(mid[j],edge[j],edge[j+1],mid[j+1],0,[.667,.558,.380]);
      }
    }
  }

  function trees(mesh,index,seed,shade,coarse){
    const rng=stream(Math.imul(index+307,0x68e31da5)^(seed|0)),start=index*16;
    const station=()=>start+1+rng()*14;
    const heroZ=station(),group=Math.floor((index+2)/4);
    // Compact successive groups around a single bank. Across the adjoining clearing,
    // a different silhouette farther out retains the sense of forest continuing downhill.
    const leftGrove=Math.sin(group*2.21+.53)>.02 || (heroZ>-15&&heroZ<112) || (heroZ>322&&heroZ<445);
    const heroSide=leftGrove?-1:1, gutter=creekEdges(heroZ)[1];
    const heroX=heroSide<0 ? -(8.8+rng()*7.8) : gutter+2.9+rng()*6.0;
    redwood(mesh,rng,heroZ,heroX,2,shade,coarse);
    const midZ=station(),midX=leftGrove?creekEdges(midZ)[1]+3.0+rng()*6.9:-(10.4+rng()*8.8);
    redwood(mesh,rng,midZ,midX,1,shade,coarse);
    // Far trees occupy three distinct depth lanes. A periodic shift prevents rows
    // of evenly spaced boles lining up with the rider or repeating at each chunk edge.
    for(let i=0;i<3;i++){
      const z=station(),sign=i===0?-1:i===1?1:(rng()<.54?-1:1);
      const distance=24+i*7+rng()*10+4*Math.sin(index*.61+i);
      redwood(mesh,rng,z,sign*distance,0,shade,coarse);
    }
    // A lower canopy of bigleaf maple and alder fills the band between redwood crowns
    // and creek bank. Some grow in pairs on the alluvial slope; others lean over the bank.
    for(let i=0;i<3;i++){
      const z=station(),outer=creekEdges(z)[1];
      const lateral=i===0?-(10.4+rng()*5.4):i===1?outer+3.1+rng()*5.4:
        (rng()<.61?-1:1)*(24+rng()*11);
      companion(mesh,rng,z,lateral,(i===2?10:7.8)+rng()*(i===2?9.8:6.5),i===2,shade,coarse);
    }
    return {rng,station};
  }
  globalThis.uForestDistance=(mesh,index,seed)=>trees(mesh,index,seed,null,true);

  return function uForestChunk(mesh,index,seed,shadows=null,crowns=null) {
    mesh.crowns=crowns;
    const shade=shadows ? bankShadowPainter(shadows) : null;
    const {rng,station}=trees(mesh,index,seed,shade,false),start=index*16;
    for(let i=0;i<14;i++){
      const z=station(),[inner,outer]=creekEdges(z);
      let lateral;
      if(i<6) lateral=-(6.78+rng()*5.3);
      else if(i<9 && inner>8.35) lateral=6.55+(inner-6.79)*rng()*.59;
      else if(i<12) lateral=outer+.70+rng()*3.0;
      else lateral=i%2?-(12+rng()*9):outer+4+rng()*9;
      const size=i<11?.73+rng()*.78:1.22+rng()*.92;
      if(i<3||i===7) fern(mesh,rng,z,lateral,size,4);
      else fernClump(mesh,rng,z,lateral,size,i<12?3:1,shade);
    }

    const stoneZ=station();
    bankStone(mesh,rng,stoneZ,creekEdges(stoneZ)[1]+.73+rng()*.78,shade);
    // Keep detail off the lane and use a separate stream so existing trees do not move.
    const extra=stream(Math.imul(index+913,631497527)^(seed|0));
    const patch=start+3+extra()*9, side=extra()<.66?-1:1;
    const edge=(z,gap)=>side<0?-7.3-gap:creekEdges(z)[1]+.95+gap;
    for(let i=0;i<4;i++){
      const dz=(extra()-.5)*5,z=patch+dz,x=edge(z,.45+extra()*2.6);
      if(i<2)fern(mesh,extra,z,x,.60+extra()*.57,3);
      else fernClump(mesh,extra,z,x,.40+extra()*.51,3,null);
    }
    const fall=start+3+extra()*10;
    if(extra()<.81)deadfall(mesh,extra,fall,edge(fall,.25+extra()*2.5));
    // The stream edge grows at the visible water line, not at an invisible middle bank.
    const reed=stream(Math.imul(index+417,0x68e31da5)^(seed|0)),planted=livingEcology();
    for(let i=0;i<5;i++){
      const z=station(),[inner,outer]=uTrailCreek(z);
      const x=i<2?inner-.34-reed()*.32:outer+.24+reed()*.84;
      if(x<6.57)continue;
      const base=planted?sceneryBank(z,x):uPoint(z,x,terrainFloor(z,x)-.22),greens=[[.216,.282,.132],[.322,.381,.180],[.166,.216,.104]];
      for(let j=0;j<5;j++){
        const a=reed()*TAU,r=(.17+reed()*.46),h=.18+reed()*.45,dx=Math.cos(a)*r,dz=Math.sin(a)*r;
        const p=planted?sceneryBank.world(base[0]+dx*.24,base[2]+dz*.24,z,x,-.04):offset(base,dx*.24,0,dz*.24);
        const mid=offset(p,dx*.27,h*.67,dz*.27),tip=offset(p,dx,h,dz);
        const w=.026+r*.045,d=Math.hypot(dx,dz),nx=-dz/d*w,nz=dx/d*w;
        const a1=offset(mid,nx*.64,0,nz*.64),a2=offset(mid,-nx*.64,0,-nz*.64);
        // Share the entire fold edge, so the two blade halves stay joined in profile.
        if(planted)mesh.tri(p,a1,a2,NEEDLES,greens[2],greens[j%3],greens[0]);
        else mesh.tri(offset(p,nx,0,nz),mid,offset(p,-nx,0,-nz),NEEDLES,greens[2],greens[j%3],greens[0]);
        mesh.tri(a1,tip,a2,NEEDLES,greens[j%3],greens[1],greens[0]);
      }
    }
    const opening=contacts.find(o=>o.kind==='hole'&&Math.floor(o.z/16)===index);
    if(opening)windthrow(mesh,stream((seed^Math.imul(opening.i+371,1103515245))>>>0),opening,shade);
    mesh.crowns=null;
  };
})();
globalThis.uForestChunk = uForestChunk;
