// The Sunken Brig. Local metres, with the origin on the tread between
// the two halves of the hull. Only placement depends on the current route.
const UBrig=(()=>{
  const levels=[],wood=['7a533a','8c6748','644e3d','9e764e','775437','523d35'];
  const oysters=['ba804e','ac6c36','d49358'];
  const {sin,cos,PI}=Math;

  // Ribs, planks, braces and reef growth share this bent hull surface.
  function hull(side,z,f){
    const t=z/15.5,lip=5.1+3.45*t*t+side*.49+.45*sin(z*.56);
    return [side*(7.52+1.23*(1-t*t)+1.85*f),-3.85+(lip+3.85)*f,z];
  }

  class Part {
    constructor(material=1.32){
      this.material=material;this.points=[];this.colors=[];this.faces=[];
    }
    vertex(p,color,gain){
      this.points.push(p);
      this.colors.push(color.map(v=>Math.round(Math.min(1,gain*v)*255)/255));
    }
    // A tapered solid timber, rope or strip of reef, including both ends.
    stick(a,b,depth,width,paint,n=4,taper=1){
      const {rgb,add,sub,mul,cross,unit}=UBSculpt;
      const axis=unit(sub(b,a)),normal=Math.abs(axis[1])<.9?[0,1,0]:[0,0,1];
      const v=unit(cross(axis,normal)),u=unit(cross(v,axis)),color=rgb(paint);
      const start=this.points.length,end=start+n;
      for(let ring=0;ring<2;ring++){
        const origin=ring?b:a,radius=ring?taper:1;
        for(let j=0;j<n;j++){
          const angle=PI*.25+2*PI*j/n,c=cos(angle);
          const delta=add(mul(u,c*depth*radius),mul(v,sin(angle)*width*radius));
          this.vertex(add(origin,delta),color,(ring?1.1:.91)*(.83+.18*c));
        }
      }
      for(let j=0;j<n;j++){
        const i=(j+1)%n;
        this.faces.push(start+j,start+i,end+i,start+j,end+i,end+j);
      }
      for(let j=1;j<n-1;j++){
        this.faces.push(start,start+j+1,start+j,end,end+j,end+j+1);
      }
    }
    sail(left,right,fall,paint,seed,columns,rows){
      const {rgb,lerp,add}=UBSculpt,color=rgb(paint);
      // Torn hems keep their own seed so building another tier never
      // advances the site decoration stream.
      const random=stream(seed);
      for(let i=0;i<=columns;i++){
        const t=i/columns,top=lerp(left,right,t);
        const hem=(i%5===1||i%7===6)?.30+.7*random():.93+.2*random();
        for(let j=0;j<=rows;j++){
          const f=j/rows,edge=j===rows;
          const billow=.93*sin(f*2.7)*sin(PI*t)+.18*f*cos(13*t);
          const p=add(top,[.5*f+.18*sin(9*t),-fall*f*(edge?hem:.91),
            billow+(edge&&i%6===2?.61:0)]);
          const index=this.points.length,prev=index-rows-1;
          this.vertex(p,color,(.85+.22*sin(t*24))*(1-.46*f));
          if(i&&j&&!(edge&&i%8===5&&columns>9)){
            this.faces.push(prev-1,prev,index,prev-1,index,index-1);
          }
        }
      }
    }
  }

  function build(level){
    const {add,lerp}=UBSculpt;
    const spars=new Part(),ribs=new Part(),cloth=new Part(7.04),lines=new Part();
    const ribCount=[6,10,15][level],bands=[2,4,8][level],planks=[4,6,8][level];
    const plankDepth=[1.95,1.13,.53][level],step=29.2/planks;
    for(const side of [-1,1]){
      for(let j=0;j<ribCount;j++){
        const z=-14+j*27/(ribCount-1),lo=hull(side,z,0),knee=hull(side,z,.42);
        const hi=hull(side,z,1.13+.14*sin(j*2.35));
        if(level)ribs.stick(lo,knee,.42,.49,'593e2e');
        ribs.stick(level?knee:lo,hi,.40,.45,wood[j%6],4,.68);
        if(level===2&&j%2)ribs.stick(hi,add(hi,[-.21*side,.62,.18]),.19,.25,'bb9563',4,.17);
      }
      for(let k=0;k<bands;k++){
        const f=.23+k*.75/(bands-1);
        for(let j=0;j<planks;j++){
          if((j*7+k*17+side+13)%13<2&&k+1<bands)continue;
          const z=-14.6+j*step,a=hull(side,z,f),b=hull(side,z+step+.12,f);
          a[0]-=.21*side;b[0]-=.21*side;
          spars.stick(a,b,plankDepth,.29,wood[(j*31+k*11)%6]);
        }
      }
      if(level)for(const z of [-12,10]){
        const a=hull(side,z,.77);
        spars.stick(a,add(a,[-side*.46,1.1,-.33]),.31,.41,'a18555',6);
      }
      for(const z of [-14,13])spars.stick(hull(side,z,.15),[side*6.92,9.43,z-.27],.49,.54,'77563d',6);
    }

    // Raked masts, sloping yards and rigging above the clear passage.
    const corners=[5,8,10][level];
    for(const [sign,z,h] of [[-1,-6,20.85],[1,8,17.1]]){
      const mast=[sign*8.81,-3,z],tip=[sign*4.85,h,z-1.6],elbow=[sign*7.33,9.81,z-.7];
      spars.stick(mast,elbow,.58,.58,'764a30',corners);
      spars.stick(elbow,tip,.45,.45,'876642',corners,.53);
      const yard=lerp(elbow,tip,.64);
      const left=add(yard,[-8.6,-sign*1.35,-1.3]),right=add(yard,[8.6,sign*1.35,1.3]);
      spars.stick(left,right,.24,.25,'745137',6);
      cloth.sail(left,right,sign<0?5.1:4.12,sign<0?'d4b87b':'be7653',sign+8,[6,13,22][level],[2,3,5][level]);
      if(level){
        for(const p of [left,right])lines.stick(p,tip,.066,.066,'493d30',3);
        for(let k=0;k<2*level;k++)lines.stick(hull(sign,z+1.91*(k-1.5),1),tip,.044,.044,'897044',3);
        if(level===2)for(let k=0;k<8;k++){
          const p=lerp(elbow,tip,.18+k*.082);
          lines.stick(add(p,[0,0,-1.52+k*.128]),add(p,[0,0,1.52-k*.128]),.051,.051,'65482b',3);
        }
      }

      // Each beam has buried knees even at the silhouette tier.
      const beam=[0,8.94+sign*.44,z-.5];
      spars.stick(add(beam,[-10,0,-.52]),add(beam,[10,0,.52]),.42,.51,'6a4532',6);
      for(const end of [-1,1]){
        const anchor=hull(end,z,.55),cap=add(beam,[end*8.64,0,end*.449]);
        spars.stick(anchor,cap,.41,.42,'855039',level===2?6:4,.69);
        if(level){
          lines.stick(add(beam,[end*6,0,end*.31]),hull(end,z,.98),.18,.18,'73604f');
          spars.stick(lerp(anchor,cap,.64),add(beam,[end*6.37,0,end*.331]),.21,.23,'b58b63');
        }
        if(level===2){
          for(let k=0;k<3;k++){
            const a=add(cap,[-.54*k*end,.16,-.06*k]);
            spars.stick(a,add(a,[-.34*end,.17*k-1.11,sign*(1.72+k*.49)]),.182,.43,wood[(k+end+6)%6],4,.67);
          }
          for(let k=0;k<3;k++){
            const a=lerp(anchor,cap,.24+.17*k);
            spars.stick(a,add(a,[-.91*end,.11,.08*k]),.21,.57,oysters[k],5,.57);
          }
        }
      }
      if(level===2)cloth.sail(tip,add(tip,[2.55,-.24,.21]),1.12,'b4462c',72,7,2);
    }
    if(!level)lines.stick([-4.85,20.85,-7.6],[4.85,17.1,6.4],.072,.072,'584330',3);
    return [spars,ribs,cloth,lines];
  }
  return {hull,shape(level){return levels[level]??=build(level)}};
})();
