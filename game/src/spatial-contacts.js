// The route exports four interaction primitives. Keep their tests and centres
// intact. All geometry below is drawn against the tessellated riding surface.
const UContactArt=(()=>{
  const {Form,tau,C,S,offset,polar,mix,tint,axes,frond,shell,coral,toadstool}=UBForm;
  const base=(z,x,y=0)=>uDetailTread(z,x,y);
  function grounding(z,x,a,scale){
    const c=C(a)*scale,s=S(a)*scale;
    return (u,h,w)=>base(z+u*s+w*c,x+u*c-w*s,h*scale+.007);
  }
  // Folded palmate outline. Both the prop and the airborne samara use the
  // same pigments, but only the trail version follows the actual facets.
  function maple(g,f,c,d){
    const tip=f(.16,.075,0),mid=f(-.29,.036,0);
    const outline=[[-.42,0],[-.65,-.42],[-.28,-.38],[-.43,-.83],[-.08,-.69],[.30,-.91],[.20,-.39],[.57,-.49],[.51,-.22],[1,0]];
    for(const s of [-1,1]){
      let p;
      for(let j=0;j<outline.length;j++){
        const [u,v]=outline[j],q=f(u,.035+.06*(j%2),v*s);
        if(p)g.m.tri(tip,p,q,3,d,tint(c,.91),j%2?d:c);
        p=q;
      }
    }
    g.m.tri(mid,f(-1.01,.04,-.026),f(-.94,.035,.054),3,d,d,c);
  }
  function curl(g,p,a,l,c,d,mat=3){
    // Paper bark and bamboo sheaths bend around the short axis.
    const f=axes(p,a,l);
    let L,R;
    for(let i=0;i<7;i++){
      const t=i/6,arc=t*4.4-1.10,y=.30-.32*C(arc),z=.34*S(arc);
      const q=f(-.89+.14*S(arc*4),y,z),r=f(.83+.08*C(arc*6),y+t*.16,z+.13);
      if(i)g.m.tri(L,q,r,mat,d,c,d).tri(L,r,R,mat,d,d,c);
      L=q;R=r;
    }
  }
  function chip(g,p,a,r,c,d,count=5,h=.26,mat=0){
    const f=axes(p,a,r),rim=Array.from({length:count},(_,i)=>{
      const t=tau*i/count,b=.79+.23*S(i*4.7+a);
      return f(C(t)*b,-.033+.063*C(2*t),S(t)*b*.72);
    });
    const apex=f(-.18,h,-.14),foot=f(.04,-.22,.13);
    g.cap(apex,rim,mat,c,false,d);g.cap(foot,rim,mat,tint(c,.70),true);
  }
  function pad(g,f,c,d,flower){
    const p=f(0,.067,0);
    let q;
    for(let i=0;i<=11;i++){
      const a=.23+5.82*i/11,r=f(C(a),.027+.026*C(4*a),.84*S(a));
      if(i)g.m.tri(p,r,q,3,tint(d,.71),c,tint(c,.92));
      q=r;
    }
    if(flower)g.blossom(p,.118,d,[1,.83,.26],8);
  }
  function tuft(g,p,h,c,d,n=5){
    for(let j=0;j<n;j++){
      const t=tau*j/n+h;
      g.blade(p,t,[[0,0,0],[.28*h,.5*h,h*.086],[.66*h,h*(.45+.53*S(t)**2),0]],c,d);
    }
  }
  function scatter(g,id,z,x,a,r,j,lite=false,paint=null){
    const first=g.m.vertices.length;
    const h=paint||U_HABITATS[id],p=base(z,x,.004),f=axes(p,a,r);
    const v=g.r(),c=mix(h.body,h.edge,v*.71),d=mix(h.accent,h.fleck,.31+.66*g.r());
    switch(id){
      case 0:{
        // Fallen sprays of coast redwood, alternating ranks of short needles.
        if(j%6===0){
          g.loft(p,[.37*r,.62*r,.37*r],[[0,.54,h.deep],[.34,1,h.bed],[.78,.78,h.body],[1,.23,h.edge]],0,6,a,.21);
        }else for(let k=0;k<6;k++){
          const t=k*.25-.75;
          for(const s of [-1,1])g.m.tri(f(t,.024,0),f(t+.53,.073,s*(.42-.036*k)),f(t+.28,.068,0),3,h.bed,d,c);
        }
        break;
      }
      case 1:
        if(!lite&&j%3===0)frond(g,p,a,r*1.56,r*.42,h.bed,h.edge,5,r*.28);
        else g.blade(p,a,[[0,-.02,0],[r*.3,.19*r,.25*r],[r*.74,.24*r,.17*r],[r*1.3,.12*r,0]],h.bed,d);
        break;
      case 2:
        if(j%4===0)curl(g,p,a,r,c,h.edge,0);
        else for(const s of [-1,1])g.m.tri(f(-.55,.02,0),f(.46,.20,s*.54),f(.84,.24,s*.27),3,h.bed,c,h.fleck);
        break;
      case 3:{
        if(!lite&&j%5===0)g.prism(p,.44*r,.68*r,a,r*.19,h.accent,h.fleck);
        else if(j%7===0)chip(g,p,a,r*.77,mix(h.bed,h.body,.62),h.edge,5,v*.28+.13,7.13);
        else{
          // Water-worn slate, two unequal shoulders and a buried perimeter.
          // The tread covers the back. A few chips above still expose quartz.
          const stone=mix(h.bed,h.body,.18+.64*v),wash=mix(stone,h.edge,.18+.14*S(a*3));
          const rim=Array.from({length:6},(_,i)=>{
            const t=tau*i/6,k=.8+.21*C(3*t+a);
            const q=f(C(t)*k,-.07,S(t)*k*(.47+.29*v));q[1]-=.009;
            q[5]=.54*C(t+a);q[6]=.84;q[7]=.54*S(t+a);q.smooth=.67;
            return q;
          });
          const b=f(-.31,.11+.14*v,-.057),e=f(.29,.26-.09*v,.067);
          for(let l=0;l<6;l++){
            const mid=l>0&&l<4?b:e;
            g.m.tri(rim[l],mid,rim[(l+1)%6],0,stone,wash,stone);
          }
          g.m.tri(rim[1],e,b,0,stone,c,wash).tri(rim[4],b,e,0,stone,wash,c);
        }
        break;
      }
      case 4:maple(g,f,v>.52?h.accent:h.edge,d);break;
      case 5:
        if(lite)chip(g,p,a,r*.91,h.bed,h.body,6,.11,3);
        else pad(g,f,mix([.19,.44,.17],h.edge,v*.77),h.accent,j%4===1);
        break;
      case 6:
        chip(g,p,a,r,c,h.edge,6,.22);
        if(!lite&&j%3===1)chip(g,offset(p,0,r*.12),a+.3,r*.72,h.accent,h.body,5,.31);
        break;
      case 7:
        g.loft(p,[r,r*(.31+.46*v),r*.76],[[-.23,.92,h.body],[.44,.85,h.edge],[.91,.37,h.fleck]],7.08,lite?5:8,a,.08,.91);
        break;
      case 8:
        if(j%5===0)curl(g,p,a,r,h.accent,h.fleck);
        else g.m.tri(f(-1,.03,0),f(.11,.14,-.17),f(.96,.04,.17),3,h.bed,d,h.fleck)
          .tri(f(-1,.03,0),f(.96,.04,.17),f(.04,.11,.21),3,h.bed,c,h.edge);
        break;
      case 9:
        tuft(g,p,r*.51,[.23,.29,.12],[.54,.6,.23],3);
        g.blossom(offset(p,0,r*.23),r*.47,h.accent,h.fleck,5);break;
      case 10:
        if(!lite&&j%3===0)toadstool(g,p,r*.7,r*.49,h.edge,h.body,h.accent);
        else chip(g,p,a,r*.68,h.body,d,7,.21,7.54);
        break;
      case 11:
        if(j%3===0)shell(g,p,a,r*.73,c,h.fleck,false);
        else{
          g.sweep([f(-.81,.06,0),f(.52,.11,.08),f(.98,.19,.09)],r*.087,h.bed,0,4,h.accent,false);
          g.blade(f(.51,.095,.08),a-.68,[[0,0,0],[.23*r,.07*r,.131*r],[r*.66,r*.14,0]],h.accent,d);
        }
        break;
      case 12:
        chip(g,p,a,r,h.bed,h.body,6,.37);
        if(j%2)shell(g,offset(p,0,r*.27),a,r*.57,h.edge,h.fleck,false);
        break;
      case 13:
        if(j%3)shell(g,p,a,r,c,h.fleck,!lite||j%2===0);
        else{
          const centre=f(0,.17,0);
          for(let k=0;k<5;k++){
            const t=k*tau/5;
            g.m.tri(centre,f(C(t-.62)*.28,.09,S(t-.62)*.28),f(C(t),.015,S(t)),28,h.edge,h.accent,c)
              .tri(centre,f(C(t),.015,S(t)),f(C(t+.62)*.28,.09,S(t+.62)*.28),28,h.edge,c,h.accent);
          }
        }
        break;
      case 14:{
        // Each sand wave has a soft stoss slope and a steep lee edge.
        const yaw=.18+.11*S(z*.71),q=axes(p,yaw,r*(lite?1.27:1)),steps=lite?4:7;
        let lo,lip,hi;
        for(let i=0;i<=steps;i++){
          const t=i/steps,b=S(t*Math.PI),u=t*2-1;
          const sand=(y,w)=>{
            const v=q(u,y,w);
            // Match the projected dune skin on the adjoining strip.
            v[3]=x*.153;v[4]=z*.126;v[8]=.276;
            return v;
          };
          const L=sand(-.07,-.44*b),P=sand((lite?.112:.29)*b,.065+.08*C(t*5)),R=sand(-.058,.31*b);
          if(i)g.m.tri(lo,lip,P,31,c,h.edge,h.edge).tri(lo,P,L,31,c,h.edge,c)
            .tri(lip,hi,R,31,h.edge,h.bed,h.bed).tri(lip,R,P,31,h.edge,h.bed,h.edge);
          lo=L;lip=P;hi=R;
        }
        break;
      }
      case 15:{
        const n=5,v=f(0,.05,0);
        const ring=Array.from({length:n},(_,i)=>f(C(tau*i/n)*.87,i%2?.28:.12,S(tau*i/n)*.71));
        g.cap(v,ring,0,c,false,h.accent);g.cap(f(0,-.1,0),ring,0,h.bed,true);
        break;
      }
      case 16:{
        // One exposed salt scale. Seat its perimeter below the tread and
        // follow the local incline below instead of closing a buried solid.
        const k=.61+v*.48,n=lite?5:6;
        const rim=Array.from({length:n},(_,i)=>{
          const t=tau*i/n,w=k*(.79+.23*S(i*4.7+a));
          const q=f(C(t)*w,-.048*k,S(t)*w*.72);q[1]-=.009;return q;
        });
        g.cap(f(-.18*k,k*(.13+.14*v),-.14*k),rim,7.127,c,false,h.fleck);
        break;
      }
    }
    if(g.m.incline){
      const d=Math.min(.29,r*.72);
      const across=base(z,x+d),behind=base(z-d,x),front=base(z+d,x),other=base(z,x-d);
      g.m.incline(first,p,across.map((v,k)=>v-other[k]),front.map((v,k)=>v-behind[k]));
    }
  }
  function contact(mesh,o,id,seed){
    if(o.kind==='hole')return;
    const g=new Form(mesh,stream(seed^Math.imul(o.i+44,0x498edb5)^Math.imul(id+1,0x3cfa9bb)),!!mesh.small);
    UObstacleArt.draw(g,o,id,scatter);
  }
  function litter(mesh,from,until,rng){
    const g=new Form(mesh,rng),hole=uTrailHole(Math.floor(from/SCENE_CHUNK));
    const heavy=[5,7,9,11,13,14,16].includes(biomeId(activeRoute,from+8));
    // Keep the readable loose strip inside its original route boundary. Wind
    // collects small crescents and skips short gaps along the same edge.
    const density=(heavy?.67:.91)*(mesh.small?.71:1);
    for(let z=from+.21;z<until;z+=.59+rng()*.91){
      const w=leafBankWidth(z),s=leafBankSide(z),id=biomeId(activeRoute,z);
      if(w<.18)continue;
      const drift=.5+.38*S(z*.58+1.6*s)+.12*S(z*1.72);
      const count=Math.ceil(w*density*(.35+1.04*drift));
      for(let j=0;j<count;j++){
        const pocket=rng(),k=clamp(.17+.55*drift+(rng()-.5)*.57,0,1);
        const inward=w*(pocket>.34?k:rng()),x=s*(TRACK_HALF-.16-inward),v=z+(rng()-.5)*.93;
        if(hole&&Math.hypot((v-hole.z)/(hole.length||2.9),(x-hole.x)/hole.r)<1.36)continue;
        const size=(id===14?.177:id===16?.066:id===5||id===7?.081:.097)+.147*rng()**2;
        scatter(g,id,v,x,rng()*tau,size,Math.floor(z*4)+j,true);
      }
    }
  }
  // Parametric openings retain the original passable ellipse as the inner
  // bound. Only remove extra rim outside it, and fade all notches at the poles.
  function rimProfile(o,z,side,half,original){
    const id=biomeId(activeRoute,o.z);
    if(!id||half<.001)return original;
    const a=side*Math.acos(clamp((z-o.z)/((o.length||2.9)*U_TRAIL_HOLE_SCALE),-1,1));
    const b=a+o.i*.46,unit=x=>.5+.5*S(x);
    let r;
    switch(id){
      case 1:r=.05+.078*unit(5*b)+.018*unit(13*a);break;
      case 2:r=.031+.058*unit(3*b)+.04*unit(16*b)**2;break;
      case 3:r=.014+.12*Math.abs(S(4*b))+.043*unit(11*a);break;
      case 4:r=.036+.062*unit(7*b)+.032*unit(13*b);break;
      case 5:r=.024+.046*unit(3*b)+.033*unit(6*a);break;
      case 6:r=.08+.054*C(2*b)+.016*S(7*a);break;
      case 7:r=.017+.154*unit(6*b)**3+.027*unit(9*a);break;
      case 8:r=.03+.062*unit(11*b)+.045*unit(4*a);break;
      case 9:r=.051+.108*unit(5*a+.7)+.018*unit(14*b);break;
      case 10:r=.048+.07*unit(8*b)+.023*unit(3*a);break;
      case 11:r=.026+.12*unit(5*b)**2;break;
      case 12:r=.016+.131*Math.abs(S(3*a))+.018*unit(13*b);break;
      case 13:r=.056+.089*unit(4*b)+.018*unit(9*b);break;
      case 14:r=.05+.027*C(b)+.01*S(3*a);break;
      case 15:r=.058+.063*unit(5*b)+.027*C(8*a);break;
      case 16:r=.025+.132*Math.abs(C(4*b))+.01*S(9*a);break;
    }
    return half*r;
  }
  const strata=[
    [],[2,1,1,4,0,1,1,2,0],[3,2,1,3,1,2,2,0,1],[3,1,2,2,3,1,1,2,0],
    [3,1,1,4,0,1,2,1,0],[4,2,1,0,1,0,6,6,0],[3,2,1,3,4,1,2,3,1],
    [5,3,2,3,4,2,6,4,0],[3,1,2,1,0,4,0,2,1],[4,3,3,2,1,3,0,6,1],
    [5,2,1,4,1,0,5,0,2],[4,2,0,1,1,6,1,0,6],[3,2,2,1,2,0,1,1,6],
    [3,2,1,6,1,6,0,6,0],[5,3,2,2,1,2,1,0,1],[5,3,1,4,3,2,4,1,0],[5,3,3,4,2,1,6,6,0]
  ];
  function wall(id,o,i,angle,x,dz,y,k,relief,h=U_HABITATS[id]){
    const depth=i/8,phase=angle+o.i*.48;
    const joint=[3,7,12,16].includes(id),cut=id===6||id===15||id===14;
    const seam=joint?Math.abs(S((id===12?6:5)*phase)):.5+.5*C(7*phase+i*.51);
    // Keep the entire first ring exact. Beneath the lip, expose tilted beds,
    // polygonal joints, or concave wave-cut recesses according to the rock.
    if(i>1){
      k+=Math.max(0,.032*seam+(cut?.047*C(i*2.7):joint?0:relief));
      y+=S(depth*Math.PI)*(cut?.21*S(phase)+.065*C(3*phase):.093*C(5*phase+i*.83));
    }
    const p=uPoint(o.z+dz*k,o.x+x*k,y);
    const colors=[h.deep,h.bed,h.body,h.edge,h.accent,h.fleck,h.film];
    const c=colors[strata[id][i]],exposure=(.94-.51*depth)*(.77+.21*seam+.044*S(phase*14+y));
    const pigment=tint(mix(c,h.deep,.25*depth+.10),exposure);
    const mat=(id===10&&(i===3||i===6))?7.54:id===13&&i===5?7.65:
      id===16||id===7?7.18:id===13?28:id===8?7.09:(id===11||id===4)&&i<3?1:0;
    return {p,tint:pigment,mat};
  }
  function rim(mesh,o,index,id,h=U_HABITATS[id]){
    const length=(o.length||2.9)*U_TRAIL_HOLE_SCALE;
    const start=index*U_TRAIL_CELL,end=start+U_TRAIL_CELL;
    const shape=stream(Math.imul(o.i+117,0x65138255)^activeRoute.seed);
    for(const s of [-1,1]){
      // Work from true ring stations. A contact can straddle two chunks, so
      // each station owns its random stream and emits once, in its own tile.
      for(let j=2;j<U_TRAIL_HOLE_STEPS-1;j+=2){
        const z=o.z-length*C(Math.PI*j/U_TRAIL_HOLE_STEPS),seed=(shape()*4294967296)>>>0;
        if(z<start||z>=end)continue;
        if(j%8===0||mesh.small&&j%6===0)continue;
        const g=new Form(mesh,stream(seed),!!mesh.small),r=(.13+.152*g.r())*(h.detail||1),a=s>0?0:Math.PI;
        const lip=o.x+uTrailLipOffset(o,z,s),room=uTrailEdge(z,s)-s*lip;
        if(room<.17)continue;
        const at=(d,l=0)=>base(z,lip+s*Math.min(room*.74,d),l);
        const p=at(.075,-.022),q=at(.19,-.026),fall=.31+.76*g.r();
        const top=uPoint(z,lip,uMouthSurface(o,z,s,lip,0));
        const trail=(d,drop,w=0)=>offset(top,s*d,-drop,w);
        switch(id){
          case 1:
            frond(g,q,a+.64*S(j),r*1.7,r*1.2,h.bed,h.edge,5,.06);
            if(j%4===0)g.sweep([p,top,trail(-.03,.22),trail(-.058,fall,.068)],[.044,.031,.023,.009],h.body,3,4,h.edge,false);
            break;
          case 2:
            chip(g,p,a,r,h.body,h.edge,6,.35);if(j%4===2)curl(g,q,a,r*.9,h.edge,h.fleck,0);
            break;
          case 3:
            g.prism(p,r*.43,r*1.76,a+.9,r*.63,h.body,h.fleck);
            g.prism(q,r*.57,r*.97,a-.27,r*.33,h.accent,h.edge,5);break;
          case 4:
            g.sweep([q,top,trail(-.05,.26),trail(.019,fall,.13)],[.094,.081,.056,.019],h.bed,1,6,h.deep);
            maple(g,grounding(z,lip+s*.22,a,.23),h.accent,h.fleck);break;
          case 5:
            tuft(g,p,r*1.74,h.bed,h.edge,5);
            if(j%4===0){
              const stem=polar(p,a,.088,.43);
              g.sweep([p,stem],[.019,.011],h.edge,3,4,h.edge,false);
              g.sweep([stem,offset(stem,.019,.14)],[.032,.021],h.bed,0,5,h.body);
            }break;
          case 6:
          case 15:{
            const rose=id===15;
            g.loft(p,[r*.71,r*.58,r*1.38],[[-.94,.90,h.bed],[.13,1,rose?h.accent:h.body],[.44,.95,h.edge],[.77,.67,rose?h.body:h.edge]],0,6,.21*S(j));
            if(rose&&j%4===0)chip(g,q,a,r,h.body,h.fleck,5,.38);break;
          }
          case 7:
            g.pebble(p,r*1.18,r*.56,r*1.39,h.edge,7.11,0,.91);
            for(let k=0;k<3;k++){
              const v=(k-1)*.081;
              g.sweep([trail(0,-.026,v),trail(-.027,fall*.26,v),trail(-.063,fall*(.61+g.r()*.45),v)],[.068,.046,.006],h.fleck,7.22,5,h.accent,false,.19);
            }break;
          case 8:{
            const v=polar(q,a,.075,r*1.77);
            g.sweep([q,v],[.074,.06],h.body,7.08,7,h.edge);
            g.sweep([v,offset(v,0,.005)],.044,h.deep,0,7);
            tuft(g,p,r*1.29,h.body,h.fleck,3);break;
          }
          case 9:
            chip(g,p,a,r,h.edge,h.fleck,6,.53);
            tuft(g,q,.27,h.body,[.44,.48,.23],4);
            g.blossom(offset(q,0,.13),.096,h.accent,h.fleck);break;
          case 10:{
            const tip=offset(p,0,r*.98);
            g.sweep([p,tip],[.056,.04],h.bed,0,5,h.edge);
            UObstacleArt.caps(g,tip,a+.85,r*.9,h,true);
            UObstacleArt.caps(g,tip,a+.85+Math.PI,r*.9,h,true);
            if(j%4===0)UObstacleArt.caps(g,trail(.026,.65),Math.PI+a,r*.84,h,true);
            break;
          }
          case 11:
            g.sweep([q,polar(p,a,.037,.14),top,trail(-.051,.34,.036),trail(.015,fall,.13)],[.11,.083,.061,.041,.018],h.body,1,6,h.bed);
            shell(g,at(.2,.027),a,r*.61,h.edge,h.fleck,false);break;
          case 12:
            g.loft(p,[r,r*.84,r*1.18],[[-1.8,1,h.deep],[.84,1,h.body],[1,.87,h.edge]],0,6,.32,.022);
            if(j%4===0)shell(g,offset(p,0,r*.84),a,.09,h.edge,h.fleck,false);break;
          case 13:
            if(j%4===0)coral(g,p,1.22+r,r*1.68,h.accent,h.edge,true);
            else for(let k=0;k<3;k++){
              const foot=at(.035+.056*k,-.05),v=offset(foot,.05*s,r*(1+.6*S(k)),0);
              g.sweep([foot,v],[.063,.052],h.body,28,6,h.edge);
              g.cap(offset(v,0,.036),Array.from({length:6},(_,l)=>polar(v,l*tau/6,.047,.004)),7.66,h.film,false,h.fleck);
            }
            break;
          case 14:
            g.loft(q,[r*1.32,r*.44,r*2.2],[[-1,.91,h.bed],[.62,.65,h.body],[.87,.18,h.edge,-s*.35]],0,7,0,.13,.85);break;
          case 16:
            for(let k=0;k<3;k++)g.prism(at(.053+.077*k),.105,r*(1+.5*S(k+1)),a+k*.31,r*.72,k%2?h.body:h.edge,h.fleck,4);
            break;
        }
      }
    }
  }
  return {contact,litter,rimProfile,wall,rim,maple,chip};
})();
const uWorldContact=UContactArt.contact,uWorldLitter=UContactArt.litter;
