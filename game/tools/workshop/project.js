'use strict';
const Files=(()=>{
  let active=false,selected=null,items=[],scope='files',mode='',compareFile=false;
  let saving=false,seq=0,searchId=0,debounce,language,playIndex=0,playingSaved=false;
  const entries=new Map(),scenePath='src/landscapes.js';
  const actions={
    'src/ball-craft.js':['Ball finishes','Player & controls','patterns presets stripe trim glaze'],
    'src/interface.css':['Theme & HUD','Menus & interface','fonts colors joystick touch opacity'],
    'src/game.html':['Text & buttons','Menus & interface','words labels title headings help'],
    'src/interface.js':['Menu behavior','Menus & interface','navigation settings'],
    'src/freecam.css':['Freecam interface','Menus & interface','camera'],
    'src/spatial-course.js':['Ride camera & effects','Player & controls','distance fov particles rendering'],
    'src/freecam.js':['Freecam flight','Player & controls','speed movement controls'],
    'engine/rider.blood':['Handling & impacts','Player & controls','Blood steering acceleration speed drag jump motion'],
    'engine/expedition.blood':['Endless handling','Player & controls','wind slip steering branches'],
    'engine/flight.blood':['Freecam movement','Player & controls','camera speed limits'],
    'engine/lens.blood':['Ride camera','Player & controls','view camera pose'],
    'engine/bots.blood':['Rival decisions','Modes & multiplayer','bot steering'],
    'engine/biomes.blood':['Biome progression','World','unlock plan transitions'],
    'engine/sky.blood':['Weather clock','World','rain daylight'],
    'src/blood.js':['WebAssembly adapter','Game source','wasm'],
    'src/main.js':['Game loop & input','Player & controls','joystick keyboard collisions solo'],
    'src/sound.js':['Music & ambience','Sound','volumes soundtrack'],
    'src/habitat-audio.js':['Impact sounds','Sound','recordings material volume audio pitch layers detail'],
    'src/biomes.js':['Biome palettes','World','soil sky captions names unlock progression'],
    'src/weather.js':['Time of day','World','light sky dawn dusk clouds palette'],
    'src/biome-worlds.js':['Material palettes','World','habitat names colors materials'],
    'src/landscapes.js':['Scene data','World','lighting colors objects props'],
    'src/spatial-obstacles.js':['Obstacle shapes','World','barrier branch slick debris leaf rock coral'],
    'src/spatial-contacts.js':['Debris & openings','World','hole pit hollow'],
    'src/route.js':['Course generation','World','track contact placement'],
    'src/spatial-trail.js':['Trail surface','World','track road shaft hole'],
    'src/spatial-light.js':['Light & shadows','World','sun'],
    'src/spatial-effects.js':['Wildlife & particles','World','weather rain sparks foam effects'],
    'src/multi-bots.js':['Bot pace','Modes & multiplayer','opponents difficulty ai'],
    'src/time-ghost.js':['Time Trials','Modes & multiplayer','timers records ghosts'],
    'worker/entry.mjs':['Server entry','Modes & multiplayer','online worker'],
    'worker/rooms.mjs':['Room rules','Modes & multiplayer','online worker']
  };
  const labels=['Player & controls','World','Menus & interface','Sound','Modes & multiplayer','Features',
    'Scenery','Rendering','Artwork','Journal & title','Field recordings','Sound files','Typography','Game source'];
  function group(key){
    if(actions[key])return actions[key][1];
    if(key.startsWith('src/features/'))return 'Features';
    if(key.startsWith('src/multi'))return 'Modes & multiplayer';
    if(key.startsWith('assets/type/'))return 'Typography';
    if(key.startsWith('assets/menu/'))return 'Journal & title';
    if(key.startsWith('assets/foley/'))return 'Field recordings';
    if(key.endsWith('.mp3'))return 'Sound files';
    if(key.startsWith('assets/'))return 'Artwork';
    if(/render|shader|sky|gpu|webgl/.test(key))return 'Rendering';
    if(/spatial|habit|biome|blender/.test(key))return 'Scenery';
    return 'Game source';
  }
  function title(key){
    return actions[key]?.[0]||(key.startsWith('src/features/')?key.slice(13).replace('/',' · '):key.split('/').pop());
  }
  const bytes=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(2)+' MB';
  const mods=()=>[...entries.values()].filter(e=>e.value!==e.original);
  const dirty=()=>mods().length>0;
  const sceneDraft=()=>mods().some(e=>e.path===scenePath);
  const isDirty=e=>e&&e.value!==e.original;
  const change=e=>({path:e.path,revision:e.revision,value:e.value});
  const data=()=>compareFile?selected.original:selected.value;
  const buttons=()=>by('tree').querySelectorAll('button[data-file]');
  const mobile=()=>matchMedia('(max-width: 760px)').matches;
  function message(msg,warning=false){
    by('editor-message').textContent=msg;by('editor-message').classList.toggle('warn',warning);
  }
  function note(){
    if(!selected)return;
    const k=selected.path;
    if(k.endsWith('.blood'))return message('Save changes and run python -B tools/workshop.py blood build to apply them.',true);
    if(k.startsWith('worker/'))return message('Server code. Offline preview runs the browser client only.',true);
    if(k===scenePath)return message('Use Scenes for visual edits. Raw changes must retain the scene schema.');
    if(k.includes('-pack.js'))return message('Packed model data. A later Blender bake can replace manual edits.',true);
    if(k.startsWith('assets/foley/'))return message('Shared recording. Replacing it changes every material that uses it. Up to 2 seconds.');
    if(k.endsWith('.wasm'))return message('Use the compiled module from the matching physics source.',true);
    message(selected.preview?'Local only. Preview game includes unsaved client changes.':'Source only.');
  }
  function state(label){
    if(!active)return;
    const total=mods().length+(changed()?1:0),modified=!!isDirty(selected);
    by('state').textContent=label||(!project.write?'Read only':total?total+' unsaved file'+(total===1?'':'s'):'Saved locally');
    by('state').dataset.dirty=String(!!total);
    by('save').disabled=!modified||!project.write||saving||busy||compareFile;
    by('revert').disabled=!modified||saving;by('refresh-file').disabled=!selected||saving;
    by('file-diff').disabled=!modified;
    press('file-diff',compareFile);by('file-diff').textContent=compareFile?'Show draft':'Show saved';
    by('scope-edits').textContent='Drafts'+(total?' · '+total:'');
    for(const b of buttons()){
      b.dataset.dirty=String(!!isDirty(entries.get(b.dataset.file))||b.dataset.file===scenePath&&changed());
      b.setAttribute('aria-pressed',String(selected?.path===b.dataset.file));
    }
  }
  function entry(key,hit){
    const button=document.createElement('button'),text=document.createElement('span');
    button.dataset.file=key;button.title=key;text.textContent=title(key)+(hit?' · '+hit.line:'');
    button.append(text);
    if(hit||actions[key]){
      const sub=document.createElement('small');sub.textContent=hit?hit.snippet:key.split('/').pop();button.append(sub);
    }
    button.onclick=()=>{
      if(key===scenePath&&changed()&&scope==='edits'){toggle(false);return}
      open(key,hit);
    };
    return button;
  }
  async function filter(){
    const term=by('filter').value.trim().toLowerCase(),host=by('tree'),token=++searchId;
    host.replaceChildren();
    if(scope==='code'){
      if(term.length<2){by('matches').textContent='Type at least two characters to search source.';return}
      by('matches').textContent='Searching…';
      try{
        const result=await request('/search',{query:term});
        if(token!==searchId)return;
        const hits=result.items.filter(h=>!isDirty(entries.get(h.path)));
        for(const e of mods().filter(e=>e.type==='text')){
          const lines=e.value.split('\n');
          for(let l=0;l<lines.length&&hits.length<240;l++){
            const start=lines[l].toLowerCase().indexOf(term);
            if(start>=0)hits.push({path:e.path,line:l+1,snippet:lines[l].slice(Math.max(0,start-42),start+term.length+50)});
          }
        }
        by('matches').textContent=hits.length+(result.limited?'+':'')+' matching lines';
        for(const hit of hits)host.append(entry(hit.path,{...hit,term}));
      }catch(e){if(token===searchId)by('matches').textContent=e.message}
    }else{
      const data=items.filter(f=>(f.path+' '+title(f.path)+' '+group(f.path)+' '+(actions[f.path]?.[2]||'')).toLowerCase().includes(term))
        .filter(f=>scope!=='edits'||isDirty(entries.get(f.path))||f.path===scenePath&&changed());
      by('matches').textContent=data.length+' '+(data.length===1?'file':'files');
      for(const section of labels){
        const groupFiles=data.filter(e=>group(e.path)===section);
        if(!groupFiles.length)continue;
        const heading=document.createElement('h3');heading.textContent=section;host.append(heading);
        for(const f of groupFiles.sort((a,b)=>(!actions[a.path])-(!actions[b.path])||title(a.path).localeCompare(title(b.path))))host.append(entry(f.path));
      }
    }
    state();
  }
  function setScope(which){
    scope=which;for(const k of ['files','code','edits'])press('scope-'+k,k===which);
    if(which==='edits')by('filter').value='';
    by('filter').placeholder=which==='code'?'Search source':'Find a file or topic';
    filter();
  }
  async function load(key){
    const info=items.find(f=>f.path===key);
    if(!info)throw Error('Choose a game input');
    const r=await request('/file',{path:key});
    const v=info.type==='text'?r.value.replace(/\r\n/g,'\n'):r.value;
    return {...info,revision:r.revision,original:v,value:v,undo:[],redo:[]};
  }
  async function open(key,hit=null,reload=false){
    const id=++seq;
    try{
      const record=entries.get(key);
      const e=!reload&&record&&isDirty(record)?record:await load(key);
      if(id!==seq||!active)return;
      if(record&&record!==e&&!reload&&isDirty(record)){
        if(selected!==record)return;
        draw(mode);return;
      }
      selected=e;entries.set(key,e);compareFile=false;by('find').value=hit?.term||'';
      draw(hit?'code':null);
      by('project').classList.remove('browsing');
      if(hit){
        const text=by('text').value,lines=text.split('\n'),offset=lines.slice(0,hit.line-1).reduce((n,s)=>n+s.length+1,0);
        const start=offset+Math.max(0,lines[hit.line-1]?.toLowerCase().indexOf(hit.term)??0);
        focusRange(start,start+hit.term.length);
      }
    }catch(e){message(e.message,true)}
  }
  function storeValue(value,undo=false){
    if(!selected||compareFile)return;
    if(value===selected.value)return;
    if(undo){
      const t=performance.now();
      if(!selected.last||t-selected.last>310){
        selected.undo.push(selected.value);
        if(selected.undo.length>32)selected.undo.shift();
      }
      selected.last=t;selected.redo=[];
    }
    selected.value=value;state();note();
  }
  function move(back){
    if(!selected||compareFile)return;
    const a=back?selected.undo:selected.redo,b=back?selected.redo:selected.undo;
    if(!a.length)return;
    selected.last=0;b.push(selected.value);storeValue(a.pop());draw(mode);
  }
  function focusRange(a,b){
    const input=by('text');input.focus();input.setSelectionRange(a,b);
    const line=input.value.slice(0,a).split('\n').length;
    input.scrollTop=Math.max(0,(line-1)*21-input.clientHeight*.33);
    input.scrollLeft=Math.max(0,(a-input.value.lastIndexOf('\n',a-1)-3)*8-input.clientWidth*.3);
    position();
  }
  function position(){
    const field=by('text'),a=field.selectionStart,text=field.value;
    by('position').textContent='Ln '+num(text.slice(0,a).split('\n').length)+' · Col '+num(a-text.lastIndexOf('\n',a-1));
  }
  function refreshText(){
    const field=by('text');
    const count=field.value.split('\n').length;
    if(by('numbers').dataset.n!==String(count)){
      by('numbers').textContent=Array.from({length:count},(_,i)=>i+1).join('\n');
      by('numbers').dataset.n=count;
    }
    position();countMatches();
  }
  function countMatches(){
    const t=by('find').value;
    by('found').textContent=t?String(by('text').value.split(t).length-1):'';
  }
  function find(next=true){
    const field=by('text'),s=field.value,q=by('find').value;
    if(!q)return;
    let j=next?s.indexOf(q,field.selectionEnd):field.selectionStart?s.lastIndexOf(q,field.selectionStart-1):-1;
    if(j<0)j=next?s.indexOf(q):s.lastIndexOf(q);
    if(j>=0)focusRange(j,j+q.length);
  }
  function replace(all){
    if(compareFile)return;
    const field=by('text'),s=field.value,q=by('find').value,sub=by('replace-with').value;
    if(!q||!s.includes(q))return;
    if(all){
      const count=s.split(q).length-1;
      if(s.length+(sub.length-q.length)*count>4194304){message('The result exceeds 4 MiB.',true);return}
      field.value=s.split(q).join(sub);
    }else{
      if(s.slice(field.selectionStart,field.selectionEnd)!==q)find();
      field.setRangeText(sub,field.selectionStart,field.selectionEnd,'end');
    }
    storeValue(field.value,true);refreshText();if(!all)find();
  }
  function mediaView(){
    const parent=by('media-view'),mime=selected.type;
    const url='data:'+mime+';base64,'+data(),size=atob(data()).length;
    const label=document.createElement('span');
    label.textContent=title(selected.path)+'  ·  '+bytes(size);parent.replaceChildren();
    by('position').textContent=mime;
    by('upload').accept=mime==='audio/wav'?'audio/*':'.'+selected.path.split('.').pop();
    by('upload').disabled=compareFile;by('upload').value='';
    if(mime.startsWith('image/')){
      const img=new Image();
      img.alt=title(selected.path);
      img.onload=()=>{label.textContent+='  ·  '+img.naturalWidth+' × '+img.naturalHeight};
      img.src=url;parent.append(img);
    }else if(mime.startsWith('audio/')){
      const audio=document.createElement('audio');audio.controls=true;audio.src=url;parent.append(audio);
    }else if(mime==='font/woff2'){
      const sample=document.createElement('p');sample.textContent='Underbough\nA winding trail  ·  0123456789';
      const face=new FontFace('Sample','url('+url+')');
      face.load().then(font=>{
        if(!sample.isConnected)return;
        if(language)document.fonts.delete(language);
        document.fonts.add(font);language=font;sample.style.fontFamily='Sample';
      }).catch(()=>message('Unable to decode this font.',true));
      parent.append(sample);
    }else{
      const info=document.createElement('p');info.textContent='WebAssembly physics';
      try{
        const mod=new WebAssembly.Module(Uint8Array.from(atob(data()),c=>c.charCodeAt(0)));
        label.textContent+='  ·  '+WebAssembly.Module.exports(mod).length+' exports';
      }catch{message('Invalid WebAssembly module',true)}
      parent.append(info);
    }
    parent.append(label);
  }
  // Match the source bank in the browser so the packer never needs an
  // external codec. Keep the replacement's level and strip file metadata.
  function monoWave(clip){
    if(clip.duration<.02||clip.duration>2)throw Error('Choose a recording between 20 ms and 2 seconds.');
    const n=clip.length,data=new ArrayBuffer(44+2*n),view=new DataView(data);
    function tag(at,s){for(let j=0;j<s.length;j++)view.setUint8(at+j,s.charCodeAt(j))}
    tag(0,'RIFF');view.setUint32(4,36+n*2,true);tag(8,'WAVEfmt ');
    view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
    view.setUint32(24,24000,true);view.setUint32(28,48000,true);
    view.setUint16(32,2,true);view.setUint16(34,16,true);
    tag(36,'data');view.setUint32(40,2*n,true);
    const channels=Array.from({length:clip.numberOfChannels},(_,j)=>clip.getChannelData(j));
    let peak=0;
    for(let i=0;i<n;i++){
      let v=0;
      for(const row of channels)v+=row[i]/channels.length;
      peak=Math.max(peak,Math.abs(v));
      view.setInt16(44+2*i,Math.round(Math.max(-1,Math.min(1,v))*32767),true);
    }
    if(peak<.0001)throw Error('No audible signal found.');
    return new Blob([data],{type:'audio/wav'});
  }
  async function upload(){
    const file=by('upload').files[0],entry=selected;
    if(!file||compareFile)return;
    try{
      const mime=entry.type;
      if(file.size>4194304||!file.size)throw Error('Choose a nonempty file up to 4 MiB.');
      if(mime!=='audio/wav'&&file.name.split('.').pop().toLowerCase()!==entry.path.split('.').pop())throw Error('Choose the same file type as the original.');
      const bytes=await file.arrayBuffer();
      if(mime==='application/wasm'&&!WebAssembly.validate(bytes))throw Error('Not a valid WebAssembly module.');
      if(mime==='font/woff2')await new FontFace('Test',bytes).load();
      if(mime.startsWith('image/')){
        const bmp=await createImageBitmap(file);bmp.close();
      }
      let source=file;
      if(mime.startsWith('audio/')){
        const clip=await new OfflineAudioContext(1,1,24000).decodeAudioData(bytes.slice(0));
        if(mime==='audio/wav')source=monoWave(clip);
      }
      const body=await new Promise((resolve,reject)=>{
        const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(source);
      });
      if(selected!==entry||compareFile||!active)return;
      storeValue(body);mediaView();message('Replacement in draft. Save file to update the project.');
    }catch(e){message(e.message||'This file could not be decoded.',true)}
  }
  function draw(view){
    if(!selected)return;
    const isText=selected.type==='text',k=selected.path;
    by('filename').textContent=k;by('filename').title=k;
    by('media-view').replaceChildren();by('position').textContent='';
    const controls=isText&&Controls.paint(k,data(),s=>storeValue(s,true),compareFile);
    mode=!isText?'asset':view==='code'||!controls?'code':'tune';
    show('code',isText&&controls);show('tune',isText&&controls);
    press('tune',mode==='tune');press('code',mode==='code');
    show('inspector',mode==='tune');show('source',mode==='code');show('asset',mode==='asset');
    by('editor').classList.toggle('comparing',compareFile);
    if(mode==='code'){
      const e=by('text');e.value=data();e.readOnly=compareFile;
      by('substitute').disabled=by('substitute-all').disabled=compareFile;
      e.scrollTop=e.scrollLeft=0;by('numbers').scrollTop=0;refreshText();
    }
    if(!isText)mediaView();
    if(mode==='tune')by('position').textContent='Visual controls';
    state();note();
  }
  async function save(){
    const file=selected;
    if(!isDirty(file)||!project.write||saving||busy||compareFile)return;
    if(file.path===scenePath&&changed())return message('Keep only one landscape draft. Save or discard the visual scene edits first.',true);
    saving=true;state('Saving…');
    try{
      const payload=change(file);
      const reply=await request('/replace',payload);
      file.original=payload.value;file.revision=reply.revision;file.bytes=reply.bytes;
      if(file.path===scenePath){
        const fresh=await request('/scenes');
        project.revision=fresh.revision;project.scenes=fresh.scenes;draft=copy(project.scenes);
        before=[];after=[];changeKey='';compare=false;form();
      }
      if(file===selected)message('Saved '+file.path+' locally.');
      if(scope==='edits')filter();
    }catch(e){message(e.message,true)}
    finally{saving=false;state()}
  }
  async function toggle(on){
    if(active===on)return;
    active=on;seq++;
    show('project',on);show('scenes',!on);press('open-project',on);press('open-scenes',!on);
    by('save').textContent=on?'Save file':'Save to source';show('restart',!on);
    document.querySelector('footer code').textContent=on?'Game source':'src/landscapes.js';
    document.querySelector('footer span:last-child').textContent=on?'Ctrl S to save file · Ctrl P to find files':'Ctrl S to save · Ctrl Z to undo';
    if(on){
      by('project').classList.toggle('browsing',mobile());state('Reading project…');
      try{
        items=(await request('/list',{})).files;
        if(!active)return;
        filter();const key=selected?.path||'src/ball-craft.js';
        await open(key);
      }catch(e){message(e.message,true)}
    }else{
      by('media-view').replaceChildren();
      window.state();
      const disk=await request('/scenes');
      if(disk.revision!==project.revision&&changed()){
        error('A newer landscape file exists on disk. Your drafts are still here.');return;
      }
      if(disk.revision!==project.revision){
        draft=copy(disk.scenes);before=[];after=[];changeKey='';compare=false;
      }
      const reload=disk.stamp!==project.stamp;
      project=disk;form();if(reload)launch();
    }
  }
  // An opaque, script-only iframe. No site storage or network. A small
  // in-memory storage object lasts only until the dialog is closed.
  const isolation='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; '+
    'media-src data: blob:; font-src data:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\' \'wasm-unsafe-eval\'; '+
    'worker-src blob:; connect-src data: blob:; form-action \'none\'; base-uri \'none\'">'+
    '<script>(()=>{for(const k of ["localStorage","sessionStorage"]){const map=new Map();'+
    'try{Object.defineProperty(window,k,{value:{key:n=>[...map.keys()][n]??null,get length(){return map.size},'+
    'getItem:k=>map.get(String(k))??null,setItem:(k,v)=>map.set(String(k),String(v)),removeItem:k=>map.delete(String(k)),clear:()=>map.clear()}})}catch{}}'+
    'const tell=m=>parent.postMessage({workshopError:String(m).slice(0,200)},"*");'+
    'addEventListener("error",e=>tell(e.message+" (line "+e.lineno+")"));addEventListener("unhandledrejection",e=>tell(e.reason));})();</script>';
  async function preview(saved=false){
    const token=++playIndex,box=by('play-box'),frame=by('play-frame');
    playingSaved=saved;
    if(!box.open)box.showModal();
    frame.removeAttribute('srcdoc');by('play-info').textContent='Preparing game…';
    press('toggle-preview',saved);by('toggle-preview').textContent=saved?'Show draft':'Show saved';
    by('toggle-preview').disabled=!changed()&&!dirty();
    try{
      const edits=saved?[]:mods().filter(e=>e.preview).map(change);
      if(!saved&&changed()&&sceneDraft())throw Error('Resolve overlapping landscape drafts before previewing.');
      const payload={changes:edits};
      if(!saved&&changed())payload.scenes=draft;
      const response=await fetch('/draft',{method:'POST',headers:{'X-Workshop':project.token,'Content-Type':'application/json'},body:JSON.stringify(payload)});
      if(!response.ok)throw Error((await response.json()).error||'Cannot assemble the game.');
      const html=await response.text();
      if(token!==playIndex||!box.open)return;
      const warning=!saved&&mods().some(e=>!e.preview)?' · Blood and server drafts excluded':'';
      by('play-info').textContent=(saved?'Saved game':'Local draft')+' · Offline'+warning;
      // Preserve standards mode and apply the sandbox before any game code.
      frame.srcdoc='<!doctype html>'+isolation+html.replace(/^\s*<!doctype html>/i,'');
    }catch(e){if(token===playIndex)by('play-info').textContent=e.message}
  }
  function stop(){
    ++playIndex;by('play-frame').removeAttribute('srcdoc');
  }
  function shutdown(){
    stop();active=false;show('scenes',true);show('project',false);
    by('media-view').replaceChildren();
  }
  async function jump(key,term,section){
    await toggle(true);
    by('filter').value='';setScope('files');await open(key);
    if(term){
      draw('code');by('find').value=term;countMatches();find();
    }
    if(section&&by('section')){
      by('section').value=section;by('section').dispatchEvent(new Event('change'));
    }
    by('tree').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  }
  function init(){
    click('open-scenes',()=>toggle(false));click('open-project',()=>toggle(true));
    click('browse',()=>by('project').classList.add('browsing'));
    click('library-back',()=>by('project').classList.remove('browsing'));
    for(const k of ['files','code','edits'])click('scope-'+k,()=>setScope(k));
    by('filter').oninput=()=>{clearTimeout(debounce);debounce=setTimeout(filter,scope==='code'?200:30)};
    by('filter').onkeydown=e=>{if(e.key==='Enter')buttons()[0]?.click()};
    click('tune',()=>draw('tune'));click('code',()=>draw('code'));
    click('file-diff',()=>{compareFile=!compareFile;draw(mode)});
    click('revert',()=>{
      if(!selected||!confirm('Discard the draft of '+selected.path+'?'))return;
      selected.value=selected.original;selected.undo=[];selected.redo=[];compareFile=false;draw(mode);
      if(scope==='edits')filter();
    });
    click('refresh-file',()=>{
      if(!selected||isDirty(selected)&&!confirm('Discard this draft and load the current file from disk?'))return;
      open(selected.path,null,true);
    });
    by('new-feature').disabled=!project.write;
    click('new-feature',()=>{
      by('feature-error').textContent='';by('slug').value='';
      by('feature-box').showModal();by('slug').focus();
    });
    by('feature-form').onsubmit=async e=>{
      e.preventDefault();
      try{
        const {path}=await request('/feature',{name:by('slug').value});
        items=(await request('/list',{})).files;by('feature-box').close();
        by('filter').value=by('slug').value;setScope('files');await open(path);
      }catch(err){by('feature-error').textContent=err.message}
    };
    click('cancel-feature',()=>by('feature-box').close());
    by('upload').onchange=upload;
    click('download-asset',()=>{
      const a=document.createElement('a');a.download=selected.path.split('/').pop();
      a.href='data:'+selected.type+';base64,'+data();a.click();
    });
    const text=by('text');
    text.oninput=()=>{storeValue(text.value,true);refreshText()};
    text.onscroll=()=>by('numbers').scrollTop=text.scrollTop;
    text.onclick=text.onkeyup=text.onselect=position;
    by('find').oninput=countMatches;
    by('find').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();find(!e.shiftKey)}};
    click('next-match',()=>find());click('prev-match',()=>find(false));
    click('substitute',()=>replace(false));click('substitute-all',()=>replace(true));
    click('play-game',()=>preview());click('toggle-preview',()=>preview(!playingSaved));
    click('exit-preview',()=>by('play-box').close());
    by('play-size').onchange=()=>by('play-body').dataset.size=by('play-size').value;
    by('play-box').onclose=stop;
    addEventListener('message',e=>{
      if(e.source!==by('play-frame').contentWindow||e.origin!=='null'||!by('play-box').open)return;
      if(typeof e.data?.workshopError==='string')by('play-info').textContent=e.data.workshopError.slice(0,200);
    });
    addEventListener('keydown',e=>{
      if(!active||by('play-box').open||by('feature-box').open)return;
      if(e.key==='Escape')by('project').classList.remove('browsing');
      if(!e.ctrlKey&&!e.metaKey)return;
      if(e.code==='KeyP'){e.preventDefault();by('project').classList.add('browsing');setScope('files');by('filter').focus();by('filter').select()}
      if(e.code==='KeyF'&&mode==='code'){e.preventDefault();by('find').focus();by('find').select()}
      if(e.target.matches('input[type=text],input[type=search]'))return;
      if(e.code==='KeyZ'||e.code==='KeyY'){e.preventDefault();move(e.code==='KeyZ'&&!e.shiftKey)}
    });
  }
  return {init,state,save,dirty,title,shutdown,sceneDraft,jump,get active(){return active},
    invalidateScene(){if(!sceneDraft())entries.delete(scenePath)}};
})();
