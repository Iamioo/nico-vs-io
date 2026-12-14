'use strict';
// Nico vs. Io - web demo (3 songs). Canvas 1280x720, WebAudio, keyboard + touch.
const W = 1280, H = 720;
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
cv.width = W; cv.height = H;
const $ = id => document.getElementById(id);

const SONGS = [
  { id: 'rage-bait', title: 'Rage bait', bpm: 148, speed: 2.5, stage: 0, reel: [29309, 3800], ri: 0, sub: 'WhatsApp' },
  { id: 'call',      title: 'Call',      bpm: 164, speed: 2.95, stage: 1, reel: [26461, 4240], ri: 1, sub: 'Discord-Call  ->  Roblox' },
  { id: 'fef',       title: 'Fef',       bpm: 184, speed: 3.36, stage: 2, reel: [23598, 3600], ri: 2, sub: 'Discord-Chat' },
];
const LANE_COL = ['#C24B99', '#00FFFF', '#12FA05', '#F9393F'];
const LANE_ROT = [-Math.PI / 2, Math.PI, 0, Math.PI / 2];
const KEYS = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3, KeyA: 0, KeyS: 1, KeyW: 2 };
const OPP_X = [140, 253, 366, 479], PLR_X = [790, 903, 1016, 1129];
const opt = { down: localStorage.getItem('nvi_down') === '1', bot: false };
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

let META = null, IMG = {}, ac = null, G = null, rafId = 0;

// ---------------------------------------------------------------- loading
const imgCache = {};
function loadImg(name) {
  if (imgCache[name]) return imgCache[name];
  return imgCache[name] = new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(i); i.src = 'assets/img/' + name; IMG[name] = i; });
}
async function loadBuf(url) { const r = await fetch(url); const b = await r.arrayBuffer(); return new Promise((res, rej) => ac.decodeAudioData(b, res, rej)); }
function assetList(s) {
  const L = ['icon_ioduo.png', 'icon_nicoduo.png'];
  const dc = n => 'dc_' + n + '.webp';
  if (s.stage === 0) { L.push('wa_bg.webp', 'wa_head.webp', 'wa_input.webp', 'reel0.jpg'); for (let i = 0; i < META.wa.length; i++) L.push('wa_m' + i + '.webp'); }
  if (s.stage === 1) { L.push(dc('av_io'), dc('av_nico'), dc('ring_on'), dc('ring_off'), dc('bar'), dc('tile_on'), dc('plate_io'), dc('plate_ni'), 'rb_bg0.jpg', 'rb_bg1.jpg', 'ch_ioduo.webp', 'ch_nicoduo.webp', 'ch_ioblox.webp', 'ch_nicoblox.webp', 'icon_ioblox.png', 'icon_nicoblox.png', 'reel1.jpg'); }
  if (s.stage === 2) { L.push(dc('av_io'), dc('av_nico'), dc('ring_on'), dc('ring_off'), dc('bar'), dc('chat_head'), dc('chat_input'), 'reel2.jpg'); for (let i = 0; i < META.chat.length; i++) L.push('c2_' + i + '.webp'); }
  return L;
}
async function prepare(s, onProg) {
  const imgs = assetList(s); const total = imgs.length + 4; let done = 0; const tick = () => onProg(++done / total);
  await Promise.all(imgs.map(n => loadImg(n).then(tick)));
  const bufs = {};
  await Promise.all(['inst', 'vp', 'vo'].map(k => loadBuf(`assets/audio/${s.id}_${k}.mp3`).then(b => { bufs[k] = b; tick(); })));
  const chart = await (await fetch(`assets/chart/${s.id}.json`)).json(); tick();
  return { bufs, chart: chart.song };
}

// ---------------------------------------------------------------- chart
function parseChart(song) {
  const player = [], opp = [];
  for (const sec of song.notes) for (const n of sec.sectionNotes) {
    let hit = sec.mustHitSection; if (n[1] > 3) hit = !hit;
    const o = { t: n[0], lane: n[1] % 4, sus: n[2] || 0, hit: false, miss: false, held: false, done: false };
    (hit ? player : opp).push(o);
  }
  player.sort((a, b) => a.t - b.t); opp.sort((a, b) => a.t - b.t);
  return { player, opp };
}

// ---------------------------------------------------------------- characters (sparrow sheets, 4 cols x 5 poses)
function mkChar(name, kscale) { return { name, k: kscale, pose: 0, t0: 0, hold: 0 }; }
function charSing(c, lane, now, hold) { c.pose = lane + 1; c.t0 = now; c.hold = now + hold; }
function drawChar(c, now, x, y, sc, clip) {
  const im = IMG['ch_' + c.name + '.webp']; if (!im || !im.width) return;
  const fw = im.width / 4, fh = im.height / 5;
  let pose = c.pose, fr;
  if (pose > 0 && now > c.hold) pose = 0;
  if (pose > 0) fr = Math.min(3, Math.floor((now - c.t0) / 1000 * 14));
  else fr = Math.floor(now / 1000 * 7) % 4 === 0 ? 0 : Math.floor(now / 1000 * 7) % 4;
  const dw = 480 * sc, dh = 536 * sc, cx = x + 240, cy = y + 268;
  ctx.save();
  if (clip) { ctx.beginPath(); ctx.rect(clip[0], clip[1], clip[2], clip[3]); ctx.clip(); }
  ctx.drawImage(im, fr * fw, pose * fh, fw, fh, cx - dw / 2, cy - dh / 2, dw, dh);
  ctx.restore();
}

// ---------------------------------------------------------------- stage helpers
const ease = t => { t = Math.max(0, Math.min(1, t)); return 1 - (1 - t) * (1 - t); };
function im(n) { return IMG[n]; }
function draw(n, x, y, w, h, a) {
  const i = IMG[n]; if (!i || !i.width) return;
  if (a !== undefined) ctx.globalAlpha = a;
  if (w) ctx.drawImage(i, x, y, w, h); else ctx.drawImage(i, x, y);
  ctx.globalAlpha = 1;
}
function drawCentered(n, x, y, sc) { const i = IMG[n]; if (!i || !i.width) return; const w = i.width * sc, h = i.height * sc; ctx.drawImage(i, x + (i.width - w) / 2, y + (i.height - h) / 2, w, h); }
// rows stacked upward; row j is newer when j is larger. T[j] appearance time.
function rowPos(j, n, pos, T, ROW, SLOT, dur) {
  let y = SLOT;
  for (let m = j + 1; m < n; m++) y -= ROW * ease((pos - T[m]) / dur);
  const dt = pos - T[j]; const rise = 1 - ease(dt / dur);
  return { y: y + (j === n - 1 || dt < dur ? 45 * rise : 0), a: Math.min(1, dt / 160) };
}

const stages = [
  // ---- 0: WhatsApp
  {
    zoomBeat(b) { return b === 88 ? 0.028 : b >= 88 ? 0.028 : (b >= 8 && b % 4 === 0 ? 0.018 : 0); },
    draw(pos, beat) {
      ctx.fillStyle = '#000'; ctx.fillRect(-200, -120, W + 400, H + 240);
      ctx.save(); ctx.beginPath(); ctx.rect(478, 0, 324, 720); ctx.clip();
      draw('wa_bg.webp', 478, 0);
      const T = META.wa.map(b => b * 60000 / G.s.bpm); let n = 0; while (n < T.length && pos >= T[n]) n++;
      for (let j = 0; j < n; j++) {
        const p = rowPos(j, n, pos, T, 252, 387, 220); if (p.y < -260) continue;
        draw('wa_m' + j + '.webp', 478, p.y, 324, 252, p.a);
      }
      draw('wa_head.webp', 478, 0); draw('wa_input.webp', 478, 639);
      ctx.restore();
    },
    onBeat(b) { if (b === 88) { G.flash = 0.5; G.shake = 0.3; } },
  },
  // ---- 1: Discord call -> tiles -> Roblox
  {
    zoomBeat(b) { return b >= 88 ? 0.032 : (b >= 8 && b % 4 === 0 ? 0.02 : 0); },
    draw(pos, beat) {
      const mode = beat >= 88 ? 2 : beat >= 8 ? 1 : 0;
      if (mode === 2) {
        const alt = (beat >= 120 && beat < 160) || (beat >= 192 && beat < 224);
        const z = 1.02 + 0.02 * Math.sin(pos / 1800);
        ctx.save(); ctx.translate(640, 360); ctx.scale(z, z); ctx.translate(-640, -360);
        draw(alt ? 'rb_bg1.jpg' : 'rb_bg0.jpg', -160, -90, 1600, 900);
        ctx.restore();
        ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(-200, -120, W + 400, H + 240);
        drawChar(G.cio, pos, 82, 115, 1 / 0.75); drawChar(G.cni, pos, 718, 115, 1 / 0.75);
        return;
      }
      ctx.fillStyle = '#000'; ctx.fillRect(-200, -120, W + 400, H + 240);
      if (mode === 0) {
        draw('dc_ring_off.webp', 375, 205); draw('dc_ring_off.webp', 655, 205);
        drawCentered('dc_av_io.webp', 386, 216, 1 + 0.08 * G.pulse.io); drawCentered('dc_av_nico.webp', 666, 216, 1 + 0.08 * G.pulse.ni);
        if (G.timer.io > 0) draw('dc_ring_on.webp', 375, 205); if (G.timer.ni > 0) draw('dc_ring_on.webp', 655, 205);
      } else {
        draw('dc_plate_io.webp', 34, 118); draw('dc_plate_ni.webp', 646, 118);
        drawChar(G.dio, pos, 94, 19, 0.6 / 0.6 * 0.6 / 0.6 * 1 / 1, [34, 118, 600, 338]);   // sheet already scaled 0.6 -> draw at 1
        drawChar(G.dni, pos, 706, 19, 1, [646, 118, 600, 338]);
        if (G.timer.io > 0) draw('dc_tile_on.webp', 34, 118); if (G.timer.ni > 0) draw('dc_tile_on.webp', 646, 118);
      }
      draw('dc_bar.webp', 202, 494);
    },
    onBeat(b) {
      if (b === 8) G.flash = 0.2;
      if (b === 88) { G.flash = 0.9; G.shake = 0.5; G.zoom += 0.09; }
      if (b === 120 || b === 160 || b === 192 || b === 224) { G.flash = 0.5; G.shake = 0.3; }
    },
  },
  // ---- 2: Discord call -> chat
  {
    zoomBeat(b) { return b >= 88 ? 0.034 : (b >= 16 && b % 4 === 0 ? 0.02 : 0); },
    draw(pos, beat) {
      ctx.fillStyle = '#010106'; ctx.fillRect(-200, -120, W + 400, H + 240);
      if (beat < 16) {
        draw('dc_ring_off.webp', 375, 205); draw('dc_ring_off.webp', 655, 205);
        drawCentered('dc_av_io.webp', 386, 216, 1 + 0.08 * G.pulse.io); drawCentered('dc_av_nico.webp', 666, 216, 1 + 0.08 * G.pulse.ni);
        if (G.timer.io > 0) draw('dc_ring_on.webp', 375, 205); if (G.timer.ni > 0) draw('dc_ring_on.webp', 655, 205);
        draw('dc_bar.webp', 202, 494);
      } else {
        const T = META.chat.map(b => b * 60000 / G.s.bpm); let n = 0; while (n < T.length && pos >= T[n]) n++;
        for (let j = 0; j < n; j++) {
          if (n - 1 - j > 3) continue;
          const p = rowPos(j, n, pos, T, 258, 316, 200); draw('c2_' + j + '.webp', 24, p.y, 560, 258, p.a);
        }
        draw('dc_chat_head.webp', 0, 0); draw('dc_chat_input.webp', 0, 560);
      }
    },
    onBeat(b) { if (b === 16) G.flash = 0.25; if (b === 88) { G.flash = 0.8; G.shake = 0.4; G.zoom += 0.08; } },
  },
];

// ---------------------------------------------------------------- game start
async function startSong(i) {
  const s = SONGS[i];
  $('menu').classList.add('hide'); $('overlay').classList.add('hide'); $('loading').classList.remove('hide');
  if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
  if (ac.state === 'suspended') await ac.resume();
  if (!META) META = await (await fetch('assets/meta.json')).json();
  const { bufs, chart } = await prepare(s, p => { $('lbar').style.width = (p * 100).toFixed(0) + '%'; });
  $('loading').classList.add('hide');
  launch(s, bufs, chart, i);
}
function launch(s, bufs, chart, idx) {
  if (rafId) cancelAnimationFrame(rafId);
  const nt = parseChart(chart);
  G = {
    s, idx, bufs, chart, notes: nt.player, opp: nt.opp, oi: 0,
    health: 0.5, score: 0, misses: 0, combo: 0, maxCombo: 0, hitsW: 0, hitsN: 0, sick: 0, good: 0, bad: 0, shit: 0,
    zoom: 0, flash: 0, shake: 0, beat: -9, timer: { io: 0, ni: 0 }, pulse: { io: 0, ni: 0 }, pop: [], pressed: [0, 0, 0, 0], glowP: [0, 0, 0, 0], glowO: [0, 0, 0, 0],
    iconBump: 0, paused: false, over: false, endAt: 0, held: [false, false, false, false],
  };
  G.dio = mkChar('ioduo'); G.dni = mkChar('nicoduo'); G.cio = mkChar('ioblox'); G.cni = mkChar('nicoblox');
  G.iconO = 'icon_ioduo.png'; G.iconP = 'icon_nicoduo.png';
  G.colO = META.colors.ioduo; G.colP = META.colors.nicoduo;
  // audio graph
  G.gain = { vp: ac.createGain(), vo: ac.createGain(), inst: ac.createGain() };
  G.src = [];
  for (const k of ['inst', 'vp', 'vo']) { const sr = ac.createBufferSource(); sr.buffer = bufs[k]; sr.connect(G.gain[k]); G.gain[k].connect(ac.destination); G.src.push(sr); }
  G.t0 = ac.currentTime + 2.4;           // countdown
  G.src.forEach(sr => sr.start(G.t0));
  G.dur = bufs.inst.duration * 1000;
  $('hud-touch').classList.toggle('hide', !isTouch);
  last = performance.now(); rafId = requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- input
function press(lane) {
  if (!G || G.over || G.paused || opt.bot) return;
  const pos = G.pos; G.pressed[lane] = 1; G.held[lane] = true;
  let best = null;
  for (const n of G.notes) { if (n.hit || n.miss) continue; if (n.t - pos > 170) break; if (n.lane !== lane) continue; if (Math.abs(n.t - pos) <= 170) { best = n; break; } }
  if (best) hitNote(best, pos - best.t);
}
function release(lane) { if (!G) return; G.pressed[lane] = 0; G.held[lane] = false; }
function hitNote(n, dt) {
  const a = Math.abs(dt); let r, sc, hw, hp;
  if (a <= 45) { r = 'SICK!!'; sc = 350; hw = 1; hp = 0.023; G.sick++; } else if (a <= 90) { r = 'GOOD!'; sc = 200; hw = 0.75; hp = 0.0115; G.good++; } else if (a <= 135) { r = 'BAD'; sc = 100; hw = 0.5; hp = 0; G.bad++; } else { r = 'SHIT'; sc = 50; hw = 0.25; hp = -0.01; G.shit++; }
  n.hit = true; n.held = n.sus > 0; G.score += sc; G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo); G.hitsW += hw; G.hitsN++;
  G.health = Math.min(1, G.health + hp); G.gain.vp.gain.value = 1; G.glowP[n.lane] = 1;
  G.pop.push({ txt: r, t: G.pos, c: G.combo, col: r === 'SICK!!' ? '#7CF7FF' : r === 'GOOD!' ? '#7CFF7C' : r === 'BAD' ? '#FFC24B' : '#FF6B6B' });
  charSing(G.dni, n.lane, G.pos, 365); charSing(G.cni, n.lane, G.pos, 365); G.timer.ni = 0.3; G.pulse.ni = 1;
  if (n.sus <= 0) n.done = true;
}
function missNote(n) {
  n.miss = true; G.misses++; G.combo = 0; G.hitsN++; G.score -= 10; G.health = Math.max(0, G.health - 0.0475); G.gain.vp.gain.value = 0;
  G.pop.push({ txt: 'MISS', t: G.pos, c: 0, col: '#FF4B4B' });
}
addEventListener('keydown', e => {
  if (e.code === 'Escape') { togglePause(); return; }
  if (e.repeat) return; const l = KEYS[e.code]; if (l !== undefined) { press(l); e.preventDefault(); }
});
addEventListener('keyup', e => { const l = KEYS[e.code]; if (l !== undefined) release(l); });
const touchLane = new Map();
function laneOfX(x) { const r = cv.getBoundingClientRect(); return Math.max(0, Math.min(3, Math.floor((x - r.left) / r.width * 4))); }
cv.addEventListener('pointerdown', e => { if (!G || e.pointerType === 'mouse' && !isTouch) { /* mouse on desktop: allow too */ } const l = laneOfX(e.clientX); touchLane.set(e.pointerId, l); press(l); e.preventDefault(); });
const up = e => { const l = touchLane.get(e.pointerId); if (l !== undefined) { release(l); touchLane.delete(e.pointerId); } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', up);
cv.addEventListener('contextmenu', e => e.preventDefault());
function togglePause() {
  if (!G || G.over) return;
  G.paused = !G.paused;
  if (G.paused) { ac.suspend(); $('overlay').innerHTML = '<h2>Pause</h2><button id="b-res">Weiter</button><button id="b-ret">Neustart</button><button id="b-menu">Men&uuml;</button>'; $('overlay').classList.remove('hide'); wireOverlay(); }
  else { ac.resume(); $('overlay').classList.add('hide'); }
}
function stopAudio() { if (!G) return; G.src.forEach(s => { try { s.stop(); } catch (e) { } }); }
function wireOverlay() {
  const g = id => $(id);
  if (g('b-res')) g('b-res').onclick = togglePause;
  if (g('b-ret')) g('b-ret').onclick = () => { const i = G.idx; stopAudio(); if (G.paused) ac.resume(); $('overlay').classList.add('hide'); launch(G.s, G.bufs, G.chart, i); };
  if (g('b-menu')) g('b-menu').onclick = toMenu;
}
function toMenu() { stopAudio(); if (ac && ac.state === 'suspended') ac.resume(); if (rafId) cancelAnimationFrame(rafId); G = null; $('overlay').classList.add('hide'); $('menu').classList.remove('hide'); $('hud-touch').classList.add('hide'); ctx.clearRect(0, 0, W, H); }
$('pausebtn').onclick = togglePause;

// ---------------------------------------------------------------- HUD drawing
function arrowPath(s) {
  const p = new Path2D(); const k = s / 100;
  p.moveTo(0, -50 * k); p.lineTo(50 * k, 6 * k); p.lineTo(21 * k, 6 * k); p.lineTo(21 * k, 50 * k); p.lineTo(-21 * k, 50 * k); p.lineTo(-21 * k, 6 * k); p.lineTo(-50 * k, 6 * k); p.closePath(); return p;
}
const ARROW = arrowPath(104);
function drawArrow(x, y, lane, fill, alpha, stroke, glow) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(LANE_ROT[lane]); ctx.globalAlpha = alpha;
  if (glow) { ctx.shadowColor = LANE_COL[lane]; ctx.shadowBlur = 24; }
  ctx.fillStyle = fill; ctx.fill(ARROW); ctx.lineWidth = stroke ? 5 : 0; if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(ARROW); }
  ctx.restore();
}
function strumY() { return opt.down ? 612 : 100; }
function noteY(t, pos) { const d = (t - pos) * 0.45 * G.s.speed; return opt.down ? strumY() - d : strumY() + d; }
function drawNotes(pos) {
  const sy = strumY();
  // receptors
  for (let l = 0; l < 4; l++) {
    drawArrow(OPP_X[l], sy, l, '#8a9aa6', G.glowO[l] > 0 ? 0.95 : 0.55, '#c7d2da', false);
    const lit = G.glowP[l] > 0 || G.pressed[l];
    drawArrow(PLR_X[l], sy, l, lit ? LANE_COL[l] : '#8a9aa6', lit ? 0.9 : 0.55, '#c7d2da', G.glowP[l] > 0);
  }
  const draw1 = (n, X, mine) => {
    const y = noteY(n.t, pos); if (y < -140 || y > H + 140) return;
    const x = X[n.lane];
    if (n.sus > 0 && !n.miss) {
      const y2 = noteY(n.t + n.sus, pos); const top = Math.min(y, y2), h = Math.abs(y2 - y);
      const hy = n.hit ? sy : y;
      const a = n.hit && !n.held ? 0.3 : 0.75;
      ctx.globalAlpha = a; ctx.fillStyle = LANE_COL[n.lane];
      const yy = n.hit ? (opt.down ? Math.min(sy, y2) : sy) : top; const hh = n.hit ? Math.abs(y2 - sy) : h;
      if ((opt.down ? y2 < sy : y2 > sy) || !n.hit) ctx.fillRect(x - 14, Math.min(yy, yy + hh), 28, hh); ctx.globalAlpha = 1;
    }
    if (!n.hit) drawArrow(x, y, n.lane, LANE_COL[n.lane], n.miss ? 0.3 : 1, '#ffffff', false);
  };
  for (const n of G.opp) draw1(n, OPP_X, false);
  for (const n of G.notes) { if (n.done && !n.sus) continue; draw1(n, PLR_X, true); }
}
function rating() {
  if (!G.hitsN) return ['?', null]; const acc = G.hitsW / G.hitsN * 100;
  const r = acc >= 100 ? 'Perfect!!' : acc >= 90 ? 'Sick!' : acc >= 80 ? 'Great' : acc >= 70 ? 'Good' : acc >= 69 ? 'Nice' : acc >= 60 ? 'Meh' : acc >= 50 ? 'Bruh' : acc >= 40 ? 'Bad' : acc >= 20 ? 'Shit' : 'You Suck!';
  const fc = G.misses === 0 ? (G.bad + G.shit === 0 ? (G.good === 0 ? 'SFC' : 'GFC') : 'FC') : (G.misses < 10 ? 'SDCB' : 'Clear');
  return [r + ' (' + acc.toFixed(2) + '%) - ' + fc, acc];
}
function text(t, x, y, size, col, align, stroke) {
  ctx.font = 'bold ' + size + 'px "Courier New", monospace'; ctx.textAlign = align || 'center'; ctx.lineJoin = 'round';
  ctx.lineWidth = stroke || 5; ctx.strokeStyle = '#000'; ctx.strokeText(t, x, y); ctx.fillStyle = col || '#fff'; ctx.fillText(t, x, y);
}
function drawHUD(pos) {
  const by = opt.down ? 79 : 641, bx = 340, bw = 600;
  ctx.fillStyle = '#000'; ctx.fillRect(bx - 5, by - 5, bw + 10, 26);
  const c1 = G.colO, c2 = G.colP, split = bx + bw * (1 - G.health);
  ctx.fillStyle = `rgb(${c1})`; ctx.fillRect(bx, by, bw, 16);
  ctx.fillStyle = `rgb(${c2})`; ctx.fillRect(split, by, bx + bw - split, 16);
  const bump = 1 + 0.2 * G.iconBump;
  const iconO = IMG[G.iconO], iconP = IMG[G.iconP];
  const dI = (i, fr, cx, flip) => { if (!i || !i.width) return; const s = 150 * bump, h = i.height; ctx.drawImage(i, fr * (i.width / 2), 0, i.width / 2, h, cx - s / 2, by + 8 - s / 2, s, s); };
  dI(iconP, G.health < 0.2 ? 1 : 0, split + 70 - 26, 0); dI(iconO, G.health > 0.8 ? 1 : 0, split - 70 + 26, 1);
  const [rt] = rating();
  text(`Score: ${G.score} | Misses: ${G.misses} | Rating: ${rt}`, 640, by + 52, 18, '#fff', 'center', 4);
  // popups
  for (const p of G.pop) {
    const a = (pos - p.t) / 1000; if (a > 0.8) continue; const al = 1 - a / 0.8; ctx.globalAlpha = al;
    text(p.txt, 1010, 360 - 24 * Math.min(1, a * 6) + (opt.down ? 0 : 0), 40, p.col, 'center', 6);
    if (p.c > 1) text(String(p.c), 1010, 410, 30, '#fff', 'center', 5);
    ctx.globalAlpha = 1;
  }
  G.pop = G.pop.filter(p => pos - p.t < 800);
  if (opt.bot) text('BOTPLAY', 1010, by + (opt.down ? 120 : -80), 26, '#fff', 'center', 5);
  if (isTouch) {   // lane hint (touch zones are the four quarters of the screen)
    ctx.globalAlpha = 0.16; for (let l = 0; l < 4; l++) { ctx.fillStyle = LANE_COL[l]; ctx.fillRect(l * W / 4 + 4, opt.down ? 0 : H - 150, W / 4 - 8, 146); }
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- main loop
let last = 0;
function frame(now) {
  rafId = requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!G) return;
  if (G.paused) return;
  const pos = (ac.currentTime - G.t0) * 1000; G.pos = pos;
  const stage = stages[G.s.stage];
  // beats
  const b = Math.floor(pos / (60000 / G.s.bpm));
  if (b !== G.beat && pos > 0) { G.beat = b; const z = stage.zoomBeat(b); if (z) G.zoom += z; stage.onBeat(b); G.iconBump = 1; }
  // opponent notes (auto) and misses
  while (G.oi < G.opp.length && G.opp[G.oi].t <= pos) { const n = G.opp[G.oi++]; n.hit = true; n.done = true; G.glowO[n.lane] = 1; charSing(G.dio, n.lane, pos, 365); charSing(G.cio, n.lane, pos, 365); G.timer.io = 0.3; G.pulse.io = 1; }
  for (const n of G.notes) {
    if (n.hit || n.miss) { if (n.hit && n.sus > 0 && n.held) { if (pos >= n.t + n.sus) { n.held = false; n.done = true; } else if (!G.held[n.lane] && !opt.bot) { n.held = false; } else G.health = Math.min(1, G.health + 0.0001); } continue; }
    if (opt.bot) { if (pos >= n.t) { hitNote(n, 0); G.glowP[n.lane] = 1; } continue; }
    if (pos - n.t > 170) missNote(n); else if (n.t - pos > 400) break;
  }
  // decay
  for (let l = 0; l < 4; l++) { G.glowP[l] = Math.max(0, G.glowP[l] - dt * 6); G.glowO[l] = Math.max(0, G.glowO[l] - dt * 6); }
  G.timer.io -= dt; G.timer.ni -= dt; G.pulse.io = Math.max(0, G.pulse.io - dt * 5); G.pulse.ni = Math.max(0, G.pulse.ni - dt * 5); G.iconBump = Math.max(0, G.iconBump - dt * 6);
  G.zoom *= Math.exp(-dt * 3.2); G.flash = Math.max(0, G.flash - dt * 1.6); G.shake = Math.max(0, G.shake - dt);
  // ---- render
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.save(); const z = 1 + G.zoom; const sx = G.shake ? (Math.random() - .5) * G.shake * 30 : 0, sy = G.shake ? (Math.random() - .5) * G.shake * 30 : 0;
  ctx.translate(640 + sx, 360 + sy); ctx.scale(z, z); ctx.translate(-640, -360);
  stage.draw(pos, G.beat); ctx.restore();
  // clip reel
  const [rs, rl] = G.s.reel;
  if (pos >= rs && pos < rs + rl) {
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, W, H);
    const i = IMG['reel' + G.s.ri + '.jpg']; if (i && i.width) { const f = Math.min(META.reel[G.s.ri] - 1, Math.floor((pos - rs) / 1000 * 12)); ctx.drawImage(i, (f % 4) * 480, Math.floor(f / 4) * 270, 480, 270, 160, 90, 960, 540); }
  }
  if (G.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, G.flash)})`; ctx.fillRect(0, 0, W, H); }
  if (pos < 0) { const n = Math.ceil(-pos / 800); text(n > 3 ? '' : String(n), 640, 360, 120, '#fff', 'center', 10); }
  ctx.save(); const hz = 1 + G.zoom * 0.5; ctx.translate(640, 360); ctx.scale(hz, hz); ctx.translate(-640, -360); drawNotes(pos); drawHUD(pos); ctx.restore();
  // end / death
  if (G.health <= 0 && !G.over && !opt.bot) { G.over = true; stopAudio(); showEnd(false); }
  else if (pos > G.dur + 800 && !G.over) { G.over = true; showEnd(true); }
}
function showEnd(ok) {
  const [rt] = rating();
  $('overlay').innerHTML = ok
    ? `<h2>${G.s.title} geschafft!</h2><p>Score ${G.score}<br>Misses ${G.misses} &middot; Max-Combo ${G.maxCombo}<br>${rt}</p><button id="b-ret">Nochmal</button><button id="b-menu">Men&uuml;</button>`
    : `<h2>Verloren</h2><p>Score ${G.score}</p><button id="b-ret">Nochmal</button><button id="b-menu">Men&uuml;</button>`;
  $('overlay').classList.remove('hide'); wireOverlay();
}

// ---------------------------------------------------------------- menu + layout
document.querySelectorAll('.song').forEach(b => b.onclick = () => startSong(+b.dataset.i));
$('opt-down').checked = opt.down; $('opt-bot').checked = opt.bot;
$('opt-down').onchange = e => { opt.down = e.target.checked; localStorage.setItem('nvi_down', opt.down ? '1' : '0'); };
$('opt-bot').onchange = e => { opt.bot = e.target.checked; };
function fit() {
  const w = innerWidth, h = innerHeight, s = Math.min(w / W, h / H);
  const wrap = $('wrap'); wrap.style.width = W * s + 'px'; wrap.style.height = H * s + 'px';
  $('rotate').classList.toggle('hide', !(isTouch && h > w));
}
addEventListener('resize', fit); addEventListener('orientationchange', fit); fit();
document.addEventListener('visibilitychange', () => { if (document.hidden && G && !G.paused && !G.over) togglePause(); });
