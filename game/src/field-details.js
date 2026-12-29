// Field specimens. Metres, Y up. The origin is the attachment point for
// each piece. Only the first use of a species builds its shared geometry.
const U_FIELD_DETAILS=(()=>{
  const origin=[0,0,0],tau=Math.PI*2,C=Math.cos,S=Math.sin;
  class Piece {
    positions=[];
    colors=[];
    faces=[];
    add(p,paint,gain=1){
      this.colors.push(UBSculpt.rgb(paint).map(c=>Math.min(1,c*gain)));
      return this.positions.push(p)-1;
    }
    // Turn a stack of coloured profiles. The phase locks each ridge to
    // the same side as it twists and leans away from the stem.
    lathe([x,y,z],rows,sides,phase=0,aspect=1,rough=.08,tilt=0,turn=0){
      let prior;
      for(let k=0;k<rows.length;k++){
        const [h,r,paint]=rows[k],ring=[];
        for(let j=0;j<sides;j++){
          const a=tau*j/sides+phase+k*turn;
          const w=r*(1+rough*(.68*S(3*a+phase)+.27*C(7*a-k*.37)));
          const gain=.84+.14*C(3*a+phase)+.04*S(j*7+k*1.7);
          ring.push(this.add([x+w*C(a)+tilt*h,y+h+.23*w*rough*S(2*a),z+aspect*w*S(a)],paint,gain));
        }
        if(prior)for(let j=0,i=sides-1;j<sides;i=j++){
          this.faces.push(prior[i],ring[i],ring[j],prior[i],ring[j],prior[j]);
        }
        if(k===0||k===rows.length-1){
          const tip=this.add([x+tilt*h,y+h,z],paint,1.04);
          for(let j=0,i=sides-1;j<sides;i=j++){
            if(k)this.faces.push(tip,ring[j],ring[i]);
            else this.faces.push(tip,ring[i],ring[j]);
          }
        }
        prior=ring;
      }
    }
    // Two folded halves share the midrib, root and tip.
    blade(root,yaw,span,rise,width,bow,shade,sun){
      const c=C(yaw),s=S(yaw);
      const point=(x,y,z)=>[root[0]+x*c-z*s,root[1]+y,root[2]+x*s+z*c];
      let mid=this.add(root,shade,.69),left=mid,right=mid;
      for(const [t,w] of [[.30,.76],[.61,1],[.83,.63],[1,0]]){
        const h=rise*t+bow*S(t*3.14159265),x=span*t;
        const m=this.add(point(x,h+.27*width*w,0),sun,t>.30?1.06:.87);
        const l=w?this.add(point(x,h,-width*w),shade,.92):m;
        const r=w?this.add(point(x,h+.11*width*w,width*w),sun,.75):m;
        if(left!==right)this.faces.push(left,l,mid,mid,r,right);
        if(w)this.faces.push(mid,l,m,mid,m,r);
        left=l;right=r;mid=m;
      }
    }
  }

  function part(build){
    let model;
    return ()=>{
      if(model)return model;
      const g=new Piece();
      build(g);
      const {positions,colors,faces}=g;
      if(!faces.length||faces.length>224*3)throw RangeError('Field specimen triangle budget');
      const normals=UBSculpt.normals(positions,faces);
      const verts=positions.map((p,i)=>[...p,...normals[i]]);
      model={verts,colors,faces};
      return model;
    };
  }

  // The main outcrop anchors three smaller satellites on a broken spiral.
  function cluster(g,kind){
    for(let j=0;j<4;j++){
      const a=j*2.39,d=j ? .29+.13*C(j*3.9) : 0;
      const x=d*C(a),z=d*S(a),h=j ? .51+.23*C(j*3.76) : 1;
      if(kind==='spar'){
        const w=.235-.036*j;
        g.lathe([x,0,z],[[-.09,w,0x687798],[.45*h,w*.93,0xa3c4d7],
          [.81*h,w*.86,0xd6eeff],[h,w*.32,0xfff6e8]],6,a,.88,.17,.47*C(a)*(j?1:.3),.015);
      }else if(kind==='basalt'){
        const w=.24-.017*j;
        g.lathe([x,0,z],[[-.18,w*1.15,0x1d242b],[.67*h,w,0x4a5056],
          [.94*h,w*.99,0x5b6266],[h,w*.84,0x999893]],6,.23,.95,.09,.16,.012);
      }else{
        const w=.58-.094*j;
        g.lathe([x,-.06,z],[[-.19,w*.81,0x5c5350],[.03,w,0x988d80],
          [.35*h,.91*w,0xc2b9a2],[.49*h,.47*w,0xede1cf]],7,a,.81,.38,.38*C(a),.08);
      }
    }
  }

  return Object.freeze({
    catkin:part(g=>{
      // The short stem at the top embeds into the branch.
      g.lathe(origin,[[-1.07,.034,0x654025],[-.96,.106,0x92542e],[-.81,.139,0xe7b052],
        [-.67,.147,0x9d5630],[-.52,.137,0xefbc68],[-.37,.124,0xb37538],
        [-.27,.084,0xbca251],[-.22,.024,0x667737],[.026,.017,0x7a7437]],5,.13,1,.15,-.125,.34);
    }),
    bracket:part(g=>{
      // An asymmetric fan with a pale rim and gills returning to the bark.
      const base=g.add(origin,0x6c3e28),top=g.add([.33,.16,0],0xb36132),low=g.add([.16,-.13,0],0x79482b);
      const profile=[[.53,.168,0x9e5128],[.83,.122,0xd2833e],[1,.04,0xffe0a2],[.94,-.019,0xf5ba70]];
      let rim;
      for(let j=0;j<=14;j++){
        const u=(j/14-.5)*3.58,w=.88+.094*C(u*5)+.055*S(u*13);
        const r=profile.map(([t,y,c])=>g.add(
          [.19+C(u)*w*t,y+.036*S(6*u)*t,.83*S(u)*w*t],c,.92+.08*C(4*u)));
        if(rim){
          for(let k=0;k<3;k++)g.faces.push(rim[k],r[k],r[k+1],rim[k],r[k+1],rim[k+1]);
          g.faces.push(top,r[0],rim[0],low,rim[3],r[3]);
        }
        if(j===0||j===14)g.faces.push(base,top,r[0],base,r[0],r[3],base,r[3],low);
        rim=r;
      }
    }),
    fern:part(g=>{
      let prev;
      for(let j=0;j<=8;j++){
        const t=j/8,p=[.77*t*t,.95*t-.31*t*t*t,.09*S(t*3.14)];
        const a=g.add(p,0xc7cc53),b=g.add([p[0],p[1],p[2]+.021*(1.08-t)],0x597328);
        if(prev){
          g.faces.push(prev[0],a,b,prev[0],b,prev[1]);
          for(const side of [-1,1])g.blade(p,side*(1.36-.4*t),.31-.21*t,.13-.21*t,
            .049-.028*t,.068,0x277232,0x96c945);
        }
        prev=[a,b];
      }
    }),
    rush:part(g=>{
      for(let k=0;k<4;k++){
        const a=2.4*k,y=.64+.16*C(a);
        g.blade(origin,a,.34,y,.024,.12,0x375c2a,0xbbb655);
        g.lathe([.255*C(a),.75*y+.0848528,.255*S(a)],[[-.075,.013,0x718340],
          [.045,.044,0x794e28],[.211,.036,0xb98142],[.26,.008,0xeab968]],4,a,1,.13,.26*C(a));
      }
    }),
    rosette:part(g=>{
      for(let k=0;k<14;k++){
        const t=k/14;
        g.blade(origin,2.4*k,.70-.63*t,.18+.78*t,.091-.035*t,.23-.14*t,0x445333,0xa9b97a);
      }
    }),
    spar:part(g=>cluster(g,'spar')),
    talus:part(g=>cluster(g,'talus')),
    basalt:part(g=>cluster(g,'basalt')),
    sponge:part(g=>{
      for(let j=0;j<3;j++){
        const a=j*2.39,h=.71+.22*C(a),r=.124+.033*S(a);
        g.lathe([.21*C(a),0,.18*S(a)],[[-.09,r*.66,0x713446],[.48*h,r,0xc14b47],
          [.91*h,r*1.14,0xe97345],[h,r*1.31,0xffbb61],[h*.964,r*.92,0xffcc71],
          [h*.79,r*.78,0x631c32]],6,a,.93,.113,.4*C(a),.052);
      }
    }),
    cap:part(g=>{
      for(let j=0;j<2;j++){
        const x=.31*j,z=.26*j,h=.75-.32*j,r=.43-.16*j;
        g.lathe([x,0,z],[[-.12,.09,0x7c7484],[.35*h,.051,0xb4a1bf],[h,.07,0xf3e3db]],4,j,.92,.19,-.17);
        g.lathe([x-.17*h,h,z],[[-.13,.31*r,0xd299b5],[-.065,.89*r,0xe6bcd6],[-.034,r,0xffcfea],
          [.061,.76*r,0xbf66cd],[.13,.25*r,0x763399]],8,j,.92,.12,-.17,.064);
      }
    })
  });
})();
