/* LTB Retro Bowl Mod: equipment.
 *
 * You unlock styles (quarter sleeves, elbow braces, three-stripe cleats, camo,
 * pacifiers), never colours: every plain style comes in any colour for free.
 * Gear is looks only. The exceptions are the special items for the biggest
 * moments of a career and for Legend badges, which add a little on game day.
 *
 * One player drawing (the "doll", 32 x 60: the portrait plus legs) shows every
 * item where it is worn, and the same items are painted on the field sprite.
 *
 * To add an item: one line in ITEMS. To add a pattern: one line in PATTERNS. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  function num(v) { v = Number(v); return Number.isFinite(v) ? v : 0; }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function mix(a, b, k) { return a.map(function (v, i) { return Math.round(v * (1 - k) + b[i] * k); }); }
  function hex(h) { return h.match(/../g).map(function (v) { return parseInt(v, 16); }); }
  function light(c) { return c[0] * .3 + c[1] * .59 + c[2] * .11; }
  var BLACK = [28, 27, 34], WHITE = [240, 241, 245], SILVER = [196, 204, 216], GOLD = [240, 184, 52];

  // slot id, name, what it is called when nothing is on
  var SLOTS = [['sleeves', 'SLEEVES', 'BARE ARMS'], ['elbow', 'ELBOWS', 'NOTHING'], ['wrist', 'WRISTS', 'NOTHING'], ['gloves', 'GLOVES', 'BARE HANDS'], ['mouth', 'MOUTHPIECE', 'NOTHING', 'MOUTH'], ['face', 'EYE BLACK', 'CLEAN FACE', 'FACE'],
    ['mask', 'VISOR', 'NO VISOR'], ['extra', 'PADDING', 'NOTHING'], ['towel', 'TOWEL', 'NOTHING'], ['legs', 'LEGS', 'NOTHING'], ['socks', 'SOCKS', 'TEAM SOCKS'], ['cleats', 'CLEATS', 'TEAM CLEATS']];
  // Free colours for every style that does not bring its own.
  var TINTS = [['team', 'TEAM'], ['trim', 'TRIM'], ['white', 'WHITE', 'f0f1f5'], ['black', 'BLACK', '1c1b22'], ['gray', 'GRAY', '8f96a3'], ['red', 'RED', 'd3222a'], ['blue', 'BLUE', '2f7bff'], ['gold', 'GOLD', 'eeae33'], ['volt', 'VOLT', 'c8ff2e'], ['pink', 'PINK', 'ff6fb5']];
  // u: across the arm or leg from the outside in. v: down from the shoulder.
  // Returns which of the item's colours to use: 0 main, 1 second, 2 shade, 3 third.
  function hash(u, v, k) { var h = (u * 73 + v * 151 + k * 37) % 97; return (h * h + 11 * h) % 97; }
  var PATTERNS = {
    solid: function () { return 0; },
    seams: function (u, v) { return u === 1 ? 2 : v % 4 === 3 ? 2 : 0; },
    stripes3: function (u, v) { return u < 2 && v % 2 === 1 && v < 7 ? 1 : 0; },
    rings: function (u, v) { return v % 3 === 1 ? 1 : 0; },
    camo: function (u, v) { var h = hash(u >> 1, v >> 1, 5); return h < 30 ? 1 : h < 58 ? 2 : 0; },
    tiger: function (u, v) { var h = (v * 2 + u) % 5; return h === 0 || h === 1 && u < 2 ? 1 : 0; },
    drip: function (u, v) { return v <= [3, 5, 2, 4, 3][u % 5] ? 0 : 1; },
    bolt: function (u, v) { return ['..1.', '.11.', '11..', '1111', '..11', '.11.', '11..', '1...'][v % 8][u % 4] === '1' ? 1 : 0; },
    flames: function (u, v) { var t = 6 - [2, 0, 3, 1, 2][u % 5]; return v >= t + 2 ? 3 : v >= t ? 1 : 0; },
    bones: function (u, v) { return v % 5 === 0 ? u % 4 !== 0 ? 1 : 0 : u === 1 || u === 2 ? 1 : 0; },
    snake: function (u, v) { return (u + v) % 2 ? (v % 4 < 2 ? 1 : 2) : 0; },
    usa: function (u, v) { return v < 4 ? (u + v) % 2 ? 0 : 1 : v % 2 ? 3 : 1; },
    galaxy: function (u, v) { var h = hash(u, v, 9); return h < 12 ? 1 : h < 38 ? 3 : h < 60 ? 2 : 0; },
    checker: function (u, v) { return (u + v) % 2; },
    tape: function (u, v) { return (v * 2 + u) % 3 === 0 ? 2 : 0; },
    money: function (u, v) { return v % 3 === 1 && (u === 1 || u === 2) ? 1 : v % 3 === 0 ? 2 : 0; },
    bling: function (u, v) { return (u * 3 + v * 2) % 5 === 0 ? 1 : (u + v) % 3 === 0 ? 2 : 0; }
  };

  var ITEMS = {}, order = 0;
  // o: art settings. ink: fixed colours. need, needText, boost: special items.
  function add(slot, rows) {
    rows.forEach(function (r) {
      var it = Object.assign({slot: slot, name: r[1], level: r[2], price: r[3], order: order++, pat: 'solid'}, r[4] || {});
      if (it.ink) it.ink = it.ink.split(' ').map(hex);
      it.boost = it.boost || null;
      ITEMS[r[0]] = it;
    });
  }
  add('sleeves', [
    ['sl-quarter', 'QUARTER SLEEVES', 1, 0, {to: 3}], ['sl-three', '3/4 SLEEVES', 1, 60, {to: 6}], ['sl-long', 'LONG SLEEVES', 1, 60, {to: 9}],
    ['sl-left', 'LEFT ARM SLEEVE', 2, 80, {to: 9, arm: 'left'}], ['sl-right', 'RIGHT ARM SLEEVE', 2, 80, {to: 9, arm: 'right'}],
    ['sl-techfit', 'ADIDAS TECHFIT', 3, 140, {to: 9, pat: 'stripes3', tint: 'black'}], ['sl-combat', 'NIKE PRO DRI-FIT 4.0', 4, 150, {to: 9, pat: 'seams', tint: 'black'}], ['sl-hex', 'McDAVID HEX SLEEVES', 6, 190, {to: 9, pat: 'hex', tint: 'black'}],
    ['sl-camo', 'CAMO SLEEVES', 7, 220, {to: 9, pat: 'camo', ink: '6b7146 3b4129 9a8f63'}], ['sl-drip', 'DRIP SLEEVES', 9, 260, {to: 9, pat: 'drip'}],
    ['sl-tiger', 'TIGER SLEEVES', 11, 300, {to: 9, pat: 'tiger', ink: 'f08a24 1c1b22'}], ['sl-bolt', 'LIGHTNING SLEEVES', 13, 340, {to: 9, pat: 'bolt', tint: 'black', second: 'f6d13a'}],
    ['sl-flames', 'FLAME SLEEVES', 15, 380, {to: 9, pat: 'flames', ink: '1c1b22 f0641e c2321c ffc83a'}], ['sl-bones', 'SKELETON SLEEVES', 18, 440, {to: 9, pat: 'bones', ink: '1c1b22 f0f1f5'}],
    ['sl-snake', 'SNAKESKIN SLEEVES', 21, 500, {to: 9, pat: 'snake', ink: '2f7a4a 9ed46a 1f5233'}], ['sl-usa', 'STARS AND STRIPES', 24, 560, {to: 9, pat: 'usa', ink: '20407f f0f1f5 162d5c c4242e'}],
    ['sl-hexpro', 'McDAVID HEX PRO', 1, 0, {to: 9, pat: 'hex', ink: 'f0f1f5 0b5cab c2c7d1', brand: 'mcdavid'}], ['sl-nikepe', 'NIKE PLAYER EDITION SLEEVE', 1, 0, {to: 9, arm: 'left', pat: 'fade', ink: '1c1b22 f36f21 3a3842 ffc83a', brand: 'nike'}], ['sl-fly', 'JORDAN FLY GRIP SLEEVE', 1, 0, {to: 9, arm: 'right', pat: 'seams', ink: 'c4242e f0f1f5 1c1b22', brand: 'jordan'}],
    ['sl-allam', 'ALL-AMERICAN SLEEVES', 1, 0, {to: 9, pat: 'usa', ink: '14264f f0b834 0d1a38 f0f1f5', need: 'aa', needText: 'MAKE AN ALL-AMERICA TEAM', boost: {strength: 2}}],
    ['sl-legend', 'LEGEND SLEEVES', 1, 0, {to: 9, pat: 'galaxy', ink: '3b1c7a 9ff6ff 24104f d58bff', need: 'legend2', needText: 'OWN 2 LEGEND BADGES', boost: {strength: 2, balance: 2}}]]);
  add('elbow', [
    ['el-bicep', 'BICEP BANDS', 1, 0, {kind: 'bicep'}], ['el-pad', 'ELBOW PADS', 1, 40, {kind: 'pad', tint: 'black'}], ['el-tape', 'TURF TAPE', 2, 30, {kind: 'tape', ink: 'eceef2 c2c7d1 c2c7d1'}],
    ['el-one', 'ELBOW BRACE, ONE ARM', 3, 150, {kind: 'brace', arm: 'left', tint: 'black'}], ['el-skinny', 'JORDAN SKINNY BANDS', 3, 40, {kind: 'bicep', ink: '1c1b22 c4242e'}], ['el-brace', 'DONJOY ELBOW BRACES', 4, 260, {kind: 'brace', tint: 'black'}],
    ['el-fore', 'FOREARM PADS', 6, 180, {kind: 'fore'}], ['el-cage', 'STEEL HINGE BRACE', 9, 320, {kind: 'cage', tint: 'black'}], ['el-dots', 'STUDDED PADS', 14, 360, {kind: 'pad', pat: 'checker', tint: 'black'}],
    ['el-iron', 'IRON MAN BRACE', 1, 0, {kind: 'cage', ink: 'c2321c f0b834 7d1d12', need: 'games100', needText: 'PLAY 100 GAMES', boost: {durability: 3, toughness: 3}}]]);
  add('wrist', [
    ['wr-band', 'WRISTBANDS', 1, 0, {kind: 'band'}], ['wr-card', 'PLAY CALL WRISTBAND', 1, 30, {kind: 'card', tint: 'black'}], ['wr-double', 'DOUBLE BANDS', 2, 40, {kind: 'double'}], ['wr-tape', 'TAPED WRISTS', 2, 20, {kind: 'band', pat: 'tape', ink: 'eceef2 c2c7d1 c2c7d1'}],
    ['wr-beads', 'BEAD BRACELETS', 4, 60, {kind: 'beads', ink: 'd3222a f0b834 2f7bff 3ec94a'}], ['wr-stripe', 'THREE STRIPE BANDS', 5, 70, {kind: 'band', pat: 'checker', tint: 'white'}], ['wr-fore', 'FOREARM SWEATBANDS', 7, 90, {kind: 'long'}],
    ['wr-donjoy', 'DONJOY WRIST BRACES', 6, 140, {kind: 'long', pat: 'strap', tint: 'black'}],
    ['wr-gold', 'GOLD CUFFS', 1, 0, {kind: 'band', pat: 'bling', ink: 'f0b834 fff3c4 b98210', need: 'big5', needText: 'WIN 5 MAJOR AWARDS', boost: {confidence: 2, composure: 2}}]]);
  add('gloves', [
    ['gl-vapor', 'NIKE VAPOR JET', 1, 0, {mark: 'swoosh'}], ['gl-adizero', 'ADIDAS ADIZERO', 1, 60, {mark: 'three'}], ['gl-ua', 'UA SPOTLIGHT', 2, 70, {mark: 'cuff'}],
    ['gl-line', 'PADDED LINEMAN', 3, 90, {mark: 'pads', tint: 'black'}], ['gl-knit', 'NIKE VAPOR KNIT 3.0', 4, 120, {mark: 'swoosh', pat: 'seams'}], ['gl-jordan', 'JORDAN KNIT', 6, 180, {mark: 'cuff', ink: '1c1b22 c4242e 3a3842'}], ['gl-cutters', 'CUTTERS REV PRO', 8, 160, {mark: 'tips'}],
    ['gl-grip', 'GRIP BOOST STEALTH', 9, 170, {mark: 'tips', tint: 'black'}], ['gl-camo', 'CAMO GLOVES', 10, 220, {pat: 'camo', ink: '6b7146 3b4129 9a8f63'}], ['gl-claw', 'TIGER CLAWS', 13, 300, {mark: 'claws', pat: 'tiger', ink: 'f08a24 1c1b22'}],
    ['gl-bones', 'SKELETON HANDS', 16, 360, {pat: 'bones', ink: '1c1b22 f0f1f5'}], ['gl-money', 'MONEY GLOVES', 20, 450, {pat: 'money', ink: '3f8f4f d9f0c0 2c6638'}],
    ['gl-superbad', 'NIKE SUPERBAD', 1, 0, {mark: 'swoosh', ink: 'f36f21 f0f1f5 1c1b22', brand: 'nike'}], ['gl-adipe', 'ADIZERO PE GLOVES', 1, 0, {mark: 'three', ink: 'f0f1f5 1c1b22 c8ff2e', brand: 'adidas'}], ['gl-uape', 'UA SPOTLIGHT GOLD', 1, 0, {mark: 'cuff', ink: 'eeae33 1c1b22 b98210', brand: 'ua'}],
    ['gl-gamer', 'CUTTERS PLAYER EDITION', 1, 0, {mark: 'tips', ink: 'd3222a f0f1f5 7d1d12', brand: 'cutters'}], ['gl-battle', 'BATTLE CHROME GLOVES', 1, 0, {pat: 'bling', ink: 'b9c6da ffffff 7f8da6', brand: 'battle'}],
    ['gl-mvp', 'MVP GLOVES', 1, 0, {mark: 'cuff', ink: 'f0b834 f0f1f5 b98210', need: 'mvp', needText: 'WIN NFL MVP OR PLAYER OF THE YEAR', boost: {hands: 2}}],
    ['gl-legend', 'LEGEND GLOVES', 1, 0, {pat: 'galaxy', ink: '3b1c7a 9ff6ff 24104f d58bff', need: 'legend1', needText: 'OWN A LEGEND BADGE', boost: {hands: 2}}]]);
  add('mouth', [
    ['mo-guard', 'SHOCK DOCTOR GEL MAX', 1, 0, {kind: 'guard', tint: 'white'}], ['mo-lip', 'BATTLE OXYGEN', 2, 40, {kind: 'lip'}], ['mo-paci', 'BATTLE BINKY PACIFIER', 3, 60, {kind: 'paci', tint: 'blue'}],
    ['mo-two', 'MAX AIRFLOW', 5, 50, {kind: 'lip', pat: 'checker'}], ['mo-fang', 'FANGS', 6, 90, {kind: 'fang', ink: '1c1b22 f0f1f5'}], ['mo-smile', 'BIG SMILE', 8, 90, {kind: 'smile', ink: 'c4242e f0f1f5'}],
    ['mo-flame', 'FLAME GUARD', 10, 140, {kind: 'lip', pat: 'checker', ink: 'f0641e ffc83a c2321c'}], ['mo-binky', 'STRIPED PACIFIER', 12, 180, {kind: 'paci', pat: 'checker', tint: 'white'}], ['mo-grill', 'GOLD GRILL', 15, 600, {kind: 'guard', pat: 'bling', ink: 'f0b834 fff3c4 b98210'}],
    ['mo-ice', 'ICED OUT PACIFIER', 22, 2500, {kind: 'paci', pat: 'bling', ink: 'bff4ff ffffff 62c4e6'}],
    ['mo-shock', 'SHOCK DOCTOR CUSTOM', 1, 0, {kind: 'smile', ink: '1c1b22 d3222a', brand: 'shock'}], ['mo-chrome', 'CHROME BINKY', 1, 0, {kind: 'paci', pat: 'bling', ink: 'b9c6da ffffff 7f8da6', brand: 'battle'}], ['mo-bull', 'RED BULL PACIFIER', 1, 0, {kind: 'paci', ink: '12306b f6d13a', brand: 'redbull'}],
    ['mo-ring', 'CHAMPION GRILL', 1, 0, {kind: 'guard', pat: 'bling', ink: 'e8f6ff f0b834 9fb6c9', need: 'ring', needText: 'WIN A SUPER BOWL', boost: {composure: 3, leadership: 2}}]]);
  add('face', [
    ['eb-strips', 'EYE BLACK STRIPS', 1, 0, {kind: 'strips', ink: '16141c'}], ['eb-smear', 'SMEARED', 1, 0, {kind: 'smear', ink: '16141c'}], ['eb-nose', 'NASAL STRIP', 2, 10, {kind: 'nose', ink: 'f0ece0'}],
    ['eb-point', 'POINTS', 3, 0, {kind: 'point', ink: '16141c'}], ['eb-cross', 'CROSSES', 4, 0, {kind: 'cross', ink: '16141c'}], ['eb-drip', 'DRIPS', 6, 0, {kind: 'drip', ink: '16141c'}],
    ['eb-color', 'TEAM COLOR STRIPS', 7, 0, {kind: 'strips'}], ['eb-tears', 'WARRIOR LINES', 9, 0, {kind: 'lines', ink: '16141c'}], ['eb-war', 'WAR PAINT', 12, 0, {kind: 'war'}]]);
  add('mask', [
    ['vi-clear', 'NIKE VAPOR SHIELD', 1, 50, {ink: 'cfe6f2 ffffff b4d2e2'}], ['vi-smoke', 'OAKLEY LEGACY SMOKE', 4, 120, {ink: '2c2e3a 6a6f82 1c1d26'}], ['vi-mirror', 'MIRROR VISOR', 7, 220, {ink: 'b9c6da ffffff 7f8da6'}],
    ['vi-prism', 'BATTLE ECLIPSE PRISM', 9, 260, {ink: '3ec94a c8ff2e 1d7a3a'}], ['vi-fade', 'FADE VISOR', 11, 280, {ink: '2f7bff a45cff 1d4fb0'}], ['vi-ember', 'EMBER VISOR', 13, 320, {ink: 'f0641e ffc83a a83a10'}], ['vi-oil', 'OIL SLICK VISOR', 17, 420, {ink: '3a2b66 49f0a8 d13a8a'}],
    ['vi-prizm', 'OAKLEY PRIZM', 1, 0, {ink: '3a8bd6 8df0ff d13a8a', brand: 'oakley'}], ['vi-ruby', 'OAKLEY PRIZM RUBY', 1, 0, {ink: 'd3222a ffb03a 7a2bd9', brand: 'oakley'}],
    ['vi-gold', 'PRO BOWL GOLD VISOR', 1, 0, {ink: 'f0b834 fff3c4 b98210', need: 'probowl', needText: 'MAKE A PRO BOWL', boost: {awareness: 3}}],
    ['vi-legend', 'LEGEND VISOR', 1, 0, {ink: '9ff6ff ffffff d58bff', need: 'legend4', needText: 'OWN 4 LEGEND BADGES', boost: {awareness: 3, composure: 3}}]]);
  add('extra', [
    ['ex-warmer', 'HAND WARMER', 2, 60, {kind: 'warmer', tint: 'black'}], ['ex-gaiter', 'NIKE HYPERWARM', 3, 40, {kind: 'gaiter', tint: 'black'}], ['ex-flak', 'RIB PADS', 4, 120, {kind: 'flak', tint: 'black'}],
    ['ex-plate', 'NXTRND BACK PLATE', 5, 130, {kind: 'plate', tint: 'trim'}], ['ex-roll', 'NECK ROLL', 6, 90, {kind: 'roll', tint: 'white'}], ['ex-cowboy', 'COWBOY COLLAR', 10, 200, {kind: 'cowboy', tint: 'white'}],
    ['ex-qcollar', 'Q-COLLAR', 1, 0, {kind: 'collar', ink: '2f7bff f0f1f5', brand: 'qcollar'}], ['ex-chrome', 'BATTLE CHROME PLATE', 1, 0, {kind: 'plate', ink: 'b9c6da ffffff 7f8da6', brand: 'battle'}]]);
  add('towel', [
    ['to-short', 'TOWEL', 1, 0, {kind: 'short', tint: 'white'}], ['to-long', 'LONG TOWEL', 2, 20, {kind: 'long', tint: 'white'}], ['to-stream', 'STREAMERS', 4, 40, {kind: 'stream'}], ['to-double', 'TWO TOWELS', 6, 50, {kind: 'double', tint: 'white'}],
    ['to-stripe', 'STRIPED TOWEL', 8, 60, {kind: 'long', pat: 'rings', tint: 'white'}], ['to-camo', 'CAMO TOWEL', 11, 90, {kind: 'long', pat: 'camo', ink: '6b7146 3b4129 9a8f63'}],
    ['to-gator', 'GATORADE TOWEL', 1, 0, {kind: 'long', pat: 'tube', ink: 'f36f21 2f9e44', brand: 'gatorade'}], ['to-power', 'POWERADE TOWEL', 1, 0, {kind: 'long', pat: 'tube', ink: '1c1b22 2f7bff', brand: 'powerade'}],
    ['to-champ', 'CHAMPION TOWEL', 1, 0, {kind: 'long', pat: 'bling', ink: 'f0f1f5 f0b834 d5d9e2', need: 'title', needText: 'WIN A NATIONAL TITLE', boost: {confidence: 3, composure: 2}}]]);
  add('legs', [
    ['lg-brace1', 'KNEE BRACE, ONE LEG', 1, 80, {kind: 'brace', leg: 'left', tint: 'black'}], ['lg-brace', 'DONJOY KNEE BRACES', 2, 160, {kind: 'brace', tint: 'black'}], ['lg-sleeve1', 'LEG SLEEVE, ONE LEG', 2, 50, {kind: 'sleeve', leg: 'right'}], ['lg-sleeves', 'LEG SLEEVES', 3, 70, {kind: 'sleeve'}],
    ['lg-short', 'SHORT PANTS', 5, 60, {kind: 'short'}], ['lg-camo', 'CAMO LEG SLEEVES', 9, 160, {kind: 'sleeve', pat: 'camo', ink: '6b7146 3b4129 9a8f63'}], ['lg-bones', 'SKELETON LEGS', 16, 260, {kind: 'sleeve', pat: 'bones', ink: '1c1b22 f0f1f5'}], ['lg-hex', 'McDAVID HEX LEGS', 1, 0, {kind: 'sleeve', pat: 'hex', ink: '1c1b22 0b5cab 3a3842', brand: 'mcdavid'}]]);
  add('socks', [
    ['so-crew', 'NIKE VAPOR CREW', 1, 0, {from: 3, tint: 'white'}], ['so-high', 'HIGH SOCKS', 1, 0, {from: 0, tint: 'white'}], ['so-ankle', 'ANKLE SOCKS', 1, 0, {from: 5, tint: 'white'}], ['so-scrunch', 'SCRUNCHED SOCKS', 3, 20, {from: 3, pat: 'rings', shade: true, tint: 'white'}],
    ['so-stripe', 'TUBE SOCKS', 4, 25, {from: 0, pat: 'tube', tint: 'white'}], ['so-check', 'CHECKERBOARD', 7, 40, {from: 1, pat: 'checker'}], ['so-camo', 'CAMO SOCKS', 9, 50, {from: 1, pat: 'camo', ink: '6b7146 3b4129 9a8f63'}],
    ['so-bolt', 'LIGHTNING SOCKS', 12, 60, {from: 0, pat: 'bolt', tint: 'black', second: 'f6d13a'}], ['so-money', 'MONEY SOCKS', 15, 90, {from: 0, pat: 'money', ink: '3f8f4f d9f0c0 2c6638'}], ['so-flame', 'FLAME SOCKS', 18, 110, {from: 0, pat: 'flames', ink: '1c1b22 f0641e c2321c ffc83a'}], ['so-adi', 'ADIDAS STRIPES', 1, 0, {from: 0, pat: 'rings', ink: '1c1b22 f0f1f5', brand: 'adidas'}]]);
  add('cleats', [
    ['cl-vapor', 'NIKE VAPOR EDGE 360', 1, 0, {cut: 'low', mark: 'swoosh', tint: 'white'}], ['cl-adizero', 'ADIZERO ELECTRIC', 1, 110, {cut: 'low', mark: 'three', tint: 'white'}], ['cl-ua', 'UA BLUR SMOKE', 2, 110, {cut: 'low', mark: 'ua', tint: 'black'}],
    ['cl-freak', 'ADIDAS FREAK', 4, 130, {cut: 'high', mark: 'three', tint: 'black'}], ['cl-force', 'NIKE FORCE SAVAGE', 5, 140, {cut: 'mid', mark: 'swoosh', tint: 'black'}], ['cl-menace', 'NIKE ALPHA MENACE 4', 6, 150, {cut: 'mid', mark: 'swoosh', pat: 'seams', tint: 'gray'}], ['cl-clone', 'UA SPOTLIGHT CLONE', 7, 160, {cut: 'mid', mark: 'ua', tint: 'white'}],
    ['cl-j1', 'JORDAN 1 TD MID', 8, 180, {cut: 'high', mark: 'block', ink: 'f0f1f5 c4242e 1c1b22'}], ['cl-spat', 'SPATTED', 9, 40, {cut: 'high', mark: 'tape', ink: 'eceef2 1c1b22 c2c7d1'}], ['cl-312', 'JORDAN LEGACY 312 LOW', 11, 200, {cut: 'low', mark: 'block', ink: 'f0f1f5 2f7bff 1c1b22'}],
    ['cl-j11', 'JORDAN 11 TD', 14, 230, {cut: 'high', mark: 'patent', ink: 'f0f1f5 1c1b22 c4242e'}], ['cl-paint', 'HAND PAINTED', 17, 400, {cut: 'low', mark: 'paint', ink: 'ff6fb5 2f7bff f6d13a 3ec94a'}], ['cl-galaxy', 'GALAXY FOAMS', 21, 600, {cut: 'high', mark: 'galaxy', ink: '3b1c7a 9ff6ff 24104f d13a8a'}],
    ['cl-nikepe', 'NIKE PLAYER EDITION', 1, 0, {cut: 'mid', mark: 'swoosh', ink: '1c1b22 f36f21 3a3842', brand: 'nike'}], ['cl-adipe', 'ADIZERO PE CLEATS', 1, 0, {cut: 'low', mark: 'three', ink: 'c8ff2e 1c1b22 8fb51f', brand: 'adidas'}], ['cl-uape', 'UA SPOTLIGHT GOLD', 1, 0, {cut: 'mid', mark: 'ua', ink: 'eeae33 1c1b22 b98210', brand: 'ua'}],
    ['cl-j10', 'JORDAN 10 PE', 1, 0, {cut: 'high', mark: 'block', ink: 'f0f1f5 1c1b22 c4242e', brand: 'jordan'}], ['cl-j11pe', 'JORDAN 11 PE', 1, 0, {cut: 'high', mark: 'patent', ink: 'c4242e 1c1b22 f0f1f5', brand: 'jordan'}],
    ['cl-heisman', 'HEISMAN GOLD CLEATS', 1, 0, {cut: 'low', mark: 'swoosh', ink: 'f0b834 1c1b22 b98210', need: 'heisman', needText: 'WIN THE HEISMAN', boost: {speed: 2, agility: 2}}],
    ['cl-legend', 'LEGEND CLEATS', 1, 0, {cut: 'high', mark: 'galaxy', ink: '9ff6ff ffffff 62c4e6 d58bff', need: 'legend3', needText: 'OWN 3 LEGEND BADGES', boost: {speed: 2, acceleration: 3}}]]);
  PATTERNS.hex = function (u, v) { return v % 3 === 2 ? 2 : (u + (v % 6 < 3 ? 0 : 1)) % 2 ? 1 : 0; };
  PATTERNS.strap = function (u, v) { return v % 2 ? 2 : u === 0 ? 1 : 0; };
  PATTERNS.fade = function (u, v) { return v < 3 ? 0 : v < 5 ? ((u + v) % 2 ? 1 : 0) : v < 8 ? 1 : 3; };
  PATTERNS.tube = function (u, v) { return v === 0 || v === 2 ? 1 : 0; };

  // What a special item asks for. big: major award count from LTB.record.
  var NEEDS = {
    aa: ['aa1', 'aa2', 'aa3', 'smallaa'], heisman: ['heisman', 'payton', 'buchanan', 'harlon'], mvp: ['mvp', 'opoy', 'dpoy'], ring: ['superbowl'], probowl: ['probowl', 'allpro1', 'allpro2'], title: ['natl']
  };

  // ---- Old saves --------------------------------------------------------------------------
  // Gear used to be sold by colour. Give the money back and hand over the closest new style.
  var OLD = {'white-sleeves': [250, 'sl-long', 'white'], 'black-sleeves': [250, 'sl-long', 'black'], 'ice-sleeves': [450, 'sl-long', 'blue'], 'red-sleeves': [350, 'sl-long', 'red'], 'pink-sleeves': [350, 'sl-long', 'pink'], 'gold-sleeves': [700, 'sl-long', 'gold'],
    'volt-sleeves': [1000, 'sl-long', 'volt'], 'chrome-sleeves': [1500, 'sl-long', 'gray'], 'void-sleeves': [2500, 'sl-long', 'black'], 'white-cleats': [350, 'cl-vapor', 'white'], 'gold-cleats': [600, 'cl-vapor', 'gold'], 'red-cleats': [350, 'cl-vapor', 'red'],
    'black-cleats': [200, 'cl-vapor', 'black'], 'blue-cleats': [400, 'cl-vapor', 'blue'], 'volt-cleats': [800, 'cl-vapor', 'volt'], 'pink-cleats': [800, 'cl-vapor', 'pink'], 'chrome-cleats': [1800, 'cl-vapor', 'gray'], 'galaxy-cleats': [3000, 'cl-vapor', 'black'], 'diamond-cleats': [0, 'cl-vapor', 'white'],
    tint: [400, 'vi-smoke'], clear: [150, 'vi-clear'], 'blue-visor': [300, 'vi-fade'], 'red-visor': [450, 'vi-ember'], 'gold-visor': [800, 'vi-ember'], 'chrome-visor': [1400, 'vi-mirror'], 'void-visor': [2400, 'vi-smoke'], 'mvp-visor': [0, 'vi-mirror'],
    'high-socks': [100, 'so-high', 'white'], 'low-socks': [125, 'so-ankle', 'black'], 'red-socks': [150, 'so-high', 'red'], 'gold-socks': [300, 'so-high', 'gold'], 'pink-socks': [300, 'so-high', 'pink'], 'volt-socks': [600, 'so-high', 'volt'], 'chrome-socks': [1000, 'so-high', 'gray'],
    'white-gloves': [0, 'gl-vapor', 'white'], 'black-gloves': [0, 'gl-vapor', 'black'], 'red-gloves': [300, 'gl-vapor', 'red'], 'blue-gloves': [350, 'gl-vapor', 'blue'], 'gold-gloves': [700, 'gl-vapor', 'gold'], 'volt-gloves': [1200, 'gl-vapor', 'volt'], 'chrome-gloves': [2200, 'gl-vapor', 'gray'], 'legend-gloves': [0, 'gl-vapor', 'pink'],
    'white-towel': [0, 'to-short', 'white'], 'black-towel': [75, 'to-short', 'black'], 'red-towel': [200, 'to-short', 'red'], 'gold-towel': [500, 'to-short', 'gold'], 'champ-towel': [0, 'to-long', 'white'],
    'h-classic': [0], 'h-speed': [300], 'h-f7': [850], 'h-speedflex': [900], 'h-shadow': [1100], 'h-zero2': [1500], 'h-ls2': [1800], 'h-axiom': [2400], 'h-leather': [500]};
  // Card-only extras from the old accessories page: [look field, item].
  var CARD = [['gloves', 'gl-vapor'], ['band', 'wr-band'], ['play', 'wr-card'], ['warmer', 'ex-warmer'], ['towel', 'to-short'], ['collar', 'ex-roll'], ['socks', 'lg-sleeves'], ['brace', 'lg-brace']], CARD_TINT = ['', 'white', 'black', 'gold', 'red'];
  // Changes the save in place. Returns the cash given back, or -1 if there was nothing to do.
  function migrate(s) {
    var look = s.journey && s.journey.build && s.journey.build.look, g = s.gear || {}, old = (g.owned || []).filter(function (id) { return has(OLD, id); });
    var card = look && !look.ltbGear;
    if (!old.length && !card && !(g.equipped && Object.keys(g.equipped).some(function (k) { return has(OLD, g.equipped[k]); }))) return -1;
    var own = (g.owned || []).filter(function (id) { return !has(OLD, id); }), on = {}, tint = Object.assign({}, g.tint), back = 0;
    function wear(id, colour, force) {
      if (!has(ITEMS, id)) return;
      var slot = ITEMS[id].slot;
      if (own.indexOf(id) < 0) own.push(id);
      if (on[slot] && !force) return;
      on[slot] = id;
      if (colour && !ITEMS[id].ink) tint[slot] = colour;
    }
    old.forEach(function (id) { back += OLD[id][0]; });
    Object.keys(g.equipped || {}).forEach(function (k) { var id = g.equipped[k]; if (has(OLD, id)) { if (OLD[id][1]) wear(OLD[id][1], OLD[id][2], true); } else if (has(ITEMS, id)) on[k] = id; });
    if (card) {
      CARD.forEach(function (c) { if (num(look[c[0]])) wear(c[1], CARD_TINT[num(look[c[0]])]); });
      if (num(look.left) || num(look.right)) wear(num(look.left) && num(look.right) ? 'sl-long' : num(look.left) ? 'sl-left' : 'sl-right', CARD_TINT[num(look.left) || num(look.right)]);
      if (num(look.eyeBlack)) wear('eb-strips');
      if (num(look.guard)) wear('mo-guard', ['', 'white', 'gold', 'red'][num(look.guard)]);
      ['gloves', 'band', 'play', 'warmer', 'towel', 'collar', 'socks', 'brace', 'left', 'right', 'eyeBlack', 'guard', 'vest', 'fit'].forEach(function (k) { delete look[k]; });
      look.ltbGear = 1;
    }
    s.gear = {owned: own, equipped: on, tint: tint};
    if (back) s.money = num(s.money) + back;
    return back;
  }

  // ---- Colours ----------------------------------------------------------------------------
  // kit: {shirt, trim} as [r, g, b]. Returns [main, second, shade, third].
  function tintOf(kit, id) {
    var t = TINTS.find(function (v) { return v[0] === id; }) || TINTS[0];
    return t[2] ? hex(t[2]) : (t[0] === 'trim' ? kit.trim : kit.shirt) || [76, 96, 158];
  }
  function inkOf(id, tint, kit) {
    var it = ITEMS[id];
    if (!it) return null;
    if (it.ink) return [it.ink[0], it.ink[1] || mix(it.ink[0], WHITE, .4), it.ink[2] || mix(it.ink[0], BLACK, .3), it.ink[3] || it.ink[1] || it.ink[0]];
    var name = tint || it.tint || 'team', main = tintOf(kit, name), second = it.second ? hex(it.second) : null;
    if (!second) second = name === 'team' ? kit.trim : kit.shirt;
    if (!second || Math.abs(light(second) - light(main)) < 45) second = light(main) > 130 ? BLACK : WHITE;
    return [main, second, mix(main, BLACK, .28), second];
  }
  function pattern(it, u, v) { return (PATTERNS[it.pat] || PATTERNS.solid)(u, v); }

  // ---- The doll ---------------------------------------------------------------------------
  // Legs under the 32 x 36 portrait. Outside to inside of the left leg, from
  // column 8. The right leg is its mirror. P pants, T stripe, K knee hem,
  // s skin, 1 2 sock, C cleat, W sole, letters in small are the darker side.
  var W = 32, H = 60, TOP = 36;
  var LEGS = ('..TPPPPPP ..TPPPPPP ..TPPPPPp ..TPPPPp. ..TPPPPp. ..TPPPPp. ...TPPPp. ...TPPPp. ...TPPPp. ...TPPPp. ...KKKKk. ...ssssz. ...ssssz. ...22222. ...1111x. ...1111x. ...1111x. ...1111x. ....111x. ' +
    '...CCCCc. ..CCCCCc. ..CCCCCc. ..WWWWWW. ..w.ww.w.').split(' ');
  function eachLeg(fn) {
    LEGS.forEach(function (row, j) {
      for (var c = 0; c < 9; c++) if (row[c] !== '.') { fn(row[c], 8 + c, TOP + j, c, j, 'left'); if (c < 8) fn(row[c], 24 - c, TOP + j, c, j, 'right'); }
    });
  }
  // px: 32 x 60 rgba. o: {arms: [[x, y]], face: head shape, lips: [y, ...], skin, kit, gear: {equipped, tint}}
  function paintDoll(px, o) {
    var on = o.gear && o.gear.equipped || {}, tint = o.gear && o.gear.tint || {}, kit = o.kit, skin = o.skin, dark = mix(skin, BLACK, .22);
    function put(x, y, c) { if (x < 0 || x >= W || y < 0 || y >= o.h) return; var i = (y * W + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255; }
    function get(x, y) { var i = (y * W + x) * 4; return px[i + 3] ? [px[i], px[i + 1], px[i + 2]] : null; }
    function item(slot) { return has(ITEMS, on[slot]) ? ITEMS[on[slot]] : null; }
    function ink(slot) { return inkOf(on[slot], tint[slot], kit); }
    // Arms: u counts in from the outside, v down from the hem of the jersey sleeve.
    var rows = {}, arms = [];
    (o.arms || []).forEach(function (p) { var k = (p[0] < 16 ? 'l' : 'r') + p[1]; (rows[k] = rows[k] || []).push(p[0]); });
    Object.keys(rows).forEach(function (k) {
      var y = Number(k.slice(1)), left = k[0] === 'l', xs = rows[k].sort(function (a, b) { return left ? a - b : b - a; });
      xs.forEach(function (x, u) { arms.push({x: x, y: y, u: u, v: y - 23, n: xs.length, arm: left ? 'left' : 'right'}); });
    });
    function armPaint(it, c, test, shade) {
      arms.forEach(function (a) {
        if (it.arm && it.arm !== a.arm || !test(a)) return;
        var col = c[pattern(it, a.u, a.v)] || c[0];
        put(a.x, a.y, shade !== false && a.n > 2 && a.u === a.n - 1 ? mix(col, BLACK, .18) : col);
      });
    }
    var it, c;
    if ((it = item('sleeves'))) { c = ink('sleeves'); armPaint(it, c, function (a) { return a.v < 9 && a.v <= it.to; }); }
    if ((it = item('elbow'))) {
      c = ink('elbow');
      var K = it.kind;
      if (K === 'bicep') armPaint(it, c, function (a) { return a.v === 2; });
      if (K === 'pad') armPaint(it, c, function (a) { return a.v === 4 || a.v === 5; });
      if (K === 'tape') armPaint({pat: 'tape'}, c, function (a) { return a.v >= 3 && a.v <= 7; });
      if (K === 'fore') { armPaint(it, c, function (a) { return a.v >= 5 && a.v <= 8; }); arms.forEach(function (a) { if (a.v === 5 || a.v === 8 && a.y < 32) put(a.x, a.y, c[2]); }); }
      if (K === 'brace' || K === 'cage') {
        // Two straps with a hinge between them, on the outside of the elbow.
        armPaint(it, c, function (a) { return K === 'cage' ? a.v >= 2 && a.v <= 7 : a.v === 2 || a.v === 3 || a.v === 6 || a.v === 7; });
        arms.forEach(function (a) { if (it.arm && it.arm !== a.arm || a.v < 3 || a.v > 6) return; if (!a.u) put(a.x, a.y, a.v === 4 || a.v === 5 ? SILVER : mix(SILVER, BLACK, .3)); else if (K === 'cage' && a.v === 4 || K === 'brace' && a.v === 5 && a.u === 1) put(a.x, a.y, c[1]); });
      }
    }
    if ((it = item('wrist'))) {
      c = ink('wrist');
      if (it.kind === 'band') armPaint(it, c, function (a) { return a.v === 7 || a.v === 8; });
      if (it.kind === 'double') armPaint(it, c, function (a) { return a.v === 8 || a.v === 5; });
      if (it.kind === 'long') armPaint(it, c, function (a) { return a.v >= 5 && a.v <= 8; });
      if (it.kind === 'beads') arms.forEach(function (a) { if (a.v === 8) put(a.x, a.y, c[a.u % 4]); if (a.v === 7 && a.arm === 'left') put(a.x, a.y, c[(a.u + 2) % 4]); });
      if (it.kind === 'card') arms.forEach(function (a) { if (a.arm === 'left' && a.v >= 4 && a.v <= 7) put(a.x, a.y, a.v === 4 || a.v === 7 || a.u === a.n - 1 ? c[0] : a.v === 5 ? WHITE : mix(WHITE, BLACK, .3)); });
    }
    if ((it = item('gloves'))) {
      c = ink('gloves');
      armPaint(it, c, function (a) { return a.v >= 9; });
      arms.forEach(function (a) {
        var v = a.v - 9, k = null;
        if (v < -1) return;
        if (it.mark === 'swoosh' && (v === 1 && a.u === 1 || v === 0 && a.u === 2)) k = c[1];
        if (it.mark === 'three' && v >= 0 && v < 2 && a.u % 2 === 1) k = c[1];
        if (it.mark === 'cuff' && v === 0) k = c[1];
        if (it.mark === 'pads' && v >= 0 && (a.u + v) % 2 === 0) k = mix(c[0], WHITE, .28);
        if (it.mark === 'tips' && v >= 2) k = c[1];
        if (it.mark === 'claws' && v >= 2) k = a.u % 2 ? c[0] : WHITE;
        if (it.mark === 'claws' && v < 0) return;
        if (k) put(a.x, a.y, k);
      });
    }
    if ((it = item('extra'))) {
      c = ink('extra');
      var xk = it.kind, x, y;
      if (xk === 'warmer') for (y = 29; y <= 32; y++) for (x = 11; x <= 21; x++) if (get(x, y)) put(x, y, y === 29 || y === 32 ? c[2] : x === 11 || x === 21 ? BLACK : x === 16 && y === 30 ? c[1] : c[0]);
      if (xk === 'collar') { [13, 14, 15, 17, 18, 19].forEach(function (x) { put(x, 18, c[0]); }); put(12, 17, c[0]); put(20, 17, c[0]); put(15, 18, c[1]); put(17, 18, c[1]); }
      if (xk === 'gaiter') for (y = 17; y <= 20; y++) for (x = 12; x <= 20; x++) if (get(x, y) && Math.abs(x - 16) <= (y < 19 ? 3 : 4)) put(x, y, x > 17 ? c[2] : c[0]);
      if (xk === 'flak') for (y = 28; y <= 33; y++) [[10, 11, 12], [22, 21, 20]].forEach(function (q) { q.forEach(function (x, i) { if (get(x, y)) put(x, y, i === 2 || y === 28 ? c[2] : c[0]); }); });
      if (xk === 'plate') for (y = 31; y <= 36; y++) [8, 9, 10, 24, 23, 22].forEach(function (x, i) { if (i % 3 || y > 31 && y < 36) put(x, y, y === 31 || y === 36 || !(i % 3) ? c[2] : i % 3 === 1 && y === 33 ? c[1] : c[0]); });
      if (xk === 'roll') for (y = 18; y <= 20; y++) [[10, 11, 12], [22, 21, 20]].forEach(function (q) { q.forEach(function (x, i) { if (y > 18 || i) put(x + (y === 20 ? (x < 16 ? 1 : -1) : 0), y, y === 20 ? c[2] : c[0]); }); });
      if (xk === 'cowboy') for (y = 17; y <= 20; y++) [[8, 9, 10, 11], [24, 23, 22, 21]].forEach(function (q) { q.forEach(function (x, i) { if (y > 17 || i > 1) put(x, y, i === 3 || y === 20 ? c[2] : c[0]); }); });
    }
    if (o.h > TOP) {
      var legs = item('legs'), socks = item('socks'), shoes = item('cleats'), lc = legs && ink('legs'), sc = socks && ink('socks'), cc = shoes ? ink('cleats') : null, base = o.cleats || BLACK;
      eachLeg(function (k, x, y, u, j, leg) {
        var col = {P: kit.pants, p: mix(kit.pants, BLACK, .16), T: kit.stripe || kit.shirt, K: mix(kit.pants, BLACK, .1), k: mix(kit.pants, BLACK, .25), s: skin, z: dark, 1: kit.socks1, x: mix(kit.socks1, BLACK, .18), 2: kit.socks2, C: base, c: mix(base, BLACK, .25), W: mix(base, WHITE, .75), w: mix(base, BLACK, .4)}[k];
        var lu = Math.max(0, u - 3), sock = j >= 13 && j <= 18, calf = j >= 11 && j <= 18, mine = legs && (!legs.leg || legs.leg === leg);
        if (mine && legs.kind === 'short') { if (j >= 7 && j <= 10) col = j === 7 ? mix(kit.pants, BLACK, .2) : k === 'k' || k === 'p' ? dark : skin; }
        if (mine && legs.kind === 'sleeve' && (j === 11 || j === 12 || sock && j - 13 < (socks ? socks.from : 3))) col = lc[pattern(legs, lu, j - 11)] || lc[0];
        if (sock && socks) { var v = j - 13; col = v >= socks.from ? mix(sc[socks.shade ? pattern(socks, lu, v) ? 2 : 0 : pattern(socks, lu, v)] || sc[0], BLACK, k === 'x' ? .16 : 0) : mine && legs.kind === 'sleeve' ? col : k === 'x' ? dark : skin; }
        if (mine && legs.kind === 'brace' && j >= 8 && j <= 14) { var rim = j === 8 || j === 9 || j === 13 || j === 14; if (rim) col = lc[0]; else if (u === 3) col = j === 11 ? SILVER : mix(SILVER, BLACK, .3); else if (j === 11) col = lc[2]; }
        if (shoes) {
          var high = shoes.cut === 'high' ? 16 : shoes.cut === 'mid' ? 18 : 19;
          if (j >= high && j <= 21) col = shoeInk(shoes, cc, u, j, k);
          if (k === 'W') col = shoes.mark === 'patent' || shoes.mark === 'tape' ? cc[1] : light(cc[0]) > 190 ? mix(cc[0], BLACK, .14) : WHITE;
          if (k === 'w') col = light(cc[1]) > 200 ? SILVER : cc[1];
        }
        if (col) put(x, y, col);
      });
    }
    if ((it = item('towel'))) {
      c = ink('towel');
      var strip = function (x0, wide, y0, y1) { for (var y = y0; y <= y1; y++) for (var i = 0; i < wide; i++) { var col = c[pattern(it, i, y - y0)] || c[0], rim = wide > 1 && (i === 0 || i === wide - 1 || y === y1); put(x0 + i, y, rim && Math.abs(light(col) - light(kit.pants)) < 60 ? mix(col, BLACK, i ? .34 : .22) : rim && i ? mix(col, BLACK, .14) : col); } };
      if (it.kind === 'short') strip(13, 3, 33, 38);
      if (it.kind === 'long') strip(13, 3, 33, 43);
      if (it.kind === 'stream') { strip(12, 1, 33, 45); strip(14, 1, 33, 43); }
      if (it.kind === 'double') { strip(11, 3, 33, 40); strip(19, 3, 33, 40); }
    }
    var f = o.face;
    if (f && (it = item('face'))) {
      c = ink('face');
      var e = f.eye + 1, thin = f.thin, K2 = it.kind;
      var dab = function (dx, y, k) { [16 - dx, 16 + dx].forEach(function (x) { var now = get(x, y); if (now) put(x, y, mix(now, c[0], k)); }); };
      if (K2 === 'strips' || K2 === 'smear' || K2 === 'drip') { [2, 3, 4 - thin].forEach(function (d) { dab(d, e, .92); }); }
      if (K2 === 'smear') { dab(3, e + 1, .75); dab(2, e + 1, .35); dab(4 - thin, e + 1, .45); dab(3, e + 2, .35); }
      if (K2 === 'drip') { dab(2, e + 1, .9); dab(4 - thin, e + 1, .9); dab(2, e + 2, .6); dab(3, e + 1, .4); }
      if (K2 === 'point') { [2, 3, 4 - thin].forEach(function (d) { dab(d, e, .92); }); dab(3, e + 1, .92); dab(3, e + 2, .55); }
      if (K2 === 'cross') { dab(3, e, .92); [2, 3, 4 - thin].forEach(function (d) { dab(d, e + 1, .92); }); dab(3, e + 2, .92); }
      if (K2 === 'lines') { dab(2, e, .92); dab(4 - thin, e, .92); dab(2, e + 1, .92); dab(4 - thin, e + 1, .92); dab(2, e + 2, .92); }
      if (K2 === 'war') for (var d = 1; d <= 4 - thin; d++) { dab(d, e, .85); dab(d, e + 1, d > 1 ? .85 : .5); }
      if (K2 === 'nose') [15, 16, 17].forEach(function (x) { put(x, e, c[0]); });
    }
    if (f && (it = item('mouth'))) {
      c = ink('mouth');
      var ly = o.lips && o.lips.length ? o.lips[0] : Math.min(17, f.eye + 4), P2 = function (x, y, u, v) { put(x, y, c[pattern(it, u, v)] || c[0]); }, i;
      if (it.kind === 'guard') for (i = -1; i <= 1; i++) P2(16 + i, ly, i + 1, 1);
      if (it.kind === 'lip') for (i = -2; i <= 2; i++) { P2(16 + i, ly, i + 2, 0); if (Math.abs(i) < 2) P2(16 + i, ly + 1, i + 2, 1); }
      if (it.kind === 'fang') { for (i = -2; i <= 2; i++) put(16 + i, ly, c[0]); put(15, ly + 1, c[1]); put(17, ly + 1, c[1]); }
      if (it.kind === 'smile') { for (i = -2; i <= 2; i++) put(16 + i, ly, Math.abs(i) === 2 ? c[0] : c[1]); for (i = -1; i <= 1; i++) put(16 + i, ly + 1, c[0]); }
      if (it.kind === 'paci') {
        for (i = -2; i <= 2; i++) P2(16 + i, ly, i + 2, 0);
        for (i = -1; i <= 1; i++) put(16 + i, ly + 1, i ? c[pattern(it, i + 2, 1)] || c[0] : c[1]);
        put(15, ly + 2, c[1]); put(17, ly + 2, c[1]); put(16, ly + 3, c[1]);
      }
    }
  }
  // Colour of one pixel of a shoe on the doll, seen from the front.
  function shoeInk(it, c, u, j, k) {
    var dim = k === 'c' || k === 'x' ? .2 : 0, col = c[0], m = it.mark;
    if (m === 'three' && j >= 19 && (u === 3 || u === 5 || u === 7)) col = c[1];
    if (m === 'swoosh' && (j === 21 && u < 4 || j === 20 && u === 4)) col = c[1];
    if (m === 'ua' && j === 20 && u % 2 === 0) col = c[1];
    if (m === 'nb' && (u === 3 || u === 5) && j >= 19) col = c[1];
    if (m === 'block' && (j < 19 || j === 21 || u === 2)) col = c[1];
    if (m === 'patent' && j >= 20) col = c[1];
    if (m === 'tape') col = (j + u) % 3 === 0 ? c[2] : c[0];
    if (m === 'paint') col = c[hash(u, j, 3) % 4];
    if (m === 'galaxy') col = c[PATTERNS.galaxy(u, j)];
    if (j === 19 && u >= 4 && u <= 6 && m !== 'tape') col = mix(col, light(col) > 130 ? BLACK : WHITE, .45); // laces
    return dim ? mix(col, BLACK, dim) : col;
  }

  // ---- On the field --------------------------------------------------------------------------
  // A field player is about 16 x 20 pixels, but the game draws each of them two
  // or three screen pixels wide, so gear is painted in half pixels: patterns,
  // laces, hinges and stripes all show. parts: LTB regions of one sprite frame.
  // Returns [[x, y, rgb, width, height, sway]]; sway parts swing as you run.
  function paintField(parts, gear, kit) {
    var on = gear && gear.equipped || {}, tint = gear && gear.tint || {}, out = [], it, c;
    if (!parts) return out;
    function item(slot) { return has(ITEMS, on[slot]) ? ITEMS[on[slot]] : null; }
    function ink(slot) { return inkOf(on[slot], tint[slot], kit); }
    function put(x, y, col, w, h, sway) { out.push([x, y, col, w || 1, h || 1, sway || 0]); }
    function dark(col, k) { return mix(col, BLACK, k == null ? .3 : k); }
    // Fill one body pixel with a pattern, four samples to the pixel.
    function cloth(it, c, x, y, u, v, edge) {
      put(x, y, c[0]);
      if (it.pat !== 'solid') for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) { var n = pattern(it, u * 2 + i, v * 2 + j); if (n) put(x + i / 2, y + j / 2, c[n], .5, .5); }
      if (edge) put(x + .5, y, dark(it.pat === 'solid' ? c[0] : c[2], .28), .5, 1);
    }
    var arms = parts.arm || [], last = {};
    arms.forEach(function (a) { var k = a.side + ':' + a.k; last[k] = Math.max(last[k] == null ? -99 : last[k], a.x); });
    function side(it, a) { return !it.arm || (it.arm === 'left') === !a.side; }
    function rim(a) { return a.x === last[a.side + ':' + a.k]; }
    if ((it = item('sleeves'))) {
      c = ink('sleeves');
      arms.forEach(function (a) {
        var end = it.to >= 9 ? a.n : it.to < 5 ? Math.ceil(a.n / 2) : Math.max(1, a.n - 1);
        if (!side(it, a) || a.k >= end) return;
        cloth(it, c, a.x, a.y, a.u, a.k, rim(a));
        if (a.k === end - 1) put(a.x, a.y + .5, dark(c[0], .4), 1, .5); // the cuff
      });
    }
    if ((it = item('elbow'))) {
      c = ink('elbow');
      arms.forEach(function (a) {
        var mid = a.n >> 1, K = it.kind;
        if (!side(it, a)) return;
        if (K === 'bicep') { if (!a.k) put(a.x, a.y + .5, it.ink && a.u ? c[1] : c[0], 1, .5); return; }
        if (a.k !== mid && !(a.k === mid - 1 && (K === 'cage' || K === 'brace') && a.n > 2)) return;
        cloth(it, c, a.x, a.y, a.u, a.k);
        if (K === 'brace' || K === 'cage') { put(a.x, a.y, dark(c[0], .1), 1, .5); if (!a.u) put(a.x, a.y + .25, SILVER, .5, .5); else put(a.x, a.y + .5, c[1], 1, .25); }
        if (K === 'pad' || K === 'fore') { put(a.x, a.y, mix(c[0], WHITE, .25), 1, .25); put(a.x, a.y + .75, dark(c[0], .4), 1, .25); }
      });
    }
    if ((it = item('wrist'))) {
      c = ink('wrist');
      arms.forEach(function (a) {
        if (a.k !== a.n - 1) return;
        if (it.kind === 'card') { if (!a.side) { put(a.x, a.y, c[0]); put(a.x, a.y + .25, WHITE, a.u ? .75 : 1, .5); } return; }
        if (it.kind === 'beads') { put(a.x, a.y + .5, c[a.u % 4], .5, .5); put(a.x + .5, a.y + .5, c[(a.u + 2) % 4], .5, .5); return; }
        if (it.kind === 'long') { cloth(it, c, a.x, a.y, a.u, a.k, rim(a)); return; }
        put(a.x, a.y + .5, c[0], 1, .5);
        if (it.pat !== 'solid') put(a.x + .5, a.y + .5, c[1], .5, .5);
        if (it.kind === 'double') put(a.x, a.y, c[0], 1, .25);
      });
    }
    if ((it = item('gloves'))) {
      c = ink('gloves');
      (parts.hand || []).forEach(function (p, i) {
        cloth(it, c, p[0], p[1], i % 2, i >> 1);
        if (i % 2) put(p[0] + .5, p[1], dark(c[0], .3), .5, 1);
        if (it.mark === 'claws' && i < 2) put(p[0], p[1] + .75, WHITE, .5, .25);
        else if (it.mark === 'cuff' && i > 1) put(p[0], p[1], c[1], 1, .5);
        else if (it.mark === 'tips' && i < 2) put(p[0], p[1] + .5, c[1], 1, .5);
        else if (it.mark && it.mark !== 'claws' && i % 4 === 2) { put(p[0] + .25, p[1] + .25, c[1], .5, .25); if (it.mark === 'three') put(p[0] + .25, p[1] + .65, c[1], .5, .2); }
      });
    }
    var eyes = parts.visor || [];
    if ((it = item('mask')) && eyes.length > 2) {
      c = ink('mask');
      eyes.forEach(function (p, i) { put(p[0], p[1], i ? mix(c[0], c[2], .35 * i) : c[0]); });
      put(eyes[0][0], eyes[0][1], mix(c[1], WHITE, .25), .5, .5); put(eyes[1][0] + .5, eyes[1][1] + .5, c[1], .5, .5); put(eyes[2][0] + .5, eyes[2][1], c[2], .5, 1);
    } else if ((it = item('face')) && eyes.length > 2) {
      c = ink('face');
      put(eyes[2][0], eyes[2][1], c[0], it.kind === 'nose' ? .5 : 1, .5);
      if (it.kind === 'war' || it.kind === 'drip' || it.kind === 'point' || it.kind === 'lines') put(eyes[2][0], eyes[2][1] + .5, c[0], .5, .5);
    }
    if ((it = item('mouth')) && parts.chin) {
      c = ink('mouth');
      var m = parts.chin;
      if (it.kind === 'paci') { put(m[0] - .5, m[1], c[0], 1.5, 1); put(m[0] + .5, m[1] + .25, c[1], .5, .5); put(m[0] - .25, m[1] + 1, c[1], .25, .5); put(m[0] + .75, m[1] + 1, c[1], .25, .5); put(m[0], m[1] + 1.4, c[1], .75, .25); }
      else { put(m[0] - .5, m[1] + .1, c[0], 1.25, .6); if (it.pat !== 'solid' || it.kind === 'fang' || it.kind === 'smile') put(m[0], m[1] + .1, c[1], .5, .3); }
    }
    if ((it = item('extra')) && parts.hip) {
      c = ink('extra');
      var p = parts.hip, k2 = it.kind, nape = parts.nape;
      if (k2 === 'warmer') { put(p[0] + .5, p[1] - .5, c[0], 3, 1); put(p[0] + .5, p[1] - .5, mix(c[0], WHITE, .3), 3, .25); put(p[0] + 1.75, p[1] - .1, c[1], .5, .4); }
      if (k2 === 'plate') { put(p[0] - .75, p[1] - 1, c[0], 1.25, 2); put(p[0] - .75, p[1] + .75, c[2], 1.25, .25); put(p[0] - .4, p[1] - .4, c[1], .5, .5); }
      if (k2 === 'flak') { put(p[0], p[1] - 1.5, c[0], 1.5, 1.5); put(p[0], p[1] - .75, c[2], 1.5, .25); }
      if (nape && k2 === 'roll') put(nape[0] - .75, nape[1] + .5, c[0], 1.5, 1);
      if (nape && k2 === 'cowboy') { put(nape[0] - 1.25, nape[1] - .25, c[0], 1.75, 1.5); put(nape[0] - 1.25, nape[1] + 1, c[2], 1.75, .25); }
      if (nape && k2 === 'gaiter') put(nape[0], nape[1] + .5, c[0], 1.5, .75);
      if (nape && k2 === 'collar') { put(nape[0], nape[1] + .75, c[0], 1.5, .35); put(nape[0] + 1.25, nape[1] + .75, c[1], .35, .35); }
    }
    var socks = item('socks'), shoes = item('cleats');
    if ((it = item('legs'))) {
      c = ink('legs');
      (parts.leg || []).forEach(function (p, i) {
        if (it.kind === 'short' || it.leg && p[2] !== (it.leg === 'left' ? 0 : 1)) return;
        cloth(it, c, p[0], p[1], i % 2, p[1] % 5, i % 2);
        if (it.kind === 'brace') { put(p[0], p[1], dark(c[0], .1), 1, .25); if (i % 2) put(p[0] + .25, p[1] + .25, SILVER, .5, .5); else put(p[0], p[1] + .5, c[1], 1, .2); }
      });
    }
    if (socks) {
      c = ink('socks');
      (parts.sock || []).forEach(function (p, i) {
        if (socks.from >= 5 && !p[2]) return;
        put(p[0], p[1], c[0]);
        if (socks.pat === 'tube') { if (!p[2]) put(p[0], p[1] + .25, c[1], 1, .3); }
        else if (socks.shade) put(p[0], p[1] + .5, c[2], 1, .25);
        else if (socks.pat !== 'solid') cloth(socks, c, p[0], p[1], p[0] % 3, p[1] % 5);
        if (i % 2) put(p[0] + .5, p[1], dark(c[0], .22), .5, 1);
      });
    }
    if (shoes) {
      c = ink('cleats');
      // Each foot: pixels in a row that touch. The toe points the way he faces.
      var feet = [], sole = shoes.mark === 'patent' ? c[2] : light(c[0]) > 185 ? c[1] : WHITE;
      (parts.shoe || []).slice().sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; }).forEach(function (p) { var f = feet.find(function (v) { return v.y === p[1] && v.x1 === p[0] - 1; }); if (f) f.x1 = p[0]; else feet.push({x0: p[0], x1: p[0], y: p[1]}); });
      feet.forEach(function (f) {
        var w = f.x1 - f.x0 + 1;
        for (var x = f.x0; x <= f.x1; x++) {
          var i = x - f.x0, col = c[0];
          if (shoes.mark === 'paint') col = c[(i + f.y) % 4];
          if (shoes.mark === 'galaxy') col = i % 2 ? c[3] : c[0];
          if (shoes.mark === 'block' && i === 0) col = c[1];
          put(x, f.y, col);
          if (shoes.mark === 'galaxy') put(x + .5, f.y + .1, c[1], .25, .25);
        }
        if (w > 1) {
          if (shoes.mark === 'three') { put(f.x0 + .6, f.y + .1, c[1], .25, .6); put(f.x0 + 1.1, f.y + .1, c[1], .25, .6); if (w > 2) put(f.x0 + 1.6, f.y + .1, c[1], .25, .6); }
          if (shoes.mark === 'swoosh' || shoes.mark === 'block') { put(f.x0 + .4, f.y + .4, shoes.mark === 'block' ? c[2] : c[1], 1, .3); put(f.x0 + 1.2, f.y + .15, shoes.mark === 'block' ? c[2] : c[1], .5, .3); }
          if (shoes.mark === 'ua') { put(f.x0 + .5, f.y + .2, c[1], .3, .5); put(f.x0 + 1.1, f.y + .2, c[1], .3, .5); }
          if (shoes.mark === 'patent') put(f.x0, f.y + .4, c[1], w, .4);
          if (shoes.mark === 'tape') for (var t = 0; t < w; t++) put(f.x0 + t + .3, f.y, c[2], .25, .75);
        }
        put(f.x0, f.y + .75, sole, w, .25);
      });
      if (shoes.cut !== 'low') (parts.sock || []).forEach(function (p) {
        if (!p[2]) return;
        var h = shoes.cut === 'high' ? 1 : .5, col = shoes.mark === 'block' ? c[1] : shoes.mark === 'galaxy' ? c[2] : c[0];
        put(p[0], p[1] + 1 - h, col, 1, h);
        put(p[0], p[1] + 1 - h, shoes.mark === 'block' ? c[2] : dark(col, .35), 1, .25);
      });
    }
    if ((it = item('towel')) && parts.hip) {
      c = ink('towel');
      var h = parts.hip, len = it.kind === 'short' ? 2 : 3.5, wide = it.kind === 'stream' ? .5 : 1.25;
      var hang = function (x) {
        for (var j = 0; j < len; j += .5) { var n = pattern(it, 0, Math.round(j * 2)), col = c[n] || c[0]; put(x, h[1] + j, col, wide, .5, .25 + j / len); if (wide > 1) put(x + wide - .4, h[1] + j, dark(col, .22), .4, .5, .25 + j / len); }
      };
      hang(h[0] - .5);
      if (it.kind === 'stream') hang(h[0] + .5);
      if (it.kind === 'double') hang(h[0] + 2.25);
    }
    return out;
  }

  // ---- Store pictures ---------------------------------------------------------------------------
  // Side view of a cleat, toe to the right. a main, s shade, w sole, t stud, l laces, x lining.
  var CUTS = {
    low: ['', '', '', '...xxx...........', '..aaaaa..........', '..aaaaaal........', '..aaaaaaall......', '..aaaaaaaaallaa..', '..aaaaaaaaaaaaaa.', '..ssssssssssssss.', '.wwwwwwwwwwwwwwww', '..tt.tt....tt.tt.'],
    mid: ['', '', '...xxx...........', '..aaaaa..........', '..aaaaaa.........', '..aaaaaaal.......', '..aaaaaaaall.....', '..aaaaaaaaallaa..', '..aaaaaaaaaaaaaa.', '..ssssssssssssss.', '.wwwwwwwwwwwwwwww', '..tt.tt....tt.tt.'],
    high: ['..xxxx...........', '..aaaaa..........', '..aaaaal.........', '..aaaaaa.........', '..aaaaaal........', '..aaaaaaal.......', '..aaaaaaaall.....', '..aaaaaaaaallaa..', '..aaaaaaaaaaaaaa.', '..ssssssssssssss.', '.wwwwwwwwwwwwwwww', '..tt.tt....tt.tt.']};
  var MARKS = {
    three: [[4, 8], [5, 7], [6, 6], [7, 8], [8, 7], [9, 6], [10, 8], [11, 7]],
    swoosh: [[3, 6], [4, 7], [5, 7], [5, 8], [6, 8], [7, 8], [8, 7], [9, 7], [10, 6]],
    ua: [[5, 6], [8, 6], [6, 7], [7, 7], [5, 8], [8, 8]], nb: [[5, 6], [5, 7], [5, 8], [6, 7], [7, 7], [8, 6], [8, 7], [8, 8]]};
  function shoePixels(it, c) {
    var out = [];
    CUTS[it.cut || 'low'].forEach(function (row, y) {
      for (var x = 0; x < row.length; x++) {
        var k = row[x], col = null, m = it.mark;
        if (k === '.') continue;
        if (k === 'a') {
          col = c[0];
          if (m === 'block' && (x < 5 && y > 4 || x > 11 || y < 4)) col = c[1];
          if (m === 'patent' && y >= 7) col = c[1];
          if (m === 'tape') col = (x + y * 2) % 4 === 0 ? c[2] : c[0];
          if (m === 'paint') col = c[hash(x >> 1, y >> 1, 3) % 4];
          if (m === 'galaxy') col = c[PATTERNS.galaxy(x, y)];
        }
        if (k === 's') col = m === 'patent' || m === 'block' ? c[1] : c[2];
        if (k === 'l') col = m === 'tape' ? c[0] : mix(c[0], light(c[0]) > 130 ? BLACK : WHITE, .6);
        if (k === 'x') col = m === 'block' ? c[2] : mix(c[0], BLACK, .5);
        if (k === 'w') col = m === 'patent' ? mix(c[2], WHITE, .1) : light(c[0]) > 190 ? mix(c[1], WHITE, .1) : WHITE;
        if (k === 't') col = [120, 126, 140];
        out.push([x, y, col]);
      }
    });
    (MARKS[it.mark] || (it.mark === 'block' ? MARKS.swoosh : [])).forEach(function (p) { out.push([p[0], p[1], it.mark === 'block' ? c[2] : c[1]]); });
    return {w: 17, h: 12, px: out};
  }
  // A visor on its own: the shield, a glare streak and its two clips.
  var SHIELD = ['..aaaaaaaaaaaa..', '.aaaaaaaaaaaaaa.', 'kaaaabbaaaaaaaak', 'aaaabbaaaaaaaaaa', 'aaabbaaaaaaaacca', 'aaaaaaaaaaaaccca', '.aaaaaacccccccc.', '..aacc....ccca..'];
  function visorPixels(it, c) {
    var out = [];
    SHIELD.forEach(function (row, y) { for (var x = 0; x < 16; x++) if (row[x] !== '.') out.push([x, y, row[x] === 'k' ? SILVER : row[x] === 'b' ? c[1] : row[x] === 'c' ? c[2] : mix(c[0], c[1], x / 60)]); });
    return {w: 16, h: 8, px: out};
  }
  // Part of the doll to show on a store tile: x, y, width, height.
  var CROP = {sleeves: [2, 18, 14, 17], elbow: [2, 20, 12, 13], wrist: [1, 24, 12, 11], gloves: [1, 27, 10, 9], mouth: [9, 8, 14, 13], face: [9, 6, 14, 12], extra: [5, 14, 22, 22], towel: [8, 30, 17, 17], legs: [8, 41, 17, 14], socks: [8, 46, 17, 13]};

  var Gear = {SLOTS: SLOTS, TINTS: TINTS, ITEMS: ITEMS, PATTERNS: PATTERNS, NEEDS: NEEDS, OLD: OLD, W: W, H: H, CROP: CROP, migrate: migrate, inkOf: inkOf, tintOf: tintOf, paintDoll: paintDoll, paintField: paintField, shoePixels: shoePixels, visorPixels: visorPixels, eachLeg: eachLeg};
  if (node) { module.exports = Gear; return; }
  root.LTBGear = Gear;
})(typeof window !== 'undefined' ? window : globalThis);
