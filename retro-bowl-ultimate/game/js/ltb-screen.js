/* LTB Retro Bowl Mod: no more base game menus flashing behind My Career.
 *
 * My Career draws its own screens over the original game. Between two of
 * them (a week ending, a game finishing, a save loading) the old hub used to
 * show for a moment. This runs straight after every game frame, before the
 * browser paints it: when the old hub or new-career form would be visible, a
 * plain career-coloured screen covers it in that same frame and the career
 * hub is asked back at once. It gives up after a few seconds, so a screen it
 * does not know can never lock anyone out.
 *
 * The second half fits text. Career pages measure their own labels
 * (H.ui.text); every other web screen (recruiting, visits, league, coach
 * pages, menus) is measured here as it is drawn. Text wider than its box or
 * button is made smaller, or put on two lines when there is room. */
(function (root) {
  'use strict';
  var C = root.RBC27Career, H = root.RBC27Journey, UI = root.RBC27UI, doc = root.document;
  if (!C || !H || !UI || !doc) return;
  var waiting = new Map();
  if (doc.body && root.MutationObserver) fitting();
  else doc.addEventListener('DOMContentLoaded', fitting);
  var LIMIT = 4000, el = null, since = 0, asked = 0, log = [];

  function shown(n) { return n.offsetWidth > 0 && n.offsetHeight > 0 && root.getComputedStyle(n).visibility !== 'hidden'; }
  // True when a base game screen that My Career replaces is on the canvas.
  function base() {
    if (!root.global || !root.room_get_name || H.current()) return false;
    var name = root.room_get_name(C.room());
    if (name !== 'rm_home' && name !== 'rm_details' && name !== 'rm_exhibition' && name !== 'rm_exhibition_postmatch') return false;
    var home = root.RBC27Home && root.RBC27Home.state;
    if (home && (home.visible || home.away)) return false;
    if (!C.fullAllowed() || C.onlineBusy() || !C.inCareerSave()) return false;
    if (/exhibition/.test(name)) {
      var S = root.RBC27CareerStart;
      if (!root.global.rbCareerHS && !(S && S.practice && S.practice())) return false;
    }
    return !(root.GetWithArray(root.YYASSET_REF(0x4f)) || []).length;
  }
  function covered() {
    var list = doc.querySelectorAll('.rbc-ui-screen');
    for (var i = 0; i < list.length; i++) if (shown(list[i])) return true;
    return false;
  }
  function mount() {
    el = doc.createElement('div');
    el.id = 'ltb-curtain';
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:fixed;inset:0;display:none;z-index:99990;align-items:center;justify-content:center;background:var(--rbc-ui-fill,#392751);overflow:hidden';
    // The bars every career screen has, so the change of page looks like one screen.
    el.innerHTML = '<div style="position:relative;width:' + UI.gp(480) + ';height:' + UI.gp(270) + '">' +
      '<div style="position:absolute;' + UI.at(0, 0, 480, 28) + ';background:var(--j-head,#241934)"></div>' +
      '<div style="position:absolute;' + UI.at(0, 28, 480, 1) + ';background:var(--j-rule,#796093)"></div>' +
      '<div style="position:absolute;' + UI.at(0, 235, 480, 35) + ';background:var(--j-head,#241934)"></div></div>';
    doc.body.appendChild(el);
  }
  function hide() {
    if (!since) return;
    log.push({ms: Math.round(root.performance.now() - since), end: H.current() || root.room_get_name(C.room())});
    if (log.length > 60) log.shift();
    since = 0;
    if (el) el.style.display = 'none';
  }
  function step() {
    if (waiting.size) flush();
    if (root.LTBSmooth) root.LTBSmooth.frame();
    var need = false, now = root.performance.now();
    try { need = base() && !covered(); } catch (_) {}
    if (!need) return hide();
    if (!since) {
      since = now; asked = now;
      if (!el) mount();
      try { H.ui.paint(el, H.context()); } catch (_) {}
      el.style.display = 'flex';
      return;
    }
    if (now - since > LIMIT) { if (el) el.style.display = 'none'; return; }
    if (now - asked > 30) {
      asked = now;
      try { H.returnToHub(); } catch (e) { C.warn('hub return', e); }
    }
  }
  // The engine asks for every frame through requestAnimFrame, so a wrapped
  // callback runs after the game has drawn and before the browser paints.
  //
  // Behind a career page or the main menu the game kept drawing its own hidden
  // screen, sixty times a second. It now does that six to ten times a second:
  // it still runs, so nothing that waits for it is held up, but the page in
  // front gets the time. A change of room draws normally for a moment.
  var native = root.requestAnimFrame, EVERY = 8, turn = 0, place = null, moved = 0, rested = 0;
  function hidden() {
    if (root._mM !== true || typeof root.draw_enable_drawevent !== 'function' || !root.global) return false;
    var r = C.room(), now = root.performance.now();
    if (r !== place) { place = r; moved = now; }
    if (now - moved < 700) return false;
    if (cover && !solid(cover)) cover = null;
    if (cover) return true;
    if (now - looked < 160) return false;
    looked = now;
    if (root.room_get_name(r) === 'rm_match') return false; // a page over a live game is there for a moment only
    var list = doc.querySelectorAll('.rbc-ui-screen,#rbc-home');
    for (var i = 0; i < list.length; i++) if (solid(list[i])) { cover = list[i]; return true; }
    return false;
  }
  // A page that fills the window and cannot be seen through.
  var cover = null, looked = 0, fills = new WeakMap();
  function solid(n) {
    if (!n.isConnected || !n.offsetWidth || n.style.visibility === 'hidden' || n.offsetWidth < root.innerWidth - 2 || n.offsetHeight < root.innerHeight - 2) return false;
    if (!fills.has(n)) { var c = root.getComputedStyle(n), m = /^rgba?\(([^)]+)\)/.exec(c.backgroundColor); fills.set(n, !!m && (m[1].split(',').length < 4 || +m[1].split(',')[3] === 1) && +c.opacity === 1); }
    return fills.get(n);
  }

  // Covered, the picture does not have to be put on the screen either.
  var picture = null, away = false;
  function curtain(on) {
    if (on === away) return;
    if (!picture || !picture.isConnected) picture = doc.getElementById('canvas');
    if (picture) { picture.style.visibility = on ? 'hidden' : ''; away = on; }
  }
  if (typeof native === 'function') root.requestAnimFrame = function (fn) {
    return native.call(root, function (t) {
      var rest = false, over = false;
      try { over = hidden(); rest = over && ++turn % EVERY !== 0; } catch (_) {}
      curtain(over);
      if (rest) { rested++; root.draw_enable_drawevent(false); }
      try { fn(t); } finally { if (rest) root.draw_enable_drawevent(true); step(); }
    });
  };
  // And once per screen refresh, for pages that close between two game frames.
  (function loop() { if (away) try { curtain(hidden()); } catch (_) { curtain(false); } step(); root.requestAnimationFrame(loop); })();

  // ---- Text that fits --------------------------------------------------------------
  function fitting() {
    new root.MutationObserver(function (list) {
      list.forEach(function (m) {
        var n = m.target.nodeType === 1 ? m.target : m.target.parentElement, sc = n && n.closest('.rbc-ui-screen');
        if (!sc || sc.id === 'rbc-journey') return;
        if (n === sc || !waiting.has(sc)) waiting.set(sc, n === sc ? sc : waiting.get(sc) || n);
        else if (waiting.get(sc) !== n) waiting.set(sc, sc);
      });
      flush();
    }).observe(doc.body, {childList: true, subtree: true, characterData: true});
  }
  function flush() {
    waiting.forEach(function (n, sc) {
      if (!sc.isConnected) return waiting.delete(sc);
      if (!sc.offsetWidth) return; // not on screen yet: measured when it is
      waiting.delete(sc);
      try { fit(n.isConnected ? n : sc, sc); } catch (e) { C.warn('text fit', e); }
    });
  }
  // The box a piece of text must stay in: the nearest button, pill or clipping box.
  function holder(el, stop) {
    for (var n = el; n && n !== stop; n = n.parentElement) {
      if (n.matches('button,.rbc-ui-btn,.rbc-ui-pill,.rbc-ui-card')) return n;
      var o = root.getComputedStyle(n).overflowX;
      if (o === 'hidden' || o === 'clip') return n;
      if (o !== 'visible') return null; // it scrolls
    }
    return null;
  }
  function fit(scope, sc) {
    var stage = sc.querySelector('.rbc-ui-stage'), box = (stage || sc).getBoundingClientRect();
    var gp = parseFloat(root.getComputedStyle(stage || sc).getPropertyValue('--rbc-gp')) || box.width / 480;
    if (stage) gp = box.width / 480;
    var groups = new Map(), walk = doc.createTreeWalker(scope, root.NodeFilter.SHOW_TEXT), n;
    while ((n = walk.nextNode())) {
      if (!n.nodeValue.trim()) continue;
      var el = n.parentElement;
      if (!el || !el.offsetWidth || el.closest('script,style,select,option,.rbc-ui-stars')) continue;
      var h = holder(el, stage || sc);
      if (!h) continue;
      var r = doc.createRange();
      r.selectNodeContents(n);
      var b = r.getBoundingClientRect();
      if (!b.width) continue;
      var g = groups.get(h) || {l: Infinity, r: -Infinity, els: new Set()};
      g.l = Math.min(g.l, b.left); g.r = Math.max(g.r, b.right); g.els.add(el);
      groups.set(h, g);
    }
    var jobs = [];
    groups.forEach(function (g, h) {
      var q = h.getBoundingClientRect(), pad = h.matches('button,.rbc-ui-btn,.rbc-ui-pill') && !h.matches('.j-quiet') ? 3.5 * gp : 0;
      var room = q.width - pad * 2, need = g.r - g.l;
      var over = Math.max(need - room, q.left + pad - g.l, g.r - (q.right - pad));
      if (over < .6 * gp || room < 4 * gp) return;
      // Text that starts part way across can only use what is left of its box.
      var centred = Math.abs((g.l + g.r) / 2 - (q.left + q.right) / 2) < 2 * gp;
      var k = Math.max(.45, Math.min(1, (centred ? room : Math.max(room * .3, q.right - pad - Math.max(g.l, q.left + pad))) / need));
      if (k >= .995) return;
      g.els.forEach(function (el) { jobs.push({el: el, h: h, k: k, size: parseFloat(root.getComputedStyle(el).fontSize) / gp, one: g.els.size === 1, tall: q.height / gp}); });
    });
    jobs.forEach(function (j) {
      var size = j.size * j.k, el = j.el;
      if (j.one && size < 6.2 && j.tall >= 17 && /\S\s+\S/.test(el.textContent)) {
        size = Math.min(j.size, Math.max(6, j.size * Math.min(1, j.k * 1.8)));
        el.style.whiteSpace = 'normal';
        el.style.textAlign = 'center';
        el.style.lineHeight = '1.25';
      }
      el.style.fontSize = UI.gp(Math.max(4.6, size).toFixed(2));
    });
  }
  if (root.LTBSpeed && root.LTBSpeed.hub) root.LTBSpeed.linked = root.LTBSpeed.hub();
  root.LTBScreen = {rested: function () { return rested; }, fit: fit, step: step, log: log, base: base, covered: covered};
})(typeof window !== 'undefined' ? window : globalThis);
