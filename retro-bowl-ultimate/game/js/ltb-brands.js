/* LTB Retro Bowl Mod: real companies as sponsors.
 *
 * Every deal is a weekly job for a number of weeks. While it runs the brand's
 * perk pays out each week, and the gear it makes for you is yours to keep.
 * One deal per kind (a shoe deal rules out the other shoe companies), three at
 * a time. The companies are real football and NIL sponsors; the terms are
 * made up, in the range real third-party deals are paid.
 *
 * college, pro: pay for one job. fame and rep: what the brand asks for. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  function num(v) { v = Number(v); return Number.isFinite(v) ? v : 0; }
  // id | name | kind | tile letters | tile colour | letter colour | job | college pay | pro pay | weeks | fame | rep | time | perk | perk in words | gear
  var ROWS = [
    ["canes", "RAISING CANE'S", 'food', 'RC', 'c8102e', 'ffffff', 'Work the drive-thru', 1200, 25000, 4, 0, 0, 1, {joy: 2, team: 1}, 'Free chicken for the O-line'],
    ['seven', '7-ELEVEN', 'food', '7E', '147350', 'f58220', 'Film a Slurpee ad', 2000, 30000, 4, 6, 20, 1, {joy: 2}, 'Slurpees on the house'],
    ['rhoback', 'RHOBACK', 'clothes', 'RB', '1f3a5f', 'ffffff', 'Post a game day fit', 2200, 22000, 5, 10, 30, 1, {joy: 1, fans: 60}, 'New polos every week'],
    ['shock', 'SHOCK DOCTOR', 'mouth', 'SD', '1c1b22', 'd3222a', 'Wear-test mouthguards', 2500, 28000, 5, 12, 30, 1, {belief: 1}, 'Custom-fit mouthguards', ['mo-shock']],
    ['mcdavid', 'McDAVID', 'pads', 'Mc', '0b5cab', 'ffffff', 'Film a training video', 2500, 28000, 5, 14, 35, 1, {stress: -1}, 'Hex pads for every practice', ['sl-hexpro', 'lg-hex']],
    ['qcollar', 'Q-COLLAR', 'health', 'Q', '2f7bff', 'ffffff', 'Talk about player safety', 3500, 40000, 5, 16, 35, 1, {stress: -2}, 'Peace of mind', ['ex-qcollar']],
    ['seatgeek', 'SEATGEEK', 'app', 'SG', 'ff5b49', 'ffffff', 'Share your promo code', 3500, 38000, 5, 18, 35, 1, {family: 2}, 'Tickets for your family'],
    ['battle', 'BATTLE SPORTS', 'gear', 'BS', 'f6d13a', '1c1b22', 'Unbox new gear', 4000, 42000, 6, 20, 38, 1, {fans: 90}, 'First look at every drop', ['mo-chrome', 'ex-chrome', 'gl-battle']],
    ['powerade', 'POWERADE', 'drink', 'P', '1c1b22', '2f7bff', 'Shoot a sideline spot', 6000, 60000, 6, 26, 42, 1, {stress: -2}, 'Recover faster', ['to-power']],
    ['cutters', 'CUTTERS', 'gloves', 'CU', 'd3222a', 'ffffff', 'Catch drills on camera', 6000, 55000, 6, 28, 42, 1, {belief: 1, fans: 60}, 'Fresh gloves every game', ['gl-gamer']],
    ['oakley', 'OAKLEY', 'visor', 'O', '1c1b22', 'f0f1f5', 'Shoot a visor campaign', 9000, 90000, 7, 34, 46, 1, {focus: 2}, 'See the field better', ['vi-prizm', 'vi-ruby']],
    ['topps', 'TOPPS', 'cards', 'T', 'd3222a', 'ffffff', 'Sign 500 cards', 11000, 95000, 6, 38, 48, 2, {fans: 180}, 'Your own rookie card'],
    ['ae', 'AMERICAN EAGLE', 'clothes', 'AE', '1a2b4c', 'ffffff', 'Shoot a jeans campaign', 12000, 85000, 6, 42, 50, 1, {joy: 1, fans: 120}, 'A closet full of denim'],
    ['ua', 'UNDER ARMOUR', 'shoes', 'UA', '1c1b22', 'f0f1f5', 'Run a youth camp', 16000, 160000, 8, 44, 52, 2, {drive: 2}, 'Shoe deal: UA from head to toe', ['cl-uape', 'gl-uape']],
    ['uber', 'UBER', 'app', 'U', '000000', 'ffffff', 'Film a ride-along', 15000, 130000, 6, 48, 52, 1, {stress: -3}, 'Free rides all week'],
    ['beats', 'BEATS BY DRE', 'music', 'b', 'd3222a', 'ffffff', 'Tunnel walk shoot', 18000, 180000, 8, 52, 55, 1, {belief: 3}, 'Headphones on, world off'],
    ['nintendo', 'NINTENDO', 'games', 'N', 'e60012', 'ffffff', 'Stream a game night', 18000, 150000, 6, 54, 55, 1, {joy: 3}, 'Every new game, early'],
    ['adidas', 'ADIDAS', 'shoes', 'A', '1c1b22', 'ffffff', 'Shoot a cleat campaign', 26000, 320000, 10, 58, 58, 2, {fans: 200}, 'Shoe deal: your own three stripes', ['cl-adipe', 'gl-adipe', 'so-adi']],
    ['gatorade', 'GATORADE', 'drink', 'G', 'f36f21', 'ffffff', 'Star in a sweat test ad', 28000, 340000, 8, 62, 60, 1, {stress: -3, drive: 1}, 'Recover like a pro', ['to-gator']],
    ['nike', 'NIKE', 'shoes', 'N', 'f36f21', 'ffffff', 'Shoot a national ad', 36000, 450000, 10, 66, 62, 2, {fans: 260, belief: 1}, 'Shoe deal: a player edition cleat', ['cl-nikepe', 'gl-superbad', 'sl-nikepe']],
    ['gemini', 'GOOGLE GEMINI', 'tech', 'Ge', '4285f4', 'ffffff', 'Film a study session', 36000, 300000, 6, 70, 62, 1, {focus: 3}, 'Film study made easy'],
    ['redbull', 'RED BULL', 'drink', 'RB', '12306b', 'f6d13a', 'Film a stunt', 45000, 480000, 8, 74, 60, 2, {drive: 3, fans: 150}, 'Wings', ['mo-bull']],
    ['ea', 'EA SPORTS', 'games', 'EA', '1c1b22', 'ffffff', 'Cover shoot and face scan', 60000, 600000, 6, 82, 70, 2, {fans: 450}, 'On the cover of the game'],
    ['jordan', 'JORDAN BRAND', 'shoes', 'J', 'c4242e', '1c1b22', 'Shoot the Jumpman campaign', 60000, 700000, 10, 84, 72, 2, {fans: 400, clout: 1}, 'Shoe deal: only a few players get this', ['cl-j10', 'cl-j11pe', 'sl-fly']],
    ['subway', 'SUBWAY', 'food', 'S', '008c15', 'f6d13a', 'Build a sandwich on TV', 0, 180000, 6, 20, 40, 1, {joy: 2}, 'Footlongs for the locker room'],
    ['statefarm', 'STATE FARM', 'insurance', 'SF', 'd3222a', 'ffffff', 'Film a commercial', 0, 520000, 8, 55, 60, 2, {family: 3, fans: 150}, 'Like a good neighbor'],
    ['ford', 'FORD', 'cars', 'F', '133a7c', 'ffffff', 'Visit a dealership', 0, 260000, 6, 35, 45, 1, {stress: -3}, 'A new truck'],
    ['pepsi', 'PEPSI', 'soda', 'P', '0b3d91', 'ffffff', 'Shoot a Super Bowl ad', 0, 750000, 6, 78, 68, 2, {fans: 500}, 'A Super Bowl ad']
  ].map(function (r, i) {
    return {i: i, id: r[0], name: r[1], kind: r[2], mark: r[3], bg: r[4], fg: r[5], job: r[6], college: r[7], pro: r[8], weeks: r[9], fame: r[10], rep: r[11], time: r[12], perk: r[13], words: r[14], gear: r[15] || []};
  });
  var LIMIT = 3;
  // Sponsors pay quarterbacks and skill players more, and big programs more.
  var POS = {QB: 1.6, RB: 1.1, WR: 1.2, TE: .85, OL: .55, DL: .85, LB: .75, DB: .9, S: .75, K: .35};
  // Where you play: 1 at a power school, less below. pay: your price, to the nearest hundred.
  function price(b, o) {
    var base = o.pro ? b.pro : b.college * (o.level == null ? 1 : o.level);
    var v = base * (POS[o.pos] || 1) * (1 + Math.min(.6, num(o.fans) / 60000));
    return Math.round(v / (v < 5000 ? 50 : 500)) * (v < 5000 ? 50 : 500);
  }
  // Why a brand will not sign you, or ''.
  function why(b, o) {
    if (!o.pro && !b.college) return 'NFL players only';
    if (o.active.length >= LIMIT) return LIMIT + ' active deals max';
    var rival = o.active.find(function (id) { var a = ROWS.find(function (r) { return r.id === id; }); return a && a.kind === b.kind; });
    if (rival) return 'You are with ' + ROWS.find(function (r) { return r.id === rival; }).name;
    if (num(o.fame) < b.fame || num(o.rep) < b.rep) return 'Need ' + b.fame + ' fame, ' + b.rep + ' reputation';
    return '';
  }
  var Brands = {ROWS: ROWS, LIMIT: LIMIT, POS: POS, price: price, why: why, get: function (id) { return ROWS.find(function (r) { return r.id === id; }) || null; }};
  if (node) { module.exports = Brands; return; }
  root.LTBBrands = Brands;

  // ---- What the sponsor screens (js/pced3dce1..., js/pf3506f3e...) ask ------------------------
  function level(x) {
    try { var st = num((root.RBC27CareerOffers.programStars(x.m) || {})[x.m.gmlmyteam_id]) || 3; return st >= 4.3 ? 1.2 : st >= 3.4 ? 1 : st >= 2.6 ? .6 : .35; } catch (_) { return 1; }
  }
  // The row the old screens expect: name, job, pay, weeks, fame, rep, time.
  Brands.rows = function (x) { var pro = !!x.pro; return ROWS.map(function (b) { var r = [b.name, b.job, pro ? b.pro : b.college, b.weeks, b.fame, b.rep, b.time]; r.b = b; r.hide = !pro && !b.college; return r; }); };
  Brands.quote = function (x, d, b) { return price(b, {pro: !!x.pro, pos: x.pos, fans: d.fans, level: x.pro ? 1 : level(x)}); };
  Brands.offer = function (x, d, b) { return why(b, {pro: !!x.pro, active: d.contracts.filter(function (c) { return c.v; }).map(function (c) { return (ROWS[c.id] || {}).id; }), fame: x.s.clout, rep: d.rep}); };
  // Signing: the gear is yours for good.
  Brands.signed = function (x, b) {
    var l = root.LTB.mem(x.s), G = root.RBC27CareerGear, g = G.wardrobe(x.s);
    (l.brands = l.brands || {})[b.id] = 1;
    var fresh = b.gear.filter(function (id) { return G.items[id] && g.owned.indexOf(id) < 0; });
    x.s.gear = {owned: g.owned.concat(fresh), equipped: g.equipped, tint: g.tint};
    return fresh.map(function (id) { return G.items[id].name; });
  };
  // A company tile: its letters on its colour.
  Brands.tile = function (b, l, t, w) {
    var UI = root.RBC27UI;
    return '<div aria-hidden="true" style="position:absolute;pointer-events:none;' + UI.at(l, t, w, w) + ';background:#' + b.bg + ';border:' + UI.gp(1) + ' solid rgba(255,255,255,.35);box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:#' + b.fg + ';font-size:' + UI.gp(w * (b.mark.length > 1 ? .46 : .62)) + ';line-height:1">' + b.mark + '</div>';
  };
})(typeof window !== 'undefined' ? window : globalThis);
