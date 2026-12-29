// The continuous bed follows the same biome blend as the lights. Contact
// effects can use optional, locally packed field recordings.
const UHabitatAudio=(()=>{
  // Centre of rolling grain, body, grain level, air cutoff.
  const beds=[
    [650,1,1,1],[810,.84,.91,.93],[1060,.91,.83,1.14],[1390,.79,1.21,1.29],
    [1280,.87,1.13,.91],[455,.76,.81,.82],[1135,.94,1.08,1.01],[529,.58,.67,.67],
    [1150,.84,.93,1.15],[1050,.82,1.03,1.21],[830,.76,.71,.76],[550,.73,.96,.78],
    [1190,.92,1.17,1.22],[248,.35,.32,.49],[788,.69,.76,.91],[1050,.92,1.09,1.03],[1540,.73,1.15,1.12]
  ];
  const tidal=[5,9,11,12,13],barren=[3,6,7,10,12,13,14,15,16];
  function mix(state){
    if(!state)return null;
    const {a,b,t}=state,l=beds[a],r=beds[b],id=state.id;
    const get=i=>l[i]+(r[i]-l[i])*t;
    return {id,hz:get(0),body:get(1),grain:get(2),air:get(3),
      birds:(barren.includes(a)?0:1-t)+(barren.includes(b)?0:t),
      water:id===13,arid:[6,14,15,16].includes(id),tide:tidal.includes(id),
      storm:state.storm};
  }
  const event={branch:'branch',crunch:'leaf',slick:'puddle',hollow:'hole',land:'land'};
  const levels={branch:.57,leaf:.42,puddle:.40,hole:.52,land:.56};
  // Every entry is a pair of different cuts. A repeat changes both the
  // leading contact and the material response, without stacking more voices.
  const pairs={
    logs:['log','oak'],timber:['plank','oak'],break:['split','crack'],sticks:['twig','cane'],
    bamboo:['cane','joint'],body:['tap','timber'],ball:['thump','bounce'],
    rock:['stone','slab'],chips:['chips','rattle'],clay:['pottery','shard'],grit:['dirt','grit'],
    gravel:['gravel','skid'],sand:['sand','drift'],crust:['crust','fissure'],ice:['ice','fissure'],
    snow:['powder','snow'],drift:['slide','rush'],brush:['bracken','frond'],leaves:['duff','foliage'],
    sap:['resin','peel'],mud:['mud','peat'],wash:['splash','wake'],spray:['spray','droplets'],
    current:['surge','swell'],foam:['foam','stream'],silt:['depth','reef'],air:['air','breeze']
  };
  function material(speed,clarity,weight,detail,branch,leaf,puddle,hole,land){
    const row={speed,clarity,weight,detail};
    for(const [key,pair] of Object.entries({branch,leaf,puddle,hole,land}))row[key]=pair.split(' ');
    return row;
  }
  // Each pair names the first contact and loose material, in order of
  // barrier, debris, slick, opening and landing. Workshop edits these rows.
  const profiles=[
    material(.86,.76,.69,.65,'logs break','leaves sticks','sap brush','timber break','ball timber'), // Redwood Trails
    material(.91,.70,.53,.73,'timber brush','brush leaves','spray wash','brush rock','body mud'), // Fern Basin
    material(1.02,.92,.50,.62,'timber break','leaves brush','sap leaves','sticks leaves','ball timber'), // Birch Run
    material(.86,.88,.79,.69,'rock chips','chips gravel','spray gravel','rock chips','ball rock'), // Granite Shelf
    material(.93,.85,.58,.76,'break logs','leaves break','sap sticks','logs leaves','ball leaves'), // Maple Vale
    material(.79,.62,.68,.77,'logs mud','brush spray','wash mud','mud wash','body wash'), // Alder Marsh
    material(.84,.72,.72,.73,'rock grit','gravel chips','sand grit','chips sand','body grit'), // Ochre Gorge
    material(.96,.87,.49,.79,'ice crust','snow crust','drift ice','ice snow','body snow'), // Snowline
    material(1.04,.91,.39,.61,'bamboo sticks','brush sticks','spray brush','bamboo brush','ball bamboo'), // Bamboo Hollow
    material(1.01,.81,.42,.71,'break brush','brush grit','spray drift','chips spray','body gravel'), // Heather Coast
    material(.87,.64,.41,.69,'body break','brush sap','sap mud','leaves sap','body brush'), // Silvercanopy
    material(.83,.58,.73,.72,'timber wash','mud brush','mud spray','wash logs','ball mud'), // Estuary Tangle
    material(.79,.78,.85,.73,'rock clay','chips spray','wash chips','rock wash','ball chips'), // Basalt Breakers
    material(.83,.36,.33,.72,'rock silt','clay foam','current drift','foam current','body silt'), // Underwater
    material(.88,.71,.29,.80,'sand grit','brush sand','drift sand','sand gravel','body sand'), // Erg Dunes
    material(.84,.79,.64,.65,'clay rock','clay gravel','grit sand','clay chips','ball clay'), // Painted Badlands
    material(.99,.91,.54,.67,'crust chips','gravel crust','spray crust','chips crust','ball crust') // Salt Playa
  ];

  // Decode only the needed cuts. Volume, pitch and speed change at playback,
  // so several hits on the same surface can share the rendered buffer.
  const rate=24000;
  const pcm=Float32Array.from({length:256},(_,code)=>
    (code&128?-1:1)*Math.expm1((code&127)*Math.log(256)/127)/255);
  function recorded(engine,key){
    const encoded=globalThis.UNDERBOUGH_FOLEY?.[key];
    if(!encoded)return null;
    const cuts=engine.fieldCuts??=new Map();
    if(cuts.has(key))return cuts.get(key);
    const raw=atob(encoded);
    const buf=engine.ctx.createBuffer(1,raw.length,rate),out=buf.getChannelData(0);
    for(let i=0;i<raw.length;i++)out[i]=pcm[raw.charCodeAt(i)];
    if(cuts.size>=14)cuts.delete(cuts.keys().next().value);
    cuts.set(key,buf);
    return buf;
  }
  function finish(data,decay){
    // Leave the attack in place. Longer decay lets the recorded tail and
    // quiet, diffuse reflections hang on without shifting the hit's pitch.
    const extra=Math.max(0,decay-1),n=data.length;
    const tail=Math.min(Math.floor(n*.32),Math.floor(1344*decay));
    let room=0;
    for(let i=0;i<n;i++){
      let v=data[i];
      if(extra&&i>=1063){
        const back=data[i-1063]+(i>=1807 ? .63*data[i-1807] : 0)+(i>=2539 ? .38*data[i-2539] : 0);
        room+=.32*(back-room);
        v+=room*extra*.37;
      }
      const a=Math.abs(v);
      if(a>.72)v=Math.sign(v)*(.72+.26*(a-.72)/(a-.46));
      data[i]=v*Math.min(1,i/18,(n-1-i)/tail);
    }
  }
  function compose(engine,kind,config,variant){
    const bank=globalThis.UNDERBOUGH_FOLEY;
    if(!bank)return null;
    const id=config.voice,s=profiles[id],sea=id===13;
    const [main,secondary]=s[kind],layers=[];
    let frames=0;
    function put(group,delay,gain,speed=1,brightness=1){
      if(gain<=0)return;
      // Pairs can overlap, especially in custom Workshop mixes. Never
      // double the same recording with a few milliseconds of delay.
      const options=pairs[group];
      let cut=options[variant];
      if(!bank[cut]||layers.some(layer=>layer.cut===cut)){
        cut=options[1-variant];
        if(!bank[cut]||layers.some(layer=>layer.cut===cut))return;
      }
      const source=recorded(engine,cut).getChannelData(0);
      const offset=Math.round(delay*rate),step=speed*s.speed;
      const count=Math.floor((source.length-1)/step);
      frames=Math.max(frames,offset+count);
      layers.push({cut,source,offset,count,step,gain,alpha:Math.min(1,brightness*s.clarity)});
    }
    const delay=variant?.022:.012;
    if(kind==='hole'){
      // An edge crumbling and a rush of air. The landing waits for the
      // physical contact event, so it can never play twice in the shaft.
      put(main,0,sea?.43:.31,.93,.8);
      put(secondary,delay+.043,.36*s.detail,.89,.73);
      if(!sea)put('air',.096,.64,.78,.70);
      put('drift',.065,sea?.11:.19,.95,.27);
    }else if(kind==='branch'){
      put('ball',0,s.weight,.92,.72);
      put(main,.002,main==='bamboo'&&variant?.50:.82,.97);
      put(secondary,delay,.80*s.detail,1.02);
    }else if(kind==='leaf'){
      put(main,0,.80);
      put(secondary,.029+delay,.58*s.detail,.94);
    }else if(kind==='puddle'){
      put(main,0,.81,.97);
      put(secondary,.042+delay,.54*s.detail,.96);
    }else{
      put(main,0,.93,.90);
      put(secondary,delay*.53,.43*s.detail,.95,.74);
      put(main==='body'?'ball':'body',.019,s.weight*.46,.82,.56);
    }
    if(!layers.length)return null;
    const n=Math.max(64,Math.ceil(frames*config.decay)),buf=engine.ctx.createBuffer(1,n,rate),out=buf.getChannelData(0);
    for(const {source,offset,count,step,gain,alpha} of layers){
      const samples=Math.min(count,n-offset);
      let low=0;
      for(let j=0;j<samples;j++){
        const pos=j*step,k=pos|0;
        const x=source[k]+(source[k+1]-source[k])*(pos-k);
        low+=alpha*(x-low);
        out[j+offset]+=gain*low;
      }
    }
    finish(out,config.decay);
    return buf;
  }
  // Imported replacements are self-contained PCM, independent of the bank.
  function recording(ctx,config){
    const raw=atob(config.sample),n=raw.length/2,ratio=config.decay;
    const length=Math.floor(n*ratio),out=ctx.createBuffer(1,length,rate);
    const data=out.getChannelData(0);
    for(let i=0;i<Math.min(n,length);i++){
      const b=2*i;
      data[i]=((raw.charCodeAt(b)|raw.charCodeAt(b+1)<<8)<<16>>16)/32768;
    }
    finish(data,ratio);
    return out;
  }
  function voice(engine,kind,config,volume=.72,variant=0,preview=true){
    const memo=engine.habitatClips??=new Map();
    const key=config.sample?'pcm|'+config.decay+'|'+config.sample:
      kind+'|'+config.voice+'|'+config.decay+'|'+variant;
    if(!memo.has(key)){
      const buffer=config.sample?recording(engine.ctx,config):compose(engine,kind,config,variant);
      if(memo.size>=22)memo.delete(memo.keys().next().value);
      memo.set(key,buffer);
    }
    let buffer=memo.get(key);
    // Workshop auditions use an OfflineAudioContext with no live mixer.
    // In a ride, let ForestSound choose a local MP3 or the wet/dry effect.
    if(!buffer&&preview){
      const synth=engine.voiceBuffer?engine:(engine.synth??=Object.assign(new ForestSound(),{ctx:engine.ctx}));
      const cue={branch:'branch',leaf:'crunch',puddle:'swish',hole:'hollow',land:'land'}[kind];
      buffer=synth.voiceBuffer(cue,variant);
    }
    return {buffer,gain:volume*levels[kind]*config.volume,rate:2**(config.pitch/12)};
  }
  function clip(engine,id,name){
    const kind=event[name];
    return voice(engine,kind,U_SCENES[id].objects[kind]).buffer;
  }
  function hit(engine,id,name,volume){
    if(name==='splash'){
      const key=(engine.sprayTake=!engine.sprayTake)?'spray':'droplets';
      const buffer=recorded(engine,key)??recorded(engine,key==='spray'?'droplets':'spray');
      if(!buffer)return false;
      engine.play(name,volume*.34,0,buffer);
      return true;
    }
    const kind=event[name];
    if(!kind||!Number.isInteger(id)||!profiles[id]||typeof U_SCENES==='undefined')return false;
    const config=U_SCENES[id].objects[kind];
    if(config.volume>0){
      if(!config.sample&&!globalThis.UNDERBOUGH_FOLEY)return false;
      const takes=engine.surfaceTakes??=Object.create(null),key=kind+config.voice;
      const variant=config.sample?0:takes[key]||0;
      takes[key]=1-variant;
      const take=voice(engine,kind,config,volume,variant,false);
      if(!take.buffer)return false;
      const speed=config.sample?1:.962+.056*volume;
      engine.play(name,take.gain,0,take.buffer,take.rate*speed*(.989+.022*Math.random()));
    }
    return true;
  }
  return {mix,hit,clip,voice,recorded};
})();
