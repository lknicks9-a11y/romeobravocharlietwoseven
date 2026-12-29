/* LTB Retro Bowl Mod: what NIL and revenue sharing really pay.
 *
 * College numbers follow 2026 reporting. Revenue sharing is $21.58M a school,
 * about three quarters of it for football (College Sports Commission), and top
 * rosters cost $25M to $58M with collectives. Power conference starters are
 * put at about $1.9M for a quarterback and $430K to $920K elsewhere (The NIL
 * Standard); most players outside the power conferences get little or nothing.
 * Recruits: top 25 $400K to $3M+, top 100 $50K to $800K, three stars $25K to
 * $100K (Pulse). Deals differ a lot, so these are going rates, not rules.
 *
 * All amounts are dollars a year. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  function num(v) { v = Number(v); return Number.isFinite(v) ? v : 0; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  // A recruit by adult rating in stars, at a school with a strong program.
  var RECRUIT = [0, 1500, 6000, 38000, 190000, 850000];
  var RECRUIT_POS = {QB: 1.7, RB: .85, WR: 1.05, TE: .7, OL: 1.15, DL: 1.25, LB: .75, DB: .9, S: .8, K: .12};
  // A power conference starter, about 84 overall.
  var STARTER = {QB: 1900000, RB: 530000, WR: 630000, TE: 390000, OL: 640000, DL: 800000, LB: 430000, DB: 570000, S: 540000, K: 100000};
  // How deep a program's pockets are, by its 1 to 5 stars, then by division.
  function pockets(program, level) {
    var p = num(program) || 3, v = p >= 4.6 ? 1.3 : p >= 4.2 ? 1.1 : p >= 3.8 ? .95 : p >= 3.4 ? .75 : p >= 3 ? .5 : p >= 2.6 ? .28 : p >= 2.2 ? .15 : .08;
    return v * (level === 0 ? .06 : level === 1 ? .2 : 1);
  }
  function curve(stars) {
    var s = clamp(num(stars), 1, 5), lo = Math.floor(s), hi = Math.min(5, lo + 1), k = s - lo;
    return Math.exp(Math.log(RECRUIT[lo]) * (1 - k) + Math.log(RECRUIT[hi]) * k);
  }
  // Collectives do not all value a player the same.
  function mood(uid, pos) { var h = ((num(uid) * 37 + String(pos).charCodeAt(0) * 13) % 29) / 29; return .84 + h * .32; }
  // o: {pos, stars, rating (stars with decimals), program, level, uid}
  function recruit(o) {
    var r = o.rating ? clamp(num(o.rating), num(o.stars) - .5, num(o.stars) + .5) : num(o.stars);
    return curve(r) * (RECRUIT_POS[o.pos] || 1) * pockets(o.program, o.level) * mood(o.uid, o.pos);
  }
  // o: {pos, ovr, program, level, starter, extra (awards and play, .5 is +50%)}
  function player(o) {
    return (STARTER[o.pos] || 500000) * Math.exp((num(o.ovr) - 84) / 11) * pockets(o.program, o.level) * (o.starter === false ? .4 : 1) * (1 + num(o.extra));
  }
  function stepFor(v) { return v >= 2e6 ? 50000 : v >= 5e5 ? 25000 : v >= 1e5 ? 5000 : v >= 20000 ? 1000 : v >= 4000 ? 500 : 100; }
  function round(v) { var s = stepFor(v); return v < 300 ? 0 : Math.round(v / s) * s; }
  // What players like you sign for: [low, high].
  function range(mid) { return [round(mid * .75), round(mid * 1.35)]; }
  function short(n) { n = num(n); return n >= 1e6 ? '$' + (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + 'M' : n >= 1000 ? '$' + (n / 1000).toFixed(n >= 1e4 || n % 1000 === 0 ? 0 : 1) + 'K' : '$' + Math.round(n); }
  // 1 to 5: how good this offer is for someone with your stars.
  function taste(offer, stars, pos) { var k = num(offer) / (curve(stars) * (RECRUIT_POS[pos] || 1)); return k >= 1.05 ? 5 : k >= .75 ? 4 : k >= .45 ? 3 : k >= .2 ? 2 : 1; }

  var Money = {RECRUIT: RECRUIT, RECRUIT_POS: RECRUIT_POS, STARTER: STARTER, pockets: pockets, recruit: recruit, player: player, round: round, range: range, short: short, stepFor: stepFor, taste: taste};
  if (node) { module.exports = Money; return; }
  root.LTBMoney = Money;
})(typeof window !== 'undefined' ? window : globalThis);
