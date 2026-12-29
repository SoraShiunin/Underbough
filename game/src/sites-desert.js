// The warm deserts share bedding planes and wind erosion. Playa formations
// grow out of the pan, from the scale of a crust flake to a gypsum flower.
function uSitesdesert({id,v,side,rand,g,P,G,h,far}){
  const {C,S,tau,offset,mix,tint,polar,axes}=UBForm,m=g.m;
  const {deep,bed,body,edge,accent,fleck}=h,pig=uPigment;
  const az=rand()*tau,stone=id===16?7.132:7.024;
  const at=(x,y,z)=>P(side*x,y,z),bank=(x,z,lift=0)=>G(side*x,z,lift);
  const foot=(x,z)=>{
    const p=bank(x,z,-1.23);
    p[1]=Math.min(p[1],at(x,-1.1,z)[1]);
    return p;
  };
  // A vertex carries a local pigment, so seams can bleach towards the
  // light and go dark in a notch without doubling the geometry.
  function band(a,b,mat=stone){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length,[p,c]=a[i],[q,d]=b[i],[r,e]=b[j],[s,f]=a[j];
      m.tri(p,q,r,mat,c,d,e).tri(p,r,s,mat,c,e,f);
    }
  }
  function end(row,p,c,reverse=false,mat=stone){
    for(let i=0;i<row.length;i++){
      const [a,d]=row[i],[b,e]=row[(i+1)%row.length];
      if(reverse)m.tri(p,a,b,mat,c,d,e);
      else m.tri(p,b,a,mat,c,e,d);
    }
  }
  // Shift each bed horizontally as it rises. The same fissures cut through
  // successive beds, but widen as the softer rock weathers away.
  function crag(x,z,w,d,height,rows,n=12,tilt=0){
    const phase=az+x*.76+z*1.52;
    if(far)n=Math.ceil(n*.6);
    else if(height>6&&id!==14)n+=4;
    let prev;
    for(const [t,r,c,dx=0,dz=0,fine=false] of rows){
      if(fine&&far)continue;
      const row=[];
      for(let j=0;j<n;j++){
        const a=tau*j*side/n,cut=Math.max(0,C(5*a+phase+.53*t))**4;
        const cleft=Math.max(0,S(3*a-phase+.72*t))**7;
        const f=r*(1+.114*S(3*a+phase)+.062*C(7*a-phase)-.207*cut-.11*cleft+.042*S(16*t+phase+2*a));
        const u=x+w*(dx+C(a)*f),s=z+d*(dz+S(a)*f);
        // Keep bedding displacement proportional to the remaining rock.
        // On a thin crest a full-height incision leaves a vertical cut end.
        const dip=Math.min(1,r*1.52)*(.059*S(a+phase)+.035*S(3*a+.26*t)-.059*cut*t-.094*cleft*t+tilt*C(a));
        row.push([!t?foot(u,s):at(u,height*t*(1+dip),s),tint(c,.97-.21*cut-.16*cleft+.062*S(2*a+phase))]);
      }
      if(prev)band(prev,row);
      prev=row;
    }
    const [, ,c,dx=0,dz=0]=rows.at(-1),p=at(x+w*dx,height,z+d*dz);
    end(prev,p,c);
    return p;
  }
  const spur=[[0,1,deep],[.27,.83,bed],[.44,.65,body,.1,0,true],[.58,.69,accent,.13],
    [.68,.61,body,.14,0,true],[.9,.54,body,.21,.08],[.96,.6,edge,.23,.09,true],[1,.37,edge,.21,.11]];
  function scree(x,z,w,count,c=body){
    if(far)return;
    for(let j=0;j<count;j++){
      const a=j*2.4+az,u=x+C(a)*w,s=z+S(a)*w*1.67;
      const r=Math.min((.32+.81*rand())*Math.min(1.25,w*.59),.51*(Math.abs(u)-7.03));
      g.pebble(bank(u,s,-r*.09),r,r*(.43+.64*rand()),r*1.24,mix(c,edge,rand()*.65),stone,a,.17,7);
    }
  }
  // A pierced fin. Sweeping a broken, bevelled section around the actual
  // opening keeps both faces and the underside of the eye continuous.
  function eye(x,y,z,w,height,depth,yaw,bone=false){
    const n=far?15:32,lip=bone?pig('f4ddad'):fleck,shadow=bone?pig('996742'):bed;
    const skin=bone?pig('dabb89'):body,outer=bone?1.88:2.05;
    const profile=[[1,-.28,shadow],[1.09,-.78,skin],[1.25,-1,lip],
      [outer-.26,-.77,skin],[outer,-.27,shadow],[outer-.05,.56,skin],
      [1.32,.93,lip],[1.08,.67,skin],[.96,.13,shadow]];
    let first,last;
    for(let i=0;i<n;i++){
      const a=i*tau/n,warp=.076*S(a*3+az)+.044*C(a*7);
      const row=[];
      for(let k=0;k<profile.length;k++){
        if(far&&(k===1||k===3||k===7))continue;
        const [r,t,c]=profile[k],f=r+warp+.062*S(5*a+t),u=w*f*(C(a)+.21*S(a)),s=depth*(t+.13*C(a*3));
        row.push([at(x+u*C(yaw)-s*S(yaw),y+height*f*S(a),z+s*C(yaw)+u*S(yaw)),tint(c,.98+warp+.06*S(a))]);
      }
      if(side<0)row.reverse();
      if(last)band(last,row);
      else first=row;
      last=row;
    }
    band(last,first);
  }

  function gorge(){
    if(v===0){
      // Sun's Eye. The aperture faces obliquely uphill. A saddle hides
      // the bottom arc but keeps the far horizon visible through the slit.
      crag(15,1,6.35,8.4,8.75,spur,17);
      eye(14,12.4,.4,3.8,4.24,2.4,-.92);
      crag(17.7,-5.7,3.68,3.87,15.2,spur,15,-.09);
      crag(10.72,5.25,2.65,4.14,10.03,spur,14,.12);
      crag(-14,-4,4.81,5.21,6.23,spur,12,.1);
      scree(10,-6,1.52,8);
    }else if(v===1){
      // Tumbled Crown. A dense tilted roof survives above a scoured neck.
      // Its smaller twin has already tipped and broken on the other bank.
      const waist=[[0,1,deep],[.2,.73,bed],[.31,.71,edge,.05,.04,true],
        [.35,.58,body,.06,.04],[.6,.47,accent,.17,.12],[.67,.51,body,.17,.1,true],
        [.73,.45,bed,.15,.06],[.88,.27,bed,-.04,.02],[1,.34,deep,-.1]];
      const crown=crag(14,1,5.78,6.24,15.7,waist,21);
      g.loft(crown,[6.1,7.7,5.12],[[-.14,.28,deep],[.06,.59,accent,-.12],
        [.35,.98,bed,-.21],[.54,1,body,-.19],[.62,.92,edge,-.15],
        [.88,.73,body,.08],[1,.37,fleck,.26,.12]],stone,19,side*.54,.28,.16);
      crag(15,-7,4.31,4.54,9.78,waist,13,.08);
      crag(-14,6,5.12,5.47,6.04,waist,13);
      crag(-12,-1.9,4.5,4.6,6.4,[[0,.95,deep],[.25,1,body],[.77,.76,bed,-.11],
        [.83,.71,edge,-.1],[1,.54,body,-.24]],14,-.38);
      scree(-10.2,-6.8,1.68,9);
    }else{
      // Hanging Juniper. Roots span a joint in the high shelf. The trunk
      // doubles back towards the sun in a single wind-trained curve.
      const shelf=[[0,1,deep],[.31,.91,bed],[.49,.62,accent,.05],[.6,.66,body,.09,0,true],
        [.77,.49,bed,.09],[.83,.77,deep,-.1],[.93,1,body,-.23,-.04],[1,.86,edge,-.17]];
      crag(14,2,5.63,7.7,11.44,shelf,23);
      crag(18,6,4.21,5.92,19.5,spur,17,-.11);
      crag(-14,-4,5.4,6.2,8.4,spur);
      const bark=pig('65422a'),wood=pig('ad8051'),leaf=pig('425431'),lime=pig('97a85b');
      const path=[[10,10.35,1],[9,11.72,.47],[7.54,13.13,.14],[6.62,14.18,.53],
        [7.03,15.85,1.09],[5.16,17.1,1.2],[3.25,17.26,1.42]].map(p=>at(...p));
      g.sweep(path,[.97,.79,.64,.59,.47,.29,.12],bark,1,10,wood);
      if(!far)for(let i=0;i<6;i++){
        const a=tau*i/6;
        g.sweep([path[1],at(9.4+1.57*C(a),11.53,.61+2.7*S(a)),
          at(10.6+1.79*C(a),10.18,.57+3.74*S(a))],[.38,.26,.08],bark,1,6,wood);
      }
      for(const [i,x,y,z,w] of [[3,3.3,14.7,-1,2.46],[4,9.61,16.9,-1.2,2.2],
        [4,5.15,16.1,4,2.58],[5,6.15,19.4,2,2.54],[6,2.41,18.22,1.07,2.95]]){
        const p=at(x,y,z),q=offset(mix(path[i],p,.66),0,-.52,-.13);
        g.sweep([path[i],q,p],[.29,.21,.074],bark,1,7,wood);
        for(let j=0;j<(far?1:3);j++){
          const a=j*2.36+x,r=w*(j?.66:1),b=polar(p,a,j?w*.62:0,j?.16:0);
          g.loft(b,[r,r*.41,r*.75],[[-.38,.48,tint(leaf,.71)],[.09,1,leaf],[.66,.77,leaf],[1,.27,lime]],0,9,a,.29,.61);
        }
      }
      scree(10,-5.25,1.75,6);
    }
  }

  // Wind and running water expose different parts of a continuous ribbon.
  // Each cross section goes from the inside toe, over the lip and down
  // the back. The two end cuts close well below the bank.
  function ribbon(sign,z0,z1,count,section){
    let last;
    for(let i=0;i<=count;i++){
      const t=i/count,z=z0+(z1-z0)*t;
      const [x,y,profile]=section(t,z);
      const row=[];
      for(const [u,b,c,fine] of profile){
        if(fine&&far)continue;
        // Feather both exposed ends down to a talus fan. Without it
        // every stratum ended at the same planar cut across the canyon.
        const endDist=Math.min(t,1-t);
        const ramp=smooth(0,.177,endDist);
        const drift=b===null?0:(1-ramp)*(.93*S(1.38*u+.057*b)+.61*C(b*.48));
        const height=b===null?0:b*(.36+.64*ramp)+.63*drift;
        const p=b===null?foot(sign*u,z):at(sign*(u-.32*drift),height,z+.69*drift);
        row.push([p,tint(c,.93+.077*S(.87*z+.08*u)+.051*C(2.07*z))]);
      }
      if(sign*side<0)row.reverse();
      if(last)band(last,row);
      if(!i||i===count)end(row,at(sign*x,y*.29,z),bed,!i);
      last=row;
    }
  }
  function narrows(){
    // The slot drifts from one shoulder to the other. The folds near
    // the floor run out first, then the upper walls peel away together.
    for(const s of [-1,1]){
      ribbon(s,-18,16,far?13:34,(t,z)=>{
        const open=Math.max(0,(z-8.6)/7.4)**2,entry=Math.max(0,(-12-z)/6)**2;
        const bend=s*S(.37*z+.6),gully=.7*S(z*.89+s)+.39*S(1.63*z+s);
        const flute=.33*S(z*2.6-.81*s)+.47*C(z*1.1+s);
        const x=9.54+1.23*bend+.68*gully+7.86*open+4.4*entry+.56*flute;
        const angle=1.5*S(.32*z+s)+.47*gully,cut=.73*C(.51*z+s);
        const roof=21.7+2.42*S(.31*z+1.7*s)+.85*gully-2.35*open-1.6*entry+flute;
        const lip=x-1.12+.69*bend+.46*cut+.67*gully+.46*flute;
        const line=15.46+.76*angle;
        return [19.42,9,[
          [x,null,deep],[x+.57,2.1+.4*angle,bed],[x+.34,2.72+.41*angle,accent,1],
          [x+1.24,4.78+.54*angle,accent],[x+.83,5.63+.62*angle,body,1],
          [x+.62,6.42+.59*angle,edge],[x+.85,6.72+.59*angle,body,1],
          [x+.12,9.23+.46*angle,bed],[x-.85,10.06+.5*angle,accent,1],
          [lip+.53,12.76+.74*angle,bed],[lip,13.43+.81*angle,body,1],
          [lip+.51,14.01+.8*angle,edge],[lip+.69,14.33+.8*angle,body,1],
          [lip+1.63,line,accent],[lip+1.24+.52*flute,line+.46*(roof-line),body],
          [lip+1.51,line+.76*(roof-line),body,1],[lip+1.39,line+.88*(roof-line),edge],
          [lip+2.43,roof,fleck],[Math.max(lip+3.1,20.7+.71*cut),roof-.57,edge],
          [22.9+.74*cut,.63*roof,bed,1],[24.4+.82*cut,null,deep]
        ]];
      });
    }
    crag(15.6,-14,5.9,5.18,13.4,spur,15);
    crag(-16.9,-12,6.3,6.34,17.1,spur,13);
    crag(-15.73,11.3,4.8,4.97,13.45,spur,15,.14);
    scree(9.2,11,1.4,7);
    scree(-9.45,-7,1.72,6);
  }
  function court(){
    // Rain gullies divide the talus into fingers with harder ironstone
    // hats. The cap stratum dips across the family of smaller columns.
    const ochre=pig('ce8b59'),ash=pig('e7b799'),umber=pig('773e35');
    const shaft=[[0,1.03,deep],[.21,.84,bed],[.27,.65,ochre,0,0,true],[.37,.57,edge],
      [.48,.52,accent,.07,.07],[.54,.55,ash,.11,.08,true],[.57,.48,body,.11,.08,true],
      [.69,.36,ochre,.17,.1],[.81,.42,bed,.15,.13,true],[.91,.32,umber,.08,.14],[1,.3,body,.07,.14]];
    crag(16,3,7.23,11,6.84,spur,17,-.28);
    for(const [x,z,r,y,dx] of [[13,-6.8,4.4,10.6,.15],[16.4,.8,4.74,21.5,-.25],
      [11.36,2.35,3.04,16.3,-.17],[14.5,7.91,3.78,13.4,.32],
      [17.71,10,3.3,12.2,.22],[-13,-2,4.52,15.23,.25],[-11.36,-6.1,2.96,9.1,-.38]]){
      const p=crag(x,z,r,r*1.16,y,shaft,far?7:13,.07*dx);
      g.loft(p,[r*.78,r*.78,r*.66],[[-.25,.42,deep],[.09,.93,umber,dx],
        [.37,1,bed,dx],[.46,.94,ochre,dx],[.65,.63,ash,dx*1.47]],stone,11,.17*z,.21,.08);
    }
    scree(-9.42,4,1.38,6);
    scree(10,-10.37,1.61,7);
  }
  function wave(){
    // Bent red, cream and plum layers roll out from under a long wave
    // crest. The smaller return folds run in the opposite direction.
    const ash=pig('edc097'),plum=pig('854255'),red=pig('bd4c33');
    for(const s of [1,-1]){
      ribbon(s,-16,16,far?13:36,(t,z)=>{
        const b=S(t*Math.PI),a=.72*C(1.15*z)+.27*S(1.83*z);
        const x=9.31+.51*a+1.58*C(.48*z)+3.6*(1-b);
        const rise=.57+.43*S(.45*z*s+.8),swell=(s===1?1:.55)*b;
        const height=5.1+(10.4+7.1*rise)*swell+.81*a;
        const curl=s===1?7.34*b*rise:1.04*b,ledge=x+.78-curl;
        const lip=Math.max(7.43,ledge),k=height*.31+.61*C(.63*z);
        return [17,3.4,[
          [x,null,deep],[x+.4,k*.42,bed],[x+.98,k*.66,red,1],[x+1.52,k*.92,body],
          [x+1.72,k,ash],[x+2.17,k*1.1,red,1],[x+2.7,.45*height,plum],
          [x+2.44,.52*height,accent,1],[lip+2.04,.61*height,red],[lip+.62,.69*height,body],
          [lip,.71*height,ash],[lip-.16,.73*height,edge,1],
          [ledge+.29,.79*height,red],[ledge,.87*height,plum],[ledge+.15,.91*height,body,1],
          [ledge+.98,.97*height,ash],[ledge+1.88,height,fleck],
          [14.86+.44*a,.95*height,body],[18.12+.6*a,.73*height,red],
          [21.54+.7*a,.43*height,bed,1],[22.7+.76*a,null,deep]
        ]];
      });
    }
    crag(13.71,-11.8,4.6,6.41,6.2,spur);
    crag(-14.63,10.7,5.46,5.18,9.04,spur);
    scree(-9.67,-4,1.59,7);
  }

  function leviathan(){
    // The spine is half buried. The surviving ribs lift towards the
    // trail, dwindling into snapped stumps at the end of the skeleton.
    const bone=pig('e9cca0'),ivory=pig('ffe4b6'),marrow=pig('935b31');
    const ribs=[[-5.5,12,15.2,5.5],[-2.8,11.3,17.9,.7],[.47,11.5,19.1,-3],
      [3.58,11.97,16.76,-1.69],[6.79,12.41,16.9,.81],[9.2,12.5,13.21,4.7],[11.3,12,11.9,8.52]];
    const spine=ribs.map(([z,x])=>at(x,5.46+.52*C(z*.38),z));
    g.sweep([at(13,5.59,-8.5),...spine,foot(11.9,15.2)],[1.87,1.69,1.48,1.61,1.42,1.25,1.13,.97,.56],marrow,stone,10,bone);
    for(let i=0;i<ribs.length;i++){
      const [z,x,y,tip]=ribs[i],p=spine[i],w=1.09-i*.065;
      g.pebble(p,1.93*w,1.85*w,1.27*w,bone,stone,.15,.48,10);
      const path=[foot(x+.84,z),p,at(x+.6,7.83,z-.32),at(x+.06,10.26,z-.46),
        at(x-1.33,y*.78+.61,z-.27),at(x*.76+tip*.24,y*.91,z+.22),
        at(x*.58+tip*.42,y*.976,z+.71),at(x*.4+tip*.6,y,z+.84),
        at(x*.21+tip*.79,y-.63,z+1.38),at(tip,y-2.53,z+1.95)];
      const widths=[1.28,1.21,.93,.72,.68,.59,.56,.47,.37,.21].map(r=>w*r);
      // Broken ribs keep a thick, chalky end. Keep the same curve in
      // silhouette at distance even when the shaft has fewer facets.
      if(i===6||i===3){path.length=i===6?5:7;widths.length=path.length}
      g.sweep(path,widths,bed,stone,9,ivory,true,.83);
      if(!far&&i%2===0)g.pebble(path[2],.87*w,1.16*w,1.02*w,bone,stone,i,.63,8);
      if(!far)g.sweep([p,at(x+2,7.2,z+.34),at(x+3.74,7.64,z+1.01),
        at(x+5.33,6.31,z+1.88),foot(x+6.6,z+3.1)],[1.16*w,.69*w,.54*w,.46*w,.22*w],marrow,stone,8,bone);
    }
    // Swept jaw, eye socket and a pair of receding brow horns.
    eye(12.54,6.86,-8.44,1.56,1.56,2,-1.23,true);
    const snout=at(10.27,3.54,-15.04);
    g.sweep([foot(10,-15.4),snout,at(11.54,7.6,-11.2),at(13.13,9.23,-8.45),
      at(14.03,8.88,-6.79)],[1.35,1.78,1.02,1.23,1.56],bed,stone,10,bone);
    g.sweep([snout,at(10.43,2.1,-11.68),at(11.73,3.21,-8.51),spine[0]],
      [.87,.53,.98,1.11],marrow,stone,9,bone);
    for(const s of [-1,1]){
      const x=13.22+s*1.14;
      g.sweep([at(x,8.65,-8.22),at(x+s*1.36,10.63,-7.8),at(x+s*2.58,11.79,-7.84),
        at(x+s*3.48,12.24,-8.81),at(x+s*4.43,12.09,-10.65)],[1.06,.87,.61,.41,.068],bone,stone,9,ivory);
    }
    if(!far)for(let i=0;i<6;i++){
      const z=-14+.67*i,p=at(10.51+.28*i,4.54+.71*i,z);
      g.sweep([p,offset(p,-.47*side,-1.31-.23*S(i),-.23)],[.31,.048],bone,stone,6,ivory);
    }
    scree(-10.32,2.67,1.94,8,bed);
  }
  function sails(){
    // Broad crescent blades of wind-polished rock. The thin upper edges
    // sweep much further downwind than the deeply buried striated toes.
    const rust=pig('ad6231'),flint=pig('614134'),honey=pig('ecaa55');
    // Each fin has a different lee length and a scooped windward foot.
    // The top runs back into the crown and tapers into a weathered lip.
    const sail=(reach,slope)=>[[0,1.14,deep],[.16,1.01,bed],[.29,.87,rust,.07,.07,true],
      [.34,.86,honey,.11,.08,true],[.45,.69,flint,.15,.13],[.49,.72,bed,.14,.12,true],
      [.57,.78,body,.08,.07],[.68,.87,honey,-.11,-.04],
      [.71,.81,body,-.22,-.07,true],[.76,.91,edge,-.39*reach,-.13],
      [.81,.84,rust,-.62*reach,-.21,true],[.85,.78,bed,-.82*reach,-.28],
      [.91,.63,body,-1.19*reach,-.42],[.94,.52,honey,-1.45*reach,-.48,true],
      [.974,.33,edge,-1.82*reach,-.54],[.99,.23,body,-2.05*reach,-.6,true],
      [1,.067,fleck,-2.31*reach,-.65+slope]];
    crag(15.71,1.95,5.52,4.22,21.36,sail(1.11,.07),22,.016);
    crag(11.64,-5.27,3.28,2.86,12.85,sail(.63,-.18),16,.035);
    crag(16.13,8.3,4.17,3.31,17.21,sail(.79,.11),18,-.034);
    crag(-14.76,-1.15,4.52,5.13,13.21,sail(.84,.24),18,.065);
    crag(-15.53,7.22,4.19,3.77,9.84,spur);
    crag(12.11,-10.7,3.51,3.58,7.68,spur);
    scree(-10.12,-8.6,1.91,7,rust);
    scree(10.37,8.46,1.89,8,rust);
  }
  // Brine is level in world space even on a steep descent. The rim
  // descends through the real bank at every corner, forming a raised pan.
  function pan(x,z,w,d,y,salt){
    const p=at(x,y,z),n=far?16:36;
    const blue=salt?pig('759cae'):pig('287374'),rim=salt?fleck:pig('93bf95');
    const rings=[[1.17,-1,bed],[1.04,-.48,body],[.98,.14,edge],
      [.93,.21,fleck],[.89,.02,rim],[.76,0,mix(blue,rim,.52)],[.52,0,blue]];
    let prev;
    for(let k=0;k<rings.length;k++){
      const [r,dy,c]=rings[k],row=[];
      for(let j=0;j<n;j++){
        const a=tau*j*side/n,f=r*(1+.064*S(3*a+az)+.07*C(5*a)),u=x+w*f*C(a),s=z+d*f*S(a);
        const q=k?at(u,0,s):foot(u,s);
        if(k)q[1]=p[1]+dy+(k<4?.094*S(9*a+az)+.123*C(3*a):0);
        row.push([q,tint(c,.965+.035*C(7*a))]);
      }
      if(prev)band(prev,row,k<5?stone:7.81);
      prev=row;
    }
    end(prev,p,tint(blue,.71),false,7.81);
    return p;
  }
  function oasis(){
    const palm=pig('436033'),tips=pig('95a64b'),leaf=pig('304929');
    const pool=pan(14.69,-1,5.41,7.11,4.97,false);
    crag(19.2,-2.41,4.91,7.08,11.8,spur);
    crag(-16.13,3.71,5.87,6.24,8.16,spur);
    for(const [x,z,height,arc] of [[11.7,-6.7,14,-4.31],[14.12,-8.08,10.1,2.87],
      [11.11,3.26,16.25,-7.75],[15.81,5.3,12.07,-1.96],[-11.46,1.66,14.32,2.36]]){
      const base=bank(x,z,-.75);
      if(x>0)base[1]=Math.min(pool[1]-.31,base[1]);
      const bole=[base];
      for(let i=1;i<=7;i++){
        const t=i/7;
        const q=at(x+arc*t*t,0,z+S(2.84*t)*1.31);
        q[1]=(x>0?pool[1]:Math.max(base[1],at(x,0,z)[1]))+height*t;
        bole.push(q);
      }
      g.sweep(bole,[.84,.53,.47,.39,.35,.32,.39,.56],deep,1,9,bed);
      const crown=bole.at(-1),n=far?6:15;
      for(let j=0;j<n;j++){
        const a=j*2.4+x,l=(4.83+.68*C(j))*(1-.46*j/n),b=1.76+2.17*j/n;
        const hue=j<3?pig('a4863e'):j%2?leaf:palm;
        g.blade(crown,a,[[0,0,0],[.26*l,b*.69,.32],[.56*l,b*.91,.68],
          [.85*l,b*.64-.94,.42,.29],[l,b-4.13,0,.39]],hue,j<3?body:tips,3,.67);
      }
      if(!far)for(let i=0;i<4;i++)g.pebble(polar(crown,i*2.4,.51,-.34),.28,.46,.32,bed,0,i,.81,6);
    }
    scree(10.44,-9.6,2.14,8);
  }

  function rose(x,z,y,r,large){
    // Interpenetrating lenticular gypsum plates. A ridge runs down
    // either face of a tablet, then splits into a short cleaved tip.
    const peach=pig('efc6ae'),rose=pig('d39691'),lilac=pig('916677');
    const origin=at(x,y,z),s=Math.sign(x)*side;
    const point=(u,b,d)=>offset(origin,s*r*(-.75*u+.25*b-.61*d),
      r*(.92*b+.39*d),r*(.66*u+.29*b-.69*d));
    const layers=large?3:2;
    for(let k=0;k<layers;k++){
      const count=(large?11:8)-k*2-(far?3:0);
      for(let j=0;j<count;j++){
        const a=tau*j/count+k*2.39+az,w=.166+.047*C(3*a+az),l=1-.23*k+.18*C(5*a+1.17*k)+.076*S(3*a);
        const lift=.12+.34*k+.23*S(3*a);
        const base=j%2?rose:accent,tip=j%3?edge:peach;
        const plate=(t,u,d)=>point(l*t*C(a)-w*u*S(a),l*t*S(a)+w*u*C(a),lift*t+d);
        const steps=[[.01,.26,.062,lilac],[.57,1.04,.105,base],[.88,.89,.081,tip],[1,.44,.03,fleck]];
        let last;
        for(const [t,b,d,c] of steps){
          if(far&&t===.88)continue;
          const row=[[plate(t,b,0),c],[plate(t,.08,-d),mix(c,bed,.41)],
            [plate(t,-b,0),mix(c,fleck,.27)],[plate(t,-.21,d),mix(c,fleck,.61)]];
          if(!far)row.splice(3,0,[plate(t,-b*.89,d*.54),edge]);
          if(s<0)row.reverse();
          if(last)band(last,row,7.17);
          last=row;
        }
        end(last,plate(1.055,-.26,.012),fleck,false,7.17);
      }
    }
    g.pebble(origin,r*.28,r*.29,r*.31,rose,stone,az,.08,9);
  }
  function flowers(){
    crag(17.6,1.7,7.23,6.37,6.3,spur,17);
    rose(18.86,.42,6.74,7.91,true);
    crag(13.46,-6.14,3.88,3.86,2.71,spur,10);
    rose(14.03,-6.34,2.56,4.24,false);
    crag(-15.41,5.61,5.17,4.48,4.36,spur);
    rose(-15.49,4.68,4.56,5.41,false);
    scree(10.23,6.27,1.84,9);
    scree(-10.15,-3.45,1.9,7);
  }
  function chimneys(){
    // Hollow tufa chimneys rise beside a lens of blue brine. Collars
    // break off below old water levels and taper into salt teeth.
    const stain=pig('876271'),blue=pig('7394a6');
    pan(13.71,-4.5,4.9,6.25,2.43,true);
    const vents=[[15.34,4.8,3.98,18.86],[11.27,4.52,2.52,12.58],
      [18.75,-1.7,2.92,9.6],[13.2,9.13,2.54,8.57],[-12.56,-2,3.69,12.66],[-12.21,-6.4,2.78,6.1]];
    for(const [x,z,r,y] of vents){
      const n=far?7:15,phase=az+z;
      const rows=[[0,1.03,stain],[.21,.83,bed],[.31,.91,accent,1],[.34,.97,edge],
        [.42,.59,body],[.55,.47,accent,1],[.63,.65,bed],[.67,.61,edge,1],
        [.79,.46,body],[.89,.44,accent,1],[.93,.74,body],[.99,.78,edge],
        [1,.62,fleck,1],[.976,.44,body],[.82,.3,stain]];
      let prev;
      for(const [t,w,c,fine] of rows){
        if(fine&&far)continue;
        const row=[];
        for(let j=0;j<n;j++){
          const a=tau*j*side/n,cut=.52*S(5*a+phase)+.47*C(3*a+phase);
          const u=x+r*(w*(1+.14*cut)*C(a)+.21*S(t*4.86+phase));
          const s=z+r*(w*(1+.14*cut)*S(a)+.26*t);
          const p=t===0?foot(u,s):at(u,t*y*(1+.055*cut),s);
          row.push([p,tint(c,.94+.061*cut)]);
          if(!far&&t===.99&&j%2){
            const q=offset(p,0,-r*(.46+.76*(.5+.5*cut)),0);
            g.sweep([p,q],[.122*r,.021*r],fleck,7.14,5,body);
          }
        }
        if(prev)band(prev,row);
        prev=row;
      }
      end(prev,at(x,.78*y,z+r*.26),blue);
    }
    scree(-10.37,5.4,1.74,9);
  }
  function hopper(x,z,y,r,yaw,roll){
    // Hopper crystals grow fastest along their twelve edges. Each
    // face steps down into a separate square well with a lilac floor.
    const f=axes(at(x,y,z),yaw*side,r),violet=pig('997996'),glaze=pig('c3d4d7');
    const point=([a,b,c])=>f(a*C(roll)-b*S(roll),b*C(roll)+a*S(roll),c);
    const rows=[[1,1,edge],[.92,1,fleck],[.84,.85,accent,1],[.68,.85,body,1],
      [.56,.68,violet,1],[.39,.68,glaze,1],[.31,.54,violet]];
    for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
      const corner=(u,b,d)=>{
        const xyz=[0,0,0];
        xyz[axis]=sign*d;
        xyz[(axis+1)%3]=sign*u;
        xyz[(axis+2)%3]=b;
        return point(xyz);
      };
      let last;
      for(const [w,d,c,fine] of rows){
        if(fine&&far)continue;
        const row=[[w,w],[w,-w],[-w,-w],[-w,w]].map(([u,b])=>[corner(u,b,d),c]);
        if(last)band(last,row,7.16);
        last=row;
      }
      end(last,corner(0,0,.54),mix(violet,h.film,.39),false,7.16);
    }
  }
  function cathedral(){
    crag(16.74,.94,7.04,8.39,7.84,spur,17);
    crag(-15.3,-2.16,4.97,6.12,3.06,spur,10);
    hopper(17.85,1.59,10.17,5.32,.49,side*.44);
    hopper(15.36,6.89,4.56,3.71,-.25,side*.73);
    hopper(14.67,-4.37,3.71,3.41,-.68,side*-.3);
    hopper(17.16,-6.41,1.12,2.69,.67,side*.19);
    hopper(12.2,-8.21,.09,2.17,.23,side*.26);
    hopper(-16.42,-3.28,3.71,4.12,-.55,side*.67);
    hopper(-12.83,1.61,.62,2.32,.16,side*.21);
    scree(10.22,10.27,1.72,7);
    scree(-10.18,-9.4,1.92,8);
  }
  if(id===6)gorge();
  if(id===14)[leviathan,sails,oasis][v]();
  if(id===15)[narrows,court,wave][v]();
  if(id===16)[flowers,chimneys,cathedral][v]();
}
