/* LTB Retro Bowl Mod: one press is one press, and nothing in the way.
 *
 * 1. Presses. A button moves a little when it is pushed, a finger slides a
 *    little, and a page can redraw between the push and the lift. In all
 *    three cases the browser throws the press away, and it has to be made
 *    twice. Here the button that was pushed is remembered, and pressed when
 *    the browser is not going to do it. A press made on a page that was
 *    already on its way out is dropped, so an impatient second tap never
 *    lands on whatever took that button's place.
 * 2. Presses on the game's own drawn screens. The game only looks at the mouse
 *    or finger once per picture, so a quick tap that starts and ends between
 *    two pictures was never seen. Each push and each lift now waits its turn
 *    until the game has looked.
 * 3. Questions to the graphics card. The game asks it for two of its own
 *    settings on every frame, and waits for the answer. Both are only ever
 *    changed by the game itself, so they are remembered instead. */
(function (root) {
  'use strict';
  var doc = root.document, stats = {saved: 0, dropped: 0, asked: 0, known: 0, gl: 'on'};
  root.LTBSmooth = {stats: stats, frame: frame, quiet: quiet};

  // ---- 1. Presses --------------------------------------------------------------------
  var PRESS = 'button,.rbc-ui-btn,.rbc-ui-card,.rbc-ui-tap,.rbc-ui-tri,[data-journey]', OWN = 'input,select,textarea,label,a[href],[contenteditable]';
  var SLIDE = 20, before = null, down = null, swallow = null, last = -1e9, page = {token: null, since: 0, tabs: new Set(), before: new Set()};
  function now() { return root.performance.now(); }
  function button(node) {
    if (!node || !node.closest || node.closest(OWN)) return null;
    var el = node.closest(PRESS);
    return el && el.closest('.rbc-ui-screen,#rbc-home') ? el : null;
  }
  function label(el) { return (el.getAttribute('aria-label') || el.textContent || '').trim(); }
  function off(el) { return el.disabled || el.getAttribute('aria-disabled') === 'true' || el.classList.contains('rbc-ui-off'); }
  // Which page is up, for "was this press meant for it?". A new week counts as a new page.
  function token() {
    var H = root.RBC27Journey, id = H && H.current && H.current();
    if (!id) return null;
    try { var m = root.RBC27Career.master(); return id + '|' + m.gmlyear + '|' + m.gmlweek; } catch (_) { return id; }
  }
  function tabs() {
    var o = doc.getElementById('rbc-journey'), out = new Set();
    if (o) o.querySelectorAll('.j-destination').forEach(function (b) { out.add(b.getAttribute('style') + label(b)); });
    return out;
  }
  // Once per picture: remember what the player can see from now on.
  function frame() {
    var t = token();
    if (t === page.token) return;
    page = {token: t, since: now(), tabs: tabs(), before: page.tabs};
    if (t && root.LTBSpeed && root.LTBSpeed.warm) try { root.LTBSpeed.warm(root.RBC27Career.master()); } catch (_) {}
  }
  function stale(e, el) {
    var t = token(), seen = t === page.token;
    if (!t || !page.token) return false;
    // The second half of a double tap: same spot, a moment later, on another page.
    var again = before && t !== before.token && e.timeStamp - before.at < 350 && Math.hypot(e.clientX - before.x, e.clientY - before.y) < 30;
    if (again && el.hasAttribute('data-back')) return false; // going back twice is meant
    if (!again && seen && e.timeStamp >= page.since) return false;
    // The bar along the bottom stays put, so a quick second tab press is meant.
    if (el.classList.contains('j-destination') && (seen ? page.before : page.tabs).has(el.getAttribute('style') + label(el))) return false;
    return true;
  }
  root.addEventListener('pointerdown', function (e) {
    swallow = null; down = null; last = now();
    if (!e.isTrusted || e.isPrimary === false || e.button) return;
    var el = button(e.target);
    if (!el) return;
    down = {el: el, id: e.pointerId, x: e.clientX, y: e.clientY, box: el.getBoundingClientRect(), label: label(el), token: token(), stale: stale(e, el)};
  }, true);
  root.addEventListener('pointercancel', function () { down = null; }, true);
  root.addEventListener('pointerup', function (e) {
    var d = down;
    down = null; last = now();
    if (!d || e.pointerId !== d.id) return;
    if (!d.stale) before = {at: e.timeStamp, x: e.clientX, y: e.clientY, token: d.token};
    if (d.stale) { stats.dropped++; swallow = e.timeStamp; return; }
    var moved = Math.hypot(e.clientX - d.x, e.clientY - d.y), touch = e.pointerType !== 'mouse';
    // A finger always reports the button it started on, so only trust that for a still one.
    var under = touch ? d.el : button(e.target);
    if (d.el.isConnected && under === d.el && (!touch || moved < 5)) return; // the browser's own click is on its way
    var b = d.box, near = moved <= SLIDE || (e.clientX >= b.left - 6 && e.clientX <= b.right + 6 && e.clientY >= b.top - 6 && e.clientY <= b.bottom + 6);
    if (!near) return; // slid off on purpose
    var el = d.el;
    if (!el.isConnected) {
      // Redrawn under the finger: the same button on the same page, or nothing.
      el = token() === d.token ? button(doc.elementFromPoint(d.x, d.y)) : null;
      if (!el || label(el) !== d.label) return;
    }
    if (off(el)) return;
    swallow = e.timeStamp;
    stats.saved++;
    try { root.RBC27UI.click(); } catch (_) {}
    el.click();
  }, true);
  root.addEventListener('click', function (e) {
    if (swallow === null || !e.isTrusted || !e.detail) return;
    var late = e.timeStamp - swallow;
    swallow = null;
    if (late > 600) return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  // Has the player left the screen alone for this long?
  function quiet(ms) { return !down && now() - last >= ms; }

  // ---- 2. Presses on the drawn screens -----------------------------------------------------
  // The game's own handler for a push, a slide and a lift, and one look of the game.
  var handle = root._Dg, look = root._EE3, looks = 0, changed = -1, line = [], late = 0;
  function kind(e) { return /down$/i.test(e.type) ? 1 : /up$|cancel$|out$/i.test(e.type) ? 2 : 0; }
  function give(e) {
    var k = kind(e);
    if (k) changed = looks;
    handle(e);
  }
  function next(all) {
    while (line.length && (all || !kind(line[0]) || changed < looks)) give(line.shift());
    if (!line.length && late) { root.clearTimeout(late); late = 0; }
  }
  if (typeof handle === 'function' && typeof look === 'function') {
    var pushed = false;
    root._Dg = function (e) {
      var k = kind(e);
      // Only a lift that ends a push matters: a mouse just leaving the picture does not.
      if (k === 2 && !pushed) return handle(e);
      if (k) pushed = k === 1;
      if (!line.length && (!k || changed < looks)) return give(e);
      if (line.length > 60) next(true);
      line.push(e);
      stats.waited = (stats.waited || 0) + (k === 2 ? 1 : 0);
      if (e.preventDefault) e.preventDefault();
      // The game is standing still: do not hold on to it for ever.
      if (!late) late = root.setTimeout(function () { late = 0; next(true); }, 1500);
    };
    root._EE3 = function () {
      next(false);
      try { return look.apply(this, arguments); } finally { looks++; }
    };
  }

  // Before the snap, the game ignores a press that starts on the scoreboard along
  // the bottom. It took that to begin 250 down on a screen 270 high. In a taller
  // window (a tablet, or half a monitor) the screen is up to 380 high, and the
  // whole bottom third of the field did nothing.
  root.addEventListener('load', function () {
    var ballStep = root.gml_Script_s_update_ball;
    if (typeof ballStep !== 'function') return;
    root.gml_Script_s_update_ball = function (ball) {
      try {
        if (ball && ball.gmltouch_starty === -1 && Number(ball.gmlstate) === 0 && root.mouse_check_button(1)) {
          var y = Number(root.device_mouse_y_to_gui(0)), tall = Number(root.display_get_gui_height());
          if (y >= 250 && y < tall - 20) ball.gmltouch_starty = 249;
        }
      } catch (_) {}
      return ballStep.apply(this, arguments);
    };
  });

  // ---- 3. Questions to the graphics card -------------------------------------------------
  var DEPTH = 0x0B72, COLOR = 0x0C23, contexts = new WeakMap(), check = 40;
  function of(gl) {
    var k = contexts.get(gl);
    if (!k) {
      contexts.set(gl, k = {depth: null, color: null});
      // A lost picture starts again from the card's own settings.
      if (gl.canvas && gl.canvas.addEventListener) ['webglcontextlost', 'webglcontextrestored'].forEach(function (t) { gl.canvas.addEventListener(t, function () { k.depth = k.color = null; }); });
    }
    return k;
  }
  [root.WebGLRenderingContext, root.WebGL2RenderingContext].forEach(function (T) {
    if (!T) return;
    var p = T.prototype, ask = p.getParameter, depth = p.depthMask, color = p.colorMask;
    if (!ask || !depth || !color) return;
    p.depthMask = function (v) { of(this).depth = !!v; return depth.call(this, v); };
    p.colorMask = function (r, g, b, a) { of(this).color = [!!r, !!g, !!b, !!a]; return color.call(this, r, g, b, a); };
    p.getParameter = function (n) {
      if ((n !== DEPTH && n !== COLOR) || stats.gl !== 'on') return ask.call(this, n);
      var k = of(this), v = n === DEPTH ? k.depth : k.color;
      if (v === null || check > 0) {
        var real = ask.call(this, n);
        stats.asked++;
        if (real === null) return real;
        if (v !== null && String(real) !== String(v)) { stats.gl = 'off: different answer'; return real; }
        if (v !== null) check--;
        if (n === DEPTH) k.depth = !!real; else k.color = [!!real[0], !!real[1], !!real[2], !!real[3]];
        return real;
      }
      stats.known++;
      return n === DEPTH ? v : v.slice();
    };
  });
})(window);
