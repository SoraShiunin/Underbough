// Deterministic Web Audio controls. Rendered levels need a real Web Audio context.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const param = () => ({ value: 0, setTargetAtTime(v,t,tc) {
  assert(Number.isFinite(v) && t >= 0 && tc > 0);
  this.value = v; this.tc = tc;
}});
const node = () => ({gain:param(), frequency:param(), Q:param(), playbackRate:param(),
  start(){}, stop(){this.onended?.();}, disconnect(){}, connect(dst){return dst;}});
class Context {
  currentTime = 0;
  sampleRate = 24000;
  state = 'running';
  destination = node();
  createGain = node;
  createBiquadFilter = node;
  createBufferSource = node;
  createBuffer(n,length,sampleRate) {
    const channels = Array.from({length:n},()=>new Float32Array(length));
    return {getChannelData:c=>channels[c], numberOfChannels:n, length, sampleRate, duration:length/sampleRate};
  }
  async decodeAudioData(bytes) {
    if (new Uint8Array(bytes)[0]===255) throw Error('unreadable track');
    const buffer=this.createBuffer(2,24000,24000);
    for(let i=0;i<2;i++) {
      const data=buffer.getChannelData(i);
      data.fill(i===0 ? .3 : -.4,0,12000);
      data.fill(i===0 ? -.4 : .3,12000);
    }
    return buffer;
  }
}
const game=require('./blood-host.cjs').context({AudioContext:Context,atob});
for (const name of ['route','biomes','weather','sound']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'),game);
}
vm.runInContext('Math.random=stream(2872);this.palette=BIOMES;this.birdKeys=BIRD_FIELD_CUES',game);
const valid='MQ==', broken='/w==';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
  game.UNDERBOUGH_SOUND={'menu-music':broken,music:broken,'race-ambient':valid,finish:valid};
  const s=new game.ForestSound();
  s.setMenu(true);
  assert(!s.ctx,'no context before an explicit gesture');
  assert(await s.start()); await settle();
  assert.equal(s.musicSource.key,'race-ambient','fallback continues past the first broken song');
  assert.equal(s.clipLoads.size,0);
  const old=s.musicSource.voice;
  assert.equal(old.loopStart,.008);
  for(let i=0;i<2;i++){
    const data=old.buffer.getChannelData(i);
    assert.equal(data.at(-1),data[Math.round(old.loopStart*old.buffer.sampleRate)-1]);
    assert.equal(Math.abs(s.clips.get('finish').getChannelData(i)[0]),0);
  }
  s.reset(); s.setRun(true);
  assert.equal(s.musicSource.voice.buffer,old.buffer,'loop conditioning survives a cache hit');
  const lanes=Object.values(s.lanes);
  assert.equal(new Set(lanes.map(l=>l.source.buffer)).size,1,'one shared procedural buffer');
  assert.equal(new Set(lanes.map(l=>l.source.playbackRate.value)).size,4,'independent rates');
  assert.equal(s.lanes.rain.filter.type,'bandpass');
  s.age=7200;
  const phase=s.rollPhase;
  s.update(.05,{speed:37,rain:.8});
  assert(Math.abs(s.rollPhase-phase-.8)<1e-8,'long-run contact pulse follows actual speed');
  const openRain=s.lanes.rain.filter.frequency.value;
  s.hit('branch'); s.update(.05,{air:1,speed:30});
  assert.equal(s.lanes.wood.gain.gain.value,0);
  assert.equal(s.fallSeconds,0,'hopping is not a descent');
  s.birdIn=.01; s.hit('hollow'); s.update(.05,{speed:30,air:1,fall:1,rain:.8});
  assert(s.birdIn>5,'entry cue is not masked by a new bird call');
  assert(s.lanes.rain.filter.frequency.value<openRain*.55);
  const retreat=s.lanes.rain.gain.gain.tc;
  s.update(.05,{speed:30,air:0,fall:0,rain:.8});
  assert(s.lanes.rain.gain.gain.tc>retreat,'rain opens more slowly on the landing');
  assert(s.lanes.wood.gain.gain.value>0);
  s.reset(); s.setRun(true);
  s.birdIn=.1;
  s.passageApproach(-.6,35);
  assert.equal(s.birdIn,.1,'no duck or delay when the creak is not available');
  s.clips.set('redwood-passage-creak',{duration:.94});
  s.passageApproach(-.6,35);
  s.update(.1,{speed:30});
  const underRoot=s.birds.gain.value;
  assert(s.birdIn>2);
  s.ctx.currentTime=1;
  s.update(.1,{speed:30});
  assert(s.birds.gain.value>underRoot*2,'other calls recover after the creak');
  const fallback={};
  s.play=(kind,volume)=>{fallback[kind]=volume;};
  for(const key of ['branch','hollow','land'])s.hit(key,1);
  assert(fallback.branch<.2 && fallback.hollow<.3 && fallback.land<.25,'soften missing recordings');
  s.reset(); s.setRun(true);
  for(const key of game.birdKeys)s.clips.set(key,{duration:1,key});
  const calls=[];
  s.play=(kind,volume,pan,clip)=>{
    if(kind!=='bird')return;
    assert(Math.abs(pan)<=1 && volume>0 && volume<1);
    calls.push({at:s.ctx.currentTime,key:clip.key});
  };
  for(const gate of [{night:1},{rain:.8},{fall:.8},{biomeSound:[.68,.64,0,.91]}]){
    s.birdIn=0;
    s.update(.1,{speed:20,...gate});
    assert.equal(calls.length,0);
    assert(s.birdIn>=5);
  }
  for(const biome of game.palette){
    for(let i=0;i<1200;i++){
      s.ctx.currentTime+=.1;
      s.update(.1,{speed:32,biomeSound:biome.sound});
    }
  }
  assert(calls.length>32);
  for(let i=1;i<calls.length;i++){
    assert.notEqual(calls[i].key,calls[i-1].key);
    assert(calls[i].at-calls[i-1].at>=14,'one-second sample plus 13 quiet seconds');
  }
  for(let i=0;i+8<=calls.length;i+=8)
    assert.equal(new Set(calls.slice(i,i+8).map(c=>c.key)).size,8);
  game.UNDERBOUGH_SOUND={'menu-music':broken,music:broken,'race-ambient':broken,'race-first-light':broken};
  const silent=new game.ForestSound();
  silent.setMenu(true); assert(await silent.start()); await settle();
  assert.equal(silent.musicSource,null);
  assert.equal(silent.clipLoads.size,0,'finite retries when all four fail');
  assert.equal(silent.failedClips.size,4);
  game.UNDERBOUGH_SOUND={'menu-music':valid,music:broken,'race-ambient':broken,'race-first-light':broken};
  const backup=new game.ForestSound();
  backup.setRun(true);assert(await backup.start());await settle();
  assert.equal(backup.musicSource.key,'menu-music','last compatible music survives');
  // Model non-instant onended: one fade is fine but three songs should never sound together.
  class Clocked extends Context {
    createBufferSource = () => ({...node(),start(t){this.began=t;},stop(t){this.ended=t;}});
  }
  game.AudioContext=Clocked;
  game.UNDERBOUGH_SOUND={'menu-music':valid,music:valid,'race-ambient':valid};
  const quick=new game.ForestSound();
  quick.setMenu(true);assert(await quick.start());await settle();
  const first=quick.musicSource.voice;
  quick.ctx.currentTime=.1;quick.setRun(true);await settle();
  quick.ctx.currentTime=.11;quick.setMenu(true);await settle();
  const deferred=quick.musicSource.voice;
  assert(first.ended<=deferred.began && deferred.began>.11,'oldest tail clears before third voice');
  quick.ctx.currentTime=.115;quick.setRun(true);await settle();
  assert(deferred.ended<=deferred.began,'cancel an attack if the player changes mode again');
  assert(quick.musicSource.voice.began>=first.ended && quick.musicSource.voice.began<=.131);
  console.log('Audio landscape: stereo loop joins, decode failures, independent beds, hops, shaft/rain recovery and spaced calls in all '+game.palette.length+' biomes passed.');
})().catch(err=>{console.error(err);process.exitCode=1;});
