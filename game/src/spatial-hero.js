/* Underbough's rotating, glazed ceramic and the interior passage beneath a split redwood.
   Local axes are X across the course, Y upwards and Z toward the downstream opening. */
(() => {
  const TAU = Math.PI * 2;
  const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul = (a,s) => [a[0]*s,a[1]*s,a[2]*s];
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/(Math.hypot(...a)||1));
  const mix = (a,b,t) => add(mul(a,1-t),mul(b,t));
  const clip = n => Math.max(0,Math.min(1,n));
  const smooth = (lo,hi,x) => {const t=clip((x-lo)/(hi-lo));return t*t*(3-2*t);};
  const tone = (c,s) => c.map(v=>clip(v*s));
  const clampSide = x => Math.max(-1,Math.min(1,Number(x)||0));

  function random(seed) {
    let n=seed|0;
    return () => {n=Math.imul(n,1664525)+1013904223|0;return (n>>>0)/4294967296;};
  }

  function basis(n) {
    const u=unit(cross(Math.abs(n[1])<.88?[0,1,0]:[1,0,0],n));
    return [u,cross(n,u)];
  }

  function face(mesh,a,b,c,material,color,normal,cb=color,cc=color) {
    const direction=cross(sub(b,a),sub(c,a));
    if(dot(direction,direction)<1e-14)return;
    if(dot(direction,normal)<0)mesh.tri(a,c,b,material,color,cc,cb);
    else mesh.tri(a,b,c,material,color,cb,cc);
  }

  function panel(mesh,a,b,c,d,material,color,normal,cb=color,cc=color,cd=color) {
    face(mesh,a,b,c,material,color,normal,cb,cc);
    face(mesh,a,c,d,material,color,normal,cc,cd);
  }

  function bezier(a,b,c,d,t) {
    const q=1-t;
    return add(add(mul(a,q*q*q),mul(b,3*q*q*t)),add(mul(c,3*q*t*t),mul(d,t*t*t)));
  }

  // A tapered swept tube; transport its cross-sectional basis along the curved axis
  // so longitudinal flutes continue around a bend without changing orientation.
  function timber(mesh,path,radii,facets,material,color,grain=.06,cap=true) {
    let oldPoints,oldColors,prior;
    for(let i=0;i<path.length;i++){
      const tangent=unit(sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]));
      let u=prior?unit(sub(prior,mul(tangent,dot(tangent,prior)))):basis(tangent)[0];
      if(dot(u,u)<.8)u=basis(tangent)[0];
      const v=cross(tangent,u),points=[],colors=[];
      for(let j=0;j<facets;j++){
        const a=TAU*j/facets;
        const ridge=1+grain*(Math.sin(3*a+.12*i)+.5*Math.sin(5*a-.15*i));
        const normal=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        points.push(add(path[i],mul(normal,Math.max(.003,radii[i])*ridge)));
        colors.push(tone(color,.93+.065*Math.sin(a*3+.14*i)+.045*Math.sin(i*.65+a)));
      }
      if(oldPoints)for(let j=0;j<facets;j++){
        const k=(j+1)%facets;
        const normal=sub(mix(points[j],points[k],.5),path[i]);
        panel(mesh,oldPoints[j],oldPoints[k],points[k],points[j],material,oldColors[j],normal,oldColors[k],colors[k],colors[j]);
      }
      if(cap && (i===0||i===path.length-1))for(let j=0;j<facets;j++){
        face(mesh,path[i],points[j],points[(j+1)%facets],material,tone(color,1.08),mul(tangent,i===0?-1:1));
      }
      oldPoints=points;oldColors=colors;prior=u;
    }
  }

  let ballProfile,ballStrip;
  function uHeroMesh(fine=false,style=null){
    const mesh=new UMesh(),rng=random(674301);
    const design=style&&globalThis.UBall?.design(style);
    const axis=unit([.871,.415,.264]),[u,v]=basis(axis),r=.66;
    const edge=Math.asin(.265);
    const profile=ballProfile??=UBlood.block(108),strip=ballStrip??=UBlood.block(96*72);
    const form=profile.view();
    form.set([design?.kind??0,design?.phase??0,+!!design?.segments,design?.finish??0,+!design,+!!fine,r]);
    form.set(design?.colors??[.904,.842,.703,.634,.205,.130,.214,.157,.115],7);
    form.set(axis,16);form.set(u,19);form.set(v,22);
    const rows=UBlood.check(UBlood.e.ub_porcelain(profile.p,profile.n));
    mesh.reserve(rows*form[43]*72);
    for(let i=0;i<rows;i++){
      const n=UBlood.check(UBlood.e.ub_ceramic(profile.p,profile.n,strip.p,strip.n,i));
      mesh.appendVertices(strip.view().subarray(0,n));mesh.triangles+=n/36;
    }
    for(let i=0;i<3;i++){mesh.min[i]=form[i+98];mesh.max[i]=form[i+101]}
    if(design)return mesh;
    function normal(lat,lon){
      UBlood.check(UBlood.e.ub_pole(profile.p,profile.n,lat,lon));
      return [form[104],form[105],form[106]];
    }
    // Surface marks follow tangent planes and conform back onto the sphere.
    // Warping the outlines avoids regular dots, especially under wet highlights.
    function spot(n,size,aspect,color,count,lift=.0012){
      const [x,y]=basis(n),phase=rng()*TAU,centre=mul(n,r+lift);
      const on=a=>{
        const profile=size*(.95+.09*Math.sin(3*a+phase)+.055*Math.cos(5*a-.7*phase));
        return mul(unit(add(n,add(mul(x,Math.cos(a)*profile),mul(y,Math.sin(a)*profile*aspect)))),r+lift);
      };
      for(let j=0;j<count;j++)face(mesh,centre,on(j*TAU/count),on((j+1)*TAU/count),6,color,n);
    }
    const pin=unit([.572,-.147,-.807]);
    spot(pin,.059,.84,[.521,.368,.227],18);
    // A small cut in the ochre firing mark keeps the ceramic maker's signature legible.
    spot(pin,.037,.79,[.278,.205,.135],14,.00185);
    spot(unit(add(pin,[.010,.012,.005])),.019,.48,[.699,.578,.416],10,.0022);
    for(let k=0;k<56;k++){
      const z=2*rng()-1,a=TAU*rng(),rr=Math.sqrt(1-z*z),n=[rr*Math.cos(a),z,rr*Math.sin(a)];
      const size=.003+.011*rng()*rng();
      const onRed=Math.abs(dot(axis,n))<.265;
      spot(n,size,.58+rng()*.57,onRed?[.406,.156,.098]:[.621,.539,.428],5);
    }
    // Small nicks interrupt the pigment at irregular points along both band edges.
    for(let j=0;j<20;j++){
      const a=rng()*TAU,sign=j%2?1:-1,n=normal(sign*(edge+.002+rng()*.019),a);
      spot(n,.012+rng()*.015,.30+rng()*.5,[.705,.571,.420],5,.00165);
    }
    for(let i=0;i<22;i++){
      const h=rng()*2-1,lon=TAU*rng(),rr=Math.sqrt(1-h*h);
      const n=[rr*Math.cos(lon),h,rr*Math.sin(lon)],[bx,by]=basis(n),turn=rng()*TAU;
      const tangent=add(mul(bx,Math.cos(turn)),mul(by,Math.sin(turn)));
      const side=cross(n,tangent),span=.040+rng()*.110,width=.0036+rng()*.005;
      const bend=(rng()-.5)*.032,onRed=Math.abs(dot(axis,n))<.265;
      const colour=onRed?[.473,.169,.107]:[.632,.556,.438];
      const lip=onRed?[.729,.358,.232]:[.913,.837,.694];
      const uv=(t,w)=>mul(unit(add(n,add(mul(tangent,span*(t-.5)),mul(side,w+bend*Math.sin(t*Math.PI))))),r+.00115);
      for(let k=0;k<4;k++){
        const t=k*.25,t1=(k+1)*.25,w=width*(.12+.88*Math.sin(t*Math.PI)),w1=width*(.12+.88*Math.sin(t1*Math.PI));
        panel(mesh,uv(t,0),uv(t,w),uv(t1,w1),uv(t1,0),6,colour,n);
        if(i%3===0)panel(mesh,uv(t,-w*.45),uv(t,0),uv(t1,0),uv(t1,-w1*.45),6,lip,n);
      }
    }
    return mesh;
  }

  const Y_START=6.9,Y_DROP=18.7,Z_START=1.2,Z_RUN=5.8,Z_RUNOUT=4.4;
  const Z_LAND=Z_START+Z_RUN+Z_RUNOUT;
  const LAND_SLOPE=-2*Y_DROP/(Z_RUN+3*Z_RUNOUT);
  const ROOT_SLOPE=-.26,ROOT_EASE=2.65;
  const Y_CONTACT=Y_START-Y_DROP-.66*Math.hypot(1,LAND_SLOPE);
  function bankY(z) {
    const d=z-Z_LAND;
    return Y_CONTACT+ROOT_SLOPE*d+(LAND_SLOPE-ROOT_SLOPE)*ROOT_EASE*(1-Math.exp(-d/ROOT_EASE));
  }
  function bankX(z) {
    const d=z-Z_LAND;
    return .35+smooth(.0,7,d)*(1.55*Math.sin(.28*d)+1.08*Math.sin(.13*d));
  }

  function uHollowPose(phase,lateral=0,aspect=16/9){
    const t=clip(Number(phase)||0),side=clampSide(lateral),drift=Math.sin(Math.PI*t);
    const z=Z_START+Z_RUN*t+Z_RUNOUT*t*t*t,y=Y_START-Y_DROP*t*t;
    const x=.35+side*1.05+.24*drift*Math.sin(2.4*t);
    const ball=[x,y,z];
    const distance=5.10+.26*drift;
    const eye=[x*.42-.27+.15*Math.sin(3*t),y+2.01+.50*drift,z-distance];
    const aimDepth=distance+1.6;
    const narrow=Math.min(1,Math.max(.43,aspect/1.53));
    const aimX=eye[0]+(x-eye[0])*aimDepth/distance-1.54*drift*narrow;
    const aimY=eye[1]+(y-eye[1])*aimDepth/distance+.095+.71*(1-drift);
    return {eye,target:[aimX,aimY,z+1.6],ball};
  }

  function uHollowMesh(seed=18101){
    const mesh=new UMesh(),rng=random(seed^883251);
    const wood=[.31,.184,.113],wetWood=[.215,.145,.105],deep=[.185,.127,.091];
    const moss=[.215,.289,.132],leaf=[.148,.268,.127],water=[.36,.51,.51],amber=[.61,.381,.201];
    const twist=(rng()-.5)*.8;
    const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
    function edges(a) {
      const door=smooth(.55,.963,Math.sin(a+.055));
      const sky=smooth(.75,.982,Math.cos(a-2.04));
      const fracture=.46*Math.sin(9*a+twist)+.35*Math.sin(17*a-.8)+.20*Math.sin(33*a+.4);
      return [-23+18.3*door+fracture*(.35+.75*door),14.7-10.0*sky+fracture*(.75+sky)];
    }
    function shell(a,y,offset=0){
      const cx=.28*Math.sin(y*.31)+.17*Math.sin(y*.76);
      const cz=3.1+.19*(6-y)+.26*Math.sin(y*.35);
      const deform=1+.088*Math.sin(3*a+y*.17+twist)+.045*Math.sin(7*a-y*.22)
                     +.031*Math.sin(15*a+.28*y)+.020*Math.cos(31*a+y*.33);
      const axial=1+.042*Math.sin(y*.73+2*a)+.027*Math.cos(y*1.19-a);
      return [cx+(5.70*deform*axial+offset)*Math.cos(a),y,cz+(8.43*deform*axial+offset)*Math.sin(a)];
    }
    function wallColor(a,y){
      const opening=Math.exp(-(angleDelta(a,2.04)**2)/.25)*smooth(1,8,y);
      const pocket=.55+.19*Math.sin(6*a+.3*y)+.12*Math.cos(11*a-.16*y);
      const lit=Math.max(.35,pocket)+.58*opening;
      return tone(mix(wood,wetWood,.24+.25*Math.sin(a+.25*y)),lit+.35);
    }
    // One connected, uneven shell; its broken upper lip is a real skylight and
    // the raised lower lip cuts a navigable downstream arch through the timber.
    const sectors=108,bands=33;
    const rings=Array.from({length:sectors+1},(_,i)=>{
      const a=i*TAU/sectors,[bottom,top]=edges(a);
      const surface=(angle,height)=>shell(angle+.018*Math.sin(.37*height+4*angle),height);
      return Array.from({length:bands+1},(_,j)=>{
        const y=bottom+(top-bottom)*j/bands,p=surface(a,y);
        const around=sub(surface(a+.012,y),surface(a-.012,y));
        const up=sub(surface(a,y+.08),surface(a,y-.08));
        const inward=unit(cross(around,up));
        // The bark grain and surface normals continue around the cavern folds.
        return [...p,a/TAU*14+.055*Math.sin(.38*y+a),y*.205+.067*Math.sin(3*a),...inward];
      });
    });
    for(let i=0;i<sectors;i++){
      const a=i*TAU/sectors,b=(i+1)*TAU/sectors,ea=edges(a),eb=edges(b);
      for(let j=0;j<bands;j++){
        const p0=rings[i][j],p1=rings[i+1][j],p2=rings[i+1][j+1],p3=rings[i][j+1];
        const normal=[-Math.cos((a+b)*.5),.04,-Math.sin((a+b)*.5)];
        panel(mesh,p0,p1,p2,p3,1,wallColor(a,p0[1]),normal,wallColor(b,p1[1]),wallColor(b,p2[1]),wallColor(a,p3[1]));
      }
      for(const edge of [0,1]){
        const v=edge===0?-.3:.30,p0=shell(a,ea[edge]),p1=shell(b,eb[edge]);
        const p2=shell(b,eb[edge]+v,.88),p3=shell(a,ea[edge]+v,.88);
        const highlight=edge===1?[.405,.288,.172]:[.282,.201,.137];
        panel(mesh,p0,p1,p2,p3,1,tone(highlight,.9+.14*rng()),[0,edge===1?1:-1,0]);
      }
    }
    // Split fibres reach in from the edge of each aperture, with unequal pointed tips.
    for(let i=0;i<77;i++){
      const a=rng()*TAU,e=edges(a),upper=i%3!==0,y=e[upper?1:0];
      const p=shell(a,y,-.09),q=shell(a+.012,y+(upper?-.46:.42),-.18-rng()*.33);
      const tip=shell(a+.025*(rng()-.5),y+(upper?-1:1)*(.38+rng()*1.09),-.28-rng()*.33);
      timber(mesh,[p,q,tip],[.08+rng()*.17,.05+rng()*.10,.006],5,1,tone(wood,1.28+rng()*.28),.13);
    }
    // Interlocking flutes are modeled relief rather than painted streaking.
    for(let i=0;i<41;i++){
      const a=rng()*TAU,e=edges(a),y0=e[0]+.5+rng()*(e[1]-e[0])*.65;
      const len=Math.min(e[1]-y0-.18,2.5+rng()*7.8);if(len<.6)continue;
      const count=9,path=[],r=[];
      for(let j=0;j<count;j++){
        const t=j/(count-1),y=y0+len*t,theta=a+.035*Math.sin(t*5+i)+.022*t;
        path.push(shell(theta,y,-.12-.065*Math.sin(t*Math.PI)));
        r.push(.025+(.08+.06*(i%3))*Math.sin(t*Math.PI)**.62);
      }
      timber(mesh,path,r,6,1,tone(i%4===0?deep:wood,.92+rng()*.25),.11,false);
    }
    // Two recognizable root elbows near the flight line, with open space for ball and lens.
    const roots=[
      [[-4.9,8.0,4],[-3.0,4.7,5.7],[-4.8,1.9,6.3],[-3.1,.8,7.8],.44],
      [[5.1,5.9,7],[3.3,4.7,6.8],[3.14,2.5,8.0],[4.0,1.7,8.7],.52],
      [[-4.9,-1.7,9],[-2.8,-3.3,10.2],[-4.9,-4.1,10.6],[-3.35,-7.3,11.6],.32],
      [[4.8,-4.8,10.9],[2.5,-5.7,11.9],[3.3,-7.3,12.6],[2.5,-8.7,13.3],.38],
      [[-5.0,-11.1,12.9],[-2.9,-10.9,13.4],[-3.3,-13.8,14.7],[-1.95,-15.0,16.0],.48]
    ];
    for(let j=0;j<roots.length;j++){
      const [a,b,c,d,width]=roots[j],path=[],r=[];
      for(let i=0;i<=22;i++){
        const t=i/22;path.push(bezier(a,b,c,d,t));r.push(width*(1-.93*t)**.62);
      }
      timber(mesh,path,r,9,1,tone(wetWood,1.37),.14);
      for(let i=0;i<3;i++){
        const k=8+4*i,ox=path[k],side=Math.sign(ox[0]);
        const q=add(ox,[-side*.38,-.6,.15]),tip=add(q,[side*(rng()-.25)*.35,-.65-rng()*.53,.2]);
        timber(mesh,[ox,q,tip],[width*.26,.059,.006],5,1,tone(wetWood,1.12));
      }
    }
    // Live greenery outside the overhead split crosses only its flanks.
    // These are curved woody boughs and folded individual blades against the sky.
    for(let i=0;i<5;i++){
      const side=i%2?-1:1,theta=2.04+side*(.29+rng()*.18),y=edges(theta)[1]+.5+rng()*1.25;
      const root=shell(theta,y,.92),tip=add(root,[side*1.35,.27+rng()*.56,.75]);
      const mid=mix(root,tip,.45);mid[1]-=.22;
      timber(mesh,[root,mid,tip],[.13,.088,.024],6,1,tone(wood,1.08));
      for(let j=0;j<16;j++){
        const t=(j+.75)/16,p=mix(mid,tip,t),f=j%2?1:-1;
        const end=add(p,[side*(.035+rng()*.08),-.11-rng()*.1,f*(.15+rng()*.13)]);
        const centre=mix(p,end,.47),a=add(centre,[.044,.021,0]),b=add(centre,[-.052,.009,.025]);
        face(mesh,p,a,end,3,tone(leaf,.77+.28*t),[0,1,0]);
        face(mesh,p,end,b,3,tone(leaf,.69+.26*t),[0,1,0]);
      }
    }
    // Each shelf projects from the bark. Its folded pinnae face different directions
    // around a real woody stem, and fine feeder roots hang from the underside.
    function fronds(base,a,size,tint,tile=3){
      const u=(tile%2)*.5+.003,v=Math.floor(tile/2)*.5+.003,span=.494;
      const forward=[Math.cos(a),0,Math.sin(a)],across=[-forward[2],0,forward[0]];
      for(let j=0;j<3;j++){
        const angle=(j-1)*.84,dir=add(mul(forward,Math.cos(angle)),mul(across,Math.sin(angle)));
        const side=[-dir[2],0,dir[0]],length=size*(.81+.22*rng()),width=size*(.39+.11*rng());
        const ribs=[];
        for(let k=0;k<3;k++){
          const x=k-1,fold=1-Math.abs(x);
          const root=add(base,add(mul(side,x*width*.85),mul(dir,-.07*length)));
          const tip=add(base,add(mul(side,x*width),mul(dir,length*(.53+.15*fold))));
          root[1]-=.035*length*Math.abs(x);tip[1]+=length*(.77+.22*fold);
          ribs.push([[...tip,u+span*k*.5,v],[...root,u+span*k*.5,v+span]]);
        }
        for(let k=0;k<2;k++){
          const [top,bottom]=ribs[k],[right,low]=ribs[k+1];
          mesh.quad(top,right,low,bottom,10,tone([.94,1,.81],tint*(.94+.08*j)));
        }
      }
    }
    function barkLedge(a,y,span,reach,light){
      const surface=shell(a,y,-.08),normal=unit([-Math.cos(a),0,-Math.sin(a)]);
      const tangent=[-normal[2],0,normal[0]];
      const pt=(t,s,h)=>add(surface,add(mul(tangent,t*span),add(mul(normal,s*reach),[0,h,0])));
      const crosscuts=[[-1,.10,-.08],[-.65,.67,.015],[-.11,1,.075],[.50,.88,.040],[1,.17,-.09]];
      for(let j=0;j<4;j++){
        const [x0,s0,h0]=crosscuts[j],[x1,s1,h1]=crosscuts[j+1];
        const a0=pt(x0,-.34,h0+.19),a1=pt(x1,-.34,h1+.18),b0=pt(x0,s0,h0),b1=pt(x1,s1,h1);
        const c0=pt(x0,s0*.38,h0-.18-.27*s0),c1=pt(x1,s1*.39,h1-.17-.27*s1);
        panel(mesh,a0,a1,b1,b0,1,tone(wetWood,light),[0,1,0],
          tone([.251,.226,.138],light),tone([.242,.216,.121],light),tone(wetWood,light));
        const cushion=pt((x0+x1)*.5,(s0+s1)*.21,(h0+h1)*.5+.155);
        const left=add(cushion,mul(tangent,-.16*span)),right=add(cushion,mul(tangent,.14*span));
        const front=add(cushion,mul(normal,.16*reach)),peak=add(cushion,[0,.044,0]);
        face(mesh,left,peak,front,3,tone([.190,.240,.112],light),[0,1,0]);
        face(mesh,peak,right,front,3,tone([.203,.251,.123],light),[0,1,0]);
        panel(mesh,b0,b1,c1,c0,1,tone(wetWood,1.30),normal);
      }
      const root=pt(-.08,.38,.09);
      fronds(root,Math.atan2(normal[2],normal[0]),span*(.83+.28*rng()),.86+light*.25);
      for(let j=0;j<6;j++){
        const x=(rng()-.5)*1.12,r0=pt(x,.41+rng()*.19,.01);
        const len=.27+rng()*.81,lean=(rng()-.5)*.24;
        const r1=add(r0,add(mul(normal,.11),[lean,-len*.34,0]));
        const r2=add(r1,add(mul(tangent,-lean*.7),[0,-len*.47,0]));
        const r3=add(r2,add(mul(normal,-.09),[lean*.4,-len*.22,0]));
        timber(mesh,[r0,r1,r2,r3],[.039+.024*rng(),.026,.018,.005],4,1,tone(wood,1.30+rng()*.16),.055,false);
      }
    }
    for(const [a,y,size,reach,light] of [[2.28,7.05,.82,.39,1.35],[.71,4.35,.77,.41,1.14],
      [2.83,1.15,.85,.39,1.10],[.55,.05,.80,.41,.88],[2.40,-4.65,.79,.43,1.09],
      [.70,-6.10,.70,.41,1.16],[2.54,-10.65,.99,.53,1.23],[.55,-12.1,.89,.52,.91]]){
      const [bottom,top]=edges(a);if(y>bottom+.4&&y<top-.25)barkLedge(a,y,size,reach,light);
    }
    for(const [a,amount] of [[1.82,.79],[2.22,.87],[2.39,.69]]){
      const p=shell(a,edges(a)[1]+.11,-.22);
      fronds(p,a+Math.PI,amount,1.08,0);
    }
    // Wet channels lie on a particular wall and pick up silver highlights from above.
    for(let n=0;n<3;n++){
      const a=2.83+n*.036;
      let oldL,oldR;
      for(let i=0;i<48;i++){
        const y=8.6-.41*i,aa=a+.018*Math.sin(y*.99)+.014*Math.cos(y*1.6+n);
        const l=shell(aa,y,-.175),r=shell(aa+.006+.003*Math.sin(i),y,-.18);
        if(i>0)panel(mesh,oldL,oldR,r,l,9,tone(water,.7+.23*Math.cos(.58*i+n)),[-Math.cos(aa),0,-Math.sin(aa)]);
        oldL=l;oldR=r;
      }
    }

    // Lower root turns the drop into a downhill run. At the final pose its slope
    // matches the incoming velocity and the sphere is tangent to the bank.
    function rampPoint(z,s){
      const width=2.65+.32*Math.sin(z*.41)+.08*Math.cos(1.7*z);
      const centre=bankX(z);
      const y=bankY(z)+.25*Math.abs(s)**3+.035*s*Math.sin(.77*z);
      return [centre+width*s,y,z];
    }
    function rampColor(z,s){
      const hue=.91+.094*Math.sin(.55*z+s*3)+.052*Math.cos(.24*z-3*s);
      return tone(mix(amber,moss,smooth(.83,1,Math.abs(s))*.86),hue);
    }
    // The broken upstream nose begins just behind the eventual tangent point.
    // Carrying the steep bank farther uphill would block the trailing lens at exit.
    const rampStart=Z_LAND-.62,rampEnd=40;
    for(let j=0;j<16;j++){
      const side=-1+j/8,next=side+.125;
      const a=rampPoint(rampStart,side),b=rampPoint(rampStart,next);
      const c=add(b,[-next*.11,-.54+.12*Math.cos(next*8),.12]),d=add(a,[-side*.11,-.54+.12*Math.cos(side*8),.12]);
      panel(mesh,a,b,c,d,1,wetWood,[0,0,-1]);
    }
    for(let i=0;i<60;i++){
      const z=rampStart+(rampEnd-rampStart)*i/60,zn=rampStart+(rampEnd-rampStart)*(i+1)/60;
      for(let j=0;j<16;j++){
        const a=-1+j/8,b=a+1/8;
        panel(mesh,rampPoint(z,a),rampPoint(z,b),rampPoint(zn,b),rampPoint(zn,a),2,rampColor(z,a),
          [0,1,.25],rampColor(z,b),rampColor(zn,b),rampColor(zn,a));
      }
      for(const side of [-1,1]){
        const a=rampPoint(z,side),b=rampPoint(zn,side),c=add(b,[-side*.32,-.95,0]),d=add(a,[-side*.32,-1,0]);
        panel(mesh,a,b,c,d,1,wetWood,[side,0,0]);
      }
    }
    // Volumetric ground and a meandering blue-green creek beyond the outlet.
    const groundY=(x,z)=>bankY(Math.max(19,z))-.84+.3*Math.cos(.28*x+.43*z)+.15*Math.sin(.8*x-z*.09);
    for(let z=18;z<47;z+=2)for(let x=-16;x<16;x+=2){
      const pt=(xx,zz)=>[xx,groundY(xx,zz),zz];
      const c=tone([.72,.79,.56],.75+rng()*.22);
      panel(mesh,pt(x,z),pt(x+2,z),pt(x+2,z+2),pt(x,z+2),4,c,[0,1,0]);
    }
    const creek=(z,side)=>{
      const pool=.80*Math.exp(-((z-22.0)**2)/3.3);
      const x=4.35+Math.sin(z*.34)*1.62+side*(1.17+.28*Math.sin(.67*z)+pool);
      return [x,groundY(x,z)+.16,z];
    };
    for(let i=0;i<60;i++){
      const z=18+i*.47,zn=z+.47;
      panel(mesh,creek(z,-1),creek(z,1),creek(zn,1),creek(zn,-1),5,tone(water,.86+.13*Math.cos(i*.77)),[0,1,0]);
      if(i%3===0){const p=creek(z,-.35),q=creek(z,.4);
        panel(mesh,add(p,[0,.02,0]),add(q,[0,.02,.03]),add(q,[.04,.02,.10]),add(p,[.06,.02,.085]),9,[.69,.75,.66],[0,1,0]);}
    }
    // Ferns root into the shoulder of the lower bank and the forest floor beyond it.
    for(const [z,s,scale] of [[13.96,-.95,.60],[16.65,.97,.74],[17.84,-.97,.83],[21.5,.95,.86],
                              [23.9,-.99,.91],[26.85,.99,.72],[29.65,-.98,1.04]]){
      const p=rampPoint(z,s);
      fronds(add(p,[0,.04,0]),s<0?Math.PI*.83:Math.PI*.22,scale,1.16);
    }
    for(let i=0;i<13;i++){
      const z=18.6+rng()*13.8,side=i%2?-1:1,edge=creek(z,side);
      const x=edge[0]+side*(.21+rng()*1.04);
      fronds([x,groundY(x,z)+.07,z],i*2.39+.36,.48+rng()*.70,1.05+rng()*.18,i%5===0?1:3);
    }
    function fern(x,y,z,h){
      const base=[x,y,z];
      for(let i=0;i<8;i++){
        const a=i/8*TAU+rng()*.32,dir=[Math.cos(a),0,Math.sin(a)],side=[-dir[2],0,dir[0]];
        const len=h*(.75+rng()*.38),hi=h*(.47+rng()*.52);
        for(let j=0;j<6;j++){
          const t=(j+.45)/7,stem=add(base,add(mul(dir,t*len),[0,hi*Math.sin(t*Math.PI*.72),0]));
          for(const k of [-1,1]){
            const w=h*.21*Math.sin(Math.PI*t),tip=add(stem,add(mul(side,k*w),mul(dir,h*.20)));
            face(mesh,stem,add(stem,mul(dir,h*.13)),tip,3,tone(leaf,.77+.46*t),[0,1,0]);
          }
        }
      }
    }
    for(let i=0;i<29;i++){
      const z=18.5+rng()*22,x=bankX(z)+(rng()<.5?-1:1)*(3.1+rng()*9.4);
      fern(x,groundY(x,z)+.1,z,.64+rng()*1.14);
    }
    for(let j=0;j<17;j++){
      const z=22+rng()*23,x=(j%2?-1:1)*(5.7+rng()*10.5),y=groundY(x,z),h=10+rng()*12;
      const tilt=(rng()-.5)*.65,r=.36+rng()*.48;
      timber(mesh,[[x,y,z],[x+.09,y+h*.16,z],[x+tilt*.45,y+h*.59,z],[x+tilt,y+h,z-.21]],
        [r*1.46,r,r*.58,.07],8,1,tone(wood,.76+rng()*.28),.15);
      for(let k=0;k<10;k++){
        const t=.31+k*.058,a=k*2.39+j*.68, reach=h*(.18*(1-t)+.038);
        const ox=x+tilt*t,oy=y+h*t,dx=Math.cos(a),dz=Math.sin(a);
        const root=[ox,oy,z],end=[ox+dx*reach,oy+.3,z+dz*reach],crosswise=[-dz,0,dx];
        timber(mesh,[root,end],[.10,.01],5,1,wood,0);
        const left=add(end,mul(crosswise,.45*reach)),right=add(end,mul(crosswise,-.39*reach));
        const front=add(end,[dx*reach*.33,-.36,dz*reach*.33]),mid=add(end,[0,.30,0]);
        face(mesh,left,mid,front,3,tone(leaf,.77+.18*rng()),[0,1,0]);
        face(mesh,right,front,mid,3,tone(leaf,.79+.21*rng()),[0,1,0]);
      }
    }
    return mesh;
  }
  function uHollowLightMesh(seed=18101){
    const mesh=new UMesh(),rng=random(seed^12974);
    const across=[-1,-.53,0,.53,1],softEdge=[0,.39,1,.39,0];
    const heights=[0,.10,.26,.49,.69,.86,1],fade=[0,.88,.93,.68,.39,.09,0];
    const broad=unit([.92,.17,.35]),warm=[.97,.89,.67];
    for(let i=0;i<5;i++){
      const origin=[-3.4+rng()*1.08,7.3+rng()*1.76,8.35+rng()*1.45];
      const end=add(origin,[1.15+rng()*.91,-7.2-rng()*3.8,-1.64-rng()*1.04]);
      const near=.14+.095*rng(),wide=.43+.53*rng(),intensity=.73+.24*rng();
      let previous=null;
      for(let j=0;j<heights.length;j++){
        const t=heights[j],p=mix(origin,end,t);
        const width=near*(1-t)+wide*(.24*t+.76*Math.sin(t*Math.PI*.85));
        const row=across.map((x,k)=>[...add(p,mul(broad,x*width)),fade[j]*softEdge[k]*intensity,0]);
        if(previous)for(let k=0;k<row.length-1;k++){
          panel(mesh,previous[k],previous[k+1],row[k+1],row[k],8,warm,[0,.15,-1]);
        }
        previous=row;
      }
    }
    return mesh;
  }
  // A translucent celadon pace ball, banded with ivory slip. Smooth radial
  // normals keep its silhouette legible without duplicating the hero's 3k mesh.
  function uPacerMesh(){
    const mesh=new UMesh(),axis=unit([.871,.415,.264]),[u,v]=basis(axis);
    const stops=[-1.571,-1.28,-1.03,-.75,-.49,-.29,-.19,0,.19,.29,.49,.75,1.03,1.28,1.571];
    const sides=22;
    let previous,from;
    for(const lat of stops){
      const ring=Array.from({length:sides},(_,i)=>{
        if(Math.abs(lat)>1.57)return mul(axis,.60*Math.sign(lat));
        const a=i*TAU/sides;
        return add(mul(axis,.60*Math.sin(lat)),mul(add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),.60*Math.cos(lat)));
      });
      if(previous){
        const latitude=Math.abs((from+lat)*.5);
        const glaze=latitude<.19?[.11,.58,.58]:latitude<.29?[.99,.99,.88]:[.42,.97,.90];
        for(let i=0;i<sides;i++){
          const k=(i+1)%sides;
          panel(mesh,previous[i],previous[k],ring[k],ring[i],6,glaze,add(previous[i],ring[k]));
        }
      }
      previous=ring;from=lat;
    }
    return mesh;
  }
  Object.assign(globalThis,{uHeroMesh,uPacerMesh,uHollowMesh,uHollowPose,uHollowLightMesh});
})();
