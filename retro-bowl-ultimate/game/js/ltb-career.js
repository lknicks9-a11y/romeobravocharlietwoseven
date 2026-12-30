/*
 * LTB Retro Bowl Mod: My Career. Skill points, playstyles, badges, player
 * level, barber shop and equipment unlocks. Names and numbers live in
 * ltb-data.js.
 *
 * Loaded after every other career file. It replaces some of their pages by
 * registering the same page names, and changes gameplay only through
 * RBC27.modifiers, for your own player, offline.
 *
 * Everything it saves sits in the career save at journey.build.ltb:
 *   xp, bp        player level experience, badge points
 *   badges        {badge id: tiers bought}
 *   style         {position: playstyle id}
 *   alloc         {skill: [prices paid]} while creating, so points can go back
 *   tot           games, wins and 12+ rated games
 *   tot           games, wins, strong (8+) and elite (12+) games
 *   grow          {key: season, age, k: {skill: grown this season}}
 *   goals         this season's goals and which are paid
 *   floor         the stage a college or NFL start begins at
 * Skill points are the career's own development points.
 *
 * Progression: a skill can only rise to the ceiling of your career stage, and
 * only a few points a season. The weight room and practice follow the same
 * two limits as XP.
 */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var D = node ? require('./ltb-data.js') : root && root.LTBData, Gear = node ? require('./ltb-gear.js') : root && root.LTBGear, High = node ? require('./ltb-high.js') : root && root.LTBHigh;
  if (!D || !Gear) return;
  var RULES = D.RULES, B, Dev, G;
  var PHYSICAL = 'speed acceleration agility strength balance stamina jumping durability recovery'.split(' ');
  var MENTAL = 'awareness mentality footballIQ composure discipline workEthic leadership confidence toughness playbook'.split(' ');
  function num(v) { v = Number(v); return Number.isFinite(v) ? v : 0; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function posOf(s) { return has(D.PLAYSTYLES, s.position) ? s.position : 'QB'; }

  // ---- Rules --------------------------------------------------------------------
  function mem(s) {
    var b = B.build(s), l = b.ltb;
    if (l) return l;
    l = b.ltb = {v: 1, xp: 0, bp: RULES.startBP, badges: {}, style: {}, tot: {g: 0, w: 0, elite: 0}};
    // A career started before LTB gets credit for the games it has played.
    var years = (Array.isArray(s.seasons) ? s.seasons : []).concat(s.season || []);
    years.forEach(function (y) { l.tot.g += num(y.g); l.tot.w += num(y.w); });
    l.xp = l.tot.g * 150;
    return l;
  }
  function points(s) { return Dev.progress(s).points; } // XP to spend
  function xpText(n) { return num(n).toLocaleString('en-US') + ' XP'; }
  function boosts(s) { var n = mem(s).bp; return n + (n === 1 ? ' BOOST' : ' BOOSTS'); }
  function level(s) { return D.levelAt(mem(s).xp); }

  // ---- Progression ----------------------------------------------------------------
  var SCHOOL = /^(FRESHMAN|SOPHOMORE|JUNIOR|SENIOR)$/; // high school awards are kept apart
  function honors(s) {
    var list = (mem(s).aw || {}).list || [], out = {honors: 0, big: 0};
    list.forEach(function (e) { if (e.r === 'FINALIST' || SCHOOL.test(e.y)) return; out.honors++; if (D.MAJOR.indexOf(e.a) >= 0) out.big++; });
    return out;
  }
  function record(s) { var t = mem(s).tot, h = honors(s); return {g: num(t.g), strong: num(t.strong), elite: num(t.elite), honors: h.honors, big: h.big}; }
  function meets(need, r) { return !!need && Object.keys(need).every(function (k) { return num(r[k]) >= need[k]; }); }
  function stage(s) {
    var r = record(s), at = num(mem(s).floor);
    for (var i = D.STAGES.length - 1; i > at; i--) if (meets(D.STAGES[i].need, r) || meets(D.STAGES[i].or, r)) return i;
    return at;
  }
  function ceiling(s, key) {
    var st = styleOf(s);
    return Math.min(99, D.STAGES[stage(s)].cap + gifted(s) + (st && st.skills.slice(0, 3).indexOf(key) >= 0 ? D.SIGNATURE : 0));
  }
  function startOf(s) { return has(RULES.createCap, s.start) ? s.start : 'hs'; }
  // Four and five star recruits have more in them from the start.
  function gifted(s) { return Math.max(0, Math.min(5, num(s.initialStars || s.stars) || 3) - 3) * 2; }
  function createCap(s) { return (startOf(s) === 'hs' && High ? High.CAP[clamp(num(s.year), 0, 3)] : RULES.createCap[startOf(s)]) + gifted(s); }
  function growth(s) { return mem(s).grow || null; }
  // Points a skill can still gain this season, before price and ceiling.
  function spare(s, key) { var g = growth(s); return g ? Math.max(0, D.growLimit(g.age) - num(g.k[key])) : 99; }
  function grows(s, key) { return !growth(s) || spare(s, key) > 0 && B.ratings(s)[key] < ceiling(s, key); }
  function grew(s, key) { var g = growth(s); if (g) g.k[key] = num(g.k[key]) + 1; }
  // ---- A new level is a new scale -----------------------------------------------------
  // The same player is not the same number against better players. EA's games
  // work this way: Fernando Mendoza was a 99 in College Football and a 74 as a
  // Madden rookie, Rueben Bain Jr. a 98 and an 80. drop is what the step took
  // off every rating; you earn it back.
  var SCALE = {college: function (g) { return 50 + (g - 50) * .72; }, nfl: function (g) { return 52 + (g - 60) * .74; }};
  function moveUp(s, to) {
    var b = B.build(s), was = B.grade(s);
    if (b.level === to || !SCALE[to]) return null;
    b.level = to;
    b.drop = num(b.drop) + Math.max(0, was - Math.round(clamp(SCALE[to](was), 45, was - 4)));
    mem(s).moved = {from: was, to: B.grade(s), level: to};
    return mem(s).moved;
  }
  // Players get better with age on their own too, up to about 28, quicker when
  // they play well, and only as far as their talent goes.
  var TALENT = [0, 76, 82, 88, 93, 97];
  function mature(s, age, pro, form) {
    var room = TALENT[clamp(Math.round(num(s.initialStars || s.stars) || 3), 1, 5)] - B.grade(s);
    var n = pro ? (age <= 28 ? 1 : 0) + (form >= .35 && age <= 30 ? 1 : 0) + (form >= .6 && age <= 26 ? 1 : 0) : 3 + (form >= .4 ? 1 : 0) + (form >= .7 ? 1 : 0);
    n = clamp(n, 0, Math.max(0, room));
    if (n) B.build(s).drop = num(B.build(s).drop) - n;
    return n;
  }
  // A new season: the growth limits and the goals start over.
  function season(s, key, age, pro) {
    var l = mem(s);
    if (l.grow && l.grow.key === key) { l.grow.age = age; return false; }
    // Another year at the same level: last season's play decides how much he grew.
    var before = l.grow && l.grow.key, same = before && before[0] === key[0] && key[0] !== 'h';
    if (same) l.grown = mature(s, age, pro, l.goals ? (num(l.tot.strong) - num(l.goals.from)) / (pro ? 17 : 12) : 0);
    l.grow = {key: key, age: age, k: {}};
    var hard = clamp(1 + (B.grade(s) - 72) * .012, .8, 1.3), strong = pro ? 7 : 5;
    l.goals = {key: key, from: num(l.tot.strong), list: D.GOALS[posOf(s)].map(function (g) { var n = (pro ? g[2] : g[1]) * (g[0] === 'games' ? 1 : hard); return {k: g[0], n: n >= 100 ? Math.round(n / 50) * 50 : Math.max(1, Math.round(n)), t: g[3]}; })
      .concat({k: 'strong', n: strong, t: 'GAMES RATED 8+'})};
    return true;
  }
  // Pay the goals this season's numbers have reached. Returns the new ones.
  function checkGoals(s, stats) {
    var l = mem(s), g = l.goals, paid = [], d;
    if (!g) return paid;
    g.list.forEach(function (o) {
      o.now = o.k === 'strong' ? num(l.tot.strong) - g.from : num(stats[o.k]);
      if (!o.done && o.now >= o.n) { o.done = 1; paid.push(o); }
    });
    if (!paid.length) return paid;
    d = Dev.progress(s);
    d.points += paid.length * D.GOAL_SP;
    if (!g.swept && g.list.every(function (o) { return o.done; })) { g.swept = 1; d.points += D.SWEEP_SP; l.bp += 2; paid.swept = true; }
    s.development = d;
    return paid;
  }
  function award(s, n) { var d = Dev.progress(s); d.points += n; s.development = d; }

  // Buy up to n points of a skill. While creating, the price is remembered so
  // the same points can be taken back.
  function raise(s, key, n, creating) {
    var l = mem(s), d = Dev.progress(s), cap = creating ? createCap(s) : ceiling(s, key), bought = 0;
    while (bought < n) {
      if (!creating && !grows(s, key)) break;
      var now = B.ratings(s)[key], cost = D.skillCost(now);
      if (!(now < cap) || d.points < cost || !B.train(s, key, 1)) break;
      d.points -= cost;
      if (!creating && !(root && root.LTB)) grew(s, key); // in the game, B.train counts it
      if (creating) { l.alloc = l.alloc || {}; (l.alloc[key] = l.alloc[key] || []).push(cost); }
      bought++;
    }
    s.development = d;
    return bought;
  }
  function lower(s, key, n) {
    var l = mem(s), paid = l.alloc && l.alloc[key], gains = B.build(s).gains, d = Dev.progress(s), back = 0;
    while (paid && paid.length && back < n) { d.points += paid.pop(); gains[key] = Math.max(0, num(gains[key]) - 1); back++; }
    s.development = d;
    return back;
  }
  function refund(s) { Object.keys(mem(s).alloc || {}).forEach(function (k) { lower(s, k, 999); }); }
  // Spend everything on a playstyle's skills, the first ones the most.
  function autoSpend(s, keys, creating) {
    var share = [4, 4, 3, 3, 2, 2, 1, 1], got = keys.map(function () { return 0; }), done = {};
    for (var guard = 0; guard < 600; guard++) {
      var best = -1, score = 0;
      keys.forEach(function (k, i) {
        var v = (share[i] || 1) / (got[i] + 1);
        if (!done[k] && v > score) { best = i; score = v; }
      });
      if (best < 0) return;
      if (raise(s, keys[best], 1, creating)) got[best]++;
      else done[keys[best]] = true;
    }
  }
  function styleOf(s) {
    var id = mem(s).style[posOf(s)];
    return D.PLAYSTYLES[posOf(s)].find(function (p) { return p.id === id; }) || null;
  }
  function setStyle(s, id, creating) {
    var pos = posOf(s), st = D.PLAYSTYLES[pos].find(function (p) { return p.id === id; }), l = mem(s), b = B.build(s), d;
    if (!st) return false;
    if (creating) {
      refund(s);
      b.height = st.height; b.weight = st.weight;
    } else if (l.style[pos]) {
      if (l.style[pos] === id) return false;
      d = Dev.progress(s);
      if (d.points < RULES.styleSwitchSP) return false;
      d.points -= RULES.styleSwitchSP;
      s.development = d;
    }
    b.roles[pos] = st.role;
    l.style[pos] = id;
    if (creating) {
      autoSpend(s, st.skills, true);
      autoSpend(s, B.skills(pos), true); // a five star can cap the style's own skills
      autoSpend(s, PHYSICAL.concat(MENTAL), true); // college and NFL starts have points left over
    }
    return true;
  }
  function customBuild(s) { refund(s); delete mem(s).style[posOf(s)]; }
  // A new position has different skills: give the points back.
  function settle(s) {
    var l = mem(s), pos = posOf(s);
    if (l.pos && l.pos !== pos) { refund(s); delete l.style[l.pos]; }
    l.pos = pos;
  }

  function signature(s) { var st = styleOf(s); return st ? st.badge : ''; }
  // XP earned per badge. A save from before badges were earned keeps what it
  // had: keep holds the tiers it already owned.
  function badgeXP(s) {
    var l = mem(s);
    if (!l.bx) {
      l.bx = {}; l.keep = {};
      Object.keys(l.badges || {}).forEach(function (id) { var t = clamp(num(l.badges[id]) + (signature(s) === id ? 1 : 0), 0, 4); if (t) { l.bx[id] = RULES.badgeXP[t - 1]; l.keep[id] = t; } });
    }
    return l.bx;
  }
  function gateOf(s, id) { var r = B.ratings(s); return {r: r, key: D.BADGES[id].gate.find(function (k) { return has(r, k); })}; }
  function xpOf(s, id) { return Math.max(num(badgeXP(s)[id]), signature(s) === id ? RULES.badgeXP[0] : 0); }
  function tier(s, id) {
    var xp = xpOf(s, id), g = gateOf(s, id), sure = Math.max(num((mem(s).keep || {})[id]), signature(s) === id ? 1 : 0), t = RULES.badgeXP.filter(function (v) { return xp >= v; }).length;
    while (t > sure && g.r[g.key] < RULES.badgeGate[t - 1]) t--;
    return Math.max(t, sure);
  }
  function tiers(s) {
    var out = {};
    D.POSITION_BADGES[posOf(s)].forEach(function (id) { var t = tier(s, id); if (t) out[id] = t; });
    return out;
  }
  function badgeCount(s, least) { var t = tiers(s); return Object.keys(t).filter(function (id) { return t[id] >= least; }).length; }
  function nextTier(s, id) {
    var t = tier(s, id), g = gateOf(s, id), xp = xpOf(s, id), out = {tier: t, key: g.key, now: g.r[g.key], xp: xp};
    if (t >= RULES.badgeXP.length) { out.max = true; return out; }
    out.need = RULES.badgeGate[t]; out.goal = RULES.badgeXP[t]; out.from = t ? RULES.badgeXP[t - 1] : 0;
    out.rated = out.now >= out.need;
    out.full = xp >= out.goal; // earned, waiting on the rating
    // A boost on a badge the rating is too low for would buy nothing.
    out.ok = !out.full && out.rated && mem(s).bp >= 1;
    return out;
  }
  // A boost: XP you did not have to earn on the field.
  function boostBadge(s, id) {
    if (D.POSITION_BADGES[posOf(s)].indexOf(id) < 0) return false;
    var n = nextTier(s, id), l = mem(s);
    if (!n.ok) return false;
    l.bp--;
    if (!num(l.tot.g)) { l.boosted = l.boosted || {}; l.boosted[id] = num(l.boosted[id]) + 1; }
    badgeXP(s)[id] = Math.min(n.goal, n.xp + RULES.boostXP);
    return true;
  }
  // Until the first game nothing is final: a boost sitting on a badge that stays
  // locked (bought before this rule, or the stat was lowered since) comes back.
  function returnBoosts(s) {
    var l = mem(s), back = 0;
    if (num(l.tot.g) || !l.bx) return 0;
    Object.keys(l.bx).forEach(function (id) {
      if (!num(l.bx[id]) || (l.keep || {})[id] || !D.BADGES[id]) return;
      var mine = D.POSITION_BADGES[posOf(s)].indexOf(id) >= 0, g = gateOf(s, id), at = Math.max(1, mine ? tier(s, id) : 0);
      // Needed for the tier those boosts were working on: the first, or the second for your playstyle's badge.
      var need = RULES.badgeGate[signature(s) === id ? 1 : 0];
      if (mine && g.r[g.key] >= need) return;
      var n = l.boosted && num(l.boosted[id]) || Math.max(1, Math.round((num(l.bx[id]) - (signature(s) === id ? RULES.badgeXP[0] : 0)) / RULES.boostXP));
      l.bp += n; back += n;
      delete l.bx[id]; if (l.boosted) delete l.boosted[id];
    });
    return back;
  }
  // After a game: XP for the plays you made, or for the rating if it was simmed.
  function earnBadges(s, rating, kind) {
    var made = LTB.play && LTB.play.take && LTB.play.take(), sim = LTB.play && LTB.play.simXP, xp = badgeXP(s), ups = [], sig = signature(s);
    D.POSITION_BADGES[posOf(s)].forEach(function (id) {
      var before = tier(s, id), got = made ? num(made[id]) : sim ? sim(rating, Math.random()) : 0;
      got = Math.min(RULES.badgeCap, got * (sig === id ? 1.4 : 1)) * (kind === 'hs' ? .6 : 1);
      xp[id] = Math.round((xpOf(s, id) + got) * 10) / 10;
      if (tier(s, id) > before) ups.push(D.TIERS[tier(s, id) - 1] + ' ' + D.BADGES[id].name);
    });
    return ups;
  }

  // Your player finished a game.
  function played(s, line, kind) {
    var l = mem(s), d = Dev.progress(s), rating = clamp(num(line.rating), 0, 18), before = D.levelAt(l.xp).level;
    var pay = D.gamePay(rating, line.win), sp = pay.play + pay.win, extra = 0;
    var bp = 0, ups = earnBadges(s, rating, kind);
    // Hard workers get a little extra out of every week.
    if (LTB.play && LTB.play.effect && Math.random() < LTB.play.effect('workEthic', B.ratings(s).workEthic)) { sp += 100; extra = 100; }
    d.points += sp;
    l.xp += Math.round(60 + rating * 9 + (line.win ? 25 : 0));
    var now = D.levelAt(l.xp).level;
    for (var i = before + 1; i <= now; i++) {
      d.points += RULES.levelSP; sp += RULES.levelSP;
      if (i % 5 === 0) bp += RULES.fiveLevelBP;
    }
    s.development = d;
    delete l.alloc; // creation is over, so are refunds
    l.bp += bp;
    l.tot.g++;
    if (line.win) l.tot.w++;
    if (rating >= RULES.greatRating) l.tot.strong = num(l.tot.strong) + 1;
    if (rating >= RULES.eliteRating) l.tot.elite++;
    l.last = {xp: sp, play: pay.play, win: pay.win, more: extra + (now - before) * RULES.levelSP, bp: bp, level: now, up: now - before, badges: ups};
    if (ups.length) l.ups = (l.ups || []).concat(ups).slice(-6);
    if (LTB.afterGame) LTB.afterGame(s, kind);
    return l.last;
  }

  // Special gear: a real award, a milestone or Legend badges.
  function won(s, ids) { return ((mem(s).aw || {}).list || []).some(function (e) { return e.r !== 'FINALIST' && ids.indexOf(e.a) >= 0; }); }
  function earned(s, need) {
    if (Array.isArray(need)) return won(s, need);
    if (/^legend/.test(need)) return badgeCount(s, D.TIERS.length) >= Number(need.slice(6));
    if (need === 'games100') return num(mem(s).tot.g) >= 100;
    if (need === 'big5') return honors(s).big >= 5;
    var list = Gear && Gear.NEEDS[need];
    return !!list && won(s, list);
  }
  function unlocked(s, item) {
    if (!item) return false;
    if (item.brand) return !!(mem(s).brands || {})[item.brand];
    if (item.need && !earned(s, item.need)) return false;
    return level(s).level >= (item.level || 1);
  }
  function brandOf(item) { return item.brand && root && root.LTBBrands && root.LTBBrands.get(item.brand); }
  function lockText(item) { return item.need ? item.needText : item.brand ? 'SIGN WITH ' + (brandOf(item) || {name: item.brand}).name : 'REACH LEVEL ' + item.level; }
  // Ratings your equipped gear adds on game day.
  function gearBoost(s) {
    var out = {}, worn = G ? G.wardrobe(s).equipped : {};
    Object.keys(worn).forEach(function (slot) {
      var boost = (G.items[worn[slot]] || {}).boost || {};
      Object.keys(boost).forEach(function (k) {
        (k === 'hands' ? B.skills(posOf(s)) : [k]).forEach(function (key) { out[key] = (out[key] || 0) + boost[k]; });
      });
    });
    return out;
  }

  // ---- Hair ---------------------------------------------------------------------
  var SKIN = [[93, 51, 36], [217, 160, 102], [238, 195, 154]];
  function hairOf(a) { return a && a.ltbHair && has(D.HAIR, a.ltbHair) ? D.HAIR[a.ltbHair] : null; }
  function dyeOf(a) { return (a && D.DYES[a.ltbDye] || D.DYES.black).rgb; }
  // A beard's own colour, or the hair's. Null: the colour the head was drawn with.
  function beardDye(a) { return a && D.DYES[a.ltbBeardDye] ? D.DYES[a.ltbBeardDye].rgb : hairOf(a) ? dyeOf(a) : null; }
  // Heads are not all the same. Measure one on the portrait: how wide the
  // forehead is (9 or 11 pixels), which rows the brows and eyes are on, and its
  // skin and edge colours. A hairstyle is then cut to fit.
  var STANDARD = {thin: 0, brow: 9, eye: 11, skin: null, edge: null};
  function headShape(px, w) {
    function at(x, y) { return (y * w + x) * 4; }
    var seen = {}, best = '', x, y, i;
    for (y = 9; y < 16; y++) for (x = 13; x < 20; x++) {
      i = at(x, y);
      if (!px[i + 3] || px[i] < 70 || px[i] < px[i + 2] + 15) continue;
      var k = px[i] + ',' + px[i + 1] + ',' + px[i + 2];
      seen[k] = (seen[k] || 0) + 1;
      if (!best || seen[k] > seen[best]) best = k;
    }
    if (!best) return STANDARD;
    var skin = best.split(',').map(Number), eye = 0, brow = 0;
    function bare(x, y) { var i = at(x, y); return px[i + 3] && far(px, i, skin) <= 95; }
    function count(test, x0, x1, y) { var n = 0; for (var x = x0; x <= x1; x++) if (test(at(x, y), x, y)) n++; return n; }
    function white(i) { return px[i + 3] && px[i] > 225 && px[i + 1] > 225 && px[i + 2] > 225; }
    function marked(i, x, y) { return !bare(x, y); }
    for (y = 8; y < 14 && !eye; y++) if (count(white, 12, 15, y) && count(white, 17, 20, y)) eye = y;
    for (y = 7; y < 13 && !brow; y++) if (bare(16, y) && count(marked, 12, 15, y) >= 2 && count(marked, 17, 20, y) >= 2) brow = y;
    if (!eye) eye = Math.min(12, (brow || 9) + 2);
    brow = clamp(brow || eye - 1, eye - 2, eye - 1);
    // Ears stick out next to the eyes, so read the forehead just above them.
    var l = 0, r = 31;
    for (y = brow - 1; y <= brow; y++) {
      for (x = 16; x > 0 && px[at(x - 1, y) + 3]; x--) {} l = Math.max(l, x);
      for (x = 16; x < w - 1 && px[at(x + 1, y) + 3]; x++) {} r = Math.min(r, x);
    }
    var edge = null;
    [12, 13, 14, 11, 10].forEach(function (y) { [11, 21].forEach(function (x) { var i = at(x, y), d = far(px, i, skin); if (!edge && px[i + 3] && d > 20 && d < 95) edge = [px[i], px[i + 1], px[i + 2]]; }); });
    return {thin: l === 12 && r === 20 ? 1 : 0, brow: clamp(brow, 8, 11), eye: eye, skin: skin, edge: edge || skin.map(function (v) { return Math.round(v * .82); })};
  }
  // [x, y, colour] for each pixel of a hairstyle on the 32 pixel portrait,
  // starting with the bare head under it.
  function hairPixels(a, skin, shape) {
    var st = hairOf(a), out = [], fit = shape || STANDARD, down = fit.brow - 9, thin = fit.thin;
    if (!st) return out;
    skin = skin || fit.skin || SKIN[a.skin] || SKIN[1];
    var edge = fit.edge || skin.map(function (v) { return Math.round(v * .82); });
    [[4, 13, 19], [5, 12, 20], [6, 11, 21], [7, 11, 21], [8, 11, 21]].forEach(function (row, i) {
      for (var x = row[1] + thin; x <= row[2] - thin; x++) out.push([x, row[0] + down, !i || x === row[1] + thin || x === row[2] - thin ? edge : skin]);
    });
    // A narrow head loses a column each side of the middle; the outline stays.
    function fitX(c) { return !thin || c === 9 ? c + 7 : c === 8 || c === 10 ? -1 : c + 7 + (c < 9 ? 1 : -1); }
    // Tall hair on a high forehead: take a row out of the middle, not the top.
    var top = st.top + down, squeeze = Math.max(0, -top);
    var dye = dyeOf(a), cloth = st.cloth || dye;
    var ink = {a: dye[0], b: dye[1], c: dye[2], s: skin, r: cloth[0], R: cloth[1],
      k: skin.map(function (v, i) { return Math.round(v * .5 + dye[0][i] * .5); })};
    st.rows.forEach(function (row, y) {
      if (y > 0 && y <= squeeze) return;
      for (var c = 0; c < row.length; c++) { var x = fitX(c); if (ink[row[c]] && x >= 0) out.push([x, y + top + (y ? 0 : squeeze), ink[row[c]]]); }
    });
    return out;
  }
  // The same picture as strips of one colour, [x, y, width, colour], for the
  // game's own drawing. Kept until the look changes: it is drawn every frame.
  var runs = {key: '', list: []};
  function hairRuns(a) {
    var key = [a.ltbHair, a.ltbDye, a.skin, a.face, a.row, a.set, a.eyes, a.beard].join();
    if (runs.key === key) return runs.list;
    var grid = {}, list = [], head = LTB.headOf && LTB.headOf(a);
    hairPixels(a, null, head && headShape(head.data, head.w)).forEach(function (p) { (grid[p[1]] = grid[p[1]] || [])[p[0]] = p[2]; });
    Object.keys(grid).forEach(function (y) {
      grid[y].forEach(function (c, x) {
        var last = list[list.length - 1];
        if (last && last[1] === Number(y) && last[0] + last[2] === x && last[3].join() === c.join()) last[2]++;
        else list.push([x, Number(y), 1, c]);
      });
    });
    if (!LTB.headOf || head) runs = {key: key, list: list};
    return list;
  }
  function far(px, i, c) { return Math.abs(px[i] - c[0]) + Math.abs(px[i + 1] - c[1]) + Math.abs(px[i + 2] - c[2]); }
  // Shave the portrait's own hair, then draw the chosen style.
  function paintHair(px, w, a, shape) {
    if (!hairOf(a) || w !== 32) return;
    var x, y, i, fit = shape || headShape(px, w), skin = fit.skin || SKIN[a.skin] || SKIN[1], edge = fit.edge || skin, lo = 11 + fit.thin, hi = 21 - fit.thin;
    // Hair beside the jaw means this head came with long hair.
    i = (14 * w + 10) * 4;
    // (A full beard is dark there too, but it stops at the ears.)
    var ear = (fit.brow * w + 10) * 4, long = px[i + 3] && far(px, i, skin) > 75 && px[ear + 3] && far(px, ear, skin) > 95;
    if (long) {
      [11, 12, 13, 19, 20, 21].forEach(function (x) {
        for (var y = 13; y < 19; y++) {
          var at = (y * w + x) * 4, edge = x === 11 || x === 21;
          if (!px[at + 3] || far(px, at, skin) <= 75) continue;
          if (edge && y > 14) px[at + 3] = 0;
          else for (var n = 0; n < 3; n++) px[at + n] = skin[n];
        }
      });
      px[(18 * w + 10) * 4 + 3] = px[(18 * w + 22) * 4 + 3] = 0;
      // It also lies on the shoulders: use the shirt just below.
      [7, 8, 9, 23, 24, 25].forEach(function (x) {
        for (var n = 0; n < 4; n++) px[(18 * w + x) * 4 + n] = px[(19 * w + x) * 4 + n];
      });
    }
    for (y = 0; y < 18; y++) for (x = 4; x < 28; x++) {
      i = (y * w + x) * 4;
      if (y < fit.brow || x < lo - 1 || x > hi + 1) { px[i + 3] = 0; continue; }
      if (!px[i + 3]) continue;
      var hairy = far(px, i, skin) > 95;
      if (x === lo - 1 || x === hi + 1) { if (hairy || y > 13) px[i + 3] = 0; }
      else if ((x === lo || x === hi) && hairy && y < 13) { px[i] = edge[0]; px[i + 1] = edge[1]; px[i + 2] = edge[2]; }
    }
    hairPixels(a, skin, fit).forEach(function (p) {
      if (p[1] < 0) return;
      i = (p[1] * w + p[0]) * 4;
      px[i] = p[2][0]; px[i + 1] = p[2][1]; px[i + 2] = p[2][2]; px[i + 3] = 255;
    });
  }
  // Long hair shows below the back of the team helmet: {part, rgb 0-255}.
  function fieldHair(s) {
    var a = s && s.journey && s.journey.build && s.journey.build.look, st = hairOf(a);
    return st && st.field ? {part: 'hair' + st.field, rgb: dyeOf(a)[0]} : null;
  }

  var LTB = {moveUp: moveUp, mature: mature, SCALE: SCALE, TALENT: TALENT, record: record, stage: stage, ceiling: ceiling, createCap: createCap, spare: spare, grows: grows, grew: grew, season: season, checkGoals: checkGoals, award: award, mem: mem, points: points, level: level, raise: raise, lower: lower, refund: refund, setStyle: setStyle,
    styleOf: styleOf, customBuild: customBuild, settle: settle, tier: tier, tiers: tiers, nextTier: nextTier,
    boostBadge: boostBadge, returnBoosts: returnBoosts, xp: xpText, boosts: boosts, badgeXP: badgeXP, played: played, unlocked: unlocked, gearBoost: gearBoost, badgeCount: badgeCount,
    hairOf: hairOf, beardDye: beardDye, hairPixels: hairPixels, hairRuns: hairRuns, paintHair: paintHair, headShape: headShape, fieldHair: fieldHair,
    use: function (builder, development, gear) { B = builder; Dev = development; G = gear; }};
  if (node) { module.exports = LTB; return; }

  // ---- Game ------------------------------------------------------------------------
  var R = root.RBC27, C = root.RBC27Career, H = root.RBC27Journey, UI = root.RBC27UI, L = root.RBC27CareerLook;
  B = root.RBC27CareerBuilder; Dev = root.RBC27CareerDevelopment; G = root.RBC27CareerGear;
  if (!R || !C || !H || !UI || !L || !B || !Dev || !G) { console.error('[LTB] career files missing'); return; }
  Object.keys(G.items).forEach(function (id) { delete G.items[id]; });
  Object.assign(G.items, Gear.ITEMS);
  root.LTB = LTB;

  // High school games, played or simmed.
  var S = root.RBC27CareerSenior, seniorWeek = S.week;
  S.week = function () {
    var report = seniorWeek.apply(this, arguments);
    try {
      var h = root.global && root.global.rbCareerHS;
      if (h && report && report.game && C.fullAllowed()) {
        var hy = High.of(h);
        if (!B.build(h).level) B.build(h).level = 'hs';
        season(h, 'hs' + hy.year, 14 + hy.year, false);
        delete mem(h).goals;
        played(h, {rating: report.game.g, win: report.game.win}, 'hs');
        var up = h.hs ? High.game(h.hs, report.game.g, report.game.win, B.grade(h)) : -1;
        if (up >= 0) report.up = High.SQUAD[up];
      }
    } catch (e) { C.warn('LTB high school game', e); }
    return report;
  };
  // The first high school season, in the class year picked while creating.
  LTB.highBegin = function (h, st, k) {
    High.begin(h, st, k, B.grade(h));
    h.ability = st.ability;
    B.build(h).level = 'hs';
  };
  // The season is over: a summer of growing, then the next one. Returns what to say.
  LTB.highYear = function (h, st, k) {
    var before = B.grade(h);
    if (LTB.life && LTB.life.highSeason) LTB.life.highSeason(h, st);
    var r = High.nextYear(h.hs, st, k, before);
    h.ability = st.ability; h.stars = st.stars;
    if (Array.isArray(h.schedule)) h.schedule = h.schedule.map(function (t) { return Object.assign({}, t, {homeGame: !t.homeGame}); });
    award(h, 1200);
    season(h, 'hs' + h.hs.year, 14 + h.hs.year, false);
    var after = B.grade(h);
    return High.CLASS[h.hs.year] + ' YEAR. ' + (after > before ? 'YOU GREW FROM ' + before + ' TO ' + after + ' OVR. ' : 'YOU ARE A ' + after + ' OVR. ') + (r.up ? 'YOU MADE ' : 'YOU ARE ON ') + (h.hs.squad ? High.SQUAD[h.hs.squad] : 'THE FRESHMAN TEAM') + '. +1,200 XP.';
  };
  // This season's numbers so far, in the game's own stat names.
  function seasonStats(x) {
    if (x.pro) return x.pro.player && x.pro.player.stats || {};
    var out = {games: num((x.s.season || {}).g)};
    if (x.p != null) ['yards', 'touchdowns', 'int', 'sacks', 'tackles', 'rush_yards', 'rush_touchdowns'].forEach(function (k) { out[k] = num(C.get(x.p, 'season_' + k)); });
    return out;
  }
  function payGoals(x) {
    if (x.setup || x.preview) return;
    var paid = checkGoals(x.s, seasonStats(x));
    paid.forEach(function (g) { if (H.news) H.news(x, 'SEASON GOAL', g.n.toLocaleString('en-US') + ' ' + g.t.toLowerCase() + '. +' + xpText(D.GOAL_SP) + '.'); });
    if (paid.length) H.toast(paid.swept ? 'ALL SEASON GOALS HIT!   +' + xpText(paid.length * D.GOAL_SP + D.SWEEP_SP) + '   +2 BOOSTS' : 'GOAL: ' + paid[0].n.toLocaleString('en-US') + ' ' + paid[0].t + '   +' + xpText(paid.length * D.GOAL_SP));
  }
  // Keep the season, the stage and the NFL rating up to date.
  LTB.sync = function (x) {
    if (!x || x.setup || x.preview) return;
    var s = x.s, before = mem(s).seen, now, st = x.j.start;
    // A career begun before stages existed: older starts skip the first rung.
    if (mem(s).floor == null) mem(s).floor = st && (st.mode === 'nfl' || st.year >= 2) ? 1 : 0;
    // Careers from before levels had scales keep their rating where they are.
    var b = B.build(s), jump = null;
    if (!b.level) b.level = x.pro ? 'nfl' : 'college';
    if (x.pro && x.pro.player && b.level === 'college') jump = moveUp(s, 'nfl');
    if (jump) {
      if (H.news) H.news(x, 'WELCOME TO THE NFL', 'A ' + jump.from + ' in college is a ' + jump.to + ' against NFL players. Most rookies start in the 70s. Earn it back.');
      H.toast('NFL RATING: ' + jump.to + '   (' + jump.from + ' IN COLLEGE)');
    }
    var fresh = season(s, x.pro ? 'n' + x.pro.year : 'c' + num(x.m.gmlyear), x.pro ? num(x.pro.age) || 22 : 18 + clamp(num(x.m.gmlyear) - num(s.enrollmentYear), 0, 5), !!x.pro);
    if (fresh && mem(s).grown) { if (H.news) H.news(x, 'OFFSEASON GROWTH', 'You came back ' + mem(s).grown + ' points better. You are a ' + B.grade(s) + ' now.'); mem(s).grown = 0; }
    payGoals(x);
    if (LTB.deals) LTB.deals.payYear(x);
    now = stage(s);
    if (before != null && now > before) { if (H.news) H.news(x, D.STAGES[now].name, 'A new career stage. Your skills can now reach ' + D.STAGES[now].cap + '.'); H.toast('YOU ARE NOW A ' + D.STAGES[now].name + '   CEILING ' + D.STAGES[now].cap); }
    mem(s).seen = now;
    if (x.pro && x.pro.player && !x.pro.retired) root.RBC27ProLeague.careerRate(x.m, B.grade(s));
  };
  // College results are in and the week has not moved yet.
  R.week.listen('ltb.goals', {before: function () { try { var x = H.context(); if (x && !x.pro) payGoals(x); } catch (e) { C.warn('LTB goals', e); } }});
  // Pro games: the league counts them, so credit any that are new.
  H.week('ltb', function (x) {
    var q = x.pro && x.pro.player;
    if (!q) return;
    root.setTimeout(function () { try { LTB.sync(H.context()); } catch (e) { C.warn('LTB progress', e); } }, 0);
    var l = mem(x.s), g = num((q.stats || {}).games), year = x.pro.year, last = l.pro;
    l.pro = {year: year, g: g};
    if (!last) return;
    var fresh = clamp(g - (last.year === year ? last.g : 0), 0, 4);
    for (var i = 0; i < fresh; i++) played(x.s, {rating: LTB.life && LTB.life.proRating(x) || (q.start ? 9 : 5), win: false}, 'pro');
  });

  // ---- Screens ----------------------------------------------------------------------
  var ui = H.ui, text = ui.text, box = ui.box, bar = ui.bar, gold = ui.gold, green = ui.green, muted = ui.muted;
  var LOCK = '#ff9a93', INK = 'var(--j-ink,#211930)', STRIP = 'var(--j-strip,#372a50)';
  function label(k) { return k.replace(/([a-z])([A-Z])/g, '$1 $2').toUpperCase(); }
  function open(id) { return function () { H.open(id); }; }
  function pct(b, t) { var v = b.v[t - 1], sign = /^(fewer|chance|slower)/.test(b.unit) ? '' : '+'; return sign + (b.plain ? v : Math.round(v * 1000) / 10 + '%'); }
  function commit(x) { if (x.p != null) B.sync(x.s, x.m, x.p); if (x.pro && !x.preview) root.RBC27ProLeague.careerRate(x.m, B.grade(x.s)); }
  function copy(x) {
    var b = B.build(x.s);
    return {...x.s, gear: x.s.gear, journey: {...x.s.journey, build: {...b, look: {...L.defaults(x.s, x.p)}}}};
  }
  // A badge: tier-coloured shield with its icon.
  function shield(id, t, x, y, size) {
    var c = t ? D.TIER_COLOR[t - 1] : '#5d4b75', dots = '';
    D.ICONS[id].split('/').forEach(function (row, j) {
      row.split('').forEach(function (p, i) { if (p === '#') dots += '<rect x="' + (i + 3) + '" y="' + (j + 2) + '" width="1.02" height="1.02"/>'; });
    });
    return '<svg aria-hidden="true" viewBox="0 0 13 13" shape-rendering="crispEdges" style="position:absolute;pointer-events:none;' + UI.at(x, y, size, size) + '">' +
      '<path fill="' + c + '" d="M1 0H12V1H13V9H12V10H11V11H9V12H8V13H5V12H4V11H2V10H1V9H0V1H1Z"/>' +
      '<path fill="' + (t ? '#241934' : '#30253f') + '" d="M2 1H11V2H12V8H11V9H10V10H8V11H5V10H3V9H2V8H1V2H2Z"/>' +
      '<g fill="' + (t ? c : '#8a78a3') + '">' + dots + '</g></svg>';
  }
  function pipRow(t, x, y, w) {
    var out = '';
    for (var i = 0; i < 5; i++) out += box(x + i * (w + 2), y, w, 5, i < t ? D.TIER_COLOR[i] : 'var(--j-well,#160e28)');
    return out;
  }
  function tileButton(title, detail, x, y, w, h, go, hot) {
    return box(x, y, w, h, INK) + H.button(ui.cell(text(title, 8, 4, w - 14, 14, 9, hot ? gold : '#fff') +
      text(detail, 8, 19, w - 14, 11, 7, hot ? green : muted)), x, y, w, h, go, 'j-quiet', true, {'aria-label': title});
  }

  // What the last game paid, once, on the first page you open after it.
  LTB.gameToast = function (x) {
    var g = x && x.s && mem(x.s).last;
    if (!g || g.seen || g.xp == null) return;
    g.seen = true;
    // After the page is up: the first one can be the page this is said on.
    root.setTimeout(function () { H.toast((g.up ? 'LEVEL ' + g.level + '!   ' : 'LAST GAME   ') + '+' + xpText(g.xp) + (g.win ? '   (' + g.play + ' PLAY, ' + g.win + ' WIN' + (g.more ? ', ' + g.more + ' BONUS' : '') + ')' : '') + (g.bp ? '   +' + g.bp + (g.bp === 1 ? ' BADGE BOOST' : ' BADGE BOOSTS') : '')); }, 0);
  };
  H.page('player', function (x) {
    LTB.sync(x);
    var s = x.s, l = mem(s), b = B.build(s), r = B.ratings(s), lv = level(s), st = styleOf(s), club = ui.team(x), sp = points(s);
    var color = !x.pro && root.RBC27TeamMenus && root.RBC27TeamMenus.colorFor && club.uid != null && root.RBC27TeamMenus.colorFor(club.uid);
    var tint = color ? 'rgb(' + color.join(',') + ')' : 'var(--j-lift,#49345f)';
    var name = B.nameOf(x, 'fname') + ' ' + B.nameOf(x, 'lname');
    LTB.gameToast(x);
    var out = box(10, 35, 164, 196, INK) + box(10, 35, 164, 111, tint) + ui.logo(club.uid, 17, 45, 25, !!x.pro) +
      ui.portrait(x, 24, 47, 99) + L.portrait(x, 115, 89, 46, 'spr_player_edit_co') +
      text(name, 16, 149, 152, 18, 11, '#fff', 'center') + text('#' + b.number + '  ' + x.pos + '   ' + B.sizeText(b), 16, 167, 152, 12, 8, muted, 'center') +
      text(st ? st.name : B.role(s)[0], 16, 180, 152, 12, 8, gold, 'center') +
      text(st ? 'PLAYS LIKE ' + st.like : 'CUSTOM BUILD', 16, 192, 152, 10, 7, muted, 'center') +
      H.button('EDIT', 14, 204, 76, 26, open('builder'), 'j-quiet') + H.button('STATS', 94, 204, 76, 26, x.setup || x.preview ? open('stats') : function () { LTB.stats.openMine(); }, 'j-quiet');
    out += box(184, 35, 286, 40, INK);
    [['OVERALL', B.grade(s), '#fff'], ['LEVEL', lv.level, '#fff'], ['XP TO SPEND', sp.toLocaleString('en-US'), gold], ['BOOSTS', l.bp, gold]].forEach(function (c, i) {
      out += text(c[0], 186 + 71 * i, 37, 68, 14, 7, muted, 'center') + text(c[1], 186 + 71 * i, 50, 68, 21, 12, c[2], 'center');
    });
    out += bar(184, 76, 286, 5, lv.into, lv.need, gold) + (x.setup ? '' : H.button(ui.cell(''), 184, 35, 286, 47, open('progress'), 'j-quiet', true, {'aria-label': 'Progress'}));
    [[PHYSICAL, 'ATHLETIC', 'attributes'], [MENTAL, 'MENTAL', 'mental'], [B.skills(x.pos), x.pos + ' SKILLS', 'specialties']].forEach(function (g, i) {
      var v = Math.round(g[0].reduce(function (n, k) { return n + r[k]; }, 0) / g[0].length);
      out += H.button(ui.cell(text(g[1], 4, 3, 80, 13, 8, '#fff', 'center') + bar(11, 22, 45, 4, v, 99) + text(v, 58, 16, 24, 16, 8, gold, 'center')),
        184 + 96 * i, 84, 92, 34, open(g[2]), 'j-quiet', true, {'aria-label': g[1]});
    });
    var owned = badgeCount(s, 1), worn = Object.keys(G.wardrobe(s).equipped).length;
    var life = LTB.life, homes = life ? life.estate(s).homes : [], hurt = l.injury, wins = life ? life.awardBook(s).list.filter(function (e) { return e.r !== 'FINALIST'; }).length : 0;
    if (life) life.freshToast(x);
    var rows = [['UPGRADE STATS', sp ? xpText(sp) : 'Play to earn XP', 'attributes', sp >= D.skillCost(60)],
      ['BADGES', owned + ' owned' + (l.bp ? ', +' + l.bp : ''), 'badges', D.POSITION_BADGES[x.pos].some(function (id) { return nextTier(s, id).ok; })],
      st && !x.setup ? ['PROGRESS', D.STAGES[stage(s)].name, 'progress'] : ['PLAYSTYLE', st ? st.name : 'Pick a style', 'playstyles', !st],
      ['LOCKER', worn + ' of ' + Gear.SLOTS.length + ' slots', 'equipment'],
      ['REAL ESTATE', x.setup ? 'At home' : homes.length ? homes.length + (homes.length === 1 ? ' home' : ' homes') : 'Buy a home', 'homes'],
      ['AWARDS', wins ? wins + ' won' : 'Trophy case', 'trophies', wins > 0],
      ['RANKINGS', x.setup ? 'National recruit' : x.pro ? 'NFL Top 100' : 'NFL draft board', 'rankings'],
      ['HEALTH', hurt ? hurt.name : 'Healthy', 'health', !!hurt],
      x.setup ? ['SIGNATURES', 'Traits', 'traits'] : ['MORE', 'Talents, record', 'playerMore']];
    rows.forEach(function (row, i) {
      out += tileButton(row[0], row[1], 184 + 97 * (i % 3), 122 + 37 * Math.floor(i / 3), 93, 34, open(row[2]), row[3]);
    });
    return {title: 'MY PLAYER', extra: out, destinations: !x.setup};
  });

  H.page('playerMore', function (x) {
    var gem = root.RBC27RecruitGems && root.RBC27RecruitGems.info(Dev.role(x.s, x.p), Dev.gemId(x.s, x.p)), out = '';
    [['TALENTS', gem ? gem.trait.label : 'Position gem path for college players', 'talents'], ['SIGNATURE TRAITS', 'Traits you earn by playing', 'traits'],
      ['CAREER RECORD', 'Legacy score, stats, headlines and photos', 'legacy'], ['BARBER SHOP', 'Hairstyles, facial hair and colors', 'barber'], ['MONEY', 'Bank, bills and marketplace', 'lifestyle']].forEach(function (r, i) {
      out += H.rowLink(r[0], r[1], open(r[2]), 10, 36 + i * 38, 460, 37);
    });
    return {title: 'MORE', extra: out};
  });

  // PROGRESS: the career ladder, this season's goals and how much growth is left.
  H.page('progress', function (x) {
    LTB.sync(x);
    var s = x.s, l = mem(s), at = stage(s), r = record(s), out = box(10, 34, 214, 197, INK) + text('CAREER LADDER', 18, 37, 120, 13, 8, gold) + text('CEILING', 150, 37, 66, 13, 7, muted, 'right');
    var WORD = {g: 'GAMES', strong: 'RATED 8+', elite: 'RATED 12+', honors: 'HONORS', big: 'MAJORS'};
    D.STAGES.forEach(function (st, i) {
      var y = 204 - 30 * i, on = i === at, done = i < at;
      out += box(14, y, 206, 27, on ? 'var(--j-sel,#76557c)' : 'var(--j-strip,#372a50)') + box(14, y, 4, 27, on ? gold : done ? green : 'var(--j-off,#59486b)') + text(st.name, 24, y + 2, 140, 13, 9, on ? gold : done ? green : '#fff') + text(Math.min(99, st.cap + gifted(s)), 170, y, 44, 27, 12, on ? gold : done ? green : muted, 'right') +
        text(on ? 'YOU ARE HERE' : done ? 'DONE' : st.text, 24, y + 14, 150, 12, 7, on ? '#fff' : muted);
    });
    var next = D.STAGES[at + 1];
    out += box(232, 34, 238, 58, INK) + text(next ? 'NEXT: ' + next.name : 'TOP OF THE LADDER', 240, 37, 222, 13, 8, gold);
    if (next) Object.keys(next.need).forEach(function (k, i) { var y = 51 + i * 14; out += text(WORD[k], 240, y, 60, 14, 7, muted) + bar(304, y + 5, 106, 5, r[k], next.need[k], r[k] >= next.need[k] ? green : gold) + text(Math.min(r[k], next.need[k]) + ' / ' + next.need[k], 414, y, 48, 14, 8, '#fff', 'right'); });
    if (next && next.or) Object.keys(next.or).forEach(function (k) { out += text('OR ' + next.or[k] + ' GAMES ' + WORD[k] + ' (' + Math.min(r[k], next.or[k]) + ')', 240, 78, 222, 12, 7, muted); });
    var g = l.goals, stats = x.preview ? {} : seasonStats(x);
    out += box(232, 97, 238, 77, INK) + text('SEASON GOALS', 240, 100, 120, 13, 8, gold) + text('+' + xpText(D.GOAL_SP) + ' EACH', 372, 100, 90, 13, 7, green, 'right');
    if (!g) out += text('Goals are set when the season starts.', 240, 130, 222, 14, 8, muted, 'center');
    else g.list.forEach(function (o, i) {
      var y = 115 + i * 19, now = o.k === 'strong' ? num(l.tot.strong) - g.from : num(stats[o.k]);
      out += text(o.t, 240, y, 134, 11, 7, o.done ? green : '#fff') + text(o.done ? 'DONE' : Math.max(0, Math.round(now)).toLocaleString('en-US') + ' / ' + o.n.toLocaleString('en-US'), 376, y, 86, 11, 8, o.done ? green : '#fff', 'right') + bar(240, y + 12, 222, 4, now, o.n, o.done ? green : gold);
    });
    var gr = l.grow, used = gr ? Object.keys(gr.k).filter(function (k) { return gr.k[k]; }).sort(function (a, b) { return gr.k[b] - gr.k[a]; }) : [], lim = gr ? D.growLimit(gr.age) : D.growLimit(18);
    out += box(232, 179, 238, 52, INK) + text('GROWTH THIS SEASON', 240, 182, 140, 13, 8, gold) + text('MAX +' + lim + ' A SKILL', 372, 182, 90, 13, 7, muted, 'right') +
      (used.length ? used.slice(0, 4).map(function (k, i) { return text(label(k) + ' +' + gr.k[k], 240 + 113 * (i % 2), 198 + 15 * Math.floor(i / 2), 109, 14, 8, gr.k[k] >= lim ? gold : '#fff'); }).join('') : ui.para('XP, the weight room and practice all count.', 240, 197, 222, 2, 7.5, muted, 13));
    return {title: 'PROGRESS', extra: out, footer: text(xpText(points(s)), 152, 237, 90, 29, 9, gold) + H.button('SPEND XP', 290, 237, 180, 29, open('attributes'), 'j-primary')};
  });

  function skillPage(x, start) {
    LTB.sync(x);
    var f = H.frame(), s = x.s, creating = H.creating(), pos = posOf(s), sets = [PHYSICAL, MENTAL, B.skills(pos)];
    if (creating) settle(s);
    var tab = f.tab == null ? start : f.tab, keys = sets[tab], r = B.ratings(s), sp = points(s), alloc = mem(s).alloc || {};
    var step = f.step || 1, k = keys.indexOf(f.key) >= 0 ? f.key : keys[0], cap = creating ? createCap(s) : ceiling(s, k), worn = gearBoost(s), left = creating ? 99 : spare(s, k);
    var names = ['ATHLETIC', 'MENTAL', pos + ' SKILLS'], roster = x.p != null && !x.pro, w = roster ? 90 : 120, out = '';
    names.forEach(function (n, i) {
      out += H.button(n, 10 + i * w, 33, w - 3, 27, function () { f.tab = i; f.key = null; }, tab === i ? 'j-selected' : 'j-tab');
    });
    if (roster) out += H.button('ROSTER', 10 + 3 * w, 33, w - 3, 27, open('roster'), 'j-tab');
    out += box(375, 33, 95, 27) + text(xpText(sp), 378, 34, 89, 25, sp > 99999 ? 9 : 11, sp ? gold : muted, 'center');
    keys.forEach(function (key, i) {
      var left = 10 + 232 * (i % 2), y = 64 + 28 * Math.floor(i / 2), v = r[key], paid = alloc[key] && alloc[key].length;
      var top = creating ? cap : ceiling(s, key), room = creating || spare(s, key) > 0, plus = v < top && room && sp >= D.skillCost(v);
      // The price is on the button: the next point, or the next five.
      for (var price = 0, n = 0; n < step && v + n < top; n++) price += D.skillCost(v + n);
      out += box(left, y, 228, 26) + H.button(label(key), left, y, 112, 26, function () { f.key = key; }, key === k ? 'j-selected' : 'j-flat') +
        text(v, left + 113, y, 25, 26, 9, paid ? gold : '#fff', 'center') +
        (creating ? H.button('-', left + 139, y, 24, 26, paid ? function () { f.key = key; lower(s, key, step); commit(x); } : null, 'j-tab') : bar(left + 140, y + 10, 21, 6, v, 99, key === k ? gold : green)) +
        H.button(v >= top ? 'MAX' : !room ? 'FULL' : '+  ' + price.toLocaleString('en-US'), left + 165, y, 63, 26, plus ? function () { f.key = key; raise(s, key, step, creating); commit(x); } : null, 'j-primary', false, {'aria-label': '+ ' + label(key)});
    });
    var gates = D.POSITION_BADGES[pos].filter(function (id) { return D.BADGES[id].gate.find(function (g) { return has(r, g); }) === k; })
      .map(function (id) { return D.BADGES[id].name; }).join(', ');
    var help = r[k] >= cap ? (creating ? 'MAX WHILE CREATING' : cap >= 99 ? 'MAXED OUT' : 'AT YOUR ' + D.STAGES[stage(s)].name + ' CEILING') : !left ? 'NO MORE GROWTH THIS SEASON' : '+1 COSTS ' + xpText(D.skillCost(r[k])) + (creating ? '' : ', ' + left + ' LEFT THIS SEASON');
    out += box(10, 206, 460, 25, '#413059') + text(label(k) + ' ' + r[k] + (creating ? '' : ' OF ' + cap) + (worn[k] ? ' (+' + worn[k] + ' GEAR)' : '') + '   ' + help, 17, 206, 274, 25, 8, gold) +
      text(LTB.play.says(k, r[k]) + (gates ? '   BADGE: ' + gates : ''), 296, 206, 167, 25, 7, green, 'right');
    var foot = H.button('x' + step, 152, 237, 44, 29, function () { f.step = step === 1 ? 5 : 1; }, 'j-tab') +
      H.button('PLAYSTYLE', 200, 237, 112, 29, open('playstyles'), 'j-tab') +
      (creating ? H.button('RESET', 51, 237, 97, 29, function () { customBuild(s); commit(x); }, 'j-flat') : '') +
      H.button(creating ? 'DONE' : 'BADGES', 316, 237, 154, 29, open(creating ? 'builder' : 'badges'), 'j-primary');
    return {title: 'UPGRADE STATS', extra: out, footer: foot};
  }
  ['attributes', 'mental', 'specialties'].forEach(function (id, i) { H.page(id, function (x) { return skillPage(x, i); }); });

  H.page('playstyles', function (x) {
    var s = x.s, f = H.frame(), creating = H.creating(), pos = posOf(s), now = styleOf(s), out = '';
    if (creating) settle(s);
    var pick = creating ? now && now.id : f.pick || now && now.id, sp = points(s);
    D.PLAYSTYLES[pos].forEach(function (st, i) {
      var left = 10 + 232 * (i % 2), y = 34 + 66 * Math.floor(i / 2), badge = D.BADGES[st.badge];
      out += H.button(ui.cell(text(st.name, 8, 4, 172, 15, 10, gold) + text('PLAYS LIKE ' + st.like, 8, 20, 172, 11, 7, '#fff') +
        text(st.skills.slice(0, 2).map(label).join(', '), 8, 33, 172, 10, 7, green) + text('SIGNATURE BADGE: ' + badge.name, 8, 45, 172, 10, 7, muted) +
        shield(st.badge, st.id === (now && now.id) ? Math.max(1, tier(s, st.badge)) : 1, 184, 12, 36)), left, y, 228, 62, function () {
        if (!creating) { f.pick = st.id; return; }
        setStyle(s, st.id, true); commit(x);
        H.toast(st.name + '   POINTS SPENT FOR YOU');
      }, pick === st.id ? 'j-selected' : 'j-tab', true, {'aria-label': st.name + ', plays like ' + st.like});
    });
    var foot;
    if (creating) foot = H.button('CUSTOM BUILD', 152, 237, 150, 29, function () { customBuild(s); commit(x); H.open('attributes'); }, now ? 'j-flat' : 'j-selected') +
      H.button('SPEND XP', 306, 237, 164, 29, open('attributes'), 'j-primary');
    else {
      var change = pick && pick !== (now && now.id), cost = now ? RULES.styleSwitchSP : 0;
      foot = text(xpText(sp), 152, 237, 100, 29, 9, gold) + H.button(!change ? 'CURRENT STYLE' : sp < cost ? 'NEED ' + xpText(cost) : cost ? 'SWITCH FOR ' + xpText(cost) : 'CHOOSE STYLE',
        290, 237, 180, 29, change && sp >= cost ? function () { if (setStyle(s, pick, false)) { commit(x); f.pick = null; H.toast('PLAYSTYLE SET'); } } : null, 'j-primary');
    }
    return {title: pos + ' PLAYSTYLES', extra: out, footer: foot};
  });

  H.page('badges', function (x) {
    if (x.setup || !num(mem(x.s).tot.g)) { var again = returnBoosts(x.s); if (again) H.toast(again === 1 ? 'YOUR BOOST IS BACK: THAT BADGE NEEDS A HIGHER STAT' : again + ' BOOSTS ARE BACK: THOSE BADGES NEED HIGHER STATS'); }
    var s = x.s, f = H.frame(), pos = posOf(s), ids = D.POSITION_BADGES[pos], id = ids.indexOf(f.badge) >= 0 ? f.badge : ids[0], out = '', sig = signature(s);
    ids.forEach(function (key, i) {
      var left = 10 + 232 * (i % 2), y = 33 + 41 * Math.floor(i / 2), n = nextTier(s, key), t = n.tier, part = n.max ? 1 : clamp((n.xp - n.from) / (n.goal - n.from), 0, 1);
      out += H.button(ui.cell(shield(key, t, 5, 3, 32) + text(D.BADGES[key].name + (sig === key ? ' *' : ''), 43, 3, 112, 14, 9, '#fff') +
        text(t ? D.TIERS[t - 1] : 'LOCKED', 156, 3, 66, 14, 7, t ? D.TIER_COLOR[t - 1] : muted, 'right') + pipRow(t, 43, 25, 11) +
        (n.max ? text('LEGEND', 112, 20, 110, 13, 7, D.TIER_COLOR[4], 'right') : !n.rated ? text('NEEDS ' + label(n.key) + ' ' + n.need, 112, 20, 110, 13, 7, LOCK, 'right') :
          bar(112, 25, 58, 5, Math.round(part * 100), 100, D.TIER_COLOR[t]) + text(Math.floor(n.xp) + '/' + n.goal, 172, 20, 50, 13, 7, muted, 'right'))),
      left, y, 228, 38, function () { f.badge = key; }, key === id ? 'j-selected' : 'j-tab', true, {'aria-label': D.BADGES[key].name});
    });
    var b = D.BADGES[id], n = nextTier(s, id), bp = mem(s).bp;
    out += box(10, 199, 460, 32, '#413059') + text(b.text + (sig === id ? '   (* your playstyle\'s badge: 40% more XP)' : ''), 17, 200, 446, 15, 8) +
      text((n.tier ? D.TIERS[n.tier - 1] + ' ' + pct(b, n.tier) : 'LOCKED') + (n.max ? '' : '  >  ' + D.TIERS[n.tier] + ' ' + pct(b, n.tier + 1) + ' at ' + n.need + ' ' + label(n.key)) + '  ' + b.unit + (n.max || n.rated ? '' : '   XP ' + Math.floor(n.xp) + '/' + n.goal), 17, 215, 446, 14, 8, gold);
    var action = n.max ? 'LEGEND' : !n.rated ? 'NEEDS ' + label(n.key) + ' ' + n.need : bp ? 'BOOST  +' + RULES.boostXP + ' BADGE XP' : 'EARN IT ON THE FIELD';
    return {title: pos + ' BADGES', extra: out, footer: text(bp + (bp === 1 ? ' BOOST' : ' BOOSTS'), 152, 237, 100, 29, 8, bp ? gold : muted) +
      H.button(action, 256, 237, 214, 29, n.ok ? function () {
        var was = tier(s, id);
        if (boostBadge(s, id)) H.toast(tier(s, id) > was ? b.name + '   ' + D.TIERS[tier(s, id) - 1] + '!' : b.name + '   +' + RULES.boostXP + ' XP');
      } : null, 'j-primary')};
  });

  // ---- Barber shop ----------------------------------------------------------------
  var STYLE_IDS = [''].concat(Object.keys(D.HAIR).sort(function (a, b) { return D.HAIR[a].level - D.HAIR[b].level; }));
  var DYE_IDS = Object.keys(D.DYES);
  var BEARDS = root.LTBBeard ? root.LTBBeard.BEARDS : {}, BEARD_IDS = [''].concat(Object.keys(BEARDS));
  H.page('barber', function (x) {
    var s = x.s, f = H.frame(), look = L.defaults(s, x.p), tab = f.tab || 0, out = '';
    // What is on the player now, with whatever has been picked in the chair.
    var KEYS = ['ltbHair', 'ltbDye', 'ltbBeard', 'ltbBeardDye'], now = [look.ltbHair || '', look.ltbDye || 'black', look.ltbBeard || '', look.ltbBeardDye || ''];
    var pick = now.map(function (v, i) { return f.pick && f.pick[i] != null ? f.pick[i] : v; });
    var LISTS = [[D.HAIR, STYLE_IDS, 'NATURAL'], [D.DYES, DYE_IDS, ''], [BEARDS, BEARD_IDS, 'NATURAL'], [D.DYES, [''].concat(DYE_IDS), 'MATCH HAIR']];
    function put(to, list) { KEYS.forEach(function (k, i) { to[k] = list[i]; }); }
    function trial(i, id) { var t = copy(x), l = pick.slice(); if (i != null) l[i] = id; put(t.journey.build.look, l); return {...x, s: t}; }
    var held = LISTS.map(function (v, i) { return v[0][pick[i]]; }).filter(function (it) { return it && !unlocked(s, it); })[0], free = !held, hair = pick[0], beard = pick[2];
    out += box(10, 34, 150, 197) + text(tab > 1 ? beard ? BEARDS[beard].name : 'NATURAL' : hair ? D.HAIR[hair].name : 'NATURAL', 14, 38, 142, 16, 9, gold, 'center') + L.portrait(trial(), 17, 56, 136, 'head') +
      text(tab > 1 ? pick[3] ? D.DYES[pick[3]].name : hair ? D.DYES[pick[1]].name : 'YOUR OWN COLOR' : hair ? D.DYES[pick[1]].name : 'YOUR HEAD\'S OWN HAIR', 14, 196, 142, 14, 8, '#fff', 'center') +
      text(free ? 'LEVEL ' + level(s).level : lockText(held), 14, 212, 142, 14, 8, free ? muted : LOCK, 'center');
    out += L.tabs(['HAIR', 'COLOR', 'FACIAL HAIR', 'COLOR'], 166, 33, 304, {get tab() { return tab; }, set tab(v) { f.tab = v; f.page = null; }});
    var set = LISTS[tab], ids = set[1], pages = Math.ceil(ids.length / 10), page = clamp(f.page == null ? Math.floor(Math.max(0, ids.indexOf(pick[tab])) / 10) : f.page, 0, pages - 1);
    ids.slice(page * 10, page * 10 + 10).forEach(function (id, i) {
      var it = set[0][id], l = 166 + 61 * (i % 5), y = 63 + 85 * Math.floor(i / 5), ok = !it || unlocked(s, it);
      var art = tab % 2 && it ? box(10, 8, 40, 22, 'rgb(' + it.rgb[0] + ')') + box(10, 30, 40, 9, 'rgb(' + it.rgb[1] + ')') + box(16, 12, 14, 5, 'rgb(' + it.rgb[2] + ')') : L.portrait(trial(tab, id), 6, 3, 48, 'head');
      out += H.button(ui.cell(art + text(it ? it.short || it.name : set[2], 2, 54, 56, 12, 7, '#fff', 'center') + text(ok ? '' : 'LEVEL ' + it.level, 2, 67, 56, 11, 7, LOCK, 'center')),
        l, y, 60, 82, function () { f.pick = pick.slice(); f.pick[tab] = id; }, id === pick[tab] ? 'j-selected' : 'j-tab', true, {'aria-label': it ? it.name : set[2]});
    });
    var same = pick.join() === now.join(), foot = '';
    if (pages > 1) foot += H.button('<', 166, 237, 34, 29, function () { f.page = (page + pages - 1) % pages; }, 'j-tab') +
      text((page + 1) + ' / ' + pages, 202, 237, 50, 29, 8, muted, 'center') + H.button('>', 254, 237, 34, 29, function () { f.page = (page + 1) % pages; }, 'j-tab');
    foot += H.button(same ? 'WEARING IT' : free ? 'GET THE CUT' : 'LOCKED', 316, 237, 154, 29, same || !free ? null : function () {
      put(L.defaults(x.s, x.p), pick);
      f.pick = null;
      H.toast('FRESH CUT');
    }, 'j-primary');
    return {title: 'BARBER SHOP', extra: out, footer: foot};
  });

  // ---- Locker and store ----------------------------------------------------------------
  function boostText(boost, short) {
    return Object.keys(boost || {}).map(function (k) {
      return '+' + boost[k] + ' ' + (short ? {speed: 'SPD', acceleration: 'ACC', agility: 'AGI', strength: 'STR', balance: 'BAL', stamina: 'STA', recovery: 'REC',
        awareness: 'AWR', durability: 'DUR', toughness: 'TGH', composure: 'CMP', confidence: 'CNF', hands: 'SKL'}[k] || label(k) : k === 'hands' ? 'POSITION SKILLS' : label(k));
    }).join(short ? ' ' : ', ');
  }
  // A store picture: the shoe or visor by itself, or the part of your player it goes on.
  var pics = {};
  function pic(id, tint, kit, x, y, w, h) {
    var it = Gear.ITEMS[id], key = [id, it.ink ? '' : tint, it.ink ? '' : kit.shirt, it.ink ? '' : kit.trim].join();
    if (!pics[key]) {
      var p = Gear[it.slot === 'mask' ? 'visorPixels' : 'shoePixels'](it, Gear.inkOf(id, tint, kit)), c = document.createElement('canvas'), q = c.getContext('2d');
      c.width = p.w; c.height = p.h;
      p.px.forEach(function (v) { q.fillStyle = 'rgb(' + v[2].join() + ')'; q.fillRect(v[0], v[1], 1, 1); });
      if (Object.keys(pics).length > 160) pics = {};
      pics[key] = {url: c.toDataURL('image/png'), r: p.h / p.w};
    }
    var high = Math.min(h, w * pics[key].r), wide = high / pics[key].r;
    return '<img alt="" src="' + pics[key].url + '" style="position:absolute;pointer-events:none;image-rendering:pixelated;' + UI.at(x + (w - wide) / 2, y + (h - high) / 2, wide, high) + '">';
  }
  function crop(x, slot, l, t, w, h) { var c = Gear.CROP[slot], k = Math.min(w / c[2], h / c[3]); return L.doll(x, l + (w - c[2] * k) / 2, t + (h - c[3] * k) / 2, c[3] * k, c); }
  function wearing(x, slot, id, tint) {
    var t = copy(x), g = G.wardrobe(t), e = {...g.equipped}, tints = {...g.tint};
    if (id) e[slot] = id; else delete e[slot];
    if (tint) tints[slot] = tint;
    t.gear = {owned: g.owned.concat(id || []), equipped: e, tint: tints};
    return {...x, s: t};
  }
  H.page('equipment', function (x) {
    var g = G.wardrobe(x.s), look = L.defaults(x.s, x.p), sum = {}, ink = look.ltbTat || {}, inked = ['left', 'right', 'neck'].filter(function (k) { return ink[k]; }).length;
    var out = box(10, 34, 161, 197, INK) + box(14, 38, 153, 189, 'var(--j-lift,#49345f)') + L.doll(x, 20, 44, 178) + box(113, 158, 52, 67, INK) + L.portrait(x, 116, 160, 46, 'spr_player_edit_co') + text('ON FIELD', 113, 210, 52, 13, 7, muted, 'center');
    Gear.SLOTS.forEach(function (slot, i) {
      var it = G.items[g.equipped[slot[0]]], l = 177 + 148 * (i % 2), y = 34 + 23 * Math.floor(i / 2);
      if (it) Object.keys(it.boost || {}).forEach(function (k) { sum[k] = (sum[k] || 0) + it.boost[k]; });
      out += H.button(ui.cell(text(slot[3] || slot[1], 5, 0, 48, 19, 7, it ? gold : muted) + text(it ? it.name : slot[2], 53, 0, 88, 19, it && it.name.length > 14 ? 6 : 7, it ? '#fff' : muted, 'right')), l, y, 145, 21, function () { H.open('wardrobe'); H.frame().tab = i; H.refresh(); }, it ? 'j-selected' : 'j-tab', true, {'aria-label': slot[1]});
    });
    out += box(177, 174, 293, 17, '#413059') + text(Object.keys(sum).length ? 'SPECIAL GEAR   ' + boostText(sum, true) : 'Gear is looks. Only special items add ratings.', 183, 174, 281, 17, 8, Object.keys(sum).length ? green : muted) +
      H.button('BARBER SHOP', 177, 194, 145, 17, open('barber'), 'j-primary') + H.button('TATTOOS' + (inked ? '   ' + inked : ''), 325, 194, 145, 17, open('tattoos'), 'j-tab') +
      H.button('FACE', 177, 214, 145, 17, open('appearance'), 'j-tab') + H.button('SAVED OUTFITS', 325, 214, 145, 17, open('profiles'), 'j-tab');
    return {title: 'LOCKER', extra: out, footer: text('LEVEL ' + level(x.s).level + '   ' + (look.ltbHair ? D.HAIR[look.ltbHair].name : 'NATURAL HAIR'), 152, 237, 310, 29, 8, muted, 'right')};
  });
  H.page('wardrobe', function (x) {
    var s = x.s, g = G.wardrobe(s), f = H.frame(), n = Gear.SLOTS.length, tab = f.tab || 0, slot = Gear.SLOTS[tab][0], cash = num(s.money), kit = L.colours(x);
    var ids = Object.keys(G.items).filter(function (id) { return G.items[id].slot === slot; }).sort(function (a, b) { var p = G.items[a], q = G.items[b]; var rank = function (v) { return v.need ? 2 : v.brand ? 1 : 0; }; return rank(p) - rank(q) || p.level - q.level || p.order - q.order; });
    var id = ids.indexOf(f.item) >= 0 ? f.item : g.equipped[slot] || ids[0], it = G.items[id];
    var owned = g.owned.indexOf(id) >= 0, worn = g.equipped[slot] === id, open_ = owned || unlocked(s, it), tint = f.tint || g.tint[slot] || it.tint || 'team';
    var pages = Math.ceil(ids.length / 8), page = clamp(f.page == null ? Math.floor(ids.indexOf(id) / 8) : f.page, 0, pages - 1), alone = slot === 'cleats' || slot === 'mask';
    function turn(d) { return function () { f.tab = (tab + d + n) % n; f.page = null; f.item = null; f.tint = null; }; }
    var trial = wearing(x, slot, id, tint), out = box(10, 34, 122, 197, INK) + box(13, 37, 116, 152, 'var(--j-lift,#49345f)') + L.doll(trial, 14, 38, 150) + box(84, 38, 44, 58, INK) + L.portrait(trial, 85, 40, 42, 'spr_player_edit_co') + text('ON FIELD', 84, 83, 44, 11, 6, muted, 'center') +
      text(it.name, 13, 190, 116, 13, 8, gold, 'center') + ui.para(!open_ ? lockText(it) : it.boost ? boostText(it.boost) : slot === 'mask' ? 'Goes on your team helmet.' : it.ink ? 'Comes in its own colors.' : 'Any color, free.', 15, 204, 112, 2, 7, !open_ ? LOCK : it.boost ? green : muted, 12);
    out += H.button('<', 136, 33, 34, 24, turn(-1), 'j-tab', false, {'aria-label': 'previous slot'}) + text(Gear.SLOTS[tab][1], 172, 33, 262, 24, 11, '#fff', 'center') + H.button('>', 436, 33, 34, 24, turn(1), 'j-tab', false, {'aria-label': 'next slot'});
    ids.slice(page * 8, page * 8 + 8).forEach(function (key, i) {
      var v = G.items[key], mine = g.owned.indexOf(key) >= 0, ok = mine || unlocked(s, v), l = 136 + 84 * (i % 4), y = 60 + 70 * Math.floor(i / 4), t = v.ink ? '' : key === id ? tint : g.tint[slot] || v.tint || 'team';
      out += H.button(ui.cell((alone ? pic(key, t, kit, 14, 3, 54, 27) : crop(wearing(x, slot, key, t || null), slot, 14, 3, 54, 28)) + text(v.name, 3, 32, 76, 19, 7, '#fff', 'center') +
        text(g.equipped[slot] === key ? 'WEARING' : mine ? 'OWNED' : !ok ? v.need ? 'SPECIAL' : v.brand ? 'NIL DEAL' : 'LEVEL ' + v.level : v.price ? '$' + v.price : 'FREE', 3, 52, 76, 11, 7, !ok ? LOCK : g.equipped[slot] === key ? green : gold, 'center')),
        l, y, 82, 67, function () { f.item = key; f.page = page; if (v.ink) f.tint = null; }, key === id ? 'j-selected' : 'j-tab', true, {'aria-label': v.name});
    });
    if (!it.ink) Gear.TINTS.forEach(function (t, i) {
      out += H.button(ui.cell(box(4, 4, 23, 11, 'rgb(' + Gear.tintOf(kit, t[0]).join() + ')') + text(t[1], 1, 16, 29, 9, 5.5, '#fff', 'center')), 136 + 33.6 * i, 202, 32, 28, function () { f.tint = t[0]; if (worn) { s.gear.tint = {...g.tint, [slot]: t[0]}; } }, tint === t[0] ? 'j-selected' : 'j-tab', true, {'aria-label': t[1] + ' color'});
    });
    else out += box(136, 202, 334, 28, STRIP) + text(it.boost ? 'EARNED ONLY   ' + it.needText : it.brand ? 'FROM YOUR ' + (brandOf(it) || {name: ''}).name + ' DEAL' : 'This one has its own colors.', 142, 202, 322, 28, 8, it.boost || it.brand ? gold : muted, 'center');
    function buy() {
      var next = G.change(s, id);
      if (!next || (!owned && !unlocked(s, it))) return H.toast('Not enough cash.');
      if (!owned && it.price && root.RBC27CareerSocial && root.RBC27CareerSocial.purchase) {
        if (!root.RBC27CareerSocial.purchase(s, it.price, it.name)) return H.toast('Not enough cash.');
        s.gear = next.gear;
      } else Object.assign(s, next);
      if (!it.ink) s.gear.tint = {...s.gear.tint, [slot]: tint};
      H.toast(it.name + (worn ? ' OFF' : ' ON'));
    }
    var short = !owned && cash < it.price, foot = '';
    if (pages > 1) foot += H.button(page ? '<' : '>', 152, 237, 34, 29, function () { f.page = (page + 1) % pages; }, 'j-tab', false, {'aria-label': 'more styles'});
    foot += text('$' + cash.toLocaleString('en-US'), 192, 237, 96, 29, 9, gold, 'center') +
      H.button(!open_ ? 'LOCKED' : worn ? 'TAKE OFF' : owned ? 'WEAR IT' : short ? 'NEED $' + it.price : it.price ? 'BUY FOR $' + it.price : 'WEAR IT FREE',
        292, 237, 178, 29, open_ && !short ? buy : null, 'j-primary');
    return {title: 'FIELD STORE', extra: out, footer: foot};
  });

})(typeof window !== 'undefined' ? window : null);
