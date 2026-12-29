/* LTB Retro Bowl Mod: high school from freshman to senior year.
 *
 * You start on the freshman team, JV or varsity, whichever your overall earns.
 * A good game catches the varsity coach's eye; fill that bar and you are
 * called up, even in the middle of a season. Colleges only watch varsity.
 * Each summer you grow, and the next season begins.
 *
 * Saved with the player: h.hs {start, year, squad, eye, log}. The recruiting
 * season (st) carries hsYear, behind (how far a young body is from its adult
 * rating, in stars) and under (not a senior, so no Signing Day yet). */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  function num(v) { v = Number(v); return Number.isFinite(v) ? v : 0; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var CLASS = ['FRESHMAN', 'SOPHOMORE', 'JUNIOR', 'SENIOR'], SQUAD = ['FRESHMAN TEAM', 'JV', 'VARSITY'];
  var BEHIND = [1.5, 1, .5, 0];            // stars an underclassman still has to grow into
  var KIT = [[25, 0, 1], [35, 0, 1], [45, 1, 2], [60, 1, 3]]; // skill points, badge boosts, player level
  var CAP = [66, 70, 75, 80];              // most you can buy a skill up to while creating
  var NEED = [0, 60, 68];                  // overall that puts you on JV or varsity by itself
  var OFFER = [30, 20, 8, 0];              // extra interest a school wants before it offers someone this young
  var LOOK = [1, 1, 2, 0], VISITS = [0, 0, 2]; // schools that find you in a week (0: the usual number), official visits

  // The team an overall earns at the start of a season. Nobody repeats a level
  // for ever: sophomores leave the freshman team, seniors are on varsity.
  function squadFor(year, ovr) {
    var s = ovr >= NEED[2] + (year === 0 ? 8 : 0) ? 2 : ovr >= NEED[1] ? 1 : 0;
    return clamp(Math.max(s, year === 3 ? 2 : year ? 1 : 0), 0, 2);
  }
  function make(year, ovr) { year = clamp(num(year), 0, 3); return {start: year, year: year, squad: squadFor(year, ovr), eye: 20, log: []}; }
  // How much a game moves the varsity coach. About five good ones is a call-up.
  function eyeGain(grade, win, ovr, squad) { return Math.round(clamp((num(grade) - 7) * 4.5, -10, 28) + (win ? 4 : 0) + clamp((num(ovr) - NEED[Math.min(2, squad + 1)]) * .7, -8, 9)); }
  // Returns the squad you were called up to, or -1.
  function game(hs, grade, win, ovr) {
    if (hs.squad >= 2) return -1;
    hs.eye = clamp(hs.eye + eyeGain(grade, win, ovr, hs.squad), 0, 100);
    if (hs.eye < 100) return -1;
    hs.squad++; hs.eye = 15;
    return hs.squad;
  }
  // Summer: half a star of growth, a little more or less for how you played.
  function summer(avg) { return .5 + clamp((num(avg) - 9) * .03, -.1, .2); }
  function closeYear(hs, st) {
    var g = st.games || [], w = g.filter(function (v) { return v.win; }).length, sum = g.reduce(function (n, v) { return n + num(v.g); }, 0);
    hs.log.push({year: hs.year, squad: hs.squad, w: w, l: g.length - w, avg: g.length ? Math.round(sum / g.length * 10) / 10 : 0, stars: st.stars});
    return g.length ? sum / g.length : 8;
  }
  // Move the season record on to the next school year.
  function nextYear(hs, st, k, ovr) {
    var avg = closeYear(hs, st), was = hs.squad, gap = BEHIND[hs.year] - BEHIND[Math.min(3, hs.year + 1)];
    // Growing into your body closes the gap; playing well adds real ability.
    hs.year++;
    st.ability = clamp(num(st.ability) + gap + (summer(avg) - .5), 1, 5 - BEHIND[hs.year]);
    hs.squad = Math.max(was, squadFor(hs.year, ovr + gap * 10));
    hs.eye = clamp(hs.eye * .5 + 20, 0, 70);
    st.hsYear = hs.year; st.behind = BEHIND[hs.year]; st.under = hs.year < 3 ? 1 : 0;
    st.stars = clamp(Math.round(num(st.ability) + st.behind), 1, 5);
    st.week = 0; st.grades = []; st.perf = []; st.games = []; st.news = []; st.visitWeek = -1;
    st.visitsLeft = st.under ? VISITS[hs.year] : num(k.crSrVisits);
    return {avg: avg, up: hs.squad > was};
  }
  // A new career's first season.
  function begin(h, st, k, ovr) {
    var y = clamp(num(h.year == null ? 3 : h.year), 0, 3);
    h.hs = make(y, ovr);
    st.hsYear = y; st.behind = BEHIND[y]; st.under = y < 3 ? 1 : 0;
    st.ability = clamp(num(h.stars || 3) - st.behind, 1, 5);
    if (st.under) st.visitsLeft = VISITS[y];
    return h.hs;
  }
  var High = {CLASS: CLASS, SQUAD: SQUAD, BEHIND: BEHIND, KIT: KIT, CAP: CAP, NEED: NEED, OFFER: OFFER, LOOK: LOOK, squadFor: squadFor, make: make, eyeGain: eyeGain, game: game, summer: summer, nextYear: nextYear, closeYear: closeYear, begin: begin,
    // Saves from before there were four years are senior seasons.
    of: function (h) { return h && h.hs || {start: 3, year: 3, squad: 2, eye: 0, log: []}; },
    title: function (h) { var a = High.of(h); return CLASS[a.year] + ' YEAR  /  ' + SQUAD[a.squad]; }};
  if (node) { module.exports = High; return; }
  root.LTBHigh = High;
  // Everyone else on the field is younger too: team strength out of 10.
  High.teamLevel = function () { var h = root.global && root.global.rbCareerHS, a = h && h.hs; return a ? [2.5, 3.5, 5][a.squad] : 5; };
})(typeof window !== 'undefined' ? window : globalThis);
