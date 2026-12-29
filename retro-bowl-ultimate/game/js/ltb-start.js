/* LTB Retro Bowl Mod: start My Career in high school, college or the NFL.
 *
 * High school is the original road. College skips the senior season: you pick
 * a school and a class year and join its roster. The NFL start plays the
 * draft for real right away, and can send you to the club you want. Older
 * starts bring more skill points, a higher level and past college seasons.
 *
 * While creating, the choice is kept on the player (s.start, s.college,
 * s.club, s.year); it moves to journey.start when the career begins. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var CLASS = ['FRESHMAN', 'SOPHOMORE', 'JUNIOR', 'SENIOR'];
  // Skill points, badge points and player level for each start.
  // The rest of an older player's edge is a slightly higher base rating.
  var High = node ? require('./ltb-high.js') : root.LTBHigh;
  var KIT = {hs: High.KIT, college: [[70, 1, 2], [90, 2, 3], [110, 3, 4], [130, 4, 5]], nfl: [[150, 6, 6]]};
  // Overall before skill points, by recruit stars: a true freshman at a college, a rookie in the NFL.
  var RATED = {college: [0, 50, 56, 62, 68, 73], nfl: [0, 57, 61, 66, 71, 76]}, YEARLY = 3.5;
  function mode(s) { return KIT[s.start] ? s.start : 'hs'; }
  function kit(s) { var list = KIT[mode(s)]; return list[Math.max(0, Math.min(list.length - 1, Number(s.year) || 0))]; }
  // The class year the player is in: freshman 0 to senior 3.
  function years(s) { return mode(s) === 'nfl' ? 3 : Math.max(0, Math.min(3, Number(s.year) || 0)); }
  // Where a new player's ratings start: young in high school, on the college or NFL scale after that.
  function sync(s) {
    var m = mode(s), stars = Math.max(1, Math.min(5, Number(s.stars) || 3)), y = years(s), b;
    s.journey = s.journey || {}; b = s.journey.build = s.journey.build || {};
    b.level = m;
    if (m === 'hs') { s.ability = Math.max(1, stars - High.BEHIND[y]); b.drop = 0; return; }
    s.ability = stars;
    b.drop = 33 + 10 * stars - RATED[m][stars] - (m === 'college' ? YEARLY * y : 0);
  }
  var Start = {RATED: RATED, CLASS: CLASS, sync: sync, KIT: KIT, mode: mode, kit: kit, years: years};
  if (node) { module.exports = Start; return; }

  var LTB = root.LTB, H = root.RBC27Journey, C = root.RBC27Career, UI = root.RBC27UI, R = root.RBC27, S = root.RBC27CareerSenior;
  if (!LTB || !H || !C || !UI || !R || !S) return;
  LTB.start = Start;
  var ui = H.ui, text = ui.text, box = ui.box, gold = ui.gold, green = ui.green, muted = ui.muted, INK = 'var(--j-ink,#211930)';

  // Give back what was spent, then swap the old start's points for the new one's.
  function apply(s) {
    var l = LTB.mem(s), k = kit(s), old = l.kit || [60, 1, 1], d;
    if (String(old) === String(k)) return;
    LTB.refund(s);
    sync(s);
    l.floor = mode(s) === 'nfl' || mode(s) === 'college' && years(s) >= 2 ? 1 : 0; // starts as a contributor
    d = root.RBC27CareerDevelopment.progress(s);
    d.points = Math.max(0, d.points - old[0] + k[0]);
    s.development = d;
    l.bp = Math.max(0, l.bp - old[1] + k[1]);
    l.xp = 0;
    while (LTB.level(s).level < k[2]) l.xp += 100;
    l.kit = k;
    var st = LTB.styleOf(s);
    if (st) LTB.setStyle(s, st.id, true);
  }
  function setMode(s, m) {
    s.start = m;
    if (m !== 'nfl' && s.year == null) s.year = 0;
    apply(s);
  }

  // ---- What you can pick ---------------------------------------------------------------
  function league(m) {
    var teams = {}, confs = {}, i;
    (m.gmlconferences || []).forEach(function (c) {
      var o = root.yyInst(m, m, c);
      if (o) confs[Number(o.gmluid)] = {name: String(o.gmlname || ''), tla: String(o.gmltla || ''), tier: Number(o.gmltier) || 0};
    });
    for (i = 0; i < root.ds_list_size(m.gmlteamlist); i++) {
      var t = root.ds_list_find_value(m.gmlteamlist, i);
      if (!C.exists(t) || Number(C.get(t, 'active')) === 0) continue;
      var conf = Number(C.get(t, 'conference'));
      if (confs[conf] && confs[conf].tier > 0) teams[Number(C.get(t, 'uid'))] = {name: String(C.get(t, 'name') || ''), tla: String(C.get(t, 'tla') || ''), conference: conf};
    }
    return {teams: teams, confs: confs};
  }
  function pickCollege(x) {
    var s = x.s, data = league(x.m);
    root.RBC27TeamPicker.open({title: mode(s) === 'nfl' ? 'YOUR COLLEGE' : 'PICK YOUR SCHOOL', teams: data.teams, confs: data.confs, selected: s.college && s.college.uid,
      fill: '#392751', zIndex: 2147483600, onPick: function (uid) {
        s.college = row(x.m, s, Number(uid), data.teams[uid]);
        H.refresh();
      }, onClose: function () { H.refresh(); }});
  }
  function pickClub(x) {
    var teams = {}, F = root.RBC27Franchise;
    for (var i = 0; i < 32; i++) { var c = F.club(i); teams[i] = {name: c.mascot, conference: i < 16 ? 0 : 1, color: '#' + c.primary}; }
    root.RBC27TeamPicker.open({title: 'PICK YOUR NFL TEAM', teams: teams, confs: {0: {name: 'AFC', tla: 'AFC', tier: 1}, 1: {name: 'NFC', tla: 'NFC', tier: 1}}, conferenceTabs: true,
      selected: x.s.club, fill: '#392751', zIndex: 2147483600, onPick: function (id) { x.s.club = Number(id); H.refresh(); }, onClose: function () { H.refresh(); }});
  }
  // A school's offer for this player: the same rules high school recruiting uses.
  function row(m, s, uid, info) {
    var stars = root.RBC27CareerOffers.programStars(m), off = root.RBC27CareerOffseason, t = root.gml_Script_s_get_team_by_id(m, m, uid);
    var since = Number(C.get(t, 'rb_coach_since')), tenure = since > 0 ? Math.max(1, (Number(m.gmlyear) || 1) - since + 1) : 3;
    var r = {uid: uid, name: String(info && info.name || C.get(t, 'name') || '?').toUpperCase(), stars: stars[uid] || 2.5, tenure: tenure,
      depth: off ? off.positionDepth(m, uid, s.position || 'QB') : null};
    return {uid: uid, name: r.name, stars: r.stars, pos: s.position, rated: s.stars, offer: S.projection(r, {position: s.position || 'QB', ability: s.stars || 3, stars: s.stars || 3}, C.knobs())};
  }
  // A new position or rating changes the offer.
  function fresh(x) {
    var c = x.s.college;
    if (c && (c.pos !== x.s.position || c.rated !== x.s.stars)) x.s.college = row(x.m, x.s, c.uid);
    return x.s.college;
  }

  // ---- Screens -------------------------------------------------------------------------
  var CARDS = [
    ['hs', 'HIGH SCHOOL', 'Freshman to senior year, then Signing Day', 'Work up from JV to varsity', 'star'],
    ['college', 'COLLEGE', 'Pick any school and your class year', 'Fight for the depth chart', 'cup'],
    ['nfl', 'NFL', 'Go straight to draft night', 'Pick your team or let the draft decide', 'helmet']];
  H.page('startStage', function (x) {
    var s = x.s, out = text('WHERE DOES YOUR STORY START?', 10, 36, 460, 20, 11, gold, 'center');
    CARDS.forEach(function (c, i) {
      var l = 10 + i * 155, on = mode(s) === c[0], k = KIT[c[0]][0], top = KIT[c[0]][KIT[c[0]].length - 1];
      out += H.button(ui.cell((c[4] === 'helmet' ? ui.keyed('helmet', 53, 12, 44) : ui.sprite(c[4], 53, 12, 44)) + text(c[1], 6, 64, 138, 20, 12, on ? gold : '#fff', 'center') +
        text(c[2], 8, 88, 134, 26, 8, '#fff', 'center') + text(c[3], 8, 118, 134, 24, 7, muted, 'center') +
        text((k === top ? k[0] : k[0] + ' TO ' + top[0]) + ' SKILL POINTS', 6, 146, 138, 14, 8, green, 'center')),
      l, 62, 150, 166, function () { setMode(s, c[0]); if (c[0] === 'hs') s.picked = 1; H.open(c[0] === 'hs' ? 'startHigh' : 'builder'); }, on ? 'j-selected' : 'j-tab', true, {'aria-label': c[1]});
    });
    return {title: 'NEW CAREER', extra: out, back: H.cancelSetup, footer: H.button('CANCEL', 51, 237, 78, 29, H.cancelSetup, 'j-flat')};
  });
  var ABOUT = ['Freshman team. Lowest rating, most time to grow.', 'JV. A year older and a step closer.', 'JV or varsity. Colleges start calling.', 'Varsity. One season to earn your offers.'];
  H.page('startHigh', function (x) {
    var s = x.s, y = years(s), name = s.school && s.school.name, squad = High.squadFor(y, root.RBC27CareerBuilder.grade(s));
    var out = text('WHAT YEAR ARE YOU?', 10, 35, 460, 18, 10, gold, 'center');
    CLASS.forEach(function (n, i) {
      out += H.button(ui.cell(text(n, 4, 6, 105, 16, 10, y === i ? gold : '#fff', 'center') + text('AGE ' + (14 + i), 4, 24, 105, 12, 7, muted, 'center') + ui.para(ABOUT[i], 7, 42, 99, 4, 7, '#fff', 11) + text(High.KIT[i][0] + ' SKILL POINTS', 4, 91, 105, 12, 7, green, 'center')),
        10 + 116 * i, 56, 113, 110, function () { s.year = i; apply(s); }, y === i ? 'j-selected' : 'j-tab', true, {'aria-label': n});
    });
    out += box(10, 172, 228, 58, INK) + text('YOU START ON', 18, 176, 100, 13, 7, muted) + text(High.SQUAD[squad], 18, 190, 212, 18, 11, gold) + text(squad < 2 ? 'Good games get you called up.' : 'Colleges are watching.', 18, 211, 212, 13, 7, '#fff') +
      box(242, 172, 228, 58, INK) + text(name ? name.toUpperCase() : 'NO SCHOOL YET', 250, 176, 212, 16, 9, name ? '#fff' : muted, 'center') + H.button(name ? 'CHANGE SCHOOL' : 'PICK YOUR SCHOOL', 256, 196, 200, 29, function () { H.chooseSchool(); }, name ? 'j-tab' : 'j-primary');
    return {title: 'HIGH SCHOOL', extra: out, back: function () { H.home('startStage'); }, footer: H.button('NEXT: YOUR PLAYER', 290, 237, 180, 29, function () { H.open('builder'); }, 'j-primary')};
  });
  H.page('startPlace', function (x) {
    var s = x.s, pro = mode(s) === 'nfl', c = fresh(x), o = c && c.offer, club = pro && s.club >= 0 ? root.RBC27Franchise.club(s.club) : null, out = '';
    if (pro) {
      out += box(10, 34, 226, 197, INK) + text('YOUR NFL TEAM', 18, 38, 210, 16, 9, gold, 'center') + (club ? ui.logo(s.club, 78, 60, 90, true) : ui.keyed('helmet', 88, 68, 70)) +
        text(club ? club.city + ' ' + club.mascot : 'THE DRAFT DECIDES', 14, 156, 218, 16, 9, '#fff', 'center') +
        text(club ? 'They trade up to get you.' : 'Your rating sets your pick.', 14, 172, 218, 12, 7, muted, 'center') +
        H.button('PICK A TEAM', 18, 194, 106, 31, function () { pickClub(x); }, club ? 'j-selected' : 'j-tab') +
        H.button('LET DRAFT DECIDE', 128, 194, 100, 31, function () { s.club = -1; }, club ? 'j-tab' : 'j-selected');
      out += box(244, 34, 226, 197, INK) + text('COLLEGE YOU PLAYED FOR', 252, 38, 210, 16, 9, gold, 'center') + (c ? ui.logo(c.uid, 312, 60, 90) : text('PICK A SCHOOL', 252, 96, 210, 20, 9, muted, 'center')) +
        text(c ? c.name : '', 248, 156, 218, 16, 9, '#fff', 'center') + text('Three seasons go on your record.', 248, 172, 218, 12, 7, muted, 'center') +
        H.button(c ? 'CHANGE SCHOOL' : 'PICK A SCHOOL', 262, 194, 190, 31, function () { pickCollege(x); }, c ? 'j-tab' : 'j-primary');
    } else {
      out += box(10, 34, 196, 197, INK) + (c ? ui.logo(c.uid, 58, 42, 100) : ui.sprite('cup', 73, 60, 70)) +
        text(c ? c.name : 'NO SCHOOL YET', 14, 148, 188, 18, 11, c ? '#fff' : muted, 'center') + text(c ? Math.round(c.stars * 10) / 10 + ' STAR PROGRAM' : 'Every college team is open.', 14, 168, 188, 13, 8, gold, 'center') +
        H.button(c ? 'CHANGE SCHOOL' : 'PICK A SCHOOL', 18, 192, 180, 33, function () { pickCollege(x); }, c ? 'j-tab' : 'j-primary');
      out += box(214, 34, 256, 70, INK) + text('CLASS YEAR', 222, 37, 240, 14, 8, gold);
      CLASS.forEach(function (n, i) { out += H.button(n, 220 + 123 * (i % 2), 53 + 25 * Math.floor(i / 2), 120, 23, function () { s.year = i; apply(s); }, years(s) === i ? 'j-selected' : 'j-tab'); });
      out += box(214, 109, 256, 122, INK) + text(o ? 'THE OFFER' : 'PICK A SCHOOL TO SEE THE OFFER', 222, 112, 240, 14, 8, gold);
      if (o) [['DEPTH CHART', o.position + (o.rank || '?') + '   ' + o.role], ['NOW IN YOUR SPOT', o.veteran || 'OPEN'], ['PROMISE', o.pledge], ['NIL A YEAR', root.LTBMoney.short(c.nil || o.nil)], ['SKILL POINTS', kit(s)[0] + '']].forEach(function (r, i) {
        out += text(r[0], 222, 130 + i * 15, 104, 14, 8, muted) + text(r[1], 328, 130 + i * 15, 134, 14, 8, i === 3 ? green : '#fff', 'right');
      });
      if (o && LTB.deals) out += H.button('NEGOTIATE NIL', 222, 206, 240, 22, function () { LTB.deals.schoolTalk(x, c); }, 'j-tab');
    }
    return {title: pro ? 'NFL START' : 'COLLEGE START', extra: out, footer: H.button('DONE', 316, 237, 154, 29, H.back, Start.ready(s) ? 'j-primary' : 'j-tab')};
  });
  Start.ready = function (s) { return mode(s) === 'hs' ? !!s.school : !!s.college; };
  Start.label = function (s) {
    var m = mode(s);
    if (m === 'hs') return s.school ? ['FR', 'SO', 'JR', 'SR'][years(s)] + ' ' + s.school.name : 'HIGH SCHOOL';
    if (m === 'college') return s.college ? s.college.name : 'PICK SCHOOL';
    return s.club >= 0 ? root.RBC27Franchise.club(s.club).mascot : s.college ? 'NFL DRAFT' : 'NFL TEAM';
  };
  Start.choose = function (s) { H.open(mode(s) === 'hs' ? 'startHigh' : 'startPlace'); };

  // ---- Beginning the career ------------------------------------------------------------
  // Sign without a high school season: the same commitment Signing Day makes.
  Start.launch = function (m, h) {
    var c = row(m, h, h.college.uid), o = c.offer, y = years(h);
    if (h.college.nil) o.nil = h.college.nil;
    h.school = h.school || {name: 'Hometown High'};
    h.journey = h.journey || {};
    h.journey.start = {mode: mode(h), year: y, club: h.club >= 0 ? h.club : -1, pending: mode(h) === 'nfl', bonus: h.college.bonus || 0};
    h.commit = c.uid; h.nil = o.nil; h.offer = o; h.grade = 4 + 2 * (h.stars || 3); h.record = '';
    h.initialStars = h.stars; h.week = 0;
    h.stage = 'commit'; h.pressed = false;
    root.global.rbCareerHS = h;
    return true;
  };
  // College seasons already played, game by game, from the career's own simulator.
  function past(s, school, n, year) {
    var Life = root.RBC27CareerLife, lines = [];
    for (var y = n; y >= 1; y--) {
      var ability = Math.max(1, Math.min(5, (s.stars || 3) - .35 * (y - 1))), games = y === n ? 7 + Math.floor(Math.random() * 5) : 12 + Math.floor(Math.random() * 2);
      var tmp = {position: s.position, clout: 50, focus: 60, romance: {status: 'single'}, seasons: [], season: null};
      Life.normalize(tmp, C.knobs());
      for (var g = 0; g < games; g++) {
        var line = S.simulateLine(s.position || 'QB', ability), win = Math.random() < .35 + ability * .09;
        Life.game(tmp, C.knobs(), Object.assign({}, line, {rating: line.g + (win ? 2 : 0), win: win}));
      }
      Life.closeSeason(tmp, {year: year - y, school: school});
      var row_ = tmp.seasons[0];
      row_.past = true;
      lines.push(row_);
    }
    return lines;
  }
  R.modifiers('setup.started').add('ltb/start', function (_, ctx) {
    if (!ctx || !ctx.playerCareer) return;
    var m = ctx.master, s = C.state(m), p = C.player(m), j = s && s.journey, st = j && j.start;
    if (!p) return;
    // From high school: the same player against college players. A college start was made on that scale.
    if (!st) {
      var step = LTB.moveUp(s, 'college');
      if (step) { s.journey.build.level = 'college'; root.RBC27CareerBuilder.sync(s, m, p); if (H.news && H.context()) try { H.news(H.context(), 'WELCOME TO COLLEGE', 'A ' + step.from + ' in high school is a ' + step.to + ' against college players. Everyone here was the best on his team.'); } catch (_) {} C.save(s, m); }
    }
    // The signing bonus a school agreed to is paid on day one.
    var bonus = (st && st.bonus) || (j && j.nilBonus) || 0;
    if (bonus && root.RBC27CareerSocial && root.RBC27CareerSocial.ledger) { root.RBC27CareerSocial.ledger(s, bonus, 'NIL SIGNING BONUS'); delete j.nilBonus; if (st) st.bonus = 0; }
    if (!st) { if (bonus) C.save(s, m); return; }
    // The first NFL season is played out before the draft, so an NFL start's last college year is that same fall.
    var now = (Number(m.gmlyear) || 1) + (st.pending ? 1 : 0);
    if (st.year > 0) {
      s.enrollmentYear = now - st.year;
      C.set(p, 'age', 18 + st.year);
      C.set(p, 'contract', Math.max(1, C.knob('crEligibility') - st.year));
      s.seasons = past(s, String(C.get(m.gmlmyteam, 'name') || ''), st.year, now).concat(s.seasons || []);
      // A returning player is known: more trust, more followers.
      s.clout = Math.min(100, (s.clout || 0) + 8 * st.year);
    }
    // The Signing Day story only fits a freshman.
    var list = m.gmlnewslist, last = root.ds_list_size(list) - 1, who = s.fname + ' ' + s.lname, team = String(C.get(m.gmlmyteam, 'name') || '');
    if (last >= 0 && (st.year > 0 || st.pending) && String(root.ds_list_find_value(list, last)).indexOf('has committed') > 0) {
      root.ds_list_delete(list, last);
      if (!st.pending) root.gml_Script_s_add_news(m, m, who + ' is back at ' + team + ' for ' + CLASS[st.year].toLowerCase() + ' year, and wants the starting job.');
    }
    C.save(s, m);
    root.RBC27CareerBuilder.sync(s, m, p);
  });

  // The NFL start: straight from the new save to draft night.
  var busy = false;
  function enterDraft(x) {
    if (busy) return;
    busy = true;
    var m = x.m, L = root.RBC27ProLeague, st = x.j.start;
    Promise.resolve(L.ensure()).then(function () {
      if (C.master() !== m || !C.playerSeason(m)) return;
      if (!L.careerDraft(m, C.player(m))) throw Error('NFL league unavailable');
      if (st.club >= 0) L.careerPlace(m, st.club);
      var now = H.context();
      now.j.declaring = false; now.j.filed = true; now.j.start.pending = false;
      now.j.proYear = 1;
      H.save();
      H.home('draftNight');
    }).catch(function (e) {
      C.warn('NFL start', e);
      var now = H.context();
      if (now) { now.j.start.tries = (now.j.start.tries || 0) + 1; if (now.j.start.tries > 2) { now.j.start.pending = false; H.home('hub'); H.toast('The draft is not ready. Declare after this season.'); } }
    }).finally(function () { busy = false; });
  }
  H.page('startDraft', function (x) {
    root.setTimeout(function () { if (H.current() === 'startDraft') enterDraft(x); }, 60);
    return {title: 'NFL DRAFT', extra: box(10, 60, 460, 140, INK) + ui.keyed('helmet', 205, 72, 70) + text('THE PICKS ARE COMING IN', 20, 150, 440, 20, 12, gold, 'center') +
      text('All 32 teams are on the clock.', 20, 172, 440, 16, 8, muted, 'center'), back: function () {}};
  });
  var hub = H.returnToHub;
  H.returnToHub = function () {
    hub();
    if (H.current() !== 'hub') return;
    var x = H.context();
    if (x && !x.setup && !x.preview) try { LTB.sync(x); H.refresh(); } catch (e) { C.warn('season start', e); }
    if (x && x.j.start && x.j.start.pending && !x.pro) H.home('startDraft');
  };
})(typeof window !== 'undefined' ? window : globalThis);
