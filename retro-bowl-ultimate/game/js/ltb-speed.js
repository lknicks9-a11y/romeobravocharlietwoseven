/* LTB Retro Bowl Mod: faster saving.
 *
 * A career save is about 20 MB of text, and the game saves several times in
 * a row when a week ends or a game finishes. Every one of those saves
 *   1. read the whole file back and took it apart letter by letter,
 *   2. turned all 3,300 teams, fixtures and players into text again, and
 *   3. compressed the result on the thread that draws the game.
 * Together that froze the game for one to two seconds, every week.
 *
 * What gets saved is exactly the same. This only stops repeated work:
 *   1. the opened save is kept, and used again while the stored text is still
 *      the very same text;
 *   2. a record's text is kept, and used again while every value in it is
 *      still the same; one that did change is written by a quicker encoder
 *      that has to give the very same text as the game's own;
 *   3. compression runs on a background thread, once that has been tried out
 *      and checked. If it is not there or fails, the normal way is used;
 *   4. three lookups the game makes half a million times a week go straight to
 *      the answer instead of searching from the top. */
(function (root) {
  'use strict';
  var stats = {reused: 0, read: 0, same: 0, wrote: 0, worker: 'off', packed: 0}, store = root.RBSaveStorage;
  root.LTBSpeed = {stats: stats, drop: function () { kept = null; }, kept: function () { return kept; }};

  // ---- 1. The opened save ------------------------------------------------------------
  var open = root.ini_open, close = root.ini_close, kept = null, now = null;
  if (typeof open === 'function' && typeof close === 'function' && store && '_sO' in root) {
    root.ini_open = function (name) {
      name = String(name);
      if (root._sO) root.ini_close();
      var text = store.isSaveFile(name) && store.has(name) ? store.read(name) : null, k = kept;
      if (text !== null && k && k.name === name && k.text === text) {
        stats.reused++;
        root._sO = k.ini;
        now = k; kept = null; // written to from here on: not a copy of the file any more
        return;
      }
      if (k && k.name === name) kept = null;
      if (text !== null) stats.read++;
      open.apply(this, arguments);
      now = text !== null && root._sO ? {name: name, ini: root._sO, text: text} : null;
    };
    root.ini_close = function () {
      var ini = root._sO, was = now;
      now = null;
      if (!ini || !was || was.ini !== ini) return close.apply(this, arguments);
      // Only read from: nothing to write, so no need to build the text again.
      if (ini._g83 === false) { root._sO = null; kept = was; return ''; }
      var text = close.apply(this, arguments);
      // Keep it only if the store really took this text.
      if (store.has(was.name) && store.read(was.name) === text) kept = {name: was.name, ini: ini, text: store.read(was.name)};
      return text;
    };
  }

  // ---- 2. Records ------------------------------------------------------------------------
  // The game's record format: 403, the number of pairs, then each key and value
  // as a type, a length and the bytes, all shown as hex digits.
  var room = new Uint8Array(1 << 18), view = new DataView(room.buffer), ascii = new TextEncoder(), plainText = null, digits = null, trust = 80, turn = 0;
  function hex(n) {
    if (!digits) {
      // Two digits at a time, in the same letters the game uses.
      digits = new Uint16Array(256);
      var d = root._6M2 || '0123456789ABCDEF', two = new Uint8Array(digits.buffer);
      for (var i = 0; i < 256; i++) { two[2 * i] = String(d[i >> 4]).charCodeAt(0); two[2 * i + 1] = String(d[i & 15]).charCodeAt(0); }
      plainText = new TextDecoder('latin1');
    }
    var out = new Uint16Array(n);
    for (var k = 0; k < n; k++) out[k] = digits[room[k]];
    return plainText.decode(out);
  }
  function quick(map) {
    var at = 8, names = map._dl, REAL = root._hy3, TEXT = root._iy3, BOOL = root._uy3;
    if (!(REAL >= 0 && TEXT >= 0 && BOOL >= 0) || REAL === TEXT || TEXT === BOOL) return null;
    function put(v) {
      if (typeof v === 'string') {
        if (at + 8 + 3 * v.length > room.length) { var more = new Uint8Array(2 * (at + 8 + 3 * v.length)); more.set(room.subarray(0, at)); room = more; view = new DataView(room.buffer); }
        var r = ascii.encodeInto(v, room.subarray(at + 8));
        if (r.written !== v.length) return false; // accents and symbols: leave it to the game
        view.setUint32(at, TEXT, true); view.setUint32(at + 4, v.length, true);
        at += 8 + v.length;
        return true;
      }
      if (typeof v !== 'number' && typeof v !== 'boolean') return false;
      if (at + 12 > room.length) return false;
      view.setUint32(at, typeof v === 'number' ? REAL : BOOL, true); view.setFloat64(at + 4, Number(v), true);
      at += 12;
      return true;
    }
    view.setUint32(0, 403, true); view.setUint32(4, map.size, true);
    for (var pair of map) if (!put(names && names.has(pair[0]) ? names.get(pair[0]) : pair[0]) || !put(pair[1])) return null;
    return hex(at);
  }
  function write(map, own) {
    var text = trust >= 0 ? quick(map) : null;
    if (text === null) return own();
    // It earns its place: checked against the game's own on the first records, then now and again.
    if (trust > 0 || ++turn % 500 === 0) {
      var real = own();
      if (real !== text) { trust = -1; stats.encoder = 'off: different text'; console.warn('[LTB] quick encoder switched off'); return real; }
      if (trust > 0) trust--;
    }
    stats.quick++;
    return text;
  }
  stats.quick = 0;
  var encode = root.ds_map_write, texts = new WeakMap();
  if (typeof encode === 'function') {
    root.ds_map_write = function (id) {
      var map = null;
      try { map = root._c7._E5(root.yyGetInt32(id)); } catch (_) {}
      if (!(map instanceof Map)) return encode.apply(this, arguments);
      var was = texts.get(map), n = 0, same = !!was && was.list.length === 2 * map.size, plain = true, list = same ? was.list : null, pair;
      if (same) for (pair of map) {
        if (!Object.is(pair[0], list[n]) || !Object.is(pair[1], list[n + 1])) { same = false; break; }
        n += 2;
      }
      if (same) { stats.same++; return was.text; }
      list = [];
      for (pair of map) {
        // A value that can change from the inside is never remembered.
        if (pair[1] !== null && (typeof pair[1] === 'object' || typeof pair[1] === 'function')) { plain = false; break; }
        list.push(pair[0], pair[1]);
      }
      var self = this, args = arguments, text = plain ? write(map, function () { return encode.apply(self, args); }) : encode.apply(this, arguments);
      stats.wrote++;
      if (plain) texts.set(map, {list: list, text: text}); else texts.delete(map);
      return text;
    };
    root.LTBSpeed.encode = encode;
  }

  // The first save after opening a career has every record to write. That is
  // done a little at a time while nothing is pressed, so it never shows.
  var LISTS = ['teamlist', 'fixturelist', 'schedule', 'roster', 'freeagentlist', 'draftlist', 'tradelist', 'hirelist', 'storelist', 'stafflist', 'hoflist', 'rbhistorylist', 'history', 'records', 'achievements', 'playoffs', 'list_news_dyn'];
  var job = null, ready = new WeakSet();
  function warmUp(m) {
    if (!m || job || ready.has(m) || typeof encode !== 'function') return;
    job = {m: m, list: 0, at: 0, from: root.performance.now()};
    root.setTimeout(slice, 60);
  }
  function slice() {
    var j = job, t = root.performance.now(), n = 0;
    if (!j) return;
    try {
      if (root.LTBSmooth && !root.LTBSmooth.quiet(250)) return void root.setTimeout(slice, 120);
      while (j.list < LISTS.length && root.performance.now() - t < 6) {
        var l = j.m['gml' + LISTS[j.list]];
        if (l === undefined || !root.ds_exists(l, 2) || j.at >= root.ds_list_size(l)) { j.list++; j.at = 0; continue; }
        for (n = 0; n < 4 && j.at < root.ds_list_size(l); n++) { var id = root.ds_list_find_value(l, j.at++); if (root.ds_exists(id, 1)) root.ds_map_write(id); }
      }
    } catch (e) { stats.warm = 'stopped: ' + e; ready.add(j.m); job = null; return; }
    if (j.list >= LISTS.length) { stats.warm = Math.round(root.performance.now() - j.from) + ' ms'; ready.add(j.m); job = null; return; }
    root.setTimeout(slice, 20);
  }
  root.LTBSpeed.warm = warmUp;
  root.LTBSpeed.warming = function () { return !!job; };

  // ---- 4. Two lookups ----------------------------------------------------------------------
  // The conference with a number, and the team with a number. A remembered
  // place is checked before it is used, and the game's own search is the backup.
  var spots = new WeakMap(), find = root.gml_Script_s_get_struct_in_array_by_uid, team = root.gml_Script_s_get_team_by_id;
  if (typeof find === 'function') root.gml_Script_s_get_struct_in_array_by_uid = function (inst, other, list, uid) {
    if (Array.isArray(list) && (typeof uid === 'string' || typeof uid === 'number')) {
      var known = spots.get(list), key = String(uid), i;
      if (!known || known.n !== list.length) spots.set(list, known = {n: list.length, at: new Map()});
      i = known.at.get(key);
      if (i !== undefined) { try { if (root.yyfequal(root.yyInst(inst, other, list[i]).gmluid, uid)) return list[i]; } catch (_) {} known.at.delete(key); }
      var hit = find.apply(this, arguments);
      if (hit !== -4 && (i = list.indexOf(hit)) >= 0) known.at.set(key, i);
      return hit;
    }
    return find.apply(this, arguments);
  };
  // Every team of one level, in list order: look each conference up once, not once a team.
  var level = root.gml_Script_s_get_team_list_by_tier;
  if (typeof level === 'function') root.gml_Script_s_get_team_list_by_tier = function (inst, other, tier) {
    try {
      var m = root.yyInst(inst, other, root.YYASSET_REF(0x62)), of = new Map(), out = root.__yy_gml_array_create([]), n = root.ds_list_size(m.gmlteamlist);
      for (var i = 0; i < n; i++) {
        var t = root.ds_list_find_value(m.gmlteamlist, i), conf = root.ds_map_find_value(t, 'conference'), in_ = of.get(conf);
        if (in_ === undefined) of.set(conf, in_ = !!root.yyfequal(root.gml_Script_s_get_subdivision(inst, other, t), tier));
        if (in_) out.push(t);
      }
      return out;
    } catch (_) { return level.apply(this, arguments); }
  };
  if (typeof team === 'function') root.gml_Script_s_get_team_by_id = function (inst, other, uid) {
    var n = Number(uid);
    if (n >= 0 && n < 5000) try {
      // The list is in number order, so the team is nearly always at its own number.
      var m = root.yyInst(inst, other, root.YYASSET_REF(0x62)), t = Number.isInteger(n) && n < root.ds_list_size(m.gmlteamlist) ? root.ds_list_find_value(m.gmlteamlist, n) : undefined;
      if (t !== undefined && root.yyfequal(root.ds_map_find_value(t, 'uid'), uid)) return t;
    } catch (_) {}
    return team.apply(this, arguments);
  };

  // Three more searches through all 900 games of a season, one of them made once
  // for every school. The same games in the same order, looked at directly.
  // Anything that is not plain numbers goes to the game's own version.
  // The games are gathered once per step of the game; their scores are read fresh.
  var gathered = null;
  function games() {
    var m = root.GetWithArray(root.YYASSET_REF(0x62)), keys = Object.keys(m), list, out = [], i, map;
    if (keys.length !== 1 || !root.ds_exists(list = m[keys[0]].gmlschedule, 2)) return null;
    if (gathered && gathered.list === list && gathered.m === m[keys[0]] && gathered.maps.length === root.ds_list_size(list)) return gathered;
    for (i = 0; i < root.ds_list_size(list); i++) {
      map = root._c7._E5(root.yyGetInt32(root.ds_list_find_value(list, i)));
      if (!(map instanceof Map)) return null;
      out.push(map);
    }
    if (!gathered) root.setTimeout(function () { gathered = null; }, 0);
    return gathered = {m: m[keys[0]], list: list, maps: out};
  }
  // A whole number, also when the save keeps it as text ("202"). NaN for anything else.
  function whole(v) { return typeof v === 'number' ? (Number.isInteger(v) ? v : NaN) : typeof v === 'string' && /^\d{1,9}$/.test(v) ? +v : NaN; }
  var net = root.gml_Script_s_get_team_net_points, lastWeek = root.gml_Script_s_get_last_schedule_week, crowd = root.rb_crowd_get_fixture;
  if (typeof net === 'function') root.gml_Script_s_get_team_net_points = function (inst, other, uid) {
    try {
      var id = whole(uid), g = id === id && games(), sum = 0;
      if (g) {
        for (var i = 0; i < g.maps.length; i++) {
          var f = g.maps[i], a = whole(f.get('away_team')), h = whole(f.get('home_team')), as = whole(f.get('away_score')), hs = whole(f.get('home_score'));
          if (a + h + as + hs !== a + h + as + hs) { sum = null; break; }
          stats.direct = (stats.direct || 0) + 1;
          if (as > -1) { if (a === id) sum += as - hs; else if (h === id) sum += hs - as; }
        }
        if (sum !== null) return sum;
      }
    } catch (_) {}
    return net.apply(this, arguments);
  };
  if (typeof lastWeek === 'function') root.gml_Script_s_get_last_schedule_week = function () {
    try {
      var g = games(), top = 0;
      if (g && g.maps.every(function (f) { var w = whole(f.get('week')); if (w > top) top = w; return w === w; })) return top;
    } catch (_) {}
    return lastWeek.apply(this, arguments);
  };
  if (typeof crowd === 'function') root.rb_crowd_get_fixture = function (inst, other, master, home, away) {
    try {
      var o = root.global, g = !o.gmlexhibition && !o.rbCollegeExhibition && master && master.gmlschedule && games();
      if (g && g.m === master) {
        var week = Number(master.gmlweek), a = Number(root.ds_map_find_value(away, 'uid')), h = Number(root.ds_map_find_value(home, 'uid'));
        for (var i = 0; i < g.maps.length; i++) if (Number(g.maps[i].get('away_team')) === a && Number(g.maps[i].get('home_team')) === h && Number(g.maps[i].get('week')) === week) return root.ds_list_find_value(g.list, i);
        return null;
      }
    } catch (_) {}
    return crowd.apply(this, arguments);
  };
  root.LTBSpeed.own = {net: net, last: lastWeek, crowd: crowd};

  // Turning the week saved twice in one step: once half way, after clearing old
  // trade offers, and once at the end. The one at the end is enough.
  // In a career that last save, and the one the hub makes as it opens, become one
  // save that is prepared a little at a time and made as soon as it is ready:
  // within a few seconds, and at once when you leave the page or the hub.
  var week = root.gml_Script_s_do_next_week, offers = root.gml_Script_s_clear_trade_offers, turning = 0, soon = null, jobs2 = [];
  function career() { var C = root.RBC27Career; try { return !!(C && C.fullAllowed() && C.inCareerSave()); } catch (_) { return false; } }
  function place() { try { return root.room_get_name(root.RBC27Career.room()); } catch (_) { return ''; } }
  function saveSoon(m) {
    if (!m) return;
    if (soon) { stats.skipped = (stats.skipped || 0) + 1; return; }
    soon = {m: m, at: root.performance.now(), room: null};
    ready.delete(m); warmUp(m);
    root.setTimeout(watch, 120);
  }
  function saveNow() {
    var s = soon;
    soon = null;
    if (s) { stats.late = (stats.late || 0) + 1; root.gml_Script_s_savegame(s.m, s.m); }
  }
  function run(all) {
    while (jobs2.length) { var j = jobs2.shift(); try { j.go(); } catch (e) { console.warn('[LTB] ' + j.name, e); } if (!all) break; }
  }
  // An error left alone would end the game, so one here only drops the waiting job.
  function watch() { try { check(); } catch (e) { console.warn('[LTB] waiting save', e); try { saveNow(); } catch (_) {} } }
  function check() {
    var now = root.performance.now(), r = place(), S = root.LTBSmooth, long = 0;
    if (soon) {
      if (r === 'rm_home' && !soon.room) soon.room = r;
      long = now - soon.at;
      if ((soon.room && r !== soon.room) || long > 9000) { run(true); saveNow(); }
    } else if (jobs2.length) long = now - jobs2[0].at;
    if (jobs2.length && (long > 6000 || (r === 'rm_home' && (!S || S.quiet(350))))) run(long > 6000);
    else if (soon && !job && !jobs2.length && (!S || S.quiet(350))) saveNow();
    if (soon || jobs2.length) root.setTimeout(watch, 90);
  }
  root.LTBSpeed.later = function (name, go) {
    jobs2 = jobs2.filter(function (j) { return j.name !== name || (j.go(), false); });
    jobs2.push({name: name, go: go, at: root.performance.now()});
    if (!soon && jobs2.length === 1) root.setTimeout(watch, 200);
  };
  var settling = false;
  root.LTBSpeed.career = career;
  root.LTBSpeed.settle = function () {
    if (settling) return;
    settling = true;
    try { run(true); saveNow(); if (root.RBC27Journey && root.RBC27Journey.saveNow) root.RBC27Journey.saveNow(); } finally { settling = false; }
  };
  // Anything that asks "is it safe to leave?" gets the waiting save made first.
  // The game counted a deleted save as one still to be written, and nothing ever
  // ticked it off. After one delete it said "still saving" until the page was
  // loaded again, so no other career could be opened. Each write and each delete
  // is followed here, and done when the browser's storage says it is.
  var unsaved = store && store.unsavedWrites, dead = '', done = {}, followed = {}, gone = {}, names = {};
  function follow(name) {
    var rev = store.revision(name);
    names[name] = true;
    if (!rev || followed[name] === rev) return;
    followed[name] = rev;
    store.confirmed(name, rev).then(function (ok) { if (ok || (gone[name] === rev && !store.error(name))) done[name] = Math.max(done[name] || 0, rev); });
  }
  function waitingFor() {
    if (!unsaved.call(store)) return [];
    return Object.keys(names).filter(function (name) {
      if (!(store.revision(name) > (done[name] || 0))) return false;
      follow(name);
      return true;
    });
  }
  if (typeof unsaved === 'function') {
    for (var slot = 1; slot <= 10; slot++) { var own = 'savedata' + (slot === 1 ? '' : slot) + '.ini'; names[own] = names['backup_' + own] = true; }
    var put = store.write, erase = store.deleteFile;
    store.write = function (name, text, how) {
      // The career in play was deleted or replaced, but the game still has it open: it may not write it back.
      if (dead && how !== 'import' && String(name).replace(/^backup_/, '') === dead) { stats.kept_out = (stats.kept_out || 0) + 1; return true; }
      var ok = put.apply(this, arguments);
      if (ok) follow(String(name));
      return ok;
    };
    store.deleteFile = function (name) {
      var result = erase.apply(this, arguments);
      gone[name] = store.revision(name);
      follow(String(name));
      return result;
    };
    store.unsavedWrites = function () { root.LTBSpeed.settle(); return waitingFor().length > 0; };
  }
  // Make the waiting save and say when everything is stored. False if something could not be.
  root.LTBSpeed.whenSaved = function () {
    root.LTBSpeed.settle();
    var late = new Promise(function (ok) { root.setTimeout(function () { ok(false); }, 20000); });
    function wait() {
      var left = waitingFor();
      if (!left.length) return true;
      return Promise.all(left.map(function (name) { return store.confirmed(name, store.revision(name)); })).then(function () {
        return left.some(function (name) { return store.error(name); }) ? false : wait();
      });
    }
    return Promise.race([Promise.resolve().then(wait), late]);
  };
  // The save in play was deleted or replaced. Forget what was still to be saved of
  // it, and keep it out until the next one is loaded. No name: all is well again.
  root.LTBSpeed.abandon = function (name) {
    dead = name || '';
    if (!dead) return;
    soon = null; job = null; jobs2.length = 0; kept = null;
    if (root.RBC27Journey && root.RBC27Journey.drop) root.RBC27Journey.drop();
  };
  root.LTBSpeed.waiting = function () { return !!soon || jobs2.length > 0; };
  function without(fn, self, args, instead) {
    var save = root.gml_Script_s_savegame;
    root.gml_Script_s_savegame = instead;
    try { return fn.apply(self, args); } finally { root.gml_Script_s_savegame = save; }
  }
  // The hub opening. Called once everything is loaded.
  root.LTBSpeed.hub = function () {
    var o = (root.JSON_game && root.JSON_game.GMObjects || []).find(function (v) { return v && v.pName === 'obj_home'; }), was = o && o.CreateEvent;
    if (typeof was !== 'function') return false;
    o.CreateEvent = function (inst) { return soon && career() ? without(was, this, arguments, function (i) { stats.skipped = (stats.skipped || 0) + 1; }) : was.apply(this, arguments); };
    // Any other save covers the one that was waiting.
    var save = root.gml_Script_s_savegame;
    root.gml_Script_s_savegame = function () {
      var name = root.global.gmlg_savename1, rev = store.revision(name), result = save.apply(this, arguments);
      if (soon && !jobs2.length && store.revision(name) !== rev) soon = null;
      return result;
    };
    return true;
  };
  root.addEventListener('pagehide', function () { root.LTBSpeed.settle(); });
  root.document.addEventListener('visibilitychange', function () { if (root.document.hidden) root.LTBSpeed.settle(); });

  if (typeof week === 'function' && typeof offers === 'function') {
    root.gml_Script_s_do_next_week = function () {
      if (soon || jobs2.length) { run(true); saveNow(); } // never two weeks behind
      turning++;
      try { return career() && root.LTBSpeed.linked ? without(week, this, arguments, function (inst) { saveSoon(root.RBC27Career.master()); }) : week.apply(this, arguments); } finally { turning--; }
    };
    root.gml_Script_s_clear_trade_offers = function () {
      var save = root.gml_Script_s_savegame;
      if (!turning) return offers.apply(this, arguments);
      root.gml_Script_s_savegame = function () { stats.skipped = (stats.skipped || 0) + 1; };
      try { return offers.apply(this, arguments); } finally { root.gml_Script_s_savegame = save; }
    };
  }

  // ---- 3. Compression in the background --------------------------------------------------
  var Native = root.CompressionStream, jobs = {}, next = 1, worker = null;
  if (typeof Native !== 'function' || typeof root.Worker !== 'function' || typeof root.ReadableStream !== 'function' || typeof root.WritableStream !== 'function') return;
  var CODE = 'var w={};onmessage=function(e){var d=e.data;try{if(d.start){var c=new CompressionStream("gzip");w[d.id]=c.writable.getWriter();' +
    'new Response(c.readable).arrayBuffer().then(function(b){delete w[d.id];postMessage({id:d.id,bytes:b},[b]);},function(x){postMessage({id:d.id,error:String(x)});});}' +
    'else if(d.chunk)w[d.id].write(d.chunk).catch(function(){});else if(d.end)w[d.id].close().catch(function(){});else if(d.stop){w[d.id].abort().catch(function(){});delete w[d.id];}}' +
    'catch(x){postMessage({id:d.id,error:String(x)});}};';
  function fail(reason) {
    // Back to the normal way for good. Saves on their way are reported as failed, and the game writes them again.
    stats.worker = 'failed: ' + reason;
    if (root.CompressionStream === Background) root.CompressionStream = Native;
    var open = jobs; jobs = {};
    Object.keys(open).forEach(function (id) { open[id].error(Error('background compression: ' + reason)); });
    if (worker) worker.terminate();
    worker = null;
  }
  function pair() {
    var id = next++, out, done, bad, finished = new Promise(function (ok, no) { done = ok; bad = no; });
    finished.catch(function () {});
    jobs[id] = {bytes: function (b) { out.enqueue(new Uint8Array(b)); out.close(); done(); }, error: function (e) { try { out.error(e); } catch (_) {} bad(e); }};
    worker.postMessage({id: id, start: 1});
    return {
      readable: new root.ReadableStream({start: function (c) { out = c; }}),
      writable: new root.WritableStream({
        write: function (chunk) {
          if (!worker) throw Error('background compression stopped');
          var whole = chunk.buffer && chunk.byteLength === chunk.buffer.byteLength;
          worker.postMessage({id: id, chunk: chunk}, whole ? [chunk.buffer] : []);
        },
        close: function () { if (!worker) throw Error('background compression stopped'); worker.postMessage({id: id, end: 1}); return finished; },
        abort: function () { delete jobs[id]; if (worker) worker.postMessage({id: id, stop: 1}); }
      })
    };
  }
  function Background(format) { return format === 'gzip' && worker ? pair() : new Native(format); }
  try {
    worker = new root.Worker(root.URL.createObjectURL(new Blob([CODE], {type: 'text/javascript'})));
    worker.onmessage = function (e) { var j = jobs[e.data.id]; if (!j) return; delete jobs[e.data.id]; if (e.data.bytes) { stats.packed++; j.bytes(e.data.bytes); } else { j.error(Error(e.data.error)); fail(e.data.error); } };
    worker.onerror = function (e) { fail(e.message || 'worker'); };
    // Try it on a real piece of text before trusting it with a save.
    var sample = ''; for (var i = 0; i < 4000; i++) sample += 'teamlist_' + i + '="' + (i * 2654435761 % 4294967296).toString(16) + '"\r\n';
    var late = root.setTimeout(function () { if (stats.worker === 'off') fail('no answer'); }, 15000);
    new Response(new Blob([sample]).stream().pipeThrough(pair())).arrayBuffer().then(function (b) {
      return new Response(new Blob([b]).stream().pipeThrough(new root.DecompressionStream('gzip'))).text();
    }).then(function (t) {
      root.clearTimeout(late);
      if (t !== sample) return fail('wrong answer');
      if (worker) { stats.worker = 'on'; stats.packed = 0; root.CompressionStream = Background; }
    }).catch(function (e) { root.clearTimeout(late); fail(String(e)); });
  } catch (e) { fail(String(e)); }
})(window);
