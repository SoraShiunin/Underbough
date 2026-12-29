/* Recorded ball and obstacle sounds over the reactive weather and music bed. */
// Keep the level of the score consistent over the rolling and wind sounds.
const FOREST_MUSIC = Object.freeze({
  "menu-music": 0.72, music: 0.83, "race-ambient": 0.70, "race-first-light": 0.68,
  "sun-through-ferns": 0.75, "the-glass-current": 0.75, "the-amber-mile": 0.75,
});
const FOREST_RUN_ROTATION = Object.freeze([
  "music", "sun-through-ferns", "race-ambient", "the-glass-current", "race-first-light", "the-amber-mile",
]);
const MUSIC_FADE_SECONDS = 7, MUSIC_PRELOAD_SECONDS = 12;
// Equal power through the middle of the overlap, scheduled on the audio clock.
const MUSIC_IN = Float32Array.from({length: 65}, (_, i) => Math.sin(i * Math.PI / 128));
const MUSIC_OUT = MUSIC_IN.slice().reverse();
const ROLL_GAIN_SCALE = 0.29; // Keep the rolling contact under the score, even at full throttle.
const BIRD_FIELD_CUES = Object.freeze([
  "bird-backyard-pips", "bird-backyard-trill", "bird-woodland-whistle", "bird-woodland-twitter",
  "bird-woodland-answer", "bird-woodland-single", "bird-fontainebleau-wren", "bird-fontainebleau-chatter",
]);
const RAIN_GAIN_SCALE = 0.48; // -6.4 dB; leave music, wind and shaft drips alone.
// [recording, generated substitute]. A missing decode must not make a branch
// or a landing suddenly much louder than its recorded counterpart.
const FOREST_IMPACTS = Object.freeze({
  start: [0.63, 0.66], branch: [0.72, 0.23], hollow: [0.68, 0.37],
  land: [0.71, 0.29], finish: [0.72, 0.46],
});
class MusicFetchError extends Error {}

class ForestSound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.paused = false;
    this.live = new Set();
    this.buffers = new Map();
    this.clips = new Map();
    this.musicSource = null;
    this.loopStart = new WeakMap();
    this.clipLoads = new Map();
    this.failedClips = new Set();
    this.deferredSongs = new Set();
    this.menuAudio = false;
    this.runAudio = false;
    this.raceTrack = null;
    this.lanes = {};
    this.birdBag = [];
    this.lastBird = null;
    this.reset();
  }

  async start(prepareTrial) {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return false;
    try {
      if (!this.ctx) {
        this.ctx = new Context();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted || this.paused ? 0 : 0.7;
        const protection = this.ctx.createDynamicsCompressor?.();
        if (protection) {
          protection.threshold.value = -5;
          protection.knee.value = 6;
          protection.ratio.value = 8;
          protection.attack.value = 0.004;
          protection.release.value = 0.12;
          this.master.connect(protection).connect(this.ctx.destination);
        } else this.master.connect(this.ctx.destination);
        this.birds = this.ctx.createGain();
        this.birds.gain.value = 0;
        this.birds.connect(this.master);
        // A shared bed at four different rates avoids a synchronized, audible loop.
        // Unlike a one-shot, white noise needs no dip to silence at its join.
        const noise = this.makeBuffer(3.41, () => Math.random() * 2 - 1, true);
        // A crossfaded recording of a rolling ball supplies the body. The
        // existing grain lane supplies the surface and shares the same stop.
        const roll = globalThis.UNDERBOUGH_FOLEY?.roll ? UHabitatAudio.recorded(this, "roll") : noise;
        this.lanes.wood = this.makeLane(roll, "lowpass", 190, 0.68, 0.93);
        this.lanes.grain = this.makeLane(noise, "bandpass", 650, 1.1, 0.82);
        this.lanes.wind = this.makeLane(noise, "bandpass", 460, 0.62, 0.88);
        this.lanes.rain = this.makeLane(noise, "bandpass", 1720, 0.65, 1);
      }
      if (!this.paused && this.ctx.state !== "running") await this.ctx.resume();
      if (this.ctx.state === "running") {
        this.loadClips();
        if (!this.muted) {
          this.retriedSong = false;
          this.retryMusic?.();
        }
        // Queue the intended song during preparation, before the first
        // motion frame. Do not advance the rotation until the ride starts.
        if (!this.muted && typeof prepareTrial === 'boolean' && !this.runAudio && !this.menuAudio)
          void this.loadClip(this.nextRunTrack(prepareTrial));
        this.syncMusic();
      }
      return this.ctx.state === "running";
    } catch {
      return false;
    }
  }

  loadClips() {
    if (this.loadStarted) return;
    this.loadStarted = true;
    this.clipSources = globalThis.UNDERBOUGH_SOUND || {};
    for (const cue of Object.keys(this.clipSources)) {
      if (Object.hasOwn(FOREST_MUSIC, cue)) continue;
      // Local effect MP3s also cover gaps in a partially installed WAV bank.
      const ready = this.loadClip(cue);
      if (cue === "start") this.startClipReady = ready;
    }
  }

  async clipBytes(cue) {
    const source = this.clipSources[cue];
    if (/^\/media\/[0-9a-f]{32}\.mp3$/.test(source)) {
      // Android serves this request from the APK. The browser can retain
      // each song across releases independently of the rest of the game.
      try {
        const res = await fetch(source, {mode: 'same-origin', credentials: 'omit'});
        if (!res.ok) throw Error('Music unavailable');
        return await res.arrayBuffer();
      } catch (issue) {
        throw new MusicFetchError('Music unavailable', {cause: issue});
      }
    }
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(source).buffer;
    const binary = atob(source), bytes = new Uint8Array(binary.length);
    for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }

  deferSong(cue) {
    // Transport may recover. Keep the requested song in the rotation and
    // avoid requesting every other track when the connection drops.
    this.deferredSongs.add(cue);
    if (this.retryMusic) return;
    let timer;
    const retry = this.retryMusic = () => {
      if (this.retryMusic !== retry) return;
      this.retryMusic = null;
      if (timer != null) globalThis.clearTimeout?.(timer);
      globalThis.removeEventListener?.("online", retry);
      if (this.deferredSongs.has(this.musicSource?.next)) this.musicSource.next = null;
      this.deferredSongs.clear();
      this.syncMusic();
    };
    globalThis.addEventListener?.("online", retry, {once:true});
    // One timed retry covers a transient server error. Afterwards wait
    // for a connection change or an explicit start. Android can serve
    // the same URLs from the APK even in airplane mode.
    if (!this.retriedSong) timer = globalThis.setTimeout?.(() => {
      this.retriedSong = true;
      retry();
    }, 2500);
  }

  loadClip(cue) {
    if (this.clips.has(cue)) return Promise.resolve(this.clips.get(cue));
    if (this.clipLoads.has(cue)) return this.clipLoads.get(cue);
    if (!this.clipSources?.[cue] || this.failedClips.has(cue) || this.deferredSongs.has(cue)) return Promise.resolve(null);
    const ready = Promise.resolve().then(() => this.clipBytes(cue)).then(bytes => {
      // Downsample only the long soundtracks in memory. A 128-second stereo
      // track decoded at device rate otherwise occupies ~47 MB on many phones.
      const Offline = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
      if (Object.hasOwn(FOREST_MUSIC,cue) && Offline) {
        try {
          this.musicDecoder ||= new Offline(2,1,24000);
          // decodeAudioData takes ownership. Re-read only on a decoder
          // failure instead of cloning an entire song on every transition.
          return this.musicDecoder.decodeAudioData(bytes)
            .catch(async () => this.ctx.decodeAudioData(await this.clipBytes(cue)));
        } catch {}
      }
      return this.ctx.decodeAudioData(bytes);
    }).then(buffer => {
      this.softenJoin(cue, buffer);
      this.clips.set(cue, buffer);
      if (Object.hasOwn(FOREST_MUSIC, cue)) this.retriedSong = false;
      return buffer;
    }).catch(error => {
      if (error instanceof MusicFetchError) this.deferSong(cue);
      else this.failedClips.add(cue); // Keep generated ambience and gameplay cue fallbacks.
      return null;
    }).then(buffer => {
      this.clipLoads.delete(cue);
      if (Object.hasOwn(FOREST_MUSIC, cue)) {
        this.trimMusicCache();
        this.syncMusic();
      }
      return buffer;
    });
    this.clipLoads.set(cue, ready);
    return ready;
  }

  softenJoin(cue, buffer) {
    // Smooth only decoded samples, once. The last 8 ms of a song blend into its
    // opening 8 ms, so the loop continues at the next sample with no extra voice.
    const loop = Object.hasOwn(FOREST_MUSIC, cue);
    if (!loop && cue !== "finish" && cue !== "start") return;
    const frames = Math.min(Math.floor(buffer.length / 4), Math.round(buffer.sampleRate * (loop ? .008 : .003)));
    if (!(frames > 1)) return;
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < frames; i++) {
        const t = i / (frames - 1);
        const mix = t * t * (3 - 2 * t);
        if (loop) {
          const j = data.length - frames + i;
          data[j] = data[j] * (1 - mix) + data[i] * mix;
        } else data[i] *= mix;
      }
    }
    if (loop) this.loopStart.set(buffer, frames / buffer.sampleRate);
  }

  hasMusic(key) {
    return !!(this.clipSources || globalThis.UNDERBOUGH_SOUND)?.[key] && !this.failedClips.has(key);
  }

  followingTrack(key) {
    const list = FOREST_RUN_ROTATION, index = list.indexOf(key);
    for (let n = 1; n <= list.length; n++) {
      const next = list[(index + n) % list.length];
      if (next !== key && this.hasMusic(next)) return next;
    }
    return null;
  }

  desiredMusic() {
    if (!this.runAudio && !this.menuAudio) return null;
    const cue = this.menuAudio ? "menu-music" : this.raceTrack;
    if (this.hasMusic(cue)) return cue;
    return FOREST_RUN_ROTATION.find(key => this.hasMusic(key)) || (this.hasMusic("menu-music") ? "menu-music" : null);
  }

  trimMusicCache() {
    // At most two decoded soundtracks. Keep the requested/current assets if a
    // previously requested decode finishes after a fast menu/retry transition.
    const cues = [...this.clips.keys()].filter(cue => Object.hasOwn(FOREST_MUSIC, cue));
    const wanted = this.desiredMusic(), playing = this.musicSource;
    const keep = wanted === playing?.key ? playing.next : playing?.key;
    while (cues.length > 2) {
      const i = cues.findIndex(cue => cue !== wanted && cue !== keep);
      if (i < 0) break;
      this.clips.delete(cues.splice(i, 1)[0]);
    }
  }

  setMenu(value) {
    this.menuAudio = !!value;
    if (this.menuAudio) this.runAudio = false;
    this.syncMusic();
  }

  nextRunTrack(isTrial) {
    return this.raceTrack ? this.followingTrack(this.raceTrack) || this.raceTrack :
      (isTrial ? "race-ambient" : "sun-through-ferns");
  }

  setRun(value, isTrial = false) {
    const next = !!value;
    if (next && !this.runAudio) this.raceTrack = this.nextRunTrack(isTrial);
    this.runAudio = next;
    if (next) this.menuAudio = false;
    this.syncMusic();
  }

  fadeMusic() {
    if (!this.musicSource) return;
    const now = this.ctx.currentTime;
    const {voice, gain, start} = this.musicSource;
    this.musicSource = null;
    this.onTrack?.('');
    if (start > now) {
      // A new choice arrived before a deferred voice became audible.
      try { voice.stop(now); } catch {}
      return;
    }
    // Finish → menu → retry can happen within one fade. Gently retire the
    // oldest tail before the new attack, instead of layering three songs.
    if (this.tail && this.tail.until > now) {
      this.nextAttack = Math.min(now + 0.016, this.tail.until);
      this.tail.gain.gain.setTargetAtTime(0, now, 0.0025);
      try { this.tail.voice.stop(this.nextAttack); } catch {}
    }
    this.tail = {voice, gain, until: now + 0.30};
    gain.gain.setTargetAtTime(0, now, 0.055);
    try { voice.stop(now + 0.30); } catch {}
  }

  syncMusic() {
    if (!this.ctx) return;
    const key = this.desiredMusic();
    if (this.musicSource?.key === key) {
      if (this.runAudio) this.raceTrack = key;
      return;
    }
    if (this.musicSource) this.fadeMusic();
    if (!key || this.muted || this.paused || this.ctx.state !== "running" || !this.loadStarted) return;
    const buffer = this.clips.get(key);
    if (!buffer) {
      void this.loadClip(key);
      return;
    }
    this.playMusic(key, buffer);
  }

  advanceMusic(now) {
    const current = this.musicSource;
    if (this.muted || now < current.prepareAt) return;
    if (!current.next || this.failedClips.has(current.next)) {
      current.next = this.followingTrack(current.key);
      if (!current.next) {
        current.prepareAt = Infinity; // A single playable song continues looping.
        return;
      }
      void this.loadClip(current.next);
    }
    if (now < current.changeAt) return;
    const buffer = this.clips.get(current.next);
    // Keep the old recording playing until its replacement has actually decoded.
    if (buffer) this.playMusic(current.next, buffer, current);
  }

  playMusic(key, buffer, previous = null) {
    const voice = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    // Hollow ducking and stop/retry ramps must never replace a scheduled crossfade.
    const mix = this.ctx.createGain();
    gain.gain.value = previous ? FOREST_MUSIC[key] : 0;
    voice.buffer = buffer;
    voice.loop = true;
    voice.loopStart = this.loopStart.get(buffer) || 0;
    voice.connect(gain).connect(mix).connect(this.master);
    voice.onended = () => {
      if (this.tail?.voice === voice) this.tail = null;
      voice.disconnect(); gain.disconnect(); mix.disconnect();
    };
    const start = Math.max(this.ctx.currentTime, this.nextAttack || 0);
    // Let short loops play whole phrases. Leave space for the two piano outros.
    const period = buffer.duration - voice.loopStart;
    const release = key === "race-first-light" ? 7 : key === "music" ? 3 : 0;
    const changeAt = start + Math.ceil(72 / period) * period - release - MUSIC_FADE_SECONDS - 0.25;
    if (previous) {
      const until = start + MUSIC_FADE_SECONDS;
      previous.mix.gain.setValueCurveAtTime(MUSIC_OUT, start, MUSIC_FADE_SECONDS);
      mix.gain.setValueCurveAtTime(MUSIC_IN, start, MUSIC_FADE_SECONDS);
      previous.voice.stop(until);
      this.tail = {voice: previous.voice, gain: previous.gain, key: previous.key, until};
    } else {
      gain.gain.setTargetAtTime(FOREST_MUSIC[key], start, key === "menu-music" ? 0.32 : 0.22);
    }
    if (this.runAudio) this.raceTrack = key;
    this.musicSource = {voice, gain, mix, key, start, changeAt, prepareAt: changeAt - MUSIC_PRELOAD_SECONDS};
    voice.start(start);
    this.onTrack?.(key);
  }

  duckMusic(source, hollow, now) {
    if (source.hollow === hollow) return;
    source.hollow = hollow;
    source.gain.gain.setTargetAtTime(FOREST_MUSIC[source.key] * (1 - hollow * 0.21), now, 0.24);
  }

  makeBuffer(seconds, sample, loop = false) {
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, Math.ceil(rate * seconds), rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = sample(i / rate, i) * (loop ? 1 : Math.min(1, i / 80, (data.length - 1 - i) / 80));
    }
    return buffer;
  }

  makeLane(buffer, type, hz, q, rate) {
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = rate;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = hz;
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(0, Math.random() * buffer.duration);
    return {gain, filter, source};
  }

  mute(value) {
    this.muted = !!value;
    this.setMaster();
    if (!this.muted) this.syncMusic();
  }

  setMaster() {
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(this.muted || this.paused ? 0 : 0.7, this.ctx.currentTime, 0.015);
  }

  suspend(value) {
    this.paused = !!value;
    this.setMaster();
    if (!this.ctx) return;
    if (this.paused) {
      this.stopVoices();
      this.ctx.suspend().catch(() => {});
    } else {
      this.ctx.resume().then(() => this.syncMusic()).catch(() => {});
    }
  }

  stopVoices() {
    for (const voice of this.live) {
      try { voice.stop(); } catch {}
    }
  }

  reset() {
    this.setRun(false);
    this.stopVoices();
    this.age = 0;
    this.rollPhase = 0;
    this.creakUntil = 0;
    this.mixClock = 0;
    this.birdIn = 6 + Math.random() * 5;
    this.dripIn = 0.5;
    this.wetness = 0;
    this.habitat=null;
    this.shoreIn=2.3;
    this.fallSeconds = 0;
    this.airborne = false;
    this.lastHit = Object.create(null);
    if (this.ctx) {
      for (const {gain} of Object.values(this.lanes)) {
        gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.025);
      }
    }
  }

  leaveWood() {
    // A very short fade removes the contact sound without a discontinuity in the waveform.
    for (const lane of [this.lanes.wood, this.lanes.grain]) {
      lane.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.002);
    }
    this.airborne = true;
  }

  chooseBirdClip() {
    // When decoding is pending or unavailable, use a procedural call instead.
    if (!this.birdBag.length) {
      this.birdBag = BIRD_FIELD_CUES.filter(key => this.clips.has(key));
      for (let i = this.birdBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.birdBag[i], this.birdBag[j]] = [this.birdBag[j], this.birdBag[i]];
      }
      const last = this.birdBag.length - 1;
      if (last > 0 && this.birdBag[last] === this.lastBird) {
        [this.birdBag[0], this.birdBag[last]] = [this.birdBag[last], this.birdBag[0]];
      }
    }
    const key = this.birdBag.pop();
    if (!key) return null;
    this.lastBird = key;
    return this.clips.get(key);
  }

  update(dt, state = {}) {
    if (!this.ctx || this.paused || this.ctx.state !== "running") return;
    dt = Math.min(0.1, Math.max(0, dt || 0));
    const unit = n => Math.max(0, Math.min(1, Number(n) || 0));
    const active = state.active === false ? 0 : 1;
    const speed = unit((state.speed - 8) / 29);
    const hollow = unit(state.fall);
    const air = Math.max(unit(state.air), hollow);
    const rain = this.wetness = unit(state.rain);
    const palette=state.biomeSound||[1,1,1,1];
    const habitat=this.habitat=typeof UHabitatAudio==='undefined'?null:UHabitatAudio.mix(state.world);
    const airborne = active > 0 && air > 0;
    if (airborne && !this.airborne) this.leaveWood();
    this.airborne = airborne;

    // Depth rises through the shaft, then goes to zero at the catch ramp.
    // Short jumps should lift contact without triggering the subterranean mix.
    if (!airborne) this.fallSeconds = 0;
    else if (hollow > 0 || this.fallSeconds > 0) this.fallSeconds += dt;
    const descent = unit(this.fallSeconds / 2.1);
    this.age += dt;
    // Integrate speed instead of multiplying it by the entire age of the run:
    // braking after a long descent must not cause the contact rhythm to jump.
    this.rollPhase = (this.rollPhase + dt * (7 + 9 * speed)) % (Math.PI * 2);
    this.mixClock += dt;
    if (this.mixClock < 1 / 28 && active) return;
    const elapsed = this.mixClock;
    this.mixClock = 0;

    const now = this.ctx.currentTime;
    if (this.musicSource && this.runAudio && now >= this.musicSource.start) {
      if (active) this.advanceMusic(now);
      this.duckMusic(this.musicSource, hollow, now);
      if (this.tail?.key && now < this.tail.until) this.duckMusic(this.tail, hollow, now);
    }
    // Give the brief root cue some space without raising its volume or
    // interrupting the music. No cue loaded means no change to the forest.
    const creak = unit((this.creakUntil - now) / 0.28);
    const contact = active * (airborne || state.freecam ? 0 : 1) * (1 - 0.23 * creak);
    const flutter = 0.91 + 0.06 * Math.sin(this.rollPhase) + 0.03 * Math.sin(this.age * 1.17);
    this.lanes.wood.filter.frequency.setTargetAtTime((125 + speed * 165) * palette[0] * (1 - 0.14 * rain), now, 0.075);
    this.lanes.grain.filter.frequency.setTargetAtTime(habitat?.hz??650,now,.139);
    this.lanes.wood.source.playbackRate.setTargetAtTime(.77 + .64 * speed, now, .11);
    this.lanes.grain.source.playbackRate.setTargetAtTime(0.78 + 0.19 * speed, now, 0.12);
    if (!airborne) {
      this.lanes.wood.gain.gain.setTargetAtTime(ROLL_GAIN_SCALE * (habitat?.body??1) * contact * (0.39 + 0.36 * speed) * flutter, now, 0.025);
      this.lanes.grain.gain.gain.setTargetAtTime(ROLL_GAIN_SCALE * (habitat?.grain??1) * contact * (0.048 + speed * 0.09) * (1 - 0.32 * rain) * flutter, now, 0.025);
    }
    const rush = descent * (0.55 + 0.45 * descent);
    // Lose the canopy's bright edge under the rim. Let the wind build below
    // the entry cue, then open the forest back up gradually after landing.
    const breeze = Math.sin(this.age * 0.61) + 0.55 * Math.sin(this.age * 1.43);
    const openHz = (290 + speed * 200 + 19 * breeze)*(habitat?.air??1);
    const shaftHz = (245 + rush * 530)*(habitat?.air??1);
    this.lanes.wind.source.playbackRate.setTargetAtTime(0.88 + 0.046 * breeze, now, 0.38);
    this.lanes.wind.filter.frequency.setTargetAtTime(openHz + (shaftHz - openHz) * hollow, now, 0.12);
    this.lanes.wind.filter.Q.setTargetAtTime(0.62 + hollow * 0.28, now, 0.10);
    const outside = (0.034 + speed * 0.062 + air * 0.035) * palette[1]*(1+(habitat?.storm??0)*.26);
    this.lanes.wind.gain.gain.setTargetAtTime(active * (outside * (1 - 0.22 * creak) + rush * 0.25), now, 0.10);
    // A diffuse patter rather than full-band hiss. Attenuate quickly inside
    // the shaft, but restore the canopy more slowly so it won't mask the catch.
    this.lanes.rain.filter.frequency.setTargetAtTime(1440 + 500 * rain - 1050 * hollow, now, 0.19);
    this.lanes.rain.gain.gain.setTargetAtTime(active * rain * (1 - hollow * 0.80) * 0.19 * RAIN_GAIN_SCALE, now, hollow > 0 ? 0.075 : 0.32);
    const night = unit(state.night);
    const canopy = active * (habitat?.birds??1) * (1 - 0.70 * night) * Math.min(1.17, palette[2]) * (1 - 0.52 * speed);
    this.birds.gain.setTargetAtTime(canopy * (1 - 0.38 * rain) * (1 - 0.96 * hollow) * (1 - 0.62 * creak), now, 0.10);
    if (!active || this.muted) return;
    if(habitat?.water){
      this.shoreIn-=elapsed;
      if(this.shoreIn<=0){
        this.shoreIn=2.73+1.6*Math.sin(this.age*.27)**2;
        const take=(this.waterTake=!this.waterTake)?"reef":"surge";
        const clip=UHabitatAudio.recorded(this,take)??UHabitatAudio.recorded(this,take==="reef"?"surge":"reef");
        this.play(clip?"bubbles":"swish",.068+.019*night,.73*Math.sin(this.age*.91),clip,.84);
      }
    }
    this.birdIn -= elapsed;
    this.dripIn -= elapsed;
    if (this.birdIn <= 0) {
      if (hollow >= 0.12 || night > 0.72 || rain > 0.66 || palette[2] <= 0.001 || (habitat?.birds??1)<.25) {
        // Skipped calls do not queue up at a shaft exit or night-to-day transition.
        this.birdIn = 5 + Math.random() * 5;
      } else {
        const clip = this.chooseBirdClip();
        const duration = clip?.duration || 0.5;
        const quiet = 13 + (Math.random() * 12 + speed * 3 + rain * 6 + night * 8) /
          Math.max(.45, Math.min(1.25, palette[2]));
        this.birdIn = duration / (clip ? 0.97 : 0.94) + quiet;
        const pan = Math.max(-1, Math.min(1, (0.22 + Math.random() * 0.54) * palette[3] * (Math.random() < 0.5 ? -1 : 1)));
        this.play("bird", (clip ? 0.22 : 0.035) * Math.min(1.06, palette[2]), pan, clip);
      }
    }
    if (this.dripIn <= 0) {
      this.dripIn = (0.65 + Math.random() * 1.25) / (0.75 + rain * 0.8);
      const rockDrip=hollow>0.25;
      if ((rain > 0.10 || rockDrip)&&!habitat?.water&&!habitat?.arid&&habitat?.id!==7) {
        const dripLevel=(rockDrip?0.085:0.085*RAIN_GAIN_SCALE) + rain*0.12*RAIN_GAIN_SCALE;
        const drops=globalThis.UNDERBOUGH_FOLEY?UHabitatAudio.recorded(this,"droplets"):null;
        this.play("drip", dripLevel * (1 - descent * 0.52), Math.random() * 1.8 - 0.9, drops);
      }
    }
  }

  hit(type, intensity = 1, biome=this.habitat?.id??0) {
    if (!this.ctx || this.paused || this.muted || this.ctx.state !== "running") return;
    const aliases = {leaves: "crunch", leaf: "crunch", landing: "land", hop: "branch", puddle: "splash"};
    const name = aliases[type] || type;
    if (!["crunch", "branch", "hollow", "land", "splash", "slick", "finish", "start"].includes(name)) return;
    if (name === "branch" || name === "hollow") this.leaveWood();
    if (name === "hollow") this.birdIn = Math.max(this.birdIn, 6);
    const now = this.ctx.currentTime;
    if (now - (this.lastHit[name] ?? -10) < (name === "crunch" ? 0.095 : 0.06)) return;
    this.lastHit[name] = now;
    const volume = 0.17 + 0.62 * Math.max(0, Math.min(1, intensity));
    if(typeof UHabitatAudio!=='undefined'&&UHabitatAudio.hit(this,biome,name,volume))return;
    if(name==="slick"){
      this.play("swish",volume*.40,0);
      return;
    }
    if (name === "crunch") {
      this.play("crunch", volume * (1 - 0.90 * this.wetness), 0);
      if (this.wetness > 0.08) this.play("swish", volume * this.wetness, 0);
    } else {
      const clip = this.clips.get(name);
      const level = FOREST_IMPACTS[name]?.[clip ? 0 : 1] ?? 1;
      this.play(name, volume * level, 0, clip);
    }
  }

  passageApproach(pan, speed) {
    if (!this.ctx || this.paused || this.muted || this.ctx.state !== "running" || this.live.size >= 12) return;
    const clip = this.clips.get("redwood-passage-creak");
    if (!clip) return;
    if (clip.duration > 0) this.creakUntil = this.ctx.currentTime + clip.duration;
    this.birdIn = Math.max(this.birdIn, 2.5);
    this.dripIn = Math.max(this.dripIn, 0.8);
    this.play("redwood-passage-creak", .125 + .055 * Math.min(1, Math.max(0, speed / 37)), pan, clip);
  }

  voiceBuffer(name, variant) {
    const key = name + variant;
    if (this.buffers.has(key)) return this.buffers.get(key);
    const tau = Math.PI * 2;
    let previous = 0;
    let seconds, sample;
    if (name === "bird") {
      const phrase = variant ? [[0, 0.11, 2350, 770], [0.17, 0.12, 3250, -850], [0.35, 0.13, 2530, 420]]
                             : [[0, 0.17, 1860, 1050], [0.25, 0.12, 2900, -580]];
      seconds = 0.5;
      sample = t => {
        for (const [on, len, hz, sweep] of phrase) {
          const u = (t - on) / len;
          if (u < 0 || u >= 1) continue;
          const phase = tau * len * (hz * u + sweep * u * u / 2);
          return 0.74 * Math.sin(phase + 0.11 * Math.sin(phase * 2)) * Math.sin(Math.PI * u) ** 2;
        }
        return 0;
      };
    } else if (name === "finish" || name === "start") {
      seconds = 1.12;
      const tones = name === "start" ? [261.63, 392] : [392, 493.88, 587.33];
      sample = t => tones.reduce((sum, hz, i) => {
        const u = t - i * 0.16;
        return u < 0 ? sum : sum + 0.30 * Math.min(1, u * 115) * Math.exp(-5.3 * u) *
          (Math.sin(tau * hz * u) + 0.18 * Math.sin(tau * hz * 2 * u));
      }, 0);
    } else if (name === "crunch" || name === "swish" || name === "splash") {
      // Dry leaf blades rub first. Their brittle stems snap in separate short bursts.
      // Wet blades slide together. A puddle adds low, overlapping water impacts.
      const dry = name === "crunch";
      const splash = name === "splash";
      seconds = splash ? 0.38 : dry ? 0.29 : 0.32;
      const snaps = dry ? 11 : splash ? 8 : 4;
      const buffer = this.makeBuffer(seconds, t => {
        const white = Math.random() * 2 - 1;
        previous += (white - previous) * (dry ? 0.34 : 0.11);
        const brush = Math.min(1, t * 38) * Math.exp(-t * (dry ? 12 : 9));
        return brush * (dry ? 0.16 * (white - previous) : 0.75 * previous);
      });
      const data = buffer.getChannelData(0), rate = this.ctx.sampleRate;
      for (let k = 0; k < snaps; k++) {
        const offset = Math.floor(rate * (0.012 * k + Math.random() * (dry ? 0.026 : 0.042)));
        const length = Math.min(data.length - offset, Math.floor(rate * (dry ? 0.033 : 0.073)));
        const hz = (dry ? 1000 : 370) + Math.random() * (dry ? 1900 : 500);
        const loud = (dry ? 0.50 : splash ? 0.40 : 0.15) * (0.6 + Math.random() * 0.4);
        let smooth = 0;
        for (let j = 0; j < length; j++) {
          const u = j / rate, white = Math.random() * 2 - 1;
          smooth += (white - smooth) * (dry ? 0.55 : 0.13);
          const edge = Math.min(1, j / (dry ? 9 : 26));
          const snap = dry ? 0.75 * (white - 0.35 * smooth) + 0.25 * Math.sin(tau * hz * u)
                           : 0.75 * smooth + 0.35 * Math.sin(tau * (hz * u + 1250 * u * u));
          data[offset + j] += loud * edge * Math.exp(-u * (dry ? 230 : 84)) * snap;
        }
      }
      this.buffers.set(key, buffer);
      return buffer;
    } else if (name === "hollow") {
      seconds = .28;
      sample = t => {
        previous += (Math.random() * 2 - 1 - previous) * .28;
        const chip = .58 * previous * Math.exp(-t * 29);
        const timber = .37 * Math.sin(tau * (133*t - 120*t*t)) * Math.exp(-t * 17);
        return Math.min(1,t*155) * (chip + timber);
      };
    } else if (name === "drip") {
      seconds = 0.18;
      // A soft leaf strike with a tiny water resonance, not a rising electronic pip.
      const hz = variant ? 970 : 710;
      sample = t => {
        previous += (Math.random() * 2 - 1 - previous) * 0.28;
        return 0.82 * previous * Math.exp(-t * 63)
          + 0.21 * Math.sin(tau * (hz * t + 1700 * t * t)) * Math.exp(-t * 44);
      };
    } else {
      const branch = name === "branch";
      seconds = branch ? 0.14 : 0.40;
      const hz = branch ? 265 : 74 + variant * 5;
      sample = t => {
        const phase = tau * (hz * t + (branch ? 1.4 : 0.76) * (1 - Math.exp(-t * 30)));
        previous += ((Math.random() * 2 - 1) - previous) * 0.25;
        if (branch) return Math.exp(-t * 43) * (0.67 * Math.sin(phase) +
          0.18 * Math.sin(phase * 1.62)) + 0.35 * Math.exp(-t * 64) * previous;
        return 0.62 * Math.exp(-t * 14) * Math.sin(phase) +
          Math.exp(-t * 29) * (0.20 * Math.sin(tau * hz * 2.78 * t) + 0.14 * Math.sin(tau * hz * 4.12 * t)) +
          0.40 * Math.exp(-t * 53) * previous;
      };
    }
    const buffer = this.makeBuffer(seconds, sample);
    this.buffers.set(key, buffer);
    return buffer;
  }

  play(name, volume, pan, clip, pitch) {
    if (this.live.size >= 12) return;
    const voice = this.ctx.createBufferSource();
    voice.buffer = clip || this.voiceBuffer(name, Math.random() < 0.5 ? 0 : 1);
    voice.playbackRate.value = pitch ?? ((name === "finish" || name === "start" || name === "redwood-passage-creak") ? 1
      : name === "bird" && clip ? 0.98 + Math.random() * 0.04 : 0.94 + Math.random() * 0.13);
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    voice.connect(gain);
    const stereo = pan && this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    const destination = name === "bird" ? this.birds : this.master;
    if (stereo) {
      stereo.pan.value = pan;
      gain.connect(stereo).connect(destination);
    } else gain.connect(destination);
    this.live.add(voice);
    voice.onended = () => {
      voice.disconnect();
      gain.disconnect();
      if (stereo) stereo.disconnect();
      this.live.delete(voice);
    };
    voice.start();
  }
}
globalThis.ForestSound = ForestSound;
