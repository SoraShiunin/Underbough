// Small mesh tools for streamed scenery. Author in metres, with Y up.
// Profiles are dimensionless and keep identical silhouettes at both distances.
const UBForm=(()=>{
  const tau=Math.PI*2,C=Math.cos,S=Math.sin;
  const offset=(p,x=0,y=0,z=0)=>[p[0]+x,p[1]+y,p[2]+z];
  const polar=(p,a,r,y=0)=>offset(p,C(a)*r,y,S(a)*r);
  const mix=(p,q,f)=>[bm(p[0],q[0],f),bm(p[1],q[1],f),bm(p[2],q[2],f)];
  const tint=(c,f)=>[Math.min(1,c[0]*f),Math.min(1,c[1]*f),Math.min(1,c[2]*f)];
  const cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  const normalize=v=>{const f=1/(Math.hypot(...v)||1);return v.map(x=>x*f)};
  const normal=(v,n,k)=>{if(k){v[5]=n[0];v[6]=n[1];v[7]=n[2];v.smooth=k}return v};
  const axes=(p,yaw,size=1)=>{
    const c=C(yaw)*size,s=S(yaw)*size;
    return (x,y,z)=>offset(p,x*c-z*s,y*size,x*s+z*c);
  };
  // Decode each small Blender specimen once. Its origin is the attachment
  // point. Emit into its parent's existing buffer, with no new draw call.
  const specimens=new Map();
  function specimen(key){
    if(specimens.has(key))return specimens.get(key);
    const [count,bytes]=U_FIELD_DETAILS[key];
    const raw=Uint8Array.fromBase64?Uint8Array.fromBase64(bytes):Uint8Array.from(atob(bytes),c=>c.charCodeAt(0));
    const view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
    const verts=[],colors=[],faces=[];
    for(let i=0;i<count*12;i+=12){
      verts.push([view.getInt16(i,true)/8192,view.getInt16(i+2,true)/8192,view.getInt16(i+4,true)/8192,
        view.getInt8(i+6)/127,view.getInt8(i+7)/127,view.getInt8(i+8)/127]);
      colors.push([raw[i+9]/255,raw[i+10]/255,raw[i+11]/255]);
    }
    for(let i=count*12;i<raw.length;i+=2)faces.push(view.getUint16(i,true));
    const model={verts,colors,faces};
    specimens.set(key,model);return model;
  }
  function mount(m,key,root,size,yaw,mat,tone=null,limit=Infinity){
    if(typeof U_FIELD_DETAILS==='undefined'||!U_FIELD_DETAILS[key])return false;
    const {verts,colors,faces}=specimen(key);
    if(m.triangles+faces.length/3>limit)return false;
    const c=C(yaw),s=S(yaw),f=axes(root,yaw,size);
    const softness=key==='sponge'||key==='cap'?.78:key==='catkin'?.62:key==='talus'?.24:0;
    const points=verts.map(([x,y,z,nx,ny,nz])=>{
      const p=f(x,y,z);
      if(mat>=13)p[8]=0;
      return softness?normal(p,[nx*c-nz*s,ny,nx*s+nz*c],softness):p;
    });
    const paint=tone?colors.map(col=>col.map((v,k)=>Math.min(1,v*tone[k]))):colors;
    for(let i=0;i<faces.length;i+=3){
      const a=faces[i],b=faces[i+1],d=faces[i+2];
      m.tri(points[a],points[b],points[d],mat,paint[a],paint[b],paint[d]);
    }
    return true;
  }

  // Uneven layers of attached branchlets. Preserve gaps through the crown
  // instead of closing it with a solid cap. The leaf sheet's root, wind
  // pivot and shadow silhouette all refer to the end of the same twig.
  function boughs(m,p,r,angle,tile,color,wood,far,count=11,hang=0){
    const kind=m.garden?tile:tile===9?1:0;
    const total=far?Math.min(7,count):count;
    for(let i=0;i<total;i++){
      const a=angle+i*2.399963,reach=r*(.26+.41*C(3.43*i+angle)**2);
      const height=r*(.14+.26*S(i*1.48+angle));
      const joint=polar(p,a+.14,.51*reach,.27*height);
      const tip=polar(p,a,reach,height);
      if(!far){
        uTreeTwig(m,p,joint,a,r*.032,wood);
        uTreeTwig(m,joint,tip,a+.51,r*.019,wood);
      }else uDistantTwig(m,p,tip,a,r*.034,wood);
      const w=r*(.36+.19*S(5.43*i+.1)**2),lean=.33*r+.13*w*C(a*2.);
      const tint=color.map(v=>v*(.83+.24*C(i*2.1)**2));
      uAttachedSpray(m,tip,a+1.571,w,w*(.59+.33*C(a)**2),-lean,kind,tint,-.16*w,.28,far);
      if(!far){
        uAttachedSpray(m,tip,a-.35,.73*w,w*(.67+hang),.59*w,kind,tint,.24*w,.19);
        if(i%3===0)uAttachedSpray(m,joint,a+2.01,w*.88,.48*w,-.47*w,kind,tint,-.21*w,.29);
      }
    }
  }
  class Form {
    constructor(mesh,rng,far=false){
      this.m=mesh;this.r=rng;this.far=far;
    }
    band(lower,upper,mat,lo,hi=lo){
      const m=this.m,n=lower.length;
      for(let j=0;j<n;j++){
        const k=(j+1)%n;
        m.tri(lower[j],upper[j],upper[k],mat,lo,hi,hi)
          .tri(lower[j],upper[k],lower[k],mat,lo,hi,lo);
      }
    }
    cap(p,ring,mat,c,down=false,tip=c){
      for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length];
        this.m.tri(p,down?a:b,down?b:a,mat,tip,c,c);
      }
    }
    // A transported frame avoids twisting when a cane, root or antler turns
    // through vertical. Bring the circumference down at distance, not length.
    sweep(path,rad,c,mat=0,n=7,end=c,closed=true,smoothness=.72){
      if(this.far)n=Math.max(4,n>>1);
      const timber=mat>=1&&mat<2&&mat!==1.26;
      const width=i=>Array.isArray(rad)?rad[i]:rad;
      // Interpolate between control points instead of cutting the corners
      // off a limb. Branch sockets at the original knots stay exactly put.
      if(this.curveBudget>=2*n&&path.length>2&&(timber||mat===0||mat===7.163||mat===7.024&&this.m.habitatId===14)&&
        Math.max(width(0),width(1))>.205){
        const points=[path[0]],radii=[width(0)],last=path.length-1;
        for(let i=1;i<=last;i++){
          const a=path[Math.max(0,i-2)],b=path[i-1],d=path[i],e=path[Math.min(last,i+1)];
          const length=Math.hypot(d[0]-b[0],d[1]-b[1],d[2]-b[2]);
          const steps=Math.min(timber?3:2,Math.floor(length/1.26),Math.floor(this.curveBudget/(2*n)));
          if(steps>0){
            const slope=(p,q)=>Math.min(.5,length/(Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])||1));
            const left=slope(a,d),right=slope(b,e);
            for(let j=1;j<=steps;j++){
              const t=j/(steps+1),f=t*t*(3-2*t);
              points.push([0,1,2].map(k=>bm(b[k],d[k],f)+t*(1-t)*(
                left*(d[k]-a[k])*(1-t)-right*(e[k]-b[k])*t)));
              radii.push(bm(width(i-1),width(i),t)*(1+.036*S(t*Math.PI)));
            }
            this.curveBudget-=steps*n*2;
          }
          points.push(d);radii.push(width(i));
        }
        path=points;rad=radii;
      }
      const last=path.length-1,cols=path.map((_,i)=>mix(c,end,i/last));
      let u,prev,arc=0;
      const bark=timber&&!this.far&&width(0)>.19;
      const wraps=bark?Math.ceil(width(0)*1.7):0;
      if(bark&&this.m.habitatId===2&&c[0]>.64)mat=1.235;
      for(let i=0;i<=last;i++){
        const p=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(last,i+1)];
        const t=normalize([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);
        if(!u||Math.abs(u[0]*t[0]+u[1]*t[1]+u[2]*t[2])>.998)
          u=Math.abs(t[0])<.9?[1,0,0]:[0,0,1];
        const v=normalize(cross(u,t));u=normalize(cross(t,v));
        const r=width(i),slope=(width(Math.max(0,i-1))-width(Math.min(last,i+1)))/
          Math.max(.001,Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]));
        if(bark)arc+=Math.hypot(p[0]-a[0],p[1]-a[1],p[2]-a[2]);
        const ring=Array.from({length:bark?n+1:n},(_,j)=>{
          const theta=(j%n)*tau/n,x=C(theta),z=S(theta);
          const d=[u[0]*x+v[0]*z,u[1]*x+v[1]*z,u[2]*x+v[2]*z];
          const radius=bark?r*(1+.06*S(3*theta+arc*.42)+.026*C(5*theta-arc*.67)):r;
          const q=offset(p,d[0]*radius,d[1]*radius,d[2]*radius);
          if(mat===28.125)q[8]=0;
          if(bark){q[3]=wraps*j/n;q[4]=arc*.237}
          const axis=Math.abs(slope)>.007?normalize([d[0]+t[0]*slope,d[1]+t[1]*slope,d[2]+t[2]*slope]):d;
          return normal(q,axis,bark?.89:smoothness);
        });
        if(i&&bark){
          for(let j=0;j<n;j++)
            this.m.tri(prev[j],ring[j],ring[j+1],mat,cols[i-1],cols[i],cols[i])
              .tri(prev[j],ring[j+1],prev[j+1],mat,cols[i-1],cols[i],cols[i-1]);
        }else if(i)this.band(prev,ring,mat,cols[i-1],cols[i]);
        if(closed&&(i===0||i===last))this.cap(p,bark?ring.slice(0,n):ring,mat,cols[i],i===0);
        prev=ring;
      }
    }
    // Tiered, color-banded solids. Each tier specifies relative height,
    // radius, pigment and optional horizontal offsets. Ends share a seam.
    loft(p,size,rows,mat=0,n=8,yaw=0,rough=.09,soft=0,foot=null,embedded=false){
      const [rx,ry,rz]=size,turn=axes(p,yaw);
      if(this.far)n=Math.max(4,Math.ceil(n*.55));
      const phase=this.r()*tau;
      const stone=(mat===0||mat>=7&&mat<7.08||mat===28||mat===7.163)&&ry>.39;
      const weathered=rough>=.05&&stone;
      const scale=weathered?Math.min(1,Math.min(rx,rz)*.58):0;
      const split=scale>0&&rough>=.095;
      if(weathered)soft=Math.max(soft,.54+scale*.12);
      const shape=Array.from({length:n},(_,i)=>{
        const a=i*tau/n,spine=S(3*a+phase),tilt=S(a+phase)*.67+C(3*a-phase)*.33;
        const cleft=split?Math.max(0,C(2*a-phase))**8:0;
        const v=1+rough*(spine*.61+C(5*a-phase)*.39)-scale*.14*cleft;
        return [v*C(a),v*S(a),tilt,cleft];
      });
      let prior,prev;
      for(let i=0;i<rows.length;i++){
        const [h,r,c,dx=0,dz=0]=rows[i],next=rows[Math.min(i+1,rows.length-1)],back=rows[Math.max(i-1,0)];
        const slope=(back[1]-next[1])/Math.max(.0001,next[0]-back[0]);
        const ring=shape.map(([x,z,v,cleft],j)=>{
          // Keep the stratum continuous around the rim. A lee-side cut,
          // a dipping crest and staggered steps replace the regular cone.
          // Reuse the same seeded angles in both distance meshes.
          const f=split?Math.min(1,Math.max(0,h)):0;
          const wear=weathered?rough*(.35*S(2*j*tau/n+phase+h*3.72)+.23*C(3*j*tau/n-h*6.9)):0;
          const dip=f*scale*(.115*v-.143*cleft+.074*x*C(phase));
          const edge=r*(1+wear+f*scale*(.09*v-.12*cleft));
          const q=turn(rx*(dx+x*edge),ry*(h+(v*rough*.17+dip)*r),rz*(dz+z*edge));
          if(foot&&i===0)q[1]=Math.min(q[1],foot(q));
          if(!soft)return q;
          const nx=x/rx,nz=z/rz;
          return normal(q,normalize([C(yaw)*nx-S(yaw)*nz,slope/ry,S(yaw)*nx+C(yaw)*nz]),soft*(1-.46*cleft*scale));
        });
        if(prior)this.band(prior,ring,mat,prev,c);
        if((!i&&!embedded)||i===rows.length-1)this.cap(turn(rx*dx,ry*h,rz*dz),ring,mat,c,!i);
        prev=c;prior=ring;
      }
    }
    // Fit loose stones to the actual mesh under the clump, never the
    // ideal height field. A slab on a steep face should follow the slope.
    // Its buried rim also accounts for creases across the footprint.
    seated(bank,z,x,p,rx,ry,rz,c,mat=0,yaw=0,round=.44,n=6){
      const first=this.m.triangles*36,span=.66*Math.max(rx,rz);
      const height=(u,v)=>bank.world(p[0]+u,p[2]+v,z+v,x+u)[1];
      let dx=0,dz=0;
      if(span>.14){
        const ax=height(span,0)-height(-span,0),az=height(0,span)-height(0,-span);
        const scale=.87/Math.max(2*span,Math.hypot(ax,az));
        dx=ax*scale;dz=az*scale;
      }
      const foot=q=>{
        const u=q[0]-p[0],v=q[2]-p[2];
        return height(u,v)-dx*u-dz*v-.042-.12*span;
      };
      this.pebble(p,rx,ry,rz,c,mat,yaw,round,n,foot);
      if(dx||dz)this.m.incline(first,p,[1,dx,0],[0,dz,1]);
    }
    pebble(p,rx,ry,rz,c,mat=0,yaw=0,round=.44,n=6,foot=null){
      const block=mat===0&&Math.max(rx,ry,rz)>.57;
      const rows=this.far?[[-.85,.77,tint(c,.6)],[.73,.79,c]]:block?
        [[-.79,.81,tint(c,.49)],[.09,1,tint(c,.82)],[.68,.78,c,.08,-.06],[.94,.39,tint(c,1.08),.14]]:
        [[-.79,.62,tint(c,.62)],[.04,1,tint(c,.90)],[.74,.65,c],[.94,.26,tint(c,1.08)]];
      this.loft(p,[rx,ry,rz],rows,mat,n,yaw,(block?.238:.17)-.12*round,round,foot,!!foot);
    }
    // Pleochroic facets with a distinct termination and an embedded foot.
    prism(p,r,h,yaw,lean,c,edge,n=6,mat=7.21){
      const f=axes(p,yaw),phase=this.r()*.7;
      const ring=(y,w,shift)=>Array.from({length:n},(_,i)=>{
        const a=phase+i*tau/n;
        return f(C(a)*r*w+lean*shift,y,S(a)*r*w);
      });
      const base=ring(-h*.17,1,0),crown=ring(.74*h,.88,.79),top=f(lean+.17*r,h,-.11*r);
      for(let j=0;j<n;j++)crown[j][1]+=h*(.083*S(j*tau/n+phase)+.051*C(j*2.7+phase));
      for(let i=0;i<n;i++){
        const j=(i+1)%n,glint=mix(c,edge,.24+.35*(i%2)+.18*C(i+phase));
        this.m.tri(base[i],crown[i],crown[j],mat,tint(c,.64),glint,glint)
          .tri(base[i],crown[j],base[j],mat,tint(c,.64),glint,c)
          .tri(crown[i],top,crown[j],mat,glint,edge,mix(glint,edge,.38));
      }
    }
    // Ribbon with a raised midrib. Arrays hold [length, height, half-width,
    // sideways bend]. Endpoints collapse to one vertex without zero-area fins.
    blade(p,yaw,rows,c,tip,mat=3,fold=.21){
      const f=axes(p,yaw),m=this.m,stalk=mat===3||mat===27;
      if(mat===3)mat=3.35;
      let a,b,d,lo;
      for(let i=0;i<rows.length;i++){
        const [x,y,w,z=0]=rows[i],h=mix(c,tip,i/(rows.length-1));
        const l=f(x,y,z-w),r=f(x,y,z+w),mid=f(x,y+fold*w,z);
        if(stalk){
          l[3]=0;mid[3]=.5;r[3]=1;
          l[4]=mid[4]=r[4]=i/(rows.length-1);
        }
        if(i){
          if(this.far&&mat===27){
            // Far kelp is a single two-sided ribbon. Its outline, holdfast,
            // blade UVs and sway weights match the folded foreground blade.
            if(rows[i-1][2]>0)m.tri(a,d,r,mat,tint(lo,.83),lo,h);
            if(w>0)m.tri(a,r,l,mat,lo,h,tint(h,.83));
          }else{
            if(rows[i-1][2]>0){
              m.tri(a,b,mid,mat,tint(lo,.83),lo,h).tri(b,d,mid,mat,lo,lo,h);
            }
            if(w>0)m.tri(a,mid,l,mat,lo,h,tint(h,.83)).tri(d,r,mid,mat,lo,h,h);
          }
        }
        a=l;b=mid;d=r;lo=h;
      }
    }
    rosette(p,r,h,c,edge,count=9,mat=3){
      const start=this.r()*tau,n=this.far?Math.max(4,count>>1):count;
      for(let i=0;i<n;i++){
        const a=start+i*2.39996,l=r*(1-.5*i/n),v=h*(.62+.51*i/n);
        this.blade(p,a,[[0,0,0],[.44*l,v*.65,r*.11],[l,v,0,.08*l]],c,edge,mat,.44);
      }
    }
    blossom(p,r,c,center,n=5,mat=3){
      const spin=this.r()*tau;
      for(let j=0;j<n;j++){
        const a=spin+tau*j/n,tip=polar(p,a,r,r*(.27+.14*C(j)));
        const side=polar(p,a+.42,r*.65,r*.08),other=polar(p,a-.42,r*.65,r*.08);
        this.m.tri(p,side,tip,mat,center,c,tint(c,1.14)).tri(p,tip,other,mat,center,tint(c,1.14),c);
      }
      if(!this.far)this.cap(offset(p,0,r*.31),Array.from({length:5},(_,i)=>polar(p,i*tau/5,r*.31,.11*r)),3,center);
    }
  }
  // A local ornament library shared by recognisable plants, rim growth and
  // impact fragments. Start points are always supplied by a parent surface.
  function frond(g,p,a,l,h,c,d,n=7,curl=0){
    const f=axes(p,a),bend=t=>f(l*t,h*(t+.26*S(Math.PI*t)),curl*t*t);
    const count=g.far?4:n;
    if(g.far){
      g.blade(p,a,[[0,0,0],[.41*l,.66*h,.17*l,curl*.16],[.83*l,.96*h,.12*l,curl*.69],[l,h,0,curl]],c,d);
      return;
    }
    const mid=[];
    for(let i=0;i<=count;i++)mid.push(bend(i/count));
    for(let i=1;i<=count;i++){
      const t=(i-.4)/count,root=bend(t),w=l*(.24-.12*t)*Math.pow(S(t*2.85),.5);
      const rib=mix(c,d,t*.60);
      for(const sign of [-1,1]){
        const v=offset(mid[i-1],sign*S(a)*l*.017,0,-sign*C(a)*l*.017);
        g.m.tri(mid[i-1],mid[i],v,3,c,d,c);
        const tip=f(l*t+w*.63,h*(t+.26*S(Math.PI*t))+.15*w,curl*t*t+sign*w);
        const joint=offset(root,.12*l*C(a),.04*h,.12*l*S(a));
        const ridge=offset(mix(root,tip,.6),0,.1*w);
        g.m.tri(root,ridge,joint,3,rib,d,rib).tri(joint,ridge,tip,3,rib,d,tint(d,.90));
      }
    }
  }
  function shell(g,p,yaw,r,c,edge,scallop=true){
    const f=axes(p,yaw,r),m=g.m,n=g.far?5:scallop?12:7;
    const foot=f(-.41,-.04,0),crown=f(.02,.31,0);
    let last;
    for(let i=0;i<=n;i++){
      const t=i/n,a=scallop?(t-.5)*2.44:t*tau;
      const rim=scallop?f(C(a)*1.12-.43,.025+.067*(i%2),S(a)*.78):f(.87*C(a),-.02,.71*S(a));
      if(i){
        const shade=mix(c,edge,i%2?.28:.65);
        m.tri(crown,rim,last,7.14,c,shade,edge);
        if(scallop)m.tri(foot,last,rim,7.14,tint(c,.73),c,c);
      }
      last=rim;
    }
    if(scallop){
      for(const side of [-1,1]){
        m.tri(foot,f(-.58,.025,side*.4),crown,7.14,edge,c,edge)
          .tri(crown,f(-.58,.025,side*.4),f(-.03,.026,side*.73),7.14,c,c,edge);
      }
    }
  }
  function toadstool(g,p,h,r,stem,cap,gill,lean=.16){
    const q=offset(p,h*lean,h,0);
    const stipe=t=>offset(p,h*(lean*t*t-.051*S(t*Math.PI)),h*t,h*.052*S(t*Math.PI));
    const stemRows=g.far?[0,.51,1]:[0,.13,.33,.57,.79,.91,1];
    g.sweep(stemRows.map(t=>stipe(t||-.069)),stemRows.map(t=>r*(.11+.18*(1-t)**4+.084*t**6)),
      stem,0,g.far?5:9,mix(stem,gill,.41),false);
    const pale=mix(gill,cap,.28),rim=mix(gill,cap,.49);
    const profile=[[-.186,.16,gill],[-.117,.62,pale],[-.058,.946,rim],[-.027,.998,pale],
      [.074,.975,cap],[.261,.827,cap],[.41,.551,tint(cap,1.08)],[.482,.24,tint(cap,1.17)]];
    g.loft(q,[r,r,r],g.far?profile.filter((v,k)=>[0,2,4,6,7].includes(k)):profile,
      7.36,g.far?14:r>.55?23:13,0,.071,.86);
    if(!g.far){
      const n=r>.55?25:11;
      for(let j=0;j<n;j++){
        const a=tau*j/n;
        const hub=polar(q,a,.11*r,-.166*r),gullet=polar(q,a+.017,r*.63,-.143*r);
        const lip=polar(q,a+.032,r*.93,-.052*r);
        g.m.tri(hub,gullet,lip,7.55,gill,tint(pale,.67),rim);
      }
    }
  }
  function coral(g,p,yaw,h,c,tip,deep=false){
    const f=axes(p,yaw,h),n=g.far?4:6;
    const path=[f(0,-.12,0),f(.08,.27,0),f(-.09,.56,.05),f(.06,.91,.08)];
    g.sweep(path,[.17,.142,.094,.035].map(v=>h*v),c,28,n,tip);
    for(const side of [-1,1]){
      const arm=[path[1],f(.38*side,.49,0),f(.48*side,side>0?.81:.70,-.06)];
      g.sweep(arm,[.109,.075,.03].map(v=>h*v),c,28,n,tip);
      if(!g.far){
        g.sweep([arm[1],f(.64*side,.59,.01),f(.69*side,.74,.08)],[.066*h,.046*h,.016*h],c,28,5,tip);
        g.sweep([path[2],f(.21*side,.68,.10),f(.28*side,.88,.13)],[.075*h,.055*h,.02*h],c,28,5,tip);
        if(deep)g.pebble(arm[2],.06*h,.045*h,.06*h,tip,7.66,0,.5,5);
      }
    }
  }
  return {Form,tau,C,S,offset,polar,mix,tint,axes,frond,shell,toadstool,coral,mount,boughs};
})();
