/* V27 Bamboo Hollow: ice-bent moso, stormfall, and shaded side-stream life.
 * Visual references only (no source imagery embedded): field photos in
 * Artesanías de Colombia bamboo landscape report; the moso ice-storm field
 * study (10.1029/2009JG001234), and Hualien County stream habitat survey.
 */
u27Register(8,(()=>{
  'use strict';
  const TAU=Math.PI*2;
  const add=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const tint=(a,f)=>a.map(n=>n*f);
  const vec=(a,b)=>a.map((v,i)=>v-b[i]);
  const unit=(p)=>{const s=Math.hypot(...p)||1;return p.map(n=>n/s)};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  // Match actual generated bank triangles and their interpolated shoulder seam.
  const ground=uNaturalBank();
  function leaf(mesh,p,a,w,h,leafTile,col,pitch){
    uAttachedSpray(mesh,p,a,w,h,pitch,mesh.garden?11:leafTile,col,h*.19,.16);
  }
  function wood(mesh,axis,radius,segments,phase,stalk,split=false){
    const n=6,strips=[];
    const ages=[0];
    for(let i=1;i<segments;i++)ages.push(i/segments-.0027,i/segments,i/segments+.003);
    ages.push(1);
    for(let i=0;i<ages.length;i++){
      const t=ages[i],p=axis(t),dir=unit(vec(axis(Math.min(1,t+.021)),axis(Math.max(0,t-.021)))),
        E=unit(cross(dir,Math.abs(dir[1])<.87?[0,1,0]:[1,0,0])),F=cross(dir,E);
      const knot=i%3===2&&i<ages.length-1, r=radius*(1-.66*t)*(knot?1.13:1);
      const row=[];
      for(let j=0;j<n;j++){
        const a=phase+j*TAU/n,normal=E.map((v,k)=>v*Math.cos(a)+F[k]*Math.sin(a));
        const cut=split&&t===1?(j%2?1:-1)*radius*.26:0;
        row.push([...p.map((v,k)=>v+normal[k]*r+dir[k]*cut),j/n,t*segments,...normal]);
      }
      strips.push(row);
      if(!i)continue;
      for(let j=0;j<n;j++){
        const next=(j+1)%n,c=tint(stalk,(knot?1.19:i%3===0?.73:.97)*(.81+.22*Math.sin(phase+j*1.77)+.12*Math.cos(t*7)));
        mesh.quad(strips[i-1][j],row[j],row[next],strips[i-1][next],7,c);
      }
    }
    if(split){
      const end=axis(1),last=strips.at(-1),deep=axis(.978),inside=tint(stalk,.45),rind=[.586,.493,.256];
      for(let i=0;i<n;i++){
        const j=(i+1)%n,A=mix(last[i].slice(0,3),end,.26),B=mix(last[j].slice(0,3),end,.26);
        mesh.quad(last[i].slice(0,3),last[j].slice(0,3),B,A,7,rind);
        mesh.tri(A,B,deep,0,inside);
      }
    }
  }
  function branchFan(m,p,out,length,a,c,r,crowns){
    // This branch is a single straight segment at every distance.
    const branch=t=>add(p,out[0]*t*length,t*out[1]*length,out[2]*t*length);
    wood(m,branch,length*.022,1,a,tint(c,.79));
    for(let j=0;j<4;j++){
      const t=.28+j*.21,q=branch(t),w=length*(.27+.11*r())*(1-.40*t),h=w*(.36+.19*r()),
        az=a+j*2.39;
      leaf(m,q,az,w,h,j%3?1:2,[.94,1.10,.64],w*.37);
      leaf(m,q,az+1.54,w*.85,h*.81,1,[.84,.93,.58],-.41*w);
      if(crowns&&j%2===0)crowns.push([...q,az,w,h,w*.76]);
    }
  }
  function lean(m,z,x,size,side,r,crowns,dead){
    const wall=uTrailCreek(z)[1],from=side<0?Math.min(x,-8.2):Math.max(x,wall+.48),
      base=ground(z,from,-.038),toward=side<0?-2.8:2.8,
      reach=(toward-from)*(.68+.10*r()+.117*Math.sin(z*1.63)),dz=2.15+r()*3.05,
      foot=ground(z+dz,side<0?-5.34:5.34),top=Math.max(base[1]+size*1.63,foot[1]+8.2);
    // Geometry models a bend in the actual stalk, not y-following every ground
    // feature. It cannot reach the riding corridor below safe canopy height.
    const axis=t=>{
      const s=z+dz*t,lat=from+reach*t*t*(1.64-.64*t);
      const p=uPoint(s,lat,0);
      p[1]=base[1]+(top-base[1])*Math.sin(t*1.38);
      return p;
    };
    const green=dead?[.413,.371,.211]:[.228+.08*r(),.344+.09*r(),.182+.05*r()];
    const rad=.139+.066*r();
    wood(m,axis,rad,7,r()*TAU,green,dead);
    // A storm-bent culm can expose several metres of its last joint.
    // Give that joint a leafy tip, pinned to the exact rendered segment.
    // Keep the dry shoot's amber tint even on the folded sprays.
    const tip=axis(1),joint=axis(6/7);
    for(let i=0;i<4;i++){
      const angle=z*1.17+i*2.39,scale=(dead?.75:1.04)*(.92+.26*Math.cos(i+z));
      leaf(m,mix(joint,tip,.29+i*.235),angle,scale,scale*(.48+.12*Math.sin(angle)),2,
        dead?[1.21,.84,.46]:[.86,1.05,.69],scale*(i%2?.46:-.41));
    }
    if(crowns)(crowns.wood??=[]).push([base,axis(.62),rad,rad*.66]);
    const n=dead?2:4;
    for(let j=0;j<n;j++){
      const t=.38+j*.157,i=Math.floor(t*7),branch=mix(axis(i/7),axis((i+1)/7),t*7-i);
      const a=r()*TAU,away=t<.57?side:j%2?side:-side;
      // Toward the trail only above shoulder height, always short enough for a clear lane.
      const len=(1.03+r()*.94)*(away===side?1:.69);
      branchFan(m,branch,unit([away*(.30+r()*.28),.25+.28*r(),Math.sin(a)]),len,a,green,r,crowns);
    }
  }
  function fall(m,z,x,side,r){
    const drift=side*(r()-.42)*2.1,distance=2.2+3.4*r();
    const axis=t=>add(ground(z+t*distance,side<0?Math.min(x+t*drift,-7.2):Math.max(x+t*drift,uTrailCreek(z+t*distance)[1]+.31)),
      0,.044+(.19+.07*t)*Math.sin(Math.PI*t*.96),0);
    const c=[.424+.08*r(),.367+.06*r(),.221],phase=r()*TAU;
    wood(m,axis,.093+.076*r(),5,phase,c,true);
    for(let j=0;j<2;j++){
      const stem=axis(.24+j*.34),f=1.2+.65*r(),a2=phase+(j?-1.26:1.04);
      wood(m,t=>add(stem,Math.cos(a2)*t*f,.18*t,Math.sin(a2)*t*f),.042,2,a2,tint(c,.81),true);
    }
  }
  function near(m,index,seed,shade,crowns){
    // One asymmetric storm pocket per 64 m generation block, with broad untouched groves between.
    // Marker position varies by seed and never modifies ground geometry or progress.
    const group=Math.floor(index/4),choose=stream(seed^Math.imul(group+799,0x52ce729d)^0x6a8e7c63);
    const chosen=group*4+Math.floor(choose()*4); if(chosen!==index)return;
    const r=stream(seed^Math.imul(index+19,0x57f32b15)^0x471839),z=index*16+3.3+r()*3.7,side=r()<.61?-1:1;
    const x=(s)=>side<0?-10.3:r()*1.34+uTrailCreek(s)[1]+.75;
    const start=x(z);
    const variants=r();
    lean(m,z,start,3.8+r()*2.2,side,r,crowns,variants>.81);
    if(variants<.81){const next=z+1.3+r()*1.42;lean(m,next,x(next)+side*(.83+r()),4.0+r()*1.34,side,r,crowns,false)}
    if(variants<.51){const next=z+2.17+r()*.88;lean(m,next,x(next)+side*1.89,3.2+r()*1.55,side,r,crowns,true)}
    for(let i=0;i<2;i++){
      const loc=z-.79+i*2.1+r(),lx=side<0?-7.37-r()*1.14:uTrailCreek(loc)[1]+.47+r()*.56;
      fall(m,loc,lx,side,r);
    }
  }
  return {near};
})());
