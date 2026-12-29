// Profiles use X/Y across the ground and Z up. Build in those coordinates
// first, so all detail levels share the same origin and silhouette.
(() => {
  const {sin,cos,PI}=Math,turn=2*PI;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const select=(rows,ids)=>ids.map(i=>rows[i]);
  const each=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));

  class Shape {
    constructor(){this.v=[];this.colors=[];this.f=[];}
    point(p,color){
      this.colors.push(color);
      return this.v.push(p)-1;
    }
    // Closed cross-sections have two end caps. Kelp uses open three-point rows.
    join(rows,closed=true){
      const n=rows[0].length;
      for(let j=1;j<rows.length;j++){
        const a=rows[j-1],b=rows[j];
        for(let i=0;i<(closed?n:n-1);i++){
          const k=(i+1)%n;
          this.f.push(a[i],a[k],b[k],a[i],b[k],b[i]);
        }
      }
      if(!closed)return;
      const base=rows[0],top=rows.at(-1);
      for(let i=1;i<n-1;i++){
        this.f.push(base[0],base[i+1],base[i],top[0],top[i],top[i+1]);
      }
    }
    tube(path,radii,sides,pigment,phase=0,folds=0){
      const {add,sub,mul,cross,unit}=UBSculpt;
      this.join(path.map((p,j)=>{
        const axis=unit(sub(path[j+1]||p,path[j-1]||p));
        const across=unit(cross(Math.abs(axis[2])<.7?[0,0,1]:[0,1,0],axis));
        const aft=cross(axis,across);
        return each(sides,i=>{
          const a=turn*i/sides+phase;
          const rib=1+folds*(.66*cos(2*a+j*.25)+.34*sin(3*a-j*.52));
          const q=add(p,mul(add(mul(across,cos(a)),mul(aft,sin(a))),radii[j]*rib));
          return this.point(q,pigment(j,i,a,q));
        });
      }));
    }
    // Sediment beds vary in tilt and drift, with a different stain per layer.
    rock([ox,oy,oz],[rx,ry,h],beds,phase,palette,sides){
      this.join(beds.map(([z,r,shift],j)=>each(sides,i=>{
        const a=turn*i/sides;
        const radius=r*(.89+.11*sin(3*a+phase)+.09*cos(5*a+phase*1.1));
        const tilt=(.036*sin(a+phase)+.019*sin(3*a-phase))*(.45+.55*r);
        const p=[ox+rx*(radius*cos(a)+shift),oy+ry*(radius*sin(a)+.18*shift),oz+h*(z+tilt)];
        return this.point(p,UBSculpt.tint(palette[j],.87+.13*cos(a+.5*phase)+.12*sin(3*a+phase+j*.7)));
      })));
    }
  }

  function seaFan(s,lod){
    const {tint,mix,lerp}=UBSculpt;
    const base=[.27,.096,.083],coral=[.625,.249,.169],tip=[.82,.48,.305];
    function shade(t){
      const tone=mix(coral,tip,t);
      return (j,i,a,p)=>{
        const h=clamp(p[2]);
        return tint(mix(base,tone,.54+.42*h),.89+.10*cos(a+.3)+.19*h);
      };
    }
    const stem=[[0,0,.052],[.017,.013,.26],[.075,.035,.49],[.058,.016,.69],[.158,.008,.91],[.232,-.014,1.015]];
    const radii=[.080,.069,.055,.041,.025,.014];
    const ids=[[0,1,3,5],[0,1,2,4,5],[0,1,2,3,4,5]][lod];
    s.tube(select(stem,ids),select(radii,ids),lod?4:3,shade(.15),.18,.13);
    const forks=[
      [[.02,.04,.30],[-.28,.071,.51],[-.455,.08,.72]],
      [[.063,.03,.45],[.34,-.063,.59],[.476,-.071,.81]],
      [[.077,.018,.61],[-.20,-.041,.71],[-.385,-.082,.946]],
      [[.125,.032,.77],[.232,.105,.87],[.415,.122,.999]],
      [[.022,.03,.40],[-.12,.14,.52],[-.22,.169,.655]]
    ];
    for(let j=0;j<(lod===2?5:4);j++){
      const [a,b,c]=forks[j];
      s.tube(lod?[a,b,c]:[a,c],lod?[.037,.023,.009]:[.039,.010],3,shade(.43+j*.085),.21*j);
      const twigs=lod===2?(j<4?3:2):Number(lod===1&&j>1);
      for(let k=0;k<twigs;k++){
        const p=lerp(b,c,[.16,.65,.41][k]);
        const end=[p[0]+(c[0]-b[0])*(.55-.155*k),p[1]+(k%2?-1:1)*(.082+.014*j),p[2]+.12-.032*k];
        s.tube([p,end],[.018-.0025*k,.0065-.0009*k],3,shade(.69+.08*k));
      }
    }
    s.rock([.008,0,-.015],[.15,.128,.16],[[0,1,0],[.42,.91,.06],[.66,.36,.15]],.9,
      [[.155,.178,.192],[.298,.326,.294],[.384,.367,.308]],lod===2?4:3);
  }

  function kelp(s,lod){
    const {add,mul,unit,mix,tint}=UBSculpt;
    const gold=[.399,.404,.119],green=[.191,.296,.113],stem=[.253,.269,.086];
    s.tube([[0,0,-.022],[.028,-.02,.16],[.056,.026,.29]],[.071,.055,.022],lod?4:3,
      (j,i,a)=>tint(stem,.74+j*.13+.11*sin(a)),.4);
    // Blade reach, height, half-width and curl. A raised midrib catches light.
    const blades=[[-.31,.045,.840,.139,.41],[.328,.115,.750,.145,1.49],
      [.171,-.165,1.015,.15,2.52],[-.226,-.185,.655,.134,3.54],
      [.281,.165,.518,.117,4.76],[-.05,.218,.647,.11,5.63]];
    const n=[3,6,8][lod];
    for(let i=0;i<[3,5,6][lod];i++){
      const [x,y,top,width,curl]=blades[i],shade=mix(green,gold,(i*7%11)/11);
      s.join(each(n+1,k=>{
        const t=k/n,u=t**1.19;
        const p=[.018+x*u+.075*sin(t*5+curl)*t,y*u+.092*sin(t*7.7+curl)*t,.11+(top-.11)*sin(t*1.70)];
        const w=width*(.05+.95*sin(t*PI)**.72)*(1-.24*t);
        const axis=unit([cos(curl+2.6*t),sin(curl+2.6*t),.30*sin(3.2*t+curl)]);
        return [-1,0,1].map(j=>{
          const q=add(p,mul(axis,j*w*(1+.12*sin(17*t+curl+.8*j))));
          if(!j)q[1]+=w*.22;
          return s.point(q,tint(shade,.72+.32*(.02+.98*t**.85)+(j?0:.17)+.08*sin(t*11+curl)));
        });
      }),false);
    }
    s.rock([0,0,-.035],[.138,.126,.136],[[0,1,0],[.71,.81,.02],[.88,.29,.12]],.19,
      [[.149,.124,.088],[.265,.253,.117],[.315,.272,.118]],lod===2?4:3);
  }

  function cactus(s,lod){
    const {mix,tint}=UBSculpt;
    const green=[.244,.385,.243],ochre=[.322,.386,.216];
    const rib=(n,offset=0)=>(j,i,a,p)=>{
      const light=.87+.12*cos(i*turn*Math.floor(n/2)/n+offset)+.12*clamp(p[2]);
      return tint(mix(green,ochre,.24+.17*sin(p[2]*18+i*.9)),light);
    };
    const main=[[0,.01,-.015],[.02,.012,.22],[.021,.017,.56],[.08,.028,.88],[.102,.035,.965],[.112,.04,1.012]];
    const steps=[[0,2,3,5],[0,2,3,4,5],[0,1,2,3,4,5]][lod],n=[5,7,10][lod];
    s.tube(select(main,steps),select([.119,.135,.134,.116,.084,.023],steps),n,rib(n),.10,.10);
    const ids=[[0,2,4],[0,1,3,4],[0,1,2,3,4]][lod],m=[3,4,5][lod];
    function arm(j,path,radii){
      s.tube(select(path,ids),select(radii,ids),m,rib(m,j*.3),.14+.25*j,.13);
    }
    arm(0,[[.01,0,.31],[-.156,-.02,.38],[-.266,-.02,.49],[-.29,-.001,.66],[-.276,.004,.72]],
      [.092,.091,.081,.063,.024]);
    arm(1,[[.012,.03,.53],[.13,.078,.565],[.233,.115,.643],[.296,.128,.788],[.305,.14,.815]],
      [.078,.08,.068,.052,.022]);
  }

  function sandstone(s,lod){
    const sand=[.619,.406,.258],rust=[.485,.262,.160],smoke=[.361,.215,.125],pale=[.725,.534,.369];
    const beds=[[0,1,.045],[.172,1.01,0],[.335,.89,-.065],[.463,.84,-.09],[.60,.86,-.11],
      [.698,.81,-.15],[.81,.77,-.172],[.942,.64,-.14],[1,.51,-.14]];
    const palette=[smoke,rust,sand,smoke,rust,pale,sand,rust,pale];
    const ids=[[0,2,6,8],[0,1,2,4,5,6,8],[0,1,2,3,4,5,6,7,8]][lod];
    s.rock([-.018,0,0],[.542,.350,.61],select(beds,ids),.491,select(palette,ids),[5,7,9][lod]);
    if(lod)s.rock([.37,-.25,-.016],[.145,.118,.15],[[0,1,0],[.59,.92,-.10],[.95,.49,-.22]],1.2,[smoke,rust,sand],4);
    if(lod===2)s.rock([-.53,.205,-.015],[.133,.086,.101],[[0,.94,0],[.68,.77,.1],[.98,.48,.21]],1.3,[rust,sand,pale],4);
  }

  function reefArch(s,lod){
    const {mix,tint}=UBSculpt;
    // Follow the exposed spine and the tidal notch from foot to foot.
    // Profiles give outer X/Z, inner X/Z, half depth and lateral drift.
    const profiles=[
      [-1,0,-.40,0,.37,0],[-.93,.27,-.48,.22,.32,.01],[-.84,.42,-.46,.38,.27,.04],
      [-.90,.61,-.40,.48,.30,.02],[-.68,.91,-.31,.56,.29,-.02],[-.49,.94,-.23,.67,.25,-.04],
      [-.41,1.06,-.10,.70,.24,-.03],[-.11,1.02,.04,.76,.24,.03],[.15,.96,.18,.71,.215,.06],
      [.38,.96,.31,.61,.26,.04],[.65,.78,.42,.57,.29,0],[.73,.62,.51,.38,.235,-.03],
      [.94,.39,.54,.24,.31,.01],[1,0,.46,0,.34,.03]
    ];
    const steps=[[0,3,4,6,8,10,12,13],[0,1,3,4,6,7,8,10,11,12,13],profiles.keys()][lod];
    const chalk=[.86,.747,.505],marl=[.55,.595,.48],cave=[.146,.26,.27];
    const section=[[0,.64,chalk],[0,-.55,chalk],[.18,-.93,marl],[.57,-1,marl],
      [1,-.60,cave],[1,.56,cave],[.40,1,marl]];
    const rails=[[0,1,4,5],[0,1,3,4,5,6],[0,1,2,3,4,5,6]][lod];
    s.join(Array.from(steps,j=>{
      const [ox,oz,ix,iz,depth,drift]=profiles[j];
      return rails.map(k=>{
        const [u,d,pigment]=section[k],t=u>0&&u<1?u+.088*sin(3.71*j+1.91*k):u;
        const x=ox+t*(ix-ox),z=oz+t*(iz-oz),y=drift+depth*(lod?d:Math.sign(d));
        const tone=mix(cave,pigment,Math.min(1,.12+z*1.14));
        return s.point([x,y,z],tint(tone,.93+.12*sin(j*2.35+k*.84)+.045*cos(j*4.6)));
      });
    }));
    // Coral shelves flare from narrow red stalks into a pale scalloped rim.
    const shelves=[[-.55,-.227,.836,.252,.157,.075,.4],[-.71,-.215,.705,.177,.142,.052,1.3],
      [.56,-.222,.592,.218,.153,.064,2.1]];
    for(const [x,y,z,w,d,h,phase] of shelves.slice(0,[0,1,3][lod])){
      const start=s.v.length;
      s.rock([x,y,z],[w,d,h],[[0,.48,0],[1,1,-.06]],phase,[[.65,.105,.044],[1,.38,.13]],6);
      for(let i=start;i<s.v.length;i++){
        const q=s.v[i];
        q[2]+=.38*(q[1]-y)+.065*sin(phase*3)*(q[0]-x);
        if(i>=start+6)s.colors[i]=mix(s.colors[i],[1,.63,.32],.25+.23*sin(i*2.7));
      }
    }
  }

  function levels(recipe){
    const parts=[],cache=[];
    function build(lod){
      const shape=new Shape();
      recipe(shape,lod);
      return shape;
    }
    // Derive the pivot once from the detailed silhouette. Rotate to Y-up
    // and scale all tiers in that frame. Normals use the inverse transpose.
    let near,origin,size;
    function model(lod){
      if(!size){
        near=build(2);
        const lo=each(3,k=>Math.min(...near.v.map(p=>p[k])));
        const hi=each(3,k=>Math.max(...near.v.map(p=>p[k])));
        origin=[(lo[0]+hi[0])*.5,(lo[1]+hi[1])*.5,lo[2]];
        size=UBSculpt.sub(hi,lo);
      }
      const shape=lod===2?near:build(lod),[w,d,h]=size;
      const normals=UBSculpt.normals(shape.v,shape.f);
      shape.v=shape.v.map(([x,y,z])=>[(x-origin[0])/w,(z-origin[2])/h,(origin[1]-y)/d]);
      shape.n=normals.map(([x,y,z])=>UBSculpt.unit([x*w,z*h,-y*d]));
      return shape;
    }
    for(let lod=0;lod<3;lod++)Object.defineProperty(parts,lod,{
      enumerable:true,get(){return cache[lod]??=model(lod)}
    });
    return parts;
  }

  const parts={};
  for(const [key,recipe] of Object.entries({seaFan,kelp,cactus,sandstone,reefArch}))parts[key]=levels(recipe);
  globalThis.UNDERBOUGH_SCULPT_PROPS={parts};
})();
