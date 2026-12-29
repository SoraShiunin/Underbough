// The split hull, a coral cathedral and the ribs of a long-dead leviathan.
function uSitesreef({v,side,g,P,G,h,far,mid}){
  const {C,S,tau,offset,mix,tint,coral,shell}=UBForm,m=g.m,c=uPigment;
  const chalk=c('bfc4a5'),umber=c('6e7c68'),jade=c('27857c'),ochre=c('e8a654'),rose=c('d66352');
  if(!v){
    const lod=far?0:mid?1:2;
    const [n,src]=U_BRIG[lod];
    const raw=atob(src),bytes=Uint8Array.from(raw,x=>x.charCodeAt(0)),d=new DataView(bytes.buffer);
    const points=[],colors=[],type=[];
    for(let i=0;i<n;i++){
      const b=i*10,x=d.getInt16(b,true)/640,y=d.getInt16(b+2,true)/640,z=d.getInt16(b+4,true)/640;
      const p=P(x,y,z);
      if(y<-1)p[1]=Math.min(p[1],G(x,z,-.75)[1]);
      points.push(p);colors.push([bytes[b+6]/255,bytes[b+7]/255,bytes[b+8]/255]);type.push(bytes[b+9]?7.04:1.32);
    }
    for(let i=n*10;i<bytes.length;i+=6){
      const a=d.getUint16(i,true),b=d.getUint16(i+2,true),j=d.getUint16(i+4,true);
      m.tri(points[a],points[b],points[j],type[a],colors[a],colors[b],colors[j]);
    }
    if(!far)for(const s of [-1,1])for(let i=0;i<5;i++){
      // Match the third-highest plank and a rib at this exact station.
      const z=-14+(i*3+1)*27/14,t=z/15.5,f=.77;
      const p=P(s*(7.52+1.23*(1-t*t)+1.85*f),-3.85+(8.95+3.45*t*t+s*.49+.45*S(z*.56))*f,z);
      g.sweep([p,offset(p,-.77*s,.29,-.18)],[.46,.21],jade,28,5,jade);
      g.rosette(p,1.44,.81,i%2?jade:rose,i%2?ochre:chalk,9,27);
    }
  }else if(v===1){
    for(let j=0;j<3;j++){
      const z=8.6*(j-1),height=j===1?19:14.1;
      for(const s of [-1,1]){
        const p=G(s*10.8,z,-2),e=P(s*9.67,9.3,z);
        const mid=P(s*7.7,height*.79,z+.5),end=P(0,height,z-.37);
        g.sweep([p,P(s*10.25,4.5,z),e,mid,end],[3.25,2.95,2.28,1.66,1.37],umber,28,11,chalk);
        const tips=far?1:2;
        for(let i=0;i<tips;i++){
          const base=offset(i%2?e:mid,s*(i%2?.12:.66),-.25,-1.34+.42*i);
          coral(g,base,i*2.39,1.88+1.12*S(i*.823+.65)**2,i%3?rose:jade,ochre);
        }
        if(!far){
          const a=P(s*9.5,4,z-1.6);
          g.pebble(a,1.91,.73,1.5,rose,28,.32,.52,8);
          g.rosette(a,2.11,1.67,jade,ochre,8,27);
        }
      }
      coral(g,P(0,height+.68,z),1,3.8,rose,chalk);
    }
  }else{
    const ivory=c('ddd4aa');
    for(let s of [-1,1]){
      const root=G(s*11,-11,-1.6),to=P(s*8.6,6,-14);
      g.sweep([root,P(s*10.4,4,-10),to,P(s*7.5,5,-18)],[1.98,2.28,1.16,.41],umber,7.04,10,ivory);
      g.sweep([root,P(s*9.5,1.2,-17)],[1.12,.34],umber,7.04,9,ivory);
      for(let j=0;j<8;j++){
        const z=2.92*j-8.8,bend=1-S(j*.45)*.38;
        const p=G(s*(8.8+bend),z,-.95);
        const rib=[p,P(s*10,3.1,z),P(s*8.49,7.01,z-.12),P(s*5,9.75,z-.81),P(0,11.02,z-.4)];
        if((s<0&&j===3)||(s>0&&j===1))rib.length=3;
        g.sweep(rib,[.82,.81,.65,.51,.34],umber,7.041,9,ivory);
        if(!far){
          const ledge=offset(rib[1],-.36*s,.31,-.23);
          g.pebble(ledge,1.5,.34,1.14,j%2?rose:ochre,28,.15,.65,7);
          g.rosette(ledge,1.05,1.1,jade,chalk,7,27);
        }
        if(s<0){
          const a=P(0,11.36,z-.4);
          g.pebble(a,1.21,.85,1.55,chalk,7.04,.02,.71,8);
          g.sweep([a,offset(a,0,2.41,.7)],[.63,.085],chalk,7.04,6,ivory);
        }
      }
    }
    g.sweep([P(0,11.36,-9.6),P(0,11.36,2),P(0,11.36,13)],[.8,.74,.58],chalk,7.04,8,umber);
  }
  for(const s of [-1,1]){
    for(let j=0;j<(far?2:5);j++){
      const z=-14+6.6*j,r=G(s*(7.6+g.r()*1.34),z,-.18);
      g.rosette(r,1,1.13+1.35*g.r(),jade,c('aaca81'),8,27);
      if(!far)shell(g,offset(r,0,.24),.4,.43,rose,chalk);
    }
  }
}
