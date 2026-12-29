/* Instanced scenery from the editable habitat board. Stored in physical metres.
 * A site owns an anchor and a silhouette, never a camera-dependent random stream.
 * The same authored silhouette stays in view all the way past the rider. */
const UWild=(()=>{
  const {C,S,tau,offset,mix,tint,Form}=UBForm;
  const bank=uNaturalBank(true);
  const caches=new WeakMap();
  const white=[1,1,1];
  // Fern clumps keep the footprint of the sculpture. Three-dimensional
  // rachides break the silhouette between the textured fans at eye level.
  function fernFan(lod){
    const m=new UMesh(184),g=new Form(m,stream(6643),lod===0),base=[0,-.038,0];
    for(let i=0;i<4+lod;i++){
      const a=i*2.39996,h=.34+.17*C(a*.65)**2,w=.58+.14*S(a*1.72);
      uAttachedSpray(m,base,a,w,h,.51-.059*i,4,[.73,.99,.73],.14*C(a*2.1),.29,!lod);
    }
    if(lod)for(let i=0;i<=lod;i++){
      const a=i*2.39996+.61;
      UBForm.frond(g,base,a,.81+.18*C(a),.73+.39*S(a),[.18,.34,.056],[.59,.77,.13],5+lod,.11);
    }
    return m;
  }
  function palmFan(m,lod,p){
    // The top ring of the existing leaning palm locates the crown.
    // Fold each pinnate frond down its midrib, then curl the tip.
    const steps=2+lod;
    for(let j=0;j<7+lod*2;j++){
      const a=2.39996*j,b=1.89+.31*S(j*1.24),length=2.41+.97*C(j*.79);
      let prev;
      for(let k=0;k<=steps;k++){
        const t=k/steps,dx=length*t,dz=.31*t*t;
        const y=(b+.13*j)*t-3.59*t*t+.92*S(t*2.54);
        const strip=[-1,0,1].map(s=>{
          const d=dz+s*(.28+.47*S(t*2.47));
          const q=offset(p,dx*C(a)-d*S(a),y-Math.abs(s)*.31,dx*S(a)+d*C(a));
          q.push((799+141*s)/640,(1875-262*t)/640);
          return q;
        });
        if(prev)for(let u=0;u<2;u++)m.quad(prev[u],strip[u],strip[u+1],prev[u+1],10.125,
          [.91+.27*t,.93+.17*t,.71+.09*t]);
        prev=strip;
      }
    }
  }
  // Fit a growth to an exposed vertex on the actual sculpture. A local
  // attachment follows the host through every instance scale and rotation.
  // Never inflate or replace the silhouette as the player comes closer.
  const growths={
    matriarch:['bracket',1.33,0],maple:['bracket',.64,0],mangrove:['bracket',.78,0],
    jellycap:['bracket',.84,7.514,[.79,.73,1.48]],willow:['fern',.94,3],
    serac:['spar',2.24,7.163],slate:['talus',1.31,0,[.72,.79,.78]],basalt:['basalt',1.63,0],
    mesa:['talus',1.73,0,[1.1,.61,.53]],tables:['sponge',.85,28.125]
  };
  function finishModel(m,key,points,mat,sockets,g,limit){
    const form=growths[key],salt=key==='salt';
    if(key==='aspen'&&sockets.length){
      // Only the landmark birches need individual bracts. One short
      // hanging spray fills the same role on the many smaller trees.
      const [x,y,z,,,a]=sockets.reduce((l,r)=>l[1]<r[1]?l:r);
      const tip=[x+.26*C(a),y-.64,z+.26*S(a)];
      uTreeTwig(m,[x,y,z],tip,a,.034,[.43,.34,.17]);
      uAttachedSpray(m,tip,a,.49,-.38,.29,8,[1.09,1.14,.91],-.17,.17);
      g.sweep([tip,offset(tip,.036,-.32,0),offset(tip,.1,-.53,.036)],[.018,.081,.013],
        [.48,.27,.11],3,4,[.85,.61,.22],false);
      return;
    }
    if(!form&&!salt)return;
    const tree=form&&(form[0]==='bracket'||form[0]==='fern');
    let best=-Infinity,anchor;
    for(let i=0;i<points.length;i++){
      const q=points[i],[x,y,z,,,nx,ny,nz]=q;
      if(tree?mat[i]!==1||y<.83:ny<.36||y<.23)continue;
      const r=Math.hypot(x,z),facing=(nx*x+nz*z)/Math.max(r,.01);
      const score=tree?3*facing-.83*Math.abs(y-2.7)-.45*Math.abs(r-1):
        ny*2+Math.min(1,r*.53)-.43*Math.abs(y-(salt?.46:2.44))-.03*z;
      if(score>best){best=score;anchor=q}
    }
    if(!anchor)return;
    const [x,y,z,,,nx,,nz]=anchor,yaw=Math.atan2(nz,nx);
    if(salt){
      // Small twins on one edge of the larger halite plates.
      if(m.triangles+36<=limit){
        const root=offset(anchor,0,-.076,0),tip=[.98,.93,.91],bed=[.63,.66,.82];
        g.prism(root,.16,.61,yaw,.24,bed,tip,6,7.163);
        g.prism(root,.11,.44,yaw+1.68,.29,bed,tip,6,7.163);
      }
    }else{
      const [kind,size,material,hue]=form;
      const root=offset(anchor,tree?-.089*nx:0,tree?0:-size*.11,tree?-.089*nz:0);
      UBForm.mount(m,kind,root,size,yaw,material,hue,limit);
    }
  }
  function meshFor(key,lod,garden=false){
    if(garden&&key==='swordFern')return fernFan(lod);
    const shape=UBSculpt.create(key,lod),n=shape.v.length,sockets=shape.tips;
    const m=new UMesh(shape.f.length/3),p=[],mat=[],color=[];
    // Keep the original material grids, including the coordinates sampled
    // by the attachment rules. No packed asset or intermediate byte string.
    const quant=(x,scale)=>Math.round(x*scale)/scale;
    const coral=garden&&(key==='antler'||key==='tables'),table=key==='tables';
    // The local rock board carries the fractures and tilt in the mesh.
    // Extra displacement here would warp the rims and split sharp faces.
    const crag=key==='window'||key==='chalk'||key==='ice';
    let crown;
    for(let i=0;i<n;i++){
      const q=shape.v[i].map(x=>quant(x,768)),surface=shape.m[i];
      if(crag&&surface!==1&&surface!==3&&q[1]>.22){
        // Same offsets on both sides of UV, normal and colour seams.
        // Sculpt the exposed outline while keeping feet and portals fixed.
        const [x,y,z]=q,w=smooth(.22,3.8,y);
        const r=w*(.16*S(x*.83+y*.51+z*.27)+.073*C(2.07*z-.42*y+.99*x));
        const radius=Math.max(1,Math.hypot(x,z));
        q[0]+=r*x/radius;q[2]+=r*z/radius;
        q[1]+=.19*w*S(x*1.17-.38*z+.35*y);
      }
      if(key==='datePalm'&&surface===1&&(!crown||q[1]>crown[1]))crown=q;
      // Archive codes distinguish polished minerals and luminous fungal tissue.
      mat.push(surface===1&&key==='aspen'?1.235:surface===3&&key==='bamboo'?3.26:
        surface===8?7.163:surface===12?7.514:surface===3&&key==='heartArch'?3.183:
        surface===1&&key==='heartArch'?1.32:surface===7&&key==='chalk'?7.051:surface);
      color.push(shape.c[i].map(x=>quant(x,255)));
      if(coral&&surface===3){
        // Living tissue and the limestone below it have different optical
        // responses. Preserve the actual skeleton and tint the exposed tips.
        mat[i]=28.125;q[8]=0;
        const tip=smooth(table?1.83:1.04,table?4.92:2.86,q[1]);
        const deep=table?[.55,.181,.105]:[.56,.134,.24];
        const rim=table?[.94,.69,.22]:[.91,.49,.35];
        color[i]=mix(deep,rim,tip);
      }
      if(surface===1){q[3]=quant(shape.uv[i][0],1024);q[4]=quant(shape.uv[i][1],1024)}
      const normal=shape.normals[i];
      q[5]=quant(normal[0],127);q[6]=quant(normal[1],127);q[7]=quant(normal[2],127);
      // Blade strips already carry continuous normals in the source.
      // Share the two vertices of each join in the GPU index buffer.
      const blade=surface===3&&(key==='swordFern'||key==='datePalm');
      q.smooth=blade?1:surface===8?(key==='salt'?.26:.58):surface===7?(key==='basalt'?.34:.69):surface===3?(key==='bamboo'||coral?.94:.72):.93;
      p.push(q);
    }
    for(let i=0;i<shape.f.length;i+=3){
      const a=shape.f[i],b=shape.f[i+1],c=shape.f[i+2];
      m.tri(p[a],p[b],p[c],mat[a],color[a],color[b],color[c]);
    }
    if(garden&&crown){
      const top=offset(crown,0,-.25,0);
      palmFan(m,lod,top);
      if(lod===2){
        const f=new Form(m,stream(5351));
        for(let j=0;j<5;j++){
          const a=j*2.4,v=UBForm.polar(top,a,.43+.21*C(a),-.26);
          uTreeTwig(m,top,v,a,.063,[.44,.32,.11]);
          f.sweep([v,offset(v,.11*C(a),-.32,.11*S(a)),offset(v,.16*C(a),-.72+.13*S(j),.13*S(a))],
            [.041,.17,.036],[.83,.56,.14],3,5,[.53,.24,.082]);
        }
      }
    }
    if(coral&&lod){
      // Small, forked colonies attach to measured vertices of each mesh.
      // Choose separate branches rather than every vertex of a short ring.
      const anchors=[],space=table?1.56:.71,branch=new Form(m,stream(1314));
      for(let i=0;i<n&&anchors.length<(table?9:6);i++){
        const q=p[i];
        if(mat[i]!==28.125||q[1]<(table?2.36:1.03)||q[1]>(table?4.42:2.37))continue;
        if(anchors.some(t=>Math.hypot(t[0]-q[0],t[1]-q[1],t[2]-q[2])<space))continue;
        anchors.push(q);
        const s=(table?.74:.53)*(.91+.24*S(i)),a=i*2.39996,tile=anchors.length%3?12:13;
        uAttachedSpray(m,q,a,s*1.27,s,.25*s,tile,[1.34,.97,.94],.14*s,.3,lod===1);
        uAttachedSpray(m,q,a+1.37,s*1.17,s*.83,-.47*s,tile,[1.23,.85,.77],.09*s,.21,true);
        if(!table&&lod===2){
          const knot=UBForm.polar(q,a,.24*s,.23*s);
          for(const k of [-1,1]){
            const end=UBForm.polar(knot,a+k*1.11,.26*s,(.41+.12*k)*s);
            const path=k<0?[q,knot,end]:[knot,end];
            branch.sweep(path,k<0?[.061,.042,.016]:[.033,.013],[.81,.28,.19],28.125,4,[1,.72,.56],false);
          }
        }
      }
    }
    // Biological attachments are local too. One reusable mesh holds the actual
    // branch points plus their leaves, including downward-facing fronds.
    const rng=stream(33427+n*7),g=new Form(m,rng,lod===0);
    // Reserve room per attachment. Account for the browser's leaf geometry
    // in the same budget as the generated base, even on the last branch.
    const limit=[450,1600,3200][lod],room=Math.max(0,limit-m.triangles);
    for(let k=0;k<sockets.length;k++){
      const [x,y,z,size,kind,angle]=sockets[k];
      const budget=Math.floor(room*(k+1)/sockets.length)-Math.floor(room*k/sockets.length);
      const t=[x,y,z];
      if(garden&&(kind==='fern'||kind==='veil')){
        const s=Math.max(.79,size);
        uAttachedSpray(m,t,angle,s*1.46,s*1.47,.36*s,16,[.91,1,.72],.13*s,.34);
        uAttachedSpray(m,t,angle+1.41,s*1.39,s*.87,-.25*s,kind==='veil'?16:4,[.93,1.05,.81],.11*s,.33);
        continue;
      }
      if(kind==='spruce'){
        for(let i=0;i<Math.min(2+lod,Math.floor(budget/2));i++){
          const a=angle+i*1.76;
          uAttachedSpray(m,t,a,size*.96,size*.51,size*.35,2,[.64,.83,.68],-size*.21,.19,true);
        }
        continue;
      }
      if(kind==='veil'){
        for(let j=0;j<2+lod;j++){
          const a=angle+2.399*j;
          uAttachedSpray(m,t,a,size*.41,size*(1.14+rng()),.12,3,[1.11,1.29,.49],-.42,.11,lod===0||budget<4*(2+lod));
        }
        continue;
      }
      if(kind==='fan'){
        ubSculptProp(m,'seaFan',lod,t,angle,size*1.14,size,size*.53,28);continue;
      }
      if(kind==='bamboo'){
        if(garden){
          // Two angled fans per knot. Do not pack the same silhouette
          // four times into the light map and both camera passes.
          const fans=Math.min(2,Math.floor(budget/4));
          for(let i=0;i<fans;i++)
            uAttachedSpray(m,t,angle+i*1.53,size*.66,size*.45,size*(i%2?.36:-.36),11,
              [.86+.09*C(k),.92+.11*S(k),.81],size*.21*C(i*2.7),.31);
          continue;
        }
        for(let i=0;i<Math.min([4,6,9][lod],Math.floor(budget/2));i++){
          const a=angle+i*2.39,span=size*(.46+.66*rng()),dx=span*C(a),dz=span*S(a),dy=span*(rng()-.66);
          const tip=offset(t,dx,dy,dz),elbow=offset(t,.46*dx,.51*dy+.26,dz*.46);
          const l=offset(elbow,.085*dz,.043,-.085*dx),r=offset(elbow,-.085*dz,-.03,.085*dx);
          m.tri(t,l,r,3,[.22,.34,.07],[.42,.51,.08],[.39,.51,.11]);
          m.tri(l,tip,r,3,[.39,.5,.12],[.78,.76,.17],[.53,.61,.09]);
        }
        continue;
      }
      const maple=kind==='maple',drooping=kind==='willow',root=kind==='mangrove',fern=kind==='fern';
      if(garden&&(maple||drooping||root||kind==='aspen')){
        const leaf=maple?9:drooping?17:root?(k%3?23:18):8;
        const tint=maple?[1.21,.86+.22*S(k),.71]:drooping?
          [.58+.14*C(angle*2.7),.76+.14*S(k),.81+.21*C(k)]:root?[.61,.83,.62]:[.89,.98,.79];
        const count=Math.min(lod?4:3,Math.floor(budget/4));
        for(let i=0;i<count;i++){
          const a=angle+i*2.39,h=size*(drooping?.91:.58)*(1+.29*S(k*3.1+i));
          const upper=drooping&&i===0,span=size*(root?.81+.13*C(i+k):drooping?.69:1.04);
          uAttachedSpray(m,t,a,span,upper?.61*h:h,(i%2?1:-1)*.39*size,
            upper?10:leaf,tint,.31*size*C(i+a),.31);
        }
        continue;
      }
      const c=maple?[2.36,.74,.36]:drooping?[1.03,1.14,.72]:root?[.85,1.22,.82]:
        fern?[1.16,1.41,.63]:kind==='aspen'?[1.38,1.32,.82]:[.86,1.08,.72];
      const count=fern?2+lod:lod===0?2:lod===1?4:6;
      for(let j=0;j<count;j++){
        const a=angle+j*2.4,s=size*(.72+.35*rng());
        const tile=fern?3:maple?1:kind==='crown'?2:0;
        uAttachedSpray(m,t,a,s*(drooping?.82:1),s*(drooping?1.31:.64),s*(rng()-.45),tile,c,s*(rng()-.5)*.54,.21,lod<1||budget<count*4);
        if(drooping&&lod&&j===0&&budget>=count*4+26){
          const l=s*(1.24+rng()*.91);
          const q=offset(t,S(a)*.35,-l*.45,C(a)*.35),e=offset(q,.14,-l*.56,.22);
          g.sweep([t,q,e],[.032,.024,.009],[.34,.40,.12],3,3,[.47,.56,.11]);
          for(const pt of [q,e])uAttachedSpray(m,pt,a,.27*s,.52*s,.16,2,[1.33,1.3,.52],-.32,.2);
        }
      }
    }
    if(garden&&lod===2)finishModel(m,key,p,mat,sockets,g,limit);
    return m;
  }
  // Include the stone sills beneath arches and any Workshop additions.
  // A horizon change can request a new shape, never a new copy per plant.
  const families=[
    ['matriarch','swordFern','heartArch','slate'],['slate','swordFern'],['aspen'],['slate'],
    ['maple'],['willow'],['mesa','window','slate'],['fir','ice','serac','slate'],['bamboo'],
    ['chalk','slate'],['jellycap'],['mangrove'],['basalt'],['tables','antler'],['datePalm'],['mesa'],['salt']
  ];
  function pool(course){
    let cache=caches.get(course);
    if(!cache){cache=new Map();caches.set(course,cache)}
    return cache;
  }
  function warm(course,route,z){
    const stage=course.staging;
    if(!stage?.shape||!uJourneyArt(route)||!stage.active())return;
    const cache=pool(course),garden=!!course.device.textures?.garden;
    for(const at of [z,z+512]){
      const id=biomeId(route,at),bit=1<<id;
      if(cache.warmed&bit)continue;
      cache.warmed|=bit;
      const ask=name=>stage.shape(cache,name+2+(garden?'g':''),name,garden);
      for(const name of families[id])ask(name);
      for(const prop of U_SCENES[id].props)ask(prop.model);
    }
  }
  function acquire(course,name,level){
    const cache=pool(course);
    const garden=!!(course.device.renderPass&&course.device.textures?.garden);
    const k=name+level+(garden?'g':'');
    if(!cache.has(k))cache.set(k,course.device.upload(meshFor(name,level,garden),'instance'));
    return cache.get(k);
  }
  function dispose(course){
    const cache=caches.get(course);
    if(cache)for(const h of cache.values())course.device.dispose(h);
    caches.delete(course);
    course.staging?.resetShapes?.();
  }
  const tone=(f,g=1,b=1)=>[f,f*g,f*b];
  function layout(route,index,seed,id,audit){
    if(route.expedition&&UTraverse.reserve(route,index*16+8))return [];
    const start=index*16,field=biomeField(route,start+8);
    if((field&&field[0]!==field[1]&&field[2]>.23&&field[2]<.77)||(route.depth&&index<3))return [];
    const sites=[],rnd=stream(seed^Math.imul(index+1209,0x68e31da5)^Math.imul(id+1,0x49fe6b3));
    const s=rnd()<.5?1:-1,z=start+6+rnd()*5;
    const slot=(index%9+9)%9,group=Math.floor(index/9);
    const stage=slot===(group===0?1:1+Math.floor(stream(seed^Math.imul(819+group,0x9843193))()*4));
    const v=.86+.23*rnd(),glow=tone(.93+rnd()*.16,.92+rnd()*.13,.87+rnd()*.19);
    function place(key,at,x,scale,turn=rnd()*tau,color=glow,embed=.16,reach=135){
      const p=bank(at,x,-embed);
      const dims=typeof scale==='number'?[scale,scale,scale]:scale;
      const base=key==='swordFern'?0:key==='bamboo'||key==='salt'||key==='antler'?1:2;
      if(base&&Math.abs(x)>8){
        // Sink the lowest foot of a large cluster on steep cross-slopes.
        const d=Math.min(3.35,dims[0]*base*.8);
        p[1]=Math.min(p[1],bank(at+d,x)[1]+.28*d,bank(at-d,x)[1]+.28*d,
          bank(at,x-d)[1]+.28*d,bank(at,x+d)[1]+.28*d);
      }
      if(audit)audit(key,at,x,p);
      sites.push({key,point:p,scale:dims,turn:[0,turn,0],color,reach});
    }
    function bridge(key,at,span,h){
      const p=uPoint(at,0),yaw=Math.atan(slopeX(at)),stone=key!=='heartArch';
      const half=(stone?10:9.35)*span;
      const ends=[-1,1].map(side=>bank.world(p[0]+side*half*C(yaw),p[2]-side*half*S(yaw),at,side*half));
      const grade=clamp((ends[1][1]-ends[0][1])/(half*2),-.19,.19);
      // Allow for the sloping creek at the outer foot. Keep the centre clear.
      p[1]=Math.max(p[1]-.85,Math.min(ends[0][1]+grade*half,ends[1][1]-grade*half)-.20);
      sites.push({key,point:p,scale:[span,h,1.04+v*.17],turn:[0,yaw,Math.atan(grade/Math.max(.7,C(yaw)))],color:glow,reach:240});
      for(let j=0;j<2;j++){
        const e=ends[j],y=p[1]+(2*j-1)*grade*half;
        if(e[1]<y-1.09){
          // A submerged rock sill carries the outer foot across a cut-away bank.
          const height=(y-e[1]+1.02)/16;
          sites.push({key:'slate',point:e,scale:[.61,Math.max(.19,height),.61],turn:[0,yaw,0],
            color:stone?[1.11,1.02,.93]:[.69,.75,.49],reach:240});
        }
      }
    }
    function fern(at,x,h){
      place('swordFern',at,x,[h*.81,h*(.72+.24*rnd()),h*.88],rnd()*tau,tone(.83+.31*rnd(),1.04,.91),.046,53);
    }
    function shelf(key,side,x,scale,dist=227){
      // Turn inherited formations through the whole basin. Adjacent mesa
      // instances reveal different ridges even from the same bend.
      const turn=rnd()*.91-.45;
      const wind=key==='mesa'||key==='slate'?1.26*S(index*2.43+side*1.83):0;
      place(key,z,x*side,scale,turn+wind,glow,.19,dist);
    }
    switch(id){
      case 0:{
        if(stage)bridge('heartArch',z+14.46,1.06+rnd()*.14,1.03+rnd()*.12);
        // Wide clearings alternate with great columns at a bend.
        if(slot===0||rnd()<.56)place('matriarch',start+4.4,-12.1-rnd()*4,[v*1.05,v*1.19,v*1.12],rnd()*tau,glow,.24,224);
        if(slot===0||index%3===0)place('matriarch',z+2,15+rnd()*8,[1.12*v,1.1*v,v*1.22],rnd()*tau,glow,.31,221);
        for(let k=0;k<4;k++){
          const at=start+.91+3.74*k+rnd()*1.14;
          fern(at,(k%2?1:-1)*(7.75+1.02*rnd()),1.68+1.26*rnd());
        }
        fern(z,-8.2,2.4*v);
        break;
      }
      case 1:{
        if(stage||slot===5)place('slate',z,-21,[1.63,.43,1.48],-.41,[.61,.91,.53],.54,175);
        for(let k=0;k<6;k++)fern(start+.82+2.52*k+rnd(),(k%2?1:-1)*(7.3+1.84*rnd()),2.1+1.84*rnd());
        break;
      }
      case 2:{
        const left=slot<4?-1:1;
        for(let j=0;j<4;j++)place('aspen',start+3+j*3.1+rnd(),(j===3?-left:left)*(7.86+rnd()*6.18),
          [.84+.65*rnd(),.8+.65*rnd(),1.1],rnd()*tau,tone(.97+rnd()*.14,1.03,.96),.13,160);
        break;
      }
      case 3:{
        // The glacial valley has long, low shoulders. Leave the skyline
        // open between the scree fans and the taller balancing stones.
        if(stage||rnd()>.57)shelf('slate',s,23.3+rnd()*11,[1.77*v,(.29+.34*rnd())*v,1.64*v]);
        if(slot===6)shelf('slate',-s,46,[2.82,.83*v,2.13],296);
        break;
      }
      case 4:{
        place('maple',z,slot<4?-10:11,[1.12*v,1.04*v,v],rnd()*tau,tone(1.19,.87+.21*rnd(),.61));
        if(stage||slot%2===0)place('maple',start+3.7,slot<4?12:-9.6,[1.3,1.12,1.37],rnd()*tau,[1.35,.61,.29]);
        break;
      }
      case 5:{
        if(stage||rnd()<.64)place('willow',z,10.4+rnd()*5,[1.19*v,(.72+.57*rnd())*v,v],rnd()*tau,glow,.18);
        if(stage||slot===5)place('willow',start+2.5,-10-rnd()*7,[v,1.3*v,1.21*v]);
        break;
      }
      case 6:{
        if(stage)bridge('window',z,1.29,1.21);
        if(!stage)shelf('mesa',s,21.5+rnd()*6,[1.14*v,1.45*v,1.04*v],300);
        if(slot%3===0)shelf('mesa',-s,38.5,[2.19,1.98*v,2.24],316);
        break;
      }
      case 7:{
        if(stage)bridge('ice',z+9.85,1.18,1.02);
        else if(slot%3===0)shelf('serac',1,21,[1.62,1.52*v,1.9]);
        place('fir',start+4,-14.68-rnd()*6.6,[v*.83,1.15*v,v*.83]);
        if(rnd()<.71)place('fir',z+2,14+rnd()*9,.56+.67*rnd());
        break;
      }
      case 8:{
        place('bamboo',z,-8.1-rnd()*2.2,[1.04,1.25*v,1.12],rnd()*.51);
        place('bamboo',start+2.7,9.2+rnd()*3.8,[v,1.02*v,v],Math.PI+rnd()*.21);
        break;
      }
      case 9:{
        if(stage&&group%2===0)place('chalk',z+29,31.8,[1.23*v,1.05,1.42],-.55+.24*(v-1),[1.07,1.08,1.13],1.58,330);
        if(slot%3===0)place('slate',z,-16,[v,.43*v,v],.32,[1.14,1.04,1.22],1.7);
        break;
      }
      case 10:{
        if(slot!==2&&slot!==3)place('jellycap',z,s*(8.1+rnd()*4),[v*1.16,v*(.66+.78*rnd()),v],rnd()*tau,glow);
        if(stage||slot===6)place('jellycap',z+6,-s*16,[1.51,1.94,1.72],.5,[.76,.94,1.13],.24,221);
        place('jellycap',z-2,s*7.9,.26+.36*rnd(),rnd()*tau,[1.04,.81,1.1],.22,72);
        break;
      }
      case 11:{
        for(const side of [-1,1])if(stage||rnd()<.68){
          const h=.63+rnd()*.81;
          place('mangrove',start+2+rnd()*11,side*(9.75+rnd()*5.9),[1.14*h,(.97+.39*rnd())*h,1.22*h],rnd()*tau,glow,.72);
        }
        break;
      }
      case 12:{
        if(slot!==2&&slot!==6)shelf('basalt',-1,15.93+rnd()*6,[1.37,(.79+.86*rnd())*v,1.47]);
        if(slot===0||rnd()<.29)place('basalt',start+2,16+rnd()*11,[1.19*v,.29+.46*rnd(),1.41],rnd()*tau,glow,.51);
        if(stage||slot===7){
          const x=35+rnd()*9;
          place('basalt',z,x,[2.41*v,1.39+1.21*rnd(),2.54],tau*rnd(),glow,.77,330);
          place('basalt',z+5,x-8,[1.59,1.31*v,1.48],tau*rnd(),tone(.81,1.08,1.07),1.09,281);
        }
        break;
      }
      case 13:{
        for(let j=0;j<2;j++){
          const side=j?1:-1,at=start+(j?11:3.4);
          place('tables',at,side*(10+rnd()*3.6),[v,1.46*v,v],rnd()*tau,tone(1.09,1,.97),.17,162);
          place('antler',at+1.73,side*(6.9+rnd()),.57+.54*rnd(),rnd()*tau,j?[1.16,.71,.86]:[1.12,1.22,.67],.075,78);
        }
        if(slot%3===0)place('tables',z,s*25,[2.7,3.8,2.4],rnd()*tau,[.76,.94,.87],.27,215);
        break;
      }
      case 14:{
        const spring=uDuneSpring(start+8,seed);
        if(spring&&Math.floor(spring.z/16)===index){
          const family=[[-10.25,-3.3,.77],[-7.37,-7.8,1.05],[-3.9,-9.6,.41],[4.32,-8.7,.64],
            [8.14,-7.11,1.23],[10.61,-4.41,.84],[10.34,4.91,.73],[8.49,6.51,.49]];
          for(const [dz,dx,height] of family){
            const size=height*(.85+rnd()*.31);
            place('datePalm',spring.z+dz,spring.x+dx,[size*(.87+.22*C(dz)),size,size*(.82+.24*S(dx))],
              rnd()*tau,tone(.91+.14*S(dx),.96+.12*C(dz),.85+.17*S(dz)),.32,218);
          }
        }
        break;
      }
      case 15:{
        if(stage||index%2===0)shelf('mesa',s,26+rnd()*5,[v*1.41,v*(.66+.63*rnd()),v*1.41],316);
        if(slot===2||slot===6)shelf('mesa',-s,42,[2.11,(1.13+.85*rnd())*v,1.74],336);
        if(slot===0||stage)place('mesa',start+5,-s*13,[.47,.31+.34*rnd(),.61],tau*rnd(),glow,.62);
        break;
      }
      case 16:{
        if(stage||slot===5||slot===0){
          place('salt',z,s*(8.1+rnd()*4),[v*1.12,v*.67,v],rnd()*tau,white,.28,134);
          for(let k=0;k<3;k++){
            const size=.44+rnd()*.64;
            place('salt',z+2.67*k+.87*S(index+k),-s*(13.9+3.26*k),[size*1.24,size*(.49+.29*S(k+1)),size],rnd()*tau,white,.33,108);
          }
        }
        break;
      }
    }
    // Authored additions are independent of all seeded streams. The
    // single-asset cache, bank sampler, light pass and fades are shared
    // with the original scenery. No contacts or ride events originate here.
    for(const prop of U_SCENES[id].props){
      if(index<0)continue;
      const at=prop.at+Math.max(0,Math.ceil((start-prop.at)/prop.repeat))*prop.repeat;
      if(at<start||at>=start+16)continue;
      const x=prop.x<0?Math.min(prop.x,-uTrailEdge(at,-1)-2.5):
        Math.max(prop.x,uTrailEdge(at,1)+2.5);
      place(prop.model,at,x,prop.size,prop.yaw*Math.PI/180,[1,1,1],.2*prop.size,152);
    }
    return sites;
  }

  function fringe(key,yaw,reach){
    // Shorten the invisible tail for small leaves and submerged polyps.
    // Large outcrops still get a long approach against a clear skyline.
    const range=key==='swordFern'?67:key==='antler'?84:key==='tables'?Math.min(reach,154):reach*1.10+14;
    return range*(.985+.045*S(yaw));
  }

  function draw(course,layer,background=true,through=Infinity){
    const route=layer.route,d=course.device;
    if(!uJourneyArt(route))return;
    const cells=layer.arrangements??=new Map(),revision=route.biome?.rev;
    // The terrain swap owns the reveal. Replanting before the new banks
    // arrive can leave roots and rocks suspended above the previous grade.
    const revised=!layer.biomeRepair&&layer.artRevision!==revision;
    if(revised)layer.artRevision=revision;
    const eye=d.cam.eye,off=layer.offset,software=d.mode==='software';
    const z=eye[2]-off[2],station=Math.floor(z/16),small=software||course.worldCoarse;
    // A cliff can be tens of metres ahead of the cell that owns its foot.
    // Keep an extra margin on both ends, including when flying backwards.
    const view=layer.view||UBRender.corridor(course);
    const horizon=course.flight?(software?170:small?308:368):view.modelEnd,span=Math.ceil(horizon/16)+3;
    const first=station-(course.flight?span:6),last=Math.min(through,station+span);
    // The detail levels have independent profiles. Switching one in close view
    // replaces entire trees or spires. Keep one mesh per device from the first
    // distant sample until it passes behind the observer.
    const lod=software?1:2;
    for(const i of cells.keys())if(i<first||i>last)cells.delete(i);
    function render(sites,strength){
      if(!strength)return;
      for(const site of sites){
        const {point:p,key,turn,scale,color,reach}=site;
        const dx=eye[0]-p[0]-off[0],dy=eye[1]-p[1]-off[1],dz=z-p[2];
        const distance=Math.sqrt(dx*dx+.64*dy*dy+dz*dz);
        // Stagger the outer fringe by each object's permanent yaw. The
        // furthest band fits entirely inside the prepared scenery window.
        const reachAtRest=site.limit??=fringe(key,turn[1],reach);
        const limit=Math.min(horizon,reachAtRest*(course.flight?1:view.modelScale));
        if(distance>=limit)continue;
        const h=acquire(course,key,lod);
        let opts=site.instance;
        if(!opts||opts.dx!==off[0]||opts.dy!==off[1]||opts.dz!==off[2]){
          opts=site.instance={offset:off[0]||off[1]||off[2]?move3(p,off):p,rotation:turn,scale,
            tint:color,fixed:true,dx:off[0],dy:off[1],dz:off[2]};
        }
        opts.coverage=strength*(1-smooth(limit-Math.max(25,limit*.29),limit,distance));
        d.draw(h,opts);
      }
    }
    withRoute(route,()=>{
      for(let i=first;i<=last;i++){
        // Retiring a trail mesh must not also drop a cliff projecting into
        // the next bend. Keep its placement, without keeping the trail buffer.
        let sites=cells.get(i);
        if(!layer.cells.has(i)&&(!background||(!sites&&!layer.distant.has(i))))continue;
        if(!sites||revised){
          const stamp=course.biomeStamp(route,i);
          if(!sites&&layer.biomeRepair){
            const ground=layer.biomeCells.get(i)??layer.biomeFar.get(i);
            if(ground!=null&&stamp!==ground)continue;
          }
          if(!sites||sites.stamp!==stamp){
            const old=sites;
            sites=layout(route,i,route.seed,biomeId(route,i*16+8));
            sites.stamp=stamp;cells.set(i,sites);
            // Unlocking a region can revise distant scenery already in view.
            // Keep at most one outgoing arrangement, never a chain of plans.
            if(old){old.outgoing=null;sites.outgoing=old;sites.changed=course.sceneClock;}
          }
        }
        if(!sites.outgoing){render(sites,1);continue;}
        const amount=smooth(0,1.35,course.sceneClock-sites.changed);
        if(amount===1)sites.outgoing=null;
        else{render(sites.outgoing,1-amount);course.visualTransition=true;}
        render(sites,amount);
      }
    });
  }
  return {draw,dispose,layout,meshFor,warm};
})();
