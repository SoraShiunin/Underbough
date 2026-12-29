/* Underbough lithology. Shapes are ground-embedded, seeded, and decorative.
 * Bryce Canyon's connected fins; Yosemite's exfoliating jointed granite;
 * and the varied dipping slate and siltstone faces at Hell's Mouth, Cornwall.
 * The Blood WebGL2 pass projects mineral scans onto these ridges. */
(() => {
  const TAU=Math.PI*2, PI=Math.PI, MAT=7, sat=x=>Math.max(0,Math.min(1,x));
  const mix=(a,b,t)=>a+(b-a)*t, blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
  const shade=(a,s)=>a.map(v=>sat(v*s));
  const sub=(a,b)=>a.map((v,i)=>v-b[i]), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const normal=(a,b,c)=>{const n=cross(sub(b,a),sub(c,a)),d=Math.hypot(...n)||1;return n.map(v=>v/d);};
  const uGeoIds=Object.freeze([3,6,9]);
  const L={
    3:{stone:[.425,.414,.393],bright:[.57,.553,.52],dark:[.298,.313,.301],soil:[.36,.346,.27],leaf:[.29,.34,.19],tip:[.44,.45,.26],height:5.0,width:4.7},
    6:{stone:[.61,.376,.248],bright:[.73,.54,.369],dark:[.423,.254,.179],soil:[.49,.309,.208],leaf:[.35,.385,.24],tip:[.49,.47,.283],height:8.8,width:4.4},
    9:{stone:[.415,.429,.414],bright:[.63,.623,.545],dark:[.285,.31,.295],soil:[.32,.341,.267],leaf:[.255,.317,.192],tip:[.40,.338,.37],height:3.1,width:5.8},
  };
  // Share the bank rows with rooted vegetation. Decorative geometry meets
  // the existing bank; collision surfaces and route warp do not change.
  const bank=uNaturalBank();
  function smooth(p,n){return [...p,0,0,...n];}
  function face(m,p,q,r,s,ca,cb,cc,cd,rounded=false,material=MAT){
    if(rounded){
      const n=normal(p,q,s),nn=normal(q,r,s),mid=sub(n,nn.map(v=>-v)),l=Math.hypot(...mid);
      if(l>1e-7){const v=mid.map(a=>a/l);m.tri(smooth(p,n),smooth(q,v),smooth(s,v),material,ca,cb,cd);m.tri(smooth(q,v),smooth(r,nn),smooth(s,v),material,cb,cc,cd);return;}
    }
    m.tri(p,q,s,material,ca,cb,cd).tri(q,r,s,material,cb,cc,cd);
  }
  function collection(index,seed,id){
    const r=stream(seed^Math.imul(index+7,0x78113dff)^Math.imul(id,13851761)),z0=index*16,a=[],c=L[id],side=r()<.5?-1:1;
    const make=(z,dir,hero)=>{
      const creek=uTrailCreek(z),near= id===6?8.6: id===3?8.1:8.5;
      const x=Math.max(near+r()*4,dir>0?creek[1]+2.5:0);
      a.push({z,x,side:dir,len:(hero?5.8:3.6)+r()*(hero?5.2:3.8),h:c.height*(hero?1:.48)*(.71+.60*r()),width:c.width*(.70+.64*r()),key:Math.floor(r()*4294967296)});
    };
    if(r()<(id===9?.79:.83))make(z0+5+r()*6,id===9?-1:side,true);
    if(r()<(id===9?.18:.39))make(z0+4+r()*8,-side,false);
    return a;
  }
  // Common crossed lobes make a ridge from coarse erosion, rather than
  // isolated capped solids. Bed heights/color correlate along each entire outcrop.
  function mass(m,a,id,grade,sample){
    const c=L[id],r=stream(a.key),phase=r()*TAU,ribFreq=1.8+r()*2.9,shift=(r()-.5)*a.h*.19,
      mainPeak=.34+r()*.29,crack=.25+r()*.48,dip=(r()-.37)*(id===9?.65:id===6?.10:.23);
    const terraces=id===6?[0,.075,.16,.24,.31,.39,.45,.49,.59,.63,.72,.79,.86,.92,1]:id===3?[0,.13,.29,.45,.64,.78,.91,1]:[0,.13,.22,.33,.41,.53,.61,.73,.80,.88,1];
    const lobe=Array.from({length:terraces.length},(_,k)=>.86+.25*r()+((k%3)===0?.12:0));
    const steps=grade===2?(id===6?21:15):grade===1?10:7;
    const rows=grade===2?terraces:terraces.filter((_,k)=>k% (grade===1?2:3)===0||k===terraces.length-1);
    const front=[],backs=[],colors=[],toptints=[];
    for(let j=0;j<=steps;j++){
      const t=j/steps,v=2*t-1;
      const taper=Math.min(1,Math.max(0,Math.sin(t*PI))*1.45)**(id===6?.53:id===3?.45:.36);
      const rib=Math.sin(t*PI*ribFreq+phase),rib2=Math.sin(t*PI*(ribFreq*2.7)+phase*1.7);
      const finger=.75+.21*Math.exp(-((t-mainPeak)**2)*15)+.15*Math.exp(-((t-.77)**2)*39);
      const throat=Math.exp(-((t-crack)**2)*825),softBand=Math.cos(t*7.7+phase)*.07;
      let height=a.h*(id===6?taper*(finger+.103*rib+.040*rib2-.10*throat):
        id===3?taper*(.69+.22*finger+.154*rib+.061*rib2+softBand-.27*throat):
        taper*(.72+.115*rib+.056*rib2-.085*throat));
      height=Math.max(.12,height);
      const line=a.x+a.width*(v*.20+rib*.14+rib2*.027+throat*.15);
      const drainage=Math.max(0,Math.sin(t*9.9+phase)+.42*rib2-.49);
      const slab=Math.sign(Math.sin(t*11.7+phase*.52))*(.030+.035*rib);
      const layerFace=(b,level)=>id===3?slab*Math.pow(level,1.51)*(1+.40*(b%3)):
        id===6?.079*drainage*Math.sin(b*.98+phase)*level+.037*slab:
          .117*slab*level+.037*Math.sin(t*14.9+b*.63+phase)*level;
      const z=a.z+v*a.len*.5;
      const base=sample(z,a.side*line),toe=sample(z,a.side*(line-a.width*.27));
      height+=Math.max(0,base[1]-toe[1])*.32*taper;
      front.push([]);backs.push([]);colors.push([]);
      for(let k=0;k<rows.length;k++){
        const f=rows[k],b=terraces.indexOf(f),cap=f>.86;
        const peel=id===6? .46*Math.sqrt(f)+f*.10+lobe[b]*.13+f*rib*.17+f*throat*.20 :
          id===3 ? .32*f+.19*f*f+.11*(lobe[b]-1)+f*throat*.26-.11*rib*f :
          .40*f+.19*lobe[b]+f*rib*.14;
        const foot=f===0?-.29:peel;
        const x=line+a.width*(foot+layerFace(b,f));
        const cut=id===6?(drainage*.026*Math.sin(b*1.77+phase)):id===9?.047*v*Math.sin(b*.63+phase):.024*Math.sin(b+.51)*throat;
        const bedding=(dip*v+v*v*.05+rib2*.035+cut)*height*Math.sin(f*PI*.85);
        const uplift=-.31+height*f+bedding;
        const p=uPoint(z+(shift*v+a.width*.085*rib2)*f,a.side*x,0);
        const back=uPoint(z+shift*v*f,a.side*(x+a.width*(.24+(.50-f*.38)*taper)),0);
        p[1]=mix(base[1],toe[1],f===0?.86:0)+uplift;
        const bedAt=sample(z,a.side*(x+a.width*(.24+(.50-f*.38)*taper)));
        if(f===0)p[1]=Math.min(p[1],sample(z,a.side*x)[1]-.27);
        back[1]=Math.min(p[1]-Math.min(height*.21,1.9)*f,bedAt[1]+uplift*.64);
        front.at(-1).push(p);backs.at(-1).push(back);
        const weathered=cap?.16:(.16+.38*Math.cos(b*2.62+phase)**4),fine=Math.sin(t*36.2+b*.72+phase)*.038;
        let tint=blend(c.stone,b%4===2||cap?c.bright:c.dark,weathered);
        if(id===6&&(b===6||b===10))tint=blend(tint,c.bright,.42);
        if(id===3){
          const spall=(b===2||b===5?.18:.04)+throat*.44+.21*drainage;
          tint=blend(tint,c.dark,sat(spall));
        }
        if(id===9)tint=blend(tint,c.soil,(cap?.21:.07)+.13*Math.max(0,rib));
        if(f===0)tint=blend(tint,c.soil,.61);
        const mantle=id===3?[.54,.56,.431]:id===6?[.66,.461,.298]:[.54,.573,.394];
        const weather=sat((.38+.58*drainage-.37*f)*(.47+.51*Math.sin(t*8.3+phase+b*.27)**2));
        tint=blend(tint,mantle,weather*(id===6?.21:.35));
        colors.at(-1).push(shade(tint,.96+fine+rib2*.039-throat*.12));
      }
      toptints.push(shade(blend(c.stone,c.soil,.28),.92+.10*rib2));
    }
    const strata=id===6?23:24;
    for(let j=0;j<steps;j++){
      const [a0,b0,ca,cb]=[front[j],front[j+1],colors[j],colors[j+1]],top=rows.length-1;
      for(let k=0;k<top;k++){
        if(a.side>0)face(m,a0[k],b0[k],b0[k+1],a0[k+1],ca[k],cb[k],cb[k+1],ca[k+1],k%3!==2,strata);
        else face(m,b0[k],a0[k],a0[k+1],b0[k+1],cb[k],ca[k],ca[k+1],cb[k+1],k%3!==2,strata);
      }
      const c0=toptints[j],c1=toptints[j+1],pa=backs[j][top],pb=backs[j+1][top],endA=sample(a.z+(2*j/steps-1)*a.len*.5,a.side*(a.x+a.width*1.52)),endB=sample(a.z+(2*(j+1)/steps-1)*a.len*.5,a.side*(a.x+a.width*1.52));
      const shoulder=(crest,base,t,jj)=>{
        const lift=Math.max(0,crest[1]-base[1]),a=t*t*(3-2*t);
        return [mix(crest[0],base[0],t),mix(crest[1],base[1]-.41,a)+Math.sin(PI*t)*Math.sin(jj*1.83+phase)*Math.min(.185,lift*.11),mix(crest[2],base[2],t)];
      };
      const qA=shoulder(pa,endA,.30,j),qB=shoulder(pb,endB,.30,j+1),rA=shoulder(pa,endA,.68,j),rB=shoulder(pb,endB,.68,j+1),sA=shoulder(pa,endA,1,j),sB=shoulder(pb,endB,1,j+1);
      const topFace=(a0,b0,a1,b1,v,w)=>a.side>0?face(m,a0,b0,b1,a1,shade(c0,v),shade(c1,v),shade(c1,w),shade(c0,w),true,strata):face(m,b0,a0,a1,b1,shade(c1,v),shade(c0,v),shade(c0,w),shade(c1,w),true,strata);
      topFace(a0[top],b0[top],pa,pb,1,.96);
      if(grade===2){
        topFace(pa,pb,qA,qB,.96,.93);
        topFace(qA,qB,rA,rB,.93,.86);
        topFace(rA,rB,sA,sB,.86,.68);
      }else topFace(pa,pb,sA,sB,.96,.68);

    }
  }
  function clast(m,p,r,d,c,along,across){
    const n=5+Math.floor(r()*3),turn=r()*TAU,elong=.56+r()*.55,peak=.35+r()*.5,
      foot=[],shoulder=[],upper=[];
    for(let j=0;j<n;j++){
      const a=j*TAU/n+turn+(r()-.5)*.24,x=Math.cos(a)*d,z=Math.sin(a)*d*elong,k=.44+r()*.46;
      const contact=bank.world(p[0]+x*k,p[2]+z*k,along,across,-.046);
      contact[1]=Math.min(contact[1],p[1]-d*.19);
      foot.push(contact);
      shoulder.push([p[0]+x,p[1]+d*(.09+r()*.23),p[2]+z]);
      upper.push([p[0]+x*k+d*.17,p[1]+d*(peak-.25+r()*.23),p[2]+z*k+d*.085]);
    }
    const cap=[p[0]+d*.18,p[1]+d*peak,p[2]+d*.16];
    for(let j=0;j<n;j++){
      const k=(j+1)%n,cl=shade(c,.78+.36*r()),high=shade(cl,1.19);
      face(m,foot[k],foot[j],shoulder[j],shoulder[k],shade(cl,.79),shade(cl,.79),cl,cl);
      face(m,shoulder[k],shoulder[j],upper[j],upper[k],cl,cl,high,high);
      m.tri(upper[k],upper[j],cap,MAT,high,high,shade(c,1.23));
    }
  }
  function scrub(m,p,h,r,c,id){
    const a0=r()*TAU,cols=id===9?[c.leaf,c.tip,shade(c.tip,1.15)]:[shade(c.leaf,.66),c.leaf,c.tip],n=id===9?13:8;
    for(let j=0;j<n;j++){
      const a=a0+j*2.39996,l=h*(.24+.56*r()),ox=Math.cos(a),oz=Math.sin(a),lean=h*(.3+r()*.32);
      const top=[p[0]+ox*lean+.09*l,p[1]+l,p[2]+oz*lean],mid=[p[0]+ox*lean*.35,p[1]+l*.66,p[2]+oz*lean*.35],w=l*(id===9?.13:.052);
      m.tri([p[0]+oz*w*.23,p[1]-.02,p[2]-ox*w*.23],mid,[p[0]-oz*w*.23,p[1]-.02,p[2]+ox*w*.23],3,cols[0],cols[1],cols[0]);
      m.tri([mid[0]+oz*w,mid[1],mid[2]-ox*w],top,[mid[0]-oz*w,mid[1],mid[2]+ox*w],3,cols[1],cols[2],cols[1]);
      if(id===9)m.tri([mid[0]+w,mid[1]-.02,mid[2]],top,[mid[0]-w,mid[1],mid[2]],3,cols[1],cols[2],cols[1]);
    }
  }
  // Wind prunes the shrub on the exposed side; flowering racemes collect
  // on the long leeward side and leave dark, low woody interiors between mats.
  function heath(m,z,x,r,detail){
    const safe=(q,l)=>bank(q,x<0?Math.min(l,-5.30):Math.max(l,uTrailCreek(q)[1]+.44));
    const p=safe(z,x),rx=.8+r()*1.23,rz=1.18+r()*1.6,wind=.19+r()*.15,spin=r()*TAU;
    const floor=[.218,.228,.143],greens=[.269,.302,.172],pink=[.53,.286,.449],lav=[.67,.387,.58],deep=[.362,.194,.319];
    const rim=[],n=detail?13:9,groups=detail?10:3;
    for(let i=0;i<n;i++){
      const a=i*TAU/n+spin,w=.62+.38*r(),zz=z+Math.sin(a)*rz*w,xx=x+Math.cos(a)*rx*w;
      const q=safe(zz,xx);q[1]-=.017+.04*r();rim.push(q);
    }
    const hub=[p[0]+wind*.33,p[1]+.23+r()*.14,p[2]+wind*.38];
    for(let i=0;i<n;i++){
      const v=r()**2;
      m.tri(rim[(i+1)%n],rim[i],hub,3,shade(floor,.85+.3*r()),shade(greens,.76+.34*r()),blend(greens,deep,v*.72));
    }
    for(let k=0;k<groups;k++){
      const ang=k*2.39996+spin,dist=.31+.55*r(),q=safe(z+Math.sin(ang)*rz*dist,x+Math.cos(ang)*rx*dist),
        h=.18+.49*r(),leans=(.42+.5*r())*h,ends=[q[0]+wind*leans,q[1]+h,q[2]+leans],w=.068+h*.16;
      const stem=[q[0]+wind*h*.28,q[1]+h*.69,q[2]+leans*.38], tip=blend(pink,lav,r());
      m.tri([q[0]-w*.37,q[1]-.015,q[2]],stem,[q[0]+w*.37,q[1]-.015,q[2]],3,floor,greens,floor);
      const sprays=detail?4:2;
      for(let j=0;j<sprays;j++){
        const t=(j+.55)/sprays,s=j%2?-1:1,ax=mix(stem[0],ends[0],t),ay=mix(stem[1],ends[1],t),az=mix(stem[2],ends[2],t),
          span=w*(.21+.73*Math.sin(PI*t)),short=h*.14;
        const a=[ax,ay-short,az],b=[ax+s*span,ay+short*.3,az-span*.27],c=[ax,ay+short,az+span*.43],d=[ax-s*span*.51,ay+short*.06,az+span*.20];
        m.tri(a,b,c,3,deep,tip,lav).tri(a,c,d,3,deep,lav,pink);
      }
    }
  }
  function heathGroups(m,index,seed,detail){
    const r=stream(seed^Math.imul(index+9,0x71a1dc1));
    for(let i=0;i<4;i++){
      const side=-1,center=index*16+1.7+(i+.1+.8*r())*3.1,
        edge=side<0?5.8:uTrailCreek(center)[1]+1.27,bankX=edge+.45+r()*2.9;
      const count=detail?2+Math.floor(r()*3):1;
      for(let j=0;j<count;j++){
        const z=center+(r()-.5)*3,x=side*(bankX+r()*1.5);
        heath(m,z,x,r,detail);
      }
    }
  }
  function uGeoScenery(mesh,index,seed,id,groundShade,crowns){
    const c=L[id];if(!c)return;
    if(id===9)heathGroups(mesh,index,seed,true);
    for(const a of collection(index,seed,id)){
      mass(mesh,a,id,2,bank);
      const r=stream(a.key^0x608fd1a2);
      for(let j=0;j<(id===6?16:12);j++){
        const z=a.z+(r()-.5)*a.len*1.56,side=a.side;
        const x=side*Math.max(side<0?5.2:uTrailCreek(z)[1]+.28,a.x-a.width*(.14+.59*r())),p=bank(z,x);
        const d=.105+(r()**2)*.91;
        clast(mesh,p,r,d,blend(c.stone,c.soil,.22+.38*r()),z,x);
        if((id!==9||side<0)&&(j+index)%3===0){const s=bank(z+.43,x+side*.4);scrub(mesh,s,.27+r()*.35,r,c,id);}
      }
    }
    const r=stream(seed^Math.imul(index,0x3c479193)^id);
    for(let j=0;j<6;j++){
      const z=index*16+1+j*2.1+r(),side=r()<.5?-1:1,edge=side<0?5.7:uTrailCreek(z)[1]+.35,x=side*(edge+r()*2.7);
      if(id!==9||side<0)scrub(mesh,bank(z,x),.22+r()*(id===9?.56:.41),r,c,id);
    }
  }
  function uGeoDistance(mesh,index,seed,id){
    if(!L[id])return;for(const a of collection(index,seed,id))mass(mesh,a,id,0,bank);
  }
  function uGeoValley(mesh,section,seed,id){
    if(!L[id])return mesh;
    const start=section*VALLEY_SECTION,r=stream(seed^Math.imul(section+11,0x6da11085)^Math.imul(id,873429));
    if(mesh.forestStart===undefined)mesh.forestStart=mesh.triangles*3;
    const sample=(z,x)=>uPoint(z,x,uValleyRidge(z,x,seed));
    for(let j=0;j<(id===9?4:3);j++){
      const side=j%2===0?-1:1,inner=64+j*21+r()*12,z=start+7+(j+r())*(VALLEY_SECTION-14)/(id===9?4:3),
        h=(id===6?11:id===3?6.6:4.1)*(1+r()*.68),width=(id===6?10:13)+r()*9,
        key=Math.floor(r()*4294967296),a={z,side,x:inner,h,width,len:17+r()*15,key};
      if(id!==9||side<0||j===3)mass(mesh,a,id,j===0?1:0,sample);
    }
    return mesh;
  }
  Object.assign(globalThis,{uGeoIds,uGeoScenery,uGeoDistance,uGeoValley});
})();
