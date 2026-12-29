/* V27 Fern Basin: cool bank ledges and layered sword-fern fans.
 * Field references (not assets): NPS Olympic temperate rain forest, sword fern
 * and nurse logs; OregonFlora Polystichum munitum morphology. */
u27Register(1,(()=>{
  'use strict';
  const TAU=Math.PI*2;
  const add=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
  const tint=(c,s)=>c.map(v=>v*s);
  const mid=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const colors={fresh:[.235,.413,.131],dry:[.230,.278,.113],shadow:[.107,.203,.080],
    moss:[.218,.298,.120],lichen:[.337,.373,.194],stone:[.137,.152,.113],wet:[.110,.132,.093]};
  const ground=uNaturalBank();
  function sword(m,base,size,r,away,hero){
    const n=hero?7:4,turn=r()*TAU;
    for(let i=0;i<n;i++){
      const A=turn+i*2.399+(r()-.5)*.49;
      let dx=Math.cos(A),dz=Math.sin(A);
      // A mature plant can overhang the shoulder, but remains outside the lane.
      dx=dx*away<-.31?-.31*away:dx;
      const light=.84+.33*r(),l=size*(.81+.41*r()),arch=size*(.42+.41*r()),
        bow=arch*(.35+.3*r()),droop=.15+.68*r(),skew=(r()-.5)*l*.52;
      const at=t=>add(base,dx*l*t-dz*skew*t*t,
        bow*Math.sin(t*2.6)+arch*(t*1.52-t*t*(.64+.57*droop)),dz*l*t+dx*skew*t*t);
      const N=hero?9:7;
      for(let j=0;j<N;j++){
        const f=j/N,g=(j+1)/N,p=at(f),q=at(g),
          wing=Math.max(.012,l*.012*(1-g)),color=tint(colors.fresh,light*(.82+.13*f));
        m.quad(add(p,wing*dz,0,-wing*dx),add(q,wing*dz,0,-wing*dx),
          add(q,-wing*dz,0,wing*dx),add(p,-wing*dz,0,wing*dx),3,tint(colors.dry,.92+f*.23));
        for(const s of [-1,1]){
          const root=mid(p,q,s===1?.37:.64);
          const width=l*(.082+.231*Math.sin(g*Math.PI*.96))*(1-.80*g)*(.90+.20*r());
          const tip=add(root,dx*width*.77-dz*s*width,
            width*(.086+.22*r())-width*g*.14,dz*width*.77+dx*s*width);
          const rib=mid(root,tip,.45),
            edgeA=add(rib,-dx*width*.32,width*.018,-dz*width*.32),
            edgeB=add(rib,dx*width*.31,-width*.017,dz*width*.31);
          const v=add(rib,0,width*(.095+g*.045),0);
          m.tri(root,edgeA,v,3,colors.shadow,tint(color,1.05),color);
          m.tri(edgeA,tip,v,3,tint(color,1.05),tint(color,.89),color);
          m.tri(root,v,edgeB,3,colors.shadow,color,tint(color,.84));
          m.tri(v,tip,edgeB,3,color,tint(color,.89),tint(color,.84));
        }
      }
    }
  }
  function maiden(m,p,h,r,side){
    const rot=r()*TAU;
    for(let i=0;i<8;i++){
      const a=rot+i*2.40,dx=Math.cos(a),dz=Math.sin(a),s=h*(.36+.44*r());
      const b=add(p,dx*s*.19,s*.51,dz*s*.19),q=add(b,dx*s*.61,s*.54,dz*s*.61);
      m.tri(p,add(b,.019,.001,-.014),b,3,[.115,.126,.069]);
      m.tri(b,add(q,.012,0,-.013),q,3,[.131,.151,.078]);
      for(let k=0;k<4;k++){
        const stem=mid(b,q,.17+k*.22),sign=k%2?-1:1,ell=s*(.38-.063*k);
        const outer=add(stem,(-dz*sign+dx*.61)*ell,ell*.06,(dx*sign+dz*.61)*ell);
        const corner=mid(stem,outer,.79),z1=add(corner,dx*ell*.50,-.06*ell,dz*ell*.50),
          z2=add(outer,dx*ell*.12,ell*.10,dz*ell*.12),z3=add(corner,-dx*ell*.41,-.09*ell,-dz*ell*.41);
        const col=tint(colors.fresh,.90+.18*r());
        m.tri(stem,z1,z2,3,colors.shadow,col,tint(col,1.13));
        m.tri(stem,z2,z3,3,colors.shadow,tint(col,1.13),tint(col,.81));
      }
    }
  }
  function shelf(m,z,x,width,span,high,r){
    const p=ground(z,x,-.06),f=r()*TAU,top=[],low=[],lip=[];
    const sides=9;
    for(let k=0;k<sides;k++){
      const a=k*TAU/sides+f,noise=.75+r()*.45,dx=Math.cos(a)*noise*width,dz=Math.sin(a)*noise*span;
      const lipZ=z+dz,lipX=x+dx,cur=ground(lipZ,lipX,-.11);
      const rise=high*(.56+.37*r()),head=add(cur,dx*.16,rise*(.76+.18*r()),dz*.12);
      low.push(cur);top.push(add(head,-dx*.28,.14*high,-dz*.16));lip.push(head);
    }
    const crown=add(p,.18*width,high*.92,-.13*span);
    for(let k=0;k<sides;k++){
      const j=(k+1)%sides,c=tint(colors.stone,.72+.21*r()),b=tint(colors.wet,.84+.20*r());
      m.tri(low[k],lip[j],lip[k],0,b,c,c).tri(low[k],low[j],lip[j],0,b,b,c);
      const greenery=.68+r()*.44,t=tint(colors.moss,greenery);
      m.tri(crown,top[k],top[j],4,tint(colors.lichen,.82+.18*r()),t,t);
      m.tri(top[k],lip[k],lip[j],4,t,c,tint(t,.82)).tri(top[k],lip[j],top[j],4,t,tint(t,.82),t);
    }
    return crown;
  }
  function log(m,z,x,span,r){
    const turn=(r()-.5)*.58,dx=Math.sin(turn)*span,dz=Math.cos(turn)*span,
      trunk=.32+.17*r(),step=7,n=7,a=[];
    let tip;
    for(let i=0;i<=step;i++){
      const t=i/step,Z=z+dz*t,X=x+dx*t,p=ground(Z,X,-.02),r0=trunk*(1-t*.58);
      p[1]+=r0*.66+.16*Math.sin(t*2.7);tip=p;
      const row=[];
      for(let k=0;k<n;k++){
        const phase=k*TAU/n+1.31,radius=r0*(.85+.22*r());
        row.push(add(p,Math.cos(phase)*radius,Math.sin(phase)*radius,-Math.sin(turn)*Math.cos(phase)*radius));
      }
      if(i)for(let k=0;k<n;k++){
        const g=(k+1)%n,top=(row[k][1]+row[g][1])*.5>p[1]+.06;
        const col=top?tint(colors.moss,.68+.31*r()):tint([.27,.20,.129],.72+.35*r());
        m.quad(a[i-1][k],row[k],row[g],a[i-1][g],top?4:1,col);
      }
      a.push(row);
    }
    const cut=a.at(-1),deep=add(tip,0,-.03,-.10);
    for(let k=0;k<n;k++)m.tri(cut[k],cut[(k+1)%n],deep,1,[.477,.385,.227],[.517,.424,.273],[.247,.228,.136]);
    return [z+dz*.47,x+dx*.47];
  }
  function near(m,index,seed,shade,crowns,room=Infinity){
    const block=Math.floor(index/3),choice=stream(seed^Math.imul(block+219,0x6a11ea57));
    const marker=block*3+Math.floor(choice()*3);
    const r=stream(seed^Math.imul(index+173,0x521b43b9)),z=index*16+3.1+r()*6.95;
    const variant=r(),side=variant<.62?-1:1;
    const edge=(q,gap)=>side<0?-7.64-gap:uTrailCreek(q)[1]+.46+gap;
    if(index!==marker){
      if(variant>.58&&room>=300){
        const x=edge(z,.36+r()*1.04);
        sword(m,ground(z,x,.012),1.0+r()*.48,r,side,false);
      }
      return;
    }
    if(room<345)return;
    const x=edge(z,.34+r()*.49);
    const stone=shelf(m,z,x,.79+r()*.64,2.1+r()*.89,.75+r()*.50,r);
    sword(m,add(stone,0,.033,0),1.47+r()*.58,r,side,room>=700);
    // Keep an intact, naturally planted hero fern in an especially dense
    // old scene cell. Secondary ledges and rot pockets are optional.
    if(room<830)return;
    const q=z+2.25+r()*1.8,qx=edge(q,.21+r()*.74);
    const a=variant>.31?ground(q,qx,.031):shelf(m,q,qx,.71+r()*.47,1.09+r()*.67,.38+r()*.26,r);
    sword(m,a,.90+r()*.44,r,side,false);
    maiden(m,ground(z-1.36,edge(z-1.36,.40),.018),.73+r()*.52,r,side);
    if(variant<.60&&room>=1280){
      const s=z-.62+r()*.43,l=log(m,s,edge(s,.53+r()*.64),3.7+r()*2.2,r);
      maiden(m,ground(l[0],l[1]+side*.22,.15),.62+r()*.45,r,side);
    }
  }
  return {near};
})());
