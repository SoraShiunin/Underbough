// Landmarks belong to sections, not to the closest 16 m cell. Keep a single
// set of buffers from the distant silhouette to the last look back.
const USites=(()=>{
  const {Form,C,S,mix,tint,offset}=UBForm;
  const shapes=[uSitesgrove,uSitesgrove,uSitesgrove,uSitespeaks,uSitesgrove,
    uSitestidal,uSitesdesert,uSitespeaks,uSitespeaks,uSitestidal,uSitespeaks,
    uSitestidal,uSitestidal,uSitesreef,uSitesdesert,uSitesdesert,uSitesdesert];
  const bank=uNaturalBank();
  function frame(q,m,far,mid){
    const s=q.shape,side=s?.flip?-q.side:q.side;
    const w=s?.width??1,length=s?.length??1,height=s?.height??1;
    const rand=stream(q.seed^0x73cdd71);
    const P=(x,y,d)=>{
      const z=q.z+d*length;
      return uPoint(z,x*w,uTreadHeight(z,0)+y*height);
    };
    const G=(x,d,y=0)=>bank(q.z+d*length,x*w,y);
    const id=s?.form??q.id;
    return {P,G,g:new Form(m,stream(q.seed^0x731aac),far),h:U_HABITATS[id],
      id,side,v:s?.variant??0,rand,far,mid};
  }
  // Place packed specimens once while assembling each landmark. A footprint
  // fitted to the surrounding bank keeps the smaller members of a cluster
  // rooted, even where the route bends or the shoulder runs steeply away.
  const fieldForms={frond:3,rush:3,rosette:3,spar:7.163,talus:0,basalt:0,sponge:28.125,cap:7.514};
  function ornament(ctx,opts){
    const {g,G,h}=ctx,{x,z,size,kind,turn}=opts,p=G(x,z,-.052);
    if(Object.hasOwn(fieldForms,kind)){
      const m=g.m,start=m.triangles*36,mat=fieldForms[kind];
      const hue=kind==='talus'?ctx.id===6?[1.08,.67,.49]:ctx.id===15?[1.13,.53,.42]:
        ctx.id===9?[1.03,1.08,1.16]:[.73,.86,1.02]:kind==='spar'&&ctx.id===16?[1.09,.97,.94]:null;
      if(ctx.far||!UBForm.mount(m,kind==='frond'?'fern':kind,p,size,turn,mat,hue)){
        if(kind==='frond')UBForm.frond(g,p,turn,size*.86,size*.72,h.body,h.fleck,4);
        else if(kind==='rush'||kind==='rosette')g.rosette(p,size*.42,size,h.bed,h.edge,5);
        else if(kind==='cap')UBForm.toadstool(g,p,size*.75,size*.39,h.edge,h.body,h.fleck);
        else if(kind==='talus')g.pebble(p,size*.72,size*.48,size*.65,h.body,0,turn,.36,7);
        else g.prism(p,.23*size,size,turn,.12*size,h.body,h.edge,5,kind==='sponge'?3:mat);
      }
      const span=.37*size;
      // The outside corner of a scree block can overshoot the fitted
      // plane on a convex bank. Seat the lower ring on the actual faces.
      const toe=[];
      if(kind==='talus'&&ctx.far){
        for(let i=start;i<m.vertices.length;i+=12)if(m.values[i+1]<p[1])toe.push(i);
      }
      m.incline(start,p,delta(G(x+span,z),G(x-span,z)),delta(G(x,z+span),G(x,z-span)));
      for(const i of toe){
        const a=m.values,y=bank.world(a[i],a[i+2],a[i+2],x,-.045)[1];
        a[i+1]=Math.min(a[i+1],y);
        m.min[1]=Math.min(m.min[1],a[i+1]);
      }
      return;
    }
    switch(kind){
      case 'crystal':g.prism(p,.38*size,size*1.72,turn,.19*size,h.edge,h.fleck);break;
      case 'flower':g.rosette(p,size,.7*size,h.bed,h.edge,10);g.blossom(offset(p,0,.47*size),.32*size,h.accent,h.fleck,8);break;
      case 'fern':UBForm.frond(g,p,turn,size,size*.84,h.body,h.fleck,10);break;
      case 'coral':UBForm.coral(g,p,turn,size,h.body,h.accent);break;
      default:g.pebble(p,size,.66*size,.88*size,h.edge,0,turn,.64,9);
    }
  }
  function delta(a,b){return [a[0]-b[0],a[1]-b[1],a[2]-b[2]]}
  function island(q,c){
    const {g,h,id,side,P,G,rand,far}=c,m=g.m;
    const {gallery:style,ridge}=q.region.course;
    const sea=style==='reef',wood=['roots','fern','wood','bamboo','spores'].includes(style);
    const ice=style==='ice'||style==='salt',basalt=style==='basalt';
    const mat=sea?28:ice?7.163:wood?1.32:0;
    const rock=mix(h.deep,h.body,.61),rim=mix(h.edge,h.fleck,.38);
    const crown=sea?uPigment('c36643'):style==='wood'?h.accent:mix(h.fleck,h.bed,.29);
    const scale=U_JOURNEY.route.splitLength/70;
    // The eroded, continuous ridge is part of the central bank. Orient each
    // slice in the road's own normal frame so it stays out of both lanes.
    const bottom=(d,y)=>P(0,y,d);
    const height=d=>.03+ridge*(1-smooth(5,22,Math.abs(d/scale)))*
      (.88+.14*S(d*.62+side)+.17*C(d*.39)+.081*S(d*1.1));
    const cols=far?15:27;
    let last;
    const colors=[h.deep,h.body,rock,rim,crown,h.body,rock,h.deep];
    for(let i=0;i<=cols;i++){
      const d=(i/cols*2-1)*21*scale,y=height(d),core=bottom(d,-.41);
      const n=Math.atan(slopeX(q.z+d)),x=C(n),z=-S(n);
      const width=(.55+.24*S(d*.52+side)**2)*smooth(.02,.85,y);
      const local=(u,h)=>offset(core,x*width*u,h,z*width*u);
      const row=[local(-1,-.47),local(-.91,y*.34),local(-.66,y*.84+.19),
        local(-.44+.16*S(d),y+.38),local(.32+.19*C(d),y+.4+.09*S(d)),
        local(.76,y*.86),local(1,y*.39),local(1,-.52)];
      if(last)for(let k=1;k<row.length;k++){
        const c0=colors[k-1],c1=colors[k];
        m.tri(last[k-1],row[k-1],row[k],mat,c0,c0,c1);
        m.tri(last[k-1],row[k],last[k],mat,c0,c1,c1);
      }
      last=row;
    }
    function growth(p,t,high=false){
      if(!high&&(style==='spores'||sea)){
        g.rosette(p,1.08,.97,h.accent,h.fleck,9,sea?27:3);
        return;
      }
      if(style==='bamboo'){
        for(let j=0;j<3;j++){
          const toe=offset(p,0,-.17,j*.22),tip=offset(toe,.2*S(t+j),1.46+.72*j,.38*C(t));
          g.sweep([toe,tip],[.064,.044],h.body,3,5,crown);
          g.rosette(tip,.63,.54,h.fleck,h.body,6);
        }
      }else if(style==='spores')UBForm.toadstool(g,p,1.24,.88,h.film,h.edge,h.accent,.16*S(t));
      else if(wood)UBForm.frond(g,p,t,1.1,1.38,h.bed,h.fleck,9);
      else if(sea)UBForm.coral(g,p,t,1.61,h.edge,h.accent);
      else if(ice||basalt)g.prism(p,.44,.97,t,.24,h.body,h.fleck,6,mat);
      else g.pebble(p,.59,.9,1.11,h.body,mat,t,.46,7);
    }
    for(const z of [-12.2,-4.7,2.1,10.4]){
      const d=z*scale;
      const p=bottom(d,height(d)-.32);
      g.pebble(p,.67,.49,1.03,rock,mat,rand()*.32,.4,far?4:7);
      if(!far)growth(offset(p,0,.24),rand()*6.28);
    }
    // A visible mineral seam at the entrance and shoulder marks the cut.
    const glow=mix(h.fleck,[1,.83,.5],.56);
    for(const z of [-27,-18,14]){
      const x=side*4.29;
      for(let j=0;j<3;j++){
        const d=z*scale+j*.65,X=x-.17*side*j;
        const h0=uTreadHeight(q.z+d,X);
        g.pebble(uPoint(q.z+d,X,h0+.032),.13,.061,.32,glow,7.23,-side*.18,.28,5);
      }
    }
    if(!q.secret)return;
    // Uneven roots and one-sided buttresses meet above the line. Leave
    // windows between them. The big shapes carry all detail levels.
    const heights=[6.5,8.15,5.93],timber=wood&&!sea;
    const links=[];
    for(let i=0;i<3;i++){
      const z=([-10,.29,9][i]+rand()*1.62)*scale,sign=side,x=sign*(8.56+rand()*2.46);
      const H=heights[i]+rand()*.88,toe=G(x,z,-2.36);
      const inner=bottom(z-2.42,.51),elbow=P(sign*.16,H*.56,z-2.01);
      const hip=P(x,1.65,z+.9),knuckle=P(sign*7.9,H*.68,z+.62);
      const crest=P(sign*3.47,H,z-1.6),reach=P(sign*5.96,H*.91,z+.34);
      const shift=P(sign*.54,H*.85,z-1.46);
      const profile=[toe,hip,knuckle,reach,crest,shift,elbow,inner];
      const radii=timber?[1.67,1.16,.85,.82,.71,.67,.48,.56]:[2.26,1.46,1.57,1.24,1.36,1.16,.86,.54];
      g.sweep(profile,radii,rock,mat,far?6:9,rim);
      links.push(crest);
      if(i)g.sweep([links[i-1],crest],timber?[.62,.37]:[1.2,1.59],h.body,mat,far?5:7,h.edge);
      if(far)continue;
      if(timber){
        const root=G(x+sign*2.6,z-3.1,-.83);
        g.sweep([root,offset(hip,sign*.71,-.54,-1.13),knuckle,crest],[1.21,.72,.44,.24],h.body,1.32,7,h.edge);
      }else{
        g.pebble(knuckle,1.72,1.86,2.83,h.edge,mat,.44,.62,8);
        g.pebble(hip,1.83,1.71,2.04,rock,mat,1.09,.5,8);
      }
      growth(offset(knuckle,0,1.18),z*1.16);
      growth(offset(crest,0,.51),z*.41,true);
      for(let k=0;k<5;k++){
        const a=.2+k*.14,feet=k%2?reach:shift;
        const p=mix(crest,feet,a);
        const length=(timber?1.81:1.04)+rand()*.63;
        g.sweep([p,offset(p,.09,-.87,-.08),offset(p,-.16,-length,.24)],
          timber?[.11,.062,.025]:[.32,.224,.029],h.bed,mat,5,glow);
      }
    }
  }
  function curtains(q,c){
    if(c.far||!q.site||c.id!==7||c.v!==0)return null;
    const m=new UMesh(160);
    for(const s of [-1,1]){
      const H=s===c.side?17:15;
      let a;
      for(let j=0;j<=16;j++){
        const t=j/16,u=t*2-1,d=u*(s===c.side?3.27:2.86);
        const face=.24*Math.sin(31*t+s)+.21*Math.cos(16*t),lobe=.5+.5*Math.cos(13*t+1.34*s);
        const crest=H-.94*u*u+.56*lobe+.33*Math.sin(7*t-s);
        const alpha=(1-u*u)*(.16+.27*lobe);
        const point=(x,y,z,v)=>{
          const p=c.P(s*(x+d*.48+face),y,z-.85*d+face);
          p.push(alpha*(v===1?0:1),v);return p;
        };
        const b=[point(12.86,crest+.21,.97,0),point(10.27,crest+.14,-2.61,.12),
          point(10.12,crest-.69,-3.84,.19),point(10.03,4.04+4.71*u*u-1.81*lobe,-4.21-lobe*.61,1)];
        const tones=[[.77,.91,.98],[.82,.97,.99],[.65,.91,1],[.14,.49,.66]];
        if(a)for(let k=0;k<3;k++){
          m.tri(a[k],b[k],b[k+1],8,tones[k],tones[k],tones[k+1]);
          m.tri(a[k],b[k+1],a[k+1],8,tones[k],tones[k+1],tones[k+1]);
        }
        a=b;
      }
    }
    return m;
  }
  function build(q,far=false,mid=false,garden=!far){
    const m=new UMesh(far?860:2400),ctx=frame(q,m,far,mid);
    m.garden=garden;m.habitatId=ctx.id;
    if(q.site){
      // Reinvest part of the free space in long, curved ribs and branches.
      // The dense arch, hanging birch and reef already use most of the mesh.
      if(!far)ctx.g.curveBudget=[100,440,64,800,860,1050,760,640,520,720,620,960,640,96,920,650,680][ctx.id];
      shapes[ctx.id](ctx);
      for(const o of q.shape.ornaments)ornament(ctx,o);
      const f=q.shape.light;
      if(f!==1){
        const a=m.vertices;
        for(let i=6;i<a.length;i+=12)for(let k=i;k<i+3;k++)a[k]=Math.min(1,a[k]*f);
      }
    }else if(q.split)island(q,ctx);
    return {mesh:m,veil:curtains(q,ctx)};
  }
  function release(dev,entry){if(entry){dev.dispose(entry.handle);if(entry.veil)dev.dispose(entry.veil)}}
  function dispose(layer,d){
    if(layer?.landmarks){for(const e of layer.landmarks.values())release(d,e);layer.landmarks.clear()}
  }
  function prepare(course,layer,z){
    const r=layer.route,d=course.device;
    if(!r.expedition)return;
    const cache=layer.landmarks??=new Map();
    const flight=course.flight,lo=Math.max(0,Math.floor((z-(flight?310:90))/ROUTE_SECTION));
    const ahead=flight?378:(layer.view||UBRender.corridor(course)).siteAhead;
    const hi=layer.siteEnd=Math.floor((z+ahead)/ROUTE_SECTION);
    for(const [k,e] of cache)if(k<lo||k>hi){release(d,e);cache.delete(k)}
    withRoute(r,()=>{
      for(let k=lo;k<=hi;k++){
        const q=UTraverse.section(r,k),old=cache.get(k);
        if(old?.q===q||layer.biomeRepair?.holds?.has(k))continue;
        if(old){release(d,old);cache.delete(k)}
        if(!q.site&&!q.split)continue;
        const staged=course.staging?.take(layer,'site',k);
        if(staged){
          cache.set(k,{q,handle:d.attach(staged.handle),veil:staged.veil&&d.attach(staged.veil)});
        }else{
          const {mesh,veil}=build(q,d.mode==='software',course.worldCoarse,!!(d.renderPass&&d.textures?.garden));
          cache.set(k,{q,handle:d.upload(mesh,true),veil:veil&&d.upload(veil,true)});
        }
      }
    });
  }
  function draw(course,layer){
    const d=course.device,offset=layer.offset;
    const view=layer.view||UBRender.corridor(course);
    for(const {q,handle,veil} of layer.landmarks.values()){
      const dist=Math.abs(q.z+offset[2]-d.cam.eye[2]);
      const a=1-smooth(course.flight?241:view.siteIn,course.flight?324:view.siteOut,dist);
      if(a<=0)continue;
      d.draw(handle,{offset,coverage:a});
      if(veil&&dist<114)d.draw(veil,{offset,opacity:.43*(1-smooth(72,113,dist))});
    }
  }
  return {build,prepare,draw,dispose};
})();
