// Wetland and open-coast silhouettes. The right shore is the open sea on
// both coasts. Only the floodplain trees trade banks on successive visits.
function uSitestidal({id,v,side,g,P,G,h,far}){
  const {C,S,tau,offset:add,polar,axes,tint,mix,shell}=UBForm;
  const col=uPigment,peat=col('31332a'),bark=col('805537'),sunwood=col('be9967');
  const leaf=col('597530'),lime=col('aaba55'),shade=col('233f2c');
  const white=col('fff0d6'),ochre=col('e8aa45');
  const at=(x,y,z)=>P(side*x,y,z),foot=(x,z,d=-.83)=>G(side*x,z,d);
  // Align large rigid groups with the shoreline without bending the
  // individual stone faces or separating their shared joints on turns.
  const up=P(0,0,-2),down=P(0,0,2);
  const bearing=Math.atan2(up[0]-down[0],down[2]-up[2]);
  const wood=(path,r,c=peat,d=bark,n=7,cap=true)=>g.sweep(path,r,c,1,n,d,cap,.54);
  const turf=(p,r,c,yaw=0)=>g.pebble(p,r,.41*r,.73*r,c,3,yaw,.29,8);

  // A willow has a fountain of bowed stems. Mangroves carry a tighter,
  // flatter canopy, with propagules suspended below the terminal foliage.
  function crown(p,r,drop=0,seed=0){
    const wet=id===11,paint=wet?[.95,1.05,.8]:[.92,1.12,.8];
    UBForm.boughs(g.m,p,r,seed,wet?23:17,paint,bark,far,wet?13:14,wet?0:.24);
    const count=drop?(far?5:12):wet?(far?0:4):0;
    for(let i=0;i<count;i++){
      const a=seed+2.4*i,l=drop*(.72+.24*S(3*a)+.038*C(a));
      const q=polar(p,a,r*(.62+.19*S(i*4.3)),r*(.09+.18*C(a)));
      const b=polar(p,a+.08,.43*r,.14*r);
      uTreeTwig(g.m,p,b,a,.032*r,bark);
      uTreeTwig(g.m,b,q,a,.017*r,bark);
      if(drop){
        const c=polar(q,a,.12*r,-l*.28),end=polar(c,a,.044*r,-.72*l);
        uTreeTwig(g.m,q,c,a,.011*r,peat);
        uTreeTwig(g.m,c,end,a+.51,.006*r,peat);
        uAttachedSpray(g.m,q,a+1.57,.28*r,-.59*l,-.14*r,g.m.garden?10:0,paint,-r*.05,.21,far);
        if(!far)uAttachedSpray(g.m,c,a+.36,.18*r,-.43*l,.09*r,g.m.garden?10:0,paint,-r*.07,.3);
      }else{
        const end=add(q,.08,-r*(.43+.22*S(a)),.03);
        g.sweep([q,add(mix(q,end,.68),-.08,0,.03),end],[.04,.086,.055],leaf,3,4,ochre);
      }
    }
  }
  function knees(x,z,count,spread){
    for(let i=0;i<count;i++){
      const a=2.4*i,w=spread*(.79+.2*C(i*2)),u=x+w*C(a),t=z+w*S(a);
      const toe=foot(u,t),k=at(u+.1,.44+.72*S(i*4)**2,t-.32);
      wood([toe,k,foot(u-.38,t-.84)],[.27,.18,.11],h.deep,h.body,5,false);
      if(!far)g.rosette(foot(u,t,-.09),.71,1.57,shade,lime,9);
    }
  }
  function willow(){
    const fork=at(12,6.6,1),heart=at(10.2,12.4,1.7);
    wood([foot(13,.3,-1.7),at(13.2,2,.56),fork,at(10.8,8.6,1.1),heart],
      [2.78,1.73,1.12,1,.58],h.deep,h.body,13);
    for(let i=0;i<6;i++){
      const a=.44+i*tau/6,x=13+3.89*C(a),z=.3+4.1*S(a);
      wood([fork,at(13+1.5*C(a),2.9,1.6*S(a)),at(x,.71,z),foot(x+.38*C(a),z+.78*S(a))],
        [.48,.75,.49,.21],bark,h.deep,7,false);
    }
    // Wind pushed the leading fork over the trail. Its streamers end high.
    for(const [x,y,z,r,drop] of [[5,14,-1,4,3.8],[.8,15.2,1.6,3.1,3],[10.5,17,1,4.6,4.5],
      [15.8,13.3,-1,4.2,6.2],[11.9,11.8,-5.7,3.1,5.9],[14.5,11,6,3.7,5.4]]){
      const top=at(x,y,z),base=y<12?fork:heart;
      wood([base,add(mix(base,top,.61),.3,1.1,-.31),top],[.51,.35,.19],bark,h.body,7,false);
      crown(top,r,drop,x);
    }
    if(!far)knees(13,-2,8,4.3);
  }

  // Cupped petals come out of the calyx in two staggered whorls. Even
  // from below there is a dark green star of sepals and a pink rim.
  function lily(x,z,height,r,lean,bud=false){
    const p=at(x+lean,height,z),q=at(x,height*.49,z+.68);
    g.sweep([foot(x,z),at(x+.54,height*.27,z),q,p],[.14*r,.091*r,.083*r,.13*r],shade,3,9,leaf);
    g.pebble(p,.45*r,.26*r,.45*r,leaf,3,0,.49,9);
    const pink=col('df7998'),cream=col('fff6df');
    for(let i=0;i<(far?8:13);i++){
      const a=tau*i/(far?8:13),l=bud?.38*r:r*(1.09+.13*C(i*4));
      const y=bud?1.27*r:r*(.29+.17*S(i*5)),w=bud?.18*r:r*.23;
      g.blade(p,a,[[0,0,0],[l*.52,y*.18,w],[l*.87,y*.59,w*.68],[l,y,0]],pink,cream,3,.66);
      if(!bud){
        g.blade(p,a+.25,[[0,0,0],[l*.41,.24*r,w*.9],[l*.64,r*(.63+.14*C(i)),0]],
          h.accent,white,3,.53);
        if(!far){
          const end=polar(p,a,r*.19,.39*r+.18*S(i));
          g.sweep([p,end],[.063,.105],ochre,3,4,h.fleck);
        }
      }
      if(i%2===0)g.blade(p,a+.14,[[0,0,0],[.36*r,-.16*r,r*.16],[.73*r,-.07*r,0]],shade,lime);
    }
    if(!bud)g.pebble(add(p,0,.26*r),r*.21,.19*r,r*.21,ochre,3,0,.65,9);
    // A tall, notched shield leaf beside the flower with radiating veins.
    const joint=at(x+2,height*.42,z-2.6);
    g.sweep([foot(x+.8,z),mix(q,joint,.47),joint],[.23,.14,.12],shade,3,7,leaf);
    const f=axes(joint,.73+x,r),n=far?10:21;
    let mid,outer;
    for(let j=0;j<=n;j++){
      const a=.2+(tau-.4)*j/n,w=.92+.05*S(6*a);
      const b=f(.46*C(a),.12+.21*S(a),.39*S(a)),c=f(w*C(a),.22+.43*S(a)+.045*C(9*a),.84*S(a));
      const edge=mix(leaf,lime,.55+.23*(j%2));
      if(j)g.m.tri(joint,b,mid,3,shade,edge,leaf).tri(mid,b,c,3,leaf,edge,lime)
        .tri(mid,c,outer,3,leaf,lime,leaf);
      mid=b;outer=c;
    }
  }
  function lilies(){
    lily(14,1,12.6,4.1,-1.4);
    lily(11.48,-5.2,6.3,2.4,.48);
    lily(16,6.7,8.9,2.84,1.2,true);
    lily(-12.61,8.4,5.8,2.7,.1);
    for(let i=0;i<(far?3:11);i++){
      const a=i*2.4;
      g.rosette(foot(13.9+3.6*C(a),6.2*S(a),-.2),2.45,3.93+2*S(i),shade,leaf,10);
    }
  }
  function splitAlder(){
    // Two broken walls of a single hollow bole. Blackened heartwood is
    // visible through the split and pale splinters catch the sky.
    const scar=col('402929'),root=at(13,2.2,-1);
    wood([foot(13,-1,-1.64),root],[3.3,2.8],h.deep,bark,14);
    for(const s of [-1,1]){
      const trunk=at(13+s*1.62,6,-1.34),end=at(12.3+s*2.33,13+2.91*s,-1.54);
      wood([root,trunk,at(13.5+2.2*s,8.3,-1),end],[1.84,1.53,1.2,1.02],scar,bark,11);
      for(let i=0;i<(far?3:7);i++){
        const a=i*2.4;
        g.prism(polar(end,a,.62,-.51),.44,2.05+1.17*C(a*3),a,.53,bark,sunwood,5,1);
      }
      const elbow=at(13+s*2.29,8.9,1.1),tip=at(13+s*4.86,12.1,3.8);
      wood([trunk,elbow,tip],[.84,.58,.22],scar,bark);
      crown(tip,3.27,0,s);
      const sprig=at(13+4.6*s,9.3,-4.8);
      wood([trunk,at(13+s*4.2,7.15,-3.9),sprig],[.41,.28,.14],bark,h.body);
      crown(sprig,1.91,0,s+2);
      if(!far)for(let j=0;j<9;j++){
        const t=j/9,a=-1.9+.7*S(j*1.96),w=.78+.28*S(j);
        const p=polar(mix(root,trunk,t),a,1.49);
        g.loft(p,[w,w,w],[[-.22,.21,col('b7804e')],[-.04,1,white],[.12,.92,sunwood],[.23,.46,bark]],
          7.36,8,a,.12,.43);
      }
    }
    knees(13,-1,far?4:10,4.82);
  }

  const chalk=col('d7d2c1'),slate=col('665e68'),flint=col('8f9296');
  const grass=col('79823f'),heath=col('a45294');
  function thrift(p,r,a,gorse=false){
    if(g.m.garden&&!far){
      // Low flowering cushions follow the grass ledge. Root every spray
      // in the same moss hummock so it reads from the water as well.
      g.loft(p,[r,.29*r,r*.83],[[-.94,.76,leaf],[.12,.92,grass],[.61,.64,grass]],0,8,a,.21,.56);
      for(let i=0;i<6;i++){
        const b=a+2.4*i,size=r*(.48+.11*S(4*i)),base=polar(p,b,(i===0?0:.46)*r,.058*r);
        const hue=gorse?[.96,.79,.53]:[.89,.71,.86];
        uAttachedSpray(g.m,base,b,size,size*.71,.28*size,gorse?20:6,hue,.21*size,.24);
        uAttachedSpray(g.m,base,b+1.32,size*.83,size*.75,-.24*size,6,tint(hue,.84),-.12*size,.22,true);
      }
      return;
    }
    g.loft(p,[r,.47*r,r*.83],[[-.61,.71,leaf],[.12,1,grass],[.63,.66,grass]],3,6,a,.24,.31);
    const hue=gorse?ochre:heath,tip=gorse?col('fbd968'):h.fleck;
    for(let i=0;i<(far?2:3);i++){
      const b=a+2.4*i,d=.45*r*(.83+.18*C(i*5)),size=r*(.46+.11*S(i));
      const cushion=polar(p,b,d,.24*r);
      g.loft(cushion,[size,.55*size,.84*size],[[-.3,.73,leaf],[.29,1,hue],[.75,.41,tip]],3,5,b,.19,.3);
      if(!far)g.blossom(polar(cushion,b,size*.33,.32*size),size*.52,tip,hue,5);
    }
  }
  // Bedding is continuous through each exposed cliff. Thin bands of flint,
  // ledges and surf-cut toes sit beneath a grass cap at the last station.
  function headland(p,w,d,y,yaw,rows){
    const form=rows.map(([t,r,dx,c,dz=0])=>[t,r,c,dx,dz]);
    // A continuous bench with consistently sloping strata. Tall columns
    // need a smaller dip than a loose boulder at the scale of a sea stack.
    g.loft(p,[w,y,d],far?form.filter((_,i)=>!(i%2)||i===form.length-1):form,0,far?13:17,yaw,.092,.22);
    const [t,,x,,z=0]=rows[rows.length-1];
    return axes(p,yaw)(w*x,t*y,d*z);
  }
  function skerry(x,z,w,y,yaw,shift){
    const p=G(x,z),top=headland(p,w,w*(1.09+.28*C(z)),y,yaw,[
      [-.68,1.29,0,h.deep],[.07,1.18,.12,h.bed],[.26,.94,0,flint],
      [.47,.86,.27*shift,slate],[.56,.84,.41*shift,h.edge],[.77,.67,.62*shift,chalk],
      [.92,.65,shift,flint],[1,.49,shift+.08,grass]
    ]);
    if(y>4){
      thrift(top,.64*w,yaw);
      const q=axes(p,yaw)(w*.69,y*.23,w*.17);
      headland(q,.54*w,w*.61,.55*y,yaw,[[-.99,1.39,0,h.deep],[.18,1.07,0,h.bed],
        [.26,.92,-.07,flint],[.81,.68,-.22,chalk],[1,.37,-.34,h.edge]]);
    }
  }
  function chalkEye(){
    // A fluted pair of piers carries a single cross-bedded arch. Model the
    // underside so that sky is visible through a continuous opening.
    const p=G(17.2,1.4),a=bearing-.59,f=axes(p,a);
    for(const s of [-1,1]){
      const base=f(5.18*s,0,0),r=s===1?2.54:2.28;
      const top=headland(base,r,3.54,14.68+s*.78,a,[
        [-.56,1.51,0,h.deep],[.07,1.42,0,h.bed],[.24,1.11,-s*.06,flint],
        [.32,1.08,-s*.07,chalk],[.4,1.02,.08*s,h.edge],[.49,.94,.06*s,flint],
        [.52,.97,.06*s,h.edge],[.63,1.11,-.08*s,chalk],[.7,1.26,-.26*s,h.edge],
        [.75,1.29,-.34*s,slate],[.79,1.31,-.39*s,h.edge],[.95,1.27,-.28*s,chalk],
        [.976,1.2,-.27*s,grass],[1,.99,-.29*s,leaf]
      ]);
      thrift(top,1.71,a,s===1);
      const heel=f(5.69*s,0,-2.14);
      headland(heel,2.14,2.16,s>0?9.8:5.72,a,[
        [-.39,1.26,0,h.deep],[.17,1.12,-.12,h.bed],[.55,.76,.35*s,flint],
        [.84,.87,.28*s,chalk],[1,.39,.17*s,h.edge]]);
      skerry(15.9+4.4*s,5.1-9.08*s,1.77,3.3+1.1*s,a,.56*s);
    }
    const cols=[slate,flint,h.edge,chalk,grass,leaf,grass,chalk,h.bed,slate];
    let last;
    for(let i=0,n=far?10:29;i<=n;i++){
      const k=i/n*2-1,x=k*5.42,crack=Math.max(0,C(x*3.1))**6;
      const soffit=11.36-6.91*k*k+.35*S(x*2.9)+.36*crack;
      const crest=14.85+.9*k+.43*S(x)+.16*S(x*5.71)-.22*crack;
      const r=2.61+.56*C(x*1.41)-.34*crack,xz=.43*S(k*3.6);
      const ring=[[0,-.7],[.19,-1],[.48,-.91],[.82,-1.03],[.956,-.97],[1,-.38],[.987,.71],[.85,.94],[.43,.97],[.08,.67]]
        .map(([t,d])=>f(x,soffit+t*(crest-soffit),xz+d*r));
      if(last)for(let j=0;j<ring.length;j++){
        const l=(j+1)%ring.length,v=.96-.29*crack+.065*C(1.38*x);
        g.m.quad(last[j],ring[j],ring[l],last[l],0,tint(cols[j],v));
      }
      if(!i||i===n)g.cap(f(x,(soffit+crest)*.5,xz),ring,0,flint,!i);
      if(!far&&g.m.garden){
        const root=ring[5];
        uAttachedSpray(g.m,root,x*2.32,1.21,.37+.39*C(x)**2,-.33, i%3?7:6,[.9,.85,.77]);
      }
      last=ring;
    }
    skerry(18.14,-8.32,2.46,7.9,a,-.54);
    skerry(-13.46,-1,2.87,4.81,bearing+.65,.27);
  }
  function sail(){
    // A swept back edge, a near-vertical luff and shorter tilted shards
    // of the same pale stratum trailing away beyond the great fin.
    const p=G(15.6,0),a=bearing-.49;
    const top=headland(p,5.36,3.36,20.8,a,[
      [-.51,1.21,.12,h.deep],[.06,1.15,.14,h.bed],[.13,.91,.18,flint],
      [.23,.96,.11,chalk],[.35,.87,.08,flint],[.37,.91,.04,h.edge],
      [.53,.69,.08,chalk,-.11],[.60,.79,.07,slate,-.09],[.63,.8,.03,h.edge,-.04],
      [.78,.59,.22,chalk],[.88,.45,.51,slate,.06],[.91,.51,.56,h.edge,.11],
      [.979,.34,.64,chalk,.13],[1,.23,.69,h.edge,.18]
    ]);
    // A narrow quartzite spine stands proud of the softer chalk.
    const toe=G(18.34,-2.62,-2.65);
    g.sweep([toe,add(mix(toe,top,.43),1.2,0,-.39),add(top,-.12,-.41,.02)],
      [2.28,1.81,.36],slate,0,8,h.edge,true,.11);
    for(let i=0;i<3;i++){
      const q=G(13.71+1.83*i,1.18+1.11*i,-.41),s=1.13+.37*i;
      headland(q,s,1.24*s,8.6+1.83*i,a+.17*i,[[-.37,1.29,0,h.deep],[.27,1.06,0,slate],
        [.42,.87,.18,flint],[.47,.92,.16,h.edge],[.77,.69,.29,chalk],[1,.32,.49,slate]]);
    }
    for(const [x,z,r,y,k] of [[11.7,-6,2.1,5.4,.84],[13,4.9,2.5,7.2,1.2],[15.4,8.7,2.9,11,1.61],
      [11.3,11.7,1.9,3.8,.72],[-12.5,-4.8,2.71,6.11,.67]]){
      skerry(x,z,r,y,a,k);
    }
  }
  function thorn(){
    // The lee side of the crag carries all of the tree's living wood.
    const seat=headland(G(-14.67,1),4.52,5.22,8.13,bearing+.25,[
      [-1,1.07,0,h.deep],[.09,1,.12,h.bed],[.28,.97,.07,flint],
      [.45,1.03,.12,h.edge],[.56,.96,.04,slate],[.68,.94,.05,h.edge],
      [.88,.98,.12,chalk],[.95,.94,.11,grass],[1,.83,.08,grass]
    ]);
    const f=axes(seat,bearing-.34),joint=f(1.71,4.41,0),elbow=f(-.81,6.62,.42);
    wood([f(.4,-1,0),f(.46,2.28,-.48),joint,f(.35,6.01,0),elbow],
      [1.32,.81,.65,.54,.42],peat,bark,11);
    for(const [x,y,z,r] of [[-5.22,7.64,.21,2.74],[-2.15,9.43,-1,2.93],[.74,9.08,1.1,2.43],[-2,5.98,-2.8,2.06]]){
      const q=f(x,y,z),k=add(mix(y<7?joint:elbow,q,.55),.81,.21,-.16);
      wood([y<7?joint:elbow,k,q],[.35,.21,.13],bark,h.body,6,false);
      crown(q,r,0,x);
      if(!far)for(let i=0;i<5;i++){
        const tip=polar(q,2.4*i,.64*r,.31*S(4*i));
        g.blossom(tip,.29,white,h.fleck,5);
      }
    }
    for(let i=0;i<(far?3:5);i++){
      const a=i*2.4;
      thrift(f(2.45*C(a),-.13,2.81*S(a)),1.54+.46*C(i),a,i%3===0);
    }
    skerry(15.05,6.4,3.53,7.4,bearing-.54,-.58);
    skerry(12.44,2.21,2.18,3.28,bearing-.58,-.43);
  }

  // Mangrove forks are suspended above a broad skirt of smaller prop
  // roots. Each toe crosses its local bank surface independently.
  function stilts(x,z,height,span,count){
    const p=P(x,height,z),dir=Math.sign(x);
    for(let i=0;i<count;i++){
      const a=i*tau/count+.28,w=span*(.88+.12*C(i*5));
      const dx=dir*w*C(a),dz=w*1.14*S(a);
      const shin=P(x+dx*.84,height*(.49+.13*C(i*3)),z+dz*.75);
      const joint=P(x+dx*.43+.33,height*.91,z+dz*.36);
      const toe=G(x+dx,z+dz,-.88);
      wood([p,joint,shin,add(mix(shin,toe,.51),.31*dir,0,.24),toe],
        [.7,.62,.44,.28,.21],h.body,h.deep,7,false);
      if(!far){
        const spur=G(x+dx*.89,z+dz+.98,-.52);
        wood([shin,add(mix(shin,spur,.39),.28,.25,.38),spur],[.24,.19,.11],h.body,h.deep,5,false);
        for(let j=0;j<4;j++){
          const b=i+j*2.39,u=mix(shin,spur,.57+j*.091);
          shell(g,polar(u,b,.12),b,.26,h.edge,h.fleck,false);
        }
      }
    }
    return p;
  }
  function tidewalker(){
    const p=stilts(side*14,0,7.6,6.17,9),fork=at(12.4,11.38,.67);
    wood([p,at(13.13,9.33,-.46),fork,at(13,15.64,1.63)],[1.84,1.27,.91,.61],peat,bark,11);
    for(const [x,y,z,r] of [[7.41,13.4,-1.62,3.32],[11.4,15.24,-3.9,4.52],[13,17.87,1.87,4.3],
      [18.4,14.4,1.19,3.87],[11.23,11.82,5.83,3.65]]){
      const q=at(x,y,z),k=add(mix(fork,q,.51),.61,-.48,.61);
      wood([fork,k,q],[.61,.39,.2],h.body,bark,8,false);
      crown(q,r,0,x);
      if(y<15){
        const brace=G(side*Math.max(8.7,x),z+2.42,-.75);
        wood([k,mix(k,brace,.21),add(mix(k,brace,.56),.59,0,.38),brace],
          [.31,.26,.18,.13],bark,peat,6,false);
      }
    }
  }
  function heron(p,yaw,r){
    const f=axes(p,yaw,r),plume=col('cfdae0'),ink=col('2b3843'),blue=col('6d8496');
    for(const s of [-1,1]){
      g.sweep([f(.08,-.09,.12*s),f(-.19,.51,.14*s),f(0,1.13,.14*s)],
        [.036*r,.052*r,.084*r],ochre,0,5,ink);
    }
    g.pebble(f(0,1.24,0),.78*r,.44*r,.4*r,plume,0,yaw,.65,9);
    for(const s of [-1,1]){
      g.pebble(f(-.2,1.29,s*.23),.71*r,.33*r,.21*r,blue,0,yaw,.49,7);
      if(!far)for(let i=0;i<4;i++){
        const start=f(-.39,1.48-.12*i,s*.36);
        g.blade(start,yaw+Math.PI,[[0,0,0],[.32*r,-.07*r,.079*r],[r*(.73-.05*i),-.22*r,0]],blue,ink);
      }
    }
    const skull=f(.59,2.53,0);
    g.sweep([f(.31,1.31,0),f(.71,1.69,0),f(.26,2.15,0),f(.34,2.44,0),skull],
      [.31,.23,.158,.136,.11].map(k=>r*k),plume,0,8,white);
    g.pebble(skull,.31*r,.21*r,.18*r,white,0,yaw,.62,8);
    g.sweep([f(.73,2.53,0),f(1.59,2.41,0)],[.104*r,.009*r],ochre,0,5,sunwood);
    g.sweep([f(.69,2.61,0),f(.43,2.66,0),f(-.17,2.51,0)],[.052*r,.091*r,.009*r],ink,0,5,blue);
    if(!far)for(const s of [-1,1])g.pebble(f(.72,2.58,.143*s),.052*r,.052*r,.046*r,ink,0,yaw,.61,5);
  }
  function rookery(){
    const p=stilts(side*13,1.4,3.25,4.41,6),joint=at(12,7.54,.56);
    const bone=col('d7c9a6');
    wood([p,at(13.4,5.7,1.17),joint,at(13.6,11.52,.38),at(12.2,15,-.6),at(12.1,18.3,-1.78)],
      [1.71,1.29,.91,.77,.37,.09],peat,bone,10);
    for(const [x,y,z,s] of [[10.21,10.4,-3.38,1.87],[17.31,12.76,.18,2.12],[13.71,8.35,5.41,1.43]]){
      const seat=at(x,y,z),k=add(mix(joint,seat,.61),.38,-.37,.19);
      wood([joint,k,seat,add(seat,.81,1.43,.74)],[.68,.37,.26,.058],bark,bone,7);
      const spur=add(k,side*.73,2.41,1.18);
      wood([k,spur,add(spur,.45,1.63,.18)],[.175,.12,.064],sunwood,bone,6);
      g.loft(seat,[s,s,s],[[-.33,.36,peat],[-.09,.87,bark],[.23,1,sunwood],[.18,.79,bark],[.05,.51,peat]],1,11,.2,.29,.12);
      if(!far)for(let i=0;i<15;i++){
        const a=i*2.4,t=s*(.12+.09*S(i*5));
        wood([polar(seat,a-.67,1.07*s,t-.32),polar(seat,a+.53,1.13*s,t+.13)],[.06,.029],bark,sunwood,4);
      }
      if(y>10)heron(add(seat,0,.09*s),side>0?-2.65:-.43,s*.81);
      else for(let j=0;j<3;j++)g.pebble(polar(seat,j*2.1,.39,.36),.29,.41,.29,col('b1d5bc'),0,j,.8,8);
    }
    const newGrowth=at(11.62,6.42,3.17);
    wood([p,newGrowth],[.42,.19],bark,h.body);
    crown(newGrowth,2.51);
  }
  function crossing(){
    // The opposing trunks twist past one another above the channel.
    // A fork runs downhill on each side so the canopy has real depth.
    for(const s of [-1,1]){
      const base=stilts(12.45*s,2.34*s,4.26,4.47,5),elbow=P(9.63*s,9.72,2.84*s);
      const bow=P(4.23*s,13.79,1.14*s),top=P(-4.81*s,15.41,2.3*s);
      wood([base,P(11.98*s,7.34,2.71*s),elbow,bow,P(0,14.13,.43*s),top],
        [1.26,1.03,.96,.78,.62,.23],peat,bark,10);
      const end=P(13.62*s,13.23,5.01*s);
      wood([base,P(14.2*s,8.49,3.1*s),end],[.82,.58,.23],bark,h.body);
      crown(end,4.29,0,s);
      crown(top,4.08,0,s+.51);
      crown(bow,3.64,0,s+.32);
      for(let j=0;j<(far?1:4);j++){
        const a=mix(elbow,bow,.44+j*.1),b=mix(bow,P(0,14.13,.43*s),.65-j*.07);
        const low=add(mix(a,b,.49),.46*s,-1.58-.88*S(j*3.93),.92*s);
        wood([a,add(mix(a,low,.57),0,-.37,0),low,add(mix(low,b,.59),0,-.49,0),b],
          [.089,.082,.08,.063,.071],h.body,leaf,5,false);
        if(!far)g.rosette(low,.71,-.87,shade,h.accent,7);
      }
    }
  }

  // Joint planes stay normal to the local flow, even where an entire
  // column buckles over. Split each exposed end along a different bevel.
  const lava=col('394351'),lichen=col('81917a'),salt=col('a6b3b1');
  function joint(p,yaw,r,path,phase,green=false){
    const f=axes(p,yaw),n=far?5:6,cut=green?lichen:h.edge;
    const rock=mix(lava,h.edge,.22+.18*S(phase*4));
    const last=path.length-1,spin=.18+.067*C(phase);
    let prev,lo;
    for(let i=0;i<=last;i++){
      const [x,y,w]=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(last,i+1)];
      const angle=Math.atan2(b[0]-a[0],b[1]-a[1]);
      const ring=Array.from({length:n},(_,j)=>{
        const az=spin+j*tau/n,rad=w*r*(1+.06*S(j*4.29+phase));
        const d=rad*C(az),brash=i===last?r*(.29*S(az+phase)+.16*C(3*az)-.24*Math.max(0,S(az+phase))**6):.063*r*C(az*2.7+i);
        return f(x+d*C(angle)+brash*S(angle),y-d*S(angle)+brash*C(angle),rad*S(az));
      });
      const c=i===0?h.deep:i===last?cut:i===1?mix(h.film,lava,.55):tint(rock,.92+.16*S(i*3.4+phase));
      if(i)g.band(prev,ring,0,lo,c);
      if(!i||i===last)g.cap(f(x,y,0),ring,0,c,!i,i?mix(c,salt,.46):h.deep);
      lo=c;prev=ring;
    }
    const [x,y]=path[last];
    return f(x,y,0);
  }
  function tooth(x,z,r,y,k,i){
    const a=bearing+side*.47,top=joint(G(x,z),a,r,far?[[0,-2.5,1.34],[.39*k,.55*y,1],[k,y,.86]]:
      [[0,-3.6,1.38],[0,.32,1.09],[k*.44,y*.56,1],[k*.49,y*.61,.91],[k*.56,y*.66,.98],
        [k*.97,y-.31,.89],[k,y,.71]],i,i%3===0);
    if(!far&&i%3===0){
      turf(add(top,0,-.08),r*.62,lichen,i);
      g.rosette(top,.49*r,.4*r,grass,lichen,8);
    }
  }
  function fan(){
    const a=bearing-.54,bed=G(16.48,1),f=axes(bed,a);
    // The lee end has broken off short. The inner shafts rise as a fan,
    // their pitch changing from one side of the intrusive neck to the other.
    const pitch=[-4.9,-4.41,-3.3,-1.47,-.82,.51,1.61,2.11,4.35];
    for(let j=-4;j<=4;j++){
      const k=j/4,y=[7.4,13.2,12.56,17.1,19.7,15.2,15.9,10.4,7.18][j+4];
      const d=pitch[j+4]+.31*S(4.31*j),w=1.51+.29*C(j*1.45),breakAt=.47+.12*S(j*4);
      const path=[[0,-5,1.23],[.04*d,.24,1.13],[.28*d,y*.33,1.02],
        [.64*breakAt*d,y*breakAt,.87],[.73*breakAt*d,y*(breakAt+.046),1.01],
        [.73*d,y*.79,1],[d*.96,y-.54,.88],[d,y,.7]];
      joint(f(3.71*k,0,.91*S(5*j)),a,w,far?[path[0],path[1],path[2],path[7]]:path,j,j===1);
    }
    // A second seam breaks forward of the long shafts. The wet stumps
    // continue the same dip as the main joint through the surf zone.
    for(let k=0;k<8;k++){
      const x=k*1.57-5.07,y=3.96+5.23*C(k*.94)**2+1.37*S(k*2);
      const lean=.57*x+.48*C(k*1.67),w=1.08+.31*C(k*4.8);
      joint(f(x,0,-1.62-.53*S(k)),a,w,far?[[0,-3,1.38],[lean,y,.78]]:
        [[0,-3.1,1.48],[.08*lean,.38,1.21],[.4*lean,y*.49,1.07],[lean*.92,y-.42,.91],[lean,y,.73]],k+.38,k%3===0);
    }
    for(let i=0;i<6;i++)tooth(11.04+1.48*i,-1.34*i-.34,1.21,3.8+1.93*C(2*i),-.7+i*.41,i);
    tooth(-13,6.51,2.38,8.34,2,6);
    tooth(-10.52,3.6,1.45,4.76,.94,7);
  }
  function curl(){
    const a=bearing-.51,f=axes(G(16.1,1.83),a);
    // Concentric, broken cooling joints. The longest wraps over the
    // hollow underside of the wave and the innermost ends at the spring.
    for(let i=0;i<7;i++){
      const r=3.12+i*1.41,x=1.33+r*.69,z=(i%2?.84:-.53)+.38*S(i);
      const path=[[x,-5.1,1.4],[x-.23,1.18,1.17],[x-.49,4.4,1.21]];
      const count=far?6:11,turn=1.21+.143*i+.27*C(4*i);
      for(let j=1;j<=count;j++){
        const f=j/count,t=turn*f,lip=smooth(.74,1,f);
        const w=(1.03+.086*C(t*8+i)+.061*S(t*4+i))*(1.-lip*(.52+.22*C(i)));
        path.push([x-.49+r*(C(t)-1)-lip*.64,4.4+r*S(t)-lip*(.45+.27*S(i*4)),w]);
      }
      joint(f(-3.71,0,z),a,1.34,path,i);
      if(!far&&i>1){
        // Narrow, offset splinters follow the parent column's curvature.
        const shard=path.slice(2,-1).map(([x,y,w],j)=>[x+.37*C(j*.34),y-.21,w*(1.1-.064*j)]);
        joint(f(-3.71,0,z-.87),a,.67,shard,i+.31);
      }
    }
    for(const [x,z,r,y,k,i] of [[11.51,3.13,1.81,5.86,.24,0],[12.35,.61,1.33,3.9,.7,1],
      [15.2,-4.2,2.53,7.38,.67,2],[13.07,-6.58,1.94,3.51,-.14,3],[16.19,7.88,2.73,6.9,-1.27,4]]){
      tooth(x,z,r,y,k,i);
    }
  }
  function cauldron(){
    const p=G(17.43,1.61),a=bearing-.48,f=axes(p,a);
    // An open tidal throat. The gap faces uphill, revealing a ring of
    // wave-worn columns grading from green wash to pale salt on the rim.
    for(let i=0;i<15;i++){
      const b=a-.91+i*.35,t=.5+.5*S(b-a),r=5.64+.59*S(i*2.49);
      const y=2.2+14.2*t*t+1.21*C(i*2.61),k=1.06*C(i*.86)-.41;
      const path=[[0,-4.27,1.38],[0,.41,1.16],[.27*k,.42*y,1],
        [.39*k,.58*y,.92],[.6*k,.72*y,1.02],[.91*k,.94*y,.87],[k,y,.79]];
      const top=joint(polar(p,b,r),b,1.56,far?[path[0],path[2],path[6]]:path,i,i%3!==0);
      if(!far&&i%3===1){
        turf(add(top,0,-.12),1.11,lichen,b);
        g.rosette(top,1.31,.83,grass,h.accent,11);
      }
    }
    // Basal dikes point into the breach rather than filling in the pool.
    for(const s of [-1,1])for(let i=0;i<3;i++){
      const r=1.82-.24*i;
      joint(f(s*(3.02+.18*i),0,-3.84-i*1.12),a+.62*s,r,
        [[0,-5,1.47],[0,.18,1.11],[.71*s,4.93-1.42*i,.68]],s*i,true);
    }
  }
  function strand(){
    // Waterline scatter lives on the positive shoal, even if the tide
    // reaches the lower bank on the other side of a bend.
    if(far)return;
    const dark=id===12;
    for(let i=0;i<(dark?10:6);i++){
      const z=(dark?2.36:4.09)*i-11.4,x=9.16+.42*C(i*5),r=.56+.34*S(i*5.49);
      const p=G(x,z,-.11);
      g.pebble(p,r*1.11,r*.93,r*.83,dark?h.bed:flint,0,i,.16,7);
      if(dark)for(let k=0;k<4;k++){
        const b=i+k*2.39;
        shell(g,polar(p,b,.43*r,.74*r),b,r*.21,h.edge,h.fleck,false);
      }
    }
    if(!dark)for(let i=0;i<3;i++)thrift(G(-9.68-.71*S(i),-6.49+5.33*i,-.09),1.27,.39*i,i===1);
  }
  if(id===5)[willow,lilies,splitAlder][v]();
  if(id===11)[tidewalker,rookery,crossing][v]();
  if(id===9||id===12){
    (id===9?[chalkEye,sail,thorn]:[fan,curl,cauldron])[v]();
    strand();
  }
}
