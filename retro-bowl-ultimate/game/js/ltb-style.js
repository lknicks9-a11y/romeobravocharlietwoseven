/* LTB Retro Bowl Mod: tattoos and helmets.
 *
 * Tattoos are ink on the player's own skin pixels: arms and neck on the
 * portrait, arms on the field (a sleeve covers them, as it would).
 * Helmets are drawn from curves: a shell lit from above, the face opening, an
 * ear hole, a chin strap and each model's own cage and panel lines. A safer
 * one means fewer concussions. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  function num(v) { v = Number(v); return Number.isFinite(v) ? v : 0; }

  // ---- Tattoos ----------------------------------------------------------------------------
  // Arm art is 5 wide, 10 tall, from the sleeve hem to the wrist. # is ink, + is a second, softer tone.
  var TATS = {
    tribal: {name: 'TRIBAL', level: 1, arm: '##..#/.###./#.##./##.#./.##.#/#.##./.#.##/##.#./.###./#.#..'},
    barbed: {name: 'BARBED WIRE', level: 1, arm: '...../...../#.#.#/.#.#./#.#.#/...../...../...../...../.....'},
    cross: {name: 'CROSS', level: 2, arm: '...../..#../..#../#####/..#../..#../..#../..#../...../.....'},
    stars: {name: 'STARS', level: 3, arm: '..#../.###./..#../....#/...##/#...#/##.../#..../...#./..###'},
    flames: {name: 'FLAMES', level: 4, arm: '...../..#../.#..#/.##.#/#+##./#++##/#+++#/##+##/.###./.....'},
    bolt: {name: 'LIGHTNING', level: 5, arm: '...../...##/..##./.##../####./..##./.##../##.../#..../.....'},
    rose: {name: 'ROSE', level: 6, arm: '.###./#++#+/#+#+#/.###./..#../#.#../.##.#/..##./..#../.....'},
    script: {name: 'SCRIPT', level: 7, arm: '...../#.#.#/#####/...../.#.##/###.#/...../#.##./##.##/.....'},
    skull: {name: 'SKULL', level: 9, arm: '...../.###./#####/#.#.#/#####/.#.#./.###./...../...../.....'},
    wings: {name: 'WINGS', level: 11, arm: '#..../##..#/###.#/.####/..###/#..##/##..#/.##../..#../.....'},
    dragon: {name: 'DRAGON', level: 14, arm: '.##../#+##./.#++#/..##+/.#+#./#+#../#+##./.#++#/..##./.#...'},
    sleeve: {name: 'FULL SLEEVE', level: 18, arm: '##+##/#+#+#/+###+/##+##/#+##+/+#+##/##+#+/#+###/+##+#/##+##'}
  };
  // Neck pieces are 7 wide, 3 tall.
  var NECKS = {
    script: {name: 'SCRIPT', level: 3, neck: '......./#.##.#./.#..#..'}, crown: {name: 'CROWN', level: 6, neck: '#..#..#/#######/.......'},
    wings: {name: 'WINGS', level: 9, neck: '##...##/.##.##./.......'}, star: {name: 'STAR', level: 1, neck: '......./.....#./....###'},
    full: {name: 'FULL NECK', level: 15, neck: '#+#.#+#/+#+#+#+/#.#+#.#'}
  };
  var INKS = [['BLACK', [26, 24, 34]], ['NAVY', [32, 46, 98]], ['GREEN', [26, 74, 58]], ['RED', [132, 32, 40]], ['WHITE', [236, 232, 226]]];
  function mix(a, b, k) { return a.map(function (v, i) { return Math.round(v * (1 - k) + b[i] * k); }); }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function tatsOf(look) { return look && look.ltbTat || {}; }
  function inkOf(look) { return INKS[Math.max(0, Math.min(INKS.length - 1, num(tatsOf(look).ink)))][1]; }
  // Paint the 32 pixel portrait. skin(px, i) tells bare skin from cloth and outline.
  function paintTats(px, w, look, skinRgb) {
    var t = tatsOf(look), ink = inkOf(look);
    if (w !== 32 || !(t.left || t.right || t.neck)) return;
    function bare(i) { return px[i + 3] && Math.abs(px[i] - skinRgb[0]) + Math.abs(px[i + 1] - skinRgb[1]) + Math.abs(px[i + 2] - skinRgb[2]) < 120; }
    function put(x, y, k) { var i = (y * w + x) * 4; if (x < 0 || x >= w || y < 0 || y >= w || !bare(i)) return; var c = mix([px[i], px[i + 1], px[i + 2]], ink, k); px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; }
    [['left', 4, 1], ['right', 23, -1]].forEach(function (a) {
      var art = has(TATS, t[a[0]]) && TATS[t[a[0]]].arm;
      if (art) art.split('/').forEach(function (row, v) { for (var u = 0; u < 5; u++) { var c = row[a[2] > 0 ? u : 4 - u]; if (c === '#' || c === '+') put(a[1] + u, 22 + v, c === '#' ? .82 : .42); } });
    });
    if (has(NECKS, t.neck)) NECKS[t.neck].neck.split('/').forEach(function (row, v) { for (var u = 0; u < 7; u++) { var c = row[u]; if (c === '#' || c === '+') put(13 + u, 16 + v, c === '#' ? .82 : .42); } });
  }
  // On the field an arm is a few pixels, so ink shows on every other one.
  function fieldTat(s) {
    var look = s && s.journey && s.journey.build && s.journey.build.look, t = tatsOf(look);
    if (!t.left && !t.right) return null;
    return {part: t.left === 'sleeve' || t.right === 'sleeve' ? 'tatFull' : 'tat', rgb: inkOf(look)};
  }

  // ---- Helmets ---------------------------------------------------------------------------------
  // safe: share of concussions the helmet prevents.
  var HELMETS = {
    'h-classic': {name: 'CLASSIC VSR-4', price: 0, level: 1, safe: 0, boost: {}, text: 'The round shell everyone knows.'},
    'h-speed': {name: 'RIDDELL SPEED', price: 300, level: 1, safe: .15, boost: {durability: 1}, text: 'Big vents and a clean look.'},
    'h-f7': {name: 'SCHUTT F7', price: 850, level: 3, safe: .3, boost: {durability: 2, balance: 1}, text: 'Raised crown plates give on contact.'},
    'h-speedflex': {name: 'RIDDELL SPEEDFLEX', price: 900, level: 4, safe: .35, boost: {durability: 2, awareness: 1}, text: 'The front panel flexes on every hit.'},
    'h-shadow': {name: 'XENITH SHADOW', price: 1100, level: 7, safe: .35, boost: {agility: 1, speed: 1}, text: 'Sharp lines and light on the neck.'},
    'h-zero2': {name: 'VICIS ZERO2', price: 1500, level: 9, safe: .6, boost: {durability: 3}, text: 'Soft outer shell. Top of the lab tests.'},
    'h-ls2': {name: 'LIGHT LS2', price: 1800, level: 12, safe: .5, boost: {durability: 2, acceleration: 1}, text: 'See-through lattice cells inside.'},
    'h-axiom': {name: 'RIDDELL AXIOM', price: 2400, level: 15, safe: .6, boost: {durability: 3, awareness: 2}, text: 'Wide view. Fitted to your head.'},
    'h-leather': {name: "1920S LEATHER", price: 500, level: 20, safe: -.5, boost: {toughness: 3}, text: 'No mask. No excuses.'}
  };
  // A tattoo on its own, on a patch of skin.
  function flash(rows, skin, ink, style) {
    var list = rows ? rows.split('/') : [], w = list.length ? list[0].length : 5, h = list.length || 10, out = '<rect width="' + w + '" height="' + h + '" fill="rgb(' + skin.join() + ')"/>';
    list.forEach(function (row, y) { for (var x = 0; x < w; x++) if (row[x] !== '.') out += '<rect x="' + x + '" y="' + y + '" width="1.02" height="1.02" fill="rgb(' + mix(skin, ink, row[x] === '#' ? .85 : .45).join() + ')"/>'; });
    return '<svg aria-hidden="true" viewBox="0 0 ' + w + ' ' + h + '" shape-rendering="crispEdges" style="position:absolute;pointer-events:none;' + style + '">' + out + '</svg>';
  }
  // On the player sprite a helmet is about seven pixels. Shade it so it looks
  // round (h lighter, s darker) and hint at the model with one or two marks (d).
  // shell: [[x, y]] of the helmet's own pixels, facing right. Returns [x, y, tone].
  function fieldHelmet(id, shell, bars) {
    if (!id || !shell || shell.length < 6) return [];
    var on = {}, x0 = 99, x1 = -1, y0 = 99, y1 = -1, out = {};
    shell.forEach(function (p) { on[p[0] + ',' + p[1]] = 1; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    var mid = Math.round((x0 + x1) / 2);
    function put(x, y, tone) { if (on[x + ',' + y]) out[x + ',' + y] = [x, y, tone]; }
    if (id === 'h-leather') { shell.forEach(function (p) { put(p[0], p[1], p[0] === mid ? 'B' : 'b'); }); return Object.keys(out).map(function (k) { return out[k]; }).concat((bars || []).map(function (p) { return [p[0], p[1], 'f']; })); }
    shell.forEach(function (p) { if (!on[p[0] + ',' + (p[1] - 1)]) put(p[0], p[1], 'h'); });
    shell.forEach(function (p) { if (!on[(p[0] - 1) + ',' + p[1]] && p[1] > y0 || !on[p[0] + ',' + (p[1] + 1)] && p[0] < mid) put(p[0], p[1], 's'); });
    ({'h-classic': [], 'h-speed': [[mid, 1]], 'h-f7': [[mid - 1, 1], [mid + 1, 1]], 'h-speedflex': [[x1 - 1, 1], [mid - 1, 1]], 'h-shadow': [[x0 + 1, 1], [mid, 1]], 'h-zero2': [[x1 - 1, 0], [mid, 0]], 'h-ls2': [[mid, 1], [mid + 1, 0]], 'h-axiom': [[mid, 0], [mid + 1, 1]]}[id] || []).forEach(function (m) { put(m[0], y0 + m[1], 'd'); });
    return Object.keys(out).map(function (k) { return out[k]; });
  }
  // How each tone is made from the team's helmet colour.
  function tones(trim, skin) {
    var dark = trim[0] + trim[1] + trim[2] < 150, black = [0, 0, 0], white = [255, 255, 255];
    return {h: mix(trim, white, .2), s: mix(trim, black, dark ? .1 : .24), d: dark ? mix(trim, white, .36) : mix(trim, black, .42), b: [138, 86, 46], B: [96, 58, 30], f: skin};
  }
  function helmetOf(s) { var g = s && s.gear && s.gear.equipped, id = g && g.helmet; return has(HELMETS, id) ? id : ''; }

  var Style = {TATS: TATS, NECKS: NECKS, INKS: INKS, HELMETS: HELMETS, paintTats: paintTats, fieldTat: fieldTat, fieldHelmet: fieldHelmet, tones: tones, helmetOf: helmetOf, mix: mix};
  if (node) { module.exports = Style; return; }

  var LTB = root.LTB, C = root.RBC27Career, H = root.RBC27Journey, R = root.RBC27, UI = root.RBC27UI, L = root.RBC27CareerLook, G = root.RBC27CareerGear, B = root.RBC27CareerBuilder;
  if (!LTB || !C || !H || !R || !UI || !L || !G || !B) return;
  LTB.style = Style;
  var ui = H.ui;
  Object.keys(HELMETS).forEach(function (id) { var h = HELMETS[id]; G.items[id] = {name: h.name, price: h.price, slot: 'helmet', level: h.level, boost: h.boost, text: h.text, safe: h.safe}; });
  // A helmet with the team's logo on its side, for the store.
  Style.helmet = function (id, x, left, top, w) {
    var A = root.LTBHelmet, k = w / A.W, team = ui.team(x), d = A.DECAL, mark = id !== 'h-leather' && team.uid != null && team.uid >= 0 ? ui.logo(team.uid, left + d[0] * k, top + d[1] * k, d[2] * k, !!x.pro) : '';
    return '<img alt="" src="' + A.url(id, L.colours(x)) + '" style="position:absolute;pointer-events:none;image-rendering:pixelated;' + UI.at(left, top, w, w * A.H / A.W) + '">' + mark;
  };
  Style.safe = function (s) { var id = helmetOf(s); return id ? HELMETS[id].safe : 0; };

  // ---- On the field -----------------------------------------------------------------------------------
  var dot = null;
  function pixel() {
    if (dot != null) return dot;
    var c = root.document.createElement('canvas'), x = c.getContext('2d');
    c.width = c.height = 1; x.fillStyle = '#fff'; x.fillRect(0, 0, 1, 1);
    var id = root.sprite_add(c.toDataURL('image/png'), 1, false, false, 0, 0);
    return dot = Number.isFinite(id) && id >= 0 ? id : -1;
  }
  function paint(inst, x, y, w, h, rgb) {
    var id = pixel();
    if (id < 0 || !root.sprite_exists(id) || root.sprite_get_width(id) < 1) return;
    root.draw_sprite_ext(inst, id, 0, x, y, w, h, 0, rgb[0] | rgb[1] << 8 | rgb[2] << 16, 1);
  }
  function save() { var hs = root.global && root.global.rbCareerHS; return hs && hs.stage === 'game' ? hs : C.state(); }
  function isMine(inst) { try { var c = R.controller(); return !!c && !C.onlineBusy() && C.fullAllowed() && root.RBC27CareerMatchday.mine(inst, c); } catch (_) { return false; } }
  function drawHelmet(inst, s) {
    var id = helmetOf(s), parts = id && L.spriteRegions(inst.sprite_index, inst.image_index);
    if (!parts || !parts.shell || !parts.shell.length || !inst.gmlhelmet) return;
    var xs = Number(inst.image_xscale) || 1, ys = Number(inst.image_yscale) || 1, spr = inst.sprite_index;
    var left = inst.x - root.sprite_get_xoffset(spr) * xs, top = inst.y - num(inst.gmlz) - root.sprite_get_yoffset(spr) * ys;
    var h = inst.gmlhelmet, trim = [h[2], h[1], h[0]].map(function (v) { return Math.max(0, Math.min(255, Math.round(num(v) * 255))); });
    var tone = tones(trim, [inst.gmlcol_skin_r, inst.gmlcol_skin_g, inst.gmlcol_skin_b].map(function (v) { return Math.round(num(v) * 255); }));
    fieldHelmet(id, parts.shell, parts.bars).forEach(function (p) { paint(inst, left + p[0] * xs, top + p[1] * ys, xs, ys, tone[p[2]]); });
  }
  var objects = root.JSON_game && root.JSON_game.GMObjects, body = objects && objects.find(function (o) { return o && o.pName === 'obj_player'; });
  if (body && typeof body.DrawEvent === 'function') {
    var native = body.DrawEvent;
    body.DrawEvent = function (inst, other) {
      if (!isMine(inst)) return native.apply(this, arguments);
      var result = native.apply(this, arguments), s = save();
      try { if (s) drawHelmet(inst, s); } catch (e) { C.warn('helmet', e); }
      return result;
    };
  }

  // ---- Screens ---------------------------------------------------------------------------------------------
  var text = ui.text, box = ui.box, gold = ui.gold, green = ui.green, muted = ui.muted, RED = '#ff9a93', INK = 'var(--j-ink,#211930)', STRIP = 'var(--j-strip,#372a50)';
  var SKIN = [[93, 51, 36], [217, 160, 102], [238, 195, 154]];
  function lock(s, it) { return LTB.level(s).level >= it.level; }
  var SPOTS = [['left', 'LEFT ARM'], ['right', 'RIGHT ARM'], ['neck', 'NECK']];
  H.page('tattoos', function (x) {
    var f = H.frame(), look = L.defaults(x.s, x.p), t = tatsOf(look), tab = f.tab || 0, spot = SPOTS[Math.min(tab, 2)][0], shop = spot === 'neck' ? NECKS : TATS, out = '';
    function set(k, v) { return function () { look.ltbTat = {...t}; look.ltbTat[k] = v; }; }
    out += box(10, 34, 150, 197, INK) + L.portrait(x, 13, 40, 144) + text(t[spot] ? shop[t[spot]].name : 'CLEAN SKIN', 14, 186, 142, 16, 9, gold, 'center') + text(SPOTS[Math.min(tab, 2)][1], 14, 202, 142, 12, 7, muted, 'center') +
      text(spot === 'neck' ? '' : 'Sleeves cover arm ink.', 14, 215, 142, 12, 7, muted, 'center');
    SPOTS.forEach(function (n, i) { out += H.button(n[1], 166 + i * 102, 33, 99, 24, function () { f.tab = i; f.page = 0; }, i === tab ? 'j-selected' : 'j-tab'); });
    var ids = [''].concat(Object.keys(shop)), per = 10, pages = Math.ceil(ids.length / per), page = Math.min(f.page || 0, pages - 1);
    ids.slice(page * per, page * per + per).forEach(function (id, i) {
      var it = shop[id], l = 166 + 61 * (i % 5), y = 61 + 73 * Math.floor(i / 5), ok = !it || lock(x.s, it);
      out += H.button(ui.cell(flash(it && (it.arm || it.neck), SKIN[look.skin] || SKIN[1], inkOf(look), spot === 'neck' ? UI.at(7, 14, 46, 20) : UI.at(20, 4, 20, 40)) + text(it ? it.name : 'NONE', 2, 46, 56, 13, 7, '#fff', 'center') + text(ok ? '' : 'LEVEL ' + it.level, 2, 59, 56, 10, 7, RED, 'center')), l, y, 60, 70, ok ? set(spot, id) : null, (t[spot] || '') === id ? 'j-selected' : 'j-tab', true, {'aria-label': it ? it.name : 'None'});
    });
    out += text('INK', 168, 208, 30, 22, 8, muted);
    INKS.forEach(function (k, i) { out += H.button(ui.cell(box(4, 4, 44, 13, 'rgb(' + k[1] + ')')), 200 + 54 * i, 208, 52, 22, set('ink', i), num(t.ink) === i ? 'j-selected' : 'j-tab', true, {'aria-label': k[0] + ' ink'}); });
    return {title: 'TATTOO SHOP', extra: out, footer: (pages > 1 ? H.button('MORE', 152, 237, 70, 29, function () { f.page = (page + 1) % pages; }, 'j-tab') : '') + H.button('DONE', 316, 237, 154, 29, function () { if (x.p != null) B.sync(x.s, x.m, x.p); H.back(); }, 'j-primary')};
  });
})(typeof window !== 'undefined' ? window : globalThis);
