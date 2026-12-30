/* LTB Retro Bowl Mod: a Top 25 that moves like the real one.
 *
 * The game ranks teams by a running points total. A win was worth the beaten
 * team's strength, so a good win jumped a team past six others, and a team
 * with the week off slid down for nothing. The real AP poll is the opposite:
 * voters start from last week's ballot. Measured over seven real seasons
 * (2018 to 2025, 2,800 weekly moves):
 *   a top five team that wins stays in the very same spot 63% of the time and
 *   within one place 95% of the time;
 *   a team ranked 6 to 25 that wins moves up one to three places, mostly
 *   because somebody above it lost;
 *   a week off costs nothing;
 *   a loss costs about five places in the top five and six or seven below,
 *   more to an unranked team or in a blowout. From 16 down most losers leave
 *   the poll, and two or three new teams come in every week.
 *
 * So a new poll here is last week's poll with those moves made. Kept on each
 * team in the save: rb_vote (its place when the week started) and rb_vote_wk
 * (which week that is). The game's own points are then dealt out again in the
 * new order, so everything else that reads them (seeds, bowls, news) agrees. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function step(v, table) { for (var i = 0; i < table.length; i++) if (v <= table[i][0]) return table[i][1]; return table[table.length - 1][1]; }
  // [place up to, value]
  var DROP = [[5, 4.9], [10, 7], [15, 8], [20, 10.5], [25, 13], [40, 10], [1e9, 7]];
  var LOST_TO = [[5, -1.6], [10, -1], [25, -.2], [45, 1.2], [80, 2.6], [1e9, 4]];
  var BEAT = [[5, 3.2], [10, 2.3], [15, 1.7], [25, 1.1], [40, .4], [1e9, 0]];
  var HARD = [[2, .18], [5, .35], [10, .6], [25, .85], [1e9, 1.35]]; // the higher you are, the less there is to gain
  // One team's week, in places. p: its place, q: the opponent's, gap: 1 if the
  // opponent plays a level below, -1 a level above.
  function move(p, won, q, margin, gap) {
    if (won) {
      if (gap > 0) return 0;
      var up = step(q, BEAT) * step(p, HARD);
      if (q < p) up += Math.min(4, (p - q) * .16) * (p > 25 ? 1.3 : .8);
      if (margin >= 24) up += p > 5 ? .35 : .1;
      if (margin <= 3 && q > 45 && p > 3) up -= .9; // that was too close
      return -up;
    }
    if (gap < 0) return 1.5 + (margin >= 24 ? 1 : 0); // nobody expected that one
    return Math.max(1.6, step(p, DROP) + step(q, LOST_TO) + (gap > 0 ? 9 : 0) + (margin <= 3 ? -1.1 : margin <= 7 ? -.5 : margin >= 28 ? 2.4 : margin >= 17 ? 1 : 0));
  }
  // order: team ids, best first. games: [winner, loser, margin, gap] of one week
  // (gap: the winner's level minus the loser's; ids of other levels are not in
  // order). team(id): {w, l, major}. Returns the new order.
  function vote(order, games, team) {
    var place = {}, score = {}, n = order.length;
    order.forEach(function (id, i) { place[id] = i + 1; score[id] = i + 1; });
    games.forEach(function (g) {
      var w = place[g[0]], l = place[g[1]];
      if (w) score[g[0]] += move(w, true, l || (g[3] > 0 ? 20 : 200), g[2], l || g[3] > 0 ? 0 : 1);
      if (l) score[g[1]] += move(l, false, w || 200, g[2], w ? 0 : g[3] < 0 ? -1 : 1);
    });
    // Ballots catch up with the record a little every week: a team far from where
    // its results put it drifts that way, and quicker as the season goes on.
    var sum = 0; order.forEach(function (id) { var t = team(id); sum += t.w + t.l; });
    var played = sum / Math.max(1, n), pull = clamp((played - 2) * .012, 0, .1);
    if (pull) {
      var by = order.slice().sort(function (a, b) { return worth(b) - worth(a) || place[a] - place[b]; });
      by.forEach(function (id, i) { score[id] += clamp((i + 1 - score[id]) * pull, place[id] <= 10 ? -1.1 : place[id] <= 25 ? -1.8 : -3.4, place[id] <= 10 ? .8 : 1.4); });
    }
    function worth(id) { var t = team(id); return t.w - 2.3 * t.l + (t.major ? 1.8 : 0) - place[id] * .02; }
    var next = order.slice().sort(function (a, b) { return score[a] - score[b] || place[a] - place[b]; });
    return floor(next, team);
  }
  // Voters read the record first: nobody sits above a team with two fewer
  // losses, from four losses on above any with fewer. An unbeaten side from a
  // small conference does not push a big one down.
  function floor(order, team) {
    var info = order.map(function (id) { var t = team(id); return {id: id, l: t.l, major: t.major}; }), most = 0, left = [], big = [];
    info.forEach(function (x) { most = Math.max(most, x.l); });
    for (var c = 0; c <= most; c++) { left.push(0); big.push(0); }
    info.forEach(function (x) { left[x.l]++; if (x.major) big[x.l]++; });
    function blocked(x) { var counts = x.major ? big : left, limit = x.l >= 4 ? x.l - 1 : x.l - 2; for (var k = 0; k <= limit; k++) if (counts[k] > 0) return true; return false; }
    var out = [], waiting = info, top = 25;
    // Only the ranked part has to be right; below it the order is nobody's business.
    while (waiting.length && out.length < top) {
      var pick = 0;
      while (pick < waiting.length - 1 && blockedNear(waiting, pick)) pick++;
      var x = waiting.splice(pick, 1)[0];
      left[x.l]--; if (x.major) big[x.l]--;
      out.push(x.id);
    }
    return out.concat(waiting.map(function (x) { return x.id; }));
    // Blocked only by a team that is close behind: a clean record far down the list is no reason.
    function blockedNear(list, at) {
      if (!blocked(list[at])) return false;
      var me = list[at], limit = me.l >= 4 ? me.l - 1 : me.l - 2;
      for (var k = at + 1; k < Math.min(list.length, at + 12); k++) if (list[k].l <= limit && (!me.major || list[k].major)) return true;
      return false;
    }
  }
  var Polls = {move: move, vote: vote, floor: floor};
  if (node) { module.exports = Polls; return; }
  root.LTBPolls = Polls;
})(typeof window !== 'undefined' ? window : globalThis);
