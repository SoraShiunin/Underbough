'use strict';
// A field references the exact literal in a regular source file. Missing or
// unfamiliar expressions fall back to source editing instead of guessing.
const Controls=(()=>{
  const words=s=>s.replace(/[-_]/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2').trim().toLowerCase().replace(/^./,x=>x.toUpperCase());
  const hex=v=>'#'+v.split(',').map(a=>Math.max(0,Math.min(255,Math.round(Number(a)*255))).toString(16).padStart(2,'0')).join('');
  const triple=s=>[1,3,5].map(i=>+((parseInt(s.slice(i,i+2),16)/255).toFixed(4))).join(',');
  const patterns={stripe:'Stripe',twin:'Twin',tide:'Tide',summit:'Peak',compass:'Compass',solid:'Solid'};
  const finishes={glaze:'Glaze',matte:'Matte',pearl:'Pearl'};
  const presets=['Body','Band','Trim'];
  const surfaces=['Shadows','Bed','Body','Edge','Accent','Flecks','Film','Haze','Fill'];
  function fields(path,text){
    const out=[];
    const field=(group,label,m,n=1,type='color',extra={})=>{
      const [a,b]=m.indices[n];
      out.push({group,label,type,a,b,v:text.slice(a,b),...extra});
    };
    const number=(group,label,re,min,max,step=.01,unit='',n=1)=>{
      const m=re.exec(text);if(!m)return;
      field(group,label,m,n,'range',{min,max,step,unit,decimal:path.endsWith('.blood')});
    };
    if(path==='src/ball-craft.js'){
      for(const m of text.matchAll(/(\w+):make\('([a-z]+)','(#[a-f0-9]{6})','(#[a-f0-9]{6})','(#[a-f0-9]{6})','([a-z]+)'\)/gdi)){
        field(m[1],'Pattern',m,2,'select',{options:patterns});
        presets.forEach((s,i)=>field(m[1],s,m,i+3));
        field(m[1],'Finish',m,6,'select',{options:finishes});
      }
    }else if(path==='src/interface.css'||path.endsWith('.css')){
      for(const m of text.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/gdi))field('Interface palette',words(m[1]),m,2);
      number('Ride HUD','Touch stick opacity',/#steer-stick\[data-active\]\{opacity:([\d.]+)/d,.04,1);
      number('Ride HUD','Race alert opacity',/#multi-hud\[data-alert\]\{opacity:([\d.]+)/d,.1,1);
    }else if(path==='src/weather.js'){
      for(const m of text.matchAll(/const SKY_(DAY|DUSK|NIGHT|DAWN)=\{([^}]+)\}/gd)){
        const group=words(m[1]);
        for(const v of m[2].matchAll(/([a-zA-Z]+):\[([\d.,]+)\]/gd)){
          if(v[2].split(',').some(n=>Number(n)>1))continue;
          v.indices[2]=v.indices[2].map(n=>n+m.indices[2][0]);
          field(group,words(v[1]),v,2,'rgb');
        }
      }
    }else if(path==='src/biome-worlds.js'){
      let i=0;
      for(const m of text.matchAll(/uHabitat\('([^']+)','([^']+)','([^']+)','([^']+)',[^()]*?'([a-f0-9]{6}(?: [a-f0-9]{6}){8})'/gdi)){
        const group=project.scenes[i++]?.name||m[1];
        for(let k=0;k<4;k++)field(group,['Opening','Debris','Barrier','Slick'][k],m,k+1,'string');
        for(let k=0;k<9;k++){
          const a=m.indices[5][0]+k*7;
          out.push({group,label:surfaces[k],type:'pigment',a,b:a+6,v:text.slice(a,a+6)});
        }
      }
    }else if(path==='src/biomes.js'){
      for(const m of text.matchAll(/\{name:'([^']+)',caption:'([^']*)',land:\[[^\]]+\],soil:\[([\d.,]+)\],stone:\[([\d.,]+)\],sky:\[([\d.,]+)\]/gd)){
        field(m[1],'Caption',m,2,'string');
        for(let i=0;i<3;i++)field(m[1],['Soil','Stone','Sky'][i],m,3+i,'rgb');
      }
    }else if(path==='src/sound.js'){
      for(const m of text.matchAll(/(?:"(menu-music|race-ambient|race-first-light)"|\b(music)):\s*([\d.]+)/gd))
        field('Music',words(m[1]||m[2]),m,3,'range',{min:0,max:1.3,step:.01});
      number('Ambience','Rolling grain',/ROLL_GAIN_SCALE = ([\d.]+)/d,0,1.2);
      number('Ambience','Rain',/RAIN_GAIN_SCALE = ([\d.]+)/d,0,1.2);
    }else if(path==='src/habitat-audio.js'){
      const m=/const levels=\{branch:([\d.]+),leaf:([\d.]+),puddle:([\d.]+),hole:([\d.]+),land:([\d.]+)/d.exec(text);
      if(m)for(let k=0;k<5;k++)field('Impact mix',['Barriers','Debris','Slicks','Openings','Landings'][k],m,k+1,'range',{min:0,max:1,step:.01});
      const options=Object.fromEntries(Array.from(text.matchAll(/(\w+):\['(\w+)','(\w+)'\]/g),
        v=>[v[1],words(v[2])+' / '+words(v[3])]));
      let i=0;
      for(const row of text.matchAll(/material\(([\d.]+),([\d.]+),([\d.]+),([\d.]+)((?:,'\w+ \w+'){5})\)/gd)){
        const group=project.scenes[i++]?.name||'Sound';
        ['Playback speed','Brightness','Weight','Loose detail'].forEach((label,j)=>
          field(group,label,row,j+1,'range',{min:[.68,.17,0,0][j],max:[1.23,1,1,1][j],step:.01}));
        if(!Object.keys(options).length)continue;
        let k=0;
        for(const m of row[5].matchAll(/'(\w+) (\w+)'/gd)){
          const which=['Barrier','Debris','Slick','Opening','Landing'][k++];
          for(const j of [1,2]){
            m.indices[j]=m.indices[j].map(n=>n+row.indices[5][0]);
            field(group,which+(j===1?'':' detail'),m,j,'select',{options});
          }
        }
      }
    }else if(path==='src/spatial-course.js'){
      number('Camera','Base field of view',/const fov=([\d.]+)\+/d,.59,1.27,.005,' rad');
      number('Camera','Follow distance',/portrait\?[\d.]+:[\d.]+\):([\d.]+)\)/d,3.8,7.2,.05,' m');
      number('Camera','Eye height',/altitude\(z\)\+\(menu\?[\d.]+:([\d.]+)\)/d,2.4,5.1,.02,' m');
      number('Camera','Heading response',/this\.heading\+=.*?Math\.exp\(-dt\*([\d.]+)/d,1,12,.1);
      number('Camera','Lateral response',/this\.side\+=.*?Math\.exp\(-dt\*([\d.]+)/d,1,12,.1);
      number('Scenery','Near fade',/SCENERY_APPEAR=([\d.]+)/d,.18,1.4,.01,' s');
      number('Scenery','Distant fade',/BACKGROUND_APPEAR=([\d.]+)/d,.18,1.4,.01,' s');
      number('Scenery','Debris limit',/TRAIL_BITS=(\d+)/d,24,128,1);
    }else if(path==='src/freecam.js'){
      number('Flight','Initial speed',/showBall=true;this\.speed=([\d.]+)/d,1,20,.5,' m/s');
    }else if(path==='engine/flight.blood'){
      number('Flight','Turn speed',/let rate = fov \/ 60\.0 \* ([\d.]+)/d,.5,4);
      number('Flight','Tether',/const TETHER: f64 = ([\d.]+)/d,8,40,.5,' m');
    }else if(path==='engine/rider.blood'){
      number('Competition','Acceleration',/if speed < goal \{ ([\d.]+)/d,2,20,.1);
      number('Competition','Braking',/if speed < goal \{ [\d.]+ \} else \{ ([\d.]+)/d,4,30,.1);
      number('Competition','Ground response',/response: f32 = if air \{ [\d.]+ \} else \{ ([\d.]+)/d,1,16,.1);
      number('Competition','Air response',/response: f32 = if air \{ ([\d.]+)/d,1,12,.1);
      number('Competition','Base steering',/wanted_x = steer \* \(([\d.]+)/d,1,8,.1);
      number('Competition','Initial jump',/let v: f32 = ([\d.]+) \+ s\[SPEED\]/d,0,4,.05,' m/s');
      number('Competition','Jump speed factor',/let v: f32 = [\d.]+ \+ s\[SPEED\]\.to_f32\(\) \* ([\d.]+)/d,.04,.22,.001);
      number('Competition','Debris drag',/s\[DRAG\], narrow\(([\d.]+)\)/d,0,2);
      number('Competition','Slick drag',/kind == 4 \{ s\[DRAG\] = std\.f64\.max\(s\[DRAG\], narrow\(([\d.]+)\)/d,0,2);
      number('Endless','Initial jump',/lift\(mut s, \(([\d.]+) \+ s\[SPEED\]/d,0,4,.05,' m/s');
    }else if(path==='engine/expedition.blood'){
      number('Endless','Acceleration',/if s\[SPEED\] < goal \{ ([\d.]+)/d,2,20,.1);
      number('Endless','Braking',/if s\[SPEED\] < goal \{ [\d.]+ \} else \{ ([\d.]+)/d,4,30,.1);
      number('Endless','Base steering',/let lateral = axis \* \(([\d.]+)/d,1,8,.1);
      number('Endless','Air response',/response = if floating \{ ([\d.]+)/d,1,12,.1);
      number('Endless','Ground response',/response = if floating \{ [\d.]+ \} else \{ ([\d.]+)/d,1,16,.1);
    }else if(path==='src/multi-bots.js'){
      const m=/MULTI_BOT_PACE=\{easy:([\d.]+),standard:([\d.]+),hard:([\d.]+)/d.exec(text);
      if(m)['Easy','Standard','Hard'].forEach((label,k)=>field('Bot pace',label,m,k+1,'range',{min:10,max:37,step:.1,unit:' m/s'}));
    }else if(path==='src/game.html'){
      for(const m of text.matchAll(/<(title|h1|h2|h3|p|button|legend|strong|small|b)(?: [^<>]*)?>([^<>\n]{2,130})<\/\1>/gd)){
        if(!/[a-zA-Z]/.test(m[2])||m[2].includes('&'))continue;
        field(({button:'Buttons',p:'Instructions',title:'Headings',h1:'Headings',h2:'Headings',h3:'Headings'})[m[1]]||'Labels',
          m[2].length>26?m[2].slice(0,24)+'…':m[2],m,2,'html');
      }
    }
    return out.sort((a,b)=>a.a-b.a);
  }
  function turntable(holder,style){
    const deck=document.createElement('figure'),canvas=document.createElement('canvas'),desc=document.createElement('figcaption');
    deck.className='turntable';desc.textContent='Drag to rotate';canvas.setAttribute('aria-label','Painted ball preview');
    canvas.tabIndex=0;
    deck.append(canvas,desc);holder.prepend(deck);
    let angle=-.12,tilt=-.08,drag=false,job,renderer;
    const paint=()=>{
      cancelAnimationFrame(job);
      job=requestAnimationFrame(()=>{
        if(!deck.isConnected)return;
        if(!loaded||!studio()?.ballPreview){setTimeout(paint,130);return}
        renderer??=studio().ballPreview(canvas);
        renderer(style,angle,tilt,drag);
      });
    };
    canvas.onpointerdown=e=>{drag=true;canvas.setPointerCapture(e.pointerId)};
    canvas.onpointermove=e=>{
      if(!drag)return;
      angle+=e.movementX*.017;tilt=Math.min(1.47,Math.max(-1.47,tilt+e.movementY*.017));paint();
    };
    canvas.onlostpointercapture=()=>{drag=false;paint()};
    canvas.onkeydown=e=>{
      if(!e.key.startsWith('Arrow'))return;
      e.preventDefault();
      angle+=e.key==='ArrowRight'?.2:e.key==='ArrowLeft'?-.2:0;
      tilt=Math.min(1.47,Math.max(-1.47,tilt+(e.key==='ArrowUp'?-.16:e.key==='ArrowDown'?.16:0)));paint();
    };
    paint();
    return next=>{style=next;paint()};
  }
  function paint(path,body,commit,readOnly){
    const all=fields(path,body),host=by('inspector');
    const chosen=host.dataset.last===path?host.querySelector('select#section')?.value:'';
    host.dataset.last=path;host.replaceChildren();
    if(!all.length)return false;
    const groups=[...new Set(all.map(f=>f.group))];
    const head=document.createElement('div'),menu=document.createElement('select'),holder=document.createElement('div');
    menu.id='section';menu.setAttribute('aria-label','Control group');
    groups.forEach(g=>menu.add(new Option(g,g)));
    if(groups.includes(chosen))menu.value=chosen;
    head.className='control-head';
    const title=document.createElement('h2');
    title.textContent=Files.title(path);head.append(title,menu);
    host.append(head,holder);
    function group(){
      holder.replaceChildren();holder.className='field-grid';
      const rows=all.filter(f=>f.group===menu.value);
      let repaint;
      const style=()=>Object.fromEntries(rows.map(f=>[f.label.toLowerCase(),f.v]));
      if(path==='src/ball-craft.js'&&rows.length===5)repaint=turntable(holder,style());
      for(const f of rows){
        const line=document.createElement('label'),input=document.createElement(f.type==='select'?'select':'input');
        const output=document.createElement('output');
        const range=f.type==='range',string=['html','string'].includes(f.type);
        if(f.type==='select'){
          for(const [k,name] of Object.entries(f.options))input.add(new Option(name,k));
        }else if(range){
          Object.assign(input,{type:'range',min:f.min,max:f.max,step:f.step});
        }else if(string){input.type='text';input.maxLength=180}
        else input.type='color';
        input.disabled=readOnly;
        input.value=f.type==='pigment'?'#'+f.v:f.type==='rgb'?hex(f.v):f.v;
        line.className=range?'slider':string?'copy-field':'literal';
        function label(){output.textContent=input.value+(f.unit||'')}
        line.append(f.label);
        if(range){label();line.append(output)}
        line.append(input);holder.append(line);
        input.oninput=()=>{
          let s=input.value;
          if(string){
            // Preserve the surrounding JS string / markup.
            s=s.replace(/[<>]/g,t=>t==='<'?'‹':'›');
            if(f.type==='string')s=s.replace(/'/g,'’').replace(/\\/g,'/');
            else s=s.replace(/&/g,'&amp;');
          }
          if(f.type==='pigment')s=s.slice(1);
          if(f.type==='rgb')s=triple(s);
          if(f.decimal&&!s.includes('.'))s+='.0';
          const delta=s.length-f.v.length;
          body=body.slice(0,f.a)+s+body.slice(f.b);
          for(const next of all)if(next!==f&&next.a>=f.b){next.a+=delta;next.b+=delta}
          f.b+=delta;f.v=s;label();commit(body);if(repaint)repaint(style());
        };
        input.onchange=()=>{if(string)input.value=f.v};
      }
    }
    menu.onchange=group;group();return true;
  }
  return {fields,paint};
})();
