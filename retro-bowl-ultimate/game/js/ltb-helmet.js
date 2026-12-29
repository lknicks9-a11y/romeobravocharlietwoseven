/* LTB Retro Bowl Mod: helmet artwork, seen from the side and facing right.
 *
 * Each helmet is built from curves on a 96 x 84 grid, then filled in: the
 * padding inside the face opening, the shell (lit from above and in front so
 * it reads as round), panel lines and vents, the ear hole, the strap, and
 * the cage on top. draw(id) returns the grid; paint() colours it. */
(function (root) {
  'use strict';
  var W = 96, H = 84, cache = {};
  function curve(p0, p1, p2, p3, n) {
    var out = [];
    for (var i = 1; i <= n; i++) { var t = i / n, u = 1 - t; out.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]); }
    return out;
  }
  // [x, y] then either [x, y] for a straight line or [c1x, c1y, c2x, c2y, x, y] for a curve.
  function path(list) {
    var out = [list[0]], at = list[0];
    list.slice(1).forEach(function (s) { if (s.length === 2) { out.push(s); at = s; } else { out = out.concat(curve(at, [s[0], s[1]], [s[2], s[3]], [s[4], s[5]], 24)); at = [s[4], s[5]]; } });
    return out;
  }
  function inside(poly, x, y) {
    var hit = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) if (poly[i][1] > y !== poly[j][1] > y && x < (poly[j][0] - poly[i][0]) * (y - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]) hit = !hit;
    return hit;
  }
  // The shells. back: how far the tail swells; brow: how far the front reaches.
  function shell(id) {
    if (id === 'h-leather') return path([[67, 34], [66, 17, 53, 7, 37, 7], [18, 7, 6, 20, 6, 38], [6, 50, 9, 58, 16, 63], [24, 66], [30, 66, 33, 70, 36, 76], [42, 78, 47, 74, 49, 68], [50, 58, 50, 50, 54, 44], [58, 38, 62, 36, 67, 34]]);
    if (id === 'h-shadow') return path([[69, 33], [64, 16], [48, 5], [30, 5], [12, 14], [4, 32], [7, 52], [15, 66], [34, 68], [42, 78], [58, 79], [64, 72], [58, 62], [52, 52], [52, 42], [58, 35], [69, 33]]);
    var back = {'h-f7': -1, 'h-axiom': -2, 'h-zero2': 0, 'h-speedflex': 0}[id]; back = back == null ? 2 : back;
    var jaw = id === 'h-classic' ? 0 : id === 'h-axiom' ? 5 : 3;
    return path([[68, 32], [66, 14, 53, 4, 37, 4], [17, 4, 5 + back, 18, 4 + back, 36], [3 + back, 50, 8 + back, 60, 15, 66], [22, 69, 30, 67, 36, 67], [42, 69, 46, 77, 54, 79], [61 + jaw, 81, 66 + jaw, 77, 66 + jaw, 71], [64 + jaw, 63, 56, 62, 53, 56], [49, 49, 49, 41, 54, 36], [58, 33, 63, 33, 68, 32]]);
  }
  function draw(id) {
    if (cache[id]) return cache[id];
    var kind = [], tone = [], x, y, i, poly = shell(id), old = id === 'h-leather', sharp = id === 'h-shadow';
    for (i = 0; i < W * H; i++) { kind.push(''); tone.push(0); }
    function at(x, y) { return x >= 0 && y >= 0 && x < W && y < H ? y * W + x : -1; }
    function fill(p, k, t) { for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) if (inside(p, x + .5, y + .5)) { kind[y * W + x] = k; tone[y * W + x] = typeof t === 'function' ? t(x, y) : t; } }
    // A brush stroke. on: only paint over these kinds.
    function stroke(points, size, k, t, on) {
      var p = path(points), r = size / 2;
      for (var i = 1; i < p.length; i++) { var a = p[i - 1], b = p[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2));
        for (var s = 0; s <= n; s++) { var cx = a[0] + (b[0] - a[0]) * s / n, cy = a[1] + (b[1] - a[1]) * s / n; for (var yy = Math.floor(cy - r); yy <= cy + r; yy++) for (var xx = Math.floor(cx - r); xx <= cx + r; xx++) { var q = at(xx, yy); if (q >= 0 && Math.hypot(xx + .5 - cx, yy + .5 - cy) <= r + .2 && (!on || on.indexOf(kind[q]) >= 0)) { if (k) kind[q] = k; tone[q] = t == null ? tone[q] : typeof t === 'function' ? t(tone[q]) : t; } } } }
    }
    // Light: a sphere for smooth shells, flat facets for the angular one.
    function light(x, y) {
      var nx = (x - 36) / 36, ny = (y - 36) / 38, d = nx * nx + ny * ny, nz = Math.sqrt(Math.max(0, 1 - Math.min(1, d)));
      if (sharp) { var a = Math.atan2(y - 40, x - 32), f = Math.round(a / .62) * .62; nx = Math.cos(f) * .72; ny = Math.sin(f) * .72; nz = .55; if (d < .2) { nx = .1; ny = -.25; nz = .9; } }
      return nx * .3 - ny * .72 + nz * .62;
    }
    // Inside of the helmet, seen through the face opening.
    if (!old) {
      fill(path([[52, 32], [68, 31], [71, 42, 71, 56, 67, 70], [56, 72], [48, 58], [48, 42], [52, 32]]), 'in', 0);
      fill(path([[52, 36], [60, 35], [62, 44, 58, 54, 62, 64], [56, 64], [49, 54], [49, 42], [52, 36]]), 'pad', 0);
      stroke([[50, 47], [60, 47]], 1.4, 'pad', -1); stroke([[52, 57], [61, 57]], 1.4, 'pad', -1);
    } else fill(path([[54, 38], [62, 37], [58, 46, 56, 58, 54, 66], [48, 66], [50, 52], [54, 38]]), 'pad', 0);
    fill(poly, 'shell', light);
    function panel(points, size) { stroke(points.map(function (p) { return p.map(function (v, i) { return i % 2 ? v + 1.4 : v; }); }), size || 1.5, '', function (t) { return t + .22; }, ['shell']); stroke(points, size || 1.6, 'line', 0, ['shell', 'line']); }
    function vent(points, size) { stroke(points.map(function (p) { return p.map(function (v, i) { return i % 2 ? v + 1.6 : v; }); }), size || 3.4, '', function (t) { return t + .25; }, ['shell']); stroke(points, size || 3.4, 'vent', 0, ['shell', 'line', 'vent']); }
    // A stripe over the crown, following the shell's own edge.
    if (!old && !sharp && id !== 'h-ls2') stroke([[62, 19], [55, 9, 46, 5.5, 37, 5.5], [22, 5.5, 11, 14, 7, 27]], 4.4, 'stripe', light(36, 8), ['shell']);
    if (id === 'h-classic') { vent([[24, 15], [26, 14]], 3.6); vent([[40, 13], [42, 13]], 3.6); }
    if (id === 'h-speed') { vent([[17, 25], [22, 17, 28, 14, 35, 13]]); vent([[20, 32], [25, 25, 31, 22, 38, 21]], 3); panel([[10, 52], [22, 56, 34, 56, 44, 50]]); vent([[45, 31], [50, 25]], 3); }
    if (id === 'h-speedflex') {
      // The hinged panel cut into the front, the long vents behind it and the jaw cut.
      panel([[41, 8], [43, 14, 44, 20, 43, 26], [49, 30, 56, 30, 63, 27]], 2.2); vent([[43, 26], [49, 30, 56, 30, 61, 28]], 2.4); stroke([[47, 13], [53, 15, 57, 19, 60, 23]], 3, '', function (t) { return t + .16; }, ['shell']);
      vent([[13, 31], [19, 21, 26, 16, 35, 14]], 3.8); vent([[17, 39], [23, 31, 29, 27, 36, 25]], 3); panel([[36, 62], [44, 60, 50, 64, 56, 71]], 2); panel([[8, 50], [18, 54, 26, 54, 32, 50]]);
    }
    if (id === 'h-f7') {
      // Raised plates that overlap on the crown, a stepped tail and the three-sided vent.
      fill(path([[14, 17], [24, 7, 36, 3, 46, 6], [48, 13], [36, 11, 27, 16, 20, 25], [14, 17]]), 'shell', function (x, y) { return light(x, y) + .16; }); fill(path([[50, 9], [57, 12, 62, 18, 64, 25], [54, 24], [51, 19, 49, 16, 48, 14], [50, 9]]), 'shell', function (x, y) { return light(x, y) + .16; });
      vent([[20, 26], [27, 17, 36, 12, 48, 14]], 2.6); vent([[48, 14], [51, 18, 53, 22, 54, 25], [64, 26]], 2.2); vent([[7, 36], [20, 34]], 2.6); panel([[6, 45], [20, 44], [30, 40]], 2); vent([[40, 34], [47, 27], [48, 35], [40, 35]], 2.4);
    }
    if (id === 'h-shadow') { vent([[14, 28], [30, 12]], 3.4); vent([[19, 34], [35, 18]], 3); panel([[5, 44], [28, 38], [48, 40]], 2); vent([[44, 32], [54, 19]], 3); panel([[36, 68], [48, 62], [60, 72]], 2); }
    if (id === 'h-zero2') {
      fill(path([[49, 7], [58, 11, 65, 20, 67, 31], [56, 34], [54, 24, 52, 15, 47, 9], [49, 7]]), 'bumper', function (x, y) { return light(x, y) + .1; });
      vent([[47, 8], [52, 15, 54, 24, 55, 34]], 2.2); vent([[29, 6], [27, 16, 27, 24, 28, 31]], 2.2); panel([[5, 33], [18, 31, 36, 31, 50, 36]], 2); vent([[12, 42], [22, 42]], 3); vent([[13, 49], [22, 49]], 3);
    }
    if (id === 'h-ls2') {
      // The lattice shows through two long windows.
      [path([[14, 32], [18, 19, 30, 11, 44, 11], [45, 19], [33, 19, 25, 25, 21, 35], [14, 32]]), path([[48, 12], [55, 15, 60, 21, 62, 28], [54, 29], [52, 23, 50, 20, 47, 19], [48, 12]])].forEach(function (p) {
        fill(p, 'vent', 0); for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) if (inside(p, x + .5, y + .5) && ((x + y) % 6 < 2 || (x - y + 120) % 6 < 2)) { kind[y * W + x] = 'mesh'; tone[y * W + x] = 0; } });
      panel([[7, 47], [20, 50, 34, 50, 46, 44]], 2);
    }
    if (id === 'h-axiom') { fill(path([[10, 23], [18, 10, 30, 6, 41, 7], [44, 14], [32, 14, 24, 19, 19, 30], [10, 23]]), 'shell', function (x, y) { return light(x, y) + .16; }); vent([[19, 31], [24, 20, 32, 15, 45, 15]], 2.6); vent([[45, 15], [51, 18, 56, 23, 59, 31]], 2.4); vent([[9, 42], [18, 39, 26, 38, 33, 39]], 3); panel([[37, 62], [46, 59, 54, 64, 62, 74]], 2.2); }
    if (old) { [[[37, 7], [38, 20, 38, 30, 36, 44]], [[13, 20], [24, 30, 44, 34, 62, 28]], [[7, 44], [20, 48, 36, 48, 50, 46]]].forEach(function (p) { panel(p, 2); }); stroke([[40, 74], [48, 80], [58, 74]], 3, 'strap', 0); }
    // Ear hole.
    if (old) [[24, 56], [30, 53], [30, 60]].forEach(function (p) { stroke([p, [p[0] + .1, p[1]]], 3.4, 'vent', 0); });
    else { stroke([[34, 52], [34.1, 52]], 9, '', function (t) { return t - .2; }, ['shell']); stroke([[34, 52], [34.1, 52]], 6.4, 'vent', 0); }
    // A dark edge where the shell ends.
    var edge = []; for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (kind[y * W + x] === 'shell' || kind[y * W + x] === 'stripe' || kind[y * W + x] === 'bumper') { if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(function (d) { var q = at(x + d[0], y + d[1]); return q < 0 || kind[q] === '' || kind[q] === 'in' || kind[q] === 'pad'; })) edge.push(y * W + x); }
    edge.forEach(function (q) { kind[q] = 'edge'; });
    if (!old) {
      // Chin strap, then the cage: a dark copy one step down first, so the bars look round.
      stroke([[42, 60], [54, 66, 62, 74, 70, 78]], 3, 'strap', 0); stroke([[70, 77], [76, 79], [78, 74]], 4.6, 'strap', 0);
      var bars = {
        'h-classic': [[[62, 38], [74, 36, 82, 40, 85, 48], [86, 58, 82, 68, 74, 73], [62, 72]], [[54, 52], [70, 50, 80, 51, 86, 54]], [[56, 62], [70, 61, 78, 62, 84, 63]], [[74, 51], [74, 73]]],
        'h-speed': [[[66, 32], [78, 33, 86, 40, 89, 50], [89, 62, 84, 71, 74, 77], [66, 77]], [[52, 49], [68, 47, 80, 48, 89, 51]], [[54, 59], [70, 58, 80, 59, 89, 60]], [[62, 69], [74, 68, 80, 68, 86, 68]], [[78, 48], [79, 60, 78, 68, 75, 76]], [[72, 34], [76, 40, 78, 44, 79, 48]]],
        'h-speedflex': [[[67, 31], [80, 31, 88, 39, 91, 50], [91, 63, 86, 72, 76, 79], [69, 78]], [[52, 47], [66, 44, 80, 45, 91, 50]], [[54, 58], [70, 57, 82, 58, 91, 60]], [[66, 69], [76, 69, 82, 69, 88, 69]], [[82, 46], [83, 58, 82, 70, 78, 78]], [[68, 57], [70, 64, 70, 70, 70, 77]]],
        'h-f7': [[[66, 31], [79, 32, 87, 39, 90, 49], [90, 62, 85, 72, 75, 78], [68, 78]], [[53, 50], [64, 42, 74, 38, 85, 38]], [[53, 50], [68, 49, 80, 50, 90, 52]], [[56, 61], [70, 60, 82, 61, 90, 61]], [[67, 70], [76, 70, 82, 70, 87, 69]], [[80, 50], [81, 60, 80, 68, 76, 77]]],
        'h-shadow': [[[66, 32], [80, 34], [90, 48], [88, 64], [76, 79], [66, 78]], [[53, 49], [72, 46], [90, 49]], [[56, 60], [74, 58], [89, 61]], [[76, 34], [80, 48], [80, 60], [76, 78]], [[66, 70], [84, 69]]],
        'h-zero2': [[[66, 33], [78, 34, 86, 41, 89, 51], [89, 63, 84, 72, 74, 78], [67, 77]], [[52, 49], [68, 47, 80, 48, 89, 52]], [[55, 60], [70, 59, 81, 60, 89, 61]], [[66, 69], [76, 69, 81, 69, 86, 69]], [[72, 47], [73, 58, 73, 68, 72, 77]], [[81, 49], [82, 60, 81, 69, 78, 75]]],
        'h-ls2': [[[67, 31], [80, 31, 88, 39, 91, 50], [91, 63, 86, 72, 76, 79], [68, 78]], [[52, 48], [68, 44, 80, 44, 90, 48]], [[55, 60], [70, 58, 82, 59, 91, 61]], [[78, 46], [80, 58, 80, 70, 76, 78]], [[67, 70], [76, 69, 82, 69, 87, 69]]],
        'h-axiom': [[[67, 31], [81, 31, 90, 40, 92, 51], [92, 64, 87, 73, 77, 80], [70, 79]], [[54, 56], [70, 54, 83, 55, 92, 57]], [[60, 66], [72, 65, 82, 65, 90, 66]], [[80, 55], [81, 64, 80, 72, 78, 79]]]}[id];
      // The Axiom's clear visor sits behind its cage.
      if (id === 'h-axiom') fill(path([[56, 35], [68, 32], [80, 33, 87, 41, 89, 52], [70, 54], [54, 52], [52, 44], [56, 35]]), 'visor', function (x, y) { return (x + y) % 23 < 5 ? 1 : 0; });
      bars.forEach(function (b) { stroke(b.map(function (p) { return p.map(function (v, i) { return i % 2 ? v + 1.6 : v; }); }), 2.6, 'bar', -1); });
      bars.forEach(function (b) { stroke(b, 2.4, 'bar', 0); });
      bars.forEach(function (b) { stroke(b.map(function (p) { return p.map(function (v, i) { return i % 2 ? v - .7 : v; }); }), .8, 'bar', 1); });
      // Clips that hold the cage on.
      [[65, 32], [60, 71]].forEach(function (p) { stroke([p, [p[0] + 3, p[1]]], 3.4, 'clip', 0); });
    }
    return cache[id] = {w: W, h: H, kind: kind, tone: tone};
  }
  function mix(a, b, k) { return a.map(function (v, i) { return Math.round(v * (1 - k) + b[i] * k); }); }
  // The colour of one grid cell, or null. c: {trim, mask, logo} as rgb lists.
  function colour(id, g, i, c) {
    var k = g.kind[i], t = g.tone[i], old = id === 'h-leather', trim = old ? [138, 86, 46] : c.trim, sum = trim[0] + trim[1] + trim[2], black = [0, 0, 0], white = [255, 255, 255];
    function lit(base) { return t > .93 ? mix(base, white, sum > 600 ? .9 : .5) : t > .8 ? mix(base, white, sum > 600 ? .6 : .24) : t > .6 ? base : t > .36 ? mix(base, black, .16) : t > .1 ? mix(base, black, .32) : mix(base, black, .46); }
    if (sum < 90) trim = mix(trim, white, .1);
    if (!k) return null;
    if (k === 'shell') return lit(trim);
    if (k === 'stripe') { var s = c.logo || white; return lit(Math.abs(s[0] - trim[0]) + Math.abs(s[1] - trim[1]) + Math.abs(s[2] - trim[2]) < 90 ? mix(trim, sum > 380 ? black : white, .35) : s); }
    if (k === 'bumper') return lit(mix(trim, sum > 380 ? black : white, .22));
    if (k === 'line') return mix(trim, black, .55);
    if (k === 'edge') return sum < 200 ? mix(trim, white, .3) : mix(trim, black, .6);
    if (k === 'vent') return [20, 17, 26];
    if (k === 'mesh') return mix(trim, white, .35);
    if (k === 'in') return [34, 30, 42];
    if (k === 'pad') return t < 0 ? [58, 52, 68] : old ? [96, 62, 38] : [84, 78, 96];
    if (k === 'strap') return old ? [92, 58, 32] : [236, 234, 240];
    if (k === 'clip') return [60, 58, 68];
    if (k === 'visor') return t ? [186, 214, 232] : [98, 128, 152];
    if (k === 'bar') { var m = c.mask || [190, 190, 196], ms = m[0] + m[1] + m[2]; if (ms < 90) m = [58, 58, 66]; return t < 0 ? mix(m, black, .55) : t > 0 ? mix(m, white, .45) : m; }
    return trim;
  }
  // The shell's bounds for a logo decal, in grid cells: [x, y, size].
  var DECAL = [11, 27, 27];
  var api = {W: W, H: H, DECAL: DECAL, draw: draw, colour: colour};
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  // A picture of a helmet in a team's colours, kept once made.
  var made = {};
  api.url = function (id, c) {
    var key = [id, c.trim, c.mask, c.logo].join('|');
    if (made[key]) return made[key];
    var g = draw(id), v = root.document.createElement('canvas'), x = v.getContext('2d');
    v.width = W; v.height = H;
    var img = x.createImageData(W, H);
    for (var i = 0; i < g.kind.length; i++) { var p = colour(id, g, i, c); if (p) { img.data[i * 4] = p[0]; img.data[i * 4 + 1] = p[1]; img.data[i * 4 + 2] = p[2]; img.data[i * 4 + 3] = 255; } }
    x.putImageData(img, 0, 0);
    if (Object.keys(made).length > 60) made = {};
    return made[key] = v.toDataURL('image/png');
  };
  root.LTBHelmet = api;
})(typeof window !== 'undefined' ? window : globalThis);
