// Decorative vertices follow the camera-visible facets, including the opposite
// diagonals on left and right. Collision and the riding line are independent.
const uDetailTread=(()=>{
  const cells=new Map();
  let route,plan,revision,offset,first,window,bank;
  function row(z,side,hole) {
    const edge=side*uTrailEdge(z,side),lip=hole&&Math.abs(z-hole.z)<=(hole.length??2.9)*U_TRAIL_HOLE_SCALE+1e-8
      ? hole.x+uTrailLipOffset(hole,z,side) : 0;
    const fractions=hole?[0,.035,.10,.19,.33,.53,.74,1]:[0,.25,.5,.75,1];
    const points=fractions.map(f=>{
      const x=lip+(edge-lip)*f;
      return uPoint(z,x,hole?uMouthSurface(hole,z,side,x,f):uTreadHeight(z,x));
    });
    return side<0?points.reverse():points;
  }
  function height(p,a,b,c) {
    const u=a[0]-c[0],v=b[0]-c[0],w=a[2]-c[2],q=b[2]-c[2],d=u*q-v*w;
    if(Math.abs(d)<1e-9)return null;
    const x=p[0]-c[0],z=p[2]-c[2],i=(q*x-v*z)/d,j=(u*z-w*x)/d,k=1-i-j;
    return Math.min(i,j,k)<-1e-7?null:a[1]*i+b[1]*j+c[1]*k;
  }
  return function(z,x,lift=0){
    const bio=activeRoute.biome;
    if(route!==activeRoute||plan!==bio||revision!==bio?.rev||offset!==activeRoute.biomeOffset||
       first!==bio?.epochs?.[0]||window!==activeRoute.contacts){
      cells.clear();route=activeRoute;plan=bio;revision=bio?.rev;offset=route.biomeOffset;
      first=bio?.epochs?.[0];window=route.contacts;
    }
    const index=Math.floor(z/SCENE_CHUNK),p=uPoint(z,x);
    if(!cells.has(index)){
      if(cells.size>=6)cells.delete(cells.keys().next().value);
      const hole=uTrailHole(index);
      cells.set(index,{hole,stations:uTrailIntervals(index,hole),rows:[[],[]]});
    }
    const {hole,stations,rows}=cells.get(index);
    let k=1;
    while(k<stations.length-1&&stations[k]<z)k++;
    for(let pass=0;pass<(hole||Math.abs(x)<.10?2:1);pass++){
      const side=(x<0?-1:1)*(pass?-1:1),list=rows[side<0?0:1];
      const a=list[k-1]??=row(stations[k-1],side,hole),b=list[k]??=row(stations[k],side,hole);
      for(let j=0;j<a.length-1;j++){
        const y=height(p,a[j],b[j],b[j+1])??height(p,a[j],b[j+1],a[j+1]);
        if(y!==null){p[1]=y+lift;return p;}
      }
    }
    if(Math.abs(x)>4.4&&typeof uNaturalBank==='function')return (bank??=uNaturalBank())(z,x,lift);
    p[1]+=uTreadHeight(z,x)+lift;
    return p;
  };
})();

// Mesh-space accessories for the fallen-redwood course. Local Y is up.
(() => {
  const TAU = Math.PI * 2;
  const scaleColour = (c, k) => c.map(v => Math.min(1, v * k));
  const mixColour = (a, b, t) => a.map((v, i) => v * (1 - t) + b[i] * t);
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const unit = a => { const length = Math.hypot(...a) || 1; return a.map(v => v / length); };
  const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];

  // A continuous tapered, faceted limb. Normals and colours run around the bark.
  function limb(mesh, points, radii, material, colour, sides = 7, cutColour) {
    let last;
    points.forEach((p, i) => {
      const along = unit(sub(points[Math.min(i+1, points.length-1)], points[Math.max(0,i-1)]));
      const reference = Math.abs(along[1]) > 0.9 ? [1,0,0] : [0,1,0];
      const right = unit(cross(along, reference)), up = cross(along, right);
      const ring = Array.from({length:sides}, (_, j) => {
        const a = TAU*j/sides + 0.25;
        return p.map((v, axis) => v + radii[i]*(Math.cos(a)*right[axis] + Math.sin(a)*up[axis]));
      });
      if (last) for (let j = 0; j < sides; j++) {
        const k = (j+1)%sides;
        mesh.quad(last[j],last[k],ring[k],ring[j],material,scaleColour(colour,0.82+0.21*Math.sin(j*3.1+i*.36)));
      }
      if (i===0) for (let j=0;j<sides;j++) mesh.tri(p,ring[(j+1)%sides],ring[j],material,cutColour||colour);
      if (i===points.length-1) for (let j=0;j<sides;j++) mesh.tri(p,ring[j],ring[(j+1)%sides],material,cutColour||colour);
      last = ring;
    });
  }

  // Coloured latitude bands give the perched bird its cap, cheek and belly markings.
  function oval(mesh, point, radii, colour, material, slices = 8, stacks = 5) {
    const rings = [];
    for (let i=1;i<stacks;i++) {
      const t = Math.PI*i/stacks - Math.PI/2, s = Math.sin(t), r = Math.cos(t);
      rings.push(Array.from({length:slices}, (_,j) => {
        const a=TAU*j/slices;
        return [point[0]+radii[0]*r*Math.cos(a),point[1]+radii[1]*s,point[2]+radii[2]*r*Math.sin(a)];
      }));
    }
    const band = i => typeof colour === 'function' ? colour(i/stacks) : colour;
    const bottom=add(point,[0,-radii[1],0]),top=add(point,[0,radii[1],0]);
    for (let j=0;j<slices;j++) {
      const k=(j+1)%slices;
      mesh.tri(bottom,rings[0][j],rings[0][k],material,band(0));
      for (let i=0;i<rings.length-1;i++)
        mesh.quad(rings[i][k],rings[i][j],rings[i+1][j],rings[i+1][k],material,band(i+1));
      mesh.tri(top,rings[rings.length-1][k],rings[rings.length-1][j],material,band(stacks-1));
    }
  }

  // Dry species, stains and fine veins are carried by the albedo; the three
  // strips here supply real torsion, lifted tips and a fold along the midrib.
  const pigments=[[.80,.72,.61],[.92,.86,.72],[.64,.59,.53],[.94,.76,.62],
    [.76,.77,.62],[.99,.91,.72],[.62,.65,.56]];
  function leaf(mesh,project,colour,variant,curl,lean){
    const rowCount=3,c=variant%2,r=Math.floor(variant/2),rows=[];
    const broad=variant<2?.92:variant===2?.90:.83;
    for(let i=0;i<=rowCount;i++){
      const v=i/rowCount,along=.5-v,arch=Math.sin(Math.PI*v),points=[];
      for(let j=0;j<=2;j++){
        const u=j/2,q=2*u-1;
        const tip=.072*Math.pow(Math.abs(2*v-1),3)*(.64+.36*curl);
        const midrib=.072*arch*(1-Math.abs(q));
        const curlSide=(q*lean+1)*.5;
        const bend=arch*Math.abs(q)*(.035+.22*curlSide*curl);
        const y=.011+tip+midrib+bend+.045*q*(v-.5)*lean;
        const x=(u-.5)*broad +.054*Math.sin(v*Math.PI)*lean+.048*q*curl*v;
        const z=along*(1.09+.055*curl)+.053*q*(1-v)*lean;
        const point=project(x,y,z);
        point[3]=(c+.004+.992*u)*.5;point[4]=(r+.004+.992*v)*.5;
        const shade=(.87+.10*(1-Math.abs(q))+.055*q*lean)*(1-.11*arch*(1-curlSide)*Math.abs(q));
        points.push({p:point,c:scaleColour(colour,shade)});
      }
      rows.push(points);
    }
    for(let i=0;i<rowCount;i++)for(let j=0;j<2;j++){
      const a=rows[i][j],b=rows[i][j+1],c=rows[i+1][j+1],d=rows[i+1][j];
      mesh.tri(a.p,b.p,c.p,11,a.c,b.c,c.c);mesh.tri(a.p,c.p,d.p,11,a.c,c.c,d.c);
    }
  }

  // Cosmetic litter fades out towards bare rock, open reef and mineral flats.
  // The actual leaf hazards always get the full set of readable folded blades.
  const debris=[1,.79,.64,.18,1,.58,0,.19,.68,.24,.53,.34,0,0,0,0,0];
  function ecology(z){
    const f=typeof biomeField==='function'?biomeField(activeRoute,z):null;
    if(!f)return [0,1];
    return [f[2]>.5?f[1]:f[0],debris[f[0]]+(debris[f[1]]-debris[f[0]])*f[2]];
  }
  function needleDebris(mesh,z,x,size,angle,height,id){
    const c=id===6?[.455,.324,.225]:id===7?[.296,.271,.212]:[.255,.268,.185];
    const x2=Math.cos(angle)*size*.6,z2=Math.sin(angle)*size*.6;
    const root=uDetailTread(z-z2,x-x2,height*.6),middle=uDetailTread(z+z2*.21,x+x2*.20,height+.009);
    const top=uDetailTread(z+z2,x+x2,height+.019);
    const w=uDetailTread(z+z2*.22+x2*.095,x+x2*.2-z2*.09,height);
    mesh.tri(root,w,middle,7,c,scaleColour(c,.85),c).tri(middle,w,top,7,c,c,scaleColour(c,1.21));
  }
  function groundedLeaf(mesh,z,x,size,angle,height,colour,strongFold,contact=false){
    const c=Math.cos(angle),s=Math.sin(angle);
    const key=Math.floor(Math.abs(137.4*z+331.3*x+24.7*angle));
    const [biome]=ecology(z);
    if(!contact && !debris[biome])return;
    // Keep an entire leaf on the top surface instead of stretching its outer
    // vertices down the steep return of the bark. Preserve the contact region.
    const side=Math.sign(x)||1,edge=uTrailEdge(z,side)-size*.78;
    if(Math.abs(x)>edge)x=side*(edge-(contact?0:.74)*(Math.abs(x)-edge));
    if(!contact&&[3,7,8,9].includes(biome)){needleDebris(mesh,z,x,size,angle,height,biome);return;}
    const variant=key%4,lean=key%7<3?-1:1;
    if(biome){
      if(!contact&&biome!==4)size*=.66;
      const tone=biome===13?[.66,1.07,.72]:biome===6||biome>=14?[.67,.43,.28]:[.59,.66,.55];
      colour=mixColour(colour,tone,biome===4?.12:contact?.45:.66);
    }
    const curl=(.44+.43*(key%97)/96)*(strongFold?1.18:.82);
    const fold=y=>Math.max(0,y-.074)*.68;
    leaf(mesh,(lx,y,lz)=>uDetailTread(z+(lx*s+lz*c)*size,x+(lx*c-lz*s)*size,height+fold(y)*size),
      colour,variant,curl,lean);
    // Small crumpled fragments settle beneath the clear top blades. The original
    // sampling stream remains available to other props generated in this same cell.
    if(key%5===0){
      const theta=angle+.73+(key%11)*.19,cs=Math.cos(theta),sn=Math.sin(theta),k=size*.48;
      const bx=x+.23*size*lean,bz=z-.21*size;
      leaf(mesh,(lx,y,lz)=>uDetailTread(bz+(lx*sn+lz*cs)*k,bx+(lx*cs-lz*sn)*k,.004+fold(y)*k),
        scaleColour(colour,.64),key%3===0?1:3,curl*.79,-lean);
    }
  }

  function drift(mesh, from, until, rng) {
    // Stratified sampling keeps the density consistent across streamed chunk boundaries.
    for(let z=from+.33;z<until;z+=.66) {
      const width=leafBankWidth(z),side=leafBankSide(z);
      if (width<.19) continue;
      const count=Math.ceil(width*2.1);
      const wet=groveDampness(z);
      for(let j=0;j<count;j++){
        const inward=width*(j+rng())/count;
        const x=side*(TRACK_HALF-.12-inward);
        const tone=mixColour(pigments[(rng()*pigments.length)|0],[.44,.43,.36],wet*.62);
        const size=.26+rng()*.37+(1-inward/width)*.14;
        // The contacts upload shares the exact deterministic stream while
        // deferring cosmetic leaf meshes into their own fadeable draw.
        const station=z+(rng()-.5)*.49,angle=rng()*TAU,height=.006+rng()*.005;
        const [,density]=ecology(station);
        if(mesh&&((j+Math.floor(station*41))%17)/17<density)groundedLeaf(mesh,station,x,size,angle,height,tone,j%3===0);
      }
    }
  }

  function contactLeaves(mesh,o,rng) {
    for(let i=0;i<34;i++){
      const a=TAU*rng(),r=Math.sqrt(rng());
      const z=o.z+Math.sin(a)*r*1.45,x=o.x+Math.cos(a)*r*o.r*.95;
      const tone=mixColour(pigments[(rng()*pigments.length)|0],[.48,.43,.35],groveDampness(z)*.64);
      groundedLeaf(mesh,z,x,.29+rng()*.38,rng()*TAU,.008+rng()*.011,tone,i%2===0,true);
    }
  }

  function branch(mesh,o) {
    const [biome]=ecology(o.z),bare=!debris[biome],submerged=biome===13;
    const bark=submerged?[.217,.266,.192]:bare?[.299,.204,.137]:[.36,.205,.105];
    const wood=bare?[.76,.604,.394]:[.67,.43,.21],p=(u,dz,dy)=>{
      const x=o.x+(u*2-1)*o.r;
      return uDetailTread(branchZ(o,x)+dz,x,dy);
    };
    const t=[0,.12,.25,.38,.50,.63,.75,.88,1];
    const radius=t.map(u=>.035+.19*u+.053*Math.sin(Math.PI*u));
    const spine=t.map((u,i)=>p(u,0,radius[i]*.80+.035*Math.sin(u*Math.PI*2)**2));
    // Branch roots, lichen and split sapwood all attach to the same bent
    // segments. Only the vertical profile changes relative to the contact.
    const joint=(u,lift=0)=>{
      const i=t.findIndex(v=>v>=u),f=(u-t[i-1])/(t[i]-t[i-1]);
      const q=mixColour(spine[i-1],spine[i],f);
      q[1]+=lift*(radius[i-1]+f*(radius[i]-radius[i-1]));
      return q;
    };
    limb(mesh,spine,radius,1,bark,9,wood);
    const fork=[joint(.46),p(.50,-.20,.37),p(.62,-.54,.51),p(.68,-.68,.62)];
    limb(mesh,fork,[.095,.071,.036,.012],1,bark,6,wood);
    limb(mesh,[mixColour(fork[1],fork[2],.54),p(.55,-.56,.63),p(.56,-.63,.69)],[.038,.021,.006],1,bark,5,wood);
    limb(mesh,[joint(.78),p(.87,.15,.41),p(.93,.22,.46)],[.08,.044,.014],1,bark,6,wood);
    limb(mesh,[joint(.21),p(.17,.18,.20),p(.13,.25,.23)],[.055,.031,.009],1,bark,5,wood);
    if(!bare)for(const u of [.55,.69,.84]){
      oval(mesh,joint(u,.88),[.12+.05*u,.055,.18], [.24,.31,.12],3,6,3);
    }
    // A ridge of exposed sapwood catches light on the thick end of the fallen bough.
    limb(mesh,[joint(.69,.86),joint(.80,.98),joint(.91,.86)],[.014,.028,.012],1,wood,4);
  }

  function chickadee(mesh) {
    const foot=uNaturalBank()(26.0,-7.95,-.22);
    const anchor=uPoint(24.2,-6.10,1.95),bird=(x,y,z)=>add(anchor,[x,y,z]);
    anchor[1]=Math.max(anchor[1],foot[1]+1.92);
    const twig=[.38,.29,.18],beak=[.13,.14,.12],cap=[.16,.19,.19],cheek=[.90,.84,.69];
    const perch=[foot,bird(-1.32,-1.34,.66),bird(-.72,-.56,.28),bird(-.31,-.045,0),bird(.44,-.06,0),bird(.91,.03,-.08)];
    limb(mesh,perch,[.18,.12,.075,.061,.042,.014],1,twig,7);
    limb(mesh,[perch[2],bird(-.96,-.14,.16),bird(-.94,.09,.13)],[.045,.019,.009],1,twig,6);
    limb(mesh,[mixColour(perch[2],perch[3],.48),bird(-.28,-.18,.40),bird(-.13,-.08,.49)],[.04,.022,.006],1,twig,5);
    for(const x of [-.08,.11]) {
      limb(mesh,[bird(x,.24,0),bird(x-.017,.018,.02),bird(x+.03,-.09,.025)],[.019,.015,.009],1,beak,5);
      limb(mesh,[bird(x-.017,.018,.02),bird(x+.046,-.074,-.07)],[.014,.006],1,beak,5);
    }
    oval(mesh,bird(0,.40,0),[.39,.257,.197],t=>t<.42?[.78,.60,.39]:t<.66?[.54,.56,.47]:[.32,.37,.36],3,12,7);
    for(const side of [-1,1]) {
      oval(mesh,bird(-.12,.46,side*.148),[.29,.109,.072],[.30,.37,.38],3,10,5);
      limb(mesh,[bird(-.31,.43,side*.165),bird(-.72,.30,side*.072)],[.089,.018],3,[.27,.33,.31],6);
      limb(mesh,[bird(-.19,.47,side*.208),bird(-.37,.43,side*.165)],[.013,.005],3,[.67,.67,.55],5);
    }
    oval(mesh,bird(.26,.64,-.018),[.204,.193,.173],t=>t>=.60?cap:t>.23?cheek:[.31,.26,.18],3,12,7);
    oval(mesh,bird(.358,.51,-.062),[.122,.094,.129],[.18,.20,.18],3,8,5);
    for(const side of [-1,1]) {
      oval(mesh,bird(.338,.666,side*.136-.018),[.035,.035,.021],[.055,.064,.057],3,7,5);
      oval(mesh,bird(.348,.675,side*.150-.018),[.010,.009,.006],[.90,.84,.66],3,5,3);
    }
    limb(mesh,[bird(.413,.628,-.030),bird(.564,.613,-.060)],[.066,.006],3,beak,6);
  }

  function propsChunk(mesh,index,seed,part="all") {
    const from=index*16,until=from+16,rng=stream(seed^Math.imul(index+1,0x297a2d39));
    const living=typeof uWorldContact==='function'&&uJourneyArt(activeRoute);
    if(living){
      if(part!=='contacts')uWorldLitter(mesh,from,until,rng);
    }else drift(part==='contacts'?null:mesh,from,until,rng);
    if(part!=='contacts'&&from<=24.2&&24.2<until&&typeof uNaturalBank==='function'&&
       (living?biomeId(activeRoute,24.2)===0:[0,1,2,4,5,7,10].includes(ecology(24.2)[0])))chickadee(mesh);
    if(part==='decor')return;
    for(const o of contacts) {
      if(o.z<from || o.z>=until)continue;
      // Fixed courses keep their original seed, contacts and scenery. Use
      // the Redwood material set on their existing obstacles.
      if(typeof uWorldContact==='function')uWorldContact(mesh,o,living?biomeId(activeRoute,o.z):0,seed);
      else if(o.kind==='leaf')contactLeaves(mesh,o,rng);
      else if(o.kind==='branch')branch(mesh,o);

    }
  }

  function drop(mesh,p,r,colour) {
    const top=add(p,[0,1.22*r,0]),bottom=add(p,[0,-.86*r,0]);
    const ring=Array.from({length:6},(_,j)=>add(p,[.60*r*Math.cos(TAU*j/6),-.16*r,.60*r*Math.sin(TAU*j/6)]));
    for(let j=0;j<ring.length;j++){
      const k=(j+1)%ring.length,base=scaleColour(colour,.56+.064*j);
      mesh.tri(top,ring[k],ring[j],8,colour,base,base);
      mesh.tri(bottom,ring[j],ring[k],8,scaleColour(colour,.64),base,base);
    }
  }

  function effectsMesh(kind) {
    const mesh=new UMesh(),water=[.76,.86,.81];
    if(/^leaf[1-3]?$/.test(kind)){
      const variant=kind==='leaf'?0:Number(kind.slice(-1));
      leaf(mesh,(x,y,z)=>[x,y,z],pigments[[1,3,5,4][variant]],variant,.82+.12*(variant%2),variant%2?-1:1);
    }
    if(kind==='droplet') drop(mesh,[0,0,0],.49,water);
    if(kind==='chip') {
      limb(mesh,[[-.48,0,-.10],[.12,.12,.04],[.52,.068,.12]],[.018,.12,.012],1,[.65,.42,.18],5,[.75,.56,.30]);
    }
    if(kind==='shadow'){
      const steps=28, bands=[[0,1],[.50,.87],[.80,.43],[1,0]];
      const ring=(r,k)=>[r*Math.cos(TAU*k/steps),0,r*Math.sin(TAU*k/steps)];
      for(let j=0;j<steps;j++){
        const k=(j+1)%steps;
        mesh.tri([0,0,0],ring(.50,k),ring(.50,j),0,[1,1,1],[.87,.87,.87],[.87,.87,.87]);
        for(let i=1;i<bands.length-1;i++){
          const [a,ca]=bands[i],[b,cb]=bands[i+1],A=[ca,ca,ca],B=[cb,cb,cb];
          mesh.tri(ring(a,j),ring(a,k),ring(b,k),0,A,A,B);
          mesh.tri(ring(a,j),ring(b,k),ring(b,j),0,A,B,B);
        }
      }
    }
    if(kind==='dust'){
      mesh.tri([-.49,-.13,-.31],[.40,-.07,-.19],[.12,.47,.12],8,[.52,.40,.25],[.60,.45,.28],[.48,.35,.21]);
      mesh.tri([-.24,-.04,.26],[.44,-.13,.14],[.04,.38,-.16],8,[.50,.38,.26],[.58,.44,.28],[.43,.31,.20]);
    }
    return mesh;
  }
  globalThis.uPropsChunk=propsChunk;
  globalThis.uEffectsMesh=effectsMesh;
})();
