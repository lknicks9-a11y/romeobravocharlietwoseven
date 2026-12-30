/* College rankings. LTB: every week's poll is last week's poll with the moves
 * real voters make (js/ltb-polls.js has the rules and where they come from);
 * after the regular season the playoff committee reorders the top 12.
 * Permanent (the debug off-switches were retired, Dec 2026).
 */
(function (root) {
  'use strict';
  if (!root || root.__rbc27Rankings) return;
  root.__rbc27Rankings = true;

  function list(asset) {
    try { return root.GetWithArray(root.YYASSET_REF(asset)) || []; } catch (_) { return []; }
  }
  function master() { try { return list(0x62)[0] || null; } catch (_) { return null; } }

  function teamField2(t, k) { return root.ds_map_find_value(t, k); }
  function teamTier(t) { try { var m = master(); return Number(root.gml_Script_s_get_subdivision(m, m, t)); } catch (_) { return NaN; } }
  function pollPoints(t) { return Number(teamField2(t, 'ranking_points')) || 0; }
  function pollOrder(m, tier) {
    var teams = Array.prototype.slice.call(root.gml_Script_s_get_team_list_by_tier(m, m, tier) || []);
    return teams.sort(function (x, y) { return pollPoints(y) - pollPoints(x); });
  }
  // LTB: the poll. Each team keeps the place it had when the week started
  // (rb_vote, for week rb_vote_wk = year * 100 + week). This week's finished
  // games are laid over that, and the native points are dealt out in the new
  // order. Asking again changes nothing until another game ends.
  function number(t, k) { return Number(teamField2(t, k)) || 0; }
  function weekGames(m, week, tierOf) {
    var out = [], list = m.gmlschedule, n = root.ds_list_size(list);
    for (var i = 0; i < n; i++) {
      var f = root.ds_list_find_value(list, i);
      if (Number(root.ds_map_find_value(f, 'week')) !== week) continue;
      var as = Number(root.ds_map_find_value(f, 'away_score')), hs = Number(root.ds_map_find_value(f, 'home_score'));
      if (!(as >= 0 && hs >= 0) || as === hs) continue;
      var a = Number(root.ds_map_find_value(f, 'away_team')), h = Number(root.ds_map_find_value(f, 'home_team')), w = as > hs ? a : h, l = as > hs ? h : a;
      var wt = tierOf(w), lt = tierOf(l);
      if (Number.isFinite(wt) && Number.isFinite(lt)) out.push([w, l, Math.abs(as - hs), wt - lt]);
    }
    return out;
  }
  var pollDone = {};
  function poll(m, tier) {
    var P = root.LTBPolls, week = Number(m.gmlweek), year = Number(m.gmlyear);
    if (!P || week >= Number(m.gmlfirst_week_postseason) + Number(m.gmlextra_weeks_endofseason)) return;
    var teams = pollOrder(m, tier), key = year * 100 + week, by = {}, tiers = {};
    if (teams.length < 2) return;
    function sign() { var sum = 0; teams.forEach(function (t, i) { sum += pollPoints(t) * (i % 7 + 1) + number(t, 'wins') + number(t, 'losses') * 3; }); return key + ':' + teams.length + ':' + Math.round(sum * 1000); }
    if (pollDone[tier] === sign()) return;
    teams.forEach(function (t) { var id = number(t, 'uid'); by[id] = t; tiers[id] = tier; });
    function tierOf(id) {
      if (tiers[id] === undefined) { var t = root.gml_Script_s_get_team_by_id(m, m, id); tiers[id] = t != null && t !== -4 && t !== undefined ? teamTier(t) : NaN; }
      return tiers[id];
    }
    var cards = {};
    function card(id) { var t = by[id]; return cards[id] || (cards[id] = {w: number(t, 'wins'), l: number(t, 'losses'), major: !!m.rbHS || tier !== 1 || isMajorTeam(teamField2(t, 'conference'), teamField2(t, 'name'))}); }
    // Where the voters left off. A new season, or a save from before, starts from the points.
    var ids = teams.map(function (t) { return number(t, 'uid'); }), from = number(teams[0], 'rb_vote_wk'), whole = Math.floor(from / 100) === year && from <= key;
    if (whole) whole = teams.every(function (t) { return number(t, 'rb_vote_wk') === from && number(t, 'rb_vote') > 0; });
    var order = whole ? ids.slice().sort(function (x, y) { return number(by[x], 'rb_vote') - number(by[y], 'rb_vote'); }) : ids;
    if (!whole) from = key;
    for (var k = from; k < key; k++) { var past = weekGames(m, k % 100, tierOf); if (past.length) order = P.vote(order, past, card); }
    if (!whole || from !== key) order.forEach(function (id, i) { root.ds_map_set(by[id], 'rb_vote', i + 1); root.ds_map_set(by[id], 'rb_vote_wk', key); });
    var now = whole ? weekGames(m, week, tierOf) : [];
    if (now.length) order = P.vote(order, now, card);
    var points = teams.map(pollPoints), last = Infinity;
    order.forEach(function (id, i) {
      var v = Math.min(points[i], last - .01), t = by[id];
      last = v;
      if (pollPoints(t) !== v) { root.ds_map_set(t, 'ranking_points', v); root.ds_map_set(t, 'ranking_points_season', v); }
    });
    teams = pollOrder(m, tier);
    pollDone[tier] = sign();
  }
  // The preseason poll starts the voting over.
  var originalReset = root.gml_Script_s_co_reset_teams_rank;
  if (typeof originalReset === 'function') root.gml_Script_s_co_reset_teams_rank = function () {
    var result = originalReset.apply(this, arguments), m = master();
    try { pollDone = {}; if (m) for (var i = 0; i < root.ds_list_size(m.gmlteamlist); i++) root.ds_map_set(root.ds_list_find_value(m.gmlteamlist, i), 'rb_vote_wk', 0); } catch (e) { try { console.warn('[RBC27 poll]', e); } catch (_) {} }
    return result;
  };
  var originalUpdateRankings = root.gml_Script_s_subdivision_update_rankings;
  if (typeof originalUpdateRankings === 'function') {
    root.gml_Script_s_subdivision_update_rankings = function (inst, other, tier) {
      try { var m = master(); if (m) poll(m, Number(tier)); }
      catch (e) { try { console.warn('[RBC27 poll]', e); } catch (_) {} }
      var result = originalUpdateRankings.apply(this, arguments);
      try { if (!master()?.rbHS) committeeOrder(master(), Number(tier)); }
      catch (e) { try { console.warn('[RBC27 committee]', e); } catch (_) {} }
      return result;
    };
    if (root.RBC27 && root.RBC27.layer) root.RBC27.layer('s_subdivision_update_rankings', 'dynasty/rankings', originalUpdateRankings);
  }
  // Committee rankings after the regular season (FBS): the poll's win bank
  // lets a 4-loss team that beat a run of ranked conference rivals finish
  // top 5 (seen: 8-4 Texas A&M #3, 13-0 Oregon State #7). The committee
  // order takes the season points (x0.7 outside the Power 4 and Notre Dame,
  // for schedule strength) minus COMMITTEE_LOSS per loss, which is what the
  // CFP field and seeds read. Auto-bids are unchanged.
  var COMMITTEE_LOSS = 40, COMMITTEE_G6 = .7, COMMITTEE_MAX_G5 = 2, COMMITTEE_MAX_LOSS = 4, POWER4 = {2: 1, 4: 1, 5: 1, 11: 1, 14: 1, 16: 1, 17: 1};
  // dynasty/conferences.js owns the Power list; the table is only for tests that load this file alone.
  function isMajorTeam(cnf, name) { var c = root.RBC27Conferences; return !!((c ? c.isPower(cnf) : POWER4[Number(cnf)]) || /\bnotre\s+dame\b/i.test(String(name || ''))); }
  function isMajor(t) { return isMajorTeam(t.gmlcnf_id, t.gmlname); }
  function committeeOrder(m, tier) {
    if (!m || tier !== 1) return;
    if (Number(m.gmlweek) <= Number(m.gmllast_week_regular)) return;
    var data = root.yyInst(m, m, m.gmlsubdiv_data[1]);
    var r = data && data.gmlrankings;
    if (!Array.isArray(r) || r.length < 2) return;
    var score = function (t) {
      return (Number(t.gmlrank_season) || 0) * (isMajor(t) ? 1 : COMMITTEE_G6) - COMMITTEE_LOSS * (Number(t.gmllosses) || 0);
    };
    r.sort(function (a, b) { return score(b) - score(a); });
    // At most two Group of 5 teams inside the top 12 (the top one is an
    // auto-bid). Generated schedules give them about one Power 4 game a
    // year, so several finish unbeaten against weak opposition; the
    // committee ranks the extras just outside the field.
    var g5 = 0, held = [];
    for (var j = 0; j < r.length && j < 12; j++) {
      if (isMajor(r[j])) continue;
      if (++g5 > COMMITTEE_MAX_G5) { held.push(r.splice(j, 1)[0]); j--; }
    }
    if (held.length) Array.prototype.splice.apply(r, [Math.min(12, r.length), 0].concat(held));
    // No team with COMMITTEE_MAX_LOSS+ losses ranks inside the top 12 while
    // a Power 4 team or Notre Dame with fewer losses sits outside it. A
    // 4-loss conference champion still gets its auto-bid from the seeding.
    for (var k = 0; k < r.length && k < 12; k++) {
      if ((Number(r[k].gmllosses) || 0) < COMMITTEE_MAX_LOSS) continue;
      for (var n = 12; n < r.length; n++) {
        if ((Number(r[n].gmllosses) || 0) < COMMITTEE_MAX_LOSS && isMajor(r[n])) {
          var up = r.splice(n, 1)[0], down = r.splice(k, 1, up)[0];
          r.splice(12, 0, down); break;
        }
      }
    }
    var top = r.splice(0, Math.min(12, r.length)).sort(function (a, b) { return score(b) - score(a); });
    Array.prototype.splice.apply(r, [0, 0].concat(top));
    for (var i = 0; i < r.length; i++) {
      r[i].gmlrank_pos = i + 1;
      r[i].gmlrank_s = (i + 1) + '(' + (Number(r[i].gmlrank_pos_prev) || i + 1) + ')';
    }
  }
  // The poll as the Ranking screen shows it: team maps, best first. Brings
  // the rankings up to date first (the screen does the same).
  function order(m, tier) {
    if (!m || !m.gmlsubdiv_data) return [];
    try { root.gml_Script_s_subdivision_update_rankings(m, m, tier); } catch (_) {}
    var data = root.yyInst(m, m, m.gmlsubdiv_data[tier]);
    var r = data && data.gmlrankings;
    return Array.isArray(r) ? r.map(function (d) { return d && d.gmlteam; }).filter(function (t) { return t != null; }) : [];
  }
  root.RBC27Rankings = {order: order};
})(typeof window !== 'undefined' ? window : globalThis);
