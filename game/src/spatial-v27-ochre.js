/* Ochre Gorge: weathered, ground-rooted rock windows where joints crossed a
 * resistant caprock. Photo study: Bryce Wall of Windows/Natural Bridge and
 * the alternating sandstone layers of the Colorado Plateau; no imagery used. */
(() => {
  const TAU=Math.PI*2, mix=(a,b,t)=>a+(b-a)*t, scale=(a,f)=>a.map(v=>v*f);
  const clay=[.525,.311,.195],iron=[.632,.344,.198],sand=[.742,.543,.357],
    soot=[.425,.239,.157],pale=[.706,.510,.334],dust=[.584,.404,.268],
    stem=[.294,.282,.181],gray=[.342,.364,.266],sage=[.465,.487,.366];
  const ramp=(a,b,f)=>a.map((v,i)=>mix(v,b[i],f));
  const strata=[soot,clay,iron,pale,clay,iron,soot,pale,sand,clay];
  const bank=uNaturalBank();
  function frame(z,x,seed,valley=false){
    const r=stream(seed),side=x<0?-1:1;
    const h=(valley?16.5:8.8)*(1+r()*.49),w=(valley?9.0:3.85)*(1+r()*.53);
    // More crosswise than parallel: visible from the approaching trail, but
    // yaw varies with sediment orientation and never pushes the fin onto tread.
    const skew=.29+.35*r(),taper=.17+r()*.19;
    return {z,x,side,h,w,skew,taper,seed,drift:(r()-.47)*.33,cut:.37+r()*.16};
  }
  function position(index,seed){
    const band=Math.floor(index/12),r=stream(seed^Math.imul(band+233,0x4ca9034d));
    const selected=band*12+Math.floor(r()*12);if(index!==selected)return null;
    if(r()<.24)return null;
    const z=index*16+6+r()*4,side=r()<.44?-1:1;
    const edge=side<0?12.60:Math.max(12.60,uTrailCreek(z)[1]+5.1);
    return frame(z,side*(edge+r()*5.4),Math.floor(r()*4294967296)|0);
  }
  const quad=(m,a,b,c,d,ca,cb,cc,cd,mat=7)=>m.tri(a,b,d,mat,ca,cb,cd).tri(b,c,d,mat,cb,cc,cd);
  function erosionWindow(m,a,grade,sample){
    // Full profiles include cut mouths and the inside wall of the opening.
    // Far mesh uses the same center, real open topology and overall bounds.
    const r=stream(a.seed),n=grade===2?27:grade===1?18:12,k=grade===2?6:grade===1?4:2;
    const yaw=-a.side*a.skew,dx=Math.sqrt(1-yaw*yaw),dz=yaw,rot=.39+.18*r(),wiggle=r()*TAU;
    const rootHeight=sample(a.z,a.x)[1];
    const holeHeight=.528+.07*r(),holeWidth=a.cut,holeTilt=(r()-.44)*.17;
    const front=[],rear=[],cols=[],lo=[],hi=[];
    const field=(along,thick)=>{
      const x=a.x+along*dx-thick*dz,z=a.z+along*dz+thick*dx;
      const p=sample(z,x);
      p[1]=mix(p[1],rootHeight,.25);return p;
    };
    for(let j=0;j<n;j++){
      const angle=(j/n)*TAU+.038*Math.sin(j/3.2+rot),s=Math.sin(angle),c=Math.cos(angle);
      const rib=.050*Math.sin(angle*5.0+wiggle)+.028*Math.cos(angle*11+wiggle*.40);
      const innerX=(c*(holeWidth+rib)*a.w+s*holeTilt*a.w)+a.drift*a.w*.22;
      const innerY=holeHeight+s*(.265+rib*.35)+c*holeTilt*.44;
      const sx=(c<0?-1:1)*Math.pow(Math.abs(c),.66),sy=(s<0?-1:1)*Math.pow(Math.abs(s),.68);
      const outerX=(sx*(.82+.125*Math.sin(angle*2.7+wiggle)+rib)+sy*.13+a.drift)*a.w;
      const outerY=.44+sy*(s<0?.55:.563)+.065*Math.cos(angle*2.52+wiggle)+rib*.51;
      const profile=[[],[]],colors=[];
      for(let i=0;i<=k;i++){
        const f=i/k,along=mix(innerX,outerX,f),
          ty=mix(innerY,outerY,f),foot=s<-.35&&f>.75?(f-.75)*1.12*(1+s*.33):0,
          erosion=(.81+rib*1.5+.22*Math.max(0,c))*(.50+.33*f)*a.taper*a.w,
          bump=Math.sin(ty*31+along*.48+wiggle)*a.h*.018*f;
        const p=field(along,-erosion),q=field(along+a.drift*.27*a.w,erosion*(1.09+.13*c));
        // Fluting follows both faces into sheltered strata, with the cap's
        // resistant upper shoulder retained at every visible LOD.
        const gully=Math.max(0,Math.sin(angle*7+wiggle)-.44)*Math.sin(f*Math.PI);
        const y=(ty-foot-.028*gully)*a.h+bump;
        p[1]+=y;q[1]+=y-mix(.03,.4,f);
        if(f===1&&s<-.1){p[1]=Math.min(p[1],sample(a.z+along*dz-erosion*dx,a.x+along*dx+erosion*dz)[1]-.08);q[1]=Math.min(q[1],sample(a.z+(along+a.drift*.27*a.w)*dz+erosion*(1.09+.13*c)*dx,a.x+(along+a.drift*.27*a.w)*dx-erosion*(1.09+.13*c)*dz)[1]-.08);}
        profile[0].push(p);profile[1].push(q);
        const band=Math.max(0,ty+.056*Math.sin(angle+wiggle)+along*.003)*8.7,ix=Math.min(8,Math.floor(band)),t=Math.max(0,Math.min(1,(band-ix)*1.13));
        const b=ramp(strata[ix],strata[ix+1],t),wear=.89+rib*1.04+.08*Math.sin(along*1.8-ty*7.4);
        colors.push(scale(ramp(b,dust,.19*gully),wear));
      }
      front.push(profile[0]);rear.push(profile[1]);cols.push(colors);
    }
    for(let j=0;j<n;j++){
      const b=(j+1)%n,p=front[j],q=front[b],P=rear[j],Q=rear[b],c=cols[j],d=cols[b];
      for(let i=0;i<k;i++){
        quad(m,p[i],q[i],q[i+1],p[i+1],c[i],d[i],d[i+1],c[i+1]);
        quad(m,Q[i],P[i],P[i+1],Q[i+1],d[i],c[i],c[i+1],d[i+1]);
      }
      quad(m,q[0],p[0],P[0],Q[0],scale(d[0],.85),scale(c[0],.85),scale(c[0],.78),scale(d[0],.78));
      quad(m,p[k],q[k],Q[k],P[k],c[k],d[k],scale(d[k],.84),scale(c[k],.84));
    }
  }
  function debris(m,p,r,d,along,across){
    const n=5+Math.floor(2*r()),a=r()*TAU,serrated=[],upper=[];
    for(let k=0;k<n;k++){
      const f=a+k*TAU/n,w=d*(.57+.56*r()),x=Math.cos(f)*w,z=Math.sin(f)*w*.75;
      const foot=bank.world(p[0]+x,p[2]+z,along,across,-.04);
      foot[1]=Math.min(foot[1],p[1]-.085);
      serrated.push(foot);
      upper.push([p[0]+x*.64+.07*d,p[1]+d*(.13+.22*r()),p[2]+z*.64-.045*d]);
    }
    const cap=[p[0]+d*.14,p[1]+d*(.24+.36*r()),p[2]-d*.11];
    for(let j=0;j<n;j++){const k=(j+1)%n,A=scale(iron,.81+.32*r()),B=ramp(A,pale,.28+.36*r());
      quad(m,serrated[k],serrated[j],upper[j],upper[k],scale(A,.75),scale(A,.77),A,A);
      m.tri(upper[k],upper[j],cap,7,A,B,B);
    }
  }
  function shrub(m,p,r,size){
    const start=r()*TAU,n=5+Math.floor(r()*5);
    for(let i=0;i<n;i++){
      const a=start+i*2.3999,h=size*(.35+.70*r()),x=Math.cos(a),z=Math.sin(a),s=size*(.14+.27*r());
      const b=[p[0]+x*s,p[1]+h*.58,p[2]+z*s],t=[p[0]+x*s*1.55+.081*h,p[1]+h,p[2]+z*s*1.40+.13*h],w=h*.081;
      m.tri([p[0]+z*w*.29,p[1]-.045,p[2]-x*w*.29],b,[p[0]-z*w*.29,p[1]-.045,p[2]+x*w*.29],3,stem,gray,stem);
      m.tri([b[0]+z*w,b[1],b[2]-x*w],t,[b[0]-z*w,b[1],b[2]+x*w],3,gray,ramp(gray,sage,r()),gray);
    }
  }
  function runoff(m,index,seed,a){
    // Thin deposits on pre-existing terrain, with stony edges and a sparse
    // darker oval talweg. No modification of path, water or route physics.
    const r=stream(seed^Math.imul(index+893,0x530db91)),z0=index*16;
    for(let g=0;g<(a?2:1);g++){
      const side=a?a.side:r()<.5?-1:1,z=a?a.z+(g-.59)*6.7:z0+3.3+r()*8.3,
        edge=side>0?uTrailCreek(z)[1]+1.16:6.15,outer=a?Math.max(edge+3.0,Math.abs(a.x)-.7):edge+3.7+r()*3.8,
        w=(a?1.8:1.0)+r()*1.25,drift=(r()-.5)*3.2,ph=r()*TAU;
      const rows=[],colors=[],nc=6,nz=7;
      for(let j=0;j<=nz;j++){
        const f=j/nz,x=mix(edge,outer,f),mid=z+drift*f+.54*Math.sin(f*3.1+ph),
          wide=(.33+.67*Math.sin(f*Math.PI*.85))*w;
        rows[j]=[];colors[j]=[];
        for(let k=0;k<=nc;k++){
          const v=2*k/nc-1,zz=mid+v*wide+.13*Math.cos(k*2.6+j);
          const safe=x+(k%2?-.12:.12),xx=side*Math.max(side>0?uTrailCreek(zz)[1]+.58:5.83,safe),
            depth=Math.max(0,Math.sin(j/nz*Math.PI)),p=bank(zz,xx,.023+depth*(.027+.058*Math.pow(Math.abs(v),1.6)));
          const tone=ramp(dust,clay,.34+.21*Math.exp(-v*v/.10)+Math.abs(v)*.23+(1-depth)*.15);
          rows[j][k]=p;colors[j][k]=scale(tone,.92+.16*r());
        }
      }
      for(let j=0;j<nz;j++)for(let k=0;k<nc;k++){
        const p=rows[j][k],q=rows[j+1][k],a=rows[j+1][k+1],b=rows[j][k+1],c=colors[j][k],d=colors[j+1][k],e=colors[j+1][k+1],f=colors[j][k+1];
        if(side>0)quad(m,p,b,a,q,c,f,e,d,23);else quad(m,b,p,q,a,f,c,d,e,23);
      }
      for(let j=0;j<(a?13:7);j++){
        const f=.07+r()*.89,x=mix(edge,outer,f),zz=z+drift*f+(r()-.5)*w*1.72;
        const xx=side*Math.max(side>0?uTrailCreek(zz)[1]+.66:5.92,x),p=bank(zz,xx,.013);
        if(j%4===0)shrub(m,p,r,.30+r()*.40);else debris(m,p,r,.10+r()**2*.61,zz,xx);
      }
    }
  }
  function near(m,i,seed){const a=position(i,seed);if(a)erosionWindow(m,a,2,bank);runoff(m,i,seed,a);}
  function far(m,i,seed){const a=position(i,seed);if(a)erosionWindow(m,a,0,bank);}
  function valley(m,i,seed){
    const band=Math.floor(i/9),r=stream(seed^Math.imul(band+4,0x649bd3d9)),slot=band*9+Math.floor(r()*9);
    if(i!==slot||r()<.36)return;
    const z=i*VALLEY_SECTION+8+r()*(VALLEY_SECTION-17),side=r()>.62?1:-1,x=side*(88+r()*31);
    erosionWindow(m,frame(z,x,Math.floor(r()*4294967296)|0,true),1,(z,x)=>uPoint(z,x,uValleyRidge(z,x,seed)-.22));
  }
  u27Register(6,{near,far,valley});
})();
