/* LTB Retro Bowl Mod: the League section.
 *
 * One home for the whole football world, college and NFL: standings for every
 * conference and division, each week's scores with box scores, the Top 25 or
 * the playoff race, a page for every team, the records book beside the real
 * records, and champions back to the start.
 *
 * Nothing here is saved. Records, scores and rankings are read from the
 * game's own schedule and league, player numbers from ltb-stats.js. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  function num(v) { v = Number(v); return Number.isFinite(v) ? v : 0; }

  // ---- Plain rules ---------------------------------------------------------------------
  function blank(id) { return {id: id, w: 0, l: 0, t: 0, cw: 0, cl: 0, hw: 0, hl: 0, aw: 0, al: 0, nw: 0, nl: 0, pf: 0, pa: 0, g: 0, games: []}; }
  // One finished or coming game goes on both teams' pages. kind: 1 counts
  // toward the season record, 0 is a playoff or title game.
  function put(teams, g) {
    [[g.home, g.away, 1, g.hs, g.as], [g.away, g.home, 0, g.as, g.hs]].forEach(function (s) {
      var t = teams[s[0]], o = teams[s[1]];
      if (!t) return;
      t.games.push({wk: g.wk, opp: s[1], home: !!s[2], us: s[3], them: s[4], done: g.done, kind: g.kind});
      if (!g.done || !g.kind) return;
      var win = s[3] > s[4], lose = s[3] < s[4];
      t.g++; t.pf += s[3]; t.pa += s[4];
      if (win) t.w++; else if (lose) t.l++; else t.t++;
      if (win) t[s[2] ? 'hw' : 'aw']++; else if (lose) t[s[2] ? 'hl' : 'al']++;
      if (o && t.conf != null && o.conf === t.conf) { if (win) t.cw++; else if (lose) t.cl++; }
      else if (win) t.nw++; else if (lose) t.nl++;
    });
  }
  function streak(t) {
    var n = 0, mark = '';
    t.games.filter(function (g) { return g.done; }).sort(function (a, b) { return b.wk - a.wk; }).every(function (g) {
      var m = g.us > g.them ? 'W' : g.us < g.them ? 'L' : 'T';
      if (mark && m !== mark) return false;
      mark = m; n++; return true;
    });
    return mark ? mark + n : '-';
  }
  function pct(w, l, t) { return w + l + num(t) ? (w + num(t) / 2) / (w + l + num(t)) : 0; }
  // Conference record first, then the whole season, then points.
  function order(list) {
    return list.slice().sort(function (a, b) {
      return pct(b.cw, b.cl) - pct(a.cw, a.cl) || b.cw - a.cw || a.cl - b.cl || pct(b.w, b.l, b.t) - pct(a.w, a.l, a.t) || b.w - a.w || (b.pf - b.pa) - (a.pf - a.pa) || num(a.rank || 999) - num(b.rank || 999);
    });
  }
  function rec(t) { return t.w + '-' + t.l + (t.t ? '-' + t.t : ''); }
  function nth(n) { var a = n % 100, b = n % 10; return n + (a > 10 && a < 14 ? 'TH' : b === 1 ? 'ST' : b === 2 ? 'ND' : b === 3 ? 'RD' : 'TH'); }
  var League = {blank: blank, put: put, streak: streak, order: order, rec: rec, pct: pct, nth: nth};
  if (node) { module.exports = League; return; }

  var LTB = root.LTB, C = root.RBC27Career, H = root.RBC27Journey, S = LTB && LTB.stats, D = root.LTBRecords;
  if (!LTB || !C || !H || !S || !S.pool || !D) return;
  var L = {state: function () { return root.RBC27ProLeague && root.RBC27ProLeague.state(); }}; // loads after this file
  LTB.league = League;
  var ui = H.ui, text = ui.text, box = ui.box, gold = ui.gold, green = ui.green, muted = ui.muted, red = '#ff9a93';
  var INK = 'var(--j-ink,#211930)', STRIP = 'var(--j-strip,#372a50)', SEL = 'var(--j-sel,#76557c)', RULE = 'var(--j-rule,#796093)';
  var DIVS = ['EAST', 'WEST', 'NORTH', 'SOUTH'], TIERS = ['', 'FBS', 'FCS', 'DIVISION II'];
  function get(m, k) { return C.get(m, k); }
  // A team name on one line: shorten the usual words before the letters shrink.
  var SHORT = [[/ STATE$/, ' ST'], [/^(NORTH|SOUTH)(WEST|EAST)ERN /, function (_, a, b) { return a[0] + b[0] + ' '; }], [/^(NORTHERN|SOUTHERN|EASTERN|WESTERN|CENTRAL|NORTH|SOUTH) /, function (_, a) { return a[0] + '. '; }], [/^MIDDLE /, 'MID '], [/ CAROLINA/, ' CAR'], [/^MISSISSIPPI /, 'MISS '], [/ (UNIVERSITY|COLLEGE)$/, '']];
  function nm(t, w, size, lead) {
    var n = (lead || '') + String(t.name).toUpperCase();
    for (var i = 0; i < SHORT.length && ui.wide(n) * size > w; i++) n = (lead || '') + n.slice((lead || '').length).replace(SHORT[i][0], SHORT[i][1]);
    return ui.wide(n) * size * .82 > w ? (lead || '') + t.code : n;
  }
  // One line of text: the box is kept too low for a second one.
  function one(s, x, y, w, h, size, color, align) { var k = Math.min(h, size * 1.35); return text(s, x, y + (h - k) / 2, w, k, size, color, align); }
  function confName(c, w, size) {
    var n = c.name.replace(/ (Athletic )?Conference$/i, '').toUpperCase();
    return w && ui.wide(n) * size * .8 > w ? c.tla.toUpperCase() : n;
  }

  // The preseason poll. The base game only sets one when a season rolls over,
  // so in a new career everybody started level and one win over a good team
  // put anyone at number one. Results so far are kept on top.
  League.poll = function (m) {
    if (!m || m.rbHS || m.ltbPoll === num(m.gmlyear)) return false;
    m.ltbPoll = num(m.gmlyear);
    if (num(m.gmlyear) !== 1 || num(m.gmlweek) > 6) return false;
    var list = [], top = 0;
    for (var i = 0; i < root.ds_list_size(m.gmlteamlist); i++) { var t = root.ds_list_find_value(m.gmlteamlist, i); if (C.exists(t) && num(get(t, 'uid')) >= 32) { var p = num(get(t, 'ranking_points')); top = Math.max(top, p); list.push([t, p]); } }
    if (!list.length || top >= 25 * Math.max(1, num(m.gmlweek)) + 20) return false;
    root.gml_Script_s_co_reset_teams_rank(m, m);
    list.forEach(function (r) { var v = num(get(r[0], 'ranking_points')) + r[1]; C.set(r[0], 'ranking_points', v); C.set(r[0], 'ranking_points_season', v); C.set(r[0], 'ranking_pos_prev', 0); });
    [1, 2, 3].forEach(function (tier) { try { root.yyInst(m, m, m.gmlsubdiv_data[tier]).gmlrankings_week = -1; root.gml_Script_s_subdivision_update_rankings(m, m, tier); } catch (_) {} });
    memo = {};
    return true;
  };

  // ---- Reading the world ---------------------------------------------------------------
  var memo = {};
  function stamp() { var m = C.master(), st = L.state(); return [m.gmlyear, m.gmlweek, m.gmlmyteam_id, st && st.year, st && st.week, st && st.phase, S.stamp()].join(':'); }
  function world(lvl) {
    var k = stamp(), was = memo[lvl];
    // Scores can land without the week changing, so look again every few seconds.
    if (was && was.k === k && root.performance.now() - was.at < 4000) return was.v;
    var v = lvl === 'n' ? pros() : college();
    memo[lvl] = {k: k, at: root.performance.now(), v: v};
    return v;
  }
  function college() {
    var m = C.master(), teams = {}, confs = {}, now = num(m.gmlweek), i;
    (m.gmlconferences || []).forEach(function (c) { var o = root.yyInst(m, m, c); if (o) confs[num(o.gmluid)] = {uid: num(o.gmluid), name: String(o.gmlname || ''), tla: String(o.gmltla || ''), tier: num(o.gmltier), teams: []}; });
    for (i = 0; i < root.ds_list_size(m.gmlteamlist); i++) {
      var t = root.ds_list_find_value(m.gmlteamlist, i), uid = C.exists(t) ? num(get(t, 'uid')) : -1;
      if (uid < 32 || Number(get(t, 'active')) === 0) continue;
      var o = blank(uid), cf = num(get(t, 'conference'));
      Object.assign(o, {name: String(get(t, 'name') || '?'), code: String(get(t, 'tla') || get(t, 'name')).toUpperCase(), conf: cf, tier: confs[cf] ? confs[cf].tier : 0,
        pts: num(get(t, 'ranking_points')), force: num(get(t, 'offense')) + num(get(t, 'defense')) + num(get(t, 'rb_nil_prestige')) / 8, prev: Math.floor(num(get(t, 'ranking_pos_prev'))),
        real: {w: num(get(t, 'wins')), l: num(get(t, 'losses')), t: num(get(t, 'ties')), cw: num(get(t, 'wins_cnf')), cl: num(get(t, 'losses_cnf'))}});
      teams[uid] = o;
      if (confs[cf]) confs[cf].teams.push(o);
    }
    var weeks = {};
    for (i = 0; i < root.ds_list_size(m.gmlschedule); i++) {
      var f = root.ds_list_find_value(m.gmlschedule, i);
      if (!C.exists(f)) continue;
      var a = Number(get(f, 'away_team')), h = Number(get(f, 'home_team')), as = Number(get(f, 'away_score')), hs = Number(get(f, 'home_score')), wk = num(get(f, 'week'));
      if (!(a >= 32 && h >= 32) || !teams[a] || !teams[h]) continue;
      var g = {wk: wk, home: h, away: a, hs: hs, as: as, done: as >= 0 && hs >= 0 && !(as + hs === 0 && wk >= now), kind: 1, cid: Number(get(f, 'cid')), day: String(get(f, 'kickoff_day') || ''), name: String(get(f, 'rivalry_name') || '')};
      put(teams, g);
      (weeks[wk] = weeks[wk] || []).push(g);
    }
    // The game's own win totals are the official ones.
    Object.keys(teams).forEach(function (k) { var o = teams[k], r = o.real; if (r.w + r.l + r.t >= o.w + o.l + o.t) { o.w = r.w; o.l = r.l; o.t = r.t; } if (r.cw + r.cl >= o.cw + o.cl) { o.cw = r.cw; o.cl = r.cl; } });
    var out = {lvl: 'c', teams: teams, confs: confs, weeks: weeks, now: now, last: Math.max.apply(null, Object.keys(weeks).map(Number).concat([1])), ranked: {}, pre: false};
    [1, 2, 3].forEach(function (tier) { out.ranked[tier] = ranked(m, tier, teams, out); });
    if (!Object.keys(weeks).some(function (k) { return weeks[k].some(function (g) { return g.done; }); })) out.pre = true;
    return out;
  }
  function ranked(m, tier, teams, out) {
    var list = [];
    try {
      root.gml_Script_s_subdivision_update_rankings(m, m, tier);
      list = (root.yyInst(m, m, m.gmlsubdiv_data[tier]).gmlrankings || []).map(function (r) { var o = root.yyInst(m, m, r); return teams[num(o && o.gmluid)]; }).filter(Boolean);
    } catch (e) { C.warn('rankings', e); }
    if (!list.length) {
      // Before the first poll: the teams everyone expects to be good.
      if (tier === 1) out.pre = true;
      list = Object.keys(teams).map(function (k) { return teams[k]; }).filter(function (t) { return t.tier === tier; }).sort(function (a, b) { return b.pts - a.pts || b.w - b.l - a.w + a.l || b.force - a.force || a.id - b.id; });
    }
    list.forEach(function (t, i) { t.rank = i + 1; });
    return list;
  }
  function pros() {
    var st = L.state(), F = root.RBC27FranchiseCore, teams = {}, weeks = {}, i;
    if (!st || !st.weeks) return null;
    for (i = 0; i < 32; i++) { var c = root.RBC27Franchise.club(i); teams[i] = Object.assign(blank(i), {name: String(c.mascot), city: String(c.city), code: String(c.code), conf: i >> 4, div: i >> 2, tier: 1}); }
    st.weeks.forEach(function (games, w) {
      weeks[w + 1] = (games || []).filter(function (g) { return teams[g.home] && teams[g.away]; }).map(function (g) {
        var done = g.h != null && g.a != null && Number.isFinite(g.h) && Number.isFinite(g.a), o = {wk: w + 1, home: g.home, away: g.away, hs: done ? g.h : -1, as: done ? g.a : -1, done: done, kind: w < 18 ? 1 : 0, neutral: !!g.neutral};
        put(teams, o);
        return o;
      });
    });
    var rows = F.table(st), all = Object.keys(teams).map(Number).sort(function (a, b) { return F.compareRecord(rows[a], rows[b]) || (teams[b].pf - teams[b].pa) - (teams[a].pf - teams[a].pa) || a - b; });
    all.forEach(function (id, n) { teams[id].rank = n + 1; });
    return {lvl: 'n', teams: teams, weeks: weeks, now: num(st.week), last: Math.max(18, st.weeks.length), places: F.placesFor(rows), seeds: st.seeds && st.seeds.length === 2 && st.week > 18 ? st.seeds : F.seeds(rows), rows: rows, year: num(st.year), over: st.phase !== 'season'};
  }
  function weekName(lvl, w) {
    if (lvl === 'n') return w > 18 ? ['WILD CARD', 'DIVISIONAL', 'CONF TITLES', 'SUPER BOWL'][w - 19] || 'WEEK ' + w : 'WEEK ' + w;
    var m = C.master();
    try { return String(root.gml_Script_s_get_week_name(m, m, w)).toUpperCase(); } catch (_) { return 'WEEK ' + w; }
  }
  function level(f, x) { return f.lvl || (x.pro ? 'n' : 'c'); }
  function mineId(lvl, x) { return lvl === 'n' ? x.pro ? x.pro.club : -1 : x.pro ? -1 : num(x.m.gmlmyteam_id); }
  function go(id, opts) { H.open(id); Object.assign(H.frame(), opts || {}); H.refresh(); }
  League.openTeam = function (lvl, id) { if (id >= 0) go('lgTeam', {lvl: lvl, team: id, tab: 0, page: 0}); };
  League.openBox = function (lvl, g) { go('lgBox', {lvl: lvl, game: {wk: g.wk, home: g.home, away: g.away}}); };
  function mark(lvl, id, x, y, size) { return S.logo(lvl, id, x, y, size); }
  function toggle(f, lvl, clear) { return H.button(lvl === 'n' ? 'NFL' : 'COLLEGE', 150, 237, 66, 29, function () { f.lvl = lvl === 'n' ? 'c' : 'n'; f.page = 0; (clear || []).forEach(function (k) { delete f[k]; }); }, 'j-tab', false, {'aria-label': 'Showing ' + (lvl === 'n' ? 'NFL. Switch to college' : 'college. Switch to NFL')}); }
  function waiting(title) { return {title: title, extra: box(10, 40, 460, 180, INK) + text('The NFL season has not started yet.', 20, 118, 440, 24, 9, muted, 'center')}; }
  function head(cols, y) { return box(10, y, 460, 13, INK) + cols.map(function (c) { return text(c[0], c[1], y, c[2], 13, 7, muted, c[3] || 'center'); }).join(''); }
  function rowFill(i, on) { return on ? SEL : i % 2 ? INK : STRIP; }

  // ---- League home ---------------------------------------------------------------------
  H.page('league', function (x) {
    if (x.preview || x.setup) return S.noLeague();
    var f = H.frame(), lvl = level(f, x), pro = lvl === 'n', w = world(lvl), me = mineId(lvl, x), out = '';
    if (!w) { f.lvl = 'c'; lvl = 'c'; pro = false; w = world('c'); me = mineId('c', x); }
    var home = w.teams[me], list, name;
    if (pro) { var d = home ? home.div : 1; list = w.places[d].map(function (id) { return w.teams[id]; }); name = (d < 4 ? 'AFC ' : 'NFC ') + DIVS[d % 4]; }
    else { var c = w.confs[home ? home.conf : x.pro ? 17 : 0] || Object.keys(w.confs).map(function (k) { return w.confs[k]; }).find(function (q) { return q.tier === 1 && q.teams.length; }); list = order(c.teams); name = confName(c); }
    var show = list.slice(0, 6), at = list.indexOf(home);
    if (at > 5) show[5] = home;
    out += box(10, 34, 228, 113, INK) + text(name, 16, 36, 150, 13, 8, gold) + text(pro ? 'W-L' : 'CONF', 168, 36, 34, 13, 7, muted, 'center') + text(pro ? 'DIFF' : 'ALL', 202, 36, 34, 13, 7, muted, 'center');
    show.forEach(function (t, i) {
      var y = 51 + i * 15.7;
      out += box(12, y, 224, 14.7, t === home ? SEL : 'transparent') + text(list.indexOf(t) + 1, 14, y, 14, 14.7, 7, gold, 'right') + mark(lvl, t.id, 32, y + .8, 13) + one(nm(t, 116, 7.4, !pro && t.rank <= 25 ? '#' + t.rank + ' ' : ''), 49, y, 118, 14.7, 7.4, t === home ? gold : '#fff') +
        text(pro ? rec(t) : t.cw + '-' + t.cl, 168, y, 34, 14.7, 7.6, '#fff', 'center') + text(pro ? (t.pf > t.pa ? '+' : '') + (t.pf - t.pa) : rec(t), 202, y, 34, 14.7, 7.6, muted, 'center') +
        H.button('', 12, y, 224, 14.7, function () { League.openTeam(lvl, t.id); }, 'j-quiet', false, {'aria-label': t.name});
    });
    out += box(242, 34, 228, 113, INK) + text('LEAGUE LEADERS', 248, 36, 150, 13, 8, gold) + text(String(S.season(S.nowYear(lvl))), 420, 36, 44, 13, 7, muted, 'right');
    var y0 = S.nowYear(lvl), pool = S.pool(lvl, y0), any = false;
    [[0, 'YDS', 'PASS'], [1, 'RYD', 'RUSH'], [2, 'YDS', 'CATCH'], [3, 'TKL', 'TACKLES'], [3, 'SCK', 'SACK'], [3, 'INT', 'PICKS']].forEach(function (q, i) {
      var p = S.rank(pool, S.CATS[q[0]], q[1], pro)[0], y = 51 + i * 15.7;
      out += one(q[2], 248, y, 42, 14.7, 6.6, muted);
      if (!p) return;
      any = true;
      out += mark(lvl, p.club, 292, y + .8, 13) + text(S.brief(p.n, 108, 7.4), 309, y, 110, 14.7, 7.4, p.me ? gold : '#fff') + text(S.show(q[1], p.s, pro).replace(/\B(?=(\d{3})+$)/, ','), 416, y, 48, 14.7, 8, gold, 'right') +
        H.button('', 244, y, 224, 14.7, function () { S.openCard(lvl, p.id); }, 'j-quiet', false, {'aria-label': p.n});
    });
    if (!any) out += text('No games played yet.', 292, 90, 170, 16, 8, muted, 'center');
    [['STANDINGS', 'details', function () { go('lgStand', {lvl: lvl}); }], ['SCORES', 'info', function () { go('lgScores', {lvl: lvl}); }], [pro ? 'PLAYOFF RACE' : 'TOP 25', 'star', function () { go('lgTop', {lvl: lvl}); }],
      ['AWARD RACES', 'medals', function () { go('lgRaces', {lvl: lvl}); }], ['PLAYER STATS', 'profile', function () { go('leagueStats', {lvl: lvl}); }], ['TEAM STATS', 'fans', function () { go('teamStats', {lvl: lvl}); }],
      ['RECORDS', 'star_b', function () { go('lgRecords', {lvl: lvl}); }], ['CHAMPIONS', 'cup', function () { go('lgChamps', {lvl: lvl}); }], ['MY STATS', 'condition', function () { S.openMine(); }],
      ['NEWS', 'morale', function () { if (x.pro) H.open('news'); else { H.close(); root.RBC27News.open(); } }], [x.pro ? 'NFL TOP 100' : 'DRAFT BOARD', 'details', function () { H.open('rankings'); }], [pro ? 'SEE COLLEGE' : 'SEE NFL', pro ? 'cup' : 'trophy', function () { f.lvl = pro ? 'c' : 'n'; }]].forEach(function (t, i) {
      out += ui.tile(t[0], t[1], 10 + 77 * (i % 6), 151 + 41 * Math.floor(i / 6), 75, 39, t[2]);
    });
    return {title: pro ? 'NFL LEAGUE' : 'COLLEGE LEAGUE', extra: out, destinations: true, unread: H.inbox(x).unread};
  });

  // ---- Award races ---------------------------------------------------------------------
  // Who would win if the vote were today. The same numbers decide the real vote.
  var AWARD_ABOUT = {heisman: ['HEISMAN', 'Best player in college football'], maxwell: ['MAXWELL', 'Best all-around player'], camp: ['WALTER CAMP', 'Player of the year'], appoy: ['AP PLAYER', 'Player of the year, by the writers'], obrien: ["O'BRIEN", 'Best quarterback'], unitas: ['UNITAS', 'Best senior quarterback'],
    doak: ['DOAK WALKER', 'Best running back'], biletnikoff: ['BILETNIKOFF', 'Best receiver'], mackey: ['MACKEY', 'Best tight end'], outland: ['OUTLAND', 'Best lineman'], joemoore: ['RIMINGTON', 'Best center'], nagurski: ['NAGURSKI', 'Best defender'], bednarik: ['BEDNARIK', 'Defensive player of the year'],
    lombardi: ['LOMBARDI', 'Best in the trenches'], hendricks: ['HENDRICKS', 'Best defensive end'], butkus: ['BUTKUS', 'Best linebacker'], thorpe: ['THORPE', 'Best defensive back'], groza: ['GROZA', 'Best kicker'], alexander: ['ALEXANDER', 'Best freshman'],
    mvp: ['MVP', 'Most valuable player'], opoy: ['OFFENSIVE POY', 'Best on offense, not counting the MVP'], dpoy: ['DEFENSIVE POY', 'Best on defense'], oroy: ['OFF. ROOKIE', 'Best first-year player on offense'], droy: ['DEF. ROOKIE', 'Best first-year player on defense'],
    passing: ['PASSING', 'Most passing yards'], rushing: ['RUSHING', 'Most rushing yards'], receiving: ['RECEIVING', 'Most receiving yards'], sacks: ['SACKS', 'Most sacks'], picks: ['PICKS', 'Most interceptions']};
  var AWARD_ORDER = {c: ['heisman', 'maxwell', 'camp', 'appoy', 'obrien', 'unitas', 'doak', 'biletnikoff', 'mackey', 'outland', 'joemoore', 'nagurski', 'bednarik', 'lombardi', 'hendricks', 'butkus', 'thorpe', 'groza', 'alexander'], n: ['mvp', 'opoy', 'dpoy', 'oroy', 'droy', 'passing', 'rushing', 'receiving', 'sacks', 'picks']};
  var raceField = {k: ''}, RACE_FROM = 4;
  function races(lvl, x, w) {
    var k = lvl + stamp();
    if (raceField.k === k) return raceField.v;
    var Life = LTB.life, v = lvl === 'c' ? Life.collegeField(x) : Life.proRaces(Life.proPlayers(), function (club) { var t = w.teams[club]; return t ? pct(t.w, t.l, t.t) || (t.g ? 0 : .5) : .5; }), out = {};
    var mine = lvl === 'n' && x.pro && x.pro.player ? x.pro.player.id : null, pool = lvl === 'c' ? S.pool('c', S.nowYear('c')) : [];
    AWARD_ORDER[lvl].forEach(function (id) {
      var list = (v.best[id] || []).slice(), at = list.findIndex(function (p) { return p.me || mine != null && p.id === mine; }), share = Life.ballots(list, v.worth[id] || function () { return 0; }, 8);
      if (!list.length) return;
      function shape(p, i) {
        var uid = p.uid != null ? num(p.uid) : p.club, q = lvl === 'c' ? pool.find(function (o) { return o.n === p.n && num(o.club) === uid; }) : p, st = lvl === 'n' && Life.PRO[id] !== 1 && Life.PRO[id];
        return {n: p.n, pos: p.pos, club: uid, id: q ? q.id : null, me: i === at, place: i + 1, share: share[i] || 0, line: st ? num(v.worth[id](p)).toLocaleString('en-US') + ' ' + st[2] : p.line || (lvl === 'n' && root.RBC27Awards.statLine ? root.RBC27Awards.statLine({pos: p.pos, s: p.s || {}}) : '')};
      }
      out[id] = {top: list.slice(0, 8).map(shape), me: at < 0 ? null : shape(list[at], at), crown: lvl === 'n' && Life.PRO[id] !== 1};
    });
    raceField = {k: k, v: out};
    return out;
  }
  // The surname, without a Jr. or a III.
  function last(n) { var p = String(n).trim().split(/ +/); if (p.length > 2 && /^(jr|sr|i{1,3}|iv|v)\.?$/i.test(p[p.length - 1])) p.pop(); return p[p.length - 1]; }
  // Last time you looked, for the arrows. Kept per level: {k: week, now: {award: names}, was: {...}, wk}.
  function trend(x, lvl, list, week) {
    var l = LTB.mem(x.s), all = l.race || (l.race = {}), r = all[lvl], now = {};
    Object.keys(list).forEach(function (id) { now[id] = list[id].top.map(function (p) { return p.n; }); });
    var y = String(week).split(':')[0];
    if (!r || String(r.k).split(':')[0] !== y) r = all[lvl] = {k: week, now: now, was: null, wk: 0};
    else if (r.k !== week) r = all[lvl] = {k: week, now: now, was: r.now, wk: num(String(r.k).split(':')[1])};
    return r;
  }
  H.page('lgRaces', function (x) {
    if (x.preview || x.setup) return S.noLeague();
    var f = H.frame(), lvl = level(f, x), pro = lvl === 'n', w = world(lvl), foot = toggle(f, lvl, ['award', 'page']), out = '';
    if (!w) return Object.assign(waiting('AWARD RACES'), {footer: foot});
    var week = w.now, title = pro ? 'NFL AWARD RACES' : 'COLLEGE AWARD RACES', list = null;
    if (week >= RACE_FROM || pro && w.over) try { list = races(lvl, x, w); } catch (e) { C.warn('award races', e); }
    var ids = list ? AWARD_ORDER[lvl].filter(function (id) { return list[id]; }) : [];
    if (!ids.length) return {title: title, extra: box(10, 40, 460, 180, INK) + ui.sprite('cup', 218, 68, 44) + text('THE RACES OPEN IN WEEK ' + RACE_FROM, 20, 126, 440, 20, 11, gold, 'center') + text('Voters want to see a few games first.', 20, 150, 440, 16, 8, muted, 'center'), footer: foot};
    var seen = trend(x, lvl, list, (pro ? w.year : num(x.m.gmlyear)) + ':' + week), per = 10, pages = Math.ceil(ids.length / per);
    // Open on the race you are closest to winning.
    var pick = ids.indexOf(f.award) >= 0 ? f.award : ids.slice().sort(function (a, b) { return (list[a].me ? list[a].me.place : 999) - (list[b].me ? list[b].me.place : 999) || ids.indexOf(a) - ids.indexOf(b); })[0];
    if (!f.award) { f.award = pick; f.page = null; }
    var page = Math.max(0, Math.min(pages - 1, f.page == null ? Math.floor(ids.indexOf(pick) / per) : f.page)), race = list[pick], won = null;
    ids.slice(page * per, page * per + per).forEach(function (id, i) {
      var r = list[id], me = r.me && r.me.place <= 25 ? '#' + r.me.place : '';
      out += H.button(ui.cell(one(AWARD_ABOUT[id][0], 5, 0, 78, 17.5, Math.min(7.2, 74 / ui.wide(AWARD_ABOUT[id][0])), id === pick ? gold : '#fff') + one(me || last(r.top[0].n), 78, 0, 51, 17.5, me ? 8 : Math.min(6, 50 / ui.wide(last(r.top[0].n))), me ? green : muted, 'right')), 10, 34 + 19.7 * i, 134, 18.6, function () { f.award = id; }, id === pick ? 'j-selected' : 'j-tab', true, {'aria-label': AWARD_ABOUT[id][0]});
    });
    try { won = ((LTB.life.awardBook(x.s).win || {})[(pro ? 'n' : 'c') + (pro ? w.year : x.m.gmlyear)] || []).find(function (r) { return r[0] === pick; }); } catch (_) {}
    out += box(148, 34, 322, 24, INK) + text(AWARD_ABOUT[pick][0], 154, 35, 150, 13, 9, gold) + text(AWARD_ABOUT[pick][1], 154, 47, 200, 10, 7, muted) + text(won ? 'WINNER: ' + S.brief(won[1], 90, 7) : race.crown ? 'LEADERS' : 'IF THE VOTE WERE TODAY', 340, 35, 124, 12, 7, won ? green : '#fff', 'right') +
      text(seen.was ? 'ARROWS: SINCE WEEK ' + seen.wk : 'WEEK ' + week, 340, 46, 124, 10, 6.4, muted, 'right');
    var rows = race.top.slice(0, 7), was = seen.was && seen.was[pick] || null;
    if (race.me && race.me.place > 7) rows = rows.slice(0, 6).concat(race.me);
    rows.forEach(function (p, i) {
      var y = 60 + 24.5 * i, old = was ? was.indexOf(p.n) + 1 : 0, up = !was ? '' : !old ? p.place <= 8 ? 'NEW' : '' : old > p.place ? '+' + (old - p.place) : old < p.place ? '-' + (p.place - old) : '';
      out += box(148, y, 322, 23.3, p.me ? SEL : i % 2 ? INK : STRIP) + text(p.place, 150, y, 17, 23.3, p.place > 99 ? 7 : 10, p.place === 1 ? gold : '#fff', 'center') + text(up, 166, y, 18, 23.3, 6, up[0] === '-' ? red : green, 'center') + mark(lvl, p.club, 185, y + 2.5, 18) +
        text(S.brief(p.n, 134, 8.4), 207, y + 1.5, 136, 12, 8.4, p.me ? gold : '#fff') + text(p.pos, 346, y + 1.5, 24, 12, 7, muted) + text(p.line.replace(/ · /g, ', '), 207, y + 12.5, race.crown ? 136 : 178, 10, 6.6, muted);
      if (race.crown) out += text(p.line, 344, y, 118, 23.3, 10, i ? '#fff' : gold, 'right');
      else out += box(390, y + 9, 42, 5, '#4d3c62') + box(390, y + 9, Math.max(1, 42 * p.share / 100), 5, i ? green : gold) + text(p.share ? p.share + '%' : '<1%', 432, y, 32, 23.3, 8.4, i ? '#fff' : gold, 'right');
      if (p.id != null) out += H.button('', 148, y, 322, 23.3, function () { S.openCard(lvl, p.id); }, 'j-quiet', false, {'aria-label': p.n});
    });
    if (pages > 1) foot += H.button(page ? 'MORE: FIRST ' + per : 'MORE AWARDS', 220, 237, 118, 29, function () { f.page = (page + 1) % pages; }, 'j-tab');
    foot += H.button('MY TROPHIES', 342, 237, 128, 29, function () { H.open('trophies'); }, 'j-tab');
    return {title: title, extra: out, footer: foot};
  });

  // ---- Standings -----------------------------------------------------------------------
  H.page('lgStand', function (x) {
    if (x.preview || x.setup) return S.noLeague();
    var f = H.frame(), lvl = level(f, x), w = world(lvl), me = mineId(lvl, x), out = '', foot = toggle(f, lvl, ['conf', 'tier', 'all']);
    if (!w) return Object.assign(waiting('STANDINGS'), {footer: foot});
    if (lvl === 'n') {
      var half = f.half == null ? me >= 16 ? 1 : 0 : f.half;
      ['AFC', 'NFC'].forEach(function (n, i) { foot += H.button(n, 220 + i * 60, 237, 58, 29, function () { f.half = i; }, i === half ? 'j-selected' : 'j-tab'); });
      for (var d = 0; d < 4; d++) {
        var l = 10 + 232 * (d % 2), t = 34 + 99.5 * Math.floor(d / 2);
        out += box(l, t, 228, 97, INK) + text((half ? 'NFC ' : 'AFC ') + DIVS[d], l + 6, t + 2, 90, 14, 8, gold);
        [['W-L', 96, 32], ['PCT', 128, 30], ['PF', 158, 24], ['PA', 182, 24], ['STK', 204, 24]].forEach(function (c) { out += text(c[0], l + c[1], t + 2, c[2], 14, 6.8, muted, 'center'); });
        w.places[half * 4 + d].forEach(function (id, i) {
          var o = w.teams[id], y = t + 18 + i * 19.4, run = streak(o);
          out += box(l + 2, y, 224, 18.4, id === me ? SEL : i % 2 ? 'transparent' : STRIP) + mark('n', id, l + 5, y + 1.5, 15) + one(o.name.toUpperCase(), l + 24, y, 72, 18.4, 7.6, id === me ? gold : '#fff') +
            text(rec(o), l + 96, y, 32, 18.4, 7.8, '#fff', 'center') + text(pct(o.w, o.l, o.t).toFixed(3).replace(/^0/, ''), l + 128, y, 30, 18.4, 7, muted, 'center') + text(o.pf, l + 158, y, 24, 18.4, 7, '#fff', 'center') + text(o.pa, l + 182, y, 24, 18.4, 7, '#fff', 'center') +
            text(run, l + 204, y, 24, 18.4, 7, run[0] === 'W' ? green : run[0] === 'L' ? red : muted, 'center') + H.button('', l + 2, y, 224, 18.4, function () { League.openTeam('n', id); }, 'j-quiet', false, {'aria-label': o.name});
        });
      }
      return {title: 'NFL STANDINGS', extra: out, footer: foot};
    }
    var home = w.teams[me], tier = f.tier || (home ? home.tier : 1) || 1;
    var confs = Object.keys(w.confs).map(function (k) { return w.confs[k]; }).filter(function (c) { return c.tier === tier && c.teams.length; });
    confs.forEach(function (c) { c.nw = c.nl = c.top = 0; c.teams.forEach(function (t) { c.nw += t.nw; c.nl += t.nl; if (t.rank <= 25) c.top++; }); c.list = order(c.teams); });
    if (f.conf == null && home && !f.all) f.conf = home.conf;
    var conf = !f.all && confs.find(function (c) { return c.uid === f.conf; });
    if (!conf) {
      // Every conference at a glance.
      confs.sort(function (a, b) { return b.top - a.top || pct(b.nw, b.nl) - pct(a.nw, a.nl) || a.name.localeCompare(b.name); });
      var pages = Math.max(1, Math.ceil(confs.length / 11)), page = Math.min(f.page || 0, pages - 1);
      out += head([['CONFERENCE', 16, 170, 'left'], ['TEAMS', 180, 40], ['RANKED', 222, 46], ['NON-CONF', 270, 54], ['FIRST PLACE', 330, 130, 'left']], 33);
      confs.slice(page * 11, page * 11 + 11).forEach(function (c, i) {
        var y = 47 + i * 17, t = c.list[0];
        out += box(10, y, 460, 16, rowFill(i, home && c.uid === home.conf)) + one(confName(c, 164, 7.8), 16, y, 166, 16, 7.8, home && c.uid === home.conf ? gold : '#fff') + text(c.teams.length, 180, y, 40, 16, 7.6, '#fff', 'center') + text(c.top || '-', 222, y, 46, 16, 7.6, c.top ? green : muted, 'center') +
          text(c.nw + '-' + c.nl, 270, y, 54, 16, 7.6, '#fff', 'center') + mark('c', t.id, 328, y + 1, 14) + one(nm(t, 76, 7.4) + '  ' + rec(t), 346, y, 112, 16, 7.4) + text('›', 456, y, 10, 16, 10, gold, 'right') +
          H.button('', 10, y, 460, 16, function () { f.conf = c.uid; f.all = 0; f.page = 0; }, 'j-quiet', false, {'aria-label': c.name});
      });
      foot += H.button(TIERS[tier], 220, 237, 76, 29, function () { f.tier = tier % 3 + 1; f.page = 0; }, 'j-primary') + S.pager(f, 'page', pages, page, 374);
      return {title: 'CONFERENCES', extra: out, footer: foot};
    }
    var size = 13, np = Math.max(1, Math.ceil(conf.list.length / size)), pg = Math.min(f.page || 0, np - 1), at = confs.sort(function (a, b) { return a.name.localeCompare(b.name); }).indexOf(conf);
    function step(n) { return function () { f.conf = confs[(at + n + confs.length) % confs.length].uid; f.page = 0; }; }
    out += H.button('<', 10, 32, 30, 20, step(-1), 'j-tab', false, {'aria-label': 'Previous conference'}) + one(conf.name.toUpperCase(), 44, 32, 392, 20, 10, gold, 'center') + H.button('>', 440, 32, 30, 20, step(1), 'j-tab', false, {'aria-label': 'Next conference'});
    out += head([['TEAM', 46, 100, 'left'], ['CONF', 178, 36], ['ALL', 214, 36], ['PCT', 250, 32], ['HOME', 282, 34], ['AWAY', 316, 34], ['PF/G', 350, 32], ['PA/G', 382, 32], ['DIFF', 414, 30], ['STK', 444, 26]], 54);
    conf.list.slice(pg * size, pg * size + size).forEach(function (t, i) {
      var y = 68 + i * 12.6, h = 11.9, run = streak(t), diff = t.pf - t.pa;
      out += box(10, y, 460, h, rowFill(i, t.id === me)) + text(pg * size + i + 1, 11, y, 14, h, 7, gold, 'right') + mark('c', t.id, 29, y, 12) + one(nm(t, 130, 7.4, t.rank <= 25 && tier === 1 ? '#' + t.rank + ' ' : ''), 45, y, 132, h, 7.4, t.id === me ? gold : '#fff') +
        [[t.cw + '-' + t.cl, 178, 36, '#fff'], [rec(t), 214, 36, '#fff'], [t.g || t.w + t.l ? pct(t.w, t.l, t.t).toFixed(3).replace(/^0/, '') : '-', 250, 32, muted], [t.hw + '-' + t.hl, 282, 34, muted], [t.aw + '-' + t.al, 316, 34, muted], [t.g ? (t.pf / t.g).toFixed(1) : '-', 350, 32, '#fff'], [t.g ? (t.pa / t.g).toFixed(1) : '-', 382, 32, '#fff'],
          [(diff > 0 ? '+' : '') + diff, 414, 30, diff > 0 ? green : diff < 0 ? red : muted], [run, 444, 26, run[0] === 'W' ? green : run[0] === 'L' ? red : muted]].map(function (c) { return text(c[0], c[1], y, c[2], h, 7.2, c[3], 'center'); }).join('') +
        H.button('', 10, y, 460, h, function () { League.openTeam('c', t.id); }, 'j-quiet', false, {'aria-label': t.name});
    });
    foot += H.button('ALL CONFERENCES', 220, 237, 112, 29, function () { f.all = 1; f.tier = tier; f.page = 0; }, 'j-primary') + S.pager(f, 'page', np, pg, 374);
    return {title: 'STANDINGS', extra: out, footer: foot};
  });

  // ---- Top 25 and the playoff race -------------------------------------------------------
  H.page('lgTop', function (x) {
    if (x.preview || x.setup) return S.noLeague();
    var f = H.frame(), lvl = level(f, x), w = world(lvl), me = mineId(lvl, x), out = '', foot = toggle(f, lvl, ['tier']);
    if (!w) return Object.assign(waiting('PLAYOFF RACE'), {footer: foot});
    function row(t, n, l, y, h, extra) {
      return box(l, y, 228, h - 1, t.id === me ? SEL : n % 2 ? STRIP : INK) + text(n, l + 2, y, 18, h - 1, 8, gold, 'right') + mark(lvl, t.id, l + 25, y + (h - 14) / 2, 13) + one(nm(t, 102, 7.6), l + 43, y, 104, h - 1, 7.6, t.id === me ? gold : '#fff') + text(rec(t), l + 148, y, 40, h - 1, 7.8, '#fff', 'center') +
        text(extra[0], l + 188, y, 38, h - 1, 7, extra[1], 'center') + H.button('', l, y, 228, h - 1, function () { League.openTeam(lvl, t.id); }, 'j-quiet', false, {'aria-label': t.name});
    }
    if (lvl === 'n') {
      [0, 1].forEach(function (c) {
        var l = 10 + 232 * c, seeds = w.seeds[c].slice(0, 7), rest = Object.keys(w.teams).map(function (k) { return w.teams[k]; }).filter(function (t) { return t.conf === c && seeds.indexOf(t.id) < 0; }).sort(function (a, b) { return a.rank - b.rank; }).slice(0, 4);
        out += box(l, 33, 228, 14, INK) + text((c ? 'NFC' : 'AFC') + ' PLAYOFF PICTURE', l + 6, 33, 160, 14, 8, gold) + text('W-L', l + 148, 33, 40, 14, 7, muted, 'center');
        seeds.forEach(function (id, i) { out += row(w.teams[id], i + 1, l, 48 + i * 15.6, 15.6, [i === 0 ? 'BYE' : i < 4 ? 'DIV' : 'WC', i < 4 ? green : gold]); });
        out += box(l, 158.5, 228, 12, INK) + text('IN THE HUNT', l + 6, 158.5, 120, 12, 7, muted);
        rest.forEach(function (t, i) { out += row(t, 8 + i, l, 171.5 + i * 15.2, 15.2, ['', muted]); });
      });
      return {title: 'PLAYOFF RACE', extra: out, footer: foot + text(w.now > 18 || w.over ? 'Final seeds' : 'If the season ended today', 230, 237, 236, 29, 8, muted, 'right')};
    }
    var home = w.teams[me], tier = f.tier || (home ? home.tier : 1) || 1, list = w.ranked[tier].slice(0, 25);
    list.forEach(function (t, i) {
      var l = 10 + 232 * Math.floor(i / 13), n = i + 1, d = t.prev > 0 && !w.pre ? t.prev - n : 0;
      out += row(t, n, l, 33 + (i % 13) * 15.4, 15.4, [t.prev > 25 && !w.pre ? 'NEW' : d > 0 ? '+' + d : d < 0 ? String(d) : (w.confs[t.conf] || {}).tla || '', d > 0 ? green : d < 0 ? red : muted]);
    });
    if (home && home.rank > 25 && home.tier === tier) out += row(home, home.rank, 242, 33 + 12 * 15.4, 15.4, ['YOU', gold]);
    foot += H.button(TIERS[tier], 220, 237, 76, 29, function () { f.tier = tier % 3 + 1; }, 'j-primary') + text(w.pre ? 'Preseason poll' : 'Green moved up, red moved down', 300, 237, 166, 29, 7, muted, 'right');
    return {title: tier === 1 ? 'TOP 25' : TIERS[tier] + ' TOP 25', extra: out, footer: foot};
  });

  // ---- Scores --------------------------------------------------------------------------
  H.page('lgScores', function (x) {
    if (x.preview || x.setup) return S.noLeague();
    var f = H.frame(), lvl = level(f, x), w = world(lvl), me = mineId(lvl, x), out = '', foot = toggle(f, lvl, ['wk', 'show']);
    if (!w) return Object.assign(waiting('SCORES'), {footer: foot});
    var weeks = Object.keys(w.weeks).map(Number).sort(function (a, b) { return a - b; }), seen = weeks.filter(function (k) { return w.weeks[k].some(function (g) { return g.done; }); });
    if (f.wk == null || weeks.indexOf(f.wk) < 0) f.wk = seen.length ? seen[seen.length - 1] : weeks.indexOf(w.now) >= 0 ? w.now : weeks[0];
    var home = w.teams[me], shows = lvl === 'n' ? ['ALL GAMES'] : home ? ['MY CONF', 'TOP 25', 'ALL FBS'] : ['TOP 25', 'ALL FBS'], show = shows[(f.show || 0) % shows.length];
    var games = (w.weeks[f.wk] || []).filter(function (g) {
      var a = w.teams[g.away], h = w.teams[g.home];
      return show === 'ALL GAMES' || (show === 'MY CONF' ? a.conf === home.conf || h.conf === home.conf : show === 'TOP 25' ? a.tier === 1 && a.rank <= 25 || h.tier === 1 && h.rank <= 25 : a.tier === 1 || h.tier === 1);
    }).sort(function (a, b) { function p(g) { return g.home === me || g.away === me ? -1 : Math.min(w.teams[g.home].rank || 999, w.teams[g.away].rank || 999); } return lvl === 'n' ? (p(a) === -1 ? 0 : 1) - (p(b) === -1 ? 0 : 1) : p(a) - p(b); });
    function step(n) { return function () { f.wk = weeks[(weeks.indexOf(f.wk) + n + weeks.length) % weeks.length]; f.page = 0; }; }
    out += H.button('<', 10, 32, 30, 21, step(-1), 'j-tab', false, {'aria-label': 'Previous week'}) + text(weekName(lvl, f.wk), 44, 32, 392, 21, 11, gold, 'center') + H.button('>', 440, 32, 30, 21, step(1), 'j-tab', false, {'aria-label': 'Next week'});
    var pages = Math.max(1, Math.ceil(games.length / 15)), page = Math.min(f.page || 0, pages - 1);
    games.slice(page * 15, page * 15 + 15).forEach(function (g, i) {
      var l = 10 + 154.5 * (i % 3), y = 57 + 35.4 * Math.floor(i / 3), own = g.home === me || g.away === me, cells = '';
      [[g.away, g.as, g.hs], [g.home, g.hs, g.as]].forEach(function (s, k) {
        var t = w.teams[s[0]], win = g.done && s[1] > s[2];
        cells += mark(lvl, t.id, 4, 2 + k * 15, 13) + one(nm(t, 92, 7.2, lvl === 'c' && t.tier === 1 && t.rank <= 25 ? '#' + t.rank + ' ' : ''), 21, 1 + k * 15, 94, 15, 7.2, win ? gold : g.done ? '#cfc4dd' : '#fff') + text(g.done ? s[1] : rec(t), g.done ? 118 : 108, 1 + k * 15, g.done ? 29 : 39, 15, g.done ? 10 : 7, g.done ? win ? gold : '#cfc4dd' : muted, 'right');
      });
      out += H.button(ui.cell(cells), l, y, 151, 33, function () { if (g.done) League.openBox(lvl, g); else League.openTeam(lvl, g.home === me ? g.away : g.home); }, own ? 'j-selected' : 'j-tab', true, {'aria-label': w.teams[g.away].name + ' at ' + w.teams[g.home].name});
    });
    if (!games.length) out += box(10, 57, 460, 174, INK) + text('No games this week.', 20, 134, 440, 20, 9, muted, 'center');
    if (shows.length > 1) foot += H.button(show, 220, 237, 76, 29, function () { f.show = ((f.show || 0) + 1) % shows.length; f.page = 0; }, 'j-primary');
    return {title: 'SCORES', extra: out, footer: foot + S.pager(f, 'page', pages, page, 374)};
  });

  // ---- Box score -----------------------------------------------------------------------
  function lines(lvl, wk, home, away) {
    var y = S.nowYear(lvl), all = S.logs()[lvl][y] || {}, by = S.byId(lvl), out = {h: [], a: []};
    Object.keys(all).forEach(function (pid) {
      all[pid].forEach(function (r) {
        if (r[0] !== wk || !(r[1] === away && r[2] === 1 || r[1] === home && r[2] === 0)) return;
        var p = by[pid];
        if (p) out[r[2] === 1 ? 'h' : 'a'].push({p: p, s: S.game(S.caughtRow(r, p.pos, 5)).s});
      });
    });
    return out;
  }
  H.page('lgBox', function (x) {
    if (x.preview || x.setup) return S.noLeague();
    var f = H.frame(), lvl = level(f, x), pro = lvl === 'n', w = world(lvl), q = f.game, g = w && q && (w.weeks[q.wk] || []).find(function (o) { return o.home === q.home && o.away === q.away; });
    if (!g) return {title: 'BOX SCORE', extra: box(10, 40, 460, 180, INK) + text('That game is not on this schedule.', 20, 118, 440, 24, 9, muted, 'center')};
    var y = S.nowYear(lvl), job = S.need(lvl, y), A = w.teams[g.away], B = w.teams[g.home], out = '', me = mineId(lvl, x);
    if (!job.done) job.then(function () { if (H.current() === 'lgBox') H.refresh(); });
    var win = g.hs > g.as;
    out += box(10, 33, 460, 42, INK) + mark(lvl, A.id, 14, 37, 34) + one(nm(A, 102, 9), 52, 38, 104, 18, 9, A.id === me ? gold : '#fff') + text(rec(A), 52, 57, 104, 13, 7.5, muted) + text(g.as, 158, 34, 52, 40, 20, win ? '#cfc4dd' : gold, 'center') +
      text('FINAL', 210, 40, 60, 14, 8, gold, 'center') + text(weekName(lvl, g.wk), 206, 55, 68, 12, 6.8, muted, 'center') + text(g.hs, 270, 34, 52, 40, 20, win ? gold : '#cfc4dd', 'center') + one(nm(B, 102, 9), 324, 38, 104, 18, 9, B.id === me ? gold : '#fff', 'right') + text(rec(B), 324, 57, 104, 13, 7.5, muted, 'right') + mark(lvl, B.id, 432, 37, 34) +
      H.button('', 10, 33, 196, 42, function () { League.openTeam(lvl, A.id); }, 'j-quiet', false, {'aria-label': A.name}) + H.button('', 274, 33, 196, 42, function () { League.openTeam(lvl, B.id); }, 'j-quiet', false, {'aria-label': B.name});
    var both = lines(lvl, g.wk, g.home, g.away);
    if (!both.h.length && !both.a.length) {
      out += box(10, 79, 460, 152, INK) + text(job.done ? !pro && g.wk >= w.now ? 'The box score is in once you advance the week.' : 'No player box score was kept for this game.' : 'Loading the box score...', 20, 146, 440, 18, 9, muted, 'center');
      return {title: 'BOX SCORE', extra: out};
    }
    function sum(list) { var t = {p: 0, r: 0, i: 0, s: 0, td: 0}; list.forEach(function (o) { var k = S.group(o.p.pos); if (k === 'QB') { t.p += o.s.yards; t.i += o.s.int; t.td += o.s.touchdowns; } if (k === 'DEF') t.s += o.s.sacks; t.r += o.s.rush_yards; t.td += o.s.rush_touchdowns; }); return t; }
    var a = sum(both.a), h = sum(both.h);
    [['TOTAL YARDS', a.p + a.r, h.p + h.r], ['PASSING', a.p, h.p], ['RUSHING', a.r, h.r], ['TOUCHDOWNS', a.td, h.td], ['INT THROWN', a.i, h.i, 1], ['SACKS', a.s, h.s]].forEach(function (c, i) {
      var l = 10 + 77 * i, up = c[3] ? c[1] < c[2] : c[1] > c[2], down = c[3] ? c[1] > c[2] : c[1] < c[2];
      out += box(l, 78, 75, 27, STRIP) + text(c[0], l + 2, 79, 71, 11, 6.6, muted, 'center') + text(c[1], l + 3, 90, 33, 14, 9, up ? gold : '#fff', 'center') + text(c[2], l + 39, 90, 33, 14, 9, down ? gold : '#fff', 'center') + box(l + 37, 92, 1, 10, RULE);
    });
    var PARTS = [['PASS', 1, ['QB'], function (s) { return s.attempts; }, function (s) { return s.complete + '/' + s.attempts + ' ' + s.yards + ' YDS ' + s.touchdowns + ' TD ' + s.int + ' INT'; }],
      ['RUSH', 2, null, function (s) { return s.rush_attempts + s.rush_yards / 100; }, function (s) { return s.rush_attempts + ' CAR ' + s.rush_yards + ' YDS ' + s.rush_touchdowns + ' TD'; }],
      ['CATCH', 3, ['WR', 'RB'], function (s) { return s.yards + s.complete / 100; }, function (s) { return s.complete + ' REC ' + s.yards + ' YDS ' + s.touchdowns + ' TD'; }],
      ['DEF', 3, ['DEF'], function (s) { return s.tackles + 4 * s.sacks + 6 * s.int; }, function (s) { return s.tackles + ' TKL ' + s.sacks + ' SACK ' + s.int + ' INT'; }],
      ['KICK', 1, ['K'], function (s) { return s.attempts + s.attempts_XP; }, function (s) { return s.complete + '/' + s.attempts + ' FG ' + s.complete_XP + '/' + s.attempts_XP + ' XP'; }]];
    ['a', 'h'].forEach(function (side, c) {
      var l = 10 + 232 * c, at = 0;
      PARTS.forEach(function (part) {
        both[side].filter(function (o) { return (!part[2] || part[2].indexOf(S.group(o.p.pos)) >= 0) && part[3](o.s) > 0; }).sort(function (p, q) { return part[3](q.s) - part[3](p.s); }).slice(0, part[1]).forEach(function (o, i) {
          var yy = 108 + at++ * 12.3;
          out += box(l, yy, 228, 11.7, o.p.me ? SEL : at % 2 ? INK : STRIP) + text(i ? '' : part[0], l + 3, yy, 30, 11.7, 6.6, gold) + text(S.brief(o.p.n, 76, 7), l + 34, yy, 78, 11.7, 7, o.p.me ? gold : '#fff') + text(part[4](o.s), l + 112, yy, 113, 11.7, 6.8, '#fff', 'right') +
            H.button('', l, yy, 228, 11.7, function () { S.openCard(lvl, o.p.id); }, 'j-quiet', false, {'aria-label': o.p.n});
        });
      });
    });
    return {title: 'BOX SCORE', extra: out, footer: text('Tap a player for the full stat page', 200, 237, 266, 29, 8, muted, 'right')};
  });

  // ---- One team ------------------------------------------------------------------------
  function seasonLine(p) {
    var s = p.s || {}, k = S.group(p.pos);
    if (!num(s.games)) return 'NO GAMES YET';
    return {QB: num(s.complete) + '/' + num(s.attempts) + ', ' + num(s.yards) + ' YDS, ' + num(s.touchdowns) + ' TD, ' + num(s.int) + ' INT', RB: num(s.rush_attempts) + ' CAR, ' + num(s.rush_yards) + ' YDS, ' + (num(s.rush_touchdowns) + num(s.touchdowns)) + ' TD, ' + num(s.complete) + ' REC',
      WR: num(s.complete) + ' REC, ' + num(s.yards) + ' YDS, ' + num(s.touchdowns) + ' TD', DEF: num(s.tackles) + ' TKL, ' + num(s.sacks) + ' SACKS, ' + num(s.int) + ' INT', K: num(s.complete) + '/' + num(s.attempts) + ' FG, ' + num(s.complete_XP) + '/' + num(s.attempts_XP) + ' XP'}[k] || num(s.games) + ' GAMES';
  }
  var ORDER = ['QB', 'RB', 'FB', 'WR', 'TE', 'OL', 'DL', 'OLB', 'MLB', 'LB', 'DB', 'CB', 'S', 'K', 'P'];
  function teamYards(lvl) {
    var y = {};
    S.live(lvl).forEach(function (p) { var o = y[p.club] || (y[p.club] = {p: 0, r: 0, s: 0, i: 0}), k = S.group(p.pos), s = p.s || {}; if (k === 'QB') o.p += num(s.yards); o.r += num(s.rush_yards); if (k === 'DEF') { o.s += num(s.sacks); o.i += num(s.int); } });
    return y;
  }
  H.page('lgTeam', function (x) {
    if (x.preview || x.setup) return S.noLeague();
    var f = H.frame(), lvl = level(f, x), pro = lvl === 'n', w = world(lvl), me = mineId(lvl, x), t = w && w.teams[f.team != null ? f.team : me], out = '';
    if (!t) return {title: 'TEAM', extra: box(10, 40, 460, 180, INK) + text('Pick a team from the standings.', 20, 118, 440, 24, 9, muted, 'center')};
    var c = pro ? null : w.confs[t.conf], group = pro ? (t.conf ? 'NFC ' : 'AFC ') + DIVS[t.div % 4] : c ? confName(c) : '', list = pro ? w.places[t.div].map(function (id) { return w.teams[id]; }) : c ? order(c.teams) : [], place = list.indexOf(t) + 1;
    out += box(10, 33, 460, 50, INK) + mark(lvl, t.id, 14, 36, 44) + text((pro ? t.city + ' ' : '') + t.name, 64, 36, 190, 18, 12, t.id === me ? gold : '#fff') + text(rec(t) + (t.cw + t.cl ? '   ' + t.cw + '-' + t.cl + (pro ? ' CONF' : ' CONF') : ''), 64, 55, 130, 13, 8.5, gold) +
      text((place ? nth(place) + ' IN ' : '') + group, 64, 69, 190, 11, 7, muted) + (pro ? '' : text(t.rank ? '#' + t.rank + ' ' + (TIERS[t.tier] || '') : '', 190, 55, 64, 13, 8, t.rank <= 25 ? green : muted, 'right'));
    // Where the team stands in the six numbers that matter.
    var yards = teamYards(lvl), peers = Object.keys(w.teams).map(function (k) { return w.teams[k]; }).filter(function (o) { return o.g > 0 && (pro || o.tier === t.tier); });
    var CELL = [['PTS', function (o) { return o.pf / o.g; }], ['ALLOW', function (o) { return -o.pa / o.g; }], ['PASS', function (o) { return yards[o.id] ? yards[o.id].p / o.g : null; }], ['RUSH', function (o) { return yards[o.id] ? yards[o.id].r / o.g : null; }], ['SACKS', function (o) { return yards[o.id] ? yards[o.id].s : null; }, 1], ['PICKS', function (o) { return yards[o.id] ? yards[o.id].i : null; }, 1]];
    CELL.forEach(function (q, i) {
      var l = 260 + 35 * i, v = t.g ? q[1](t) : null, rank = v == null ? 0 : peers.filter(function (o) { var z = q[1](o); return z != null && z > v + 1e-9; }).length + 1;
      out += text(q[0], l, 35, 34, 11, 6.6, muted, 'center') + text(v == null ? '-' : q[2] || Math.abs(v) >= 100 ? Math.round(Math.abs(v)) : Math.abs(v).toFixed(1), l, 47, 34, 18, 8.4, '#fff', 'center') + text(rank ? nth(rank) : '', l, 66, 34, 12, 7, rank && rank <= Math.max(5, peers.length / 10) ? green : muted, 'center');
    });
    var tab = f.tab || 0;
    ['SCHEDULE', 'PLAYERS', group.replace(/ LEAGUE$/, '')].forEach(function (n, i) { out += H.button(n, 10 + 154.5 * i, 86, 151, 20, function () { f.tab = i; f.page = 0; }, i === tab ? 'j-selected' : 'j-tab'); });
    var foot = '';
    if (tab === 0) {
      var games = t.games.slice().sort(function (a, b) { return a.wk - b.wk; }), half = Math.max(9, Math.ceil(games.length / 2)), h = Math.min(13.8, 124 / half);
      games.forEach(function (g, i) {
        var l = 10 + 232 * Math.floor(i / half), y = 109 + (i % half) * h, o = w.teams[g.opp], won = g.us > g.them;
        out += box(l, y, 228, h - .8, i % 2 ? STRIP : INK) + text(pro && g.wk > 18 ? ['WC', 'DIV', 'CON', 'SB'][g.wk - 19] : g.wk, l + 2, y, 18, h - .8, 7, muted, 'center') + text(g.home ? 'VS' : 'AT', l + 21, y, 15, h - .8, 6.6, muted) + mark(lvl, o.id, l + 37, y, Math.min(12, h - 1)) +
          one(nm(o, 106, 7.2, !pro && o.tier === 1 && o.rank <= 25 ? '#' + o.rank + ' ' : ''), l + 52, y, 108, h - .8, 7.2) + text(g.done ? (won ? 'W ' : g.us < g.them ? 'L ' : 'T ') + g.us + '-' + g.them : rec(o), l + 162, y, 62, h - .8, 7.4, g.done ? won ? green : g.us < g.them ? red : '#fff' : muted, 'right') +
          H.button('', l, y, 228, h - .8, function () { if (g.done) League.openBox(lvl, {wk: g.wk, home: g.home ? t.id : g.opp, away: g.home ? g.opp : t.id}); else League.openTeam(lvl, g.opp); }, 'j-quiet', false, {'aria-label': 'Week ' + g.wk + ' ' + o.name});
      });
      if (!games.length) out += text('No schedule yet.', 20, 160, 440, 18, 8, muted, 'center');
      foot = text('Tap a result for the box score', 200, 237, 266, 29, 8, muted, 'right');
    } else if (tab === 1) {
      var people = S.live(lvl).filter(function (p) { return p.club === t.id; }).sort(function (a, b) { return ORDER.indexOf(a.pos) - ORDER.indexOf(b.pos) || num(b.s && b.s.games) - num(a.s && a.s.games) || num(b.ovr || b.stars) - num(a.ovr || a.stars); });
      var pages = Math.max(1, Math.ceil(people.length / 9)), page = Math.min(f.page || 0, pages - 1);
      people.slice(page * 9, page * 9 + 9).forEach(function (p, i) {
        var y = 109 + i * 13.8;
        out += box(10, y, 460, 13, rowFill(i, p.me)) + text(p.pos, 14, y, 28, 13, 7.4, gold) + text(p.n, 44, y, 128, 13, 7.6, p.me ? gold : '#fff') + text(p.age ? 'AGE ' + p.age : '', 176, y, 40, 13, 7, muted) + text(p.ovr ? p.ovr + ' OVR' : p.stars ? p.stars + ' STAR' : '', 218, y, 44, 13, 7.4, green) + text(seasonLine(p), 264, y, 200, 13, 7.2, '#fff', 'right') +
          H.button('', 10, y, 460, 13, function () { S.openCard(lvl, p.id); }, 'j-quiet', false, {'aria-label': p.n});
      });
      if (!people.length) out += text('Rosters are kept for the top division and your own.', 20, 160, 440, 18, 8, muted, 'center');
      foot = S.pager(f, 'page', pages, page, 374);
    } else {
      list.slice(0, 18).forEach(function (o, i) {
        var two = list.length > 9, l = 10 + (two ? 232 * Math.floor(i / 9) : 0), ww = two ? 228 : 460, y = 109 + (i % 9) * 13.8;
        out += box(l, y, ww, 13, o === t ? SEL : i % 2 ? STRIP : INK) + text(i + 1, l + 2, y, 16, 13, 7.4, gold, 'right') + mark(lvl, o.id, l + 22, y + .5, 12) + one(nm(o, 102, 7.4), l + 38, y, 104, 13, 7.4, o === t ? gold : '#fff') + text(o.cw + '-' + o.cl, l + ww - 82, y, 38, 13, 7.4, '#fff', 'center') + text(rec(o), l + ww - 42, y, 38, 13, 7.4, muted, 'center') +
          H.button('', l, y, ww, 13, function () { League.openTeam(lvl, o.id); }, 'j-quiet', false, {'aria-label': o.name});
      });
      foot = text('Conference record, then overall', 200, 237, 266, 29, 8, muted, 'right');
    }
    return {title: 'TEAM PAGE', extra: out, footer: foot};
  });

  // ---- Records book --------------------------------------------------------------------
  function comma(v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ','); }
  function best(lvl, scope, id) {
    if (scope === 'game') { var h = (S.book().hi || {})[lvl]; h = h && h[id]; return h ? {v: h[0], n: h[1], club: h[3], y: h[5], note: 'W' + h[6] + " '" + String(S.season(h[5])).slice(2), pid: h[7]} : null; }
    var top = null, c = scope === 'career' && S.topCareer(lvl, id);
    if (scope === 'career') return c ? {v: c[0], n: c[1], club: c[3], note: '', pid: c[4]} : null;
    [S.nowYear(lvl)].concat(S.pastYears(lvl)).forEach(function (y) { var t = S.topOf(lvl, y, id); if (t && (!top || t[0] > top.v)) top = {v: t[0], n: t[1], club: t[3], y: y, note: String(S.season(y)), pid: t[4]}; });
    return top;
  }
  function own(lvl, scope, id, x) {
    var pid = lvl === 'n' ? x.pro && x.pro.player && x.pro.player.id : 'me', p = pid != null && S.find(lvl, pid), r = S.RECS.find(function (q) { return q[0] === id; }), v = 0;
    if (!p && lvl === 'c') p = {id: 'me', me: true, pos: x.pos, s: {}, gone: true, club: -1};
    if (!p) return 0;
    p = p.me ? p : Object.assign({}, p, {me: true});
    var rows = S.career(lvl, p);
    if (scope === 'game') rows.forEach(function (q) { S.gamesOf(lvl, p, q.y).forEach(function (g) { if (g[1] >= 0) v = Math.max(v, S.recOf(r, p.pos, S.game(g).s)); }); });
    else rows.forEach(function (q) { var n = S.recOf(r, p.pos, q.s); v = scope === 'career' ? v + n : Math.max(v, n); });
    return v;
  }
  var SCOPES = [['game', 'ONE GAME'], ['season', 'ONE SEASON'], ['career', 'CAREER'], ['year', 'LEADERS BY YEAR']];
  H.page('lgRecords', function (x) {
    if (x.preview || x.setup) return S.noLeague();
    var f = H.frame(), lvl = level(f, x), pro = lvl === 'n', scope = SCOPES[f.scope || 0][0], out = '', now = S.nowYear(lvl), foot = toggle(f, lvl);
    if (pro && !world('n')) return Object.assign(waiting('RECORDS'), {footer: foot});
    SCOPES.forEach(function (s, i) { out += H.button(s[1], 10 + 115.5 * i, 32, 113, 20, function () { f.scope = i; f.page = 0; }, s[0] === scope ? 'j-selected' : 'j-tab'); });
    if (scope === 'year') {
      var years = [now].concat(S.pastYears(lvl)), pages = Math.max(1, Math.ceil(years.length / 5)), page = Math.min(f.page || 0, pages - 1);
      out += head([['YEAR', 14, 34, 'left'], ['PASSING', 52, 104], ['RUSHING', 156, 104], ['RECEIVING', 260, 104], ['SACKS', 364, 104]], 55);
      years.slice(page * 5, page * 5 + 5).forEach(function (y, i) {
        var top = 69 + i * 32.6;
        out += box(10, top, 460, 31.6, i % 2 ? INK : STRIP) + text(String(S.season(y)), 14, top, 34, 31.6, 8, gold);
        ['pyd', 'ryd', 'cyd', 'sck'].forEach(function (q, k) {
          var t = S.topOf(lvl, y, q), p = t && {n: t[1], club: t[3], id: t[4], me: t[4] === 'me' || x.pro && x.pro.player && t[4] === x.pro.player.id}, l = 52 + 104 * k;
          if (!p) { out += text('-', l, top, 104, 31.6, 8, muted, 'center'); return; }
          out += mark(lvl, p.club, l + 3, top + 7, 17) + text(S.brief(p.n, 76, 7.2), l + 24, top + 3, 78, 13, 7.2, p.me ? gold : '#fff') + text(comma(t[0]), l + 24, top + 16, 78, 13, 8, green) + H.button('', l, top, 103, 31.6, function () { S.openCard(lvl, p.id); }, 'j-quiet', false, {'aria-label': p.n});
        });
      });
      return {title: 'RECORDS', extra: out, footer: foot + S.pager(f, 'page', pages, page, 374)};
    }
    if (scope === 'game') { var job = S.need(lvl, now); if (!job.done) job.then(function () { S.fillHighs(lvl); if (H.current() === 'lgRecords') H.refresh(); }); else S.fillHighs(lvl); }
    out += head([['', 14, 80], ['REAL RECORD', 92, 140, 'left'], ['THIS LEAGUE', 250, 150, 'left'], ['YOU', 414, 52]], 55);
    S.RECS.forEach(function (r, i) {
      var y = 69 + i * 14.9, real = D[lvl][scope][r[0]], b = best(lvl, scope, r[0]), you = own(lvl, scope, r[0], x), beat = real && b && b.v > real[0];
      out += box(10, y, 460, 14, i % 2 ? INK : STRIP) + one(r[1], 14, y, 76, 14, 7, muted) + (real ? text(comma(real[0]), 92, y, 42, 14, 8, beat ? muted : gold) + one(real[1].toUpperCase(), 136, y, 68, 14, 6.6) + one(real[2], 205, y, 43, 14, 6, muted) : text('-', 92, y, 38, 14, 8, muted)) +
        (b ? text(comma(b.v), 250, y, 38, 14, 8, beat ? green : '#fff') + mark(lvl, b.club, 290, y + 1, 12) + one(S.brief(b.n, 66, 6.6), 304, y, 68, 14, 6.6, b.pid === 'me' ? gold : '#fff') + one(b.note, 373, y, 41, 14, 6.4, muted, 'right') + H.button('', 250, y, 164, 14, function () { S.openCard(lvl, b.pid); }, 'j-quiet', false, {'aria-label': b.n}) : text('-', 250, y, 38, 14, 8, muted)) +
        text(you ? comma(you) : '-', 416, y, 50, 14, 8, you && b && you >= b.v ? green : you ? '#fff' : muted, 'center');
    });
    return {title: pro ? 'NFL RECORDS' : 'COLLEGE RECORDS', extra: out, footer: foot + text('+ shared record.  Green beats the real one.', 220, 237, 246, 29, 7, muted, 'right')};
  });

  // ---- Champions -----------------------------------------------------------------------
  function collegeChamps(key, x) {
    var P = root.RBC27PastChampions, R = root.RBC27RealHistoryData, base = num(x.m.gmlstart_year) || 2025, out = [], past = root.RBC27Awards.history(x.m) || {};
    P.entries().filter(function (e) { return e[1] === key; }).sort(function (a, b) { return b[0] - a[0]; }).forEach(function (e) { var hs = key === -1 && past[e[0]] && past[e[0]].heisman; out.push({y: base + e[0], club: e[2], rec: e[3] + '-' + e[4], opp: e[5] >= 0 ? e[5] : null, us: e[6], them: e[7], star: hs ? hs.n : ''}); });
    var list = R && (key >= 0 ? R.conf[key] : R.nat[-key]) || [];
    P.realRows(list, base + 1).forEach(function (r) { out.push({y: r.season, club: r.champ, rec: r.rec, opp: r.opp, us: r.ws, them: r.os, real: true, shared: r.shared}); });
    return out;
  }
  function proChamps() {
    var st = L.state(), out = (st && st.history || []).filter(function (g) { return g.champ != null; }).map(function (g) {
      var win = g.champ === g.home, mvp = st.rbAwards && st.rbAwards[g.year] && (st.rbAwards[g.year].mvp || [])[0];
      return {y: S.season(g.year), club: g.champ, opp: win ? g.away : g.home, us: win ? g.h : g.a, them: win ? g.a : g.h, star: mvp ? mvp.n : ''};
    }).sort(function (a, b) { return b.y - a.y; }), first = out.length ? out[out.length - 1].y : 9999;
    D.bowls.forEach(function (b) { if (b[0] < first) out.push({y: b[0], club: b[1], us: b[2], opp: b[3], them: b[4], real: true}); });
    return out;
  }
  H.page('lgChamps', function (x) {
    if (x.preview || x.setup) return S.noLeague();
    var f = H.frame(), lvl = level(f, x), pro = lvl === 'n', out = '', foot = toggle(f, lvl, ['key']), w = world('c'), rows, title, keys = [];
    if (pro) { rows = proChamps(); title = 'SUPER BOWL CHAMPIONS'; }
    else {
      var home = w.teams[mineId('c', x)], real = (root.RBC27RealHistoryData || {}).conf || {}, saved = root.RBC27PastChampions.entries();
      keys = [-1].concat(home && home.tier > 1 ? [-home.tier] : [], home ? [home.conf] : [], Object.keys(w.confs).map(Number).filter(function (k) { var c = w.confs[k]; return c.teams.length && c.tier === 1 && (!home || k !== home.conf) && (real[k] || saved.some(function (e) { return e[1] === k; })); }));
      var ki = (f.key || 0) % keys.length, key = keys[ki];
      rows = collegeChamps(key, x);
      title = key < 0 ? (key === -1 ? '' : TIERS[-key] + ' ') + 'NATIONAL CHAMPIONS' : w.confs[key].name.toUpperCase();
      out += H.button('<', 10, 32, 30, 20, function () { f.key = (ki + keys.length - 1) % keys.length; f.page = 0; }, 'j-tab', false, {'aria-label': 'Previous title'}) + H.button('>', 440, 32, 30, 20, function () { f.key = (ki + 1) % keys.length; f.page = 0; }, 'j-tab', false, {'aria-label': 'Next title'});
    }
    out += text(title, 44, 32, 392, 20, 10, gold, 'center');
    var count = {}; rows.forEach(function (r) { count[r.club] = (count[r.club] || 0) + 1; });
    var size = 11, pages = Math.max(1, Math.ceil(rows.length / size)), page = Math.min(f.page || 0, pages - 1), me = mineId(lvl, x);
    out += head([['YEAR', 14, 34, 'left'], ['CHAMPION', 70, 110, 'left'], ['TITLES', 186, 36], ['TITLE GAME', 228, 140, 'left'], [pro ? 'LEAGUE MVP' : 'RECORD', 372, 94, 'right']], 54);
    rows.slice(page * size, page * size + size).forEach(function (r, i) {
      var y = 68 + i * 14.9, id = typeof r.club === 'number' ? r.club : -1, name = id >= 0 ? S.teamName(lvl, id) : r.club, opp = r.opp == null ? '' : typeof r.opp === 'number' ? S.teamName(lvl, r.opp) : r.opp;
      out += box(10, y, 460, 14, rowFill(i, id >= 0 && id === me)) + text(r.y, 14, y, 34, 14, 7.6, r.real ? '#fff' : green) + (id >= 0 ? mark(lvl, id, 52, y + .5, 13) : '') + one(String(name).toUpperCase(), 70, y, 116, 14, 7.6, gold) + text(count[r.club], 186, y, 36, 14, 7.4, '#fff', 'center') +
        one(opp && r.us >= 0 ? r.us + '-' + r.them + '  ' + String(opp).toUpperCase() : r.shared ? 'SHARED TITLE' : '', 228, y, 146, 14, 7.2) + text(pro ? r.star || '' : (r.rec || '') + (r.star ? '  ' + r.star : ''), 372, y, 94, 14, 7, muted, 'right') + (id >= 0 ? H.button('', 10, y, 460, 14, function () { League.openTeam(lvl, id); }, 'j-quiet', false, {'aria-label': String(name)}) : '');
    });
    if (!rows.length) out += text('The first champion is crowned at the end of the season.', 20, 140, 440, 18, 8, muted, 'center');
    if (pages > 3) foot += H.button('NEWEST', 220, 237, 66, 29, page ? function () { f.page = 0; } : null, 'j-tab') + H.button('OLDEST', 288, 237, 66, 29, page < pages - 1 ? function () { f.page = pages - 1; } : null, 'j-tab');
    return {title: 'CHAMPIONS', extra: out, footer: foot + S.pager(f, 'page', pages, page, 374)};
  });
  // A junior who may leave early is asked about on the coach's screen. In a
  // player career that is not your call: teammates make up their own minds,
  // the higher the round the likelier they go.
  var ask = root.gml_Script_s_message_college_draft_early_y3;
  if (typeof ask === 'function') root.gml_Script_s_message_college_draft_early_y3 = function (inst, other, pick) {
    var m = C.master();
    if (!m || !C.fullAllowed() || !C.signedPlayer(m)) return ask.apply(this, arguments);
    try {
      var round = num(get(root.ds_list_find_value(m.gmlcollege_draft, pick), 'pick_round'));
      return Math.random() < (round <= 1 ? .95 : round === 2 ? .75 : .5) ? root.gml_Script_s_message_college_earyly_yes(inst, other) : root.gml_Script_s_message_college_earyly_no(inst, other);
    } catch (e) { C.warn('early entry', e); return ask.apply(this, arguments); }
  };
  // Closing the game on the results screen left a week with its game played but
  // never ended. The base game then only turned the page: no stats for anybody,
  // no pay, no news. End that week the way every other week ends.
  var next = root.gml_Script_s_co_pre_match;
  if (typeof next === 'function') root.gml_Script_s_co_pre_match = function (inst, other) {
    var m = C.master();
    try {
      var f = m && m.gmlco_mode && root.gml_Script_s_get_human_fixture_by_week(m, m, m.gmlweek);
      if (f && C.exists(f) && String(get(f, 'human_win')) !== 'unplayed' && typeof root.gml_Script_s_loading_start === 'function') {
        m.gmlgamepractice = 0;
        m.gmlstage = 8; // the results are in: what is left is the end of the week
        return root.gml_Script_s_loading_start(inst, other, kgml_Script_s_play_endweek);
      }
    } catch (e) { C.warn('unfinished week', e); }
    return next.apply(this, arguments);
  };
  // Your club's latest NFL game, for the report after it.
  League.lastGame = function (x) {
    try {
      var w = world('n'), t = w && w.teams[x.pro.club], g = t && t.games.filter(function (o) { return o.done; }).sort(function (a, b) { return b.wk - a.wk; })[0];
      return g ? {opp: g.opp, home: g.home, us: g.us, them: g.them, wk: g.wk, name: weekName('n', g.wk), box: {wk: g.wk, home: g.home ? t.id : g.opp, away: g.home ? g.opp : t.id}} : null;
    } catch (e) { C.warn('last game', e); return null; }
  };
  // How the NFL year ended: your club's record and who won it all.
  League.wrapUp = function (x) {
    try {
      var w = x.preview ? null : world('n'), t = w && w.teams[x.pro.club], last = proChamps()[0];
      if (!w || !last || last.y !== S.season(w.year)) return '';
      return (t ? text(t.name.toUpperCase() + '  ' + rec(t) + '   ' + nth(w.places[t.div].indexOf(t.id) + 1) + ' IN THE ' + (t.conf ? 'NFC ' : 'AFC ') + DIVS[t.div % 4], 214, 214, 170, 10, 7, muted) : '') +
        text('SUPER BOWL  ' + S.teamName('n', last.club).toUpperCase() + ' ' + last.us + '-' + last.them + ' ' + S.teamName('n', last.opp).toUpperCase(), 214, 223, 256, 10, 7, gold);
    } catch (e) { C.warn('season wrap up', e); return ''; }
  };
  // How good every program is, read from every roster. The phone's sponsor list
  // asked once per offer, which took three seconds; the answer holds all week.
  var offers = root.RBC27CareerOffers, rate = offers && offers.programStars, rated = null;
  if (typeof rate === 'function') offers.programStars = function (m) {
    var now = root.performance.now(), k = m ? [m.gmlyear, m.gmlweek, m.gmlmyteam_id, m.gmlteamlist].join(':') : '';
    if (!rated || rated.m !== m || rated.k !== k || now - rated.at > 20000) rated = {m: m, k: k, at: now, v: rate.apply(this, arguments)};
    return Object.assign({}, rated.v);
  };
  // For tests and other files.
  League.world = world; League.collegeChamps = collegeChamps; League.proChamps = proChamps; League.best = best;
})(typeof window !== 'undefined' ? window : globalThis);
