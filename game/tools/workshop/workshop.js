'use strict';
const by=id=>document.getElementById(id);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const copy=structuredClone;
let project,draft,i=0,chosen=0,loaded=false,frozen=true,compare=false,closed=false,busy=false;
let tab='style',previousView='home';
let changeKey='',before=[],after=[],timer,watch;
const current=()=>draft[i];
const changed=()=>!same(project.scenes,draft);
const studio=()=>by('game').contentWindow?.__ubWorkshop;
const show=(id,on)=>by(id).hidden=!on;
const press=(id,on)=>by(id).setAttribute('aria-pressed',String(on));
const click=(id,fn)=>by(id).addEventListener('click',fn);
const num=n=>n.toLocaleString('en-US');
const timeTitle=v=>v<52?'Day':v<94?'Dusk':v<166?'Night':v<204?'Dawn':'Day';
function error(msg){
  show('error',!!msg);
  by('error').textContent=msg;
  if(msg)by('error').scrollIntoView({block:'nearest'});
}
async function request(path,data){
  const res=await fetch(path,data?{method:'POST',headers:{'Content-Type':'application/json','X-Workshop':project.token},
    body:JSON.stringify(data)}:{});
  const result=await res.json();
  if(!res.ok)throw Error(result.error||'The local workshop is unavailable.');
  return result;
}
function state(message){
  if(Files.active){Files.state(message);return}
  const count=draft.filter((v,k)=>!same(v,project.scenes[k])).length;
  const local=!same(current(),project.scenes[i]);
  by('state').textContent=message||(!project.write?'Read only':count?count+' unsaved scene'+(count===1?'':'s'):Files.dirty()?'Project drafts open':'Saved locally');
  by('state').dataset.dirty=String(!!count||Files.dirty());
  by('save').disabled=!count||!project.write||busy;
  by('undo').disabled=!before.length;by('redo').disabled=!after.length;
  by('reset').disabled=!local;by('compare').disabled=!local;
  if(!local)compare=false;
  press('compare',compare);show('diff',compare);
  by('compare').textContent=compare?'Show draft':'Show saved';
  by('photo').disabled=!loaded;
  Objects.state();
}
function render(pose,clock=true){
  if(!loaded||!studio())return;
  studio().update({id:i,value:compare?project.scenes[i]:current(),pose,object:tab==='objects'?Objects.kind:'',
    clock:clock?+by('clock').value:null,show:by('ball').checked,stopped:frozen});
}
function capture(){return {id:i,scene:copy(current()),chosen}}
function update(key,change,rebuild=false){
  if(key!==changeKey||!key){
    before.push(capture());if(before.length>120)before.shift();
    after=[];changeKey=key;
  }
  change();compare=false;error('');state();
  if(rebuild)form();
  clearTimeout(timer);
  if(['growth','ridgeRelief','ridgeDetail'].includes(key))timer=setTimeout(()=>render(null,false),235);
  else render(null,false);
}
function restore(stack,opposite){
  if(!stack.length)return;
  changeKey='';compare=false;
  const target=stack.pop(),switching=i!==target.id;
  opposite.push({id:target.id,scene:copy(draft[target.id]),chosen});
  draft[target.id]=copy(target.scene);i=target.id;chosen=target.chosen;
  form();render(switching?by('camera').value:null);
}
function reset(){update('',()=>{draft[i]=copy(project.scenes[i]);chosen=0},true)}
function navigate(id){
  i=(id+draft.length)%draft.length;chosen=0;compare=false;changeKey='';
  error('');form();show('loading',true);render(by('camera').value);
}
function slider(group,key,label,limits,read,write,unit='',step=.01){
  const row=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');
  row.className='slider';out.htmlFor=input.id=key;
  out.id=key+'-value';
  input.type='range';input.min=limits[0];input.max=limits[1];input.step=step;input.value=read();
  const report=()=>out.textContent=(+input.value).toFixed(step>=1?0:step>=.1?1:step>=.01?2:3)+unit;
  report();input.addEventListener('input',()=>{
    report();
    update(key,()=>write(+input.value));
  });
  input.addEventListener('change',()=>{changeKey=''});
  row.append(label,out,input);by(group).append(row);
}
function selectTab(next){
  const was=tab;tab=next;
  for(const [id,panel] of [['style','climate'],['models','placements'],['objects','object-editor']]){
    press(id,tab===id);show(panel,tab===id);
  }
  by('contents').scrollTop=0;changeKey='';
  const camera=by('camera');
  camera.options[0].hidden=tab!=='objects';
  if(tab==='objects'&&was!==tab){
    previousView=camera.value;camera.value='object';Objects.form();render('object',false);
  }else if(was==='objects'&&tab!==was){
    camera.value=previousView;render(previousView,false);
  }
}
function propEditor(){
  const props=current().props;
  chosen=Math.max(0,Math.min(chosen,props.length-1));
  by('prop-list').replaceChildren();by('prop-edit').replaceChildren();
  by('add').disabled=props.length>=4;
  for(const [k,p] of props.entries()){
    const item=document.createElement('div'),select=document.createElement('button'),remove=document.createElement('button');
    item.className='prop';
    select.textContent=(k+1)+' · '+project.models[p.model][0];select.setAttribute('aria-pressed',String(k===chosen));
    remove.textContent='×';remove.setAttribute('aria-label','Remove '+select.textContent);
    select.onclick=()=>{chosen=k;changeKey='';propEditor()};
    remove.onclick=()=>update('',()=>props.splice(k,1),true);
    item.append(select,remove);by('prop-list').append(item);
  }
  const p=props[chosen];
  by('hint').textContent=p?'Distances are in metres from the start of the trail. Move the camera to see distant placements.':'Choose a model to start. Existing biome scenery stays in place.';
  show('prop-edit',!!p);
  if(!p)return;
  const side=document.createElement('select'),line=document.createElement('label');
  line.className='row';side.id='side';
  side.add(new Option('Left bank','-1'));side.add(new Option('Right bank','1'));
  side.value=Math.sign(p.x);
  side.onchange=()=>update('',()=>{p.x=Math.abs(p.x)*+side.value});
  line.append('Position',side);by('prop-edit').append(line);
  const minimum=()=>Math.ceil((7+p.size*project.models[p.model][1])*10)/10;
  slider('prop-edit','at','First appearance',[0,159],()=>p.at,n=>p.at=n,' m',.5);
  slider('prop-edit','x','Distance from centre',[minimum(),45],()=>Math.abs(p.x),n=>p.x=n*Math.sign(p.x),' m',.1);
  slider('prop-edit','size','Scale',[.25,1.8],()=>p.size,n=>{
    p.size=n;
    p.x=Math.sign(p.x)*Math.max(Math.abs(p.x),minimum());
    by('x').min=minimum();by('x').value=Math.abs(p.x);by('x-value').textContent=Math.abs(p.x).toFixed(1)+' m';
  },'×');
  slider('prop-edit','yaw','Rotation',[-180,180],()=>p.yaw,n=>p.yaw=n,'°',1);
  slider('prop-edit','repeat','Repeat every',[48,512],()=>p.repeat,n=>p.repeat=n,' m',1);
}
function form(){
  by('scene').value=i;by('index').textContent=String(i+1).padStart(2,'0')+' / '+draft.length;
  for(const k of ['beam','sky','ridgeTint'])by(k).value='#'+current()[k];
  by('horizon').value=current().horizon;
  by('lighting').replaceChildren();by('terrain').replaceChildren();
  for(const [key,label] of Object.entries({sun:'Sun strength',bearing:'Sun angle',mist:'Mist',canopy:'Canopy shade',
      height:'Horizon height',ridgeRelief:'Hillside relief',ridgeDetail:'Hillside detail',growth:'Ground cover size',wind:'Wind'})){
    slider(['height','ridgeRelief','ridgeDetail','growth','wind'].includes(key)?'terrain':'lighting',key,label,project.bounds[key],()=>current()[key],
      v=>current()[key]=v,key==='bearing'?'°':key==='ridgeRelief'?' m':'',key==='bearing'?1:key==='height'?.001:key==='ridgeRelief'?.5:.01);
  }
  by('balance').replaceChildren();by('journal-view').value=current().view;
  ['Red','Green','Blue'].forEach((label,k)=>slider('balance','key-'+k,label,[.3,2],()=>current().key[k],
    v=>current().key[k]=v,'×'));
  propEditor();Objects.form();state();
}
function launch(){
  loaded=false;show('loading',true);by('game').src='/preview';state('Loading game…');
}
async function save(){
  if(Files.active)return Files.save();
  if(!changed()||!project.write||busy)return;
  if(Files.sceneDraft())return error('A raw landscapes.js draft is open. Discard it in Project before saving scenes.');
  const snapshot=copy(draft);busy=true;state('Saving…');error('');
  try{
    const reply=await request('/save',{scenes:snapshot,revision:project.revision});
    project.revision=reply.revision;project.stamp=reply.stamp;project.scenes=snapshot;
    compare=false;Files.invalidateScene();render(null,false);
  }catch(e){error(e.message)}
  finally{busy=false;state()}
}
function watchPreview(){
  if(!loaded)return;
  const s=studio()?.status();
  if(!s)return;
  show('loading',s.id!==i||!s.ready);
  if(!s.ready)return;
  if(document.activeElement!==by('clock'))by('clock').value=Math.floor(s.clock);
  by('hour').textContent=timeTitle(+by('clock').value);
  by('budget').textContent=s.width+' × '+s.height+'  ·  '+num(s.draws||0)+' draws  ·  '+num(s.triangles||0)+' triangles';
}
async function start(){
  project=await request('/scenes');draft=copy(project.scenes);
  for(const [id,s] of draft.entries())by('scene').add(new Option(s.name,id));
  for(const [key,[name]] of Object.entries(project.models))by('catalog').add(new Option(name,key));
  by('scene').onchange=()=>navigate(+by('scene').value);
  click('next',()=>navigate(i+1));click('prev',()=>navigate(i-1));
  for(const id of ['style','objects','models'])click(id,()=>selectTab(id));
  by('journal-view').onchange=()=>update('',()=>current().view=by('journal-view').value);
  Objects.init();Files.init();
  click('add',()=>{
    if(current().props.length>=4)return;
    const model=by('catalog').value;
    update('',()=>{
      const k=current().props.length;
      const x=Math.ceil(8+project.models[model][1]);
      current().props.push({model,at:18+k*6,x:k%2?x:-x,repeat:96,size:1,yaw:0});
      chosen=k;
    },true);
  });
  for(const k of ['beam','sky','ridgeTint']){
    by(k).oninput=()=>update(k,()=>current()[k]=by(k).value.slice(1));
    by(k).onchange=()=>{changeKey=''};
  }
  by('horizon').onchange=()=>update('',()=>current().horizon=+by('horizon').value);
  click('save',save);click('undo',()=>restore(before,after));click('redo',()=>restore(after,before));
  click('reset',reset);click('restart',launch);
  click('compare',()=>{compare=!compare;state();render(null,false)});
  by('camera').onchange=()=>render(by('camera').value);
  click('reset-camera',()=>render(by('camera').value));
  click('live',()=>{
    frozen=!frozen;by('live').textContent=frozen?'Play':'Freeze';press('live',!frozen);
    render(null,false);
  });
  by('ball').onchange=()=>render(null,false);
  by('clock').oninput=()=>render();
  click('photo',()=>{
    const url=studio()?.photo();if(!url)return;
    const a=document.createElement('a');a.href=url;
    a.download=current().name.replace(/ /g,'-')+'.jpg';a.click();
  });
  click('close',async()=>{
    if((changed()||Files.dirty())&&!confirm('Discard unsaved changes and close the workshop?'))return;
    Files.shutdown();closed=true;clearInterval(watch);loaded=false;
    await request('/close',{});by('game').src='about:blank';
    by('scenes').inert=true;document.querySelector('header').inert=true;
    by('loading').textContent='Workshop closed. You can close this tab.';show('loading',true);state('Offline');
  });
  addEventListener('message',e=>{
    if(e.origin!==location.origin||e.source!==by('game').contentWindow)return;
    if(e.data==='workshop-ready'){loaded=true;Objects.ready();state();render(by('camera').value)}
    if(e.data==='workshop-focus')by('scene').focus();
    for(const action of ['save','undo','redo'])if(e.data==='workshop-'+action)by(action).click();
  });
  addEventListener('keydown',e=>{
    if(!e.ctrlKey&&!e.metaKey)return;
    if(by('play-box').open||by('feature-box').open)return;
    if(e.code==='KeyS'){e.preventDefault();save()}
    if(Files.active)return;
    if(e.code==='KeyZ'){e.preventDefault();by(e.shiftKey?'redo':'undo').click()}
    if(e.code==='KeyY'){e.preventDefault();by('redo').click()}
  });
  addEventListener('beforeunload',e=>{if(!closed&&(changed()||Files.dirty())){e.preventDefault();e.returnValue=''}});
  form();launch();setInterval(watchPreview,165);
  watch=setInterval(async()=>{
    try{
      const data=await request('/status');
      if(!busy&&!Files.active&&loaded&&data.stamp!==project.stamp){
        const fresh=await request('/scenes');
        if(busy)return;
        if(fresh.revision!==project.revision){
          if(changed()){
            state('Newer source on disk');
            error('Your draft is still here. Reload this tab to discard it and load the newer source.');
            return;
          }
          project=fresh;draft=copy(project.scenes);Files.invalidateScene();before=[];after=[];changeKey='';
          form();
        }
        project.stamp=fresh.stamp;
        launch();
      }
    }catch{state('Disconnected')}
  },2300);
}
start().catch(e=>{by('state').textContent='Cannot load';error(e.message)});
