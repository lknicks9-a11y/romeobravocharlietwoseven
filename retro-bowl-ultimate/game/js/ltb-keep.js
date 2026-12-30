/* LTB Retro Bowl Mod: keeps a copy of your saves on your PC.
 *
 * Browsers can throw their storage away (the preview pane in the Claude app
 * does it every time the app closes). When the game runs from serve.js, each
 * save is also written to the "saves" folder next to it, and put back at
 * start-up if the browser no longer has it or has an older one. Anywhere
 * else (no serve.js) this file does nothing.
 * Two notes are kept per save until the folder has caught up: "newer" (this
 * browser has a later one than the folder) and "gone" (it was deleted here).
 * Without them, closing the page right after a save or a delete left the old
 * copy in the folder, to come back another day. */
(function (root) {
  'use strict';
  var S = root.RBSaveStorage, URL_ = '/__ltb/saves', MARK = 'ltb-keep:', LOCAL = 'local.json';
  if (!S || !S.boot || !root.fetch || !/^(localhost|127\.0\.0\.1)$/.test(root.location.hostname)) return;
  var on = false, timers = {}, lastLocal = '', head = {'X-LTB': '1'}, NEWER = MARK + 'newer:', GONE = MARK + 'gone:', busy = {};
  var KEEP = /^(rbc27-career-hs|rbc27-career-new|rbc27-ultimate-save-slot|rbc27-save-slot|rbc27-career-menu-colors|rbc27-trophy-room|ltb-(?!keep:|test))/;

  function get(k) { try { return root.localStorage.getItem(k); } catch (_) { return null; } }
  function put(k, v) { try { if (v === null) root.localStorage.removeItem(k); else root.localStorage.setItem(k, v); } catch (_) {} }
  function pack(text) { return new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(); }
  function unpack(res) { return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).text(); }
  function send(name, text) {
    return pack(text).then(function (bytes) { return fetch(URL_ + '/' + name, {method: 'PUT', headers: head, body: bytes}); })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(Error('disk copy ' + r.status)); })
      .then(function (r) { put(MARK + name, r.id); });
  }
  // One thing at a time per save, so a delete always lands after the copy before it.
  function turn(name, go) { return busy[name] = (busy[name] || Promise.resolve()).then(go).catch(function (e) { console.warn('[LTB saves]', e); }); }
  function later(name, ms) {
    clearTimeout(timers[name]);
    put(NEWER + name, '1'); put(GONE + name, null);
    timers[name] = setTimeout(function () {
      turn(name, function () {
        if (!S.has(name)) return;
        var text = S.read(name);
        return send(name, text).then(function () { if (S.has(name) && S.read(name) === text) put(NEWER + name, null); });
      });
    }, ms);
  }
  function discard(name) {
    clearTimeout(timers[name]);
    put(NEWER + name, null); put(MARK + name, null); put(GONE + name, '1');
    turn(name, function () {
      if (get(GONE + name) !== '1') return; // a new one was started in this slot meanwhile
      return fetch(URL_ + '/' + name, {method: 'DELETE', headers: head, keepalive: true}).then(function (r) { if (r.ok && get(GONE + name) === '1') put(GONE + name, null); });
    });
  }
  // The high school season and a few settings live in localStorage.
  function local() {
    var out = {};
    try { Object.keys(root.localStorage).sort().forEach(function (k) { if (KEEP.test(k)) out[k] = get(k); }); } catch (_) {}
    return JSON.stringify(out);
  }
  function sync() {
    var now = local();
    if (now === lastLocal) return;
    lastLocal = now;
    send(LOCAL, now).catch(function () { lastLocal = ''; });
  }
  function restore() {
    return fetch(URL_, {headers: head}).then(function (r) { return r.ok ? r.json() : null; }).then(function (list) {
      if (!Array.isArray(list)) return;
      on = true;
      var disk = {};
      list.forEach(function (f) { disk[f.name] = f; });
      return Promise.all(list.filter(function (f) { return f.name === LOCAL || S.isSaveFile(f.name); }).map(function (f) {
        if (f.name !== LOCAL && get(GONE + f.name) === '1' && !S.has(f.name)) { discard(f.name); return; }
        var mine = f.name === LOCAL ? get(MARK + LOCAL) : S.has(f.name) && (get(MARK + f.name) || 'unknown');
        if (mine && (mine === f.id || mine === 'unknown')) return;
        return fetch(URL_ + '/' + f.name, {headers: head}).then(function (r) { return r.ok ? unpack(r) : null; }).then(function (text) {
          if (text == null) return;
          if (f.name === LOCAL) { var v = JSON.parse(text); Object.keys(v).forEach(function (k) { if (KEEP.test(k)) put(k, v[k]); }); }
          else if (S.isSaveFile(f.name)) write.call(S, f.name, text);
          put(MARK + f.name, f.id);
          console.info('[LTB saves] Restored ' + f.name + ' from this PC.');
        });
      })).then(function () {
        // A save this browser has and the folder does not (or an unknown one) is copied out.
        ['', 2, 3, 4, 5, 6, 7, 8, 9, 10].forEach(function (n) {
          var name = 'savedata' + n + '.ini';
          if (S.has(name) && (!disk[name] || !get(MARK + name) || get(NEWER + name) === '1')) later(name, 4000);
        });
        setInterval(sync, 4000);
        root.addEventListener('pagehide', sync);
      });
    }).catch(function (e) { console.warn('[LTB saves]', e); });
  }
  var boot = S.boot, write = S.write, remove = S.deleteFile;
  S.boot = function () {
    var self = this, args = arguments;
    return boot.apply(self, args).then(function (ok) { return ok === false ? ok : restore().then(function () { return ok; }); });
  };
  S.write = function (name) {
    var ok = write.apply(this, arguments);
    if (ok && on && !/^backup_/i.test(name)) later(name, 1500);
    return ok;
  };
  S.deleteFile = function (name) {
    var result = remove.apply(this, arguments);
    if (on && !/^backup_/i.test(name)) discard(name);
    return result;
  };
  // Game logs (js/ltb-stats.js) are kept the same way, and read when needed.
  root.LTBKeep = {on: function () { return on; }, sync: sync, put: send,
    get: function (name) { return fetch(URL_ + '/' + name, {headers: head}).then(function (r) { return r.ok ? unpack(r) : null; }); }};
})(typeof window !== 'undefined' ? window : globalThis);
