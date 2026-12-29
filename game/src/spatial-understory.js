/* Local assemblies follow the streamed surface, including bends, slopes and
 * the reverse view. They use independent seeds and never generate contacts. */
const UUnderstory=(()=>{
  const {C,S,tau,offset,mix,tint,polar,Form}=UBForm;
  const bank=uNaturalBank(true);

  function bracket(g,p,yaw,w,shade){
    // A fan attached to the wood by its narrow end. The pale growing rim
    // curls underneath, with a much darker, older cap above it.
    const tip=[.94,.76,.44],band=[.74,.35,.08],top=[.43,.13,.04],m=g.m;
    const c=offset(p,0,.14*w),base=offset(p,0,-.17*w);
    let a,b,d;
    for(let i=0;i<9;i++){
      const u=i/8-.5,az=yaw+2.67*u,r=w*(1-.98*u*u+.058*S(22*u+shade));
      const lip=polar(p,az,r,(S(u*9+shade)*.069-.08)*w);
      const q=offset(lip,0,-.063*w),mid=mix(c,lip,.79);
      mid[1]+=.048*w;
      if(a){
        m.tri(c,a,mid,0,top,band,band).tri(a,b,lip,0,band,tip,tip).tri(a,lip,mid,0,band,tip,band);
        m.quad(b,d,q,lip,0,tip).tri(d,base,q,0,tip,band,tip);
      }
      a=mid;b=lip;d=q;
    }
  }

  // Pinnate fronds bow under their own weight, sending pairs of tapering
  // leaflets off the rachis. The first pair starts well above the root.
  function frond(g,p,angle,reach,height,curve,palette,detail){
    const m=g.m,n=detail?13:7,turn=S(angle),out=C(angle);
    const stem=t=>{
      const d=reach*t*(.75+.25*t),bend=curve*S(3*t);
      return offset(p,out*d-turn*bend,height*(2.45*t-1.80*t*t),turn*d+out*bend);
    };
    const light=tint(palette,1.66),dark=tint(palette,.46);
    let last=p;
    for(let i=1;i<=n;i++){
      const t=i/n,h=stem(t),w=.012*height*(1.12-.69*t);
      const l=offset(h,-w*turn,.004,w*out),r=offset(h,w*turn,.004,-w*out);
      m.tri(last,l,r,3,palette,palette,light);
      if(i>1){
        const span=reach*(.104+.122*S(Math.PI*t))*(1-.66*t**4),origin=stem(t-.034);
        for(const s of [-1,1]){
          const a=angle+s*(1.39-.79*t+.061*S(i)),dx=C(a)*span,dz=S(a)*span;
          const middle=offset(origin,.52*dx,.057*height,.52*dz);
          const tip=offset(origin,dx,height*(.028+.093*t),dz),e=.055*reach*(1-t*.54);
          const back=offset(middle,-out*e,-.018*height,-turn*e);
          const ahead=offset(middle,out*e,.009*height,turn*e);
          const end=tint(light,.74+.33*t+.09*s);
          m.tri(origin,ahead,tip,3,dark,palette,end).tri(origin,tip,back,3,dark,end,light);
        }
      }
      last=h;
    }
  }
  function fern(g,p,yaw,s,detail){
    const r=g.r;
    for(let j=0;j<(detail?7:4);j++){
      const a=yaw+(j%2?1:-1)*.84*j*(.53+r()*.33),v=.83+.27*r();
      frond(g,p,a,s*(1.34-j*.116)*v,s*(.42+.18*j)*v,s*(r()-.5)*.24,
        tint([.36,.57,.084],.66+.46*r()),detail&&j<4);
    }
  }
  // Rounded colonies hug the inside of the shell. Their roots are evaluated
  // on the same curved log as the bark, including its unusually deep flutes.
  function epiphyte(g,at,a,f,size,side,seed){
    const m=g.m,n=m.small?8:13;
    const point=(t,span,depth)=>{
      const ang=a+.072*size*S(t)*span,u=f+.104*size*C(t)*span;
      const p=at(ang,u,false),h=depth*size;
      return offset(p,-C(ang)*h,-S(ang)*h,0);
    };
    const leaf=[.35,.49,.077],edge=[.134,.236,.043],core=[.49,.62,.111];
    const center=point(0,0,.36);
    let rim,inner;
    for(let i=0;i<=n;i++){
      const t=tau*i/n,scallop=.96+.14*C(3*t+seed)+.08*S(5*t);
      const q=point(t,scallop,-.073),v=point(t,.71*scallop,.225+.066*C(t*4+seed));
      if(i){
        uTrailFaceColors(m,rim,q,v,inner,3.183,edge,edge,leaf,leaf);
        m.tri(center,inner,v,3.183,core,leaf,leaf);
      }
      inner=v;rim=q;
      if(i%2&&i<n){
        const yaw=(side>0?Math.PI:0)+t*.72;
        uAttachedSpray(m,v,yaw,.33*size,.24*size,.089,3,[1.34,1.51,.64],.19,.25,true);
      }
    }
    if(m.small)return;
    // Individual orange-green tendrils curl away from the moist wood.
    for(let j=0;j<4;j++){
      const origin=point(.7*j,.36,.25),s=size*(.42+.41*S(seed*.83+j*1.1)**2);
      let a=origin;
      for(let k=1;k<=5;k++){
        const t=k/5;
        const b=offset(origin,-side*s*(.42*t+.18*S(5*t)),s*(.22*S(3*t)-t*1.14),
          .36*s*C(seed+j)*t);
        const w=.026*size;
        m.quad(offset(a,-w,0,-w),a,b,offset(b,-w,0,-w),3,leaf);
        const h=offset(a,side*w,.08*s,k%2?.13*s:-.14*s);
        const v=offset(h,-side*.19*s,-.11*s,.07*s);
        m.tri(a,b,v,3,edge,leaf,core).tri(a,v,h,3,leaf,core,leaf);
        a=b;
      }
    }
  }
  // Fire-scarred shell of an old fallen sequoia. Both skins and both broken
  // ends are present, including the underside seen from a low camera.
  function hollow(g,z,far){
    const m=g.m,r=g.r,phase=r()*tau;
    const n=far?18:m.small?36:62,rows=far?3:m.small?6:10;
    const arc=i=>-.47+(Math.PI+.94)*i/n;
    const radius=(a,f,outer)=>{
      const w=.13*S(8*a+.41*f)+.087*C(21*a-.89*f)+.11*S(4*a+phase);
      return 7.61+.28*S(4.1*f+phase)+w+(outer?1.63+.23*C(9*a+phase)+.17*S(a*17):0);
    };
    const at=(a,f,outer)=>{
      const x=C(a),y=S(a),w=radius(a,f,outer);
      const jag=.37*S(9*a+phase)+.34*C(16*a)+.10*S(32*a);
      const d=z+7.82*f+(.6+.58*f)*jag+.81*x-.62*y;
      const p=uPoint(d,w*x+.42*y,1.022*y*w+.28*x-.41);
      p.push(a*1.65+.016*C(5*f+a*19),f*1.51+.082*S(3*a));
      const k=outer?1:-1;
      p.push(x*k,y*k,.052*C(a*3+f));return p;
    };
    const skins=[];
    for(const outer of [false,true]){
      const rings=[];
      for(let j=0;j<=rows;j++){
        const f=j/rows,ring=[];
        for(let i=0;i<=n;i++){
          const a=arc(i),p=at(a,f,outer);
          const light=.84+.26*S(a*7+phase)*C(f*.83)+.25*S(17*a+f-.63)+.25*Math.pow(2*f-1,4);
          const hue=outer?[.41,.21,.115]:[.64,.33,.15];
          const col=tint(hue,light);
          ring.push({p,col});
          if(!i||!j)continue;
          const x=rings[j-1][i-1],y=rings[j-1][i],w=ring[i-1];
          if(outer)uTrailFaceColors(m,x.p,y.p,p,w.p,1.32,x.col,y.col,col,w.col);
          else uTrailFaceColors(m,w.p,p,y.p,x.p,1.32,w.col,col,y.col,x.col);
        }
        rings.push(ring);
      }
      skins.push(rings);
    }
    for(const j of [0,rows]){
      for(let i=0;i<n;i++){
        const a=skins[0][j][i].p.slice(0,5),b=skins[0][j][i+1].p.slice(0,5);
        const d=skins[1][j][i].p.slice(0,5),c=skins[1][j][i+1].p.slice(0,5);
        c[4]=d[4]+.62;d[4]=c[4];
        const e=mix(a,d,.74),h=mix(b,c,.74),rot=.52+.19*S(8*arc(i)+phase)+.2*r();
        const pale=tint([.87,.63,.36],rot+.24),rich=tint([.58,.27,.12],rot);
        uTrailFaceColors(m,a,b,h,e,1.32,rich,rich,pale,pale);
        m.quad(e,h,c,d,1,rich);
        if(far)continue;
        if(i>4&&i<n-5&&r()<.74){
          const q=mix(h,e,.6),size=.47+.33*r();
          if(m.garden){
            uAttachedSpray(m,q,phase,size*1.57,size*1.81,.38,16,[.91,1,.76],-.19,.28);
            uAttachedSpray(m,q,phase+1.43,size*1.46,size*1.39,-.24,16,[1.01,.92,.79],.18,.27);
          }else g.pebble(q,size*1.4,size*.89,size,[.31,.41,.057],3.183,phase,.89,7);
          uAttachedSpray(m,q,r()*tau,.68,.39,.2,m.garden?4:3,[1.15,1.32,.71],-.22,.19);
        }
      }
    }
    if(far)return;
    for(const side of [1,-1]){
      const a0=side===1?0:Math.PI;
      for(let j=0;j<7;j++){
        const a=a0+side*(.018+r()*.24),f=.51+r()*.43;
        const p=at(a,f,false);
        const w=1.12+r()*.63,h=.58+r()*.73;
        if(m.garden)for(let k=0;k<3;k++){
          uAttachedSpray(m,p,k*1.16+.42,w,h,.29*side,16,[.88,.94,.71],.29,.34);
        }else g.pebble(p,w,h,.94,[.34,.42,.071],3.183,a,.82,8);
        if(j<2)fern(g,p,side===1?Math.PI-.3:-.19,.92+r()*.84,!m.small);
        else uAttachedSpray(m,p,r()*tau,1.14,.84,.35,3,[1.31,1.61,.71],.29,.21);
      }
      const a=a0+side*(side===1?.41:.59),f=(side===1?.72:.85);
      for(let i=0;i<(side===1?3:4);i++){
        const p=at(a+side*(.053*i+.021*r()),f+.092*S(i*4.1),false);
        bracket(g,p,a0+Math.PI-.59+.42*r(),.36+r()*.49,i);
      }
      for(let i=0;i<8;i++){
        const y=.18+.104*i+.061*r(),tail=.63+.33*r();
        const atRim=t=>at(a0+side*(y+.047*S(5*t+i)),t,false);
        const w=i%2?.13:.22;
        const path=[atRim(.09),atRim(.28),atRim(.59),atRim(tail)];
        g.sweep(path,[.044,w,w*.76,.032],tint([.52,.228,.09],.55+.6*r()),1.32,6,[.52,.26,.12]);
        if(i%3===0){
          epiphyte(g,at,a0+side*(y+.047*S(5*tail+i)),tail,.77+.38*r(),side,phase+i);
        }
      }
      // Arching oldest fronds stand out against the opening. Leave the
      // sightline and the rideable strip between the two shoulders clear.
      const seat=at(a0+side*.259,side>0?.89:.78,false);
      for(let k=0;k<(m.small?3:6);k++){
        const yaw=(side>0?Math.PI:0)+side*(.56-.19*k);
        frond(g,seat,yaw,2.77-.22*k,.79+.31*k,.2*S(phase+k),
          tint([.38,.55,.084],.78+.29*C(k*1.94)),!m.small&&k<4);
      }
    }
    for(let i=0;i<9;i++){
      const a=.27+2.41*r(),f=r(),p=at(a,f,true),t=.63+r()*.67;
      g.pebble(p,t,1.03*t,1.63*t,[.35,.49,.11],3.183,a,.79,7);
      if(i<4)fern(g,p,tau*r(),.92,m.small?false:i===0);
    }
  }

  // Overlapping grass blades with tapered, kinked tips stand up even
  // when the camera is looking along the plane of a neighbouring blade.
  function tuft(g,p,width,h,lo,hi,n=10){
    const r=g.r,m=g.m;
    for(let i=0;i<n;i++){
      const a=i*2.39+.32*r(),w=(.056+r()*.067)*width;
      const b=polar(p,a,r()*width*.32),s=h*(.41+.84*r());
      const bend=width*(.36+.81*r()),u=polar(b,a,bend*.35,s*.65);
      const t=polar(b,a+r()*.44,bend,s*(.63+.56*r()));
      const x=-S(a)*w,z=C(a)*w,mid=mix(lo,hi,.57),tip=tint(hi,.77+r()*.32);
      const l=offset(b,-x,0,-z),right=offset(b,x,0,z);
      const M=offset(u,-x*.58,0,-z*.58),N=offset(u,x*.58,0,z*.58);
      l[3]=right[3]=t[3]=M[3]=N[3]=0;
      l[4]=right[4]=0;M[4]=N[4]=.58;t[4]=1;
      m.tri(l,M,N,3.35,lo,mid,mid).tri(l,N,right,3.35,lo,mid,lo).tri(M,t,N,3.35,mid,tip,mid);
    }
  }
  function flower(g,p,s,tone,cup=false){
    const m=g.m,n=cup?11:6,lo=cup?[.68,.37,.31]:[1,.74,.19],end=offset(p,0,.39*s);
    for(let j=0;j<n;j++){
      const a=j*tau/n,q=polar(p,a,s,(cup?.76+.18*C(j):.28)*s);
      const l=polar(p,a-.34,s*.62,.23*s),r=polar(p,a+.34,s*.62,.23*s);
      m.tri(p,l,q,3,lo,tone,tone).tri(q,r,p,3,tone,tone,lo);
      if(cup)m.tri(polar(p,a,.31*s),end,polar(p,a+tau/n,.31*s),3,lo,[1,.91,.2],lo);
    }
  }
  function meadow(g,z,x,color,size,needle=false){
    const m=g.m,r=g.r,o=bank(z,x,-.044);
    const stalk=[.23,.37,.118],leaf=[.52,.62,.18];
    tuft(g,o,size*.77,size*.69,stalk,leaf,10);
    for(let j=0;j<(m.small?4:8);j++){
      const a=tau*r(),h=size*(.43+.75*r()),s=size*(.075+.054*r());
      const v=bank(z+size*C(a)*.56,x+size*S(a)*.56,-.071);
      const p=polar(v,a,size*.23,h);
      uTreeTwig(m,v,p,a,.025,stalk,3);
      const col=tint(color,.73+.38*r());
      if(needle){
        const q=mix(v,p,.69),n=5;
        for(let l=0;l<n;l++){
          const c=mix(q,p,l/n),mid=polar(c,l*2.4,s*.74,s*.52),d=polar(c,l*2.4+.94,s*.66,s*.89);
          m.tri(c,mid,d,3,col,col,tint(col,1.31));
        }
      }else flower(g,p,s,col);
    }
  }
  function wetland(g,z,marsh){
    const m=g.m,r=g.r;
    for(let i=0;i<5;i++){
      const at=z+.81+i*3+r()*1.97,[a,b]=uTrailCreek(at),w=b-a;
      const x=marsh&&i%2===1?b+.31:a+.14-.49*r();
      const p=bank(at,x,-.19);
      const s=.68+.81*r();
      tuft(g,p,.6*s,(marsh?1.13:1.55)*s,[.164,.211,.075],marsh?[.68,.66,.17]:[.47,.65,.16],12);
      if(marsh){
        for(let j=0;j<4;j++){
          const y=polar(p,j*2.4,.42*r()),end=polar(y,j*2.4,.18+r()*.21,s*(.99+.66*r()));
          uTreeTwig(m,y,end,j,.036,[.45,.49,.12],3);
          g.sweep([mix(y,end,.83),end],[.049,.037],[.22,.11,.056],0,4,[.62,.39,.19]);
        }
        for(let j=0;j<6;j++){
          const t=at+r()*1.84,[lo,hi]=uTrailCreek(t),left=lo+.29;
          const xx=left+(hi-left-.31)*(.29+.29*S(j*1.61)+.31*r());
          const pos=bank(t,xx,.053),yaw=r()*tau,rad=.26+r()*.34;
          const color=tint([.41,.647,.157],.78+r()*.46);
          let old;
          for(let k=0;k<=11;k++){
            const ang=yaw+5.88*k/11,edge=bank(t+S(ang)*rad,xx+C(ang)*rad,.052+.021*C(k*1.61));
            if(k)m.tri(pos,edge,old,3,tint(color,.63),color,tint(color,1.16));
            old=edge;
          }
          if(j%3===0){
            if(m.garden){
              const s=rad*(.59+.14*C(yaw)),bloom=j?[1.21,.93,1.01]:[1.4,1.31,1.13];
              for(let k=0;k<3;k++)uAttachedSpray(m,pos,yaw+1.04*k,s,s*.66,.057,21,bloom,.013,.32,k===2);
            }else flower(g,pos,rad*.58,j===0?[1,.93,.91]:[1,.53,.74],true);
          }
        }
      }else{
        const origin=bank(at,b+.37,-.31);
        for(let j=0;j<7;j++){
          const root=bank(at+r()*2.9,b+.79-2.67*r(),-.31);
          const height=.41+r()**3*1.71;
          g.loft(root,[.17,height,.18],[[-.17,1.52,[.172,.132,.089]],
            [.31,1.19,[.246,.188,.113]],[.78,.40,[.39,.31,.16],.42],[1,.09,[.55,.47,.23],.63]],1,5,1.41*j,.22,.52);
        }
        tuft(g,origin,.65,1.19,[.13,.23,.09],[.41,.7,.11]);
        const wide=Math.min(w*.38,1.89);
        if(i%2===1){
          const knee=offset(origin,-wide*.52,1.87,.39);
          const top=offset(knee,-.34,.66,.19);
          g.sweep([origin,knee,top],[.35,.17,.071],[.27,.145,.081],1,6,[.52,.326,.168]);
          for(let k=0;k<4;k++){
            const foot=bank(at+C(k*1.7)*1.8,b-1.11-r(),-.48);
            const elbow=offset(mix(knee,foot,.64),-.21,.41,.38);
            g.sweep([knee,elbow,foot],[.119,.09,.16],[.34,.198,.114],1,5,[.19,.126,.089]);
          }
          for(let k=0;k<4;k++)uAttachedSpray(m,top,k*2.32,1.19,.86,.27,0,[.61,1.12,.83],.42,.21);
        }
      }
    }
  }
  // Narrow, uneven colonies feather the edge where it meets the bank. Use
  // surveyed feet even on the opposite side of the estuary's second channel.
  const vergeTints={
    1:[.53,.81,.19],2:[.78,.78,.28],4:[.87,.42,.09],5:[.78,.71,.24],
    8:[.49,.72,.16],9:[.76,.66,.23],10:[.32,.68,.59],11:[.48,.68,.18],12:[.58,.65,.31]
  };
  // A damp pocket reaches further onto the worn ground. Dry stretches
  // open up, on different stations on the two banks. Keep the centre clear.
  function vergeGap(z,side){
    const pocket=uTrailHabitat(z,side);
    return .17+1.54*(1-pocket)**2+.21*(1+C(z*.51+1.84*side));
  }
  function verge(g,z,id){
    const r=g.r,m=g.m,high=vergeTints[id];
    if(!high)return;
    const wetlands=id===5||id===11,coast=id===9||id===12;
    const n=m.small?3:coast?5:wetlands?9:6;
    const side=r()<.5?1:-1;
    for(let i=0;i<n;i++){
      const direction=coast&&i%3?-1:i%3===0?-side:side;
      const station=z+1.6+r()*12.8,pocket=.54+.67*r();
      const length=1.69+r()*3.04,phase=tau*r(),back=wetlands&&i%3===0;
      const count=m.small?3:4+Math.floor(4*r());
      const color=tint(high,.87+.23*r()),dim=mix([.067,.096,.041],color,.14);
      for(let j=0;j<count;j++){
        const t=(j+.37*r())/count,f=S(t*Math.PI);
        const u=station+(t-.5)*length,[a,b]=uTrailCreek(u);
        const scatter=vergeGap(u,direction)+pocket*(.81*f*f+.28*C(4*t+phase));
        let x=direction*(uTrailEdge(u,direction)+Math.max(.15,scatter));
        if(back)x=direction>0?b+.32+.85*r():-8.1-1.42*r();
        else if(direction>0&&x>a-.42){
          const foot=uTrailEdge(u,1)+.19;
          x=foot+Math.max(0,a-.46-foot)*(.45+.28*C(phase+2.35*t));
        }
        if(id===11&&direction<0)x=uBackwaterRoot(u,x);
        const p=bank(u,x,-.087),h=(.61+.56*f)*pocket;
        const low=back?1:.54+.46*smooth(.17,1.3,scatter);
        const scale=low*(wetlands?.58+.91*h:coast?.23+.33*h:.29+.49*h);
        if(m.garden&&j%3!==1){
          const blossom=r()<.38;
          const tile=id===9?6:blossom&&(id===8||id===4||id===2)?20:id===2?5:
            id===11?23:id===1||id===8||id===10?4:7;
          const paint=id===10?[.34,.83,1.52]:id===4?[1.23,.57,.31]:
            tile===7?[.73,.86,.54]:[.89,.94,.90];
          const yaw=phase+j*2.39,size=scale*(tile===4?.96:.81);
          uAttachedSpray(m,p,yaw,size,size*.84,size*.35,tile,paint,.12*size,.37);
          if(!m.small)uAttachedSpray(m,p,yaw+1.53,size*.83,size*.72,-size*.28,tile,tint(paint,.89),-.083*size,0,true);
        }else tuft(g,p,Math.min(.64,scale*.73),scale,dim,color,m.small?4:6);
        if(wetlands&&j%2===0){
          const v=polar(p,phase+t,.27*h,scale*1.52);
          const awn=polar(v,phase+t,.041,scale*.23);
          uTreeTwig(m,p,v,phase,.021,color,3);
          g.sweep([v,awn],[.036,.013],id===5?[.46,.21,.076]:[.44,.52,.138],3,3,
            id===5?[.92,.74,.34]:[.83,.81,.31]);
        }
        if(!m.small&&j%3===0&&(id===9||id===2||id===10)){
          const stem=polar(p,phase,.27*h,scale*1.21);
          uTreeTwig(m,p,stem,phase,.016,color,3);
          const tone=id===9?[.96,.52,.68]:id===10?[.34,.83,1]:[.43,.56,1];
          for(let k=0;k<4;k++)flower(g,polar(stem,phase+k*2.39,.068,.071*S(k)),.13,tone);
        }
      }
    }
  }
  function windfall(g,z,id){
    const m=g.m,r=g.r;
    if(![1,2,4,8,10].includes(id)||r()>.57)return;
    const pale=id===2,cane=id===8;
    const x=-6.66-r()*2.2,bark=pale?[.93,.89,.73]:cane?[.43,.51,.22]:[.36,.19,.085];
    const start=z+1.7+r()*5.13,len=3.41+r()*4.86;
    const to=r()*4.38+1.38,h=cane?.17:pale?.36:.59;
    const stem=t=>bank(start+t*len,x-t*to,.32*h);
    const a=stem(0),b=stem(.49),c=stem(1);
    g.sweep([a,b,c],[h,h*.85,h*.61],bark,1.32,m.small?6:9,tint(bark,.85));
    const d=mix(a,b,-.012);
    g.sweep([d,mix(a,b,.012)],[h*.76,h*.81],[.81,.58,.29],0,8,bark);
    for(let i=0;i<(m.small?2:5);i++){
      const w=.13+.154*i,v=mix(a,b,w),p=offset(v,0,h*.67,-h*.21);
      if(i===2){
        const elbow=offset(p,h*.76,h*.64,.21);
        g.sweep([v,elbow,offset(elbow,.18,h*.57,-.2)],[.31*h,.19*h,.16*h],bark,1.32,5);
      }else if(!cane){
        const size=.41+.28*r();
        g.pebble(p,h*.79,h*.36,size,[.31,.418,.061],3.183,.61,.8);
        if(id===1||id===10)bracket(g,offset(v,h*.74,.11),-.23,size*.68,i);
        if(i%2)uAttachedSpray(m,p,1.71*i,.69,.78,.19,3,[1.1,1.36,.58],.41,.2);
      }
    }
  }
  function growth(g,z,seed,id){
    const r=g.r,m=g.m;
    if(id===5||id===11){wetland(g,z,id===5);return;}
    if(id===14){
      const site=uDuneSpring(z+8,seed);
      if(!site||Math.floor(site.z/16)!==z/16)return;
      // Tufts root into the actual waterline rather than a circular decal.
      for(let j=0;j<49;j++){
        const a=tau*(j+.4*r())/49;
        if(S(a)<-.58&&C(a)>.27)continue;
        const dz=12.96*S(a),dx=11.73*C(a);
        let lo=.49,hi=1.09;
        for(let k=0;k<6;k++){
          const w=(lo+hi)/2,p=bank(site.z+w*dz,site.x+w*dx);
          if(p[1]<site.level)lo=w;else hi=w;
        }
        const d=hi+.11*r(),p=bank(site.z+d*dz,site.x+d*dx,-.075);
        const h=.28+r()*.94;
        if(m.garden&&j%3===0&&p[1]>site.level-.08){
          const leaf=j%2===0?15:23;
          for(let k=0;k<2;k++)uAttachedSpray(m,p,a+1.48*k,.83*h,.97*h,.3*h,leaf,[.91,1,.71],.21*h,.35);
        }else if(j%4===0)g.seated(bank,site.z+d*dz,site.x+d*dx,p,h,.47*h,.61*h,[.69,.485,.31],0,a,.7);
        else tuft(g,p,h*.79,h,[.28,.302,.038],[.62,.68,.171],m.small?7:13);
      }
      return;
    }
    if(![0,1,2,4,8,9,10].includes(id))return;
    const side=r()<.5?1:-1,number=id===8?8:12;
    for(let j=0;j<number;j++){
      const s=id===9?-1:j%3===0?-side:side,at=z+.74+14.28*r();
      const [a,b]=uTrailCreek(at);
      const outer=j%3===1,near=j%4===2;
      const x=outer?s*(15.72+r()*18.24):s<0?-(near?6.49+r():8.21+6.01*r()):near?Math.min(a-.25,6.42):b+.69+r()*5.28;
      const p=bank(at,x,-.071),v=.56+r()*.77;
      if(id===2&&j%3!==0||id===9&&j%2===0){
        const blue=(r()<.71?[.389,.41,1]:[.97,.94,.89]);
        const bloom=id===9?[.85,.29,.66]:blue;
        meadow(g,at,x,bloom,(near?.79:1.28)*v,id===9);
      }else if(id===4){
        const tintA=r()>.48?[.85,.24,.048]:[.99,.53,.076];
        for(let k=0;k<19;k++){
          const turn=2.39*k,span=.25+r()*1.94;
          const zz=at+span*S(turn),xx=x+span*C(turn)*.54,p=bank(zz,xx,.03);
          const size=.14+r()*.31;
          let prev;
          for(let l=0;l<=8;l++){
            const th=turn+l*tau/8,h=size*(l%2?1:.56);
            const q=bank(zz+S(th)*h,xx+C(th)*h,.065+.035*C(4*th));
            if(l)m.tri(p,prev,q,3,tint(tintA,.56),tintA,tint(tintA,1.2));
            prev=q;
          }
        }
        tuft(g,p,.72*v,.89*v,[.26,.11,.012],[.79,.396,.029],10);
      }else if(id===10){
        const wood=[.132,.093,.23],blue=[.21,.87,.91],cap=[.33,.54,.87];
        for(let k=0;k<5;k++){
          const a=k*2.41,h=v*(.47+r()*.85),base=bank(at+C(a)*r(),x+S(a)*r(),-.087);
          const head=polar(base,a,.16*h,h);
          g.sweep([base,head],[.092*h,.034*h],wood,7,5,blue);
          g.loft(head,[.32*h,.28*h,.32*h],[[-.25,.98,blue],[.16,.94,cap],[.78,.56,[.59,.39,.93]],[.92,.17,blue]],7.524,7,a,.21,.78);
        }
      }else if((id===0||id===1)&&j%2===0){
        const size=(near?.83:1.87)*v,stone=tint([.26,.38,.07],.6+r()*.52);
        g.pebble(p,size,size*.59,size*1.36,stone,3.183,1.76*j,.76,9);
        const base=offset(p,0,size*.35);
        for(let k=0;k<4;k++)uAttachedSpray(m,base,2.4*k,size*.94,size*.77,.29,3,[.94,1.32,.52],.41*size,.24);
      }else{
        const green=id===9?[.61,.53,.13]:id===2?[.56,.68,.143]:[.42,.64,.102];
        const h=near?.92:outer?1.87:1.39;
        tuft(g,p,h*v,h*v,[.139,.218,.048],green,m.small?7:14);
        if(id===8||id===1){
          for(let k=0;k<3;k++)uAttachedSpray(m,p,2.4*k,v,1.27*v,.39,3,[.89,1.26,.48],.17*v,.25);
        }
      }
    }
  }
  // The toe of a scree slope and the wet line on a reef are rarely level.
  // Extend each foot into the bank sampled at its own position in the ring.
  function outcrop(g,z,x,w,h,d,yaw,rows,mat,soft=.51,n=8){
    const p=bank(z,x,-.1*h);
    g.loft(p,[w,h,d],rows,mat,n,yaw,.24,soft,
      q=>bank.world(q[0],q[2],z+q[2]-p[2],x+q[0]-p[0],-.15)[1]);
    return p;
  }
  function shore(g,z,basalt){
    const r=g.r,m=g.m;
    const dark=basalt?[.104,.137,.159]:[.229,.234,.169];
    const rock=basalt?[.229,.261,.275]:[.44,.453,.34];
    const top=basalt?[.376,.397,.351]:[.65,.673,.491];
    const az=tau*r(),start=z+3.4+r()*8.6;
    // Sea stacks sit in a flat belt of wave-cut stone. The next wave wraps
    // the foot of the stack and ends in short, broken threads of spindrift.
    const edge=uTrailCreek(start)[0],across=edge+4.4+r()*9;
    for(let k=0;k<4;k++){
      const a=az+k*2.39,rad=1.27+r()*1.7;
      const zz=start+S(a)*3.4,xx=Math.max(uTrailCreek(zz)[0]+1.65,across+C(a)*k*1.23);
      const height=k===0&&basalt?rad*1.7:rad*(.16+.63*r());
      const rows=[[-1.42,1.34,dark],[.24,1,rock],[.51,.91,rock,.12],
        [.84,.69,top,.18,.1],[.96,.51,top,.19,.04]];
      outcrop(g,zz,xx,rad,height,rad*.66,a,rows,0,.26,basalt?6:9);
      const count=m.small?13:23,phase=r()*tau;
      // Register the outcrop on the same water tile as the roots. Three
      // can shade foam directly on the sea and skip the raised white strips.
      // The fallback still draws those strips. Keep its rock sequence intact.
      if(m.garden)(m.breakers??=[]).push([bank(zz,xx),rad]);
      let prev;
      for(let j=0;j<=count;j++){
        const t=tau*j/count,swash=(1.34+.13*S(3*t+a)+.09*C(6*t+phase))*rad;
        const w=.074+.125*(.5+.43*C(t*7+a))+.16*r();
        const vertex=d=>{
          const x=xx+d*C(t),z=zz+d*S(t);
          if(x<uTrailCreek(z)[0]+.39)return;
          return bank(z,x,.045+.018*S(phase+t*7));
        };
        const p=vertex(swash),q=vertex(swash+w);
        if(prev&&q&&p&&C(4*t+phase)>.05-r()*.86){
          const mist=tint([.77,.91,.92],.71+r()*.26);
          if(!m.garden)m.quad(prev[1],prev[0],p,q,7.835,mist);
        }
        prev=p&&q?[p,q]:null;
      }
    }
    for(let k=0;k<8;k++){
      const v=z+r()*16,x=uTrailCreek(v)[0]+.21+r()*.74,p=bank(v,x,-.029);
      const w=.19+r()*.32;
      g.seated(bank,v,x,p,w,.43*w,.83*w,mix(rock,dark,r()),0,r()*tau,.46,6);
    }
  }
  function saltRim(g,z){
    const r=g.r,m=g.m;
    const face=[.78,.76,.699],rim=[.971,.958,.906],wet=[.48,.489,.47];
    const side=r()>.5?1:-1,delta=.51+r()*.48;
    const at=z+4+r()*7,x=side*(8.4+r()*6.2),n=m.small?13:26;
    for(let k=0;k<3;k++){
      const cx=x+side*k*3.93,cz=at+2.9*k;
      let prev;
      for(let j=0;j<=n;j++){
        const t=(j/n)*4.81+k,d=delta*(2.94+.28*C(t*4.31)+.163*S(t*7.9));
        // A single folded sheet rises out of the pan, then tapers back
        // into it at each end. The wet face and dry crest share an edge.
        const h=(.13+r()**3*.45)*smooth(0,.14,Math.min(j,n-j)/n)-.035;
        const pt=(o,lift)=>bank(cz+S(t)*(d+o),cx+C(t)*(d+o),lift);
        const row=[pt(-.47,-.07),pt(-.045,h),pt(.38,-.068)];
        if(prev){
          const low=mix(face,wet,.34*r());
          uTrailFaceColors(m,prev[0],prev[1],row[1],row[0],7.16,face,rim,rim,face);
          uTrailFaceColors(m,prev[1],prev[2],row[2],row[1],0,rim,low,low,rim);
        }
        if(r()>.73)g.prism(pt(.34,-.07),.13,.14+r()*.44,t,.23,face,rim,4,7.16);
        prev=row;
      }
    }
  }
  function scree(g,z,id){
    const m=g.m,r=g.r,granite=id===3,ice=id===7,ochre=id===6;
    const cool=granite||ice;
    const base=ice?[.37,.543,.72]:granite?[.279,.316,.341]:ochre?[.612,.282,.127]:[.673,.303,.181];
    const top=ice?[.903,.939,.98]:granite?[.55,.563,.49]:ochre?[.817,.572,.29]:[.903,.678,.504];
    const oxide=ice?[.617,.76,.901]:granite?[.33,.364,.31]:[.462,.168,.092];
    const s=r()<.5?1:-1,angle=.91*r()-.46;
    for(let j=0;j<3;j++){
      const side=j===0?s:-s,v=z+1.6+j*5.4+r()*2.9;
      const x=side*(8.53+3.67*r()+j*1.33),w=1.32+r()*1.32;
      const scale=(j===0?.81:1.04)+.86*r(),h=w*scale;
      const light=tint(top,.88+.19*r());
      const layer=cool?[[-.78,1.1,tint(base,.61)],[.18,1,base],[.62,.75,base,.16,.12],[.78,.73,oxide,.18],
        [.95,.62,light,.17,.13],[1,.29,top,.17,.15]]:
        [[-.79,1.34,tint(oxide,.62)],[.24,1.12,base],[.37,.97,oxide],[.42,.79,top,.03],
          [.74,.53,base,.04],[.79,.62,oxide,.07],[.88,.65,top,.094],[.99,.48,light,.11]];
      outcrop(g,v,x,w,h,w*.83,angle,layer,ice?7.163:0,cool?.46:.51,m.small?6:9);
      for(let k=0;k<(m.small?4:8);k++){
        const zz=v+(r()-.5)*6.07,xx=side*(6.37+r()*2.67);
        const p=bank(zz,xx,-.054),rad=(.26+r()**2*.78)*w*.67;
        const stone=mix(base,top,r()*(ice?.96:.63));
        g.seated(bank,zz,xx,p,rad,(.21+r()*.52)*rad,rad*.8,stone,0,angle+.36*r(),.36,6);
        if(k===1||k===4){
          if(ice)g.prism(p,.23,.49+r(),r()*tau,.25,base,top,5,7.163);
          else if(granite)tuft(g,p,.68,.87,[.17,.23,.11],[.53,.61,.27]);
          else tuft(g,p,.39,.61,[.32,.19,.07],[.72,.57,.29],7);
        }
      }
    }
  }
  function reef(g,z){
    const m=g.m,r=g.r;
    // Hollow tube sponges. The lip, deep well and living wall are all
    // present from above, and they attach to a common limestone foothold.
    for(let j=0;j<3;j++){
      const side=j===0?-1:1,at=z+1.4+j*4.7+2.35*r(),x=side*(7.51+r()*2.86);
      const w=.73+r()*.97,h=w*(.48+r()*.62);
      const p=outcrop(g,at,x,w,h,w*.72,j*.93,[[-.64,1.46,[.16,.19,.17]],[.44,1,[.19,.32,.28]],
        [.76,.65,[.28,.473,.389]],[.86,.19,[.31,.53,.32]]],28,.76,9);
      const color=j===1?[.91,.236,.163]:j===2?[.821,.373,.713]:[.938,.563,.125];
      for(let k=0;k<(m.small?4:8);k++){
        const a=k*2.399,w2=w*(.077+.11*r()),height=w2*(1.74+r()*3);
        const root=polar(p,a,w*.39*r(),h*.49);
        const top=polar(root,a,.45*height,height+h*.23);
        const ring=(q,t)=>Array.from({length:7},(_,i)=>polar(q,tau*i/7,t*(1+.12*C(i*2.3)),.021*C(i*1.7)));
        const outer=ring(top,w2),inner=ring(top,w2*.68);
        g.band(ring(root,w2*.71),outer,28,tint(color,.34),color);
        g.band(outer,inner,28,tint(color,1.13),[1,.76,.45]);
        g.cap(mix(top,root,.47),inner,28,tint(color,.31),true,[.071,.041,.092]);
      }
      if(j===0)ubBlenderProp(m,'seaFan',m.small?0:1,offset(p,0,.44*h),.7,1.11*w,1.91*w,.58*w,28);
    }
  }
  // Young trees, bracken and thorn cover between the tall trunks. The
  // silhouettes follow the hillside, including the far shore of the pools.
  // Reuse the tail fade and the same cutout sampler as the mature trees.
  function thickets(m,z,seed,id){
    if(!m.garden||![0,1,2,3,4,5,7,8,9,10,11,12].includes(id))return;
    const r=stream(seed^Math.imul(z+115,0xf1ad365)^Math.imul(id+17,0x68d23a3));
    const snow=id===7,bamboo=id===8,marsh=id===5||id===11;
    const lush=bamboo||id===1||marsh,alpine=id===3,coast=id===9||id===12;
    const groups=m.small?3:5;
    for(let i=0;i<groups;i++){
      const side=coast||i%2===0?-1:1,at=z+1.3+r()*13.4;
      const spread=i===4?38+11*r():alpine||coast?8.7+r()*16:12+r()*24;
      const vigor=uValeNoise(at*.058,spread*.054,seed^75681);
      if(vigor<(lush?.13:.27))continue;
      const count=2+Math.floor((lush?5:3)*vigor);
      const lift=(id===11?2.16:marsh?2.94:lush?3.81:id===2?2.36:alpine?1.39:coast?(id===9?1.43:.71):3.58)*(.51+.74*r());
      for(let j=0;j<count;j++){
        const yaw=2.39996*j+1.91*r(),d=j*1.22;
        const s=at+C(yaw)*d,x=side*Math.max(side<0?10.3:uTrailCreek(s)[1]+.39,spread+S(yaw)*d);
        const p=bank(s,x,alpine||coast?-.078:-.18),h=lift*(.38+r()*.66),w=h*(snow?.53:1.04);
        const leaf=alpine?(j%3===0?7:20):coast?(id===9?6:7):snow?14:id===4?9:bamboo?11:id===11&&j%3===0?23:id===1&&r()<.32?4:id===2?8:18;
        const shade=.62+.29*r()+.16*vigor;
        const hue=alpine?[.53,.61,.41]:coast?(id===9?[.76,.75,.59]:[.59,.66,.48]):id===4?[1.25,1.43,.67]:
          id===10?[.62,.92,1.47]:snow?[1.27,1.31,1.31]:id===2?[.82,.94,.48]:bamboo?[.68,.88,.62]:
          id===11?[.55,.76,.53]:[.61,.91,.58];
        const tint=hue.map(c=>c*shade);
        for(let l=0;l<2;l++)uAttachedSpray(m,p,yaw+l*1.63,w,h,.32*h,leaf,tint,h*.16,.18,true);
      }
    }
  }
  // Distinct stands on the two banks. The leaf, stem and rock maps have
  // different growth sites. Neither the placement nor the vertex count
  // feeds back into the ride, obstacle, animal or landmark streams.
  function gardens(m,i,seed,id){
    if(!m.garden||id===14||id===16)return;
    const r=stream(seed^Math.imul(i+11,0x431821b)^Math.imul(id+17,0xe3492d));
    const reefs=id===13,wet=id===5||id===11,coast=id===9||id===12;
    const dry=id===6||id===15;
    const z=i*16;
    const volume=dry?7:id===7||id===12?7:id===3?22:reefs?22:18;
    const count=m.small?Math.ceil(volume*.64):volume;
    const phase=r()*tau;
    for(let k=0;k<count;k++){
      const side=coast?-1:k%2?1:-1;
      const slot=(k+.94*r())/count;
      const at=z+.38+15.2*clamp(slot+.058*S(15*slot+phase+side*2.7),0,1);
      const [a,b]=uTrailCreek(at);
      const near=k%5<3;
      const gap=vergeGap(at,side);
      let x=side*(uTrailEdge(at,side)+(near?gap+.18+1.24*r():2.5+r()*7.65));
      if(side>0&&!reefs){
        const limit=uTrailEdge(at,1)+.32;
        // Don't compress a whole patch against the waterline on a bend.
        if(near&&x>=a-.32&&a>limit+.5)x=limit+(a-.39-limit)*(.5+.32*S(phase+k*2.39));
        else if(!near||x>=a-.32)x=Math.max(x,b+.24,limit);
      }else if(id===11&&side<0)x=uBackwaterRoot(at,x);
      const p=bank(at,x);
      const vigor=.5+.4*C(at*.18+phase+side*2.17);
      let size=(.78+.65*r())*(near?.64+.24*smooth(.18,1.4,gap):1.46)*(.86+.43*vigor);
      let tile=4,paint=[.87,.98,.89];
      if(!id&&r()<.31){tile=near?20:18;size*=.86}
      if(id===1){size*=1.18;paint=[.71,.96,.78];if(!near&&r()<.47)tile=23}
      if(id===2||id===3){
        tile=k%4===0?20:r()<.65?5:7;size*=id===2?1.12:.96;
        paint=id===2?[.81,.89,.73]:[.81,.84,.69];
      }
      if(id===4){tile=r()<.58?7:9;paint=tile===7?[1.09,.58,.21]:[1.16,.85,.7];size*=.78}
      if(wet){tile=id===11&&r()<.67?23:near?7:r()<.46?4:18;paint=[.77,.94,.71]}
      if(id===7){tile=14;size*=near?1.64:2.43;paint=[1.11,1.14,1.23]}
      if(id===8){tile=k%4===0?20:r()<.66?4:11;paint=[.88,1,.78]}
      if(coast){tile=id===9&&r()<.72?6:7;size*=id===9?1:.62}
      if(id===10){tile=r()<.61?4:5;paint=[.57,.82,1.51]}
      if(reefs){tile=r()<.58?12:13;size*=near?1.26:1.65;paint=[1.79,1.18,1.12]}
      if(dry){tile=k%3?15:19;size*=1.09;paint=[1.11,1.04,.97]}
      size*=U_SCENES[id].growth;
      p[1]-=.078*size;
      const yaw=phase+k*2.39996+r()*.44;
      const h=size*.58,w=size*(tile===14?.48:tile===12?.71:.64);
      const shade=tint(paint,.8+.32*r());
      uAttachedSpray(m,p,yaw,w,h,.28*w,tile,shade,.14*h,.36);
      uAttachedSpray(m,p,yaw+1.39,w*.92,h*.91,-.21*w,tile,tint(shade,.91),-.19*h,.31,m.small);
      if(near&&!m.small&&k%3===0)uAttachedSpray(m,p,yaw-.89,w*.72,h*.63,-.52*w,tile,shade,.05*h,.14);
      if((id===3||id===2||id===9)&&k%3!==0){
        // Drifts are clustered on the same soil pocket, at different
        // elevations. Each neighbour takes its own slope sample.
        for(let l=0;l<(m.small?2:4);l++){
          const a=yaw+2.39*l,d=.83+l*.42;
          const zz=at+S(a)*d,xx=side*Math.max(uTrailEdge(zz,side)+.43,Math.abs(x)+C(a)*d);
          if(side>0){
            const [inner,outer]=uTrailCreek(zz);
            if(xx>inner-.2&&xx<outer+.2)continue;
          }
          const q=bank(zz,xx,-.075),s=size*(.24+.19*C(a)**2);
          const blade=l===0?tile:l===1?20:7;
          uAttachedSpray(m,q,a,s*1.41,s,.37*s,blade,shade,.31*s,.29,l>0);
        }
      }
    }
  }
  // The hero model occupies one bank or spans the trail. Keep that
  // opening, but carry the landscape right through the reserved cells.
  // Emit the same distant outline at both resolutions, in the same draw.
  const background=[
    [19,.91,.93,.79],[14,.73,.85,.58],[15,.86,.98,.69],[7,.64,.78,.62],
    [12,2.14,.77,.41],[10,.72,.91,.58],null,[13,.83,.96,1.05],[13,.82,.92,.6],
    null,[11,.71,.76,1.14],[10,.61,.83,.57],null,null,null,null,null
  ];
  function clearingEdge(m,z,seed,id){
    const row=background[id];
    if(!row)return;
    const [rise,red,green,blue]=row,r=stream(seed^Math.imul(z+413,0x732ce137)^id);
    const con=id===7||id===0||id===3,bamboo=id===8;
    const bark=id===2?[.64,.61,.57]:bamboo?[.38,.46,.17]:id===10?[.247,.221,.324]:[.229,.156,.121];
    for(let i=0,n=id===3?4:bamboo?10:8;i<n;i++){
      const side=i%2?1:-1,at=z+.6+14.8*r(),x=(29+18*r())*side;
      const base=bank(at,x,-.36),h=rise*(.53+.76*r()),yaw=tau*r();
      if(id===3&&uValeNoise(at*.05,x*.035,seed)<.38)continue;
      const c=tint([red,green,blue],.67+.34*r());
      const lean=h*(bamboo?.136:.074),dx=lean*C(yaw),dz=lean*S(yaw);
      const stem=h*(bamboo?.011:con?.026:.021);
      const knee=offset(base,dx*.32,h*.53,dz*.26),tip=offset(base,dx,h*.96,dz);
      uFarStem(m,[base,knee,tip],[stem,stem*.71,stem*.19],yaw,bark,bamboo?3.26:1);
      const tile=bamboo?2:id===7&&m.garden?14:con?0:1;
      for(let j=0;j<4;j++){
        const a=yaw+2.39*j,scale=h*(bamboo?.161:con?.233-.039*j:.239-.022*j);
        const point=j?mix(knee,tip,.29*j):bamboo?knee:mix(base,knee,.81);
        const foot=polar(point,a,scale*.57,scale*.18);
        uDistantTwig(m,point,foot,a,stem*.27,bark);
        uAttachedSpray(m,foot,a,scale,h*(bamboo?.117:.132),scale*.23,tile,c,.013*h,0,true);
        uAttachedSpray(m,point,a+2.88,scale*1.11,h*.143,-.19*scale,tile,c,-.03*h,0,true);
      }
    }
  }
  function clearingFloor(g,z,id){
    const m=g.m,r=g.r,h=U_HABITATS[id];
    const sea=id===9||id===12,dry=id===6||id===14||id===15,salt=id===16;
    const granite=id===3,ice=id===7,submerged=id===13;
    if(vergeTints[id])verge(g,z,id);
    if(id===14)growth(g,z,activeRoute.seed,id);
    if(submerged){reef(g,z);return}
    // The main stone carries the profile. Its small chips use the compact
    // mesh and the same random stream so the next clump stays in place.
    const chips=new Form(m,r,true),groups=id===14?2:granite||sea||ice?7:4;
    for(let j=0;j<groups;j++){
      const side=j%2?1:-1,at=z+.56+(j+r())*14.85/groups;
      const bankEdge=side>0?Math.max(uTrailEdge(at,1)+1.2,uTrailCreek(at)[1]+.63):uTrailEdge(at,-1)+1.25;
      const x=side*(bankEdge+2.82*r()+1.43*(j%3)),yaw=r()*tau;
      const width=(.38+.96*r())*(id===14?.49:granite||sea?1.32:1);
      const color=ice?[.71,.858,.928]:salt?[.89,.81,.76]:dry?
        id===14?[.838,.611,.32]:[.64,.303,.16]:sea||granite?h.bed:[.209,.243,.113];
      for(let k=0;k<(m.small?2:4);k++){
        const a=yaw+2.39*k,s=width*(k?.19+r()*.35:1);
        const u=at+k*.52*C(a),v=x+side*k*.23*S(a);
        const p=bank(u,v,-.081*s);
        if(salt){
          g.prism(p,.35*s,s*(.63+r()*.59),a,s*.28,color,h.edge,5,7.17);
        }else{
          (k?chips:g).seated(bank,u,v,p,s,s*(.38+.48*r()),s*1.22,tint(color,.74+r()*.42),ice?7.163:0,a,.31,m.small?5:7);
          if(!dry&&!sea&&!ice&&k===1&&m.garden)
            uAttachedSpray(m,p,a,width*.79,width*.97,.31,granite?7:id===8?11:4,[.83,.91,.74]);
        }
      }
    }
  }
  function details(m,i,seed,id,far,clearing=false){
    const z=i*16,r=stream(seed^Math.imul(i+991,0x71d17c3)^Math.imul(id+1,0x4938bd9));
    const g=new Form(m,r,far);
    const f=activeRoute.biome?biomeField(activeRoute,z+8):null;
    if(f&&f[0]!==f[1]&&f[2]>.16&&f[2]<.84)return;
    if(clearing)clearingEdge(m,z,seed,id);
    else if(!id&&i%21===0)hollow(g,z+6.6,far);
    if(far)return;
    // Keep landmarks at the full view distance. Small ground plants occupy a
    // contiguous tail of each detail buffer, so they can be culled together.
    m.understory=m.triangles*3;m.understoryZ=z+8;
    thickets(m,z,seed,id);
    gardens(m,i,seed,id);
    if(clearing){clearingFloor(g,z,id);return}
    growth(g,z,seed,id);
    // Keep fine-scale choices independent of major silhouettes and drifts.
    if(vergeTints[id]){
      const small=new Form(m,stream(seed^Math.imul(i+77,0x457679)^Math.imul(id+1,0x917567)),false);
      windfall(small,z,id);verge(small,z,id);
    }
    if(id===13)reef(g,z);
    if(id===16&&i%3!==2)saltRim(g,z);
    if((id===9&&i%3===0)||(id===12&&i%3!==2))shore(g,z,id===12);
    if(id===3||id===6||id===7||id===15)scree(g,z,id);
    if(!id){
      for(const s of [-1,1]){
        for(let j=0;j<2;j++){
          const v=z+2.8+8*j+r()*3.81,reach=uTrailEdge(v,s)+vergeGap(v,s);
          const x=s>0?Math.min(uTrailCreek(v)[0]-.27,reach):-reach;
          const anchor=bank(v,x,-.067);
          if(m.garden)uAttachedSpray(m,anchor,1.41,.94,.68,.14,16,[1,.93,.72],.18,.28);
          else g.pebble(anchor,.44,.28,.96,[.24,.39,.051],3.183,.043,.86);
          if(j||!m.small)fern(g,anchor,s<0?-.69:Math.PI+.7,.69+r()*.7,!m.small&&j===1);
        }
      }
    }
  }
  // Off-axis cover is distributed over the actual triangulated ridges. Each
  // grove has a parent tree and a few younger trees in its lee. Stems pass
  // through the exposed face so the canopy stays attached on steep ground.
  function valley(m,i,seed,id){
    if(![0,1,2,4,5,7,8,10,11,13].includes(id))return;
    const r=stream(seed^Math.imul(i+231,0x459fa7)^Math.imul(id+17,0x5c49f2f)),g=new Form(m,r,true);
    const start=i*48,autumn=id===4,birch=id===2,snow=id===7,sea=id===13,fir=!id||snow;
    const palette=[
      [.73,.99,.73],[.92,1.35,.63],[1.41,1.47,.67],null,[2.42,.73,.11],[.84,1.13,.77],null,
      [.97,1.19,1.27],[1.16,1.41,.63],null,[.66,.92,1.44],[.8,1.17,.77],null,[.46,.86,.54]
    ][id];
    const bole=birch?[.74,.72,.61]:id===8?[.27,.39,.11]:!id?[.37,.19,.09]:[.21,.154,.105];
    const limit=typeof u27Limits==='undefined'?1799:u27Limits.valley;
    const groups=id===0?17:sea?8:id===8?15:12,shoots=[],accents=[];
    let minShoots=0;
    for(let j=0;j<groups;j++){
      const side=j%2?1:-1,d=j%5<2?43+r()*33:74+86*r();
      const z=start+3+42*r(),x=side*d;
      const w=uValeCover(z,x,seed);
      if(w<.18&&r()>.39)continue;
      if(sea){
        // A capped, five-level outcrop costs ten triangles per side.
        // Reserve four intact kelp ribbons plus their optional fans first.
        const sideBudget=Math.floor((limit-m.triangles-20-(m.garden?4:0))/10);
        if(sideBudget<4)break;
        const sides=sideBudget>=6?10:sideBudget===5?9:7;
        const q=bank(z,x,-.32),t=5+r()*9;
        // A reef terrace has an undercut lip, a long flank and an
        // encrusted top. Holdfasts grow from beneath that lip.
        g.loft(q,[t*.91,t*.81,t*.62],[[-.68,1.14,[.034,.113,.148]],[.17,.92,[.064,.205,.211]],
          [.42,.68,[.083,.293,.267],.13],[.52,.81,[.201,.44,.334],.16],[.73,.35,[.23,.54,.35],.24]],7.04,sides,r()*tau,.29,.69);
        for(let k=0;k<4;k++){
          const a=tau*r(),c=polar(q,a,.24*t,.21*t),yaw=r()*tau;
          const h=t*(.39+.29*C(k+z)**2);
          g.blade(c,yaw,[[0,0,.24],[.24,h*.32,.47],[.69*S(a),h*.79,.28],[.88,h,0]],
            [.13,.29,.16],[.27,.59,.22],27);
          if(m.garden&&k%2===0)uAttachedSpray(m,c,yaw,h*.49,h*.51,h*.17,k?12:13,[.71,.82,.69],.21,.2,true);
        }
        continue;
      }
      const h=(id===0?23:snow?14:12)*(.62+.52*r()+w*.47);
      const count=id===8?5:d>96?1+Math.floor(r()*2):2+Math.floor(r()*2);
      for(let k=0;k<count;k++){
        // Keep enough room for a minimum of two leafy shoots per crown.
        // A dense mangrove valley can otherwise spend the last few faces
        // on rows of naked trunks even in the middle distance.
        const cost=fir?5:3,reserve=fir?3:2;
        if(m.triangles+cost+3*(minShoots+reserve)>limit)break;
        minShoots+=reserve;
        const az=tau*r(),space=k?(id===8?2.3:3+r()*7):0;
        const p=bank(z+S(az)*space,x+C(az)*space,-1.7);
        const H=h*(k?.54+r()*.41:1)*(id===11?.77:1),R=H*(id===8?.089:fir?.167:id===11?.32:.245);
        const t=offset(p,H*(r()-.5)*.17,H,H*(r()-.5)*.13);
        const shade=.81+.38*r(),b=tint(bole,shade),width=H*(fir?.038:id===8?.009:.019);
        for(let l=0;l<3;l++){
          const a=az+tau*l/3;
          m.tri(polar(p,a,width),t,polar(p,a+tau/3,width),1,b,tint(b,.73),b);
        }
        const tone=palette.map(q=>q*shade);
        if(fir){
          const count=d<79?9:6;
          for(let l=0;l<count;l++){
            const y=l/(count-1),rad=R*(1.17-.78*y**2)*(.76+.41*r());
            const a=mix(p,t,.33+.63*y),theta=az+2.4*l;
            const end=polar(a,theta,rad*.67,rad*(snow?-.26:.11));
            const needles=snow?[.59,.77,.71]:[.64,.88,.69];
            shoots.push([a,end,theta,width*.51,b,rad*1.1,rad*.56,.23*rad,2,needles,-.15*rad]);
            if(l%3===0||d<68){
              const dust=snow?[2.36,2.1,2.31]:tone;
              accents.push([end,theta+.97,rad*.87,rad*.49,-.41*rad,2,dust,.25*rad]);
            }
          }
          uAttachedSpray(m,t,az,R*.53,R*.82,.053*R,2,tone,.14*R,.19,true);
        }else{
          for(let l=0;l<(id===8?3:6);l++){
            const a=az+l*2.39,c=mix(p,t,.55+.09*l),reach=R*(.91-.104*l);
            const tip=polar(c,a,reach,.57*reach);
            shoots.push([c,tip,a,width*.51,b,R*(id===8?1.26:1.04),R*.82,R*.38,
              autumn||id===5||id===11?1:id===8?3:0,tone.map(q=>q*.81),.32*R]);
          }
        }
      }
    }
    // The ridge, mature grove and local outcrops already occupy this
    // section. Keep every planted stem and distribute complete shoots
    // across the entire slope, including the last tree on the far bank.
    const keep=Math.min(shoots.length,Math.floor((limit-m.triangles)/3));
    for(let k=0;k<keep;k++){
      const [a,end,az,w,b,r,h,lean,tile,col,tip]=shoots[Math.floor((k+.5)*shoots.length/keep)];
      uDistantTwig(m,a,end,az,w,b);
      uAttachedSpray(m,end,az,r,h,lean,tile,col,tip,.16,true);
    }
    // Only spend spare pairs of triangles on the second face of a spray.
    // At this point all primary shoots are present or no pair can fit.
    if(keep<shoots.length)return;
    const extra=Math.min(accents.length,Math.floor((limit-m.triangles)/2));
    for(let k=0;k<extra;k++){
      uAttachedSpray(m,...accents[Math.floor((k+.5)*accents.length/extra)],.19,true);
    }
  }
  return {details,valley};
})();
