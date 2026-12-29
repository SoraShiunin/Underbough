// The first woodlands. Tall broken silhouettes are visible from the bend,
// smaller details live on the inside faces, at the rider's eye level.
function uSitesgrove({id,v,side:s,g,P,G,h,far}){
  const {C,S,tau,offset:o,polar,mix,tint,frond}=UBForm,m=g.m,c=uPigment;
  const q=(x,y,z)=>P(s*x,y,z),ground=(x,z,d=-1)=>G(s*x,z,d);
  const moss=c('506532'),lime=c('b1ce53'),fir=c('1e5036'),bark=c('603524');
  const cream=c('ffdc90'),rust=c('ae5226'),chalk=c('ede3c1'),gold=c('ffb837');
  const rock=c('44514b'),shadow=c('24342d'),fern=c('297541');
  const band=(a,b,d,e,t,u,w=t,x=u,k=0)=>{
    m.tri(a,b,d,k,t,u,w).tri(a,d,e,k,t,w,x);
  };
  const stem=(path,radii,lo=bark,hi=lo,n=7,mat=1)=>g.sweep(path,radii,lo,mat,n,hi);
  function tuft(p,r,count=5){
    for(let i=0;i<(far?3:count);i++){
      const a=i*2.39+.75,l=r*(.87+.28*C(i*2));
      frond(g,p,a,l,r*(.79+.52*S(i*3.8)),i%2?moss:fir,i%2?lime:c('78b047'),6,l*.27);
    }
  }
  function bracket(p,r,yaw){
    const f=UBForm.axes(p,yaw,r),apricot=c('f29033'),honey=c('ffc553');
    let a,b,d;
    for(let i=0,n=far?5:10;i<=n;i++){
      const angle=(i/n-.5)*3.53,w=1+.07*S(angle*6);
      const at=(t,y)=>f(t*w*C(angle),y+.08*C(3*angle),.81*t*w*S(angle));
      const l=at(.91,-.12),u=at(1,.02),v=at(.8,.13);
      if(i){
        m.tri(f(-.12,-.29,0),a,l,0,rust,honey,cream);
        band(a,b,u,l,honey,cream,cream,honey,7.14);
        if(!far)band(b,d,v,u,apricot,rust,rust,apricot,7.14);
        m.tri(f(-.19,.25,0),far?b:d,far?u:v,7.14,bark,rust,apricot);
      }
      a=l;b=u;d=v;
    }
  }
  function escarpment(x,z,w,d,y,grass=moss,yaw=0){
    const foot=ground(x,z,-2),top=q(x,y,z),height=Math.max(2,top[1]-foot[1]);
    const rows=far?[[-.5,1.08,shadow],[.89,1,rock],[1,.74,grass]]:
      [[-.51,1.07,shadow],[.21,1,shadow,.03],[.58,.89,rock,-.06],
       [.82,.98,c('6f7865')],[.91,1.02,rock],[.97,.91,grass],[1,.69,tint(grass,1.27)]];
    g.loft(foot,[w,height,d],rows,0,10,yaw,.12,.19);
    return o(foot,0,height-.15);
  }

  function lanternLog(){
    // A hollow trunk, split longitudinally along its underside. Each window
    // removes complete cells from both shells and exposes the end grain.
    const n=far?16:36,depth=far?8:12,inner=[],outer=[];
    const hole=(i,j)=>{
      const a=i/n,b=j/depth;
      return i>=0&&i<n&&j>=0&&j<depth&&(
        a>=.375&&a<.57&&b>=.24&&b<.48 ||
        a>=.125&&a<.25&&b>=.48&&b<.76 ||
        a>=.69&&a<.82&&b>=.4&&b<.61 ||
        a>=.49&&a<.62&&b>=.66&&b<.84);
    };
    for(let i=0;i<=n;i++){
      const a=(i/n-.5)*4.27+tau/4,lip=.81*S(a*11)+.53*C(a*4)+.44*S(a*23);
      inner[i]=[];outer[i]=[];
      for(let j=0;j<=depth;j++){
        const t=j/depth,z=-12+25*t+lip*(1-2*t)+.25*S(t*24+a*9);
        const rad=9.74+.26*S(a*5+t*4)+.21*C(7*a-8*t)-.26*t;
        const shell=(r,d)=>{
          const x=r*C(a),y=4.4+r*S(a);
          if(!i||i===n)return ground(x,z+d,-2.36);
          return q(x,y,z+d);
        };
        inner[i][j]=shell(rad,0);
        outer[i][j]=shell(rad+4.41-.94*t+.58*C(a*21),.55*S(a*9+t*2));
      }
    }
    // Follow the grain around the hollow. Average across adjacent slats
    // while leaving cut ends sharp. Both sides share a continuous UV seam.
    for(const row of [inner,outer])for(let i=0;i<=n;i++)for(let j=0;j<=depth;j++){
      const p=row[i][j],a=row[Math.max(0,i-1)][j],b=row[Math.min(n,i+1)][j];
      const l=row[i][Math.max(0,j-1)],r=row[i][Math.min(depth,j+1)];
      const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=r[0]-l[0],v=r[1]-l[1],w=r[2]-l[2];
      const X=y*w-z*v,Y=z*u-x*w,Z=x*v-y*u,d=Math.hypot(X,Y,Z)||1;
      p.push(11*i/n+.033*C(j*.61+i),3.49*j/depth+.08*S(i*.43),X/d,Y/d,Z/d);p.smooth=.88;
    }
    function cut(i,j,k,l,edge){
      let a=inner[i][j],b=inner[k][l],d=outer[i][j],e=outer[k][l];
      const rings=far?[0,.67,1]:edge?[0,.1,.25,.31,.52,.57,.72,.84,.9,1]:[0,.21,.76,1];
      const wood=edge?[bark,rust,c('ac6734'),bark,c('b26934'),rust,c('c4874d'),c('724322'),bark,h.deep]:
        [rust,c('c7854b'),c('834527'),bark];
      let u=a,w=b;
      for(let t=1;t<rings.length;t++){
        const r=rings[t],v=mix(a,d,r),x=mix(b,e,r);
        band(u,w,x,v,wood[t-1],wood[t-1],wood[t],wood[t],edge?0:7.18);
        u=v;w=x;
      }
    }
    for(let i=0;i<n;i++)for(let j=0;j<depth;j++){
      if(hole(i,j))continue;
      const shade=.91+.21*S(i*3.4),sun=hole(i+1,j)||hole(i-1,j)||hole(i,j+1)||hole(i,j-1);
      const base=tint(sun?c('965337'):bark,shade),light=tint(sun?c('b86732'):rust,shade);
      const skin=tint(i/n>.32&&i/n<.67?moss:h.bed,shade);
      const shell=(mesh,lo,hi)=>band(mesh[i][j],mesh[i+1][j],mesh[i+1][j+1],mesh[i][j+1],lo,hi,hi,lo,1.32);
      shell(inner,base,light);shell(outer,tint(skin,.61),skin);
      if(!j||hole(i,j-1))cut(i,j,i+1,j,!j);
      if(j===depth-1||hole(i,j+1))cut(i,j+1,i+1,j+1,false);
      if(hole(i+1,j))cut(i+1,j,i+1,j+1,false);
      if(hole(i-1,j))cut(i,j,i,j+1,false);
    }
    for(const k of [1,-1]){
      for(let j=0;j<(far?3:8);j++){
        const i=Math.round(n*(.125+.03*(j%3))),z=Math.round(depth*(.08+.19*Math.floor(j/3)));
        const p=inner[k>0?i:n-i][z+(k<0&&j<5?1:0)];
        bracket(p,1.17+.47*C(j*2.2+k),k*s>0?tau/2:0);
        if(!far&&j%3===0)tuft(o(p,-k*s*.34,.16),1.1,3);
      }
      if(!far)for(let i=0;i<5;i++){
        const d=-19+i*2.85+.52*k,x=k*(8.18+.48*C(i*2.8+k));
        const p=ground(x,d,-.07);
        frond(g,p,1.54-k*s*(.58+.32*S(i)),2.32+.52*C(i*1.72),2.71+.79*S(i+k),fir,lime,9,.42);
        const heel=inner[k>0?4: n-4][i*2];
        g.rosette(heel,1.43,1.12,moss,lime,6);
      }
      const a=outer[n*(k>0?.25:.75)][k>0?1:depth-2];
      stem([a,o(a,1.9*s*k,2.4,.4),o(a,3*s*k,4.4,-.7)],[1.68,1.03,.57],bark,h.body,9);
      if(!far)tuft(a,2.2,3);
    }
    if(!far)for(const i of [12,16,21]){
      const top=outer[i][i%3],p=inner[i][0];
      g.rosette(top,2.38,1.75,fir,lime,9);
      for(let j=0;j<4;j++){
        const a=tau*.75+.55*S(j*4),drop=1.09+.88*C(j*7+i);
        g.blade(p,a,[[0,0,0],[.44,-.19,.33],[.81,-drop*.69,.21],[1.11,-drop,0]],moss,lime);
      }
    }
  }

  function phoenix(){
    const root=q(15.7,0,0),n=far?18:38,teeth=[],ring=[];
    // A fire scar splits the shell facing the road. The inner profile
    // plunges into charcoal, the outer one flares into living roots.
    for(let i=0;i<=n;i++){
      const a=4.48+5.43*i/n;
      const point=(r,y)=>q(15.7+r*C(a),y,r*S(a));
      const height=14+4.7*S(3*a)+1.4*C(6*a)+2.4*S(17*a)+1.7*C(i*11);
      const ridge=1+.071*C(i*2.99),width=5.8*ridge;
      const rim=point(width,height);
      const row=[ground(15.7+7.13*C(a),7.13*S(a),-2.6),point(width*1.11,4.6),
        point(width,height*.76),rim,point(4.79,height-.35),point(4.18,height-1),
        point(4,4.55),point(1.7,4.26)];
      const shade=tint(bark,.85+.3*C(i*2.99));
      const cols=[h.deep,shade,h.body,bark,h.edge,rust,h.deep,h.deep];
      if(i)for(let j=1;j<row.length;j++){
        band(ring[j-1],row[j-1],row[j],ring[j],cols[j-1],cols[j-1],cols[j],cols[j],j<4?1:0);
      }
      if(!i||i===n)for(let j=1;j<row.length;j++)m.tri(point(4.95,6),row[j-1],row[j],0,h.deep,bark,h.body);
      ring.splice(0,ring.length,...row);teeth.push(rim);
      if(i%Math.round(n/6)===0){
        const b=point(6.7,2.3),end=ground(Math.max(8.47,15.7+9.4*C(a+.28)),10*S(a+.28),-1.6);
        stem([point(5,7.21),b,end],[.81,1.57,.79],h.body,h.deep,8);
      }
    }
    g.pebble(o(root,0,3.8),5,1.5,5,moss,3,0,.2,10);
    for(const [x,z,height] of [[14.8,-1.7,16],[13.2,1.5,10],[16.4,.9,21]]){
      const foot=q(x,4.12,z);
      stem([foot,o(foot,0,height)],[.38,.05],bark,h.edge);
      for(let i=0;i<(far?3:5);i++){
        const w=(.19-.023*i)*height;
        const p=o(foot,0,height*(.45+i*(far?.18:.108)));
        g.loft(p,[w,w*1.45,w],[[0,1,fir],[.45,.64,c('397144')],[1,.08,c('95b64e')]],3,8,i,.24,.28);
      }
    }
    if(!far)for(const t of [0,2,7,17,36])tuft(teeth[t],1.85);
    for(let i=0;i<(far?3:9);i++){
      const p=q(10+.22*C(i),3.49+.87*i,-.41+.97*S(i*1.34));
      bracket(p,1.69+.45*C(i*2),s>0?3.5:-.41);
    }
  }

  function cradle(){
    const center=q(0,11.31,0);
    for(const k of [-1,1]){
      const trunk=[ground(k*12.7,-k*2,-2.1),q(k*11,8,-k*2),q(k*9.3,15,-k),q(k*10,26,2*k)];
      stem(trunk,[4.61,2.67,1.98,1.39],h.deep,h.body,14);
      for(let j=0;j<3;j++){
        const t=j-1,foot=ground(k*(12.8-3.54*C(t*2)),t*5.7-k*2,-1.4);
        stem([trunk[1],o(mix(trunk[0],foot,.72),0,4.2),foot],
          [.86,1.32,.48],h.bed,h.deep);
      }
      stem([trunk[1],q(k*6,10.6,k*.4),q(.5*k,10.1,0),q(-k*5.6,12.5,-k*2.79)],
        [2,1.31,.81,.19],bark,h.body,9);
      for(let j=0;j<2;j++){
        const p=mix(trunk[2],trunk[3],.36+.44*j),end=o(p,-k*s*4.2,1,j?3:-3);
        stem([p,end],[.94,.27],bark,h.body);
        g.pebble(end,4.91,1.72,3.83,j?moss:fir,3,0,.22,9);
      }
    }
    const straw=c('d4994d');
    g.loft(center,[6.31,3.4,4.76],[[-.27,.35,bark],[.33,.84,h.bed],[.79,1,straw],
      [.87,.86,cream],[.49,.62,bark]],1,17,0,.13,.23);
    for(let j=0;j<(far?7:22);j++){
      const t=j*2.39996,points=[];
      for(let k=0;k<4;k++){
        const a=t+.48*k,r=.73+.116*k;
        points.push(o(center,6.52*r*C(a),1.12+.55*k+.55*S(j*3),4.97*r*S(a)));
      }
      stem(points,[.16,.22,.16,.054],j%2?bark:h.body,straw,5);
      if(!far&&j%4===0)tuft(points[2],1.35,3);
    }
    for(const [x,z,w] of [[-.8,-1.5,1.53],[2,.36,1.47],[-1.42,1.58,1.89]]){
      const p=o(center,x,3.11,z),shell=c('8ec9af');
      g.loft(p,[w,w*1.44,w],[[-.72,.35,fir],[-.34,.9,c('5c9986')],[.08,1,shell],[.64,.77,shell],[1,.26,chalk]],7.16,11,0,.023,.88);
      if(!far)for(let j=0;j<8;j++){
        const a=j*2.39,y=.22+.34*C(j);
        g.pebble(polar(p,a,w*(.945-.33*y),w*y*1.44),.13,.14,.12,fir,0,0,.24,4);
      }
    }
  }

  function ribbonFalls(){
    // The t axis follows the stream towards the near bend. All three
    // shelves, their ragged lips and the plunge pool share the same frame.
    const x=(t,u)=>19-.55*t+.83*u,z=(t,u)=>8-.83*t-.55*u;
    const f=(t,y,u)=>q(x(t,u),y,z(t,u)),bed=(t,u)=>ground(x(t,u),z(t,u),-1.6);
    const jade=c('218b84'),pool=c('67cbc0'),froth=c('dbffef'),spray=c('a4e7d9');
    let tail=-5;
    for(const [front,y,w] of [[.5,17.4,6],[4.7,11,5.9],[8.65,5.81,5.6]]){
      let prev;
      const count=far?6:14;
      for(let i=0;i<=count;i++){
        const u=(2*i/count-1)*w,t=front+.16*C(3*u);
        const row=[bed(tail,u),f(tail,y-.62,u),f(t-.51,y-.5,u),f(t,y-.69,u),
          f(t-.17,.76*y,u),bed(t-.44,u)];
        const cols=[shadow,rock,moss,h.bed,rock,shadow];
        if(prev)for(let k=1;k<row.length;k++){
          const light=.95+.1*C(i*5);
          band(prev[k-1],prev[k],row[k],row[k-1],cols[k-1],cols[k],tint(cols[k],light),tint(cols[k-1],light));
        }
        if(!i||i===count)for(let k=1;k<row.length-1;k++)m.tri(row[0],row[k],row[k+1],0,shadow,cols[k],cols[k+1]);
        prev=row;
      }
      for(const sign of [-1,1]){
        const u=sign*(w-.61),t=front-1.73;
        const vigor=C(y*1.56+sign);
        const cap=escarpment(x(t,u),z(t,u),2.21+.34*vigor,3.16+.42*vigor,
          y+2.18+1.67*vigor,h.body,-.65*s);
        if(!far||sign>0)tuft(cap,2.41+.38*vigor,3);
        if(!far){
          g.rosette(cap,2.34+.42*vigor,2.42,fern,h.edge,8);
          for(let k=0;k<6;k++){
            const a=-1.57+.42*s*(k-2),l=3.12+.61*C(k*4);
            g.blade(cap,a,[[0,0,0],[1.51,.49,.42],[l,-.43,.31],[l+.31,-2.16-S(k*4.3),0]],fir,lime);
          }
        }
      }
      tail=front-.8;
    }
    // A fan of rock divides each chute. Keep the stream continuous
    // over the shelf, part it on the fall and rejoin it at the plunge.
    const course=[[-3,17.32,2.29,-.7],[.06,17.32,2.4,-.54],[.66,17.1,2.21,-.51],
      [1.01,16.33,1.98,-.38],[1.44,11.3,1.85,-.26],[1.66,11.06,2.73,-.14],[2.43,10.94,3.44,.15],
      [4.41,10.92,2.69,.67],[4.91,10.69,2.41,.84],[5.41,9.79,2.35,.96],
      [5.82,6.11,1.99,1.1],[6.26,5.83,3.05,.74],[6.91,5.76,3.85,.33],
      [8.44,5.74,3.39,-.06],[8.97,5.53,3.04,-.38],[9.42,4.87,2.72,-.45],[10.23,1.1,2.91,-.41],[10.79,0,4.28,-.05]];
    const fins=[.34,-.53,.61];
    let prev;
    for(let i=0,count=far?15:31;i<=count;i++){
      const a=i/count*2-1;
      const row=course.map(([t,y,w,b],j)=>{
        const k=Math.floor(j/6),drop=j%6,lip=drop>=2&&drop<=4;
        const ch=S(a*12.7+k*1.71)+.47*C(a*23+1.93*k);
        const u=b+w*a+.21*ch+.087*S(a*7+j*.83);
        const d=t+.14*S(a*14)+.07*C(a*33+j*.5)+(lip?.27*ch-.29*a*a:0);
        return j===17?bed(d,u):f(d,y+.087*C(a*17+j*.48)+(lip?.23*ch:0),u);
      });
      if(prev)for(let j=1;j<row.length;j++){
        const k=Math.floor(j/6),hit=j%6===5,fall=j%6===4||j%6===3;
        const vane=a-1/count;
        if(fall&&(Math.abs(vane-fins[k])<.115||Math.abs(vane+.83*fins[k])<.04))continue;
        const col=hit?froth:fall?mix(pool,froth,.36+.31*C(a*28)):mix(jade,pool,.51+.34*C(a*9));
        const glow=hit||fall?spray:pool;
        band(prev[j-1],prev[j],row[j],row[j-1],col,glow,col,col,hit?7.854:fall?7.831:7.81);
        if(!far&&hit&&i%5===0){
          const p=j===17?G(s*x(10.3,3.85*a),z(10.3,3.85*a),.07):row[j];
          g.pebble(p,.56,.18+.096*C(i),.67,spray,7.85,0,.68,5);
        }
      }
      prev=row;
    }
    for(let k=0;k<3;k++){
      const [t,y,w,b]=course[k*6+2],u=b+w*fins[k];
      const p=f(t-.17,y-.48,u);
      g.loft(p,[.78,1.26,.91],[[-2.8,.74,shadow],[-1.32,1,h.bed],[0,.77,rock],[.51,.44,moss]],0,8,k,.17,.42);
      if(!far&&m.garden)uAttachedSpray(m,o(p,0,.51,0),k,1.12,.91,.26,4,[.83,.93,.68]);
    }
    if(!far)for(const k of [-1,1]){
      for(let j=0;j<3;j++){
        const p=f(.37+4.08*(j%3),16.7-5.8*(j%3),k*(3.74+.28*j));
        g.pebble(p,1.19,.82,.92,h.bed,3.19,0,.48,7);
        g.rosette(p,1.61,1.85,fir,h.edge,9);
      }
    }
  }

  function crooks(){
    for(const [sign,z,scale] of [[1,-2,1.04],[-1,4,.85],[1,8,.64]]){
      const a=sign*s,base=ground(12.4*sign,z,-1.7),neck=q(sign*10.4,6+9*scale,z);
      const radii=[1.29,.91,.72],path=[base,q(sign*12.1,7*scale,z-.6),neck];
      const n=far?12:26;
      for(let i=1;i<=n;i++){
        const t=i/n,angle=t*8.15,r=(1-.93*t)*5.84*scale;
        path.push(o(neck,a*(r*C(angle)-5.84*scale),r*S(angle),1.2*t));
        radii.push((.74-.49*t)*scale);
      }
      stem(path,radii,fir,h.accent,9,3);
      g.pebble(path[path.length-1],.49,.47,.45,lime,3,0,.65);
      for(let i=2;i<n+2;i+=far?2:1){
        const t=(i-2)/n,p=path[i],angle=t*8.15;
        for(const k of [-1,1]){
          const r=scale*(1-t)*3.42;
          const end=o(p,a*r*(C(angle)-.28*S(angle)),r*(S(angle)+.28*C(angle)),r*k*.7);
          const mid=mix(p,end,.56),u=o(mid,-a*.22*r*S(angle),.22*r*C(angle),0);
          const w=o(mid,a*.22*r*S(angle),-.22*r*C(angle),0);
          const rib=o(mid,.13*a*r*C(angle),.13*r*S(angle),0);
          for(const leaf of [u,w])band(p,leaf,end,rib,fern,i%2?h.body:h.edge,h.accent,lime,3);
        }
      }
      const mound=escarpment(sign*12.4,z,3.62,3.8,4.42);
      g.rosette(mound,4,3.37,fir,h.edge,12);
      if(!far)for(const k of [-1,1])tuft(o(mound,a*.92,-.21,k*1.72),2.81,4);
    }
  }

  function garden(){
    // Rosettes sit in the joints of a pitched, top-heavy stone outcrop.
    const orchid=c('e95771'),pink=c('ffbaa5');
    const cap=escarpment(14.2,1,4.91,6.6,15,h.bed);
    escarpment(16,6.6,3.91,4.3,18.9,h.body);
    escarpment(13.7,-5,3.9,3.95,9.1);
    for(const [x,y,z,r] of [[13.91,14.55,-2,5.7],[13.46,11.41,4,4],[13.12,8,-6.1,3.71],[14,17,5.3,3.56]]){
      const center=q(x,y,z);
      g.pebble(center,r,.31*r,r*.84,moss,3.19,0,.2,11);
      const hub=o(center,0,.15*r);
      for(let i=0,count=far?8:16;i<count;i++){
        const a=i*2.39,l=r*(1.29-.81*i/count),rise=r*(.43+.94*i/count);
        g.blade(hub,a,[[0,0,0],[l*.29,rise*.71,.14*r],[l*.69,rise,.18*r,.13*r],
          [l*.93,rise*.78,.092*r,.15*r],[l,rise*.39,0,.19*r]],fir,i%2?h.edge:h.body,3,.53);
      }
      for(let j=0;j<(far?2:6);j++){
        const a=(s>0?3.14:0)+s*(j*2.4-1.26),p=polar(center,a,r*.75);
        const drop=(.74+.37*S(a*5))*r,u=polar(p,a,r*.36,-.23*r),end=polar(u,a,.38,-drop);
        stem([p,u,mix(u,end,.61),end],[.19,.13,.11,.041],fir,h.body,5,3);
        if(!far)for(let i=0;i<5;i++){
          const b=mix(u,end,.17*i+.19);
          if(i%2)g.blossom(b,.41,orchid,cream,6);
          else g.blade(b,a+i,[[0,0,0],[.4,-.17,.23],[.59,-.76,0]],fern,h.edge);
        }
      }
      for(let j=0;j<(far?1:4);j++){
        const a=j*2.4,tip=polar(hub,a,r*.41,r*(1+.34*S(a)));
        stem([hub,tip],[.16,.11],moss,h.edge,5,3);
        g.blossom(tip,r*.31,j%2?pink:orchid,cream,7);
      }
    }
    if(!far)tuft(cap,3.6);
  }

  function birch(path,rad){
    // Interpolate the actual fork and tip locations. Sections stay normal
    // to the centreline even where the trunk arches over the trail.
    const n=far?8:15,last=path.length-1,steps=last*(far?2:5),wrap=Math.ceil(rad[0]*2.7);
    function sample(t){
      t=clamp(t,0,last);
      const k=Math.min(last-1,Math.floor(t)),f=t-k;
      const a=path[Math.max(0,k-1)],b=path[k],c=path[k+1],d=path[Math.min(last,k+2)];
      return b.map((v,i)=>v+.5*f*((c[i]-a[i])+f*(2*a[i]-5*v+4*c[i]-d[i]+f*(3*(v-c[i])+d[i]-a[i]))));
    }
    const unit=v=>{const f=1/(Math.hypot(...v)||1);return v.map(x=>x*f)};
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    let lastRow,prior,arc=0,u=[1,0,0];
    for(let i=0;i<=steps;i++){
      const t=last*i/steps,k=Math.min(last-1,Math.floor(t)),p=sample(t);
      const r=bm(rad[k],rad[k+1],t-k),a=sample(t-.025),b=sample(t+.025);
      const axis=unit(b.map((v,j)=>v-a[j])),v=unit(cross(u,axis));u=unit(cross(axis,v));
      if(prior)arc+=Math.hypot(...p.map((x,j)=>x-prior[j]));
      const row=[];
      for(let j=0;j<=n;j++){
        const theta=(j%n)*tau/n,rough=1+.046*S(3*theta+.41*t)+.028*C(7*theta-1.42*t);
        const dir=u.map((x,k)=>x*C(theta)+v[k]*S(theta));
        const point=p.map((x,k)=>x+dir[k]*r*rough);
        point.push(wrap*j/n,arc,...dir);row.push(point);
        if(!i||!j)continue;
        const lo=tint(h.body,.62+.36*smooth(0,4.4,arc-1.7)),hi=tint(h.body,.67+.37*smooth(0,4.4,arc));
        m.tri(lastRow[j-1],row[j-1],point,1.22,lo,hi,hi)
          .tri(lastRow[j-1],point,lastRow[j],1.22,lo,hi,lo);
        if(!far&&j<n&&i>1&&i<steps-1&&r>.74&&(i*13+j*7)%29===2){
          // A torn flap starts on the actual rim and curls away from it.
          const left=row[j-1],width=.24+.29*S(j*3)**2,scale=Math.min(r,1.6);
          let l=left,d=mix(left,point,width);
          for(let t=1;t<=4;t++){
            const bent=t*.76,out=.161*scale*(1-C(bent));
            const at=(p,h)=>[0,1,2].map(k=>p[k]+out*dir[k]+axis[k]*scale*(.24*S(bent)+h));
            const e=at(left,-.02*t),f=at(mix(left,point,width*(1-.09*t)),.012*t);
            band(l,d,f,e,h.body,chalk,t>2?h.bed:h.edge,cream);l=e;d=f;
          }
        }
      }
      if(!far&&i===5){
        const j=p[0]<0?1:7,point=row[j];
        const bearing=Math.atan2(point[2]-p[2],point[0]-p[0]);
        UBForm.mount(m,'bracket',mix(p,point,.92),1.14,bearing,0);
      }
      if(i===steps)g.cap(p,row.slice(0,n).map(x=>x.slice(0,3)),0,h.bed,false,cream);
      lastRow=row;prior=p;
    }
    return sample;
  }
  function leaf(p,r,a,shade,light,tilt){
    // Lobed outline with a raised vein down the middle of the blade.
    const f=UBForm.axes(p,a,r),center=f(.32,tilt*.32+.12,0);
    for(const k of [-1,1]){
      let prev=p;
      for(const [x,z] of [[-.08,.37],[.18,.27],[.22,.67],[.42,.51],[.67,.67],
        [.58,.29],[.86,.34],[.79,.16],[1.14,0]]){
        const tip=f(x,tilt*x+.13*z,k*z);
        m.tri(center,prev,tip,3,shade,shade,light);prev=tip;
      }
    }
  }
  function canopy(p,r,dark,high,maple=false){
    const hue=mix(dark,high,.73),a=p[0]*.37+p[2]*.115;
    const pigment=maple?[.79+.31*hue[0],.72+.7*hue[1],.79+.31*hue[2]]:
      [.91+.45*hue[0],.81+.38*hue[1],.68+.21*hue[2]];
    UBForm.boughs(m,p,r,a,maple?9:8,pigment,maple?bark:h.bed,far,maple?11:13);
  }
  function swan(){
    for(const k of [-1,1]){
      const z=4*k,neck=q(10*k,11,z),fork=q(6*k,16,z+.4),tip=q(-2*k,18.3+2.2*k,z);
      const axis=birch([ground(12.6*k,z,-2.62),q(12.4*k,6,z),neck,fork,tip],[2.67,1.94,1.31,.86,.27]);
      for(let j=0;j<4;j++){
        const a=axis(3+j/3),t=o(a,2.38*C(j*3),2.16+1.31*S(j),4.8*S(j*3+1.6));
        const b=o(mix(a,t,.56),.23*k,.34,-.26);
        stem([a,b,t],[.37,.23,.09],h.body,h.accent,6,1);
        canopy(t,4.24+.88*C(j),j%2?moss:c('879638'),j%2?c('bcd642'):c('f7cb43'));
        // Paired nutlets hang from the tip of a thin arching twig.
        for(let l=0;l<(far?1:2);l++){
          const phase=j*2.39+l*2.21+k,droop=3.23+1.48*C(phase);
          const edge=o(t,(l?1.54:-1.83)*k,-droop*.23,.37+1.2*S(phase));
          const bend=o(edge,.63*C(phase),-.34*droop,.43);
          const end=o(bend,.29*S(phase),-.43*droop,-.15);
          const turn=o(mix(bend,end,.5),.09*C(phase),.021,.08);
          stem([t,edge,bend,turn,end],[.087,.058,.036,.027,.014],h.bed,h.body,4,1);
          if(far||!UBForm.mount(m,'catkin',end,.65+.27*S(phase)**2,phase,3)){
            stem([end,o(end,.04,-.54),o(end,.15,-.86)],[.044,.131,.03],h.bed,cream,4,3);
          }else{
            uAttachedSpray(m,edge,phase,.95,-.84,.68,m.garden?8:0,[1.13,1.11,.82],-.47,.19);
            if(l===1)uAttachedSpray(m,bend,phase+.87,.45,-.49,.29,m.garden?8:0,[1.16,1.14,.91],-.31,.27);
          }
        }
      }
    }
  }

  function moth(p,r,a,lean){
    // The wing rims and ocelli use the same cambered surface. The two
    // half-wings stand clear of the trunk and meet along the thorax.
    const f=UBForm.axes(p,a,r),ink=c('463338'),golden=c('e8a148');
    const at=(x,y,d=0)=>f(x+.28*y,y-.28*x,-.29*Math.abs(x)-d+lean*y);
    stem([at(0,-.46,.06),at(0,.09,.07),at(0,.41,.09)],[.049*r,.11*r,.082*r],ink,cream,8,0);
    g.pebble(at(0,.43,.09),r*.097,r*.112,r*.1,ink,7.14);
    for(const k of [-1,1]){
      const eye=(x,y,radius)=>{
        let b;
        const rings=far?[[1,ink],[.69,cream],[.48,ink]]:[[1,ink],[.79,golden],[.65,cream],[.52,ink],[.19,c('92d9c4')]];
        for(const [w,color] of rings){
          const ring=Array.from({length:far?6:10},(_,i)=>{
            const a=tau*i/(far?6:10);
            return at(k*(x+C(a)*radius*w),y+S(a)*w*radius,.015+.018*(1-w));
          });
          if(b)g.band(b,ring,0,color,color);
          b=ring;
        }
        g.cap(at(k*x,y,.035),b,7.21,cream);
      };
      for(const [y,shape] of [
        [-.23,[[0,.03],[.63,-.07],[.76,-.28],[.62,-.54],[.45,-.66],[.39,-.95],[.29,-.58],[.12,-.49],[0,-.3]]],
        [.31,[[0,.09],[.19,.47],[.84,.85],[1.09,.86],[1.01,.54],[.86,.29],[.81,.12],[.57,-.04],[0,-.11]]]
      ]){
        const center=at(k*.38,y),rim=shape.map(([x,v])=>at(k*x,v));
        for(let i=0;i<rim.length;i++){
          const a=rim[i],b=rim[(i+1)%rim.length],u=mix(a,center,.14),v=mix(b,center,.14);
          band(a,b,v,u,ink,ink,golden,ink);
          m.tri(center,u,v,0,cream,i%2?h.fleck:h.edge,cream);
        }
        if(!far||y>0)eye(y>0?.66:.43,y>0?.42:-.3,y>0?.172:.138);
      }
      const antenna=[at(0,.45,.11),at(k*.13,.67,.15),at(k*.31,.74,.19)];
      stem(antenna,[r*.017,r*.014,r*.009],ink,golden,4,0);
      if(!far)for(let i=1;i<=6;i++){
        const b=mix(antenna[1],antenna[2],i/7);
        m.tri(b,o(b,-.03*r*k,.09*r),o(b,.03*r*k,.01*r),3,h.bed,cream,h.fleck);
      }
    }
  }
  function mothGarden(){
    for(const [x,z,y,r] of [[14.8,1,18,3.39],[13.6,-6.6,10,2.03],[-14.6,6,12,2.69]]){
      const foot=ground(x,z,-2.4),top=q(x+.81,y,z);
      birch([foot,q(x-.27,.49*y,z+.33),top],[r*1.25,r,.89*r]);
      const a=s*x>0?-.79:.79;
      const p=UBForm.axes(mix(foot,top,.69),a)(0,0,-.96*r);
      moth(p,1.72*r,a,-.06);
      tuft(top,r*1.11,4);
      if(!far)for(let i=0;i<4;i++){
        const loc=polar(mix(foot,top,.23+.064*i),a-1.42+.45*S(i*4),r);
        bracket(loc,1.21+.46*C(i*3),a-1.42);
      }
    }
  }
  function paper(){
    const root=ground(15,0,-2.4),crown=q(15,21,0);
    birch([root,q(15,9,0),crown],[6.17,5.63,4.1]);
    // The same strip presents cream lenticels on one side and
    // cinnamon-coloured inner bark where it curls back in on itself.
    for(let j=0;j<8;j++){
      const a=j*2.4,scale=1.19+.44*C(j*5),p=mix(root,crown,.72+.21*S(j*2.91));
      if(C(a)*s<.1)p[1]=Math.max(p[1],crown[1]-3.2);
      const f=UBForm.axes(p,a,scale);
      const point=(t,w)=>{
        const angle=8.92*t,r=3.12*(1-.79*t);
        return f(4.36/scale+3.12-r*C(angle)+.09*S(t*24+w),-r*S(angle)-2.74*t,w+.44*t);
      };
      let a0,b0;
      const n=far?14:32;
      for(let i=0;i<=n;i++){
        const t=i/n,w=1.17+.18*S(7*t+j),l=point(t,-w),u=point(t,w);
        if(i){
          const paper=i<n*.35?h.edge:cream,grain=i%7===1?rust:h.body;
          band(a0,b0,u,l,grain,paper,paper,h.bed);
          if(!far&&i%3===0){
            const mark=mix(a0,b0,.69),d=o(mix(a0,l,.48),.01,.01,.01);
            m.tri(mark,l,d,0,h.deep,h.bed,h.deep);
          }
        }
        a0=l;b0=u;
      }
    }
    for(const k of [1,-1]){
      const p=escarpment(12.91,k*6,3.44,3.11,k>0?8:4.7);
      tuft(p,2.3);
      for(let i=0;i<(far?1:4);i++){
        const b=polar(p,i*2.4,1.7,-.44),height=1.92+.83*C(i*2);
        stem([b,o(b,.21,height)],[.21,.12],h.bed,h.edge,6,0);
        g.pebble(o(b,.21,height),1.2,.57,1.07,chalk,7.19,0,.7,9);
      }
    }
    if(!far)tuft(crown,4);
  }

  function mapleRoots(x,z,y){
    const trunk=[ground(x,z,-2.61),q(x+.4,5.2,z),q(x-1.6,y,z+1)];
    stem(trunk,[4.31,2.88,1.73],h.deep,bark,14);
    for(let i=0;i<7;i++){
      const a=i*tau/7,tip=ground(x+4.81*C(a),z+6.34*S(a),-1.3);
      const knee=mix(trunk[1],tip,.68);
      stem([mix(trunk[1],trunk[2],.54),o(trunk[1],2.42*C(a),-.13,2.57*S(a)),
        o(knee,0,1.43),tip],[.66,.97,.72,.24],bark,h.deep,7);
      if(!far){
        const d=o(knee,0,1.73);
        for(let j=0;j<4;j++)leaf(d,1.33+.21*S(i),a+j*2.39,h.body,j%2?h.edge:gold,.29*C(j));
      }
    }
    return trunk[2];
  }
  function autumn(){
    const crotch=mapleRoots(13.71,-1.7,11);
    const scarlet=c('f54218'),claret=c('862320'),tangerine=c('ff8822');
    // Massive limbs rise from the same bole. The outermost fans cross
    // overhead, with veins and lobed edges picked out against the sky.
    for(const [x,y,z,r,color] of [[-5,15,2,6.51,tangerine],[1,17,-6,6,scarlet],
      [4,20,1,7.61,gold],[13,22,-1,6,tangerine],[14,14,-9,4.4,scarlet],
      [11,18,8,6.43,scarlet],[18,16,2,5.21,gold]]){
      const tip=q(x,y,z),knee=o(mix(crotch,tip,.45),.91*s,-1.41,.84);
      const elbow=o(mix(knee,tip,.52),-.54*s,.86,-.53);
      stem([crotch,knee,elbow,tip],[1.41,1.1,.77,.41],bark,h.deep,9);
      canopy(tip,r,claret,color,true);
      if(!far){
        const twig=o(tip,.2*r,-.14*r,-.69*r);
        stem([elbow,twig],[.45,.16],bark,h.bed,6);
        canopy(twig,r*.61,h.body,color===gold?tangerine:gold,true);
      }
    }
  }
  function samaras(){
    const crotch=mapleRoots(13.2,0,11.8);
    const beam=[crotch,q(8,16,.31),q(2,17.1,-.3),q(-4,16.9,-1),q(-10.22,19,1)];
    stem(beam,[1.91,1.58,1.06,.61,.41],bark,h.bed,12);
    for(let i=0;i<5;i++){
      const hub=beam[i],tip=o(hub,1.46*s,3.8,3.41*C(i*3));
      stem([hub,tip],[.74,.19],bark,h.body);
      canopy(tip,4.96+.64*S(i),h.body,i%2?h.edge:h.fleck,true);
      const tail=o(hub,.78*s,-1.68-.71*S(i*3),-2.37);
      stem([hub,tail],[.27,.13],h.bed,h.edge,5);
      const count=far?1:2;
      for(let j=0;j<count;j++){
        const p=o(tail,(j%2?1:-1)*.84*j,-.74*j,.97*j),r=1.28+.5*C(i+j);
        if(j)stem([tail,p],[.12,.08],h.bed,gold,5);
        const f=UBForm.axes(p,i*1.7+j*.81,r);
        for(const sign of [-1,1]){
          const seed=f(sign*.18,-.21,0);
          g.pebble(seed,.31*r,.37*r,.36*r,h.edge,7.19,0,.7,7);
          const root=f(sign*.21,-.19,0),tip=f(1.69*sign,-1.51,.71);
          const extent=[[.62,-.54,-.22],[1.62,-.68,.04],[2.12,-1.1,.43],[1.93,-1.47,.67],
            [1.32,-1.69,.75],[.79,-1.41,.55],[.43,-.97,.28],[.28,-.38,.13]];
          let previous=f(.29*sign,-.31,-.15);
          for(let k=0;k<extent.length;k++){
            const [x,y,z]=extent[k],next=f(x*sign,y,z);
            const ridge=mix(previous,next,.52);ridge[1]-=.073;
            m.tri(root,previous,ridge,3,h.body,gold,h.edge).tri(root,ridge,next,3,h.body,h.edge,cream);
            previous=next;
          }
          if(!far)stem([root,f(.48*sign,-1,.27),tip],[.052,.043,.018],rust,gold,4,0);
        }
      }
    }
  }
  function fox(){
    // A curled stone fox on a plinth of weathered shale. Its russet flank
    // and tail are draped in a carpet of scattered autumn leaves.
    const granite=c('6e6057'),orange=c('bc5b2c'),umber=c('503230');
    const cap=escarpment(16,0,7.04,7.88,6.81,granite);
    const turn=UBForm.axes(cap,-s*.61),f=(x,y,z)=>turn(x*s,y,z);
    const body=f(1,2.48,1.02),head=f(-1.83,3.41,-1.87);
    g.pebble(body,5.41,3.57,4.13,orange,0,-s*.61,.38,16);
    g.pebble(head,3.54,2.81,2.71,orange,0,-s*.61,.38,15);
    for(const k of [-1,1]){
      const ear=f(-1.83+k*1.73,5.14,-1.64);
      const a=f(-1.83+k*.23,5.23,-2.44),b=f(-1.83+k*3.13,4.67,-1.83),tip=f(-1.83+k*2.69,8.35,-1.51);
      const d=f(-1.83+k*1.71,5.29,-.33);
      m.tri(a,b,tip,0,orange,h.deep,umber).tri(b,d,tip,0,orange,orange,bark).tri(a,tip,d,0,bark,umber,orange);
      const front=f(-1.83+k*1.87,5.23,-2.59);
      m.tri(a,front,tip,0,orange,h.edge,umber).tri(front,b,tip,0,h.edge,orange,umber);
      if(!far)leaf(ear,.82,k*.29,h.body,gold,.19);
      g.pebble(f(-1.83+k*1.54,2.42,-3.22),1.69,1.33,1.24,cream,0,-s*.81,.31,9);
      const eye=[f(-1.83+k*.58,3.86,-4.28),f(-1.83+k*.99,3.59,-4.48),
        f(-1.83+k*1.42,3.56,-4.39),f(-1.83+k*1.84,3.8,-4.16),f(-1.83+k*2.11,4.13,-3.62)];
      stem(eye,[.091,.11,.14,.12,.058],h.deep,h.deep,6,0);
    }
    const nose=f(-1.83,2.75,-5.24);
    stem([f(-1.83,3.17,-3.37),nose],[1.37,.52],cream,chalk,11,0);
    g.pebble(nose,.66,.49,.59,h.deep,7.14,-s*.81,.45,10);
    const tail=[f(4.21,3.04,1.41),f(5.36,2.32,-1.67),f(4.13,1.88,-4.1),
      f(1.26,1.43,-5.03),f(-1.64,1.33,-5.17),f(-4.07,1.56,-4.47)];
    stem(tail.slice(0,4),[1.89,2.03,1.91,1.48],h.body,h.edge,13,0);
    stem(tail.slice(3),[1.51,1.05,.17],cream,chalk,11,0);
    for(const k of [-1,1]){
      const p=escarpment(k<0?18.67:13.61,k*7,4.16,4.14,k<0?4.7:8.6,h.bed);
      if(!far){
        for(let i=0;i<17;i++){
          const b=polar(p,i*2.39,1.79*C(i),.18);
          leaf(b,.91+.49*C(i),i*2.39,h.body,i%2?gold:h.edge,.35*S(i));
        }
      }
      const fork=o(p,s*(k>0?-2.64:1.9),9+2.71*k,1.74);
      stem([p,o(mix(p,fork,.5),1.41*s,0,-.84),fork],[.79,.57,.17],h.deep,bark,8);
      canopy(fork,k>0?5.67:3.74,h.body,k>0?h.edge:gold,true);
    }
  }

  const variants=id===0?[lanternLog,phoenix,cradle]:id===1?[ribbonFalls,crooks,garden]:
    id===2?[swan,mothGarden,paper]:[autumn,samaras,fox];
  variants[v]();
}
