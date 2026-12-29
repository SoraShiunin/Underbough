/* Silvercanopy: silver oyster shelves and mixed mushrooms on decaying hardwood.
 * Photo references: USDA eastern forest macrofungi field guide and the Woodland
 * Trust's Oyster Mushroom and Porcelain Fungus entries. No photos are shipped. */
(() => {
  const TAU=Math.PI*2, mix=(a,b,t)=>a+(b-a)*t, scale=(a,f)=>a.map(v=>v*f);
  const oldWood=[.33,.291,.238],heart=[.408,.364,.286],crevice=[.158,.142,.126],rot=[.293,.275,.218],
    moss=[.293,.365,.238],spring=[.402,.455,.279],rootDark=[.188,.247,.155],
    cap=[.581,.573,.533],rim=[.713,.692,.634],gil=[.662,.635,.547],gilShade=[.463,.450,.409],
    porcelain=[.757,.744,.683],buff=[.626,.471,.314],earth=[.375,.302,.250];
  const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
  const add=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
  const q=(m,a,b,c,d,ca,cb,cc,cd,mat=3)=>m.tri(a,b,d,mat,ca,cb,cd).tri(b,c,d,mat,cb,cc,cd);
  const bank=uNaturalBank();
  const boundary=(z,s)=>s<0?5.85:uTrailCreek(z)[1]+.62;
  function site(i,seed){
    const r=stream(seed^Math.imul(i+147,0x431bed9d)),z=i*16+5.9+r()*4,side=r()<.52?-1:1,center=side*(boundary(z,side)+1.55+r()*1.95);
    return {i,z,center,side,r,hero:r()<.46,key:(r()*4294967296)|0,patchZ:i*16+3.1+r()*10.8};
  }
  function oyster(m,p,out,r,w,grade){
    const n=grade===2?12:5,angle=.91+r()*.19,fold=r()*TAU,topT=[],outer=[],lower=[],co=[];
    const width=w*(.95+.37*r()),cup=w*(.092+.07*r()),depth=w*(.65+.19*r());
    const center=add(p,out*depth*.21,cup*.75,.013*w),under=add(p,out*depth*.12,-cup*.42,0);
    const src=lerp(cap,rim,r()*.31),side=grade===2?cup*.17:0;
    for(let j=0;j<=n;j++){
      const a=(-1+2*j/n)*Math.PI*angle*.61-.11,c=Math.cos(a),s=Math.sin(a),rag=.94+.055*Math.sin(j*1.69+fold)+.035*r();
      const f=depth*Math.max(.065,c)*rag,z=s*width*rag,y=cup*(.13+.47*s*s+.25*Math.sin(a*2.7+fold));
      outer[j]=add(p,out*f,y,z);lower[j]=add(outer[j],-out*side,-cup*(.13+.21*c),0);
      topT[j]=add(p,out*f*.61,cup*(.80+.35*c+.16*r()),z*.62);
      co[j]=scale(lerp(src,rim,.35+.25*r()),.94+.10*r());
    }
    for(let j=0;j<n;j++){
      m.tri(center,topT[j],topT[j+1],3,src,src,src);
      q(m,topT[j],outer[j],outer[j+1],topT[j+1],src,co[j],co[j+1],src);
      q(m,outer[j],lower[j],lower[j+1],outer[j+1],co[j],gil,scale(gil,.91),co[j+1]);
      m.tri(under,lower[j+1],lower[j],3,gilShade,gil,gil);
      if(grade===2){
        for(let x=0;x<2;x++){
          const aa=(x+.1)/2.1,bb=aa+.21,n0=lower[j].map((v,i)=>mix(v,lower[j+1][i],aa)),n1=lower[j].map((v,i)=>mix(v,lower[j+1][i],bb));
          n0[1]-=.011;n1[1]-=.009;
          const root=add(under,(n0[0]-p[0])*.13,-.023,(n0[2]-p[2])*.17);
          m.tri(root,n1,n0,3,gilShade,scale(gil,.85),gilShade);
        }
      }
    }
  }
  function fallen(m,a,grade){
    const r=stream(a.key),n=grade===2?10:6,len=3.1+r()*1.6,radius=.54+r()*.22,lean=(r()-.53)*.25;
    const sampling=(t)=>{
      const dz=(t*2-1)*len,z=a.z+dz,x=a.side*Math.max(boundary(z,a.side)+.85,Math.abs(a.center)+lean*dz);
      return bank(z,x,.38+radius*.07+.12*Math.sin(t*5));
    };
    const rows=[],steps=grade===2?5:3,ru=r()*TAU;
    for(let j=0;j<=steps;j++){
      const t=j/steps,p=sampling(t),width=radius*(.84+.16*Math.cos(t*2.2));
      rows[j]=[];
      for(let k=0;k<n;k++){
        const theta=k*TAU/n+ru,ir=.82+.17*Math.sin(k*1.9+ru)+.12*r();
        const v=add(p,Math.cos(theta)*width*ir,Math.sin(theta)*width*ir,(j===0||j===steps?(r()-.5)*width*.61:0));
        rows[j].push(v);
      }
    }
    for(let j=0;j<steps;j++)for(let k=0;k<n;k++){
      const l=(k+1)%n,tint=scale(lerp(oldWood,rot,r()*.60),.77+.31*r());
      q(m,rows[j][k],rows[j+1][k],rows[j+1][l],rows[j][l],tint,tint,tint,tint,1);
    }
    // Exposed heartwood has a split open end, not a flat cylinder cap.
    for(const rr of [0,steps]){
      const p=sampling(rr/steps),dir=rr===0?-1:1,C=rows[rr];
      const core=add(p,.031,.023,dir*.15);
      for(let i=0;i<n;i++){
        const j=(i+1)%n,a=C[i],b=C[j],s=add(p,(a[0]-p[0])*.62,(a[1]-p[1])*.64,dir*.10),t=add(p,(b[0]-p[0])*.62,(b[1]-p[1])*.63,dir*.11);
        q(m,a,b,t,s,oldWood,oldWood,heart,heart,1);
        m.tri(s,t,core,3,heart,rot,i%4===0?crevice:rot);
      }
      if(grade===2){
        for(let k=0;k<4;k++){
          const base=C[k%2?Math.floor(n/2+k/2):k],tip=add(base,(base[0]-p[0])*.19,(base[1]-p[1])*.13,dir*(.18+r()*.42));
          m.tri(base,add(base,.08,.07,-dir*.16),tip,1,oldWood,rot,heart);
        }
      }
    }
    const num=grade===2?7:3;
    for(let j=0;j<num;j++){
      const t=.265+(j+.1*r())*.60/num,p=sampling(t),orient=-a.side;
      const edge=add(p,orient*(radius*.70-.07*(j%3)),radius*(.40-.22*(j%3)),len*.036*(j%2));
      oyster(m,edge,orient,r,(grade===2?.41:.52)+r()*(j%3===0?.37:.25),grade);
    }
  }
  function groundCap(m,p,r,h,w,color,style){
    const n=7,angle=r()*TAU,lean=(r()-.44)*h*.41,top=add(p,lean,h,w*.14),st=[];
    for(let j=0;j<5;j++){
      const a=j*TAU/5+angle;st.push([add(p,Math.cos(a)*w*.15,-.02,Math.sin(a)*w*.15),add(top,Math.cos(a)*w*.095,-w*.098,Math.sin(a)*w*.096)]);
    }
    for(let j=0;j<5;j++){const k=(j+1)%5;q(m,st[j][0],st[k][0],st[k][1],st[j][1],earth,earth,gil,gil);}
    const crest=add(top,w*.085,w*(style===0?.27:.49),-w*.04),a=[],b=[];
    for(let j=0;j<n;j++){
      const f=angle+j*TAU/n,len=w*(.79+.21*r());
      a[j]=add(top,Math.cos(f)*len,w*(.026+.10*Math.sin(f*3))-.023,Math.sin(f)*len);
      b[j]=add(top,Math.cos(f)*len*.53,w*(.19+style*.10),Math.sin(f)*len*.53);
    }
    for(let j=0;j<n;j++){
      const k=(j+1)%n,C=scale(color,.89+.18*r());
      q(m,a[j],b[j],b[k],a[k],lerp(C,rim,.23),C,C,lerp(C,rim,.20));
      m.tri(b[j],crest,b[k],3,C,scale(color,1.08),C);
      m.tri(a[k],top,a[j],3,gil,gilShade,gil);
    }
  }
  function mossIsland(m,z,x,a,r,s,w){
    const p=bank(z,x,.068);p[1]+=.11;
    const n=10,a0=r()*TAU,b=[];
    for(let j=0;j<n;j++){
      const f=a0+j*TAU/n,d=w*(.57+.43*r()),zz=z+Math.sin(f)*d*1.3,xx=a.side*Math.max(boundary(zz,a.side),Math.abs(x+Math.cos(f)*d));
      const root=bank(zz,xx,.035+r()*.049);b.push(root);
    }
    for(let j=0;j<n;j++){const k=(j+1)%n;m.tri(p,b[k],b[j],3,lerp(moss,spring,s),rootDark,moss);}
  }
  function grove(m,a){
    const r=stream(a.key^0x73dd6100),z=a.patchZ,x=a.side*(boundary(z,a.side)+.59+r()*1.88);
    mossIsland(m,z,x,a,r,.43,1.12+r()*.76);
    if(a.hero)mossIsland(m,a.z+.36,a.center+a.side*.32,a,r,.69,1.40+r()*.82);
    const num=a.hero?5:8;
    for(let j=0;j<num;j++){
      const f=j*2.3999,rad=(.26+.73*r())*(a.hero?.81:1.26),zz=z+Math.sin(f)*rad*1.24,xx=a.side*Math.max(boundary(zz,a.side)+.13,Math.abs(x+Math.cos(f)*rad));
      const p=bank(zz,xx,.11),s=.16+r()**1.3*.35,h=.16+r()**2*.39,color=j%3===0?buff:j%3===1?porcelain:cap;
      groundCap(m,p,r,h,s,color,j%3===0?1:0);
    }
  }
  function near(m,i,seed,shade,crowns,room){
    const a=site(i,seed);
    if(a.hero)u27Object(m,room,q=>fallen(q,a,2));
    u27Object(m,room,q=>grove(q,a));
  }
  function far(m,i,seed){const a=site(i,seed);if(a.hero)fallen(m,a,0);}
  u27Register(10,{near,far});
})();
