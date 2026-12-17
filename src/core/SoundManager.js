/**
 * SoundManager.js
 * Dimensional Fantasy Acoustic & Cute Animal Voice Synthesizer using Web Audio API
 * Features stereo panning, ping-pong ambient reverb bus, master dynamics compression,
 * layered harmonic synthesis, and lush enchanted forest BGM.
 */
export class SoundManager {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.bgmEnabled = true;
    this.bgmVolume = 0.8;
    this.sfxVolume = 0.8;
    this.bgmMode = 'menu'; // 'menu' | 'battle' | 'boss'
    this.bgmTimer = null;
    this.bgmStep = 0;

    // Master & spatial audio buses
    this.masterGain = null;
    this.bgmBus = null;
    this.sfxBus = null;
    this.compressor = null;
    this.dryBus = null;
    this.reverbSend = null;
    this.noiseBuffer = null;

    // Micro-throttle timestamps to keep 3x/4x speed combat crisp without mud
    this._lastPlayedAt = {};
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this._setupAudioGraph();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => {
        if (this.ctx && this.ctx.state === 'running' && this.bgmEnabled && !this.bgmTimer) {
          this._startBgm();
        }
      }).catch(() => {});
      return;
    }
    if (this.ctx && this.ctx.state === 'running' && this.bgmEnabled && !this.bgmTimer) {
      this._startBgm();
    }
  }

  resumeIfNeeded() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      this.ctx.resume().then(() => {
        if (this.ctx && this.ctx.state === 'running' && this.bgmEnabled && !this.bgmTimer) {
          this._startBgm();
        }
      }).catch(() => {});
    }
  }

  _setupAudioGraph() {
    const ctx = this.ctx;
    if (!ctx || this.masterGain) return;

    // Master dynamics compressor prevents clipping during intense 4x speed waves
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.setValueAtTime(-14, ctx.currentTime);
    this.compressor.knee.setValueAtTime(18, ctx.currentTime);
    this.compressor.ratio.setValueAtTime(4.5, ctx.currentTime);
    this.compressor.attack.setValueAtTime(0.004, ctx.currentTime);
    this.compressor.release.setValueAtTime(0.16, ctx.currentTime);

    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.92, ctx.currentTime);

    this.dryBus = ctx.createGain();
    this.dryBus.gain.setValueAtTime(1.0, ctx.currentTime);

    this.bgmBus = ctx.createGain();
    this.bgmBus.gain.setValueAtTime(this.bgmVolume, ctx.currentTime);
    this.bgmBus.connect(this.dryBus);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.setValueAtTime(this.sfxVolume, ctx.currentTime);
    this.sfxBus.connect(this.dryBus);

    // Stereo ambient room / enchanted-forest delay-reverb network
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.setValueAtTime(1.0, ctx.currentTime);

    const reverbFilter = ctx.createBiquadFilter();
    reverbFilter.type = 'lowpass';
    reverbFilter.frequency.setValueAtTime(2900, ctx.currentTime);

    const delayL = ctx.createDelay(1.0);
    const delayR = ctx.createDelay(1.0);
    const delayL2 = ctx.createDelay(1.0);
    const delayR2 = ctx.createDelay(1.0);
    delayL.delayTime.setValueAtTime(0.041, ctx.currentTime);
    delayR.delayTime.setValueAtTime(0.067, ctx.currentTime);
    delayL2.delayTime.setValueAtTime(0.118, ctx.currentTime);
    delayR2.delayTime.setValueAtTime(0.151, ctx.currentTime);

    const fbLR = ctx.createGain();
    const fbRL = ctx.createGain();
    fbLR.gain.setValueAtTime(0.24, ctx.currentTime);
    fbRL.gain.setValueAtTime(0.24, ctx.currentTime);

    const reverbReturn = ctx.createGain();
    reverbReturn.gain.setValueAtTime(0.36, ctx.currentTime);

    this.reverbSend.connect(reverbFilter);
    reverbFilter.connect(delayL);
    reverbFilter.connect(delayR);
    reverbFilter.connect(delayL2);
    reverbFilter.connect(delayR2);

    // Cross-feedback ping-pong
    delayL.connect(fbLR);
    fbLR.connect(delayR);
    delayR.connect(fbRL);
    fbRL.connect(delayL);

    if (typeof ctx.createStereoPanner === 'function') {
      const panL = ctx.createStereoPanner();
      const panR = ctx.createStereoPanner();
      const panL2 = ctx.createStereoPanner();
      const panR2 = ctx.createStereoPanner();
      panL.pan.setValueAtTime(-0.78, ctx.currentTime);
      panR.pan.setValueAtTime(0.78, ctx.currentTime);
      panL2.pan.setValueAtTime(0.45, ctx.currentTime);
      panR2.pan.setValueAtTime(-0.45, ctx.currentTime);

      delayL.connect(panL);
      delayR.connect(panR);
      delayL2.connect(panL2);
      delayR2.connect(panR2);
      panL.connect(reverbReturn);
      panR.connect(reverbReturn);
      panL2.connect(reverbReturn);
      panR2.connect(reverbReturn);
    } else {
      delayL.connect(reverbReturn);
      delayR.connect(reverbReturn);
      delayL2.connect(reverbReturn);
      delayR2.connect(reverbReturn);
    }

    const masterHighpass = ctx.createBiquadFilter();
    masterHighpass.type = 'highpass';
    masterHighpass.frequency.setValueAtTime(210, ctx.currentTime);

    this.dryBus.connect(this.masterGain);
    reverbReturn.connect(this.masterGain);
    this.masterGain.connect(masterHighpass);
    masterHighpass.connect(this.compressor);
    this.compressor.connect(ctx.destination);

    // Pre-bake reusable white noise buffer (1.5s) for crisp zero-GC transients
    const bufLen = Math.floor(ctx.sampleRate * 1.5);
    this.noiseBuffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  _connectOutput(node, { pan = 0, wet = 0.24, isBgm = false } = {}) {
    const ctx = this.ctx;
    if (!ctx || !this.dryBus) return;

    let target = node;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      const clamped = Math.max(-0.95, Math.min(0.95, pan));
      panner.pan.setValueAtTime(clamped, ctx.currentTime);
      node.connect(panner);
      target = panner;
    }

    const dryTarget = isBgm ? (this.bgmBus || this.dryBus) : (this.sfxBus || this.dryBus);
    const volScale = isBgm ? this.bgmVolume : this.sfxVolume;
    target.connect(dryTarget);
    if (wet > 0 && volScale > 0 && this.reverbSend) {
      const sendGain = ctx.createGain();
      sendGain.gain.setValueAtTime(wet * volScale, ctx.currentTime);
      target.connect(sendGain);
      sendGain.connect(this.reverbSend);
    }
  }

  setBgmVolume(val) {
    this.bgmVolume = Math.max(0, Math.min(1, Number(val)));
    if (this.bgmBus && this.ctx) {
      this.bgmBus.gain.setValueAtTime(this.bgmVolume, this.ctx.currentTime);
    }
  }

  setSfxVolume(val) {
    this.sfxVolume = Math.max(0, Math.min(1, Number(val)));
    if (this.sfxBus && this.ctx) {
      this.sfxBus.gain.setValueAtTime(this.sfxVolume, this.ctx.currentTime);
    }
  }

  _canPlay(key, minGapMs = 0) {
    if (minGapMs <= 0) return true;
    const now = performance.now();
    const last = this._lastPlayedAt[key] || 0;
    if (now - last < minGapMs) return false;
    this._lastPlayedAt[key] = now;
    return true;
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  toggleBgm() {
    this.init();
    this.bgmEnabled = !this.bgmEnabled;
    if (this.bgmEnabled) {
      this._startBgm();
    } else {
      this._stopBgm();
    }
    return this.bgmEnabled;
  }

  setBgmMode(mode = 'menu') {
    const next = (mode === 'boss' || mode === 'battle') ? mode : 'menu';
    if (this.bgmMode === next) return;
    this.bgmMode = next;
    this.bgmStep = 0;
    if (this.bgmEnabled && this.ctx && this.ctx.state === 'running') {
      this._startBgm();
    }
  }

  _startBgm() {
    if (this.bgmTimer) clearInterval(this.bgmTimer);

    if (this.bgmMode === 'boss') {
      // ULTRA-INTENSE 16-bit Boss Climax Theme (130ms fast tempo, dual-voice heroic Phrygian lead + rapid percussion!)
      const bossLead = [
        329.63, 493.88, 659.25, 698.46, // Em -> F
        659.25, 622.25, 493.88, 659.25, // Phrygian tension
        523.25, 659.25, 783.99, 698.46, // C -> Em -> F
        659.25, 587.33, 523.25, 493.88, // Descending fury
        329.63, 659.25, 783.99, 987.77, // High heroic climb!
        932.33, 880.00, 783.99, 698.46,
        659.25, 783.99, 880.00, 987.77,
        1046.50, 987.77, 880.00, 783.99
      ];

      this.bgmTimer = setInterval(() => {
        if (!this.bgmEnabled || this.bgmVolume <= 0 || !this.ctx || this.ctx.state !== 'running') return;
        const step = this.bgmStep % bossLead.length;
        const note = bossLead[step];
        const pan = ((step % 4) - 1.5) * 0.30;
        const isAccent = step % 4 === 0;
        const isHalfBeat = step % 2 === 0;

        // Sharp energetic synth-harp lead
        this._playTone(note, isAccent ? 'sawtooth' : 'triangle', isAccent ? 0.20 : 0.14, isAccent ? 0.036 : 0.026, pan, 0.32, true);
        this._playHarpNote(note, 0.22, isAccent ? 0.042 : 0.028, -pan * 0.5, 0.34, true);

        if (isAccent) {
          this._playHarpNote(note * 1.5, 0.24, 0.026, -pan, 0.38, true);
          this._playSoftWhoosh(0.045, 0.022, 0, 3200, true);
        } else if (!isHalfBeat) {
          this._playSoftWhoosh(0.028, 0.016, pan * 0.4, 5200, true);
        }
        this.bgmStep++;
      }, 130);
      return;
    }

    if (this.bgmMode === 'battle') {
      // Exciting 16-bit Heroic Battle Theme (175ms upbeat tempo, D minor / Dorian adventure groove)
      const battleLead = [
        293.66, 349.23, 440.00, 587.33, // Dm
        523.25, 440.00, 392.00, 440.00, // C -> G -> Am
        349.23, 440.00, 523.25, 659.25, // F -> C
        587.33, 523.25, 440.00, 392.00, // Dm -> C -> G
        293.66, 440.00, 587.33, 698.46, // Dm heroic rise
        659.25, 587.33, 523.25, 440.00,
        392.00, 493.88, 587.33, 659.25, // G major Dorian lift
        587.33, 523.25, 440.00, 349.23
      ];

      this.bgmTimer = setInterval(() => {
        if (!this.bgmEnabled || this.bgmVolume <= 0 || !this.ctx || this.ctx.state !== 'running') return;
        const step = this.bgmStep % battleLead.length;
        const note = battleLead[step];
        const pan = ((step % 4) - 1.5) * 0.25;
        const isAccent = step % 4 === 0;
        this._playHarpNote(note, isAccent ? 0.34 : 0.24, isAccent ? 0.044 : 0.032, pan, 0.38, true);
        if (isAccent) {
          this._playHarpNote(note * 1.5, 0.22, 0.018, -pan, 0.36, true);
        } else if (step % 2 === 1) {
          this._playSoftWhoosh(0.030, 0.012, pan * 0.5, 4400, true);
        }
        this.bgmStep++;
      }, 175);
      return;
    }

    // 'menu': Serene Enchanted Forest Harp Arpeggio (Title & Shop)
    const melody = [
      261.63, 329.63, 392.00, 523.25, // C major
      196.00, 293.66, 392.00, 493.88, // G major
      220.00, 261.63, 329.63, 440.00, // A minor
      174.61, 261.63, 349.23, 440.00  // F major
    ];

    this.bgmTimer = setInterval(() => {
      if (!this.bgmEnabled || this.bgmVolume <= 0 || !this.ctx || this.ctx.state !== 'running') return;
      const step = this.bgmStep % melody.length;
      const note = melody[step];
      const pan = ((step % 4) - 1.5) * 0.24; // Gentle stereo harp shimmer
      this._playHarpNote(note, 0.54, 0.036, pan, 0.48, true);
      this.bgmStep++;
    }, 280);
  }

  _stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  play(name, pan = 0) {
    if (!this.enabled) return;
    this.init();
    // Never schedule audio nodes onto a suspended AudioContext (prevents all queued sounds bursting at t=0 on first click!)
    if (!this.ctx || this.ctx.state !== 'running') return;

    // Slight organic stereo jitter when caller doesn't specify explicit pan
    const p = pan !== 0 ? pan : (Math.random() - 0.5) * 0.28;

    try {
      switch (name) {
        // --- 1. CUTE ANIMAL VOICES (Throttled so BGM stays clear & pleasant) ---
        case 'duck_quack':
        case 'shoot_mg':
          if (this._canPlay('duck_quack', 420)) this._playDuckQuack(p);
          break;

        case 'penguin_slide':
        case 'shoot_flak':
          if (this._canPlay('penguin_slide', 450)) this._playPenguinSlide(p);
          break;

        case 'shiba_bark':
        case 'shoot_railgun':
          if (this._canPlay('shiba_bark', 550)) this._playShibaBark(p);
          break;

        case 'capybara_splash':
        case 'shoot_mortar':
          if (this._canPlay('capybara_splash', 550)) this._playCapybaraSplash(p);
          break;

        case 'hamster_squeak':
        case 'shoot_tesla':
          if (this._canPlay('hamster_squeak', 800)) this._playHamsterSqueak(p);
          break;

        case 'cat_buff':
          if (this._canPlay('cat_buff', 300)) this._playCatBuff();
          break;

        case 'cat_buff_aura':
          if (this._canPlay('cat_buff_aura', 380)) this._playCatBuffAura();
          break;

        case 'raccoon_debuff':
          if (this._canPlay('raccoon_debuff', 300)) this._playRaccoonDebuff();
          break;

        case 'raccoon_debuff_aura':
          if (this._canPlay('raccoon_debuff_aura', 380)) this._playRaccoonDebuffAura();
          break;

        case 'monkey_drum':
          if (this._canPlay('monkey_drum', 700)) this._playMonkeyDrum(p);
          break;

        case 'fox_meteor':
          if (this._canPlay('fox_meteor', 250)) this._playFoxMeteor(p);
          break;

        case 'unicorn_charge':
          if (this._canPlay('unicorn_charge', 220)) this._playUnicornCharge(p);
          break;

        case 'unicorn_charge_full':
          if (this._canPlay('unicorn_charge_full', 300)) this._playUnicornChargeFull();
          break;

        case 'unicorn_blast':
          if (this._canPlay('unicorn_blast', 250)) this._playUnicornBlast();
          break;

        // --- 2. FANTASY FEEDING & MAGIC ---
        case 'reload_start':
        case 'feed_start':
          if (this._canPlay('reload_start', 120)) this._playFeedingMunch(p);
          break;

        case 'reload_complete':
        case 'feed_complete':
          if (this._canPlay('reload_complete', 150)) this._playFantasyHarpChord();
          break;

        case 'reload_empty':
          if (this._canPlay('reload_empty', 350)) {
            this._playTone(290, 'sine', 0.08, 0.06, p, 0.25);
          }
          break;

        case 'hit':
          if (this._canPlay('hit', 120)) this._playWoodClack(p, false);
          break;

        case 'armor_clank':
          if (this._canPlay('armor_clank', 130)) this._playWoodClack(p, true);
          break;

        case 'shield_hit':
          if (this._canPlay('shield_hit', 120)) this._playCrystalHum(p);
          break;

        case 'explosion':
          if (this._canPlay('explosion', 110)) this._playMagicRumble(p);
          break;

        // --- ASTRAL SOVEREIGN & STUN CUSTOM SFX ---
        case 'rift_blink':
          if (this._canPlay('rift_blink', 160)) this._playRiftBlink(p);
          break;

        case 'void_gate':
          if (this._canPlay('void_gate', 260)) this._playVoidGate(p);
          break;

        case 'astral_orb_fire':
          if (this._canPlay('astral_orb_fire', 180)) this._playAstralOrbFire(p);
          break;

        case 'nova_charge':
          if (this._canPlay('nova_charge', 600)) this._playNovaCharge();
          break;

        case 'nova_launch':
          if (this._canPlay('nova_launch', 400)) this._playNovaLaunch();
          break;

        case 'nova_backlash':
          if (this._canPlay('nova_backlash', 400)) this._playNovaBacklash();
          break;

        case 'stun_zap':
          if (this._canPlay('stun_zap', 200)) this._playStunZap(p);
          break;

        case 'emp_shock':
          this._playCurseSound(p);
          break;

        case 'boss_warning':
        case 'dragon_roar':
          this._playDragonRoar();
          break;

        case 'coin_chime':
        case 'coin_collect':
          if (this._canPlay('coin_chime', 150)) this._playCoinChime(p);
          break;

        case 'wave_clear':
          this._playSanctuaryVictory();
          break;
      }
    } catch (e) {
      // Audio fallback
    }
  }

  // --- DUCK QUACK (Dual-formant nasal vocalization + soft air pop) ---
  _playDuckQuack(pan = 0) {
    const t = this.ctx.currentTime;
    const pitchVar = 0.94 + Math.random() * 0.12;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(490 * pitchVar, t);
    osc.frequency.exponentialRampToValueAtTime(255 * pitchVar, t + 0.11);

    sub.type = 'triangle';
    sub.frequency.setValueAtTime(245 * pitchVar, t);
    sub.frequency.exponentialRampToValueAtTime(140 * pitchVar, t + 0.11);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(920, t);
    filter.frequency.exponentialRampToValueAtTime(640, t + 0.11);
    filter.Q.setValueAtTime(4.2, t);

    gain.gain.setValueAtTime(0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    this._connectOutput(gain, { pan, wet: 0.16 });

    osc.start(t);
    sub.start(t);
    osc.stop(t + 0.12);
    sub.stop(t + 0.12);
  }

  // --- SHIBA HOLY LASER BEAM (Crisp resonant laser zap + crystalline shimmer) ---
  _playShibaBark(pan = 0) {
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const beam = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    // Resonant laser sweep: bright high-to-mid zap
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1520, t);
    osc.frequency.exponentialRampToValueAtTime(310, t + 0.14);

    beam.type = 'sine';
    beam.frequency.setValueAtTime(2280, t);
    beam.frequency.exponentialRampToValueAtTime(760, t + 0.13);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3200, t);
    filter.frequency.exponentialRampToValueAtTime(750, t + 0.14);
    filter.Q.setValueAtTime(3.2, t);

    gain.gain.setValueAtTime(0.095, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

    osc.connect(filter);
    filter.connect(gain);
    beam.connect(gain);
    this._connectOutput(gain, { pan, wet: 0.32 });

    osc.start(t);
    beam.start(t);
    osc.stop(t + 0.15);
    beam.stop(t + 0.15);

    // Light crystalline laser tail
    this._playHarpNote(1567.98, 0.18, 0.032, Math.min(0.8, pan + 0.2), 0.45);
  }

  // --- PENGUIN CHIRP & ICE SLIDE ---
  _playPenguinSlide(pan = 0) {
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const harm = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(840, t);
    osc.frequency.linearRampToValueAtTime(1320, t + 0.09);

    harm.type = 'triangle';
    harm.frequency.setValueAtTime(1680, t);
    harm.frequency.linearRampToValueAtTime(2400, t + 0.09);

    const harmGain = this.ctx.createGain();
    harmGain.gain.setValueAtTime(0.28, t);

    gain.gain.setValueAtTime(0.065, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.10);

    osc.connect(gain);
    harm.connect(harmGain);
    harmGain.connect(gain);
    this._connectOutput(gain, { pan, wet: 0.28 });

    osc.start(t);
    harm.start(t);
    osc.stop(t + 0.10);
    harm.stop(t + 0.10);

    // Soft frosty snow whoosh
    this._playSoftWhoosh(0.18, 0.065, pan, 1400);
  }

  // --- CAPYBARA CLEAR WATER DROPLET ("Bloop-bloop~ น้ำใสๆ") ---
  _playCapybaraSplash(pan = 0) {
    const t = this.ctx.currentTime;
    const pitchVar = 0.94 + Math.random() * 0.12;

    // Primary clear water droplet (upward sine pitch glide)
    const drop1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    drop1.type = 'sine';
    drop1.frequency.setValueAtTime(520 * pitchVar, t);
    drop1.frequency.exponentialRampToValueAtTime(1320 * pitchVar, t + 0.075);
    gain1.gain.setValueAtTime(0.001, t);
    gain1.gain.linearRampToValueAtTime(0.095, t + 0.01);
    gain1.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    drop1.connect(gain1);
    this._connectOutput(gain1, { pan: Math.max(-0.85, pan - 0.15), wet: 0.42 });
    drop1.start(t);
    drop1.stop(t + 0.095);

    // Secondary sparkling bubble ripple
    const drop2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    drop2.type = 'sine';
    drop2.frequency.setValueAtTime(760 * pitchVar, t + 0.04);
    drop2.frequency.exponentialRampToValueAtTime(1780 * pitchVar, t + 0.11);
    gain2.gain.setValueAtTime(0.001, t + 0.04);
    gain2.gain.linearRampToValueAtTime(0.065, t + 0.05);
    gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    drop2.connect(gain2);
    this._connectOutput(gain2, { pan: Math.min(0.85, pan + 0.18), wet: 0.46 });
    drop2.start(t + 0.04);
    drop2.stop(t + 0.125);

    // Airy high-frequency water mist shimmer
    this._playSoftWhoosh(0.11, 0.025, pan, 2600);
  }

  // --- HAMSTER ELECTRIC SPARK (Light airy zap, no repetitive drum beat) ---
  _playHamsterSqueak(pan = 0) {
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1950, t);
    osc.frequency.exponentialRampToValueAtTime(2650, t + 0.035);
    osc.frequency.exponentialRampToValueAtTime(1450, t + 0.08);

    gain.gain.setValueAtTime(0.032, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);

    osc.connect(gain);
    this._connectOutput(gain, { pan, wet: 0.24 });

    osc.start(t);
    osc.stop(t + 0.09);

    // Tiny airy electric crackle
    this._playSoftWhoosh(0.06, 0.018, pan, 3400);
  }

  // --- FEEDING ACTION (Nom Nom munch) ---
  _playFeedingMunch(pan = 0) {
    this._playTone(520, 'sine', 0.045, 0.08, pan - 0.12, 0.22);
    setTimeout(() => {
      if (this.ctx) this._playTone(470, 'sine', 0.055, 0.09, pan + 0.12, 0.22);
    }, 68);
  }

  // --- FANTASY CELESTIAL HARP CHORD ---
  _playFantasyHarpChord() {
    const notes = [523.25, 659.25, 783.99, 1046.50];
    const pans = [-0.45, -0.15, 0.15, 0.45];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        if (this.ctx) this._playHarpNote(freq, 0.42, 0.085, pans[idx], 0.46);
      }, idx * 42);
    });
  }

  _playCatBuff() {
    // Lucky Maneki gold coin bell cascade across stereo field
    const notes = [880, 1174.66, 1318.51, 1760];
    const pans = [-0.5, -0.18, 0.18, 0.5];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        if (this.ctx) this._playHarpNote(freq, 0.34, 0.085, pans[idx], 0.45);
      }, idx * 38);
    });
  }

  _playCatBuffAura() {
    // Continuous gentle shimmering blessing chime pulse while Cat buff is active
    const notes = [1318.51, 1567.98, 1760.0, 2093.0];
    const freq = notes[Math.floor(Math.random() * notes.length)];
    const pan = (Math.random() - 0.5) * 0.85;
    this._playHarpNote(freq, 0.38, 0.028, pan, 0.55);
  }

  _playRaccoonDebuff() {
    // Deep resonant hex chant + eerie downward arcane shimmer
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(155, t);
    osc.frequency.linearRampToValueAtTime(235, t + 0.07);
    osc.frequency.exponentialRampToValueAtTime(88, t + 0.30);

    sub.type = 'sine';
    sub.frequency.setValueAtTime(95, t);
    sub.frequency.exponentialRampToValueAtTime(52, t + 0.30);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, t);
    filter.frequency.exponentialRampToValueAtTime(220, t + 0.30);
    filter.Q.setValueAtTime(3.2, t);

    gain.gain.setValueAtTime(0.21, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    this._connectOutput(gain, { pan: 0, wet: 0.38 });

    osc.start(t);
    sub.start(t);
    osc.stop(t + 0.32);
    sub.stop(t + 0.32);
  }

  _playRaccoonDebuffAura() {
    // Continuous eerie violet hex shimmer while Raccoon debuff is active
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const startFreq = 520 + Math.random() * 140;
    const pan = (Math.random() - 0.5) * 0.85;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 0.68, t + 0.32);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.032, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);

    osc.connect(gain);
    this._connectOutput(gain, { pan, wet: 0.52 });

    osc.start(t);
    osc.stop(t + 0.35);
    this._playSoftWhoosh(0.18, 0.014, pan, 2600);
  }

  _playMonkeyDrum(pan = 0) {
    // Soft warm bongo thump (gentle volume so rapid overdrive stays pleasant)
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const slap = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const slapGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(64, t + 0.11);

    slap.type = 'sine';
    slap.frequency.setValueAtTime(280, t);
    slap.frequency.exponentialRampToValueAtTime(115, t + 0.03);
    slapGain.gain.setValueAtTime(0.14, t);
    slapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);

    gain.gain.setValueAtTime(0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

    osc.connect(gain);
    slap.connect(slapGain);
    slapGain.connect(gain);
    this._connectOutput(gain, { pan, wet: 0.16 });

    osc.start(t);
    slap.start(t);
    osc.stop(t + 0.12);
    slap.stop(t + 0.035);
  }

  _playFoxMeteor(pan = 0) {
    // Starfall meteor impact + sub-bass + sparkling chime
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(440, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.32);

    sub.type = 'sine';
    sub.frequency.setValueAtTime(120, t);
    sub.frequency.exponentialRampToValueAtTime(36, t + 0.32);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, t);
    filter.frequency.exponentialRampToValueAtTime(220, t + 0.32);

    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    this._connectOutput(gain, { pan, wet: 0.42 });

    osc.start(t);
    sub.start(t);
    osc.stop(t + 0.34);
    sub.stop(t + 0.34);

    // Starlight sparkle tail
    this._playHarpNote(1318.5, 0.28, 0.05, pan + 0.25, 0.5);
  }

  _playUnicornCharge(pan = 0) {
    // Ascending shimmering prism energy swell while holding charge
    const t = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(440, t);
    osc1.frequency.exponentialRampToValueAtTime(880, t + 0.22);
    osc2.frequency.setValueAtTime(660, t);
    osc2.frequency.exponentialRampToValueAtTime(1320, t + 0.22);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.055, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

    osc1.connect(gain);
    osc2.connect(gain);
    this._connectOutput(gain, { pan, wet: 0.42 });

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.25);
    osc2.stop(t + 0.25);
  }

  _playUnicornChargeFull() {
    // Radiant crystal chime triad signaling 100% Full Charge!
    const notes = [1046.50, 1318.51, 1567.98, 2093.00];
    const pans = [-0.45, -0.15, 0.15, 0.45];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        if (this.ctx) this._playHarpNote(freq, 0.36, 0.075, pans[idx], 0.52);
      }, idx * 32);
    });
  }

  _playUnicornBlast() {
    // Lush detuned prism chord + crystalline sweep + airy rainbow shimmer
    const t = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(1180, t);
    osc1.frequency.exponentialRampToValueAtTime(310, t + 0.34);
    osc2.frequency.setValueAtTime(1770, t);
    osc2.frequency.exponentialRampToValueAtTime(465, t + 0.34);

    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);

    osc1.connect(gain);
    osc2.connect(gain);
    this._connectOutput(gain, { pan: 0, wet: 0.48 });

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.36);
    osc2.stop(t + 0.36);

    this._playSoftWhoosh(0.24, 0.04, 0, 2400);
    this._playHarpNote(1046.5, 0.42, 0.06, -0.45, 0.55);
    this._playHarpNote(1567.98, 0.42, 0.05, 0.45, 0.55);
  }

  _playHarpNote(freq, duration = 0.45, gainVal = 0.05, pan = 0, wet = 0.40, isBgm = false) {
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const overtoneGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, t);
    overtoneGain.gain.setValueAtTime(0.18, t);
    overtoneGain.gain.exponentialRampToValueAtTime(0.01, t + duration * 0.45);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(gainVal, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    this._connectOutput(gain, { pan, wet, isBgm });

    osc.start(t);
    overtone.start(t);
    osc.stop(t + duration);
    overtone.stop(t + duration);
  }

  _playPadNote(freq, duration = 1.0, gainVal = 0.025, pan = 0) {
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, t);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(gainVal, t + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(filter);
    filter.connect(gain);
    this._connectOutput(gain, { pan, wet: 0.42 });

    osc.start(t);
    osc.stop(t + duration);
  }

  _playWoodClack(pan = 0, isMetallic = false) {
    const t = this.ctx.currentTime;
    const pitchVar = 0.9 + Math.random() * 0.2;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (isMetallic) {
      // Crisp light metallic ping (no low bass)
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(960 * pitchVar, t);
      osc.frequency.exponentialRampToValueAtTime(680 * pitchVar, t + 0.045);
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    } else {
      // Airy crisp light tap (zero low/bassy thud)
      osc.type = 'sine';
      osc.frequency.setValueAtTime(920 * pitchVar, t);
      osc.frequency.exponentialRampToValueAtTime(620 * pitchVar, t + 0.028);
      gain.gain.setValueAtTime(0.038, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
    }

    osc.connect(gain);
    this._connectOutput(gain, { pan, wet: isMetallic ? 0.22 : 0.10 });

    osc.start(t);
    osc.stop(t + 0.055);
  }

  _playCrystalHum(pan = 0) {
    const t = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(784, t); // G5
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1174.66, t); // D6 fifth shimmer

    gain.gain.setValueAtTime(0.10, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);

    osc1.connect(gain);
    osc2.connect(gain);
    this._connectOutput(gain, { pan, wet: 0.44 });

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.19);
    osc2.stop(t + 0.19);
  }

  _playMagicRumble(pan = 0) {
    const t = this.ctx.currentTime;
    // Light mid-band magical burst (no heavy sub-bass)
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(680, t);
      filter.frequency.exponentialRampToValueAtTime(280, t + 0.22);
      filter.Q.setValueAtTime(1.1, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      noise.connect(filter);
      filter.connect(gain);
      this._connectOutput(gain, { pan, wet: 0.30 });
      noise.start(t);
      noise.stop(t + 0.24);
    }
  }

  _playCurseSound(pan = 0) {
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.36);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(160, t + 0.36);

    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);

    osc.connect(filter);
    filter.connect(gain);
    this._connectOutput(gain, { pan, wet: 0.40 });

    osc.start(t);
    osc.stop(t + 0.36);
  }

  _playCoinChime(pan = 0) {
    const t = this.ctx.currentTime;
    const pitchVar = 0.97 + Math.random() * 0.06;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'sine';

    osc1.frequency.setValueAtTime(987.77 * pitchVar, t); // B5
    osc1.frequency.setValueAtTime(1318.51 * pitchVar, t + 0.035); // E6

    osc2.frequency.setValueAtTime(1975.53 * pitchVar, t); // B6 harmonic
    osc2.frequency.setValueAtTime(2637.02 * pitchVar, t + 0.035); // E7 harmonic

    gain.gain.setValueAtTime(0.032, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.20);

    osc1.connect(gain);
    osc2.connect(gain);
    this._connectOutput(gain, { pan, wet: 0.24 });

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.20);
    osc2.stop(t + 0.20);
  }

  _playDragonRoar() {
    // Massive layered boss roar + cavern reverb + ground rumble
    const t = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'square';
    sub.type = 'sine';

    osc1.frequency.setValueAtTime(112, t);
    osc1.frequency.exponentialRampToValueAtTime(36, t + 1.25);

    osc2.frequency.setValueAtTime(76, t);
    osc2.frequency.exponentialRampToValueAtTime(27, t + 1.25);

    sub.frequency.setValueAtTime(58, t);
    sub.frequency.exponentialRampToValueAtTime(24, t + 1.25);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, t);
    filter.frequency.linearRampToValueAtTime(150, t + 1.25);
    filter.Q.setValueAtTime(3.2, t);

    gain.gain.setValueAtTime(0.28, t);
    gain.gain.linearRampToValueAtTime(0.36, t + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.4);

    osc1.connect(filter);
    osc2.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    this._connectOutput(gain, { pan: 0, wet: 0.48 });

    osc1.start(t);
    osc2.start(t);
    sub.start(t);
    osc1.stop(t + 1.4);
    osc2.stop(t + 1.4);
    sub.stop(t + 1.4);

    this._playSoftWhoosh(0.9, 0.18, 0, 320);
  }

  _playDragonHorn() {
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.linearRampToValueAtTime(130.81, t + 0.25);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, t);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
    osc.connect(filter);
    filter.connect(gain);
    this._connectOutput(gain, { pan: 0, wet: 0.46 });
    osc.start(t);
    osc.stop(t + 0.58);
  }

  _playSanctuaryVictory() {
    const notes = [440, 554.37, 659.25, 880]; // A major celestial fanfare
    const pans = [-0.5, -0.18, 0.18, 0.5];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        if (this.ctx) this._playHarpNote(freq, 0.55, 0.095, pans[idx], 0.52);
      }, idx * 70);
    });
  }

  // --- 7 CUSTOM ASTRAL SOVEREIGN & STUN SFX ---
  _playRiftBlink(pan = 0) {
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1120, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.08);
    osc.frequency.exponentialRampToValueAtTime(1740, t + 0.19);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(gain);
    this._connectOutput(gain, { pan, wet: 0.42 });
    osc.start(t);
    osc.stop(t + 0.23);

    this._playSoftWhoosh(0.16, 0.06, pan, 1900);
    this._playHarpNote(1567.98, 0.16, 0.038, pan, 0.48);
  }

  _playVoidGate(pan = 0) {
    const t = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(88, t);
    sub.frequency.exponentialRampToValueAtTime(176, t + 0.36);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(260, t);
    filter.frequency.exponentialRampToValueAtTime(1180, t + 0.36);
    filter.Q.setValueAtTime(3.0, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.12, t + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
    sub.connect(filter);
    filter.connect(gain);
    this._connectOutput(gain, { pan, wet: 0.52 });
    sub.start(t);
    sub.stop(t + 0.46);

    this._playHarpNote(523.25, 0.35, 0.045, Math.max(-0.8, pan - 0.2), 0.55);
    this._playHarpNote(783.99, 0.38, 0.04, Math.min(0.8, pan + 0.2), 0.55);
  }

  _playAstralOrbFire(pan = 0) {
    const t = this.ctx.currentTime;
    const freqs = [1480, 1180, 880];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const st = t + idx * 0.032;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, st);
      osc.frequency.exponentialRampToValueAtTime(f * 0.46, st + 0.11);
      gain.gain.setValueAtTime(0.001, st);
      gain.gain.linearRampToValueAtTime(0.075, st + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.12);
      osc.connect(gain);
      this._connectOutput(gain, { pan: pan + (idx - 1) * 0.15, wet: 0.38 });
      osc.start(st);
      osc.stop(st + 0.13);
    });
  }

  _playNovaCharge() {
    const t = this.ctx.currentTime;
    const dur = 1.15;
    const bass = this.ctx.createOscillator();
    const high = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    bass.type = 'sawtooth';
    bass.frequency.setValueAtTime(64, t);
    bass.frequency.exponentialRampToValueAtTime(220, t + dur);

    high.type = 'sine';
    high.frequency.setValueAtTime(320, t);
    high.frequency.exponentialRampToValueAtTime(1320, t + dur);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(360, t);
    filter.frequency.exponentialRampToValueAtTime(2800, t + dur);

    gain.gain.setValueAtTime(0.005, t);
    gain.gain.linearRampToValueAtTime(0.14, t + dur * 0.85);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.08);

    bass.connect(filter);
    high.connect(filter);
    filter.connect(gain);
    this._connectOutput(gain, { pan: 0, wet: 0.55 });
    bass.start(t);
    high.start(t);
    bass.stop(t + dur + 0.1);
    high.stop(t + dur + 0.1);
  }

  _playNovaLaunch() {
    const t = this.ctx.currentTime;
    const boom = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(195, t);
    boom.frequency.exponentialRampToValueAtTime(36, t + 0.48);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
    boom.connect(gain);
    this._connectOutput(gain, { pan: 0, wet: 0.45 });
    boom.start(t);
    boom.stop(t + 0.55);

    this._playSoftWhoosh(0.45, 0.12, 0, 950);
    this._playHarpNote(987.77, 0.55, 0.06, 0, 0.6);
  }

  _playNovaBacklash() {
    const t = this.ctx.currentTime;
    // 1. High-voltage backlash snap
    const zap = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    zap.type = 'sawtooth';
    zap.frequency.setValueAtTime(2200, t);
    zap.frequency.exponentialRampToValueAtTime(180, t + 0.24);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    zap.connect(gain);
    this._connectOutput(gain, { pan: 0, wet: 0.36 });
    zap.start(t);
    zap.stop(t + 0.28);

    // 2. Shatter crystal + triumphant stun chord
    this._playSoftWhoosh(0.24, 0.10, 0, 2600);
    [783.99, 987.77, 1174.66, 1567.98].forEach((freq, idx) => {
      setTimeout(() => {
        if (this.ctx) this._playHarpNote(freq, 0.36, 0.065, (idx - 1.5) * 0.25, 0.52);
      }, idx * 42);
    });
  }

  _playStunZap(pan = 0) {
    const t = this.ctx.currentTime;
    // Electric crackle zap
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.09);
    gain.gain.setValueAtTime(0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
    osc.connect(gain);
    this._connectOutput(gain, { pan, wet: 0.28 });
    osc.start(t);
    osc.stop(t + 0.11);

    // Retro dizzy golden star twinkle (3 quick sparkles)
    [1046.5, 1318.5, 1567.98].forEach((f, idx) => {
      setTimeout(() => {
        if (this.ctx) this._playTone(f, 'triangle', 0.09, 0.055, pan, 0.35);
      }, 40 + idx * 55);
    });
  }

  _playSoftWhoosh(duration, gainVal, pan = 0, centerFreq = 650, isBgm = false) {
    if (!this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, t);
    filter.Q.setValueAtTime(1.4, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainVal, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    noise.connect(filter);
    filter.connect(gain);
    this._connectOutput(gain, { pan, wet: 0.26, isBgm });
    noise.start(t);
    noise.stop(t + duration);
  }

  _playTone(freq, type = 'sine', duration = 0.1, gainVal = 0.1, pan = 0, wet = 0.22, isBgm = false) {
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(gainVal, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    this._connectOutput(gain, { pan, wet, isBgm });
    osc.start(t);
    osc.stop(t + duration);
  }
}
