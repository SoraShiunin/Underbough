/* Photographic cutout foliage on botanically different procedural timber forms.
 * The shipped, local needle / broadleaf / fern atlas is shared with Redwood.
 * Reference only (no embedded NPS pixels): Olympic temperate rainforest,
 * Denali spruce boughs, and Rocky Mountain subalpine spruce/fir communities. */
const [uBioFloraChunk,uBioFloraFar,uBioFloraValley]=(()=>{
  const TAU=2*Math.PI;
  const cfg={
    1:{bark:[.211,.219,.153],leaf:[.88,1.05,.82],small:[.72,.99,.73],h:[16,27],density:12},
    2:{bark:[.794,.781,.681],leaf:[1.02,1.08,.72],small:[.88,1.03,.62],h:[12,20],density:8},
    4:{bark:[.29,.243,.169],leaf:[2.56,.81,.39],small:[1.54,.87,.52],h:[12,23],density:8},
    5:{bark:[.305,.318,.266],leaf:[.86,1.03,.83],small:[.71,1,.75],h:[8,14],density:10},
    7:{bark:[.28,.253,.22],leaf:[.81,.94,.88],small:[.79,.93,.91],h:[10,24],density:9},
    8:{bark:[.28,.343,.142],leaf:[.76,.94,.62],small:[.69,.95,.63],h:[10,17],density:12},
    10:{bark:[.465,.472,.395],leaf:[.76,.91,.85],small:[.73,.90,.76],h:[12,19],density:10}
  };
  const plus=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
  const unit=p=>{let d=Math.hypot(...p)||1;return p.map(n=>n/d)};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const tint=(a,k)=>a.map(n=>n*k);
  const mid=(a,b,t=.5)=>a.map((n,i)=>n+(b[i]-n)*t);
  const bank=uNaturalBank(true);
  const floor=(z,x)=>bank(z,x,-.095);
  function stem(m,knots,radii,n,col,phase=0,birch=false,mat=1,z,lateral){
    let grain=0,frame;
    const skin=knots.map((p,i)=>{
      if(i)grain+=Math.hypot(...sub(p,knots[i-1]))*(mat===3?.46:.38);
      const ax=unit(sub(knots[Math.min(knots.length-1,i+1)],knots[Math.max(0,i-1)]));
      // Transport a radial axis along the stem. Changing the reference
      // vector at a bend used to twist the next ring through the branch.
      const d=frame?frame[0]*ax[0]+frame[1]*ax[1]+frame[2]*ax[2]:1;
      const bx=Math.abs(d)<.999?unit(frame.map((v,k)=>v-d*ax[k])):
        unit(cross(ax,Math.abs(ax[1])>.86?[1,0,0]:[0,1,0])),by=cross(ax,bx);
      frame=bx;
      return Array.from({length:n},(_,k)=>{
        const a=k*TAU/n+phase,r=radii[i]*(1+.12*Math.sin(k*5.2+phase));
        const norm=bx.map((v,j)=>v*Math.cos(a)+by[j]*Math.sin(a));const x=norm.map((v,j)=>p[j]+v*r);
        // Keep the whole rim below the bank, including its downhill side.
        // Only rooted stems pass a station. Upper rings and branches stay put.
        if(!i&&z!==undefined)x[1]=Math.min(x[1],bank.world(x[0],x[2],z,lateral,-.095)[1]);
        return [...x,k/n,grain,...norm];
      });
    });
    for(let i=1;i<skin.length;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n,a=skin[i-1][j],b=skin[i][j],c=skin[i][k].slice(),d=skin[i-1][k].slice();
      if(k===0)c[3]=d[3]=1;
      const dark=tint(col,.91+.068*Math.sin(j*1.93+phase)+.096*i/skin.length+
        (mat===3&&i%2===0?.147:0));
      // The final ring of a tapered shoot can meet at a single point.
      if(radii[i]===0)m.tri(a,b,d,mat,dark);
      else m.quad(a,b,c,d,mat,dark);
      if(birch&&n>4&&i<skin.length-1){
        // Narrow irregular lenticels wrapped onto the bole instead of black rings.
        const rnd=(Math.sin(j*52+i*12+phase)*42)%1;
        const h=.09+Math.abs(rnd)*.70;
        const w=.12+.26*Math.abs(rnd),lift=.009;
        const aa=mid(mid(a,d,.22),mid(b,c,.22),h),bb=mid(mid(a,d,.22+w),mid(b,c,.22+w),h+.006);
        const a1=plus(aa,lift*a[5],lift*a[6],lift*a[7]),b1=plus(bb,lift*a[5],lift*a[6],lift*a[7]);
        m.quad(a1,b1,plus(b1,0,.065+.027*rnd,0),plus(a1,0,.029,0),0,[.18,.172,.155]);
      }
    }
  }
  // Intersect the actual segmented trunk instead of the unsampled curve.
  function onTrunk(points,ages,t){
    let i=1;
    while(i<ages.length-1&&ages[i]<t)i++;
    return mid(points[i-1],points[i],(t-ages[i-1])/(ages[i]-ages[i-1]));
  }
  // Every branch center and leaf axis has a stable seed independent of LOD.
  const keyOf=r=>Math.floor(4294967296*r());
  function conifer(m,p,h,r,c,id,lod,crowns,z,x){
    const turn=r()*TAU,dx=Math.cos(turn),dz=Math.sin(turn),snow=id===7,fir=r()<.61;
    const wind=r()<.27,sway=h*(snow?(wind?.137:.034):.070)*(r()-.16),
      wake=snow?.105+r()*.13:.16+r()*.20,reach=h*(fir?.268:.351)*(snow?.91:1);
    const bend=t=>plus(p,sway*Math.sin(t*2.52)*dx,h*t,sway*Math.sin(t*2.52)*dz);
    const d=h*(snow?.0185:.031)*(.71+.51*r()),seed=keyOf(r),ra=[1.33,.75,.49,.26,.12,.021];
    const age=[0,.14,.41,.69,.88,1],knots=age.map(bend),r2=i=>d*ra[i];
    const trunk=lod===2?[knots[0],knots[2],knots[5]]:knots,times=lod===2?[0,.41,1]:age;
    stem(m,trunk,lod===2?[r2(0),r2(2),0]:ra.map((_,i)=>r2(i)),lod===2?3:lod?5:7,c.bark,turn,false,1,z,x);
    if(!lod&&crowns)(crowns.wood??=[]).push([knots[0],knots[2],r2(0)*.81,r2(2)],[knots[2],knots[3],r2(2),r2(3)]);
    const levels=snow?8:7;
    for(let i=0;i<levels;i++){
      const q=i/(levels-1),wide=reach*((1-q)**(fir?.81:1.01)+.138),
        cohort=stream(seed^Math.imul(i+51,0x1f32a895)),base=cohort()*TAU,t=wake+(1-wake)*q*.935;
      for(let j=0;j<(lod===2?1:lod===1?2:3);j++){
        const a=base+j*2.094+(cohort()-.5)*.51,xx=Math.cos(a),zz=Math.sin(a);
        const length=wide*(.78+.38*cohort())*(i===0?.81:1)*(wind?.84+.35*Math.cos(a-turn):1);
        const height=t+(cohort()-.5)*.047,from=bend(height),joint=onTrunk(trunk,times,height);
        const dip=length*(snow?(-.188+q*.17):(.005+q*.20));
        const elbow=plus(from,xx*length*.46,dip-length*.055,zz*length*.46);
        const end=plus(from,xx*length,dip+length*.051,zz*length);
        const locus=mid(elbow,end,.40),w=length*(snow?.84:.74),hh=length*(fir?.31:.37),col=tint(c.leaf,.81+.32*cohort());
        if(lod===0||lod===1&&j===0&&i%2===0)
          stem(m,[joint,elbow,end],[d*(.133+.078*(1-q)),d*.073,.008],3,tint(c.bark,.87),a);
        else (lod===2?uDistantTwig:uTreeTwig)(m,joint,elbow,a,d*(.15-.08*q),c.bark);
        // Keep the folded needles and snow caps even in mixed-species cells.
        const green=m.garden&&!snow;
        if(green)uAttachedSpray(m,elbow,a+.07,w*.86,hh*1.41,w*.42,18,[.71,.89,.54],hh*.12,.23,lod===2);
        else uAttachedSpray(m,elbow,a+.07,w*.69,hh*.92,w*.35,2,col,hh*.12,.21,lod===2&&i%3!==2);
        if(!lod&&j!==2||lod===1&&j===0)
          uAttachedSpray(m,elbow,a+1.25,w*.86,hh*.91,-w*.44,0,tint(col,.93),-hh*.33,.17);
        const loaded=cohort()<.89,pack=.20+.105*cohort();
        if(snow&&loaded&&(j===0&&(lod!==2||i%4===0)||!lod&&j===1))
          branchSnow(m,elbow,a,pack,length,lod);
        if(!lod&&crowns&&j<2)crowns.push([...locus,a,w,hh,w*.63]);
      }
    }
    const tip=onTrunk(trunk,times,.92),l=h*(snow?.078:.073);
    uAttachedSpray(m,tip,turn,l,l*1.27,l*.24,0,tint(c.leaf,1.10),0,.15,lod===2);
    uAttachedSpray(m,tip,turn+2.35,l*.88,l*1.18,l*.26,0,c.leaf,0,.15,lod===2);
  }
  function branchSnow(m,a,face,factor,size,lod){
    // Frost has the same fine alpha edge as the needle spray immediately below
    // it. Eddies of retained snow follow the loaded shoulder of the limb.
    const frost=[3.04,2.44,3.54],w=(.49+factor*.59)*size,tip=size*.11;
    uAttachedSpray(m,a,face+.07,w,size*.222,w*.38,2,frost,tip,.11,lod===2);
    if(!lod)uAttachedSpray(m,a,face+1.25,w*.88,size*.19,-w*.31,0,[2.88,2.37,3.28],-tip*.58,.07);
  }
  function buttresses(m,p,z,x,radius,r,col,id){
    const phase=r()*TAU, alder=id===5;
    for(let i=0;i<(alder?6:5);i++){
      const a=phase+i*TAU/(alder?6:5)+(r()-.5)*.65,len=radius*((alder?3.7:2.17)+r()*1.34);
      const away=Math.cos(a),along=Math.sin(a),spot=(t,lift)=>bank(z+along*len*t,x+away*len*t,lift);
      const start=plus(p,away*radius*.52,radius*(.40+.44*r()),along*radius*.52),
        elbow=spot(.35,radius*(alder?.30:.23)),heel=spot(.72,radius*.076),end=spot(1,-radius*.24);
      stem(m,[start,elbow,heel,end],[radius*.35,radius*.27,radius*.11,.010],3,tint(col,.84+.13*r()),a);
      if(alder&&i%2===0){
        const root=spot(.57,radius*.10),fork=floor(z+along*len*.80+away*len*.23,x+away*len*.80-along*len*.23);
        stem(m,[root,fork],[radius*.187,.008],3,tint(col,.84),a+.7);
      }
    }
  }
  const CROWNS={
    1:{take:.25,reach:.42,rise:.67,climb:.61,span:.175,limbs:8},
    2:{take:.32,reach:.29,rise:.81,climb:.48,span:.173,limbs:8},
    4:{take:.21,reach:.45,rise:.40,climb:.64,span:.201,limbs:9},
    5:{take:.20,reach:.41,rise:.67,climb:.58,span:.229,limbs:8},
    10:{take:.40,reach:.34,rise:.69,climb:.51,span:.196,limbs:7}
  };
  function broad(m,p,h,r,c,id,lod,crowns,z,x){
    const c0=CROWNS[id],rotation=r()*TAU,dx=Math.cos(rotation),dz=Math.sin(rotation);
    const white=id===2||id===10,alder=id===5,d=h*(white?.0175:alder?.029:.036)*(.73+.59*r()),
      reach=h*c0.reach, sway=h*(alder?.11:.075)*(.42+.68*r()),swayB=h*.069*(r()-.37),seed=keyOf(r);
    const axis=t=>plus(p,dx*sway*Math.sin(t*2.19)+dz*swayB*t*t,h*t,dz*sway*Math.sin(t*2.19)-dx*swayB*t*t);
    const times=lod===2?[0,.61,1]:[0,.15,.37,.61,.80,1],knot=times.map(axis);
    stem(m,knot,lod===2?[d*1.15,d*.36,0]:[d*1.29,d*.79,d*.62,d*.41,d*.23,.018],
      lod===2?3:lod?5:8,c.bark,rotation,lod!==2&&white,1,z,x);
    if(!lod&&crowns)(crowns.wood??=[]).push([knot[0],knot[2],d*1.13,d*.64]);
    const fork=alder||id===4&&seed%5===1;
    const form=stream(seed^0x39e12abf),off=(form()-.5)*1.59, age=.46+form()*.22, fb=onTrunk(knot,times,alder?.085:.28);
    // Coppiced alder has two stems emerging together at wet feet rather than
    // substituting a generic birch crown. Uneven maple forks carry wider arms.
    const tip=plus(axis(age),Math.cos(rotation+1.97+off)*reach*.78,h*.029,Math.sin(rotation+1.97+off)*reach*.78),
      bend=plus(mid(axis(alder?.085:.28),tip,.48),-.12*reach*dz,.041*h,.12*reach*dx);
    if(fork)stem(m,[fb,bend,tip],[d*.63,d*.46,lod===2?0:.018],lod===2?3:lod?4:5,tint(c.bark,.89),rotation+.4,white);
    for(let k=0;k<c0.limbs;k++){
      const f=k/(c0.limbs-1),local=stream(seed^Math.imul(k+257,0x522fd411));
      const ang=rotation+k*2.39+(local()-.5)*1.14,xx=Math.cos(ang),zz=Math.sin(ang),X=-zz,Z=xx;
      const take=c0.take+c0.climb*f+(local()-.5)*.078,sideBranch=fork&&k%3===0&&k<c0.limbs*.71;
      // The endpoint is shared at both resolutions. Only the base of
      // the twig is fitted against the actual polygonal stem below it.
      const base=sideBranch?mid(bend,tip,.02+.74*f):axis(take),
        len=reach*(.61+.56*local())*(1-.64*f)*(sideBranch?.79:1),rise=c0.rise+local()*.23;
      const crook=(.073+.064*Math.sin(ang*3.1))*len;
      const elbow=plus(base,xx*len*.46+X*crook,len*(rise*.58-(alder?.037:.125)),zz*len*.46+Z*crook);
      const end=plus(base,xx*len,len*rise,zz*len);
      const joint=sideBranch?base:onTrunk(knot,times,take);
      const w=h*c0.span*(.87+.42*local())*(1-.43*f)*(id===4&&k%3===0?1.12:1),
        hh=w*(white?.73:.58),col=tint(c.leaf,.8+.36*local()),fan=mid(elbow,end,.80);
      if(id===4){
        // Maple crowns reach different stages of colour in each stand.
        const late=.5+.5*Math.sin(seed*.00013+f*2.7);
        col[0]*=.83+.24*late;col[1]*=.68+.69*late;col[2]*=.84+.26*late;
      }
      if(lod===2){
        if(k%2===1&&k!==c0.limbs-1)continue;
        uDistantTwig(m,joint,end,ang,d*.187,tint(c.bark,.90));
        uAttachedSpray(m,end,ang,w*1.06,hh,w*.41,1,col,hh*.22,0,true);
        if(!fork||k!==0)uAttachedSpray(m,end,ang+1.51,w*.90,hh*.88,-w*.34,1,tint(col,.92),-.15*hh,0,true);
        continue;
      }
      // More stations down the limb use the faces formerly spent on
      // its hidden fork. Keep the two woody knots at the spray anchors.
      const twig=tint(c.bark,.88),startWidth=d*(.158+.17*(1-f));
      if(lod)stem(m,[joint,elbow,end],[startWidth,d*.084,.008],3,twig,ang,false);
      else stem(m,[joint,elbow,fan,end],[startWidth,d*.119,d*.061,.008],3,twig,ang,false);
      uAttachedSpray(m,fan,ang,w*1.06,hh,w*.41,1,col,hh*.22,.20);
      uAttachedSpray(m,end,ang+1.51,w*.90,hh*.88,-w*.34,1,tint(col,.92),-.15*hh,0,true);
      if(!lod||k%2===0){
        const off=(local()<.48?-1:1)*.49*len,split=mid(joint,elbow,.90),leaf=plus(end,X*off,len*(white?.23:.09),Z*off);
        if(!lod)stem(m,[split,plus(mid(split,leaf,.67),X*.34*crook,.11*len,Z*.34*crook),leaf],[d*.085,d*.044,.008],3,tint(c.bark,1.03),ang+.8);
        else uTreeTwig(m,split,leaf,ang,d*.097,c.bark);
        uAttachedSpray(m,leaf,ang+.91,w*.88,hh*.94,w*.54,1,tint(col,.92+.23*local()),-hh*.22,.19,!!lod);
        if(!lod)uAttachedSpray(m,leaf,ang+2.56,w*.74,hh*.76,-w*.49,1,tint(col,.90),.14*hh);
      }
      if(!lod&&crowns&&k%2===0)crowns.push([...fan,ang,w,hh,w*.63]);
    }
    if(!lod&&z!==undefined){
      // A low spreading buttress locates the trunk on the real terrain.
      const root=onTrunk(knot,times,.035);
      for(let j=0;j<5;j++){
        const a=rotation+j*2.39996,reach=d*(2.08+.87*Math.cos(1.33*j+rotation));
        const X=p[0]+Math.cos(a)*reach,Z=p[2]+Math.sin(a)*reach;
        const toe=bank.world(X,Z,z,x,-.15);
        const heel=mid(root,toe,.64);
        heel[1]=bank.world(heel[0],heel[2],z,x,.039)[1];
        stem(m,[root,heel,toe],[d*.49,d*.24,d*.09],4,tint(c.bark,.79),a);
      }
    }
    const heart=onTrunk(knot,times,.90),w=h*c0.span*1.04;
    uAttachedSpray(m,heart,rotation+.51,w,w*.69,w*.64,1,c.leaf,w*.14,.16,lod===2);
    uAttachedSpray(m,heart,rotation+2.87,w*.81,w*.75,-w*.37,1,tint(c.leaf,1.11),-w*.10,.15,lod===2);
  }
  function bamboo(m,p,h,r,c,lod,crowns=null,z,x){
    const ang=r()*TAU,d=Math.cos(ang),g=Math.sin(ang),sway=h*(.078+.135*r()),
      baseRadius=h*(.0091+.0052*r()),n=lod===2?3:lod?3:5;
    const axis=t=>plus(p,d*sway*t*t*t,h*t,g*sway*t*t*t);
    const age=r(),col=age<.26?[.341,.373,.163]:age<.79?[.296,.391,.173]:[.185,.280,.132];
    if(lod===2&&m.impostors){
      const base=axis(0),bend=axis(.62),tip=axis(1);
      uFarStem(m,[base,bend,tip],[baseRadius,baseRadius*.81,baseRadius*.19],ang,col,3);
      for(let j=0;j<4;j++){
        const anchor=mid(bend,tip,j*.319),a=ang+2.39*j;
        uAttachedSpray(m,anchor,a,h*.118,h*.092,h*.042,2,c.leaf,h*.041,0,true);
      }
      return;
    }
    const joints=Math.max(7,Math.min(11,Math.round(h*.76))),times=lod===2?[0,.62,1]:[0,.31,.62,1],nodes=lod?times.map(axis):[];
    if(lod){
      // 21 distant canes each keep the bend, three branches and both top
      // fans. Nine stem faces and five three-face shoots fit in 504 faces.
      stem(m,nodes,(lod===2?[.97,.82,0]:[.97,.91,.82,.37]).map(v=>v*baseRadius),n,col,ang,false,3,z,x);
    }else{
      const rs=[];
      for(let j=0;j<=joints;j++){
        const t=j/joints,radius=baseRadius*(1-.66*t);
        if(j>0&&j<joints){nodes.push(axis(t-.0025));rs.push(radius*1.30);}
        nodes.push(axis(t));rs.push(radius);
      }
      stem(m,nodes,rs,n,col,ang,false,3.26,z,x);
      if(crowns)(crowns.wood??=[]).push([axis(0),axis(.47),baseRadius,baseRadius*.71]);
    }
    const count=7,kick=.14+.25*r(),branchKey=keyOf(r);
    const top=nodes[nodes.length-1];
    const indices=lod===2?[1,3,6]:lod===1?[0,1,3,5,6]:[0,1,2,3,4,5,6];
    for(const i of indices){
      const r=stream(branchKey^Math.imul(i+31,0x732ea37d)),t0=.28+.64*i/count+(r()-.5)*.071;
      const t=i===count-1?1:Math.round(t0*joints)/joints,az=ang+2.42*i+(r()-.5)*.81,D=Math.cos(az),G=Math.sin(az);
      const start=lod?onTrunk(nodes,times,t):axis(t),reach=Math.min(h,11.8)*(.157+.113*r())*(1-.51*i/count);
      const end=plus(start,D*reach*.62,reach*kick,G*reach*.62);
      const elbow=plus(mid(start,end,.56),-G*.073*reach,.147*reach,D*.073*reach);
      const shade=tint(c.leaf,.87+.32*r());
      // The node, twig and spray share endpoints even on the coarsest cane.
      // The finishing fans at the apex bend with the leading shoot.
      if(!lod)stem(m,[start,elbow,end],[baseRadius*.36,baseRadius*.22,.004],3,tint(col,.83),az,false,3);
      else (lod===2?uDistantTwig:uTreeTwig)(m,start,end,az,baseRadius*.51,col,3);
      uAttachedSpray(m,end,az+.11,reach*.79,reach*.44,reach*.39,2,shade,-reach*.065,.15,lod===2);
      if(lod!==2&&(!m.garden||!lod||i%2===0))uAttachedSpray(m,elbow,az+1.27,reach*.75,reach*.36,-reach*.36,2,tint(shade,.91),-reach*.06,.15,!!lod);
      if(!lod)uAttachedSpray(m,end,az-.97,reach*.51,reach*.31,-reach*.31,2,tint(shade,1.11),-reach*.09);
      if(crowns&&lod!==2&&i%3===0)crowns.push([...plus(end,D*reach*.34,0,G*reach*.34),az,reach*.69,reach*.28,reach*.64]);
    }
    // Each crown ends in a loose arch of leaves. Fold the outer fans
    // below their attachment to interrupt the flat caps of distant stands.
    const tip=h*(.107+.043*Math.sin(ang));
    for(let i=0;i<(lod===2?2:4);i++){
      const a=ang+i*2.39996,fade=.63+.31*Math.cos(a*1.61);
      const q=plus(top,Math.cos(a)*tip*.63,tip*(.13+.29*fade),Math.sin(a)*tip*.63);
      (lod===2?uDistantTwig:uTreeTwig)(m,top,q,a,baseRadius*.29,col,3);
      uAttachedSpray(m,q,a,.96*tip,.69*tip,(i%2?.58:-.58)*tip,2,
        tint(c.leaf,.92+.21*fade),-tip*(.23+.25*fade),.24,lod!==0);
    }
  }
  function uBioBambooEdge(m,z,x,h,r,c,crowns){
    const p=floor(z,x),spin=r()*TAU,hue=[.96,1.08,.70];
    const top=plus(p,Math.cos(spin)*h*.15,h*1.04,Math.sin(spin)*h*.15);
    stem(m,[p,top],[.022*h,.008*h],4,c.bark,spin,false,3,z,x);
    for(let i=0;i<5;i++){
      const a=spin+2.42*i,dx=Math.cos(a),dz=Math.sin(a);
      const node=mid(p,top,.36+i*.16),hand=plus(node,dx*h*.21,h*.14,dz*h*.21);
      uTreeTwig(m,node,hand,a,.014*h,c.bark,3);
      const w=h*(.55+.25*r()),v=h*(.17+.13*r());
      uAttachedSpray(m,hand,a,w*.63,v,w*.36,2,tint(hue,.91+.15*r()),-v*.31);
      uAttachedSpray(m,hand,a+1.49,w*.57,v*.81,-w*.44,2,hue,-v*.38);
      if(crowns&&i%2===0)crowns.push([...hand,a,w,v,w*.67]);
    }
  }
  function uBioCaneShoot(m,z,x,h,r,c){
    const p=floor(z,x),a=r()*TAU;
    const color=tint([.341,.432,.191],.87+.28*r());
    for(let i=0;i<3;i++){
      const h1=h*(.61+.45*r()),az=a+i*2.39,b=Math.cos(az),g=Math.sin(az);
      const base=plus(p,b*.05,0,g*.05),pt=plus(base,b*h1*.28,h1,g*h1*.28);
      const at=mid(base,pt,.56),n=b*-.056,s=g*-.056;
      stem(m,[base,at,pt],[.048*h1,.027*h1,.002],3,color,a,false,3,z,x);
      for(let j=0;j<2;j++){
        const knot=mid(at,pt,.25+j*.52),q=plus(knot,g*h1*(j?-.37:.37),h1*.06,b*h1*(j?.37:-.37));
        const M=mid(knot,q,.37),leaf=[.305+.067*r(),.429+.057*r(),.175];
        m.tri(knot,plus(M,n*h1,h1*.025,s*h1),q,3,leaf);
        m.tri(knot,q,plus(M,-n*h1,-h1*.02,-s*h1),3,tint(leaf,.77));
      }
      uAttachedSpray(m,pt,az,h1*.24,h1*.19,h1*.18,2,[1.11,1.18,.72],-h1*.07);
    }
  }
  function fungus(m,p,h,r,lod,z,x){
    // Matte Pleurotus / grey parasol structures: basal stalk fibers, curled
    // lamellae, rolled rim, speckled upper flesh. No flat plastic turquoise crown.
    const a=r()*TAU,b=h*(.11+.13*r()),dx=Math.cos(a),dz=Math.sin(a);
    const top=plus(p,dx*b,h,dz*b),from=plus(p,0,-.08,0),radius=h*(.48+.38*r());
    const body=[.555,.525,.472],topColor=[.59+.08*r(),.587+.064*r(),.545+.061*r()];
    if(lod!==2){
      stem(m,[from,plus(p,dx*b*.46,h*.36,dz*b*.46),top],[h*.093,h*.079,h*.057],lod?4:7,body,a,false,1,z,x);
    }else stem(m,[from,top],[h*.093,h*.052],3,body,a,false,1,z,x);
    const SEGS=lod===2?8:lod?11:17,edge=[],mids=[],inside=[],up=[],hump=h*(.095+.075*r());
    for(let i=0;i<SEGS;i++){
      const az=a+i*TAU/SEGS,cx=Math.cos(az),cz=Math.sin(az),shape=1+.088*Math.sin(3*az+a)+.074*Math.cos(5*az-a);
      const w=radius*shape,y=.041*h*Math.sin(az*3+a)+.091*h*Math.cos(az+.6*a);
      edge.push(plus(top,cx*w,y,cz*w));
      mids.push(plus(top,cx*w*.59,y*.55+hump*.85,cz*w*.59));
      up.push(plus(top,cx*w,y+h*.041,cz*w));
      inside.push(plus(top,cx*w*.72,y-h*.031,cz*w*.72));
    }
    const peak=plus(top,dx*radius*.075,hump,dz*radius*.105);
    const underside=plus(top,0,-h*.048,0),tissue=[.64,.602,.551],dark=[.289,.269,.229];
    for(let i=0;i<SEGS;i++){
      const j=(i+1)%SEGS,A=tint(topColor,.88+.14*r()),B=tint(topColor,.87+.13*r());
      m.tri(peak,mids[i],mids[j],7.36,tint(topColor,1.13),A,B);
      m.tri(mids[i],up[i],up[j],7.36,A,tint(A,.75),tint(B,.83))
        .tri(mids[i],up[j],mids[j],7.36,A,tint(B,.83),B);
      if(lod!==2){
        m.quad(up[i],edge[i],edge[j],up[j],7.54,tint(tissue,.87));
        m.tri(underside,edge[j],edge[i],7.36,dark,tissue,tint(tissue,.85));
        if(!lod)for(const d of [.17,.52,.86]){
          const a1=mid(edge[i],edge[j],d),a2=mid(inside[i],inside[j],d);
          m.tri(underside,plus(a1,0,-h*.027,0),plus(a2,0,-h*.013,0),0,dark,tissue,tint(tissue,.88));
        }
      }
    }
  }
  function caneCluster(m,z,x,h,r,c,lod,crowns=null){
    const n=lod===2?3:lod?4:6,spin=r()*TAU,spread=.86+.83*r();
    for(let i=0;i<n;i++){
      const angle=spin+i*2.42,w=Math.sqrt(i+.14)*spread*(.43+.58*r()),Z=z+Math.sin(angle)*w*1.30;
      let X=x+Math.cos(angle)*w; X=x<0?Math.min(-6.86,X):Math.max(uTrailCreek(Z)[1]+.30,X);
      const tall=h*(.51+.55*r()),form=stream(Math.floor(r()*4294967296));
      const tier=lod===0?(i===0?0:i<4?1:2):lod===1?(i<2?1:2):2;
      // The last culm is almost enclosed by its neighbours. Keep the
      // outer silhouette and consume the same placement sequence.
      if(m.garden&&lod!==2&&i===n-1)continue;
      bamboo(m,floor(Z,X),tall,form,c,tier,crowns,Z,X);
    }
  }
  function ferns(m,p,size,r,col,hero){
    const a=r()*TAU;
    // Whole-atlas folded rosettes sit around physically curved hero fronds, whose
    // individual pinnae stay readable where the player passes at ground level.
    for(let j=0;j<4;j++){
      const a2=a+j*1.61+(r()-.5)*.33;
      uAttachedSpray(m,p,a2,size*(.71+.28*r()),size*.66,size*(.35+.24*r()),3,tint(col,.86+.22*r()),size*.18);
    }
    if(!hero)return;
    for(let j=0;j<5;j++){
      const a2=a+j*2.38+(r()-.5)*.43,xx=Math.cos(a2),zz=Math.sin(a2),dx=-zz,dz=xx;
      const reach=size*(.81+.38*r()),arch=size*(.56+.31*r());
      const at=t=>plus(p,xx*reach*t,arch*(2.14*t-1.17*t*t),zz*reach*t);
      const n=9;
      for(let k=1;k<=n;k++){
        const t=k/n,u=at((k-1)/n),v=at(t);
        const w=size*(.012*(1-t)+.003);
        m.quad(plus(u,dx*w,0,dz*w),plus(v,dx*w*.7,0,dz*w*.7),plus(v,-dx*w*.7,0,-dz*w*.7),
          plus(u,-dx*w,0,-dz*w),3,[.238,.331,.164]);
        for(const s of [-1,1]){
          const wide=reach*(.053+.26*Math.sin(Math.PI*t*.88))*(1-t*.86)*(.8+.34*r());
          const tip=plus(u,xx*wide*.65+s*dx*wide,wide*.095,zz*wide*.65+s*dz*wide);
          const bulge=mid(u,tip,.45),a=plus(bulge,-xx*wide*.21,wide*.04,-zz*wide*.21),b=plus(bulge,xx*wide*.24,-wide*.024,zz*wide*.24);
          m.tri(v,a,tip,3,[.205,.329,.105],[.301,.438,.133],[.241,.351,.119]);
          m.tri(v,tip,b,3,[.174,.267,.100],[.226,.347,.104],[.173,.312,.093]);
        }
      }
    }
  }
  function understory(m,index,seed,id,c,shadows){
    const r=stream(seed^Math.imul(index+87,0x5634bc21)^Math.imul(id,0x0909d393));
    for(let i=0;i<c.density;i++){
      const z=16*index+.7+r()*14.6,[inner,outer]=uTrailCreek(z),left=r()<.53,spread=.52+r()**1.64*8.14;
      const x=left?-6.65-spread:(i%4===0&&inner>7.5?Math.max(6.6,inner-.3-spread*.41):outer+.36+spread*.55);
      const p=floor(z,x),sz=(id===1?.68:.39)+r()*(id===1?1.03:.78);
      if(id===1)ferns(m,p,sz,r,c.small,i%4===0);
      else if(id===8){
        if(i%3===0){
          uBioCaneShoot(m,z,x,sz*(1.17+.59*r()),r,c);
          const z2=z+.72+r()*.68;
          uBioCaneShoot(m,z2,left?Math.min(-6.88,x+.37):Math.max(uTrailCreek(z2)[1]+.30,x-.27),sz*.69,r,c);
        } else uAttachedSpray(m,p,r()*TAU,sz*.58,sz*.39,sz*.33,2,c.small,sz*.18);
      }else if(id===10){
        const large=i===0||i===4||i===8,h=sz*(large?1.39:.56);
        fungus(m,p,h,r,large?0:1,z,x);
        for(let j=0;j<(large?2:1);j++){
          const a=r()*TAU,w=.26+r()*.62,Z=z+Math.sin(a)*w,X=x+Math.cos(a)*w;
          fungus(m,floor(Z,X),h*(.38+.34*r()),r,2,Z,X);
        }
        if(i%3===0)ferns(m,p,sz*.84,r,c.small,false);
      }
      else if(id===7&&i%3===0)conifer(m,p,1.1+r()*1.93,r,c,id,1,null,z,x);
      else if(id===5){
        for(let j=0;j<4;j++){
          const a=r()*TAU,arm=sz*(.14+r()*.54),h=sz*(.46+.9*r());
          const root=bank.world(p[0]+Math.sin(a)*arm,p[2]+Math.cos(a)*arm,z,x,-.06);
          uAttachedSpray(m,root,a,sz*.17,h*.70,sz*.25,1,tint(c.small,.80+.29*r()),sz*.17);
        }
      }else if(id===7){
        const a=r()*TAU; uAttachedSpray(m,p,a,sz*.41,sz*.52,sz*.27,3,[.81,.99,.85]);
      }else if(i%3===0)ferns(m,p,sz*.78,r,c.small,false);
      else uAttachedSpray(m,p,r()*TAU,sz*.59,sz*.51,sz*.24,1,c.small,sz*.054);
    }
  }
  const xSpread=(id,side,i)=>id===5&&side>0?-1.35:id===7&&i<3?2.14:id===2&&i===2?-2.4:0;
  function localTree(t,id) {
    const f=activeRoute.biome?biomeField(activeRoute,t.z):null;
    if(!f||f[0]===f[1])return id;
    const r=stream(t.key^0x270853ef),like=r()<f[2]?f[1]:f[0];
    // Landform and the bamboo grove recipe are independent. Blend compatible
    // individual woody profiles here, preserving anchors at all detail levels.
    return like!==8&&cfg[like]&&id!==8?like:id;
  }
  function anchors(index,seed,id,c){
    const r=stream(seed^Math.imul(index+109,0x515e3b1b)^Math.imul(id,0x3e97c963));
    const a=[],base=index*16;
    if(id===8){
      // A mature clonal grove fills uneven patches, not evenly spaced tree lanes.
      // Empty side alternates on different seeded sections while the path stays open.
      const west=-8.40-r()*2, east=13.0+r()*5,zc=base+2.3+r()*8.9,rich=r()<.61;
      const spots=[[-1,west,0],[1,east,rich?3:-2],[-1,west-2.7,rich?4.7:-3.7],[1,east+6,3.8],
        [-1,west-9,-3.3],[1,east+13,5.1],[-1,west-19,4.7]];
      for(let i=0;i<spots.length;i++){
        const [side,lateral,delta]=spots[i],z=clamp(zc+delta+(r()-.5)*3.1,base+.90,base+15.10);
        let x=lateral+(r()-.5)*(i>3?6:1.55);
        if(side>0)x=Math.max(uTrailCreek(z)[1]+1.06,x);
        const size=(c.h[0]+(c.h[1]-c.h[0])*r())*(i===0||i===1?1.13:i===2?.76:1);
        a.push({z,x,size,key:Math.floor(r()*4294967296)});
      }
      return a;
    }
    const group=Math.floor(index/3),grove=stream(seed^Math.imul(group+315,0x106d182f)^Math.imul(id,19735213));
    const stand=grove()<.52?-1:1,open=grove(),warmage=grove();
    const lanes=id===1?[9.6,14.4,16,24,29,39,44,53,51]:id===7?[9.7,13.7,16.9,22,32,40,47,51]:
      id===5?[8.5,12,16,21,31,37,48]:id===10?[9.7,14,18,24,32,42,49]:[9.4,13.5,17.8,24,33,38,47,52];
    const center=base+3.8+r()*8.39;
    const cascade=id===1&&index>=0&&typeof ULandforms!=='undefined'?ULandforms.springFoot(index,seed):null;
    for(let i=0;i<lanes.length;i++){
      const side=i<3?(i%2===0?stand:-stand):(i+index)%2===0?-1:1;
      const clumped=id===5||id===2||id===4||id===10, close=i<3&&clumped;
      const z=close?clamp(center+(r()-.49)*(id===5?5.4:7.8)+(i-1)*1.3,base+.52,base+15.48):base+1.1+r()*13.8;
      const [lo,hi]=uTrailCreek(z),off=(r()-.45)*(i<3?2.45:8.3),lane=lanes[i]+off;
      const gap=(open-.42)*2.5+xSpread(id,side,i);
      let x=side<0?-Math.max(7.23,lane+gap):Math.max(hi+.70,lane+gap);
      // Move the tree behind the spring ledge. Using this common anchor
      // list keeps overhanging branches clear of the water at every LOD.
      if(cascade&&side===cascade.side&&Math.abs(z-cascade.z)<7.69&&Math.abs(x)<17.1)
        x=side*(17.1+.36*Math.abs(x));
      if(id===5 && i===0 && side>0 && r()<.46 && lo>8.5)x=lo-.73;
      if(id===7&&i===0&&r()<.36)x+=side*(2.5+r()*1.7);
      const age=i===0?1.08+warmage*.12:i===2&&clumped?.65+.10*r():i>4?.76+.26*r():.83+.24*r();
      const size=(c.h[0]+(c.h[1]-c.h[0])*r())*age;
      a.push({z,x,size,key:keyOf(r)});
    }
    return a;
  }
  function tree(m,p,h,r,c,id,lod,crowns,z,x){
    const con=id===7||id===1&&r()<.71;
    if(lod===2&&m.impostors){uFarCrown(m,p,h,r,c,con);return}
    if(!lod&&(id===1||id===4||id===5))buttresses(m,p,z,x,h*(con?.034:.024),
      stream(Math.floor((p[0]+142)*1e5)+Math.floor((p[2]+173)*787)),c.bark,id);
    if(con)conifer(m,p,h,r,c,id,lod,crowns,z,x);else broad(m,p,h,r,c,id,lod,crowns,z,x);
  }
  function detail(m,index,seed,id,groundShade,crowns){
    const c=cfg[id];if(!c)return false;
    for(const [i,t] of anchors(index,seed,id,c).entries()){
      const r=stream(t.key),p=floor(t.z,t.x);
      if(id===8){
        caneCluster(m,t.z,t.x,t.size,r,c,i<2?0:1,i<3?crowns:null);
        if(i<5)uBioBambooEdge(m,t.z,t.x,1.8+r()*2.2,r,c,i<3?crowns:null);
        if(i<2){
          const qz=t.z+.73+r()*1.24,[left,right]=uTrailCreek(qz);
          const qx=i===0?-7.62-.42*r():(left>8.38?Math.min(left-.29,7.77+.69*r()):right+.29);
          uBioBambooEdge(m,qz,qx,1.52+r()*.65,r,c,crowns);
        }
      }
      else if(id===10){const kind=localTree(t,id);tree(m,p,t.size,r,cfg[kind],kind,i===0?0:1,crowns,t.z,t.x);
        if(i<5){
          const z=t.z+1.7,x=t.x+(t.x<0?-1.35:1.35);
          fungus(m,floor(z,x),1.6+r()*1.27,r,i<2?0:1,z,x);
        }
      }
      else {const kind=localTree(t,id);tree(m,p,t.size,r,cfg[kind],kind,i<(id===7?2:3)?0:1,crowns,t.z,t.x);}
    }
    // Young growth between the tall trees hides distant bare hillsides.
    // Stable anchors allow clustered ground cover to thin with distance.
    const r=stream(seed^Math.imul(index+417,0x7183ae1));
    for(let j=0;j<(m.small?4:11);j++){
      const z=16*index+r()*16,side=r()<.5?-1:1;
      const x=side<0?-11-27*r():uTrailCreek(z)[1]+2.1+19*r();
      const vigor=uValeNoise(z*.09,x*.075,seed^4617);
      if(vigor<.27||id===7&&vigor<.53)continue;
      const p=bank(z,x,-.067),w=.86+vigor*2.31,a=r()*TAU;
      const high=id===1||id===8||id===10;
      const col=tint(c.small,.77+.38*r()),tile=id===1||id===10?3:id===8?2:id===7?0:1;
      for(let k=0;k<4;k++){
        const yaw=a+k*2.39996,h=w*(.49+.41*r())*(high?1:.73);
        uAttachedSpray(m,p,yaw,w*.59,h,w*(.43+.19*r()),tile,col,h*.14,.12,k%2===0);
      }
    }
    understory(m,index,seed,id,c,groundShade);
    return true;
  }
  function distant(m,index,seed,id){
    const c=cfg[id];if(!c)return false;
    for(const t of anchors(index,seed,id,c)){
      const r=stream(t.key);
      if(id===8)caneCluster(m,t.z,t.x,t.size,r,c,2);
      else {const kind=localTree(t,id);tree(m,floor(t.z,t.x),t.size,r,cfg[kind],kind,2,null,t.z,t.x);}
    }
    return true;
  }
  function valley(m,section,seed,id){
    const c=cfg[id];if(!c)return false;if(m.forestStart===undefined)m.forestStart=m.triangles*3;
    const r=stream(seed^Math.imul(section+93,0x78504fbf)^Math.imul(id,0x4ea2be47));
    // Distinct colonies rather than evenly spaced cutouts. Distant crowns
    // retain connected boles, with less detail than the middle tier.
    const count=id===8?11:21, rows=[];
    for(const side of [-1,1])for(let n=0;n<3;n++)rows.push({
      side,z:section*VALLEY_SECTION+8+n*14+4*r(),x:side*(69+n*25+r()*31),run:2.1+r()*4});
    for(let k=0;k<count;k++){
      const group=rows[k%rows.length],side=group.side,z=group.z+(r()-.5)*group.run*3.1,
        x=group.x+side*(r()-.41)*(k>15?32:19),withy=group.run*.21;
      const p=bank(z,x,-.80),h=(6.1+r()*10.4)*(1.07-withy*.15);
      const col=tint(c.leaf,.73+r()*.25),angle=r()*TAU,span=h*(.046+r()*.058);
      if(id===8){
        bamboo(m,p,h,r,c,2,null,z,x);
        continue;
      }
      const canopy=plus(p,Math.cos(angle)*span,h,Math.sin(angle)*span);
      // This trunk is straight. All leaf anchors lie on the same axis.
      const slim=id===7&&k%3===0;
      stem(m,[p,canopy],[h*(slim?.019:.027),0],3,tint(c.bark,slim?.72:.70),angle,false,1,z,x);
      const narrow=id===7||id===1&&k%3,layers=narrow?4:3;
      for(let j=0;j<layers;j++){
        const t=j/(layers-1),az=angle+j*2.40,w=h*(narrow?.31-.21*t:id===4?.36-.09*t:.29-.104*t),y=h*((id===5?.26:.37)+.50*t);
        const q=mid(p,canopy,y/h);
        uAttachedSpray(m,q,az,w,h*(.161+narrow*.032),w*.48,narrow?0:1,col,h*.045,.15,true);
        uAttachedSpray(m,q,az+2.58,w*.90,h*.165,-w*.34,narrow?0:1,tint(col,.90),0,.15,true);
      }
    }
    return true;
  }
  return [detail,distant,valley];
})();
