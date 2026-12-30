/* LTB Retro Bowl Mod: facial hair.
 *
 * Heads differ: narrow or wide, the mouth higher or lower, some drawn with a
 * beard already. So a style is not a picture. The mouth and the jaw line of
 * the head are measured first, whatever beard it came with is shaved off, and
 * the style is then grown along that jaw, on the 32 pixel portrait.
 *
 * Saved with the look: ltbBeard (style, none = as the head came) and
 * ltbBeardDye (colour, none = the hair's own). */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  // [id, name, level]
  var BEARDS = {};
  [['clean', 'CLEAN SHAVE', 1], ['stubble', 'STUBBLE', 1], ['heavy', 'HEAVY STUBBLE', 1], ['stache', 'MUSTACHE', 1], ['pencil', 'PENCIL STACHE', 1], ['soul', 'SOUL PATCH', 1], ['goatee', 'GOATEE', 1],
    ['strap', 'CHIN STRAP', 1], ['vandyke', 'VAN DYKE', 1], ['circle', 'CIRCLE BEARD', 1], ['short', 'SHORT BEARD', 1], ['full', 'FULL BEARD', 1], ['fade', 'FADED BEARD', 2], ['curtain', 'CURTAIN', 2],
    ['chops', 'MUTTON CHOPS', 3], ['handlebar', 'HANDLEBAR', 3], ['horseshoe', 'HORSESHOE', 4], ['big', 'BIG BEARD', 5], ['braid', 'BRAIDED', 7], ['playoff', 'PLAYOFF BEARD', 9]
  ].forEach(function (r) { BEARDS[r[0]] = {id: r[0], name: r[1], short: r[1].replace(/ (SHAVE|BEARD|STUBBLE|STACHE)$/, '').replace('MUTTON ', ''), level: r[2]}; });
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function far(px, i, c) { return Math.abs(px[i] - c[0]) + Math.abs(px[i + 1] - c[1]) + Math.abs(px[i + 2] - c[2]); }
  function lip(px, i) { return px[i + 3] && (px[i] > 80 && px[i + 2] > px[i + 1] + 10 && px[i] > px[i + 1] + 20 || px[i] > 225 && px[i + 1] > 225 && px[i + 2] > 225); }

  // The art has four skins, each with its own shades. Anything else on a jaw is hair.
  var TONES = {'116,65,43': [[93, 51, 34], [140, 78, 52]], '143,86,59': [[93, 51, 34], [102, 57, 49], [116, 65, 43]], '217,160,102': [[186, 136, 87]], '238,195,154': [[217, 160, 102], [186, 136, 87]]};
  var CHIN = 18; // the line under every chin, where the neck starts

  // Where the mouth is, how wide the face is on each row, and its two skin tones.
  function measure(px, w, shape) {
    var skin = shape.skin, eye = shape.eye, thin = shape.thin, lo = 11 + thin, hi = 21 - thin, x, y, n, top = 0, end = 0, shade = null;
    if (!skin) return null;
    function at(x, y) { return (y * w + x) * 4; }
    for (y = Math.max(13, eye + 2); y < 19; y++) {
      for (n = 0, x = 13; x < 20; x++) if (lip(px, at(x, y))) n++;
      if (n >= 2) { if (!top) top = y; end = y; } else if (top) break;
    }
    if (!top) top = end = clamp(eye + 5, 14, 16);
    // The nose is drawn in the skin's shade, and no beard ever covers it.
    var tones = TONES[skin.join()] || [shape.edge || skin.map(function (v) { return Math.round(v * .82); })], best = 0;
    tones.forEach(function (t) { for (n = 0, y = eye + 1; y < top; y++) for (x = 14; x < 19; x++) if (px[at(x, y) + 3] && far(px, at(x, y), t) <= 6) n++; if (n > best) { best = n; shade = t; } });
    shade = shade || tones[0];
    var left = {}, right = {}, l = lo, r = hi;
    for (y = eye + 1; y <= end; y++) {
      for (x = 16; x > lo && px[at(x - 1, y) + 3]; x--) {} l = Math.max(l, x); left[y] = l;
      for (x = 16; x < hi && px[at(x + 1, y) + 3]; x++) {} r = Math.min(r, x); right[y] = r;
    }
    // Below the mouth the neck is behind the chin: the jaw closes one step a row.
    l = Math.min(Math.max(l, 12), 13); r = Math.max(Math.min(r, 20), 19);
    left[end + 1] = l; right[end + 1] = r; left[end + 2] = 13; right[end + 2] = 19; left[end + 3] = 14; right[end + 3] = 18;
    return {top: top, end: end, eye: eye, left: left, right: right, skin: skin, shade: shade, tones: tones, lo: lo, hi: hi};
  }
  // The colour of the brows is the colour this head's beard would be.
  function natural(px, w, shape) {
    var best = null, sum = 1e9;
    for (var y = shape.brow - 1; y <= shape.brow; y++) for (var x = 12; x < 21; x++) {
      var i = (y * w + x) * 4, t = px[i] + px[i + 1] + px[i + 2];
      if (px[i + 3] && x !== 16 && far(px, i, shape.skin) > 60 && t < sum) { sum = t; best = [px[i], px[i + 1], px[i + 2]]; }
    }
    best = best || [28, 26, 32];
    return [best, best.map(function (v) { return Math.round(v * .62); }), best.map(function (v) { return Math.min(255, Math.round(v * 1.25 + 22)); })];
  }
  // Take off the beard the head was drawn with. Eyes, lips, earrings and chains stay.
  function shave(px, w, m) {
    function bare(i) { return far(px, i, m.skin) <= 6 || m.tones.some(function (t) { return far(px, i, t) <= 6; }); }
    function set(i, c) { px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; }
    var x, y, i, line = 0;
    for (y = m.eye + 2; y <= CHIN + 2; y++) {
      var l = m.left[y], r = m.right[y], neck = y > m.end, a = neck ? y > CHIN + 1 ? 14 : 12 : m.lo, b = 32 - a;
      for (x = a; x <= b; x++) {
        i = (y * w + x) * 4;
        // Next to the nose there is nothing to shave, only the sides.
        if (y < m.top - 2 && x > l + 2 && x < r - 2) continue;
        if (!px[i + 3] || bare(i) || lip(px, i) || px[i + 2] > px[i] + 20 || px[i] > 200 && px[i + 2] < 60 && px[i + 1] > 170) continue;
        var rim = !neck && (x === l || x === r), jaw = y === m.end + 1 && (x === l + 1 || x === r - 1);
        if (rim && y <= m.eye + 2) continue; // sideburns are hair
        set(i, rim || jaw || y === CHIN && x > 13 && x < 19 ? m.shade : m.skin);
      }
    }
    for (y = CHIN - 1; y <= CHIN + 1; y++) for (x = 14; x < 19; x++) if (far(px, (y * w + x) * 4, m.shade) <= 6) line++;
    if (line < 3) for (x = 14; x < 19; x++) set((CHIN * w + x) * 4, m.shade);
  }
  // Every pixel of a style: [x, y, tone, strength]. tone 0 the colour, 1 darker, 2 lighter.
  function grow(style, m) {
    var out = [], T = m.top, E = m.end;
    function put(x, y, tone, k) { out.push([x, y, tone || 0, k == null ? 1 : k]); }
    function row(x0, x1, y, tone, k) { for (var x = x0; x <= x1; x++) put(x, y, tone, k); }
    function sides(y0, y1, n, k) { for (var y = y0; y <= y1; y++) for (var i = 0; i < n; i++) { put(m.left[y] + i, y, 0, typeof k === 'function' ? k(y) : k); put(m.right[y] - i, y, 0, typeof k === 'function' ? k(y) : k); } }
    // Cheeks to chin. k: strength, or a function of the row.
    function whole(k, under) {
      var s = typeof k === 'function' ? k : function () { return k; };
      sides(m.eye + 2, T - 3, 1, s); if (T - 2 > m.eye + 1) sides(T - 2, T - 2, 2, s);
      for (var y = T - 1; y <= E + 1; y++) row(m.left[y], m.right[y], y, 0, s(y));
      row(13, 19, E + 2, 0, s(E + 2)); if (under) row(14, 18, E + 3, 0, s(E + 3));
    }
    function mustache() { row(14, 18, T - 1); put(13, T); put(19, T); }
    if (style === 'stubble') whole(.34);
    if (style === 'heavy') whole(.6);
    if (style === 'stache') mustache();
    if (style === 'pencil') { row(14, 15, T - 1); row(17, 18, T - 1); }
    if (style === 'soul') { put(16, E + 1); put(16, E + 2, 1); }
    if (style === 'goatee' || style === 'vandyke') { row(15, 17, E + 1); row(14, 18, E + 2); row(15, 17, E + 3, 1); }
    if (style === 'vandyke') { mustache(); put(16, E + 4, 1); }
    if (style === 'circle') { row(13, 19, T - 1); for (var y = T; y <= E; y++) { put(13, y); put(19, y); } row(13, 19, E + 1); row(14, 18, E + 2); row(15, 17, E + 3, 1); }
    if (style === 'strap') { sides(m.eye + 2, E, 1); put(m.left[E + 1], E + 1); put(m.right[E + 1], E + 1); put(m.left[E + 1] + 1, E + 1); put(m.right[E + 1] - 1, E + 1); row(13, 19, E + 2); }
    if (style === 'short') whole(.86);
    if (style === 'full') whole(1, true);
    if (style === 'fade') { var from = m.eye + 2; whole(function (y) { return clamp(.22 + (y - from) * .2, .22, 1); }, true); }
    if (style === 'curtain') { sides(m.eye + 2, T - 3, 1); sides(Math.max(m.eye + 2, T - 2), E, 2); row(m.left[E + 1], 14, E + 1); row(18, m.right[E + 1], E + 1); row(13, 19, E + 2); row(14, 18, E + 3); }
    if (style === 'chops') { sides(m.eye + 2, T - 3, 1); if (T - 2 > m.eye + 1) sides(T - 2, T - 2, 2); sides(T - 1, E, 3); row(m.left[E + 1], m.left[E + 1] + 2, E + 1); row(m.right[E + 1] - 2, m.right[E + 1], E + 1); }
    if (style === 'handlebar') { row(13, 19, T - 1); put(12, T - 1); put(20, T - 1); put(12, T - 2); put(20, T - 2); put(16, T - 1, 1); }
    if (style === 'horseshoe') { row(13, 19, T - 1); for (var z = T; z <= E + 2; z++) { put(13, z); put(19, z); if (z > E) { put(14, z, 1); put(18, z, 1); } } }
    if (style === 'big' || style === 'playoff') {
      whole(1, true); row(12, 20, E + 2); row(12, 20, E + 3); row(13, 19, E + 4); row(14, 18, E + 5);
      if (style === 'playoff') { row(12, 20, E + 4); row(13, 19, E + 5); row(13, 19, E + 6); row(14, 18, E + 7); row(15, 17, E + 8); }
      // Long hair shows its strands.
      for (var v = E + 2; v <= E + (style === 'big' ? 5 : 8); v++) for (var u = 13; u <= 19; u++) if ((u * 3 + v * 2) % 7 === 0) put(u, v, 2, .55); else if ((u + v * 3) % 5 === 0) put(u, v, 1);
    }
    if (style === 'braid') { whole(1, true); for (var q = E + 3; q <= E + 8; q++) { row(15, 17, q, (q - E) % 2 ? 0 : 1); put(16, q, (q - E) % 2 ? 2 : 0, .7); } row(15, 17, E + 6, 2); put(16, E + 9, 1); }
    // The lips stay clear.
    return out;
  }
  function has(id) { return Object.prototype.hasOwnProperty.call(BEARDS, id || '-'); }
  // before: shave (under tattoos and hair). after: grow the style.
  function before(px, w, look, shape) {
    if (!look || !has(look.ltbBeard) || w !== 32 || !shape || !shape.skin) return null;
    var m = measure(px, w, shape);
    if (!m) return null;
    m.own = natural(px, w, shape);
    shave(px, w, m);
    return m;
  }
  function after(px, w, look, m, dye) {
    if (!m) return;
    var c = dye || m.own, h = px.length / 4 / w;
    grow(look.ltbBeard, m).forEach(function (p) {
      var i = (p[1] * w + p[0]) * 4;
      if (p[0] < 0 || p[0] >= w || p[1] < 0 || p[1] >= h || p[1] <= m.end && (lip(px, i) || !px[i + 3])) return;
      for (var n = 0; n < 3; n++) px[i + n] = Math.round(px[i + n] * (1 - p[3]) + c[p[2]][n] * p[3]);
      px[i + 3] = 255;
    });
  }
  var Beard = {BEARDS: BEARDS, measure: measure, grow: grow, before: before, after: after, has: has};
  if (node) { module.exports = Beard; return; }
  root.LTBBeard = Beard;
})(typeof window !== 'undefined' ? window : globalThis);
