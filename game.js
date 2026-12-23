/* زومبي AR v4 — 3D skinned zombies, blood, weapon feel (three.js world rendered over the camera) */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var qs = new URLSearchParams(location.search);
  var TEST = qs.has('test');
  var diagLines = [];

  function logit(s) { diagLines.push(s); if (diagLines.length > 40) diagLines.shift(); }
  function fail(where, e) {
    logit(where + ': ' + (e && e.message ? e.message : e));
    var el = $('err');
    if (el) { el.style.display = 'block'; el.textContent = diagLines.slice(-6).join('\n'); }
    if (window.console) console.error(where, e);
  }
  window.addEventListener('error', function (e) { fail('err', e.error || e.message); });

  /* ================================================================== *
   *  zombie types (3D models from vinish.dev, CC BY 4.0; sprite fallback)
   * ================================================================== */
  var ZT = {
    walker: { model: 'z3_walker.glb', scale: 1.0, speed: 0.95, hp: 30, score: 100, dmg: 9, atk: 'Attack', runClip: false, scream: false,
      skin: '#94a97f', skinDk: '#66784f', shirt: '#6b5c4b', shirtDk: '#4a3f33', pants: '#3a3e44', pantsDk: '#26292d', blood: '#6d1a17', h: 1.0, wide: 1.0,
      spr: 'z_walker.png', fw: 128, fh: 256, aspect: 0.5, span: 1.87 },
    runner: { model: 'z3_runner.glb', scale: 0.97, speed: 2.15, hp: 20, score: 150, dmg: 8, atk: 'Bite', runClip: true, scream: false,
      skin: '#b39c72', skinDk: '#8a7550', shirt: '#8e3a2b', shirtDk: '#5f241a', pants: '#2f3236', pantsDk: '#1e2023', blood: '#5e1412', h: 1.06, wide: 0.86,
      spr: 'z_runner.png', fw: 128, fh: 256, aspect: 0.5, span: 1.778 },
    brute: { model: 'z3_brute.glb', scale: 1.12, speed: 0.62, hp: 95, score: 300, dmg: 18, atk: 'Attack', runClip: false, scream: true,
      skin: '#839087', skinDk: '#58665d', shirt: '#4d4238', shirtDk: '#312a23', pants: '#26292c', pantsDk: '#171a1c', blood: '#5b1613', h: 1.3, wide: 1.34,
      spr: 'z_brute.png', fw: 182, fh: 256, aspect: 0.7109, span: 2.14 },
    boss: { model: 'z3_boss.glb', scale: 1.2, speed: 0.55, hp: 320, score: 1200, dmg: 24, atk: 'Attack', runClip: false, scream: true, eyes: '#ff3a25',
      skin: '#5d6a60', skinDk: '#3d4841', shirt: '#3b2828', shirtDk: '#241616', pants: '#15171a', pantsDk: '#0b0c0e', blood: '#7a0f0c', h: 1.55, wide: 1.44,
      spr: 'z_boss.png', fw: 128, fh: 256, aspect: 0.5, span: 1.925 }
  };
  var TYPES = ['walker', 'runner', 'brute', 'boss'];
  var WALK_F = 10, DEATH_F = 6, FRAME_W = 112, FRAME_H = 224, FRAMES = WALK_F + DEATH_F;


  function paintZombie(g, T, frame) {
    var cx = FRAME_W / 2, groundY = FRAME_H - 4;
    var dying = frame >= WALK_F;
    var dt = dying ? (frame - WALK_F) / (DEATH_F - 1) : 0;
    var phase = dying ? Math.PI * 0.35 : (frame / WALK_F) * Math.PI * 2;

    var bs = (150 * T.h) / 150 * 0.78;              // px per body unit (base frame is 112x224)
    var legLen = 74 * bs, torsoH = 58 * bs, headR = 20 * bs;
    var wide = T.wide;

    g.save();
    if (dying) {
      g.translate(cx, groundY);
      g.rotate(-dt * 1.4);
      g.translate(-cx, -groundY + dt * 12 * bs);
      g.globalAlpha = 1 - dt * 0.5;
    }

    var sway = Math.sin(phase) * 2.2 * bs + (dying ? dt * 10 * bs : 0);
    var bob = Math.abs(Math.sin(phase)) * 2.4 * bs;
    var hipY = groundY - legLen;
    var shoulderY = hipY - torsoH + bob * 0.5;

    // shadow
    if (!dying) {
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.beginPath(); g.ellipse(cx, groundY + 1, 20 * bs * wide, 5 * bs, 0, 0, 7); g.fill();
    }

    /* legs */
    var swingA = Math.sin(phase) * 0.5, swingB = -swingA;
    var legs = [swingA, swingB];
    for (var li = 0; li < 2; li++) {
      var sw = legs[li];
      var hipX = cx + (li ? 6 : -6) * bs * wide;
      var kneeX = hipX + Math.sin(sw) * legLen * 0.45;
      var kneeY = hipY + Math.cos(sw) * legLen * 0.5;
      var footX = hipX + Math.sin(sw * 1.3) * legLen * 0.75;
      var footY = groundY - Math.max(0, Math.sin(sw + 0.7)) * 6 * bs;
      if (footY > groundY) footY = groundY;
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = '#141914'; g.lineWidth = (10 * bs * wide) + 4;
      g.beginPath(); g.moveTo(hipX, hipY); g.lineTo(kneeX, kneeY); g.lineTo(footX, footY); g.stroke();
      g.strokeStyle = li ? T.pants : T.pantsDk; g.lineWidth = 10 * bs * wide;
      g.beginPath(); g.moveTo(hipX, hipY); g.lineTo(kneeX, kneeY); g.lineTo(footX, footY); g.stroke();
      g.fillStyle = '#1a1b1d';
      g.beginPath(); g.ellipse(footX + 2 * bs, footY - 1, 8.5 * bs, 4 * bs, 0, 0, 7); g.fill();
    }

    /* torso */
    var tw = 21 * bs * wide;
    g.beginPath();
    g.moveTo(cx - tw * 0.82, shoulderY);
    g.lineTo(cx + tw * 0.82, shoulderY);
    g.lineTo(cx + tw * 0.68, hipY + 5 * bs);
    g.lineTo(cx + tw * 0.3, hipY + 9 * bs);
    g.lineTo(cx + tw * 0.04, hipY + 3 * bs);
    g.lineTo(cx - tw * 0.32, hipY + 8 * bs);
    g.lineTo(cx - tw * 0.66, hipY + 4 * bs);
    g.closePath();
    g.fillStyle = T.shirt; g.fill();
    var grd = g.createLinearGradient(cx, shoulderY, cx, hipY);
    grd.addColorStop(0, 'rgba(255,255,255,.08)');
    grd.addColorStop(1, 'rgba(0,0,0,.36)');
    g.fillStyle = grd; g.fill();
    g.strokeStyle = '#151a14'; g.lineWidth = 3; g.stroke();

    // skin showing through tear
    g.fillStyle = T.skin;
    g.beginPath();
    g.moveTo(cx + tw * 0.1, shoulderY + 6 * bs);
    g.lineTo(cx + tw * 0.48, shoulderY + 12 * bs);
    g.lineTo(cx + tw * 0.14, shoulderY + 21 * bs);
    g.closePath(); g.fill();

    // blood
    g.fillStyle = T.blood;
    g.beginPath(); g.ellipse(cx - tw * 0.26, shoulderY + 19 * bs, 6.5 * bs, 8.5 * bs, 0.4, 0, 7); g.fill();
    g.beginPath(); g.ellipse(cx + tw * 0.34, shoulderY + 32 * bs, 3.4 * bs, 4.6 * bs, -0.3, 0, 7); g.fill();

    /* arms reaching forward */
    var armSw = Math.sin(phase + Math.PI) * 0.3;
    for (var ai = 0; ai < 2; ai++) {
      var side = ai ? -1 : 1;
      var shX = cx + side * tw * 0.8;
      var elbowX = shX + side * 12 * bs * wide + Math.sin(armSw * side) * 4 * bs;
      var elbowY = shoulderY + 23 * bs;
      var handX = elbowX + side * 4 * bs;
      var handY = elbowY + 19 * bs - Math.abs(armSw) * 5 * bs;
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = '#141914'; g.lineWidth = (8 * bs * wide) + 4;
      g.beginPath(); g.moveTo(shX, shoulderY + 4 * bs); g.lineTo(elbowX, elbowY); g.lineTo(handX, handY); g.stroke();
      g.strokeStyle = ai ? T.skinDk : T.skin; g.lineWidth = 8 * bs * wide;
      g.beginPath(); g.moveTo(shX, shoulderY + 4 * bs); g.lineTo(elbowX, elbowY); g.lineTo(handX, handY); g.stroke();
      g.fillStyle = T.skinDk;
      g.beginPath(); g.arc(handX, handY, 5 * bs * wide, 0, 7); g.fill();
      g.strokeStyle = '#141914'; g.lineWidth = 2; g.stroke();
    }

    /* neck + head */
    g.fillStyle = T.skinDk;
    g.fillRect(cx - 5.5 * bs * wide, shoulderY - 6 * bs, 11 * bs * wide, 10 * bs);

    var hx = cx + sway * 0.3, hy = shoulderY - headR * 0.86 - bob * 0.3;
    g.save();
    g.translate(hx, hy);
    g.rotate(Math.sin(phase) * 0.08 + (dying ? -dt * 0.5 : 0));
    var hr = headR;
    var hg = g.createRadialGradient(-hr * 0.35, -hr * 0.45, hr * 0.15, 0, 0, hr * 1.2);
    hg.addColorStop(0, T.skin); hg.addColorStop(1, T.skinDk);
    g.fillStyle = hg;
    g.beginPath(); g.ellipse(0, 0, hr * 0.9, hr, 0, 0, 7); g.fill();
    g.strokeStyle = '#141914'; g.lineWidth = 3; g.stroke();

    // jaw
    g.fillStyle = T.skinDk;
    g.beginPath(); g.ellipse(0, hr * 0.52, hr * 0.6, hr * 0.4, 0, 0, 7); g.fill();
    g.strokeStyle = '#141914'; g.lineWidth = 2; g.stroke();

    // sunken sockets
    g.fillStyle = 'rgba(6,8,6,.94)';
    g.beginPath(); g.ellipse(-hr * 0.35, -hr * 0.16, hr * 0.27, hr * 0.21, -0.16, 0, 7); g.fill();
    g.beginPath(); g.ellipse(hr * 0.33, -hr * 0.18, hr * 0.25, hr * 0.2, 0.16, 0, 7); g.fill();
    if (T.eyes) {
      g.fillStyle = T.eyes;
      g.beginPath(); g.arc(-hr * 0.35, -hr * 0.16, hr * 0.1, 0, 7); g.fill();
      g.beginPath(); g.arc(hr * 0.33, -hr * 0.18, hr * 0.09, 0, 7); g.fill();
    }
    // mouth + teeth
    var mw = hr * 0.45, mh = hr * 0.28 + Math.abs(Math.sin(phase * 1.7)) * hr * 0.1;
    g.fillStyle = '#190c0c';
    g.beginPath(); g.ellipse(0, hr * 0.5, mw, mh, 0, 0, 7); g.fill();
    g.fillStyle = '#e6ddc2';
    for (var t = -2; t <= 2; t++) g.fillRect(t * mw * 0.36 - 1.5, hr * 0.5 - mh * 0.72, 3, mh * 0.4);
    g.fillStyle = T.blood;
    g.fillRect(-1.4, hr * 0.5 + mh * 0.35, 2.8, hr * 0.3);
    g.restore();
    g.restore();
  }

  function buildAtlas(type) {
    var c = document.createElement('canvas');
    c.width = FRAME_W * FRAMES; c.height = FRAME_H;
    var g = c.getContext('2d');
    for (var i = 0; i < FRAMES; i++) {
      g.save(); g.translate(i * FRAME_W, 0);
      try { paintZombie(g, ZT[type], i); } catch (e) { fail('sprite', e); }
      g.restore();
    }
    return c;
  }

  // realistic zombie sprite atlases (pre-rendered from CC BY 4.0 3D models; procedural art kept only as fallback)
  function makeFallbackAtlas(type) {
    return { img: buildAtlas(type), fw: FRAME_W, fh: FRAME_H, aspect: FRAME_W / FRAME_H, walk: WALK_F, death: DEATH_F, real: false };
  }
  function realAtlases() {
    var n = 0;
    for (var k in atlases) if (atlases[k] && atlases[k].real) n++;
    return n;
  }
  function loadAtlases() {
    for (var i = 0; i < TYPES.length; i++) {
      (function (type) {
        var T = ZT[type];
        if (!T.spr) { atlases[type] = makeFallbackAtlas(type); return; }
        var im = new Image();
        im.onload = function () {
          if (im.naturalWidth < 32) { fail('atlas ' + type, 'empty'); atlases[type] = makeFallbackAtlas(type); return; }
          atlases[type] = { img: im, fw: T.fw, fh: T.fh, aspect: T.aspect, walk: WALK_F, death: DEATH_F, real: true };
          logit('atlas ok: ' + type + ' ' + im.naturalWidth + 'x' + im.naturalHeight);
        };
        im.onerror = function () { fail('atlas ' + type, 'load failed'); atlases[type] = makeFallbackAtlas(type); };
        im.src = T.spr;
      })(TYPES[i]);
    }
  }

  /* ================================================================== *
   *  audio (procedural WebAudio, layered gunshots + spatial cues)
   * ================================================================== */
  var Snd = {
    ctx: null, master: null, noiseBuf: null, ready: false,
    init: function () {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      try {
        var C = window.AudioContext || window.webkitAudioContext;
        if (!C) return;
        this.ctx = new C();
        this.master = this.ctx.createGain(); this.master.gain.value = 0.8;
        this.master.connect(this.ctx.destination);
        var sr = this.ctx.sampleRate, len = Math.floor(sr * 2);
        var b = this.ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noiseBuf = b; this.ready = true; this.ambient();
      } catch (e) { fail('audio', e); }
    },
    now: function () { return this.ctx ? this.ctx.currentTime : 0; },
    out: function (node, pan) {
      if (!this.ctx) return;
      if (this.ctx.createStereoPanner) {
        var p = this.ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan || 0));
        node.connect(p); p.connect(this.master);
      } else node.connect(this.master);
    },
    noise: function (dur, gain, type, freq, q, pan) {
      if (!this.ready) return;
      var c = this.ctx, t = c.currentTime;
      var s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      var f = c.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq || 1200; f.Q.value = q || 1;
      var g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      s.connect(f); f.connect(g); this.out(g, pan);
      s.start(t); s.stop(t + dur + 0.03);
    },
    tone: function (dur, gain, f0, f1, type, pan) {
      if (!this.ready) return;
      var c = this.ctx, t = c.currentTime;
      var o = c.createOscillator(); o.type = type || 'sine';
      o.frequency.setValueAtTime(f0, t);
      if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(24, f1), t + dur);
      var g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g); this.out(g, pan);
      o.start(t); o.stop(t + dur + 0.03);
    },
    shoot: function (kind) {
      var self = this;
      this.noise(0.025, 0.10, 'highpass', 3200, 1.2, 0);       // mechanical click
      if (kind === 'svd') {
        this.noise(0.09, 0.55, 'highpass', 1600, 0.8, 0);       // crack
        this.noise(0.30, 0.62, 'lowpass', 1400, 0.7, 0);        // body
        this.tone(0.22, 0.45, 130, 32, 'triangle', 0);          // thump
        setTimeout(function () { self.noise(0.42, 0.16, 'lowpass', 520, 0.6, 0.2); }, 85);
      } else if (kind === 'pistol') {
        this.noise(0.055, 0.42, 'highpass', 2400, 0.8, 0);
        this.noise(0.13, 0.34, 'bandpass', 1200, 0.9, 0);
        this.tone(0.09, 0.24, 230, 68, 'square', 0);
      } else if (kind === 'rpg') {
        this.noise(0.5, 0.42, 'bandpass', 700, 0.5, 0);
        this.tone(0.45, 0.3, 300, 80, 'sawtooth', 0);
        setTimeout(function () { self.explode(); }, 230);
      } else {
        this.noise(0.06, 0.5, 'highpass', 1900, 0.75, 0);
        this.noise(0.18, 0.5, 'lowpass', 1300, 0.8, 0);
        this.tone(0.14, 0.32, 150, 40, 'triangle', 0);
        setTimeout(function () { self.noise(0.34, 0.10, 'lowpass', 600, 0.6, -0.2); }, 70);
      }
    },
    swap: function () {
      this.noise(0.05, 0.12, 'bandpass', 1700, 1.3, 0);
      var self = this;
      setTimeout(function () { self.noise(0.04, 0.1, 'highpass', 2600, 1.1, 0); }, 130);
    },
    explode: function () {
      this.noise(0.75, 0.65, 'lowpass', 700, 0.8, 0);
      this.tone(0.7, 0.5, 95, 28, 'sawtooth', 0);
      this.noise(0.35, 0.3, 'bandpass', 2400, 0.7, 0);
    },
    impact: function (pan) {
      this.tone(0.1, 0.18, 190, 70, 'sine', pan);
      this.noise(0.1, 0.2, 'bandpass', 1400, 2, pan);
    },
    hit: function (head, pan) {
      this.noise(0.09, head ? 0.34 : 0.22, 'bandpass', head ? 1500 : 850, head ? 1.6 : 2.2, pan);
      this.tone(0.08, head ? 0.2 : 0.12, head ? 260 : 170, 60, 'sine', pan);
      if (head) this.noise(0.04, 0.18, 'highpass', 3600, 0.9, pan);
    },
    growl: function (pan, vol, kind) {
      if (!this.ready) return;
      var c = this.ctx, t = c.currentTime;
      var base = kind === 'boss' ? 50 : kind === 'brute' ? 60 : kind === 'runner' ? 130 : 92;
      var dur = kind === 'boss' ? 1.5 : 0.8;
      for (var i = 0; i < 2; i++) {
        var o = c.createOscillator(); o.type = i ? 'sawtooth' : 'square';
        var f = base * (i ? 1.51 : 1) * (0.92 + Math.random() * 0.18);
        o.frequency.setValueAtTime(f, t);
        o.frequency.linearRampToValueAtTime(f * 0.6, t + dur);
        var g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol * (i ? 0.24 : 0.4), t + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
        var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = i ? 880 : 430; bp.Q.value = 1.7;
        o.connect(bp); bp.connect(g); this.out(g, pan);
        o.start(t); o.stop(t + dur + 0.03);
      }
    },
    breath: function (pan, vol) { this.noise(0.5, vol, 'bandpass', 760, 0.9, pan); },
    step: function (pan, vol) {
      this.noise(0.07, vol, 'lowpass', 240, 1.0, pan);
      this.noise(0.035, vol * 0.35, 'bandpass', 2300, 1.4, pan);
    },
    zstep: function (pan, vol, kind) {
      var low = kind === 'brute' || kind === 'boss' ? 150 : 230;
      this.noise(0.09, vol, 'lowpass', low, 1.0, pan);
    },
    biteFace: function (pan) {
      this.noise(0.11, 0.34, 'bandpass', 620, 2.0, pan);
      this.tone(0.14, 0.2, 180, 55, 'sawtooth', pan);
    },
    hurt: function () {
      this.tone(0.3, 0.26, 230, 60, 'sawtooth', 0);
      this.noise(0.22, 0.26, 'lowpass', 640, 1, 0);
    },
    reload: function (kind) {
      this.noise(0.05, 0.15, 'highpass', 2600, 1.4, 0);
      var self = this;
      var t1 = kind === 'rpg' ? 520 : kind === 'svd' ? 380 : 230;
      var t2 = kind === 'rpg' ? 1500 : kind === 'svd' ? 1150 : 720;
      setTimeout(function () { self.noise(0.07, 0.18, 'bandpass', 1500, 1.3, 0); }, t1);
      setTimeout(function () { self.noise(0.06, 0.18, 'highpass', 1900, 1.2, 0); }, t2);
    },
    wave: function () {
      this.tone(0.7, 0.18, 220, 110, 'triangle', 0);
      this.tone(0.9, 0.1, 110, 72, 'sine', 0);
    },
    death: function (pan, kind) {
      this.growl(pan || 0, 0.34, kind || 'brute');
      this.tone(0.9, 0.16, 180, 40, 'sawtooth', pan || 0);
    },
    ambient: function () {
      if (!this.ready) return;
      var c = this.ctx, t = c.currentTime;
      var o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 46;
      var g = c.createGain(); g.gain.value = 0.045;
      o.connect(g); g.connect(this.master); o.start(t);
      var s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 250;
      var g2 = c.createGain(); g2.gain.value = 0.045;
      s.connect(lp); lp.connect(g2); g2.connect(this.master); s.start(t);
    }
  };


  /* ================================================================== *
   *  world / camera / player
   * ================================================================== */
  var cvs = $('fx'), ctx2d = null, PR = 1, VW = 0, VH = 0;
  var CO = 8;
  var cam = { x: 0, y: 1.55, z: 0, yaw: 0, pitch: -0.04, fov: 74, shx: 0, shy: 0 };
  var atlases = {};
  var zombies = [], rings = [], parts = [], tracers = [], shells = [], puffs = [], popups = [], hitDirs = [], lensBlood = [], expls = [];

  var WEAPONS = [
    { id: 'akm', name: 'AKM', auto: true, mag: 30, dmg: 18, headMul: 2.2, rate: 105, reload: 1700,
      spread: 0.013, recoil: 0.030, kick: 1.0, zoom: 0, shell: true,
      prop: { length: 0.95, lengthAxis: 'z', upAxis: 'y', muzzleSign: -1, upSign: 1, grip: 0.33, anchorY: 'center' },
      view: { pos: [0.155, -0.145, -0.44], rot: [0.015, -0.05, -0.02], scale: 0.74 } },
    { id: 'svd', name: 'SVD', auto: false, mag: 10, dmg: 72, headMul: 2.6, rate: 420, reload: 2300,
      spread: 0.0035, recoil: 0.075, kick: 1.7, zoom: 2.2, shell: false,
      prop: { length: 1.225, lengthAxis: 'x', upAxis: 'y', muzzleSign: 1, upSign: 1, grip: 0.19, anchorY: 'center' },
      view: { pos: [0.165, -0.150, -0.50], rot: [0.015, -0.04, -0.02], scale: 0.68 } },
    { id: 'pistol', name: 'PM', auto: false, mag: 12, dmg: 26, headMul: 2.2, rate: 210, reload: 1350,
      spread: 0.010, recoil: 0.055, kick: 1.4, zoom: 0, shell: true,
      prop: { length: 0.162, lengthAxis: 'z', upAxis: 'y', muzzleSign: 1, upSign: 1, grip: 0.27, anchorY: 0.37 },
      view: { pos: [0.115, -0.115, -0.36], rot: [0.01, -0.03, -0.02], scale: 1.25 } },
    { id: 'rpg', name: 'RPG-7', auto: false, mag: 1, dmg: 260, headMul: 1, rate: 900, reload: 2800,
      spread: 0.004, recoil: 0.11, kick: 2.4, zoom: 0, blast: 7.5, shell: false,
      prop: { length: 1.32, lengthAxis: 'z', upAxis: 'y', muzzleSign: 1, upSign: 1, grip: 0.30, anchorY: 'center' },
      view: { pos: [0.19, -0.185, -0.55], rot: [0.03, -0.06, -0.04], scale: 0.62 } }
  ];
  function curW() { return WEAPONS[S.wi]; }

  var S = {
    playing: false, dead: false, started: false, paused: false,
    hp: 100, maxHp: 100, ammo: 30, mag: 30, reloading: 0, reloadDur: 1, reloadTimer: null,
    wi: 0, wAmmo: [30, 10, 12, 1], firing: false, fireCd: 0, zoomOn: false,
    recoilPitch: 0, wRecoil: 0, wRecoilSide: 0, switchT: 0, fovKick: 0,
    score: 0, kills: 0, wave: 0, toSpawn: 0, spawnTimer: 0, breakTimer: 0, mode: 'idle',
    dragYaw: 0, dragPitch: 0, gyroYaw: 0, gyroPitch: 0, gyroOn: false,
    shake: 0, flash: 0, hitMark: 0, hitMarkHead: false, aimHot: false,
    t: 0, last: 0, fpsAcc: 0, fpsN: 0, fps: 0,
    shots: 0, hits: 0, best: 0, headshots: 0,
    move: 0, walkPhase: 0, stepPhase: 0, swayX: 0, swayY: 0, prevYaw: 0, prevPitch: 0,
    hintT: 0, hudT: 0, lowHpShown: false
  };

  var joystick = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
  var keys = { f: 0, b: 0, l: 0, r: 0 };

  function focal() { return (VH * 0.5) / Math.tan(cam.fov * Math.PI / 360); }

  // project world point -> screen; returns null when behind camera
  function project(px, py, pz) {
    var ex = cam.x + cam.shx, ey = cam.y + cam.shy;
    var dx = px - ex, dz = pz - cam.z;
    var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    var xr = dx * cy - dz * sy;
    var dep = -(dx * sy + dz * cy);
    var yy = py - ey;
    var cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    var y2 = yy * cp - dep * sp;
    var d2 = dep * cp + yy * sp;
    if (d2 < 0.22) return null;
    var f = focal();
    return { x: VW * 0.5 + (xr / d2) * f, y: VH * 0.5 - (y2 / d2) * f, d: d2, k: f / d2 };
  }
  function aimYawAt(x, z) { return Math.atan2(-(x - cam.x), -(z - cam.z)); }
  function panOf(x, z) {
    var dx = x - cam.x, dz = z - cam.z;
    var xr = dx * Math.cos(cam.yaw) - dz * Math.sin(cam.yaw);
    var dep = -(dx * Math.sin(cam.yaw) + dz * Math.cos(cam.yaw));
    var d = Math.hypot(xr, dep) || 1;
    return Math.max(-1, Math.min(1, xr / Math.max(1.5, d))) * 0.85;
  }
  function angDiff(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ================================================================== *
   *  zombies — 3D skinned state machine (sprite fallback if models fail)
   * ================================================================== */
  function spawnZombie(type, x, z) {
    var T = ZT[type];
    var zb = {
      type: type, T: T, x: x, z: z, yaw: Math.atan2(cam.x - x, cam.z - z), hp: T.hp, maxHp: T.hp,
      dead: false, deadT: 0, animT: Math.random(), speed: T.speed * (0.9 + Math.random() * 0.22),
      state: T.scream ? 'scream' : 'chase', stateT: 0, attackCd: 0.5 + Math.random() * 0.6,
      growlT: 0.4 + Math.random() * 2.2, stepT: Math.random() * 0.5, hitT: 0, hitCd: 0, flash: 0,
      dist: 0, atkName: T.atk, atkDur: 1.2, atkHitT: 0.5, atkDone: false,
      scale: (T.scale || 1), modelH: 1.8 * (T.scale || 1),
      obj: null, shadow: null, mixer: null, actions: null, curName: null, curTS: 0, mats: null
    };
    zombies.push(zb);
    attachZombie3D(zb);
    zb.dist = Math.hypot(cam.x - zb.x, cam.z - zb.z);
    return zb;
  }

  function aliveCount() { var n = 0; for (var i = 0; i < zombies.length; i++) if (!zombies[i].dead) n++; return n; }

  /* ================================================================== *
   *  waves
   * ================================================================== */
  function startWave(n) {
    S.wave = n; S.mode = 'wave';
    S.toSpawn = 4 + Math.round(n * 2.1);
    S.spawnTimer = 0.4; S.breakTimer = 0;
    banner('الموجة ' + n, 1500);
    Snd.wave();
    setHUD();
  }
  function pickType() {
    var n = S.wave;
    if (n % 5 === 0 && S.toSpawn === 4 + Math.round(n * 2.1)) return 'boss';
    var r = Math.random();
    if (n >= 3 && r < 0.2) return 'brute';
    if (n >= 2 && r < 0.48) return 'runner';
    return 'walker';
  }

  function doSpawn() {
    var maxAlive = Math.min(4 + S.wave, 10);
    if (aliveCount() >= maxAlive) return;
    var type = pickType();
    var a = cam.yaw + (Math.random() - 0.5) * 2.0;
    var d = 8 + Math.random() * 5;
    var sx = cam.x + Math.sin(a) * d, sz = cam.z - Math.cos(a) * d;
    rings.push({ x: sx, z: sz, t: 0 });
    var ty = type;
    setTimeout(function () {
      if (!S.playing || S.dead) return;
      var zb = spawnZombie(ty, sx, sz);
      Snd.growl(panOf(sx, sz), ty === 'boss' ? 0.26 : 0.16, ty);
      setHUD();
    }, 420);
    S.toSpawn--;
  }

  /* ================================================================== *
   *  shooting
   * ================================================================== */
  function muzzleX() { var W = curW(); return VW * (W.id === 'svd' ? 0.62 : W.id === 'pistol' ? 0.60 : W.id === 'rpg' ? 0.63 : 0.66); }
  function muzzleY() { var W = curW(); return VH * (W.id === 'svd' ? 0.79 : W.id === 'pistol' ? 0.79 : W.id === 'rpg' ? 0.76 : 0.83); }

  function findHit(ax, ay) {
    var best = null, bestD = 1e9;
    for (var i = 0; i < zombies.length; i++) {
      var z = zombies[i]; if (z.dead) continue;
      var mh = z.modelH, sc = z.scale;
      var hp_ = project(z.x, mh * 0.93, z.z);
      if (hp_) {
        var r = 0.16 * sc * hp_.k;
        if (Math.hypot(ax - hp_.x, ay - hp_.y) <= r && hp_.d < bestD) {
          bestD = hp_.d; best = { z: z, head: true, px: hp_.x, py: hp_.y, y: mh * 0.93, d: hp_.d };
        }
      }
      if (best && best.z === z) continue;
      var bp = project(z.x, mh * 0.60, z.z);
      if (bp) {
        var r2 = 0.29 * sc * bp.k;
        if (Math.hypot(ax - bp.x, ay - bp.y) <= r2 && bp.d < bestD) {
          bestD = bp.d; best = { z: z, head: false, px: bp.x, py: bp.y, y: mh * 0.60, d: bp.d };
        }
      }
      var lp = project(z.x, mh * 0.30, z.z);
      if (lp && !(best && best.z === z)) {
        var r3 = 0.24 * sc * lp.k;
        if (Math.hypot(ax - lp.x, ay - lp.y) <= r3 && lp.d < bestD) {
          bestD = lp.d; best = { z: z, head: false, px: lp.x, py: lp.y, y: mh * 0.30, d: lp.d };
        }
      }
    }
    if (best) {
      var zz = best.z;
      var dx = zz.x - cam.x, dz = zz.z - cam.z, dd = Math.hypot(dx, dz) || 1;
      best.wx = zz.x - (dx / dd) * 0.2; best.wy = best.y; best.wz = zz.z - (dz / dd) * 0.2;
    }
    return best;
  }

  function fire() {
    var W = curW();
    if (!S.playing || S.dead || S.reloading > 0 || S.fireCd > 0 || S.switchT > 0) return;
    if (S.ammo <= 0) { reload(); return; }
    S.fireCd = W.rate / 1000;
    S.ammo--; S.wAmmo[S.wi] = S.ammo; S.shots++; S.flash = 1; S.wRecoil = 1; S.wRecoilSide = (Math.random() - 0.5) * 1.5;
    S.recoilPitch = Math.min(0.42, S.recoilPitch + W.recoil * 0.62);
    S.fovKick = Math.min(1.4, S.fovKick + (W.id === 'rpg' ? 2.4 : 0.45));
    S.shake = Math.max(S.shake, W.id === 'rpg' ? 0.10 : 0.02);
    Snd.shoot(W.id); glMuzzle(); worldMuzzleFlash();
    if (W.shell) ejectShell(W.id);
    if (W.id === 'akm') puffSmoke();
    setHUD();

    var cx = VW / 2, cy = VH / 2;
    if (W.blast) {
      rpgShot(W);
    } else {
      var spr = Math.tan(W.spread * (1 + S.move * 0.6 + S.wRecoil * 0.35)) * focal();
      var ax = cx + (Math.random() * 2 - 1) * spr;
      var ay = cy + (Math.random() * 2 - 1) * spr;
      var hit = findHit(ax, ay);
      if (hit) {
        S.hits++;
        var dmg = Math.round(W.dmg * (hit.head ? W.headMul : 1));
        if (hit.head) S.headshots++;
        hitZombie(hit.z, dmg, hit.head, { x: hit.wx, y: hit.wy, z: hit.wz });
        S.hitMark = 0.15; S.hitMarkHead = hit.head;
        Snd.hit(hit.head, panOf(hit.z.x, hit.z.z));
        tracer(muzzleX(), muzzleY(), hit.px, hit.py);
      } else {
        tracer(muzzleX(), muzzleY(), ax, ay);
        burst(ax, ay, 3, '#b9b09a', 0.4);
      }
    }
    if (S.ammo === 0) setTimeout(function () { if (!S.dead && S.ammo === 0 && S.reloading <= 0) reload(); }, W.blast ? 380 : 180);
  }

  function rpgShot(W) {
    var fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    var target = null, bestA = 0.34;
    for (var i = 0; i < zombies.length; i++) {
      var z = zombies[i]; if (z.dead) continue;
      var dx = z.x - cam.x, dz = z.z - cam.z;
      var d = Math.hypot(dx, dz) || 1;
      var dot = (dx * fx + dz * fz) / d;
      var ang = Math.acos(Math.max(-1, Math.min(1, dot)));
      if (ang < bestA) { bestA = ang; target = z; }
    }
    var bx = target ? target.x : cam.x + fx * 13;
    var bz = target ? target.z : cam.z + fz * 13;
    var R = W.blast || 7.5;
    var hitAny = false;
    for (var j = zombies.length - 1; j >= 0; j--) {
      var zz = zombies[j]; if (zz.dead) continue;
      var dd = Math.hypot(zz.x - bx, zz.z - bz);
      if (dd <= R) {
        var dmg = Math.max(80, Math.round(W.dmg * (1 - dd / (R + 2.5))));
        hitZombie(zz, dmg, false, { x: zz.x, y: zz.modelH * 0.55, z: zz.z });
        hitAny = true;
      }
    }
    var p = project(bx, 0.9, bz) || { x: VW / 2, y: VH * 0.52 };
    burst(p.x, p.y, 30, '#ffb347', 2.4);
    burst(p.x, p.y, 22, '#ff5a22', 1.8);
    burst(p.x, p.y, 18, '#4a4a48', 1.2);
    burst(p.x, p.y, 16, '#5a0d0b', 1.5);
    expls.push({ x: bx, z: bz, t: 0 });
    S.shake = 0.16; S.flash = 1.4;
    if (!hitAny) S.hitMark = 0.16;
    spawnDecal(bx, bz, 1.7, { scorch: true, life: 45 });
  }

  function hitZombie(z, dmg, head, pt) {
    z.hp -= dmg;
    z.flash = 0.09;
    applyFlash(z);
    var dx = z.x - cam.x, dz = z.z - cam.z, dd = Math.hypot(dx, dz) || 1;
    var fx = dx / dd, fz = dz / dd;
    var px = pt ? pt.x : z.x - fx * 0.2, py = pt ? pt.y : z.modelH * 0.6, pz = pt ? pt.z : z.z - fz * 0.2;
    spawnBloodBurst(px, py, pz, fx, 0.18, fz, head ? 13 : 7, head ? 1.3 : 0.95);
    spawnMist(px, py, pz, head ? 0.75 : 0.5);
    if (!z.dead && z.hp > 0 && z.state === 'chase' && z.hitCd <= 0) {
      z.hitCd = 0.42;
      z.hitT = z.type === 'boss' ? 0.1 : z.type === 'brute' ? 0.2 : 0.34;
      setZAnim(z, 'Hit', 0.05, 1.9);
    }
    if (z.hp <= 0) killZombie(z, px, py, pz, fx, fz);
  }

  function killZombie(z, px, py, pz, fx, fz) {
    if (z.dead) return;
    z.dead = true; z.state = 'dead'; z.deadT = 0;
    z.flash = 0; applyFlash(z);
    S.kills++; S.score += z.T.score;
    Snd.death(panOf(z.x, z.z), z.type);
    if (px !== undefined) {
      spawnBloodBurst(px, py, pz, fx, 0.22, fz, 18, 1.35);
      spawnMist(px, py, pz, 0.95);
    }
    spawnDecal(z.x, z.z, 1.05 * z.scale, { grow: true, life: 70 });
    for (var k = 0; k < 2; k++) {
      var a = Math.random() * 6.28, rr = 0.4 + Math.random() * 0.6;
      spawnDecal(z.x + Math.sin(a) * rr, z.z + Math.cos(a) * rr, 0.28 + Math.random() * 0.4, { life: 50 });
    }
    setZAnim(z, 'Death', 0.06, 1.1);
    if (z.mixer) z.mixer.update(0.001);
    var p = project(z.x, z.modelH * 0.95, z.z);
    if (p) popups.push({ x: p.x, y: p.y, txt: '+' + z.T.score, t: 0, life: 0.9 });
    setHUD();
  }

  function reload() {
    var W = curW();
    if (S.reloading > 0 || S.ammo === W.mag || S.dead) return;
    S.reloading = W.reload / 1000; S.reloadDur = W.reload / 1000; Snd.reload(W.id); setHUD();
    clearTimeout(S.reloadTimer);
    S.reloadTimer = setTimeout(function () {
      if (S.dead) return;
      S.ammo = W.mag; S.wAmmo[S.wi] = W.mag; S.reloading = 0; setHUD();
    }, W.reload);
  }
  function switchWeapon(idx) {
    if (S.dead) return;
    clearTimeout(S.reloadTimer);
    S.reloading = 0;
    S.wi = ((idx % WEAPONS.length) + WEAPONS.length) % WEAPONS.length;
    var W = curW();
    S.ammo = S.wAmmo[S.wi]; S.mag = W.mag;
    S.fireCd = Math.max(S.fireCd, 0.25);
    S.switchT = 0.34; S.zoomOn = false; S.firing = false; S.recoilPitch = 0;
    if (GL.ok) glShowWeapon();
    Snd.swap();
    logit('weapon: ' + W.name + ' (' + S.ammo + '/' + W.mag + ')');
    setHUD();
  }
  function nextWeapon() { switchWeapon(S.wi + 1); }
  function toggleZoom() {
    var W = curW();
    if (!W.zoom) return;
    S.zoomOn = !S.zoomOn;
    setHUD();
  }

  /* ================================================================== *
   *  2D particles (tracers, impact dust, shells, smoke, popups)
   * ================================================================== */
  function burst(x, y, n, color, power) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = (40 + Math.random() * 190) * (power || 1);
      parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50 * (power || 1), t: 0, life: 0.4 + Math.random() * 0.55, sz: 1.6 + Math.random() * 3.2, c: color });
      if (parts.length > 220) parts.shift();
    }
  }
  function tracer(x1, y1, x2, y2) { tracers.push({ x1: x1, y1: y1, x2: x2, y2: y2, t: 0 }); if (tracers.length > 14) tracers.shift(); }
  function ejectShell(kind) {
    var x = VW * 0.655, y = VH * 0.84;
    shells.push({ x: x, y: y, vx: (110 + Math.random() * 150), vy: -(230 + Math.random() * 150), rot: Math.random() * 6, vr: 10 + Math.random() * 12, t: 0, life: 0.85, len: kind === 'pistol' ? 7 : 13 });
    if (shells.length > 26) shells.shift();
  }
  function puffSmoke() {
    var x = muzzleX(), y = muzzleY();
    puffs.push({ x: x, y: y, vx: (Math.random() - 0.5) * 20 - 10, vy: -40 - Math.random() * 30, r: 4 + Math.random() * 3, t: 0, life: 0.55 });
    if (puffs.length > 16) puffs.shift();
  }


  /* ================================================================== *
   *  3D WORLD — skinned zombies, blood, decals (three.js over the camera)
   * ================================================================== */
  var W3 = {
    ok: false, scene: null, cam: null, models: {}, loaded: 0, total: TYPES.length, ready: false,
    shadowTex: null, decalGeo: null, decalTex: [], shadowMat: null,
    decals: [], decNext: 0, MAXD: 34,
    mistPool: [], mistNext: 0, mistTex: null,
    blood: null, bleedParts: [], bleedNext: 0, BLOOD_N: 170,
    muzzleLight: null, muzzleT: 0
  };

  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function canvasTex(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c);
    if ('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function makeSplatTex(seed, scorch) {
    var R = mulberry(seed * 7919 + 13);
    return canvasTex(128, 128, function (g) {
      g.clearRect(0, 0, 128, 128);
      var cx = 64, cy = 64;
      if (scorch) {
        var gr = g.createRadialGradient(cx, cy, 4, cx, cy, 60);
        gr.addColorStop(0, 'rgba(8,7,6,.92)'); gr.addColorStop(0.5, 'rgba(18,15,12,.72)'); gr.addColorStop(1, 'rgba(20,16,12,0)');
        g.fillStyle = gr;
        for (var s = 0; s < 12; s++) { var a0 = R() * 6.28, r0 = 12 + R() * 30; g.beginPath(); g.arc(cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0 * 0.9, 12 + R() * 16, 0, 6.3); g.fill(); }
        return;
      }
      var cols = ['rgba(86,10,9,', 'rgba(64,8,8,', 'rgba(104,14,11,'];
      for (var i = 0; i < 16; i++) {
        var a = R() * 6.28, r = R() * 22, rad = 7 + R() * 15;
        g.fillStyle = cols[i % 3] + (0.5 + R() * 0.35) + ')';
        g.beginPath(); g.ellipse(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.85, rad * (0.8 + R() * 0.6), rad * (0.7 + R() * 0.5), R() * 3, 0, 6.3); g.fill();
      }
      for (var d = 0; d < 30; d++) {
        var aa = R() * 6.28, rr = 26 + R() * 34, rdd = 0.8 + R() * 3.4;
        g.fillStyle = cols[d % 3] + (0.45 + R() * 0.4) + ')';
        g.beginPath(); g.arc(cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr, rdd, 0, 6.3); g.fill();
        if (R() < 0.35) { g.strokeStyle = cols[d % 3] + '0.4)'; g.lineWidth = rdd * 0.9; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx + Math.cos(aa) * (rr - 8), cy + Math.sin(aa) * (rr - 8)); g.lineTo(cx + Math.cos(aa) * (rr + 6), cy + Math.sin(aa) * (rr + 6)); g.stroke(); }
      }
    });
  }

  function initWorld3D() {
    if (!window.THREE) return;
    try {
      var scene = new THREE.Scene();
      var c3 = new THREE.PerspectiveCamera(74, VW / Math.max(1, VH), 0.05, 140);
      c3.rotation.order = 'YXZ';
      var hemi = new THREE.HemisphereLight(0xe6eeff, 0x3b342b, 1.25); scene.add(hemi);
      var key = new THREE.DirectionalLight(0xfff1dd, 2.2);
      key.position.set(0.6, 1.2, 0.5); key.target.position.set(0, 0, -1.5);
      c3.add(key); c3.add(key.target);
      var rim = new THREE.DirectionalLight(0x9fc4ff, 1.25);
      rim.position.set(-0.7, 0.7, -1.2); rim.target.position.set(0, 0, -1.5);
      c3.add(rim); c3.add(rim.target);
      scene.add(c3);

      W3.muzzleLight = new THREE.PointLight(0xffb060, 0, 16, 2);
      W3.muzzleLight.position.set(0, 0, 0); scene.add(W3.muzzleLight);

      W3.shadowTex = canvasTex(64, 64, function (g) {
        var gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
        gr.addColorStop(0, 'rgba(0,0,0,.72)'); gr.addColorStop(0.55, 'rgba(0,0,0,.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      });
      W3.shadowMat = new THREE.MeshBasicMaterial({ map: W3.shadowTex, transparent: true, depthWrite: false, opacity: 0.72 });

      W3.decalGeo = new THREE.PlaneGeometry(1, 1); W3.decalGeo.rotateX(-Math.PI / 2);
      for (var i = 0; i < 5; i++) W3.decalTex.push(makeSplatTex(i + 1, false));
      W3.decalTex.push(makeSplatTex(9, true));

      for (var d = 0; d < W3.MAXD; d++) {
        var dm = new THREE.MeshBasicMaterial({ map: W3.decalTex[d % 5], transparent: true, depthWrite: false, opacity: 0.82 });
        var dmesh = new THREE.Mesh(W3.decalGeo, dm);
        dmesh.visible = false; dmesh.renderOrder = 2;
        scene.add(dmesh);
        W3.decals.push({ mesh: dmesh, active: false, t: 0, life: 30, size: 1, grow: false, baseOp: 0.82 });
      }

      // blood particle points
      var ptTex = canvasTex(32, 32, function (g) {
        var gr = g.createRadialGradient(16, 16, 1, 16, 16, 15);
        gr.addColorStop(0, 'rgba(255,235,235,1)'); gr.addColorStop(0.45, 'rgba(230,170,170,.85)'); gr.addColorStop(1, 'rgba(200,120,120,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
      });
      var N = W3.BLOOD_N;
      var geo = new THREE.BufferGeometry();
      W3.bleedPos = new Float32Array(N * 3); W3.bleedSize = new Float32Array(N); W3.bleedAlpha = new Float32Array(N);
      for (var k = 0; k < N; k++) { W3.bleedPos[k * 3 + 1] = -50; }
      geo.setAttribute('position', new THREE.BufferAttribute(W3.bleedPos, 3));
      geo.setAttribute('aSize', new THREE.BufferAttribute(W3.bleedSize, 1));
      geo.setAttribute('aAlpha', new THREE.BufferAttribute(W3.bleedAlpha, 1));
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 80);
      var bmat = new THREE.ShaderMaterial({
        uniforms: { uMap: { value: ptTex }, uFocal: { value: 600 } },
        vertexShader: 'attribute float aSize; attribute float aAlpha; varying float vA; uniform float uFocal;' +
          'void main(){ vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0);' +
          ' gl_PointSize = max(1.0, aSize * uFocal / max(0.1, -mv.z)); gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform sampler2D uMap; varying float vA;' +
          'void main(){ vec4 t = texture2D(uMap, gl_PointCoord); float a = t.a * vA; if (a < 0.02) discard;' +
          ' gl_FragColor = vec4(t.rgb * vec3(0.62, 0.075, 0.06), a); }',
        transparent: true, depthWrite: false, depthTest: true
      });
      W3.bloodPts = new THREE.Points(geo, bmat);
      W3.bloodPts.frustumCulled = false;
      W3.bloodPts.renderOrder = 3;
      scene.add(W3.bloodPts);
      W3.bloodMat = bmat;
      for (var b = 0; b < N; b++) W3.bleedParts.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, size: 0.06, splat: false });

      // blood mist sprites
      W3.mistTex = canvasTex(64, 64, function (g) {
        var gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
        gr.addColorStop(0, 'rgba(70,8,8,.75)'); gr.addColorStop(0.5, 'rgba(62,7,7,.42)'); gr.addColorStop(1, 'rgba(50,6,6,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      });
      for (var m = 0; m < 8; m++) {
        var sm = new THREE.SpriteMaterial({ map: W3.mistTex, transparent: true, depthWrite: false, opacity: 0 });
        var sp = new THREE.Sprite(sm); sp.visible = false; sp.renderOrder = 3;
        scene.add(sp);
        W3.mistPool.push({ sp: sp, active: false, t: 0, life: 0.38, size: 0.6 });
      }

      W3.scene = scene; W3.cam = c3; W3.ok = true;
      loadZombieModels();
    } catch (e) { fail('world3d', e); W3.ok = false; }
  }

  function loadZombieModels() {
    if (!THREE.GLTFLoader || !THREE.AnimationMixer) { logit('z3: loader missing, sprite fallback'); return; }
    var loader = new THREE.GLTFLoader();
    TYPES.forEach(function (type) {
      var T = ZT[type];
      try {
        loader.load(T.model, function (gltf) {
          try {
            var root = gltf.scene;
            root.updateMatrixWorld(true);
            var box = new THREE.Box3().setFromObject(root);
            var h = Math.max(0.5, box.max.y - box.min.y);
            var clips = {};
            (gltf.animations || []).forEach(function (c) { clips[c.name] = c; });
            root.traverse(function (o) {
              if (o.isMesh || o.isSkinnedMesh) {
                o.frustumCulled = false;
                var mats = Array.isArray(o.material) ? o.material : [o.material];
                for (var i = 0; i < mats.length; i++) {
                  var m = mats[i]; if (!m) continue;
                  if (m.map && 'colorSpace' in m.map && THREE.SRGBColorSpace) m.map.colorSpace = THREE.SRGBColorSpace;
                  if ('metalness' in m) m.metalness = 0;
                  if ('roughness' in m) m.roughness = Math.max(0.55, Math.min(1, m.roughness === undefined ? 0.8 : m.roughness));
                  if (m.emissive) m.emissive.setRGB(0, 0, 0);
                  m.needsUpdate = true;
                }
              }
            });
            W3.models[type] = { root: root, clips: clips, height: h };
            W3.loaded++;
            logit('z3 ok: ' + type + ' h=' + h.toFixed(2) + ' anims=' + Object.keys(clips).length);
            if (W3.loaded >= W3.total) W3.ready = true;
            for (var zi = 0; zi < zombies.length; zi++) if (zombies[zi].type === type && !zombies[zi].obj && !zombies[zi].dead) attachZombie3D(zombies[zi]);
          } catch (e2) { fail('z3 ' + type, e2); }
        }, undefined, function (err) { fail('z3 ' + type, (err && err.message) || err || 'load error'); });
      } catch (e) { fail('z3 ' + type, e); }
    });
  }

  function cloneSkinned(src) {
    var clone = src.clone(true);
    var srcNodes = [], clNodes = [];
    src.traverse(function (o) { srcNodes.push(o); });
    clone.traverse(function (o) { clNodes.push(o); });
    var map = new Map();
    for (var i = 0; i < srcNodes.length; i++) map.set(srcNodes[i], clNodes[i]);
    for (var j = 0; j < srcNodes.length; j++) {
      var s = srcNodes[j], c = clNodes[j];
      if (s.isSkinnedMesh && c.isSkinnedMesh) {
        var bones = s.skeleton.bones.map(function (b) { return map.get(b) || b; });
        var skel = new THREE.Skeleton(bones, s.skeleton.boneInverses);
        c.bind(skel, s.bindMatrix.clone());
      }
      if (c.isMesh) {
        c.frustumCulled = false;
        var sm = Array.isArray(s.material) ? s.material : [s.material];
        var cm = [];
        for (var k = 0; k < sm.length; k++) {
          var mat = sm[k].clone();
          if (mat.emissive) mat.emissive.setRGB(0, 0, 0);
          cm.push(mat);
        }
        c.material = Array.isArray(s.material) ? cm : cm[0];
      }
    }
    return clone;
  }

  function chaseAnimFor(z) { return z.T.runClip ? 'Run' : 'Walk'; }
  function animTS(z) {
    var base = z.T.runClip ? z.speed / 2.9 : z.speed / 0.78;
    if (z.dist < 4 && !z.T.runClip) base *= 1.12;
    return Math.max(0.45, Math.min(2.4, base));
  }

  function setZAnim(z, name, fade, ts) {
    if (!z.actions) return;
    var a = z.actions[name]; if (!a) return;
    ts = ts || 1;
    if (z.curName === name) {
      if (Math.abs(z.curTS - ts) > 0.03) { a.setEffectiveTimeScale(ts); z.curTS = ts; }
      return;
    }
    var prev = z.curName ? z.actions[z.curName] : null;
    var loop = (name === 'Walk' || name === 'Run');
    a.reset();
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    a.clampWhenFinished = !loop;
    a.setEffectiveTimeScale(ts);
    a.setEffectiveWeight(1);
    if (fade > 0) a.fadeIn(fade);
    a.play();
    if (prev) { if (fade > 0) prev.fadeOut(fade); else prev.stop(); }
    z.curName = name; z.curTS = ts;
  }

  function applyFlash(z) {
    if (!z.mats) return;
    var k = Math.max(0, z.flash / 0.09);
    for (var i = 0; i < z.mats.length; i++) {
      var m = z.mats[i];
      if (m && m.emissive) m.emissive.setRGB(0.85 * k, 0.72 * k, 0.62 * k);
    }
  }

  function attachZombie3D(z) {
    if (!W3.ok || !W3.models[z.type] || !THREE.AnimationMixer) { z.obj = null; return; }
    try {
      var M = W3.models[z.type];
      var inst = cloneSkinned(M.root);
      inst.scale.setScalar(z.scale);
      inst.position.set(z.x, 0, z.z);
      inst.rotation.y = z.yaw;
      W3.scene.add(inst);
      z.obj = inst; z.had3d = true;
      z.modelH = M.height * z.scale;
      var sh = new THREE.Mesh(W3.decalGeo, W3.shadowMat);
      sh.scale.set(0.95 * z.scale, 1, 0.95 * z.scale);
      sh.position.set(z.x, 0.011, z.z);
      sh.renderOrder = 1;
      W3.scene.add(sh);
      z.shadow = sh;
      var mats = [];
      inst.traverse(function (o) {
        if (o.isMesh) { var mm = Array.isArray(o.material) ? o.material : [o.material]; for (var i = 0; i < mm.length; i++) mats.push(mm[i]); }
      });
      z.mats = mats;
      var mixer = new THREE.AnimationMixer(inst);
      z.mixer = mixer;
      z.actions = {};
      for (var nm in M.clips) { z.actions[nm] = mixer.clipAction(M.clips[nm]); }
      z.curName = null; z.curTS = 0;
      if (z.state === 'scream' && z.actions.Scream) {
        var a = z.actions.Scream;
        a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.setEffectiveTimeScale(1.25); a.setEffectiveWeight(1); a.reset().play();
        z.curName = 'Scream'; z.curTS = 1.25;
      } else {
        setZAnim(z, chaseAnimFor(z), 0, animTS(z));
      }
      mixer.update(0.001);
    } catch (e) { fail('attach ' + z.type, e); z.obj = null; }
  }

  function updateZombie(z, dt) {
    z.dist = Math.hypot(cam.x - z.x, cam.z - z.z);
    if (z.dead) {
      z.deadT += dt;
      if (z.flash > 0) { z.flash = 0; applyFlash(z); }
      if (z.mixer && z.deadT < 3.4) z.mixer.update(dt);
      if (z.obj) {
        if (z.deadT > 8.5) z.obj.position.y = -(z.deadT - 8.5) * 0.35;
        if (z.deadT > 11.5) {
          if (W3.scene) W3.scene.remove(z.obj);
          z.obj = null;
          if (z.shadow) { if (W3.scene) W3.scene.remove(z.shadow); z.shadow = null; }
        }
      }
      return;
    }
    var dx = cam.x - z.x, dz = cam.z - z.z, d = Math.hypot(dx, dz) || 1e-4;
    var tyaw = Math.atan2(dx, dz);
    z.yaw += angDiff(tyaw - z.yaw) * Math.min(1, dt * 7);

    if (z.state === 'scream') {
      z.stateT += dt;
      if (z.stateT > 0.95) { z.state = 'chase'; setZAnim(z, chaseAnimFor(z), 0.25, animTS(z)); }
    } else if (z.state === 'attack') {
      z.stateT += dt;
      if (z.stateT < 0.3 && z.dist > 0.55) { z.x += (dx / d) * z.speed * 1.1 * dt; z.z += (dz / d) * z.speed * 1.1 * dt; }
      if (!z.atkDone && z.stateT >= z.atkHitT) {
        z.atkDone = true;
        if (z.dist < 1.95 && !S.dead) {
          damagePlayer(z.T.dmg, z.x, z.z);
          Snd.biteFace(panOf(z.x, z.z));
        }
      }
      if (z.stateT >= z.atkDur) { z.state = 'chase'; z.attackCd = 0.3 + Math.random() * 0.25; setZAnim(z, chaseAnimFor(z), 0.25, animTS(z)); }
    } else {
      if (z.hitT > 0) {
        z.hitT -= dt;
        if (z.hitT <= 0) setZAnim(z, chaseAnimFor(z), 0.2, animTS(z));
      }
      var mv = z.speed * (z.hitT > 0 ? 0.15 : 1);
      if (z.dist > 0.78) { z.x += (dx / d) * mv * dt; z.z += (dz / d) * mv * dt; }
      z.attackCd -= dt; z.hitCd -= dt;
      if (z.dist < 1.5 && z.attackCd <= 0 && z.hitT <= 0) {
        z.state = 'attack'; z.stateT = 0; z.atkDone = false;
        var ca = z.actions && z.actions[z.atkName];
        var dur = (ca && ca.getClip && ca.getClip()) ? ca.getClip().duration : 1.3;
        var ats = z.type === 'runner' ? 1.25 : 1.05;
        z.atkDur = dur / ats; z.atkHitT = z.atkDur * 0.42;
        setZAnim(z, z.atkName, 0.1, ats);
      } else if (z.hitT <= 0) {
        setZAnim(z, chaseAnimFor(z), 0.22, animTS(z));
      }
      for (var j = 0; j < zombies.length; j++) {
        var o = zombies[j]; if (o === z || o.dead) continue;
        var ox = z.x - o.x, oz = z.z - o.z, od = Math.hypot(ox, oz);
        if (od > 0.001 && od < 0.72) { var push = (0.72 - od) * 0.5; z.x += (ox / od) * push; z.z += (oz / od) * push; }
      }
      z.growlT -= dt;
      if (z.dist < 10 && z.growlT <= 0) {
        Snd.growl(panOf(z.x, z.z), Math.max(0.04, 0.3 * (1 - z.dist / 11)) * (z.type === 'boss' ? 1.5 : 1), z.type);
        z.growlT = 2.2 + Math.random() * 3.4;
      }
      z.stepT -= dt;
      if (z.stepT <= 0 && z.dist < 9 && z.hitT <= 0) {
        Snd.zstep(panOf(z.x, z.z), Math.max(0.025, 0.16 * (1 - z.dist / 9)) * ((z.type === 'brute' || z.type === 'boss') ? 1.7 : 1), z.type);
        z.stepT = (z.T.runClip ? 0.34 : 0.68) / Math.max(0.5, animTS(z));
      }
    }
    if (z.flash > 0) { z.flash -= dt; applyFlash(z); }
    if (z.obj) { z.obj.position.set(z.x, 0, z.z); z.obj.rotation.y = z.yaw; }
    if (z.shadow) { z.shadow.position.set(z.x, 0.011, z.z); }
    if (z.mixer) z.mixer.update(dt);
  }

  /* ---------- blood & decals ---------- */
  function spawnDecal(x, z, size, opts) {
    if (!W3.ok) return;
    var d = W3.decals[W3.decNext]; W3.decNext = (W3.decNext + 1) % W3.MAXD;
    opts = opts || {};
    d.active = true; d.t = 0; d.life = opts.life || 35; d.grow = !!opts.grow; d.size = size;
    d.baseOp = opts.scorch ? 0.9 : 0.82;
    d.mesh.visible = true;
    d.mesh.material.map = W3.decalTex[opts.scorch ? 5 : Math.floor(Math.random() * 5)];
    d.mesh.material.opacity = d.baseOp;
    d.mesh.material.needsUpdate = true;
    d.mesh.position.set(x, 0.013 + W3.decNext * 0.0004, z);
    d.mesh.rotation.y = Math.random() * Math.PI * 2;
    var s0 = d.grow ? size * 0.18 : size;
    d.mesh.scale.set(s0, 1, s0);
  }

  function spawnBloodBurst(px, py, pz, dx, dy, dz, n, power) {
    if (!W3.ok) return;
    for (var i = 0; i < n; i++) {
      var sp = (2.0 + Math.random() * 3.4) * (power || 1);
      var vx = dx * sp + (Math.random() - 0.5) * 2.3;
      var vy = dy * sp + Math.random() * 1.7 + 0.5;
      var vz = dz * sp + (Math.random() - 0.5) * 2.3;
      addBleedParticle(px + (Math.random() - 0.5) * 0.14, py + (Math.random() - 0.5) * 0.2, pz + (Math.random() - 0.5) * 0.14, vx, vy, vz, 0.05 + Math.random() * 0.09, 0.45 + Math.random() * 0.55, Math.random() < 0.22);
    }
  }
  function addBleedParticle(x, y, z, vx, vy, vz, size, life, splat) {
    var i = W3.bleedNext; W3.bleedNext = (W3.bleedNext + 1) % W3.BLOOD_N;
    var p = W3.bleedParts[i];
    p.active = true; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.t = 0; p.life = life; p.size = size; p.splat = splat;
    W3.bleedPos[i * 3] = x; W3.bleedPos[i * 3 + 1] = y; W3.bleedPos[i * 3 + 2] = z;
    W3.bleedSize[i] = size; W3.bleedAlpha[i] = 1;
  }
  function updateBlood(dt) {
    var any = false, N = W3.BLOOD_N;
    for (var i = 0; i < N; i++) {
      var p = W3.bleedParts[i]; if (!p.active) continue;
      any = true;
      p.t += dt;
      if (p.t >= p.life) {
        p.active = false; W3.bleedAlpha[i] = 0; W3.bleedPos[i * 3 + 1] = -50;
        continue;
      }
      p.vy -= 9.8 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.02) {
        p.y = 0.02; p.vx *= 0.3; p.vz *= 0.3; p.vy = 0;
        if (p.splat) { p.splat = false; if (Math.random() < 0.5) spawnDecal(p.x, p.z, 0.2 + Math.random() * 0.3, { life: 28 + Math.random() * 12 }); }
        p.life = Math.min(p.life, p.t + 0.06);
      }
      W3.bleedPos[i * 3] = p.x; W3.bleedPos[i * 3 + 1] = p.y; W3.bleedPos[i * 3 + 2] = p.z;
      var k = p.t / p.life;
      W3.bleedAlpha[i] = 1 - k * k;
    }
    if (any) {
      W3.bloodPts.geometry.attributes.position.needsUpdate = true;
      W3.bloodPts.geometry.attributes.aAlpha.needsUpdate = true;
      W3.bloodPts.geometry.attributes.aSize.needsUpdate = true;
    }
  }
  function spawnMist(x, y, z, size) {
    if (!W3.ok) return;
    var m = W3.mistPool[W3.mistNext]; W3.mistNext = (W3.mistNext + 1) % W3.mistPool.length;
    m.active = true; m.t = 0; m.life = 0.38; m.size = size;
    m.sp.visible = true; m.sp.position.set(x, y, z);
    m.sp.material.opacity = 0.55;
    m.sp.scale.set(size * 0.35, size * 0.35, 1);
  }

  function clearWorldFX() {
    if (!W3.ok) return;
    for (var i = 0; i < W3.decals.length; i++) { W3.decals[i].active = false; W3.decals[i].mesh.visible = false; }
    for (var b = 0; b < W3.BLOOD_N; b++) {
      var p = W3.bleedParts[b]; if (!p.active) continue;
      p.active = false; W3.bleedAlpha[b] = 0; W3.bleedPos[b * 3 + 1] = -50;
    }
    for (var m = 0; m < W3.mistPool.length; m++) { W3.mistPool[m].active = false; W3.mistPool[m].sp.visible = false; }
    if (W3.bloodPts) {
      W3.bloodPts.geometry.attributes.position.needsUpdate = true;
      W3.bloodPts.geometry.attributes.aAlpha.needsUpdate = true;
    }
  }

  function updateWorld3D(dt) {
    if (!W3.ok) return;
    for (var i = 0; i < W3.decals.length; i++) {
      var d = W3.decals[i]; if (!d.active) continue;
      d.t += dt;
      if (d.t >= d.life) { d.active = false; d.mesh.visible = false; continue; }
      if (d.grow && d.t < 1.6) {
        var k = 1 - Math.pow(1 - d.t / 1.6, 3);
        var s = d.size * (0.18 + 0.82 * k);
        d.mesh.scale.set(s, 1, s);
      }
      if (d.life - d.t < 5) d.mesh.material.opacity = d.baseOp * Math.max(0, (d.life - d.t) / 5);
    }
    updateBlood(dt);
    for (var m = 0; m < W3.mistPool.length; m++) {
      var ms = W3.mistPool[m]; if (!ms.active) continue;
      ms.t += dt;
      var kk = ms.t / ms.life;
      if (kk >= 1) { ms.active = false; ms.sp.visible = false; continue; }
      var sc = ms.size * (0.35 + 1.05 * kk);
      ms.sp.scale.set(sc, sc, 1);
      ms.sp.material.opacity = 0.55 * (1 - kk);
    }
    if (W3.muzzleLight) {
      W3.muzzleT -= dt;
      W3.muzzleLight.intensity = W3.muzzleT > 0 ? (W3.muzzleT / 0.07) * 10 : 0;
    }
  }
  function worldMuzzleFlash() {
    if (!W3.ok || !W3.muzzleLight) return;
    W3.muzzleT = 0.07;
    var fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    W3.muzzleLight.position.set(cam.x + fx * 0.8, cam.y - 0.15, cam.z + fz * 0.8);
    W3.muzzleLight.intensity = 10;
  }


  /* ================================================================== *
   *  3D weapon view (three.js, rendered after the world scene)
   * ================================================================== */
  var GL = {
    ok: false, renderer: null, scene: null, cam: null, rig: null,
    models: {}, loaded: 0, total: 0, W: null,
    flashT: 0, flashTex: null
  };

  function setupProp(gltf, opt) {
    var root = gltf.scene;
    root.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(root);
    var c = new THREE.Vector3(); box.getCenter(c);
    var wrap = new THREE.Group(), scl = new THREE.Group(), rot = new THREE.Group(), cen = new THREE.Group();
    cen.position.copy(c).multiplyScalar(-1); cen.add(root);
    rot.add(cen); scl.add(rot); wrap.add(scl);
    var la = String(opt.lengthAxis || 'z').toLowerCase(), ua = String(opt.upAxis || 'y').toLowerCase();
    var msign = (opt.muzzleSign === -1) ? -1 : 1, usign = (opt.upSign === -1) ? -1 : 1;
    function unitVec(axis, sign) {
      if (axis === 'x') return new THREE.Vector3(sign, 0, 0);
      if (axis === 'y') return new THREE.Vector3(0, sign, 0);
      return new THREE.Vector3(0, 0, sign);
    }
    var L = unitVec(la, msign), U = unitVec(ua, usign);
    if (Math.abs(L.dot(U)) > 0.5) {
      U = unitVec(ua === 'y' ? 'x' : 'y', usign);
      if (Math.abs(L.dot(U)) > 0.5) U = unitVec('z', usign);
    }
    var Zv = L.clone().normalize();
    var Xv = new THREE.Vector3().crossVectors(U, Zv).normalize();
    var Yv = new THREE.Vector3().crossVectors(Zv, Xv).normalize();
    var m = new THREE.Matrix4().makeBasis(Xv, Yv, Zv);
    var q = new THREE.Quaternion().setFromRotationMatrix(m).invert();
    rot.quaternion.copy(q);
    wrap.updateMatrixWorld(true);
    var b2 = new THREE.Box3().setFromObject(rot);
    var sz = new THREE.Vector3(); b2.getSize(sz);
    var s = (opt.length || 1) / Math.max(sz.z, 1e-6);
    scl.scale.setScalar(s);
    wrap.updateMatrixWorld(true);
    var b3 = new THREE.Box3().setFromObject(scl), c3 = new THREE.Vector3(); b3.getCenter(c3);
    var gf = (opt.grip !== undefined) ? opt.grip : 0.5;
    var anchorZ = b3.min.z + (b3.max.z - b3.min.z) * gf;
    var anchorX = c3.x, anchorY = c3.y;
    if (opt.anchorY === 'bottom') anchorY = b3.min.y;
    else if (opt.anchorY !== undefined && opt.anchorY !== 'center') anchorY = b3.min.y + (b3.max.y - b3.min.y) * opt.anchorY;
    scl.position.set(-anchorX, -anchorY, -anchorZ);
    wrap.updateMatrixWorld(true);
    var tris = 0;
    root.traverse(function (o) {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      var mat = o.material;
      if (mat) {
        var list = Array.isArray(mat) ? mat : [mat];
        for (var mi = 0; mi < list.length; mi++) {
          var mm = list[mi]; if (!mm) continue;
          if (mm.map) {
            if ('colorSpace' in mm.map && THREE.SRGBColorSpace) mm.map.colorSpace = THREE.SRGBColorSpace;
            else if ('encoding' in mm.map && THREE.sRGBEncoding) mm.map.encoding = THREE.sRGBEncoding;
          }
          if (mm.metalness !== undefined) mm.metalness = Math.min(mm.metalness, 0.35);
          if (mm.roughness !== undefined) mm.roughness = Math.max(mm.roughness, 0.45);
          if (mm.color && !mm.map) {
            mm.color.r = Math.min(1, mm.color.r * 1.18 + 0.03);
            mm.color.g = Math.min(1, mm.color.g * 1.18 + 0.03);
            mm.color.b = Math.min(1, mm.color.b * 1.18 + 0.03);
          }
          mm.needsUpdate = true;
        }
      }
      if (o.geometry) {
        if (o.geometry.index) tris += o.geometry.index.count / 3;
        else if (o.geometry.attributes.position) tris += o.geometry.attributes.position.count / 3;
      }
    });
    wrap.userData.tris = Math.round(tris);
    return wrap;
  }

  function initGL() {
    if (!window.THREE) { logit('three: missing'); return; }
    try {
      var canvas = $('gl');
      var renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(PR);
      renderer.setClearColor(0x000000, 0);
      renderer.autoClear = false;
      if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
      else if ('outputEncoding' in renderer && THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
      if (THREE.ACESFilmicToneMapping !== undefined) renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.setSize(VW, VH, false);

      var scene = new THREE.Scene();
      var cam = new THREE.PerspectiveCamera(50, VW / Math.max(1, VH), 0.01, 12);
      scene.add(new THREE.AmbientLight(0xffffff, 0.85));
      scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x30302c, 0.55));
      var key = new THREE.DirectionalLight(0xfff1dc, 1.55); key.position.set(0.9, 1.8, 1.2); scene.add(key);
      var fill = new THREE.DirectionalLight(0x9fb6d8, 0.55); fill.position.set(-1.1, 0.6, 0.7); scene.add(fill);
      var rim = new THREE.DirectionalLight(0xffd8a0, 0.35); rim.position.set(0.2, -0.5, -1.5); scene.add(rim);
      var rig = new THREE.Group(); scene.add(rig);

      // procedural muzzle flash sprite
      var fc = document.createElement('canvas'); fc.width = 128; fc.height = 128;
      var fg = fc.getContext('2d');
      var gr = fg.createRadialGradient(64, 64, 2, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,240,1)');
      gr.addColorStop(0.25, 'rgba(255,225,130,.95)');
      gr.addColorStop(0.55, 'rgba(255,140,40,.55)');
      gr.addColorStop(1, 'rgba(255,90,20,0)');
      fg.fillStyle = gr; fg.fillRect(0, 0, 128, 128);
      fg.save(); fg.translate(64, 64); fg.strokeStyle = 'rgba(255,245,200,.9)'; fg.lineWidth = 5; fg.lineCap = 'round';
      for (var ai = 0; ai < 6; ai++) { fg.rotate(Math.PI / 3); fg.beginPath(); fg.moveTo(8, 0); fg.lineTo(58 - (ai % 2) * 14, 0); fg.stroke(); }
      fg.restore();
      GL.flashTex = new THREE.CanvasTexture(fc);

      GL.renderer = renderer; GL.scene = scene; GL.cam = cam; GL.rig = rig; GL.ok = true;
      initWorld3D();
      loadGLWeapons();
    } catch (e) { fail('gl', e); GL.ok = false; }
  }

  function loadGLWeapons() {
    if (!THREE.GLTFLoader) { logit('gltf: missing'); return; }
    GL.total = WEAPONS.length;
    var loader = new THREE.GLTFLoader();
    WEAPONS.forEach(function (W) {
      try {
        loader.load(W.id + '.glb', function (gltf) {
          try {
            var wrap = setupProp(gltf, W.prop);
            var holder = new THREE.Group();
            holder.add(wrap);
            var v = W.view;
            holder.position.set(v.pos[0], v.pos[1], v.pos[2]);
            holder.rotation.set(v.rot[0], Math.PI + v.rot[1], v.rot[2], 'YXZ');
            holder.scale.setScalar(v.scale);
            holder.visible = false;
            GL.rig.add(holder);

            var bb = new THREE.Box3().setFromObject(wrap);
            var mc = new THREE.Vector3(); bb.getCenter(mc);
            var mz = bb.max.z + 0.01;
            var flashMat = new THREE.SpriteMaterial({ map: GL.flashTex, color: 0xffeecc, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
            var flash = new THREE.Sprite(flashMat);
            flash.position.set(mc.x, mc.y + 0.015, mz + 0.04);
            flash.scale.setScalar(0.14);
            flash.visible = false;
            wrap.add(flash);
            var light = new THREE.PointLight(0xffb060, 0, 2.5, 2);
            light.position.set(mc.x, mc.y + 0.03, mz + 0.08);
            wrap.add(light);

            W._obj = holder; W._flash = flash; W._light = light;
            GL.models[W.id] = holder;
            GL.loaded++;
            logit('glb ok: ' + W.id + ' tris=' + (wrap.userData.tris || '?'));
            glShowWeapon();
          } catch (e2) { fail('glb ' + W.id, e2); }
        }, undefined, function (err) { fail('glb ' + W.id, err || 'load error'); });
      } catch (e) { fail('glb ' + W.id, e); }
    });
  }

  function glShowWeapon() {
    if (!GL.ok) return;
    var W = curW();
    for (var i = 0; i < WEAPONS.length; i++) {
      var w = WEAPONS[i];
      if (w._obj) w._obj.visible = (w === W);
    }
    GL.W = W;
  }

  function glMuzzle() {
    if (!GL.ok) return;
    GL.flashT = 0.07;
    var W = curW();
    if (W._flash) {
      W._flash.visible = true;
      var base = W.id === 'svd' ? 0.20 : W.id === 'rpg' ? 0.34 : W.id === 'pistol' ? 0.10 : 0.17;
      W._flash.scale.setScalar(base * (0.8 + Math.random() * 0.45));
      W._flash.material.rotation = Math.random() * 6.28;
    }
    if (W._light) W._light.intensity = W.id === 'rpg' ? 6 : 3.2;
  }

  function poseWeapon(dt) {
    if (!GL.ok) return;
    var W = curW();
    if (GL.W !== W) glShowWeapon();
    S.wRecoil = Math.max(0, S.wRecoil - dt * 8.5);
    if (!W._obj) return;
    var t = S.t, mv = S.move;
    var bobX = Math.sin(S.walkPhase) * 0.0075 * mv + Math.sin(t * 1.6) * 0.0022;
    var bobY = Math.abs(Math.sin(S.walkPhase)) * 0.009 * mv + Math.abs(Math.sin(t * 2.1)) * 0.0026;
    var dip = 0, jolt = 0;
    if (S.reloading > 0 && S.reloadDur > 0) {
      var ph = clamp(1 - S.reloading / S.reloadDur, 0, 1);
      dip = Math.sin(Math.min(1, ph * 1.08) * Math.PI);
      if (ph > 0.7 && ph < 0.9) jolt = Math.sin((ph - 0.7) / 0.2 * Math.PI);
    }
    if (S.switchT > 0) {
      S.switchT = Math.max(0, S.switchT - dt);
      dip = Math.max(dip, Math.sin((S.switchT / 0.34) * Math.PI));
    }
    var v = W.view;
    var kick = S.wRecoil * W.kick;
    var zoomK = S.zoomOn ? 1 : 0;
    var px = v.pos[0] + bobX - S.swayX * 0.11 - zoomK * 0.035 + S.wRecoilSide * 0.004;
    var py = v.pos[1] + bobY - dip * 0.16 + S.swayY * 0.08 + zoomK * 0.025;
    var pz = v.pos[2] + kick * 0.055 + zoomK * 0.08;
    var rx = v.rot[0] - kick * 0.06 + dip * 0.62 + S.swayY * 1.1 - jolt * 0.10;
    var ry = Math.PI + v.rot[1] + S.swayX * 0.9;
    var rz = v.rot[2] + dip * 0.34 + Math.sin(t * 1.1) * 0.004 + S.swayX * 1.6 + S.wRecoilSide * 0.035 * S.wRecoil;
    W._obj.position.set(px, py, pz);
    W._obj.rotation.set(rx, ry, rz, 'YXZ');
    W._obj.visible = true;

    if (GL.flashT > 0) {
      GL.flashT -= dt;
      var on = GL.flashT > 0;
      if (W._flash) W._flash.visible = on;
      if (W._light) W._light.intensity = on ? (GL.flashT / 0.07) * (W.id === 'rpg' ? 6 : 3.2) : 0;
    } else {
      if (W._flash) W._flash.visible = false;
      if (W._light) W._light.intensity = 0;
    }
  }

  function syncWorldCam() {
    if (!W3.ok) return;
    var c3 = W3.cam;
    c3.position.set(cam.x + cam.shx, cam.y + cam.shy, cam.z);
    c3.rotation.order = 'YXZ';
    c3.rotation.set(cam.pitch, cam.yaw, 0, 'YXZ');
    var fv = cam.fov + S.fovKick;
    c3.fov = fv;
    c3.aspect = VW / Math.max(1, VH);
    c3.updateProjectionMatrix();
    if (W3.bloodMat) W3.bloodMat.uniforms.uFocal.value = (VH * 0.5 / Math.tan(fv * Math.PI / 360)) * PR;
  }

  function renderGL(dt) {
    if (!GL.ok) return;
    poseWeapon(dt);
    var r = GL.renderer;
    r.setPixelRatio(PR);
    r.setSize(VW, VH, false);
    r.clear(true, true, true);
    if (W3.ok && W3.scene) {
      syncWorldCam();
      r.render(W3.scene, W3.cam);
      r.clearDepth();
    }
    if (GL.cam) { GL.cam.aspect = VW / Math.max(1, VH); GL.cam.updateProjectionMatrix(); }
    r.render(GL.scene, GL.cam);
  }


  /* ================================================================== *
   *  2D overlay render (tracers, casings, popups, hp bars, joystick...)
   * ================================================================== */
  var list = [];
  function render2D(dt) {
    ctx2d.setTransform(PR, 0, 0, PR, 0, 0);
    ctx2d.clearRect(0, 0, VW, VH);

    // ---- ground spawn rings ----
    for (var ri = 0; ri < rings.length; ri++) {
      var rg = rings[ri];
      var p0 = project(rg.x, 0, rg.z);
      if (!p0) continue;
      var rxp = project(rg.x + 0.4, 0, rg.z);
      var rzp = project(rg.x, 0, rg.z + 0.4);
      var rad = 0.34 + rg.t * 0.5;
      var ex = rxp ? Math.abs(rxp.x - p0.x) / 0.4 * rad : 12;
      var ey = rzp ? Math.abs(rzp.y - p0.y) / 0.4 * rad : 6;
      ctx2d.strokeStyle = 'rgba(206,64,44,' + Math.max(0, 0.55 * (1 - rg.t)) + ')';
      ctx2d.lineWidth = 2;
      ctx2d.beginPath(); ctx2d.ellipse(p0.x, p0.y, Math.max(3, ex), Math.max(2, ey), 0, 0, 7); ctx2d.stroke();
      ctx2d.fillStyle = 'rgba(150,20,10,' + Math.max(0, 0.18 * (1 - rg.t)) + ')';
      ctx2d.beginPath(); ctx2d.ellipse(p0.x, p0.y, Math.max(2, ex * 0.8), Math.max(2, ey * 0.8), 0, 0, 7); ctx2d.fill();
    }

    // ---- zombie sprite fallback (only when the 3D model for it is missing) ----
    list.length = 0;
    var needSprite = false;
    for (var i = 0; i < zombies.length; i++) {
      var z = zombies[i];
      if (z.obj || z.had3d) continue;
      needSprite = true;
      var p = project(z.x, 0, z.z);
      if (!p) continue;
      var hpx = z.modelH * p.k;
      if (p.x + hpx < -CO || p.x - hpx > VW + CO || p.y - hpx * 1.3 > VH + CO) continue;
      list.push({ z: z, p: p, hpx: hpx });
    }
    if (needSprite) {
      list.sort(function (a, b) { return b.p.d - a.p.d; });
      var canFilter = typeof ctx2d.filter === 'string';
      for (var li = 0; li < list.length; li++) {
        var it = list[li], zz = it.z, pp = it.p;
        var atlas = atlases[zz.type] || (atlases[zz.type] = makeFallbackAtlas(zz.type));
        var frame;
        if (zz.dead) frame = Math.min(atlas.walk + atlas.death - 1, atlas.walk + Math.floor(zz.deadT * 9));
        else frame = Math.floor(zz.animT * 8) % atlas.walk;
        var hp = it.hpx, wp = hp * atlas.aspect;
        if (canFilter) {
          var bri = Math.max(0.42, 1 - pp.d * 0.045);
          ctx2d.filter = bri > 0.995 ? 'none' : 'brightness(' + bri.toFixed(2) + ')';
        }
        ctx2d.drawImage(atlas.img, frame * atlas.fw, 0, atlas.fw, atlas.fh, pp.x - wp / 2, pp.y - hp, wp, hp);
        if (canFilter) ctx2d.filter = 'none';
      }
    }

    // ---- zombie health bars ----
    for (var hi = 0; hi < zombies.length; hi++) {
      var zz2 = zombies[hi];
      if (zz2.dead || zz2.hp >= zz2.maxHp) continue;
      var hpPt = project(zz2.x, zz2.modelH + 0.22, zz2.z);
      if (!hpPt) continue;
      var w = clamp(30 * (3 / Math.max(1, hpPt.d)) * 1.4, 18, 46);
      var xx = hpPt.x - w / 2, yy = hpPt.y;
      ctx2d.fillStyle = 'rgba(0,0,0,.55)'; ctx2d.fillRect(xx - 1, yy - 1, w + 2, 5);
      ctx2d.fillStyle = zz2.type === 'boss' ? '#d23b2a' : '#c4402f';
      ctx2d.fillRect(xx, yy, w * Math.max(0, zz2.hp / zz2.maxHp), 3);
    }

    // ---- explosions ----
    for (var ei = 0; ei < expls.length; ei++) {
      var ex2 = expls[ei], k = ex2.t / 0.55;
      if (k >= 1) continue;
      var ep = project(ex2.x, 0.5, ex2.z);
      if (!ep) continue;
      var rr = (0.5 + 4.2 * k) * ep.k;
      ctx2d.strokeStyle = 'rgba(255,170,80,' + (0.7 * (1 - k)) + ')';
      ctx2d.lineWidth = Math.max(1.5, 7 * (1 - k));
      ctx2d.beginPath(); ctx2d.ellipse(ep.x, ep.y, rr, rr * 0.62, 0, 0, 7); ctx2d.stroke();
      ctx2d.fillStyle = 'rgba(255,120,40,' + (0.28 * (1 - k)) + ')';
      ctx2d.beginPath(); ctx2d.ellipse(ep.x, ep.y, rr * 0.7, rr * 0.44, 0, 0, 7); ctx2d.fill();
    }

    // ---- tracers ----
    for (var ti = tracers.length - 1; ti >= 0; ti--) {
      var tr = tracers[ti];
      if (tr.t > 0.07) continue;
      var a1 = 1 - tr.t / 0.07;
      ctx2d.strokeStyle = 'rgba(255,232,180,' + (0.62 * a1) + ')';
      ctx2d.lineWidth = 1.6;
      ctx2d.beginPath(); ctx2d.moveTo(tr.x1, tr.y1); ctx2d.lineTo(tr.x2, tr.y2); ctx2d.stroke();
    }

    // ---- 2D particles ----
    for (var pi = 0; pi < parts.length; pi++) {
      var q = parts[pi];
      if (q.t > q.life) continue;
      var al = 1 - q.t / q.life;
      ctx2d.globalAlpha = al * 0.9;
      ctx2d.fillStyle = q.c;
      ctx2d.beginPath(); ctx2d.arc(q.x, q.y, q.sz * (0.55 + al * 0.7), 0, 7); ctx2d.fill();
    }
    ctx2d.globalAlpha = 1;

    // ---- smoke puffs ----
    for (var si = 0; si < puffs.length; si++) {
      var pf = puffs[si]; if (pf.t > pf.life) continue;
      var ka = 1 - pf.t / pf.life;
      ctx2d.fillStyle = 'rgba(190,190,185,' + (0.16 * ka) + ')';
      ctx2d.beginPath(); ctx2d.arc(pf.x, pf.y, pf.r + pf.t * 34, 0, 7); ctx2d.fill();
    }

    // ---- shell casings ----
    for (var ci = 0; ci < shells.length; ci++) {
      var sh = shells[ci]; if (sh.t > sh.life) continue;
      ctx2d.save();
      ctx2d.translate(sh.x, sh.y); ctx2d.rotate(sh.rot);
      ctx2d.globalAlpha = Math.min(1, (sh.life - sh.t) * 4);
      ctx2d.fillStyle = '#c9a24a';
      ctx2d.fillRect(-sh.len / 2, -1.6, sh.len, 3.2);
      ctx2d.fillStyle = '#e6c874';
      ctx2d.fillRect(-sh.len / 2, -1.6, 2, 3.2);
      ctx2d.restore();
    }
    ctx2d.globalAlpha = 1;

    // ---- score popups ----
    for (var ui = 0; ui < popups.length; ui++) {
      var up = popups[ui]; if (up.t > up.life) continue;
      var ua = 1 - up.t / up.life;
      ctx2d.globalAlpha = ua;
      ctx2d.font = '700 17px -apple-system,Roboto,Tahoma,sans-serif';
      ctx2d.textAlign = 'center';
      ctx2d.lineWidth = 3; ctx2d.strokeStyle = 'rgba(0,0,0,.8)';
      ctx2d.strokeText(up.txt, up.x, up.y);
      ctx2d.fillStyle = '#ffe9a8';
      ctx2d.fillText(up.txt, up.x, up.y);
    }
    ctx2d.globalAlpha = 1; ctx2d.textAlign = 'left';

    // ---- blood splatter on the lens (when hurt) ----
    for (var bi = 0; bi < lensBlood.length; bi++) {
      var lb = lensBlood[bi]; if (lb.t > lb.life) continue;
      var la = Math.min(1, (lb.life - lb.t) / 1.0) * 0.55;
      ctx2d.globalAlpha = la;
      ctx2d.fillStyle = '#4a0808';
      for (var k2 = 0; k2 < 5; k2++) {
        var aa = k2 * 1.3 + lb.x * 0.01, rr2 = lb.r * (0.35 + (k2 % 3) * 0.3);
        ctx2d.beginPath(); ctx2d.arc(lb.x + Math.cos(aa) * lb.r * 0.55, lb.y + Math.sin(aa) * lb.r * 0.4, rr2, 0, 7); ctx2d.fill();
      }
    }
    ctx2d.globalAlpha = 1;

    // ---- hit marker ----
    if (S.hitMark > 0) {
      var cx = VW / 2, cy = VH / 2, k3 = S.hitMarkHead ? 15 : 11;
      var hm = Math.min(1, S.hitMark * 7);
      ctx2d.strokeStyle = S.hitMarkHead ? 'rgba(255,214,90,' + hm + ')' : 'rgba(255,255,255,' + hm + ')';
      ctx2d.lineWidth = S.hitMarkHead ? 2.8 : 2.2;
      ctx2d.beginPath();
      ctx2d.moveTo(cx - k3, cy - k3); ctx2d.lineTo(cx - 3, cy - 3);
      ctx2d.moveTo(cx + k3, cy - k3); ctx2d.lineTo(cx + 3, cy - 3);
      ctx2d.moveTo(cx - k3, cy + k3); ctx2d.lineTo(cx - 3, cy + 3);
      ctx2d.moveTo(cx + k3, cy + k3); ctx2d.lineTo(cx + 3, cy + 3);
      ctx2d.stroke();
    }

    // ---- damage direction arcs ----
    for (var di = 0; di < hitDirs.length; di++) {
      var hd = hitDirs[di]; if (hd.t > 0.9) continue;
      var ha = 1 - hd.t / 0.9;
      ctx2d.strokeStyle = 'rgba(255,60,40,' + (0.8 * ha) + ')';
      ctx2d.lineWidth = 7;
      ctx2d.beginPath();
      ctx2d.arc(VW / 2, VH / 2, 96, hd.ang - 0.32, hd.ang + 0.32);
      ctx2d.stroke();
    }

    // ---- virtual joystick ----
    if (S.playing && !S.dead) {
      var jbx = joystick.active ? joystick.ox : VW * 0.17;
      var jby = joystick.active ? joystick.oy : VH * 0.70;
      var Rj = 46;
      ctx2d.strokeStyle = 'rgba(255,255,255,' + (joystick.active ? 0.4 : 0.16) + ')';
      ctx2d.lineWidth = 2;
      ctx2d.beginPath(); ctx2d.arc(jbx, jby, Rj, 0, 6.3); ctx2d.stroke();
      ctx2d.fillStyle = 'rgba(255,255,255,' + (joystick.active ? 0.3 : 0.12) + ')';
      ctx2d.beginPath(); ctx2d.arc(jbx + joystick.x * Rj, jby + joystick.y * Rj, 18, 0, 6.3); ctx2d.fill();
    }

    // ---- muzzle screen flash ----
    if (S.flash > 0) {
      ctx2d.fillStyle = 'rgba(255,238,190,' + (0.10 * S.flash) + ')';
      ctx2d.fillRect(0, 0, VW, VH);
    }
  }

  /* ================================================================== *
   *  HUD
   * ================================================================== */
  function setHUD() {
    $('score').textContent = S.score;
    $('wave').textContent = S.wave;
    var wl = $('waveLeft');
    if (wl) wl.textContent = 'باقي ' + (S.toSpawn + aliveCount());
    var pct = Math.max(0, S.hp) / S.maxHp * 100;
    var fill = $('healthFill');
    fill.style.width = pct + '%';
    fill.style.background = pct > 55 ? 'linear-gradient(90deg,#3fbf4a,#8ee06a)'
      : pct > 25 ? 'linear-gradient(90deg,#c9a227,#e8c341)' : 'linear-gradient(90deg,#a81c14,#e2483a)';
    $('healthTxt').textContent = 'الصحة ' + Math.max(0, Math.round(S.hp));
    var W = curW();
    var am = $('ammo');
    am.innerHTML = S.reloading > 0 ? '…' : (S.ammo + '<span>/' + W.mag + '</span>');
    if (am.classList) am.classList.toggle('low', S.ammo <= Math.max(1, Math.floor(W.mag * 0.25)));
    $('reloadBtn').textContent = S.reloading > 0 ? 'عم يلقّم' : 'تلقيم';
    if ($('wpnName')) $('wpnName').textContent = W.name;
    var zb = $('zoomBtn');
    if (zb) {
      zb.style.display = W.zoom ? 'block' : 'none';
      zb.classList.toggle('on', !!S.zoomOn);
      zb.textContent = S.zoomOn ? 'تكبير: شغّال' : 'تكبير';
    }
    var lh = $('lowHp');
    if (lh) {
      var low = (S.hp < 36 && !S.dead && S.playing) ? (1 - Math.max(0, S.hp) / 36) : 0;
      lh.style.opacity = (low * 0.85).toFixed(2);
    }
  }
  function refreshWaveLeft() {
    var wl = $('waveLeft');
    if (wl && S.playing && !S.dead) wl.textContent = 'باقي ' + (S.toSpawn + aliveCount());
  }
  function banner(txt, ms) {
    var el = $('waveMsg');
    el.textContent = txt; el.style.opacity = 1;
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.style.opacity = 0; }, ms || 1500);
  }

  function damagePlayer(n, fx, fz) {
    if (S.dead) return;
    S.hp -= n; S.shake = Math.max(S.shake, 0.06);
    Snd.hurt(); setHUD();
    var f = $('dmgFlash');
    f.style.opacity = 0.9;
    clearTimeout(f._t);
    f._t = setTimeout(function () { f.style.opacity = 0; }, 120);
    if (fx !== undefined) {
      var dx = fx - cam.x, dz = fz - cam.z;
      var xr = dx * Math.cos(cam.yaw) - dz * Math.sin(cam.yaw);
      var dep = -(dx * Math.sin(cam.yaw) + dz * Math.cos(cam.yaw));
      hitDirs.push({ ang: Math.atan2(-dep, xr), t: 0 });
      if (hitDirs.length > 5) hitDirs.shift();
      if (Math.random() < 0.6) lensBlood.push({ x: VW * (0.14 + Math.random() * 0.72), y: VH * (0.10 + Math.random() * 0.42), r: 18 + Math.random() * 26, t: 0, life: 3.2 });
      if (lensBlood.length > 8) lensBlood.shift();
    }
    if (S.hp <= 0) gameOver();
  }
  function gameOver() {
    S.dead = true; S.playing = false; S.hp = 0;
    S.best = Math.max(S.best, S.score);
    $('deathStats').innerHTML = 'النقاط <b>' + S.score + '</b><br>الموجات <b>' + S.wave +
      '</b><br>القتلات <b>' + S.kills + '</b><br>إصابات بالراس <b>' + S.headshots + '</b>';
    $('deadScreen').classList.remove('hidden');
    setHUD();
  }

  /* ================================================================== *
   *  loop
   * ================================================================== */
  function tick(ts) {
    requestAnimationFrame(tick);
    var dt = S.last ? Math.min(0.05, (ts - S.last) / 1000) : 0.016;
    S.last = ts; S.t += dt;
    if (window.innerWidth !== lastVW || window.innerHeight !== lastVH || screenAngle() !== lastOrient) resize();

    S.fpsAcc += dt; S.fpsN++;
    if (S.fpsAcc > 0.5) { S.fps = Math.round(S.fpsN / S.fpsAcc); S.fpsAcc = 0; S.fpsN = 0; }

    if (S.playing && !S.dead) {
      S.fireCd = Math.max(0, S.fireCd - dt);
      if (S.firing && curW().auto) fire();
      var tYaw = S.dragYaw + (S.gyroOn ? S.gyroYaw : 0);
      var tPitch = S.dragPitch + (S.gyroOn ? S.gyroPitch : 0);
      S.recoilPitch = Math.max(0, S.recoilPitch - dt * (0.85 + S.recoilPitch * 6));
      var basePitch = Math.max(-0.5, Math.min(0.45, tPitch));
      var prevYaw = cam.yaw, prevPitch = cam.pitch;
      cam.yaw += (tYaw - cam.yaw) * Math.min(1, dt * 14);
      cam.pitch += (Math.min(0.95, basePitch + S.recoilPitch) - cam.pitch) * Math.min(1, dt * 16);
      var dyaw = dt > 0 ? angDiff(cam.yaw - prevYaw) / dt : 0;
      var dpitch = dt > 0 ? (cam.pitch - prevPitch) / dt : 0;
      S.swayX += ((-clamp(dyaw, -6, 6) * 0.016) - S.swayX) * Math.min(1, dt * 7);
      S.swayY += ((-clamp(dpitch, -6, 6) * 0.016) - S.swayY) * Math.min(1, dt * 7);
      S.swayX = clamp(S.swayX, -0.05, 0.05); S.swayY = clamp(S.swayY, -0.05, 0.05);

      // player movement (joystick left / WASD / arrows)
      var mx = joystick.x + (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
      var mf = -joystick.y + (keys.f ? 1 : 0) - (keys.b ? 1 : 0);
      var ml = Math.hypot(mx, mf);
      if (ml > 0.12) {
        var mm = Math.min(1, ml) / ml;
        mx *= mm; mf *= mm;
        var spd = 1.75 * (S.zoomOn ? 0.7 : 1);
        var fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
        var rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
        cam.x += (fx * mf + rx * mx) * spd * dt;
        cam.z += (fz * mf + rz * mx) * spd * dt;
        var pr = Math.hypot(cam.x, cam.z);
        if (pr > 5.5) { cam.x *= 5.5 / pr; cam.z *= 5.5 / pr; }
        S.move += (Math.min(1, ml) - S.move) * Math.min(1, dt * 8);
        S.walkPhase += dt * (6.6 + 2.6 * Math.min(1, ml));
        var sp = Math.sin(S.walkPhase);
        if (sp < 0 && S.stepPhase >= 0 && S.move > 0.35) Snd.step(0, 0.07);
        S.stepPhase = sp;
      } else {
        S.move += (0 - S.move) * Math.min(1, dt * 8);
      }
      if (S.hintT > 0) {
        S.hintT -= dt;
        if (S.hintT <= 0) { var he = $('hint'); if (he) he.style.opacity = 0; }
      }

      var Wz = curW();
      var tgtFov = (S.zoomOn && Wz.zoom) ? 74 / Wz.zoom : 74;
      cam.fov += (tgtFov - cam.fov) * Math.min(1, dt * 10);
      S.fovKick = Math.max(0, S.fovKick - dt * 9);
      if (S.shake > 0) {
        S.shake = Math.max(0, S.shake - dt * 0.16);
        if (S.shake > 0.001) { cam.shx = (Math.random() - 0.5) * S.shake; cam.shy = (Math.random() - 0.5) * S.shake; }
        else { cam.shx = 0; cam.shy = 0; }
      } else { cam.shx = 0; cam.shy = 0; }
      cam.y = 1.55 + Math.sin(S.walkPhase * 2) * 0.022 * S.move;

      if (S.reloading > 0) {
        S.reloading -= dt;
        if (S.reloading <= 0) S.reloading = 0;
      }

      if (S.mode === 'wave') {
        if (S.toSpawn > 0) {
          S.spawnTimer -= dt;
          if (S.spawnTimer <= 0) { doSpawn(); S.spawnTimer = Math.max(0.5, 1.5 - S.wave * 0.06); }
        }
        if (S.toSpawn <= 0 && aliveCount() === 0) {
          S.mode = 'break'; S.breakTimer = 2.6;
          S.hp = Math.min(S.maxHp, S.hp + 16); setHUD();
          banner('خلصت الموجة ' + S.wave, 1800);
        }
      } else if (S.mode === 'break') {
        S.breakTimer -= dt;
        if (S.breakTimer <= 0) startWave(S.wave + 1);
      }
    }

    // decay timers
    for (var r = rings.length - 1; r >= 0; r--) { rings[r].t += dt / 0.95; if (rings[r].t >= 1) rings.splice(r, 1); }
    for (var t1 = tracers.length - 1; t1 >= 0; t1--) { tracers[t1].t += dt; if (tracers[t1].t > 0.07) tracers.splice(t1, 1); }
    for (var p1 = parts.length - 1; p1 >= 0; p1--) {
      var q = parts[p1]; q.t += dt;
      if (q.t > q.life) { parts.splice(p1, 1); continue; }
      q.vy += 420 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.98;
    }
    for (var s1 = shells.length - 1; s1 >= 0; s1--) {
      var sh = shells[s1]; sh.t += dt;
      if (sh.t > sh.life) { shells.splice(s1, 1); continue; }
      sh.vy += 900 * dt; sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.rot += sh.vr * dt;
    }
    for (var f1 = puffs.length - 1; f1 >= 0; f1--) {
      var pf = puffs[f1]; pf.t += dt;
      if (pf.t > pf.life) { puffs.splice(f1, 1); continue; }
      pf.x += pf.vx * dt; pf.y += pf.vy * dt; pf.vy *= 0.96;
    }
    for (var u1 = popups.length - 1; u1 >= 0; u1--) { popups[u1].t += dt; popups[u1].y -= 26 * dt; if (popups[u1].t > popups[u1].life) popups.splice(u1, 1); }
    for (var d1 = hitDirs.length - 1; d1 >= 0; d1--) { hitDirs[d1].t += dt; if (hitDirs[d1].t > 0.9) hitDirs.splice(d1, 1); }
    for (var b1 = lensBlood.length - 1; b1 >= 0; b1--) { lensBlood[b1].t += dt; if (lensBlood[b1].t > lensBlood[b1].life) lensBlood.splice(b1, 1); }
    for (var e1 = expls.length - 1; e1 >= 0; e1--) { expls[e1].t += dt; if (expls[e1].t > 0.55) expls.splice(e1, 1); }
    S.flash = Math.max(0, S.flash - dt * 7);
    S.hitMark = Math.max(0, S.hitMark - dt);

    // zombies (reverse loop so finished corpses can be spliced)
    for (var zi = zombies.length - 1; zi >= 0; zi--) {
      var z = zombies[zi];
      if (z.dead || (S.playing && !S.dead)) {
        z.animT += dt * (0.55 + z.speed * 0.42);
        updateZombie(z, dt);
      }
      if (z.dead && z.deadT > 12.2) { removeZombieModel(z); zombies.splice(zi, 1); }
    }
    updateWorld3D(dt);

    // crosshair hot state
    var aimHot = (S.playing && !S.dead) ? !!findHit(VW / 2, VH / 2) : false;
    if (aimHot !== S.aimHot) {
      S.aimHot = aimHot;
      var ch = $('crosshair'); if (ch) ch.classList.toggle('hot', aimHot);
    }
    S.hudT -= dt;
    if (S.hudT <= 0) { S.hudT = 0.25; refreshWaveLeft(); }

    render2D(dt);
    renderGL(dt);
    if (TEST) updateDiag();
  }

  function removeZombieModel(z) {
    if (z.obj && W3.scene) W3.scene.remove(z.obj);
    if (z.shadow && W3.scene) W3.scene.remove(z.shadow);
    z.obj = null; z.shadow = null;
  }


  /* ================================================================== *
   *  fallback room background
   * ================================================================== */
  var fbDrawn = false;
  function drawFallback() {
    var fb = $('fallback');
    fb.width = Math.round(VW * PR); fb.height = Math.round(VH * PR);
    var g = fb.getContext('2d');
    g.setTransform(PR, 0, 0, PR, 0, 0);
    var W = VW, H = VH, horizon = H * 0.56;
    var wall = g.createLinearGradient(0, 0, 0, horizon);
    wall.addColorStop(0, '#0c100e'); wall.addColorStop(1, '#1a221f');
    g.fillStyle = wall; g.fillRect(0, 0, W, horizon);
    var floor = g.createLinearGradient(0, horizon, 0, H);
    floor.addColorStop(0, '#151a17'); floor.addColorStop(1, '#070907');
    g.fillStyle = floor; g.fillRect(0, horizon, W, H - horizon);
    g.strokeStyle = 'rgba(120,145,120,.075)'; g.lineWidth = 1;
    for (var i = -6; i <= 6; i++) {
      g.beginPath(); g.moveTo(W / 2 + i * W * 0.018, horizon); g.lineTo(W / 2 + i * W * 0.26, H); g.stroke();
    }
    for (var j = 1; j <= 7; j++) {
      var y = horizon + Math.pow(j / 7, 2.3) * (H - horizon);
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
    }
    g.fillStyle = 'rgba(150,190,210,.12)';
    g.fillRect(W * 0.06, H * 0.1, W * 0.24, H * 0.3);
    g.strokeStyle = 'rgba(180,210,220,.16)'; g.lineWidth = 3;
    g.strokeRect(W * 0.06, H * 0.1, W * 0.24, H * 0.3);
    g.beginPath(); g.moveTo(W * 0.18, H * 0.1); g.lineTo(W * 0.18, H * 0.4); g.stroke();
    g.beginPath(); g.moveTo(W * 0.06, H * 0.25); g.lineTo(W * 0.3, H * 0.25); g.stroke();
    g.fillStyle = '#090c0a';
    g.fillRect(W * 0.66, horizon - H * 0.15, W * 0.3, H * 0.15);
    g.fillRect(W * 0.7, H * 0.43, W * 0.06, H * 0.12);
    var v = g.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.12, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.8)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    fbDrawn = true;
  }
  function useFallback(reason) {
    $('video').style.display = 'none';
    $('fallback').style.display = 'block';
    drawFallback();
    logit('camera: fallback (' + reason + ')');
  }
  var camStream = null, camOri = -1;
  function startCamera() {
    var video = $('video');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { useFallback('no api'); return; }
    camOri = screenAngle();
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
      audio: false
    }).then(function (stream) {
      camStream = stream;
      video.srcObject = stream;
      video.onloadedmetadata = function () {
        logit('video: ' + video.videoWidth + 'x' + video.videoHeight + ' ori=' + camOri);
        resize();
      };
      return video.play().catch(function () { });
    }).then(function () {
      video.style.display = 'block';
      $('fallback').style.display = 'none';
      logit('camera: live ori=' + camOri);
    }).catch(function (e) { useFallback((e && e.name) || 'blocked'); });
  }
  function restartCamera() {
    if (!camStream) return;
    try { camStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { }
    camStream = null;
    startCamera();
  }
  function onScreenRotate() {
    drag = null;
    lastOrient = screenAngle();
    setTimeout(resize, 60);
    setTimeout(function () {
      resize();
      if (camStream && screenAngle() !== camOri) restartCamera();
    }, 380);
  }

  /* ================================================================== *
   *  controls (look drag on the right, virtual joystick on the left)
   * ================================================================== */
  var drag = null;
  function bindControls() {
    var wrap = $('wrap');

    wrap.addEventListener('pointerdown', function (e) {
      if (!S.playing || S.dead) return;
      if (e.target.closest && e.target.closest('button, #gyroBtn')) return;
      if (e.clientX < VW * 0.44 && e.clientY > VH * 0.42 && !joystick.active) {
        joystick.active = true; joystick.id = e.pointerId;
        joystick.ox = e.clientX; joystick.oy = e.clientY; joystick.x = 0; joystick.y = 0;
        try { wrap.setPointerCapture(e.pointerId); } catch (er) { }
        return;
      }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: S.dragYaw, pitch: S.dragPitch };
    });
    wrap.addEventListener('pointermove', function (e) {
      if (joystick.active && e.pointerId === joystick.id) {
        var dx = e.clientX - joystick.ox, dy = e.clientY - joystick.oy;
        var len = Math.hypot(dx, dy), R = 52;
        if (len > R) { dx *= R / len; dy *= R / len; }
        joystick.x = dx / R; joystick.y = dy / R;
        return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      var sens = 0.0034 * (S.zoomOn ? 0.5 : 1);
      S.dragYaw = drag.yaw - (e.clientX - drag.x) * sens;
      S.dragPitch = Math.max(-0.45, Math.min(0.42, drag.pitch - (e.clientY - drag.y) * sens));
    });
    var endPtr = function (e) {
      if (joystick.active && e.pointerId === joystick.id) {
        joystick.active = false; joystick.x = 0; joystick.y = 0; joystick.id = null;
      }
      if (drag && e.pointerId === drag.id) drag = null;
    };
    wrap.addEventListener('pointerup', endPtr);
    wrap.addEventListener('pointercancel', endPtr);

    var fireBtn = $('fireBtn');
    var startFire = function (e) {
      if (e) e.preventDefault();
      if (!S.playing || S.dead) return;
      S.firing = true; fire();
    };
    var stopFire = function () { S.firing = false; };
    fireBtn.addEventListener('pointerdown', startFire);
    fireBtn.addEventListener('pointerup', stopFire);
    fireBtn.addEventListener('pointercancel', stopFire);
    fireBtn.addEventListener('pointerleave', stopFire);
    fireBtn.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    $('reloadBtn').addEventListener('click', function (e) { e.preventDefault(); reload(); });
    if ($('switchBtn')) $('switchBtn').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); nextWeapon(); });
    if ($('zoomBtn')) $('zoomBtn').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); toggleZoom(); });
    window.addEventListener('keydown', function (e) {
      if (e.key === '1') switchWeapon(0);
      else if (e.key === '2') switchWeapon(1);
      else if (e.key === '3') switchWeapon(2);
      else if (e.key === '4') switchWeapon(3);
      else if (e.key === 'q' || e.key === 'Q') nextWeapon();
      else if (e.key === 'r' || e.key === 'R') reload();
      else if (e.key === ' ') { e.preventDefault(); if (S.playing) S.firing = true; }
      else if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') keys.f = 1;
      else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') keys.b = 1;
      else if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') keys.l = 1;
      else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') keys.r = 1;
    });
    window.addEventListener('keyup', function (e) {
      if (e.key === ' ') S.firing = false;
      else if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') keys.f = 0;
      else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') keys.b = 0;
      else if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') keys.l = 0;
      else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') keys.r = 0;
    });
    [$('gyroBtn'), $('gyroBtn2')].forEach(function (b) {
      if (!b) return;
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); toggleGyro(); });
    });
  }

  var orientHandler = null, gyroBase = null;
  function toggleGyro() {
    if (S.gyroOn) {
      S.gyroOn = false; gyroBase = null;
      if (orientHandler) window.removeEventListener('deviceorientation', orientHandler);
      $('gyroBtn').classList.remove('on');
      $('gyroBtn').textContent = 'جيروسكوب: مطفي';
      $('gyroBtn2').textContent = 'تشغيل الجيروسكوب';
      return;
    }
    var on = function () {
      S.gyroOn = true; gyroBase = null;
      $('gyroBtn').classList.add('on');
      $('gyroBtn').textContent = 'جيروسكوب: شغّال';
      $('gyroBtn2').textContent = 'الجيروسكوب شغّال';
    };
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(function (p) {
        if (p === 'granted') { attachOrientation(); on(); } else logit('gyro: denied');
      }).catch(function (e) { fail('gyro', e); });
    } else if (window.DeviceOrientationEvent) { attachOrientation(); on(); }
    else logit('gyro: unavailable');
  }
  function wrapAngle(a) { while (a > 180) a -= 360; while (a < -180) a += 360; return a; }
  function attachOrientation() {
    if (orientHandler) window.removeEventListener('deviceorientation', orientHandler);
    orientHandler = function (ev) {
      if (ev.beta == null || ev.alpha == null) return;
      if (!gyroBase) { gyroBase = { a: ev.alpha, b: ev.beta }; return; }
      var dA = wrapAngle(ev.alpha - gyroBase.a), dB = wrapAngle(ev.beta - gyroBase.b);
      var gz = S.zoomOn ? 0.55 : 1;
      S.gyroYaw = -dA * Math.PI / 180 * gz;
      S.gyroPitch = -dB * Math.PI / 180 * 0.85 * gz;
    };
    window.addEventListener('deviceorientation', orientHandler, true);
  }

  /* ================================================================== *
   *  start / restart
   * ================================================================== */
  function beginPlay() {
    Snd.init();
    S.playing = true; S.dead = false;
    clearTimeout(S.reloadTimer);
    S.maxHp = 100; S.hp = 100;
    S.wi = 0; S.wAmmo = WEAPONS.map(function (w) { return w.mag; });
    S.ammo = WEAPONS[0].mag; S.mag = WEAPONS[0].mag; S.reloading = 0;
    S.firing = false; S.fireCd = 0; S.zoomOn = false; S.recoilPitch = 0; S.wRecoil = 0; S.switchT = 0; S.fovKick = 0;
    S.move = 0; S.walkPhase = 0; S.stepPhase = 0; S.swayX = 0; S.swayY = 0; S.shake = 0; S.hitMark = 0; S.flash = 0;
    S.aimHot = false;
    if ($('crosshair')) $('crosshair').classList.remove('hot');
    if (GL.ok) glShowWeapon();
    S.score = 0; S.kills = 0; S.shots = 0; S.hits = 0; S.headshots = 0;
    S.dragYaw = 0; S.dragPitch = -0.04;
    cam.x = 0; cam.z = 0; cam.y = 1.55; cam.yaw = 0; cam.pitch = -0.04; cam.fov = 74; cam.shx = 0; cam.shy = 0;
    for (var i = zombies.length - 1; i >= 0; i--) removeZombieModel(zombies[i]);
    zombies.length = 0; parts.length = 0; tracers.length = 0; rings.length = 0;
    shells.length = 0; puffs.length = 0; popups.length = 0; hitDirs.length = 0; lensBlood.length = 0; expls.length = 0;
    joystick.active = false; joystick.x = 0; joystick.y = 0; joystick.id = null;
    keys.f = 0; keys.b = 0; keys.l = 0; keys.r = 0;
    clearWorldFX();
    $('startScreen').classList.add('hidden');
    $('deadScreen').classList.add('hidden');
    $('loading').style.display = 'none';
    var he = $('hint'); if (he) { he.style.opacity = 1; S.hintT = 8; }
    setHUD();
    startWave(1);
  }

  /* ================================================================== *
   *  self test (?test=1)
   * ================================================================== */
  function updateDiag() {
    var el = $('diag');
    el.style.display = 'block';
    var W = curW();
    var skel = 0, mix = 0, dec = 0;
    for (var i = 0; i < zombies.length; i++) { if (zombies[i].obj) skel++; if (zombies[i].mixer && !zombies[i].dead) mix++; }
    for (var d = 0; d < W3.decals.length; d++) if (W3.decals[d].active) dec++;
    el.textContent = 'SELFTEST fps=' + S.fps +
      ' zomb=' + zombies.length + ' skel=' + skel + ' mix=' + mix + ' wave=' + S.wave +
      ' shots=' + S.shots + ' hits=' + S.hits + ' kills=' + S.kills +
      ' hp=' + Math.round(S.hp) +
      ' cam=' + ($('fallback').style.display === 'block' ? 'fallback' : 'live') +
      ' wpn=' + W.name + ' ammo=' + S.ammo + '/' + W.mag +
      ' guns=' + GL.loaded + '/' + WEAPONS.length +
      ' gunVis=' + ((GL.ok && W._obj && W._obj.visible) ? 1 : 0) +
      ' zoom=' + (S.zoomOn ? 1 : 0) +
      ' ori=' + screenAngle() + ' view=' + VW + 'x' + VH +
      ' atl=' + realAtlases() + '/' + TYPES.length +
      ' z3=' + W3.loaded + '/' + W3.total + ' dec=' + dec + ' mv=' + S.move.toFixed(2) +
      (diagLines.length ? '\n' + diagLines.slice(-6).join('\n') : '');
  }
  function runSelfTest() {
    useFallback('selftest');
    var waited = 0;
    var boot = setInterval(function () {
      waited += 250;
      if ((GL.loaded >= WEAPONS.length && W3.loaded >= W3.total) || waited > 15000) {
        clearInterval(boot);
        logit('selftest start: guns=' + GL.loaded + '/' + WEAPONS.length + ' z3=' + W3.loaded + '/' + W3.total);
        beginPlay();
        S.maxHp = 100000; S.hp = 100000;
        S.spawnTimer = 0.1;
        var rounds = 0, lastSwitch = 0;
        var iv = setInterval(function () {
          if (!S.playing || S.dead) { clearInterval(iv); return; }
          var live = null;
          for (var i = 0; i < zombies.length; i++) {
            var z = zombies[i];
            if (z.dead) continue;
            if (!live || z.dist < live.dist) live = z;
          }
          if (live) {
            S.dragYaw = aimYawAt(live.x, live.z);
            var dd = Math.hypot(live.x - cam.x, live.z - cam.z) || 1;
            S.dragPitch = clamp(Math.atan2(live.modelH * 0.6 - cam.y, dd), -0.45, 0.42);
            cam.yaw = S.dragYaw; cam.pitch = S.dragPitch;
          } else {
            S.dragYaw = cam.yaw + 0.35;
          }
          keys.f = (rounds % 40 < 12) ? 1 : 0;   // exercise walking
          fire();
          rounds++;
          if (rounds - lastSwitch >= 10) { lastSwitch = rounds; nextWeapon(); }
          if (rounds > 170) { clearInterval(iv); keys.f = 0; logit('selftest finished'); }
        }, 340);
      }
    }, 250);
  }

  /* ================================================================== *
   *  boot
   * ================================================================== */
  var lastVW = 0, lastVH = 0, lastOrient = -1;
  function screenAngle() {
    var a = 0;
    try {
      if (window.screen && screen.orientation && typeof screen.orientation.angle === 'number') a = screen.orientation.angle;
      else if (typeof window.orientation === 'number') a = window.orientation;
    } catch (e) { a = 0; }
    return ((Math.round(a / 90) * 90) % 360 + 360) % 360;
  }
  function resize() {
    var de = document.documentElement;
    VW = Math.max(1, Math.round(window.innerWidth || (de && de.clientWidth) || 1));
    VH = Math.max(1, Math.round(window.innerHeight || (de && de.clientHeight) || 1));
    lastVW = VW; lastVH = VH; lastOrient = screenAngle();
    PR = Math.min(window.devicePixelRatio || 1, 1.5);
    cvs.width = Math.round(VW * PR); cvs.height = Math.round(VH * PR);
    cvs.style.width = VW + 'px'; cvs.style.height = VH + 'px';
    ctx2d = cvs.getContext('2d');
    ctx2d.setTransform(PR, 0, 0, PR, 0, 0);
    if (GL.ok && GL.renderer) {
      GL.renderer.setPixelRatio(PR);
      GL.renderer.setSize(VW, VH, false);
    }
    if (fbDrawn) drawFallback();
  }

  function boot() {
    resize();
    loadAtlases();
    bindControls();
    initGL();
    setHUD();
    drawFallback();

    $('startBtn').addEventListener('click', function () {
      Snd.init(); startCamera();
      setTimeout(beginPlay, 80);
    });
    $('againBtn').addEventListener('click', function () { beginPlay(); });
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', onScreenRotate);
    if (window.screen && screen.orientation && screen.orientation.addEventListener) {
      screen.orientation.addEventListener('change', onScreenRotate);
    }
    if (window.visualViewport && window.visualViewport.addEventListener) {
      window.visualViewport.addEventListener('resize', resize);
    }

    $('loading').style.display = 'none';
    requestAnimationFrame(tick);

    if (TEST) setTimeout(runSelfTest, 300);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
