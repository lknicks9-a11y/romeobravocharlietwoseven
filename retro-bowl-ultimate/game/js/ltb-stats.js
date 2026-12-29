/* LTB Retro Bowl Mod: league stats and a stat page for every player.
 *
 * The game already keeps season and career totals for every NFL and college
 * player. This adds what a stats site needs on top: each season's line, a
 * game log for every game, splits, and the awards beside the year.
 *
 *   lines   one line per player per season, saved inside the career save
 *   logs    every game of every player, kept beside the save (this browser,
 *           and the saves folder on this PC), one file per season
 *   my log  your own games also stay inside the career save
 *
 * Stats use the game's own keys. For a quarterback "sacks" are sacks taken
 * and "int" thrown; for a defender both are his own. A receiver's catches
 * are "complete"; a kicker's are field goals made. Games you play yourself
 * only count catches as "attempts", so caught() makes the two agree. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var KEYS = ['attempts', 'complete', 'yards', 'touchdowns', 'int', 'sacks', 'tackles', 'fumbles', 'rush_attempts', 'rush_yards', 'rush_touchdowns', 'attempts_XP', 'complete_XP'];
  var GROUP = {QB: 'QB', RB: 'RB', FB: 'RB', WR: 'WR', TE: 'WR', OL: 'OL', K: 'K', P: 'OL', DL: 'DEF', LB: 'DEF', OLB: 'DEF', MLB: 'DEF', DB: 'DEF', CB: 'DEF', S: 'DEF'};
  function num(v) { v = Number(v); return Number.isFinite(v) ? v : 0; }
  function group(pos) { return GROUP[pos] || 'OL'; }

  // ---- Plain rules ---------------------------------------------------------------------
  function caught(s, pos) {
    var g = group(pos);
    return s && (g === 'WR' || g === 'RB') && num(s.attempts) > num(s.complete) ? Object.assign({}, s, {complete: num(s.attempts)}) : s;
  }
  // The same for a stored row: from is where attempts sits.
  function caughtRow(row, pos, from) {
    var g = group(pos);
    if (g !== 'WR' && g !== 'RB' || !(num(row[from]) > num(row[from + 1]))) return row;
    row = row.slice(); row[from + 1] = row[from];
    return row;
  }
  function pack(s) {
    var out = KEYS.map(function (k) { return Math.round(num(s && s[k])); });
    while (out.length && !out[out.length - 1]) out.pop();
    return out;
  }
  function unpack(list, from) {
    var s = {};
    KEYS.forEach(function (k, i) { s[k] = num(list[i + (from || 0)]); });
    return s;
  }
  function add(a, b) { KEYS.concat('games').forEach(function (k) { a[k] = num(a[k]) + num(b && b[k]); }); return a; }
  function round1(v) { return (Math.round(v * 10) / 10).toFixed(1); }
  function per(a, b) { return b ? a / b : 0; }
  // Passer rating: the NFL's own formula, and the college one.
  function rating(s, pro) {
    var att = num(s.attempts);
    if (!att) return 0;
    if (!pro) return (8.4 * num(s.yards) + 330 * num(s.touchdowns) + 100 * num(s.complete) - 200 * num(s.int)) / att;
    function cap(v) { return Math.max(0, Math.min(2.375, v)); }
    return (cap((num(s.complete) / att - .3) * 5) + cap((num(s.yards) / att - 3) * .25) + cap(num(s.touchdowns) / att * 20) + cap(2.375 - num(s.int) / att * 25)) / 6 * 100;
  }
  // [heading, value(s, pro), shown with one decimal, needs enough attempts to rank]
  var COL = {
    G: ['G', function (s) { return num(s.games); }],
    CMP: ['CMP', function (s) { return num(s.complete); }], ATT: ['ATT', function (s) { return num(s.attempts); }],
    PCT: ['PCT', function (s) { return 100 * per(num(s.complete), num(s.attempts)); }, 1, 1],
    YDS: ['YDS', function (s) { return num(s.yards); }], YPA: ['Y/A', function (s) { return per(num(s.yards), num(s.attempts)); }, 1, 1],
    TD: ['TD', function (s) { return num(s.touchdowns); }], INT: ['INT', function (s) { return num(s.int); }],
    RTG: ['RTG', function (s, pro) { return rating(s, pro); }, 1, 1], SCK: ['SACK', function (s) { return num(s.sacks); }],
    RAT: ['ATT', function (s) { return num(s.rush_attempts); }], RYD: ['YDS', function (s) { return num(s.rush_yards); }],
    RAV: ['AVG', function (s) { return per(num(s.rush_yards), num(s.rush_attempts)); }, 1, 1], RTD: ['TD', function (s) { return num(s.rush_touchdowns); }],
    RYG: ['Y/G', function (s) { return per(num(s.rush_yards), num(s.games)); }, 1], FUM: ['FUM', function (s) { return num(s.fumbles); }],
    REC: ['REC', function (s) { return num(s.complete); }], CAV: ['AVG', function (s) { return per(num(s.yards), num(s.complete)); }, 1, 1],
    CYG: ['Y/G', function (s) { return per(num(s.yards), num(s.games)); }, 1],
    TKL: ['TKL', function (s) { return num(s.tackles); }], TPG: ['TKL/G', function (s) { return per(num(s.tackles), num(s.games)); }, 1],
    FGM: ['FGM', function (s) { return num(s.complete); }], FGA: ['FGA', function (s) { return num(s.attempts); }],
    XPM: ['XPM', function (s) { return num(s.complete_XP); }], XPA: ['XPA', function (s) { return num(s.attempts_XP); }],
    PTS: ['PTS', function (s) { return 3 * num(s.complete) + num(s.complete_XP); }],
    // Advanced: the rates and totals a stats site works out from the box score.
    AYA: ['AY/A', function (s) { return per(num(s.yards) + 20 * num(s.touchdowns) - 45 * num(s.int), num(s.attempts)); }, 1, 1],
    YPC: ['Y/C', function (s) { return per(num(s.yards), num(s.complete)); }, 1, 1],
    TDP: ['TD%', function (s) { return 100 * per(num(s.touchdowns), num(s.attempts)); }, 1, 1], INP: ['INT%', function (s) { return 100 * per(num(s.int), num(s.attempts)); }, 1, 1],
    TOT: ['TOTAL', function (s) { return num(s.yards) + num(s.rush_yards); }], TTD: ['TDS', function (s) { return num(s.touchdowns) + num(s.rush_touchdowns); }],
    TCH: ['TCH', function (s) { return num(s.complete) + num(s.rush_attempts); }], YPT: ['Y/TCH', function (s) { return per(num(s.yards) + num(s.rush_yards), num(s.complete) + num(s.rush_attempts)); }, 1, 1],
    RPG: ['R/G', function (s) { return per(num(s.complete), num(s.games)); }, 1],
    FQB: ['FPTS/G', function (s) { return per(.04 * num(s.yards) + 4 * num(s.touchdowns) - 2 * num(s.int) + .1 * num(s.rush_yards) + 6 * num(s.rush_touchdowns), num(s.games)); }, 1],
    FSK: ['FPTS/G', function (s) { return per(num(s.complete) + .1 * (num(s.yards) + num(s.rush_yards)) + 6 * (num(s.touchdowns) + num(s.rush_touchdowns)) - 2 * num(s.fumbles), num(s.games)); }, 1],
    SPG: ['SACK/G', function (s) { return per(num(s.sacks), num(s.games)); }, 1], BIG: ['SK+INT', function (s) { return num(s.sacks) + num(s.int); }],
    DFP: ['FPTS/G', function (s) { return per(num(s.tackles) + 2 * num(s.sacks) + 3 * num(s.int), num(s.games)); }, 1],
    XPP: ['XP%', function (s) { return 100 * per(num(s.complete_XP), num(s.attempts_XP)); }, 1, 1], KPG: ['PTS/G', function (s) { return per(3 * num(s.complete) + num(s.complete_XP), num(s.games)); }, 1]
  };
  var CATS = [
    {id: 'pass', name: 'PASSING', of: ['QB'], cols: ['G', 'CMP', 'ATT', 'PCT', 'YDS', 'TD', 'INT', 'RTG'], adv: ['G', 'CYG', 'YPA', 'AYA', 'YPC', 'TDP', 'INP', 'TOT'], sort: 'YDS', advSort: 'AYA', worst: ['INT'], enough: function (s) { return num(s.attempts) >= 8 * Math.max(1, num(s.games)); }},
    {id: 'rush', name: 'RUSHING', of: ['RB', 'QB', 'WR'], cols: ['G', 'RAT', 'RYD', 'RAV', 'RTD', 'RYG', 'FUM'], adv: ['G', 'RYG', 'RAV', 'TCH', 'TOT', 'YPT', 'TTD'], sort: 'RYD', advSort: 'RYG', worst: ['FUM'], enough: function (s) { return num(s.rush_attempts) >= 5 * Math.max(1, num(s.games)); }},
    {id: 'rec', name: 'RECEIVING', of: ['WR', 'RB'], cols: ['G', 'REC', 'YDS', 'CAV', 'TD', 'CYG'], adv: ['G', 'RPG', 'CYG', 'TCH', 'TOT', 'YPT', 'TTD', 'FSK'], sort: 'YDS', advSort: 'CYG', enough: function (s) { return num(s.complete) >= 1.8 * Math.max(1, num(s.games)); }},
    {id: 'def', name: 'DEFENSE', of: ['DEF'], cols: ['G', 'TKL', 'SCK', 'INT', 'TPG'], adv: ['G', 'TPG', 'SPG', 'BIG', 'DFP'], sort: 'TKL', advSort: 'DFP', enough: function () { return true; }},
    {id: 'kick', name: 'KICKING', of: ['K'], cols: ['G', 'FGM', 'FGA', 'PCT', 'XPM', 'XPA', 'PTS'], adv: ['G', 'PCT', 'XPP', 'KPG'], sort: 'PTS', advSort: 'KPG', enough: function (s) { return num(s.attempts) >= .5 * Math.max(1, num(s.games)); }}];
  // The columns a player's own page shows.
  var CARD = {QB: [['G', 'CMP', 'ATT', 'PCT', 'YDS', 'TD', 'INT', 'RTG'], ['RYD', 'RTD']], RB: [['G', 'RAT', 'RYD', 'RAV', 'RTD', 'FUM'], ['REC', 'YDS', 'TD']],
    WR: [['G', 'REC', 'YDS', 'CAV', 'TD', 'CYG'], ['RAT', 'RYD', 'RTD']], DEF: [['G', 'TKL', 'SCK', 'INT', 'TPG'], []], K: [['G', 'FGM', 'FGA', 'PCT', 'XPM', 'XPA', 'PTS'], []], OL: [['G'], []]};
  var ADV = {QB: [['G', 'CYG', 'YPA', 'AYA', 'YPC', 'TDP', 'INP'], ['TOT', 'TTD', 'FQB']], RB: [['G', 'TCH', 'TOT', 'YPT', 'TTD'], ['RYG', 'RPG', 'FSK']],
    WR: [['G', 'RPG', 'CYG', 'YPC', 'TCH'], ['TOT', 'TTD', 'FSK']], DEF: [['G', 'TPG', 'SPG', 'BIG', 'DFP'], []], K: [['G', 'PCT', 'XPP', 'KPG'], []], OL: [['G'], []]};
  // The records book: [id, name, position groups, the stat it counts].
  var RECS = [['pyd', 'PASS YARDS', ['QB'], 'yards'], ['ptd', 'PASS TD', ['QB'], 'touchdowns'], ['ryd', 'RUSH YARDS', null, 'rush_yards'], ['rtd', 'RUSH TD', null, 'rush_touchdowns'],
    ['rec', 'CATCHES', ['WR', 'RB'], 'complete'], ['cyd', 'REC YARDS', ['WR', 'RB'], 'yards'], ['ctd', 'REC TD', ['WR', 'RB'], 'touchdowns'], ['sck', 'SACKS', ['DEF'], 'sacks'],
    ['int', 'INTERCEPTIONS', ['DEF'], 'int'], ['tkl', 'TACKLES', ['DEF'], 'tackles'], ['fgm', 'FIELD GOALS', ['K'], 'complete']];
  function recOf(r, pos, s) { return !r[2] || r[2].indexOf(group(pos)) >= 0 ? num(s && s[r[3]]) : 0; }
  // Each player's own best days: [column, name].
  var HIGHS = {QB: [['YDS', 'PASS YARDS'], ['TD', 'PASS TD'], ['CMP', 'COMPLETIONS'], ['RYD', 'RUSH YARDS'], ['RTD', 'RUSH TD'], ['TOT', 'TOTAL YARDS']], RB: [['RYD', 'RUSH YARDS'], ['RTD', 'RUSH TD'], ['RAT', 'CARRIES'], ['REC', 'CATCHES'], ['YDS', 'REC YARDS'], ['TOT', 'TOTAL YARDS']],
    WR: [['REC', 'CATCHES'], ['YDS', 'REC YARDS'], ['TD', 'REC TD'], ['RYD', 'RUSH YARDS'], ['TOT', 'TOTAL YARDS']], DEF: [['TKL', 'TACKLES'], ['SCK', 'SACKS'], ['INT', 'INTERCEPTIONS'], ['BIG', 'SACKS + PICKS']], K: [['FGM', 'FIELD GOALS'], ['XPM', 'EXTRA POINTS'], ['PTS', 'POINTS']], OL: []};
  // One line in words, for reports: [name, value].
  var WORDS = {QB: [['CMP', 'COMPLETIONS'], ['ATT', 'ATTEMPTS'], ['PCT', 'COMPLETION %'], ['YDS', 'PASS YARDS'], ['TD', 'PASS TD'], ['INT', 'INTERCEPTIONS'], ['RTG', 'PASSER RATING'], ['RYD', 'RUSH YARDS'], ['RTD', 'RUSH TD']],
    RB: [['RAT', 'CARRIES'], ['RYD', 'RUSH YARDS'], ['RAV', 'YARDS A CARRY'], ['RTD', 'RUSH TD'], ['REC', 'CATCHES'], ['YDS', 'REC YARDS'], ['TD', 'REC TD'], ['FUM', 'FUMBLES'], ['TOT', 'TOTAL YARDS']],
    WR: [['REC', 'CATCHES'], ['YDS', 'REC YARDS'], ['CAV', 'YARDS A CATCH'], ['TD', 'REC TD'], ['RYD', 'RUSH YARDS'], ['FUM', 'FUMBLES']], DEF: [['TKL', 'TACKLES'], ['SCK', 'SACKS'], ['INT', 'INTERCEPTIONS'], ['FUM', 'FUMBLES']],
    K: [['FGM', 'FIELD GOALS'], ['FGA', 'FG TRIES'], ['PCT', 'FIELD GOAL %'], ['XPM', 'EXTRA POINTS'], ['XPA', 'XP TRIES'], ['PTS', 'POINTS']], OL: [['G', 'GAMES']]};
  function report(s, pos, pro) { s = caught(s || {}, pos); return WORDS[group(pos)].map(function (w) { return [w[1], show(w[0], s, pro)]; }); }
  function highs(rows, pos) {
    var games = rows.map(function (r) { return {y: r.y, g: game(r.row)}; }).filter(function (o) { return o.g.wk >= 0 && o.g.opp >= 0; });
    return HIGHS[group(pos)].map(function (h) {
      var best = null;
      games.forEach(function (o) { var v = COL[h[0]][1](o.g.s); if (v > 0 && (!best || v > best.v)) best = {n: h[1], v: v, y: o.y, wk: o.g.wk, opp: o.g.opp, home: o.g.home, won: o.g.us > o.g.them}; });
      return best;
    }).filter(Boolean);
  }
  // Yards and percentages need more room than touchdowns.
  var WIDE = {YDS: 1.4, RYD: 1.35, PCT: 1.25, RTG: 1.4, CMP: 1.05, ATT: 1.05, RAT: 1.05, REC: 1.05, CYG: 1.2, RYG: 1.25, RAV: 1.1, CAV: 1.1, TPG: 1.2, TKL: 1.1, TOT: 1.35, AYA: 1.1, TDP: 1.05, INP: 1.05, YPT: 1.25, TTD: 1.2, FQB: 1.35, FSK: 1.35, DFP: 1.35, SPG: 1.35, BIG: 1.35, KPG: 1.3, TCH: 1.05};
  function layout(ids, x, w) {
    var sum = ids.reduce(function (t, c) { return t + (WIDE[c] || .9); }, 0), at = x;
    return ids.map(function (c) { var cw = (WIDE[c] || .9) / sum * w, o = {c: c, x: at, w: cw}; at += cw; return o; });
  }
  function show(id, s, pro) { var c = COL[id], v = c[1](s, pro); return c[2] ? round1(v) : String(Math.round(v)); }
  function rank(list, cat, col, pro) {
    var c = COL[col], low = (cat.worst || []).indexOf(col) >= 0 && false;
    return list.filter(function (p) { return cat.of.indexOf(group(p.pos)) >= 0 && num(p.s && p.s.games) > 0 && c[1](p.s, pro) > 0 && (!c[3] || cat.enough(p.s)); })
      .sort(function (a, b) { return (low ? -1 : 1) * (c[1](b.s, pro) - c[1](a.s, pro)) || c[1](b.s, pro) - c[1](a.s, pro); });
  }
  // A game: [week, opponent, home, us, them, ...pack]
  function game(row) { return {wk: row[0], opp: row[1], home: row[2] === 1, us: row[3], them: row[4], s: Object.assign(unpack(row, 5), {games: 1})}; }
  function putGame(list, row) {
    for (var i = 0; i < list.length; i++) if (list[i][0] === row[0]) { list[i] = row; return list; }
    list.push(row);
    list.sort(function (a, b) { return a[0] - b[0]; });
    return list;
  }
  function splits(rows, last, more) {
    var third = Math.ceil((last || 18) / 3), defs = [
      ['HOME', function (g) { return g.home; }], ['AWAY', function (g) { return !g.home; }], ['IN WINS', function (g) { return g.us > g.them; }], ['IN LOSSES', function (g) { return g.us < g.them; }],
      ['CLOSE GAMES', function (g) { return Math.abs(g.us - g.them) <= 8; }], ['WEEKS 1-' + third, function (g) { return g.wk <= third; }],
      ['WEEKS ' + (third + 1) + '-' + 2 * third, function (g) { return g.wk > third && g.wk <= 2 * third; }], ['WEEKS ' + (2 * third + 1) + '-' + (last || 18), function (g) { return g.wk > 2 * third && g.wk <= (last || 18); }],
      ['PLAYOFFS', function (g) { return g.wk > (last || 18); }]].concat(more || []);
    var games = rows.filter(function (r) { return r[0] >= 0 && r[1] >= 0; }).map(game);
    return defs.map(function (d) {
      var hit = games.filter(d[1]), w = hit.filter(function (g) { return g.us > g.them; }).length, l = hit.filter(function (g) { return g.us < g.them; }).length;
      return {name: d[0], s: hit.reduce(function (t, g) { return add(t, g.s); }, {}), w: w, l: l, n: hit.length};
    }).filter(function (r) { return r.n; });
  }
  // Career totals the game holds but no season line explains (years before
  // this file was there) are spread over the player's earlier seasons.
  function earlier(total, known, seasons, seed) {
    var left = {}, any = false;
    KEYS.concat('games').forEach(function (k) { left[k] = Math.max(0, num(total && total[k]) - num(known && known[k])); if (left[k]) any = true; });
    if (!any || seasons < 1) return [];
    var weights = [], sum = 0, i;
    for (i = 0; i < seasons; i++) { seed = (Math.imul(seed || 7, 1103515245) + 12345) >>> 0; var w = 1 + .35 * i + (seed % 100) / 250; weights.push(w); sum += w; }
    var out = weights.map(function () { return {}; });
    Object.keys(left).forEach(function (k) {
      var given = 0;
      for (i = 0; i < seasons; i++) {
        var part = i === seasons - 1 ? left[k] - given : Math.round(k === 'games' ? left[k] / seasons : left[k] * weights[i] / sum);
        part = Math.min(part, left[k] - given);
        out[i][k] = part; given += part;
      }
    });
    return out;
  }
  function hash(v) { var n = 7; for (var i = 0; i < String(v).length; i++) n = (n * 31 + String(v).charCodeAt(i)) >>> 0; return n; }

  var Stats = {caught: caught, caughtRow: caughtRow, KEYS: KEYS, COL: COL, CATS: CATS, CARD: CARD, pack: pack, unpack: unpack, add: add, rating: rating, rank: rank, splits: splits, highs: highs, report: report, ADV: ADV, RECS: RECS, recOf: recOf, earlier: earlier, layout: layout, putGame: putGame, game: game, group: group, show: show};
  if (node) { module.exports = Stats; return; }

  // ---- Keeping score -------------------------------------------------------------------------
  var LTB = root.LTB, C = root.RBC27Career, H = root.RBC27Journey, R = root.RBC27, UI = root.RBC27UI, A = root.RBC27Awards;
  if (!LTB || !C || !H || !R || !UI || !A || !R.saveFields) return;
  LTB.stats = Stats;
  var KEY = 'ltb_stats', book = empty(), logs = {c: {}, n: {}}, dirty = {}, loaded = {}, timer = null, cache = {};
  function empty() { return {v: 1, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), c: {}, n: {}, aw: {}}; }
  function reset(b) { book = b || empty(); logs = {c: {}, n: {}}; dirty = {}; loaded = {}; cache = {}; }
  R.saveFields.add('ltb/stats', {
    fresh: function () { reset(); },
    save: function (io) { if (book.used) io.string(KEY, JSON.stringify(book)); },
    load: function (io) {
      var t = io.string(KEY, ''), b = null;
      try { b = t ? JSON.parse(t) : null; } catch (e) { C.warn('LTB stats', e); }
      reset(b && b.v === 1 ? b : null);
    }
  });
  // Asked once for every player of a week, so the answer is kept for a moment.
  var track = {at: -1e9, v: false};
  function tracking() {
    var now = root.performance.now();
    if (now - track.at > 40) { track.at = now; try { track.v = !!C.playerSeason(C.master()); } catch (_) { track.v = false; } }
    return track.v;
  }
  function get(m, k) { return C.get(m, k); }
  function year(p) { return Math.floor(num(p.lastGameWeek) / 100); }
  function file(lvl, y) { return 'ltb-stats-' + book.id + '-' + lvl + y; }

  // The side store: this browser's database, and the saves folder when there is one.
  var dbp = null;
  function db() {
    if (!dbp) dbp = new Promise(function (ok, no) {
      var q = root.indexedDB.open('ltb-stats', 1);
      q.onupgradeneeded = function () { q.result.createObjectStore('k'); };
      q.onsuccess = function () { ok(q.result); }; q.onerror = function () { no(q.error); };
    });
    return dbp;
  }
  function dbput(k, v) { return db().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction('k', 'readwrite'); t.objectStore('k').put(v, k); t.oncomplete = ok; t.onerror = function () { no(t.error); }; }); }); }
  function dbget(k) { return db().then(function (d) { return new Promise(function (ok, no) { var q = d.transaction('k').objectStore('k').get(k); q.onsuccess = function () { ok(q.result); }; q.onerror = function () { no(q.error); }; }); }); }
  function touch(lvl, y) {
    need(lvl, y); // bring the season's earlier games back before anything is written over them
    dirty[lvl + y] = [lvl, y];
    clearTimeout(timer);
    // Right after the week's last game, before anyone can close the page on it.
    since = since || Date.now();
    timer = root.setTimeout(flush, Date.now() - since > 3000 ? 0 : 200);
  }
  var since = 0;
  function flush(leaving) {
    since = 0;
    var list = dirty; dirty = {};
    Object.keys(list).forEach(function (k) {
      var lvl = list[k][0], y = list[k][1], id = book.id, name = file(lvl, y), job = need(lvl, y);
      function write() {
        if (id !== book.id || !logs[lvl][y]) return;
        var text = JSON.stringify(logs[lvl][y]);
        dbput(name, text).catch(function (e) { C.warn('LTB stats store', e); });
        if (root.LTBKeep && root.LTBKeep.on()) root.LTBKeep.put(name + '.json', text).catch(function () {});
      }
      if (job.done) write();
      // Closing before the old games are back: put the new ones beside them, to be joined next time.
      else if (leaving === true) dbput(name + '+', JSON.stringify(logs[lvl][y] || {})).catch(function () {});
      else job.then(write);
    });
  }
  root.addEventListener('pagehide', function () { flush(true); });
  // A season's game logs, brought back into memory. New games are kept on top.
  function need(lvl, y) {
    var k = lvl + y;
    if (loaded[k]) return loaded[k];
    var id = book.id, name = file(lvl, y);
    loaded[k] = dbget(name).catch(function () { return null; }).then(function (t) {
      return t || (root.LTBKeep && root.LTBKeep.on() ? root.LTBKeep.get(name + '.json').catch(function () { return null; }) : null);
    }).then(function (t) {
      return dbget(name + '+').catch(function () { return null; }).then(function (late) { return [t, late]; });
    }).then(function (v) {
      if (id !== book.id) return;
      var old = v[0] ? JSON.parse(v[0]) : {}, now = logs[lvl][y] || {}, late = v[1] ? JSON.parse(v[1]) : null;
      if (late) { Object.keys(late).forEach(function (pid) { old[pid] = late[pid].reduce(putGame, old[pid] || []); }); dbput(name + '+', '').catch(function () {}); }
      Object.keys(now).forEach(function (pid) { old[pid] = now[pid].reduce(putGame, old[pid] || []); });
      logs[lvl][y] = old;
      loaded[k].done = true;
    }).catch(function (e) { loaded[k].done = true; C.warn('LTB stats read', e); });
    return loaded[k];
  }
  function mine() { var s = C.state(); if (!s) return null; var l = LTB.mem(s); return l.log || (l.log = {c: {}, n: {}}); }
  var ticks = 0;
  // The best single games of this league, for the records book.
  function high(lvl, y, pid, row, who) {
    if (!who || !(row[1] >= 0) || row[0] < 0) return;
    var all = book.hi || (book.hi = {c: {}, n: {}}), s = unpack(row, 5);
    RECS.forEach(function (r) {
      var v = recOf(r, who.pos, s), was = all[lvl][r[0]];
      if (v > 0 && (!was || v > was[0])) all[lvl][r[0]] = [v, who.n, who.pos, who.club, row[1], y, row[0], pid];
    });
  }
  // A save from before the records book: read this season's games once.
  function fillHighs(lvl) {
    var y = nowYear(lvl), k = 'hf' + lvl;
    if (book[k] || !loaded[lvl + y] || !loaded[lvl + y].done) return;
    book[k] = 1;
    var by = byId(lvl);
    Object.keys(logs[lvl][y] || {}).forEach(function (pid) { var p = by[pid]; if (p) logs[lvl][y][pid].forEach(function (r) { high(lvl, y, pid, r, {n: p.n, pos: p.pos, club: p.club}); }); });
  }
  function byId(lvl) { var k = 'i' + lvl; if (!cache[k]) { cache[k] = {}; live(lvl).forEach(function (p) { cache[k][p.id] = p; }); } return cache[k]; }
  function log(lvl, y, pid, row, me, who) {
    ticks++;
    high(lvl, y, pid, row, who);
    book.used = 1; // from here the save must remember which log files are its own
    var all = logs[lvl][y] || (logs[lvl][y] = {});
    all[pid] = putGame(all[pid] || [], row);
    if (me) { var l = mine(); if (l) { l[lvl][y] = putGame(l[lvl][y] || [], row); } }
    touch(lvl, y);
  }
  // The best season of each year and the best career, kept for good. Players
  // who leave are dropped from the book after a while; the records are not.
  function tally(lvl, y, p) {
    var years = book.an || (book.an = {c: {}, n: {}}), top = years[lvl][y] || (years[lvl][y] = {}), all = book.cb || (book.cb = {c: {}, n: {}}), was;
    RECS.forEach(function (r) {
      var v = recOf(r, p.pos, p.s), c = p.c ? recOf(r, p.pos, p.c) : 0;
      if (v > 0 && (!(was = top[r[0]]) || v > was[0] || was[4] === p.id && v !== was[0])) top[r[0]] = [v, p.n, p.pos, p.club, p.id];
      if (c > 0 && (!(was = all[lvl][r[0]]) || c > was[0])) all[lvl][r[0]] = [c, p.n, p.pos, p.club, p.id];
    });
  }
  function line(lvl, pid, name, pos, y, club, age, s, extra, career) {
    s = caught(s, pos); career = caught(career, pos);
    tally(lvl, y, {id: pid, n: name, pos: pos, club: club, s: s, c: career});
    var all = book[lvl], p = all[pid] || (all[pid] = {n: name, p: pos, y: []}), row = [y, club, age, num(s.games)].concat(pack(s));
    p.n = name; p.p = pos;
    if (extra) Object.assign(p, extra);
    for (var i = 0; i < p.y.length; i++) if (p.y[i][0] === y) { p.y[i] = row; return; }
    p.y.push(row);
  }

  // Called by the NFL engine after each game is recorded.
  Stats.nfl = function (s, g, id, active) {
    if (!tracking()) return;
    var home = g.home === id, wk = s.year * 100 + s.week, entry = s.rbPlayerCareer;
    active.forEach(function (p) {
      if (p.lastGameWeek !== wk || !p.lastGame) return;
      log('n', s.year, p.id, [s.week, home ? g.away : g.home, home ? 1 : 0, home ? g.h : g.a, home ? g.a : g.h].concat(pack(caught(p.lastGame, p.pos))), !!(entry && p.rbCareerProspect === entry.ref), {n: p.name, pos: p.pos, club: id});
    });
  };
  // Called as a new NFL season wipes last season's numbers.
  Stats.closeNfl = function (s) {
    if (!tracking()) return;
    var on = {};
    s.teams.forEach(function (roster, club) { roster.forEach(function (p) {
      on[p.id] = 1;
      if (p.seasonStats && year(p)) line('n', p.id, p.name, p.pos, year(p), club, p.age - 1, p.seasonStats, null, p.careerStats);
    }); });
    s.market.forEach(function (p) { on[p.id] = 1; if (p.seasonStats && year(p)) line('n', p.id, p.name, p.pos, year(p), -1, p.age - 1, p.seasonStats, null, p.careerStats); });
    // Everyone still playing stays. So does anyone with a real career behind him.
    Object.keys(book.n).forEach(function (id) { if (!on[id] && book.n[id].y.length < 3) delete book.n[id]; });
    cache = {};
  };
  Stats.college = function (uid, p, y, week, opp, home, us, them) {
    if (!tracking() || !watched(uid)) return;
    log('c', y, p.id, [week, opp, home ? 1 : 0, num(us), num(them)].concat(pack(caught(p.lastGame.stats, p.pos))), false, {n: p.name, pos: p.pos, club: uid});
  };
  // Called as a college roster gets a year older.
  Stats.closeCollege = function (team, p) {
    if (!tracking() || !p || !p.stats || !(num(p.stats.games) > 0)) return;
    var uid = num(get(team, 'uid'));
    if (watched(uid)) line('c', p.id, p.name, p.pos, num(p.lastGame && p.lastGame.year) || num(C.master().gmlyear) - 1, uid, num(p.age), p.stats, null, p.careerStats);
  };
  function tierOf(m, t) { try { return num(root.gml_Script_s_get_subdivision(m, m, t)); } catch (_) { return 0; } }
  // Schools that keep logs: the top division, and your own.
  function watched(uid) {
    var m = C.master(), key = 'w' + num(m.gmlyear);
    if (!cache[key]) {
      var set = {}, home = m.gmlmyteam && C.exists(m.gmlmyteam) ? tierOf(m, m.gmlmyteam) : 1;
      for (var i = 0; i < root.ds_list_size(m.gmlteamlist); i++) {
        var t = root.ds_list_find_value(m.gmlteamlist, i), d = C.exists(t) ? tierOf(m, t) : 0;
        if (d === 1 || d && d === home) set[num(get(t, 'uid'))] = d;
      }
      cache[key] = set;
    }
    return cache[key][uid];
  }
  function mapStats(p, prefix) { var s = {games: num(get(p, prefix + 'games'))}; KEYS.forEach(function (k) { s[k] = num(get(p, prefix + k)); }); return s; }
  function pidOf(m, p) { return p === C.player(m) ? 'me' : String(get(p, 'rb_dynasty_id') || '') || 'm:' + get(p, 'fname') + ' ' + get(p, 'lname'); }
  var NATIVE = ['', 'QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'OLB', 'MLB', 'DB', 'S', 'K', 'P'];
  function posOf(p) { return String(get(p, 'rb_depth_pos') || NATIVE[num(get(p, 'position'))] || ''); }
  function fixtures(m, week) {
    var out = {};
    for (var i = 0; i < root.ds_list_size(m.gmlschedule); i++) {
      var f = root.ds_list_find_value(m.gmlschedule, i);
      if (!C.exists(f) || num(get(f, 'week')) !== week) continue;
      var a = Number(get(f, 'away_team')), h = Number(get(f, 'home_team')), as = Number(get(f, 'away_score')), hs = Number(get(f, 'home_score'));
      if (!(a >= 0 && h >= 0) || !(as >= 0 && hs >= 0)) continue;
      out[a] = [h, 0, as, hs]; out[h] = [a, 1, hs, as];
    }
    return out;
  }
  // Your own team keeps its numbers on the native roster: each week's game
  // is what the season totals gained since the last one.
  function ownWeek(m, week) {
    var y = num(m.gmlyear) || 1, me = num(m.gmlmyteam_id), fx = fixtures(m, week), f = fx[me];
    for (var i = 0; m.gmlroster != null && i < root.ds_list_size(m.gmlroster); i++) {
      var p = root.ds_list_find_value(m.gmlroster, i);
      if (!C.exists(p)) continue;
      var s = caught(mapStats(p, 'season_'), posOf(p)), pid = pidOf(m, p);
      if (!s.games) continue;
      line('c', pid, get(p, 'fname') + ' ' + get(p, 'lname'), posOf(p), y, me, num(get(p, 'age')), s, pid === 'me' ? null : {face: [num(get(p, 'skin')), num(get(p, 'face_x')), num(get(p, 'face_y'))]});
      var own = mine(), rows = pid === 'me' && own && own.c[y] || (logs.c[y] || {})[pid] || [], had = rows.reduce(function (t, r) { return r[0] === week ? t : add(t, Object.assign(unpack(r, 5), {games: r[1] === -2 ? r[2] : 1})); }, {});
      var gain = {games: s.games - num(had.games)};
      if (gain.games < 1) continue;
      KEYS.forEach(function (k) { gain[k] = s[k] - num(had[k]); });
      // More than one game at once means some were played before this was kept.
      if (gain.games > 1 || !f) log('c', y, pid, [-1, -2, gain.games, 0, 0].concat(pack(gain)), pid === 'me');
      else log('c', y, pid, [week, f[0], f[1], f[2], f[3]].concat(pack(gain)), pid === 'me', {n: get(p, 'fname') + ' ' + get(p, 'lname'), pos: posOf(p), club: me});
    }
    // The school you just played keeps its own box score.
    if (f) {
      var t = root.gml_Script_s_get_team_by_id(m, m, f[0]), roster = C.exists(t) ? root.rb_dynasty_from_team(t) : null;
      (roster || []).forEach(function (p) {
        var g = p.lastGame;
        if (g && g.stats && num(g.year) === y && num(g.week) === week) log('c', y, p.id, [week, me, f[1] ? 0 : 1, f[3], f[2]].concat(pack(caught(g.stats, p.pos))), false, {n: p.name, pos: p.pos, club: f[0]});
      });
    }
  }
  function keepAwards() {
    var s = C.state(), win = s && LTB.life && LTB.life.awardBook(s).win;
    if (win) Object.keys(win).forEach(function (k) { book.aw[k] = win[k].filter(function (r) { return !r[5]; }).map(function (r) { return [r[0], r[1], r[2]]; }); });
  }
  R.week.listen('ltb.stats', {before: function (ctx) {
    try {
      var m = ctx.master;
      if (!m || !C.playerSeason(m)) return;
      if (!H.context() || !H.context().pro) ownWeek(m, num(ctx.week));
      keepAwards();
      cache = {};
    } catch (e) { C.warn('LTB stats week', e); }
  }});
  H.week('ltb.stats', function () { cache = {}; try { keepAwards(); prune(); } catch (e) { C.warn('LTB stats', e); } });
  // College players who left school and were not drafted are dropped after a year.
  function prune() {
    var m = C.master(), y = m && num(m.gmlyear);
    if (!y || book.pruned === y) return;
    book.pruned = y;
    var keep = {me: 1}, st = root.RBC27ProLeague.state();
    (st && st.teams || []).concat([st && st.market || []]).forEach(function (r) { r.forEach(function (p) { if (p.college && p.college.ref) keep[p.college.ref] = 1; }); });
    Object.keys(book.c).forEach(function (id) { var rows = book.c[id].y; if (!keep[id] && rows.length && rows[rows.length - 1][0] < y - 1) delete book.c[id]; });
  }

  // ---- Reading it back ----------------------------------------------------------------------------
  function season(y) { return 2025 + num(y); }
  function nflPlayers() {
    if (cache.n) return cache.n;
    var st = root.RBC27ProLeague.state(), out = [], e = st && st.rbPlayerCareer;
    (st && st.teams || []).concat(st ? [st.market] : []).forEach(function (list, club) { list.forEach(function (p) {
      out.push({id: p.id, n: p.name, pos: p.pos, club: club < 32 ? club : -1, age: p.age, ovr: p.ovr, s: caught(p.seasonStats, p.pos) || {}, c: caught(p.careerStats, p.pos) || {}, col: p.college, skin: p.skin, me: !!(e && p.rbCareerProspect === e.ref)});
    }); });
    return cache.n = out;
  }
  function collegePlayers() {
    if (cache.c) return cache.c;
    var m = C.master(), out = [], me = num(m.gmlmyteam_id), own = H.context(), pro = own && own.pro;
    for (var i = 0; i < root.ds_list_size(m.gmlteamlist); i++) {
      var t = root.ds_list_find_value(m.gmlteamlist, i), uid = C.exists(t) ? num(get(t, 'uid')) : -1;
      if (uid < 0 || !watched(uid)) continue;
      var conf = num(get(t, 'conference'));
      if (uid === me && !pro) {
        for (var j = 0; j < root.ds_list_size(m.gmlroster); j++) {
          var p = root.ds_list_find_value(m.gmlroster, j);
          if (C.exists(p)) out.push({id: pidOf(m, p), n: get(p, 'fname') + ' ' + get(p, 'lname'), pos: posOf(p), club: uid, conf: conf, age: num(get(p, 'age')), s: caught(mapStats(p, 'season_'), posOf(p)), c: caught(mapStats(p, 'career_'), posOf(p)), me: p === C.player(m),
            face: [num(get(p, 'skin')), num(get(p, 'face_x')), num(get(p, 'face_y')), num(get(p, 'face_set'))]});
        }
        continue;
      }
      (root.rb_dynasty_from_team(t) || []).forEach(function (p) {
        out.push({id: p.id, n: String(p.name), pos: String(p.pos), club: uid, conf: conf, age: num(p.age), stars: p.stars, s: caught(p.stats, p.pos) || {}, c: caught(p.careerStats, p.pos) || {}, face: [num(p.skin), num(p.face_x), num(p.face_y), 0]});
      });
    }
    return cache.c = out;
  }
  function live(lvl) { return lvl === 'n' ? nflPlayers() : collegePlayers(); }
  function nowYear(lvl) { var st = root.RBC27ProLeague.state(); return lvl === 'n' ? num(st && st.year) : num(C.master().gmlyear); }
  // Past seasons in the book, newest first.
  function yearsOf(lvl) {
    var k = 'y' + lvl;
    if (!cache[k]) { var set = {}; Object.keys(book[lvl]).forEach(function (id) { book[lvl][id].y.forEach(function (r) { set[r[0]] = 1; }); }); delete set[nowYear(lvl)]; cache[k] = Object.keys(set).map(Number).sort(function (a, b) { return b - a; }); }
    return cache[k];
  }
  function confOf(uid) { var k = 'conf'; if (!cache[k]) { cache[k] = {}; collegePlayers().forEach(function (p) { cache[k][p.club] = p.conf; }); } return cache[k][uid]; }
  // Everyone's numbers for one season, or whole careers ('all').
  function pool(lvl, y) {
    var k = 'p' + lvl + y;
    if (cache[k]) return cache[k];
    var out;
    if (y === 'all') {
      var on = {};
      out = live(lvl).map(function (p) { on[p.id] = 1; return Object.assign({}, p, {s: p.c}); });
      if (lvl === 'n') Object.keys(book.n).forEach(function (id) { if (on[id]) return; var b = book.n[id], t = {}; b.y.forEach(function (r) { add(t, Object.assign(unpack(caughtRow(r, b.p, 4), 4), {games: r[3]})); }); out.push({id: id, n: b.n, pos: b.p, club: b.y[b.y.length - 1][1], s: t, c: t, gone: true}); });
    } else if (y === nowYear(lvl)) out = live(lvl);
    else {
      out = [];
      Object.keys(book[lvl]).forEach(function (id) { var b = book[lvl][id], r = b.y.find(function (q) { return q[0] === y; }); if (r) r = caughtRow(r, b.p, 4), out.push({id: id, n: b.n, pos: b.p, club: r[1], conf: lvl === 'c' ? confOf(r[1]) : null, age: r[2], s: Object.assign(unpack(r, 4), {games: r[3]}), me: id === 'me'}); });
    }
    return cache[k] = out;
  }
  function find(lvl, id) {
    var p = live(lvl).find(function (q) { return String(q.id) === String(id); });
    if (p) return p;
    var b = book[lvl][id];
    if (!b) return null;
    var last = b.y[b.y.length - 1];
    return {id: id, n: b.n, pos: b.p, club: last[1], age: last[2], s: {}, c: null, gone: true, face: b.face, me: id === 'me'};
  }
  // Your college seasons before the book was kept come from the career itself.
  function fromCareer(q, pos) {
    var g = group(pos), s = {games: num(q.g), fumbles: num(q.fumbles)};
    if (g === 'QB') Object.assign(s, {attempts: q.att, complete: q.comp, yards: q.yds, touchdowns: q.td, int: q.int, rush_attempts: q.carries, rush_yards: q.rushYds || q.rush, rush_touchdowns: q.rushTd});
    else if (g === 'RB') Object.assign(s, {complete: q.rec, yards: q.recYds, touchdowns: num(q.td) - num(q.rushTd), rush_attempts: q.carries, rush_yards: q.rushYds, rush_touchdowns: q.rushTd});
    else if (g === 'WR') Object.assign(s, {complete: q.rec, yards: q.yds, touchdowns: q.td, rush_yards: q.rushYds, rush_touchdowns: q.rushTd});
    else if (g === 'K') Object.assign(s, {attempts: q.fga, complete: q.fg, attempts_XP: q.xpa, complete_XP: q.xp});
    else Object.assign(s, {tackles: q.tackles, sacks: q.sacks, int: q.int});
    KEYS.forEach(function (k) { s[k] = num(s[k]); });
    return s;
  }
  // Every season of a player at one level: [{y, club, age, s}], oldest first.
  function career(lvl, p) {
    var rows = [], b = book[lvl][p.id], now = nowYear(lvl), x = H.context();
    if (b) b.y.forEach(function (r) { r = caughtRow(r, b.p, 4); if (r[0] !== now || !(num(p.s && p.s.games) > 0)) rows.push({y: r[0], club: r[1], age: r[2], s: Object.assign(unpack(r, 4), {games: r[3]})}); });
    if (num(p.s && p.s.games) > 0 && !p.gone) rows.push({y: now, club: p.club, age: p.age, s: p.s, now: true});
    if (p.me && lvl === 'c' && x) (x.s.seasons || []).forEach(function (q) {
      if (q.g && !rows.some(function (r) { return r.y === q.year; })) rows.push({y: q.year, club: num(x.m.gmlmyteam_id), age: 18 + Math.max(0, q.year - num(x.s.enrollmentYear)), s: fromCareer(q, q.position || p.pos), name: q.school});
    });
    else if (p.c && !p.me) {
      var known = rows.reduce(function (t, r) { return add(t, r.s); }, {}), first = rows.length ? Math.min.apply(null, rows.map(function (r) { return r.y; })) : now;
      var n = lvl === 'c' ? Math.max(0, Math.min(3, num(p.age) - 18 - (now - first))) : Math.max(0, Math.min(first - 1, num(p.age) - 21 - (now - first)));
      earlier(p.c, known, n, hash(p.id)).forEach(function (s, i, all) { if (s.games) rows.push({y: first - all.length + i, club: p.club, age: num(p.age) - (now - first) - all.length + i, s: s}); });
    }
    return rows.sort(function (a, b) { return a.y - b.y; });
  }
  // Awards a player won: [{y, lvl, id}]. Yours come from your own trophy case.
  var CODE = {heisman: 'HEIS', maxwell: 'MAXW', camp: 'CAMP', appoy: 'AP POY', obrien: "O'BRIEN", unitas: 'UNITAS', doak: 'DOAK', biletnikoff: 'BILET', mackey: 'MACKEY', butkus: 'BUTKUS', thorpe: 'THORPE', aa1: 'AA-1', aa2: 'AA-2', aa3: 'AA-3',
    conf1: 'CONF-1', conf2: 'CONF-2', natl: 'NATTY', confring: 'CONF', mvp: 'MVP', opoy: 'OPOY', dpoy: 'DPOY', oroy: 'OROY', droy: 'DROY', allpro1: 'AP-1', allpro2: 'AP-2', probowl: 'PB', superbowl: 'SB', sbmvp: 'SBMVP', passing: 'PASS LD', rushing: 'RUSH LD', receiving: 'REC LD', sacks: 'SACK LD', picks: 'INT LD', cpoy: 'CPOY', wpmoy: 'WPMOY'};
  function code(id) { return CODE[id] || String(id).slice(0, 6).toUpperCase(); }
  function honors(lvl, p) {
    var out = [], x = H.context();
    function put(y, id, second) { if (!out.some(function (o) { return o.y === y && o.id === id; })) out.push({y: y, id: id, second: !!second}); }
    if (p.me && x) {
      LTB.life.awardBook(x.s).list.forEach(function (e) {
        var pro = /^NFL (\d+)/.exec(e.y), col = /^YEAR (\d+)/.exec(e.y), first = x.pro && x.pro.entry ? x.pro.entry.rookieYear : 0;
        if (lvl === 'n' && pro) put(first + Number(pro[1]) - 1, e.a, e.r === 'FINALIST');
        if (lvl === 'c' && col) put(Number(col[1]), e.a, e.r === 'FINALIST');
      });
      return out;
    }
    if (lvl === 'n') {
      var st = root.RBC27ProLeague.state(), aw = st && st.rbAwards || {};
      Object.keys(aw).forEach(function (y) {
        var a = aw[y], hit = function (v) { return v && String(v.id) === String(p.id); };
        if (!a) return;
        (a.mvp || []).forEach(function (v, i) { if (hit(v) && (i === 0 || i < 5)) put(Number(y), 'mvp', i > 0); });
        ['opoy', 'dpoy', 'oroy', 'droy'].forEach(function (k) { if (hit(a[k])) put(Number(y), k); });
        if ((a.allPro || []).some(hit)) put(Number(y), 'allpro1');
      });
      (st && st.history || []).forEach(function (g) { if (g.champ == null) return; var r = career('n', p).find(function (q) { return q.y === g.year; }); if (r && r.club === g.champ) put(g.year, 'superbowl'); });
      Object.keys(book.aw).forEach(function (k) { if (k[0] === 'n') book.aw[k].forEach(function (r) { if (r[1] === p.n) { var q = career('n', p).find(function (v) { return v.y === Number(k.slice(1)); }); if (q && q.club === num(r[2])) put(Number(k.slice(1)), r[0]); } }); });
    } else {
      var past = A.history(C.master());
      Object.keys(past).forEach(function (y) {
        var a = past[y], hit = function (v) { return v && v.n === p.n && num(v.uid) === p.club; };
        if (hit(a.heisman)) put(Number(y), 'heisman');
        if ((a.allAmerica || []).some(hit)) put(Number(y), 'aa1');
      });
      Object.keys(book.aw).forEach(function (k) { if (k[0] === 'c') book.aw[k].forEach(function (r) { if (r[1] === p.n && num(r[2]) === p.club) put(Number(k.slice(1)), r[0]); }); });
    }
    return out;
  }
  function gamesOf(lvl, p, y) {
    var own = p.me && mine();
    var rows = own && own[lvl][y] ? own[lvl][y] : (logs[lvl][y] || {})[p.id] || [];
    return rows.map(function (r) { return caughtRow(r, p.pos, 5); });
  }
  // Every season the league has finished here, newest first.
  function pastYears(lvl) { return Object.keys((book.an || {})[lvl] || {}).map(Number).concat(yearsOf(lvl)).filter(function (y, i, a) { return a.indexOf(y) === i && y !== nowYear(lvl); }).sort(function (a, b) { return b - a; }); }
  // The best mark for a record in one year: [value, name, position, club, player].
  function topOf(lvl, y, id) {
    var kept = ((book.an || {})[lvl] || {})[y], r = RECS.find(function (q) { return q[0] === id; }), best = kept && kept[id] || null;
    if (!kept || y === nowYear(lvl)) pool(lvl, y).forEach(function (p) { var v = recOf(r, p.pos, p.s); if (v > 0 && (!best || v > best[0])) best = [v, p.n, p.pos, p.club, p.id]; });
    return best;
  }
  function topCareer(lvl, id) {
    var r = RECS.find(function (q) { return q[0] === id; }), best = ((book.cb || {})[lvl] || {})[id] || null;
    pool(lvl, 'all').forEach(function (p) { var v = recOf(r, p.pos, p.s); if (v > 0 && (!best || v > best[0])) best = [v, p.n, p.pos, p.club, p.id]; });
    return best;
  }
  // On opening a career: this season's games come back before the next week is played.
  function warm() {
    if (!book.used) return;
    ['c', 'n'].forEach(function (lvl) { try { var y = nowYear(lvl); if (y && !loaded[lvl + y]) need(lvl, y); } catch (_) {} });
  }
  Object.assign(Stats, {warm: warm, pastYears: pastYears, topOf: topOf, topCareer: topCareer, pool: pool, find: find, career: career, honors: honors, gamesOf: gamesOf, need: need, book: function () { return book; }, logs: function () { return logs; }, yearsOf: yearsOf, nowYear: nowYear, flush: flush, season: season, teamName: teamName, shortName: shortName, logo: logo, brief: brief, pager: pager, live: live, byId: byId, confOf: confOf, watched: watched, mine: mine, fillHighs: fillHighs, noLeague: noLeague, isLoaded: function (lvl, y) { return !!(loaded[lvl + y] && loaded[lvl + y].done); }, stamp: function () { return ticks; }, bust: function () { cache = {}; }});

  // ---- Screens ---------------------------------------------------------------------------------------
  var ui = H.ui, text = ui.text, box = ui.box, gold = ui.gold, green = ui.green, muted = ui.muted, INK = 'var(--j-ink,#211930)', STRIP = 'var(--j-strip,#372a50)', SEL = 'var(--j-sel,#76557c)';
  function teamName(lvl, club) {
    if (club == null || club < 0) return 'FREE AGENT';
    if (lvl === 'n') return root.RBC27ProLeague.team(club);
    var m = C.master(), t = root.gml_Script_s_get_team_by_id(m, m, club);
    return C.exists(t) ? String(get(t, 'name')) : '?';
  }
  function shortName(lvl, club) {
    if (club == null || club < 0) return 'FA';
    if (lvl === 'n') return String((root.RBC27Franchise.club(club) || {}).code || '?');
    var m = C.master(), t = root.gml_Script_s_get_team_by_id(m, m, club);
    return C.exists(t) ? String(get(t, 'tla') || get(t, 'name')).toUpperCase() : '?';
  }
  function logo(lvl, club, x, y, size) { return club >= 0 ? ui.logo(club, x, y, size, lvl === 'n') : ''; }
  // A long name in a table row: first initial and last name.
  function brief(n, w, size) {
    if (ui.wide(n) * size <= w) return n;
    var p = String(n).trim().split(/ +/), first = p[0].charAt(0) + '. ', rest = p.slice(1);
    if (ui.wide(first + rest.join(' ')) * size <= w || rest.length < 2) return first + rest.join(' ');
    if (/^(jr|sr|i{1,3}|iv|v)\.?$/i.test(rest[rest.length - 1]) && rest.length > 1) rest.pop();
    return first + rest[rest.length - 1]; // no middle names, no suffix
  }
  function openCard(lvl, id) { H.open('statCard'); var f = H.frame(); f.lvl = lvl; f.pid = id; f.tab = 0; f.page = 0; f.yr = null; H.refresh(); }
  Stats.openCard = openCard;
  Stats.openMine = function () { var x = H.context(); openCard(x.pro ? 'n' : 'c', x.pro && x.pro.player ? x.pro.player.id : 'me'); };
  function pager(f, key, pages, page, x) {
    if (pages < 2) return '';
    return H.button('<', x, 237, 28, 29, function () { f[key] = (page + pages - 1) % pages; }, 'j-tab') + text((page + 1) + '/' + pages, x + 28, 237, 40, 29, 8, muted, 'center') + H.button('>', x + 68, 237, 28, 29, function () { f[key] = (page + 1) % pages; }, 'j-tab');
  }
  function noLeague() { return {title: 'LEAGUE STATS', extra: box(10, 40, 460, 180, INK) + text('Stats start with a signed career save.', 20, 118, 440, 24, 9, muted, 'center')}; }

  H.page('leagueStats', function (x) {
    if (x.preview || x.setup) return noLeague();
    var f = H.frame(), lvl = f.lvl || (x.pro ? 'n' : 'c'), pro = lvl === 'n', cat = CATS[f.cat || 0], now = nowYear(lvl), years = [now].concat(yearsOf(lvl), ['all']);
    var y = years[Math.min(f.year || 0, years.length - 1)], scope = f.scope || 0, me = x.pro ? x.pro.club : num(x.m.gmlmyteam_id), cols = f.adv ? cat.adv : cat.cols, col = cols.indexOf(f.sort) >= 0 ? f.sort : f.adv ? cat.advSort : cat.sort;
    var home = pro ? x.pro ? me : -1 : num(x.m.gmlmyteam_id), scopes = pro ? ['ALL TEAMS', home < 0 ? 'AFC' : home < 16 ? 'AFC' : 'NFC', home >= 0 ? 'MY TEAM' : 'NFC'] : ['ALL TEAMS', 'MY CONF', 'MY SCHOOL'];
    var all = pool(lvl, y).filter(function (p) {
      if (!scope) return true;
      if (pro) return scopes[scope] === 'AFC' ? p.club >= 0 && p.club < 16 : scopes[scope] === 'NFC' ? p.club >= 16 : p.club === home;
      return scope === 1 ? p.conf === confOf(home) : p.club === home;
    });
    var list = rank(all, cat, col, pro).slice(0, 100), size = 9, pages = Math.max(1, Math.ceil(list.length / size)), page = Math.min(f.page || 0, pages - 1), out = '';
    CATS.forEach(function (c, i) { out += H.button(c.name, 10 + 75 * i, 32, 73, 22, function () { f.cat = i; f.sort = null; f.page = 0; }, c === cat ? 'j-selected' : 'j-tab'); });
    out += H.button('ADVANCED', 389, 32, 81, 22, function () { f.adv = !f.adv; f.sort = null; f.page = 0; }, f.adv ? 'j-primary' : 'j-tab', false, {'aria-pressed': !!f.adv});
    out += box(10, 57, 460, 16, INK) + text('PLAYER', 50, 57, 90, 16, 7, muted) + text('POS', 164, 57, 24, 16, 7, muted, 'center');
    var grid = layout(cols, 190, 278);
    grid.forEach(function (o) {
      var c = o.c;
      out += H.button(COL[c][0], o.x, 57, o.w, 16, function () { f.sort = c; f.page = 0; }, 'j-quiet' + (c === col ? ' ltb-sort' : ''), false, {'aria-label': 'Sort by ' + COL[c][0], 'aria-pressed': c === col});
      if (c === col) out += box(o.x + 3, 72, o.w - 6, 1, gold);
    });
    list.slice(page * size, page * size + size).forEach(function (p, i) {
      var top = 75 + i * 17.4, n = page * size + i + 1, cells = text(n, 2, 0, 18, 17, 7, gold, 'right') + logo(lvl, p.club, 23, 1, 15) + text(brief(p.n, 112, 7.6), 41, 0, 112, 17, 8, p.me ? gold : '#fff') + text(p.pos, 154, 0, 24, 17, 7, muted, 'center');
      grid.forEach(function (o) { cells += text(show(o.c, p.s, pro), o.x - 10, 0, o.w, 17, 7.6, o.c === col ? gold : '#fff', 'center'); });
      out += box(10, top, 460, 16.4, p.me ? SEL : i % 2 ? INK : STRIP) + H.button(ui.cell(cells), 10, top, 460, 16.4, function () { openCard(lvl, p.id); }, 'j-quiet', true, {'aria-label': p.n});
    });
    if (!list.length) out += text(y === now ? 'No games played yet this season.' : 'Nobody qualifies here.', 20, 140, 440, 20, 9, muted, 'center');
    var foot = H.button(pro ? 'NFL' : 'COLLEGE', 150, 237, 62, 29, function () { H.frame().lvl = pro ? 'c' : 'n'; f.page = f.year = f.scope = 0; }, 'j-tab') +
      H.button(y === 'all' ? 'CAREER' : String(season(y)), 214, 237, 54, 29, function () { f.year = ((f.year || 0) + 1) % years.length; f.page = 0; }, 'j-tab') +
      H.button(scopes[scope], 270, 237, 78, 29, function () { f.scope = (scope + 1) % 3; f.page = 0; }, 'j-tab') + pager(f, 'page', pages, page, 374);
    return {title: 'LEAGUE STATS', extra: out, footer: foot};
  });

  // Who led the league in a column, and where a player finished.
  var MAIN = {QB: 0, RB: 1, WR: 2, DEF: 3, K: 4};
  function ordered(lvl, y, g, c) {
    var k = 'o' + lvl + y + g + c;
    if (!cache[k]) cache[k] = rank(pool(lvl, y), CATS[MAIN[g]], c, lvl === 'n').slice(0, 10);
    return cache[k];
  }
  function leads(lvl, y, g, c, id) {
    if (c === 'G' || MAIN[g] == null || g === 'RB' && (c === 'REC' || c === 'YDS' || c === 'TD') || g !== 'RB' && (c === 'RYD' || c === 'RTD' || c === 'RAT')) return false;
    if (c === 'INT' && g === 'QB' || c === 'FUM' || c === 'INP') return false; // nobody wants to lead these
    var first = ordered(lvl, y, g, c)[0];
    return !!first && String(first.id) === String(id);
  }
  var PLACES = {QB: [['YDS', 'PASS YARDS'], ['TD', 'PASS TD'], ['RTG', 'RATING'], ['PCT', 'COMPLETION %']], RB: [['RYD', 'RUSH YARDS'], ['RTD', 'RUSH TD'], ['RAV', 'YARDS A CARRY']], WR: [['YDS', 'REC YARDS'], ['TD', 'REC TD'], ['REC', 'CATCHES']],
    DEF: [['TKL', 'TACKLES'], ['SCK', 'SACKS'], ['INT', 'INTERCEPTIONS']], K: [['FGM', 'FIELD GOALS'], ['PTS', 'POINTS']], OL: []};
  function places(lvl, y, g, id) {
    return PLACES[g].map(function (c) { var list = ordered(lvl, y, g, c[0]), at = list.findIndex(function (q) { return String(q.id) === String(id); }); return at < 0 ? null : {c: c[0], n: c[1], at: at + 1, s: list[at].s}; })
      .filter(Boolean).sort(function (a, b) { return a.at - b.at; });
  }
  H.page('statCard', function (x) {
    if (x.preview || x.setup) return noLeague();
    var f = H.frame(), lvl = f.lvl || 'c', p = f.pid != null && find(lvl, f.pid);
    if (!p) return {title: 'PLAYER STATS', extra: box(10, 40, 460, 180, INK) + text('No stats for this player yet.', 20, 118, 440, 24, 9, muted, 'center')};
    var pro = lvl === 'n', g = group(p.pos), tab = f.tab || 0, kind = ['car', 'adv', 'log', 'split', 'best', 'award'][tab], cols = (kind === 'adv' ? ADV : CARD)[g], flat = cols[0].concat(cols[1]), rows = career(lvl, p), now = nowYear(lvl), won = honors(lvl, p), out = '';
    var total = rows.reduce(function (t, r) { return add(t, r.s); }, {}), top = rows.find(function (r) { return r.now; }) || rows[rows.length - 1];
    if (pro && p.c && num(p.c.games) >= num(total.games)) total = p.c;
    var face = p.me ? x : {...x, p: null, pro: pro ? {club: p.club} : null, setup: false};
    var headline = {QB: ['G', 'YDS', 'TD', 'INT', 'RTG'], RB: ['G', 'RYD', 'RTD', 'RAV', 'REC'], WR: ['G', 'REC', 'YDS', 'TD', 'CAV'], DEF: ['G', 'TKL', 'SCK', 'INT', 'TPG'], K: ['G', 'FGM', 'FGA', 'PCT', 'PTS'], OL: ['G']}[g];
    // Name, team and the two lines everyone looks for first: this season and career.
    out += box(10, 33, 460, 58, INK) + (p.me ? ui.portrait(x, 12, 35, 54) : ui.person(face, {name: p.n, pos: p.pos, face: p.face || [num(p.skin) % 3, hash(p.id) % 8, 0, 0]}, 12, 35, 54)) +
      text(p.n, 70, 35, 142, 17, 11, p.me ? gold : '#fff') + logo(lvl, p.club, 70, 54, 18) + text(p.pos + '   ' + teamName(lvl, p.club).toUpperCase(), 92, 53, 120, 11, 7, '#fff') +
      text(p.gone ? 'RETIRED' : (p.age ? 'AGE ' + p.age : '') + (p.ovr ? '   ' + p.ovr + ' OVR' : p.stars ? '   ' + p.stars + ' STARS' : ''), 92, 65, 120, 10, 7, muted) +
      text(won.length ? won.filter(function (o) { return !o.second; }).length + ' AWARDS' : pro && p.col ? 'COLLEGE: ' + String(p.col.school).toUpperCase() : '', 70, 77, 142, 11, 7, gold);
    var hw = 200 / headline.length;
    headline.forEach(function (c, i) { out += text(COL[c][0], 266 + i * hw, 35, hw, 11, 7, muted, 'center'); });
    [[top ? String(season(top.y)) : 'SEASON', top && top.s || {}], ['CAREER', total]].forEach(function (r, i) {
      var yy = 47 + i * 21;
      out += box(218, yy, 248, 19, i ? STRIP : 'var(--j-lift,#49345f)') + text(r[0], 222, yy, 44, 19, 7, i ? gold : '#fff');
      headline.forEach(function (c, k) { out += text(show(c, r[1], pro), 266 + k * hw, yy, hw, 19, 10, i ? gold : '#fff', 'center'); });
    });
    ['CAREER', 'ADVANCED', 'GAME LOG', 'SPLITS', 'BESTS', 'AWARDS'].forEach(function (n, i) { out += H.button(n, 10 + 77 * i, 94, 75, 21, function () { f.tab = i; f.page = 0; }, i === tab ? 'j-selected' : 'j-tab'); });
    var foot = '', table = kind === 'car' || kind === 'adv', left = kind === 'log' ? 150 : 126, grid = layout(flat, left, table ? 276 : kind === 'log' ? 316 : 340), STEP = 12.5;
    function heads(names) {
      var h = box(10, 118, 460, 13, INK);
      names.forEach(function (n) { h += text(n[0], n[1], 118, n[2], 13, 7, muted, n[3] || 'left'); });
      if (cols[1].length) h += box(grid[cols[0].length].x - 1, 118, 1, 102, 'var(--j-rule,#796093)');
      grid.forEach(function (o, i) { h += text(i >= cols[0].length && g !== 'RB' ? {RYD: 'RUSH', RTD: 'RTD', RAT: 'CAR'}[o.c] || COL[o.c][0] : COL[o.c][0], o.x, 118, o.w, 13, 7, muted, 'center'); });
      return h;
    }
    // Gold marks a number that led the whole league that season.
    function cells(s, yy, hot, led) { return grid.map(function (o) { var on = led && led(o.c); return (on ? box(o.x + 2, yy + 10.6, o.w - 4, 1, gold) : '') + text(show(o.c, s, pro), o.x + .5, yy, o.w - 1, 12, 7.4, hot || (on ? gold : '#fff'), 'center'); }).join(''); }
    // Which seasons have a game log to look at.
    var logged = rows.map(function (r) { return r.y; }).reverse(), yr = logged.indexOf(f.yr) >= 0 ? f.yr : logged[0];
    if (kind === 'best') logged.forEach(function (y) { if (!(p.me && mine() && mine()[lvl][y])) { var one = need(lvl, y); if (!one.done) one.then(function () { if (H.current() === 'statCard') H.refresh(); }); } });
    if (kind === 'log' || kind === 'split') {
      if (yr != null && !(p.me && mine() && mine()[lvl][yr])) { var job = need(lvl, yr); if (!job.done) job.then(function () { if (H.current() === 'statCard') H.refresh(); }); }
      if (logged.length > 1) foot += H.button(String(season(yr)), 150, 237, 62, 29, function () { f.yr = logged[(logged.indexOf(yr) + 1) % logged.length]; f.page = 0; }, 'j-primary');
      else if (yr != null) foot += text(String(season(yr)), 150, 237, 62, 29, 9, gold, 'center');
    }
    if (table) {
      out += heads([['YEAR', 14, 30], ['AGE', 46, 20, 'center'], ['TEAM', 70, 50], ['AWARDS', 404, 64, 'right']]);
      var other = pro && p.me ? career('c', {id: 'me', me: true, pos: p.pos, s: {}, gone: true}).map(function (r) { return Object.assign(r, {col: true}); }) : [];
      if (pro && !p.me && p.col && p.col.ref && book.c[p.col.ref]) other = career('c', {id: p.col.ref, pos: p.pos, s: {}, gone: true, club: p.col.uid}).map(function (r) { return Object.assign(r, {col: true}); });
      var college = other.length ? honors('c', p.me ? {me: true} : {n: p.n, club: p.col && p.col.uid, id: p.col && p.col.ref}) : [];
      var list = rows.slice().reverse().concat(other.reverse()), size = 7, pages = Math.max(1, Math.ceil(list.length / size)), page = Math.min(f.page || 0, pages - 1);
      list.slice(page * size, page * size + size).forEach(function (r, i) {
        var yy = 132 + i * STEP, l = r.col ? 'c' : lvl, mark = (r.col ? college : won).filter(function (o) { return o.y === r.y; }).sort(function (a, b) { return a.second - b.second; });
        out += box(10, yy, 460, 12, r.now ? 'var(--j-lift,#49345f)' : i % 2 ? INK : STRIP) + text(season(r.y), 14, yy, 30, 12, 7.2, r.now ? gold : '#fff') + text(r.age || '', 46, yy, 20, 12, 7, muted, 'center') +
          logo(l, r.club, 69, yy, 12) + text(shortName(l, r.club), 83, yy, 40, 12, 7, r.col ? green : '#fff') + cells(r.s, yy, null, function (c) { return leads(l, r.y, g, c, r.col ? p.me ? 'me' : p.col && p.col.ref : p.id); }) +
          text(mark.slice(0, 2).map(function (o) { return code(o.id) + (o.second ? '-2' : ''); }).join(' ') + (mark.length > 2 ? ' +' + (mark.length - 2) : ''), 404, yy, 65, 12, 6.8, gold, 'right');
      });
      out += box(10, 220, 460, 13.5, SEL) + text('CAREER', 14, 220, 60, 13.5, 7.2, gold) + text(rows.length + (rows.length === 1 ? ' YR' : ' YRS'), 83, 220, 40, 13.5, 7, '#fff') + cells(total, 220, gold);
      foot += pager(f, 'page', pages, page, 374);
    } else if (kind === 'log') {
      out += heads([['WK', 14, 20], ['OPPONENT', 36, 60], ['RESULT', 98, 50]]);
      var games = yr == null ? [] : gamesOf(lvl, p, yr), shown = games.filter(function (r) { return r[1] >= 0; }), missed = games.find(function (r) { return r[1] === -2; });
      var gp = Math.max(1, Math.ceil(shown.length / 7)), gi = Math.min(f.page == null ? 0 : f.page, gp - 1), sum = {};
      shown.forEach(function (r) { add(sum, game(r).s); });
      shown.slice().reverse().slice(gi * 7, gi * 7 + 7).forEach(function (r, i) {
        var q = game(r), yy = 132 + i * STEP, wk = pro && q.wk > 18 ? ['WC', 'DIV', 'CON', 'SB'][q.wk - 19] : q.wk;
        out += box(10, yy, 460, 12, i % 2 ? INK : STRIP) + text(wk, 12, yy, 22, 12, 7, muted, 'center') + text(q.home ? 'vs' : '@', 36, yy, 12, 12, 7, muted) + logo(lvl, q.opp, 49, yy, 12) + text(shortName(lvl, q.opp), 63, yy, 34, 12, 7) +
          text((q.us > q.them ? 'W ' : q.us < q.them ? 'L ' : 'T ') + q.us + '-' + q.them, 98, yy, 50, 12, 7, q.us > q.them ? green : q.us < q.them ? '#ff9a93' : '#fff') + cells(q.s, yy);
      });
      if (!shown.length) out += text(loaded[lvl + yr] && !loaded[lvl + yr].done ? 'Loading games...' : missed ? 'Those games were played before game logs were kept.' : 'No games logged for this season.', 20, 168, 440, 18, 8, muted, 'center');
      else out += box(10, 220, 460, 13.5, SEL) + text(shown.length + ' GAMES', 14, 220, 80, 13.5, 7.2, gold) + cells(sum, 220, gold);
      foot += pager(f, 'page', gp, gi, 374);
    } else if (kind === 'split') {
      out += heads([['SPLIT', 14, 60], ['W-L', 90, 34, 'center']]);
      var played = yr == null ? [] : gamesOf(lvl, p, yr), year0 = rows.find(function (r) { return r.y === yr; }), side = year0 ? year0.club : p.club;
      var more = pro ? [['VS DIVISION', function (g) { return g.opp >> 2 === side >> 2; }], ['VS AFC', function (g) { return g.opp < 16; }], ['VS NFC', function (g) { return g.opp >= 16; }]] :
        [['VS CONFERENCE', function (g) { return confOf(g.opp) != null && confOf(g.opp) === confOf(side); }], ['NON-CONFERENCE', function (g) { return confOf(g.opp) !== confOf(side); }]];
      var opps = []; played.forEach(function (r) { if (r[1] >= 0 && opps.indexOf(r[1]) < 0) opps.push(r[1]); });
      var cut = splits(played, pro ? 18 : 15, more.concat(opps.map(function (o) { return ['VS ' + shortName(lvl, o), function (g) { return g.opp === o; }]; })));
      var sp = Math.max(1, Math.ceil(cut.length / 9)), si = Math.min(f.page || 0, sp - 1);
      foot += pager(f, 'page', sp, si, 374);
      cut.slice(si * 9, si * 9 + 9).forEach(function (r, i) {
        var yy = 132 + i * 11.4;
        out += box(10, yy, 460, 11, i % 2 ? INK : STRIP) + text(r.name, 14, yy, 76, 11, 7, gold) + text(r.w + '-' + r.l, 90, yy, 34, 11, 7, '#fff', 'center') + cells(r.s, yy);
      });
      if (!cut.length) out += text(loaded[lvl + yr] && !loaded[lvl + yr].done ? 'Loading games...' : 'Splits need a game log for this season.', 20, 168, 440, 18, 8, muted, 'center');
    } else if (kind === 'best') {
      // Best single games on the left, places among the whole league on the right.
      var days = [], top10 = [];
      rows.forEach(function (r) { gamesOf(lvl, p, r.y).forEach(function (q) { days.push({y: r.y, row: q}); }); });
      var list_ = highs(days, p.pos);
      out += box(10, 118, 228, 13, INK) + text('CAREER HIGHS', 14, 118, 120, 13, 7, gold) + box(242, 118, 228, 13, INK) + text('TOP 10 SEASONS', 246, 118, 120, 13, 7, gold) + text('LEAGUE RANK', 370, 118, 96, 13, 7, muted, 'right');
      list_.forEach(function (o, i) {
        var yy = 132 + i * 16.6;
        out += box(10, yy, 228, 15.6, i % 2 ? INK : STRIP) + text(o.n, 14, yy, 86, 15.6, 7, '#fff') + text(Math.round(o.v), 98, yy, 34, 15.6, 9, gold, 'center') + logo(lvl, o.opp, 136, yy + 1.5, 12) +
          text((o.home ? 'VS ' : 'AT ') + shortName(lvl, o.opp), 151, yy, 44, 15.6, 7, o.won ? green : '#fff') + text('W' + o.wk + ' ' + season(o.y), 193, yy, 42, 15.6, 6.8, muted, 'right');
      });
      if (!list_.length) out += text(g === 'OL' ? 'Linemen have no box score.' : 'No games logged yet.', 14, 160, 220, 18, 8, muted, 'center');
      rows.slice().reverse().forEach(function (r) { places(lvl, r.y, g, p.id).forEach(function (o) { top10.push(Object.assign({y: r.y}, o)); }); });
      top10.slice(0, 6).forEach(function (o, i) {
        var yy = 132 + i * 16.6;
        out += box(242, yy, 228, 15.6, i % 2 ? INK : STRIP) + text(season(o.y), 246, yy, 32, 15.6, 7, muted) + text(o.n, 280, yy, 96, 15.6, 7, '#fff') + text(show(o.c, o.s, pro), 370, yy, 46, 15.6, 8, '#fff', 'right') + text('#' + o.at, 424, yy, 40, 15.6, 9, o.at === 1 ? gold : green, 'right');
      });
      if (!top10.length) out += text('No top 10 finishes yet.', 246, 160, 220, 18, 8, muted, 'center');
    } else {
      var names = root.LTBLifeData.AWARDS, all = won.map(function (o) { return Object.assign({pro: pro}, o); }).concat(pro && p.me ? honors('c', {me: true}) : []).sort(function (a, b) { return !!b.pro - !!a.pro || b.y - a.y || a.second - b.second; });
      var ap = Math.max(1, Math.ceil(all.length / 12)), ai = Math.min(f.page || 0, ap - 1);
      all.slice(ai * 12, ai * 12 + 12).forEach(function (o, i) {
        var l = 10 + 231 * (i % 2), yy = 118 + 19.2 * Math.floor(i / 2);
        out += box(l, yy, 229, 18, i % 4 < 2 ? STRIP : INK) + ui.sprite(o.second ? 'medals' : 'cup', l + 3, yy + 2, 14) + text((names[o.id] || [o.id])[0] + (o.second ? ' FINALIST' : ''), l + 20, yy, 174, 18, 7.5, o.second ? '#fff' : gold) + text(season(o.y), l + 196, yy, 30, 18, 7, muted, 'right');
      });
      if (!all.length) out += text(p.me ? 'Win one and it shows up here.' : 'No major awards yet.', 20, 168, 440, 18, 8, muted, 'center');
      foot += pager(f, 'page', ap, ai, 374);
    }
    foot += H.button('LEADERS', kind === 'log' || kind === 'split' ? 216 : 150, 237, 84, 29, function () { H.open('leagueStats'); H.frame().lvl = lvl; H.refresh(); }, 'j-tab');
    if (p.club >= 0 && LTB.league && !p.gone) foot += H.button('TEAM', kind === 'log' || kind === 'split' ? 302 : 236, 237, 60, 29, function () { LTB.league.openTeam(lvl, p.club); }, 'j-tab');
    return {title: p.me ? 'MY STATS' : 'PLAYER STATS', extra: out, footer: foot};
  });
  H.page('teamStats', function (x) {
    if (x.preview || x.setup) return noLeague();
    var f = H.frame(), pro = f.lvl ? f.lvl === 'n' : !!x.pro, st = root.RBC27ProLeague.state(), rows = {}, m = x.m, out = '';
    function put(id, us, them) { var r = rows[id] || (rows[id] = {id: id, w: 0, l: 0, t: 0, pf: 0, pa: 0, g: 0}); r.g++; r.pf += us; r.pa += them; if (us > them) r.w++; else if (us < them) r.l++; else r.t++; }
    if (pro) (st && st.weeks || []).slice(0, 18).forEach(function (wk) { wk.forEach(function (g) { if (Number.isFinite(g.h) && Number.isFinite(g.a) && g.h != null && g.a != null) { put(g.home, g.h, g.a); put(g.away, g.a, g.h); } }); });
    else for (var i = 0; i < root.ds_list_size(m.gmlschedule); i++) {
      var q = root.ds_list_find_value(m.gmlschedule, i), as = Number(get(q, 'away_score')), hs = Number(get(q, 'home_score')), a = Number(get(q, 'away_team')), h = Number(get(q, 'home_team'));
      if (!(as >= 0 && hs >= 0) || as + hs === 0 && num(get(q, 'week')) >= num(m.gmlweek)) continue;
      if (watched(h)) put(h, hs, as); if (watched(a)) put(a, as, hs);
    }
    var yards = {};
    live(pro ? 'n' : 'c').forEach(function (p) { var y = yards[p.club] || (yards[p.club] = {p: 0, r: 0, s: 0, i: 0, pt: 0, rt: 0}), g = group(p.pos); if (g === 'QB') { y.p += num(p.s.yards); y.pt += num(p.s.touchdowns); } y.r += num(p.s.rush_yards); y.rt += num(p.s.rush_touchdowns); if (g === 'DEF') { y.s += num(p.s.sacks); y.i += num(p.s.int); } });
    // Yards a defense gave up are what every opponent gained against it.
    var given = {}, def = !!f.def, lv = pro ? 'n' : 'c', yy_ = nowYear(lv), wait = def && need(lv, yy_);
    if (def && !wait.done) wait.then(function () { if (H.current() === 'teamStats') H.refresh(); });
    if (def) {
      if (!cache['g' + lv] && wait.done) {
        var who = byId(lv);
        Object.keys(logs[lv][yy_] || {}).forEach(function (pid) { var q = who[pid], g = q && group(q.pos); if (q) logs[lv][yy_][pid].forEach(function (r) { if (!(r[1] >= 0) || pro && r[0] > 18) return; var o = given[r[1]] || (given[r[1]] = {p: 0, r: 0}); if (g === 'QB') o.p += num(r[7]); o.r += num(r[14]); }); });
        cache['g' + lv] = given;
      }
      given = cache['g' + lv] || given;
    }
    function off(k) { return function (r) { return r.y[k] / r.g; }; }
    function plain(k) { return [function (r) { return r.y[k]; }, function (r) { return r.y[k]; }]; }
    function gave(k) { var v = function (r) { var o = given[r.id] || {p: 0, r: 0}; return (k ? o[k] : o.p + o.r) / r.g; }; return [function (r) { return -v(r); }, function (r) { return round1(v(r)); }]; }
    var COLS = def ? [['W-L', function (r) { return r.w * 1000 - r.l; }, function (r) { return r.w + '-' + r.l + (r.t ? '-' + r.t : ''); }], ['PA/G', function (r) { return -r.pa / r.g; }, function (r) { return round1(r.pa / r.g); }],
      ['YDS/G'].concat(gave()), ['PASS/G'].concat(gave('p')), ['RUSH/G'].concat(gave('r')), ['SACKS'].concat(plain('s')), ['PICKS'].concat(plain('i'))] :
      [['W-L', function (r) { return r.w * 1000 - r.l; }, function (r) { return r.w + '-' + r.l + (r.t ? '-' + r.t : ''); }], ['PF/G', function (r) { return r.pf / r.g; }], ['YDS/G', function (r) { return (r.y.p + r.y.r) / r.g; }],
      ['PASS/G', off('p')], ['RUSH/G', off('r')], ['P TD'].concat(plain('pt')), ['R TD'].concat(plain('rt'))];
    var by = COLS[f.sort || 0], me = pro ? x.pro ? x.pro.club : -1 : num(m.gmlmyteam_id);
    var list = Object.keys(rows).map(function (k) { var r = rows[k]; r.y = yards[k] || {p: 0, r: 0, s: 0, i: 0, pt: 0, rt: 0}; return r; }).sort(function (a, b) { return by[1](b) - by[1](a) || (b.pf - b.pa) - (a.pf - a.pa); });
    var size = 10, pages = Math.max(1, Math.ceil(list.length / size)), page = Math.min(f.page == null ? 0 : f.page, pages - 1);
    out += box(10, 34, 460, 16, INK) + text('TEAM', 54, 34, 90, 16, 7, muted);
    COLS.forEach(function (c, i) { out += H.button(c[0], 180 + i * 41, 34, 41, 16, function () { f.sort = i; f.page = 0; }, 'j-quiet', false, {'aria-label': 'Sort by ' + c[0]}) + (c === by ? box(183 + i * 41, 49, 35, 1, gold) : ''); });
    list.slice(page * size, page * size + size).forEach(function (r, i) {
      var top = 53 + i * 18;
      out += box(10, top, 460, 17, r.id === me ? SEL : i % 2 ? INK : STRIP) + text(page * size + i + 1, 12, top, 20, 17, 7, gold, 'right') + logo(pro ? 'n' : 'c', r.id, 36, top + 1, 15) + text(teamName(pro ? 'n' : 'c', r.id), 55, top, 122, 17, 8, r.id === me ? gold : '#fff') + H.button('', 10, top, 460, 17, function () { LTB.league.openTeam(pro ? 'n' : 'c', r.id); }, 'j-quiet', false, {'aria-label': teamName(pro ? 'n' : 'c', r.id)});
      COLS.forEach(function (c, k) { out += text(c[2] ? c[2](r) : round1(c[1](r)), 180 + k * 41, top, 41, 17, 7.5, c === by ? gold : '#fff', 'center'); });
    });
    if (!list.length) out += text('No games played yet this season.', 20, 130, 440, 20, 9, muted, 'center');
    return {title: 'TEAM STATS', extra: out, footer: H.button(pro ? 'NFL' : 'COLLEGE', 150, 237, 72, 29, function () { f.lvl = pro ? 'c' : 'n'; f.page = 0; }, 'j-tab') + H.button(def ? 'DEFENSE' : 'OFFENSE', 226, 237, 78, 29, function () { f.def = !def; f.sort = 0; f.page = 0; }, 'j-primary', false, {'aria-label': 'Show ' + (def ? 'offense' : 'defense')}) + H.button('PLAYERS', 306, 237, 66, 29, function () { H.open('leagueStats'); }, 'j-tab') + pager(f, 'page', pages, page, 374)};
  });
})(typeof window !== 'undefined' ? window : globalThis);
