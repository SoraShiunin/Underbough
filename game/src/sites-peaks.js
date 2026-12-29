// Ridge, ice, cane and mycelium. All coordinates in trail metres.
function uSitespeaks({id,v,side,rand,g,P,G,h,far}){
  const {tau,C,S,offset:D,mix,tint,polar,axes}=UBForm,m=g.m,pig=uPigment;
  const signs=[-1,1],snow=pig('f4fcff'),ice=pig('87d8ec'),blue=pig('327eab');
  const oak=pig('73442d'),cut=pig('ce9156'),rope=pig('e2bf86'),bark=pig('423032');
  const brass=pig('dfa454'),jade=pig('488985'),green=pig('779147'),gold=pig('ebc562');
  const tube=(path,r,c,d=c,mat=1,n=6,cap=false)=>g.sweep(path,r,c,mat,n,d,cap,.46);
  const tie=(p,q,r,c,d=c,mat=1)=>tube([p,q],r,c,d,mat,5);
  function face(a,b,c,d,mat,l,u=l){
    m.tri(a,b,c,mat,l,l,u).tri(a,c,d,mat,l,u,u);
  }
  // Loft an open strip with colour changes along its profile.
  function pleat(n,section,colors,material,closed=false){
    let prev=section(0);
    for(let i=1;i<=n;i++){
      const row=section(i/n);
      for(let j=0;j<row.length-(closed?0:1);j++){
        const k=(j+1)%row.length;
        face(prev[j],row[j],row[k],prev[k],Array.isArray(material)?material[j]:material,colors[j],colors[k]);
      }
      prev=row;
    }
  }
  function cliff(s,x,z,H,w,d,cold=false,tilt=0){
    const p=P(s*x,0,z),base=Math.min(-2.2,G(s*x,z,-2.5)[1]-p[1])/H;
    const c=cold?blue:h.bed,l=cold?ice:h.body,rim=cold?snow:h.edge;
    const rows=[[base,1.08,h.deep],[.28,.97,c],[.59,.88,c,tilt*.5,.04],
      [.73,.91,l,tilt*.76],[.91,.84,l,tilt],[.95,.87,rim,tilt],[1,.59,rim,tilt]];
    g.loft(p,[w,H,d],far?[rows[0],rows[3],rows[5],rows[6]]:rows,cold?7.163:0,10,.14*s,.13,.14);
    return D(p,w*tilt,H,0);
  }
  function icicle(root,w,length){
    const tip=D(root,.16*w,-length,.13*w),rim=Array.from({length:far?4:6},(_,j)=>polar(root,j*tau/(far?4:6),w));
    g.cap(tip,rim,7.21,ice,true,h.fleck);
  }
  function cataract(){
    // The span is a folded slab, with blue pressure bands on the soffit.
    const rib=t=>{
      const x=27*t-13.5,u=x/13.5,z=1.5+.66*S(8*t)+.18*C(27*t),r=2.9+.46*S(t*24)+u*u;
      const a=12.4-2.1*u*u+.34*S(t*32)+.49*C(t*15),b=16+1.1*u*side+.69*S(t*16)+.31*C(t*37);
      return [[-1,a+.64],[-.61,a],[.45,a+.22],[.91,a+.97],[1,b-.42],[.82,b],[.09,b+.33],[-.9,b],[-1.05,b-.67],[-.96,b-1.08]]
        .map(([k,y])=>P(x,y,z+k*r));
    };
    pleat(far?8:18,rib,[ice,blue,h.deep,blue,ice,snow,snow,snow,h.body,blue],7.163,true);
    for(let j=0;j<(far?10:29);j++){
      const t=(j+.37)/(far?10:29),p=rib(t);
      icicle(mix(p[0],p[8],.33),.17+.28*rand(),.83+2.17*rand());
    }
    for(const s of signs){
      const H=s===side?17:15;
      cliff(s,14,2.5,H,5.1,5.6,true);
      cliff(s,16.9,7,H+3.1,4.7,4.3,true,.25*s);
      if(!far)cliff(s,13,9,8.5,3.8,4.2,true);
      // The cataract turns across the face of the buttress towards the rider.
      const sheet=t=>{
        // An uneven hanging glacier spills down a notch. Shallow tongues
        // freeze high on the rock, deeper lobes meet the talus below.
        const u=t*2-1,w=u*(s===side?3.27:2.86),q=.24*S(31*t+s)+.21*C(16*t);
        const lobe=.5+.5*C(13*t+1.34*s),flute=.14*C(32*t+.41*s);
        const y=H-.94*u*u+.56*lobe+.33*S(7*t-s),toe=1.27+u*u*5.2+1.26*(1-lobe);
        const point=(x,y,z,flare=1)=>P(s*(x+.48*w*flare+q),y+flute,z-.85*w*flare+q);
        return [point(13,H-1.6,1),point(11.9,y+.07,-1),point(10.5,y,-2.5),
          point(10.21,y-.71,-3.6),point(10.03,y-2.13,-3.94,.96),point(10.22,(y+toe)*.53,-3.81-lobe*.58,.86),
          point(10.19,toe+.81,-4.71,.96),point(10.43,toe,-4.93,1.08),point(11.9,toe-1.38,-2.88,1.13)];
      };
      pleat(far?10:24,sheet,[ice,snow,h.edge,ice,h.accent,blue,ice,snow,blue],7.163);
      for(let j=0;j<(far?5:13);j++){
        const t=(j+.46)/(far?5:13),q=sheet(t),w=.19+.35*rand();
        const top=D(q[3],-.09*s,.16,-.12);
        icicle(top,w,1.42+rand()**2*(H-4.1)*(1-.69*Math.abs(2*t-1)));
        if(!far){
          tube([q[1],q[2],top,D(q[4],-.13*s,0,-.14),D(q[6],-.16*s,0,-.19),q[8]],
            [w*.4,w*.53,w*.76,w*.39,w*.24,w*.96],snow,j%2?ice:h.edge,7.17,5);
          if(j%2)g.pebble(q[7],.45+w,w*2,.68+w,h.edge,7.06,t,.79,6);
        }
      }
    }
  }
  function breaker(){
    // An avalanche cornice caught mid-curl. The back sweeps up from the
    // moraine, the inside changes from deep blue to sunlit turquoise.
    const s=side;
    const wave=t=>{
      const z=24*t-12,f=S(t*Math.PI),a=.5+.5*f,b=1.2*S(9*t),tip=8-11*f+1.1*S(16*t);
      const pts=[[10,-3],[10.9,4],[12.6,8.9],[11.3,12.6],[8.2,14.4],[tip+1.2,14.1],
        [tip,12.4],[tip-.6,14.7],[tip+.58,16.6],[7,19.5],[13.2,18.2],[17.1,14.8],[19,6],[19.4,-4]];
      return pts.map(([x,y],j)=>P(s*(x+.34*S(j+23*t)),y>9?9+(y-9)*a+b*.51:y,z+.3*C(j*.7+t*16)));
    };
    const colors=[h.deep,h.bed,blue,h.accent,ice,h.edge,ice,h.fleck,snow,snow,h.edge,ice,blue,h.deep];
    pleat(far?11:29,wave,colors,7.163,true);
    for(const t of [0,1]){
      const row=wave(t),center=mix(row[2],row[12],.55);
      g.cap(center,row,7.17,h.body,t===1,blue);
    }
    for(let j=0;j<(far?12:24);j++){
      const p=wave((j+.4)/(far?12:24));
      icicle(mix(p[6],p[7],.13),.36+rand()*.32,.7+rand()*1.8);
      if(!far){
        const w=.76+1.26*rand();
        g.pebble(p[8],w,w*.77,w*.86,snow,7.06,j,.75,7);
        tube([p[1],D(p[2],-.17*s),D(p[3],-.19*s),D(p[4],0,-.12),p[5]],
          [.26,.19,.15,.11,.08],blue,h.edge,7.17,5);
      }
    }
    for(let j=0;j<7;j++){
      const x=-s*(11.7+1.8*C(1.7*j)),z=j*3.15-8;
      g.prism(G(x,z,-.75),1.85+rand()*.79,4.1+7*rand(),.36,-s*3,h.accent,snow,far?5:8,7.163);
      if(!far)g.pebble(G(x,z,.11),2.6,1.51,2.74,snow,7.06,j,.81,8);
    }
  }
  function observatory(){
    const s=side,p=cliff(s,14,1,7.2,5.6,6,true),f=axes(p,-s*.54);
    const metal=pig('325462'),verdigris=pig('75a798'),storm=pig('465773');
    const rows=[[-1.2,1.13,h.deep],[.2,1.02,storm],[.5,.87,h.body],[4.2,.86,storm],
      [4.38,1.05,metal],[4.7,1.06,snow],[4.87,.91,brass]];
    g.loft(p,[4.6,1,4.6],far?[rows[0],rows[2],rows[3],rows[5],rows[6]]:rows,0,16,0,0);
    const pivot=f(0,5.36,0);
    // Two copper shutters leave an open slot for the telescope.
    for(const sign of signs){
      const shutter=t=>{
        const a=t*Math.PI;
        return [.21,.47,.86,1.18,1.53].map(b=>f(sign*S(b)*4.39,4.8+4.4*S(a)*C(b),-4.39*C(a)*C(b)));
      };
      pleat(far?6:14,shutter,[brass,verdigris,jade,metal,metal],7.14);
      const seam=Array.from({length:far?7:15},(_,j)=>shutter(j/(far?6:14))[0]);
      tube(seam,.15,brass,snow,7.14,6);
      if(!far)for(let i=1;i<7;i++)tube(shutter(i/7),.083,brass,metal,7.14,4);
    }
    const lens=t=>f(0,5.36+.5*t,-.866*t);
    tube([lens(-1.3),pivot,lens(4.6),lens(7.5)],[.7,1.1,.71,.93],metal,verdigris,7.15,12,true);
    for(const t of [5,7.36])tube([lens(t),lens(t+.36)],t>6?1.09:.84,brass,cut,7.14,12,true);
    tube([lens(7.69),lens(7.81)],[.91,.81],blue,h.edge,7.23,12,true);
    for(let j=0;j<(far?6:14);j++){
      const a=tau*j/(far?6:14),panel=axes(p,a);
      face(panel(4,1,-.38),panel(4,1,.38),panel(4,3.47,.38),panel(4,3.47,-.38),7.56,cut,rope);
      if(!far){
        tie(panel(3.83,.23,.49),panel(4.6,4.44,.49),.17,metal);
        g.pebble(panel(4.08,4.76,.49),.71,.32,1.21,snow,7.06,a,.83);
      }
    }
    for(const [x,z,H] of [[11,-6,5],[13,7,9],[17,9,10]])cliff(-s,x,z,H,3,3.7,true);
    if(!far)for(let j=0;j<13;j++){
      const a=tau*j/13;
      icicle(polar(p,a,4.56,4.6),.21,1.23+1.6*rand());
    }
  }

  // Squared timbers, used for the wheel paddles, braces and gallery.
  function timber(p,q,w,d,c=oak){
    const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],l=Math.hypot(dx,dy,dz);
    const a=Math.abs(dy)>.94*l?0:Math.atan2(dz,dx),r=dx*C(a)+dz*S(a);
    const end=o=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>
      D(o,-S(a)*w*i-C(a)*dy*d*j/l,r*d*j/l,C(a)*w*i-S(a)*dy*d*j/l));
    const u=end(p),b=end(q);
    g.band(u,b,1,tint(c,.73),c);
    face(...u,0,cut);face(...b,0,cut);
  }
  function tassel(p,length,c){
    const ring=D(p,0,-length*.58),q=D(p,0,-length);
    tie(p,ring,.033,rope);
    tube([ring,q],[.053*length,.108*length],brass,c,0,5,true);
    if(!far)g.pebble(ring,length*.092,length*.13,length*.092,brass,7.14,0,.7,6);
  }
  function wheel(s,z,R){
    const hub=P(11.2*s,.68,z),count=far?10:14;
    const at=(a,r,d)=>D(hub,C(a)*r,S(a)*r,d);
    for(const sign of signs){
      const mount=D(hub,0,0,sign*1.35);
      timber(P(s*7.15,-.34,z+sign*1.35),mount,.17,.23);
      timber(G(s*9.38,z+sign*1.35,-1.13),mount,.19,.16);
      if(!far){
        const post=P(s*7.15,1.82,z+sign*1.35);
        tie(D(post,0,-2.25),D(post,0,.19),.14,oak,cut);
        tube([post,D(mix(post,mount,.65),0,-.17),mount],[.069,.055,.086],rope,oak,1,5);
        timber(mount,D(mount,0,.36,0),.34,.31);
      }
    }
    tube([D(hub,0,0,-1.75),D(hub,0,0,1.75)],.28,bark,oak,1,8,true);
    tube([D(hub,0,0,-.7),D(hub,0,0,.7)],.58,cut,oak,1,9,true);
    for(const d of far?[-.28]:[-.39,.39]){
      const rim=t=>[at(t*tau,R*.86,d-.09),at(t*tau,R*.95,d-.09),
        at(t*tau,R*.95,d+.09),at(t*tau,R*.86,d+.09)];
      pleat(count,t=>far?rim(t).slice(0,2):rim(t),[oak,cut,cut,bark],1,!far);
    }
    for(let i=0;i<count;i++){
      const a=i*tau/count;
      if(!(i%2)){
        if(far)face(at(a-.34,.38,-.24),at(a+.34,.38,-.24),at(a+.045,R*.91,-.24),at(a-.045,R*.91,-.24),1,bark,cut);
        else timber(hub,at(a,.92*R,0),.42,.13,i%4?cut:oak);
      }
      if(!far&&i!==3&&i!==10){
        const left=at(a-.07,R*.86,-.56),right=at(a+.06,R*1.06,-.56);
        face(left,right,D(right,0,0,1.12),D(left,0,0,1.12),1,i%4?cut:green,oak);
        timber(at(a,R*.92,-.59),at(a,R*.92,.59),.074,.095);
      }
    }
  }
  function aqueduct(){
    for(const s of signs){
      const z=s===side?-5.4:4,rail=(j,y)=>P(7.15*s,y,-13+3.25*j);
      for(let j=0;j<=8;j++){
        const tall=j===0||j===8||j%3===1;
        const height=tall?2.36:1.04+.33*C(j*3.1+s);
        const a=rail(j,-.39),b=rail(j,height),post=tall?G(7.15*s,-13+j*3.25,-2.5):a;
        tube([post,b],tall?.189:.114,bark,tall?green:cut,1,6,!far);
        if(!far){
          tube([D(b,0,-.22),D(b,0,-.06)],tall?.216:.146,rope,cut,1,7);
          timber(D(a,-s*.39,0,0),D(a,1.62*s,0,0),.15,.135);
        }
        if(!j)continue;
        const k=j-1,old=rail(k,-.39);
        timber(old,a,.29,.26);
        if((j+(s>0?1:0))%4>1){
          tie(rail(k,.73),rail(j,.73),.104,green,cut);
          if(!far)tie(rail(k,.37),rail(j,.37),.086,cut,green);
        }else if(!far){
          const tip=mix(rail(k,.82),rail(j,.24),.32+.41*rand());
          tube([rail(k,.82),tip],.108,green,cut,1,6,true);
          tassel(tip,.66+.53*rand(),green);
        }
        if(!far&&tall){
          const low=D(a,s*1.42,0,0);
          tie(D(a,0,-1.71),low,.122,oak,cut);
          for(const y of [.05,.73,1.48])tube([D(a,0,y+.34),D(a,0,y+.49)],.223,rope,oak,1,6);
        }
      }
      for(const [a,b] of [[0,1],[1,4],[4,7],[7,8]]){
        const p=rail(a,2.1),q=rail(b,2.1);
        const line=t=>D(mix(p,q,t),0,-S(t*Math.PI)*(b-a)*.31,0);
        tube((far?[0,.5,1]:[0,.21,.38,.55,.72,.87,1]).map(line),.063,rope,oak,1,4);
        if(!far&&b-a>1)tassel(line(.54),1.29,pig('ad6036'));
      }
      wheel(s,z,s===side?3.32:2.85);
    }
  }
  function bamboo(p,q,w,s){
    const elbow=D(mix(p,q,.52),s*1.46,1.04,.23);
    if(far){tube([p,elbow,q],[w,w*.87,w*.56],h.deep,green,1.26,8,true);return}
    // Swell the actual wall of the cane at each joint. A separate collar
    // around a taper can leave daylight between the tube and the node.
    const path=[p],radii=[w];
    for(const [a,b,r,taper] of [[p,elbow,w,w*.87],[elbow,q,w*.87,w*.56]]){
      for(let j=1;j<=4;j++){
        const t=j/4.5,width=bm(r,taper,t);
        path.push(mix(a,b,t),mix(a,b,t+.018),mix(a,b,t+.032));
        radii.push(width*.996,width*1.12,width*.973);
      }
      path.push(b);radii.push(taper);
    }
    tube(path,radii,h.bed,green,1.26,6,true);
    for(let j=0;j<3;j++){
      const angle=2.4*j,w=2.26+rand(),end=polar(q,angle,w,.66);
      tie(q,end,.062,green);
      for(let i=0;i<3;i++)uAttachedSpray(m,mix(q,end,.35+i*.32),angle+.91*S(i*4),
        1.28,.93,.53*S(i+angle),m.garden?11:2,[.87,1.03,.86],-.22,.21);
    }
  }
  function bells(){
    const red=pig('b04b32');
    for(const s of signs){
      const crown=P(8.7*s,17.4,1.6*s);
      for(const j of [-1,0,1]){
        bamboo(G((10.4+1.6*(j===0))*s,s*1.6+j*4,-1.36),D(crown,j*.26,1.53,.39*j),.49,s);
      }
      const foot=G(10.46*s,s*1.6-4.1,1);
      tube([D(foot,0,-3),D(foot,0,2.8)],[.42,.35],oak,red,1,8,true);
      tube([D(crown,s*.69,-.02),D(crown,-s*.64,.22)],.31,cut,oak,1,6,true);
      if(!far)tassel(D(crown,-s*.5,.15),5.2,red);
    }
    const wire=t=>P(18*t-9,17.6-1.42*S(Math.PI*t),3.2*t-1.6);
    tube(Array.from({length:9},(_,j)=>wire(j/8)),.159,oak,cut,1,7);
    for(let j=0;j<13;j++){
      const t=(j+.53)/13,start=wire(t),L=2.27+1.53*C(j*.93)+.93*S(j*.63);
      const top=D(start,0,-.41-.34*S(j)**2),r=.31+.072*C(j*.86);
      const chin=D(top,0,-L),a=j*2.4;
      tie(start,top,.056,rope);
      tube([top,chin],[r,r*.94],j%3?green:cut,gold,1,8);
      if(!far){
        for(const y of [.09,.93]){
          const p=mix(top,chin,y);
          tube([p,D(p,0,-.116)],r*1.12,h.deep,brass,1,8);
        }
        tube([chin,D(chin,0,.24)],r*.87,oak,bark,0,8);
        const note=polar(chin,a,.08,-.51);
        tie(chin,note,.039,rope);
        g.pebble(note,.18,.26,.18,red,0,0,.55,6);
        g.blade(note,a,[[0,0,.21],[.16,-.51,.196],[.37,-1.17,.23,.19]],j%2?red:jade,rope,0);
      }
    }
  }
  function pavilion(){
    const s=side,p=P(s*15.46,0,1),red=pig('994733'),shade=pig('27443b');
    const corner=(a,r,y)=>polar(p,a*tau/4+.785,r,y);
    for(let j=0;j<4;j++){
      const a=corner(j,4,0),post=corner(j,4,9.98);
      timber(D(a,0,-4.7),post,.39,.39,red);
      timber(D(a,0,8.5),D(p,0,8.5),.21,.24);
      timber(D(a,0,3.8),corner(j+1,4,3.8),.34,.41);
      if(!far){
        for(const d of signs)timber(D(a,0,5.63),mix(post,corner(j+d,4,8.5),.44),.17,.24,cut);
        tube([D(a,0,4.2),D(a,0,4.46)],.57,brass,cut,7.14,8,true);
      }
    }
    g.loft(p,[4.87,1,4.87],[[3.71,.96,bark],[4.12,1,oak],[4.23,1,cut]],1,4,.785,0);
    for(let level=0;level<3;level++){
      const y=8.23+level*3.49,r=7.09-1.47*level;
      for(let j=0;j<4;j++){
        const ridge=t=>{
          const u=(t-.5)*2;
          const line=(w,lift)=>mix(corner(j,w*r,y+lift),corner(j+1,w*r,y+lift),t);
          return [line(.94,u*u*1.36-.4),line(1,u*u*1.48),line(.66,.65+u*u*.72),line(.32,2.41),line(.15,3.74)];
        };
        pleat(far?3:9,ridge,[red,brass,jade,shade,green],1);
        tube(ridge(0).slice(1),.138,brass,shade,7.11,5);
        if(!far){
          for(let k=1;k<4;k++)tube(ridge(k/4).slice(1),.071,green,jade,1,4);
          const tip=ridge(0)[0],lamp=D(tip,0,-1.68);
          tie(tip,lamp,.054,oak);
          g.loft(lamp,[.59,.67,.59],[[-1,.61,red],[-.56,1,cut],[.48,1,gold],[1,.59,red]],7.54,8,0,0);
          if(!level)tassel(D(lamp,0,-.61),.81,red);
        }
      }
      if(level<2)g.loft(D(p,0,y),[r*.51,1,r*.51],[[1,.81,red],[5.87,.76,cut]],1,4,.785,0);
    }
    tube([D(p,0,18.64),D(p,0,21.2)],[.72,.075],cut,brass,7.12,8,true);
    // Suspended bronze bell, open to the forest.
    g.loft(D(p,0,4.98),[1.46,1,1.46],[[0,1.16,brass],[.31,1,shade],[2,.84,jade],[2.67,.51,brass],[3.7,.19,bark]],7.12,12,0,0);
    for(let j=0;j<3;j++)bamboo(G(-s*(10.42+j),j*3.49-4,-1.6),P(-s*(8.23+.82*j),10.2+j*3.7,j*3-5),.31,-s);
  }

  function geode(){
    // Radial fracture with the broken face turned both uphill and inwards.
    const s=side,p=P(15.57*s,9.34,1),f=axes(p,-s*.59),quartz=pig('a3d8d2'),cobalt=pig('39537a');
    cliff(s,15.23,1.9,6.1,5.9,5);
    const shell=(a,r,d)=>{
      const w=r*(1+.12*S(3*a+.76)+.051*C(5*a)-.15*Math.max(0,C(2*a+.41))**8);
      const z=d+.56*S(5*a)*r+.31*C(9*a)*r;
      return f(8.47*w*C(a)-1.96*w*S(a),8.8*w*S(a),z);
    };
    const bands=t=>{
      const a=t*tau,r=.79+.079*C(5*a)+.06*S(3*a);
      return [shell(a,0,4.6),shell(a,.72,3.8),shell(a,1,1.41),shell(a,.95,-.47),
        shell(a,r,-1.23),shell(a,r-.06,-1.25),shell(a,r-.12,-1),shell(a,.39,.61),shell(a,0,1.26)];
    };
    pleat(far?19:38,bands,[h.bed,h.body,h.bed,h.deep,h.body,h.fleck,quartz,cobalt,h.deep],[0,0,0,0,7.14,7.21,7.21,7.21]);
    const n=far?30:64;
    for(let i=0;i<n;i++){
      const a=tau*i/n,b=.25*rand()-.12,w=(far?.49:.19)+.42*rand();
      const depth=i%3===0?1.18:.82+rand()*1.94;
      const r=.39+.21*(.5+.5*S(i*5.76))+.053*C(5*a);
      const root=shell(a,r,1.29),end=shell(a+b,r-depth*.069,-.46-depth*.69);
      const ring=(q,r)=>Array.from({length:far?4:6},(_,j)=>{
        const u=tau*j/(far?4:6);
        return D(q,w*r*(C(a)*C(u)*.83-S(a)*S(u)),w*r*(S(a)*C(u)+C(a)*S(u)),w*r*(.61*s*S(u)+.34*C(u)));
      });
      const base=ring(root,1),tip=ring(mix(root,end,.76),.76);
      const c=mix(quartz,h.fleck,.2+.46*rand());
      g.band(base,tip,7.21,cobalt,c);
      g.cap(end,tip,7.21,c,false,h.fleck);
    }
    // Broken points descend into a common slanted mother rock. Thin
    // daughter crystals catch the rim light along the exposed side.
    for(let i=0;i<5;i++){
      const x=-s*(10.4+rand()*3.77),z=3.12*i-5,base=G(x,z,-.75);
      const height=2.67+rand()*4.6,a=i*.49,l=-s*(.47+1.39*S(i*1.41));
      g.prism(base,1.14+.27*C(i*2.7),height,a,l,cobalt,quartz,6);
      g.prism(G(x-.91*s,z-.86,-.52),.66,height*.72,a+.53,l+.83,mix(cobalt,quartz,.23),quartz,5);
      if(!far)for(let j=0;j<4;j++){
        const w=.61+rand(),q=G(x+.89*S(j),z+1.86*C(j),-.18);
        g.pebble(q,w,w*.84,w*1.23,h.body,0,i,.17,7);
      }
    }
  }
  function pine(p,s,k){
    const f=(x,y,z)=>D(p,s*x*k,y*k,z*k);
    const spine=[f(0,-.7,0),f(.08,2,.07),f(-.94,3.9,.26),f(-2.44,5.14,-.4),f(-2.93,6.53,-.97)];
    tube(spine,[.54,.38,.28,.17,.074].map(w=>k*w),bark,oak,1,8);
    for(let i=0;i<9;i++){
      const a=i*2.39,t=i/9,j=1+Math.floor(t*3);
      const base=mix(spine[j],spine[j+1],3*t-j+1),w=k*(2.76-1.42*t);
      const tip=polar(base,a,w,.34*k),elbow=D(mix(base,tip,.61),0,-.31*k);
      if(far)uTreeTwig(m,base,tip,a,.13*k,bark);
      else tube([base,elbow,tip],[.165*k,.096*k,.046*k],oak,bark,1,5);
      const needles=[.61+.14*t,.82+.21*t,.64+.12*t];
      uAttachedSpray(m,tip,a+.6,w*.79,k*.84,.24*w,0,needles,.23*k,.16,far);
      uAttachedSpray(m,elbow,a-1.03,w*.89,k*.93,.37*w,0,needles,-.34*k,.19,far);
      if(!far)for(let l=0;l<3;l++){
        const u=a+1.53*l,twig=polar(tip,u,w*.42,k*(l===1?.53:-.13));
        uTreeTwig(m,tip,twig,u,.062*k,bark);
        uAttachedSpray(m,twig,u,w*.58,k*.71,.16*w,0,needles,-.22*k,.22);
      }
    }
    uAttachedSpray(m,spine[4],.54,1.74*k,1.49*k,.54*k,0,[.84,1,.81],0,.22,far);
  }
  function tors(){
    const moss=pig('99a16e');
    for(const [s,x,z,H,k] of [[side,13,1,10.43,1],[-side,14,8,7.63,.76],[side,13,-8,4.17,.54]]){
      const root=cliff(s,x,z,H,4.63*k,4.71*k,false,s*.22);
      const stone=(p,r,d,y,l,a)=>{
        const rows=[[-.54,.56,h.deep],[-.37,.79,h.bed,-.09,.07],[-.19,.96,h.body,-.11,.09],
          [.03,1,h.body,l*.31],[.11,.87,h.bed,l*.51],[.17,.92,h.edge,l*.62,-.09],
          [.35,.81,h.body,l,-.11],[.51,.49,moss,l]];
        g.loft(p,[r*k,y*k,d*k],far?[rows[0],rows[2],rows[5],rows[6],rows[7]]:rows,0,far?11:15,a,.248,.42);
        return D(p,r*k*l*C(a),.41*y*k,r*k*l*S(a));
      };
      const a=stone(D(root,0,.63*k),3.49,3.64,3.18,-s*.28,.24);
      const b=stone(D(a,0,.41*k),2.37,2.28,2.19,s*.28,-.38);
      const cap=stone(D(b,-.43*k*s,1.18*k),5.97,3.93,4.49,-s*.19,-.4*s);
      if(k>.6){
        pine(cap,s,k);
        // Roots travel across the moss cap, then hook into its crevices.
        if(!far)for(let i=0;i<6;i++){
          const yaw=i*2.39,end=polar(cap,yaw,k*(1.83+.47*S(yaw)),.08*k);
          const joint=polar(cap,yaw+.21,.82*k,.24*k);
          tube([D(cap,0,.74*k),joint,end,D(end,.39*C(yaw),-.67*k,.36*S(yaw))],
            [.29,.22,.11,.047].map(r=>r*k),oak,bark,1,5);
        }
      }
      if(!far)for(let i=0;i<5;i++){
        const q=G(s*(x+2.72*C(i*2.4)),z+4.49*S(i*2.4),-.49),w=.72+rand()*1.7;
        g.pebble(q,w,w,w*1.19,mix(h.bed,h.edge,rand()*.76),0,i,.31,6);
      }
    }
  }
  function cableway(){
    const s=side,ends=[];
    for(const d of signs){
      const z=4.2*d*s,p=cliff(d,14,z,d===s?7:4.7,5.2,5.4);
      cliff(d,17,z+5.23,11+4.16*d*s,4.73,4.74);
      const saddle=D(p,-1.74*d,12,0);
      ends.push(saddle);
      for(const f of signs){
        const foot=D(p,-1.38*d,-1,f*3.39),cap=D(saddle,0,0,f*1.37);
        timber(foot,cap,.28,.34);
        timber(D(foot,3.1*d,0),cap,.16,.2,cut);
        timber(mix(foot,cap,.22),D(saddle,0,-.6,-1.31*f),.14,.16);
        if(!far)for(let j=0;j<6;j++){
          const a=mix(foot,cap,.13*j+.16);
          timber(a,D(a,-.48*d,0),.074,.12,cut);
        }
      }
      timber(D(saddle,0,0,-2.14),D(saddle,0,0,2.14),.41,.39);
      tube([D(saddle,0,.53,-.42),D(saddle,0,.53,.42)],.74,bark,brass,7.14,10,true);
    }
    const cable=t=>D(mix(ends[0],ends[1],t),0,1.21-1.42*S(Math.PI*t));
    tube(Array.from({length:13},(_,j)=>cable(j/12)),.105,bark,oak,1,6);
    // A gondola of pale ore caught on the sag between the headframes.
    const mid=s>0?7/12:5/12,hook=cable(mid),f=axes(D(hook,0,-4),s*.32);
    for(const d of signs){
      const axle=cable(mid+.043*d);
      tube([D(axle,0,.21,-.37),D(axle,0,.21,.37)],.35,brass,bark,7.14,8,true);
      for(const sign of signs){
        const cap=f(1.74*d,1.46,sign*1.16);
        tie(axle,cap,.076,bark);
        timber(f(1.39*d,-.05,sign*.91),cap,.108,.107,brass);
      }
    }
    for(let i=0;i<(far?1:4);i++){
      const ring=y=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>f(x*(1.39+.34*y),1.46*y,z*(.91+.25*y)));
      g.band(ring(far?0:i*.25),ring(far?1:(i+1)*.25-.014),1,bark,cut);
    }
    face(f(-1.39,0,-.91),f(1.39,0,-.91),f(1.39,0,.91),f(-1.39,0,.91),1,oak);
    for(let i=0;i<(far?4:13);i++){
      const q=f(2.42*rand()-1.21,.86,1.19*rand()-.56);
      g.prism(q,.48,.84+rand()*1.29,i,.35,h.accent,h.fleck,5);
    }
  }

  const violet=pig('765d9d'),teal=pig('428aa2'),lilac=pig('e6bdf8'),milk=pig('dbfcf5');
  function dew(p,L,w){
    const q=D(p,0,-L);
    if(far)face(D(p,-.054),D(p,.054),D(q,w*.76),D(q,-w*.76),7.54,violet,h.accent);
    else{
      tube([p,D(p,.13,-L*.61),q],[.059,.028,.055],violet,h.accent,7.53,4);
      g.loft(q,[w,w,w],[[-1.3,.24,milk],[-.64,1,h.accent],[.26,.86,teal],[1.84,.17,h.edge]],7.54,5,0,0,.79);
    }
  }
  function oyster(){
    for(const s of signs){
      const H=s===side?21:15,z=s===side?1:6;
      const trunk=[G(14*s,z,-2.14),P(13*s,5,z-1.6),P(14*s,H*.54,z),P(11.9*s,H*.79,z+.2),P(12.7*s,H,z+.43)];
      tube(trunk,[3.54,2.1,1.97,1.2,.43],h.deep,h.body,1,11,true);
      for(let j=0;j<4;j++){
        const a=tau*j/4,foot=G(s*(14+4.31*C(a)),z+5*S(a),-.91);
        tube([trunk[1],D(mix(trunk[1],foot,.51),0,-1),foot],[.91,1.14,.47],h.bed,h.deep,1,7);
      }
      for(let j=1;j<=4;j++){
        const p=trunk[j],a=(s>0?Math.PI:0)+s*[-.4,1.19,.13,-1.07,.42][j];
        const w=j===1?3.5:j===2?H<18?4.3:6.5:j===3?6.7:8.24;
        const f=axes(p,a,w);
        const fan=t=>{
          const b=(t-.5)*2.77,r=(.78+.22*C(b*1.61))*(1+.07*C(37*t)+.042*S(71*t)),lift=.1*S(5*b)+.14*b*b;
          const q=(k,y)=>f(C(b)*k*r,y+lift*k,S(b)*k*r);
          return [q(.032,.21),q(.57,.34),q(.89,.25),q(1,.17),q(.993,.116),q(.74,.11),q(.23,.026),q(.031,-.084)];
        };
        pleat(far?5:14,fan,[h.bed,violet,h.body,lilac,milk,h.accent,teal,h.deep],[0,7.36,7.36,7.54,7.53,7.53,0]);
        for(const t of [0,1]){
          const row=fan(t);
          g.cap(mix(row[1],row[6],.42),row,7.36,h.body,t===0,h.bed);
        }
        for(let i=0;i<(far?3:13);i++){
          const points=fan((i+.53)/(far?3:13));
          if(i%4===0)dew(points[4],w*(.25+.39*rand()),.13+.14*rand());
          if(!far){
            const ridge=D(points[5],0,-.067*w);
            m.tri(points[6],ridge,points[4],7.54,teal,h.accent,milk)
              .tri(points[6],points[5],ridge,7.54,h.deep,teal,h.accent);
          }
        }
      }
    }
  }
  function starwell(){
    // Silver pitcher fungi with recurved petals and luminous stamens.
    for(const [s,x,z,H,r] of [[side,14,1,12,6.1],[-side,13,7,9,4.7],[-side,11,-4,4.3,2.64],[side,12,-8,3.8,2.76]]){
      const top=P(s*(x-1),H,z),foot=G(x*s,z,-1.37),knee=D(mix(foot,top,.54),s*1.42,0,-1.13);
      tube([foot,knee,top],[.45*r,.17*r,.31*r],h.deep,teal,7.36,10,true);
      const n=H>6?9:6;
      const cup=t=>{
        const a=t*tau,rim=1+.088*C(a*n),y=.26*C(n*a)+.24*S(a*2.0);
        const q=(w,l)=>polar(top,a,w*r,l*r);
        return [q(.22,-.52),q(.52,-.13),q(.68,.28),q(.73,.65),q(rim,1.04+y),
          q(rim-.11,1.02+y),q(.59,.51),q(.44,.07),q(.07,.04)];
      };
      pleat(n*(far?1:4),cup,[h.deep,violet,h.bed,teal,h.accent,milk,lilac,violet,h.deep],
        [0,7.36,7.36,7.36,7.53,7.52,7.36,7.36]);
      for(let j=0;j<n;j++){
        const a=tau*j/n,t=j/n,petal=cup(t);
        const inside=polar(top,a,.69*r,r*(1.09+.34*S(a*3+1.24)));
        const middle=polar(top,a,.29*r,r*.84);
        if(!far&&j%2===0){
          tube([petal[0],petal[1],petal[2],petal[3],petal[4]],[.16,.11,.086,.073,.028],h.bed,h.accent,7.53,4);
          g.blade(knee,a,[[0,0,0],[r*.64,r*.24,r*.21],[r*.79,r*.55,r*.13],[r*.91,r*.61,0]],
            violet,j%4?h.accent:lilac,7.36,.41);
          if(!(j%3))dew(petal[4],r*.72,.19);
        }
        if(far?j%3:j%4===1)continue;
        tube([top,middle,inside],[.15,.087,.046],violet,milk,7.54,4);
        g.loft(inside,[.063*r,.115*r,.071*r],[[-.86,.52,teal],[.06,1,j%2?h.accent:lilac],[1,.33,milk]],7.55,5,a,.03,.77);
      }
    }
  }
  function silkmoths(){
    // Two twisting stems hold a pair of silk sails. Each seam of the net
    // starts on a stem and meets the adjacent seam along a common spine.
    const supports=[];
    for(const s of signs){
      const foot=G(13.71*s,4*s,-1.75);
      const path=[foot,P(11.9*s,5,5*s),P(13.1*s,11,3.74*s),P(9.7*s,16,1.62*s),P(8.7*s,21,-4*s)];
      supports.push(path);
      tube(path,[2.16,1.43,1.26,.74,.07],h.deep,violet,1,11,true);
      for(let i=0;i<3;i++){
        const end=G((13.26+3.32*C(i*2.4))*s,s*4+5.51*S(i*2.4),-1.21);
        tube([path[1],D(mix(path[1],end,.39),s*1.36,-1),end],[.78,1.04,.36],h.bed,h.deep,1,6);
      }
      if(!far)for(let i=0;i<16;i++){
        const j=1+(i>>3),p=mix(path[j],path[j+1],(i%8)*.125);
        const tip=polar(p,i*2.4,1.74,1.23);
        tube([p,tip],[.62,.06],h.body,h.accent,7.36,6,true);
      }
    }
    const hub=P(0,12.58,0);
    for(const s of signs){
      const [a,b]=s>0?[supports[0],supports[1]]:[supports[1],supports[0]];
      const spine=t=>D(mix(a[4],b[2],t),0,-4.43*S(Math.PI*t),0);
      const fan=t=>[a[3],D(mix(a[3],spine(t),.51),0,-1.43*S(t*Math.PI)),spine(t)];
      const n=far?7:15;
      for(let i=0;i<n;i++){
        const u=fan(i/n),v=fan((i+1)/n);
        tube(u,[.089,.047,.058],violet,h.accent,7.53,4);
        if(!far){
          m.tri(u[0],u[1],v[1],7.36,violet,i%2?teal:h.bed,teal);
          const t=.39+.23*C(2.4*i);
          const p=mix(u[1],u[2],t),q=mix(v[1],v[2],t);
          face(u[1],v[1],q,p,7.53,teal,h.accent);
          tie(p,v[2],.039,lilac,h.accent,7.54);
          tie(q,u[2],.039,lilac,h.accent,7.54);
        }
        tie(u[2],v[2],.134,teal,milk,7.53);
        if(i%4===1)dew(u[2],1.26+.54*rand(),.28);
      }
    }
    // A pearly chrysalis at the crossing, raised above the flight path.
    for(const path of supports)tie(path[3],hub,.077,h.accent,milk,7.54);
    const tip=D(hub,0,-2.1);
    g.loft(tip,[.89,1,.89],[[-.27,.26,h.accent],[.32,.81,teal],[1,1,milk],[1.61,.71,lilac],[2.2,.16,violet]],7.52,12,.3,.04,.81);
    if(!far)for(let i=0;i<7;i++){
      const a=i*tau/7;
      tube([hub,polar(tip,a,.79,1.58),polar(tip,a+.46,1.05,1),polar(tip,a+1,.87,.31),tip],
        [.1,.06,.12,.17,.042],violet,h.accent,7.54,5);
    }
  }
  if(id===3)[geode,tors,cableway][v]();
  if(id===7)[cataract,breaker,observatory][v]();
  if(id===8)[aqueduct,bells,pavilion][v]();
  if(id===10)[oyster,starwell,silkmoths][v]();
}
