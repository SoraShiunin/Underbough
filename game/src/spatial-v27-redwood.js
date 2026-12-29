/* Coast redwood nurse timber: a fallen bole retains its furrowed shell while its heart rots;
 * broken fibres hold dark humus, moss, and scattered young understory. Reference: National
 * Park Service, Tall Trees Walking Tour stop 8 and Muir Woods Fallen Log (observations only).
 * All geometry is seeded here; the bark and needle cutout are the game's existing materials. */
(()=>{
  const tau=Math.PI*2, mul=(v,s)=>v.map(x=>x*s),mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const bed=uNaturalBank();
  // Small folded needle fans use just the thin, genuine silhouette at their tips.
  function shoot(m,p,h,rng){
    const head=[p[0]+(rng()-.5)*.11,p[1]+h,p[2]+(rng()-.5)*.11],base=[p[0]-.038,p[1]-.12,p[2]],edge=[p[0]+.038,p[1]-.12,p[2]];
    m.tri(base,edge,head,1,[.29,.232,.146]);
    const phase=rng()*tau;
    for(let j=0;j<7;j++){
      const t=.19+j*.112,a=phase+j*2.400,l=h*(.28*(1-t)+.115)*(.85+.3*rng()),w=l*.54;
      const c=mix(p,head,t),u=Math.cos(a),v=Math.sin(a),s=[c[0]+l*u,c[1]+l*.03,c[2]+l*v],e=[s[0]+l*.43*u,s[1]+l*.27,s[2]+l*.43*v];
      const r=[s[0]-w*v,s[1]-.19*l,s[2]+w*u,.496,.495],lft=[s[0]+w*v,s[1]-.15*l,s[2]-w*u,.004,.495];
      const mid=[c[0],c[1],c[2],.247,.494],tip=[e[0],e[1],e[2],.247,.006];
      const leaf=[.67+.12*t,.78+.20*t,.57+.14*t];m.tri(mid,r,tip,10,leaf);m.tri(mid,tip,lft,10,leaf);
    }
  }
  function near(m,index,seed){
    // One mature fallen individual per irregular 3-cell generation patch, not a row of scenery.
    const group=Math.floor(index/3),r=stream(Math.imul(group+741,0x632be5ab)^(seed|0));r();
    if(index-group*3!==Math.floor(r()*3))return;
    const z=index*16+8,side=r()<.77?-1:1,span=7.6+3.1*r(),halfDZ=span*(.32+.10*r()),yaw=.42+.39*r(),rad=.78+.49*r(),twist=r()*tau;
    const split=.18+.49*r(),wither=.18+.22*r();let nearX=6.9+rad+.72*r();
    if(side>0)nearX=Math.max(...[-1,0,1].map(t=>uTrailCreek(z+t*halfDZ)[1]))+rad+.40+r();
    const zAt=t=>z+(t*2-1)*halfDZ,xAt=t=>side*(nearX+(.09+.91*t)*span*yaw);
    const first=bed(zAt(0),xAt(0)),last=bed(zAt(1),xAt(1));
    const dx=last[0]-first[0],dz=last[2]-first[2],len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len,vx=uz,vz=-ux;
    const height=rad*(.51+.16*r()),knots=[0,.18,.48,.77,1],shape=[1.11,1.03,.96,.8,.58],cent=[];
    // Press the whole bole into the lowest bank samples; hard timber does not snake with terrain noise.
    let bury=0;for(const t of knots){const actual=bed(zAt(t),xAt(t));bury=Math.max(bury,first[1]+(last[1]-first[1])*t-actual[1]-.22*rad);}
    for(let k=0;k<knots.length;k++){const t=knots[k],p=mix(first,last,t);p[1]+=height*(1-.37*t)-bury-.07*rad*Math.sin(t*Math.PI);cent.push(p);}
    const n=13,theta=Array.from({length:n},(_,i)=>(i+.12*Math.sin(i*2.6+twist))*tau/n),ridge=theta.map((a,i)=>1+.095*Math.sin(5*a+twist)+.055*r()),broken=theta.map((a,i)=>(r()-.48)*.8+(i%4===0?-.3:0));
    const bands=knots.map((t,k)=>theta.map((raw,i)=>{
      const a=raw+.043*Math.sin(t*5+twist),c=Math.cos(a),s=Math.sin(a),radK=rad*shape[k]*ridge[i],d=k===0?broken[i]:k===4?broken[(i+2)%n]*wither:0;
      return [cent[k][0]+vx*c*radK+ux*d,cent[k][1]+s*radK*.91,cent[k][2]+vz*c*radK+uz*d,i/n*2.7,t*2.8,vx*c,s,vz*c];
    }));
    for(let k=0;k<knots.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,top=Math.sin(theta[i]+.23),bark=[.287,.165,.109],moss=[.252,.294,.136];
      const hasMoss=Math.max(0,top)*Math.max(0,Math.sin(k*1.72+theta[i]*2.1+twist)*.68+.46),color=mul(mix(bark,moss,hasMoss),.84+.19*Math.cos(theta[i]*5+twist));
      // A weather-split stripe follows the grain for part of its length. Coarse and torn, not a saw cut.
      const stripped=(i===1||i===0)&&k<(split>.39?3:2),col=stripped?mul([.49,.292,.164],.90+.08*k):color;
      const a=bands[k][i],b=bands[k][j].slice(),c=bands[k+1][j].slice(),d=bands[k+1][i];if(j===0)b[3]=c[3]=2.7;
      m.quad(a,b,c,d,1,col);
    }
    // Fractured annulus around a deep asymmetric hollow, not a capped cylinder.
    const rim=bands[0],q=cent[0],throat=theta.map((a,i)=>{
      const f=.55+.19*Math.sin(2*a+twist)+.08*Math.sin(3*a+1),c=Math.cos(a),s=Math.sin(a),d=broken[i]+.12;
      return [q[0]+vx*c*rad*f+ux*d,q[1]+rad*(s*f*.84-.11),q[2]+vz*c*rad*f+uz*d];
    });
    const heart=[q[0]+ux*rad*1.4,q[1]-.25*rad,q[2]+uz*rad*1.4];
    // Keep the oblique annulus continuously lit rather than forming thirteen flat wedges.
    // Weathered end grain shows an irregular darker growth band, with deep radial checks
    // only where the wood has actually split; the rough grain is not an even sawmill bullseye.
    const grain=(i,t)=>{
      const a=theta[i],g=mix(throat[i],rim[i],t),ca=Math.cos(a),sa=Math.sin(a),s=.53+.42*t;
      return [g[0],g[1],g[2],.54+ca*s*.63,.49+sa*s*.65,-ux,.06,-uz];
    };
    for(let i=0;i<n;i++){
      const j=(i+1)%n,light=.87+.10*Math.sin(theta[i]*1.3+twist),f=i=>.55+.10*Math.cos(theta[i]*2+twist);
      const a=grain(i,1),b=grain(j,1),c=grain(j,f(j)),d=grain(i,f(i)),e=grain(i,0),h=grain(j,0);
      m.quad(a,d,c,b,1,mul([.462,.298,.188],light));
      m.tri(d,e,h,1,mul([.368,.208,.124],light),[.245,.133,.079],[.285,.148,.085]);
      m.tri(d,h,c,1,mul([.368,.208,.124],light),[.285,.148,.085],mul([.389,.225,.134],light));
      m.tri(throat[j],throat[i],heart,0,[.101,.073,.047],[.092,.062,.047],[.029,.026,.023]);
      if(i%4===0){const split=mix(d,c,.065),A=[a[0]-ux*.025,a[1],a[2]-uz*.025],D=[d[0]-ux*.025,d[1],d[2]-uz*.025],S=[split[0]-ux*.025,split[1],split[2]-uz*.025];m.tri(A,D,S,0,[.181,.092,.049]);}
    }
    // Fracture tongues grow along the longitudinal grain. Their reddish core and dark bark
    // edges remain continuous with adjacent panels rather than floating parts or a sharp star.
    for(const i of [1,3,5]){const a=rim[i],b=rim[(i+1)%n],c=mix(a,b,.30),e=mix(c,throat[i],.41),l=.22+.59*r(),tip=[e[0]-ux*l,e[1]-.09*rad,e[2]-uz*l];
      m.tri(a,tip,c,1,[.255,.141,.09]);m.tri(c,tip,e,0,[.455,.291,.183]);}
    const nShoot=split>.31?2:1;
    for(let k=0;k<nShoot;k++){
      const i=k===0?1:3,t=.2+.48*r(),base=mix(cent[i],cent[i+1],t);base[1]+=rad*(shape[i]+(shape[i+1]-shape[i])*t)*.81;
      base[0]+=vx*(r()-.5)*rad*.47;base[2]+=vz*(r()-.5)*rad*.47;shoot(m,base,(k?.82:1.26)+r()*(k?.56:1.20),r);
    }
    // The broken far tip disappears into humus/fern; cap only the small exposed interior.
    const tip=cent[4],end=bands[4];for(let i=0;i<n;i++)m.tri(end[(i+1)%n],tip,end[i],0,[.205,.132,.080]);
  }
  u27Register(0,{near});
})();
