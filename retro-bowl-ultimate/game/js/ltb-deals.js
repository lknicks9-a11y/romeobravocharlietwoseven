/* LTB Retro Bowl Mod: negotiating. Schools' NIL money in recruiting and every
 * college season, sponsors, NFL free agency and extensions all use the same
 * table: you name terms, they say yes, counter, or lose patience.
 *
 * Each side of the table has a number it will not go over (limit). You never
 * see it. A better agent gives a better read, a higher limit and more time,
 * and takes a bigger cut of NFL pay. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  function num(v) { v = Number(v); return Number.isFinite(v) ? v : 0; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var AGENTS = {
    self: {name: 'DO IT YOURSELF', fee: 0, push: 0, read: 0, time: -1, text: 'Keep every dollar. No help reading the room.'},
    family: {name: 'FAMILY FRIEND', fee: .01, push: .02, read: 0, time: 0, text: 'Cheap and loyal. Still learning the job.'},
    rep: {name: 'SOLID REP', fee: .03, push: .05, read: 1, time: 0, text: 'Knows roughly what they can pay.'},
    super: {name: 'SUPER AGENT', fee: .05, push: .12, read: 2, time: 1, fame: 60, text: 'Knows exactly how far to push.'}
  };
  // kind: school (dollars a year), brand (dollars a job), pro (millions a year).
  function start(o) {
    var a = AGENTS[o.agent] || AGENTS.rep;
    var limit = o.base * (1 + (o.kind === 'pro' ? .2 : .5) * clamp(num(o.leverage), 0, 1) + a.push);
    if (o.room != null) limit = Math.min(limit, o.room);
    limit = Math.max(limit, Math.min(o.base, o.room == null ? o.base : o.room));
    return {kind: o.kind, base: o.base, limit: limit, room: o.room == null ? null : o.room, age: num(o.age), left: Math.max(2, (o.patience || 4) + a.time), read: a.read, step: o.step || 1, them: null, said: '', noise: num(o.noise), done: ''};
  }
  // What an offer costs them, in the same unit as the limit.
  function value(t, o) {
    if (t.kind === 'school') return num(o.pay) + num(o.bonus);
    if (t.kind === 'brand') return num(o.pay);
    var y = Math.max(1, num(o.years)), v = num(o.pay) + num(o.bonus) / y + (num(o.inc) - 1) * Math.max(.4, t.base * .02);
    // Clubs like long deals with young players and hate them with old ones.
    var end = t.age + y;
    return v * (end > 33 ? 1 + .05 * (end - 33) : y >= 3 ? .97 : y === 1 ? 1.03 : 1);
  }
  function down(v, step) { return Math.max(step, Math.floor(v / step) * step); }
  // Their number: above what they opened with, below the most they would pay.
  function answer(t, o, rnd) {
    var to = Math.max(t.them ? value(t, t.them) : 0, Math.min(t.limit, t.base * .94 + (t.limit - t.base * .94) * (.35 + .4 * rnd)));
    var out = Object.assign({}, o, {bonus: 0, inc: 1, pay: t.step});
    out.pay = down(to, t.step);
    while (value(t, out) > t.limit + 1e-9 && out.pay > t.step) out.pay -= t.step;
    if (t.kind === 'pro' && out.pay > (t.room || 1e9)) out.pay = down(t.room, t.step);
    return out;
  }
  function propose(t, o, rnd) {
    var v = value(t, o);
    if (t.done) return t.done;
    if (v <= t.limit + 1e-9 && !(t.room != null && num(o.pay) > t.room)) { t.deal = Object.assign({}, o); return (t.done = 'yes'); }
    var over = v / t.limit - 1;
    t.left -= over > .35 ? 2 : 1;
    if (over > .35) t.limit = Math.max(Math.min(t.base * .94, t.limit), t.limit * .97);
    t.them = answer(t, o, rnd);
    if (t.left <= 0) { t.left = 0; t.last = true; t.said = 'final'; return 'final'; }
    t.said = over > .35 ? 'insulted' : over > .12 ? 'far' : 'close';
    return 'counter';
  }
  // What your agent thinks. Nobody helps you: no read. A solid rep can be a bit off.
  function read(t, o) {
    if (!t.read) return '';
    var v = value(t, o) * (t.read === 1 ? 1 + t.noise * .08 : 1), k = v / t.limit;
    return k <= .9 ? 'TOO LOW' : k <= 1 ? 'THEY SAY YES' : k <= 1.08 ? 'CLOSE' : k <= 1.35 ? 'A REACH' : 'THEY WALK';
  }
  var Deals = {AGENTS: AGENTS, start: start, value: value, propose: propose, read: read, answer: answer};
  if (node) { module.exports = Deals; return; }

  var LTB = root.LTB, H = root.RBC27Journey, C = root.RBC27Career, S = root.RBC27CareerSenior, Soc = root.RBC27CareerSocial, B = root.RBC27CareerBuilder;
  if (!LTB || !H || !C || !S || !Soc || !B) return;
  LTB.deals = Deals;
  var M = root.LTBMoney;
  var ui = H.ui, text = ui.text, box = ui.box, gold = ui.gold, green = ui.green, muted = ui.muted, RED = '#ff9a93', INK = 'var(--j-ink,#211930)', STRIP = 'var(--j-strip,#372a50)';
  function agentOf(s) { var l = LTB.mem(s), a = AGENTS[l.agent] ? l.agent : 'rep'; return a === 'super' && num(s.clout) < AGENTS.super.fame && !l.agentKept ? 'rep' : a; }
  Deals.fee = function (s) { return AGENTS[agentOf(s)].fee; };
  function cash(n) { return '$' + Math.round(num(n)).toLocaleString('en-US'); }
  function mil(n) { return '$' + num(n) + 'M'; }
  function show(t, n) { return t.kind === 'pro' ? mil(n) : cash(n); }

  // ---- The table ---------------------------------------------------------------------------
  // o: {title, who, logo, pro, note, talk, offer, save(deal), leave()}
  function sit(o) {
    if (H.current() !== 'talks') H.open('talks');
    var f = H.frame();
    f.o = o;
    f.mine = o.mine;
    H.refresh();
  }
  var WORDS = {close: ['WE ARE CLOSE.', 'Meet us at this number.'], far: ['THAT IS A LOT.', 'This is what we had in mind.'], insulted: ['ARE YOU SERIOUS?', 'Come back with a real number.'], final: ['FINAL OFFER.', 'Take it or leave it.']};
  H.page('talks', function (x) {
    var f = H.frame(), o = f.o, out;
    if (!o) return {title: 'NEGOTIATE', extra: box(10, 40, 460, 180, INK) + text('Nobody is at the table right now.', 20, 118, 440, 24, 9, muted, 'center')};
    var t = o.talk, m = f.mine, pro = t.kind === 'pro', w = WORDS[t.said];
    out = box(10, 34, 172, 197, INK) + (o.logo != null ? ui.logo(o.logo, 61, 40, 70, !!o.pro) : ui.sprite(o.icon || 'credit', 66, 45, 60)) + text(o.who, 14, 112, 164, 17, 10, gold, 'center') +
      text('PATIENCE', 22, 132, 60, 12, 7, muted) + ui.pips(t.left, 6, 92, 135, t.left > 1 ? gold : RED);
    out += box(16, 149, 160, 44, STRIP) + text(w ? w[0] : o.note || 'MAKE YOUR PITCH.', 20, 151, 152, 13, 8, t.said === 'insulted' || t.said === 'final' ? RED : '#fff', 'center') +
      text(t.them ? show(t, t.them.pay) + (pro ? ' A YEAR, ' + t.them.years + (t.them.years === 1 ? ' YEAR' : ' YEARS') : t.kind === 'brand' ? ' A JOB' : ' A YEAR') : 'First offer: ' + show(t, o.first), 20, 164, 152, 13, 8, green, 'center') +
      text(w ? w[1] : 'Pushy offers cost patience.', 20, 177, 152, 12, 7, muted, 'center');
    out += H.button('TAKE THEIR DEAL', 16, 199, 160, 28, function () { o.save(t.them || Object.assign({bonus: 0, inc: 1, years: m.years}, {pay: o.first})); }, t.last ? 'j-primary' : 'j-tab');
    function line(label, y, val, dec, inc, big) {
      var h = 33, z = box(190, y, 280, h, INK) + text(label, 197, y, 92, h, 8, muted), l = big ? 318 : 346, plus = big ? 411 : 441;
      if (big) z += H.button('-' + big[0], 290, y + 3, 27, 27, big[1], 'j-tab') + H.button('+' + big[0], 441, y + 3, 27, 27, big[2], 'j-tab');
      return z + H.button('-', l, y + 3, 25, 27, dec, 'j-tab') + text(val, l + 27, y, plus - l - 29, h, 11, '#fff', 'center') + H.button('+', plus, y + 3, big ? 25 : 27, 27, inc, 'j-tab');
    }
    function step(k, d, lo, hi) { var to = clamp(num(m[k]) + d, lo, hi); return t.last || to === m[k] ? null : function () { m[k] = to; }; }
    var y0 = 34;
    if (pro) {
      out += line('YEARS', y0, m.years, step('years', -1, 1, 4), step('years', 1, 1, 4)) + line('PAY A YEAR', y0 + 36, mil(m.pay), step('pay', -1, 1, 99), step('pay', 1, 1, 99), [5, step('pay', -5, 1, 99), step('pay', 5, 1, 99)]) +
        line('SIGNING BONUS', y0 + 72, mil(m.bonus), step('bonus', -1, 0, 60), step('bonus', 1, 0, 60)) + line('AWARD BONUS', y0 + 108, 'x' + m.inc, step('inc', -1, 1, 3), step('inc', 1, 1, 3));
    } else {
      var s1 = t.step, s2 = s1 * 5;
      out += line(t.kind === 'brand' ? 'PAY A JOB' : 'PAY A YEAR', y0, cash(m.pay), step('pay', -s1, s1, 1e7), step('pay', s1, s1, 1e7), ['5', step('pay', -s2, s1, 1e7), step('pay', s2, s1, 1e7)]);
      if (t.kind === 'school') out += line('SIGNING BONUS', y0 + 36, cash(m.bonus), step('bonus', -s1, 0, 5e6), step('bonus', s1, 0, 5e6));
      out += box(190, y0 + 74, 280, 64, INK) + (o.like ? text('YOUR GOING RATE', 197, y0 + 78, 110, 14, 8, muted) + text(M.short(o.like[0]) + ' TO ' + M.short(o.like[1]), 312, y0 + 78, 150, 14, 9, gold, 'right') : '') + ui.para(t.kind === 'school' ? 'Paid in full when each season starts. A bonus is paid once, the day you sign.' : 'You still do the job every week. Two misses end the deal.', 197, y0 + (o.like ? 95 : 80), 266, o.like ? 3 : 4, 8, muted, 13);
    }
    var r = read(t, m), total = pro ? 'TOTAL ' + mil(m.pay * m.years + m.bonus) + ' OVER ' + m.years + (m.years === 1 ? ' YEAR' : ' YEARS') : t.kind === 'school' ? 'YEAR ONE PAYS ' + cash(m.pay + m.bonus) : '';
    out += box(190, 178, 280, 18, STRIP) + text(total, 196, 178, 170, 18, 8, gold) + text(t.last ? 'NO MORE OFFERS' : r || (total ? 'NO READ' : ''), 366, 178, 98, 18, 8, r === 'THEY SAY YES' || r === 'TOO LOW' ? green : r === 'CLOSE' ? gold : r ? RED : muted, 'right');
    out += H.button(t.last ? 'WALK AWAY' : 'MAKE THE OFFER', 190, 199, 280, 32, t.last ? function () { o.leave ? o.leave() : H.back(); } : function () {
      var said = propose(t, m, Math.random());
      if (said === 'yes') { o.save(t.deal); return; }
      if (said === 'final') H.toast(o.who + ' will not go any further.');
    }, t.last ? 'j-tab' : 'j-primary');
    return {title: o.title, extra: out, footer: (x.setup ? '' : H.button('AGENT', 150, 237, 70, 29, function () { H.open('agents'); }, 'j-tab')) + (t.kind === 'school' ? H.button('GOING RATES', x.setup ? 150 : 224, 237, 100, 29, function () { H.open('nilMarket'); }, 'j-tab') : '') + text('AGENT: ' + AGENTS[agentOf(x.s)].name, 330, 237, 140, 29, 8, muted, 'right')};
  });
  H.page('agents', function (x) {
    var out = '', now = agentOf(x.s), l = LTB.mem(x.s);
    Object.keys(AGENTS).forEach(function (id, i) {
      var a = AGENTS[id], left = 10 + 232 * (i % 2), y = 34 + 100 * Math.floor(i / 2), ok = !a.fame || num(x.s.clout) >= a.fame;
      out += H.button(ui.cell(text(a.name, 8, 6, 150, 16, 10, now === id ? gold : '#fff') + text(Math.round(a.fee * 100) + '% FEE', 158, 6, 62, 16, 8, green, 'right') + ui.para(a.text, 8, 26, 212, 2, 8, '#fff', 13) +
        text(['NO READ ON THEIR LIMIT', 'GOOD READ ON THEIR LIMIT', 'KNOWS THEIR LIMIT'][a.read], 8, 56, 212, 12, 7, gold) + text((a.push ? '+' + Math.round(a.push * 100) + '% ON EVERY DEAL' : 'NO EXTRA MONEY') + (a.time ? a.time > 0 ? '   MORE TIME' : '   LESS TIME' : ''), 8, 69, 212, 12, 7, muted) +
        text(ok ? '' : 'NEEDS ' + a.fame + ' FAME', 8, 82, 212, 11, 7, RED)), left, y, 228, 97, ok ? function () { l.agent = id; H.toast(now === id ? a.name + ' stays.' : 'You hired ' + a.name + '.'); } : null, now === id ? 'j-selected' : 'j-tab', true, {'aria-label': a.name});
    });
    return {title: 'YOUR AGENT', extra: out, footer: text('The fee comes out of NFL pay.', 152, 237, 318, 29, 8, muted, 'right')};
  });

  // ---- Schools ------------------------------------------------------------------------------
  function schoolDeal(x, base, leverage, info, done) {
    base = Math.max(100, base);
    var step = M.stepFor(base), t = start({kind: 'school', base: base, leverage: leverage, agent: agentOf(x.s), step: step, noise: Math.random() * 2 - 1}), like = M.range(base);
    sit({title: 'NIL TALKS', who: info.name, logo: info.uid, talk: t, first: base, like: like, mine: {pay: Math.round(base * 1.15 / step) * step, bonus: 0}, save: function (d) { done(d); }, leave: function () { done(null); }});
  }
  // From the recruiting board, before you sign. h: the high school senior.
  Deals.recruit = function (h, row, st) {
    var x = H.context(), k = C.knobs(), base = S.nil(Object.assign({}, row, {nilX: 1}), st, k), others = st.rows.filter(function (r) { return r.offer && r !== row; }).length;
    schoolDeal(x, base, num(row.interest) / 100 * .5 + Math.min(4, others) / 4 * .35 + (num(st.stars) >= 4 ? .15 : 0), row, function (d) {
      row.talked = true;
      if (d) { row.nilX = d.pay / base; row.bonus = d.bonus || 0; }
      else row.interest = Math.max(0, num(row.interest) - 6);
      H.close();
      if (root.RBC27CareerRecruit) root.RBC27CareerRecruit.reopen(d ? row.name + ' WILL PAY ' + cash(d.pay) + ' A YEAR' + (d.bonus ? ' + ' + cash(d.bonus) + ' TO SIGN' : '') + '.' : row.name + ' DID NOT MOVE. THE FIRST OFFER STANDS.');
    });
  };
  // College start: the offer on the table before you begin.
  Deals.schoolTalk = function (x, c) {
    if (c.talked) return H.toast(c.name + ' has made its final offer.');
    schoolDeal(x, c.offer.nil, .3 + .1 * num(x.s.stars), c, function (d) {
      c.talked = true;
      if (d) { c.nil = d.pay; c.bonus = d.bonus || 0; H.toast(cash(d.pay) + ' A YEAR' + (d.bonus ? ' + ' + cash(d.bonus) + ' TO SIGN' : '')); }
      H.back();
    });
  };
  // Every college year: what the season you just had is worth.
  function worth(x) {
    var s = x.s, stars = num((root.RBC27CareerOffers.programStars(x.m) || {})[x.m.gmlmyteam_id]) || 2.5, last = s.season && s.season.g >= 4 ? s.season : (s.seasons || []).slice(-1)[0], avg = last ? num(last.rating) / Math.max(1, num(last.g)) : 7;
    var wins = LTB.life.awardBook(s).list.filter(function (e) { return /^YEAR/.test(e.y) && e.r !== 'FINALIST'; }).length;
    var play = clamp((avg - 7) / 5, -.4, 1), level = 3;
    try { level = root.RBC27Conferences.level(Number(C.get(x.m.gmlmyteam, 'conference')), Number(x.m.gmlmyteam_id)); } catch (_) {}
    var starter = !!last || num((s.season || {}).g) > 0, base = M.player({pos: x.pos, ovr: B.grade(s), program: stars, level: level, starter: starter, extra: .25 * play + Math.min(.5, wins * .06)});
    // A big recruit is paid for what he will be.
    if (!(s.seasons || []).length) base = Math.max(base, M.recruit({pos: x.pos, stars: num(s.initialStars || s.stars) || 3, program: stars, level: level, uid: x.m.gmlmyteam_id}));
    return {base: Math.max(100, M.round(base)), leverage: clamp(.35 + play * .4 + num(s.clout) / 250, 0, 1), avg: avg, wins: wins};
  }
  function myDeal(x) { var name = String(C.get(x.m.gmlmyteam, 'name') || '').toUpperCase() + ' COLLECTIVE'; return {name: name, now: LTB.mem(x.s).nil}; }
  // A school deal: one amount a year for as long as you stay.
  Deals.signSchool = function (s, name, pay) { if (pay > 0) LTB.mem(s).nil = {v: 2, brand: name + ' COLLECTIVE', pay: pay, paid: 0}; else delete LTB.mem(s).nil; };
  // Deals signed before the going rates were real get brought up to them, once.
  function raise(x) {
    var d = LTB.mem(x.s).nil;
    if (!d || d.v || x.pro || x.setup || x.preview) return;
    d.v = 2;
    var fair = worth(x).base;
    if (fair <= d.pay * 1.2) return;
    if (d.paid === num(x.m.gmlyear)) { Soc.ledger(x.s, fair - num(d.got || d.pay), 'NIL RAISED TO MARKET'); d.got = fair; H.toast('YOUR NIL WENT UP TO ' + M.short(fair) + ' A YEAR'); }
    if (H.news) H.news(x, 'NIL RAISE', d.brand + ' now pays the going rate: ' + cash(fair) + ' a year.');
    d.pay = fair;
  }
  // Pay this year's money once. A raise in the same year pays the difference.
  Deals.payYear = function (x) {
    raise(x);
    var year = num(x.m.gmlyear), old = !x.pro && (x.s.deals || []).find(function (q) { return / COLLECTIVE$/.test(q.brand); });
    // An older save was paid by the week: pay out what is left and carry on by the year.
    if (old && !x.setup && !x.preview) {
      x.s.deals = x.s.deals.filter(function (q) { return q !== old; });
      LTB.mem(x.s).nil = {brand: old.brand, pay: Math.max(500, Math.round(old.pay * 12 / 500) * 500), paid: year, got: old.pay * 12};
      Soc.ledger(x.s, old.pay * num(old.weeks), 'REST OF THIS YEAR\'S NIL');
    }
    var d = LTB.mem(x.s).nil;
    if (!d || x.pro || x.setup || x.preview || !year || d.paid === year) return;
    d.paid = year; d.got = d.pay;
    Soc.ledger(x.s, d.pay, 'NIL FOR YEAR ' + year);
    if (H.news) H.news(x, 'NIL PAY DAY', d.brand + ' paid ' + cash(d.pay) + ' for the year.');
    H.toast('NIL PAY DAY   +' + cash(d.pay));
  };
  H.page('schoolNil', function (x) {
    if (x.preview || x.setup || x.pro) return {title: 'SCHOOL NIL', extra: box(10, 40, 460, 180, INK) + text(x.pro ? 'NIL money ends when you turn pro.' : 'Opens in college.', 20, 118, 440, 24, 9, muted, 'center')};
    var s = x.s, l = LTB.mem(s), d = myDeal(x), v = worth(x), year = num(x.m.gmlyear), used = l.nilYear === year, team = ui.team(x);
    var out = box(10, 34, 172, 197, INK) + ui.logo(team.uid, 56, 44, 80) + text(d.name, 14, 132, 164, 24, 9, gold, 'center') + text(d.now ? M.short(d.now.pay) + ' A YEAR' : 'NO DEAL', 14, 162, 164, 20, 12, d.now ? green : muted, 'center') +
      text(d.now ? 'Paid when each season starts.' : 'Ask them for one.', 14, 184, 164, 14, 8, '#fff', 'center');
    out += box(190, 34, 280, 118, INK) + text('WHAT YOU BRING', 198, 38, 264, 14, 8, gold);
    [['OVERALL', B.grade(s)], ['GAME RATING', v.avg.toFixed(1)], ['FAME', Math.round(num(s.clout))], ['AWARDS WON', v.wins], ['GOING RATE', cash(v.base) + ' A YEAR']].forEach(function (r, i) { out += text(r[0], 198, 56 + i * 18, 130, 16, 8, muted) + text(r[1], 330, 56 + i * 18, 132, 16, 9, i === 4 ? green : '#fff', 'right'); });
    out += H.button(used ? 'TALKS ARE OVER THIS YEAR' : d.now ? 'ASK FOR MORE' : 'START TALKS', 190, 158, 280, 34, used ? null : function () {
      l.nilYear = year;
      schoolDeal(x, Math.max(v.base, d.now ? d.now.pay : 0), v.leverage, {name: team.name.toUpperCase(), uid: team.uid}, function (deal) {
        if (deal) {
          var got = d.now && d.now.paid === year ? num(d.now.got) : 0;
          l.nil = {v: 2, brand: d.name, pay: deal.pay, paid: got ? year : 0, got: Math.max(got, deal.pay)};
          if (got && deal.pay > got) Soc.ledger(s, deal.pay - got, 'NIL RAISE');
          Deals.payYear(x);
          if (deal.bonus) Soc.ledger(s, deal.bonus, 'NIL SIGNING BONUS');
          if (H.news) H.news(x, 'NEW NIL DEAL', d.name + ' pays ' + cash(deal.pay) + ' a year.');
        }
        H.back();
        H.toast(deal ? 'SIGNED FOR ' + cash(deal.pay) + ' A YEAR' : 'NO NEW DEAL. YOUR OLD ONE STANDS.');
      });
    }, 'j-primary') + H.button('YOUR AGENT', 190, 198, 137, 33, function () { H.open('agents'); }, 'j-tab') + H.button('SPONSORS', 333, 198, 137, 33, function () { H.open('nil'); }, 'j-tab');
    return {title: 'SCHOOL NIL', extra: out, footer: H.button('GOING RATES', 150, 237, 110, 29, function () { H.open('nilMarket'); }, 'j-tab') + text('One round of talks each season.', 266, 237, 204, 29, 8, muted, 'right')};
  });
  // What the market pays: recruits by stars, starters by position, and you.
  H.page('nilMarket', function (x) {
    var pos = B.positions[x.s.position] ? x.s.position : 'QB', out = box(10, 34, 226, 197, INK) + text('RECRUITS   ' + pos, 18, 38, 120, 14, 8, gold) + text('A YEAR', 140, 38, 88, 14, 7, muted, 'right');
    [[5, 'FIVE STAR'], [4, 'FOUR STAR'], [3, 'THREE STAR'], [2, 'TWO STAR']].forEach(function (r, i) {
      var top = M.recruit({pos: pos, stars: r[0], rating: r[0] === 5 ? 5 : r[0] + .45, program: 4.8, level: 3, uid: 14}), mid = M.recruit({pos: pos, stars: r[0], rating: r[0] - .3, program: 3.2, level: 3, uid: 14}), y = 56 + i * 21;
      out += box(14, y, 218, 19, i % 2 ? INK : STRIP) + text(r[1], 20, y, 90, 19, 8) + text(M.short(M.round(mid)) + ' TO ' + M.short(M.round(top)), 108, y, 118, 19, 8, green, 'right');
    });
    out += text('BY WHERE YOU PLAY', 18, 144, 210, 14, 8, gold);
    [['NATIONAL POWER', 4.8], ['TOP 40 PROGRAM', 3.9], ['SMALLER SCHOOL', 2.4]].forEach(function (r, i) { var y = 160 + i * 21; out += box(14, y, 218, 19, i % 2 ? INK : STRIP) + text(r[0], 20, y, 118, 19, 8) + text('x' + M.pockets(r[1], 3), 150, y, 76, 19, 8, '#fff', 'right'); });
    out += box(244, 34, 226, 197, INK) + text('COLLEGE STARTERS', 252, 38, 130, 14, 8, gold) + text('80 OVR     90 OVR', 368, 38, 94, 14, 7, muted, 'right');
    ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'DB', 'S'].forEach(function (p, i) {
      var y = 54 + i * 19, a = M.player({pos: p, ovr: 80, program: 4, level: 3}), b = M.player({pos: p, ovr: 90, program: 4, level: 3});
      out += box(248, y, 218, 17, p === pos ? '#225046' : i % 2 ? INK : STRIP) + text(p, 254, y, 40, 17, 8, p === pos ? gold : '#fff') + text(M.short(M.round(a)), 330, y, 62, 17, 8, green, 'right') + text(M.short(M.round(b)), 398, y, 62, 17, 8, green, 'right');
    });
    return {title: 'NIL GOING RATES', extra: out, footer: text('Based on 2026 revenue sharing and NIL reporting.', 152, 237, 318, 29, 8, muted, 'right')};
  });
  // Sponsors: the quote is only their first number.
  Deals.brandTalk = function (x, d, name, pay, icon) {
    if (d.haggle && d.haggle.n === name && d.haggle.key === x.key) return H.toast(name + ' already gave you its best.');
    var step = pay >= 20000 ? 1000 : pay >= 2000 ? 50 : 5, t = start({kind: 'brand', base: pay, leverage: clamp(num(x.s.clout) / 130, 0, 1), agent: agentOf(x.s), patience: 3, step: step, noise: Math.random() * 2 - 1});
    sit({title: 'SPONSOR TALKS', who: name, icon: icon, talk: t, first: pay, mine: {pay: Math.round(pay * 1.15 / step) * step}, save: function (deal) { d.haggle = {n: name, key: x.key, pay: Math.round(deal.pay)}; H.back(); H.toast(name + ' will pay ' + cash(deal.pay) + '. Sign to lock it in.'); }, leave: function () { d.haggle = {n: name, key: x.key, pay: pay}; H.back(); }});
  };

  // ---- NFL ------------------------------------------------------------------------------------
  Deals.canExtend = function (x) { var q = x.pro; return !!(q && !x.preview && q.player && q.club >= 0 && !q.retired && q.years <= 1 && LTB.mem(x.s).talkYear !== q.year + (q.finished ? .5 : 0)); };
  // club: a free agency suitor, or your own club for an extension.
  Deals.proTalk = function (x, club) {
    var q = x.pro, L = root.RBC27ProLeague, l = LTB.mem(x.s), own = q.club === club, info = L.careerMarket(x.m, club);
    if (!info || info.room < 1) return H.toast('No cap space for a deal right now.');
    var fame = LTB.life.awardBook(x.s).list.filter(function (e) { return ['mvp', 'opoy', 'dpoy', 'allpro1', 'superbowl', 'sbmvp', 'probowl'].indexOf(e.a) >= 0 && e.r !== 'FINALIST' && num(String(e.y).replace(/\D/g, '')) >= num(x.j.proYear) - 1; }).length;
    var leverage = clamp(.15 + clamp(info.gap / 15, 0, 1) * .4 + Math.min(.35, fame * .09) + (own ? 0 : Math.min(3, (q.offers || []).length) * .06), 0, 1);
    var base = Math.max(1, Math.min(info.market, info.room)), t = start({kind: 'pro', base: base, leverage: leverage, room: info.room, agent: agentOf(x.s), age: num(q.age), noise: Math.random() * 2 - 1}), first = Math.max(1, Math.round(base * .92));
    if (own) l.talkYear = q.year + (q.finished ? .5 : 0);
    sit({title: own ? 'CONTRACT EXTENSION' : 'CONTRACT TALKS', who: L.team(club).toUpperCase(), logo: club, pro: true, talk: t, first: first, note: info.gap >= 0 ? 'WE WANT YOU TO START.' : 'WE HAVE A SPOT FOR YOU.',
      mine: {years: num(q.age) >= 32 ? 2 : 3, pay: Math.max(1, Math.round(base * 1.08)), bonus: 0, inc: 1}, save: function (d) {
        var years = d.years + (own && !q.finished ? Math.max(0, q.years) : 0);
        try { if (!L.careerDeal(x.m, club, {salary: d.pay, years: Math.min(6, years)})) return H.toast('The league did not approve that deal.'); }
        catch (e) { C.warn('contract talks', e); return H.toast('Could not save that contract.'); }
        l.inc = d.inc || 1;
        if (d.bonus) {
          var cut = LTB.life.paycheck(d.bonus * 1e6, LTB.life.placeOf(x).city, Deals.fee(x.s));
          Soc.ledger(x.s, cut.gross, 'SIGNING BONUS'); Soc.ledger(x.s, -cut.tax, 'TAX ON BONUS'); if (cut.agent) Soc.ledger(x.s, -cut.agent, 'AGENT FEE');
          x.j.proEarnings = num(x.j.proEarnings) + cut.gross;
        }
        H.news(x, own ? 'EXTENDED' : 'SIGNED', L.team(club) + ': ' + d.years + (d.years === 1 ? ' year, ' : ' years, ') + mil(d.pay) + ' a year' + (d.bonus ? ' and ' + mil(d.bonus) + ' to sign' : '') + '.');
        H.save(); H.home('pros'); H.toast('SIGNED   ' + mil(d.pay) + ' x ' + d.years);
      }, leave: function () { H.back(); H.toast('No deal with ' + L.team(club) + '.'); }});
  };
})(typeof window !== 'undefined' ? window : globalThis);
