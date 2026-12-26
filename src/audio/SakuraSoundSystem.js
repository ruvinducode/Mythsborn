(function () {
  'use strict';

  /**
   * Sakura World Complete Procedural Web Audio Engine (Zero External Assets!)
   * -------------------------------------------------------------------------
   * Synthesizes studio-grade, layered organic SFX & dynamic area-aware ambience
   * using Web Audio API:
   *  - Ambience: Mountain breeze, birds, Japanese pentatonic wind-chimes / koto,
   *    proximity-scaled waterfalls & rivers, and bandit battle taiko tension.
   *  - Movement: Surface-aware footsteps (grass, shrine stone, hollow log bridge,
   *    stealth crouch), jump, landing, Kung-Fu flips, vine swings, rope climbing.
   *  - Combat: Unarmed martial arts snaps, katana unsheathe & singing steel slashes,
   *    dual L->R / R->L cyclone whooshes, parry clangs, duck whoosh, G Super Shot.
   *  - Bandits & World: Knife/club/sword/shuriken/bow sounds, visceral flesh/blade
   *    impacts & blood spray, bridge-kill lake splash & bubbles, river crocodiles,
   *    Attalaya bamboo traps, and Japanese area discovery chimes.
   */

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  // Japanese Hirajoshi / Yo pentatonic frequencies (serene Sakura mountain scale!)
  const SAKURA_NOTES = [293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00, 1046.50];

  // Custom bandit and boss voice MP3 files (works on both file:// and Live Server!)
  const BANDIT_VOICE_FILES = {
    'Halt!':       'audios/' + encodeURIComponent('[shouting] Halt_2026-12-07T13_27_15.mp3'),
    'Get him!':    'audios/' + encodeURIComponent('Get him _2026-12-07T13_26_56.mp3'),
    'Attack!':     'audios/attack.mp3',
    'Slash!':      'audios/slash.mp3',
    'Die!':        'audios/diemp3.mp3',
    'Crush!':      'audios/crush.mp3',
    'Smash!':      'audios/smash.mp3',
    'Fire!':       'audios/fire.mp3',
    'Hold still!': 'audios/holdstill.mp3',
    'No!':         'audios/no.mp3',
    'Argh!':       'audios/argh.mp3',
    'You should not have come here.': encodeURI('audios/Commander voices/kurogane_fight_01_should_not_come.mp3'),
    'Keep up!': encodeURI('audios/Commander voices/kurogane_fight_02_keep_up.mp3'),
    'Too slow!': encodeURI('audios/Commander voices/kurogane_fight_03_too_slow.mp3'),
    'Face the storm!': encodeURI('audios/Commander voices/kurogane_fight_04_face_storm.mp3'),
    'Your guard will break.': encodeURI('audios/Commander voices/kurogane_fight_05_guard_break.mp3'),
    "You'll pay for that!": encodeURI('audios/Commander voices/kurogane_fight_06_pay_for_that.mp3'),
    'Witness the severing gale!': encodeURI('audios/Commander voices/kurogane_fight_07_severing_gale.mp3'),
    'This ends now!': encodeURI('audios/Commander voices/kurogane_fight_08_this_ends_now.mp3'),
    'Now, face my true strength.': encodeURI('audios/Commander voices/kurogane_fight_09_true_strength.mp3'),
    'Not yet... I still stand!': encodeURI('audios/Commander voices/kurogane_fight_10_still_stand.mp3')
  };

  class SakuraSoundSystem {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.sfxBus = null;
      this.ambBus = null;
      this.noiseBuf = null;
      this.pinkBuf = null;

      this.unlocked = false;
      this.muted = false;
      this._cutsceneDucked = false;
      this.masterVolume = 0.72;

      // Ambient continuous nodes
      this.windGain = null;
      this.windFilter = null;
      this.waterGain = null;
      this.waterFilter = null;

      // Ambient procedural timers
      this.birdTimer = 1.4;
      this.chimeTimer = 3.2;
      this.taikoTimer = 0.2;
      this.taikoStep = 0;

      // Rate-limiters & custom MP3 soldier voice pools loaded directly from ./audios/
      this._lastPlayed = Object.create(null);
      this.voicePools = Object.create(null);
      this._voicesPreloaded = false;
      this._activeVoiceAudio = null;
      this._lastSpokenAt = 0;

      // Always start with sound ON by default (user can toggle mute anytime via M or HUD button)
      this.muted = false;
      try {
        localStorage.removeItem('sakura_world_muted');
      } catch (_) {}
    }

    _preloadBanditVoices() {
      if (this._voicesPreloaded || typeof Audio === 'undefined') return;
      this._voicesPreloaded = true;
      const keys = Object.keys(BANDIT_VOICE_FILES);
      for (let i = 0; i < keys.length; i++) {
        const label = keys[i];
        const url = BANDIT_VOICE_FILES[label];
        const isDeath = label === 'No!' || label === 'Argh!';
        const slots = isDeath ? 2 : 1;
        const pool = [];
        for (let s = 0; s < slots; s++) {
          try {
            const el = new Audio(url);
            el.preload = 'auto';
            pool.push(el);
          } catch (_) {}
        }
        if (pool.length) this.voicePools[label] = pool;
      }
    }

    _stopAllVoices() {
      if (this._activeVoiceAudio) {
        try { this._activeVoiceAudio.pause(); this._activeVoiceAudio.currentTime = 0; } catch (_) {}
        this._activeVoiceAudio = null;
      }
      const keys = Object.keys(this.voicePools);
      for (let i = 0; i < keys.length; i++) {
        const pool = this.voicePools[keys[i]];
        for (let s = 0; s < pool.length; s++) {
          try {
            if (!pool[s].paused) {
              pool[s].pause();
              pool[s].currentTime = 0;
            }
          } catch (_) {}
        }
      }
    }

    /**
     * Must be called inside a user gesture (keydown / mousedown / click / touchstart).
     * Lazily initializes AudioContext and starts continuous ambient beds.
     */
    unlock() {
      if (typeof window === 'undefined') return false;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;

      if (!this.ctx) {
        this.ctx = new AC();

        // Subtle master dynamics compressor prevents clipping during intense 8-bandit fights!
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -10;
        comp.knee.value = 18;
        comp.ratio.value = 4;
        comp.attack.value = 0.004;
        comp.release.value = 0.16;

        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.masterVolume;

        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = 0.92;

        this.ambBus = this.ctx.createGain();
        this.ambBus.gain.value = 0.56;

        this.sfxBus.connect(comp);
        this.ambBus.connect(comp);
        comp.connect(this.master);
        this.master.connect(this.ctx.destination);

        this._buildNoiseBuffers();
        this._startAmbientBeds();
        this._preloadBanditVoices();
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this._preloadBanditVoices();
      this.unlocked = true;
      return true;
    }

    isMuted() {
      return this.muted;
    }

    setMuted(flag) {
      this.muted = !!flag;
      try { localStorage.setItem('sakura_world_muted', this.muted ? '1' : '0'); } catch (_) {}
      if (this.muted) {
        this._stopAllVoices();
      }
      if (this.master && this.ctx) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        const target = (this.muted || this._cutsceneDucked) ? 0 : this.masterVolume;
        this.master.gain.setTargetAtTime(target, now, 0.03);
      }
      return this.muted;
    }

    setCutsceneDucking(ducked) {
      this._cutsceneDucked = !!ducked;
      if (this._cutsceneDucked) {
        this._stopAllVoices();
      }
      if (this.master && this.ctx) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        const target = (this.muted || this._cutsceneDucked) ? 0 : this.masterVolume;
        this.master.gain.setTargetAtTime(target, now, this._cutsceneDucked ? 0.035 : 0.08);
      }
    }

    toggleMute() {
      this.unlock();
      const next = this.setMuted(!this.muted);
      if (!next) this.playUiClick(true);
      return next;
    }

    _canPlay(key, minGapSec) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
      const now = this.ctx.currentTime;
      const prev = this._lastPlayed[key] || -99;
      if (now - prev < (minGapSec || 0.025)) return false;
      this._lastPlayed[key] = now;
      return true;
    }

    _buildNoiseBuffers() {
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, sr);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

      this.pinkBuf = this.ctx.createBuffer(1, len, sr);
      const p = this.pinkBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        p[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    }

    _startAmbientBeds() {
      // 1. Continuous Sakura mountain breeze (filtered pink noise)
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.pinkBuf;
      windSrc.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 380;
      this.windFilter.Q.value = 0.9;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.09;

      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.ambBus);
      windSrc.start();

      // 2. Continuous waterfall / river rushing water bed (modulated by proximity!)
      const watSrc = this.ctx.createBufferSource();
      watSrc.buffer = this.pinkBuf;
      watSrc.loop = true;

      this.waterFilter = this.ctx.createBiquadFilter();
      this.waterFilter.type = 'bandpass';
      this.waterFilter.frequency.value = 720;
      this.waterFilter.Q.value = 0.55;

      this.waterGain = this.ctx.createGain();
      this.waterGain.gain.value = 0.0001;

      watSrc.connect(this.waterFilter);
      this.waterFilter.connect(this.waterGain);
      this.waterGain.connect(this.ambBus);
      watSrc.start();
    }

    _noiseBurst(opts) {
      const ctx = this.ctx;
      const now = ctx.currentTime + (opts.delay || 0);
      const dur = opts.dur || 0.12;
      const src = ctx.createBufferSource();
      src.buffer = opts.pink ? this.pinkBuf : this.noiseBuf;
      src.playbackRate.value = opts.rate || 1.0;

      const flt = ctx.createBiquadFilter();
      flt.type = opts.filterType || 'bandpass';
      flt.frequency.setValueAtTime(opts.freqStart || 1000, now);
      if (opts.freqEnd) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), now + dur);
      }
      flt.Q.value = opts.Q || 1.0;

      const g = ctx.createGain();
      const peak = opts.gain || 0.25;
      const atk = Math.min(opts.attack || 0.006, dur * 0.4);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(flt);
      flt.connect(g);
      g.connect(opts.bus || this.sfxBus);

      const offset = Math.random() * 1.2;
      src.start(now, offset, dur + 0.03);
    }

    _tone(opts) {
      const ctx = this.ctx;
      const now = ctx.currentTime + (opts.delay || 0);
      const dur = opts.dur || 0.18;
      const osc = ctx.createOscillator();
      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(opts.freqStart || 220, now);
      if (opts.freqEnd) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + dur);
      }

      const g = ctx.createGain();
      const peak = opts.gain || 0.2;
      const atk = Math.min(opts.attack || 0.005, dur * 0.35);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      if (opts.filterFreq) {
        const flt = ctx.createBiquadFilter();
        flt.type = opts.filterType || 'lowpass';
        flt.frequency.value = opts.filterFreq;
        osc.connect(flt);
        flt.connect(g);
      } else {
        osc.connect(g);
      }
      g.connect(opts.bus || this.sfxBus);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    // =========================================================================
    // 1. DYNAMIC AREA-AWARE AMBIENCE UPDATE (Called each frame in loop)
    // =========================================================================
    updateAmbience(dt, playerX, playerY, time, inBanditCombat) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const onHighland = playerY < -520 && playerX > 16300;

      // Dynamic wind intensity (stronger, airier breeze up on Sky Highland & Mountain Viewpoint!)
      const gust = Math.sin(time * 0.42) * 0.5 + 0.5;
      const baseWind = onHighland ? 0.17 : (playerX > 13400 && playerX < 15700 ? 0.13 : 0.08);
      this.windGain.gain.setTargetAtTime(baseWind + gust * 0.07, now, 0.25);
      this.windFilter.frequency.setTargetAtTime((onHighland ? 540 : 340) + gust * 280, now, 0.25);

      // Proximity-based Waterfall / River / Alpine Lake rushing water volume!
      let waterProx = 0;
      if (!onHighland) {
        // Area 4 Rivers (8040..9360 & 9880..10480)
        const d1 = playerX < 8040 ? (8040 - playerX) : (playerX > 9360 ? (playerX - 9360) : 0);
        const d2 = playerX < 9880 ? (9880 - playerX) : (playerX > 10480 ? (playerX - 10480) : 0);
        const minD = Math.min(d1, d2);
        waterProx = clamp(1 - minD / 650, 0, 1);
      } else {
        // Area 9 Alpine Sakura Lake (17940..18860) — gentler crystal lake ripple!
        const dL = playerX < 17940 ? (17940 - playerX) : (playerX > 18860 ? (playerX - 18860) : 0);
        waterProx = clamp(1 - dL / 520, 0, 1) * 0.48;
      }
      this.waterGain.gain.setTargetAtTime(Math.max(0.0001, waterProx * 0.34), now, 0.20);
      this.waterFilter.frequency.setTargetAtTime(onHighland ? 980 : 640 + waterProx * 240, now, 0.25);

      // Occasional serene morning forest bird chirps (not during intense bandit battle)
      this.birdTimer -= dt;
      if (this.birdTimer <= 0) {
        this.birdTimer = 3.2 + Math.random() * 5.2;
        if (!inBanditCombat && Math.random() < 0.72) {
          this._playBirdChirp(onHighland);
        }
      }

      // Occasional peaceful Japanese Sakura pentatonic wind-chime / koto pluck
      this.chimeTimer -= dt;
      if (this.chimeTimer <= 0) {
        this.chimeTimer = (onHighland ? 4.2 : 5.8) + Math.random() * 5.5;
        if (!inBanditCombat) {
          this._playSakuraChime(onHighland);
        }
      }

      // Subtle Japanese Taiko war-drum battle rhythm during Bandit Ambush!
      if (inBanditCombat) {
        this.taikoTimer -= dt;
        if (this.taikoTimer <= 0) {
          const pattern = [0.46, 0.23, 0.23, 0.46, 0.35, 0.35];
          const step = this.taikoStep++ % pattern.length;
          this.taikoTimer = pattern[step];
          const accent = step === 0 || step === 3;
          this._tone({
            type: 'sine',
            freqStart: accent ? 96 : 78,
            freqEnd: 42,
            dur: accent ? 0.26 : 0.16,
            gain: accent ? 0.14 : 0.08,
            bus: this.ambBus
          });
          if (accent) {
            this._noiseBurst({ pink: true, freqStart: 320, freqEnd: 110, dur: 0.08, gain: 0.05, bus: this.ambBus });
          }
        }
      }
    }

    _playBirdChirp(isHighland) {
      const base = (isHighland ? 2500 : 2100) + Math.random() * 900;
      const chirps = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < chirps; i++) {
        const d = i * (0.09 + Math.random() * 0.04);
        this._tone({
          type: 'sine',
          freqStart: base,
          freqEnd: base * (1.28 + Math.random() * 0.2),
          dur: 0.065,
          delay: d,
          gain: 0.032,
          bus: this.ambBus
        });
      }
    }

    _playSakuraChime(isHighland) {
      const count = Math.random() < 0.55 ? 2 : 3;
      const startIdx = isHighland ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const freq = SAKURA_NOTES[(startIdx + Math.floor(Math.random() * 6)) % SAKURA_NOTES.length];
        const delay = i * (0.22 + Math.random() * 0.18);
        this._tone({
          type: 'triangle',
          freqStart: freq,
          dur: 1.45,
          delay,
          attack: 0.012,
          gain: 0.042,
          filterFreq: 2400,
          bus: this.ambBus
        });
        // Delicate shimmer overtone
        this._tone({
          type: 'sine',
          freqStart: freq * 2,
          dur: 0.75,
          delay,
          attack: 0.015,
          gain: 0.014,
          bus: this.ambBus
        });
      }
    }

    // =========================================================================
    // 2. KAEL MOVEMENT, PARKOUR & WEAPON SWITCH FOLEY
    // =========================================================================
    playFootstep(surface, running, crouching) {
      if (!this._canPlay('step', crouching ? 0.18 : (running ? 0.11 : 0.16))) return;
      const vol = crouching ? 0.45 : (running ? 1.0 : 0.72);
      const pitch = 0.92 + Math.random() * 0.18;

      if (surface === 'wood') {
        // Hollow fallen-log Edanda bridge knock!
        this._tone({ type: 'triangle', freqStart: 165 * pitch, freqEnd: 82, dur: 0.075, gain: 0.16 * vol });
        this._noiseBurst({ freqStart: 900 * pitch, freqEnd: 320, dur: 0.045, gain: 0.09 * vol, Q: 1.8 });
      } else if (surface === 'stone') {
        // Crisp Sky Highland Japanese shrine flagstone tap!
        this._noiseBurst({ freqStart: 2200 * pitch, freqEnd: 850, dur: 0.042, gain: 0.11 * vol, Q: 2.2 });
        this._tone({ type: 'sine', freqStart: 135 * pitch, freqEnd: 68, dur: 0.055, gain: 0.10 * vol });
      } else {
        // Soft natural grass / mossy forest trail step!
        this._noiseBurst({ pink: true, freqStart: 1450 * pitch, freqEnd: 480, dur: 0.065, gain: 0.12 * vol, Q: 0.9 });
        this._tone({ type: 'sine', freqStart: 112 * pitch, freqEnd: 54, dur: 0.055, gain: 0.09 * vol });
      }
    }

    playJump() {
      if (!this._canPlay('jump', 0.08)) return;
      this._noiseBurst({ pink: true, freqStart: 360, freqEnd: 1180, dur: 0.14, gain: 0.16, Q: 0.8 });
      this._tone({ type: 'sine', freqStart: 150, freqEnd: 310, dur: 0.11, gain: 0.10 });
    }

    playLand(surface, impactSpeed) {
      if (!this._canPlay('land', 0.09)) return;
      const intensity = clamp((impactSpeed || 350) / 650, 0.35, 1.15);
      if (surface === 'water') {
        this.playWaterPlunge(intensity);
      } else if (surface === 'wood') {
        this._tone({ type: 'triangle', freqStart: 145, freqEnd: 56, dur: 0.12, gain: 0.24 * intensity });
        this._noiseBurst({ freqStart: 780, freqEnd: 240, dur: 0.08, gain: 0.14 * intensity });
      } else if (surface === 'stone') {
        this._tone({ type: 'sine', freqStart: 120, freqEnd: 46, dur: 0.11, gain: 0.22 * intensity });
        this._noiseBurst({ freqStart: 1850, freqEnd: 520, dur: 0.075, gain: 0.15 * intensity });
      } else {
        this._tone({ type: 'sine', freqStart: 105, freqEnd: 42, dur: 0.11, gain: 0.21 * intensity });
        this._noiseBurst({ pink: true, freqStart: 950, freqEnd: 260, dur: 0.10, gain: 0.16 * intensity });
      }
    }

    playWaterPlunge(intensity) {
      if (!this._canPlay('waterPlunge', 0.07)) return;
      const v = clamp(intensity || 1.0, 0.45, 1.35);
      const pitch = 0.92 + Math.random() * 0.16;
      // 1. Deep hydrodynamic "ker-plunk" body-entry thump breaking river surface tension
      this._tone({ type: 'sine', freqStart: 175 * pitch, freqEnd: 48, dur: 0.19, gain: 0.28 * v });
      // 2. Heavy foaming splash burst + cascading whitewater plume
      this._noiseBurst({ pink: true, freqStart: 1650 * pitch, freqEnd: 380, dur: 0.46, gain: 0.34 * v, Q: 0.65 });
      this._noiseBurst({ freqStart: 2800 * pitch, freqEnd: 740, dur: 0.32, delay: 0.03, gain: 0.20 * v, Q: 0.9 });
      // 3. Underwater rising bubble gurgle + staggered sparkling surface droplet pops
      this._tone({ type: 'sine', freqStart: 210 * pitch, freqEnd: 480 * pitch, dur: 0.22, delay: 0.09, gain: 0.09 * v });
      this._noiseBurst({ freqStart: 2400 * pitch, freqEnd: 920, dur: 0.14, delay: 0.14, gain: 0.12 * v, Q: 1.6 });
      this._noiseBurst({ freqStart: 3100 * pitch, freqEnd: 1150, dur: 0.12, delay: 0.24, gain: 0.08 * v, Q: 1.8 });
    }

    playOarRow(power) {
      if (!this._canPlay('oarRow', 0.26)) return;
      const p = clamp(power || 1.0, 0.55, 1.45);
      const pitch = 0.93 + Math.random() * 0.14;
      // 1. Gentle wooden oarlock creak & blade water-entry plop
      this._tone({ type: 'triangle', freqStart: 195 * pitch, freqEnd: 108 * pitch, dur: 0.065, gain: 0.09 * p });
      this._tone({ type: 'sine', freqStart: 320 * pitch, freqEnd: 165 * pitch, dur: 0.075, delay: 0.015, gain: 0.10 * p });
      // 2. Smooth sweeping river-water pull ("shhh-woosh") as the oar blade drives the ferry forward
      this._noiseBurst({ pink: true, freqStart: 420 * pitch, freqEnd: 1080 * pitch, dur: 0.16, delay: 0.02, gain: 0.16 * p, Q: 0.95 });
      this._noiseBurst({ pink: true, freqStart: 960 * pitch, freqEnd: 340 * pitch, dur: 0.24, delay: 0.13, gain: 0.14 * p, Q: 0.85 });
      // 3. Delicate trailing water droplets trickling off the lifted wooden oar blade
      this._noiseBurst({ freqStart: 2450 * pitch, freqEnd: 1200 * pitch, dur: 0.11, delay: 0.26, gain: 0.055 * p, Q: 2.0 });
    }

    playCrouch() {
      if (!this._canPlay('crouch', 0.14)) return;
      this._noiseBurst({ pink: true, freqStart: 720, freqEnd: 300, dur: 0.09, gain: 0.09, Q: 1.1 });
    }

    playKungFuFlip(isBack) {
      if (!this._canPlay('flip', 0.12)) return;
      // Athletic spring launch + twin cloth-whip mid-air whoosh!
      this._noiseBurst({ pink: true, freqStart: isBack ? 480 : 380, freqEnd: 1420, dur: 0.18, gain: 0.22, Q: 1.0 });
      this._noiseBurst({ pink: true, freqStart: 1120, freqEnd: 340, dur: 0.20, delay: 0.14, gain: 0.18, Q: 1.1 });
      this._tone({ type: 'sine', freqStart: isBack ? 190 : 165, freqEnd: isBack ? 330 : 280, dur: 0.13, gain: 0.11 });
    }

    playWeaponSwitch(toSwords) {
      if (!this._canPlay('weapon', 0.08)) return;
      if (toSwords) {
        // Iconic razor-sharp dual katana unsheathe ring ("SHING!")
        this._noiseBurst({ freqStart: 2800, freqEnd: 6400, dur: 0.16, gain: 0.18, Q: 3.0 });
        this._tone({ type: 'sine', freqStart: 2450, freqEnd: 2780, dur: 0.34, gain: 0.11 });
        this._tone({ type: 'triangle', freqStart: 3680, freqEnd: 4120, dur: 0.26, delay: 0.02, gain: 0.07 });
      } else {
        // Crisp wooden scabbard click-lock + fist-ready cloth snap
        this._tone({ type: 'triangle', freqStart: 420, freqEnd: 180, dur: 0.06, gain: 0.14 });
        this._noiseBurst({ pink: true, freqStart: 1200, freqEnd: 420, dur: 0.08, delay: 0.03, gain: 0.11 });
      }
    }

    playVineGrab() {
      if (!this._canPlay('vineGrab', 0.12)) return;
      this._noiseBurst({ pink: true, freqStart: 1600, freqEnd: 620, dur: 0.11, gain: 0.16, Q: 1.2 });
      this._tone({ type: 'triangle', freqStart: 210, freqEnd: 135, dur: 0.09, gain: 0.11 });
    }

    playVineLaunch() {
      if (!this._canPlay('vineLaunch', 0.12)) return;
      this._noiseBurst({ pink: true, freqStart: 420, freqEnd: 1380, dur: 0.22, gain: 0.20, Q: 0.9 });
    }

    playRopeClimbStep() {
      if (!this._canPlay('ropeStep', 0.17)) return;
      // Taut hemp rope hand-over-hand rub
      this._noiseBurst({ freqStart: 1350, freqEnd: 680, dur: 0.06, gain: 0.09, Q: 2.4 });
      this._tone({ type: 'triangle', freqStart: 185, freqEnd: 145, dur: 0.05, gain: 0.06 });
    }

    // =========================================================================
    // 3. KAEL COMBAT, SWORD SLASHES, CYCLONE SPINS, PARRY & SUPER SHOT SFX
    // =========================================================================
    playPlayerSwing(hasSwords, kind) {
      if (!this._canPlay('swing', 0.055)) return;
      const p = 0.94 + Math.random() * 0.14;
      if (hasSwords) {
        if (kind === 'spin1' || kind === 'spin2') {
          // Singing Twin-Katana 360° Cyclone Ring! (spin2 pitches deeper & sharper!)
          const f0 = kind === 'spin2' ? 1950 : 2350;
          this._noiseBurst({ freqStart: 1400 * p, freqEnd: 4800 * p, dur: 0.22, gain: 0.22, Q: 1.8 });
          this._tone({ type: 'sine', freqStart: f0 * p, freqEnd: f0 * 0.62, dur: 0.24, gain: 0.10 });
          this._tone({ type: 'triangle', freqStart: f0 * 1.48, freqEnd: f0 * 0.95, dur: 0.18, gain: 0.06 });
        } else {
          // Crisp katana blade-air slice!
          const heavy = kind === 'heavy' || kind === 'high';
          this._noiseBurst({ freqStart: (heavy ? 1800 : 2400) * p, freqEnd: (heavy ? 5400 : 6200) * p, dur: heavy ? 0.16 : 0.11, gain: heavy ? 0.22 : 0.18, Q: 2.2 });
          this._tone({ type: 'sine', freqStart: (heavy ? 1850 : 2250) * p, freqEnd: 1150, dur: heavy ? 0.17 : 0.12, gain: 0.075 });
        }
      } else {
        if (kind === 'spin1' || kind === 'spin2') {
          // Martial-arts Tornado Hook-Kick & Reverse Back-Fist wind whip!
          this._noiseBurst({ pink: true, freqStart: kind === 'spin2' ? 980 : 680, freqEnd: kind === 'spin2' ? 280 : 1450, dur: 0.22, gain: 0.24, Q: 1.2 });
          this._tone({ type: 'sine', freqStart: 190, freqEnd: 92, dur: 0.16, gain: 0.11 });
        } else {
          const isKick = kind === 'kick' || kind === 'high';
          this._noiseBurst({
            pink: true,
            freqStart: (isKick ? 460 : 640) * p,
            freqEnd: (isKick ? 1320 : 1620) * p,
            dur: isKick ? 0.14 : 0.095,
            gain: isKick ? 0.22 : 0.17,
            Q: 1.1
          });
        }
      }
    }

    playGuardBlock(hasSwords) {
      if (!this._canPlay('block', 0.06)) return;
      if (hasSwords) {
        // Dramatic Steel-on-Steel Samurai Katana Parry Ring!
        this._tone({ type: 'triangle', freqStart: 1920, freqEnd: 1780, dur: 0.34, gain: 0.18 });
        this._tone({ type: 'sine', freqStart: 3140, freqEnd: 2980, dur: 0.28, gain: 0.12 });
        this._tone({ type: 'square', freqStart: 880, freqEnd: 420, dur: 0.08, gain: 0.10, filterFreq: 1800 });
        this._noiseBurst({ freqStart: 3600, freqEnd: 1200, dur: 0.09, gain: 0.20, Q: 2.0 });
      } else {
        // Solid Wing Chun forearm martial block!
        this._tone({ type: 'sine', freqStart: 175, freqEnd: 68, dur: 0.12, gain: 0.26 });
        this._noiseBurst({ pink: true, freqStart: 1150, freqEnd: 320, dur: 0.09, gain: 0.20 });
      }
    }

    playDuckWhoosh() {
      if (!this._canPlay('duck', 0.12)) return;
      // Close-call arrow/shuriken zipping right over Kael's crouching head!
      this._noiseBurst({ freqStart: 2800, freqEnd: 820, dur: 0.13, gain: 0.18, Q: 2.4 });
      this._tone({ type: 'sine', freqStart: 920, freqEnd: 420, dur: 0.10, gain: 0.06 });
    }

    playSuperShotLaunch(hasSwords) {
      if (!this._canPlay('super', 0.15)) return;
      // Dramatic anime energy surge + explosive leap!
      this._tone({ type: 'sine', freqStart: 220, freqEnd: 880, dur: 0.28, gain: 0.16 });
      this._tone({ type: 'triangle', freqStart: 440, freqEnd: 1320, dur: 0.26, delay: 0.04, gain: 0.11 });
      this._tone({ type: 'sine', freqStart: 130, freqEnd: 48, dur: 0.24, gain: 0.24 });
      this._noiseBurst({ pink: true, freqStart: 620, freqEnd: hasSwords ? 4200 : 1850, dur: 0.28, gain: 0.24 });
    }

    playSuperWaveRelease(hasSwords) {
      if (!this._canPlay('superWave', 0.12)) return;
      this._noiseBurst({ freqStart: hasSwords ? 3200 : 1400, freqEnd: 420, dur: 0.26, gain: 0.24, Q: 1.4 });
      this._tone({ type: 'sawtooth', freqStart: hasSwords ? 680 : 340, freqEnd: 95, dur: 0.24, gain: 0.12, filterFreq: 1600 });
    }

    playNoEnergy() {
      if (!this._canPlay('noEn', 0.25)) return;
      this._tone({ type: 'triangle', freqStart: 210, freqEnd: 150, dur: 0.10, gain: 0.12 });
    }

    // =========================================================================
    // 4. BANDIT ENEMIES, IMPACTS, BLOOD SPRAY & BRIDGE LAKE-SPLASH SFX
    // =========================================================================
    playHitEnemy(hasSwords, isHeavy, isKill) {
      if (!this._canPlay('hitEnemy', 0.035)) return;
      const p = 0.92 + Math.random() * 0.16;

      if (hasSwords) {
        // Visceral Katana Flesh Cut + Wet Crimson Blood Spray Burst!
        this._noiseBurst({ freqStart: 3600 * p, freqEnd: 1200, dur: isHeavy || isKill ? 0.15 : 0.10, gain: isKill ? 0.30 : 0.24, Q: 1.4 });
        this._tone({ type: 'sine', freqStart: (isHeavy || isKill ? 150 : 185) * p, freqEnd: 48, dur: 0.14, gain: isKill ? 0.30 : 0.22 });
        // Metallic blade ring + subtle wet arterial spray hiss
        this._tone({ type: 'triangle', freqStart: 2450 * p, freqEnd: 1650, dur: 0.14, gain: 0.08 });
        this._noiseBurst({ pink: true, freqStart: 1800, freqEnd: 620, dur: isKill ? 0.20 : 0.13, delay: 0.02, gain: isKill ? 0.20 : 0.14, Q: 0.9 });
      } else {
        // Punchy martial-arts body impact thwack!
        this._tone({ type: 'sine', freqStart: (isHeavy || isKill ? 165 : 210) * p, freqEnd: 52, dur: 0.12, gain: isKill ? 0.30 : 0.24 });
        this._noiseBurst({ pink: true, freqStart: 1150 * p, freqEnd: 280, dur: 0.09, gain: isHeavy || isKill ? 0.24 : 0.17 });
      }

      if (isKill) {
        // Deep dramatic defeat impact boom!
        this._tone({ type: 'sine', freqStart: 110, freqEnd: 34, dur: 0.28, delay: 0.03, gain: 0.24 });
      }
    }

    playEnemyAttack(moveType) {
      if (!this._canPlay('eAtk_' + moveType, 0.06)) return;
      if (moveType === 'knife_lunge_stab' || moveType === 'knife_rising_ripper') {
        this._noiseBurst({ freqStart: 2600, freqEnd: 4600, dur: 0.09, gain: 0.14, Q: 2.6 });
      } else if (moveType === 'kanabo_overhead_smash') {
        // Massive iron war-club earth-shattering slam!
        this._tone({ type: 'sine', freqStart: 120, freqEnd: 32, dur: 0.32, gain: 0.32 });
        this._noiseBurst({ pink: true, freqStart: 580, freqEnd: 120, dur: 0.26, gain: 0.26 });
      } else if (moveType === 'kanabo_heavy_sweep') {
        this._noiseBurst({ pink: true, freqStart: 380, freqEnd: 160, dur: 0.20, gain: 0.24, Q: 0.8 });
        this._tone({ type: 'sine', freqStart: 135, freqEnd: 56, dur: 0.16, gain: 0.18 });
      } else if (moveType === 'sword_crescent_cut' || moveType === 'sword_cross_fang') {
        this._noiseBurst({ freqStart: 2000, freqEnd: 4800, dur: 0.12, gain: 0.16, Q: 2.2 });
      } else if (moveType === 'shuriken_throw') {
        // Metallic spinning shuriken zip!
        this._tone({ type: 'sine', freqStart: 1450, freqEnd: 2650, dur: 0.11, gain: 0.10 });
        this._noiseBurst({ freqStart: 2400, freqEnd: 5200, dur: 0.09, gain: 0.14, Q: 3.0 });
      } else if (moveType === 'bow_shot') {
        // Crisp bowstring twang + arrow whistle!
        this._tone({ type: 'triangle', freqStart: 240, freqEnd: 115, dur: 0.14, gain: 0.16 });
        this._noiseBurst({ freqStart: 2800, freqEnd: 1200, dur: 0.13, delay: 0.015, gain: 0.15, Q: 2.6 });
      }
    }

    playPlayerHurt(heavy) {
      if (!this._canPlay('pHurt', 0.12)) return;
      this._tone({ type: 'sawtooth', freqStart: heavy ? 130 : 175, freqEnd: 46, dur: 0.22, gain: 0.22, filterFreq: 520 });
      this._noiseBurst({ pink: true, freqStart: 950, freqEnd: 220, dur: 0.16, gain: 0.24 });
    }

    playEnemyDeathCry(enemyType, fallingInWater) {
      if (this.muted) return false;
      // Play the exact custom MP3 death scream from ./audios/ (no.mp3 for water fall, argh.mp3 for land death!)
      return this.speakEnemyWord(enemyType, fallingInWater ? 'No!' : 'Argh!', true);
    }

    /**
     * Plays the exact custom soldier voice MP3 from ./audios/ cleanly with zero distortion or synthetic fallback!
     */
    speakEnemyWord(enemyType, text, isPriority) {
      if (this.muted || !text) return false;
      if (!this._voicesPreloaded) this._preloadBanditVoices();
      const pool = this.voicePools[text];
      if (!pool || !pool.length) return false;

      const nowMs = Date.now();
      if (!isPriority) {
        // Keep battle shouts crisp & non-overlapping so every word is heard cleanly from start to finish!
        if ((nowMs - this._lastSpokenAt) < 1100) return false;
        if (this._activeVoiceAudio && !this._activeVoiceAudio.paused && !this._activeVoiceAudio.ended) {
          return false;
        }
      } else if (this._activeVoiceAudio && !this._activeVoiceAudio.paused && !this._activeVoiceAudio.ended) {
        // Death cry takes priority over a normal battle shout!
        if (!this._activeVoiceAudio._isDeathCry) {
          try { this._activeVoiceAudio.pause(); this._activeVoiceAudio.currentTime = 0; } catch (_) {}
        }
      }

      // Pick a free idle slot in the pool (or reuse slot 0)
      let el = pool[0];
      for (let i = 0; i < pool.length; i++) {
        if (pool[i].paused || pool[i].ended) {
          el = pool[i];
          break;
        }
      }

      try {
        el.pause();
        el.currentTime = 0;
        el.playbackRate = 1.0;
        el.volume = isPriority ? 1.0 : clamp(this.masterVolume * 1.32, 0.75, 1.0);
        el._isDeathCry = !!isPriority;
        el._speaker = enemyType;
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        if (!isPriority) {
          this._activeVoiceAudio = el;
          this._lastSpokenAt = nowMs;
        }
        return true;
      } catch (_) {
        return false;
      }
    }

    isVoiceSpeaking(speaker) {
      const audio = this._activeVoiceAudio;
      return !!(audio && audio._speaker === speaker && !audio.paused && !audio.ended);
    }

    playEnemyBattleShout(enemyType, isHeavy, word) {
      if (this.muted || !word) return false;
      return this.speakEnemyWord(enemyType, word, false);
    }

    playWaterSplash(heavy) {
      if (!this._canPlay('splash', 0.08)) return;
      // HUGE cinematic multi-layer water plunge: sub-bass cavity boom + roaring foam crash + raining water curtain + bubbles!
      const boost = heavy ? 1.35 : 1.15;
      this._tone({ type: 'sine', freqStart: heavy ? 145 : 180, freqEnd: 38, dur: 0.30, gain: Math.min(0.62, 0.46 * boost) });
      this._tone({ type: 'triangle', freqStart: 95, freqEnd: 32, dur: 0.24, gain: Math.min(0.45, 0.32 * boost) });
      this._noiseBurst({ pink: true, freqStart: 2400, freqEnd: 340, dur: heavy ? 0.78 : 0.58, gain: Math.min(0.68, 0.50 * boost), Q: 0.62 });
      this._noiseBurst({ freqStart: 4400, freqEnd: 920, dur: heavy ? 0.54 : 0.38, delay: 0.025, gain: Math.min(0.46, 0.34 * boost), Q: 0.95 });
      // Secondary raining water-curtain splash as the huge plume falls back onto the lake!
      this._noiseBurst({ pink: true, freqStart: 1900, freqEnd: 520, dur: 0.44, delay: 0.20, gain: Math.min(0.38, 0.26 * boost), Q: 0.8 });
      // Crisp underwater rising bubbles!
      for (let i = 0; i < 5; i++) {
        const bf = 380 + i * 145 + Math.random() * 90;
        this._tone({ type: 'sine', freqStart: bf, freqEnd: bf * 1.72, dur: 0.075, delay: 0.14 + i * 0.075, gain: 0.11 });
      }
    }

    playCrocodileBite() {
      if (!this._canPlay('croc', 0.2)) return;
      // Fierce snapping jaws + violent water thrash!
      this._tone({ type: 'sawtooth', freqStart: 220, freqEnd: 55, dur: 0.14, gain: 0.26, filterFreq: 900 });
      this._noiseBurst({ freqStart: 1800, freqEnd: 420, dur: 0.07, gain: 0.30, Q: 1.5 });
      this.playWaterSplash(true);
    }

    playTrapHit() {
      if (!this._canPlay('trap', 0.15)) return;
      this._tone({ type: 'triangle', freqStart: 280, freqEnd: 75, dur: 0.18, gain: 0.24 });
      this._noiseBurst({ freqStart: 2200, freqEnd: 520, dur: 0.12, gain: 0.22 });
    }

    playTempleBell() {
      if (!this._canPlay('templeBell', 0.45)) return;
      // Deep resonant Japanese Bronze Temple Bell ("Bonshō") with rich shimmering overtones!
      this._tone({ type: 'sine', freqStart: 138, freqEnd: 136, dur: 3.1, attack: 0.008, gain: 0.28 });
      this._tone({ type: 'triangle', freqStart: 277, freqEnd: 274, dur: 2.3, attack: 0.006, gain: 0.14 });
      this._tone({ type: 'sine', freqStart: 416, freqEnd: 412, dur: 1.8, attack: 0.005, gain: 0.09 });
      this._tone({ type: 'sine', freqStart: 694, freqEnd: 688, dur: 1.1, attack: 0.004, gain: 0.05 });
      this._noiseBurst({ freqStart: 1200, freqEnd: 340, dur: 0.08, gain: 0.16, Q: 1.8 });
    }

    playTileCrack() {
      if (!this._canPlay('tileCrack', 0.12)) return;
      this._noiseBurst({ freqStart: 3200, freqEnd: 880, dur: 0.09, gain: 0.16, Q: 2.2 });
      this._tone({ type: 'triangle', freqStart: 420, freqEnd: 165, dur: 0.08, gain: 0.12 });
    }

    playWindUpdraft() {
      if (!this._canPlay('windUpdraft', 0.28)) return;
      this._noiseBurst({ pink: true, freqStart: 540, freqEnd: 1950, dur: 0.36, gain: 0.16, Q: 1.2 });
      this._tone({ type: 'sine', freqStart: 340, freqEnd: 680, dur: 0.26, gain: 0.06 });
    }

    // =========================================================================
    // 5. UI, AREA DISCOVERY & VICTORY CHIMES
    // =========================================================================
    playAreaDiscovery() {
      if (!this._canPlay('area', 0.6)) return;
      const notes = [392.00, 523.25, 587.33, 783.99];
      for (let i = 0; i < notes.length; i++) {
        this._tone({
          type: 'triangle',
          freqStart: notes[i],
          dur: 1.1,
          delay: i * 0.09,
          attack: 0.01,
          gain: 0.075,
          filterFreq: 2800
        });
      }
    }

    playVictoryChime() {
      if (!this._canPlay('victory', 1.0)) return;
      const notes = [392.00, 440.00, 587.33, 659.25, 783.99, 1046.50];
      for (let i = 0; i < notes.length; i++) {
        this._tone({
          type: 'triangle',
          freqStart: notes[i],
          dur: 1.4,
          delay: i * 0.10,
          attack: 0.01,
          gain: 0.09,
          filterFreq: 3200
        });
      }
    }

    playUiClick(soft) {
      if (!this._canPlay('ui', 0.04)) return;
      this._tone({ type: 'sine', freqStart: soft ? 660 : 520, freqEnd: soft ? 880 : 680, dur: 0.06, gain: 0.07 });
    }
  }

  window.SakuraSoundSystem = SakuraSoundSystem;
  window.sakuraAudio = new SakuraSoundSystem();
})();
