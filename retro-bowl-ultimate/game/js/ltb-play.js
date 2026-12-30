/* LTB Retro Bowl Mod: game day.
 *
 * What your ratings and badges do on the field, for your own player, offline.
 *
 * SKILLS below is the whole rulebook: every one of your ratings has one line
 * saying what it changes and by how much at 99 (about as much the other way at
 * 40). The skills page prints the same numbers, so what you read is what runs.
 *
 * Badges: each tier has its own strength (ltb-data.js). When the play a badge
 * is about happens, its icon pops up over your player and it earns badge XP.
 * That XP, counted here and paid after the game, is how badges level up. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var D = node ? require('./ltb-data.js') : root.LTBData;
  function num(v) { v = Number(v); return Number.isFinite(v) ? v : 0; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // ---- Ratings ------------------------------------------------------------------------------
  // rating: [effect at 99, what it does]. An effect is a share: .09 is 9%.
  var MID = 70;
  var SKILLS = {
    speed: [.1, 'TOP SPEED'], acceleration: [.1, 'BURST'], agility: [.1, 'DODGE DIVING TACKLES'], strength: [.14, 'CONTACT POWER'], balance: [.16, 'STAY ON YOUR FEET'],
    stamina: [.3, 'ENERGY'], jumping: [.12, 'JUMP AND CATCH HEIGHT'], durability: [.45, 'FEWER INJURIES'], recovery: [.35, 'FASTER HEALING'],
    awareness: [.08, 'SKILL ON EVERY PLAY'], mentality: [.05, 'SKILL ON EVERY PLAY'], footballIQ: [.06, 'SKILL ON EVERY PLAY'], composure: [.12, 'CLOSE 4TH QUARTERS'], discipline: [.06, 'HOLD ONTO THE BALL'],
    workEthic: [.5, 'CHANCE OF +100 XP A GAME'], leadership: [.07, 'TEAMMATES BLOCK LONGER'], confidence: [.05, 'SKILL ON EVERY PLAY'], toughness: [.45, 'LESS HURT BY INJURIES'], playbook: [.05, 'SKILL ON EVERY PLAY'],
    shortAccuracy: [.75, 'FEWER SHORT MISSES'], mediumAccuracy: [.75, 'FEWER MEDIUM MISSES'], deepAccuracy: [.75, 'FEWER DEEP MISSES'], throwPower: [.12, 'THROW DISTANCE AND SPEED'], pocketPresence: [.12, 'LINE HOLDS LONGER'],
    onTheRun: [.6, 'FEWER MISSES ON THE MOVE'], decisions: [.5, 'FEWER TIPPED PICKS'],
    vision: [.14, 'BIGGER RUNNING LANES'], carrying: [.14, 'HOLD ONTO THE BALL'], trucking: [.2, 'BREAK TACKLES'], elusiveness: [.16, 'DODGE DIVING TACKLES'], stiffArm: [.4, 'EXTRA STIFF ARM'], catching: [.14, 'CATCH RADIUS'],
    release: [.08, 'BURST OFF THE LINE'], routeRunning: [.06, 'SPEED IN YOUR ROUTE'], spectacularCatch: [.3, 'SAVE A TOUGH CATCH'], contestedCatch: [.14, 'CATCH IN TRAFFIC'], separation: [.05, 'SPEED IN YOUR ROUTE'], physicality: [.16, 'BREAK TACKLES'],
    passBlock: [.22, 'PASS BLOCK STRENGTH'], runBlock: [.22, 'RUN BLOCK STRENGTH'], footwork: [.1, 'BLOCK STRENGTH'], handPlacement: [.1, 'BLOCK STRENGTH'], anchor: [.12, 'PASS BLOCK STRENGTH'], recognition: [.05, 'REACTION SPEED'],
    blockShed: [.24, 'SHED BLOCKS'], powerMoves: [.14, 'RUSH POWER'], finesseMoves: [.14, 'RUSH POWER'], pursuit: [.06, 'CHASE SPEED'], tackling: [.2, 'TACKLE STRENGTH'], passRush: [.16, 'RUSH POWER'],
    zoneCoverage: [.05, 'COVERAGE SPEED'], manCoverage: [.05, 'COVERAGE SPEED'], press: [.3, 'MORE BREAKUPS'], recoverySpeed: [.05, 'COVERAGE SPEED'], ballSkills: [.5, 'MORE INTERCEPTIONS'], hitPower: [.2, 'TACKLE STRENGTH'],
    kickPower: [.07, 'KICK DISTANCE'], kickAccuracy: [.25, 'KICK ACCURACY'], consistency: [.12, 'SLOWER METER'], timing: [.12, 'SLOWER METER'], kickoffPower: [.06, 'KICKOFF DISTANCE']
  };
  // The share a rating adds or takes away right now.
  function effect(k, v) { var s = SKILLS[k]; return s ? s[0] * clamp((num(v) - MID) / (99 - MID), -1.6, 1) : 0; }
  // Words for the skills page: "+6% TOP SPEED".
  function says(k, v) {
    var s = SKILLS[k], e = effect(k, v);
    if (!s) return '';
    if (k === 'workEthic') return Math.round(Math.max(0, e) * 100) + '% ' + s[1];
    return (e >= 0 ? '+' : '-') + (Math.round(Math.abs(e) * 1000) / 10) + '% ' + s[1];
  }
  // Every 8 player levels add a point to each position skill on game day.
  function levelBonus(level) { return Math.floor(num(level) / 8); }

  // ---- Badge XP -------------------------------------------------------------------------------
  // What one good play is worth. A solid game is about 6 to 10 a badge.
  var XP = {deadeye: .7, touch: 2.5, laser: .8, bomb: 4, escape: 2.5, pocket: 1.5, breakaway: 5, truck: 3, stiff: 3, ankles: 3, hurdler: 3.5, softhands: 1.3, burst: 1.2, spectacular: 4, sticky: 4, lead: 1.5, brickwall: .8, pancake: 2.5, captain: .7,
    shed: 1.1, bull: 4, hitstick: 1.6, motor: 2.5, hawk: 10, breaker: 4, lockdown: 2, ice: 2.5, bigleg: 5, automatic: 1.5, workhorse: .7, clutch: 3};
  // A game nobody played on the field: judge it by the rating.
  function simXP(rating, roll) { return Math.max(0, num(rating) - 3) * .6 * (.6 + .8 * num(roll)); }

  var Play = {SKILLS: SKILLS, XP: XP, effect: effect, says: says, levelBonus: levelBonus, simXP: simXP, MID: MID};
  if (node) { module.exports = Play; return; }

  var LTB = root.LTB, R = root.RBC27, C = root.RBC27Career, B = root.RBC27CareerBuilder, doc = root.document;
  if (!LTB || !R || !C || !B) return;
  LTB.play = Play;
  var live = null, session = null;

  function career(p, c) {
    if (!p || !c || !C.fullAllowed() || C.onlineBusy() || !root.RBC27CareerMatchday || !root.RBC27CareerMatchday.mine(p, c)) return null;
    var hs = root.global && root.global.rbCareerHS, s = hs && hs.stage === 'game' ? hs : C.state();
    return s && s.journey && s.journey.build ? s : null;
  }
  function practice() { try { return !!(root.RBC27CareerStart && root.RBC27CareerStart.practice && root.RBC27CareerStart.practice()); } catch (_) { return false; } }
  // Your badge's strength at its tier, 0 without it.
  function power(p, id) { var t = p && p.ltb && p.ltb[id]; return t ? D.BADGES[id].v[t - 1] : 0; }
  // Your rating's effect. 0 for everyone else.
  function skill(p, k) { var r = p && p.ltbR; return r && r[k] != null ? effect(k, r[k]) : 0; }
  function closeLate(c) {
    var score = c.gmlteam_score || [];
    return num(c.gmlquarter) >= 4 && Math.abs(num(score[0]) - num(score[1])) <= 8;
  }
  Play.live = function () { return !!(live && live.p && live.p.ltb && !live.p.gmldead); };
  function me() { return Play.live() ? live.p : null; }
  function ball() { try { var h = root.global.gmlmaster_ball; return h && typeof h === 'object' && h.gmlstate !== undefined ? h : root.GetWithArray(h)[0]; } catch (_) { return null; } }
  function holding(p, b) { return !!(p && b && b.gmlholder == p.id && !b.gmlis_dead); }
  function way(c) { return num(c.gmldrivedir) === -1 ? -1 : 1; }
  var YARD = 20; // field pixels in a yard, checked against the first down line below
  function downfield(p, c) { return (p.x - num(c.gmlx_scrim)) * way(c) / YARD; }

  // ---- Pop-ups ------------------------------------------------------------------------------------
  // An icon with the badge's name in its tier colour, over your player's head.
  var hud = null, shown = [];
  function mount() {
    if (hud) return hud;
    var css = doc.createElement('style');
    css.textContent = '#ltb-pop{position:fixed;inset:0;pointer-events:none;z-index:99980;overflow:hidden}' +
      '#ltb-pop .p{position:absolute;left:0;top:0;display:flex;align-items:center;gap:4px;transform-origin:50% 100%;will-change:transform,opacity;white-space:nowrap;font-family:RBCOperator8,PixelOperator8Bold,monospace;text-shadow:0 2px 0 #160e28,2px 0 0 #160e28,-2px 0 0 #160e28,0 -2px 0 #160e28}' +
      '#ltb-pop .p svg{display:block;filter:drop-shadow(0 2px 0 #160e28)}#ltb-pop .p small{display:block;color:#fff;font-size:.72em;line-height:1.2}#ltb-pop .p b{font-weight:normal;line-height:1.15}';
    doc.head.appendChild(css);
    hud = doc.createElement('div'); hud.id = 'ltb-pop'; hud.setAttribute('aria-hidden', 'true');
    doc.body.appendChild(hud);
    return hud;
  }
  function icon(id, t, size) {
    var c = D.TIER_COLOR[t - 1], dots = '';
    D.ICONS[id].split('/').forEach(function (row, j) { row.split('').forEach(function (p, i) { if (p === '#') dots += '<rect x="' + (i + 3) + '" y="' + (j + 2) + '" width="1.02" height="1.02"/>'; }); });
    return '<svg viewBox="0 0 13 13" width="' + size + '" height="' + size + '" shape-rendering="crispEdges"><path fill="' + c + '" d="M1 0H12V1H13V9H12V10H11V11H9V12H8V13H5V12H4V11H2V10H1V9H0V1H1Z"/><path fill="#241934" d="M2 1H11V2H12V8H11V9H10V10H8V11H5V10H3V9H2V8H1V2H2Z"/><g fill="' + c + '">' + dots + '</g></svg>';
  }
  // Where a field position is on the page.
  function spot(x, y) {
    var cv = doc.getElementById('canvas') || doc.querySelector('canvas'), cam = root.g_pBuiltIn.view_camera[0];
    var r = cv.getBoundingClientRect(), vx = num(root.camera_get_view_x(cam)), vy = num(root.camera_get_view_y(cam)), vw = num(root.camera_get_view_width(cam)) || 480, vh = num(root.camera_get_view_height(cam)) || 270;
    return {x: r.left + (x - vx) / vw * r.width, y: r.top + (y - vy) / vh * r.height, k: r.width / 480, r: r};
  }
  var LIFE = 1500;
  function pop(p, id, t) {
    if (shown.some(function (v) { return v.id === id; }) || shown.length >= 3) return;
    var at = spot(p.x, p.y), size = Math.max(18, Math.round(15 * at.k)), el = doc.createElement('div');
    el.className = 'p';
    el.style.fontSize = Math.max(9, Math.round(7 * at.k)) + 'px';
    el.style.color = D.TIER_COLOR[t - 1];
    el.innerHTML = icon(id, t, size) + '<span><b>' + D.BADGES[id].name + '</b><small>' + D.TIERS[t - 1] + '</small></span>';
    mount().appendChild(el);
    shown.push({id: id, el: el, p: p, x: p.x, y: p.y, t0: root.performance.now(), row: shown.length, w: 0});
    if (shown.length === 1) root.requestAnimationFrame(step);
  }
  function step() {
    var now = root.performance.now();
    shown = shown.filter(function (v) {
      var t = now - v.t0;
      if (t > LIFE) { v.el.remove(); return false; }
      if (v.p && !v.p.gmldead && Number.isFinite(v.p.x)) { v.x = v.p.x; v.y = v.p.y; }
      try {
        var at = spot(v.x, v.y - 48), w = v.w || (v.w = v.el.offsetWidth), h = v.el.offsetHeight;
        // Snap in big, settle, then lift off.
        var s = t < 90 ? .3 + 1 * t / 90 : t < 190 ? 1.3 - .3 * (t - 90) / 100 : 1, up = t > LIFE - 350 ? (t - LIFE + 350) / 350 : 0;
        var x = clamp(at.x - w / 2, at.r.left + 4, Math.max(at.r.left + 4, at.r.right - w - 4)), y = clamp(at.y - h - v.row * (h + 3) - up * 14 * at.k / 2, at.r.top + 4, at.r.bottom - h);
        v.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + s.toFixed(2) + ')';
        v.el.style.opacity = String(1 - up);
      } catch (e) { v.el.remove(); return false; }
      return true;
    });
    shown.forEach(function (v, i) { v.row = i; });
    if (shown.length) root.requestAnimationFrame(step);
  }
  Play.pop = pop;

  // The play a badge is about just happened. It earns XP even before you own
  // it; the pop-up needs at least Bronze, and shows once a play.
  var play = {n: 0, said: {}, start: 0};
  function hit(p, id, times) {
    if (!p || !p.ltb || D.POSITION_BADGES[p.ltbPos].indexOf(id) < 0) return;
    if (session) session.xp[id] = num(session.xp[id]) + XP[id] * (times || 1);
    if (play.said[id] || !p.ltb[id]) return;
    play.said[id] = true;
    if (session) session.pops[id] = num(session.pops[id]) + 1;
    try { pop(p, id, p.ltb[id]); } catch (e) { C.warn('LTB badge pop-up', e); }
  }
  Play.hit = hit;
  // Hand the finished game's XP over, once.
  var taken = null;
  Play.take = function () { var s = session; session = null; if (s) taken = {xp: s.xp, at: Date.now()}; return s && s.plays > 2 ? s.xp : null; };
  // The badges the game you just played fed, best first: [name, XP].
  Play.earned = function () {
    if (!taken || Date.now() - taken.at > 6e5) return [];
    return Object.keys(taken.xp).map(function (id) { return [D.BADGES[id].name || id, Math.round(taken.xp[id])]; }).filter(function (v) { return v[1] > 0; }).sort(function (a, b) { return b[1] - a[1]; });
  };
  Play.session = function () { return session; };

  function mod(name, fn) { R.modifiers(name).add('ltb/play', fn); }

  // ---- Before each snap: what your ratings and badges change ---------------------------------------
  mod('ratings.matchSetup', function (_, ctx) {
    var p = ctx.player, c = ctx.cont;
    if (!p) return;
    if (p.ltb) { p.ltb = null; p.ltbR = null; p.ltbDodge = 0; }
    var s = career(p, c);
    if (!s) return;
    p.ltbPos = B.positions[s.position] ? s.position : 'QB';
    p.ltb = LTB.tiers(s);
    p.ltbR = Play.ratings(s);
    live = {p: p, c: c, s: s};
    if (!practice() && (!session || session.c !== c)) session = {c: c, xp: {}, pops: {}, plays: 0};
    if (session) session.plays++;
    play = {n: play.n + 1, said: {}, start: 0, down: num(c.gmldown)};
    var late = closeLate(c), clutch = late ? power(p, 'clutch') : 0, nerve = late ? skill(p, 'composure') : 0;
    function e(k) { return skill(p, k); }
    function times(key, by) { if (by && Number.isFinite(p[key])) p[key] *= Math.max(.5, 1 + by); }
    var off = !!p.gmloffense, chase = off ? 0 : e('pursuit') + e('zoneCoverage') + e('manCoverage') + e('recoverySpeed');
    // The best of a group counts in full, the rest a third: a corner needs both kinds of coverage, not a sum of four.
    if (!off) { var g = ['pursuit', 'zoneCoverage', 'manCoverage', 'recoverySpeed'].map(e).sort(function (a, b) { return b - a; }); chase = g[0] + (g[1] + g[2] + g[3]) / 3; }
    var fast = e('speed') + clutch + nerve * .3 + e('recognition') + chase + (off ? power(p, 'breakaway') : Math.max(power(p, 'motor'), power(p, 'lockdown')));
    ['rbOffenseSpeedCap', 'rbDefenseSpeedCap'].forEach(function (k) { times(k, fast); });
    times('gmlmy_accel', e('acceleration') + fast * .5);
    times('gmlskill', e('awareness') + e('mentality') + e('footballIQ') + e('confidence') + e('playbook') + e('discipline') + e('carrying') + nerve + clutch * 2);
    times('gmlstamina', e('stamina') + power(p, 'workhorse'));
    times('gmlstrength', e('strength'));
    times('gmlmy_tackle_limit', e('balance') + e('trucking') + e('physicality') + power(p, 'truck'));
    times('rbThrowMaxPixels', e('throwPower') + power(p, 'bomb'));
    times('gmlmy_throw_power', (e('throwPower') + power(p, 'bomb')) / 2);
    times('gmlmy_kick_power', e('kickPower') + (num(c.gmlkicking) === 1 ? e('kickoffPower') : 0) + power(p, 'bigleg'));
    times('gmlmy_kick_skill', e('kickAccuracy') + power(p, 'automatic'));
    p.ltbDodge = off ? Math.max(0, e('agility')) + Math.max(0, e('elusiveness')) + power(p, 'ankles') : 0;
    if (off && Math.random() < Math.max(0, e('stiffArm')) + power(p, 'stiff')) p.gmlstiff_arm = num(p.gmlstiff_arm) + 1;
    if (off && Math.random() < Math.max(0, e('jumping')) * 1.5 + power(p, 'hurdler')) p.gmljumps = num(p.gmljumps) + 1;
    p.ltbAnim = null; p.ltbFar = 0;
  });
  // Ratings on game day: training, gear, injuries, mood and your player level.
  Play.ratings = function (s) {
    var H = root.RBC27Journey, bonus = 0, chem = 50;
    try { bonus = num((root.RBC27CareerSocial.mood(s) || {}).bonus); chem = num((H.trust && H.trust({s: s, j: s.journey, m: C.master()}) || {}).chemistry) || 50; } catch (_) {}
    var r = B.effective(s, bonus, chem), up = levelBonus(LTB.level(s).level);
    B.skills(B.positions[s.position] ? s.position : 'QB').forEach(function (k) { r[k] = Math.min(99, r[k] + up); });
    return r;
  };

  // ---- Passing ------------------------------------------------------------------------------------------
  // How far a ball in the air will carry, in yards.
  function carry(b) {
    var v = num(b.gmlvelocity), z = num(b.gmlzvel), h = num(b.gmlheight), n = 0;
    do { n++; z -= .08; h += z; } while (h > 1 && n < 300);
    return v * (1 - Math.pow(.986, n)) / .014 / YARD;
  }
  mod('pass.misthrow', function (chance, ctx) {
    var q = ctx.qb;
    if (!q || !q.ltbR) return;
    var far = carry(ctx.ball), k = far < 10 ? 'shortAccuracy' : far < 20 ? 'mediumAccuracy' : 'deepAccuracy', cut = skill(q, k);
    if (Math.hypot(num(q.hspeed), num(q.vspeed)) > .8) cut = (cut + skill(q, 'onTheRun') * 1.25) / 2;
    if (closeLate(live.c)) cut += skill(q, 'composure');
    q.ltbPass = {lob: !!ctx.lob, far: far, held: play.start ? root.performance.now() - play.start : 0, moving: Math.hypot(num(q.hspeed), num(q.vspeed)) > .8};
    return clamp(chance * (1 - Math.min(.92, cut)) * (1 - power(q, ctx.lob ? 'touch' : 'deadeye')), 0, .6);
  });
  mod('pass.flightPace', function (pace, ctx) {
    var q = ctx.qb, v = q && q.ltbR ? Math.max(0, skill(q, 'throwPower')) * .7 + power(q, 'laser') : 0;
    // Good decisions put it where only one defender can get a hand on it.
    if (q && q.ltbR && ctx.ball && Math.random() < Math.max(0, skill(q, 'decisions'))) ctx.ball.rbRbc27DeflectionCount = Math.max(1, num(ctx.ball.rbRbc27DeflectionCount));
    if (q && q.ltbR) q.ltbQuick = v > .03;
    if (v) return pace + v;
  });
  mod('ratings.scrambleBurst', function (burst, ctx) {
    var p = ctx.player, c = ctx.cont, v = power(p, 'escape');
    if (!p || !p.ltb || !c || !p.gmloffense || !Number.isFinite(p.x)) return;
    hit(p, 'escape');
    if (!v || burst && burst.factor >= 1 + v) return;
    var depth = clamp((num(c.gmlx_scrim) - p.x) * way(c), 0, 160);
    return {factor: 1 + v, distance: 55 + depth, maxSteps: 38 + Math.ceil(depth / 2.5)};
  });

  // ---- Receiving -------------------------------------------------------------------------------------------
  mod('ratings.releaseBurst', function (scale, ctx) {
    var p = ctx.player, c = ctx.cont, b = ctx.ball;
    if (!p || !p.ltbR || !p.gmloffense || !b || !c || b.gmlholder == p.id || (num(b.gmlstate) !== 2 && num(b.gmlstate) !== 3)) return;
    var early = Math.abs(p.x - num(c.gmlx_scrim)) <= 140;
    return scale + skill(p, 'routeRunning') + skill(p, 'separation') + (early ? skill(p, 'release') + power(p, 'burst') : 0);
  });
  mod('catch.reach', function (reach, ctx) {
    var p = ctx.player;
    if (!p || !p.ltbR) return;
    // 14% of a 16 pixel reach is about two pixels.
    var add = 16 * (p.gmloffense ? skill(p, 'catching') + skill(p, 'jumping') * .6 + skill(p, 'contestedCatch') * .5 : skill(p, 'jumping') * .5);
    if (p.gmloffense) add += Math.max(power(p, 'spectacular'), power(p, 'softhands'));
    return Math.max(-2, reach + add);
  });
  mod('catch.canSaveBobble', function (save, ctx) {
    var p = ctx.player, b = ctx.ball, v = p && p.ltbR ? power(p, 'sticky') + Math.max(0, skill(p, 'spectacularCatch')) + Math.max(0, skill(p, 'contestedCatch')) : 0;
    if (save || !v || !p.gmloffense || !b) return;
    var pass = b.rbRbc27TipSequence || b.gmlthrow_time || 0;
    if (p.ltbStickyPass !== pass) { p.ltbStickyPass = pass; p.ltbSticky = Math.random() < v; }
    if (p.ltbSticky) return true;
  });
  function clutchPlay(p) { if (live && closeLate(live.c)) hit(p, 'clutch'); }
  mod('catch.completed', function (_, ctx) {
    var p = ctx.player, m = me();
    if (!p || !m) return;
    if (p === m && p.gmloffense) {
      hit(p, 'softhands');
      if (ctx.savedBobble) hit(p, 'sticky');
      if (ctx.extendedReach || skill(p, 'spectacularCatch') > 0 && Math.random() < .12) hit(p, 'spectacular');
      if (p.ltbQuickStart) hit(p, 'burst');
      clutchPlay(p);
    } else if (p.gmloffense && m.gmloffense && m.ltbPos === 'QB' && m.ltbPass) {
      var q = m.ltbPass;
      m.ltbPass = null;
      hit(m, q.lob ? 'touch' : 'deadeye');
      if (!q.lob && m.ltbQuick !== false && q.far >= 6) hit(m, 'laser');
      if (q.far >= 22) hit(m, 'bomb');
      if (q.held > 2600 && !q.moving) hit(m, 'pocket');
      clutchPlay(m);
    }
  });
  mod('catch.contest', function (odds, ctx) {
    var p = ctx.player;
    if (!p || !p.ltbR) return;
    return {pick: clamp(odds.pick * (1 + skill(p, 'ballSkills') + skill(p, 'jumping')) * (1 + power(p, 'hawk')), .02, .6),
      breakup: clamp(odds.breakup * (1 + skill(p, 'press') + skill(p, 'zoneCoverage') * 2) * (1 + power(p, 'breaker')), .05, .9)};
  });
  mod('catch.breakup', function (_, ctx) { if (ctx.player && ctx.player.ltb) { hit(ctx.player, 'breaker'); hit(ctx.player, 'lockdown'); clutchPlay(ctx.player); } });

  // ---- Contact ------------------------------------------------------------------------------------------------
  mod('tackle.stiffArm', function (_, ctx) { if (ctx.player && ctx.player.ltb) hit(ctx.player, ctx.rated ? 'ankles' : 'stiff'); });
  mod('tackle.strength', function (strength, ctx) {
    var p = ctx.attacker, t = ctx.target, b = ctx.ball, c = ctx.cont, add = 0;
    if (!p || !p.ltbR || !t || !b || !c || !!p.gmloffense === !!t.gmloffense) return;
    var run = !!c.gmlrunning_play;
    if (p.gmloffense) { if (b.gmlholder != p.id) add = skill(p, run ? 'runBlock' : 'passBlock') + skill(p, 'footwork') + power(p, 'pancake') + (run ? power(p, 'lead') : 0); }
    else if (b.gmlholder == t.id) add = Math.max(skill(p, 'tackling'), skill(p, 'hitPower')) + power(p, 'hitstick');
    else add = skill(p, 'blockShed') + (run ? 0 : Math.max(skill(p, 'powerMoves'), skill(p, 'finesseMoves')) + skill(p, 'passRush') + power(p, 'bull')) + power(p, 'shed');
    if (add) return strength * Math.max(.5, 1 + add);
  });
  mod('tackle.result', function (_, ctx) {
    var p = ctx.player, c = ctx.cont;
    if (!p || !p.ltb) return;
    if (ctx.tackled && !p.gmloffense) {
      hit(p, 'hitstick');
      var far = c ? downfield(p, c) : 0;
      if (c && !c.gmlrunning_play && far < 0) hit(p, 'bull');
      if (far >= 6) hit(p, 'motor');
      clutchPlay(p);
    } else if (ctx.blocked) {
      if (p.gmloffense) { hit(p, 'pancake'); if (c && c.gmlrunning_play) hit(p, 'lead'); } else hit(p, 'shed');
    }
  });
  mod('blocking.resistance', function (value, ctx) {
    var p = ctx.player, m = live && live.c === ctx.cont ? me() : null, add = 0;
    if (p && p.ltbR) add += skill(p, ctx.run ? 'runBlock' : 'passBlock') + skill(p, 'handPlacement') + (ctx.run ? 0 : skill(p, 'anchor')) + power(p, 'brickwall');
    // Your teammates block for you: how long depends on the player they block for.
    if (m && p && p !== m && m.gmloffense && p.gmloffense) add += skill(m, 'leadership') + power(m, 'captain') + (ctx.run ? skill(m, 'vision') : skill(m, 'pocketPresence') + power(m, 'pocket'));
    if (add) return value * Math.max(.55, 1 + add);
  });

  // ---- Kicking ----------------------------------------------------------------------------------------------------
  mod('kick.sweep', function (scale, ctx) {
    var p = ctx.kicker;
    if (!p || !p.ltbR) return;
    return scale * clamp(1 - skill(p, 'consistency') - skill(p, 'timing') - power(p, 'ice') - (ctx.cont && closeLate(ctx.cont) ? power(p, 'clutch') * 3 + skill(p, 'composure') : 0), .4, 1.6);
  });

  // ---- Watching your player ------------------------------------------------------------------------------------------
  // Runs each frame he is drawn: hurdles, breakaways and trucks have no event of their own.
  Play.tick = function (p) {
    if (!live || live.p !== p || !p.ltb) return;
    var c = live.c, b = ball(), anim = num(p.gmlanim), had = p.ltbAnim;
    if (num(c.gmlstate) !== 2) { p.ltbAnim = anim; return; }
    if (!play.start) play.start = root.performance.now();
    if (!p.ltbQuickStart && p.gmloffense && !holding(p, b) && Math.hypot(num(p.hspeed), num(p.vspeed)) > num(p.rbOffenseSpeedCap) * .92 && root.performance.now() - play.start < 1100) p.ltbQuickStart = true;
    if (holding(p, b) && p.gmloffense) {
      if (had != null && had !== 8 && anim === 8 && num(p.gmljumps) >= 0) hit(p, 'hurdler');
      var truck = num(p.rbTruckWins);
      if (p.ltbTrucks == null) p.ltbTrucks = truck;
      if (truck > p.ltbTrucks) { p.ltbTrucks = truck; hit(p, 'truck'); }
      var far = downfield(p, c);
      if (far >= 15 && p.ltbFar < 15 && anim !== 4) hit(p, 'breakaway');
      p.ltbFar = Math.max(p.ltbFar, far);
    }
    p.ltbAnim = anim;
  };
  // The whistle: picks, sacks avoided, long gains, made kicks and late work.
  mod('play.resolved', function (_, ctx) {
    var p = me(), c = ctx.cont, h = ctx.holder;
    if (!p || !c) return;
    var gain = h && Number.isFinite(h.x) ? downfield(h, c) : 0;
    if (num(c.gmlquarter) >= 4) hit(p, 'workhorse');
    if (p.gmloffense) {
      if (p.ltbPos === 'OL' || p.ltbPos === 'TE') { if (gain >= 0) hit(p, 'brickwall'); if (c.gmlrunning_play && gain >= 6) hit(p, 'lead'); }
      if (gain >= 8) hit(p, 'captain');
    } else if (h === p) { hit(p, 'hawk'); hit(p, 'lockdown'); clutchPlay(p); }
    else if (gain <= 0 && h && h.gmloffense && c.gmlrunning_play) hit(p, 'shed', .5);
  });
  // A made kick shows up in the kicker's own stats.
  Play.kicked = function (p, yards) {
    hit(p, 'automatic'); hit(p, 'ice');
    if (yards >= 45) hit(p, 'bigleg');
    clutchPlay(p);
  };
  var tally = null;
  R.modifiers('play.resolved').add('ltb/kicks', function () { if (live && live.p && live.p.ltbPos === 'K') tally = kicks(live.p); });
  function kicks(p) { var m = p.gmlpmap; return C.exists(m) ? {fg: num(C.get(m, 'stat_complete')), xp: num(C.get(m, 'stat_complete_XP')), far: num(C.get(m, 'stat_longest'))} : null; }
  Play.checkKick = function (p) {
    if (p.ltbPos !== 'K') return;
    var now = kicks(p);
    if (now && tally && (now.fg > tally.fg || now.xp > tally.xp)) Play.kicked(p, now.fg > tally.fg ? Math.max(num(now.far), 30) : 20);
    if (now) tally = now;
  };
})(typeof window !== 'undefined' ? window : globalThis);
