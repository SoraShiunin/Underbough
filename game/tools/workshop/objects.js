'use strict';
// Visual and sound fields share the scene history. Play uses the same
// waveform and bus gain as a strong hit at a fixed speed, without jitter.
const Objects=(()=>{
  let take=0,kind='branch',clip=null,frame,ending,previewKey='';
  const names=['Redwood','Fern stalks','Birch bark','Quartz','Maple','Marsh wood','Shale','Ice',
    'Bamboo','Thorns','Mooncaps','Tidal roots','Basalt','Coral','Sand','Clay','Salt'];
  const controls=[['pitch','Pitch',' st',.5],['volume','Volume','×',.01],['decay','Decay','×',.01]];
  const value=()=>current().objects[kind];
  const sound=()=>compare?project.scenes[i].objects[kind]:value();
  function draw(data,progress=0){
    const c=by('wave'),g=c.getContext('2d'),scale=c.width/data.points.length;
    g.clearRect(0,0,c.width,c.height);
    for(const [j,point] of data.points.entries()){
      const h=Math.min(c.height,c.height*Math.pow(point,.69)*.86);
      g.fillStyle=j/data.points.length<progress?'#fff5cd':'#dfad62';
      g.fillRect(j*scale,(c.height-h)/2,scale*.65,Math.max(1.7,h));
    }
  }
  function listen(play=false){
    if(!loaded||tab!=='objects'||Files.active||!studio())return;
    const c=sound(),key=[i,kind,take,c.voice,c.pitch,c.volume,c.decay,c.sample,compare].join('|');
    if(!play&&key===previewKey)return;
    previewKey=key;cancelAnimationFrame(frame);clearTimeout(ending);
    try{
      const data=studio().audition(kind,copy(c),play,take);
      show('clip-status',!c.sample);
      by('clip-status').textContent='Take '+(take+1)+' of 2';
      by('audition').disabled=!c.volume;
      by('duration').textContent=!c.volume?'Muted':data.duration.toFixed(2)+'s';
      by('play-icon').textContent=data.playing?'◼':'▶';
      draw(data);
      if(data.playing){
        const t=performance.now(),duration=1000*data.duration;
        const move=now=>{draw(data,Math.min(1,(now-t)/duration));if(now-t<duration)frame=requestAnimationFrame(move)};
        frame=requestAnimationFrame(move);
        ending=setTimeout(()=>{by('play-icon').textContent='▶';draw(data)},duration+50);
      }
    }catch(e){error('Sound preview unavailable. '+e.message)}
  }
  function form(){
    if(!draft||tab!=='objects')return;
    for(const b of document.querySelectorAll('#kinds button'))b.setAttribute('aria-pressed',String(b.dataset.kind===kind));
    const o=value(),model=kind!=='land';
    show('shape-code',model);show('surface',model);show('match',model);show('landing-note',!model);
    by('shape').replaceChildren();by('voice').replaceChildren();
    by('detail-slider').replaceChildren();by('tuning').replaceChildren();
    for(let n=0;n<draft.length;n++){
      if(model)by('shape').add(new Option(loaded?studio().names[n][kind]:draft[n].name,n));
      by('voice').add(new Option(names[n],n));
    }
    by('voice').value=o.voice;
    by('voice').disabled=!!o.sample;
    show('remove-clip',!!o.sample);
    by('file-choice').textContent=o.sample?'Replace clip':'Import sound';
    by('file-choice').title='Choose a sound up to 2 seconds long';
    if(model){
      by('shape').value=o.model;
      for(const k of ['color','edge'])by('object-'+k).value='#'+o[k];
      slider('detail-slider','detail','Detail size',[.55,1.4],()=>o.detail,n=>o.detail=n,'×');
    }
    for(const [key,label,unit,step] of controls)
      slider('tuning',key,label,project.tuning[key],()=>o[key],n=>o[key]=n,unit,step);
    by('copy-object').textContent=model?'Copy object':'Copy sound';
    by('paste-object').disabled=clip?.kind!==kind;
    by('tip-object').textContent=clip?'Copied from '+clip.name+'. Select the same type in another biome to paste.':
      'Drag to look around the specimen. Changes preserve its hit area.';
    state();
  }
  function state(){
    if(!draft||tab!=='objects')return;
    by('match').disabled=!!value().sample||value().model===value().voice;
    by('object-reset').disabled=same(value(),project.scenes[i].objects[kind]);
    listen();
  }
  async function importWave(){
    const file=by('custom-wave').files[0],entry=value(),slot=kind;
    by('custom-wave').value='';
    if(!file)return;
    try{
      if(file.size>4194304)throw Error('Use an audio file up to 4 MiB.');
      const ctx=new OfflineAudioContext(1,1,24000);
      const clip=await ctx.decodeAudioData(await file.arrayBuffer());
      if(clip.duration<.02||clip.duration>2)throw Error('Choose a clip between 20 ms and 2 seconds.');
      const data=Array.from({length:clip.numberOfChannels},(_,j)=>clip.getChannelData(j));
      const mono=new Float32Array(clip.length);
      let peak=0;
      for(let j=0;j<mono.length;j++){
        for(const channel of data)mono[j]+=channel[j]/data.length;
        peak=Math.max(peak,Math.abs(mono[j]));
      }
      if(!(peak>.0001))throw Error('No audible signal found in this clip.');
      const pcm=new Uint8Array(2*mono.length);
      for(let j=0;j<mono.length;j++){
        const fade=Math.min(1,j/16,(mono.length-1-j)/200);
        const v=Math.round(mono[j]*26214/peak*fade);
        pcm[2*j]=v&255;pcm[2*j+1]=(v>>8)&255;
      }
      let raw='';
      for(let j=0;j<pcm.length;j+=8192)raw+=String.fromCharCode(...pcm.subarray(j,j+8192));
      if(entry!==value()||slot!==kind||Files.active)return;
      update('',()=>entry.sample=btoa(raw),true);listen(true);
    }catch(e){error(e.name==='EncodingError'?'Your browser could not decode that audio. Choose a short WAV or MP3.':e.message)}
  }
  function init(){
    click('shape-code',()=>{
      const id=value().model;
      const func=kind==='hole'?'lip':kind==='leaf'?id===14?'tumble':id===7?'drift':'bank':
        kind==='puddle'?[6,15].includes(id)?'clay':[13,14].includes(id)?'drift':'slick':
        id===8?'bamboo':id===10||id===13?'colony':[3,6,7,12,14,15,16].includes(id)?'breakline':'bough';
      Files.jump('src/spatial-obstacles.js','function '+func+'(');
    });
    click('sound-code',()=>Files.jump('src/habitat-audio.js',null,project.scenes[value().voice].name));
    by('custom-wave').onchange=importWave;
    click('remove-clip',()=>update('',()=>delete value().sample,true));
    for(const b of document.querySelectorAll('#kinds button')){
      b.onclick=()=>{kind=b.dataset.kind;compare=false;changeKey='';by('camera').value='object';form();render('object',false)};
    }
    for(const k of ['color','edge']){
      const e=by('object-'+k);
      e.oninput=()=>update('object-'+k,()=>value()[k]=e.value.slice(1));
      e.onchange=()=>{changeKey=''};
    }
    by('shape').onchange=()=>update('',()=>{
      const preset=project.scenes[+by('shape').value].objects[kind];
      Object.assign(value(),{model:+by('shape').value,color:preset.color,edge:preset.edge});
    },true);
    by('voice').onchange=()=>{update('',()=>value().voice=+by('voice').value);listen(true)};
    click('match',()=>{update('',()=>value().voice=value().model,true);listen(true)});
    click('clip-status',()=>{take=1-take;listen(true)});
    click('audition',()=>{const play=by('play-icon').textContent==='▶';previewKey='';listen(play)});
    click('object-reset',()=>update('',()=>current().objects[kind]=copy(project.scenes[i].objects[kind]),true));
    click('copy-object',()=>{clip={kind,value:copy(sound()),name:current().name};form()});
    click('paste-object',()=>{if(clip?.kind===kind)update('',()=>current().objects[kind]=copy(clip.value),true)});
  }
  return {init,form,state,get kind(){return kind},ready(){previewKey='';form()}};
})();
