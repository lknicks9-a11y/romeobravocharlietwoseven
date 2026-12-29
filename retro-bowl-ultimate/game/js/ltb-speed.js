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
