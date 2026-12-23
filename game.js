/* زومبي AR — standalone 2.5D canvas AR shooter (no dependencies) */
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
   *  zombie sprite atlas (procedural cartoon horror, no realistic face)
   * ================================================================== */
  var ZT = {
    walker: { skin: '#94a97f', skinDk: '#66784f', shirt: '#6b5c4b', shirtDk: '#4a3f33', pants: '#3a3e44', pantsDk: '#26292d', blood: '#6d1a17', h: 1.0, wide: 1.0, speed: 0.95, hp: 30, score: 100,
      spr: 'z_walker.png', fw: 128, fh: 256, aspect: 0.5, span: 1.87 },
    runner: { skin: '#b39c72', skinDk: '#8a7550', shirt: '#8e3a2b', shirtDk: '#5f241a', pants: '#2f3236', pantsDk: '#1e2023', blood: '#5e1412', h: 1.06, wide: 0.86, speed: 2.2, hp: 20, score: 150,
      spr: 'z_runner.png', fw: 128, fh: 256, aspect: 0.5, span: 1.778 },
    brute: { skin: '#839087', skinDk: '#58665d', shirt: '#4d4238', shirtDk: '#312a23', pants: '#26292c', pantsDk: '#171a1c', blood: '#5b1613', h: 1.3, wide: 1.34, speed: 0.62, hp: 95, score: 300,
      spr: 'z_brute.png', fw: 182, fh: 256, aspect: 0.7109, span: 2.14 },
    boss: { skin: '#5d6a60', skinDk: '#3d4841', shirt: '#3b2828', shirtDk: '#241616', pants: '#15171a', pantsDk: '#0b0c0e', blood: '#7a0f0c', h: 1.55, wide: 1.44, speed: 0.55, hp: 320, score: 1200, eyes: '#ff3a25',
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
   *  audio (procedural WebAudio)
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
      if (kind === 'svd') {
        this.noise(0.30, 0.62, 'lowpass', 3000, 0.75, 0);
        this.tone(0.24, 0.42, 125, 34, 'triangle', 0);
        this.noise(0.09, 0.28, 'highpass', 4200, 0.8, 0);
      } else if (kind === 'pistol') {
        this.noise(0.10, 0.36, 'bandpass', 3000, 0.8, 0);
        this.tone(0.09, 0.24, 240, 72, 'square', 0);
        this.noise(0.04, 0.14, 'highpass', 5000, 0.8, 0);
      } else if (kind === 'rpg') {
        this.noise(0.55, 0.5, 'bandpass', 900, 0.6, 0);
        this.tone(0.45, 0.3, 320, 90, 'sawtooth', 0);
        this.noise(0.2, 0.2, 'highpass', 1800, 0.7, 0);
        var self = this;
        setTimeout(function () { self.explode(); }, 260);
      } else {
        this.noise(0.17, 0.47, 'lowpass', 2400, 0.9, 0);
        this.tone(0.14, 0.27, 150, 44, 'triangle', 0);
        this.noise(0.05, 0.16, 'highpass', 3400, 0.8, 0);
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
        var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 430; bp.Q.value = 1.7;
        o.connect(bp); bp.connect(g); this.out(g, pan);
        o.start(t); o.stop(t + dur + 0.03);
      }
    },
    breath: function (pan, vol) { this.noise(0.5, vol, 'bandpass', 760, 0.9, pan); },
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
    death: function () {
      this.growl(0, 0.4, 'brute');
      this.tone(0.9, 0.18, 180, 40, 'sawtooth', 0);
    },
    ambient: function () {
      if (!this.ready) return;
      var c = this.ctx, t = c.currentTime;
      var o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 46;
      var g = c.createGain(); g.gain.value = 0.05;
      o.connect(g); g.connect(this.master); o.start(t);
      var s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 250;
      var g2 = c.createGain(); g2.gain.value = 0.05;
      s.connect(lp); lp.connect(g2); g2.connect(this.master); s.start(t);
    }
  };

  /* ================================================================== *
   *  world / camera
   * ================================================================== */
  var cvs = $('fx'), ctx2d = null, PR = 1, VW = 0, VH = 0;
  var CO = 8;                                  // canvas overscan
  var cam = { x: 0, y: 1.55, z: 0, yaw: 0, pitch: -0.04, fov: 74 };
  var atlases = {};
  var zombies = [], rings = [], parts = [], tracers = [];

  var WEAPONS = [
    { id: 'akm', name: 'AKM', auto: true, mag: 30, dmg: 18, headMul: 2.2, rate: 105, reload: 1700,
      spread: 0.013, recoil: 0.030, kick: 1.0, zoom: 0,
      prop: { length: 0.95, lengthAxis: 'z', upAxis: 'y', muzzleSign: -1, upSign: 1, grip: 0.33, anchorY: 'center' },
      view: { pos: [0.155, -0.145, -0.44], rot: [0.015, -0.05, -0.02], scale: 0.74 } },
    { id: 'svd', name: 'SVD', auto: false, mag: 10, dmg: 72, headMul: 2.6, rate: 420, reload: 2300,
      spread: 0.0035, recoil: 0.075, kick: 1.7, zoom: 2.2,
      prop: { length: 1.225, lengthAxis: 'x', upAxis: 'y', muzzleSign: 1, upSign: 1, grip: 0.19, anchorY: 'center' },
      view: { pos: [0.165, -0.150, -0.50], rot: [0.015, -0.04, -0.02], scale: 0.68 } },
    { id: 'pistol', name: 'PM', auto: false, mag: 12, dmg: 26, headMul: 2.2, rate: 210, reload: 1350,
      spread: 0.010, recoil: 0.055, kick: 1.4, zoom: 0,
      prop: { length: 0.162, lengthAxis: 'z', upAxis: 'y', muzzleSign: 1, upSign: 1, grip: 0.27, anchorY: 0.37 },
      view: { pos: [0.115, -0.115, -0.36], rot: [0.01, -0.03, -0.02], scale: 1.25 } },
    { id: 'rpg', name: 'RPG-7', auto: false, mag: 1, dmg: 260, headMul: 1, rate: 900, reload: 2800,
      spread: 0.004, recoil: 0.11, kick: 2.4, zoom: 0, blast: 7.5,
      prop: { length: 1.32, lengthAxis: 'z', upAxis: 'y', muzzleSign: 1, upSign: 1, grip: 0.30, anchorY: 'center' },
      view: { pos: [0.19, -0.185, -0.55], rot: [0.03, -0.06, -0.04], scale: 0.62 } }
  ];
  function curW() { return WEAPONS[S.wi]; }

  var S = {
    playing: false, dead: false, started: false, paused: false,
    hp: 100, maxHp: 100, ammo: 30, mag: 30, reloading: 0, reloadTimer: null,
    wi: 0, wAmmo: [30, 10, 12, 1], firing: false, fireCd: 0, zoomOn: false,
    recoilPitch: 0, wRecoil: 0, switchT: 0,
    score: 0, kills: 0, wave: 0, toSpawn: 0, spawnTimer: 0, breakTimer: 0, mode: 'idle',
    dragYaw: 0, dragPitch: 0, gyroYaw: 0, gyroPitch: 0, gyroOn: false,
    shake: 0, flash: 0, hitMark: 0, t: 0, last: 0, fpsAcc: 0, fpsN: 0, fps: 0,
    shots: 0, hits: 0, best: 0, headshots: 0
  };

  function focal() { return (VH * 0.5) / Math.tan(cam.fov * Math.PI / 360); }

  // project world point -> screen; returns null when behind camera
  function project(px, py, pz) {
    var dx = px - cam.x, dz = pz - cam.z;
    var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    var xr = dx * cy - dz * sy;
    var dep = -(dx * sy + dz * cy);
    var yy = py - cam.y;
    var cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    var y2 = yy * cp - dep * sp;
    var d2 = dep * cp + yy * sp;
    if (d2 < 0.22) return null;
    var f = focal();
    return { x: VW * 0.5 + (xr / d2) * f, y: VH * 0.5 - (y2 / d2) * f, d: d2, k: f / d2 };
  }

  function aimYawAt(x, z) { return Math.atan2(-(x - cam.x), -(z - cam.z)); }

  /* ================================================================== *
   *  zombies
   * ================================================================== */
  function spawnZombie(type, dist, angle) {
    var T = ZT[type];
    var z = {
      type: type, T: T, dist: dist, angle: angle, wob: Math.random() * 6.28,
      x: 0, z: 0, hp: T.hp, maxHp: T.hp, dead: false, deadT: 0, animT: Math.random(),
      speed: T.speed * (0.9 + Math.random() * 0.22), attackCd: 0.4,
      worldH: (T.span || (1.72 * T.h)), wide: T.wide, growlT: 0.6 + Math.random() * 2.4
    };
    zombies.push(z);
    return z;
  }

  function updatePos(z, dt) {
    z.wob += dt * 1.5;
    var a = z.angle + Math.sin(z.wob) * 0.12;
    z.x = Math.sin(a) * z.dist;
    z.z = -Math.cos(a) * z.dist;
  }

  /* ================================================================== *
   *  waves
   * ================================================================== */
  function startWave(n) {
    S.wave = n; S.mode = 'wave';
    S.toSpawn = 4 + Math.round(n * 2.1);
    S.spawnTimer = 0.5; S.breakTimer = 0;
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
  function aliveCount() { var n = 0; for (var i = 0; i < zombies.length; i++) if (!zombies[i].dead) n++; return n; }

  function doSpawn() {
    var maxAlive = Math.min(4 + S.wave, 12);
    if (aliveCount() >= maxAlive) return;
    var type = pickType();
    var angle = cam.yaw + (Math.random() - 0.5) * 1.9;
    var dist = 8 + Math.random() * 5;
    rings.push({ a: angle, d: dist, t: 0 });
    var ty = type, an = angle, dd = dist;
    setTimeout(function () {
      if (!S.playing || S.dead) return;
      spawnZombie(ty, dd, an);
      Snd.growl(Math.sin(an) * 0.6, 0.14, ty);
    }, 420);
    S.toSpawn--;
  }

  /* ================================================================== *
   *  shooting
   * ================================================================== */
  function fire() {
    var W = curW();
    if (!S.playing || S.dead || S.reloading > 0 || S.fireCd > 0) return;
    if (S.ammo <= 0) { reload(); return; }
    S.fireCd = W.rate / 1000;
    S.ammo--; S.wAmmo[S.wi] = S.ammo; S.shots++; S.flash = 1; S.wRecoil = 1;
    S.recoilPitch = Math.min(0.42, S.recoilPitch + W.recoil * 0.62);
    Snd.shoot(W.id); glMuzzle(); setHUD();

    var cx = VW / 2, cy = VH / 2;
    if (W.blast) {
      rpgShot(W);
    } else {
      var spr = Math.tan(W.spread) * focal();
      var ax = cx + (Math.random() * 2 - 1) * spr;
      var ay = cy + (Math.random() * 2 - 1) * spr;
      var best = null, bestD = 1e9;
      for (var i = 0; i < zombies.length; i++) {
        var z = zombies[i];
        if (z.dead) continue;
        var torso = project(z.x, z.worldH * 0.62, z.z);
        if (!torso) continue;
        var wpx = z.worldH * 0.55 * torso.k * z.wide;
        var d = Math.hypot(torso.x - ax, torso.y - ay);
        if (d < Math.max(14, wpx * 0.62) && torso.d * 2 + d < bestD) {
          bestD = torso.d * 2 + d; best = { z: z, p: torso, wpx: wpx };
        }
      }
      if (best) {
        S.hits++;
        var headY = best.p.y - best.wpx * 0.22;
        var head = (ay < headY);
        var dmg = Math.round(W.dmg * (head ? W.headMul : 1));
        if (head) S.headshots++;
        hitZombie(best.z, dmg, best.p.x, best.p.y, head, false);
        S.hitMark = 0.16;
        tracer(VW * 0.68, VH * 0.84, best.p.x, best.p.y);
      } else {
        tracer(VW * 0.68, VH * 0.84, ax, ay);
        burst(ax, ay, 4, '#9aa08f', 0.5);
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
    var killedAtLeast = false;
    for (var j = zombies.length - 1; j >= 0; j--) {
      var zz = zombies[j]; if (zz.dead) continue;
      var dd = Math.hypot(zz.x - bx, zz.z - bz);
      if (dd <= R) {
        var dmg = Math.max(70, Math.round(W.dmg * (1 - dd / (R + 2.5))));
        hitZombie(zz, dmg, VW / 2, VH / 2, false, true);
        killedAtLeast = true;
      }
    }
    var p = project(bx, 0.9, bz) || { x: VW / 2, y: VH * 0.52 };
    burst(p.x, p.y, 26, '#ffb347', 2.2);
    burst(p.x, p.y, 18, '#ff5a22', 1.7);
    burst(p.x, p.y, 16, '#4a4a48', 1.1);
    S.shake = 0.17; S.flash = 1.6;
    if (!killedAtLeast) S.hitMark = 0.16;
  }

  function hitZombie(z, dmg, sx, sy, head, quiet) {
    z.hp -= dmg;
    if (!quiet) Snd.impact(0);
    burst(sx, sy, head ? 10 : 5, '#7a1512', 0.95);
    if (z.hp <= 0) killZombie(z);
  }
  function killZombie(z) {
    if (z.dead) return;
    z.dead = true; z.deadT = 0;
    S.kills++; S.score += z.T.score;
    Snd.death(); setHUD();
    var p = project(z.x, z.worldH * 0.5, z.z);
    if (p) burst(p.x, p.y, 14, '#6d1a17', 1.1);
  }
  function reload() {
    var W = curW();
    if (S.reloading > 0 || S.ammo === W.mag || S.dead) return;
    S.reloading = W.reload / 1000; Snd.reload(W.id); setHUD();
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
   *  particles
   * ================================================================== */
  function burst(x, y, n, color, power) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = (40 + Math.random() * 190) * (power || 1);
      parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50 * (power || 1), t: 0, life: 0.4 + Math.random() * 0.55, sz: 1.6 + Math.random() * 3.2, c: color });
      if (parts.length > 220) parts.shift();
    }
  }
  function tracer(x1, y1, x2, y2) { tracers.push({ x1: x1, y1: y1, x2: x2, y2: y2, t: 0 }); }

  /* ================================================================== *
   *  3D weapon view (three.js transparent over the camera)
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
    if (!THREE.GLTFLoader) { logit('gltf: missing'); return; }
    try {
      var canvas = $('gl');
      var renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(PR);
      renderer.setClearColor(0x000000, 0);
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
      loadGLWeapons();
    } catch (e) { fail('gl', e); GL.ok = false; }
  }

  function loadGLWeapons() {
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

  function renderWeapon(dt) {
    if (!GL.ok) return;
    var W = curW();
    if (GL.W !== W) glShowWeapon();
    if (!W._obj) { GL.renderer.render(GL.scene, GL.cam); return; }
    S.wRecoil = Math.max(0, S.wRecoil - dt * 8.5);
    var t = S.t;
    var bobX = Math.sin(t * 1.6) * 0.0022, bobY = Math.abs(Math.sin(t * 2.1)) * 0.0026;
    var dip = 0;
    if (S.reloading > 0) {
      var rd = Math.max(0.2, W.reload / 1000);
      var ph = 1 - S.reloading / rd;
      dip = Math.max(dip, Math.sin(Math.max(0, Math.min(1, ph)) * Math.PI));
    }
    if (S.switchT > 0) {
      S.switchT = Math.max(0, S.switchT - dt);
      dip = Math.max(dip, Math.sin((S.switchT / 0.34) * Math.PI));
    }
    var v = W.view;
    var kick = S.wRecoil * W.kick;
    var px = v.pos[0] + bobX;
    var py = v.pos[1] + bobY - dip * 0.14;
    var pz = v.pos[2] + kick * 0.05;
    var rx = v.rot[0] - kick * 0.055 + dip * 0.55;
    var ry = Math.PI + v.rot[1];
    var rz = v.rot[2] + dip * 0.28 + Math.sin(t * 1.1) * 0.004;
    if (S.zoomOn) { px -= 0.035; py += 0.025; pz += 0.08; }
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
    GL.cam.aspect = VW / Math.max(1, VH);
    GL.cam.updateProjectionMatrix();
    GL.renderer.render(GL.scene, GL.cam);
  }

  /* ================================================================== *
   *  render
   * ================================================================== */
  var list = [];
  function render(dt) {
    ctx2d.setTransform(PR, 0, 0, PR, 0, 0);
    ctx2d.clearRect(0, 0, VW, VH);

    // ---- ground spawn rings ----
    for (var ri = 0; ri < rings.length; ri++) {
      var rg = rings[ri];
      var p0 = project(Math.sin(rg.a) * rg.d, 0, -Math.cos(rg.a) * rg.d);
      if (!p0) continue;
      var rxp = project(Math.sin(rg.a) * rg.d + 0.3, 0, -Math.cos(rg.a) * rg.d);
      var rzp = project(Math.sin(rg.a) * rg.d, 0, -Math.cos(rg.a) * rg.d + 0.3);
      var ex = rxp ? Math.abs(rxp.x - p0.x) / 0.3 * (0.32 + rg.t * 0.5) : 12;
      var ey = rzp ? Math.abs(rzp.y - p0.y) / 0.3 * (0.32 + rg.t * 0.5) : 6;
      ctx2d.strokeStyle = 'rgba(206,64,44,' + Math.max(0, 0.55 * (1 - rg.t)) + ')';
      ctx2d.lineWidth = 2;
      ctx2d.beginPath(); ctx2d.ellipse(p0.x, p0.y, Math.max(3, ex), Math.max(2, ey), 0, 0, 7); ctx2d.stroke();
      ctx2d.fillStyle = 'rgba(150,20,10,' + Math.max(0, 0.18 * (1 - rg.t)) + ')';
      ctx2d.beginPath(); ctx2d.ellipse(p0.x, p0.y, Math.max(2, ex * 0.8), Math.max(1, ey * 0.8), 0, 0, 7); ctx2d.fill();
    }

    // ---- zombies sorted far -> near ----
    list.length = 0;
    for (var i = 0; i < zombies.length; i++) {
      var z = zombies[i];
      var p = project(z.x, 0, z.z);
      if (!p) continue;
      var hpx = z.worldH * p.k;
      if (p.x + hpx < -CO || p.x - hpx > VW + CO || p.y - hpx * 1.3 > VH + CO) continue;
      list.push({ z: z, p: p, hpx: hpx });
    }
    list.sort(function (a, b) { return b.p.d - a.p.d; });

    var canFilter = typeof ctx2d.filter === 'string';
    for (var li = 0; li < list.length; li++) {
      var it = list[li], zz = it.z, pp = it.p;
      var atlas = atlases[zz.type] || (atlases[zz.type] = makeFallbackAtlas(zz.type));
      var frame;
      if (zz.dead) {
        frame = Math.min(atlas.walk + atlas.death - 1, atlas.walk + Math.floor(zz.deadT * 9));
      } else frame = Math.floor(zz.animT * 8) % atlas.walk;
      var hp = it.hpx, wp = hp * atlas.aspect;
      if (canFilter) {
        var bri = Math.max(0.42, 1 - pp.d * 0.045);
        ctx2d.filter = bri > 0.995 ? 'none' : 'brightness(' + bri.toFixed(2) + ')';
      }
      ctx2d.drawImage(atlas.img, frame * atlas.fw, 0, atlas.fw, atlas.fh, pp.x - wp / 2, pp.y - hp, wp, hp);
      if (canFilter) ctx2d.filter = 'none';
      // hit flash / boss glow
      if (!zz.dead && zz.hp < zz.maxHp && zz.hp > 0 && pp.d < 8) { }
    }

    // ---- tracers ----
    for (var ti = tracers.length - 1; ti >= 0; ti--) {
      var tr = tracers[ti]; tr.t += dt;
      if (tr.t > 0.09) { tracers.splice(ti, 1); continue; }
      var a1 = 1 - tr.t / 0.09;
      ctx2d.strokeStyle = 'rgba(255,228,170,' + (0.6 * a1) + ')';
      ctx2d.lineWidth = 2;
      ctx2d.beginPath(); ctx2d.moveTo(tr.x1, tr.y1); ctx2d.lineTo(tr.x2, tr.y2); ctx2d.stroke();
    }

    // ---- particles ----
    for (var pi = parts.length - 1; pi >= 0; pi--) {
      var q = parts[pi]; q.t += dt;
      if (q.t > q.life) { parts.splice(pi, 1); continue; }
      q.vy += 420 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.98;
      var al = 1 - q.t / q.life;
      ctx2d.globalAlpha = al * 0.9;
      ctx2d.fillStyle = q.c;
      ctx2d.beginPath(); ctx2d.arc(q.x, q.y, q.sz * (0.55 + al * 0.7), 0, 7); ctx2d.fill();
    }
    ctx2d.globalAlpha = 1;

    // ---- hit marker ----
    if (S.hitMark > 0) {
      var cx = VW / 2, cy = VH / 2, k = 12;
      ctx2d.strokeStyle = 'rgba(255,255,255,' + Math.min(1, S.hitMark * 6) + ')';
      ctx2d.lineWidth = 2.2;
      ctx2d.beginPath();
      ctx2d.moveTo(cx - k, cy - k); ctx2d.lineTo(cx - 3, cy - 3);
      ctx2d.moveTo(cx + k, cy - k); ctx2d.lineTo(cx + 3, cy - 3);
      ctx2d.moveTo(cx - k, cy + k); ctx2d.lineTo(cx - 3, cy + 3);
      ctx2d.moveTo(cx + k, cy + k); ctx2d.lineTo(cx + 3, cy + 3);
      ctx2d.stroke();
    }

    // ---- muzzle flash ----
    if (S.flash > 0) {
      ctx2d.fillStyle = 'rgba(255,238,190,' + (0.12 * S.flash) + ')';
      ctx2d.fillRect(0, 0, VW, VH);
    }
  }

  /* ================================================================== *
   *  HUD
   * ================================================================== */
  function setHUD() {
    $('score').textContent = S.score;
    $('wave').textContent = S.wave;
    var pct = Math.max(0, S.hp) / S.maxHp * 100;
    var fill = $('healthFill');
    fill.style.width = pct + '%';
    fill.style.background = pct > 55 ? 'linear-gradient(90deg,#3fbf4a,#8ee06a)'
      : pct > 25 ? 'linear-gradient(90deg,#c9a227,#e8c341)' : 'linear-gradient(90deg,#a81c14,#e2483a)';
    $('healthTxt').textContent = 'الصحة ' + Math.max(0, Math.round(S.hp));
    var W = curW();
    $('ammo').innerHTML = S.reloading > 0 ? '…' : (S.ammo + '<span>/' + W.mag + '</span>');
    $('reloadBtn').textContent = S.reloading > 0 ? 'عم يلقّم' : 'تلقيم';
    if ($('wpnName')) $('wpnName').textContent = W.name;
    var zb = $('zoomBtn');
    if (zb) {
      zb.style.display = W.zoom ? 'block' : 'none';
      zb.classList.toggle('on', !!S.zoomOn);
      zb.textContent = S.zoomOn ? 'تكبير: شغّال' : 'تكبير';
    }
  }
  function banner(txt, ms) {
    var el = $('waveMsg');
    el.textContent = txt; el.style.opacity = 1;
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.style.opacity = 0; }, ms || 1500);
  }

  function damagePlayer(n) {
    if (S.dead) return;
    S.hp -= n; S.shake = 0.03;
    Snd.hurt(); setHUD();
    var f = $('dmgFlash');
    f.style.opacity = 0.9;
    clearTimeout(f._t);
    f._t = setTimeout(function () { f.style.opacity = 0; }, 120);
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
      // aim smoothing (recoil kick + zoom fov)
      var tYaw = S.dragYaw + (S.gyroOn ? S.gyroYaw : 0);
      var tPitch = S.dragPitch + (S.gyroOn ? S.gyroPitch : 0);
      S.recoilPitch = Math.max(0, S.recoilPitch - dt * (0.85 + S.recoilPitch * 6));
      var basePitch = Math.max(-0.5, Math.min(0.45, tPitch));
      cam.yaw += (tYaw - cam.yaw) * Math.min(1, dt * 14);
      cam.pitch += (Math.min(0.95, basePitch + S.recoilPitch) - cam.pitch) * Math.min(1, dt * 16);
      var Wz = curW();
      var tgtFov = (S.zoomOn && Wz.zoom) ? 74 / Wz.zoom : 74;
      cam.fov += (tgtFov - cam.fov) * Math.min(1, dt * 10);
      if (S.shake > 0) {
        S.shake = Math.max(0, S.shake - dt * 0.12);
        cam.x = (Math.random() - 0.5) * S.shake;
        cam.y = 1.55 + (Math.random() - 0.5) * S.shake;
      } else { cam.x = 0; cam.y = 1.55; }

      if (S.reloading > 0) {
        S.reloading -= dt;
        if (S.reloading <= 0) { S.reloading = 0; }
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

      // zombies
      var near = null;
      for (var i = zombies.length - 1; i >= 0; i--) {
        var z = zombies[i];
        if (z.dead) {
          z.deadT += dt;
          if (z.deadT > 2.6) zombies.splice(i, 1);
          continue;
        }
        z.dist -= z.speed * dt;
        z.animT += dt * (0.55 + z.speed * 0.42);
        updatePos(z, dt);

        z.growlT -= dt;
        if (z.dist < 9 && z.growlT <= 0) {
          Snd.growl(Math.sin(z.angle) * 0.7, Math.max(0.05, 0.3 * (1 - z.dist / 10)), z.type);
          z.growlT = 2.4 + Math.random() * 3.6;
        }
        if (z.dist < 3.4 && (!near || z.dist < near.dist)) near = z;

        if (z.dist < 0.95) {
          z.attackCd -= dt;
          if (z.attackCd <= 0) {
            z.attackCd = 0.85;
            damagePlayer(z.type === 'boss' ? 24 : z.type === 'brute' ? 16 : 9);
          }
        }
      }
      if (near && Math.random() < dt * 1.5) Snd.breath(Math.sin(near.angle) * 0.6, 0.045);
    }

    // decay
    for (var r = rings.length - 1; r >= 0; r--) {
      rings[r].t += dt / 0.95;
      if (rings[r].t >= 1) rings.splice(r, 1);
    }
    S.flash = Math.max(0, S.flash - dt * 7);
    S.hitMark = Math.max(0, S.hitMark - dt);

    render(dt);
    renderWeapon(dt);
    if (TEST) updateDiag();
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
   *  controls
   * ================================================================== */
  var drag = null;
  function bindControls() {
    var wrap = $('wrap');

    wrap.addEventListener('pointerdown', function (e) {
      if (!S.playing || S.dead) return;
      if (e.target.closest && e.target.closest('button, #gyroBtn')) return;
      drag = { x: e.clientX, y: e.clientY, yaw: S.dragYaw, pitch: S.dragPitch };
    });
    wrap.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var sens = 0.0034 * (S.zoomOn ? 0.5 : 1);
      S.dragYaw = drag.yaw - (e.clientX - drag.x) * sens;
      S.dragPitch = Math.max(-0.45, Math.min(0.42, drag.pitch - (e.clientY - drag.y) * sens));
    });
    var endDrag = function () { drag = null; };
    wrap.addEventListener('pointerup', endDrag);
    wrap.addEventListener('pointercancel', endDrag);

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
    });
    window.addEventListener('keyup', function (e) { if (e.key === ' ') S.firing = false; });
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
    S.wi = 0; S.wAmmo = WEAPONS.map(function (w) { return w.mag; });
    S.ammo = WEAPONS[0].mag; S.mag = WEAPONS[0].mag; S.reloading = 0;
    S.firing = false; S.fireCd = 0; S.zoomOn = false; S.recoilPitch = 0; S.wRecoil = 0; S.switchT = 0;
    if (GL.ok) glShowWeapon();
    S.score = 0; S.kills = 0; S.shots = 0; S.hits = 0; S.headshots = 0;
    S.dragYaw = 0; S.dragPitch = -0.04;
    cam.yaw = 0; cam.pitch = -0.04; cam.fov = 74;
    zombies.length = 0; parts.length = 0; tracers.length = 0; rings.length = 0;
    $('startScreen').classList.add('hidden');
    $('deadScreen').classList.add('hidden');
    $('loading').style.display = 'none';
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
    el.textContent = 'SELFTEST fps=' + S.fps +
      ' zomb=' + zombies.length + ' wave=' + S.wave +
      ' shots=' + S.shots + ' hits=' + S.hits + ' kills=' + S.kills +
      ' hp=' + Math.round(S.hp) +
      ' cam=' + ($('fallback').style.display === 'block' ? 'fallback' : 'live') +
      ' wpn=' + W.name + ' ammo=' + S.ammo + '/' + W.mag +
      ' guns=' + GL.loaded + '/' + WEAPONS.length +
      ' gunVis=' + ((GL.ok && W._obj && W._obj.visible) ? 1 : 0) +
      ' zoom=' + (S.zoomOn ? 1 : 0) +
      ' ori=' + screenAngle() + ' view=' + VW + 'x' + VH +
      ' atl=' + realAtlases() + '/' + TYPES.length +
      (diagLines.length ? '\n' + diagLines.slice(-5).join('\n') : '');
  }
  function runSelfTest() {
    useFallback('selftest');
    var waited = 0;
    var boot = setInterval(function () {
      waited += 200;
      if ((GL.loaded >= WEAPONS.length && realAtlases() >= TYPES.length) || waited > 8000) {
        clearInterval(boot);
        logit('selftest start: guns=' + GL.loaded + '/' + WEAPONS.length + ' atl=' + realAtlases() + '/' + TYPES.length);
        beginPlay();
        S.maxHp = 100000; S.hp = 100000;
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
            S.dragPitch = 0.02;
            cam.yaw = S.dragYaw; cam.pitch = S.dragPitch;
          } else {
            S.dragYaw = cam.yaw + 0.35;
          }
          fire();
          rounds++;
          if (rounds - lastSwitch >= 10) { lastSwitch = rounds; nextWeapon(); }
          if (rounds > 160) { clearInterval(iv); logit('selftest finished'); }
        }, 340);
      }
    }, 200);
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
