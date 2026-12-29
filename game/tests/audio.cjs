const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

class Param {
  constructor(value = 0) { this.value = value; }
  setTargetAtTime(value) { this.value = value; }
}
class Node {
  gain = new Param();
  frequency = new Param();
  Q = new Param();
  playbackRate = new Param(1);
  connect(node) { return node; }
  disconnect() {}
  start() { this.started = true; }
  stop() { this.stopped = true; this.onended?.(); }
}
class Context {
  state = "suspended";
  currentTime = 0;
  sampleRate = 1000;
  destination = new Node();
  async resume() { this.state = "running"; }
  async suspend() { this.state = "suspended"; }
  createGain() { return new Node(); }
  createBiquadFilter() { return new Node(); }
  createBufferSource() { return new Node(); }
  createBuffer(channels, len, rate) {
    const data = new Float32Array(len);
    return {duration: len / rate, getChannelData: () => data};
  }
  async decodeAudioData(bytes) { return {sample: new Uint8Array(bytes)[0]}; }
}

(async () => {
  const game = {AudioContext: Context, atob, UNDERBOUGH_SOUND: {
    music: "MQ==", start: "Mg==", branch: "Mw==", hollow: "NA==", land: "NQ==", finish: "Ng=="
  }};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../src/sound.js"), "utf8"), game);
  const s = new game.ForestSound();
  assert.equal(s.ctx, null, "title does not create audio context");
  s.setRun(true);
  assert.equal(await s.start(), true);
  await s.startClipReady;
  const first = s.musicSource;
  assert.ok(first.voice.started && first.voice.loop);
  assert.equal(first.voice.buffer.sample, 49);
  s.hit("start");
  assert.equal([...s.live].at(-1).buffer.sample, 50);
  s.update(0.1, {speed: 33, fall: 1});
  assert.ok(Math.abs(first.gain.gain.value - 0.83*0.79) < 1e-8);
  s.mute(true);
  assert.equal(s.master.gain.value, 0);
  s.mute(false);
  s.suspend(true);
  assert.equal(s.ctx.state, "suspended");
  assert.ok(!first.voice.stopped, "pausing preserves the loop position");
  s.suspend(false);
  await s.start();
  assert.equal(s.musicSource, first, "resuming does not stack a second loop");
  s.hit("land");
  assert.equal([...s.live].at(-1).buffer.sample, 53);
  s.setRun(false);
  assert.ok(first.voice.stopped && !s.musicSource);
  s.hit("finish");
  assert.equal([...s.live].at(-1).buffer.sample, 54);
  s.reset();
  assert.equal(s.live.size, 0);
  s.setRun(true);
  assert.notEqual(s.musicSource, first);
  assert.equal(s.musicSource.voice.buffer, first.voice.buffer, "retry reuses decoded soundtrack");
  s.clips.delete("land");
  s.hit("land");
  assert.ok([...s.live].at(-1).buffer.getChannelData, "fallback landing still plays");
  const played=[];
  s.play=(...args)=>{played.push(args);};
  s.dripIn=0;
  s.update(0.1,{speed:19,rain:.8});
  const rainfall=s.lanes.rain.gain.gain.value;
  assert.ok(Math.abs(rainfall-.8*.19*.48)<1e-10,"rain loop amplitude is 0.48× before the master");
  assert.ok(Math.abs(played.find(v=>v[0]==="drip")[1]-(.085+.8*.12)*.48)<1e-10,"rain-only droplets use the same attenuation");
  s.dripIn=0;played.length=0;
  s.update(0.1,{speed:19,fall:.4,rain:0});
  assert.equal(s.lanes.rain.gain.gain.value,0,"cave wind and drips without outdoor rain");
  assert.ok(Math.abs(played.find(v=>v[0]==="drip")[1]-.085*(1-(.1/2.1)*.52))<1e-10,"pure rock drips keep the original gain");
  const cues = ["bird-backyard-pips","bird-backyard-trill","bird-woodland-whistle","bird-woodland-twitter",
    "bird-woodland-answer","bird-woodland-single","bird-fontainebleau-wren","bird-fontainebleau-chatter"];
  for (const key of cues) s.clips.set(key, {key, duration: 2});
  const picks = [];
  for (let i=0; i<16; i++) picks.push(s.chooseBirdClip().key);
  assert.equal(new Set(picks.slice(0,8)).size,8);
  assert.equal(new Set(picks.slice(8)).size,8);
  assert.notEqual(picks[7],picks[8],"shuffle avoids immediate repeats across cycles");
  s.reset();
  assert.ok(s.birdIn>=6 && s.birdIn<=11);
  const state={speed:8,biomeSound:[1,1,1.3,1]};
  s.birdIn=0;
  played.length=0;
  s.update(0.1,state);
  assert.ok(played.find(v=>v[0]==="bird")[3].key.startsWith("bird-"));
  assert.ok(s.birdIn >= 8 + 2/.97, "at least eight quiet seconds after a clip");
  assert.ok(s.lanes.wood.gain.gain.value <= .39*.42, "rolling wood attenuated");
  assert.ok(s.lanes.grain.gain.gain.value <= .048*.42, "rolling texture attenuated");
  s.birdIn=0; played.length=0;
  s.update(0.1,{...state,fall:.8});
  assert.equal(played.filter(v=>v[0]==="bird").length,0,"no calls in shafts");
  assert.ok(s.birdIn>=5,"no call queued at exit");
  s.birdIn=0; played.length=0;
  s.update(0.1,{...state,night:1});
  assert.equal(played.filter(v=>v[0]==="bird").length,0,"no daytime calls at night");
  for (const key of cues) s.clips.delete(key);
  s.birdBag.length=0; s.birdIn=0;
  s.update(0.1,state);
  assert.equal(played.find(v=>v[0]==="bird")[3],null,"decode fallback still works");
  console.log("Audio: contact attenuation, eight nonrepeating field cues, quiet gaps, location gates, fallback, and playback controls pass.");
})().catch(err => { console.error(err); process.exitCode = 1; });
