const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const scheduled = [];
let decodes = 0;
const input = Buffer.from([1, 0, 3]).toString("base64");
const param = () => ({
  value: 0,
  setTargetAtTime(v) { this.value = v; },
  setValueCurveAtTime(values, start, duration) { this.ramp = {values, start, duration}; },
});
const node = () => ({ connect(dst) { return dst; }, disconnect() {}, gain: param(), frequency: param(), Q: param() });
class Context {
  constructor() { this.state = "suspended"; this.currentTime = 0; this.sampleRate = 100; this.destination = {}; }
  createGain() { return node(); }
  createBiquadFilter() { return node(); }
  createBuffer(_channels, len, rate) { const data = new Float32Array(len); return { duration: len/rate, getChannelData: () => data }; }
  createBufferSource() { return {...node(), playbackRate: param(), start() {}, stop(t) { scheduled.push(t); }}; }
  async decodeAudioData(bytes) { ++decodes; await Promise.resolve(); if (new Uint8Array(bytes)[0] === 255) throw Error("corrupt"); return {duration:1}; }
  async resume() { this.state = "running"; }
  async suspend() { this.state = "suspended"; }
}
vm.runInThisContext(fs.readFileSync(require("node:path").join(__dirname, "../src/sound.js"), "utf8"));
globalThis.AudioContext = Context;
globalThis.UNDERBOUGH_SOUND = Object.fromEntries(["menu-music","music","race-ambient","race-first-light","start","land"].map(k=>[k,input]));
const drain = () => new Promise(resolve => setImmediate(resolve));
(async () => {
  const audio = new globalThis.ForestSound();
  audio.setMenu(true);
  assert.equal(audio.ctx, null, "title state does not request autoplay");
  assert.equal(await audio.start(), true);
  await drain();
  assert.equal(audio.musicSource.key, "menu-music");
  assert.ok(audio.musicSource.voice.loop);
  assert.equal(audio.musicSource.gain.gain.value, 0.72);
  assert.equal(decodes, 3, "only menu and two SFX decoded");
  audio.reset(); audio.setRun(true, true);
  await drain();
  assert.equal(audio.musicSource.key, "race-ambient");
  assert.ok(scheduled.includes(0.30), "previous menu voice fades and stops");
  audio.update(.1,{fall:.5,speed:30});
  assert.ok(audio.musicSource.gain.gain.value < .70 && audio.musicSource.gain.gain.value > .60);
  const originalVoice = audio.musicSource.voice;
  audio.suspend(true); await drain();
  assert.equal(audio.ctx.state, "suspended");
  audio.suspend(false); await drain();
  assert.equal(audio.musicSource.voice, originalVoice, "resuming does not recreate music voice");
  audio.mute(true); assert.equal(audio.master.gain.value, 0);
  audio.mute(false); assert.equal(audio.master.gain.value, .7);
  audio.reset(); audio.setRun(true, true); await drain();
  assert.equal(audio.musicSource.key, "race-first-light");
  assert.equal([...audio.clips.keys()].filter(k=>k==="music"||k.includes("-")).length,2,"decoded music cache bounded");
  audio.reset(); audio.setRun(true); await drain();
  assert.equal(audio.musicSource.key, "music");
  audio.setRun(false);
  assert.equal(audio.musicSource,null,"finish fades race music");
  audio.reset(); audio.setMenu(true); await drain();
  assert.equal(audio.musicSource.key,"menu-music");
  assert.equal(audio.live.size, 0);

  // Skip absent local slots, including the default opener, over a full rotation.
  const bundled = new ForestSound();
  bundled.setRun(true);
  await bundled.start(); await drain();
  assert.equal(bundled.musicSource.key, "music");
  for (const key of ["race-ambient", "race-first-light", "music"]) {
    const previous = bundled.musicSource;
    bundled.ctx.currentTime = previous.prepareAt + .1;
    bundled.update(.1, {speed:20}); await drain();
    bundled.ctx.currentTime = previous.changeAt;
    bundled.update(.1, {speed:20});
    assert.equal(bundled.musicSource.key, key);
    assert.equal(bundled.tail.voice, previous.voice);
  }
  bundled.setRun(false);

  globalThis.UNDERBOUGH_SOUND["race-ambient"] = "/w==";
  const failing = new globalThis.ForestSound();
  failing.setRun(true,true);
  await failing.start(); await drain();
  assert.equal(failing.musicSource.key,"music","invalid track falls back to original loop");

  const playlist = ["sun-through-ferns","race-ambient","the-glass-current","race-first-light","the-amber-mile","music"];
  globalThis.UNDERBOUGH_SOUND = Object.fromEntries([...playlist,"menu-music"].map(key=>[key,input]));
  const ride = new ForestSound(), heard = [];
  ride.onTrack = key => heard.push(key);
  ride.setRun(true);
  await ride.start(); await drain();
  const tick = time => { ride.ctx.currentTime = time; ride.update(.1,{speed:20}); };
  assert.equal(ride.clips.size, 1, "only the opening track decoded");
  for (const [index,key] of playlist.entries()) {
    const old = ride.musicSource, next = playlist[(index+1)%playlist.length];
    assert.equal(old.key, key);
    assert(old.changeAt - old.start > 55, "short recordings get several loops");
    tick(old.prepareAt - .1);
    assert(!ride.clipLoads.has(next));
    if (!index) {
      ride.mute(true); tick(old.prepareAt); await drain();
      assert(!ride.clips.has(next), "no speculative decoding while muted");
      ride.mute(false);
    }
    tick(old.prepareAt + .1); await drain();
    assert(ride.clips.has(next) && ride.clips.has(key) && ride.clips.size === 2);
    if (!index) {
      ride.suspend(true); await drain(); tick(old.changeAt);
      assert.equal(ride.musicSource, old);
      ride.suspend(false); await drain();
    }
    tick(old.changeAt);
    assert.equal(ride.musicSource.key, next);
    const fadeIn = ride.musicSource.mix.gain.ramp, fadeOut = old.mix.gain.ramp;
    assert.equal(fadeIn.duration, 7);
    assert.equal(fadeIn.start, fadeOut.start);
    assert.equal(scheduled.at(-1), fadeIn.start + fadeIn.duration);
    assert.equal(fadeIn.values[0],0);
    assert.equal(fadeIn.values.at(-1),1);
    fadeIn.values.forEach((v,i)=>assert(Math.abs(v*v+fadeOut.values[i]**2-1)<1e-6));
    ride.ctx.currentTime += 1; ride.update(.1,{speed:20,fall:1});
    assert.equal(ride.musicSource.mix.gain.ramp, fadeIn, "hollow mix leaves envelope alone");
    assert.equal(ride.tail.voice, old.voice);
  }
  assert.deepEqual(heard, [...playlist,playlist[0]], "one continuous rotation without silent handoffs");
  const interruptedAt = ride.ctx.currentTime;
  ride.reset(); ride.setRun(true); await drain();
  assert(ride.musicSource.start >= interruptedAt+.016, "a retry retires the oldest overlapping voice");
  assert.equal(ride.musicSource.key, playlist[1]);
  // Skip one failed preload without stopping or returning to the first song.
  globalThis.UNDERBOUGH_SOUND[playlist[2]] = "/w==";
  const held = ride.musicSource;
  tick(held.prepareAt); await drain();
  assert(ride.failedClips.has(playlist[2]));
  tick(held.changeAt); await drain();
  assert.equal(ride.musicSource, held);
  tick(held.changeAt + .1);
  assert.equal(ride.musicSource.key, playlist[3]);

  // Hosted songs and offline APK assets both use the same local URLs.
  const listeners = new Set(), timers = new Set(), requests = [];
  let outage = true;
  const media = {
    AudioContext:Context, atob, navigator:{onLine:false},
    UNDERBOUGH_SOUND:Object.fromEntries(playlist.map((key,i)=>[key,"/media/"+String(i).repeat(32)+".mp3"])),
    addEventListener(type,fn){assert.equal(type,"online");listeners.add(fn);},
    removeEventListener(type,fn){assert.equal(type,"online");listeners.delete(fn);},
    setTimeout(fn){timers.add(fn);return fn;},
    clearTimeout(fn){timers.delete(fn);},
    async fetch(url) {
      requests.push(url);
      if(outage&&requests.length===1)throw Error("connection lost");
      return {ok:!outage,arrayBuffer:async()=>new Uint8Array([1]).buffer};
    }
  };
  vm.runInNewContext(fs.readFileSync(require("node:path").join(__dirname, "../src/sound.js"), "utf8"),media);
  const hosted = new media.ForestSound();
  hosted.mute(true);await hosted.start(false);hosted.setRun(true);await drain();
  assert.equal(requests.length,0,"no music fetch while muted");
  hosted.mute(false);await drain();
  assert.equal(requests.length,1,"do not exhaust the rotation on a network failure");
  assert.equal(listeners.size,1);assert.equal(timers.size,1);
  [...timers][0]();await drain();
  assert.equal(requests.length,2);assert.equal(listeners.size,1);assert.equal(timers.size,0);
  assert.equal(hosted.failedClips.size,0,"a failed fetch does not mark a codec failure");
  outage=false;[...listeners][0]();await drain();
  assert.equal(hosted.musicSource.key,playlist[0],"retry on reconnect, regardless of navigator.onLine");
  assert.equal(listeners.size,0);
  const playing=hosted.musicSource;
  outage=true;hosted.advanceMusic(playing.prepareAt);await drain();
  hosted.advanceMusic(playing.changeAt);assert.equal(hosted.musicSource,playing);
  outage=false;await hosted.start();hosted.advanceMusic(playing.changeAt);await drain();
  hosted.advanceMusic(playing.changeAt+.1);
  assert.equal(hosted.musicSource.key,playlist[1],"resume the intended rotation on explicit start");
  assert.equal(listeners.size+timers.size,0);

  // A fresh checkout contains no recordings. Exercise both live synthesis
  // and the Workshop's separate offline context without reading any assets.
  vm.runInThisContext(fs.readFileSync(require("node:path").join(__dirname, "../src/habitat-audio.js"), "utf8"));
  const config = {voice:0,volume:1,pitch:0,decay:1};
  globalThis.U_SCENES = [{objects:{branch:config,leaf:config,puddle:config,hole:config,land:config}}];
  globalThis.UNDERBOUGH_SOUND = {};
  globalThis.UNDERBOUGH_FOLEY = null;
  const bare = new ForestSound(), before = decodes;
  bare.setRun(true);
  assert(await bare.start());
  bare.update(.1,{speed:20});
  assert.equal(bare.musicSource,null);
  assert.equal(decodes,before);
  for (const name of ["branch","leaf","slick","hollow","land","splash","start","finish"]) bare.hit(name);
  assert.equal(bare.live.size,8);
  assert([...bare.live].every(node => node.buffer.getChannelData(0).some(v => v !== 0)));
  assert(UHabitatAudio.voice({ctx:new Context()},"branch",config).buffer.duration > 0);

  // A single optional cut can cover both variants without a roll or other WAVs.
  globalThis.UNDERBOUGH_FOLEY = {log:Buffer.alloc(400,60).toString("base64")};
  const partial = new ForestSound();
  assert(await partial.start());
  assert.equal(UHabitatAudio.recorded(partial,"roll"),null);
  for (const variant of [0,1]) {
    const take = UHabitatAudio.voice(partial,"branch",config,.72,variant,false);
    assert(take.buffer.getChannelData(0).some(v => v !== 0));
  }
  partial.hit("land");
  assert.equal(partial.live.size,1);
  console.log("Generated audio, partial sound packs, playlists, pause, mute, retry, cache, failure recovery and finish verified.");
})().catch(err=>{console.error(err);process.exit(1);});
