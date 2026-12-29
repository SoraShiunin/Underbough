// Silhouette landmarks and shoreline details. No extra scene nodes. Coarse and
// detailed forms use one layout stream and separate streams for fine detail.
const ULandforms=(()=>{
  const {Form,tau,C,S,offset,polar,mix,tint,axes,frond,shell,coral,toadstool}=UBForm;
  const bank=uNaturalBank(),pig=uPigment;
  const marker=(block,seed)=>block===0?1:Math.floor(stream(seed^Math.imul(block+218,0x293ffa13))()*3);
  function springFoot(index,seed){
    const block=Math.floor(index/4),id=1;
    const rng=stream(seed^Math.imul(block+71,0x71bc9ff3)^Math.imul(47+id,0x0472d1bd));
    const z=(block*4+marker(block,seed))*SCENE_CHUNK+5.9+rng()*4.2;
    return {z,side:rng()<.54?-1:1};
  }
  function site(mesh,index,seed,id,far,crowns,shade,block){
    const rng=stream(seed^Math.imul(block+71,0x71bc9ff3)^Math.imul(47+id,0x0472d1bd));
    const z=index*SCENE_CHUNK+5.9+rng()*4.2;
    const tide=id===5||id===11||id===12,water=id===13;
    const side=id===9?-1:water&&block===0?-1:tide&&block===0?1:rng()<.54?-1:1;
    const [a,b]=uTrailCreek(z);
    const x=id===1?side*(11.17+rng()*1.24):
      id===3?side*(9.76+rng()*1.16):
      side<0?-9.2-rng()*2.9:tide?a+(b-a)*.64:Math.max(9.4+rng()*3.1,b+.51);
    const r=.82+.29*rng(),turn=Math.atan(slopeX(z))+(rng()-.5)*.51-(id===1?side*.47:0);
    const anchor=bank(z,x),g=new Form(mesh,stream(seed^Math.imul(index+341,0x1dfa131)),far);
    const X=-side*C(turn),Z=side*S(turn);
    const pt=(u,y,v)=>offset(anchor,r*(u*X+v*S(turn)),r*y,r*(u*Z+v*C(turn)));
    const ground=(u,v,lift=0)=>{
      const p=pt(u,0,v);
      return bank.world(p[0],p[2],z+v*r,x-u*r*side,lift*r);
    };
    const register=(p,w,h,d)=>{if(crowns)crowns.push([p[0],p[1],p[2],turn,w*r,h*r,d*r]);};
    const h=U_HABITATS[id];
    // Ambient occlusion at the foot follows bank facets. Real directional
    // shadow casting is handled by the light pass, including the moving sun.
    if(shade&&!far&&id!==14){
      const o=ground(0,0,.036),rx=tide?1.57:1.86,rz=2.1;
      let edge;
      for(let j=0;j<=12;j++){
        const a=tau*j/12,p=ground(rx*C(a),rz*S(a),.035);
        if(edge)shade.tri(o,p,edge,0,[.90,.90,.90],[0,0,0],[0,0,0]);
        edge=p;
      }
    }
    function crown(p,w,y,d,c,light,variant=0){
      register(p,w,y,d);
      const conifer=id===0||id===3,tile=conifer?0:1,willow=id===5;
      const col=id===4?[2.52,.62+.41*light[1],.28]:conifer?[.76,.94,.79]:
        id===2?[1.24,1.22,.71]:willow?[1.04,1.17,.72]:[.86,1.08,.72];
      const shrub=stream(seed^Math.floor(p[0]*81)^Math.imul(Math.floor(p[2]*91),0x6da11085));
      const azimuth=shrub()*tau,branches=far?5:mesh.small?9:13;
      // Build the crown outwards from a real crotch. Every leaf sheet starts
      // on a supporting twig. The distant tree retains the same main forks.
      for(let j=0;j<branches;j++){
        const a=azimuth+j*2.39996+.48*(shrub()-.5),f=.44+.44*shrub();
        const rise=(.82*shrub()-.21)+(j%4===0?.34:0);
        const q=offset(p,w*r*f*C(a),r*y*(rise-(willow?.26:0)),d*r*f*S(a));
        const l=(.46+.33*shrub())*w*r,H=(.51+.21*shrub())*y*r;
        const tint=col.map(v=>v*(.89+.19*rise+.16*shrub()));
        uTreeTwig(mesh,p,q,a,r*(far?.087:.049),h.bed);
        uAttachedSpray(mesh,q,a,l,H*.88,l*.37,tile,tint,H*(variant?-.24:.12),.22,far);
        if(!far)uAttachedSpray(mesh,q,a+1.39,l*.81,H*.87,-l*.48,conifer?2:1,col,H*(variant?-.52:-.24),.21,mesh.small);
        if(willow&&j%2===0)tail(q,a,(.97+1.81*shrub())*r,c,light,.12);
      }
    }
    function spire(p,w,height,d,rows,mat=0,n=8,rough=.15,yaw=0,soft=.19,root=false){
      g.loft(p,[w*r,height*r,d*r],rows,mat,n,turn+yaw,rough,soft,root?(v)=>bank.world(v[0],v[2],z,x,-.16)[1]:null);
    }
    function stalk(points,radii,c,mat=1,n=8,d=c,cap=true){
      g.sweep(points,radii.map(v=>v*r),c,mat,mesh.small?Math.max(4,n-2):n,d,cap);
    }
    function tail(p,az,l,c,d,swirl=.07){
      const f=axes(p,az,l);
      const path=[p,f(.075,-.22,.04),f(.044,-.61,-swirl),f(.03,-1,0)];
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i],w=l*(.035-.007*i);
        const q=offset(a,w*C(az),0,w*S(az)),t=offset(b,w*C(az+.24),0,w*S(az+.24));
        mesh.tri(a,b,q,3,c,d,c).tri(q,b,t,3,c,d,d);
        if(!far&&i<3){
          g.blade(b,az+i,[[0,0,0],[l*.051,-l*.045,l*.019],[l*.07,-l*.16,0]],c,d);
        }
      }
    }
    return {g,r,z,x,id,crowns,h,pt,ground,stalk,crown,spire,tail,register,rng,far,side,turn,block};
  }

  function sequoia({g,r,h,pt,ground,stalk,crown,far,rng}){
    const height=11.6+5.4*rng(),lean=rng()*.91-.35;
    const trunk=[ground(0,0,-.89),pt(.05,1.31,0),pt(-.29,4.7,.1),pt(.08,height*.69,.21),pt(lean,height,.49)];
    stalk(trunk,[1.51,1.03,.86,.61,.41],h.deep,1,13,h.body);
    for(let i=0;i<7;i++){
      const a=i*tau/7,tip=ground(C(a)*2.09,S(a)*2.37,-.29);
      stalk([pt(-.12,3.8,.07),pt(.82*C(a),1.0,.88*S(a)),tip],[.23,.56,.27],h.bed,1,7,h.deep,false);
    }
    for(let j=0;j<3;j++){
      const s=j===0?1:-1,k=j===2?-1:1;
      const p=pt(2.40*s,6.45+j*2.7,k*.81);
      stalk([trunk[2],pt(1.47*s,5.73+j*2.1,k*.64),p],[.42,.23,.09],h.bed,1,7,h.edge);
      crown(p,1.97,.91,1.38,pig('285539'),pig('85a84c'),1);
    }
    if(far)return;
    for(let i=0;i<7;i++){
      const a=i*tau/7,u=lean+.28*C(a),v=.49+.28*S(a);
      stalk([pt(u,height-.44,v),pt(u+.17*C(a),height+.33+rng()*1.89,v+.11*S(a))],[.151,.027],h.body,0,5,h.edge,false);
    }
    for(let j=0;j<7;j++){
      const q=pt(.89-.036*j,1.09+j*.41,-.56+.21*S(j));
      g.loft(q,[r*.42,r*.19,r*.36],[[0,.46,h.edge],[.35,1,h.edge],[1,.49,h.body]],0,9,j,.13,.61);
    }
  }

  function spring({g,r,h,pt,ground,spire,far,turn,rng}){
    // Spring terraces share a single continuous profile from the source
    // to the wet bank. The lip sits just outside its supporting bedrock.
    const wall=pig('4b5544'),moss=pig('91aa46'),water=pig('49bab6'),foam=pig('d2f3ed');
    const high=6.25+rng()*1.47,mid=2.97+rng()*.55,low=1.11;
    const steps=[[-2.25,high,1.88,3.8,.87],[-.64,mid,1.73,3.76,1.34],[.93,low,1.48,3.14,1.49]];
    for(const [u,y,w,d] of steps){
      spire(pt(u,0,0),w,y,d,[[-.54,1.24,h.deep],[.28,1.13,h.deep],[.68,1.01,wall],
        [.91,.98,moss],[.987,.84,wall]],0,15,.109,-2*turn,.51,true);
    }
    const course=[[-1.42,high-.12,.78],[-.64,high+.07,1.19],[-.34,high-.04,1.21],
      [-.11,high-.34,1.14],[.12,mid+.34,1.23],[.21,mid+.07,1.39],
      [.82,mid+.04,1.68],[1.13,mid-.08,1.84],[1.44,mid-.5,1.7],
      [1.73,low+.1,1.94],[1.97,low+.05,1.87],[2.25,low+.02,1.82],
      [2.41,low-.13,1.75],[2.62,0,1.91]];
    const count=far?9:g.m.small?15:24;
    let prev;
    for(let i=0;i<=count;i++){
      const s=i/count*2-1;
      const row=course.map(([d,y,w],j)=>{
        const jet=j===3||j===4||j===8||j===9||j===13;
        const channel=S(s*9.7+j*.18)+.42*C(s*24+j*.16);
        const v=w*s*(jet?.76:1)+.46*S(j*.63)+.079*channel;
        const u=d+.114*S(s*11+j*.21)+.058*C(s*31+j*.21)-.184*s*s+(jet?.18*channel:0);
        return j===course.length-1?ground(u,v,-.13):pt(u,y+.082*channel+.027*C(s*44+j*.51),v);
      });
      if(prev)for(let k=1;k<row.length;k++){
        const flush=k===5||k===10,drop=k===3||k===4||k===8||k===9||k===13;
        if(drop&&Math.abs(s-1/count-(k<5?-.48:.41))<.109)continue;
        const mark=flush?7.854:drop?7.831:7.81;
        const c=flush?foam:drop?mix(water,foam,.31+.29*C(s*34)):water;
        g.m.quad(prev[k-1],prev[k],row[k],row[k-1],mark,c);
      }
      prev=row;
    }
    // Rock cheeks follow the waterline and hide the open cut ends even
    // from a low Freecam angle. Vary successive lips on both sides.
    for(const sign of [-1,1]){
      for(let j=0;j<5;j++){
        const u=-2.6+1.12*j,v=sign*(1.9+rng()*.49),y=j<2?high:j<4?mid:low;
        const p=pt(u,0,v),top=y*(.75+rng()*.39);
        spire(p,.77+rng()*.67,top,1.03+rng()*.63,
          [[-.41,1.63,h.deep],[.31,1.21,h.deep],[.76,.92,wall,.09],[.86,1.02,wall],
            [.97,.88,moss,-.11],[1,.49,moss]],0,10,.23,rng(),.41,true);
        if(!far)uAttachedSpray(g.m,pt(u,top*.94,v),j*2.39,1.19*r,.98*r,.31*r,g.m.garden?4:3,[.73,.97,.62]);
      }
    }
    if(far)return;
    for(let i=0;i<3;i++){
      const [u,y,w]=steps[i],lip=u+w;
      for(const sign of [-1,1]){
        // Water-polished steps break up each side of the curtain. Moss
        // hangs below the wet overhang, ferns grow towards the light.
        for(let j=0;j<3;j++){
          const v=sign*(1.11+.41*i+.74*j+.17*g.r());
          const p=pt(lip-.27-.72*g.r(),y*(.95-.079*j),v),s=(.57+.62*g.r())*r;
          g.pebble(p,s,.77*s,s*1.14,mix(wall,moss,.36*g.r()),0,g.r()*tau,.46,9);
          if(g.m.garden){
            const q=offset(p,0,.46*s,0);
            uAttachedSpray(g.m,q,-turn+1.57,.96*s,1.07*s,.23*s,16,[1.12,1.13,.77],.13*s,.34);
            uAttachedSpray(g.m,q,g.r()*tau,1.28*s,.87*s,.33*s,4,[.83,.98,.79],.18*s,.36);
          }
        }
      }
    }
    for(let j=0;j<17;j++){
      const side=j%2===0?1:-1,u=-1.52+g.r()*4.55,v=side*(1.74+g.r()*1.75);
      const p=ground(u,v,-.24),s=(.32+.81*g.r())*r;
      g.pebble(p,s*.92,s*(1.71-.31*u),s*1.13,mix(wall,moss,.09+.48*g.r()),0,g.r()*tau,.78,9);
      if(j%2===0)uAttachedSpray(g.m,p,j*2.39,1.01*s,s*.87,s*.64,3,[.94,1.12,.79],.21*s);
    }
    for(let i=0;i<5;i++){
      const u=.18+i*.36,v=(i%2?1:-1)*(1.96+.44*g.r()),p=ground(u,v,-.13),l=(1.68+.54*g.r())*r;
      const vein=[p];
      for(let j=0;j<=10;j++){
        const a=j*.49,d=.25-.016*j;
        vein.push(offset(p,l*(.14+d*S(a)),l*(.82-d*C(a)),l*.04*S(a)));
      }
      g.sweep(vein,vein.map((_,k)=>l*(.041-.0019*k)),h.bed,3,5,h.edge);
      for(let a=0;a<3;a++)frond(g,p,i+a*2.1,l*.67,l*.56,h.bed,h.edge,6,.22);
    }
  }

  function birch({g,r,h,pt,ground,stalk,crown,rng,far}){
    const lime=pig('a8bb59'),shade=pig('5a812d');
    for(let i=-1;i<=1;i++){
      const p=ground(-.49,1.4*i,-.37),y=8.1+3.1*rng(),x=.72*S(i*2)+.32;
      const mid=pt(x*.49,y*.51,i*1.72),top=pt(x,y,i*2.22),side=pt(x-1.42,y*.78,i*1.93+.47);
      stalk([p,mid,top],[.35,.20,.064],h.body,0,8,h.edge);
      stalk([mid,side],[.136,.045],h.body,0,5,h.edge,false);
      crown(top,1.37,2.44,1.36,shade,lime);
      crown(side,1.18,1.42,1.23,shade,lime);
      if(far)continue;
      // Broken lenticels follow the curvature of the bole, never a full ring.
      for(let j=0;j<21;j++){
        const t=.07+j*.043,q=mix(p,mid,t),angle=j*2.4;
        const width=r*(.356-.15*t),len=.17+.53*g.r(),high=.018+.052*g.r();
        const arc=(u,y)=>polar(q,angle+u,width,y*r);
        for(let l=0;l<3;l++){
          const a=-len+2*len*l/3,b=a+len*2/3;
          g.m.quad(arc(a,.02),arc(b,.017),arc(b,-high*(l===2?.18:1)),arc(a,-high*(l===0?.21:.7)),0,h.accent);
        }
      }
    }
    if(!far)for(let j=0;j<16;j++){
      const p=ground(.58+g.r()*1.11,g.r()*4.1-2.05,-.02),q=offset(p,.051,r*(.27+.21*g.r()),0);
      g.sweep([p,q],[.022,.013],shade,3,3,lime,false);
      g.blossom(q,.14*r,h.edge,h.fleck,7);
    }
  }

  function tor({g,r,h,ground,rng,far,z,x,block}){
    // Broad fractured granite slabs, with short, nearly flat bearing
    // faces on either side of the joint. The layout is LOD independent.
    const lichen=pig('98a466'),mica=pig('72777e'),quartz=pig('c6c1af');
    function stack(u,v,scale,count){
      const base=ground(u,v,-.27),w=scale*r;
      let rise=0;
      const fault=rng()*tau,lean=(rng()-.5)*.37;
      for(let j=0;j<count;j++){
        const width=w*(j===0?2.54:j===1?2.17:1.88*Math.pow(.79,j-2));
        const yaw=fault+.52*(rng()-.5),depth=width*(.63+.32*rng());
        const height=width*(j===1?.79:j%2===0?.37+.22*rng():.45+.32*rng());
        const p=offset(base,(rng()-.5)*width*.19+lean*rise,rise,(rng()-.5)*depth*.25);
        const c=mix(mica,quartz,.16+.52*rng()),pale=tint(c,1.12);
        const face=mix(tint(c,.71),lichen,rng()*.27),turn=(rng()-.5)*.32;
        const shape=[[j?-.19:-.62,.86,tint(c,.49)],[.09,1,face,turn*.6],
          [.43,.91,c,turn,.04],[.79,.81,tint(c,.91),-.07],[1,.54,pale]];
        g.loft(p,[width,height,depth],far?[shape[0],shape[2],shape[4]]:shape,0,12,yaw,.214,.61,
          j?null:q=>bank.world(q[0],q[2],z,x,-.31)[1]);
        rise+=height*.873;
      }
    }
    stack(0,0,.92+.23*rng(),block%3===0?6:4+Math.floor(rng()*3));
    if(block%2===0)stack(-1.01,4.52,.62,4);
    if(!far)for(let j=0;j<7;j++){
      const p=ground(.58+g.r()*1.51,-2.1+g.r()*4.1,-.04),w=.19+.53*g.r();
      g.seated(bank,z,x,p,w*r,.48*w*r,.87*w*r,mix(h.bed,h.edge,g.r()*.68),0,g.r()*tau,.57,9);
    }
  }

  function mapleTree({g,r,h,pt,ground,stalk,crown,far,rng}){
    const burnt=pig('922d17'),red=pig('d4451d'),ochre=pig('f59b27'),dark=pig('4b271c');
    const root=ground(0,0,-.55),fork=pt(.65,3.8,0),trunk=[root,pt(-.54,1.6,.15),fork,pt(.42,6.2,-.18)];
    stalk(trunk,[.94,.66,.42,.27],dark,1,9,h.bed);
    const angle=rng()*tau;
    for(let j=0;j<6;j++){
      const a=angle+tau*j/6,d=1.94+.9*rng(),y=5.1+1.73*rng(),u=C(a)*d,v=S(a)*d;
      const tip=pt(u,y,v),elbow=pt(u*.71,y-1.11,v*.65);
      stalk([j%2?fork:trunk[1],elbow,tip],[.30,.18,.086],dark,1,6,h.bed,false);
      crown(tip,2.03,1.42,1.70,j%2?burnt:red,j%2?red:ochre);
    }
    const leader=pt(.08,7.28,-.38);
    stalk([trunk[3],leader],[.26,.081],dark,1,6,h.bed);
    crown(leader,2.72,1.8,2.15,red,ochre);
  }

  function willow({g,r,h,pt,ground,stalk,crown,tail,far,rng}){
    const dark=pig('394821'),green=pig('92ac43'),tip=pig('b9ce69');
    const root=ground(0,0,-.73),fork=pt(.52,3.34,.16);
    stalk([root,pt(.05,1.47,-.28),fork],[.91,.54,.48],h.deep,1,10,h.body);
    for(let i=0;i<5;i++){
      const a=i*tau/5+.42,end=pt(2.1*C(a),4.72+.85*rng(),2.49*S(a));
      const elbow=pt(1.48*C(a),4.7,1.48*S(a));
      stalk([fork,elbow,end],[.38,.22,.11],h.bed,1,6,h.body);
      crown(end,1.73,1.21,1.84,dark,green,1);
    }
    if(!far)for(let i=0;i<7;i++){
      const p=ground(1.31*C(i),1.49*S(i),-.16);
      g.loft(p,[r*.23,r*(.64+.65*g.r()),r*.19],[[-.3,1,h.deep],[.68,.64,h.bed],[1,.28,h.body]],1,6);
    }
  }

  function gorgeFin({g,r,h,ground,far,rng,z,x,side}){
    // Longer weathered ribs frame the occasional pierced window in the gorge.
    const size=r*(4.7+4.4*rng());
    uErodedBluff(g.m,z,x+side*2.5,4.07,6.42,size,.27-.61*rng(),(rng()*4294967296)|0,6,far?0:2);
    uErodedBluff(g.m,z-4.1,x,2.87,4.1,size*.39,.42,(rng()*4294967296)|0,6,far?0:1,true);
    if(!far)for(let j=0;j<5;j++){
      const p=ground(.57+1.78*rng(),(rng()-.5)*8.1,-.14),w=.32+.81*rng();
      g.seated(bank,z,x,p,r*w,.47*r*w,r*w*1.35,mix(h.body,h.bed,rng()),0,rng()*tau,.23,8);
    }
  }

  function seracs({g,r,h,pt,ground,spire,far,rng}){
    const blue=pig('668998'),ice=pig('a8cbd3'),powder=pig('d4dfe2'),rock=pig('465155');
    const lean=(rng()-.48)*.53;
    for(let j=0;j<5;j++){
      const u=-.91+1.14*S(j*2.57),v=(j-2)*1.32;
      const height=(2.19+1.83*(1-Math.abs(j-2)*.34)+.69*rng());
      const shear=lean+.26*S(j),w=1.38+.43*rng(),run=.31*S(j*1.7);
      const rows=[[-.54,1.24,rock],[.19,1.07,blue,.11],[.51,.91,blue,shear],
        [.76,.88,ice,shear+.08,run],[.82,.94,powder,shear+.15,run],[.93,.79,powder,shear,run],
        [1,.41,h.edge,shear-.11,run]];
      spire(pt(u,0,v),w,height,1.46,rows,7.063,13,.243,.31*j,.69,true);
      if(j===2&&!far)for(let k=0;k<7;k++){
        const a=pt(u+w*shear,height*.84,v+(k-3)*.153);
        const b=pt(u+w*(shear+.96),height*(.84+.031*C(k)),v+(k-3)*.16);
        g.sweep([a,b,offset(b,0,-r*(.22+.81*g.r()),0)],[.19*r,.092*r,.005*r],powder,7.21,6,ice,false,.63);
      }
    }
    if(!far)for(let j=0;j<7;j++){
      const w=.43+.94*g.r();
      g.pebble(ground(1.11+.53*C(j),j-3,-.24),1.29*w*r,.93*w*r,1.34*w*r,powder,7.06,0,.97,12);
    }
  }

  function thicket({g,r,h,pt,ground,stalk,far,rng}){
    const shade=pig('455326'),lime=pig('7d963e'),glaze=pig('b3b874');
    for(let i=0;i<8;i++){
      const x=-1.41+2.55*rng(),z=-2.51+.70*i,h=9.6+rng()*5.28,lean=1.41+4.19*rng();
      const points=[ground(x,z,-.29)];
      const n=far?4:10;
      for(let j=1;j<=n;j++){
        const t=j/n;
        points.push(pt(x+lean*t*t,h*(t-.11*t*t*t),z+.45*S(2.7*t+i)));
      }
      const thickness=.105+.069*rng(),radii=points.map((_,j)=>thickness*(1-.8*(j/n)**1.37));
      stalk(points,radii,i%3?shade:lime,3,7,lime);
      const tip=points[n];
      for(let j=0;j<(far?2:5);j++){
        const az=i*2.45+j*2.39996,scale=r*(1.57+.39*S(j+i));
        const p=polar(tip,az,.69*scale,scale*(.18+.31*C(j)));
        uTreeTwig(g.m,tip,p,az,.047*r,shade,3);
        uAttachedSpray(g.m,p,az,.89*scale,.52*scale,.73*scale,2,[.87,1.03,.59],-.24*scale,.18,far);
      }
      for(let j=far?3:1;j<n;j++){
        const p=points[j],q=points[j+1];
        if(!far){
          const v=radii[j]*1.17;
          stalk([p,mix(p,q,.064)],[v,v*.94],glaze,0,7,shade,false);
        }
        if(j>=n*.53&&j%2===1){
          const a=i+j*2.4,end=polar(p,a,1.39*r,.48*r);
          stalk([p,end],[.038,.017],shade,3,4,lime,false);
          for(let k=0;k<(far?3:7);k++){
            const l=(.64+.27*S(k))*r;
            g.blade(mix(p,end,.47+.51*k/7),a+1.14*S(k*3.4),[[0,0,0],[.54*l,.11*l,.097*l],[l,-.23*l,0]],shade,lime);
          }
        }
      }
    }
  }

  function chalk({g,r,h,ground,far,rng,z,x}){
    const height=2.79+3.46*rng(),slant=.12+.48*rng(),turf=pig('747c3a');
    uErodedBluff(g.m,z,x-1.6,4.9,6.78,height,slant,(rng()*4294967296)|0,9,far?0:2);
    uErodedBluff(g.m,z-4.1,x+.71,2.77,3.8,.47*height,slant-.39,(rng()*4294967296)|0,9,far?0:1,true);
    if(!far)for(let k=0;k<15;k++){
      const a=k*tau/15,p=ground(2.48+.92*C(a),4.09*S(a),-.051);
      const size=(.26+.24*g.r())*r,tip=offset(p,0,size*.74,0);
      g.rosette(p,size,size*.89,turf,pig('acc066'),8);
      g.sweep([p,tip],[.022,.012],turf,3,3,turf,false);
      g.blossom(tip,.16*size,h.fleck,h.accent,7);
    }
  }

  function veil({g,r,h,pt,ground,tail,register,far,rng}){
    const length=3.38+2.42*rng(),radius=1.73+.82*rng(),base=ground(0,0,-.36);
    toadstool(g,base,length*r,radius*r,h.bed,h.body,h.fleck,.12);
    const top=offset(base,.12*r*length,r*length,0);
    register(top,radius,1.27,radius);
    for(let j=0;j<(far?6:23);j++){
      const a=tau*j/(far?6:23),d=.81*radius*r,q=polar(top,a,d,-.031*radius*r);
      tail(q,a,(.97+1.77*g.r())*r,h.body,h.accent);
    }
    for(let j=0;j<3;j++){
      const a=j*2.39,y=1.33+rng()*1.34;
      toadstool(g,ground(C(a)*1.76,S(a)*2.12,-.14),y*r,1.22*r,h.edge,h.body,h.accent,C(a)*.32);
    }
    if(!far)for(let j=0;j<9;j++){
      const a=j*2.4,p=ground(C(a)*2.19,S(a)*2.56,-.11);
      g.rosette(p,.56*r,.66*r,h.bed,h.fleck,7,7.53);
    }
  }

  function mangrove({g,r,h,pt,ground,stalk,crown,crowns,far,rng}){
    const shade=pig('28472a'),leaf=pig('829c3c');
    const joint=pt(-.17,2.7,.03),fork=pt(.54,5.1,.23);
    stalk([joint,pt(.24,3.54,.06),fork],[.79,.58,.47],h.deep,1,9,h.body);
    for(let j=0;j<9;j++){
      const a=tau*j/9+.08,w=2.21+.53*rng(),q=ground(C(a)*w,S(a)*w,-.31);
      const knee=pt(C(a)*w*.77,1.11+.47*rng(),S(a)*w*.77);
      const start=mix(joint,fork,rng()*.39);
      stalk([start,pt(C(a)*w*.49,2.27,S(a)*w*.49),knee,q],[.37,.26,.151,.117],h.body,1,7,h.deep);
      if(!far){
        if(crowns)(crowns.wetFeet??=[]).push([q,.19*r]);
        const toe=ground(C(a-.21)*w,S(a-.21)*w,-.15);
        stalk([knee,mix(knee,toe,.64),toe],[.11,.087,.08],h.bed,1,5,h.deep,false);
        for(let k=0;k<3;k++){
          const p=mix(knee,q,.34+.14*k);
          shell(g,polar(p,a,.107*r),a,.17*r,h.body,h.edge,false);
        }
      }
    }
    for(let j=0;j<4;j++){
      const a=tau*j/4+.13,p=pt(2.07*C(a),6.23+.72*rng(),2.13*S(a));
      stalk([fork,p],[.37,.096],h.bed,1,7,h.body);
      crown(p,2.36,1.53,2.3,shade,leaf);
    }
  }

  function pipes({g,r,h,ground,spire,far,rng,z,x}){
    const lichen=pig('737d61'),basalt=pig('404a51'),face=pig('5c6567');
    const plateau=3.38+3.03*rng(),joint=.85+.51*rng(),slope=rng()-.5;
    // A fractured headland. Joint faces share a direction but stop at
    // different heights, tapering to broken rock at the water's edge.
    for(let i=-1;i<=1;i++)for(let j=-2;j<=2;j++){
      const along=j+(i&1)*.50,dx=i*.865+along*slope*.41;
      const x=dx*joint,z=along*joint;
      const cut=Math.max(.08,.92-.26*i-.15*Math.abs(j)-.124*S(j*1.83+i));
      const y=plateau*cut*(.63+.56*rng()),w=joint*(.57+.14*rng());
      const c=mix(face,lichen,rng()**2*.65);
      const shift=(rng()-.5)*.51,roll=.03+rng()*.138;
      const p=ground(x,z,-.11);
      const rows=far?[[-.5,1.08,h.deep],[1,.93,c,shift]]:
        [[-.55,1.13,h.deep],[.12,1.02,basalt],[.41,.99,face,.31*shift],
         [.72,1.01,basalt,.62*shift],[1-roll,.92,face,shift],[1,.72,c,shift+.08]];
      spire(p,w,y,w*.967,rows,0,6,.087,.07,.095,true);
    }
    if(!far)for(let k=0;k<11;k++){
      const p=ground(.99+1.25*g.r(),-2.7+.51*k,-.087),w=(.24+.64*g.r())*r;
      g.seated(bank,z,x,p,w,w*(.45+.53*g.r()),.91*w,mix(basalt,h.bed,.32),0,g.r()*tau,.29,6);
    }
  }

  function reef({g,r,h,pt,ground,stalk,far,rng}){
    const orange=pig('ce614a'),tangerine=pig('ffac62'),red=pig('b93d39');
    const sponge=pig('934367'),lip=pig('fea286'),green=pig('2c997a');
    // Hollow barrel sponges. The dark recessed osculum has an actual rim
    // and sits below the lip, with branching elkhorn beside the colony.
    for(let i=0;i<6;i++){
      const a=i*2.4,l=i===0?0:1.35+.53*rng(),height=i===0?3.77:1.2+1.63*rng();
      const p=ground(l*C(a),l*S(a),-.31),w=r*(.37+.14*height),y=height*r;
      const rings=[[-.13,.77,h.deep],[.37,1,sponge],[.88,.89,orange],[1,.83,lip],[.987,.63,tangerine],[.71,.49,h.deep]];
      let last,color;
      const n=far?7:13;
      for(const [t,rad,c] of rings){
        const points=Array.from({length:n},(_,j)=>{
          const b=j*tau/n,q=polar(p,b,w*rad*(1+.08*C(5*b)),y*t+.082*S(3*b+i));
          return offset(q,.31*C(a)*t,0,.31*S(a)*t);
        });
        if(last)g.band(last,points,28,color,c);
        last=points;color=c;
      }
      g.cap(offset(p,.22*C(a),.69*y,.22*S(a)),last,0,h.deep);
      if(!far)for(let k=0;k<7;k++){
        const b=tau*k/7,v=polar(p,b,w*.83,y*.085);
        const q=offset(polar(p,b,w*.96,y*.46),.13*C(a),0,.13*S(a));
        const end=offset(polar(p,b,w*.80,y*.86),.26*C(a),0,.26*S(a));
        stalk([v,q,end],[.036,.051,.035],red,28,5,lip,false);
      }
    }
    for(let j=0;j<(far?1:4);j++){
      const p=ground(1.82,-2.36+j*1.42,-.19);
      coral(g,p,1.13+.51*S(j),r*(1.33+.65*g.r()),j%2?red:orange,tangerine,true);
      if(!far)g.rosette(p,r*.91,r*1.46,green,h.film,9,27);
    }
  }

  function dune({g,r,far,rng,z,x,side,block}){
    // Windward shoulders are part of uDesertNearHeight. Only the occasional
    // exposed sandstone fin needs a separate surface in the dune field.
    if(block%5===3)uErodedBluff(g.m,z+1.7,x+side*5.2,3.1,3.74,2.7*r,.28,(rng()*4294967296)|0,14,far?0:1);
  }

  function badlands({g,r,h,ground,far,rng,z,x,side}){
    const turn=(rng()-.54)*.59,y=(4.31+5.73*rng())*r;
    const lay=(dz,dx,w,depth,height,grade)=>uErodedBluff(g.m,z+dz,x+side*dx,w,depth,height,turn,(rng()*4294967296)|0,15,far?0:grade,grade!==2);
    lay(0,1.64,4.23,6.93,y,2);
    lay(-3.43,.21,2.65,3.33,y*(.29+.27*rng()),1);
    lay(3.21,1.11,2.16,4.69,y*(.31+.46*rng()),1);
    if(far)return;
    for(let j=0;j<9;j++){
      const p=ground(1.81+1.39*g.r(),(g.r()-.5)*8.1,-.074),w=.11+.47*g.r();
      g.seated(bank,z,x,p,w,.43*w,w*1.27,mix(h.bed,h.edge,g.r()*.48),0,g.r()*tau,.28,7);
      if(j%4===0)g.rosette(p,.44*r,.57*r,pig('596444'),pig('97a573'),12);
    }
  }

  // Salt slabs have a broken rim and an exposed top. Fit the rim to the
  // bank triangle under each corner so the underside can be left open.
  function saltSlab(g,p,z,x,w,h,d,c,a,n){
    const phase=g.r()*tau,turn=axes(p,a),foot=[],cap=[];
    for(let i=0;i<n;i++){
      const t=tau*i/n,b=1+.09*S(3*t+phase)+.04*C(5*t-phase);
      const u=w*C(t)*b,v=d*S(t)*b,q=turn(u,0,v);
      q[1]=Math.min(p[1]-.02,bank.world(q[0],q[2],z,x,-.035)[1]);
      foot.push(q);
      cap.push(turn(.71*u-.08*w,h*(.78+.12*S(2*t+phase)),.71*v));
    }
    g.band(foot,cap,7.136,tint(c,.83),c);
    g.cap(turn(-.1*w,h,0),cap,7.136,c,false,tint(c,1.08));
  }
  function playa({g,r,h,ground,far,rng,z,x}){
    // Low pressure ridges of halite, with granular slabs lifting out of the pan.
    const yaw=.31*rng(),size=.36+.47*rng();
    for(let j=0;j<3;j++){
      const dx=Math.cos(j*2.4)*.79,dz=(j-1)*1.39;
      uErodedBluff(g.m,z+dz,x+dx,1.29+.42*rng(),1.42+.81*rng(),r*size*(.52+.58*rng()),yaw,(rng()*4294967296)|0,16,far?0:1);
    }
    if(far)return;
    for(let j=0;j<21;j++){
      const a=j*2.4,p=ground(1.62*C(a),2.51*S(a),-.035),w=.16+g.r()*.49;
      saltSlab(g,p,z,x,w*r,w*.29*r,w*r*.68,mix(h.body,h.edge,g.r()),a,7);
    }
  }

  const painters=[sequoia,spring,birch,tor,mapleTree,willow,gorgeFin,seracs,thicket,
    chalk,veil,mangrove,pipes,reef,dune,badlands,playa];
  // Ground-layer colonies resolve the contact between broad terrain
  // triangles and the silhouettes above them. No camera-facing billboards.
  const beds=[
    ['1e351b','789b45',.64],['1d3e2d','8bb965',1.17],['394824','aeb75c',.66],
    ['424630','a6a066',.43],['493722','bf802e',.67],['2f4221','9eab51',1.06],
    ['51462e','ac9057',.41],null,['263814','82aa46',.87],['343929','8e994d',.56],
    ['263930','70978e',.73],['324120','8b9844',.89],['33443e','7b9178',.36],
    ['0e383d','59a766',.74],null,['504e39','9c995e',.42],null
  ].map(p=>p&&[pig(p[0]),pig(p[1]),p[2]]);
  function margins(mesh,index,seed,id,shade){
    if(!beds[id])return;
    const random=stream(seed^Math.imul(index+681,0x621fec91)^Math.imul(id+17,0x6316ba77));
    const [root,tip,size]=beds[id],marsh=id===5||id===11,coast=id===9||id===12,dry=id===6||id===15||id===3;
    const colonies=mesh.small?5:marsh?25:dry?6:id===13?10:14;
    const detail=new Form(mesh,random),rush=marsh||id===13;
    for(let i=0;i<colonies;i++){
      const side=random()<(coast?.81:.52)?-1:1;
      const z=index*SCENE_CHUNK+.3+random()*15.4;
      const [a,b]=uTrailCreek(z),near=uTrailEdge(z,side)+.59;
      let x=side*(near+.39+random()**1.67*(i%3===0?8.23:3.1));
      if(marsh){
        const edge=random(),hummock=uValeNoise(z*.11,side*1.17,seed^46119);
        if(side>0)x=edge<.42?a+.26-random()*1.39:edge<.73?b-.32+random()*2.2:near+random()*Math.max(.39,a-near);
        else {
          x=-near-random()**1.38*(2.5+11.73*hummock);
          if(id===11)x=uBackwaterRoot(z,x);
        }
      }else if(side>0&&coast)x=near+Math.max(0,a-.38-near)*random();
      else if(x>a-.42&&x<b+.54&&v26Rill(z)>.26)x=i%4===1?a-.38:b+.62;
      const lush=uValeNoise(z*.25,x*.23,seed^546027);
      if(lush<.17||dry&&lush<.43)continue;
      const tall=size*(.35+.91*lush+.59*random());
      const radius=.49+(marsh?1.46:.94)*random(),tufts=mesh.small?3:marsh?7:dry?4:6;
      const wind=.21+.39*S(.13*z)+.27*random();
      const p=bank(z,x,.016);
      if(shade&&!mesh.small&&tall>.39){
        let prior;
        for(let l=0;l<=7;l++){
          const a=tau*l/7,q=bank(z+S(a)*radius,x+C(a)*radius*.76,.024);
          if(prior)shade.tri(p,q,prior,0,[.44,.44,.44],[0,0,0],[0,0,0]);
          prior=q;
        }
      }
      for(let j=0;j<tufts;j++){
        const angle=(j*2.39996+.42*random()),v=radius*random();
        const zz=z+1.23*S(angle)*v,dx=x+C(angle)*v*.72;
        const xx=id===11&&side<0?uBackwaterRoot(zz,dx):dx;
        if(Math.abs(xx)<uTrailEdge(zz,side)+.46||coast&&xx>uTrailCreek(zz)[0]-.21)continue;
        const foot=bank(zz,xx,-.053),h=tall*(.44+.56*random()),green=mix(root,tip,.63+.35*random());
        if(!marsh&&!dry&&id!==13&&j%3===0){
          const col=id===4?[1.51,.91,.61]:id===10?[.84,1,1.12]:[.97,1.13,.77];
          const tile=id===1||id===0||id===10?3:id===8?2:1;
          uAttachedSpray(mesh,foot,angle,h*.88,h*.6,h*.5,tile,col,h*.12,.17);
          uAttachedSpray(mesh,foot,angle+1.97,h*.79,h*.62,-h*.49,tile,col,-.09*h,.12,true);
        }
        if(marsh&&j%3===1&&lush>.39){
          // Broad sedge fans and floating rosettes at the waterline.
          const wet=xx>uTrailCreek(zz)[0]&&xx<uTrailCreek(zz)[1];
          if(wet)detail.rosette(foot,.42*h,.31*h,root,green,5,3);
          else uAttachedSpray(mesh,foot,angle,h*.71,h*.55,h*.32,3,[.76,.98,.52],.15*h,.11,true);
        }
        const count=mesh.small?3:dry?5:marsh?5:4;
        for(let k=0;k<count;k++){
          const yaw=angle+k*2.4,reach=h*(.12+random()*(rush?.36:.62));
          const high=h*(.59+.47*random()),radius=high*(rush?.041:.076);
          const dx=reach*C(yaw)+wind*high*(coast?.59:.18),dz=reach*S(yaw);
          const mid=offset(foot,dx*.32,high*.59,dz*.32),end=offset(foot,dx,high,dz);
          const l=offset(mid,-radius*S(yaw),0,radius*C(yaw)),q=offset(mid,radius*S(yaw),0,-radius*C(yaw));
          const mark=id===13?27:3.35;
          const V=(p,u,t)=>[...p,u,t];
          mesh.tri(V(foot,.5,0),V(l,0,.54),V(q,1,.54),mark,root,green,green)
              .tri(V(q,1,.54),V(l,0,.54),V(end,.5,1),mark,green,green,tip);
          if(marsh&&j%3===0&&k===1){
            const seed=offset(end,dx*.05,.14*h,dz*.05);
            detail.sweep([end,seed],[.028*h,.019*h],pig('724326'),3,3,pig('aa8054'));
          }
          if(id===9&&j%3===0&&k===0)detail.blossom(end,.105*h,pig('9e4279'),pig('d08ab7'),5);
        }
      }
    }
  }
  function reeflats(mesh,index,seed){
    const r=stream(seed^Math.imul(index+691,0x5577ac1));
    const g=new Form(mesh,r),slot=index%4;
    for(const side of [-1,1]){
      const z0=index*SCENE_CHUNK+3+r()*8.9,x0=side*(6.55+r()*1.35);
      // Leave both the arch aperture and the riding line open.
      if((slot===1&&side===1)||(mesh.small&&side===1))continue;
      const red=r()<.5?pig('c74334'):pig('c65a29'),tip=pig('ffba6a');
      // Each cluster has a species colour shared by its branching tips.
      const limestone=pig('928466'),coralline=pig('98445b');
      const count=mesh.small?2:3+Math.floor(r()*3);
      for(let j=0;j<count;j++){
        const theta=j*2.4+1.39*r(),z=z0+S(theta)*j*.64,x=x0+side*r()*.96;
        const w=.43+.86*r(),h=.31+.55*r(),p=bank(z,x,-.18);
        const rock=mix(limestone,coralline,r()**2*.79);
        g.loft(p,[w,h,w*.81],[[-1.27,.85,tint(rock,.51)],[.21,1,rock],[.82,.64,rock],[1,.31,tint(rock,1.08)]],
          28,7,theta,.26,.52,q=>bank.world(q[0],q[2],z,x,-.18)[1]);
        if(j===0||j===2&&!mesh.small){
          coral(g,offset(p,0,h*.71,0),theta*.52,.69+r()*.96,red,tip);
        }else if(!mesh.small){
          // Shelf corals grow out of the side of the limestone.
          for(let k=0;k<3;k++){
            const l=(.49-.094*k)*w;
            const q=polar(p,theta+k*.64,l*.95,(.53+.22*k)*h);
            g.loft(q,[l,l*.26,l*.84],[[-.68,.17,coralline],[.45,1,red],[.74,.81,tip]],28,7,theta,.21,.51);
          }
        }
      }
    }
  }
  function landmark(mesh,index,seed,id,far,crowns,shade){
    if(index<0)return;
    if(id===13){
      // Limestone shoulders behind the living reef carry scale into the
      // distance, leaving the foreground clear for kelp and the arch.
      const rock=stream(seed^Math.imul(index+931,0x671ae31));
      const side=rock()<.48?-1:1,depth=4.5+5.7*rock();
      const width=3.48+4.92*rock(),height=2.16+4.73*rock();
      const z=index*SCENE_CHUNK+3.1+9.5*rock(),x=side*(15+width+rock()*8.7);
      if(rock()>.22)uErodedBluff(mesh,z,x,width,depth,height,rock()*.56-.33,(rock()*4294967296)|0,13,far?0:1);
    }
    if(!far){
      margins(mesh,index,seed,id,shade);
      if(id===13)reeflats(mesh,index,seed);
    }
    const block=Math.floor(index/4);
    // The existing limestone arch owns its cell. Give the sponge garden its
    // own space, with a different rhythm from the sculpted reef windows.
    const slot=id===13?3:marker(block,seed);
    if(index%4!==slot)return;
    const at=index*SCENE_CHUNK+8,edge=biomeField(activeRoute,at);
    if(edge&&edge[0]!==edge[1]&&edge[2]>.18&&edge[2]<.82)return;
    const frame=site(mesh,index,seed,id,far,crowns,shade,block);
    painters[id](frame);
  }
  function foreshore(mesh,id,z,x,w,rng,inWater){
    const g=new Form(mesh,rng),h=U_HABITATS[id],a=tau*rng(),p=bank(z,x,-.035);
    if(mesh.small&&w<.39)return;
    const r=clamp(w,.16,1.08),v=r*(.33+.31*rng());
    switch(id){
      case 1:
        g.seated(bank,z,x,p,r,v,r*.87,h.bed,0,a,.82);
        if(!inWater&&r>.41)frond(g,p,a,r,r*.79,h.bed,h.edge,5,.11);break;
      case 2:
        if(!inWater)g.rosette(p,r*.61,r*.93,pig('6a7d34'),h.fleck,7);else g.seated(bank,z,x,p,r,v,r*.91,h.edge,0,a,.71);
        break;
      case 3:case 6:case 15:{
        // A loose stone is an eroded chip of its own bedrock, often
        // half buried and with the long axis tilted along the bank.
        const cool=id===3,clay=id===15;
        const col=cool?pig('656b6a'):clay?pig('96583e'):pig('9c643f');
        const mantle=mix(col,h.edge,.05+.18*rng());
        const size=.49+.47*rng(),dz=rng()-.5;
        g.loft(p,[r*size,v*(.52+.44*rng()),r*(.51+.36*rng())],
          [[-.88,.92,tint(col,.56)],[.14,1,col],[.51,.76,mantle,.14,dz*.49],[.77,.35,mantle,.24,dz*.63]],
          0,7,a,.31,.39,q=>bank.world(q[0],q[2],z,x,-.11)[1]);
        break;
      }
      case 4:
        g.seated(bank,z,x,p,r,v,.71*r,h.bed,0,a,.79);
        UContactArt.maple(g,axes(offset(p,0,v*.83),a,.29*r),h.accent,h.edge);break;
      case 5:case 11:
        if(inWater&&id===5){
          const q=offset(p,0,.066);
          const edge=Array.from({length:10},(_,i)=>polar(q,a+i*tau/10,r*.57,.012*S(i*3)));
          g.cap(q,edge,3,pig('648b36'));if(r>.37)g.blossom(q,.21*r,h.accent,h.fleck,7);
        }else g.rosette(p,r*.57,1.36*r,h.bed,h.edge,6);
        break;
      case 7:g.seated(bank,z,x,p,r,v*1.41,.78*r,h.edge,7.04,a,.94,8);break;
      case 8:g.rosette(p,r*.57,1.4*r,h.body,h.fleck,5);break;
      case 9:{
        const pebble=mix(pig('444c4c'),pig('928c75'),rng()*.64);
        g.seated(bank,z,x,p,.64*r,v*.69,r*.87,pebble,0,a,.74,8);
        if(!inWater&&r>.6)g.rosette(p,.38*r,.76*r,pig('384027'),pig('77824f'),7);
        break;
      }
      case 10:if(!inWater)toadstool(g,p,r*.62,r*.44,h.body,h.edge,h.accent);break;
      case 12:{
        const lava=pig('343f44'),patina=pig('515850');
        g.loft(p,[r*.78,v*.91,r*.64],[[-1.09,1,h.deep],[.34,1,lava],[.84,.77,lava,.18],[1,.54,patina,.21]],
          0,6,a,.24,.31,q=>bank.world(q[0],q[2],z,x,-.087)[1]);
        if(r>.72&&!inWater)shell(g,offset(p,0,v*.86),a,.11*r,lava,patina,false);
        break;
      }
      case 13:
        if(r>.76)coral(g,p,a,v*1.71,h.body,h.edge);
        else if(r>.39)g.rosette(p,.61*r,1.36*r,pig('177261'),h.film,6,27);
        else shell(g,p,a,.71*r,h.body,h.fleck);
        break;
      case 14:
        if(r>.91)g.seated(bank,z,x,p,r*.76,v*.33,r*.58,pig('956742'),0,a,.47,7);
        break;
      case 16:
        if(r>.53)saltSlab(g,p,z,x,r*.56,r*.19,r*.71,h.edge,a,6);
        break;
    }
  }
  return {landmark,foreshore,springFoot};
})();
const uHabitatLandmark=ULandforms.landmark,uHabitatForeshore=ULandforms.foreshore;
