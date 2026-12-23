/* zombie AR — standalone 2.5D canvas AR shooter (no dependencies) */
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
    walker: { skin: '#a9be8e', skinDk: '#7b8f5f', shirt: '#7a6a54', shirtDk: '#564a3b', pants: '#454a52', pantsDk: '#2f3338', blood: '#7d1f1b', h: 1.0, wide: 1.0, speed: 1.0, hp: 30, score: 100 },
    runner: { skin: '#c6ad7f', skinDk: '#9a8358', shirt: '#a34733', shirtDk: '#6f2b1e', pants: '#383c41', pantsDk: '#25282c', blood: '#6b1714', h: 1.04, wide: 0.86, speed: 2.25, hp: 20, score: 150 },
    brute: { skin: '#95a29b', skinDk: '#6b7a72', shirt: '#5b4e42', shirtDk: '#3c322a', pants: '#2e3236', pantsDk: '#1d2023', blood: '#691a16', h: 1.3, wide: 1.34, speed: 0.65, hp: 95, score: 300 },
    boss: { skin: '#6f7d72', skinDk: '#4a564d', shirt: '#4a3030', shirtDk: '#2c1c1c', pants: '#1b1e21', pantsDk: '#101214', blood: '#8c1210', h: 1.55, wide: 1.42, speed: 0.58, hp: 320, score: 1200, eyes: '#ff4a34' }
  };
  var TYPES = ['walker', 'runner', 'brute', 'boss'];
  var WALK_F = 10, DEATH_F = 6, FRAME_W = 148, FRAME_H = 224, FRAMES = WALK_F + DEATH_F;
  var ASPECT = FRAME_W / FRAME_H;

  function paintZombie(g, T, frame) {
    var cx = FRAME_W / 2, groundY = FRAME_H - 6;
    var dying = frame >= WALK_F;
    var dt = dying ? (frame - WALK_F) / (DEATH_F - 1) : 0;
    var phase = dying ? Math.PI * 0.35 : (frame / WALK_F) * Math.PI * 2;

    var bs = 1.25;                 // body units are the same pixels for every type
    var wide = T.wide;
    var legLen = 74 * bs, torsoH = 58 * bs, headR = 20 * bs;

    g.save();
    if (dying) {
      g.translate(cx, groundY);
      g.rotate(-dt * 0.95);
      g.translate(-cx, -groundY);
      g.globalAlpha = 1 - dt * 0.42;
    }

    var sway = Math.sin(phase) * 2.2 * bs + (dying ? dt * 14 * bs : 0);
    var bob = Math.abs(Math.sin(phase)) * 2.4 * bs;
    var hipY = groundY - legLen;
    var shoulderY = hipY - torsoH + bob * 0.5;

    // blood pool when falling
    if (dying) {
      g.globalAlpha = (1 - dt * 0.42) * 0.7;
      g.fillStyle = T.blood;
      g.beginPath(); g.ellipse(cx + 18 * bs, groundY - 2, 26 * bs * dt, 7 * bs, 0, 0, 7); g.fill();
      g.globalAlpha = 1 - dt * 0.42;
    } else {
      g.fillStyle = 'rgba(0,0,0,.38)';
      g.beginPath(); g.ellipse(cx, groundY + 1, 22 * bs * wide, 5.5 * bs, 0, 0, 7); g.fill();
    }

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
      g.strokeStyle = '#10160f'; g.lineWidth = (10 * bs * wide) + 5;
      g.beginPath(); g.moveTo(hipX, hipY); g.lineTo(kneeX, kneeY); g.lineTo(footX, footY); g.stroke();
      g.strokeStyle = li ? T.pants : T.pantsDk; g.lineWidth = 10 * bs * wide;
      g.beginPath(); g.moveTo(hipX, hipY); g.lineTo(kneeX, kneeY); g.lineTo(footX, footY); g.stroke();
      g.fillStyle = '#202226';
      g.beginPath(); g.ellipse(footX + 2 * bs, footY - 1, 8.5 * bs, 4.5 * bs, 0, 0, 7); g.fill();
    }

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
    grd.addColorStop(0, 'rgba(255,255,255,.12)');
    grd.addColorStop(1, 'rgba(0,0,0,.28)');
    g.fillStyle = grd; g.fill();
    g.strokeStyle = '#10160f'; g.lineWidth = 4; g.stroke();

    g.fillStyle = T.skin;
    g.beginPath();
    g.moveTo(cx + tw * 0.1, shoulderY + 6 * bs);
    g.lineTo(cx + tw * 0.48, shoulderY + 12 * bs);
    g.lineTo(cx + tw * 0.14, shoulderY + 21 * bs);
    g.closePath(); g.fill();

    g.fillStyle = T.blood;
    g.beginPath(); g.ellipse(cx - tw * 0.26, shoulderY + 19 * bs, 6.5 * bs, 8.5 * bs, 0.4, 0, 7); g.fill();
    g.beginPath(); g.ellipse(cx + tw * 0.34, shoulderY + 32 * bs, 3.4 * bs, 4.6 * bs, -0.3, 0, 7); g.fill();

    var armSw = Math.sin(phase + Math.PI) * 0.3;
    for (var ai = 0; ai < 2; ai++) {
      var side = ai ? -1 : 1;
      var shX = cx + side * tw * 0.8;
      var elbowX = shX + side * 12 * bs * wide + Math.sin(armSw * side) * 4 * bs;
      var elbowY = shoulderY + 23 * bs;
      var handX = elbowX + side * 4 * bs;
      var handY = elbowY + 19 * bs - Math.abs(armSw) * 5 * bs;
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = '#10160f'; g.lineWidth = (8 * bs * wide) + 5;
      g.beginPath(); g.moveTo(shX, shoulderY + 4 * bs); g.lineTo(elbowX, elbowY); g.lineTo(handX, handY); g.stroke();
      g.strokeStyle = ai ? T.skinDk : T.skin; g.lineWidth = 8 * bs * wide;
      g.beginPath(); g.moveTo(shX, shoulderY + 4 * bs); g.lineTo(elbowX, elbowY); g.lineTo(handX, handY); g.stroke();
      g.fillStyle = T.skinDk;
      g.beginPath(); g.arc(handX, handY, 5.5 * bs * wide, 0, 7); g.fill();
      g.strokeStyle = '#10160f'; g.lineWidth = 2.5; g.stroke();
    }

    g.fillStyle = T.skinDk;
    g.fillRect(cx - 5.5 * bs * wide, shoulderY - 6 * bs, 11 * bs * wide, 10 * bs);

    var hx = cx + sway * 0.3, hy = shoulderY - headR * 0.86 - bob * 0.3;
    g.save();
    g.translate(hx, hy);
    g.rotate(Math.sin(phase) * 0.08 + (dying ? -dt * 0.45 : 0));
    var hr = headR;
    var hg = g.createRadialGradient(-hr * 0.35, -hr * 0.45, hr * 0.15, 0, 0, hr * 1.25);
    hg.addColorStop(0, T.skin); hg.addColorStop(1, T.skinDk);
    g.fillStyle = hg;
    g.beginPath(); g.ellipse(0, 0, hr * 0.92, hr, 0, 0, 7); g.fill();
    g.strokeStyle = '#10160f'; g.lineWidth = 3.5; g.stroke();

    g.fillStyle = T.skinDk;
    g.beginPath(); g.ellipse(0, hr * 0.52, hr * 0.6, hr * 0.4, 0, 0, 7); g.fill();
    g.strokeStyle = '#10160f'; g.lineWidth = 2.5; g.stroke();

    g.fillStyle = 'rgba(8,10,8,.95)';
    g.beginPath(); g.ellipse(-hr * 0.35, -hr * 0.16, hr * 0.27, hr * 0.21, -0.16, 0, 7); g.fill();
    g.beginPath(); g.ellipse(hr * 0.33, -hr * 0.18, hr * 0.25, hr * 0.2, 0.16, 0, 7); g.fill();
    if (!dying) {
      g.fillStyle = T.eyes || 'rgba(255,90,60,.55)';
      var er = T.eyes ? hr * 0.1 : hr * 0.07;
      g.beginPath(); g.arc(-hr * 0.35, -hr * 0.16, er, 0, 7); g.fill();
      g.beginPath(); g.arc(hr * 0.33, -hr * 0.18, er * 0.92, 0, 7); g.fill();
    }
    var mw = hr * 0.45, mh = hr * 0.28 + Math.abs(Math.sin(phase * 1.7)) * hr * 0.1;
    g.fillStyle = '#1b0d0d';
    g.beginPath(); g.ellipse(0, hr * 0.5, mw, mh, 0, 0, 7); g.fill();
    g.fillStyle = '#eae2c8';
    for (var t = -2; t <= 2; t++) g.fillRect(t * mw * 0.36 - 1.6, hr * 0.5 - mh * 0.72, 3.2, mh * 0.4);
    g.fillStyle = T.blood;
    g.fillRect(-1.5, hr * 0.5 + mh * 0.35, 3, hr * 0.32);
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
    shoot: function () {
      this.noise(0.17, 0.45, 'lowpass', 2400, 0.9, 0);
      this.tone(0.14, 0.26, 150, 44, 'triangle', 0);
      this.noise(0.05, 0.16, 'highpass', 3400, 0.8, 0);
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
    reload: function () {
      this.noise(0.05, 0.14, 'highpass', 2600, 1.4, 0);
      var self = this;
      setTimeout(function () { self.noise(0.06, 0.16, 'highpass', 1800, 1.2, 0); }, 230);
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
  var CO = 8;
  var cam = { x: 0, y: 1.55, z: 0, yaw: 0, pitch: -0.04, fov: 74 };
  var atlases = {};
  var zombies = [], rings = [], parts = [], tracers = [];
  var crossNodes = null;

  var S = {
    playing: false, dead: false, started: false, paused: false,
    hp: 100, maxHp: 100, ammo: 12, mag: 12, reloading: 0, reloadTimer: null,
    score: 0, kills: 0, wave: 0, toSpawn: 0, spawnTimer: 0, breakTimer: 0, mode: 'idle',
    dragYaw: 0, dragPitch: 0, gyroYaw: 0, gyroPitch: 0, gyroOn: false,
    shake: 0, flash: 0, hitMark: 0, t: 0, last: 0, fpsAcc: 0, fpsN: 0, fps: 0,
    shots: 0, hits: 0, best: 0, headshots: 0, hot: false
  };

  function focal() { return (VH * 0.5) / Math.tan(cam.fov * Math.PI / 360); }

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

  function spawnZombie(type, dist, angle) {
    var T = ZT[type];
    var z = {
      type: type, T: T, dist: dist, angle: angle, wob: Math.random() * 6.28,
      x: 0, z: 0, hp: T.hp, maxHp: T.hp, dead: false, deadT: 0, animT: Math.random(),
      speed: T.speed * (0.9 + Math.random() * 0.22), attackCd: 0.4,
      worldH: 1.82 * T.h, wide: T.wide, growlT: 0.6 + Math.random() * 2.4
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
  function aliveCount() { var n = 0; for (var i = 0; i < zombies.length; i++) if (!zombies[i].dead) n++; return n; }

  function doSpawn() {
    var maxAlive = Math.min(4 + S.wave, 12);
    if (aliveCount() >= maxAlive) return;
    var type = pickType();
    var angle = cam.yaw + (Math.random() - 0.5) * 1.9;
    var dist = 7 + Math.random() * 4.5;
    rings.push({ a: angle, d: dist, t: 0 });
    var ty = type, an = angle, dd = dist;
    setTimeout(function () {
      if (!S.playing || S.dead) return;
      spawnZombie(ty, dd, an);
      Snd.growl(Math.sin(an) * 0.6, 0.14, ty);
    }, 380);
    S.toSpawn--;
  }

  function findTarget() {
    var cx = VW / 2, cy = VH / 2, best = null, bestD = 1e9;
    for (var i = 0; i < zombies.length; i++) {
      var z = zombies[i];
      if (z.dead) continue;
      var torso = project(z.x, z.worldH * 0.6, z.z);
      if (!torso) continue;
      var wpx = z.worldH * torso.k * ASPECT * z.wide;
      var d = Math.hypot(torso.x - cx, torso.y - cy);
      if (d < Math.max(20, wpx * 0.85) && torso.d * 2 + d < bestD) {
        bestD = torso.d * 2 + d; best = { z: z, p: torso, wpx: wpx };
      }
    }
    return best;
  }

  function fire() {
    if (!S.playing || S.dead || S.reloading > 0) return;
    if (S.ammo <= 0) { reload(); return; }
    S.ammo--; S.shots++; S.flash = 1;
    Snd.shoot(); setHUD();

    var cx = VW / 2, cy = VH / 2;
    var best = findTarget();
    if (best) {
      S.hits++;
      var head = (cy < best.p.y - best.wpx * 0.28);
      if (head) S.headshots++;
      hitZombie(best.z, head ? 30 : 14, best.p.x, best.p.y, head);
      S.hitMark = 0.16;
      tracer(cx + (Math.random() - 0.5) * 30, VH * 0.94, best.p.x, best.p.y);
      if (navigator.vibrate) { try { navigator.vibrate(12); } catch (e) { } }
    } else {
      tracer(cx + (Math.random() - 0.5) * 30, VH * 0.94, cx + (Math.random() - 0.5) * 26, cy + (Math.random() - 0.5) * 26);
      burst(cx + (Math.random() - 0.5) * 24, cy + (Math.random() - 0.5) * 24, 4, '#9aa08f', 0.5);
    }
    if (S.ammo === 0) setTimeout(reload, 180);
  }

  function hitZombie(z, dmg, sx, sy, head) {
    z.hp -= dmg;
    Snd.impact(0);
    burst(sx, sy, head ? 10 : 5, '#8c1a16', 0.95);
    if (z.hp <= 0) killZombie(z);
  }
  function killZombie(z) {
    if (z.dead) return;
    z.dead = true; z.deadT = 0;
    S.kills++; S.score += z.T.score;
    Snd.death(); setHUD();
    var p = project(z.x, z.worldH * 0.5, z.z);
    if (p) burst(p.x, p.y, 14, '#7d1f1b', 1.1);
  }
  function reload() {
    if (S.reloading > 0 || S.ammo === S.mag || S.dead) return;
    S.reloading = 1.15; Snd.reload(); setHUD();
    clearTimeout(S.reloadTimer);
    S.reloadTimer = setTimeout(function () {
      if (S.dead) return;
      S.ammo = S.mag; S.reloading = 0; setHUD();
    }, 1150);
  }

  function burst(x, y, n, color, power) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = (40 + Math.random() * 190) * (power || 1);
      parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50 * (power || 1), t: 0, life: 0.4 + Math.random() * 0.55, sz: 1.6 + Math.random() * 3.2, c: color });
      if (parts.length > 220) parts.shift();
    }
  }
  function tracer(x1, y1, x2, y2) { tracers.push({ x1: x1, y1: y1, x2: x2, y2: y2, t: 0 }); }

  var list = [];
  function render(dt) {
    ctx2d.setTransform(PR, 0, 0, PR, 0, 0);
    ctx2d.clearRect(0, 0, VW, VH);

    for (var ri = 0; ri < rings.length; ri++) {
      var rg = rings[ri];
      var p0 = project(Math.sin(rg.a) * rg.d, 0, -Math.cos(rg.a) * rg.d);
      if (!p0) continue;
      var rxp = project(Math.sin(rg.a) * rg.d + 0.3, 0, -Math.cos(rg.a) * rg.d);
      var rzp = project(Math.sin(rg.a) * rg.d, 0, -Math.cos(rg.a) * rg.d + 0.3);
      var ex = rxp ? Math.abs(rxp.x - p0.x) / 0.3 * (0.32 + rg.t * 0.5) : 12;
      var ey = rzp ? Math.abs(rzp.y - p0.y) / 0.3 * (0.32 + rg.t * 0.5) : 6;
      ctx2d.strokeStyle = 'rgba(214,70,50,' + Math.max(0, 0.7 * (1 - rg.t)) + ')';
      ctx2d.lineWidth = 2.5;
      ctx2d.beginPath(); ctx2d.ellipse(p0.x, p0.y, Math.max(3, ex), Math.max(2, ey), 0, 0, 7); ctx2d.stroke();
      ctx2d.fillStyle = 'rgba(170,26,14,' + Math.max(0, 0.22 * (1 - rg.t)) + ')';
      ctx2d.beginPath(); ctx2d.ellipse(p0.x, p0.y, Math.max(2, ex * 0.8), Math.max(1, ey * 0.8), 0, 0, 7); ctx2d.fill();
    }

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

    for (var li = 0; li < list.length; li++) {
      var it = list[li], zz = it.z, pp = it.p;
      var atlas = atlases[zz.type];
      var frame;
      if (zz.dead) frame = Math.min(WALK_F + DEATH_F - 1, WALK_F + Math.floor(zz.deadT * 9));
      else frame = Math.floor(zz.animT * 8) % WALK_F;
      var hp = it.hpx, wp = hp * ASPECT;
      ctx2d.drawImage(atlas, frame * FRAME_W, 0, FRAME_W, FRAME_H, pp.x - wp / 2, pp.y - hp, wp, hp);
    }

    for (var ti = tracers.length - 1; ti >= 0; ti--) {
      var tr = tracers[ti]; tr.t += dt;
      if (tr.t > 0.09) { tracers.splice(ti, 1); continue; }
      var a1 = 1 - tr.t / 0.09;
      ctx2d.strokeStyle = 'rgba(255,228,170,' + (0.65 * a1) + ')';
      ctx2d.lineWidth = 2;
      ctx2d.beginPath(); ctx2d.moveTo(tr.x1, tr.y1); ctx2d.lineTo(tr.x2, tr.y2); ctx2d.stroke();
    }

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

    if (S.hitMark > 0) {
      var cx = VW / 2, cy = VH / 2, k = 13;
      ctx2d.strokeStyle = 'rgba(255,255,255,' + Math.min(1, S.hitMark * 6) + ')';
      ctx2d.lineWidth = 2.4;
      ctx2d.beginPath();
      ctx2d.moveTo(cx - k, cy - k); ctx2d.lineTo(cx - 3, cy - 3);
      ctx2d.moveTo(cx + k, cy - k); ctx2d.lineTo(cx + 3, cy - 3);
      ctx2d.moveTo(cx - k, cy + k); ctx2d.lineTo(cx - 3, cy + 3);
      ctx2d.moveTo(cx + k, cy + k); ctx2d.lineTo(cx + 3, cy + 3);
      ctx2d.stroke();
    }

    if (S.flash > 0) {
      ctx2d.fillStyle = 'rgba(255,238,190,' + (0.12 * S.flash) + ')';
      ctx2d.fillRect(0, 0, VW, VH);
    }
  }

  function setHUD() {
    $('score').textContent = S.score;
    $('wave').textContent = S.wave;
    var pct = Math.max(0, S.hp) / S.maxHp * 100;
    var fill = $('healthFill');
    fill.style.width = pct + '%';
    fill.style.background = pct > 55 ? 'linear-gradient(90deg,#3fbf4a,#8ee06a)'
      : pct > 25 ? 'linear-gradient(90deg,#c9a227,#e8c341)' : 'linear-gradient(90deg,#a81c14,#e2483a)';
    $('healthTxt').textContent = 'الصحة ' + Math.max(0, Math.round(S.hp));
    $('ammo').innerHTML = S.reloading > 0 ? '…' : (S.ammo + '<span>/' + S.mag + '</span>');
    $('reloadBtn').textContent = S.reloading > 0 ? 'عم يلقّم' : 'تلقيم';
  }
  function banner(txt, ms) {
    var el = $('waveMsg');
    el.textContent = txt; el.style.opacity = 1;
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.style.opacity = 0; }, ms || 1500);
  }

  function markHot(hot) {
    if (hot === S.hot) return;
    S.hot = hot;
    if (!crossNodes) crossNodes = document.querySelectorAll('#crosshair .t, #crosshair .dot');
    for (var i = 0; i < crossNodes.length; i++) {
      crossNodes[i].style.background = hot ? 'rgba(255,92,66,.95)' : '';
    }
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

  function tick(ts) {
    requestAnimationFrame(tick);
    var dt = S.last ? Math.min(0.05, (ts - S.last) / 1000) : 0.016;
    S.last = ts; S.t += dt;

    S.fpsAcc += dt; S.fpsN++;
    if (S.fpsAcc > 0.5) { S.fps = Math.round(S.fpsN / S.fpsAcc); S.fpsAcc = 0; S.fpsN = 0; }

    if (S.playing && !S.dead) {
      var tYaw = S.dragYaw + (S.gyroOn ? S.gyroYaw : 0);
      var tPitch = S.dragPitch + (S.gyroOn ? S.gyroPitch : 0);
      cam.yaw += (tYaw - cam.yaw) * Math.min(1, dt * 14);
      cam.pitch += (Math.max(-0.5, Math.min(0.45, tPitch)) - cam.pitch) * Math.min(1, dt * 14);
      if (S.shake > 0) {
        S.shake = Math.max(0, S.shake - dt * 0.12);
        cam.x = (Math.random() - 0.5) * S.shake;
        cam.y = 1.55 + (Math.random() - 0.5) * S.shake;
      } else { cam.x = 0; cam.y = 1.55; }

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

      var near = null;
      for (var i = zombies.length - 1; i >= 0; i--) {
        var z = zombies[i];
        if (z.dead) {
          z.deadT += dt;
          if (z.deadT > 3.2) zombies.splice(i, 1);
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
      markHot(!!findTarget());
    }

    for (var r = rings.length - 1; r >= 0; r--) {
      rings[r].t += dt / 0.95;
      if (rings[r].t >= 1) rings.splice(r, 1);
    }
    S.flash = Math.max(0, S.flash - dt * 7);
    S.hitMark = Math.max(0, S.hitMark - dt);

    render(dt);
    if (TEST) updateDiag();
  }

  var fbDrawn = false;
  function drawFallback() {
    var fb = $('fallback');
    fb.width = Math.round(VW * PR); fb.height = Math.round(VH * PR);
    var g = fb.getContext('2d');
    g.setTransform(PR, 0, 0, PR, 0, 0);
    var W = VW, H = VH, horizon = H * 0.56;
    var wall = g.createLinearGradient(0, 0, 0, horizon);
    wall.addColorStop(0, '#141a17'); wall.addColorStop(1, '#26302b');
    g.fillStyle = wall; g.fillRect(0, 0, W, horizon);
    var floor = g.createLinearGradient(0, horizon, 0, H);
    floor.addColorStop(0, '#202723'); floor.addColorStop(1, '#0c0f0d');
    g.fillStyle = floor; g.fillRect(0, horizon, W, H - horizon);
    g.strokeStyle = 'rgba(150,175,150,.11)'; g.lineWidth = 1;
    for (var i = -6; i <= 6; i++) {
      g.beginPath(); g.moveTo(W / 2 + i * W * 0.018, horizon); g.lineTo(W / 2 + i * W * 0.26, H); g.stroke();
    }
    for (var j = 1; j <= 7; j++) {
      var y = horizon + Math.pow(j / 7, 2.3) * (H - horizon);
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
    }
    g.fillStyle = 'rgba(170,205,220,.16)';
    g.fillRect(W * 0.06, H * 0.1, W * 0.24, H * 0.3);
    g.strokeStyle = 'rgba(190,220,230,.2)'; g.lineWidth = 3;
    g.strokeRect(W * 0.06, H * 0.1, W * 0.24, H * 0.3);
    g.beginPath(); g.moveTo(W * 0.18, H * 0.1); g.lineTo(W * 0.18, H * 0.4); g.stroke();
    g.beginPath(); g.moveTo(W * 0.06, H * 0.25); g.lineTo(W * 0.3, H * 0.25); g.stroke();
    g.fillStyle = '#101512';
    g.fillRect(W * 0.66, horizon - H * 0.15, W * 0.3, H * 0.15);
    g.fillRect(W * 0.7, H * 0.43, W * 0.06, H * 0.12);
    var v = g.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.14, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.62)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    fbDrawn = true;
  }
  function useFallback(reason) {
    $('video').style.display = 'none';
    $('fallback').style.display = 'block';
    drawFallback();
    logit('camera: fallback (' + reason + ')');
  }
  function startCamera() {
    var video = $('video');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { useFallback('no api'); return; }
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
      audio: false
    }).then(function (stream) {
      video.srcObject = stream;
      return video.play().catch(function () { });
    }).then(function () {
      video.style.display = 'block';
      $('fallback').style.display = 'none';
      logit('camera: live');
    }).catch(function (e) { useFallback((e && e.name) || 'blocked'); });
  }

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
      var sens = 0.0034;
      S.dragYaw = drag.yaw - (e.clientX - drag.x) * sens;
      S.dragPitch = Math.max(-0.45, Math.min(0.42, drag.pitch - (e.clientY - drag.y) * sens));
    });
    var endDrag = function () { drag = null; };
    wrap.addEventListener('pointerup', endDrag);
    wrap.addEventListener('pointercancel', endDrag);

    var fireBtn = $('fireBtn'), firing = false, ft = null;
    var startFire = function (e) {
      if (e) e.preventDefault();
      if (!S.playing || S.dead) return;
      if (!firing) { firing = true; fire(); }
      clearInterval(ft);
      ft = setInterval(function () { if (firing) fire(); else clearInterval(ft); }, 160);
    };
    var stopFire = function () { firing = false; clearInterval(ft); };
    fireBtn.addEventListener('pointerdown', startFire);
    fireBtn.addEventListener('pointerup', stopFire);
    fireBtn.addEventListener('pointercancel', stopFire);
    fireBtn.addEventListener('pointerleave', stopFire);
    fireBtn.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    $('reloadBtn').addEventListener('click', function (e) { e.preventDefault(); reload(); });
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
      S.gyroYaw = -dA * Math.PI / 180;
      S.gyroPitch = -dB * Math.PI / 180 * 0.85;
    };
    window.addEventListener('deviceorientation', orientHandler, true);
  }

  function beginPlay() {
    Snd.init();
    S.playing = true; S.dead = false;
    S.hp = S.maxHp; S.ammo = S.mag; S.reloading = 0;
    S.score = 0; S.kills = 0; S.shots = 0; S.hits = 0; S.headshots = 0;
    S.dragYaw = 0; S.dragPitch = -0.04;
    cam.yaw = 0; cam.pitch = -0.04;
    zombies.length = 0; parts.length = 0; tracers.length = 0; rings.length = 0;
    $('startScreen').classList.add('hidden');
    $('deadScreen').classList.add('hidden');
    $('loading').style.display = 'none';
    setHUD();
    startWave(1);
  }

  function updateDiag() {
    var el = $('diag');
    el.style.display = 'block';
    el.textContent = 'SELFTEST fps=' + S.fps +
      ' zomb=' + zombies.length + ' wave=' + S.wave +
      ' shots=' + S.shots + ' hits=' + S.hits + ' kills=' + S.kills +
      ' hp=' + Math.round(S.hp) +
      ' cam=' + ($('fallback').style.display === 'block' ? 'fallback' : 'live') +
      (diagLines.length ? '\n' + diagLines.slice(-4).join('\n') : '');
  }
  function runSelfTest() {
    useFallback('selftest');
    beginPlay();
    S.maxHp = 100000; S.hp = 100000;
    var rounds = 0;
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
        fire();
      }
      rounds++;
      if (rounds > 60) { clearInterval(iv); logit('selftest finished'); }
    }, 380);
  }

  function resize() {
    VW = window.innerWidth; VH = window.innerHeight;
    PR = Math.min(window.devicePixelRatio || 1, 1.5);
    cvs.width = Math.round(VW * PR); cvs.height = Math.round(VH * PR);
    cvs.style.width = VW + 'px'; cvs.style.height = VH + 'px';
    ctx2d = cvs.getContext('2d');
    ctx2d.setTransform(PR, 0, 0, PR, 0, 0);
    if (fbDrawn) drawFallback();
  }

  function boot() {
    resize();
    for (var i = 0; i < TYPES.length; i++) atlases[TYPES[i]] = buildAtlas(TYPES[i]);
    bindControls();
    setHUD();
    drawFallback();

    $('startBtn').addEventListener('click', function () {
      Snd.init(); startCamera();
      setTimeout(beginPlay, 80);
    });
    $('againBtn').addEventListener('click', function () { beginPlay(); });
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 250); });

    $('loading').style.display = 'none';
    requestAnimationFrame(tick);

    if (TEST) setTimeout(runSelfTest, 300);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
