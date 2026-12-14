'use strict';
// Nico vs. Io - web demo (3 songs). Canvas 1280x720, WebAudio, keyboard + touch.
const W = 1280, H = 720;
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
cv.width = W; cv.height = H;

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


// ================================================================ app state (title -> main menu -> freeplay -> song), like the original game
let S = 'title';           // title | main | free | opt | load | play
let HIT = [];              // clickable rects of the current menu frame
let loadProg = 0, loadTitle = '';
const FREE = { sel: 0, y: 0, bg: [39, 166, 169] };
const MAIN = { sel: 0, flick: 0 };
const OPT = { sel: 0 };
const TITLE = { t0: performance.now(), flash: 0, entered: false };
const FREECOL = [[39, 166, 169], [188, 78, 152], [91, 61, 163]];
let blueballed = 0, lastTime = performance.now();

function pb(id) { try { return JSON.parse(localStorage.getItem('nvi_pb_' + id)) || { score: 0, acc: 0 }; } catch (e) { return { score: 0, acc: 0 }; } }
function setPb(id, score, acc) { const o = pb(id); if (score > o.score) localStorage.setItem('nvi_pb_' + id, JSON.stringify({ score, acc })); }

// ---------------------------------------------------------------- tiny sfx (WebAudio, no files)
function ensureAudio() { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended' && !(G && G.paused)) ac.resume(); }
function beep(f, d, v, type) {
  if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'triangle'; o.frequency.value = f;
  g.gain.setValueAtTime(v || .12, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + d); o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + d);
}
const sfxScroll = () => beep(520, .08, .09), sfxOk = () => { beep(660, .12, .12); setTimeout(() => beep(990, .16, .1), 70); }, sfxBack = () => beep(300, .12, .1);

// ---------------------------------------------------------------- text helpers (menu font: heavy caps, black outline like the original)
function big(t, x, y, size, col, align, a, stroke) {
  ctx.save(); ctx.globalAlpha = a === undefined ? 1 : a; ctx.font = `900 ${size}px "Arial Black", Impact, "Helvetica Neue", Arial, sans-serif`;
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = stroke === undefined ? size / 7 : stroke;
  ctx.strokeStyle = '#000'; ctx.strokeText(t, x, y); ctx.fillStyle = col || '#fff'; ctx.fillText(t, x, y); ctx.restore();
}
function mono(t, x, y, size, col, align, a) {
  ctx.save(); ctx.globalAlpha = a === undefined ? 1 : a; ctx.font = `bold ${size}px "Courier New", monospace`; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size / 6); ctx.strokeStyle = '#000'; ctx.strokeText(t, x, y); ctx.fillStyle = col || '#fff'; ctx.fillText(t, x, y); ctx.restore();
}
function hit(x, y, w, h, fn) { HIT.push({ x, y, w, h, fn }); }

// ---------------------------------------------------------------- screens
function drawTitle(now) {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const beat = (now - TITLE.t0) / (60000 / 102), fr = beat % 1, bounce = 1 + 0.05 * Math.exp(-fr * 6);
  ctx.save(); ctx.translate(640, 270); ctx.scale(bounce, bounce);
  big('NICO', 3, -90 + 6, 200, '#ff4fa3', 'center', 1, 0); big('NICO', 0, -90, 200, '#fff', 'center', 1, 26);
  big('vs. IO', 3, 80 + 6, 150, '#2c8f87', 'center', 1, 0); big('vs. IO', 0, 80, 150, '#2ff0ce', 'center', 1, 22);
  ctx.restore();
  const a = 0.55 + 0.45 * Math.sin(now / 260);
  ctx.save(); ctx.globalAlpha = a; ctx.font = 'bold 44px "Courier New", monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#2ff0ce'; ctx.shadowColor = '#00b7ff'; ctx.shadowBlur = 18;
  ctx.fillText(isTouch ? 'Tap to Begin' : 'Press Enter to Begin', 640, 640); ctx.restore();
  if (TITLE.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${TITLE.flash})`; ctx.fillRect(0, 0, W, H); }
  hit(0, 0, W, H, enterTitle);
}
function enterTitle() {
  if (TITLE.entered) return; ensureAudio(); sfxOk(); TITLE.entered = true; TITLE.flash = 1;
  setTimeout(() => { S = 'main'; TITLE.entered = false; }, 900);
}
function drawMain(now, dt) {
  ctx.fillStyle = '#fde871'; ctx.fillRect(0, 0, W, H);
  if (MAIN.flick > 0) { ctx.fillStyle = `rgba(253,113,155,${0.5 + 0.5 * Math.sin(now / 45)})`; ctx.fillRect(0, 0, W, H); }
  const items = ['freeplay', 'options'];
  items.forEach((t, i) => {
    const sel = i === MAIN.sel, y = 300 + i * 150, sc = sel ? 1.12 : 1;
    ctx.save(); ctx.translate(640, y); ctx.scale(sc, sc);
    if (MAIN.flick > 0 && sel && Math.floor(now / 60) % 2) { ctx.restore(); return; }
    big(t, 0, 0, 96, sel ? '#fff' : '#ffeaa0', 'center', sel ? 1 : .85, 14); ctx.restore();
    hit(340, y - 60, 600, 120, () => { MAIN.sel = i; chooseMain(); });
  });
  mono('Nico vs. Io - Web Demo v1.0', 12, H - 22, 18, '#fff'); mono(isTouch ? 'tippe zum Auswählen' : 'ENTER = Auswählen  ·  ESC = Zurück', W - 12, H - 22, 18, '#fff', 'right');
}
function chooseMain() {
  if (MAIN.flick > 0) return; sfxOk(); MAIN.flick = 0.6;
  setTimeout(() => { MAIN.flick = 0; S = MAIN.sel === 0 ? 'free' : 'opt'; }, 600);
}
function drawFree(now, dt) {
  const c = FREECOL[FREE.sel]; for (let i = 0; i < 3; i++) FREE.bg[i] += (c[i] - FREE.bg[i]) * Math.min(1, dt * 5);
  ctx.fillStyle = `rgb(${FREE.bg.map(Math.round)})`; ctx.fillRect(0, 0, W, H);
  // faint sketch-style shapes like the original freeplay background
  ctx.globalAlpha = .08; ctx.strokeStyle = '#000'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(840, 330, 220, 0, 7); ctx.moveTo(700, 560); ctx.lineTo(980, 120); ctx.stroke(); ctx.globalAlpha = 1;
  FREE.y += (FREE.sel - FREE.y) * Math.min(1, dt * 10);
  SONGS.forEach((s, i) => {
    const d = i - FREE.y, y = 360 + d * 130, x = 70 + Math.abs(d) * 26, sel = i === FREE.sel;
    big(s.title.toUpperCase(), x, y, 74, '#fff', 'left', sel ? 1 : .62, 12);
    ctx.font = '900 74px "Arial Black", Impact, Arial, sans-serif'; const tw = ctx.measureText(s.title.toUpperCase()).width;
    const ic = IMG['icon_ioduo.png']; if (ic && ic.width) { ctx.globalAlpha = sel ? 1 : .62; ctx.drawImage(ic, 0, 0, ic.width / 2, ic.height, x + tw + 14, y - 62, 124, 124); ctx.globalAlpha = 1; }
    hit(0, y - 60, 900, 120, () => { if (FREE.sel === i) startSong(i); else { FREE.sel = i; sfxScroll(); } });
  });
  // top-right panel: personal best + difficulty
  const p = pb(SONGS[FREE.sel].id);
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(W - 400, 0, 400, 118);
  mono(`PERSONAL BEST: ${p.score} (${p.acc.toFixed(2)}%)`, W - 14, 30, 22, '#fff', 'right'); mono('< NORMAL >', W - 14, 72, 30, '#fff', 'right');
  mono(SONGS[FREE.sel].sub, W - 14, 102, 16, '#cfe', 'right');
  ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(0, H - 34, W, 34);
  mono(isTouch ? 'Tippe zweimal auf einen Song zum Spielen · oben links: Zurück' : 'Press ENTER to play the Song  ·  ESC to go back  ·  UP/DOWN to choose', 14, H - 17, 17, '#fff');
  hit(0, 0, 140, 60, () => { sfxBack(); S = 'main'; });
}
function drawOpt(now) {
  ctx.fillStyle = '#fde871'; ctx.fillRect(0, 0, W, H);
  big('OPTIONS', 640, 90, 80, '#fff', 'center', 1, 12);
  const items = [['Downscroll', opt.down], ['Botplay (zuschauen)', opt.bot]];
  items.forEach(([t, v], i) => {
    const sel = i === OPT.sel, y = 270 + i * 120;
    big(t, 140, y, 56, '#fff', 'left', sel ? 1 : .65, 10); big(v ? 'ON' : 'OFF', 1140, y, 56, v ? '#7CFF7C' : '#ff8a8a', 'right', sel ? 1 : .65, 10);
    hit(100, y - 50, 1080, 100, () => { OPT.sel = i; toggleOpt(); });
  });
  mono('Tasten: D F J K oder Pfeiltasten · Handy: Bildschirm in 4 Spalten (quer)', 640, 560, 20, '#fff', 'center'); mono('ESC / oben links = zurück', 640, 600, 18, '#fff', 'center');
  hit(0, 0, 160, 70, () => { sfxBack(); S = 'main'; });
}
function toggleOpt() {
  sfxScroll(); if (OPT.sel === 0) { opt.down = !opt.down; localStorage.setItem('nvi_down', opt.down ? '1' : '0'); } else opt.bot = !opt.bot;
}
function drawLoad() {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); big('Loading…', 640, 300, 70, '#fff', 'center', 1, 10); mono(loadTitle, 640, 380, 28, '#2ff0ce', 'center');
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.strokeRect(340, 430, 600, 28); ctx.fillStyle = '#2ff0ce'; ctx.fillRect(344, 434, 592 * loadProg, 20);
}

// ---------------------------------------------------------------- song start
async function startSong(i) {
  const s = SONGS[i]; ensureAudio(); sfxOk(); S = 'load'; loadProg = 0; loadTitle = s.title;
  if (!META) META = await (await fetch('assets/meta.json')).json();
  await Promise.all(['icon_ioduo.png', 'icon_nicoduo.png'].map(loadImg));
  const { bufs, chart } = await prepare(s, p => { loadProg = p; });
  launch(s, bufs, chart, i);
}
function launch(s, bufs, chart, idx) {
  const nt = parseChart(chart);
  G = {
    s, idx, bufs, chart, notes: nt.player, opp: nt.opp, oi: 0, pauseSel: 0,
    health: 0.5, score: 0, misses: 0, combo: 0, maxCombo: 0, hitsW: 0, hitsN: 0, sick: 0, good: 0, bad: 0, shit: 0,
    zoom: 0, flash: 0, shake: 0, beat: -9, timer: { io: 0, ni: 0 }, pulse: { io: 0, ni: 0 }, pop: [], pressed: [0, 0, 0, 0], glowP: [0, 0, 0, 0], glowO: [0, 0, 0, 0],
    iconBump: 0, paused: false, over: null, held: [false, false, false, false], pos: -2400,
  };
  G.dio = mkChar('ioduo'); G.dni = mkChar('nicoduo'); G.cio = mkChar('ioblox'); G.cni = mkChar('nicoblox');
  G.iconO = 'icon_ioduo.png'; G.iconP = 'icon_nicoduo.png'; G.colO = META.colors.ioduo; G.colP = META.colors.nicoduo;
  G.gain = { vp: ac.createGain(), vo: ac.createGain(), inst: ac.createGain() }; G.src = [];
  for (const k of ['inst', 'vp', 'vo']) { const sr = ac.createBufferSource(); sr.buffer = bufs[k]; sr.connect(G.gain[k]); G.gain[k].connect(ac.destination); G.src.push(sr); }
  G.t0 = ac.currentTime + 2.4; G.src.forEach(sr => sr.start(G.t0)); G.dur = bufs.inst.duration * 1000; S = 'play';
}
function stopAudio() { if (!G) return; G.src.forEach(s => { try { s.stop(); } catch (e) { } }); }
function exitToFree() { stopAudio(); if (ac && ac.state === 'suspended') ac.resume(); G = null; S = 'free'; }
function restart() { const g = G; stopAudio(); if (ac.state === 'suspended') ac.resume(); launch(g.s, g.bufs, g.chart, g.idx); }
function togglePause() {
  if (!G || G.over) return; G.paused = !G.paused; G.pauseSel = 0;
  if (G.paused) { ac.suspend(); sfxBack && 0; } else ac.resume();
}
function pauseChoose(i) {
  sfxOk(); if (i === 0) togglePause(); else if (i === 1) { G.paused = false; restart(); } else { G.paused = false; exitToFree(); }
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
const UP = ['ArrowUp', 'KeyW'], DOWN = ['ArrowDown', 'KeyS'];
addEventListener('keydown', e => {
  if (e.repeat && !(UP.includes(e.code) || DOWN.includes(e.code))) return;
  const k = e.code, ent = k === 'Enter' || k === 'Space' && S !== 'play', esc = k === 'Escape' || k === 'Backspace';
  if (S === 'title') { if (k === 'Enter' || k === 'Space') enterTitle(); return; }
  if (S === 'main') { if (UP.includes(k) || DOWN.includes(k)) { MAIN.sel = (MAIN.sel + 1) % 2; sfxScroll(); } else if (ent) chooseMain(); else if (esc) { sfxBack(); S = 'title'; } return; }
  if (S === 'opt') { if (UP.includes(k)) { OPT.sel = (OPT.sel + 1) % 2; sfxScroll(); } else if (DOWN.includes(k)) { OPT.sel = (OPT.sel + 1) % 2; sfxScroll(); } else if (ent || k === 'ArrowLeft' || k === 'ArrowRight') toggleOpt(); else if (esc) { sfxBack(); S = 'main'; } return; }
  if (S === 'free') { if (UP.includes(k)) { FREE.sel = (FREE.sel + 2) % 3; sfxScroll(); } else if (DOWN.includes(k)) { FREE.sel = (FREE.sel + 1) % 3; sfxScroll(); } else if (ent) startSong(FREE.sel); else if (esc) { sfxBack(); S = 'main'; } return; }
  if (S === 'play' && G) {
    if (G.over) { if (k === 'Enter') { restart(); } else if (esc) exitToFree(); return; }
    if (G.paused) { if (UP.includes(k)) { G.pauseSel = (G.pauseSel + 2) % 3; sfxScroll(); } else if (DOWN.includes(k)) { G.pauseSel = (G.pauseSel + 1) % 3; sfxScroll(); } else if (k === 'Enter') pauseChoose(G.pauseSel); else if (k === 'Escape') togglePause(); return; }
    if (k === 'Escape' || k === 'Enter') { togglePause(); return; }
    const l = KEYS[k]; if (l !== undefined) { press(l); e.preventDefault(); }
  }
});
addEventListener('keyup', e => { const l = KEYS[e.code]; if (l !== undefined) release(l); });
const touchLane = new Map();
function toCanvas(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }
function laneOfX(x) { const r = cv.getBoundingClientRect(); return Math.max(0, Math.min(3, Math.floor((x - r.left) / r.width * 4))); }
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); ensureAudio();
  const [x, y] = toCanvas(e);
  if (S === 'play' && G) {
    if (G.over) { const hy = y > 500 ? exitToFree() : restart(); return; }
    if (G.paused) { HIT.slice().reverse().find(h => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h)?.fn(); return; }
    if (x > W - 90 && y < 70) { togglePause(); return; }
    const l = laneOfX(e.clientX); touchLane.set(e.pointerId, l); press(l); return;
  }
  const h = HIT.slice().reverse().find(h => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h); if (h) h.fn();
});
const up = e => { const l = touchLane.get(e.pointerId); if (l !== undefined) { release(l); touchLane.delete(e.pointerId); } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', up);
cv.addEventListener('contextmenu', e => e.preventDefault());

// ---------------------------------------------------------------- arrows + HUD (original look: black outline, bevel, grey receptors)
function arrowPath(s) {
  const p = new Path2D(), k = s / 100;
  p.moveTo(0, -50 * k); p.lineTo(50 * k, 6 * k); p.lineTo(21 * k, 6 * k); p.lineTo(21 * k, 50 * k); p.lineTo(-21 * k, 50 * k); p.lineTo(-21 * k, 6 * k); p.lineTo(-50 * k, 6 * k); p.closePath(); return p;
}
const ARROW = arrowPath(104), ARROW_IN = arrowPath(78);
function drawArrow(x, y, lane, fill, alpha, glow, outline) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(LANE_ROT[lane]); ctx.globalAlpha = alpha; ctx.lineJoin = 'round';
  if (glow) { ctx.shadowColor = LANE_COL[lane]; ctx.shadowBlur = 26; }
  ctx.lineWidth = 9; ctx.strokeStyle = outline || '#000'; ctx.stroke(ARROW); ctx.shadowBlur = 0;
  ctx.fillStyle = fill; ctx.fill(ARROW);
  ctx.globalAlpha = alpha * .35; ctx.fillStyle = '#fff'; ctx.translate(-2, -3); ctx.fill(ARROW_IN);
  ctx.restore();
}
function strumY() { return opt.down ? 612 : 100; }
function noteY(t, pos) { const d = (t - pos) * 0.45 * G.s.speed; return opt.down ? strumY() - d : strumY() + d; }
function drawNotes(pos) {
  const sy = strumY();
  for (let l = 0; l < 4; l++) {
    drawArrow(OPP_X[l], sy, l, G.glowO[l] > 0 ? LANE_COL[l] : '#9aa7b1', G.glowO[l] > 0 ? .95 : .6, G.glowO[l] > 0);
    const lit = G.glowP[l] > 0 || G.pressed[l];
    drawArrow(PLR_X[l], sy, l, lit ? LANE_COL[l] : '#9aa7b1', lit ? .95 : .6, G.glowP[l] > 0);
  }
  const draw1 = (n, X) => {
    const y = noteY(n.t, pos); if (y < -140 || y > H + 140) return; const x = X[n.lane];
    if (n.sus > 0 && !n.miss) {
      const y2 = noteY(n.t + n.sus, pos); ctx.globalAlpha = n.hit && !n.held ? .3 : .78; ctx.fillStyle = LANE_COL[n.lane];
      const a = n.hit ? sy : y, b = y2; ctx.fillRect(x - 15, Math.min(a, b), 30, Math.abs(b - a)); ctx.fillStyle = '#000'; ctx.globalAlpha = .5; ctx.fillRect(x - 17, Math.min(a, b), 2, Math.abs(b - a)); ctx.fillRect(x + 15, Math.min(a, b), 2, Math.abs(b - a)); ctx.globalAlpha = 1;
    }
    if (!n.hit) drawArrow(x, y, n.lane, LANE_COL[n.lane], n.miss ? .3 : 1, false);
  };
  for (const n of G.opp) draw1(n, OPP_X);
  for (const n of G.notes) { if (n.done && !n.sus) continue; draw1(n, PLR_X); }
}
function rating() {
  if (!G.hitsN) return ['?', 0]; const acc = G.hitsW / G.hitsN * 100;
  const r = acc >= 100 ? 'Perfect!!' : acc >= 90 ? 'Sick!' : acc >= 80 ? 'Great' : acc >= 70 ? 'Good' : acc >= 69 ? 'Nice' : acc >= 60 ? 'Meh' : acc >= 50 ? 'Bruh' : acc >= 40 ? 'Bad' : acc >= 20 ? 'Shit' : 'You Suck!';
  const fc = G.misses === 0 ? (G.bad + G.shit === 0 ? (G.good === 0 ? 'SFC' : 'GFC') : 'FC') : (G.misses < 10 ? 'SDCB' : 'Clear');
  return [r + ' (' + acc.toFixed(2) + '%) - ' + fc, acc];
}
function fmtT(ms) { ms = Math.max(0, ms); const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function drawHUD(pos) {
  const by = opt.down ? 79 : 641, bx = 340, bw = 600;
  ctx.fillStyle = '#000'; ctx.fillRect(bx - 5, by - 5, bw + 10, 26);
  const split = bx + bw * (1 - G.health);
  ctx.fillStyle = `rgb(${G.colO})`; ctx.fillRect(bx, by, bw, 16); ctx.fillStyle = `rgb(${G.colP})`; ctx.fillRect(split, by, bx + bw - split, 16);
  const bump = 1 + 0.2 * G.iconBump, iO = IMG[G.iconO], iP = IMG[G.iconP];
  const dI = (i, fr, cx) => { if (!i || !i.width) return; const s = 150 * bump; ctx.drawImage(i, fr * (i.width / 2), 0, i.width / 2, i.height, cx - s / 2, by + 8 - s / 2, s, s); };
  dI(iP, G.health < 0.2 ? 1 : 0, split + 44); dI(iO, G.health > 0.8 ? 1 : 0, split - 44);
  const [rt] = rating();
  mono(`Score: ${G.score} | Misses: ${G.misses} | Rating: ${rt}`, 640, by + (opt.down ? 50 : 50), 19, '#fff', 'center');
  // time bar (top, or bottom when downscroll)
  const ty = opt.down ? 700 : 19, tp = Math.max(0, Math.min(1, pos / G.dur));
  ctx.fillStyle = '#000'; ctx.fillRect(440 - 4, ty - 12, 400 + 8, 24); ctx.fillStyle = '#444'; ctx.fillRect(440, ty - 8, 400, 16); ctx.fillStyle = '#fff'; ctx.fillRect(440, ty - 8, 400 * tp, 16);
  mono(`${G.s.title}  ${fmtT(G.dur - pos)}`, 640, ty, 17, '#fff', 'center');
  for (const p of G.pop) {
    const a = (pos - p.t) / 1000; if (a > 0.8) continue; ctx.globalAlpha = 1 - a / 0.8;
    mono(p.txt, 1010, 360 - 24 * Math.min(1, a * 6), 40, p.col, 'center'); if (p.c > 1) mono(String(p.c), 1010, 410, 30, '#fff', 'center'); ctx.globalAlpha = 1;
  }
  G.pop = G.pop.filter(p => pos - p.t < 800);
  if (opt.bot) mono('BOTPLAY', 1010, by + (opt.down ? 120 : -80), 26, '#fff', 'center');
  if (isTouch) { ctx.globalAlpha = .16; for (let l = 0; l < 4; l++) { ctx.fillStyle = LANE_COL[l]; ctx.fillRect(l * W / 4 + 4, opt.down ? 0 : H - 150, W / 4 - 8, 146); } ctx.globalAlpha = 1; }
  if (isTouch) { ctx.globalAlpha = .6; ctx.fillStyle = '#000'; ctx.fillRect(W - 78, 8, 66, 50); ctx.fillStyle = '#fff'; ctx.fillRect(W - 62, 20, 12, 26); ctx.fillRect(W - 40, 20, 12, 26); ctx.globalAlpha = 1; }
}
function drawPause() {
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, W, H);
  mono(G.s.title, W - 20, 40, 32, '#fff', 'right'); mono('Difficulty: NORMAL', W - 20, 78, 32, '#fff', 'right'); mono('Blue balled: ' + blueballed, W - 20, 116, 32, '#fff', 'right');
  ['Resume', 'Restart Song', 'Exit to menu'].forEach((t, i) => {
    const sel = i === G.pauseSel, y = 250 + i * 110;
    big(t.toUpperCase(), 120 + (sel ? 28 : 0), y, 70, '#fff', 'left', sel ? 1 : .55, 12);
    hit(60, y - 50, 900, 100, () => { G.pauseSel = i; pauseChoose(i); });
  });
}
function drawEnd() {
  const win = G.over === 'win'; ctx.fillStyle = win ? 'rgba(0,0,0,.75)' : '#000'; ctx.fillRect(0, 0, W, H);
  if (win) {
    const [rt, acc] = rating(); big('SONG CLEARED!', 640, 150, 80, '#fff', 'center', 1, 14);
    mono(G.s.title, 640, 240, 34, '#2ff0ce', 'center'); mono(`Score: ${G.score}`, 640, 320, 34, '#fff', 'center'); mono(`Misses: ${G.misses}   Max Combo: ${G.maxCombo}`, 640, 370, 28, '#fff', 'center'); mono(rt, 640, 420, 26, '#fff', 'center');
    mono('ENTER = nochmal  ·  ESC = Menü  (Handy: oben tippen = nochmal, unten = Menü)', 640, 600, 20, '#fff', 'center');
  } else {
    big('GAME OVER', 640, 270, 110, '#fff', 'center', 1, 16); mono('Blue balled: ' + blueballed, 640, 370, 30, '#fff', 'center');
    mono('ENTER = retry  ·  ESC = exit  (Handy: oben tippen = retry, unten = exit)', 640, 560, 20, '#fff', 'center');
  }
}

// ---------------------------------------------------------------- main loop
function stepGame(dt) {
  const pos = (ac.currentTime - G.t0) * 1000; G.pos = pos;
  const stage = stages[G.s.stage], b = Math.floor(pos / (60000 / G.s.bpm));
  if (b !== G.beat && pos > 0) { G.beat = b; const z = stage.zoomBeat(b); if (z) G.zoom += z; stage.onBeat(b); G.iconBump = 1; }
  while (G.oi < G.opp.length && G.opp[G.oi].t <= pos) { const n = G.opp[G.oi++]; n.hit = true; n.done = true; G.glowO[n.lane] = 1; charSing(G.dio, n.lane, pos, 365); charSing(G.cio, n.lane, pos, 365); G.timer.io = 0.3; G.pulse.io = 1; }
  for (const n of G.notes) {
    if (n.hit || n.miss) { if (n.hit && n.sus > 0 && n.held) { if (pos >= n.t + n.sus) { n.held = false; n.done = true; } else if (!G.held[n.lane] && !opt.bot) n.held = false; else G.health = Math.min(1, G.health + 0.0001); } continue; }
    if (opt.bot) { if (pos >= n.t) { hitNote(n, 0); G.glowP[n.lane] = 1; } continue; }
    if (pos - n.t > 170) missNote(n); else if (n.t - pos > 400) break;
  }
  for (let l = 0; l < 4; l++) { G.glowP[l] = Math.max(0, G.glowP[l] - dt * 6); G.glowO[l] = Math.max(0, G.glowO[l] - dt * 6); }
  G.timer.io -= dt; G.timer.ni -= dt; G.pulse.io = Math.max(0, G.pulse.io - dt * 5); G.pulse.ni = Math.max(0, G.pulse.ni - dt * 5); G.iconBump = Math.max(0, G.iconBump - dt * 6);
  G.zoom *= Math.exp(-dt * 3.2); G.flash = Math.max(0, G.flash - dt * 1.6); G.shake = Math.max(0, G.shake - dt);
  if (G.health <= 0 && !opt.bot) { G.over = 'dead'; blueballed++; stopAudio(); }
  else if (pos > G.dur + 800) { G.over = 'win'; const [, acc] = rating(); setPb(G.s.id, G.score, acc); }
}
function drawGame() {
  const pos = G.pos, stage = stages[G.s.stage];
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.save(); const z = 1 + G.zoom, sx = G.shake ? (Math.random() - .5) * G.shake * 30 : 0, sy = G.shake ? (Math.random() - .5) * G.shake * 30 : 0;
  ctx.translate(640 + sx, 360 + sy); ctx.scale(z, z); ctx.translate(-640, -360); stage.draw(pos, G.beat); ctx.restore();
  const [rs, rl] = G.s.reel;
  if (pos >= rs && pos < rs + rl) {
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, W, H);
    const i = IMG['reel' + G.s.ri + '.jpg']; if (i && i.width) { const f = Math.min(META.reel[G.s.ri] - 1, Math.floor((pos - rs) / 1000 * 12)); ctx.drawImage(i, (f % 4) * 480, Math.floor(f / 4) * 270, 480, 270, 160, 90, 960, 540); }
  }
  if (G.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, G.flash)})`; ctx.fillRect(0, 0, W, H); }
  if (pos < 0) { const n = Math.ceil(-pos / 800); const lab = n > 3 ? '' : n === 3 ? 'Ready?' : n === 2 ? 'Set' : 'Go!'; if (lab) big(lab, 640, 360, 110, '#fff', 'center', 1, 16); }
  ctx.save(); const hz = 1 + G.zoom * 0.5; ctx.translate(640, 360); ctx.scale(hz, hz); ctx.translate(-640, -360); drawNotes(pos); drawHUD(pos); ctx.restore();
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastTime) / 1000); lastTime = now;
  ctx.setTransform(1, 0, 0, 1, 0, 0); HIT = [];
  if (TITLE.flash > 0) TITLE.flash = Math.max(0, TITLE.flash - dt * 1.2);
  if (S === 'title') drawTitle(now);
  else if (S === 'main') { drawMain(now, dt); }
  else if (S === 'free') drawFree(now, dt);
  else if (S === 'opt') drawOpt(now);
  else if (S === 'load') drawLoad();
  else if (S === 'play' && G) {
    if (!G.paused && !G.over) stepGame(dt);
    drawGame();
    if (G.paused) drawPause(); else if (G.over) drawEnd();
  }
}
function fit() {
  const w = innerWidth, h = innerHeight, s = Math.min(w / W, h / H), wrap = document.getElementById('wrap');
  wrap.style.width = W * s + 'px'; wrap.style.height = H * s + 'px'; document.getElementById('rotate').classList.toggle('hide', !(isTouch && h > w));
}
addEventListener('resize', fit); addEventListener('orientationchange', fit); fit();
document.addEventListener('visibilitychange', () => { if (document.hidden && S === 'play' && G && !G.paused && !G.over) togglePause(); });
Promise.all(['icon_ioduo.png', 'icon_nicoduo.png'].map(n => loadImg(n))).then(() => { });
requestAnimationFrame(frame);
