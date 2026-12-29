// Trail props are generated into their existing 16 m cell. The route owns
// the footprint, the hit test and all random streams that affect the rider.
const UObstacleArt=(()=>{
  const {Form,tau,C,S,offset,polar,mix,tint,axes,frond,shell,coral}=UBForm;
  const foot=(z,x,rise=0)=>uDetailTread(z,x,rise);
  const frost=[.96,.993,1],lichen=[.42,.61,.145],stem=[.19,.31,.073];
  const atlas=new WeakMap();
  function profile(id,kind){
    const ref=U_SCENES[id].objects[kind];
    if(atlas.has(ref))return atlas.get(ref);
    const family=U_HABITATS[ref.model],body=uPigment(ref.color),edge=uPigment(ref.edge);
    const h={...family,body,edge,detail:ref.detail,model:ref.model,
      deep:mix(family.deep,tint(body,.26),.65),bed:mix(family.bed,body,.38),
      accent:mix(family.accent,edge,.57),fleck:mix(frost,edge,.76),film:mix(body,family.film,.23)};
    atlas.set(ref,h);return h;
  }
  // A cut stem with a bark skirt, exposed heartwood and two asymmetrical
  // growth rings. The final tube ring is reused for each end face.
  function timber(g,spine,rad,h,mode){
    const count=g.m.small?8:11,n=spine.length-1,roll=g.r()*tau;
    let last;
    const seed=Array.from({length:count},()=>g.r());
    const chalk=mode===2,cane=mode===8;
    for(let i=0;i<=n;i++){
      const p=spine[i],a=spine[Math.max(0,i-1)],b=spine[Math.min(n,i+1)];
      const dh=Math.hypot(b[0]-a[0],b[2]-a[2]),dx=(b[0]-a[0])/dh,dz=(b[2]-a[2])/dh;
      const r=rad[i],rim=[],ink=[],grain=i/n;
      for(let j=0;j<=count;j++){
        const w=j/count,t=w*tau,grainy=seed[j%count],r0=r*(1+(cane?.021:.064)*(S(3*t+roll+grain)+2*grainy-1));
        const cut=i===n&&!cane?.19*(grainy-.58):0;
        const v=offset(p,-dz*S(t)*r0+dx*cut,C(t)*r0,dz*cut+dx*S(t)*r0);
        v[3]=w*1.6;v[4]=grain*2.35+.019*C(t*2+roll);
        v[5]=-dz*S(t);v[6]=C(t);v[7]=dx*S(t);v.smooth=cane?.91:.59;
        rim.push(v);
        const tone=.61+.34*grainy+.12*C(t)+.08*S(2*i+4*t);
        const bark=tint(h.body,tone*(cane||chalk?1.08:1.13));
        ink.push(!cane&&!chalk&&j===1?mix(bark,h.edge,.46):bark);
      }
      if(i){
        const mat=cane?7.108:chalk?0:1.34;
        for(let j=0;j<count;j++){
          g.m.tri(last.rim[j],rim[j],rim[j+1],mat,last.ink[j],ink[j],ink[j+1])
             .tri(last.rim[j],rim[j+1],last.rim[j+1],mat,last.ink[j],ink[j+1],last.ink[j+1]);
        }
      }
      if(i===n||i===0){
        const sign=i?1:-1;
        const face=offset(p,sign*dx*.022,.022,sign*dz*.022);
        const sap=chalk?[.87,.63,.36]:cane?h.edge:mix([.92,.68,.38],h.edge,.24);
        const ring=(scale,depth)=>rim.slice(0,count).map(q=>offset(mix(face,q,scale),sign*depth*dx,0,sign*depth*dz));
        const bark=rim.slice(0,count),cut=ring(.82,.012);
        g.band(bark,cut,0,h.bed,cane?h.fleck:sap);
        if(cane){
          const inner=ring(.68,-.12);
          g.band(cut,inner,0,sap,h.deep);g.cap(mix(face,i?spine[n-1]:spine[1],.32),inner,0,h.deep);
        }else{
          const mid=ring(.51,.019),core=ring(.43,.02);
          g.band(cut,mid,0,sap,tint(sap,.84));g.band(mid,core,0,h.bed,tint(sap,.69));
          g.cap(offset(face,dx*sign*.023,0,dz*sign*.023),core,0,sap,!!i,tint(sap,.64));
        }
      }
      last={rim,ink};
    }
  }
  function leafPair(g,p,a,len,c,d,width=.24){
    const f=axes(p,a,len),tip=f(1,.21,0),rib=f(.48,.27,.026);
    for(const s of [-1,1]){
      const mid=f(.43,.15,s*width);
      g.m.tri(p,rib,mid,3,c,d,c).tri(rib,tip,mid,3,d,tint(d,.93),c);
    }
  }
  function cone(g,p,r,h,a){
    const top=offset(p,.09*r,r*1.79,-.08*r);
    g.sweep([p,offset(p,0,r*.78),top],[r*.67,r,r*.44],h.bed,0,6,h.body);
    for(let i=0;i<11;i++){
      const angle=a+i*2.4,y=(i+1)/13,rim=polar(p,angle,r*1.16,r*(.39+1.23*y));
      g.m.tri(polar(p,angle-.49,r*.77,r*1.32*y),rim,polar(p,angle+.49,r*.78,r*1.32*y),0,
        h.deep,h.edge,h.body);
    }
  }
  function caps(g,p,a,r,h,light=false){
    // Fans grow out of the side of the host. Their bright lip and ribs
    // are visible from below, even when the crown above is in shadow.
    const f=axes(p,a,r),N=g.m.small?5:7;
    const tip=f(.36,.34,0),under=f(0,-.045,0),mat=light?7.518:3;
    let last,low;
    for(let i=0;i<=N;i++){
      const t=i/N*2.84-1.42,c=C(t),s=S(t),v=.05*S(i*4.3);
      const q=f(c+.12,.08+c*.063+v,s*.92),b=f(c+.11,-.04+c*.063+v,s*.915);
      if(i){
        g.m.tri(tip,last,q,light?7.546:0,h.body,mix(h.body,h.edge,.39),mix(h.body,h.edge,.50))
          .tri(last,low,b,mat,h.fleck,h.edge,h.edge).tri(last,b,q,mat,h.fleck,h.edge,h.fleck)
          .tri(under,b,low,mat,h.bed,i%2?h.fleck:h.edge,h.edge);
      }
      last=q;low=b;
    }
  }
  function bough(g,h,P,o){
    const id=h.model,rnd=g.r,n=12,d=h.detail,wet=id===5||id===11;
    const rad=[],line=[];
    for(let k=0;k<=n;k++){
      const t=k/n,bulge=.036*C(12*t+o.i)+.029*S(24*t);
      const r=(.29-.139*t+bulge)*(id===9?.68:wet?.86:1);
      rad.push(r);line.push(P(t,r*.75+.018*S(11*t),.064*S(17*t)));
    }
    timber(g,line,rad,h,id);
    if(!wet&&id!==1){
      // A broken lateral limb close to the impact point and two smaller
      // sprouts on its far side interrupt the trunk's long straight edge.
      const k=3+Math.floor(rnd()*3),side=k%2?-1:1;
      const fork=P(k/n+.022,.48,.235*side);
      const top=P(k/n+.118,.73,.477*side),elbow=P(k/n+.067,.58,.348*side);
      g.sweep([line[k],fork,elbow,top],[.141,.106,.085,.061],h.bed,0,7,h.body);
      const cut=mix(elbow,top,.98);
      g.sweep([cut,offset(top,0,.006)],[.056,.051],h.edge,0,6,h.fleck);
      const arm=offset(fork,-.224,.28,.126*side);
      g.sweep([fork,arm],[.067,.023],h.body,0,5,h.edge);
      const ends=[arm,elbow,top];
      for(let j=0;j<(g.m.small?3:6);j++){
        const p=ends[j%3],a=j*2.29,r=d*(.36+.11*rnd());
        if(id===4)UContactArt.maple(g,axes(p,a,r*.73),j%2?h.edge:[.96,.49,.038],h.fleck);
        else if(id===9)g.blossom(p,.121*d,h.edge,h.fleck,5);
        else if(id===2)leafPair(g,p,a,r,stem,lichen,.35);
        else{
          const f=axes(p,a,r);
          for(let l=0;l<6;l++){
            const t=l/7;
            for(const s of [-1,1])g.m.tri(f(t,t*.26,0),f(t+.34,t*.27+.046,s*(.33-.19*t)),f(t+.18,t*.24,0),3,stem,lichen,stem);
          }
        }
      }
    }
    for(let k=1;k<12;k++){
      const t=k/n,r=rad[k],joint=line[k],p=offset(joint,0,r*.73);
      const s=k%2?-1:1,turn=s*.71+2.42*k;
      if(id===2){
        const f=axes(joint,.98,1);
        for(let q=0;q<2;q++){
          const w=.026+rnd()*.068,u=.14+rnd()*.81;
          const stripe=x=>f(x,r*C(x*2+u)*1.02,r*S(x*2+u)*1.02);
          const z=stripe(-.1);
          g.m.tri(z,stripe(.16),offset(stripe(-.04),w,.01,-w*.49),0,h.edge,h.deep,h.edge);
        }
      }
      if(id===1||wet||id===0&&k%3===0){
        const m=id===1?h.body:lichen;
        mound(g,offset(p,0,-.018),r*1.15,r*.53,r*1.23,m,3,.43,.84,6);
      }
      if(id===1){
        if(k%2===1){
          frond(g,p,turn,.58*d,.38*d,stem,h.edge,5,.16);
          frond(g,p,turn+.97,.47*d,.26*d,stem,h.body,4,.09);
        }else caps(g,p,turn,r*.99,{...h,body:[.68,.37,.135],edge:[1,.79,.43]});
      }else if(wet){
        if(k%2===0)continue;
        const top=P(t+.035,(id===5?.49:.65)*(.67+.53*rnd()),-.12);
        const end=P(t+.077,-.051,.20*s);
        g.sweep([P(t-.061,-.05,-.28*s),p,top,offset(top,.092,-.041),end],
          [.174,r*.75,.09,.08,.134],h.bed,1.34,6,h.body);
        if(id===5){
          for(let j=0;j<4;j++)leafPair(g,p,turn+j*1.67,.33*d,stem,h.edge);
        }else shell(g,top,turn,.104,h.edge,h.fleck,false);
      }else if(id===9){
        const q=offset(p,0,.145+.125*rnd());
        g.sweep([joint,q],[.058,.014],h.body,0,4,h.edge,false);
        for(let j=0;j<3;j++){
          const a=turn+j*2.09;
          leafPair(g,p,a,.34*d,stem,lichen);
          g.blossom(polar(q,a,.078,j*.027),(.077+rnd()*.035)*d,h.edge,h.fleck,5);
        }
      }else if(k===2||k===5||k===8||k===10){
        const q=P(t+.079,r*1.23+.14,-s*.162);
        const end=P(t+.122,r*1.46+.235,-s*.302);
        g.sweep([joint,q,end],[.119,.067,.034],h.body,id===2?0:1.34,6,id===2?h.body:h.edge);
        const tip=offset(q,-.119,.12,.09*s);
        g.sweep([q,tip],[.047,.015],h.body,0,4,h.edge);
        if(id===0&&k===2)caps(g,p,2.7,.26,h);
        if(id===0&&k===8)cone(g,tip,.097*d,h,turn);
        for(let j=0;j<(g.m.small?3:5);j++){
          const a=turn+j*2.21;
          if(id===4){
            const f=axes(j%2?end:tip,a,.18*d);
            UContactArt.maple(g,f,j%2?h.edge:[.96,.32,.045],[1,.74,.12]);
          }else if(id===2)leafPair(g,j%2?end:tip,a,.23*d,stem,lichen,.37);
          else leafPair(g,j%2?end:tip,a,.33*d,stem,lichen,.095);
        }
      }
    }
  }
  function bamboo(g,h,P){
    for(let i=0;i<2;i++){
      const n=10,path=[],rad=[],r=i?.131:.176;
      const at=(t,lift=0)=>P(.024+.95*t,r*.79+.32*S(t*Math.PI)*(i?1:.08)+lift,
        (i?-.279:.08)+(i?.57:-.17)*t+.023*S(17*t));
      for(let j=0;j<=n;j++){
        path.push(at(j/n));rad.push(r*(1.09-.13*j/n));
      }
      timber(g,path,rad,i?{...h,body:mix(h.body,h.edge,.36)}:h,8);
      for(let k=0;k<4;k++){
        const t=.09+k*.236+.036*g.r(),R=r*(1.09-.13*t),d=.011;
        g.sweep([at(t-d),at(t),at(t+d)],[R,R+.023,R+.005],h.bed,0,9,h.edge,false);
        g.sweep([at(t+d),at(t+1.7*d)],[R+.016,R],h.fleck,3,9,h.body,false);
        if(k%2===i){
          const p=at(t,R*.72),tip=offset(p,.09,.171,.09);
          g.sweep([p,tip],[.047,.015],h.bed,0,4,h.edge);
          for(let l=0;l<5;l++)leafPair(g,tip,2.4*l+t,(.32+g.r()*.181)*h.detail,stem,h.body,.136);
        }
      }
    }
  }
  // The tread hides the underside of an embedded stone. Two exposed
  // contours and a segmented crown are enough even at inspection distance.
  function mound(g,p,rx,ry,rz,c,mat,yaw,soft,n){
    const f=axes(p,yaw),phase=g.r()*tau;
    const ring=(y,s)=>Array.from({length:n},(_,i)=>{
      const a=i*tau/n,t=s*(1+(.145-soft*.09)*C(3*a+phase)-.096*S(2*a-phase));
      const q=f(rx*t*C(a),ry*(y+.107*S(2*a+phase)+.055*C(5*a)),rz*t*S(a));
      const dx=C(a)/rx,dz=S(a)/rz,dy=(y>0?.69:.05)/ry;
      const il=1/(Math.hypot(dx,dy,dz)||1);
      q[5]=(dx*C(yaw)-dz*S(yaw))*il;q[6]=dy*il;q[7]=(dz*C(yaw)+dx*S(yaw))*il;
      q.smooth=.27+.69*soft;
      return q;
    });
    const rim=ring(.56,.82),top=f(.19*rx*C(phase),.93*ry,.22*rz*S(phase));
    top[5]=0;top[6]=1;top[7]=0;top.smooth=.59+.36*soft;
    g.band(ring(-.37,1.05),rim,mat,tint(c,.57),c);
    g.cap(top,rim,mat,c,false,tint(c,1.15));
  }
  function spine(g,P,c,mat,marine=false){
    let last;
    for(let i=0;i<=12;i++){
      const t=.012+i*.0813,w=.19+.041*C(i*2.7),v=marine?.052*S(i*1.84):.047*C(i);
      const row=[P(t,-.072,v-w),P(t,w*.87,v),P(t,-.072,v+w)];
      if(i)for(let k=0;k<2;k++){
        const d=tint(c,.68+.13*k);
        g.m.tri(last[k],row[k],row[k+1],mat,d,c,d)
          .tri(last[k],row[k+1],last[k+1],mat,d,c,d);
      }
      last=row;
    }
  }
  function colony(g,h,P){
    const sea=h.model===13;
    if(sea)spine(g,P,mix(h.bed,h.body,.32),28,true);
    for(let j=0;j<7;j++){
      const t=(j+.46)/7,a=2.4*j,dz=.084*C(a),r=(.31+g.r()*.11)*h.detail;
      const c=j%3===0?mix(h.body,h.edge,.42):h.body;
      const p=P(t,-.027,dz),hi=P(t,.14,dz);
      mound(g,p,.38,.31,.29,sea?h.bed:h.deep,sea?28:0,a,.59,6);
      if(sea)mound(g,P(t,.012,-.12),.23,.20,.25,mix(h.bed,h.body,.56),28,a,.68,5);
      if(sea){
        if(j%2===0)coral(g,hi,.72*S(a),.72+g.r()*.33,c,h.fleck);
        else{
          for(let k=0;k<4;k++){
            const start=polar(p,k*1.72,.126),end=polar(hi,k*1.72,.189,.19+g.r()*.24);
            g.sweep([start,end],[.094,.069],h.accent,28,6,h.edge);
            const mouth=Array.from({length:6},(_,l)=>polar(end,l*tau/6,.052,.016));
            g.cap(offset(end,0,.006),mouth,28,h.deep,false,h.bed);
          }
          shell(g,P(t,.08,-.24),a,.116,h.edge,h.fleck,false);
        }
      }else{
        const stalk=offset(hi,.049*S(a),.23+g.r()*.31);
        g.sweep([p,hi,stalk],[.23,.14,.08],h.bed,0,6,h.body);
        for(let l=0;l<(g.m.small?3:4);l++){
          const v=mix(hi,stalk,l*.28);
          caps(g,v,a+2.42*l,r*(1.04-.059*l),{...h,body:c},true);
        }
        caps(g,stalk,a+Math.PI,r*.82,h,true);
      }
    }
  }
  function breakline(g,h,P){
    const id=h.model,rand=g.r;
    if(id===14){
      // A slumped wind lip. Cusp and shadow curve over the same crest.
      const rows=[[0,-.96,-.115,h.bed],[.26,-.54,.21,h.body],[.44,-.16,.43,h.body],
        [.57,.02,.56,h.edge],[.61,.12,.48,h.body],[.79,.31,.095,h.bed],[1,.46,-.12,h.deep]];
      let last;
      for(let k=0;k<=20;k++){
        const t=k/20,w=Math.pow(S(Math.PI*t),.59),sway=.29*C(6*t);
        const ring=rows.map(([f,z,r,c])=>{
          const p=P(t,r*w-.1*(1-w)+.031*S(26*t+f*9)*w,z*(.45+.73*w)+sway);
          p[3]=t*.64;p[4]=f*.47;p[8]=.276;
          return p;
        });
        if(last)for(let l=1;l<ring.length;l++){
          const c=rows[l-1][3],d=rows[l][3];
          g.m.tri(last[l-1],last[l],ring[l],31,c,d,d).tri(last[l-1],ring[l],ring[l-1],31,c,d,c);
        }
        last=ring;
      }
    }
    const ledge=id===6||id===15,ice=id===7,salt=id===16,slate=id===12;
    const count=id===14?0:slate?10:ledge?6:8;
    if(id!==14)spine(g,P,mix(h.bed,h.body,.36),ice||salt?7.163:0);
    for(let j=0;j<count;j++){
      const t=(j+.45+.23*rand())/count,a=t*7.6+rand()*.31,b=S(Math.PI*t);
      const H=(.26+.26*rand()+b*.28)*(salt?.72:ice?1.18:1);
      const R=(ledge?.497:slate?.301:.326)*(.79+.39*rand());
      const p=P(t,-.018,.116*S(a*1.61)),c=mix(h.body,h.bed,rand()*.5),highlight=mix(h.edge,h.body,.28);
      if(ice||salt){
        const lean=ice?(.41*S(a)-.36):.24*S(a*3);
        g.loft(p,[R,H,.93*R],[[-.61,1,h.deep],[.09,1,h.bed],[.56,.91,c,lean*.48],[.94,ice?.39:.85,h.body,lean],
          [1,ice?.15:.76,h.fleck,lean]],ice?7.163:7.192,salt?4:5,a,.11,.08);
        g.prism(P(t,-.04,-.218),R*.61,H*.84,a+.4,.122*S(a),h.body,h.fleck,salt?4:5);
      }else if(ledge){
        const lean=.51*C(a);
        g.loft(p,[R*1.21,H,R*.84],[[-.49,1,h.deep],[.19,1,c],[.3,.91,h.bed],[.41,.99,h.body],
          [.49,1,h.edge],[.55,.97,highlight],[.57,.82,h.bed],[.84,.93,c,lean],[.95,.96,h.body,lean],
          [1,.82,highlight,lean]],0,7,.89+.36*S(a),.19);
      }else if(slate){
        g.loft(p,[R,H,R*1.13],[[-.5,1,h.deep],[.33,1,h.bed],[.92,1,c],[1,.91,mix(c,h.edge,.5)]],0,6,.26,.037);
        if(j%2===0)shell(g,offset(p,.014,H-.001),a,.095,h.edge,h.fleck,false);
      }else{
        g.loft(p,[R*1.31,H,R*1.41],[[-.66,1,h.deep],[.33,1,h.bed],[.69,.99,h.body,.25],
          [.73,.91,highlight,.21],[.83,.84,c,.25],[1,.69,h.body,.36]],0,6,a,.24);
        if(j%3!==0)g.prism(P(t,.04,-.214),R*.42,H*1.13,a,.21*C(a),h.edge,h.fleck);
      }
    }
    const N=g.m.small?7:11;
    for(let i=0;i<N;i++){
      const t=rand(),r=(.057+rand()*.138)*h.detail,dz=(.245+rand()*.13)*(i%3?-1:1);
      if(id===14)mound(g,P(t,-.018,-.53),r*1.7,r*.48,r*.76,h.body,0,.31,.82,6);
      else if(salt||ice)g.prism(P(t,-.059,dz),r,r*1.23,t*6,.15,h.body,h.fleck,4);
      else mound(g,P(t,-.019,dz),r,r*.74,r*.93,i%4?h.body:h.edge,0,i,.09,5);
    }
  }
  function barrier(g,o,h){
    const P=(t,y=0,dz=0)=>{
      const x=o.x+(2*t-1)*o.r;
      return foot(branchZ(o,x)+dz,x,y);
    };
    const id=h.model;
    if(id===8)bamboo(g,h,P);
    else if(id===13||id===10)colony(g,h,P);
    else if([0,1,2,4,5,9,11].includes(id))bough(g,h,P,o);
    else breakline(g,h,P);
  }
  // A contact follows the facets of the playable ribbon, even on a bend.
  // Local coordinates keep its reflections anchored to the ground.
  function skin(g,o,h,material,col,lip,rise,extent=1){
    const small=g.m.small,n=small?18:26,seed=g.r()*tau;
    const rx=o.r*extent,rz=(o.length||1.55)*extent;
    const ring=Array.from({length:n},(_,i)=>{
      const a=i/n*tau;
      const r=.901+.081*S(3*a+seed)+.058*C(5*a+seed)+.043*S(a*8-seed)+.063*(g.r()-.5);
      return [r*C(a),r*S(a),.73+.27*C(4*a+seed)+.085*S(7*a-seed)];
    });
    const center=foot(o.z,o.x,.018+rise);
    center[3]=0;center[4]=0;
    let last,inks;
    for(const t of small?[.41,.76,.98,1]:[.34,.66,.85,.98,1]){
      const row=[],palette=[];
      for(let j=0;j<n;j++){
        const [u,v,w]=ring[j],x=t*u,z=t*v,flow=S(7*v+3*u+seed)*t*(1-t)*.18;
        const height=.018+rise*(1-t*t)*(.93+t*(w-.61))+(t>.969?.007:0);
        const q=foot(o.z+rz*z,o.x+rx*(x+flow),t===1?-.024:height);
        q[3]=x;q[4]=z;row.push(q);
        const pigment=t<.95?mix(col,lip,.096+t*t*.27*(w+.31)):
          t===1?h.bed:mix(col,lip,clamp(.17+.85*w,0,1));
        palette.push(tint(pigment,.81+.18*w+.13*C(9*x+2*z+seed)));
      }
      for(let j=0;j<n;j++){
        const k=(j+1)%n;
        if(!last)g.m.tri(center,row[k],row[j],material,col,palette[k],palette[j]);
        else g.m.tri(row[j],last[j],last[k],material,palette[j],inks[j],inks[k])
          .tri(row[j],last[k],row[k],material,palette[j],inks[k],palette[k]);
      }
      last=row;inks=palette;
    }
  }
  function tumble(g,o,h){
    // Curled dry spines over sparse tufts, with the larger mass to one side.
    const n=g.m.small?3:4;
    for(let i=0;i<n;i++){
      const a=i*2.39+o.i*.71,k=Math.sqrt(i/n)*.77;
      const p=foot(o.z+S(a)*(o.length||1.55)*k,o.x+C(a)*o.r*k,-.05);
      const r=(.435-.185*k)*(.75+.4*g.r())*h.detail;
      const shrub=axes(p,a,r),end=shrub(.11,1.53,.036);
      g.sweep([p,shrub(-.123,.73,.11),end],[.048,.021,.006],h.bed,0,4,h.edge,false);
      for(let j=0;j<(g.m.small?4:7);j++){
        const yaw=a+j*2.4,f=axes(p,yaw,r*(.77+.39*g.r()));
        const q=f(.763,.744,.077),u=f(.589,1.32,.194),v=f(.189,1.58,.22);
        g.sweep([p,f(.49,.29,.16),q,u,v],[.031,.024,.021,.013,.005],h.bed,0,3,h.edge,false);
        g.sweep([q,f(.52,.92,-.41),end],[.024,.016,.005],h.body,0,3,h.fleck,false);
        leafPair(g,u,yaw+.86,r*.36,h.body,h.fleck,.145);
        g.m.tri(p,f(.24,.57,.047),f(1.47,.45,-.04),3,h.bed,h.body,h.edge);
      }
    }
    for(let j=0;j<21;j++){
      const a=g.r()*tau,k=.35+.58*g.r(),p=foot(o.z+S(a)*1.32*k,o.x+C(a)*o.r*k);
      const t=g.r()*.354;
      const f=axes(p,a+.76,t+.19);
      g.m.tri(f(-.24,-.02,.09),f(.46,.19,.04),f(1,.08,.23),3,h.body,h.edge,h.body);
      g.m.tri(f(.21,.03,.13),f(.13,.21,.019),f(-.62,.08,-.13),3,h.bed,h.edge,h.fleck);
    }
  }
  function drift(g,o,h,pile){
    const sea=h.model===13,snow=h.model===7,seed=g.r()*tau;
    const steps=g.m.small?7:11,n=snow?6:sea?6:7;
    const color=sea?mix(h.body,[.74,.65,.42],.55):snow?h.fleck:h.body;
    const edge=sea?mix(h.edge,[.97,.91,.64],.45):h.edge;
    for(let i=0;i<n;i++){
      const index=(i+.5)/n*2-1,span=Math.sqrt(1-index*index);
      const width=(.66+.44*g.r())*span,phase=seed+i*.54;
      const offsetX=sea?.32*C(index*2.7+seed):.13*S(index*3.1+seed);
      const yaw=sea?.36*S(phase)+.28:.34;
      const skew=(g.r()-.5)*.27;
      const raise=(pile?.168:sea?.047:.054)*(.71+.58*g.r());
      const wash=mix(color,edge,.49*g.r()),crest=mix(wash,edge,.27+.45*g.r());
      let prev;
      for(let j=0;j<=steps;j++){
        const w=j/steps,q=w*2-1,k=Math.max(0,S(Math.PI*w))**.62;
        const x=o.x+o.r*(q*width+offsetX);
        const z=o.z+index*(o.length||1.55)*.86+yaw*q+.15*S(4*q+phase)+.088*C(5*q+phase)+skew;
        const t=k*(.92+.19*S(6*q+phase)-.06*C(q*11+seed)),peak=raise*t*(.7+.27*span);
        const at=(d,hgt)=>{
          const p=foot(z+d,x,hgt);
          p[3]=q*.87;p[4]=d*.64+.37*index;
          return p;
        };
        const points=[at(-.64*k,-.046),at(-.32*k,peak*.69),at(0,peak),at(.124*k,.61*peak),at(.34*k,-.043)];
        const colors=[h.bed,wash,crest,mix(h.body,h.bed,.29),h.bed];
        const mat=sea?28:snow?7.108:7.981;
        if(prev)for(let l=1;l<points.length;l++){
          const a=prev[l-1],b=prev[l],c=points[l],d=points[l-1],a0=colors[l-1],a1=colors[l];
          g.m.tri(a,b,c,mat,a0,a1,a1).tri(a,c,d,mat,a0,a1,a0);
        }
        prev=points;
      }
    }
    for(let j=0;j<(g.m.small?8:17);j++){
      const a=seed+j*2.39,z=o.z+S(a)*(o.length||1.55)*(.77+.3*g.r()),x=o.x+C(a)*o.r*(.79+.27*g.r());
      const r=h.detail*(.034+.093*g.r()),p=foot(z,x,.012);
      if(sea&&j%6===0){
        shell(g,p,a,r*1.52,color,h.edge,false);
      }else if(snow&&j%3===0)mound(g,p,r*1.37,r*.76,r,color,7.128,a,.89,6);
      else UContactArt.chip(g,p,a,r*(pile?1.46:1),color,edge,5,.25);
    }
  }
  function clay(g,o,h){
    const rand=g.r,red=h.model===15;
    // Broken plates overlap toward the centre. Stepped, sharply exposed dry
    // edges sit above a darker, smoother tongue of wet sediment.
    skin(g,o,h,7.981,mix(h.body,h.bed,.49),mix(h.body,h.edge,.29),.014,.96);
    for(let j=0;j<(g.m.small?9:17);j++){
      const a=j*2.4+.12*rand(),k=.71+.25*rand(),r=(.15+.187*rand())*h.detail;
      const z=o.z+(o.length||2)*S(a)*k,x=o.x+o.r*C(a)*k;
      const c=mix(h.body,h.edge,.43*rand()),w=.52+.33*rand();
      const p=foot(z,x,.031);
      const rim=[],n=red?5:6;
      for(let i=0;i<n;i++){
        const t=i*tau/n+a,r1=r*(.83+.25*rand()),dx=r1*C(t),dz=r1*S(t)*w;
        rim.push(foot(z+dz,x+dx,.033+dx*.078+.017*C(t*2)));
      }
      g.cap(p,rim,0,c,false,mix(h.edge,c,.65));
      const bank=rim.map(pt=>offset(pt,0,-.074));
      g.band(bank,rim,0,h.deep,mix(h.body,h.edge,.61));
    }
  }
  function bank(g,o,h,scatter){
    const id=h.model,l=o.length||1.55,rand=g.r;
    const density=[32,17,26,26,34,16,24,0,31,20,15,25,20,18,0,29,26];
    const n=Math.ceil(density[id]*(g.m.small?.71:1)),scale=h.detail;
    if(id===7)return drift(g,o,h,true);
    if(id===14)return tumble(g,o,h);
    if(id===5||id===10)skin(g,o,h,id===5?7.963:0,id===5?h.film:h.bed,h.body,.005,.93);
    for(let j=0;j<n;j++){
      const a=j*2.399+rand()*.61,k=Math.sqrt((j+.25)/n)*(.78+.18*rand());
      const yaw=a+.51+rand()*.87,r=(.237+.176*rand())*(1.36-.61*k)*scale;
      const z=o.z+S(a)*l*k,x=o.x+C(a)*o.r*k,p=foot(z,x,.015);
      if(id===1&&j%3===0){
        const crown=offset(p,0,.036);
        mound(g,p,r*.69,r*.28,r*.61,h.bed,3,a,.78,5);
        for(let l=0;l<3;l++)frond(g,crown,yaw+l*2.08,r*(1.34+.44*rand()),r*.65,h.body,h.edge,5,r*.41);
      }else if(id===12&&j%4===0){
        mound(g,p,r*1.16,r*.53,r*.85,h.body,0,a,.13,6);
        for(let l=0;l<3;l++)shell(g,polar(p,l*2.13,r*.4,r*.39),a+l*1.3,r*.46,h.edge,h.fleck,false);
      }else if(id===13&&j%3===1){
        shell(g,p,yaw,r*1.22,h.body,h.fleck,!g.m.small);
        shell(g,polar(p,yaw,r*.6,.019),yaw+1.9,r*.69,h.edge,h.body,false);
      }else if(id===0&&j%6===0){
        cone(g,p,r*.37,h,a);
        for(let l=0;l<4;l++)leafPair(g,p,yaw+l*2.4,r*1.04,h.bed,h.body,.18);
      }else if(id===8&&j%3===0){
        const f=axes(p,yaw,r);
        g.sweep([f(-.81,.02,0),p,f(.98,.11,0)],[.043,.051,.035],h.bed,0,5,h.edge);
        for(let l=0;l<4;l++)leafPair(g,p,yaw+1.6*l,r,h.body,h.fleck,.13);
      }else if(id===10&&j%3===0){
        const tip=offset(p,.051,r*.81);
        g.sweep([p,tip],[.047,.031],h.bed,0,5,h.edge);
        caps(g,tip,a,r*.6,h,true);caps(g,tip,a+Math.PI,r*.6,h,true);
      }else{
        const size=id===0?1.36:id===1?1.16:1.04;
        scatter(g,id,z,x,yaw,r*size,j,!!g.m.small,h);
      }
      if([0,2,4,8,11,15,16].includes(id)){
        // Secondary leaf litter catches under the bigger forms.
        const f=axes(p,yaw+1.2,r);
        g.m.tri(f(-.71,-.046,.34),f(.46,.101,.49),f(.19,.035,-.44),0,h.bed,h.body,h.edge)
          .tri(f(.46,.101,.49),f(.86,-.051,-.32),f(.19,.035,-.44),0,h.body,h.bed,h.edge);
      }
    }
  }
  // A glint only needs its exposed cap. Share a centre and use the shade
  // under the rim to seat the droplet rather than making a whole sphere.
  function bead(g,p,r,h,clr){
    const rim=Array.from({length:6},(_,i)=>polar(p,i*tau/6,r,-.022));
    const top=offset(p,0,r*.39);
    g.cap(top,rim,7.23,clr,false,h.fleck);
  }
  function slick(g,o,h){
    const id=h.model,rand=g.r;
    if(id===14||id===13)return drift(g,o,h,false);
    if(id===6||id===15)return clay(g,o,h);
    const amber=[0,2,4].includes(id),ice=id===7;
    const mat=ice?7.972:id===10?7.991:7.963;
    skin(g,o,h,mat,h.film,h.edge,amber?.035:.012);
    const n=g.m.small?9:15;
    for(let j=0;j<n;j++){
      const a=tau*(j+rand()*.45)/n,k=j%5===0?.37+.32*rand():.86+.25*rand();
      const z=o.z+S(a)*(o.length||2)*k,x=o.x+C(a)*o.r*k,p=foot(z,x,k<.72?.049:.012);
      const r=(.034+.092*rand())*h.detail;
      if(id===5){
        if(j%4===0)scatterPad(g,p,a,r,h);
        else leafPair(g,p,a,r*1.77,h.body,h.edge,.51);
      }else if(id===4&&j%6===0)UContactArt.maple(g,axes(p,a,r*1.4),h.body,h.fleck);
      else if(id===10){
        const top=offset(p,.019,r*1.66);
        g.sweep([p,top],[.032,.012],h.bed,7.53,4,h.edge,false);
        g.pebble(top,r*.45,r*.46,r*.44,h.fleck,7.52,0,.8,5);
      }else if(ice||id===16){
        g.prism(p,r,r*(ice?.83:.55),a,.047,h.body,h.fleck,ice?5:4);
      }else if(amber){
        bead(g,p,r*1.34,h,h.edge);
      }else{
        const f=axes(p,a,r);
        for(let l=0;l<(j%3===0?3:1);l++){
          const q=f(.13*l,.07,l*.65);
          bead(g,q,r*(l?.4:.64),h,l===0?h.fleck:h.edge);
        }
        if((id===9||id===12)&&j%6===0)shell(g,p,a,r*1.57,h.body,h.fleck,false);
      }
    }
  }
  function scatterPad(g,p,a,r,h){
    const f=axes(p,a,r),rim=Array.from({length:10},(_,i)=>{
      const u=i*.633;return f(C(u)*1.32,.031,S(u)*1.37);
    });
    const middle=f(.026,.12,.02);
    for(let i=1;i<rim.length;i++)g.m.tri(middle,rim[i],rim[i-1],3,h.edge,h.body,i%2?h.body:h.edge);
  }
  function draw(g,o,id,scatter){
    const h=profile(id,o.kind);
    if(o.kind==='leaf')bank(g,o,h,scatter);
    else if(o.kind==='branch')barrier(g,o,h);
    else if(o.kind==='puddle')slick(g,o,h);
  }
  // Use the very same row samples as the cut in the playable surface.
  // Share the wall’s top course. The bevel never crosses the aperture.
  function lip(mesh,o,index,h){
    const len=(o.length??2.9)*U_TRAIL_HOLE_SCALE;
    const rows=uTrailIntervals(index,o).filter(z=>Math.abs(z-o.z)<=len+.0001);
    const id=h.model,wood=[0,2,4,8,11].includes(id),stone=[3,6,12,15].includes(id);
    const mat=id===10?7.54:id===7||id===16?7.17:id===13?28:0;
    for(const s of [-1,1]){
      let last;
      for(const z of rows){
        const lip=o.x+uTrailLipOffset(o,z,s),room=uTrailEdge(z,s)-s*lip;
        const t=Math.acos(clamp((z-o.z)/len,-1,1)),a=t*s;
        const top=uMouthSurface(o,z,s,lip,0),scale=S(t)*Math.min(1,Math.max(0,room)*3);
        const noise=.5+.5*C(12*a+o.i+S(a*11)*4.3);
        const w=Math.min(room*.63,(.14+.24*noise)*h.detail*scale);
        const rim=(f,dy)=>{
          const x=lip+f*w*s;
          return uPoint(z,x,uMouthSurface(o,z,s,x,f*w/Math.max(.001,room))+dy*scale);
        };
        const edge=uPoint(z,lip,top);
        const cut=rim(.29,(stone?.096:.073)+.022*S(a*9));
        const ridge=rim(1,-.027),light=mix(h.edge,h.body,.13+.5*noise);
        const points=[edge,cut,ridge],cols=[h.body,light,h.bed];
        if(last&&(scale>0||last.scale>0)){
          for(let j=1;j<points.length;j++){
            const l=last.points,c=last.cols,k=j-1;
            mesh.tri(l[k],points[k],points[j],mat,c[k],cols[k],cols[j])
              .tri(l[k],points[j],l[j],mat,c[k],cols[j],c[j]);
          }
          if(!mesh.small&&scale>.34&&noise>.51){
            const height=(wood?.12:.062)*noise*scale;
            const peak=offset(cut,-s*.038,height,.036);
            mesh.tri(last.points[1],edge,peak,mat,h.bed,h.body,h.fleck)
              .tri(edge,ridge,peak,mat,h.body,h.bed,h.edge)
              .tri(ridge,last.points[1],peak,mat,h.bed,h.body,h.edge);
          }
        }
        last={points,cols,scale};
      }
    }
  }
  return {draw,lip,profile,caps};
})();
