// Touch controls for the HTML5 build: turns taps/swipes into the keys the engine already understands.
(function () {
  if (!('ontouchstart' in window) && !(navigator.maxTouchPoints > 0)) return;
  var K = { left: 37, up: 38, right: 39, down: 40, enter: 13, esc: 27 };
  var LANES = [K.left, K.down, K.up, K.right];
  function key(type, code) {
    var e = new KeyboardEvent(type, { bubbles: true, cancelable: true });
    Object.defineProperty(e, 'keyCode', { get: function () { return code; } });
    Object.defineProperty(e, 'which', { get: function () { return code; } });
    window.dispatchEvent(e);
  }
  function tap(code) { key('keydown', code); setTimeout(function () { key('keyup', code); }, 60); }
  function state() { try { return flixel_FlxG.game._state; } catch (e) { return null; } }
  function playing() { var s = state(); return s && typeof PlayState !== 'undefined' && s instanceof PlayState && !s.subState && !s.endingSong; }

  var ui = document.createElement('div');
  ui.id = 'touchui';
  ui.innerHTML = '<div class="lanes"><i></i><i></i><i></i><i></i></div><button class="tb back">&#x2190;</button><button class="tb pause">II</button>';
  document.body.appendChild(ui);
  var css = document.createElement('style');
  css.textContent = '#touchui{position:fixed;inset:0;z-index:5;touch-action:none}' +
    '#touchui .lanes{position:absolute;inset:0;display:flex;pointer-events:none;opacity:0;transition:opacity .2s}' +
    '#touchui.play .lanes{opacity:1}#touchui .lanes i{flex:1;border-right:1px solid rgba(255,255,255,.12)}#touchui .lanes i:last-child{border:0}' +
    '#touchui .lanes i.on{background:rgba(255,255,255,.10)}' +
    '#touchui .tb{position:absolute;top:8px;width:54px;height:44px;border-radius:10px;border:2px solid rgba(255,255,255,.6);background:rgba(0,0,0,.45);color:#fff;font:bold 20px monospace}' +
    '#touchui .back{left:8px}#touchui .pause{right:8px;display:none}#touchui.play .pause{display:block}#touchui.play .back{display:none}';
  document.head.appendChild(css);
  var laneEls = ui.querySelectorAll('.lanes i');
  setInterval(function () { ui.classList.toggle('play', !!playing()); }, 200);

  var held = {};   // pointerId -> {lane, x, y, t, menu}
  ui.addEventListener('pointerdown', function (e) {
    if (e.target.classList.contains('tb')) return;
    e.preventDefault();
    var r = ui.getBoundingClientRect();
    if (playing()) {
      var lane = Math.max(0, Math.min(3, Math.floor((e.clientX - r.left) / r.width * 4)));
      held[e.pointerId] = { lane: lane };
      laneEls[lane].classList.add('on');
      key('keydown', LANES[lane]);
    } else held[e.pointerId] = { menu: true, x: e.clientX, y: e.clientY, t: Date.now() };
  }, { passive: false });
  function end(e) {
    var h = held[e.pointerId]; if (!h) return; delete held[e.pointerId];
    if (h.lane !== undefined) { laneEls[h.lane].classList.remove('on'); key('keyup', LANES[h.lane]); return; }
    var dx = e.clientX - h.x, dy = e.clientY - h.y, ad = Math.max(Math.abs(dx), Math.abs(dy));
    if (ad < 24) tap(K.enter);
    else if (Math.abs(dy) > Math.abs(dx)) tap(dy < 0 ? K.down : K.up);   // swipe up = next item (list scrolls up)
    else tap(dx < 0 ? K.left : K.right);
  }
  ui.addEventListener('pointerup', end); ui.addEventListener('pointercancel', end);
  ui.querySelector('.back').addEventListener('click', function () { tap(K.esc); });
  ui.querySelector('.pause').addEventListener('click', function () { tap(K.enter); });
})();
