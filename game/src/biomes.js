// The endless route seed and the progression save are intentionally independent
// of Time Trial and its record key or route edition.
// A region spans an unlock plus the complete preload window, so a newly unlocked
// destination does not cause a short visit to a previous biome while it builds.
const BIOME_GOAL=1000,BIOME_SPAN=1344,BIOME_PREFETCH=224,BIOME_SEAM=36;
const BIOME_KEY='underbough.biomes.v1', BIOME_EXPANSION_KEY='underbough.biomes.v2', BIOME_BASE_COUNT=11;
const BIOME_ESTUARY=11, BIOME_BASALT=12, BIOME_UNDERWATER=13;
const BIOME_V37_COUNT=13, BIOME_COASTAL_KEY='underbough.biomes.v3';
// left/right landform: relief, terrace/mesa/snow shaping, runout. Audio: wood Hz,
// wind gain, bird density and timbre. No new audio files or per-biome timers.
const BIOMES=[
  {name:'Redwood Trails',caption:'Giant sequoias, drifting pollen and fireflies',land:[0,0,0],soil:[.156,.221,.130],stone:[.29,.34,.30],sky:[.698,.797,.862],sound:[1,1,1,1]},
  {name:'Fern Basin',caption:'Terraced springs and fern-lined grottos',land:[1.05,.46,-.20],soil:[.166,.275,.123],stone:[.33,.40,.22],sky:[.69,.815,.75],sound:[.84,.77,1.15,.88]},
  {name:'Birch Run',caption:'Silver birches shedding paper bark and catkins',land:[.70,.47,.03],soil:[.30,.334,.18],stone:[.48,.46,.32],sky:[.85,.85,.67],sound:[1.22,.91,1.27,1.12]},
  {name:'Granite Shelf',caption:'Quartz seams and wind-balanced granite towers',land:[2.50,.86,.37],soil:[.254,.306,.31],stone:[.49,.52,.56],sky:[.69,.77,.89],sound:[1.36,1.24,.48,.96]},
  {name:'Maple Vale',caption:'Copper crowns and deep drifts of maple leaves',land:[1.12,.52,-.13],soil:[.37,.234,.113],stone:[.47,.40,.25],sky:[.89,.79,.64],sound:[1.14,.91,.94,1.12]},
  {name:'Alder Marsh',caption:'Water lilies beneath trailing willow branches',land:[.51,.24,-.58],soil:[.149,.258,.220],stone:[.29,.40,.39],sky:[.65,.79,.80],sound:[.75,.72,1.48,.85]},
  {name:'Ochre Gorge',caption:'Sandstone windows and gusts of ochre dust',land:[3.05,.91,.58],soil:[.476,.296,.170],stone:[.61,.39,.255],sky:[.875,.725,.58],sound:[1.48,1.32,.37,.90]},
  {name:'Snowline',caption:'Blue crevasses, snow flurries and polar lights',land:[1.75,.65,.38],soil:[.69,.762,.791],stone:[.56,.63,.74],sky:[.78,.864,.924],sound:[.71,1.18,.54,1.17]},
  {name:'Bamboo Hollow',caption:'Jointed green canes and ribbons of shade',land:[.85,.43,-.10],soil:[.239,.33,.15],stone:[.43,.44,.28],sky:[.78,.86,.68],sound:[1.24,.85,1.08,1.29]},
  {name:'Heather Coast',caption:'Pale sea stacks, flowering thrift and spray',land:[2.17,.77,.12],soil:[.30,.279,.33],stone:[.49,.51,.60],sky:[.705,.82,.93],sound:[.93,1.48,.66,1.01]},
  {name:'Silvercanopy',caption:'Violet fungi shedding luminous spores',land:[1.36,.62,-.08],soil:[.217,.226,.312],stone:[.42,.39,.53],sky:[.665,.725,.892],sound:[.78,.69,.36,.78]},
  {name:'Estuary Tangle',caption:'Stilt roots and herons over tidal channels',land:[.18,.06,-1.54],soil:[.225,.264,.17],stone:[.29,.34,.29],sky:[.748,.85,.85],sound:[.90,.75,1.14,.91]},
  {name:'Basalt Breakers',caption:'Hexagonal pillars cut by sea-green surf',land:[2.81,.72,.24],soil:[.247,.273,.258],stone:[.37,.404,.40],sky:[.71,.844,.92],sound:[1.32,1.39,.33,.92]},
  {name:'Underwater',caption:'Manta rays, coral gardens and deep blue holes',land:[.64,.43,-.65],soil:[.236,.361,.379],stone:[.286,.43,.439],sky:[.55,.76,.83],sound:[.68,.64,0,.91]},
  {name:'Erg Dunes',caption:'Crescent dunes and sand streaming off the crests',land:[.18,.14,-.27],soil:[.723,.513,.286],stone:[.72,.544,.330],sky:[.875,.825,.779],sound:[.84,1.58,.075,.94]},
  {name:'Painted Badlands',caption:'Striped clay towers and flowering yucca',land:[1.58,.37,.11],soil:[.671,.369,.239],stone:[.69,.448,.322],sky:[.882,.772,.746],sound:[1.31,1.31,.10,1.07]},
  {name:'Salt Playa',caption:'Halite fans rising from mirrored brine',land:[.07,.05,-1.03],soil:[.828,.784,.687],stone:[.702,.640,.542],sky:[.825,.834,.932],sound:[1.17,1.28,.046,.83]}
];
const BIOME_DUNES=14, BIOME_BADLANDS=15, BIOME_SALT=16;
function uDesertId(id){return id>=BIOME_DUNES&&id<=BIOME_SALT;}
const bm=(a,b,t)=>a+(b-a)*t;
// Reusable ABI storage. Only snapshots cross into localStorage, and a merge
// never feeds a newer tab's choices back into the active scene.
const UBooks=(()=>{
  const live=UBlood.block(38),prior=UBlood.block(38),ids=UBlood.block(17);
  function pack(b,slot=live){
    const a=slot.view();
    a[0]=Number.isInteger(b?.count)?b.count:1;
    a[1]=Number.isInteger(b?.hold)?b.hold:-1;
    a[2]=+(b?.auto!==false);a[3]=b?.unsaved||0;
    for(let i=0;i<17;i++){
      a[4+i]=Number(b?.meter?.[i])||0;
      a[21+i]=+(b?.enabled?.[i]!==false);
    }
    return slot;
  }
  function unpack(slot){
    const a=slot.view();
    return {count:a[0],hold:a[1],auto:!!a[2],meter:Array.from(a.subarray(4,21)),
      enabled:Array.from(a.subarray(21,38),Boolean)};
  }
  function rotation(seed,b,primary){
    const u=ids;
    let n;
    if(b){
      const v=pack(b);
      n=UBlood.check(UBlood.e.ub_order(v.p,v.n,u.p,u.n,seed,primary??-1));
    }else n=UBlood.check(UBlood.e.ub_shared_order(u.p,u.n,seed));
    return Array.from(u.view().subarray(0,n));
  }
  return {pack,unpack,rotation,prior};
})();
function biomeRead(storage){
  let r;
  // Expansion saves live separately, so a still-open v36 tab cannot truncate
  // the new unlocks. Until the first new biome, old save bytes remain compatible.
  try{r=JSON.parse(storage?.getItem(BIOME_COASTAL_KEY)||'null');}catch{}
  if(!Number.isInteger(r?.count)||r.count<=BIOME_V37_COUNT){
    try{r=JSON.parse(storage?.getItem(BIOME_EXPANSION_KEY)||'null');}catch{r=null;}
  }
  if(!Number.isInteger(r?.count)||r.count<=BIOME_BASE_COUNT){
    try{r=JSON.parse(storage?.getItem(BIOME_KEY)||'null');}catch{r=null;}
  }
  const u=UBooks.pack(r);
  UBlood.check(UBlood.e.ub_book(u.p,u.n));
  return UBooks.unpack(u);
}
class BiomeBook {
  constructor(storage){
    this.storage=storage;Object.assign(this,biomeRead(storage));this.unsaved=0;this.retryAt=0;
  }
  save(change=null){
    if(change===null&&this.unsaved<=0)return;
    try{
      // A resumed tab may be several unlocks behind. Merge only the distance
      // high-water marks and the setting actually touched, never the active route.
      const v=UBooks.pack(biomeRead(this.storage),UBooks.prior),u=UBooks.pack(this);
      const size=UBlood.check(UBlood.e.ub_merge(u.p,u.n,v.p,v.n,change==='mode'?-2:change??-1));
      const {count,meter,enabled,auto,hold}=UBooks.unpack(u);
      this.storage?.setItem(size===BIOME_BASE_COUNT?BIOME_KEY:size===BIOME_V37_COUNT?BIOME_EXPANSION_KEY:BIOME_COASTAL_KEY,
        JSON.stringify({count,meter:meter.slice(0,size),enabled:enabled.slice(0,size),auto,hold}));
      this.unsaved=0;this.retryAt=0;
    }catch{
      // Quota errors can persist. Keep all pending credit and wait another
      // checkpoint before retrying automatically. Explicit saves bypass this.
      this.retryAt=this.unsaved+15;
    }
  }
  select(action,id){
    const u=UBooks.pack(this);
    if(!UBlood.check(UBlood.e.ub_choose(u.p,u.n,action,Number.isInteger(id)?id:-1)))return false;
    const a=u.view();
    this.hold=a[1];this.auto=!!a[2];
    if(action===1)this.enabled[id]=!!a[21+id];
    this.save(action===1?id:'mode');return true;
  }
  toggle(id){return this.select(1,id)}
  automatic(on,here=this.hold){this.select(on?3:4,here)}
  choose(id){return this.select(2,id)}
  forward(id,meters){
    const complete=this.count===BIOMES.length&&this.meter[this.count-1]>=BIOME_GOAL;
    if(complete&&!this.unsaved)return null;
    const u=UBooks.pack(this);
    const status=UBlood.check(UBlood.e.ub_credit(u.p,u.n,Number.isInteger(id)?id:-1,Number.isFinite(meters)?meters:0));
    if(!status)return null;
    const a=u.view();
    this.meter[id]=a[4+id];this.unsaved=a[3];this.count=a[0];
    if(status===3)this.enabled[this.count-1]=true;
    const finish=!complete&&id===BIOMES.length-1&&this.meter[id]>=BIOME_GOAL;
    if(status===3||finish||(status===2&&this.unsaved>=this.retryAt))this.save();
    return status===3?this.count-1:null;
  }
  order(seed,primary){return UBooks.rotation(seed,this,primary)}
}
// One bank shared by the active trail, the warm route below it and Freecam.
// Repack only on a plan switch or edit. No level owns a native allocation.
const UEpochs=(()=>{
  let data=UBlood.block(19*8),owner,epochs,first,revision,size;
  const result=UBlood.block(3);
  function load(p){
    const rows=p.epochs,n=rows.length*19;
    if(owner!==p||epochs!==rows||first!==rows[0]||revision!==p.rev||size!==n){
      if(n>data.n){const bigger=UBlood.block(n);data.dispose();data=bigger}
      const a=data.view();
      for(let i=0;i<rows.length;i++){
        const row=rows[i],k=i*19;
        if(!row.order.length||row.order.length>17)throw Error('Invalid biome rotation');
        a[k]=row.start;a[k+1]=row.order.length;a.set(row.order,k+2);
      }
      owner=p;epochs=rows;first=rows[0];revision=p.rev;size=n;
    }
    return data.p;
  }
  return {load,result};
})();
class BiomePlan {
  constructor(book,seed){this.book=book;this.seed=seed;this.epochs=[{start:0,order:book.order(seed)}];this.rev=0;this.samples=new Map();}
  epoch(z){return UBlood.check(UBlood.e.ub_epoch(UEpochs.load(this),this.epochs.length*19,z))}
  id(z){return UBlood.check(UBlood.e.ub_biome(UEpochs.load(this),this.epochs.length*19,z,BIOME_SPAN))}
  blend(z) {
    const known=this.samples.get(z);if(known)return known;
    const value=this.rawBlend(z);
    if(this.samples.size>=256)this.samples.delete(this.samples.keys().next().value);
    this.samples.set(z,value);return value;
  }
  rawBlend(z){
    const u=UEpochs.result;
    UBlood.check(UBlood.e.ub_biome_field(UEpochs.load(this),this.epochs.length*19,u.p,u.n,z,BIOME_SPAN,BIOME_SEAM));
    const a=u.view();return [a[0],a[1],a[2]];
  }
  schedule(at,primary){
    const mark=UBlood.e.ub_mark(at,BIOME_PREFETCH);
    const order=this.book.order(this.seed,primary),current=this.epochs[this.epoch(mark-.001)].order;
    // 48 m alignment keeps valley cells whole. The renderer can already
    // have detailed rows beyond the mark and replaces them together.
    this.epochs=this.epochs.filter(e=>e.start<mark);
    if(order.length!==1||current.length!==1||order[0]!==current[0])this.epochs.push({start:mark,order});
    this.changedAt=mark;this.samples.clear();this.rev++;return mark;
  }
  credit(start,end){
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return null;
    let found=null;
    for(let z=start;z<end-1e-10;){
      const u=UEpochs.result;
      const id=UBlood.check(UBlood.e.ub_stretch(UEpochs.load(this),this.epochs.length*19,u.p,u.n,z,end,BIOME_SPAN));
      const stop=u.view()[0],got=this.book.forward(id,stop-z);
      if(got!==null){found=got;if(this.book.auto)this.schedule(stop,got);}
      z=stop;
    }
    return found;
  }
  trim(z){
    const first=this.epochs[0];
    while(this.epochs.length>2&&this.epochs[1].start<z-174)this.epochs.shift();
    // Blood and the tread cache follow the retained plan, even when a
    // camera or sample looks back past its new first transition.
    if(first!==this.epochs[0])this.samples.clear();
  }
}
function biomeId(route,z){return route.biome?route.biome.id(route.biomeOffset+z):0;}
function biomeField(route,z){return route.biome?route.biome.blend(route.biomeOffset+z):null;}
function biomeWarp(route,z,key){
  const field=biomeField(route,z);if(!field||(!field[0]&&!field[1]))return 0;
  const a=BIOMES[field[0]].land,b=BIOMES[field[1]].land;
  const k=key===0?0:1,amp=bm(a[k],b[k],field[2]);
  const theta=(route.seed%3199)*.0203;
  return UBlood.e.ub_warp(z,theta,amp,key);
}
function biomeMass(route,z,x){
  const f=biomeField(route,z);if(!f||(!f[0]&&!f[1]))return 0;
  const a=BIOMES[f[0]].land,b=BIOMES[f[1]].land;
  return UBlood.e.ub_ridge(z,x,(route.seed%997)*.0123,bm(a[0],b[0],f[2]),bm(a[1],b[1],f[2]),bm(a[2],b[2],f[2]));
}
function biomeTint(rgb,field,kind='soil',amount=.70){
  if(!field||(!field[0]&&!field[1]))return rgb;
  const [a,b,t]=field,power=amount*bm(Number(a>0),Number(b>0),t);
  const x=BIOMES[a][kind],y=BIOMES[b][kind];
  return rgb.map((v,k)=>bm(v,bm(x[k],y[k],t),power));
}

function biomeWater(route,z){
  const f=biomeField(route,z);if(!f||(!f[0]&&!f[1]))return 0;
  const water=[0,.58,.12,-.84,.25,3.8,-1.27,-.63,.37,1.77,.16,4.90,1.67,2.50,-.88,-1.35,-1.25];
  return bm(water[f[0]],water[f[1]],f[2]);
}
function biomeAtmosphere(p,route,z){
  const f=biomeField(route,z);if(!f||(!f[0]&&!f[1]))return p;
  const [a,b,t]=f,h=BIOMES[a],j=BIOMES[b],rain=p.rain,day=1-.78*p.night;
  const chroma=.298*day*(1-rain*.37);
  const canopy=[0,.09,-.04,-.05,-.03,.12,-.11,.07,.07,-.13,.10,.045,-.065,-.11,-.21,-.135,-.19];
  p.clouds=clamp(p.clouds+bm(canopy[a],canopy[b],t)*(1-rain*.85),0,1);
  p.opening=clamp(p.opening-bm(canopy[a],canopy[b],t)*.62*(1-rain*.85),0,1);
  for(const field of ['horizon','zenith','mist','cloudRim']){
    p[field]=p[field].map((v,k)=>clamp(v*(1+chroma*(bm(h.sky[k],j.sky[k],t)/BIOMES[0].sky[k]-1)),0,1.24));
  }
  // These are ecology-specific light responses, not fog. The rain clock,
  // day/night phase and fixed Time Trial exposure remain the original ones.
  const art=[
    [0,1.00,1.00,1.00],[.13,.97,1.03,.86],[-.045,1.04,1.04,1.03],[.055,.99,1.02,1.03],
    [.025,1.075,1.015,.93],[.125,.96,1.00,.97],[-.07,1.10,1.033,.91],
    [.26,.98,1.04,1.11],[.09,.98,1.035,.85],[-.045,1.02,1.03,1.05],[.16,.94,1.01,1.14],[.10,.99,1.04,1.01],[-.045,1.05,1.03,1.08],[0,1.23,1.19,1.23],[-.15,1.019,.977,.914],[-.135,1.024,.991,.98],[-.17,.958,.99,1.038]
  ];
  const palette=k=>bm(art[a][k],art[b][k],t);
  const d=day*(1-rain*.72);
  p.clouds=clamp(p.clouds+d*palette(0),0,1);
  p.opening=clamp(p.opening-palette(0)*d*.91,0,1);
  for(const key of ['ambient','key','cloudBase','cloudRim']){
    if(p[key])p[key]=p[key].map((v,i)=>v*(1+(palette(i+1)-1)*d*(key==='ambient'?.68:1)));
  }
  const ocean=bm(Number(a===BIOME_UNDERWATER),Number(b===BIOME_UNDERWATER),t);
  if(ocean>0){
    // Mix in a local underwater light field, never changing the underlying
    // weather event, shaft collision, clock, visibility range or course seed.
    const z0=(route.biomeOffset||0)+z,theta=(route.seed%1709)*.117;
    const depth=10.4+3.1*Math.sin(z0*.023+theta)+2.0*Math.sin(z0*.0064-theta);
    p.marine=[ocean,depth,.43+.57*p.light];
    if(ocean>.60)p.airLabel='Submerged';
  }
  const dry=id=>id>=14&&id<=16?1:0;
  p.aridity=bm(dry(a),dry(b),t);
  p.biomeSound=h.sound.map((v,k)=>bm(v,j.sound[k],t));
  return p;
}
