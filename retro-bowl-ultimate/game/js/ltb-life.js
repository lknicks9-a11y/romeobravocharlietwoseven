/*
 * LTB Retro Bowl Mod: life around the game. Real estate, real awards,
 * recruiting and draft rankings, injuries, aging, taxes. Names and numbers
 * live in ltb-life-data.js.
 *
 * Loaded after ltb-career.js. Everything it saves sits beside that file's
 * data in the career save (journey.build.ltb):
 *   estate   homes, loans, credit score, where you live
 *   aw       awards won, seasons already voted on, recent winners
 *   rec      recruiting rank by week
 *   injury   the current injury, injuries: the past ones, age: last seen
 */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var D = node ? require('./ltb-life-data.js') : root && root.LTBLifeData;
  var LTB = node ? require('./ltb-career.js') : root && root.LTB;
  if (!D || !LTB) return;
  var B, A, M = D.MARKET;
  function num(v) { v = Number(v); return Number.isFinite(v) ? v : 0; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function sum(list, fn) { return list.reduce(function (n, v) { return n + num(fn(v)); }, 0); }
  // The same key always gives the same number, so a saved career replays the
  // same market and recruiting class. noise 0 to 1, bell about -1.5 to 1.5.
  function noise(key) {
    var h = 2166136261;
    key = String(key);
    for (var i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
    h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39);
    return ((h ^ h >>> 15) >>> 0) / 4294967296;
  }
  function bell(key) { return noise(key + 'a') + noise(key + 'b') + noise(key + 'c') - 1.5; }
  function drawFrom(table, roll) {
    var keys = Object.keys(table), left = roll * sum(keys, function (k) { return table[k]; });
    for (var i = 0; i < keys.length; i++) { left -= table[keys[i]]; if (left < 0) return keys[i]; }
    return keys[keys.length - 1];
  }

  // ---- Real estate --------------------------------------------------------------------
  function estate(s) {
    var l = LTB.mem(s);
    return l.estate || (l.estate = {credit: M.startCredit, homes: [], live: '', lease: 'dorm', n: 0, tick: 0});
  }
  function upkeep(h) { return Math.round(h.value * M.upkeep / 52 * (h.ups.indexOf('solar') >= 0 ? .67 : 1)); }
  function mortgage(h) { return h.loan > 0 ? Math.min(h.pay, Math.ceil(h.loan * (1 + h.rate / 5200))) : 0; }
  function rentIncome(h) { return Math.round(h.value * M.rentYield / 52); }
  function homeBills(s) {
    var e = s && LTB.mem(s).estate;
    if (!e) return 0;
    var lease = !homeIn(e) && D.RENTALS[e.lease];
    return sum(e.homes, function (h) { return mortgage(h) + upkeep(h); }) + (lease ? lease.cost : 0);
  }
  function equity(s) { var e = s && LTB.mem(s).estate; return e ? Math.round(sum(e.homes, function (h) { return h.value * (1 - M.sellFee) - h.loan; })) : 0; }
  function homeIn(e) { return e.homes.find(function (h) { return h.id === e.live; }) || null; }
  // The home you live in, if it is where you play.
  function residence(e, place) { var h = homeIn(e); return h && place && h.city === place.city && !h.rent ? h : null; }
  function askingPrice(kind, place, year) {
    var h = D.HOMES[kind], index = h.city ? 1 : place.index;
    var price = h.price * index * (.93 + .14 * noise([kind, h.city || place.city, year].join())), step = price > 1e6 ? 10000 : 1000;
    return Math.round(price / step) * step;
  }
  // down: share paid in cash (1 = no loan). income: what you take home a week.
  function quote(s, price, down, income, vacation) {
    var e = estate(s), cash = num(s.money), loan = Math.round(price * (1 - down));
    var rate = Math.round((M.rate + clamp((740 - e.credit) * .012, -.4, 3) + (down < .2 ? .5 : 0) + (vacation ? .5 : 0)) * 100) / 100;
    var r = rate / 5200, pay = loan ? Math.ceil(loan * r / (1 - Math.pow(1 + r, -M.years * 52))) : 0;
    var q = {price: price, down: price - loan, closing: loan ? Math.round(price * .02) : Math.round(price * .01), loan: loan, rate: rate, pay: pay,
      upkeep: Math.round(price * M.upkeep / 52)};
    q.weekly = pay + q.upkeep;
    q.debt = (q.weekly + homeBills(s)) / Math.max(1, income);
    q.after = cash - q.down - q.closing;
    q.why = e.homes.length >= M.maxHomes ? 'SIX HOMES IS THE LIMIT' : q.after < 0 ? 'SHORT $' + Math.ceil(-q.after).toLocaleString('en-US') :
      loan && e.credit < M.minCredit ? 'CREDIT TOO LOW' : loan && q.debt > M.maxDebt ? 'BANK SAYS NO: INCOME' : '';
    return q;
  }
  function buy(s, kind, place, q, post) {
    if (q.why) return null;
    var e = estate(s), k = D.HOMES[kind];
    post(-(q.down + q.closing), q.loan ? 'DOWN PAYMENT' : 'BOUGHT ' + k.name);
    var h = {id: 'h' + (++e.n), kind: kind, city: k.city || place.city, price: q.price, value: q.price, loan: q.loan, rate: q.rate, pay: q.pay, ups: [], rent: false, miss: 0};
    e.homes.push(h);
    if (k.stage !== 'vacation' && !residence(e, place)) e.live = h.id;
    return h;
  }
  function sale(h) { return Math.round(h.value * (1 - M.sellFee) - h.loan); }
  function sell(s, h, post) {
    var e = estate(s), net = sale(h);
    if (e.homes.indexOf(h) < 0 || num(s.money) + net < 0) return false;
    post(net, 'SOLD ' + D.HOMES[h.kind].name);
    e.homes.splice(e.homes.indexOf(h), 1);
    if (e.live === h.id) e.live = '';
    return true;
  }
  function payDown(s, h, amount, post) {
    amount = Math.floor(Math.min(amount, h.loan, num(s.money)));
    if (!(amount > 0)) return 0;
    post(-amount, 'LOAN PAYMENT');
    h.loan = Math.max(0, Math.round(h.loan - amount));
    return amount;
  }
  function upgradeCost(h, id) { var u = D.UPGRADES[id]; return Math.round(Math.max(u.min, h.price * u.share) / 500) * 500; }
  function addUpgrade(s, h, id, post) {
    var cost = upgradeCost(h, id);
    if (h.ups.indexOf(id) >= 0 || num(s.money) < cost) return false;
    post(-cost, D.UPGRADES[id].name);
    h.ups.push(id); h.value = Math.round(h.value + cost * .7);
    return true;
  }
  // One week of owning things: rent in, bills out, prices move. Returns what
  // to tell the player and the perks to apply.
  function houseWeek(s, place, post) {
    var e = estate(s), notes = [], perk = {}, home = residence(e, place);
    e.tick++;
    function add(p) { Object.keys(p || {}).forEach(function (k) { perk[k] = (perk[k] || 0) + p[k]; }); }
    e.homes.slice().forEach(function (h) {
      var k = D.HOMES[h.kind];
      if (h.rent) {
        if (noise([h.id, h.city, e.tick, 'rent'].join()) < M.vacancy) notes.push([k.name, 'No tenant this week. No rent came in.']);
        else post(rentIncome(h), 'RENT ' + h.city);
      }
      var bill = mortgage(h), total = bill + upkeep(h);
      if (num(s.money) >= total) {
        if (total) post(-total, (h.loan ? 'MORTGAGE ' : 'UPKEEP ') + h.city);
        if (bill) { h.loan = Math.max(0, Math.round(h.loan * (1 + h.rate / 5200) - bill)); e.credit = Math.min(850, e.credit + 2); }
        h.miss = 0;
      } else {
        h.miss++; e.credit = Math.max(300, e.credit - 35);
        if (h.miss >= 3 && h.loan) {
          // The bank keeps the house and gives back a little of the equity.
          var back = Math.max(0, Math.round(h.value * .75 - h.loan));
          e.homes.splice(e.homes.indexOf(h), 1);
          if (e.live === h.id) e.live = '';
          e.credit = Math.max(300, e.credit - 90);
          if (back) post(back, 'FORECLOSURE');
          notes.push(['FORECLOSED', 'The bank took your ' + k.name + ' after three missed payments.']);
          return;
        }
        notes.push(['MISSED PAYMENT', k.name + ': bill of $' + total.toLocaleString('en-US') + '. ' + (h.loan ? 3 - h.miss + ' more and the bank takes it.' : 'Your credit score dropped.')]);
      }
      h.value = Math.round(h.value * (1 + M.growth + M.swing * bell([h.city, e.tick].join())));
      if (h === home) {
        add(k.perk);
        h.ups.forEach(function (id) { add(D.UPGRADES[id].perk); });
      } else if (k.stage === 'vacation' && !h.rent) add(k.perk);
    });
    if (place && place.pro) e.lease = 'dorm'; // campus is behind you
    else if (!home && place) {
      var lease = D.RENTALS[e.lease] || D.RENTALS.dorm;
      if (lease.cost > num(s.money)) { e.lease = 'dorm'; e.credit = Math.max(300, e.credit - 25); notes.push(['EVICTED', 'Rent was due. You are back in the dorms.']); }
      else { if (lease.cost) post(-lease.cost, 'RENT'); add(lease.perk); }
    }
    return {notes: notes, perk: perk, sp: home ? sum(home.ups, function (id) { return D.UPGRADES[id].sp; }) : 0};
  }

  // ---- Pay ------------------------------------------------------------------------------
  function paycheck(gross, city, fee) {
    var tax = Math.round(gross * (D.PAY.federal + (D.NO_TAX.indexOf(city) >= 0 ? 0 : D.PAY.state))), agent = Math.round(gross * (fee == null ? D.PAY.agent : fee));
    return {gross: Math.round(gross), tax: tax, agent: agent, net: Math.round(gross) - tax - agent};
  }

  // ---- Injuries and aging ---------------------------------------------------------------
  function risk(s) {
    var r = B.ratings(s), pos = B.positions[s.position] ? s.position : 'QB';
    return D.INJURY.chance * (D.INJURY.position[pos] || 1) * clamp(1.45 - num(r.durability) / 140, .6, 1.4) * (LTB.mem(s).injury ? D.INJURY.playThrough : 1);
  }
  function injure(s, roll, pick, length) {
    var l = LTB.mem(s);
    if (roll >= risk(s)) return null;
    var table = {};
    D.INJURIES.forEach(function (v, i) { table[i] = v.weight; });
    var v = D.INJURIES[drawFrom(table, pick)], weeks = v.low + Math.floor(length * (v.high - v.low + 1));
    if (l.injury && l.injury.weeks >= weeks) { l.injury.weeks++; return null; }
    l.injury = {name: v.name, weeks: weeks, total: weeks, fresh: true};
    (l.injuries = l.injuries || []).unshift({name: v.name, weeks: weeks});
    l.injuries.length = Math.min(l.injuries.length, 8);
    return l.injury;
  }
  // A week passes. The week of the injury itself does not count.
  function heal(s, roll) {
    var l = LTB.mem(s), i = l.injury;
    if (!i) return '';
    if (i.fresh) { i.fresh = false; return ''; }
    if (!i.rest && roll < D.INJURY.reinjure) return 'SETBACK';
    i.weeks -= 1 + (i.boost ? 1 : 0);
    i.boost = false; i.treated = false;
    if (i.weeks > 0) return '';
    l.injury = null;
    return 'CLEARED';
  }
  function hurts(s) {
    var i = LTB.mem(s).injury, v = i && D.INJURIES.find(function (x) { return x.name === i.name; });
    var r = v ? B.ratings(s) : {}, out = {};
    if (v) Object.keys(v.hurts).forEach(function (k) { if (r[k] != null) out[k] = v.hurts[k]; }); // only skills this position has
    return out;
  }
  // What game day adds or takes away: gear up, injuries down.
  function gameDay(s) {
    var out = LTB.gearBoost(s), h = hurts(s);
    Object.keys(h).forEach(function (k) { out[k] = (out[k] || 0) + h[k]; });
    return out;
  }
  // Called once for each birthday in the pros. Returns points lost.
  function birthday(s, age) {
    var pos = B.positions[s.position] ? s.position : 'QB', over = age - D.DECLINE[pos];
    if (over < 0) return 0;
    var b = B.build(s), wear = b.wear || (b.wear = {}), loss = 1 + Math.floor(over / 2);
    ['speed', 'acceleration', 'agility', 'jumping', 'stamina', 'recovery'].forEach(function (k) { wear[k] = Math.min(45, num(wear[k]) + loss); });
    wear.strength = Math.min(30, num(wear.strength) + Math.floor(loss / 2));
    return loss;
  }

  // ---- Recruiting rankings --------------------------------------------------------------
  function between(x, x0, x1, y0, y1) { return y0 + (y1 - y0) * (x1 === x0 ? 0 : (x - x0) / (x1 - x0)); }
  function rankFor(comp) {
    var c = D.CURVE;
    for (var i = 1; i < c.length; i++) if (comp >= c[i][0]) return Math.max(1, Math.round(Math.exp(between(comp, c[i - 1][0], c[i][0], Math.log(c[i - 1][1]), Math.log(c[i][1])))));
    return c[c.length - 1][1];
  }
  function compFor(rank) {
    var c = D.CURVE, x = Math.log(Math.max(1, rank));
    for (var i = 1; i < c.length; i++) if (rank <= c[i][1]) return between(x, Math.log(c[i - 1][1]), Math.log(c[i][1]), c[i - 1][0], c[i][0]);
    return c[c.length - 1][0];
  }
  function starsFor(comp) { return comp >= D.STARS[5] ? 5 : comp >= D.STARS[4] ? 4 : comp >= D.STARS[3] ? 3 : comp >= D.STARS[2] ? 2 : 1; }
  // The composite always agrees with the stars the game shows; overall and
  // form decide where in the star you sit.
  function composite(ability, ovr, avg) {
    var a = clamp(num(ability) || 1, 1, 5), star = clamp(Math.round(a), 1, 5), lo = D.STARS[star], hi = D.STARS[star + 1] - (star < 5 ? .0002 : 0);
    var low = star === 1 ? 1 : star - .5, high = star === 5 ? 5 : star + .5;
    var at = clamp((a - low) / (high - low), 0, 1) * .55 + clamp((num(ovr) - 58) / 32, 0, 1) * .25 + clamp((num(avg) - 5) / 9, 0, 1) * .2;
    return Math.round((lo + (hi - lo) * at) * 10000) / 10000;
  }
  // ---- When rankings move
  // Real services (247Sports, Rivals, ESPN) re-rank a class a few times a
  // cycle, not every week: after sophomore year, before, in the middle of and
  // after junior year, then the same three times as a senior, the last one
  // being final. Between those nothing changes, and one good month cannot
  // undo three years of film.
  var RELEASES = [[1, 10], [2, 0], [2, 5], [2, 10], [3, 0], [3, 5], [3, 10]];
  // How many lists are out by this point: 0 is not ranked yet.
  function release(year, week, last) { return RELEASES.filter(function (r) { return year > r[0] || year === r[0] && week >= (r[1] === 10 ? last || 10 : r[1]); }).length; }
  // A new list keeps most of the old opinion, and moves you only so far.
  var KEEP = .6, STEP = [0, .02, .02, .016, .012, .012, .009, .009];
  function rerate(old, now, n) { var to = old * KEEP + now * (1 - KEEP), most = STEP[Math.min(n, STEP.length - 1)]; return Math.round(clamp(to, old - most, old + most) * 10000) / 10000; }
  // Three services, each with its own eye. The composite is their average.
  function services(seed, comp) { var a = bell(seed + 's1') * .004, b = bell(seed + 's2') * .004; return [a, b, -a - b].map(function (v) { return Math.round(clamp(comp + v, .7, .9999) * 10000) / 10000; }); }
  var CLASS = 300, classes = {key: '', list: []};
  // n: which release this is (other recruits move then too). week: how many have committed.
  function classList(seed, n, schools, week) {
    week = week == null ? n : week;
    var key = [seed, n, week, (schools || []).length].join();
    if (classes.key === key) return classes.list;
    var used = {}, list = [];
    for (var i = 0; i < CLASS; i++) {
      var id = seed + ':' + i, name;
      for (var t = 0; t < 9; t++) {
        name = D.FIRST[Math.floor(noise(id + 'f' + t) * D.FIRST.length)] + ' ' + D.LAST[Math.floor(noise(id + 'l' + t) * D.LAST.length)];
        if (!used[name]) break;
      }
      used[name] = 1;
      var comp = clamp(compFor(i + 1) + .004 * bell(id + 'rise') * n / 7 * (i < 30 ? .3 : 1), .86, .9999);
      list.push({n: name, pos: drawFrom(D.POSITIONS, noise(id + 'p')), st: drawFrom(D.STATES, noise(id + 's')), comp: Math.round(comp * 10000) / 10000,
        to: schools && schools.length && noise(id + 'c') < week / 11 * .85 ? schools[Math.floor(Math.pow(noise(id + 't'), 1.6) * schools.length)] : ''});
    }
    list.sort(function (a, b) { return b.comp - a.comp; });
    classes = {key: key, list: list};
    return list;
  }
  function recruitRank(list, comp, pos, state) {
    var inside = comp > list[list.length - 1].comp, above = function (test) { return 1 + list.filter(function (r) { return r.comp > comp && test(r); }).length; };
    var nat = inside ? above(function () { return true; }) : Math.max(CLASS + 1, rankFor(comp));
    var total = sum(Object.keys(D.STATES), function (k) { return D.STATES[k]; });
    return {comp: comp, stars: starsFor(comp), nat: nat,
      pos: inside ? above(function (r) { return r.pos === pos; }) : Math.max(above(function (r) { return r.pos === pos; }), Math.round(nat * (D.POSITIONS[pos] || .05))),
      st: inside ? above(function (r) { return r.st === state; }) : Math.max(above(function (r) { return r.st === state; }), Math.round(nat * (D.STATES[state] || .004) / total))};
  }
  // Combine numbers scouts would write down for these ratings.
  function measurables(r) {
    return {forty: (4.28 + (99 - r.speed) * .0175).toFixed(2), shuttle: (3.95 + (99 - r.agility) * .0145).toFixed(2),
      vertical: (22 + Math.max(0, r.jumping - 40) * .33).toFixed(1), bench: Math.max(3, Math.round((r.strength - 45) * .55))};
  }

  // ---- Awards ---------------------------------------------------------------------------
  function awardBook(s) { var l = LTB.mem(s); return l.aw || (l.aw = {list: [], done: {}, win: {}}); }
  // share: 1 for a win, .3 for a finalist.
  function grant(s, id, result, year, line, points) {
    var a = D.AWARDS[id], share = result === 'FINALIST' ? .3 : 1, p = a[1] * share, l = LTB.mem(s);
    var entry = {a: id, r: result || 'WON', y: year, d: line || ''};
    awardBook(s).list.unshift(entry);
    points(Math.round(p));
    l.bp += Math.ceil(p / 3);
    return entry;
  }
  function legacyPoints(s) {
    var book = s && LTB.mem(s).aw;
    return book ? Math.min(60, Math.round(sum(book.list, function (e) { return e.r === 'FINALIST' || /^(FRESHMAN|SOPHOMORE|JUNIOR|SENIOR)$/.test(e.y) || !D.AWARDS[e.a] ? 0 : D.AWARDS[e.a][1]; }) / 2)) : 0;
  }
  // Scouts read the headlines too: up to 12 points of draft grade.
  function draftBoost(s) {
    var book = s && LTB.mem(s).aw;
    return book ? Math.min(12, Math.round(sum(book.list, function (e) { return /^YEAR/.test(e.y) && e.r !== 'FINALIST' && D.AWARDS[e.a] ? D.AWARDS[e.a][1] : 0; }) / 4)) : 0;
  }
  function schoolAwards(rank, avg, pos, games) {
    var out = [];
    if (rank.nat === 1 && avg >= 10) out.push('gatorade');
    if (rank.nat <= 100) out.push('usarmy');
    if (rank.nat <= 75 && avg >= 9) out.push('maxpreps');
    if (rank.st === 1) out.push('mrfootball');
    if (rank.st <= 2 && avg >= 9.5) out.push('gatstate');
    if (pos === 'QB' && rank.pos <= 11) out.push('elite11');
    if (rank.st <= 12 || avg >= 10.5) out.push('allstate');
    if (games >= 6 && avg >= 7.5) out.push('allregion');
    return out;
  }
  var GROUP = {QB: 'QB', RB: 'RB', WR: 'WR', TE: 'TE', OL: 'OL', DL: 'DL', DE: 'DL', DT: 'DL', LB: 'LB', OLB: 'LB', MLB: 'LB', DB: 'DB', CB: 'DB', S: 'S', K: 'K'};
  // A very good season at each position, so positions can be compared.
  var GOOD = {QB: 375, RB: 290, WR: 230, TE: 150, DL: 120, LB: 130, DB: 80, S: 85, OL: 90, K: 90};
  function production(pos, st) {
    var g = GROUP[pos], t = num(st.tackles), k = num(st.sacks), i = num(st.int);
    return g === 'DL' ? t * .5 + k * 7 : g === 'LB' ? t * .9 + k * 4 + i * 5 : g === 'DB' || g === 'S' ? t * .5 + i * 9 + k * 3 : A.points({pos: pos === 'TE' ? 'WR' : pos, s: st});
  }
  function ranked(list, test, by) { return list.filter(test).sort(function (a, b) { return by(b) - by(a); }); }
  // Every trophy from one set of season stats. players: {n, uid, school, pos,
  // conf, s, fr, senior, win (record share), score (linemen and kickers), me}.
  function collegeTrophies(players, heisman) {
    var all = players.filter(function (p) { return GROUP[p.pos]; }).map(function (p) {
      var g = GROUP[p.pos], pts = p.score != null ? p.score : production(p.pos, p.s || {});
      return Object.assign({g: g, pts: pts, idx: pts / GOOD[g] * (g === 'QB' ? 1.06 : 1) * (.75 + .5 * (p.win == null ? .5 : p.win))}, p);
    }).filter(function (p) { return p.pts > 0; });
    var pts = function (p) { return p.pts; }, idx = function (p) { return p.idx; }, off = function (p) { return 'QB RB WR TE'.indexOf(p.g) >= 0; };
    var def = function (p) { return ['DL', 'LB', 'DB', 'S'].indexOf(p.g) >= 0; }, at = function (g) { return function (p) { return g.indexOf(p.g) >= 0; }; };
    // Who is eligible, and what the voters look at.
    var rules = {
      maxwell: [off, idx], camp: [off, function (p) { return p.pts * (.6 + .6 * (p.win == null ? .5 : p.win)); }], appoy: [off, function (p) { return p.idx * (.95 + .1 * (p.win == null ? .5 : p.win)); }],
      obrien: [at(['QB']), pts], unitas: [function (p) { return p.g === 'QB' && p.senior; }, pts], doak: [at(['RB']), pts], biletnikoff: [at(['WR']), pts],
      mackey: [at(['TE']), pts], outland: [at(['OL']), pts], joemoore: [at(['OL']), pts], lombardi: [at(['DL']), pts], nagurski: [def, idx], bednarik: [def, function (p) { return p.idx * (.9 + .2 * (p.win == null ? .5 : p.win)); }],
      hendricks: [at(['DL']), function (p) { return num((p.s || {}).sacks) * 10 + p.pts / 100; }], butkus: [at(['LB']), pts], thorpe: [at(['DB', 'S']), idx],
      groza: [at(['K']), pts], alexander: [function (p) { return p.fr; }, idx]
    }, best = {}, worth = {};
    Object.keys(rules).forEach(function (id) { best[id] = ranked(all, rules[id][0], rules[id][1]); worth[id] = rules[id][1]; });
    best.joemoore = best.joemoore.slice(1); // the best one takes the Outland
    var rows = [], mine = [];
    if (heisman && heisman[0]) best.heisman = heisman.map(function (h) { return all.find(function (p) { return p.n === h.n && Number(p.uid) === Number(h.uid); }) || h; });
    if (best.heisman) worth.heisman = function (p) { var h = heisman.find(function (v) { return v.n === p.n && Number(v.uid) === Number(p.uid); }); return h ? num(h.pts) : 0; };
    ['heisman'].concat(Object.keys(best).filter(function (k) { return k !== 'heisman'; })).forEach(function (id) {
      var list = best[id];
      if (!list || !list[0]) return;
      rows.push({a: id, n: list[0].n, uid: list[0].uid, school: list[0].school || '', line: list[0].line || '', me: !!list[0].me});
      var place = list.slice(0, id === 'heisman' ? 4 : 3).findIndex(function (p) { return p.me; });
      if (place >= 0) mine.push({a: id, r: place ? 'FINALIST' : 'WON', d: list[place].line || ''});
    });
    var me = all.find(function (p) { return p.me; });
    if (me) {
      var size = D.TEAM[me.g], place = ranked(all, at([me.g]), pts).indexOf(me), conf = ranked(all, function (p) { return p.g === me.g && p.conf === me.conf; }, pts).indexOf(me);
      if (place < size * 3) mine.push({a: 'aa' + (1 + Math.floor(place / size)), r: 'WON', d: me.line || ''});
      if (conf < size * 2) mine.push({a: 'conf' + (1 + Math.floor(conf / size)), r: 'WON', d: me.line || ''});
    }
    return {rows: rows, mine: mine, best: best, worth: worth};
  }
  // Schools below the top level vote on their own trophies.
  function smallTrophies(tier, group, avg, games, freshman) {
    var out = [], defense = ['DL', 'LB', 'DB', 'S'].indexOf(group) >= 0;
    if (games < 7) return out;
    var big = tier === 2 ? defense ? 'buchanan' : 'payton' : 'harlon';
    if (avg >= 12) out.push({a: big, r: 'WON'}); else if (avg >= 10.5) out.push({a: big, r: 'FINALIST'});
    if (tier === 2 && freshman && avg >= 10) out.push({a: 'rice', r: 'WON'});
    if (avg >= 9.5) out.push({a: 'smallaa', r: 'WON'});
    if (avg >= 8) out.push({a: avg >= 9 ? 'conf1' : 'conf2', r: 'WON'});
    return out;
  }
  // The NFL races while the season is on, by the league's own rules: points, and
  // for the MVP his team's record and his position too. share(club): 0 to 1.
  var PRO = {mvp: 1, opoy: 1, dpoy: 1, oroy: 1, droy: 1, passing: ['yards', ['QB'], 'YDS'], rushing: ['rush_yards', ['QB', 'RB'], 'YDS'], receiving: ['yards', ['WR', 'TE', 'RB'], 'YDS'], sacks: ['sacks', ['DL', 'LB', 'DB', 'S'], 'SACKS'], picks: ['int', ['DB', 'S', 'LB', 'DL'], 'INT']};
  function proRaces(players, share) {
    var pts = {}, all = players.filter(function (p) { var g = GROUP[p.pos]; return g && g !== 'OL' && g !== 'K'; });
    function off(p) { return 'QB RB WR TE'.indexOf(GROUP[p.pos]) >= 0; }
    all.forEach(function (p) { var st = p.s || {}; pts[p.id] = off(p) ? A.points({pos: p.pos, s: st}) : num(st.tackles) * .4 + num(st.sacks) * 6 + num(st.int) * 8; });
    function by(p) { return pts[p.id]; }
    function mvp(p) { return by(p) * (.6 + .6 * share(p.club)) * ({QB: 1, RB: .85, WR: .75, TE: .75}[p.pos] || .6); }
    all = all.filter(function (p) { return by(p) > 0; });
    var best = {mvp: ranked(all, function () { return true; }, mvp)}, worth = {mvp: mvp, opoy: by, dpoy: by, oroy: by, droy: by}, top = best.mvp[0];
    best.opoy = ranked(all, function (p) { return off(p) && p !== top; }, by); best.dpoy = ranked(all, function (p) { return !off(p); }, by);
    best.oroy = ranked(all, function (p) { return p.rookie && off(p); }, by); best.droy = ranked(all, function (p) { return p.rookie && !off(p); }, by);
    Object.keys(PRO).forEach(function (id) { var r = PRO[id]; if (r === 1) return; worth[id] = function (p) { return num((p.s || {})[r[0]]); }; best[id] = ranked(all, function (p) { return r[1].indexOf(GROUP[p.pos]) >= 0 && worth[id](p) > 0; }, worth[id]); });
    return {best: best, worth: worth};
  }
  // Votes if they were cast today, in percent, for the first few names.
  function ballots(list, worth, n) {
    var top = list.slice(0, n || 8), lead = top.length ? worth(top[0]) : 0, w = top.map(function (p) { return Math.exp(13 * (worth(p) / (lead || 1) - 1)); }), all = sum(w, function (v) { return v; }) || 1;
    return w.map(function (v) { return Math.round(v / all * 100); });
  }
  // players: {id, n, club, pos, s (season stats), ovr, start}. award: the
  // league's own vote. me: your player's id.
  function proTrophies(players, award, me) {
    var all = players.filter(function (p) { return GROUP[p.pos]; }).map(function (p) {
      var g = GROUP[p.pos], st = p.s || {};
      return Object.assign({g: g, pts: g === 'OL' || g === 'K' ? num(p.ovr) : ['DL', 'LB', 'DB', 'S'].indexOf(g) >= 0 ? num(st.tackles) * .4 + num(st.sacks) * 6 + num(st.int) * 8 : A.points({pos: p.pos === 'TE' ? 'WR' : p.pos, s: st})}, p);
    });
    var mine = [], rows = [], you = all.find(function (p) { return p.id === me; }), pts = function (p) { return p.pts; };
    function vote(id, x) { if (x) { rows.push({a: id, n: x.n, club: x.club, line: x.line || '', me: x.id === me}); if (x.id === me) mine.push({a: id, r: 'WON', d: x.line || ''}); } }
    vote('mvp', (award.mvp || [])[0]);
    ['opoy', 'dpoy', 'oroy', 'droy'].forEach(function (id) { vote(id, award[id]); });
    if ((award.mvp || []).slice(1, 5).some(function (x) { return x.id === me; })) mine.push({a: 'mvp', r: 'FINALIST', d: ''});
    [['passing', 'yards', ['QB'], 'YDS'], ['rushing', 'rush_yards', ['QB', 'RB'], 'YDS'], ['receiving', 'yards', ['WR', 'TE', 'RB'], 'YDS'], ['sacks', 'sacks', ['DL', 'LB', 'DB', 'S'], 'SACKS'], ['picks', 'int', ['DB', 'S', 'LB', 'DL'], 'INT']].forEach(function (r) {
      var top = ranked(all, function (p) { return r[2].indexOf(p.g) >= 0 && num((p.s || {})[r[1]]) > 0; }, function (p) { return num(p.s[r[1]]); })[0];
      if (top) vote(r[0], {id: top.id, n: top.n, club: top.club, line: num(top.s[r[1]]).toLocaleString('en-US') + ' ' + r[3]});
    });
    if (you) {
      var size = D.TEAM[you.g], place = ranked(all, function (p) { return p.g === you.g; }, pts).indexOf(you);
      var first = (award.allPro || []).some(function (x) { return x.id === me; }) || (you.g === 'OL' || you.g === 'K') && place < size;
      if (first) mine.push({a: 'allpro1', r: 'WON', d: ''});
      else if (place < size * 2 + 1) mine.push({a: 'allpro2', r: 'WON', d: ''});
      if (ranked(all, function (p) { return p.g === you.g && p.club < 16 === you.club < 16; }, pts).indexOf(you) < D.BOWL[you.g] || first) mine.push({a: 'probowl', r: 'WON', d: ''});
    }
    return {rows: rows, mine: mine};
  }

  var Life = {estate: estate, quote: quote, buy: buy, sell: sell, sale: sale, payDown: payDown, addUpgrade: addUpgrade, upgradeCost: upgradeCost, houseWeek: houseWeek, askingPrice: askingPrice,
    homeBills: homeBills, equity: equity, residence: residence, upkeep: upkeep, mortgage: mortgage, rentIncome: rentIncome, paycheck: paycheck, risk: risk, injure: injure, heal: heal, hurts: hurts,
    gameDay: gameDay, birthday: birthday, rankFor: rankFor, compFor: compFor, starsFor: starsFor, composite: composite, classList: classList, recruitRank: recruitRank, measurables: measurables,
    grant: grant, legacyPoints: legacyPoints, draftBoost: draftBoost, awardBook: awardBook, schoolAwards: schoolAwards, collegeTrophies: collegeTrophies, smallTrophies: smallTrophies, proTrophies: proTrophies, proRaces: proRaces, ballots: ballots, PRO: PRO, noise: noise,
    use: function (builder, awards) { B = builder; A = awards; }};
  if (node) { module.exports = Life; return; }

  // ---- Game ------------------------------------------------------------------------------
  var C = root.RBC27Career, H = root.RBC27Journey, UI = root.RBC27UI, L = root.RBC27CareerLook, S = root.RBC27CareerSenior, Soc = root.RBC27CareerSocial, Dev = root.RBC27CareerDevelopment;
  B = root.RBC27CareerBuilder; A = root.RBC27Awards;
  if (!C || !H || !UI || !L || !S || !Soc || !Dev || !B || !A) { console.error('[LTB] life files missing'); return; }
  Object.assign(LTB, {life: Life, homeBills: homeBills, equity: equity, legacyPoints: legacyPoints, gameDay: gameDay});
  function guard(what, fn) { try { return fn(); } catch (e) { C.warn('LTB ' + what, e); } }
  function cash(n) { return (n < 0 ? '-$' : '$') + Math.abs(Math.round(num(n))).toLocaleString('en-US'); }
  function brief(n) { n = num(n); return n >= 1e6 ? '$' + (Math.round(n / 1e4) / 100) + 'M' : '$' + Math.round(n / 1000) + 'K'; }
  function poster(s) { return function (amount, label) { Soc.ledger(s, Math.round(amount), label); }; }
  function pointsTo(s) { return function (n) { var d = Dev.progress(s); d.points += n * 100; s.development = d; }; } // 100 XP for each point an award is worth
  function fullName(x) { return B.nameOf(x, 'fname') + ' ' + B.nameOf(x, 'lname'); }
  function average(s) { var z = s.season || {}; return num(z.rating) / Math.max(1, num(z.g)); }

  // Where you play and what homes cost there.
  function placeOf(x) {
    if (x.setup) return null;
    if (x.pro) {
      var club = x.pro.club >= 0 && root.RBC27Franchise.club(x.pro.club), city = club ? String(club.city).toUpperCase() : LTB.mem(x.s).city || 'DALLAS';
      LTB.mem(x.s).city = city;
      return {city: city, index: D.CITY[city] || .9, pro: true};
    }
    var team = !x.preview && x.m.gmlmyteam, name = team && C.exists(team) ? C.get(team, 'name') : 'TEST COLLEGE', state = team && C.exists(team) ? String(C.get(team, 'state') || '').trim().toUpperCase() : '';
    return {city: String(name).toUpperCase(), index: D.STATE_PRICE[state] || .75, pro: false};
  }
  function incomeOf(x) {
    if (x.pro) return x.pro.club >= 0 ? paycheck(num(x.pro.salary) * 1e6 / 18, placeOf(x).city, LTB.deals && LTB.deals.fee(x.s)).net : 0;
    var d = x.j.social || {}, school = LTB.mem(x.s).nil; // a year of school NIL, spread over the season
    return (school ? num(school.pay) / 26 : 0) + sum(x.s.deals || [], function (c) { return num(c.weeks) > 1 ? c.pay : 0; }) + sum(d.contracts || [], function (c) { return c.pay; });
  }
  Life.payday = function (x, gross) {
    var city = placeOf(x).city, p = paycheck(gross, city, LTB.deals && LTB.deals.fee(x.s)), post = poster(x.s);
    post(p.gross, 'GAME CHECK WEEK ' + x.pro.week); post(-p.tax, D.NO_TAX.indexOf(city) >= 0 ? 'FEDERAL TAX' : 'TAXES'); if (p.agent) post(-p.agent, 'AGENT FEE');
  };
  Life.placeOf = placeOf;

  function announce(x, title, detail) {
    var l = LTB.mem(x.s);
    (l.fresh = l.fresh || []).push(title);
    guard('news', function () { if (H.news && !x.setup) H.news(x, title, detail || ''); });
  }
  function collect(x, mine, year, level) {
    function weight(w) { return D.AWARDS[w.a][1] * (w.r === 'FINALIST' ? .3 : 1); }
    // The biggest goes in last, so it sits on top of the case.
    mine.filter(function (w) { return D.AWARDS[w.a]; }).sort(function (a, b) { return weight(a) - weight(b); }).forEach(function (w) {
      var p = weight(w);
      grant(x.s, w.a, w.r, year, w.d, pointsTo(x.s));
      if (w.r !== 'FINALIST' && D.BONUS[w.a] && level === 'pro') poster(x.s)(D.BONUS[w.a] * clamp(num(LTB.mem(x.s).inc) || 1, 1, 3), 'BONUS ' + D.AWARDS[w.a][0]);
      guard('fame', function () { Soc.effect(x, {fans: Math.round(p * 600), clout: Math.ceil(p / 2), belief: 3}); });
      announce(x, D.AWARDS[w.a][0] + (w.r === 'FINALIST' ? ' FINALIST' : ''), fullName(x) + (w.r === 'FINALIST' ? ' was a finalist.' : ' takes it home.') + (w.d ? '\n' + w.d : ''));
    });
  }
  function keepWinners(s, key, rows) {
    var win = awardBook(s).win;
    win[key] = rows.map(function (r) { return [r.a, r.n, r.uid != null ? r.uid : r.club, r.school || '', r.line || '', r.me ? 1 : 0]; });
    ['c', 'n'].forEach(function (t) { var old = Object.keys(win).filter(function (k) { return k[0] === t; }).sort(function (a, b) { return a.slice(1) - b.slice(1); }); while (old.length > 2) delete win[old.shift()]; });
  }

  // College stats as the awards file reads them, plus linemen and kickers,
  // who have no box score: their ratings stand in for the scouts' eye.
  function readCollege(x) {
    var m = x.m, input = A.read(m), me = Number(m.gmlmyteam_id), name = fullName(x), conf = {}, players = [], year = Number(m.gmlyear);
    for (var i = 0; i < root.ds_list_size(m.gmlteamlist); i++) {
      var t = root.ds_list_find_value(m.gmlteamlist, i), uid = C.exists(t) ? Number(C.get(t, 'uid')) : -1;
      if (!input.teams[uid]) continue;
      conf[uid] = Number(C.get(t, 'conference'));
      if (uid === me) continue;
      (root.rb_dynasty_from_team(t) || []).forEach(function (p) {
        if (p && (p.pos === 'OL' || p.pos === 'K')) players.push({n: p.name, uid: uid, pos: p.pos, senior: p.age >= 21, fr: p.age <= 18,
          score: 60 + (num(p.rbStrength) + num(p.rbSkill) * 1.4 + num(p.rbStamina) * .4) + 8 * noise([p.id, year].join())});
      });
    }
    input.players.forEach(function (p) {
      var mine = Number(p.uid) === me && p.n === name;
      if (GROUP[p.pos] === 'OL' || GROUP[p.pos] === 'K') { if (!mine) return; }
      players.push({n: p.n, uid: p.uid, pos: p.pos, s: p.s, fr: p.fr, senior: p.age >= 21, me: mine, line: A.statLine(p),
        score: mine && (x.pos === 'OL' || x.pos === 'K') ? 52 + average(x.s) * 3.1 + (B.grade(x.s) - 70) * .3 : null});
    });
    players.forEach(function (p) {
      var r = input.records[p.uid] || {w: 0, l: 0};
      p.school = input.teams[p.uid].n; p.conf = conf[p.uid]; p.win = r.w + r.l ? r.w / (r.w + r.l) : .5;
    });
    return {players: players, heisman: A.watch(input).heisman, tier: input.teams[me] ? 1 : 0};
  }
  // For the League tab: everybody in every college race, best first.
  Life.collegeField = function (x) { var r = readCollege(x), v = collegeTrophies(r.players, r.heisman); return {best: v.best, worth: v.worth, tier: r.tier}; };
  Life.proPlayers = proPlayers;
  var races = {key: '', rows: []};
  function collegeRace(x) {
    var key = x.key + x.m.gmlmyteam_id;
    if (races.key !== key) { var r = readCollege(x); races = {key: key, rows: collegeTrophies(r.players, r.heisman).rows}; }
    return races.rows;
  }
  function yearName(x) { return 'YEAR ' + x.m.gmlyear; }
  function collegeVote(x) {
    if (x.preview || x.pro || x.p == null) return;
    // The base game means to lock its Heisman vote at the week change after the
    // conference title games, but that listener never runs. Ask for last week.
    if (Number(x.m.gmlweek) > 1) A.season(x.m, Number(x.m.gmlweek) - 1);
    var book = awardBook(x.s), year = Number(x.m.gmlyear), key = 'c' + year, vote = (A.history(x.m) || {})[year];
    if (vote && !book.done[key]) {
      book.done[key] = 1;
      var r = readCollege(x), won = collegeTrophies(r.players, vote.heisman ? [vote.heisman].concat(r.heisman.filter(function (h) { return h.n !== vote.heisman.n; })) : r.heisman);
      var mine = won.mine;
      if (!r.tier) mine = smallTrophies(guard('tier', function () { return Number(root.gml_Script_s_get_subdivision(x.m, x.m, x.m.gmlmyteam)); }) || 2, GROUP[x.pos], average(x.s), num((x.s.season || {}).g), year === num(x.s.enrollmentYear || 1));
      else if (num((x.s.season || {}).g) < 6) mine = [];
      keepWinners(x.s, key, won.rows);
      collect(x, mine, yearName(x), 'college');
    }
    // Rings: the game's own list of champions, [year, conference or -level, school...].
    guard('titles', function () {
      root.RBC27PastChampions.entries().forEach(function (e) {
        var id = 't' + e[0] + ':' + e[1];
        if (book.done[id] || Number(e[0]) < num(x.s.enrollmentYear || 1) || Number(e[0]) !== year || Number(e[2]) !== Number(x.m.gmlmyteam_id)) return;
        book.done[id] = 1;
        collect(x, [{a: Number(e[1]) < 0 ? 'natl' : 'confring', r: 'WON'}], yearName(x), 'college');
      });
    });
  }
  function proPlayers() {
    var st = root.RBC27ProLeague.state(), out = [], drafted = {};
    (st && st.picks || []).forEach(function (k) { drafted[k[2]] = 1; });
    (st && st.teams || []).forEach(function (team, club) { team.forEach(function (p) { out.push({id: p.id, n: p.name, club: club, pos: p.pos, s: p.seasonStats || {}, ovr: p.ovr, age: p.age, rookie: !!drafted[p.id] || p.rbCareerRookieYear === st.year}); }); });
    return out;
  }
  function proVote(x) {
    var q = x.pro;
    if (x.preview || !q || !q.player) return;
    var l = LTB.mem(x.s), book = awardBook(x.s), st = root.RBC27ProLeague.state(), label = 'NFL ' + (x.j.proYear || 1);
    if (q.award && !book.done['n' + q.year]) {
      book.done['n' + q.year] = 1;
      var players = proPlayers(), r = proTrophies(players, q.award, q.player.id), mine = num((q.player.stats || {}).games) >= 6 ? r.mine : [];
      var rank = ranked(players, function (p) { return GROUP[p.pos] === GROUP[q.player.pos]; }, function (p) { return p.ovr; }).findIndex(function (p) { return p.id === q.player.id; });
      if (l.majorYear === q.year - 1 && rank >= 0 && rank < 12 && mine.length) mine.push({a: 'cpoy', r: 'WON', d: 'Back from injury'});
      if (num((x.j.social || {}).rep) >= 85 && num(x.j.proYear) >= 3 && !book.list.some(function (e) { return e.a === 'wpmoy'; })) mine.push({a: 'wpmoy', r: 'WON', d: 'For your work off the field'});
      keepWinners(x.s, 'n' + q.year, r.rows);
      collect(x, mine, label, 'pro');
    }
    var final = st && (st.phase !== 'season' || st.week > 22) && (st.weeks[21] || [])[0];
    if (final && Number.isFinite(final.h) && Number.isFinite(final.a) && !book.done['s' + q.year]) {
      book.done['s' + q.year] = 1;
      if (q.club >= 0 && (final.h > final.a ? final.home : final.away) === q.club) {
        var rings = [{a: 'superbowl', r: 'WON', d: Math.max(final.h, final.a) + '-' + Math.min(final.h, final.a)}];
        if (proRating(x) >= 11) rings.push({a: 'sbmvp', r: 'WON', d: ''});
        collect(x, rings, label, 'pro');
      }
    }
  }
  // Grade the last pro game from its real stat line, like a college game.
  function proRating(x) {
    var last = x.pro && x.pro.player && x.pro.player.last;
    if (!last || !num(last.games)) return 0;
    // The league only names a lineup in season, so trust the box score after the final.
    if (x.pos === 'OL' || x.pos === 'K') return x.pro.player.start || x.pro.finished ? clamp(5 + (B.grade(x.s) - 70) / 4, 4, 13) : 4;
    return S.performance(S.statLine(x.pos, function (k) { return last[k.slice(5)]; }));
  }
  Life.proRating = proRating;
  Life.proWeek = function (x) {
    if (x && LTB.sync) guard('progress', function () { LTB.sync(x); }); guard('pro awards', function () { proVote(x); }); };

  // ---- High school: rank, injuries and honors each week --------------------------------------
  function recruiting(h) {
    var l = LTB.mem(h), rec = l.rec || (l.rec = {seed: Math.floor(Math.random() * 1e9), hist: []}), High = root.LTBHigh;
    var st = root.RBC27CareerRecruit && root.RBC27CareerRecruit.state(), games = st && st.games || [], week = st ? num(st.week) : 0;
    var year = st && st.hsYear != null ? st.hsYear : High ? High.of(h).year : 3, weeks = (h.schedule || []).length || 10, n = release(year, week, weeks);
    var avg = games.length ? sum(games, function (g) { return g.g; }) / games.length : 8;
    var schools = st ? (st.pool || []).concat(st.rows || []).filter(function (r) { return r.level > 0 && r.stars >= 3.5; }).sort(function (a, b) { return b.stars - a.stars || a.uid - b.uid; }).map(function (r) { return r.name; }).slice(0, 40) : [];
    var state = h.school && h.school.stateCode || '', pos = B.positions[h.position] ? h.position : 'QB';
    // Scouts rate the player he will be, not the boy he is.
    var behind = num(st && st.behind), star = clamp(Math.round(num(st && st.stars || h.stars) || 3), 1, 5), adult = clamp(num(st && st.ability || h.ability || h.stars) + behind, star - .49, star + .49);
    if (n && rec.n !== n) {
      var target = composite(adult, B.grade(h) + behind * 10, avg), comp = rec.n && rec.comp ? rerate(rec.comp, target, n) : target;
      rec.comp = clamp(comp, D.STARS[star], D.STARS[star + 1] - (star < 5 ? .0002 : 0));
      rec.n = n; rec.fresh = true;
    }
    var list = classList(rec.seed, n, schools, year === 3 ? week : year === 2 ? week / 4 : 0), rank = recruitRank(list, rec.comp || composite(adult, B.grade(h) + behind * 10, avg), pos, state);
    rank.wait = !n;
    if (n && rec.fresh) {
      delete rec.fresh;
      rec.hist = rec.hist.filter(function (v) { return v[0] < 100 ? false : v[0] !== 100 + n; }).concat([[100 + n, rank.nat, rank.pos, rank.st, rank.comp]]).slice(-8);
    }
    var next = RELEASES.find(function (r) { return year < r[0] || year === r[0] && week < (r[1] === 10 ? weeks : r[1]); });
    return {rec: rec, rank: rank, list: list, week: week, avg: avg, state: state, pos: pos, games: games.length, n: n, year: year,
      next: next ? (next[0] === year ? 'WEEK ' + (next[1] === 10 ? weeks : next[1]) : next[1] === 10 ? 'END OF ' + ['FR', 'SO', 'JR', 'SR'][next[0]] + ' YEAR' : ['FR', 'SO', 'JR', 'SR'][next[0]] + ' YEAR') : 'FINAL'};
  }
  Life.recruiting = recruiting;
  Life.services = services;
  // Is a new list out this week? (S.week asks before it moves a star.)
  Life.rankRelease = function (st, k) { var y = st.hsYear == null ? 3 : st.hsYear, w = num(st.week), last = num(k && k.crSrWeeks) || 10; return release(y, w, last) > release(y, w - 1, last); };
  // An underclassman's season ends: honors for varsity players.
  Life.highSeason = function (h, st) {
    var High = root.LTBHigh, a = High.of(h), book = awardBook(h), key = 'hs' + a.year;
    if (a.squad < 2 || book.done[key]) return;
    book.done[key] = 1;
    var r = recruiting(h), keep = ['allregion', 'allstate', 'maxpreps'];
    collect({s: h, setup: true, j: h.journey, m: C.master(), p: null}, schoolAwards(r.rank, r.avg, r.pos, r.games).filter(function (v) { return keep.indexOf(v) >= 0; }).map(function (v) { return {a: v, r: 'WON', d: ''}; }), High.CLASS[a.year], 'hs');
  };
  var weekly = S.week;
  S.week = function (st, k) {
    var report = weekly.apply(this, arguments), h = root.global && root.global.rbCareerHS;
    if (h && C.fullAllowed()) guard('recruiting week', function () {
      heal(h, Math.random());
      injure(h, Math.random(), Math.random(), Math.random());
      var r = recruiting(h), book = awardBook(h);
      if (!st.under && st.week >= num(k && k.crSrWeeks) && !book.done.hs) {
        book.done.hs = 1;
        r.rec.final = r.rank; r.rec.state = r.state;
        collect({s: h, setup: true, j: h.journey, m: C.master(), p: null}, schoolAwards(r.rank, r.avg, r.pos, r.games).map(function (a) { return {a: a, r: 'WON', d: ''}; }), 'SENIOR', 'hs');
      }
    });
    return report;
  };
  // College and pro games roll for an injury as they finish.
  LTB.afterGame = function (s, kind) {
    if (kind === 'hs') return;
    guard('injury', function () { injure(s, Math.random(), Math.random(), Math.random()); });
  };

  // ---- Every new week in college and the pros ------------------------------------------------
  H.week('ltb.life', function (x) {
    if (x.setup) return;
    var l = LTB.mem(x.s), place = placeOf(x), post = poster(x.s);
    if (x.pro) {
      var age = num(x.pro.age);
      if (age && l.age && age > l.age) { var lost = birthday(x.s, age); if (lost) announce(x, 'FATHER TIME', 'Turning ' + age + ' cost you ' + lost + (lost === 1 ? ' point' : ' points') + ' of speed and burst.'); }
      if (age) l.age = age;
    }
    var i = l.injury;
    if (i && i.fresh) {
      if (x.pro && i.total >= 12) l.majorYear = x.pro.year;
      announce(x, i.name, 'Doctors expect ' + i.weeks + (i.weeks === 1 ? ' week.' : ' weeks.') + ' Open PLAYER, then HEALTH.');
    }
    var after = heal(x.s, Math.random());
    if (after === 'CLEARED') announce(x, 'CLEARED TO PLAY', 'The trainers signed off. You are back to full strength.');
    if (after === 'SETBACK') announce(x, 'NO PROGRESS', 'Playing on the ' + i.name + ' cost you a week of healing.');
    var w = houseWeek(x.s, place, post), e = estate(x.s), home = homeIn(e);
    if (w.sp) pointsTo(x.s)(w.sp);
    if (Object.keys(w.perk).length) Soc.effect(x, w.perk);
    w.notes.forEach(function (n) { announce(x, n[0], n[1]); });
    if (home && !residence(e, place) && !home.rent && e.told !== place.city) { e.told = place.city; announce(x, 'TIME TO MOVE', 'You play in ' + place.city + ' now. Sell or rent out your home in ' + home.city + '.'); }
    guard('college awards', function () { collegeVote(x); });
    guard('pro awards', function () { proVote(x); });
  });

  // ---- Screens -----------------------------------------------------------------------------------
  var ui = H.ui, text = ui.text, box = ui.box, bar = ui.bar, gold = ui.gold, green = ui.green, muted = ui.muted, RED = '#ff9a93', INK = 'var(--j-ink,#211930)', STRIP = 'var(--j-strip,#372a50)';
  function art(kind, x, y, w, h) {
    return '<svg aria-hidden="true" viewBox="0 0 48 30" preserveAspectRatio="none" shape-rendering="crispEdges" style="position:absolute;pointer-events:none;' + UI.at(x, y, w, h) + '">' +
      D.ART[kind].map(function (r) { return '<rect x="' + r[0] + '" y="' + r[1] + '" width="' + r[2] + '" height="' + r[3] + '" fill="' + r[4] + '"/>'; }).join('') + '</svg>';
  }
  function row(label, value, x, y, w, color) { return text(label, x, y, w * .58, 14, 8, muted) + text(value, x + w * .45, y, w * .55, 14, 8, color || '#fff', 'right'); }
  var PERK = {stress: 'stress', joy: 'joy', family: 'family', team: 'team', fans: 'fans', focus: 'focus', drive: 'drive', belief: 'confidence'};
  function perks(p) { var t = Object.keys(p || {}).map(function (k) { return (p[k] > 0 ? '+' : '') + p[k] + ' ' + PERK[k]; }).join(', '); return t ? t + ' a week' : 'No weekly effect'; }
  function freshToast(x) {
    var l = LTB.mem(x.s);
    if (!l.fresh || !l.fresh.length) return;
    H.toast(l.fresh.length === 1 ? l.fresh[0] : l.fresh[0] + '   +' + (l.fresh.length - 1) + ' MORE');
    l.fresh = [];
  }
  Life.freshToast = freshToast;
  function pager(f, key, pages, page, x) {
    return pages < 2 ? '' : H.button('<', x, 237, 32, 29, function () { f[key] = (page + pages - 1) % pages; }, 'j-tab') + text((page + 1) + ' / ' + pages, x + 33, 237, 44, 29, 8, muted, 'center') +
      H.button('>', x + 78, 237, 32, 29, function () { f[key] = (page + 1) % pages; }, 'j-tab');
  }
  function tabState(f, reset) { return {get tab() { return f.tab || 0; }, set tab(v) { f.tab = v; f.page = 0; if (reset) reset(); }}; }

  H.page('homes', function (x) {
    var s = x.s, f = H.frame();
    if (x.setup) return {title: 'REAL ESTATE', extra: box(10, 40, 460, 180, INK) + art('suburban', 30, 62, 200, 125) + text('LIVING AT HOME', 246, 70, 214, 22, 11, gold) +
      ui.para('You stay with your family until you sign with a college. Then you can rent near campus, and buy once the NIL money comes in.', 246, 98, 214, 6, 8, '#fff', 15)};
    var e = estate(s), place = placeOf(x), names = ['MY HOMES', 'FOR SALE', place.pro ? 'VACATION' : 'RENT'], tab = f.tab || 0, out = L.tabs(names, 10, 33, 306, tabState(f));
    out += box(320, 33, 150, 27) + text('CREDIT ' + e.credit, 326, 33, 138, 14, 8, e.credit >= 700 ? green : e.credit >= M.minCredit ? gold : RED) + text(cash(s.money) + ' CASH', 326, 46, 138, 12, 7, muted);
    if (tab === 0) {
      if (!e.homes.length) {
        var lease = place.pro ? {name: 'TEAM HOTEL', art: 'dorm', cost: 0, text: 'The club covers it'} : D.RENTALS[e.lease] || D.RENTALS.dorm;
        out += box(10, 64, 460, 167, INK) + art(lease.art, 18, 72, 210, 131) + text('YOU LIVE IN A', 242, 78, 220, 14, 8, muted) + text(lease.name, 242, 92, 220, 22, 12, gold) +
          text(lease.cost ? cash(lease.cost) + ' A WEEK' : lease.text, 242, 116, 220, 14, 8, '#fff') +
          ui.para('Owning builds wealth. Homes change in value and can be rented out.', 242, 136, 218, 3, 8, muted, 14) +
          H.button('HOMES FOR SALE', 242, 190, 218, 32, function () { f.tab = 1; }, 'j-primary') + text(place.city, 18, 206, 210, 18, 9, '#fff', 'center');
        return {title: 'REAL ESTATE', extra: out, footer: text('MARKET: ' + place.city, 152, 237, 316, 29, 8, muted, 'right')};
      }
      var at = clamp(f.home || 0, 0, e.homes.length - 1), h = e.homes[at], k = D.HOMES[h.kind], here = residence(e, place) === h, gain = h.value - h.price;
      out += box(10, 64, 192, 167, INK) + art(k.art, 14, 68, 184, 112) + text(k.name + (h.ups.length ? '  +' + h.ups.length : ''), 14, 182, 184, 16, 10, gold, 'center') + text(h.city, 14, 198, 184, 13, 8, '#fff', 'center') +
        text(here ? 'YOU LIVE HERE' : h.rent ? 'RENTED OUT' : k.stage === 'vacation' ? 'VACATION HOME' : 'EMPTY', 14, 213, 184, 14, 8, here || h.rent ? green : muted, 'center');
      out += box(206, 64, 264, 111, INK) + row('VALUE', cash(h.value) + ' (' + (gain >= 0 ? '+' : '') + Math.round(gain / h.price * 1000) / 10 + '%)', 214, 67, 248, gain >= 0 ? green : RED) + row('YOU OWE', cash(h.loan), 214, 82, 248) +
        row('IF SOLD TODAY', cash(sale(h)), 214, 97, 248, gold) + row('MORTGAGE A WEEK', h.loan ? cash(mortgage(h)) + ' AT ' + h.rate + '%' : 'PAID OFF', 214, 112, 248) + row('TAX + UPKEEP A WEEK', cash(upkeep(h)), 214, 127, 248) +
        row(h.rent ? 'RENT COMING IN' : 'COULD RENT FOR', cash(rentIncome(h)), 214, 142, 248, h.rent ? green : muted) + text(h.miss ? h.miss + ' MISSED ' + (h.miss === 1 ? 'PAYMENT' : 'PAYMENTS') : perks(k.perk), 214, 158, 248, 13, 7, h.miss ? RED : green);
      var canLive = k.stage !== 'vacation' && h.city === place.city;
      out += H.button(here ? 'LIVING HERE' : 'LIVE HERE', 206, 179, 130, 25, canLive && !here ? function () { e.live = h.id; h.rent = false; H.toast('MOVED IN'); } : null, 'j-tab') +
        H.button(h.rent ? 'STOP RENTING' : 'RENT OUT', 340, 179, 130, 25, function () { h.rent = !h.rent; if (h.rent && e.live === h.id) e.live = ''; H.toast(h.rent ? 'TENANTS MOVE IN' : 'TENANTS MOVED OUT'); }, 'j-tab') +
        H.button('UPGRADES', 206, 207, 86, 24, function () { H.open('homeUpgrades'); H.frame().homeId = h.id; H.refresh(); }, 'j-primary') +
        H.button('PAY LOAN', 296, 207, 86, 24, h.loan && num(s.money) >= 1000 ? function () { H.open('homeLoan'); H.frame().homeId = h.id; H.refresh(); } : null, 'j-tab') +
        H.button(f.selling === h.id ? 'CONFIRM' : 'SELL', 386, 207, 84, 24, function () {
          if (f.selling !== h.id) { f.selling = h.id; H.toast('SELL FOR ' + cash(sale(h)) + ' AFTER FEES AND LOAN?'); return; }
          f.selling = null;
          H.toast(sell(s, h, poster(s)) ? 'SOLD' : 'YOU OWE MORE THAN IT IS WORTH');
        }, f.selling === h.id ? 'j-primary' : 'j-flat');
      return {title: 'REAL ESTATE', extra: out, footer: pager(f, 'home', e.homes.length, at, 152) + text('ALL HOUSING ' + cash(homeBills(s)) + ' A WEEK', 270, 237, 200, 29, 8, muted, 'right')};
    }
    if (tab === 2 && !place.pro) {
      Object.keys(D.RENTALS).forEach(function (id, i) {
        var r = D.RENTALS[id], on = e.lease === id && !homeIn(e), l = 10 + 232 * (i % 2), y = 64 + 85 * Math.floor(i / 2);
        out += H.button(ui.cell(art(r.art, 5, 6, 96, 60) + text(r.name, 108, 8, 114, 16, 9, gold) + text(r.cost ? cash(r.cost) + ' A WEEK' : 'FREE', 108, 26, 114, 14, 8, r.cost > num(s.money) ? RED : '#fff') +
          text(r.text, 108, 42, 114, 12, 7, muted) + text(perks(r.perk), 6, 67, 216, 11, 7, green)), l, y, 228, 81, function () { e.lease = id; e.live = ''; H.toast('MOVED TO ' + r.name); }, on ? 'j-selected' : 'j-tab', true, {'aria-label': r.name});
      });
      return {title: 'REAL ESTATE', extra: out, footer: text(homeIn(e) ? 'You live in a home you own. Renting moves you out.' : 'Rent comes out each week.', 152, 237, 316, 29, 8, muted, 'right')};
    }
    var stage = tab === 2 ? 'vacation' : place.pro ? 'pro' : 'college', ids = Object.keys(D.HOMES).filter(function (id) { return D.HOMES[id].stage === stage; });
    var pages = Math.ceil(ids.length / 6), page = clamp(f.page || 0, 0, pages - 1), year = x.pro ? 'n' + x.pro.year : x.m.gmlyear;
    ids.slice(page * 6, page * 6 + 6).forEach(function (id, i) {
      var k = D.HOMES[id], price = askingPrice(id, place, year), l = 10 + 155 * (i % 3), y = 64 + 85 * Math.floor(i / 3);
      out += H.button(ui.cell(art(k.art, 4, 5, 78, 49) + text(brief(price), 86, 6, 60, 15, 10, num(s.money) >= price * .1 ? green : gold) + text(k.beds + ' BED', 86, 23, 60, 11, 7) + text(k.baths + ' BATH', 86, 34, 60, 11, 7) +
        text(k.sqft.toLocaleString('en-US') + ' SQ FT', 86, 45, 60, 11, 7, muted) + text(k.name, 4, 56, 142, 12, 8, '#fff') + text(perks(k.perk), 4, 68, 142, 10, 6, green)),
      l, y, 151, 81, function () { H.open('homeDetail'); H.frame().kind = id; H.refresh(); }, 'j-tab', true, {'aria-label': k.name});
    });
    return {title: 'REAL ESTATE', extra: out, footer: pager(f, 'page', pages, page, 152) + text(stage === 'vacation' ? 'Vacation homes help you unwind anywhere.' : place.city + ' MARKET', 266, 237, 204, 29, 8, muted, 'right')};
  });
  H.page('homeDetail', function (x) {
    var f = H.frame(), s = x.s, place = placeOf(x), k = D.HOMES[f.kind] || D.HOMES[place && place.pro ? 'condo' : 'studio'];
    if (!place) return {title: 'REAL ESTATE', extra: ''};
    var vacation = k.stage === 'vacation', price = askingPrice(k.id, place, x.pro ? 'n' + x.pro.year : x.m.gmlyear), pick = f.down == null ? 1 : f.down, downs = [.1, .2, 1];
    var income = incomeOf(x), q = quote(s, price, downs[pick], income, vacation);
    var out = box(10, 34, 206, 197, INK) + art(k.art, 14, 38, 198, 122) + text(k.name, 14, 163, 198, 18, 11, gold, 'center') + text(k.city || place.city, 14, 181, 198, 13, 8, '#fff', 'center') +
      text(k.beds + ' BED   ' + k.baths + ' BATH   ' + k.sqft.toLocaleString('en-US') + ' SQ FT', 14, 196, 198, 13, 8, muted, 'center') + text(perks(k.perk), 14, 212, 198, 13, 7, green, 'center');
    ['10% DOWN', '20% DOWN', 'CASH'].forEach(function (n, i) { out += H.button(n, 220 + i * 84, 34, 82, 27, function () { f.down = i; }, pick === i ? 'j-selected' : 'j-tab'); });
    out += box(220, 65, 250, 166, INK) + row('PRICE', cash(price), 228, 69, 234) + row('DOWN PAYMENT', cash(q.down), 228, 85, 234) + row('CLOSING COSTS', cash(q.closing), 228, 101, 234) +
      row('LOAN', q.loan ? cash(q.loan) + ' AT ' + q.rate + '%' : 'NONE', 228, 117, 234) + row('MORTGAGE A WEEK', cash(q.pay), 228, 133, 234) + row('TAX + UPKEEP A WEEK', cash(q.upkeep), 228, 149, 234) +
      box(228, 166, 234, 1, 'var(--j-rule,#796093)') + row('YOUR CREDIT SCORE', estate(s).credit, 228, 170, 234, estate(s).credit >= 700 ? green : gold) +
      row('HOUSING / INCOME', q.loan ? Math.min(999, Math.round(q.debt * 100)) + '% OF ' + Math.round(M.maxDebt * 100) + '%' : 'NO LOAN', 228, 186, 234, q.loan && q.debt > M.maxDebt ? RED : green) +
      row(q.after < 0 ? 'SHORT BY' : 'CASH LEFT', cash(Math.abs(q.after)), 228, 202, 234, q.after < 0 ? RED : gold) + text('Income counted: ' + cash(income) + ' a week', 228, 217, 234, 11, 7, muted);
    return {title: 'BUY A HOME', extra: out, footer: H.button(q.why || 'BUY THIS HOME', 220, 237, 250, 29, q.why ? null : function () {
      var h = buy(s, k.id, place, q, poster(s));
      if (!h) return H.toast('SALE FELL THROUGH');
      if (!x.preview) H.news(x, 'NEW ' + k.name, fullName(x) + ' closes on a home in ' + h.city + '.');
      H.back(); var g = H.frame(); g.tab = 0; g.home = estate(s).homes.length - 1; H.refresh(); H.toast('CONGRATULATIONS, HOMEOWNER!');
    }, 'j-primary')};
  });
  H.page('homeUpgrades', function (x) {
    var f = H.frame(), s = x.s, e = estate(s), h = e.homes.find(function (v) { return v.id === f.homeId; }), ids = Object.keys(D.UPGRADES), id = ids.indexOf(f.pick) >= 0 ? f.pick : ids[0], out = '';
    if (!h) return {title: 'UPGRADES', extra: text('No home selected.', 10, 110, 460, 20, 9, muted, 'center')};
    ids.forEach(function (key, i) {
      var u = D.UPGRADES[key], own = h.ups.indexOf(key) >= 0, cost = upgradeCost(h, key), l = 10 + 232 * (i % 2), y = 34 + 41 * Math.floor(i / 2);
      out += H.button(ui.cell(text(u.name, 8, 4, 128, 15, 9, own ? green : '#fff') + text(own ? 'BUILT' : cash(cost), 130, 4, 90, 15, 8, own ? green : num(s.money) >= cost ? gold : RED, 'right') + text(u.text, 8, 20, 212, 13, 8, muted)),
        l, y, 228, 38, function () { f.pick = key; }, key === id ? 'j-selected' : 'j-tab', true, {'aria-label': u.name});
    });
    var cost = upgradeCost(h, id), built = h.ups.indexOf(id) >= 0;
    out += box(10, 200, 460, 31, '#413059') + text(D.HOMES[h.kind].name + ' IN ' + h.city, 18, 201, 300, 15, 8, gold) + text('Perks apply while you live here. Adds ' + cash(cost * .7) + ' to the value.', 18, 215, 444, 14, 8, '#fff') + text(cash(s.money), 330, 201, 132, 15, 8, green, 'right');
    return {title: 'HOME UPGRADES', extra: out, footer: H.button(built ? 'BUILT' : num(s.money) < cost ? 'NEED ' + cash(cost) : 'BUILD FOR ' + cash(cost), 260, 237, 210, 29, !built && num(s.money) >= cost ? function () {
      if (addUpgrade(s, h, id, poster(s))) H.toast(D.UPGRADES[id].name + ' BUILT');
    } : null, 'j-primary')};
  });
  H.page('homeLoan', function (x) {
    var f = H.frame(), s = x.s, h = estate(s).homes.find(function (v) { return v.id === f.homeId; });
    if (!h) return {title: 'PAY LOAN', extra: text('No loan selected.', 10, 110, 460, 20, 9, muted, 'center')};
    var k = D.HOMES[h.kind], out = box(10, 34, 206, 197, INK) + art(k.art, 14, 38, 198, 122) + text(k.name, 14, 165, 198, 18, 11, gold, 'center') + text(h.city, 14, 184, 198, 14, 8, '#fff', 'center') +
      box(220, 34, 250, 80, INK) + row('YOU OWE', cash(h.loan), 228, 40, 234) + row('RATE', h.rate + '%', 228, 57, 234) + row('PAYMENT A WEEK', cash(mortgage(h)), 228, 74, 234) + row('CASH', cash(s.money), 228, 91, 234, green);
    [.1, .25, .5, 1].forEach(function (share, i) {
      var amount = Math.ceil(h.loan * share), ok = h.loan > 0 && num(s.money) >= amount;
      out += H.button((share === 1 ? 'PAY IT OFF   ' : 'PAY ' + share * 100 + '%   ') + cash(amount), 220, 118 + i * 29, 250, 26, ok ? function () { payDown(s, h, amount, poster(s)); H.toast(h.loan ? 'PAID ' + cash(amount) : 'THE HOUSE IS YOURS'); } : null, share === 1 ? 'j-primary' : 'j-tab');
    });
    return {title: 'PAY LOAN', extra: out};
  });

  // ---- Awards screen ----------------------------------------------------------------------------
  H.page('trophies', function (x) {
    var s = x.s, f = H.frame(), book = awardBook(s), names = x.setup ? ['MY CASE', 'HOW TO WIN'] : x.pro ? ['MY CASE', 'NFL', 'COLLEGE'] : ['MY CASE', 'THIS SEASON', 'LAST SEASON'], tab = Math.min(f.tab || 0, names.length - 1);
    var out = L.tabs(names, 10, 33, 330, tabState(f)), won = book.list.filter(function (e) { return e.r !== 'FINALIST'; }).length, rows = [], note = '';
    out += box(344, 33, 126, 27) + text(won + (won === 1 ? ' AWARD' : ' AWARDS'), 350, 33, 114, 14, 8, gold) + text('LEGACY +' + legacyPoints(s), 350, 46, 114, 12, 7, green);
    if (tab === 0) {
      rows = book.list.map(function (e) { return {title: (D.AWARDS[e.a] || [e.a])[0], left: e.y, right: e.r === 'FINALIST' ? 'FINALIST' : e.d || 'WON', me: e.r !== 'FINALIST', icon: e.r === 'FINALIST' ? 'medals' : 'cup'}; });
      note = 'Awards pay XP, badge boosts and fame.';
    } else if (x.setup) {
      rows = ['gatorade', 'usarmy', 'maxpreps', 'mrfootball', 'gatstate', 'allstate', 'allregion'].map(function (id, i) {
        return {title: D.AWARDS[id][0], left: ['Be the #1 recruit in the country', 'Finish in the national top 100', 'Top 75 with a strong season', 'Be #1 in your state', 'Top 2 in your state, great season', 'Top 12 in your state or a huge season', 'Average a 7.5 game rating'][i], right: '', icon: 'star_b'};
      });
      note = 'Voted on after your final game.';
    } else {
      var pro = x.pro && tab === 1, keys = Object.keys(book.win).filter(function (k) { return k[0] === (pro ? 'n' : 'c'); }).sort(function (a, b) { return b.slice(1) - a.slice(1); });
      var now = pro ? 'n' + x.pro.year : 'c' + x.m.gmlyear, key = x.pro ? keys[0] : tab === 1 ? book.win[now] ? now : '' : keys.filter(function (k) { return k !== now; })[0];
      if (key) rows = book.win[key].map(function (r) { return {title: D.AWARDS[r[0]][0], left: r[1], right: r[4] || r[3], uid: r[2], pro: pro, me: !!r[5]}; });
      else if (!x.preview && !x.pro && tab === 1 && x.m.gmlweek >= 4) rows = (guard('race', function () { return collegeRace(x); }) || []).map(function (r) { return {title: D.AWARDS[r.a][0], left: r.n, right: r.line || r.school, uid: r.uid, me: r.me}; });
      note = key ? 'WINNERS' : 'IF THE VOTE WERE TODAY';
      if (!rows.length) note = pro ? 'NFL awards are voted on after week 18.' : tab === 2 || x.pro ? 'Winners from your last college season appear here.' : 'The race starts in week 4.';
    }
    var pages = Math.max(1, Math.ceil(rows.length / 6)), page = clamp(f.page || 0, 0, pages - 1);
    if (!rows.length) out += box(10, 64, 460, 167, INK) + ui.sprite('cup', 218, 84, 44) + text(tab ? 'NO VOTES YET' : 'YOUR CASE IS EMPTY', 20, 140, 440, 22, 11, gold, 'center') + text(tab ? note : 'Win games and put up numbers. The voters are watching.', 20, 166, 440, 16, 8, muted, 'center');
    rows.slice(page * 6, page * 6 + 6).forEach(function (r, i) {
      var y = 64 + 28 * i;
      out += box(10, y, 460, 26, r.me && tab ? '#594073' : i % 2 ? STRIP : INK) + (r.uid != null && r.uid >= 0 ? ui.logo(r.uid, 14, y + 2, 22, !!r.pro) : ui.sprite(r.icon || 'cup', 16, y + 4, 18)) + text(r.title, 42, y + 1, 420, 14, 9, r.me ? gold : '#fff') +
        text(r.left, 42, y + 14, r.right ? 150 : 420, 11, 7, r.me && tab ? green : muted) + text(r.right, 196, y + 14, 268, 11, 7, r.right === 'FINALIST' ? muted : green, 'right');
    });
    return {title: x.setup ? 'HIGH SCHOOL HONORS' : 'AWARDS', extra: out, footer: pager(f, 'page', pages, page, 152) + (!x.setup && !x.pro && tab === 1 ? H.button('HEISMAN RACE', 340, 237, 130, 29, function () { H.open('awards'); }, 'j-primary') : text(note, 266, 237, 204, 29, 7, muted, 'right'))};
  });

  // ---- Rankings ------------------------------------------------------------------------------------
  function list(rows, f, head, me) {
    var pages = Math.max(1, Math.ceil(rows.length / 7)), at = rows.findIndex(function (r) { return r.me; }), page = clamp(f.page == null ? Math.floor(Math.max(0, at) / 7) : f.page, 0, pages - 1), out = '';
    head.forEach(function (h) { out += text(h[0], h[1], 63, h[2], 11, 7, muted, h[3]); });
    rows.slice(page * 7, page * 7 + 7).forEach(function (r, i) {
      var y = 75 + 22.4 * i;
      out += box(152, y, 318, 21, r.me ? '#594073' : i % 2 ? STRIP : INK);
      r.cells.forEach(function (c, j) { out += text(c, head[j][1], y, head[j][2], 21, 8, r.me ? gold : j ? '#fff' : muted, head[j][3]); });
      if (r.logo != null) out += ui.logo(r.logo, 440, y + 1, 19, r.pro);
      if (r.go) out += H.button(ui.cell(''), 152, y, 318, 21, r.go, 'j-quiet', true, {'aria-label': r.cells[1] + ' stats'});
    });
    return {html: out, foot: pager(f, 'page', pages, page, 152) + (at >= 0 ? H.button('FIND ME', 266, 237, 90, 29, function () { f.page = Math.floor(at / 7); }, 'j-tab') : me ? text(me, 266, 237, 204, 29, 8, gold, 'right') : '')};
  }
  function tile(label, value, x, y, w, color) { return box(x, y, w, 30, STRIP) + text(label, x, y + 3, w, 10, 6, muted, 'center') + text(value, x, y + 12, w, 16, 11, color || '#fff', 'center'); }
  function card(x, lines, r) {
    var m = measurables(r);
    return box(10, 33, 138, 198, INK) + ui.portrait(x, 14, 36, 50) + text(fullName(x), 66, 40, 78, 14, 9, '#fff') + text(x.pos + '  ' + (x.pro && num(x.pro.rating) || B.grade(x.s)) + ' OVR', 66, 55, 78, 12, 8, gold) + lines +
      [['40', m.forty], ['SHUT', m.shuttle], ['VERT', m.vertical], ['BENCH', m.bench]].map(function (v, i) {
        var l = 15 + 66 * (i % 2), y = 182 + 14 * Math.floor(i / 2);
        return text(v[0], l, y, 34, 11, 7, muted) + text(v[1], l + 32, y, 30, 11, 7, '#fff', 'right');
      }).join('') +
      text(B.sizeText(B.build(x.s)), 12, 212, 134, 13, 7, muted, 'center');
  }
  function starRow(n, x, y) { var out = ''; for (var i = 0; i < 5; i++) out += '<div aria-hidden="true" style="position:absolute;pointer-events:none;' + UI.at(x + i * 13, y, 12, 12) + ';color:' + (i < n ? gold : '#59486b') + ';font-size:' + UI.gp(12) + ';line-height:1">&#9733;</div>'; return out; }
  // Draft-eligible college players on real rosters, best first.
  var boards = {key: '', rows: []};
  function draftBoard(x) {
    var key = x.m.gmlyear + ':' + x.m.gmlweek;
    if (boards.key === key) return boards.rows;
    var rows = [], me = Number(x.m.gmlmyteam_id);
    for (var i = 0; i < root.ds_list_size(x.m.gmlteamlist); i++) {
      var t = root.ds_list_find_value(x.m.gmlteamlist, i), uid = C.exists(t) ? Number(C.get(t, 'uid')) : -1;
      if (uid < 32 || uid === me) continue;
      (root.rb_dynasty_from_team(t) || []).forEach(function (p) {
        if (!p || p.age < 20 || !GROUP[p.pos]) return;
        var g = GROUP[p.pos], made = p.stats && g !== 'OL' && g !== 'K' ? production(p.pos, p.stats) / GOOD[g] * Math.min(1, num(x.m.gmlweek) / 12) : 0;
        rows.push({n: p.name, pos: p.pos, uid: uid, score: num(p.stars) * 8 + (num(p.rbSpeed) + num(p.rbStrength) + num(p.rbSkill) * 1.6 + num(p.rbStamina) * .5) * .9 + Math.min(1.3, made) * 9 + ({QB: 5, DL: 2, OL: 2, WR: 1, DB: 1, K: -25}[g] || 0) + 3 * noise(p.id)});
      });
    }
    rows.sort(function (a, b) { return b.score - a.score; });
    boards = {key: key, rows: rows.slice(0, 224)};
    return boards.rows;
  }
  // Teams stack their boards slowly: a week moves you at most about half a round.
  function boardSpot(x, target) {
    if (x.preview) return target;
    var l = LTB.mem(x.s), key = num(x.m.gmlyear) * 100 + num(x.m.gmlweek), b = l.spot;
    if (!b || !b.at) return (l.spot = {key: key, at: target}).at;
    if (b.key !== key) { b.at = Math.max(1, Math.round(b.at + clamp((target - b.at) * .3, -16, 16))); b.key = key; }
    return b.at;
  }
  H.page('rankings', function (x) {
    var s = x.s, f = H.frame(), l = LTB.mem(s), ratings = B.ratings(s), rec = l.rec, out, tab, rows, view;
    function move(now, before) { return before == null || before === now ? ['--', muted] : before > now ? ['UP ' + (before - now), green] : ['DOWN ' + (now - before), RED]; }
    if (x.setup) {
      var r = recruiting(s), k = r.rank, hist = r.rec.hist, last = hist.length > 1 ? hist[hist.length - 2] : null, m = move(k.nat, last && last[1]);
      tab = f.tab || 0;
      out = card(x, starRow(k.stars, 66, 69) + text('COMPOSITE', 16, 88, 60, 12, 7, muted) + text(k.wait ? '--' : k.comp.toFixed(4), 78, 88, 64, 12, 9, green, 'right') + tile('NATIONAL', k.wait ? 'NOT RANKED' : '#' + k.nat, 14, 103, 130, gold) + tile(r.pos, k.wait ? '--' : '#' + k.pos, 14, 136, 63) +
        tile(r.state || 'STATE', k.wait ? '--' : '#' + k.st, 81, 136, 63) + text(k.wait ? 'FIRST LIST: ' + r.next : (r.next === 'FINAL' ? 'FINAL' : 'NEXT: ' + r.next) + '   ' + (m[0] === '--' ? 'NO CHANGE' : m[0]), 14, 168, 130, 12, 7, k.wait ? gold : m[1], 'center'), ratings) + L.tabs(['NATIONAL', r.pos, r.state || 'STATE'], 152, 33, 318, {get tab() { return tab; }, set tab(v) { f.tab = v; f.page = null; }});
      var mine = {n: fullName(x), pos: r.pos, st: r.state, comp: k.comp, to: '', me: true}, st = root.RBC27CareerRecruit.state(), pledged = st && S.committed(st);
      if (pledged) mine.to = pledged.name;
      var all = r.list.filter(function (p) { return tab === 0 || (tab === 1 ? p.pos === r.pos : p.st === r.state); });
      if (k.nat <= CLASS && !k.wait) all = all.concat(mine).sort(function (a, b) { return b.comp - a.comp || (a.me ? -1 : 1); });
      rows = all.map(function (p, i) { return {me: p.me, cells: ['#' + (i + 1), p.n, p.pos, p.st, starsFor(p.comp) + '*', p.comp.toFixed(4), p.to || '--']}; });
      view = list(rows, f, [['#', 154, 26], ['PLAYER', 182, 92], ['POS', 276, 22], ['ST', 300, 18], ['', 320, 16], ['RATING', 338, 40], ['COMMITTED', 382, 86]], k.wait ? 'You are not ranked yet' : 'YOU ARE #' + [k.nat, k.pos, k.st][tab]);
      if (!k.wait) out += '';
      return {title: 'RECRUITING RANKINGS', extra: out + view.html, footer: view.foot};
    }
    if (x.pro) {
      var id = x.pro.player && x.pro.player.id, players = x.preview ? [] : proPlayers().filter(function (p) { return p.pos !== 'P' && p.pos !== 'K'; }).map(function (p) {
        var g = GROUP[p.pos], games = Math.max(1, num(p.s.games)), made = g && g !== 'OL' ? production(p.pos, p.s) / GOOD[g] * 17 / games : .8;
        return Object.assign(p, {score: p.ovr + clamp((made - .8) * 3, -1.5, 3) * Math.min(1, games / 17)});
      }).sort(function (a, b) { return b.score - a.score; });
      var place = players.findIndex(function (p) { return p.id === id; }) + 1, same = players.filter(function (p) { return GROUP[p.pos] === GROUP[x.pos]; }), spot = same.findIndex(function (p) { return p.id === id; }) + 1;
      tab = f.tab || 0;
      out = card(x, tile('NFL RANK', place ? '#' + place : '--', 14, 88, 130, gold) + tile(x.pos + ' RANK', spot ? '#' + spot : '--', 14, 121, 130) + text(place && place <= 100 ? 'TOP 100 PLAYER' : 'OUTSIDE THE TOP 100', 14, 156, 130, 14, 8, place && place <= 100 ? green : muted, 'center'), ratings) +
        L.tabs(['TOP 100', x.pos + ' RANKINGS'], 152, 33, 318, {get tab() { return tab; }, set tab(v) { f.tab = v; f.page = null; }});
      rows = (tab ? same.slice(0, 60) : players.slice(0, 100)).map(function (p, i) { return {me: p.id === id, go: function () { LTB.stats.openCard('n', p.id); }, logo: p.club, pro: true, cells: ['#' + (i + 1), p.n, p.pos, p.ovr + ' OVR', num(p.age) || '']}; });
      view = list(rows, f, [['#', 156, 30], ['PLAYER', 190, 120], ['POS', 314, 30], ['RATING', 346, 52], ['AGE', 402, 30]], tab ? spot && 'YOU ARE #' + spot : place && 'YOU ARE #' + place);
      return {title: 'NFL RANKINGS', extra: out + view.html, footer: view.foot};
    }
    var scout = guard('scouting', function () { return H.scouting(x); }) || {score: 50, round: 'UDFA'}, rank = boardSpot(x, Math.max(1, Math.round((92 - scout.score) / 5 * 32))), board = x.preview ? [] : guard('draft board', function () { return draftBoard(x); }) || [], old = rec && rec.final;
    tab = f.tab || 0;
    out = card(x, (old ? starRow(old.stars, 66, 69) : '') + tile('DRAFT RANK', rank <= 224 ? '#' + rank : 'UNRANKED', 14, 88, 130, gold) + tile('PROJECTION', scout.round, 14, 121, 130, green) +
      text(old ? 'HS: #' + old.nat + ' NATL   #' + old.pos + ' ' + x.pos : 'NO RECRUITING RECORD', 14, 156, 130, 13, 7, muted, 'center'), ratings) + L.tabs(['NFL DRAFT BOARD', x.pos + ' PROSPECTS'], 152, 33, 318, {get tab() { return tab; }, set tab(v) { f.tab = v; f.page = null; }});
    board = board.slice();
    if (rank <= 224 && board.length) board.splice(rank - 1, 0, {n: fullName(x), pos: x.pos, uid: Number(x.m.gmlmyteam_id), me: true});
    rows = board.map(function (p, i) { return {p: p, i: i}; }).filter(function (v) { return !tab || GROUP[v.p.pos] === GROUP[x.pos]; }).map(function (v) {
      return {me: v.p.me, logo: v.p.uid, cells: ['#' + (v.i + 1), v.p.n, v.p.pos, 'ROUND ' + Math.min(7, Math.ceil((v.i + 1) / 32))]};
    });
    view = list(rows, f, [['PICK', 156, 34], ['PLAYER', 194, 130], ['POS', 328, 34], ['PROJECTED', 364, 70]], rank <= 224 ? '' : 'Play well to get on the board');
    return {title: 'NFL DRAFT RANKINGS', extra: out + view.html, footer: view.foot};
  });

  // ---- Health ------------------------------------------------------------------------------------------
  H.page('health', function (x) {
    var s = x.s, l = LTB.mem(s), i = l.injury, r = B.ratings(s), fee = x.pro ? 5000 : 0, hit = hurts(s), out = box(10, 34, 270, 197, INK);
    if (i) {
      out += text('INJURED', 20, 40, 120, 14, 8, RED) + text(i.name, 20, 55, 250, 24, 14, '#fff') + text(i.weeks + (i.weeks === 1 ? ' WEEK' : ' WEEKS') + ' TO GO', 20, 82, 250, 15, 9, gold) + bar(20, 99, 250, 7, i.total - i.weeks, i.total, green) +
        text('ON GAME DAY', 20, 112, 250, 12, 7, muted) + ui.para(Object.keys(hit).map(function (k) { return hit[k] + ' ' + k.replace(/([A-Z])/g, ' $1').toLowerCase(); }).join(', '), 20, 125, 250, 3, 8, RED, 13);
      out += H.button(i.treated ? 'TREATED THIS WEEK' : 'TREATMENT   1 BLOCK' + (fee ? ' + ' + cash(fee) : ''), 20, 168, 250, 27, i.treated || num(s.money) < fee ? null : function () {
        if (!H.spend(1)) return;
        if (fee) poster(s)(-fee, 'TREATMENT');
        i.treated = true; i.boost = true; H.toast('ONE WEEK SOONER');
      }, 'j-primary') + (x.setup || x.pro || x.p == null ? text('You are playing through it.', 20, 199, 250, 26, 8, muted, 'center') : H.button(i.rest ? 'RESTING UNTIL CLEARED' : 'SIT OUT AND REST', 20, 199, 250, 27, i.rest ? null : function () {
        i.rest = true;
        C.set(x.p, 'condition', -i.weeks); C.set(x.p, 'injury_week', Number(x.m.gmlweek));
        H.toast('OUT ' + i.weeks + (i.weeks === 1 ? ' WEEK' : ' WEEKS'));
      }, 'j-tab'));
    } else out += ui.sprite('heart', 124, 56, 42) + text('HEALTHY', 20, 108, 250, 24, 14, green, 'center') + ui.para('Every game carries some risk. Playing hurt nearly doubles it. Durability brings it down.', 24, 140, 242, 4, 8, muted, 14);
    out += box(284, 34, 186, 74, INK) + row('DURABILITY', r.durability, 292, 40, 170) + row('RISK EACH GAME', Math.round(risk(s) * 1000) / 10 + '%', 292, 56, 170, gold) + row('AGE', x.pro ? x.pro.age : 17 + (x.setup ? 0 : 1 + Math.max(0, num(x.m.gmlyear) - num(s.enrollmentYear || 1))), 292, 72, 170) +
      row(x.pos + ' DECLINE STARTS', D.DECLINE[x.pos] || 32, 292, 88, 170, muted) + box(284, 112, 186, 119, INK) + text('INJURY HISTORY', 292, 115, 170, 14, 8, gold);
    (l.injuries || []).slice(0, 6).forEach(function (v, n) { out += text(v.name, 292, 131 + n * 16, 120, 14, 7, '#fff') + text(v.weeks + ' WK', 414, 131 + n * 16, 48, 14, 7, muted, 'right'); });
    if (!(l.injuries || []).length) out += text('Clean bill of health.', 292, 133, 170, 14, 8, muted);
    return {title: 'HEALTH', extra: out};
  });
})(typeof window !== 'undefined' ? window : null);
