// Nico vs. Io stages for the Psych Engine 0.3.2 HTML5 build.
// A 1:1 port of the mod's Lua stage scripts (stages/duo0..2.lua) onto the compiled flixel classes.
(function () {
  var N = {};
  var S = {}, ps = null, song = '', st = null;
  function img(k) { return Paths.getPath('images/nvi/' + k + '.png', 'IMAGE', null); }
  function argb(hex) { return (0xFF000000 | parseInt(hex, 16)) | 0; }
  function spr(tag, key, x, y) {
    var s = new flixel_FlxSprite(x, y);
    if (key) s.loadGraphic(img(key));
    s.set_antialiasing(ClientPrefs.globalAntialiasing);
    S[tag] = s; ps.add(s); return s;
  }
  function box(tag, x, y, w, h, hex) { var s = spr(tag, null, x, y); s.makeGraphic(w, h, argb(hex)); return s; }
  function hud(tag) { S[tag].set_cameras([ps.camHUD]); S[tag].scrollFactor.set(0, 0); }
  function reel(tag, key, x, y) {
    var s = new flixel_FlxSprite(x, y);
    s.set_frames(flixel_graphics_frames_FlxAtlasFrames.fromSparrow(img(key), Paths.getPath('images/nvi/' + key + '.xml', 'TEXT', null)));
    s.animation.addByPrefix('clip', 'Cut', 12, false);
    S[tag] = s; ps.add(s); return s;
  }
  function vis(tag, v) { if (S[tag]) S[tag].set_visible(v); }
  function scaleObj(tag, x, y) { S[tag].scale.set(x, y); }
  function tweenY(tag, y, d) { flixel_tweens_FlxTween.tween(S[tag], { y: y }, d, { ease: flixel_tweens_FlxEase.quadOut }); }
  function tweenA(tag, a, d) { flixel_tweens_FlxTween.tween(S[tag], { alpha: a }, d); }
  function flash(d) { flixel_FlxG.camera.flash(-1, d, null, true); }
  function shake(i, d) { flixel_FlxG.camera.shake(i, d); }
  function zoom(a, b) { ps.triggerEventNote('Add Camera Zoom', String(a), String(b)); }
  function pos() { return Conductor.songPosition; }
  // character placement like Psych 1.0 stage json: opponent (82,115), boyfriend (718,115)
  function place(c, bx, by) { c.set_x(bx + c.positionArray[0]); c.set_y(by + c.positionArray[1]); }
  function placeAll() { place(ps.dad, 82, 115); place(ps.boyfriend, 718, 115); }

  // ------------------------------------------------------------------ stages
  var stages = {
    'rage-bait': {
      create: function () {
        st.mode = 'chat'; st.shown = 0; st.ROW = 252; st.SLOT = 387; var X0 = 478;
        st.MSG = [12, 28, 44, 60, 96, 112, 128, 144, 164, 180, 196, 212, 228, 244];
        box('wbg', -160, -90, 1600, 900, '000000');
        spr('wabg', 'wa/bg', X0, 0);
        for (var i = 0; i < 14; i++) { spr('m' + i, 'wa/m' + i, X0, st.SLOT + 60); vis('m' + i, false); }
        spr('whead', 'wa/head', X0, 0); spr('win', 'wa/input', X0, 639);
        box('shade', 0, 0, 1280, 720, '000000'); hud('shade'); S.shade.set_alpha(0.45);
        reel('reel', 'ac/reel0', 160, 90); hud('reel'); scaleObj('reel', 2, 2); S.reel.updateHitbox(); S.reel.set_x(160); S.reel.set_y(90);
        vis('shade', false); vis('reel', false);
        st.start = 29309; st.len = 3800;
      },
      newMessage: function (idx) {
        for (var j = 0; j < idx; j++) tweenY('m' + j, st.SLOT - (idx - j) * st.ROW, 0.22);
        vis('m' + idx, true); S['m' + idx].set_y(st.SLOT + 40); S['m' + idx].set_alpha(0);
        tweenY('m' + idx, st.SLOT, 0.22); tweenA('m' + idx, 1, 0.18); zoom(0.02, 0.015);
      },
      beat: function (b) {
        for (var i = 0; i < st.MSG.length; i++) if (b === st.MSG[i] && st.shown === i) { this.newMessage(st.shown); st.shown++; }
        if (b === 88) { flash(0.5); shake(0.008, 0.3); }
        if (b >= 88) zoom(0.028, 0.02); else if (b >= 8 && b % 4 === 0) zoom(0.018, 0.012);
      }
    },
    'call': {
      create: function () {
        st.mode = 'avatar'; st.dropped = false; st.TX = { io: 34, ni: 646 }; var TY = 118; st.discord = [];
        var reg = function (t) { st.discord.push(t); };
        box('dcbg', -160, -90, 1600, 900, '000000'); reg('dcbg');
        spr('rioOff', 'dc/ring_off', 375, 205); reg('rioOff');
        spr('rniOff', 'dc/ring_off', 655, 205); reg('rniOff');
        spr('avio', 'dc/av_io', 386, 216); reg('avio');
        spr('avni', 'dc/av_nico', 666, 216); reg('avni');
        spr('plio', 'dc/plate_io', st.TX.io, TY); reg('plio');
        spr('plni', 'dc/plate_ni', st.TX.ni, TY); reg('plni');
        spr('tfio', 'dc/tile_on', st.TX.io, TY); reg('tfio');
        spr('tfni', 'dc/tile_on', st.TX.ni, TY); reg('tfni');
        spr('dcbar', 'dc/bar', 202, 494); reg('dcbar');
        spr('rb0', 'dc/rb_bg0', -160, -90); spr('rb1', 'dc/rb_bg1', -160, -90);
        box('rbshade', -160, -90, 1600, 900, '000000'); S.rbshade.set_alpha(0.14);
        box('shade', 0, 0, 1280, 720, '000000'); hud('shade'); S.shade.set_alpha(0.45);
        reel('reel', 'ac/reel1', 160, 90); hud('reel'); scaleObj('reel', 2, 2); S.reel.updateHitbox(); S.reel.set_x(160); S.reel.set_y(90);
        ['rb0', 'rb1', 'rbshade', 'shade', 'reel', 'tfio', 'tfni', 'plio', 'plni'].forEach(function (t) { vis(t, false); });
        st.start = 26461; st.len = 4240;
      },
      post: function () { ps.addCharacterToList('ioblox', 1); ps.addCharacterToList('nicoblox', 0); },
      drop: function () {
        st.dropped = true; st.mode = 'roblox';
        st.discord.forEach(function (t) { vis(t, false); });
        vis('rb0', true); vis('rbshade', true);
        ps.triggerEventNote('Change Character', '1', 'ioblox');
        ps.triggerEventNote('Change Character', '0', 'nicoblox');
        placeAll(); ps.dad.set_alpha(1); ps.boyfriend.set_alpha(1);
        flash(0.9); shake(0.02, 0.5); zoom(0.09, 0.07);
      },
      beat: function (b) {
        if (b === 8 && st.mode === 'avatar') {
          st.mode = 'tiles';
          ['avio', 'avni', 'rioOff', 'rniOff'].forEach(function (t) { vis(t, false); });
          vis('plio', true); vis('plni', true);
          [ps.dad, ps.boyfriend].forEach(function (c) { c.scale.set(0.6, 0.6); c.set_alpha(1); });
          ps.dad.set_x(94); ps.dad.set_y(19); ps.boyfriend.set_x(706); ps.boyfriend.set_y(19);
          vis('dcbar', true); flash(0.2);
        }
        if (b === 88 && !st.dropped) this.drop();
        if (b === 120 || b === 160 || b === 192 || b === 224) {
          var two = (b === 120 || b === 192); vis('rb0', !two); vis('rb1', two); flash(0.5); shake(0.012, 0.3);
        }
        if (b >= 88) zoom(0.032, 0.022); else if (b >= 8 && b % 4 === 0) zoom(0.02, 0.015);
      },
      update: function (e) {
        ['io', 'ni'].forEach(function (s) {
          if (st.timer[s] > 0) st.timer[s] -= e;
          if (st.pulse[s] > 0) st.pulse[s] = Math.max(0, st.pulse[s] - e * 5);
          if (st.mode === 'tiles') { vis('tf' + s, st.timer[s] > 0); var sc = 1 + 0.04 * st.pulse[s]; scaleObj('tf' + s, sc, sc); }
        });
        if (st.mode === 'roblox') { var z = 1.02 + 0.02 * Math.sin(pos() / 1800); scaleObj('rb0', z, z); scaleObj('rb1', z, z); }
      }
    },
    'fef': {
      create: function () {
        st.mode = 'avatar'; st.ROW = 258; st.SLOT = 316; st.shown = 0;
        st.MSG = [20, 28, 36, 44, 52, 60, 68, 92, 96, 100, 104, 108, 112, 116, 120, 124, 128, 132, 136, 140, 144, 148, 152, 156, 160, 164, 168, 172, 180, 188, 196, 204, 212, 220, 228, 236, 244];
        box('dcbg', -160, -90, 1600, 900, '010106');
        spr('rioOff', 'dc/ring_off', 375, 205); spr('rniOff', 'dc/ring_off', 655, 205);
        spr('avio', 'dc/av_io', 386, 216); spr('avni', 'dc/av_nico', 666, 216);
        spr('rioOn', 'dc/ring_on', 375, 205); spr('rniOn', 'dc/ring_on', 655, 205);
        spr('dcbar', 'dc/bar', 202, 494);
        for (var i = 0; i < 37; i++) { spr('m' + i, 'dc/c2_' + i, 24, st.SLOT + 60); vis('m' + i, false); }
        spr('chead', 'dc/chat_head', 0, 0); spr('cinput', 'dc/chat_input', 0, 560);
        ['chead', 'cinput', 'rioOn', 'rniOn'].forEach(function (t) { vis(t, false); });
        box('shade', 0, 0, 1280, 720, '000000'); hud('shade'); S.shade.set_alpha(0.45);
        reel('reel', 'ac/reel2', 160, 90); hud('reel'); scaleObj('reel', 2, 2); S.reel.updateHitbox(); S.reel.set_x(160); S.reel.set_y(90);
        vis('shade', false); vis('reel', false);
        st.start = 23598; st.len = 3600;
      },
      newMessage: function (idx) {
        for (var j = 0; j < idx; j++) { tweenY('m' + j, st.SLOT - (idx - j) * st.ROW, 0.2); if (idx - j > 3) vis('m' + j, false); }
        vis('m' + idx, true); S['m' + idx].set_y(st.SLOT + 50); S['m' + idx].set_alpha(0);
        tweenY('m' + idx, st.SLOT, 0.2); tweenA('m' + idx, 1, 0.15); zoom(0.03, 0.02);
      },
      beat: function (b) {
        if (b === 16 && st.mode === 'avatar') {
          st.mode = 'chat';
          ['avio', 'avni', 'rioOff', 'rniOff', 'rioOn', 'rniOn', 'dcbar'].forEach(function (t) { vis(t, false); });
          vis('chead', true); vis('cinput', true); flash(0.25);
        }
        if (st.mode === 'chat') for (var i = 0; i < st.MSG.length; i++) if (b === st.MSG[i] && st.shown === i) { this.newMessage(st.shown); st.shown++; }
        if (b === 88) { flash(0.8); shake(0.015, 0.4); zoom(0.08, 0.06); }
        if (b >= 88) zoom(0.034, 0.024); else if (b >= 16 && b % 4 === 0) zoom(0.02, 0.015);
      },
      update: function (e) {
        ['io', 'ni'].forEach(function (s) {
          if (st.timer[s] > 0) st.timer[s] -= e;
          if (st.pulse[s] > 0) st.pulse[s] = Math.max(0, st.pulse[s] - e * 5);
          if (st.mode === 'avatar') { vis('r' + s + 'On', st.timer[s] > 0); var sc = 1 + 0.08 * st.pulse[s]; scaleObj('av' + s, sc, sc); }
        });
      }
    }
  };

  // ------------------------------------------------------------------ engine hooks
  N.create = function (playState, name) {
    ps = playState; song = name; S = {};
    st = { timer: { io: 0, ni: 0 }, pulse: { io: 0, ni: 0 }, started: false, done: false, posted: false, lastBeat: -1 };
    stages[song].create();
    return true;
  };
  N.ev = function (playState, event, args) {
    if (playState !== ps || !stages[song]) return;
    var stg = stages[song];
    if (!st.posted && (event === 'onUpdate' || event === 'onStartCountdown')) {
      st.posted = true;
      if (stg.post) stg.post();
      placeAll();
      ps.gf.set_visible(false);
      ps.dad.set_alpha(0); ps.boyfriend.set_alpha(0);
      ps.isCameraOnForcedPos = true; ps.camFollow.set_x(640); ps.camFollow.set_y(360);
      if (ps.camFollowPos) ps.camFollowPos.setPosition(640, 360);
      flixel_FlxG.camera.focusOn(new flixel_math_FlxPoint(640, 360));
      ps.defaultCamZoom = 1; flixel_FlxG.camera.set_zoom(1);
      ps.camZooming = true;
    }
    if (event === 'onUpdate') {
      var e = args[0];
      if (stg.update) stg.update(e);
      var t = pos();
      if (!st.started && t >= st.start) { st.started = true; vis('shade', true); vis('reel', true); S.reel.animation.play('clip', true); }
      if (!st.done && t >= st.start + st.len) { st.done = true; vis('shade', false); vis('reel', false); zoom(0.04, 0.025); }
    } else if (event === 'onBeatHit') {
      var b = ps.curBeat; if (b === st.lastBeat) return; st.lastBeat = b; stg.beat(b);
    } else if (event === 'goodNoteHit') { st.timer.ni = 0.30; st.pulse.ni = 1; }
    else if (event === 'opponentNoteHit') { st.timer.io = 0.30; st.pulse.io = 1; }
  };
  window.NVI = N;
})();
