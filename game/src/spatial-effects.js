// Local, reusable effect meshes. The emissions use world stations, never a
// camera-facing HUD layer. Each slot fades out before its position is reused.
const UHabitatFX=(()=>{
  const {Form,tau,C,S,offset,polar,mix,tint,axes,shell}=UBForm;
  const white=[1,1,1];
  // Nearest visible edges in metres at the regular riding zoom. Motes,
  // blowing grit and night lights share the same camera clearance.
  const airStyle={clearance:4.2,drift:.79,fallEnd:.69};
  // Field silhouette, vertical travel, metres per cycle, base diameter,
  // palette and optional visitor. Submerged bubbles rise, cold fronts fall.
  const air=[
    ['mote', .32,2.1,.049,'ffe4a0','firefly'],
    ['spore',1.22,1.3,.051,'cced9a','damselfly'],
    ['catkin',-3.8,3.8,.087,'fff4cb','swallow'],
    ['mica',-.75,4.7,.027,'ddf5ff','kite'],
    ['samara',-4.91,3.1,.094,'e98a32',null],
    ['reed',.54,1.1,.079,'ccf3a5','dragonfly'],
    ['ochre',.49,6.6,.16,'e4ab70','kite'],
    ['flake',-6.1,3.2,.046,'f4faff',null],
    ['sheath',-4.3,3.1,.11,'c6db75','firefly'],
    ['spray',1.63,4.4,.093,'d6f1ff','gull'],
    ['lumen',2.45,.82,.11,'80ffe7','moth'],
    ['seed',-2.64,1.82,.089,'dde589','heron'],
    ['foam',2.29,5.3,.094,'c0f1f5','tern'],
    ['bubble',5.38,.94,.068,'b2fbff','manta'],
    ['sand',.32,8.2,.158,'ffdc8a',null],
    ['clay',.69,6.91,.191,'f19268',null],
    ['halite',-.62,5.71,.033,'fffbef','sandpiper']
  ].map(([kind,rise,span,size,color,visitor])=>({kind,rise,span,size,color:uPigment(color),visitor}));

  function haze(m,p,r,c,aspect=1,intensity=.72){
    const q=(x,y,k)=>[p[0]+x*r*aspect,p[1]+y*r,p[2],k,0];
    const center=q(0,0,intensity);
    for(let i=0;i<8;i++){
      const a=i*tau/8,b=(i+1)*tau/8;
      m.tri(center,q(C(a),S(a),0),q(C(b),S(b),0),8,c);
    }
  }
  function bubble(g,p,r,c){
    // Rim transmission and two specular crescents, with an empty centre.
    const n=8;
    const ring=(a,k,w)=>[p[0]+r*C(a)*k,p[1]+r*S(a)*k,p[2],w,0];
    for(let j=0;j<n;j++){
      const a=tau*j/n,b=tau*(j+1)/n;
      const light=.36+.55*Math.max(0,S(a-.28));
      g.m.tri(ring(a,1,light),ring(b,1,light),ring(b,.58,0),8,c,white,c)
        .tri(ring(a,1,light),ring(b,.58,0),ring(a,.58,0),8,c);
    }
    haze(g.m,offset(p,-.37*r,.38*r),r*.24,white,1,.97);
  }
  function flake(g,p,r,c){
    // Translucent snow grains at riding distance, with an out-of-focus fringe.
    haze(g.m,p,r*.97,c,.89,.41);
    haze(g.m,p,r*.43,c,1,.85);
  }
  function foil(g,p,yaw,r,c,kind){
    const f=axes(p,yaw,r),edge=mix(c,white,.43);
    if(kind==='samara'){
      // Paired maple keys with a heavier nut and a rounded amber wing.
      // The wings keep some colour when seen nearly edge-on.
      const wing=f(.06,0,0),tip=mix(c,[1,.69,.21],.48),nut=tint(c,.53);
      for(const s of [-1,1]){
        const inner=f(.39,.33,s*.66),outer=f(.72,.15,s*.45);
        const end=f(.68,.42,s*.83),base=f(.28,.02,s*.085);
        g.m.tri(wing,inner,base,3,nut,c,nut)
          .tri(inner,outer,base,3,c,c,nut)
          .tri(inner,end,outer,3,c,tip,c);
      }
    }else if(kind==='sheath'){
      g.blade(p,yaw,[[0,0,0],[r*.54,r*.27,r*.12],[r*1.41,r*.17,0]],c,edge);
    }else if(kind==='catkin'||kind==='reed'||kind==='seed'){
      const v=f(.21,.56,.11);
      for(let k=0;k<4;k++){
        const a=tau*k/4;
        g.m.tri(f(0,-.49,0),polar(v,a,.19*r),polar(v,a+.93,.18*r),3,c,edge,c);
      }
    }else{
      const k=kind==='halite'?1.31:.56;
      g.m.tri(f(-.91,0,.07),f(0,k,.16),f(.46,.22,-.36),7.24,c,white,edge)
        .tri(f(-.91,0,.07),f(.46,.22,-.36),f(.21,-k*.4,.26),7.24,white,c,c);
    }
  }
  function field(id,lane,low){
    const m=new UMesh(),g=new Form(m,stream(Math.imul(127+id,0x24ad67d1)^Math.imul(lane+3,0x5589b7)));
    const {kind,size,color}=air[id],dust=['sand','ochre','clay'].includes(kind);
    const count=Math.ceil((id===7?48:dust?18:id===13?12:13)*(low?.48:1));
    for(let i=0;i<count;i++){
      const r=size*(.35+.66*g.r()),c=tint(color,.73+g.r()*.27);
      const x=(g.r()-.5)*9.1,z=(g.r()-.5)*8.0;
      const y=dust?(g.r()-.5)*.81:(g.r()-.5)*(id===7?4.7:2.33);
      const p=[x,y,z];
      if(kind==='bubble'){
        if(i%3===0)bubble(g,p,r,c);
        else haze(m,p,r*.76,c,1,.84);
      }else if(kind==='halite')haze(m,p,r*.73,c,.82,.39);
      else if(kind==='flake')flake(g,p,r,c);
      else if(dust)haze(m,p,r,c,1.34+g.r()*1.75,.13+.14*g.r());
      else if(kind==='lumen'||kind==='mote'||kind==='spore'){
        haze(m,p,r*(kind==='lumen'?2.17:1.75),c,1,.21);
        haze(m,p,r*.53,c,1,.98);
      }else if(kind==='spray'||kind==='foam'){
        const f=axes(p,g.r(),r);
        m.tri(f(-.27,-.12,0),f(.93,.65,0),f(0,.29,0),8,c,white,c);
        if(i%4===0)haze(m,p,r*1.48,c,1.56,.26);
      }else foil(g,p,g.r()*tau,r,c,kind);
    }
    return m;
  }
  function debris(id,impact){
    const h=U_HABITATS[id],m=new UMesh(),p=[0,0,0],g=new Form(m,stream(id+301));
    const liquid=impact==='slick',crack=impact==='chip';
    if(id===13){bubble(g,p,.48,h.film);bubble(g,[.32,.56,0],.17,h.fleck)}
    else if(id===7&&!crack){flake(g,p,.56,h.fleck);haze(m,p,.77,h.edge,1,.43)}
    else if(id===10){haze(m,p,.74,h.accent,1,.39);haze(m,p,.19,h.fleck,1,1)}
    else if(id===14||impact==='dust'||id===6&&!crack||id===15&&liquid){
      haze(m,p,.74,id===7?h.fleck:h.edge,1.65,.46);haze(m,[.46,.21,.03],.59,h.body,1.08,.38);
    }else if(liquid&&(id===5||id===12||id===11||id===9)){
      bubble(g,p,.40,h.edge);
    }else if(id===4&&!crack)UContactArt.maple(g,axes(p,.17,.54),h.accent,h.fleck);
    else if(id===9&&!crack)g.blossom(p,.55,h.fleck,h.accent);
    else if(id===1&&!crack)UBForm.frond(g,p,.26,.79,.43,h.bed,h.edge,4,.08);
    else if(id===5&&!crack)g.blossom(p,.47,h.accent,h.fleck,6);
    else if(id===0||id===8||id===2||id===11)foil(g,p,.17,.68,crack?h.edge:h.fleck,id===0?'sheath':air[id].kind);
    else if(id===12&&!crack)shell(g,p,.21,.52,h.edge,h.fleck,false);
    else if(id===16)g.prism(p,.34,.58,.21,.16,h.edge,h.fleck,4);
    else UContactArt.chip(g,p,.2,.61,h.body,h.edge,5,.37,id===7||id===3?7.22:0);
    return m;
  }

  // The moving visitor is a solid body and two hinged airfoils in the same
  // coordinate frame. Deformation in the vertex shader reaches zero at the
  // shoulder. Local +Z points forward. The tail and cephalic fins are separate.
  function manta(mesh,part){
    const g=new Form(mesh,stream(4646)),blue=uPigment('1c344b'),side=uPigment('34708b'),belly=uPigment('b7d5cd');
    if(part!=='body'){
      const s=part==='left'?-1:1;
      const rows=[[.02,1.04,-.99,.18],[.39,1.14,-.96,.21],[.83,.93,-.79,.138],[1.29,.62,-.54,.12],[1.77,.27,-.36,.06],[2.16,-.02,-.26,.035],[2.45,-.29,-.32,.008]];
      let last;
      for(let i=0;i<rows.length;i++){
        const [x,front,back,d]=rows[i],u=x*s,y=.11*C(x*2.7),v=(front+back)*.5;
        const row=[[u,y,front],[u,y+d,v+.14],[u,y+.39*d,back],[u,y-.69*d,v]];
        if(last)for(let k=0;k<4;k++){
          const b=(k+1)%4,c=k>=2?belly:i===2?side:blue;
          mesh.tri(last[k],row[k],row[b],7.93,c,c,k===0?side:c)
            .tri(last[k],row[b],last[b],7.93,c,k===0?side:c,c);
        }
        last=row;
      }
      return;
    }
    const p=[0,.095,.18];
    g.pebble(p,.54,.27,1.14,blue,7.16,0,.91,12);
    g.sweep([[0,.054,-.52],[0,.04,-1.38],[.13,.14,-2.16],[.09,.20,-2.86]],[.16,.061,.025,.012],blue,7.13,7,side);
    for(const s of [-1,1]){
      g.sweep([[s*.39,.11,.73],[s*.52,.06,1.11],[s*.43,-.11,1.33],[s*.36,-.09,1.49]],[.136,.129,.054,.034],blue,7.13,8,belly);
      g.pebble([s*.47,.147,.91],.084,.061,.12,belly,7.13,0,.94,7);
      g.pebble([s*.53,.147,.94],.033,.038,.051,blue,7.13,0,.72,6);
      for(let j=0;j<4;j++){
        const z=.4-j*.19;
        mesh.tri([s*.12,-.107,z],[s*.42,-.017,z-.077],[s*.28,-.109,z-.088],7.1,blue,side,blue);
      }
    }
  }
  function insect(mesh,kind,part){
    const g=new Form(mesh,stream(73)),moth=kind==='moth',lantern=kind==='firefly';
    const dark=uPigment('203546'),bright=uPigment(moth?'f2defa':lantern?'ffd56b':kind==='damselfly'?'6cdece':'26a7d1');
    if(part==='body'){
      g.sweep([[0,0,-.82],[0,0,-.16],[0,0,.24],[0,0,.49]],[.018,.052,.11,.078],dark,7.14,6,bright);
      if(lantern){
        g.pebble([0,0,-.51],.17,.16,.29,bright,7.55,0,.74);
        haze(mesh,[0,0,-.52],1.07,bright,1,.39);
      }else for(const s of [-1,1])g.pebble([.073*s,.033,.41],.055,.046,.078,bright,7.29,0,.83,6);
      return;
    }
    const s=part==='left'?-1:1;
    for(const j of [0,1]){
      const root=[0,.034,.21-j*.21],outer=[s*(1.12-.24*j),.21,.56-j*1.03],tip=[s*(1.16-.24*j),.18,outer[2]-(moth?.46:.18)];
      const mid=[s*.57,.09,tip[2]-.064],mat=moth?7.95:7.94;
      mesh.tri(root,outer,tip,mat,dark,bright,white).tri(root,tip,mid,mat,bright,white,bright);
      mesh.tri(root,[s*.85,.18,outer[2]-.04],outer,mat,bright,dark,bright);
    }
  }
  function bird(mesh,kind,part){
    const g=new Form(mesh,stream(7431)),raptor=kind==='kite',swift=kind==='swallow',crane=kind==='heron';
    const dark=uPigment(raptor?'583728':'243341'),back=uPigment(raptor?'9f622e':swift?'25435b':'b4c5d2');
    const light=uPigment(raptor?'c68a46':swift?'e5cbaa':'f5f2e4'),bill=uPigment('dd9032');
    if(part==='body'){
      const depth=crane?.67:.43;
      g.pebble([0,0,0],.162,.133,depth,back,0,0,.68,9);
      g.pebble([0,-.052,.08],.139,.121,depth*.84,light,0,0,.83,8);
      const q=crane?[0,.22,.96]:[0,.085,.38];
      if(crane)g.sweep([[0,0,.36],[0,.21,.56],[0,.14,.71],q],[.131,.088,.074,.08],light,0,7,back);
      g.pebble(q,.121,.11,.136,light,0,0,.76,8);
      g.sweep([offset(q,0,-.026,.091),offset(q,0,-.048,crane?.52:.244)],[.049,.011],bill,0,5,dark);
      for(const s of [-1,1]){
        const v=swift||kind==='tern'?.83:.62;
        mesh.tri([0,.021,-.11],[s*.21,.07,-v],[0,.04,-.48],0,back,dark,light);
        if(crane)g.sweep([[s*.06,-.06,-.36],[s*.084,-.15,-1.13]],[.021,.013],dark,0,4);
      }
    }else{
      const s=part==='left'?-1:1,w=raptor?.47:swift?.21:.35;
      const A=[0,.03,.20],B=[s*.61,.21,.32],D=[s*.79,.105,-.18],E=[s*.03,0,-.26],elbow=[s*.48,.18,-.04];
      mesh.tri(A,B,elbow,7.92,back,light,back).tri(elbow,B,D,7.92,back,light,light)
        .tri(A,elbow,E,7.92,light,back,light).tri(E,elbow,D,7.92,light,back,back);
      const n=raptor?7:5;
      for(let j=0;j<n;j++){
        const t=j/n,r=1.36+(raptor?.13:.31)*C(t*1.39)-.33*t;
        const tip=[s*r,.16-.17*t,swift?-.76+w*t:.14-w*t-.21*t*t];
        const start=mix(B,D,t),end=mix(B,D,Math.min(1,t+1.57/n));
        mesh.tri(start,tip,end,7.92,back,dark,j<n-2?back:dark);
      }
    }
  }
  function visitor(kind,part){
    const mesh=new UMesh();
    if(kind==='manta')manta(mesh,part);
    else if(['moth','firefly','damselfly','dragonfly'].includes(kind))insect(mesh,kind,part);
    else bird(mesh,kind,part);
    return mesh;
  }
  function acquire(course,key,make){
    const cache=course.worldMeshes??=new Map();
    if(!cache.has(key))cache.set(key,course.device.upload(make()));
    return cache.get(key);
  }
  function dispose(course){
    if(!course.worldMeshes)return;
    for(const handle of course.worldMeshes.values())course.device.dispose(handle);
    course.worldMeshes.clear();
  }
  function pass(course,s,light,id,kind,weight,low){
    if(!kind)return;
    const aquatic=kind==='manta',bug=['moth','firefly','damselfly','dragonfly'].includes(kind);
    // Mantas bank below the surface. Flight paths cross the route above
    // eye level. Cells stay fixed while the camera travels through them.
    const spacing=aquatic?83:bug?23:71,epoch=Math.floor(s.z/spacing);
    const time=light.reduced?0:course.clock,off=course.layer.offset,track=course.layer.route;
    const factor=kind==='firefly'?smooth(.19,.74,light.night):aquatic||kind==='moth'?1:1-.81*light.night;
    const count=low||aquatic?1:bug?3:kind==='kite'||kind==='heron'?1:3;
    if(factor<.026)return;
    for(let i=epoch-(course.flight?2:0);i<=epoch+1;i++){
      const origin=spacing*i+(aquatic?29:bug?12:34),seed=track.seed%191+i*1.381;
      if(origin-s.z>75||origin-s.z<(course.flight?-75:-9)||biomeId(track,origin)!==id)continue;
      for(let j=0;j<count;j++){
        const phase=seed+j*1.61,t=phase+time*(aquatic?.24:bug?1.13:.35),side=i%2?1:-1;
        const z=origin+(bug?2.36:7.72)*C(t*.82)+j*(bug?1.4:2.79);
        const x=bug?side*(3.46+1.49*S(t*.94)):side*(1.68+5.23*S(t))+j*1.18;
        const y=aquatic?4.07+.56*C(t*.96):bug?1.31+.84*S(t*.92)**2:7.65+2.86*C(t*.64)+.82*j;
        const near=bug?2:6,fade=course.flight?1-smooth(bug?17:40,bug?26:62,Math.abs(z-s.z)):
          smooth(near,near+6,z-s.z)*(1-smooth(bug?19:45,bug?32:64,z-s.z));
        const alpha=weight*factor*fade*(1-light.world.storm*(aquatic?.06:.51));
        if(alpha<.014)continue;
        const response=track.expedition&&!course.flight&&!light.reduced?
          (1-smooth(near,.84*near+U_JOURNEY.interaction.shyRadius,Math.hypot(z-s.z,x-s.x)))*
          U_JOURNEY.regions[id].surface.life*(.62+Math.min(1,s.speed/37)*.5):0;
        const pos=move3(uPoint(z,x+response*(x>s.x?1:-1)*(bug?2.16:4.71),y+response*(bug?1.38:aquatic?2.49:3.74)),off);
        const yaw=Math.atan(slopeX(z))+(bug?S(t):Math.atan2(5.23*side*C(t),-6.33*S(t*.82)));
        const size=aquatic?.97:bug?kind==='firefly'?.097:.217:kind==='sandpiper'?.41:kind==='swallow'?.55:kind==='heron'?1.13:.85;
        const bank=bug?.123*S(t):.12*C(t*.72);
        for(const part of ['body','left','right']){
          const handle=acquire(course,kind+part,()=>visitor(kind,part));
          const beat=light.reduced||part==='body'||course.device.renderPass?0:
            (part==='left'?-1:1)*(aquatic?.19:bug?.62:.26)*S(time*(aquatic?1.86:bug?18:4.7)+phase);
          course.device.draw(handle,{offset:pos,rotation:[-.071*S(t),yaw,bank+beat],scale:size,opacity:alpha});
        }
      }
    }
  }
  // A local light below the rim makes the ball and opposite wall pick up
  // the colour of the nearest glowing growth. Fade before changing sources.
  function emissive(course,s,light){
    const art=light.world,route=course.layer.route;
    if(!art||!course.device.renderPass)return;
    const strength=art.shimmer+(light.marine?.[0]??0);
    art.lamp=null;
    if(strength<.001)return;
    // The single light stays anchored to its growth. If two light ranges
    // overlap, ease each to zero at their midpoint before changing anchors.
    // Look ahead and behind by two radii so entering the search window
    // cannot shorten a fade that is already visible.
    const radius=11;
    let behind=null,ahead=null;
    for(const o of route.contacts){
      if(o.z>s.z+2*radius)break;
      if(o.z<s.z-2*radius||o.z===behind?.z)continue;
      const id=biomeId(route,o.z);
      if(id!==10&&!(id===13&&o.kind==='hole'))continue;
      if(o.z>=s.z){ahead=o;break}
      behind=o;
    }
    const back=behind?s.z-behind.z:Infinity,next=ahead?ahead.z-s.z:Infinity;
    const range=Math.min(back,next),reach=Math.min(radius,(back+next)*.5);
    if(range>=reach)return;
    const closest=back<next?behind:ahead;
    const {z,x,kind}=closest,shaft=kind==='hole',sea=biomeId(route,z)===13;
    const position=move3(uPoint(z,x,shaft?-.59:uTreadHeight(z,x)+.36),course.layer.offset);
    const pulse=light.reduced?1:.93+.07*Math.sin(course.clock*1.41+z);
    const power=(1-smooth(5*reach/radius,reach,range))*pulse*strength*(.1+.9*light.night);
    art.lamp={position:[...position,shaft?5.7:4.19],color:tint(sea?[.085,.76,.98]:[.42,.97,.94],power)};
  }
  function glimmers(id,low){
    const m=new UMesh(),rand=stream(0x7c31444c^Math.imul(id+17,1799699));
    const wet=id===5||id===11,col=uPigment(id===5?'d5f182':id===11?'84f5bd':id===8?'fff59d':'ffd95b');
    for(let i=0;i<(low?6:11);i++){
      const p=[(rand()-.5)*4.56,(rand()-.5)*(wet?1.12:2.79),(rand()-.5)*5.97];
      const size=.026+.039*rand(),core=mix(col,white,.49+.34*rand());
      haze(m,p,size*4.33,col,1,.12);
      haze(m,p,size*1.98,col,1,.36);
      haze(m,p,size*.64,core,1,1);
    }
    return m;
  }
  function nightLights(course,state,id,weight,low,time){
    const off=course.layer.offset,route=course.layer.route;
    const wet=id===5||id===11,first=Math.floor((state.z-3)/9);
    const handle=acquire(course,'glow'+id+'.'+Number(low),()=>glimmers(id,low));
    // Keep the entire edge of the glow field inside the generated tiles.
    const end=low?29:43,last=Math.floor((state.z+end-4.5)/9);
    for(let k=first;k<=last;k++){
      const center=9*k+4.5,dist=center-state.z;
      const fade=smooth(-2,4,dist)*(1-smooth(low?17:24,end,dist));
      if(fade<.03||biomeId(route,Math.max(0,center))!==id)continue;
      const phase=k*2.39+id*.43+time*.91;
      const x=wet?uTrailCreek(center)[0]+.49+S(phase)*.71:(k%2?1:-1)*(3.76+.77*C(phase));
      const y=(wet?.41:1.75)+.32*C(phase*1.39);
      const p=uPoint(center+.52*S(phase*.83),x,y);
      const opacity=weight*fade*(.68+.21*S(phase*2.3)+.09*S(phase*3.1));
      course.device.draw(handle,{offset:move3(p,off),opacity,airFade:airStyle.clearance,
        rotation:[0,Math.atan(slopeX(center)),.09*C(phase)]});
    }
  }
  // Rain falls through a repeating volume fixed to the landscape. Only the
  // invisible margins wrap. Moving the camera never lifts a drop up a hill.
  const rainStyle={samples:352,coarse:208,software:96,limit:112,
    length:.068,variation:.075,opacity:.50,wind:.078,clearance:.13};
  function rainField(course){
    const d=course.device,cfg=rainStyle,r=stream(course.layer.route.seed^83983);
    const count=d.mode==='software'?cfg.software:course.worldCoarse?cfg.coarse:cfg.samples;
    const drops=Array.from({length:count},()=>({
      x:r()*32,z:r()*32,y:r()*12,speed:6.4+r()*3.8,light:.48+.52*r(),
      length:cfg.length+cfg.variation*r(),width:.006+.006*r(),hitX:NaN,hitZ:NaN
    }));
    // Two tapered halves per visible drop. The material reads opacity from U.
    // These bounds enclose the entire stream in eye-relative coordinates.
    const mesh=new UMesh(cfg.limit*2);
    for(let i=0;i<cfg.limit;i++)mesh.quad([0,6,0,0,0],[-16,0,-16,1,0],
      [0,-6,0,0,0],[16,0,16,1,0],8);
    return {drops,handle:d.upload(mesh,'stream')};
  }
  function rainVertex(data,i,stride,x,y,z,alpha){
    data[i]=x;data[i+1]=y;data[i+2]=z;data[i+stride-3]=alpha;
    return i+stride;
  }
  function rain(course,light,wet){
    const {layer,device:d}=course,cfg=rainStyle;
    if(wet<=.015||course.reducedMotion){
      if(layer.rain){d.dispose(layer.rain.handle);layer.rain=null}
      return;
    }
    const {drops,handle}=layer.rain??=rainField(course);
    const {eye,right,up,f,fy,fx}=d.cam,o=layer.offset;
    const ex=eye[0]-o[0],ey=eye[1]-o[1],ez=eye[2]-o[2];
    const wind=clamp((light.world?.wind??.55)*cfg.wind,0,.18);
    const data=handle.data,stride=handle.shade?6:12;
    let at=0;
    for(const q of drops){
      const x=q.x+32*Math.round((ex-q.x)/32),z=q.z+32*Math.round((ez-q.z)/32);
      const h=q.y-course.clock*q.speed-ey,dy=h-12*Math.round(h/12);
      const dx=x-ex,dz=z-ez,r2=dx*dx+dy*dy+dz*dz;
      if(r2>=225||Math.abs(dy)>=5.95)continue;
      const ahead=dx*f[0]+dy*f[1]+dz*f[2];
      if(ahead<2||Math.abs(dx*right[0]+dy*right[1]+dz*right[2])*fx>ahead+1+fx||
        Math.abs(dx*up[0]+dy*up[1]+dz*up[2])*fy>ahead+1+fy)continue;
      // Measure the impact and the upwind end only on entering a new patch.
      // Keep the higher sample at a curled rim. An open mouth has no impact.
      if(q.hitX!==x||q.hitZ!==z||q.rev!==layer.bioRev){
        q.hitX=x;q.hitZ=z;q.rev=layer.bioRev;
        q.floor=Math.max(uFloorHeight(layer,x,z),uFloorHeight(layer,x-.54,z-.16));
      }
      const height=ey+dy-q.floor;
      if(!Number.isFinite(height)||height<=cfg.clearance)continue;
      const fall=.54/(.54+height*wind),drift=height*wind*fall,px=dx-drift,pz=dz-drift*.29;
      const depth=px*f[0]+dy*f[1]+pz*f[2];
      if(Math.abs(px*right[0]+dy*right[1]+pz*right[2])*fx>depth+.18*fx+.16||
        Math.abs(px*up[0]+dy*up[1]+pz*up[2])*fy>depth+.18*fy+.16)continue;
      const alpha=q.light*smooth(2.9,5.7,depth)*smooth(cfg.clearance,.81,height)*
        (1-smooth(112,225,r2))*(1-smooth(4.35,5.95,Math.abs(dy)));
      if(alpha<.012)continue;
      // Limit angular size at a narrow Freecam zoom or close to the lens.
      const len=Math.min(q.length,.029*depth/fy),w=Math.min(q.width,.0034*depth/fy);
      const lean=wind*fall*fall;
      const wx=right[0]*w,wz=right[2]*w;
      for(let side=0;side<2;side++){
        const end=(side?-.18:.82)*len;
        at=rainVertex(data,at,stride,px-lean*end,dy+end,pz-.29*lean*end,0);
        at=rainVertex(data,at,stride,px-wx,dy,pz-wz,alpha);
        at=rainVertex(data,at,stride,px+wx,dy,pz+wz,alpha);
      }
      if(at>=data.length)break;
    }
    if(!at)return;
    const hue=light.world?mix([.72,.81,.89],light.world.haze,.24):[.72,.81,.89];
    d.drawStream(handle,{offset:eye,count:at/stride,opacity:wet*cfg.opacity,tint:hue});
  }
  function ambient(course,s,light){
    const world=light.world,track=course.layer.route,off=course.layer.offset,d=course.device;
    const low=d.mode==='software'||course.worldCoarse,clock=light.reduced?0:course.clock;
    // Crossfade both atmosphere volumes across the same route seam as the
    // sky and ground. No random calls in the per-frame animation.
    const draw=(id,weight)=>{
      if(weight<.006)return;
      const profile=air[id],{rise,span,kind,visitor:actor}=profile;
      if(!light.reduced){
        const dust=['sand','ochre','clay'].includes(kind),surf=id===12||id===9;
        if(light.night>.24&&(id===0||id===5||id===8||id===11))
          nightLights(course,s,id,weight*smooth(.24,.91,light.night)*(1.-.53*world.storm),low,clock);
        const station=11.6,start=Math.floor((s.z-5)/station),lanes=low?1:2;
        for(let tile=start-(course.flight?4:0);tile<=start+(low?3:4);tile++)for(let lane=0;lane<lanes;lane++){
          const z=tile*station+station*.5,dist=z-s.z;
          if(dist<(course.flight?-48:-4.4)||dist>48||biomeId(track,Math.max(0,z))!==id)continue;
          const seed=(track.seed%911)*.016+tile*2.39+lane*.48;
          const seconds=kind==='flake'?4.1:dust?2.9:surf?2.14:kind==='bubble'?5.26:7.36;
          const t=clock/seconds+seed,age=t-Math.floor(t),side=tile%2===0?1:-1;
          const v=age-.5,walk=(surf?-.77:1)*span*v;
          const x=(surf?7.61:side*(lane?3.48:1.71))+walk+S(t*4.9)*.39;
          const y=(dust?.76:surf?1.42:kind==='bubble'?3.1:kind==='flake'?3.37:2.6)+rise*v+.24*S(seed+clock*.61);
          // The view guard handles the near edge even in a sideways flight.
          // Keep the emissions in the landscape while the observer moves.
          const range=1-smooth(low?22:31,low?36:48,Math.abs(dist));
          const pulse=smooth(0,.15,age)*(1-smooth(rise<0?airStyle.fallEnd:.79,1,age));
          const opacity=weight*range*pulse*airStyle.drift*(dust?.43+.44*world.storm:id===10?.59+.31*light.night:
            id===7?.64+.32*world.storm:surf?.58+.33*world.storm:.67-.19*world.storm);
          if(opacity<.012)continue;
          const handle=acquire(course,'air'+id+'.'+lane,()=>field(id,lane,low));
          // Follow the descent so the uphill end of a field doesn't come
          // up through the track as it blows sideways.
          const grade=Math.atan((altitude(z-4)-altitude(z+4))*.125);
          const rotation=[grade+.035*C(t*2.8),Math.atan(slopeX(z))+.12*S(t*3.1),dust?.023:.085*S(t*6.2)];
          const color=id===10||id===13?mix(white,[.76,1,1],light.night):mix(white,[.56,.74,1],light.night);
          const anchor=move3(uPoint(z,x,y),off);
          d.draw(handle,{offset:anchor,rotation,opacity,tint:color,airFade:airStyle.clearance});
        }
      }
      if(!light.reduced||id===13){
        const dusk=id===2?smooth(.22,.68,light.night):0;
        if(dusk<1)pass(course,s,light,id,actor,weight*(1-dusk),low);
        if(dusk>.002)pass(course,s,light,id,'moth',weight*dusk,low);
      }
    };
    if(world.a===world.b)draw(world.a,1);
    else{draw(world.a,1-world.t);draw(world.b,world.t)}
  }
  function spawn(id,fields,impact){
    const liquid=impact==='slick',tender=['leaf','leaf1','leaf2','leaf3'].includes(fields.kind);
    const kind=liquid?'slick':tender?'petals':fields.kind;
    if(fields.kind==='droplet'||id===null)return fields;
    const shape=liquid?'puddle':impact==='leaf'||impact==='branch'?impact:null;
    if(shape&&typeof U_SCENES!=='undefined')id=U_SCENES[id]?.objects[shape].model??id;
    fields.art=id;fields.fragment=kind;
    if(id===13||id===10){
      fields.gravity=id===13?-1.31:-.29;fields.dy*=.51;
      fields.dx*=.44;fields.dz*=.52;fields.life*=1.53;fields.spin*=.18;
      fields.strength*=id===13?.78:.97;
    }else if(id===14||kind==='dust'||id===15&&liquid){
      fields.gravity=2.18;fields.dx+=1.1;fields.dy*=.35;fields.scale*=1.79;fields.strength*=.64;
    }else if([3,6,7,12,15,16].includes(id)){
      fields.gravity=10.4;fields.scale*=.79;fields.spin*=1.39;
    }else if(tender){fields.gravity=4.95;fields.spin*=1.58;fields.flutter=.66}
    return fields;
  }
  function handle(course,bit){
    return bit.art==null?course.effects[bit.kind]:acquire(course,'hit'+bit.art+bit.fragment,()=>debris(bit.art,bit.fragment));
  }
  return {ambient,dispose,handle,spawn,emissive,rain};
})();
const uWorldAmbient=UHabitatFX.ambient;
