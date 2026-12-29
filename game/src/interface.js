// The studio is a small on-demand turntable. Rasterize the same painted
// triangles as the course in soft light, without a second WebGL context,
// a live animation loop or a dependency on the current time of day.
(() => {
  const lightCache=new Map();
  function studioLighting(size,finish){
    const key=size+finish;
    if(lightCache.has(key))return lightCache.get(key);
    const matte=finish==='matte',pearl=finish==='pearl';
    const map=new Float32Array(size*size*4);
    for(let i=0;i<size*size;i++){
      const x=(i%size+.5)*2/size-1,y=1-(Math.floor(i/size)+.5)*2/size;
      const z=Math.sqrt(Math.max(0,1-x*x-y*y)),rim=(1-z)**2,band=y*z*2;
      if(x*x+y*y>1.01)continue;
      const keyLight=Math.min(1,Math.max(0,-.52*x+.73*y+.44*z+.11));
      const bounce=Math.max(0,-.86*y+.4*x-z*.3);
      const side=Math.max(0,.78*x+.62*y-.23*z);
      const grain=(Math.sin(i*12.98)*4328.23%1)*(matte?.025:.009);
      const base=.49+.6*keyLight+.16*bounce+.085*side+grain;
      const windowGlow=Math.max(0,-.32*x+.56*y+.764*z);
      const sun=matte?.18*windowGlow**12:.3*windowGlow**18+.7*windowGlow**181;
      const horizon=Math.exp(-Math.abs(band-.08)*14);
      const sky=matte?.04*rim:(.05+.1*horizon+.42*rim)*(.55+.45*y);
      const strip=Math.min(1,Math.max(0,1.9*x+.93*y-.4));
      const light=sun+sky+(matte?.18:.48)*strip*Math.exp(-((z-.28)**2)*73);
      const shell=pearl?(.08+.27*rim):0;
      const glint=pearl?.65*side**14:0;
      const inner=8.6*(1-z);
      map[4*i]=Math.max(.09,base*(1-.38*rim)-.36*shell);
      map[4*i+1]=255*(light+.06*bounce+shell*(.5+.5*Math.cos(inner))+.77*glint);
      map[4*i+2]=255*(light*.99+.04*bounce+shell*(.5+.5*Math.cos(inner+2.094))+.92*glint);
      map[4*i+3]=255*(light*.93+.095*side+shell*(.5+.5*Math.cos(inner+4.189))+glint);
    }
    // Only the most recent full and drag lighting tables plus thumbnails.
    if(lightCache.size>=4)lightCache.delete(lightCache.keys().next().value);
    lightCache.set(key,map);
    return map;
  }

  function turntable(canvas){
    const ctx=canvas.getContext('2d');
    let img,depth;
    const px=new Float64Array(3),py=new Float64Array(3),pz=new Float64Array(3);
    return function draw(verts,finish,angle,tilt,size){
      if(!img||img.width!==size){
        canvas.width=canvas.height=size;
        img=ctx.createImageData(size,size);
        depth=new Float32Array(size*size);
      }
      const pixels=img.data,map=studioLighting(size,finish);
      const c=Math.cos(angle),s=Math.sin(angle),ct=Math.cos(tilt),st=Math.sin(tilt);
      const r=size*.5,k=r/.66;
      depth.fill(-Infinity);pixels.fill(0);
      for(let f=0;f<verts.length;f+=36){
        for(let j=0;j<3;j++){
          const m=f+j*12,x=verts[m],y=verts[m+1],z=-verts[m+2],z0=z*c-x*s;
          px[j]=r-.5+(x*c+z*s)*k;
          py[j]=r-.5-(y*ct+z0*st)*k;
          pz[j]=z0*ct-y*st;
        }
        if(Math.max(pz[0],pz[1],pz[2])<0)continue;
        const u=px[1]-px[0],v=py[1]-py[0],w=px[2]-px[0],h=py[2]-py[0];
        const area=u*h-w*v;
        if(Math.abs(area)<1e-8)continue;
        const x0=Math.max(0,Math.ceil(Math.min(px[0],px[1],px[2])));
        const x1=Math.min(size-1,Math.floor(Math.max(px[0],px[1],px[2])));
        const y0=Math.max(0,Math.ceil(Math.min(py[0],py[1],py[2])));
        const y1=Math.min(size-1,Math.floor(Math.max(py[0],py[1],py[2])));
        for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
          const a=((x-px[0])*h-(y-py[0])*w)/area;
          const b=((y-py[0])*u-(x-px[0])*v)/area,d=1-a-b;
          if(Math.min(a,b,d)<-.000001)continue;
          const p=y*size+x,z=d*pz[0]+a*pz[1]+b*pz[2];
          if(z<=depth[p])continue;
          depth[p]=z;
          const rgba=p*4,light=255*map[rgba];
          for(let j=0;j<3;j++){
            const l=f+6+j;
            pixels[rgba+j]=light*(d*verts[l]+a*verts[l+12]+b*verts[l+24])+map[rgba+j+1];
          }
          pixels[rgba+3]=255;
        }
      }
      ctx.putImageData(img,0,0);
    };
  }

  const byId=id=>document.getElementById(id);
  const on=(id,fn)=>byId(id).addEventListener('click',fn);
  const press=(button,active)=>button.setAttribute('aria-pressed',String(!!active));
  function choice(id,value,label,handle){
    const button=document.createElement('button');
    button.type='button';button.textContent=label;button.dataset.choice=value;
    button.addEventListener('click',()=>handle(value));
    byId(id).append(button);
    return button;
  }
  function mark(id,value){
    for(const button of byId(id).children)press(button,button.dataset.choice===value);
  }
  function studio(actions,feedback){
    const B=UBall,dialog=byId('ball-dialog'),canvas=byId('preview');
    const render=turntable(canvas),hex=byId('ink-hex'),picker=byId('ink-wheel');
    let names=Object.keys(B.presets);
    const earned=byId('db-style');
    let equipped=B.load(),draft,part='body',angle,tilt,drag=null,verts,paintFrame=0;
    let preset=0,inited=false,changed=false;
    const clamp=n=>Math.min(Math.PI*.5,Math.max(-Math.PI*.5,n));
    function paint(rebuild=false){
      changed=changed||rebuild;
      if(paintFrame)return;
      paintFrame=requestAnimationFrame(()=>{
        paintFrame=0;
        if(!dialog.open)return;
        if(changed){verts=uHeroMesh(true,draft).vertices;changed=false;}
        render(verts,draft.finish,angle,tilt,drag?236:480);
      });
    }
    function validate(valid){
      hex.setAttribute('aria-invalid',String(!valid));
      byId('apply-ball').disabled=!valid;
    }
    function update(refresh=true,typing=false){
      const solid=draft.pattern==='solid';
      if(solid)part='body';
      for(const field of B.colors){
        const b=byId('paint-'+field);
        b.disabled=solid&&field!=='body';
        b.style.setProperty('--swatch',draft[field]);
      }
      byId('swap-paint').disabled=solid;
      mark('paint-parts',part);mark('patterns',draft.pattern);mark('finishes',draft.finish);
      mark('inks',draft[part]);
      const name=B.nameOf(draft);
      if(earned)earned.value=draft.enamel==null?'':String(draft.enamel);
      if(name!=='Custom')preset=names.indexOf(name);
      const label=byId('paint-name');
      if(label.textContent!==name)label.textContent=name;
      if(!typing)hex.value=draft[part].slice(1).toUpperCase();
      validate(true);
      if(picker.value!==draft[part])picker.value=draft[part];
      canvas.setAttribute('aria-label',B.finishes[draft.finish]+' ball, '+B.patterns[draft.pattern].toLowerCase()+
        ' pattern, '+(solid?draft.body:B.colors.map(k=>draft[k]).join(', ')));
      if(refresh)paint(true);
    }
    function select(index){
      preset=(index+names.length)%names.length;
      draft={...B.presets[names[preset]]};part='body';update();
    }
    function setup(){
      for(const [id,label] of Object.entries(B.patterns)){
        const button=choice('patterns',id,label,v=>{delete draft.enamel;draft.pattern=v;update()});
        const swatch=document.createElement('canvas');
        swatch.setAttribute('aria-hidden','true');button.prepend(swatch);
        const sample={...B.stock,pattern:id,body:'#fae4b7',band:'#446960',trim:'#15282c'};
        turntable(swatch)(uHeroMesh(false,sample).vertices,'glaze',.02,-.16,96);
      }
      for(const [id,label] of Object.entries(B.finishes)){
        choice('finishes',id,label,v=>{draft.finish=v;update()});
      }
      for(const [id,label] of Object.entries({body:'Base',band:'Band',trim:'Trim'})){
        const b=choice('paint-parts',id,label,v=>{part=v;update(false)});
        b.id='paint-'+id;
      }
      for(const [label,ink] of Object.entries({
        Ivory:'#f8eaca',Ochre:'#e8ac49',Clay:'#b63d2b',Rose:'#dd7990',Iris:'#8a66c3',Sky:'#5195d1',
        Lagoon:'#23adae',Moss:'#508760',Espresso:'#653625',Ink:'#15232e'
      })){
        const b=choice('inks',ink,'',v=>{draft[part]=v;update()});
        b.title=label;b.setAttribute('aria-label',label);b.style.setProperty('--swatch',ink);
      }
      inited=true;
    }
    earned?.addEventListener('change',()=>{
      if(!earned.value){delete draft.enamel;update();return}
      const i=names.findIndex(n=>B.presets[n].enamel===+earned.value);
      if(i>=0)select(i);
    });
    on('customize',()=>{
      names=Object.keys(B.presets);
      if(earned){
        const found=names.filter(name=>B.presets[name].enamel!=null);
        byId('db-materials').hidden=!found.length;
        earned.replaceChildren(new Option('Standard',''),...found.map(n=>new Option(n,String(B.presets[n].enamel))));
      }
      draft={...equipped};part='body';angle=-.12;tilt=-.08;
      preset=Math.max(0,names.indexOf(B.nameOf(draft)));
      if(!inited)setup();
      dialog.showModal();byId('studio').scrollTop=0;update();actions.turntable(true);
    });
    on('prev-ball',()=>select(preset-1));on('next-ball',()=>select(preset+1));
    on('original-ball',()=>select(0));on('cancel-ball',()=>dialog.close());
    on('close-ball',()=>dialog.close());
    on('swap-paint',()=>{[draft.body,draft.band]=[draft.band,draft.body];update()});
    dialog.addEventListener('close',()=>{
      if(dialog.open)return;
      actions.turntable(false);
      drag=null;delete canvas.dataset.grab;verts=null;
      cancelAnimationFrame(paintFrame);paintFrame=0;
    });
    on('apply-ball',()=>{
      const next=B.clean(draft);
      if(!B.same(next,equipped))actions.equip(next);
      equipped=next;
      const saved=B.save(next);
      dialog.close();
      feedback(saved?'Ball equipped':'Equipped for this session. Device storage is unavailable.',!saved);
    });
    picker.addEventListener('input',()=>{draft[part]=picker.value;update()});
    hex.addEventListener('input',()=>{
      const color='#'+hex.value.trim().replace(/^#/,'').toLowerCase();
      if(!B.hex(color)){validate(false);return}
      draft[part]=color;update(true,true);
    });
    hex.addEventListener('focus',()=>hex.select());
    hex.addEventListener('blur',()=>{if(!byId('apply-ball').disabled)update(false)});
    canvas.addEventListener('pointerdown',e=>{
      if(drag||e.button!==0)return;
      e.preventDefault();canvas.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,scale:Math.PI/canvas.clientWidth};
      canvas.dataset.grab='';
    });
    canvas.addEventListener('pointermove',e=>{
      if(e.pointerId!==drag?.id)return;
      angle+=(e.clientX-drag.x)*drag.scale;
      tilt=clamp(tilt-(e.clientY-drag.y)*drag.scale);
      drag.x=e.clientX;drag.y=e.clientY;paint();
    });
    for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{
      if(e.pointerId===drag?.id){drag=null;delete canvas.dataset.grab;paint();}
    });
    canvas.addEventListener('keydown',e=>{
      const dir={ArrowUp:[0,.18],ArrowDown:[0,-.18],ArrowLeft:[-.18,0],ArrowRight:[.18,0]}[e.key];
      if(dir){e.preventDefault();angle+=dir[0];tilt=clamp(tilt+dir[1]);paint();}
    });
    return ()=>equipped;
  }

  function rideDisplay(ui,feedback){
    const storageKey='underbough.hud.v1';
    const shell=ui.nodes.shell,slider=byId('hud-opacity'),prompts=byId('prompts');
    let opacity=35,pinned=false,announcements=false,timer=0,lastMove=-Infinity;
    try{
      const data=JSON.parse(localStorage.getItem(storageKey));
      if(Number.isInteger(data?.opacity)&&data.opacity>=0&&data.opacity<=100)opacity=data.opacity;
      // Disabling the old auto-fade was an explicit choice to stay visible.
      pinned=typeof data?.pinned==='boolean'?data.pinned:data?.fade===false;
      announcements=data?.announcements===true;
    }catch{}
    function save(){
      try{localStorage.setItem(storageKey,JSON.stringify({opacity,pinned,announcements}))}
      catch{feedback('HUD settings apply to this session only.',true)}
    }
    function refresh(){
      press(byId('hud-pin'),pinned);
      press(byId('hud-announcements'),announcements);
      shell.toggleAttribute('data-pinned',pinned&&opacity>0);
      prompts.hidden=!announcements||opacity===0;
      if(prompts.hidden)for(const item of prompts.children)item.hidden=true;
      slider.value=opacity;
      shell.style.setProperty('--quiet',opacity/100);
      byId('hud-sample').style.setProperty('--quiet',opacity/100);
      byId('hud-value').value=opacity+'%';
      byId('hud-explain').textContent=opacity===0?'At 0%, only controls and stats you call up appear.':
        pinned?'Opacity applies to stats, controls and announcements.':
        'Tap the trail, press H or move to the top of the screen to show the HUD for 3 seconds.';
    }
    function reset(){
      clearTimeout(timer);
      delete shell.dataset.peek;
    }
    function reveal(){
      if(ui.mode!=='playing')return;
      clearTimeout(timer);
      shell.dataset.peek='on';
      timer=setTimeout(()=>{shell.dataset.peek='off'},3000);
    }
    refresh();
    on('hud-pin',()=>{pinned=!pinned;refresh();save()});
    on('hud-announcements',()=>{announcements=!announcements;refresh();save()});
    slider.addEventListener('input',()=>{opacity=Number(slider.value);refresh()});
    slider.addEventListener('change',save);
    // Only deliberate input opens the HUD. A parked pointer, steering and
    // changes to the trail or weather never restart the timer.
    addEventListener('pointermove',e=>{
      if(ui.mode!=='playing'||e.pointerType==='touch'||e.buttons||e.clientY>132)return;
      const now=performance.now();
      if(now-lastMove>220){lastMove=now;reveal()}
    },{passive:true});
    addEventListener('pointerdown',e=>{
      if(ui.mode==='playing'&&!e.target.closest?.('#touch'))reveal();
    },{passive:true});
    addEventListener('keydown',e=>{
      if(ui.mode==='playing'&&e.code==='KeyH'&&!e.altKey&&!e.metaKey&&!e.ctrlKey)reveal();
    });
    byId('utilities').addEventListener('focusin',reveal);
    // Browsers can drop the click from a second thumb or a quick tap
    // after a swipe. Touchend stays on the button where the touch began.
    // Cancel its compatibility click and only accept a release inside it.
    const tools=document.querySelectorAll('#freecam .fc-tools button,#freecam .fc-bottom button');
    for(const button of [ui.nodes.sound,ui.nodes.pause,...tools]){
      button.addEventListener('touchend',e=>{
        if(!e.cancelable)return;
        e.preventDefault();
        const point=e.changedTouches[0];
        if(point&&button.contains(document.elementFromPoint(point.clientX,point.clientY)))button.click();
      },{passive:false});
    }
    return {
      reveal,reset,
      get visible(){return (pinned&&opacity>0)||shell.dataset.peek==='on'},
      get announcements(){return !prompts.hidden}
    };
  }

  // The paint follows focus as well as a mouse. The menu sleeps between
  // interactions. Changing screen sizes or showing a saved trail moves the
  // selection with the row, without polling layout.
  function trailhead(ui){
    const shell=ui.nodes.shell,buttons=byId('buttons'),stroke=buttons.querySelector('.wash');
    const primary=ui.nodes.primary;
    let active=null,place=-1;
    function align(){
      if(!active?.offsetHeight)return;
      stroke.style.height=active.offsetHeight+'px';
      stroke.style.transform='translateY('+active.offsetTop+'px)';
    }
    function pick(button){
      button=button?.closest?.('.action:not(:disabled)')||primary;
      if(active===button)return;
      if(active)delete active.dataset.lit;
      active=button;active.dataset.lit='';align();
    }
    buttons.addEventListener('pointerover',e=>{if(e.pointerType==='mouse')pick(e.target)});
    buttons.addEventListener('pointerleave',()=>pick(buttons.querySelector(':focus-visible')));
    buttons.addEventListener('focusin',e=>pick(e.target));
    buttons.addEventListener('focusout',e=>pick(e.relatedTarget));
    if(typeof ResizeObserver==='function'){
      const layout=new ResizeObserver(align);
      for(const row of buttons.children)if(row!==stroke)layout.observe(row);
    }else addEventListener('resize',align);
    pick(primary);
    function landscape(id){
      if(place===id)return;
      place=id;
      const tone=['amber','leaf','leaf','stone','rust','sea','rust','ice','leaf',
        'sea','violet','leaf','sea','reef','sand','rust','ice'][id];
      shell.dataset.tone=tone;
      for(const host of [byId('first-light'),byId('hud-sample')])uBiomeStamp(host,id);
    }
    return {landscape,reset(){pick(primary);align()}};
  }

  function fieldGuide(ui,actions){
    const list=ui.nodes['biome-grid'],field=byId('field'),visit=byId('visit');
    let selected=-1,previous;
    function preview(index){
      const row=list.children[index];
      if(!row||row===previous)return;
      if(previous)press(previous.firstElementChild,false);
      press(row.firstElementChild,true);
      previous=row;
      selected=index;field.dataset.region=String(index);
      const {name,caption}=BIOMES[index];
      uBiomeStamp(field,index);
      byId('field-name').textContent=name;
      byId('field-caption').textContent=caption;
      visit.setAttribute('aria-label','Explore '+name+' in Freecam');
    }
    // Hover never changes a setting. On touch, the entire landscape name
    // and picture are targets, separate from the pin and enable controls.
    function point(e){
      const row=e.target.closest('.biome-entry');
      if(row)preview(+row.dataset.index);
    }
    // A stationary pointer can be over a completely different row when
    // the dialog opens. Don't select it, or rows crossed on the way out.
    let hover;
    function cancelHover(){clearTimeout(hover)}
    list.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse'||e.buttons||!e.movementX&&!e.movementY)return;
      cancelHover();
      const row=e.target.closest('.biome-entry');
      if(row)hover=setTimeout(()=>{if(row.matches(':hover'))preview(+row.dataset.index)},180);
    });
    for(const type of ['scroll','pointerleave','pointerdown','keydown'])list.addEventListener(type,cancelHover);
    list.addEventListener('click',point);
    list.addEventListener('focusin',point);
    on('visit',()=>actions.visit(selected));
    return (open,index)=>{
      cancelHover();visit.hidden=ui.mode!=='title'||byId('open-freecam').hidden;
      preview(open||selected<0?index:selected);
    };
  }

  globalThis.UnderboughInterface=(ui,actions)=>{
    const shell=ui.nodes.shell,settings=byId('settings-dialog'),journal=ui.biomeDialog;
    const feedbackNode=byId('feedback');
    let feedbackTimer=0;
    function feedback(message,long=false){
      clearTimeout(feedbackTimer);
      feedbackNode.textContent=message;feedbackNode.hidden=false;
      feedbackTimer=setTimeout(()=>feedbackNode.hidden=true,long?4800:1800);
    }
    const ball=studio(actions,feedback),display=rideDisplay(ui,feedback);
    const home=trailhead(ui),browse=fieldGuide(ui,actions);
    on('open-settings',()=>{settings.showModal();settings.querySelector('.scroll').scrollTop=0;});
    for(const id of ['close-settings','done-settings'])on(id,()=>settings.close());
    for(const id of ['dismiss-biomes','close-biomes'])on(id,()=>journal.close());
    on('mix-sound',()=>ui.nodes.sound.click());
    const sound=enabled=>press(byId('mix-sound'),enabled);
    sound(ui.audioStarted&&!ui.muted);
    for(const dialog of document.querySelectorAll('dialog')){
      let outside=false;
      const beyond=e=>{
        if(e.target!==dialog)return false;
        const r=dialog.getBoundingClientRect();
        return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;
      };
      dialog.addEventListener('pointerdown',e=>outside=beyond(e));
      dialog.addEventListener('click',e=>{
        if(outside&&beyond(e)&&!dialog.querySelector('[data-in-room="true"]'))dialog.close();
        outside=false;
      });
    }
    return {
      ball,sound,reveal:display.reveal,browse,landscape:home.landscape,
      get hudVisible(){return display.visible},
      get announcements(){return display.announcements},
      refreshVisit(){byId('visit').hidden=ui.mode!=='title'||byId('open-freecam').hidden;},
      marker(fraction){
        const x=(fraction*100).toFixed(2)+'%';
        if(shell.style.getPropertyValue('--ball-x')!==x)shell.style.setProperty('--ball-x',x);
      },
      view(mode){
        delete shell.dataset.warming;feedbackNode.hidden=true;display.reset();
        if(mode!=='playing')home.reset();
        byId('open-settings').hidden=mode==='playing';
      },
      warming(){shell.dataset.warming='';feedbackNode.hidden=true;},
      trail(book){
        const index=book.order(0)[0];
        if(ui.mode==='title')home.landscape(index);
        byId('start-biome').textContent=BIOMES[index].name;
        byId('biome-count').textContent=book.count+' / '+BIOMES.length;
        byId('biome-count').setAttribute('aria-label',book.count+' of '+BIOMES.length+' unlocked');
      },
      journal(book,here,progress){
        byId('biome-mode').textContent=book.auto?'Cycle through enabled biomes. Pin one to stay.':
          'Pinned to '+BIOMES[book.hold].name+(here===null?'':'. Changes apply ahead');
        const meter=byId('biome-progress');
        meter.hidden=book.count===BIOMES.length;meter.value=progress;
        byId('biome-unlocked').textContent=book.count+' of '+BIOMES.length+' unlocked';
      }
    };
  };
  // Share the in-game turntable with the local project editor.
  globalThis.UnderboughInterface.turntable=turntable;
})();
