/* Snowline: an exposed granite shoulder traps powder and shelters a flag spruce.
 * Form references: NPS Rocky Mountain — Subalpine Ecosystem / Alpine Tundra.
 * All geometry original; photos are not bundled. Snow and granite use local scans. */
(()=>{
  const tau=Math.PI*2, nrm=v=>{const d=Math.hypot(...v)||1;return v.map(x=>x/d)};
  const sub=(a,b)=>a.map((x,i)=>x-b[i]), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const tint=(a,v)=>a.map(c=>c*v), stone=[.52,.535,.53], powder=[.756,.768,.746], wood=[.29,.257,.206];
  // Sample the *rendered* bank triangles, including rill/earth changes, not track altitude.
  const bank=uNaturalBank();
  function descriptor(i,seed){
    // One irregular island per pair of 16 m cells, never mirror two identical slopes.
    const pair=Math.floor(i/2),r=stream(seed^Math.imul(pair+524,0x714587ad)),slot=r()<.5?0:1;
    if(i!==pair*2+slot||r()<.16)return null;
    const s=r()<.76?-1:1,z=i*16+6+r()*5,inner=s<0?8.3:Math.max(9.8,uTrailCreek(z)[1]+2.7);
    return {z,x:s*(inner+r()*2.9),ang:(r()-.5)*.8,s,h:1.75+1.6*r(),length:4.7+2.6*r(),rad:1.6+1*r(),p:r()*tau,key:Math.floor(r()*4294967295)};
  }
  function shoulder(m,d,coarse,dist=false){
    const {z,x,s,h,length,rad,p}=d,ang=d.ang,ax=Math.sin(ang)*s,az=Math.cos(ang),bx=Math.cos(ang)*s,bz=-Math.sin(ang);
    const base=(along,across,lift)=>{const zz=z+along*az+across*bz,xx=x+along*ax+across*bx;
      const q=dist?uPoint(zz,xx,uValleyRidge(zz,xx,d.seed)):bank(zz,xx);q[1]+=lift;return q};
    // The lee snow is a single asymmetric lenticular surface with its windward edge
    // buried inside the granite. Side edges and the tapered end die into actual ground.
    const drift=(along,across)=>{const t=along/length;
      const shoulder=.72+.31*Math.sin(t*5+p),v=(across/rad-.20-.27*t)/shoulder;
      const crest=h*1.14*Math.exp(-((t-.05)**2)/(t<.05?.18:.92)-v*v*.89);
      // A tiny broken lee-side cornice and two wind combs, not an icy sphere.
      const crestEdge=Math.exp(-((v+.31)**2)*12)*Math.exp(-((t+.034)**2)*4.1);
      const flutes=Math.cos(t*16.4+v*2.7+p)*Math.exp(-((v-.43)**2)*2.1);
      return crest*(1+.055*Math.sin(t*3.1+v*1.3+p)+.055*crestEdge+.026*flutes)-.14;};
    const ns=coarse?5:12,nr=coarse?3:6,g=[];
    for(let j=0;j<=ns;j++){const t=-.77+2.77*j/ns;g[j]=[];
      for(let k=0;k<=nr;k++){
        const a=t*length, b=rad*(-1.80+3.86*k/nr+.19*Math.sin(t*3+p));
        const ext=j===0||j===ns||k===0||k===nr,dy=ext?-.30:drift(a,b);
        const q=base(a,b,dy),da=(drift(a+.13,b)-drift(a-.13,b))/.26,db=(drift(a,b+.13)-drift(a,b-.13))/.26;
        const nn=nrm([-da*ax-db*bx,1.19,-da*az-db*bz]);
        const cover=ext?.16:Math.max(.26,Math.min(.94,.28+dy/h*.76));
        g[j][k]=[...q,q[0]*.21,q[2]*.19,...nn,cover];
      }
    }
    for(let j=0;j<ns;j++)for(let k=0;k<nr;k++){
      const A=g[j][k],B=g[j+1][k],C=g[j+1][k+1],D=g[j][k+1];
      if(s>0)m.quad(A,B,C,D,22,powder);else m.quad(D,C,B,A,22,powder);
    }
    // A fractured sill: long bed, steep windward facet, distinct shoulder and
    // erratic joint notch. A second block is a lower, diagonally fractured remnant.
    function sill(off,side,R,H,L,satellite){
      const n=coarse?4:satellite?5:11,grid=[];
      for(let j=0;j<=n;j++){
        const t=j/n,v=2*t-1;
        const fade=Math.sin(Math.PI*t)**.54,crack=(1-.31*Math.exp(-((t-.37)**2)*135));
        const crest=(.28+.72*fade)*(.95+.095*Math.sin(8*t+p)+.055*Math.cos(21*t+.3*p))*crack;
        const foot=side-R*(.78+.29*Math.sin(t*4.4+p)),break1=side-R*(.51+.16*Math.sin(t*7+p)),back=side+R*(.58+.14*Math.sin(t*9.3));
        const along=off+L*v*.5, dip=.12*v*H;
        grid[j]=[base(along+.13*v,foot,-.24),base(along-.13*v,break1,H*crest*.49+dip),
          base(along-.18*v,break1+R*(.18+.09*Math.sin(t*12+p)),H*crest+dip),
          base(along+.10*v,back,H*crest*.66+dip),base(along+.18*v,back+R*.5,-.31)];
      }
      for(let j=0;j<n;j++)for(let k=0;k<4;k++){
        let A=grid[j][k],B=grid[j+1][k],C=grid[j+1][k+1],D=grid[j][k+1];
        const shade=tint(stone, (k===0?.73:k===2?1.19:.99)*(.95+.116*Math.sin(j*.73+p))+ (j%4===0?.043:0));
        const mat=k===2?24:7;
        s>0?m.quad(A,B,C,D,mat,shade):m.quad(D,C,B,A,mat,shade);
      }
      // End plunges into the bank; avoid open slit at the ends on convex ground.
      for(const row of [grid[0],grid[n]])for(let k=1;k<4;k++)m.tri(row[0],row[k],row[k+1],7,tint(stone,.84));
    }
    sill(-length*.27,-rad*.56,rad*.94,h*1.16,length*.92,false);
    if(!coarse)sill(-length*.39,-rad*.91,rad*.48,h*.57,length*.76,true);
    if(dist)return;
    const R=stream(d.key),floor=base(length*.53,rad*.64,-.10);
    // Wind prunes all of one flank. Low snow-buried bole follows the lee slope;
    // a bare spear and asymmetric, layered needle sprays break the white contour.
    const add=(a,x,y,z)=>[a[0]+x,a[1]+y,a[2]+z];
    const branch=(a,b,ra,rb)=>{
      const n=nrm(sub(b,a)),u=nrm(cross(n,[0,0,1])),v=cross(n,u),ring=(p,k,r)=>p.map((x,i)=>x+r*(Math.cos(k*tau/3)*u[i]+Math.sin(k*tau/3)*v[i]));
      for(let k=0;k<3;k++)m.quad(ring(a,k,ra),ring(b,k,rb),ring(b,k+1,rb),ring(a,k+1,ra),1,wood);
    };
    const f=.85+.23*R(),trunk=(q)=>add(floor,-s*.44*q*q*f,h*q*f,q*q*1.07*f),
      b0=trunk(0),b1=trunk(.48),b2=trunk(.90),b3=trunk(1.19);
    if(!coarse){branch(b0,b1,.105,.083);branch(b1,b2,.083,.045);branch(b2,b3,.045,.009)}
    else uFarStem(m,[b0,b1,b2,b3],[.113,.09,.047,.01],ang,wood);
    const count=coarse?3:7;
    for(let j=0;j<count;j++){
      const q=.24+.69*(j/(count-1)),sg=j%2===0?1:-1,reach=(1.74+.28*R())*(1.28-q*.57)*f,span=(.51+.39*R())*f;
      const i=q<.48?0:q<.9?1:2,t0=[0,.48,.9,1.19],joints=[b0,b1,b2,b3];
      const from=UBForm.mix(joints[i],joints[i+1],(q-t0[i])/(t0[i+1]-t0[i]));
      const bend=add(from,sg*.52*span, .13*f, reach*.55),tip=add(from,sg*span,.36*f,reach);
      if(!coarse){branch(from,bend,.044,.023);branch(bend,tip,.023,.005)}
      else uTreeTwig(m,from,tip,ang,.052,wood);
      const w=(coarse?1.04:.75)*(.55+(1-q)*.34);
      uAttachedSpray(m,tip,ang+.66*sg,w,.41,.19,0,[.61,.74,.71],-.04,.17,coarse);
      if(!coarse)uAttachedSpray(m,bend,ang-1.31*sg,w*.91,.38,-.16,2,[1.34,1.42,1.49],.13,.22,true);
    }
  }
  u27Register(7,{
    near(m,index,seed){const d=descriptor(index,seed);if(d)shoulder(m,d,false)},
    far(m,index,seed){const d=descriptor(index,seed);if(d)shoulder(m,d,true)},
    valley(m,index,seed){const r=stream(seed^Math.imul(index+913,0x489c21ef));
      if(r()<.48)return;
      const s=r()<.5?-1:1,z=index*48+13+r()*18,x=s*(76+r()*35);
      shoulder(m,{z,x,s,h:6+r()*7,length:18+r()*10,rad:5.8+r()*4,ang:(r()-.5)*.62,p:r()*tau,seed},true,true);
    }
  });
})();
