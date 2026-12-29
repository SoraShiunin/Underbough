// Arch openings, layered outcrops, jellycaps and reef colonies. Coordinates
// are in metres, with Y up and the pivot at the original ground contact.
(()=>{
  'use strict';
  const {tint,mix,add,sub,mul,lerp}=UBSculpt;
  const {sin,cos,sqrt,abs,min,max,floor,fround}=Math,tau=2*Math.PI;
  const ROCK=7,BARK=1,GREEN=3,GLASS=8,REEF=28,SPORE=12;
  const clamp=x=>max(0,min(1,x));

  // The inside and outside share the same stations at every resolution.
  const profiles={
    chalk:{
      inner:[[-7,-8],[-7.3,-1],[-7.4,2],[-6.3,4],[-5.4,6.6],[-3.7,7.6],[-.8,9.3],[.91,9.7],
        [1.6,9.35],[4,9.3],[5.4,8.4],[6.1,6.1],[6.6,2.4],[7.7,.1],[7.1,-8]],
      outer:[[-18,-8],[-17,.1],[-16.1,4.1],[-14.9,5.4],[-13.6,8.32],[-10.9,10.5],[-6.37,11.9],
        [-3.1,13.7],[.74,14.4],[2.3,15.2],[7.5,17.4],[14.6,18.3],[15.9,11.4],[17.2,1.1],[19.8,-8]],
      base:'e1d7b6',foot:'3c5852',top:'758240',lo:'a29980',shape:.45,lip:.923,slope:14
    },
    ice:{
      inner:[[-7.46,-5],[-7.49,0],[-8.1,3.8],[-7.65,7.1],[-6.53,7.94],[-5.77,9.21],[-3.8,9.8],
        [-1.27,10.2],[.84,10.71],[3.8,10.26],[6.12,8.92],[7.18,7.51],[7.83,4.11],[7.62,1.5],[7.64,-5]],
      outer:[[-18,-5],[-16.42,3.47],[-14.77,11.1],[-14.62,16.51],[-11.6,17.23],[-8.7,13.8],[-6.53,15.53],
        [-3.91,14.43],[-.49,14.9],[5.16,13.1],[7.17,16.2],[11.13,18.47],[14.69,18.06],[16.24,5.41],[19.4,-5]],
      base:'91cde7',foot:'496890',top:'f4fafb',lo:'367096',shape:.62,lip:.846,slope:6.73
    },
    window:{
      inner:[[-7.3,-6],[-7.71,0],[-7.24,2.21],[-7.6,4.43],[-6.6,7.6],[-4.2,10.72],[-1.9,11.23],
        [.22,11.12],[2.72,10.8],[4.83,9.47],[6.74,7.21],[7.37,5.3],[7.74,3.27],[7.85,.42],[7.88,-6]],
      outer:[[-17.8,-6],[-15.81,1.6],[-15.33,9.4],[-14.57,14.57],[-14.34,18.42],[-9.92,17.61],[-7.01,15.63],
        [-3.98,15.39],[.17,14.43],[4.74,13.42],[8.62,11.85],[12.48,12.12],[14.97,7.49],[15.21,2.01],[18.47,-6]],
      base:'bd6231',foot:'6c2c1b',top:'f2a353',lo:'863717',shape:.76,lip:.68,slope:3.31
    }
  };
  function curve(path,t){
    const i=min(13,floor(t)),u=t-i;
    const a=path[max(0,i-1)],b=path[i],c=path[i+1],d=path[min(14,i+2)];
    const start=.37*u*(1-u)**2,blend=u*u*(3-2*u),end=.37*(1-u)*u*u;
    const axis=k=>fround(b[k]+(c[k]-a[k])*start+(c[k]-b[k])*blend+(b[k]-d[k])*end);
    return [axis(0),axis(1)];
  }
  function portal(m,key){
    const ice=key==='ice',chalk=key==='chalk';
    const {inner,outer,base,foot,top,lo,shape,lip,slope}=profiles[key];
    const signed=x=>(x<0?-1:1)*abs(x)**shape;
    const div=m.count(1,2,3),sides=m.count(8,14,20);
    function shell(t,a,p,q){
      const s=sin(a),w=.5-.5*signed(cos(a));
      let x=fround(p[0]+(q[0]-p[0])*w),y=fround(p[1]+(q[1]-p[1])*w);
      let span=2.24+.83*cos(t*.77)+.71*abs(t-7)/7+.42*sin(t*1.41);
      if(chalk)span+=.43+.75*sin(t*.71);
      if(ice)span+=.51;
      let z=-signed(s)*span+1.6*sin(.47*t+.35);
      const seam=.16*cos(3.13*t+a)+.11*sin(t*2.7+a*3);
      const cleft=max(0,cos(t*3.23+.46*s))**10,rim=w*w*clamp((y-2)/4);
      // Fractures break the shoulder while the opening keeps its clearance.
      y+=rim*((ice ? .62 : .91)*sin(t*2.7+.61*s)-1.61*cleft);
      z+=rim*(.76*sin(t*2.11+a)-1.04*cleft)*s;
      if(chalk){
        const bed=y-.36*x+.18*z;
        x+=.24*sin(bed*2.1)+seam;
        y+=.13*cos(x*2.9+z)+.11*sin(1.37*z);
        z+=.36*cos(2.5*x+.8*y)+.24*sin(4.72*x+1.18*y)+seam+.18*sin(2.41*bed);
      }else if(ice){
        x+=.31*sin(.82*y-.81*z)+seam;
        y+=.27*cos(1.57*x+z*.84)+.16*sin(z*1.66);
        z+=.26*sin(2.68*x-.35*y)+seam;
      }else{
        x+=.23*sin(2.14*y+.24*x)+.13*cos(3.1*y)+seam;
        y+=.16*sin(.7*x+.94*z)+.09*sin(3.77*z);
        z+=.37*sin(y*1.93+.26*x)+.32*sin(x*2.1)+seam;
      }
      return {point:[x,y,z],w,cleft};
    }
    let prev=null;
    for(let j=0;j<=14*div;j++){
      const t=j/div,p=curve(inner,t),q=curve(outer,t),row=[];
      for(let i=0;i<sides;i++){
        const {point,w,cleft}=shell(t,i*tau/sides,p,q),[x,y,z]=point;
        const color=mix(mix(foot,base,clamp((y+1.1)/5.7)),lo,.52*(1-w)**4);
        const vein=sin(1.38*x+.44*y)+.83*cos(z*2.1+y*(chalk?1.71:3.48));
        const factor=.91+.094*vein-.19*w*cleft;
        const crest=clamp((w-lip)*slope)*clamp((y-3.1)/4);
        const paint=mix(tint(color,factor),tint(top,.94+.061*vein),crest);
        row.push(m.point(point,paint,ice&&crest<.68?GLASS:ROCK));
      }
      if(prev)m.wall(prev,row);else m.cap(row,true);
      prev=row;
    }
    m.cap(prev);

    // Alternate buttresses along the two feet of the arch.
    for(let j=0;j<m.count(3,6,9);j++){
      const side=j%2?-1:1,x=side*(11.97+1.29*(j%4)+1.2*sin(j*2.31));
      const z=(j%3===2?1:-1)*(2.91+1.64*sin(j*1.7));
      const height=chalk?7.11+3.06*side+5.46*cos(1.36*j):
        ice?9.41+4.46*sin(j*2.19)+1.77*side:8.29-2.37*side+2.42*cos(2.61*j);
      const h=max(3.6,height)*(j>5 ? .59 : 1),r=2.4+.84*cos(2.9*j);
      const layers=[[-7.3/h,1.55,.59,foot],[.01,1.37,.68,foot],[.21,1.11,.82],
        [.29,.91,.93],[.71,1,.92],[.96,.75,.98],[1,.57,.99,top]];
      const rows=m.lod===2?layers:(m.lod?[0,1,2,4,5,6]:[0,1,4,6]).map(i=>layers[i]);
      m.rock([x,-.21,z],r,h,r*1.12,rows,m.count(5,7,9),base,ice?GLASS:ROCK,j*2.29,.19,-.61*side);
    }
    if(ice){
      for(let i=0;i<m.count(3,11,22);i++){
        const t=4.61+5.66*((i*.618+.067)%1);
        const ceiling=shell(t,.052+.37*sin(2.1*i),curve(inner,t),curve(outer,t)).point;
        const p=add(ceiling,[0,.53,0]),h=.93+.77*sin(1.74*i)**2+1.46*cos(i*.91)**6;
        m.tube([p,add(p,[.15,-h,.082])],[.12+.19*sin(i*.94)**2,.012],m.count(3,4,5),'ceeff8',GLASS,'58add5');
      }
    }else{
      for(let i=0;i<m.count(0,3,7);i++){
        const x=(i%2?1:-1)*(14.25+3.9*sin(i*1.29)),z=-4.71-2.83*sin(i*2.43),k=.97+.47*cos(i*4.78);
        m.rock([x,-.42,z],1.81*k,1.41*k,1.32*k,[[-4.3,1.29,.49],[.31,1,.83],[1,.56,.99]],
          m.count(4,5,7),lo,ROCK,i,.28);
      }
    }
  }

  // Each rock profile stores height, radius, value and optional bedding colour.
  const beds={
    mesa:[[-.39,1.42,.51],[.04,1.21,.69],[.18,1.02,.86],[.34,.79,.78,'91402c'],[.42,.79,.93,'c96a44'],
      [.49,.70,.74],[.63,.62,.94,'bd7647'],[.71,.61,.77,'9a482f'],[.78,.68,.9,'c68457'],[.93,.65,1.01],[1,.49,1.09,'f3ae74']],
    salt:[[-.41,1.21,.63],[.25,1.07,.75],[.77,.92,.89,'e6b795'],[.82,.81,1.11],[.96,.83,1.02],[1,.63,1.1,'fff8e9']],
    basalt:[[-.53,1.29,.43],[.16,1.08,.64],[.33,1.04,.81],[.77,.92,.79],[.91,.97,.88],[.96,.91,.96],[1,.78,1.21,'888a7f']],
    serac:[[-.56,1.48,.47],[.03,1.07,.62],[.31,.91,.77,'6c9eb6'],[.39,.97,.86],[.76,.71,.92],
      [.89,.78,1.01,'b7dbed'],[.965,.64,1.09,'deeaf2'],[1,.51,1.18,'f0f9ff']],
    slate:[[-.62,1.24,.47],[.07,1.11,.68],[.29,.97,.81],[.38,.93,.97],
      [.46,.79,.69],[.71,.8,.93],[.84,.72,.83,'646f70'],[1,.39,1.07,'aba99c']]
  };
  function crag(m,key){
    const mesa=key==='mesa',salt=key==='salt',basalt=key==='basalt',shale=key==='slate',snow=key==='serac';
    const col=salt?'e2d9c8':snow?'97c6dc':mesa?'ad5532':basalt?'475156':'80807b';
    const full=beds[key],layers=m.lod?full:[full[0],full[floor(full.length/2)],full[full.length-1]];
    if(basalt){
      // The supporting dome reaches below the water at every resolution.
      const rows=[[-1.28,1.24,.41],[.24,1.11,.61],[.89,.58,.74],[1,.32,.94,'7b8264']];
      for(let i=0;i<m.count(1,2,4);i++){
        const a=i*2.39,k=1/(1+i*.36);
        m.rock([cos(a)*i*1.81,-.12,sin(a)*i*1.74],5.41*k,3.98*k,4.87*k,rows,
          m.count(7,11,15),'474f53',ROCK,a,.24,-.17);
      }
    }
    const count=basalt?m.count(6,14,25):salt?m.count(4,8,11):m.count(3,4,6);
    const sides=basalt?6:salt?4:m.count(7,mesa?9:10,15);
    for(let j=0;j<count;j++){
      const a=j*2.399,d=sqrt(j);
      let rx,rz,h,x,z;
      if(basalt){
        rx=1.09+.18*cos(j*3.47);rz=.94+.2*sin(j*2.11);
        h=max(1.41,9.21-1.6*d+2.17*cos(j*2.3)+1.55*sin(a)+1.08*sin(a*.53));
        x=cos(a)*d*1.17;z=sin(a)*d*1.22;
      }else if(salt){
        rx=.75/(1+.24*d);rz=rx*(.58+.21*cos(j*3.1)**2);h=1.79/(1+.34*d)+.48*cos(j*3.2);
        x=cos(a)*d*.56;z=sin(a)*d*.50;
      }else{
        rx=(mesa?7.1:4.81)/(1+.57*d);rz=rx*(.71+.31*sin(a*4.4)**2);
        h=(mesa?26:16)/(1+.38*d)*(1+.24*sin(j*4.38));
        x=cos(a)*d*(mesa?4.42:2.71);z=sin(a)*d*(mesa?3.92:3.14);
      }
      if(snow||shale){rx*=.84+.19*sin(a*1.81);rz*=.94+.23*cos(a*3.56);h*=.86+.31*cos(j*3.7+.53)}
      if(mesa){h*=.89+.14*cos(a*1.61);rz*=1+.26*sin(a+.81)}
      if(shale){rx*=1.14;h*=.79+.15*sin(a+1.17)}
      const rows=j?layers.map(row=>{
        const copy=row.slice();copy[1]*=1+.071*sin(14*row[0]+j);return copy;
      }):layers;
      const yaw=basalt ? .18+.06*sin(j) : a+.29*sin(j*.47);
      const lean=basalt ? -.32+.25*cos(a) : salt ? .87*cos(a) : (snow||shale) ? .58*cos(a*.41+1.14) : .26*cos(a);
      m.rock([x,-.18,z],rx,h,rz,rows,sides,tint(col,.91+.11*cos(j*2.4)),salt||snow?GLASS:ROCK,
        yaw,basalt||salt ? .046 : mesa ? .12 : .16,lean,key);
    }
    if(shale)for(let i=0;i<m.count(0,3,7);i++){
      const x=sin(i*2.31)*3.96;
      m.rock([x*.78,-.31,-2.16],1.11,2.34+.87*sin(i*2.5),1.46,
        [[-.47,1.09,.53],[.31,1,.75],[.81,.8,.97],[1,.44,1.16]],6,'7b827b',ROCK,.26+i*.12,.11,-.36,'slate');
    }
  }

  function cap(m){
    const ps=[[.01,-1.34,.42],[-.39,1.18,.13],[.23,4.83,0],[.87,7.44,-.13],[.91,9.13,-.37]];
    m.tube(ps,[1.34,.72,.38,.83,1.36],m.count(6,10,14),'473653',BARK,'dcc4eb',.28);
    const p=ps[4],first=m.v.length,lobes=m.count(13,24,44);
    m.rock(p,4.96,2.58,4.52,[[-.52,.17,.89,'dbc0ed'],[-.21,.78,.95,'e6b3f6'],[-.075,.97,1.04,'e697ed'],
      [0,1,1.11,'ffc1ed'],[.14,.93,.91],[.39,.8,.89],[.69,.58,.99],[.91,.34,1.14],[1,.08,1.16,'7450aa']],
      lobes,'8052a6',SPORE,.5,.068,-.17);
    for(let i=first;i<m.v.length;i++){
      const q=sub(m.v[i],p),a=(i-first)*tau/lobes+.5,d=sqrt(q[0]*q[0]+q[2]*q[2])*.22;
      q[1]+=d*(.43*sin(a*3)+.19*sin(a*9)+.097*cos(a*14)-.48*sin(a+.7));
      q[0]+=d*.26*cos(a*4.1);
      m.v[i]=add(q,p);
      m.c[i]=tint(m.c[i],.78+.15*sin(a*7+d)+.11*sin(a*13-d)+.23*d);
    }
    // Attach each gill to a vertex on the sculpted lip.
    for(let j=0;j<m.count(0,12,24);j++){
      const a=j*tau/m.count(1,12,24)+.57,lip=m.v[first+lobes*2+j],fork=m.v[first+lobes+j];
      m.tube([add(p,[0,-1.27,0]),sub(fork,[0,.17,0]),lip],[.161,.094,.035],3,'633c85',SPORE,'dea7e8');
      if(j%3===0)m.tube([fork,add(fork,[.26,-1.61+.84*sin(a*7),0])],[.054,.031],4,'bc8eca',SPORE,'7ccccd');
    }
  }

  function coral(m){
    m.rock([0,0,0],1.42,.66,1.12,[[-1,1,.65],[.46,.93,.91],[1,.41,1]],m.count(5,7,10),'b8754e',REEF,.71,.26);
    for(let i=0;i<m.count(4,8,12);i++){
      const a=i*2.399,d=[cos(a),0,sin(a)],n=[sin(a),0,-cos(a)];
      const q=add(mul(d,1.17+.54*sin(3.41*i)),[0,1.21+.32*cos(i),0]);
      const v=add(add(q,mul(d,.19)),[0,.95+.68*sin(i*.88),0]);
      m.tube([[0,.37,0],q,v],[.32,.19,.085],m.count(3,4,5),'972f24',GREEN,'ff9656',.18);
      for(let k=0;k<m.count(0,2,4);k++){
        const p=lerp(q,v,k*.21),f=k%2?1:-1;
        const r=add(add(add(p,mul(n,f*(.38+.17*sin(a+1.93*k)))),mul(d,.13*cos(k))),[0,.31,0]);
        const shoot=add(add(add(r,mul(n,f*.11)),mul(d,.19*sin(i+k))),[0,.49+.18*sin(i*3+k),.04]);
        m.tube([p,r,shoot],[.112,.09,.041],4,'c84c2e',GREEN,'ffca8c');
        if(m.lod===2&&k%2)m.tube([r,add(add(r,mul(n,.31*f)),[.03,.37+.11*cos(i),0])],
          [.074,.039],4,'ed6854',GREEN,'ffa278');
      }
    }
  }

  function garden(m){
    const rows=[[-.91,1.25,.46],[.17,.95,.77],[.48,.91,.89],[.69,.72,.72],[.79,.76,.93],[.94,.56,1.07],[1,.33,1.17]];
    m.rock([0,.64,0],3.29,4.17,2.8,m.lod?rows:rows.filter((_,i)=>!(i%2)),m.count(7,11,14),
      '746e58',REEF,.18,.21,-.13,'reef');
    const colors=['d88935','c94c44','ce8075','f69c4e'];
    for(let j=0;j<m.count(4,9,16);j++){
      const a=j*2.399,h=4.26*(1-(j*5%16)/16)+.31,d=2.92-.361*h,p=[d*cos(a),h,d*sin(a)];
      const spread=.97+.38*cos(1.7*j)**2;
      m.rock(p,spread,.24+.11*sin(a)**2,1.13,[[-1.07,.33,.41],[-.11,1,.79],[.28,.92,1.24],[.64,.19,1.07]],
        m.count(5,8,11),colors[j%4],GREEN,a,.25);
      if(j%4===0)m.socket(p,.78,'fan',a);
    }
  }

  UBSculpt.register(['ice','chalk','window'],portal);
  UBSculpt.register(['mesa','basalt','serac','slate','salt'],crag);
  UBSculpt.register(['jellycap'],cap);
  UBSculpt.register(['antler'],coral);
  UBSculpt.register(['tables'],garden);
})();
