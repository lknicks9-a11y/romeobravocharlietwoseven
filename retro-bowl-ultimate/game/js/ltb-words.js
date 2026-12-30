/* LTB Retro Bowl Mod: what people say to you depends on what you play.
 *
 * The career was written for a quarterback. The writers' files now use a word
 * like $drill or $dare where a line only fits some players, and the word for
 * your position is filled in here. */
(function (root) {
  'use strict';
  var KEYS = ['role', 'tag', 'pcoach', 'drill', 'sharp', 'own', 'grind', 'sore', 'joint', 'gift', 'foe', 'verb', 'verbs', 'beyond', 'moment', 'style', 'doing', 'craft', 'praise', 'tip', 'thanks', 'thanked', 'dare', 'workon', 'firsts', 'miss', 'same', 'coord', 'wrongcall', 'fears', 'talent', 'rhyme', 'feat', 'asset', 'watch'];
  var OL_THANKS = '"Those big guys up front. I had all day."', WINGS = 'The offensive line orders a 40-piece wing platter in your honor.';
  var ROWS = {
    QB: ['quarterback', 'QB', 'QB coach', 'progressions', 'Your reads are sharper', 'own the huddle', 'You just throw. A lot. Your arm is a noodle', 'Your throwing shoulder is', 'shoulder', 'a great arm', 'linebacker', 'throw', 'throws', 'his whole defense', 'throwing a touchdown', 'throwing motion', 'throwing', 'quarterbacking',
      'You run this offense like you wrote it. Don\'t get a big head. Get a big playbook.', 'Read the safety, not the receiver.', OL_THANKS, WINGS, 'thrown a football', 'your reads', 'touchdown', 'a missed read', 'the same read', 'the offensive coordinator', 'You call "Spider 2 Y Banana" in the huddle. That is not a play here.', 'defensive coordinator', 'ARM TALENT', '"QUARTERBACK" WITH "SNACK"', 'CARVES UP', 'BETTER POCKET PRESENCE', 'throw'],
    RB: ['running back', 'RB', 'RB coach', 'pass protection', 'Your cuts are sharper', 'own the hole', 'You just run. A lot. Your legs are noodles', 'Your shoulder is', 'shoulder', 'great feet', 'linebacker', 'run', 'runs', 'his whole defense', 'diving into the end zone', 'running style', 'stiff-arming somebody', 'running',
      'You hit the hole like it owes you money. Now go collect again.', 'Press the hole, then cut.', '"Those big guys up front. My grandma could run through those holes."', WINGS, 'been hit by a linebacker', 'your cuts', 'touchdown', 'a missed blitz pickup', 'the same blitz', 'the offensive coordinator', 'You go left. The play goes right. The ball also goes right.', 'defensive coordinator', 'BURST', '"RUNNING BACK" WITH "SNACK"', 'RUNS OVER', 'BETTER VISION', 'run'],
    WR: ['receiver', 'WR', 'receivers coach', 'releases', 'Your routes are sharper', 'own the sideline', 'You just run routes. A lot. Your legs are noodles', 'Your hamstring is', 'hamstring', 'great hands', 'cornerback', 'catch', 'catches', 'his whole secondary', 'catching a touchdown', 'route running', 'catching one with his fingertips', 'route running',
      'You are open before the defense knows it is a play. Keep it a secret.', 'Sell the route, then break.', '"The ball was on time every time. I just had to catch it."', 'Your quarterback frames the quote. It hangs in his locker.', 'caught a ball with a safety coming at you', 'your routes', 'touchdown', 'a wrong route', 'the same route', 'the receivers coach', 'You run a perfect post. The play was a screen.', 'defensive coordinator', 'SPEED', '"WIDEOUT" WITH "HIDEOUT"', 'TORCHES', 'BETTER HANDS', 'catch'],
    TE: ['tight end', 'TE', 'tight ends coach', 'blocking', 'Your blocks are cleaner', 'own the middle', 'You just hit the sled. A lot. Your shoulders are jelly', 'Your shoulder is', 'shoulder', 'great hands', 'safety', 'catch', 'catches', 'his whole secondary', 'catching a touchdown', 'blocking', 'dragging three tacklers', 'blocking',
      'You block like a tackle and catch like a receiver. I am going to need two of you.', 'Finish the block, then leak out.', '"The quarterback trusts me over the middle. That means a lot."', 'Your quarterback frames the quote. It hangs in his locker.', 'caught a ball with a safety coming at you', 'your routes', 'touchdown', 'a missed block', 'the same block', 'the tight ends coach', 'You block the man you were supposed to run past.', 'defensive coordinator', 'SIZE', '"TIGHT END" WITH "WEEKEND"', 'BULLIES', 'BETTER HANDS', 'catch'],
    OL: ['lineman', 'OL', 'O-line coach', 'kick slide', 'Your feet are quicker', 'own the line', 'You just hit the sled. A lot. Your shoulders are jelly', 'Your shoulder is', 'shoulder', 'huge hands', 'pass rusher', 'block', 'blocks', 'his whole defensive line', 'carrying your quarterback into the end zone', 'stance', 'flattening somebody', 'blocking',
      'Nobody said your name on TV today. For a lineman that is a love letter.', 'Low man wins.', '"All five of us. We hear each other breathe out there."', WINGS, 'blocked a 300 pound man', 'your footwork', 'pancake block', 'a missed block', 'the same stunt', 'the O-line coach', 'You pull left. The play goes right. You meet your own running back.', 'pass rusher', 'STRENGTH', '"LINEMAN" WITH "FINE MAN"', 'FLATTENS', 'BETTER FOOTWORK', 'block'],
    DL: ['defensive lineman', 'DL', 'D-line coach', 'hand moves', 'Your hands are quicker', 'own the line', 'You just hit the sled. A lot. Your shoulders are jelly', 'Your shoulder is', 'shoulder', 'huge hands', 'left tackle', 'rush', 'rushes the passer', 'his whole offensive line', 'sacking the quarterback', 'stance', 'chasing a quarterback', 'pass rushing',
      'Their quarterback asked for your number. So he can block it.', 'Get your hands inside.', '"Our corners. They covered so long I had time to get there twice."', 'The corners make it their group chat name.', 'fought off two blockers', 'your hands', 'sack', 'a missed gap', 'the same double team', 'the defensive coordinator', 'You rush inside. The run goes outside. So does everyone\'s respect.', 'left tackle', 'MOTOR', '"SACK" WITH "SNACK"', 'WRECKS', 'A BETTER PASS RUSH', 'tackle'],
    LB: ['linebacker', 'LB', 'linebackers coach', 'run fits', 'Your reads are quicker', 'own the middle', 'You just hit. A lot. Your shoulders are jelly', 'Your shoulder is', 'shoulder', 'great instincts', 'running back', 'tackle', 'tackles', 'his whole offense', 'tackling three people at once', 'tackling form', 'pointing at a gap nobody else can see', 'tackling',
      'You get to the ball before the ball gets there. Do not ask me how. Just keep doing it.', 'Read the guard, not the ball.', '"The guys up front. They ate every block so I could run free."', 'The defensive line orders a 40-piece wing platter in your honor.', 'tackled a 230 pound running back', 'your run fits', 'tackle', 'a missed gap', 'the same gap', 'the defensive coordinator', 'You set the defense to the left. The offense lines up on the right.', 'offensive coordinator', 'RANGE', '"LINEBACKER" WITH "CRACKER"', 'PUNISHES', 'BETTER INSTINCTS', 'tackle'],
    DB: ['cornerback', 'CB', 'DB coach', 'press coverage', 'Your breaks are quicker', 'own your side', 'You just backpedal. A lot. Your legs are noodles', 'Your hamstring is', 'hamstring', 'great feet', 'top receiver', 'cover', 'covers', 'his whole offense', 'picking off a pass', 'backpedal', 'wagging one finger', 'coverage',
      'They stopped throwing to your side. That is the nicest thing they could say.', 'Eyes on his hips, not his head.', '"Our pass rush. That quarterback had no time to find anybody."', 'The defensive line orders a 40-piece wing platter in your honor.', 'covered a man who runs a 4.3', 'your coverage', 'interception', 'a blown coverage', 'the same route', 'the defensive coordinator', 'You line up in man. Everyone else is in zone.', 'offensive coordinator', 'COVERAGE', '"CORNERBACK" WITH "SNACK"', 'SHUTS DOWN', 'BETTER COVERAGE', 'tackle'],
    S: ['safety', 'S', 'DB coach', 'deep angles', 'Your angles are better', 'own the deep half', 'You just backpedal. A lot. Your legs are noodles', 'Your shoulder is', 'shoulder', 'great range', 'tight end', 'tackle', 'tackles', 'his whole offense', 'picking off a pass', 'tackling form', 'standing exactly where the ball was going', 'safety play',
      'You see it before it happens. Tell the rest of them, would you?', 'Stay deeper than the deepest.', '"Our pass rush. That quarterback had no time to find anybody."', 'The defensive line orders a 40-piece wing platter in your honor.', 'tackled somebody in the open field', 'your angles', 'interception', 'a blown coverage', 'the same route', 'the defensive coordinator', 'You rotate deep. Everyone else blitzes. It is very quiet back there.', 'offensive coordinator', 'RANGE', '"SAFETY" WITH "GRAVY"', 'SHUTS DOWN', 'BETTER ANGLES', 'tackle'],
    K: ['kicker', 'K', 'special teams coach', 'field goals', 'Your swing is smoother', 'own the moment', 'You just kick. A lot. Your leg is a noodle', 'Your kicking hip is', 'hip', 'a great leg', 'punter', 'kick', 'kicks', 'his whole team', 'kicking a field goal over the moon', 'kicking motion', 'kicking', 'kicking',
      'I aged ten years watching that kick. It went in, so I forgive you.', 'Head down. Swing through it.', '"The snap and the hold. They were perfect. They always are."', 'Your long snapper cries. Nobody has ever thanked him before.', 'kicked one with 80,000 people screaming at you', 'your kicks', 'field goal', 'a slow approach', 'the same wind', 'the special teams coach', 'You kick off to the wrong side. It is still a very nice kick.', 'return man', 'LEG', '"KICKER" WITH "SNICKER"', 'OUTKICKS', 'A BETTER LEG', 'kick']
  };
  var WORDS = {}, NAMES = {CB: 'DB', HB: 'RB', FB: 'RB', OLB: 'LB', MLB: 'LB', DE: 'DL', DT: 'DL', OT: 'OL', OG: 'OL', C: 'OL', P: 'K', FS: 'S', SS: 'S'};
  Object.keys(ROWS).forEach(function (pos) {
    var w = WORDS[pos] = {};
    KEYS.forEach(function (k, i) { w[k] = ROWS[pos][i]; });
    w.clown = pos === 'K' ? 'punter' : 'kicker'; // the one everybody jokes about
    w.others = pos === 'K' ? 'punters' : 'kickers';
    w.CLOWN = w.clown.toUpperCase();
    w.Role = w.role.charAt(0).toUpperCase() + w.role.slice(1);
  });
  function known(pos) { return WORDS[pos] ? pos : WORDS[NAMES[pos]] ? NAMES[pos] : 'QB'; }
  // Your position right now: the career's, or the high school player's.
  function mine() {
    try {
      var C = root.RBC27Career, s = C && C.state && C.state(), h = root.global && root.global.rbCareerHS;
      return known(s && s.position || h && h.position || 'QB');
    } catch (_) { return 'QB'; }
  }
  function words(pos) { return WORDS[pos ? known(pos) : mine()]; }
  function fill(text, pos) { var w = words(pos); return String(text == null ? '' : text).replace(/\$([A-Za-z]+)/g, function (all, k) { return w[k] != null ? w[k] : all; }); }
  // A stat line for a headline, in capitals.
  function line(l) {
    function n(k) { return Math.max(0, Math.round(Number(l[k]) || 0)); }
    function s(v, one, many) { return v + ' ' + (v === 1 ? one : many || one + 'S'); }
    var pos = known(l.position || mine());
    if (pos === 'RB') return s(n('yds') + n('rushYds'), 'YD') + ', ' + (n('td') + n('rushTd')) + ' TD';
    if (pos === 'OL') return s(n('blocks'), 'KEY BLOCK');
    if (pos === 'K') return n('fg') + '/' + n('fga') + ' FG, ' + n('xp') + '/' + n('xpa') + ' XP';
    if (pos === 'DL' || pos === 'LB') return s(n('tackles'), 'TACKLE') + ', ' + s(n('sacks'), 'SACK');
    if (pos === 'DB' || pos === 'S') return s(n('tackles'), 'TACKLE') + ', ' + s(n('int'), 'PICK');
    return s(n('yds'), 'YD') + ', ' + n('td') + ' TD';
  }
  var api = {WORDS: WORDS, KEYS: KEYS, words: words, mine: mine, known: known, fill: fill, line: line};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LTBWords = api;
})(typeof window !== 'undefined' ? window : globalThis);
