// The render-only ecosystem recipes are seeded in course coordinates. They do
// not feed the physics sampler, progress, contact position, or race seeds.
// Heather uses the turf atlas on both sides of the trail.
const V26_SUBSTRATE=[-1,0,3,3,3,0,2,1,0,0,0,0,3,3,2,2,1];
const V26_RILL=[1,.72,.44,.28,.53,1.56,0,.19,.39,.61,.89,1.94,.83,.0,.02,.025,.02];
const V26_PATH=[0,.83,.66,.79,.78,.85,.98,.92,.72,.77,.71,.24,.63,.54,.99,.975,.99];
function v26Recipe(z,kind){
  const f=biomeField(activeRoute,z);
  if(!f)return [0,0,0,0];
  const a=f[0],b=f[1],t=f[2];
  return [a,b,t,bm(kind[a],kind[b],t)];
}
function v26Field(z,x,seed,scale){
  return .54*uValeNoise(x*.324*scale,z*.19*scale,seed^0x259cba3)+
    .29*uValeNoise(x*.99*scale,z*.77*scale,seed^0x354A7F)+
    .17*uValeNoise(x*2.39*scale,z*1.39*scale,seed^0x1139ae);
}
function v26EarthAmount(z){
  const f=biomeField(activeRoute,z);
  return f?bm(Number(f[0]>0),Number(f[1]>0),f[2]):0;
}
function v26RaggedRim(z,side){
  const salt=side<0?-29:37;
  const n=uValeNoise(salt,z*.167,activeRoute.seed^17741279),m=uValeNoise(salt*.87,z*.49,activeRoute.seed^176349);
  return smooth(.15,.83,.77*n+.23*m);
}
function v26FaceType(z,road=false){
  const f=biomeField(activeRoute,z);if(!f)return 0;
  const id=f[2]>.5?f[1]:f[0];
  if(uDesertId(id))return 31+.16*(id-BIOME_DUNES);
  const tile=V26_SUBSTRATE[id];
  return tile<0?0:tile+(road?17:13);
}
function v26Cover(z,x,tile,road=false){
  const f=biomeField(activeRoute,z);if(!f)return 0;
  const w=(V26_SUBSTRATE[f[0]]===tile?1-f[2]:0)+(V26_SUBSTRATE[f[1]]===tile?f[2]:0);
  // Blend two surface families through the substrate they grew on. This keeps
  // a tiled mat identifier from creating a straight line at the ecology seam.
  const agree=smooth(.47,.87,w),sid=f[2]>.5?f[1]:f[0];
  const a=v26Field(z,x,activeRoute.seed,road?1.32:.47);
  if(uDesertId(sid)){
    const verge=smooth(1.0,4.85,Math.abs(x-.47*Math.sin(z*.223)));
    const crust=smooth(.14,.66,a+.24*verge);
    if(sid===BIOME_SALT)return agree*(road?.82+.17*crust:.88+.12*crust);
    if(sid===BIOME_DUNES)return agree*(road?.86+.128*crust:.77+.23*crust);
    return agree*(road?.84+.137*crust:.68+.31*crust);
  }
  if(road){
    const edge=smooth(.86,4.87,Math.abs(x-.54*Math.sin(z*.29)-.34*Math.sin(z*.13)));
    const tracks=.072*Math.cos(x*3.1+z*.37);
    let coat;
    if(tile===1)coat=.085+.81*smooth(.27,.75,a*.94+.46*edge+tracks);
    else if(tile===0)coat=.12+.83*smooth(.25,.85,a*.83+edge*.51+tracks);
    else if(tile===2)coat=.87+.13*smooth(.2,.8,a);
    else coat=.24+.72*smooth(.17,.69,a*.77+edge*.33+tracks);
    // Keep an unbroken local mineral or humus substrate beneath the
    // variable verge. Exposed redwood belongs on the original trail only.
    const sealed=[3,6,7,9,12,13].includes(sid)?.88:.72;
    return agree*bm(sealed,1,coat*V26_PATH[sid]);
  }
  if(tile===1){
    const shade=smooth(.15,.80,a+.17*Math.sin(z*.17+.31*x));
    return agree*(.31+.69*shade);
  }
  if(tile===0)return agree*(.38+.62*smooth(.38,.76,a))*(sid===9?.80+.20*smooth(.26,.65,a):1);
  if(tile===2)return agree*(.81+.19*a);
  return agree*(.61+.39*smooth(.16,.78,a));
}
function v26Stamp(p,z,x,material,road,margin=1){
  const q=p.slice();
  // Local wear lives in the existing U coordinate. The texture and normal
  // detail use world metres on both faces. Keep distant hillside UV tags.
  if(road||material>=31&&p[4]>-1000)q[3]=margin;
  const worn=road&&margin<1;
  if(material>=31){
    const id=BIOME_DUNES+Math.round((material-31)/.16),f=biomeField(activeRoute,z);
    const region=f?bm(Number(f[0]===id),Number(f[1]===id),f[2]):1;
    q[8]=.30*(.23+.72*smooth(.28,.92,region))*(.82+.18*v26Field(z,x,activeRoute.seed,worn?.37:.55));
  }else q[8]=v26Cover(z,x,(material-13)%4,worn);
  return q;
}
function v26BankRoll(z,x){
  const a=Math.abs(x);
  if(a<=5.45||a>=51)return 0;
  const f=biomeField(activeRoute,z);if(!f||(!f[0]&&!f[1]))return 0;
  const seed=activeRoute.seed,ward=v26Field(z,x,seed,.37);
  const lift=id=>{
    if(!id)return 0;
    if(uDesertId(id))return uDesertNearHeight(z,x,seed,id);
    if(id===1)return (ward-.36)*3.9*smooth(7,15,a)+.90*smooth(.38,.77,v26Field(z+17,x,seed,.7));
    if(id===7)return 1.65*smooth(.24,.79,ward)*smooth(5.3,12,a)+Math.sin(z*.17+x*.36)*.19;
    if(id===6){
      const cut=smooth(.29,.75,uValeNoise(z*.031,x*.095,seed^7991));
      return smooth(6.7,22,a)*((ward-.41)*7.5+cut*1.89)-Math.max(0,.55-cut)*.52;
    }
    // A continuous field in route metres keeps adjacent stream cells and
    // both render distances on the same bank. Never alter the riding surface.
    const side=Math.sign(x),rise=smooth(7,26,a),shelf=smooth(10,31,a);
    const river=uValeNoise(z*.034+side*.79,x*.064,seed^0x83a59c);
    const ridge=1-Math.abs(2*river-1);
    if(id===2)return (ward-.46)*2.41*rise+.56*Math.sin(z*.06+x*.13)*shelf;
    if(id===3)return (ward-.53)*3.76*rise+
      (1.45*smooth(.28,.59,river)+1.62*smooth(.66,.78,river))*shelf;
    if(id===4)return (Math.sin(x*.31+1.6*river+z*.051)*.83+2.17*(ward-.52))*rise;
    if(id===5)return ((.33+ridge*.63)*smooth(.49,.83,ward)-.46)*rise;
    if(id===8)return (.96*smooth(.32,.54,ward)+.59*smooth(.58,.68,ward)+river-1)*rise;
    if(id===9)return side<0?((ward-.32)*3.1+1.39*smooth(.42,.63,river))*rise:
      -shelf*(1.71+2.47*smooth(.40,.80,river));
    if(id===10)return (Math.pow(ridge,2.2)*3.43+(ward-.46)*2.32-1.11)*rise;
    if(id===11)return (smooth(.43,.69,ward)*.76-.69)*rise+.31*river;
    if(id===12)return ((ward-.40)*3.36+1.59*smooth(.49,.57,ridge)+
      1.81*smooth(.72,.79,ridge))*shelf;
    if(id===13){
      const cut=smooth(.41,.78,river),spur=smooth(.39,.75,ward);
      return ((spur-.34)*2.13-cut*2.7+.51*ridge)*rise+.28*Math.sin(x*.69+z*.21)*shelf;
    }
    return 0;
  };
  const h=f[0]===f[1]||!f[2]?lift(f[0]):f[2]===1?lift(f[1]):bm(lift(f[0]),lift(f[1]),f[2]);
  return h*smooth(5.45,7.65,a)*(1-smooth(39,51,a));
}
function v26Rill(z){
  const [a,b,t,mean]=v26Recipe(z,V26_RILL);if(!a&&!b)return 1;
  const r=v26Field(z,11,activeRoute.seed,.45),flow=mean*(.31+1.01*r);
  // Narrow headwater reaches are alternating rockstep pools and gravel
  // bars; the desert floor is a wash and never presents the old straight ditch.
  const intermittent=mean<.67?smooth(.23,.72,r)*.82+.13:.68+.45*r;
  return flow*intermittent;
}
function v26DistantLand(z,x,seed,id){
  const d=Math.abs(x),side=Math.sign(x),f=1-Math.abs(2*uValeNoise(d*.019+side*.37,z*.017,seed^7345)-1);
  const big=uValeNoise(d*.007,z*.008,seed^4489),wash=v26Field(z,x,seed,.16);
  if(id===6){
    const swale=uValeNoise(d*.011+side*.37,z*.009,seed^7345);
    return smooth(56,178,d)*(Math.pow(big,.68)*13-8.3*smooth(.23,.72,swale)+wash*3.1);
  }
  if(id===7)return smooth(67,254,d)*(9*big+(1-f*f)*21)*(.51+.57*wash);
  if(id===1)return smooth(56,142,d)*(14.8*big-13*f*f)*(1-smooth(245,410,d));
  if(id===3)return smooth(58,180,d)*(13.8*big-6.1*smooth(.13,.82,wash)+11.6*(f*f*f-.24));
  if(id===BIOME_UNDERWATER){
    const trench=smooth(.20,.77,uValeNoise(d*.013+side*.37,z*.022,seed^7991));
    return smooth(55,123,d)*(big*13.9-22.1*trench)+smooth(85,242,d)*(wash*24.4+f*10.9);
  }
  if(id===BIOME_ESTUARY){
    // Wide tidal flats in the foreground, followed by forested barrier banks
    // and old coastal uplands. Offset the inland ridges from the channels so
    // the horizon reads as layers of land, not an abrupt wall.
    const delta=1-Math.abs(2*uValeNoise(d*.019,z*.010,seed^0x3413e7)-1);
    const barrier=smooth(62,107,d)*(1-smooth(112,164,d)),
      inland=smooth(135,242,d)*(1+.53*smooth(240,390,d));
    return -smooth(56,95,d)*(11.2-5.0*big)+barrier*(1.4+8.9*delta*delta)+inland*(4.4+19.2*big+9.1*wash);
  }
  if(id===BIOME_BASALT){
    const stack=uValeNoise(d*.010,z*.023,seed^0x7baf1f),brink=smooth(.20,.80,stack);
    return smooth(57,136,d)*(side<0?5.8+23*Math.pow(big,1.3)+9.7*f:-13.5+13.8*brink)+
      smooth(96,198,d)*smooth(.28,.75,stack)*(2.6+12.9*big);
  }
  if(id===9){
    // Wind-scoured downs and open headlands on the exposed flank. Don't
    // fake a level ocean inside an indefinitely descending canyon.
    const head=uValeNoise(d*.0042+side,z*.0044,seed^20981);
    const exposed=smooth(.12,.77,uValeNoise(z*.0031,side*27,seed^63871));
    return -smooth(58,173,d)*(16+29*exposed)*(.84-.40*head)+smooth(85,170,d)*big*3.;
  }
  const middle=smooth(57,162,d),outer=smooth(129,342,d);
  if(id===2)return middle*(4.1*wash-7.4*f*f)-outer*8.6;
  if(id===4)return middle*(8.61*wash+6.52*big-5.3*f)+outer*(9.76*Math.sin(x*.032+z*.019)-3.4);
  if(id===5)return -middle*(13.9+5.9*f)+outer*(8.3*big-3.4);
  if(id===8)return middle*(14.7*Math.pow(f,3.8)*wash-4.9)+outer*(big*23.4-8.6);
  if(id===10)return middle*((smooth(.37,.69,wash)-.48)*19.9+f*f*13.8-4.13)+outer*big*15.4;
  return middle*(5.6*big-6.1*f*f);
}
// The palette is shared by all vertices and all valley sections.
const V26_VALLEY_PALETTE={
  1:[[.137,.192,.094],[.226,.267,.139],[.34,.34,.26]],
  2:[[.252,.304,.151],[.338,.341,.211],[.38,.396,.32]],
  3:[[.276,.311,.25],[.379,.388,.369],[.49,.493,.472]],
  4:[[.326,.252,.117],[.444,.362,.172],[.49,.414,.272]],
  5:[[.14,.229,.149],[.239,.29,.166],[.318,.35,.28]],
  6:[[.308,.178,.117],[.571,.343,.215],[.582,.334,.222]],
  7:[[.318,.376,.39],[.62,.677,.708],[.455,.506,.521]],
  8:[[.164,.266,.144],[.277,.342,.169],[.348,.375,.254]],
  9:[[.236,.303,.155],[.369,.410,.204],[.446,.453,.397]],
  10:[[.134,.148,.213],[.295,.249,.377],[.417,.384,.521]],
  11:[[.139,.231,.166],[.355,.347,.257],[.447,.472,.326]],
  12:[[.235,.256,.242],[.371,.398,.385],[.428,.463,.458]],
  13:[[.108,.239,.242],[.172,.343,.337],[.270,.407,.404]]
};
function v26ValleyColor(z,x,seed,id,normal,wood){
  if(!id)return null;
  const n=uValeNoise(x*.069,z*.091,seed^35167),detail=v26Field(z,x,seed,.12);
  const exposed=smooth(.04,.55,1-normal)*(1-wood*.63);
  const recipe=V26_VALLEY_PALETTE[id];
  if(uDesertId(id)){
    const shore=Math.abs(x), bands=uValeNoise(z*.029,x*.031,seed^33479);
    if(id===BIOME_DUNES){
      const lee=uDesertDune(z,x,seed,49.5);
      return uDesertMix([.625,.394,.202],[.822,.587,.341],smooth(.18,.84,lee*.58+.50*detail))
        .map((v,k)=>v*(1-.18*exposed)*(.93+.12*n)*(1-.035*k));
    }
    if(id===BIOME_BADLANDS){
      const streak=smooth(.20,.76,.53*bands+.42*detail+.14*exposed);
      return uDesertMix([.510,.290,.247],[.767,.519,.350],streak)
        .map((v,k)=>bm(v,[.583,.444,.415][k],smooth(127,428,shore)*.53));
    }
    const distant=smooth(180,396,shore),crust=uDesertMix([.675,.630,.535],[.862,.823,.732],smooth(.09,.87,detail+.17*n));
    return uDesertMix(crust,uDesertMix([.493,.442,.492],[.635,.573,.578],bands),distant*(.62+.31*exposed));
  }
  if(!recipe)return null;
  let cover=smooth(.12,.75,detail+.17*n);
  if(id===9)cover=smooth(.21,.72,detail*.75+.29*n+.23*normal);
  if(id===7)cover=smooth(.20,.78,detail*.93+.27*normal-.45*exposed);
  if(id===6)cover=smooth(.04,.95,(.28+.28*Math.sin((altitude(z)+terrainFloor(z,x))*.78+.32*Math.sin(x*.087)))+.67*detail);
  return recipe[0].map((c,k)=>(bm(bm(c,recipe[1][k],cover),recipe[2][k],exposed*.75))*(.88+.20*n));
}
