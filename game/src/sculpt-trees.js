// Tree and fern profiles in metres, Y up. Growth points are attached to the
// actual branch segments at each detail level, including the coarsest ones.
(()=>{
  'use strict';
  const {tint,mix,add,sub,mul,lerp,cross,unit}=UBSculpt;
  const {sin,cos,exp,min,max,floor,PI}=Math;
  const BARK=1,GREEN=3,sides=[-1,1];
  const radial=a=>[cos(a),0,sin(a)];
  const lateral=d=>[-d[2],0,d[0]];
  const lift=(p,h)=>[p[0],p[1]+h,p[2]];

  // A split nurse log, with moss beds embedded in its fluted upper surface.
  function bough(m){
    const span=m.count(10,18,26),path=[],radii=[];
    function spine(f){
      const t=PI*f;
      return [-9.35*cos(t)+.4*sin(3*t),-2+10.55*sin(t)**.86+.29*sin(5*t)+.87*sin(2*t),
              .82*sin(2*t)+.32*sin(6*t)];
    }
    function radius(f){
      const bump=(f-.28)*10;
      return 1.15+.72*cos(f*PI)**4+.16*sin(f*16+.4)+.42*exp(-bump*bump);
    }
    for(let i=0;i<=span;i++){
      path.push(spine(i/span));
      radii.push(radius(i/span));
    }
    m.tube(path,radii,m.count(6,11,17),'773821',BARK,'a25830',.19,.97,.45);
    for(const side of sides){
      const p=spine(side<0?.14:.86);
      for(let k=0;k<m.count(1,2,4);k++){
        const x=side*(8.4+.58*k);
        m.tube([p,[x,.44,k%2*1.35-.74],[x+side*(1.71+k*.24),-2.36,(k%2?1:-1)*(1.2+k*.64)]],
               [.71,.81,.21],m.count(4,6,8),'77391f',BARK,'4d2619',.16);
      }
    }
    const ribs=m.count(0,4,6),steps=m.count(0,7,11),zAxis=[0,0,1];
    for(let i=0;i<ribs;i++){
      const a=i*2.39,points=[],widths=[];
      for(let j=0;j<=steps;j++){
        const f=.076+.848*j/steps,phi=a+.14*sin(16*f+a);
        const tangent=unit(sub(spine(f+.004),spine(f-.004)));
        const across=unit(cross(tangent,zAxis));
        const offset=add(mul(across,cos(phi)),mul(zAxis,sin(phi)));
        points.push(add(spine(f),mul(offset,.89*radius(f))));
        widths.push(.13+.037*sin(i+.44*j));
      }
      m.tube(points,widths,4,'592815',BARK,'a55128',.15);
    }
    const beds=m.count(4,9,15);
    const moss=[[-1,.74,.53],[.17,1,.79],[.62,.86,1.04],[1,.42,1.19]];
    for(let j=0;j<beds;j++){
      const f=.215+.57*(j+.45)/beds,p=spine(f);
      p[1]+=radius(f)*(.67+.074*cos(j*2.7));
      p[2]+=.47*sin(j*4);
      m.rock(p,1.22+.32*cos(j),.46+.21*cos(18*f),1.09+.21*cos(4.7*j),moss,m.count(4,5,7),'61792e',GREEN,f*3,.27);
      m.socket(add(p,[0,.19,-.46]),.83+.28*sin(j),'fern',j*.83);
      if(!m.lod)continue;
      if(j%2===0)m.socket(add(p,[0,.23,.55]),.72+.41*sin(j),'fern',j*2.39);
      else for(let k=0;k<m.count(0,1,2);k++){
        const x=.34*k,q=add(p,[x+.21*cos(j*k),-.73,-1.25]);
        const tip=add(q,[.15*sin(j),-1.13-.73*sin(j*2.28+k*1.77),-.12]);
        m.tube([add(p,[x,0,-.6]),q,tip],[.049,.046,.008],3,'77822e',GREEN,'3c6019');
        m.socket(q,.58,'veil',j*1.83);
      }
    }
    for(const [f,az] of [[.29,.83],[.68,-.46]]){
      const p=spine(f),q=add(p,[az*1.7,1.68,az*1.6]);
      m.tube([p,q,add(q,[.15,1.09,.55])],[.59,.31,.16],m.count(4,7,9),'643620',BARK,'ae7544',.16);
    }
  }

  function fern(m){
    const n=m.count(0,8,15);
    for(let i=0;i<m.count(4,6,8);i++){
      const d=radial(i*2.399),side=lateral(d),height=.84+.26*cos(i*4.3);
      const bend=2.03+.86*cos(i*1.41);
      function mid(t){
        const p=lift(mul(d,t*t*.76+.41*t),height*sin(t*bend)+.079*t);
        return add(p,mul(side,.219*t*t*sin(i)));
      }
      if(!m.lod){
        m.blade([0,.4,.77,1].map(mid),[.016,.134,.097,.012],side,'334e17','aabe38');
        continue;
      }
      const stem=[],widths=[];
      for(let j=0;j<=n;j++){
        stem.push(mid(j/n));
        widths.push(.022-.016*j/n);
      }
      m.blade(stem,widths,side,'436023','b4bf3a');
      for(let j=1;j<=n;j++){
        const t=.11+.85*j/n,k=min(n-1,floor(t*n)),p=lerp(stem[k],stem[k+1],n*t-k);
        const width=(.036+.22*sin(t*PI)**.77)*(1+.194*sin(i*8+j*4.4));
        const along=unit(sub(mid(min(1,t+.04)),p));
        const base=mix('3d601b','819e1d',t),tip=mix('73962b','cfde56',t*.81);
        const w=(m.lod===1?.052:.036)*(1-.69*t**5);
        for(const s of sides){
          const end=lift(add(add(p,mul(side,s*width)),mul(along,.052+.129*t)),.023+.046*sin(j*.91+i));
          m.blade([sub(p,mul(side,s*.008)),lift(lerp(p,end,.37),.027),lift(lerp(p,end,.68),.025),end],
                  [w*.43,w,w*.64,.003],along,base,tip);
        }
      }
    }
  }

  function bole(m){
    const profile=[[-.098,1.48,.46],[0,1.39,.63],[.069,1.07,.89],[.26,.87,1],[.67,.62,.93],[.9,.35,1],[1,.18,1.14]];
    m.rock([0,0,0],2.4,39,2.2,profile,m.count(7,13,23),'934929',BARK,.22,.144,.43);
    for(let i=0;i<m.count(3,6,10);i++){
      const d=radial(i*2.399);
      m.tube([add(mul(d,1.38),[.37,5.9+1.6*sin(i*3),0]),lift(mul(d,2.33),1.21),
              mul(d,3.55),lift(mul(d,4.4+.78*cos(i*3)),-1.93)],
             [.44,.73,.47,.18],m.count(3,6,8),'874120',BARK,'4d2a18',.14);
    }
    for(let i=0;i<m.count(5,9,14);i++){
      const a=2.4*i,f=.43+.53*((i*5)%14)/14,d=radial(a),side=lateral(d);
      const base=[f*.94,f*39,0],reach=(4.1+2.6*cos(i*4.1)**2)*(1-.55*f);
      const q=lift(add(base,mul(d,reach)),.91+.49*sin(i*1.83));
      const branch=lift(add(lerp(base,q,.51),mul(side,.56*cos(a*3.1))),-.27);
      m.tube([base,branch,q],[.42,.19,.037],m.count(3,4,6),'723d22',BARK,'563822');
      m.socket(q,2.8-1.01*f,'crown',a);
      if(m.lod){
        const fork=lift(add(add(branch,mul(side,1.09+.66*sin(i))),mul(d,.99)),.66+.54*cos(i));
        m.tube([branch,lift(lerp(branch,fork,.48),-.23),fork],[.168,.087,.027],3,'753c25',BARK,'3f301d');
        m.socket(fork,1.66-.47*f,'crown',a+1.23);
      }
    }
    m.socket([.97,38.82,0],1.43,'crown',.66);
  }

  function broad(m,kind){
    const stilt=kind==='mangrove',willow=kind==='willow'||stilt,pale=kind==='aspen';
    const h=willow?10:14.8,bark=pale?'e0dabb':willow?'62442b':'623925',radius=pale?.24:.76;
    const ages=[0,.19,.42,.67,.91];
    const joints=ages.map(t=>[sin(t*5)*(pale?.23:.86)+t*.7,h*t+.1+(stilt?1.66:0),cos(t*6)*.45-.45]);
    function seat(f){
      for(let i=0;i<ages.length-1;i++){
        if(f<=ages[i+1])return lerp(joints[i],joints[i+1],(f-ages[i])/(ages[i+1]-ages[i]));
      }
      return joints[joints.length-1];
    }
    const trunk=stilt?joints:[[0,-1.85,0],...joints];
    const girth=stilt?[1,.93,.64,.36,.15]:[1.54,1.18,.86,.61,.39,.11];
    m.tube(trunk,girth.map(v=>radius*v),m.count(5,8,12),bark,BARK,bark,.16);
    if(!willow&&m.lod){
      for(let i=0;i<m.count(0,3,6);i++){
        const a=i*2.399,run=mul(radial(a),radius);
        m.tube([add(seat(.063+.044*cos(a)**2),mul(run,.72)),add(seat(0),mul(run,1.3)),lift(mul(run,1.93+.47*sin(a)),-.55)],
               [radius*.36,radius*.48,radius*.123],m.count(3,4,5),bark,BARK,'59422b',.17);
      }
    }
    if(willow){
      for(let j=0;j<m.count(4,7,11);j++){
        const a=j*2.399,d=radial(a),p=seat(.12+.1*sin(a)),q=mul(d,2.3+1.5*sin(j*.8)**2);
        const top=lift(mul(q,.55),stilt?2.1:.61),ankle=lift(q,.24),foot=lift(mul(q,1.06),-2.42);
        if(m.lod){
          const bend=add(add(lerp(top,ankle,.56),mul(d,.27)),[.15*sin(a),.24,.11*cos(a)]);
          m.tube([p,top,bend,ankle,foot],[.44,.28,.19,.15,.13],m.count(3,4,6),bark,BARK,'39271a',.19);
        }else m.tube([p,top,ankle,foot],[.44,.27,.15,.13],3,bark,BARK,'39271a',.19);
        if(stilt&&m.lod){
          const stem=add(add(mul(q,1.44),mul(d,.56)),[-.62,-1.84,.61]);
          m.tube([top,add(stem,[.31,2,0]),stem],[.23,.12,.079],4,bark,BARK,'442918');
        }
      }
    }
    for(let i=0;i<m.count(6,10,14);i++){
      const a=i*2.399,f=.24+.57*((5*i)%14)/14,d=radial(a),side=lateral(d);
      const r=(willow?5.4:pale?3.15:4.93)*(1-.57*f),p=seat(f);
      const q=lift(add(p,mul(d,r)),h*(.12+.14*cos(a)**2));
      const elbow=lift(add(lerp(p,q,.56),mul(side,.71*cos(a))),willow?.39:-.46);
      let last;
      if(m.lod){
        const first=lift(sub(lerp(p,elbow,.48),mul(side,.19*sin(i))),willow?.147:-.13);
        last=lift(add(lerp(elbow,q,.51),mul(side,.13)),.21*cos(i));
        m.tube([p,first,elbow,last,q],[radius*.44,radius*.33,radius*.21,radius*.12,.028],m.count(3,3,5),bark,BARK,bark,.12);
      }else m.tube([p,elbow,q],[radius*.44,radius*.22,.043],3,bark,BARK,bark,.14);
      m.socket(q,pale?1.22:1.94,kind,a);
      if(!m.lod)continue;
      const end=lift(add(elbow,mul(side,1.81*sin(1.42*i+.8))),1.19+.44*cos(2*i));
      m.tube([elbow,add(lerp(elbow,end,.53),mul(d,.27)),end],[radius*.205,radius*.096,.018],3,bark);
      m.socket(end,pale?.93:1.34,kind,a+.88);
      if(m.lod===2&&i%2===0){
        const bud=lift(add(sub(last,mul(side,.86)),mul(d,.36)),.47+.41*cos(i));
        m.tube([last,bud],[radius*.089,.014],3,bark);
        m.socket(bud,pale?.71:.91,kind,a-1.23);
      }
    }
    m.socket(joints[joints.length-1],1.65,kind,0);
  }

  function palm(m){
    const top=[1.37,8.84,-.86],fronds=m.count(6,11,15),n=m.count(0,5,10);
    m.tube([[0,-1.31,0],[.29,1.12,-.14],[.32,3.54,-.58],[.75,6.43,-.77],top],
           [.61,.36,.24,.21,.37],m.count(5,8,12),'694125',BARK,'885528',.11);
    for(let i=0;i<fronds;i++){
      const d=radial(i*2.399),side=lateral(d),length=2.85+.48*cos(i*4.3);
      const age=i/(fronds-1),row=[];
      for(let j=0;j<=5;j++){
        const t=j/5,y=(.87+.37*cos(i)+.93*age)*sin(2.84*t)+(2.26*age-1.78)*t*t;
        const p=add(top,mul(d,length*t));
        row.push(lift(add(p,mul(side,t*t*.36*cos(i*1.43))),y));
      }
      m.blade(row,[.089,.14,.12,.095,.064,.012],side,'455722','9baf42');
      for(let j=0;j<n;j++){
        const t=.12+.80*j/n,segment=floor(5*t);
        const origin=lerp(row[segment],row[segment+1],5*t-segment);
        const shaft=add(origin,mul(d,.24+.37*t)),width=.72*sin(PI*t)**.66;
        for(const k of sides){
          const q=lift(add(shaft,mul(side,k*width)),-(.34+.21*cos(j*2.1+k)));
          m.blade([origin,q],[.129,.009],d,'475a20','839439');
        }
      }
    }
  }

  // Snow sits on radial fans, tapering with the diameter of each branch.
  function spire(m){
    m.tube([[0,-2.1,0],[0,7,0],[.3,15.2,.19]],[.57,.32,.067],m.count(5,7,9),'473328',BARK);
    const n=m.count(16,34,52);
    for(let j=0;j<n;j++){
      const f=j/(n-1),h=2.1+12.96*f,r=((1-f)**.65*3.87+.34)*(.97+.21*cos(j*4.3));
      const p=lift(mul([.3,0,.19],max(0,(h-7)/8.2)),h);
      const a=j*2.399,d=radial(a),side=lateral(d);
      const b=lift(add(p,mul(d,r*.61)),-.28*r),tip=lift(add(p,mul(d,r)),-.23*r);
      m.tube([p,b,tip],[.18,.13,.021],3,'264331',BARK,'3f6344');
      m.socket(b,r*.59,'spruce',a);
      if(!m.lod)continue;
      const depth=.14+r*.094;
      m.tube([lift(p,.37),lift(b,.13),lift(tip,.044)],[depth*.75,depth,.021],m.count(3,4,6),
             '8aacc9',GREEN,'f0f7ff',.33,1.54);
      for(const k of sides){
        const q=add(lerp(b,tip,.13),mul(side,k*r*.32));
        m.blade([add(p,mul(d,.27)),add(b,mul(side,.26*k)),q],[.07,.27*r,.02],side,'38534a','456757');
      }
    }
    m.socket([.3,15.03,.19],.87,'spruce',2.4);
  }

  function cane(m){
    const n=m.count(5,8,11);
    for(let i=0;i<m.count(4,6,8);i++){
      const a=i*2.399,d=radial(a),height=12.9+2.84*cos(2.42*i+.43)+1.4*sin(1.37*i);
      const lean=2.27+1.53*sin(i*1.71),radius=.143+.047*cos(i*2.71);
      function mid(t){
        return add(mul(d,.73+.29*sin(1.3*i)+1.7*t*t),
                   [lean*t*t+.36*t,height*(t-.047*t**4),-.91*t+.43*sin(2*t+i)]);
      }
      // The first segment extends below the ground, so joint j is at j+1.
      const nodes=[],radii=[];
      for(let j=-1;j<=n;j++){
        nodes.push(mid(j/n));
        radii.push(radius*(1-.79*(j/n)**2));
      }
      m.tube(nodes,radii,m.count(4,5,6),tint('486126',.77+.28*cos(i)),GREEN,'93a447',.037);
      if(m.lod){
        for(let j=1;j<n;j++){
          const t=j/n,w=radius*(1-.79*t*t);
          m.tube([mid(t-.005),nodes[j+1]],[w+.018,w+.009],4,'bcad60',GREEN,'637421');
        }
      }
      for(let j=0;j<m.count(1,3,4);j++){
        const f=1-.145*j,knot=min(n-1,floor(f*n));
        const p=lerp(nodes[knot+1],nodes[knot+2],f*n-knot),b=a+2.33*j+.29*i;
        const q=lift(add(p,mul(radial(b),.6+1.25*sin(i+j*3.71)**2)),.41+.3*cos(i+j));
        m.tube([p,q],[.058,.014],3,'7d942e',GREEN);
        m.socket(q,1.58+.33*cos(1.47*i+j*1.21),'bamboo',b);
        if(j===0)m.socket(p,1.38,'bamboo',b+1.83);
      }
    }
  }

  UBSculpt.register(['heartArch'],bough);
  UBSculpt.register(['swordFern'],fern);
  UBSculpt.register(['matriarch'],bole);
  UBSculpt.register(['aspen','maple','willow','mangrove'],broad);
  UBSculpt.register(['datePalm'],palm);
  UBSculpt.register(['fir'],spire);
  UBSculpt.register(['bamboo'],cane);
})();
