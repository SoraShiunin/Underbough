/* Maple Vale, late leaf fall. Field references: NPS Rock Creek's Basic Mesic Hardwood
 * Forest (lobed golden leaves with live green understory); USDA FS Rhus typhina. No
 * reference pixels are shipped. All growth, windrows and wood are generated per cell. */
(()=>{
  const tau=Math.PI*2,add=(a,x,y,z)=>[a[0]+x,a[1]+y,a[2]+z],mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),tint=(c,k)=>c.map(x=>x*k);
  const bank=uNaturalBank();
  // Sample all four corners and the folded rib. A level card can hang well
  // clear of a downhill bank even when its centre touches the ground.
  function fallen(m,surface,z,x,ax,az,l,w,lift,rise,frame,col){
    const h=(frame%2)*.5+.003,v=(frame>>1)*.5+.003,s=.494;
    function point(a,b,y,u,vv){
      const p=surface(z+az*a+ax*b,x+ax*a-az*b,lift+y);
      p.push(h+s*u,v+s*vv);
      return p;
    }
    const a=point(-l*.50,-w*.49,0,0,1),b=point(l*.56,-w*.53,rise*.55,0,0),c=point(l*.56,w*.48,rise,1,0),d=point(-l*.50,w*.55,0,1,1),e=point(.03*l,.01*w,rise*1.25,.5,.5);
    m.tri(a,b,e,11,col,col,tint(col,1.08));m.tri(b,c,e,11,col,col,tint(col,1.08));m.tri(c,d,e,11,col,tint(col,.83),col);m.tri(d,a,e,11,tint(col,.83),col,col);
  }
  function drift(m,r,zc,side,tread){
    const long=tread?2.45+1.6*r():2.5+1.2*r(),depth=tread?.65+.39*r():1.0+.45*r(),winding=r()*tau,aim=r()*tau;
    // Spend the old bed's eighty triangles on twenty loose leaves. Gather
    // most in sheltered bends and break up the outer edge with strays.
    const count=tread?85:69,surface=tread?uDetailTread:bank;
    const hazards=tread?contacts.filter(o=>Math.abs(o.z-zc)<long+5):[];
    for(let i=0;i<count;i++){
      const tau0=r()*tau,rad=Math.sqrt(r()),dz=Math.cos(tau0)*rad,z=zc+dz*long;
      const edge=tread?uTrailEdge(z,side):side<0?8.30:uTrailCreek(z)[1]+1.46;
      const lee=depth*(.72+.24*Math.sin((dz+1)*2.1+winding));
      const spread=Math.sin(tau0)*rad*(i%4?.63:1.04);
      const x=side*(edge+(tread?-1.03:0)+spread*lee+(tread?-.25:.46)*Math.sin(dz*2.7+winding));
      const size=(tread?.25:.31)+r()*(tread?.26:.27),a=aim+(r()-.5)*(1.55+4*rad),age=r(),f=r()<.78?(r()<.5?0:1):2+(r()<.4?1:0);
      if(tread&&(Math.abs(x)>edge-.81*size||hazards.some(o=>Math.abs(x-o.x)<o.r+.51&&
        Math.abs(z-o.z)<(o.length??(o.kind==='branch'?2.8:1.65))+.58)))continue;
      const pigment=age<.29?[.75,.65,.51]:age<.56?[1.03,.73,.49]:age<.83?[.91,.79,.51]:[.71,.78,.51];
      const damp=age<.29,lift=.005+.002*(i%4)+.007*(1-rad);
      fallen(m,surface,z,x,Math.cos(a),Math.sin(a),size,size*(.77+.22*r()),lift,
        size*(.025+r()*.079)*(damp?.42:1),f,pigment);
    }
  }
  function stem(m,knots,rr,n,col,foot){
    const rings=knots.map((p,i)=>{const a=knots[Math.max(0,i-1)],b=knots[Math.min(knots.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],flat=Math.hypot(dx,dz)||.001,mag=Math.hypot(flat,dy),ux=-dz/flat,uz=dx/flat;
      return Array.from({length:n},(_,j)=>{const v=tau*j/n,c=Math.cos(v),s=Math.sin(v),nx=c*ux-s*dy*dx/(flat*mag),ny=s*flat/mag,nz=c*uz-s*dy*dz/(flat*mag);return [p[0]+rr[i]*nx,p[1]+rr[i]*ny,p[2]+rr[i]*nz,j/n,i*.77,nx,ny,nz]})});
    if(foot)for(const p of rings[0])p[1]=Math.min(p[1],bank.world(p[0],p[2],foot[0],foot[1],-.048)[1]);
    for(let i=1;i<rings.length;i++)for(let j=0;j<n;j++){const k=(j+1)%n;m.quad(rings[i-1][j],rings[i][j],rings[i][k],rings[i-1][k],1,tint(col,.91+.11*Math.cos(j*2.5)))}
  }
  function tuft(m,p,a,w,h,col){const dx=Math.cos(a),dz=Math.sin(a),u=.503,v=.003,s=.494,perp=(off,tall,forward,x,y)=>[p[0]+off*dx-forward*dz,p[1]+tall,p[2]+off*dz+forward*dx,u+x*s,v+y*s];
    const ribs=[-.96,0,1].map((x,i)=>[perp(w*x,h*(i===1?1.03:.78),w*(i===1?.37:.12),i/2,0),perp(w*x,-h*(i===1?.85:.66),-w*(i===1?.11:.26),i/2,1)]);
    for(let i=0;i<2;i++)m.quad(ribs[i][0],ribs[i+1][0],ribs[i+1][1],ribs[i][1],10,col);
  }
  // Coppice growing on the outer bank, one side of the crown reaching over the edge
  // toward a canopy gap. The fork, jagged former leader and fine twigs have true volume.
  function coppice(m,ground,z,x,side,r){
    const p=ground(z,x),t=uPoint(z+1.2,side*3.48,0),i=[(p[0]+t[0])*.5,p[1]+3.0+.45*r(),(p[2]+t[2])*.5],h=4.8+.95*r();
    p[1]-=.13;const end=[t[0],Math.max(p[1]+h,t[1]+4.2),t[2]],f=mix(p,i,.46);f[1]+=.62;const bark=[.324,.286,.232];
    stem(m,[p,f,i,end],[.32,.24,.17,.071],6,bark,[z,x]);
    const back=add(f,side*(1.9+r()*.9),3.72+r(),1.1-r()*2.2),knee=mix(f,back,.45);knee[1]+=.42;
    stem(m,[f,knee,back],[.19,.133,.05],5,bark);
    const scar=add(f,-side*.28,1.31,r()*.31);stem(m,[f,scar],[.154,.093],5,[.41,.295,.171]);
    const palette=[[2.38,.88,.40],[2.13,1.10,.41],[2.28,.97,.45],[1.81,1.02,.52]];
    for(const [which,top] of [end,back].entries())for(let j=0;j<4;j++){
      const from=mix(which===0?i:knee,top,.26+.19*j),theta=r()*tau,d=1.2+r()*1.25,elbow=add(from,Math.cos(theta)*d*.55,.36+.46*r(),Math.sin(theta)*d*.55),tip=add(elbow,Math.cos(theta)*d*.48,.6+1.0*r(),Math.sin(theta)*d*.44);
      stem(m,[from,elbow,tip],[.083,.058,.020],4,bark);const c=palette[Math.floor(r()*palette.length)],breadth=1.04+.83*r();
      tuft(m,tip,theta,breadth,.54*breadth,c);tuft(m,add(tip,-Math.sin(theta)*.53,.28,Math.cos(theta)*.41),theta+1.85,.87*breadth,.57*breadth,tint(c,.93));
    }
  }
  // Rhus-like feathered compound leaves and upright dark fruit panicles; clonal groups
  // with multiple heights instead of the same orange canopy miniaturized as low shrubs.
  function sumac(m,ground,z,x,r,size){const p=ground(z,x),a=r()*tau,pal=[[.53,.21,.093],[.66,.25,.102],[.58,.315,.112],[.44,.392,.161],[.419,.149,.112]];p[1]-=.04;
    for(let n=0;n<3;n++){
      const az=a+2.25*n,d=size*(.35+.30*r()),top=add(p,Math.cos(az)*d,size*(.76+.74*r()),Math.sin(az)*d),pivot=mix(p,top,.43);pivot[1]+=.09*size;
      stem(m,[p,pivot,top],[.046*size,.036*size,.012*size],3,[.28,.198,.136],[z,x]);const color=pal[Math.floor(r()*pal.length)];
      for(let j=0;j<4;j++){const theta=az+j*1.59,dx=Math.cos(theta),dz=Math.sin(theta),reach=size*(.43+.32*r()),tip=add(top,dx*reach,-.055*size,dz*reach);
        m.tri(top,tip,add(top,-dz*.014*size,.018,dx*.014*size),1,[.39,.24,.12]);
        for(let l=0;l<4;l++)for(const s of [-1,1]){const t=.09+.19*l,zs=Math.sin(t*Math.PI),base=mix(top,tip,t);
          const wid=size*(.089-.009*l),length=reach*(.22+.27*zs),out=add(base,dx*length-dz*s*length*.85,(.103*zs-.09)*size,dz*length+dx*s*length*.85),el=mix(base,out,.50);el[1]+=.052*size;
          const edge=add(el,-dz*wid,-.018*size,dx*wid),other=add(el,dz*wid,-.014*size,-dx*wid);
          m.tri(base,edge,out,3,tint(color,.89),color,color);m.tri(base,out,other,3,tint(color,.86),color,tint(color,.76));}
      }
      if(n===0 && r()<.75){const berry=add(top,0,.28*size,0);stem(m,[top,add(top,0,.095*size,0),berry],[.026*size,.060*size,.011*size],5,[.342,.133,.107]);}
    }}
  function near(m,index,seed,shade,crowns,room=Infinity){
    const r=stream(Math.imul(index+210,0x293d54e9)^seed),ground=bank,z=index*16,s=r()<.54?-1:1,ss=r()<.74?-1:1;
    const anchor=z+3.1+r()*8.9, key=()=>Math.floor(4294967296*r());
    const X=(q,si,salt)=>{const [a,b]=uTrailCreek(q);return si<0?-(7.25+1.4*salt()):a>8.5&&salt()<.72?Math.min(a-.55,7.40+.40*salt()):b+.80+salt()*1.30};
    const primary=key(),secondary=key(),leaf=key(),bankLeaf=key(),trailing=key(),wood=key();
    u27Object(m,room,q=>{const rr=stream(leaf);drift(q,rr,anchor,s,true);});
    u27Object(m,room,q=>{const rr=stream(primary),p=z+3+rr()*8,sz=1.28+.67*rr();sumac(q,ground,p,X(p,ss,rr),rr,sz);});
    const group=Math.floor(index/3),picker=stream(seed^Math.imul(group+419,0x117ef1d9));picker();
    if(index-group*3===Math.floor(picker()*3))u27Object(m,room,q=>{
      const rr=stream(wood),zz=z+4+rr()*7,side=rr()<.71?-1:1,bank=side<0?-(8.0+.94*rr()):uTrailCreek(zz)[1]+1.20;
      coppice(q,ground,zz,bank,side,rr);
    });
    u27Object(m,room,q=>{const rr=stream(bankLeaf);drift(q,rr,anchor+.9,ss,false);});
    if(r()<.7)u27Object(m,room,q=>{const rr=stream(secondary),p=z+3+rr()*9;sumac(q,ground,p,X(p,-ss,rr),rr,.91+.56*rr());});
    if(r()<.47)u27Object(m,room,q=>{const rr=stream(trailing);drift(q,rr,z+4+rr()*8,-s,true);});
  }
  u27Register(4,{near});
})();
