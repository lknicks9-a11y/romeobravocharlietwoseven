/*
 * LTB Retro Bowl Mod: the numbers and names behind My Career.
 *
 * This is the file to edit when you want to rename something, change a price,
 * or make a badge stronger. No game calls here; ltb-career.js does the work.
 *
 *   PLAYSTYLES  NFL-style templates per position
 *   BADGES      2K-style badges: Bronze, Silver, Gold, Hall of Fame
 *   GEAR        field equipment, the level it unlocks at and its boosts
 *   HAIR, DYES  barber shop styles (pixel art) and colours
 */
(function (root) {
  'use strict';

  // ---- Economy ----------------------------------------------------------------
  var RULES = {
    startSP: 60,          // skill points for a new player
    startBP: 2,           // badge points for a new player
    gameSP: 2,            // every game
    greatSP: 4,           // a game rated 8 or better
    eliteSP: 6,           // a game rated 12 or better
    levelSP: 2,           // each player level
    fiveLevelBP: 2,       // extra badge points every fifth level
    greatRating: 8,
    eliteRating: 12,
    createCap: {hs: 80, college: 83, nfl: 86}, // highest rating you can buy while creating a player
    styleSwitchSP: 20,    // change playstyle after creation
    badgeCost: [1, 2, 3, 4],
    badgeGate: [60, 70, 80, 90],
    maxLevel: 40
  };
  var TIERS = ['BRONZE', 'SILVER', 'GOLD', 'HALL OF FAME'];
  var TIER_COLOR = ['#cd8a4b', '#cfd6e4', '#ffd24a', '#d58bff'];
  // Price of the next +1 in a skill, by its current rating. Going from good
  // to great costs far more than going from average to good.
  function skillCost(rating) { return rating >= 95 ? 12 : rating >= 90 ? 8 : rating >= 85 ? 5 : rating >= 80 ? 3 : rating >= 70 ? 2 : 1; }
  // Career stages. Each one raises the ceiling on every skill. A stage needs
  // all its numbers, or its shortcut (or). big: major awards won.
  var STAGES = [
    {name: 'PROSPECT', cap: 82, text: 'Where everyone starts'},
    {name: 'CONTRIBUTOR', cap: 85, need: {g: 10}, text: '10 games played'},
    {name: 'STARTER', cap: 88, need: {g: 24, strong: 8}, text: '24 games, 8 at 8+'},
    {name: 'STAR', cap: 92, need: {g: 38, honors: 1}, or: {strong: 28}, text: '38 games + an honor'},
    {name: 'SUPERSTAR', cap: 95, need: {g: 55, big: 1}, or: {elite: 25}, text: '55 games + a major'},
    {name: 'LEGEND', cap: 99, need: {g: 90, big: 3}, or: {elite: 50}, text: '90 games + 3 majors'}];
  var SIGNATURE = 3; // extra ceiling on your playstyle's first three skills
  // How much one skill can grow in a season, by age.
  function growLimit(age) { return age <= 22 ? 5 : age <= 26 ? 4 : age <= 29 ? 3 : 2; }
  var MAJOR = ['heisman', 'maxwell', 'camp', 'appoy', 'aa1', 'mvp', 'opoy', 'dpoy', 'allpro1', 'sbmvp', 'payton', 'buchanan', 'harlon'];
  // Season goals by position: [stat, college, NFL, words].
  var GOALS = {
    QB: [['yards', 2300, 3300, 'PASSING YARDS'], ['touchdowns', 18, 22, 'TOUCHDOWN PASSES']], RB: [['rush_yards', 850, 950, 'RUSHING YARDS'], ['rush_touchdowns', 8, 8, 'RUSHING TOUCHDOWNS']],
    WR: [['yards', 700, 800, 'RECEIVING YARDS'], ['touchdowns', 6, 6, 'TOUCHDOWN CATCHES']], TE: [['yards', 450, 550, 'RECEIVING YARDS'], ['touchdowns', 4, 5, 'TOUCHDOWN CATCHES']],
    DL: [['sacks', 5, 6, 'SACKS'], ['tackles', 30, 35, 'TACKLES']], LB: [['tackles', 60, 75, 'TACKLES'], ['sacks', 3, 3, 'SACKS']], DB: [['int', 3, 3, 'INTERCEPTIONS'], ['tackles', 35, 45, 'TACKLES']],
    S: [['tackles', 45, 60, 'TACKLES'], ['int', 2, 3, 'INTERCEPTIONS']], OL: [['games', 11, 15, 'GAMES PLAYED']], K: [['games', 11, 15, 'GAMES PLAYED']]};
  var GOAL_SP = 10, SWEEP_SP = 10;
  // Level 1 needs 125 XP to clear, each level after that 25 more.
  function levelAt(xp) {
    var level = 1, left = Math.max(0, Number(xp) || 0), need = 125;
    while (left >= need && level < RULES.maxLevel) { left -= need; level++; need = 100 + 25 * level; }
    return {level: level, into: level >= RULES.maxLevel ? need : left, need: need};
  }

  // ---- Playstyles -----------------------------------------------------------------
  // id | style | plays like | archetype number | height | weight | signature badge
  // | skills, most important first. The archetype number is the position's own
  // archetype list in the player builder (1 = first).
  function styles(rows) {
    return rows.map(function (row) {
      var c = row.split('|').map(function (v) { return v.trim(); });
      return {id: c[0], name: c[1], like: c[2], role: Number(c[3]), height: Number(c[4]), weight: Number(c[5]),
        badge: c[6], skills: c[7].split(' ')};
    });
  }
  var PLAYSTYLES = {
    QB: styles([
      'magician|THE MAGICIAN|PATRICK MAHOMES|5|74|225|escape|onTheRun throwPower deepAccuracy composure mediumAccuracy agility decisions',
      'dual|THE HUMAN JOYSTICK|LAMAR JACKSON|4|74|215|escape|speed agility acceleration onTheRun mediumAccuracy throwPower',
      'cannon|THE CANNON|JOSH ALLEN|2|77|237|laser|throwPower deepAccuracy strength onTheRun toughness speed',
      'surgeon|THE SURGEON|JOE BURROW|6|76|215|deadeye|shortAccuracy mediumAccuracy pocketPresence composure decisions deepAccuracy',
      'goat|THE GOAT|TOM BRADY|1|76|225|clutch|decisions footballIQ shortAccuracy composure pocketPresence mediumAccuracy leadership',
      'runner|THE RUNAWAY|MICHAEL VICK|3|72|215|escape|speed acceleration agility throwPower onTheRun deepAccuracy'
    ]),
    RB: styles([
      'king|THE KING|DERRICK HENRY|1|75|247|truck|trucking stiffArm strength carrying speed balance',
      'quadzilla|THE HOME RUN|SAQUON BARKLEY|2|72|233|breakaway|speed acceleration elusiveness vision strength jumping',
      'swiss|THE SWISS ARMY KNIFE|CHRISTIAN MCCAFFREY|3|71|210|softhands|catching elusiveness vision agility acceleration stamina',
      'magic|THE ESCAPE ACT|BARRY SANDERS|2|68|200|ankles|elusiveness agility acceleration balance vision speed',
      'beast|BEAST MODE|MARSHAWN LYNCH|1|71|215|truck|trucking balance strength toughness stiffArm carrying',
      'smooth|THE GLIDER|ALVIN KAMARA|3|70|215|ankles|balance catching elusiveness vision agility acceleration'
    ]),
    WR: styles([
      'cheetah|THE CHEETAH|TYREEK HILL|1|70|191|breakaway|speed acceleration separation release agility catching',
      'griddy|THE TECHNICIAN|JUSTIN JEFFERSON|2|73|195|burst|routeRunning release catching separation contestedCatch agility',
      'moss|THE FREAK|RANDY MOSS|1|76|210|spectacular|spectacularCatch jumping speed contestedCatch separation acceleration',
      'mega|MEGATRON|CALVIN JOHNSON|3|77|237|spectacular|contestedCatch jumping strength spectacularCatch speed catching',
      'glue|THE GLUE|LARRY FITZGERALD|3|75|218|sticky|catching contestedCatch routeRunning composure spectacularCatch strength',
      'slot|THE SLOT MACHINE|COOPER KUPP|4|74|208|ankles|routeRunning agility catching footballIQ acceleration release'
    ]),
    TE: styles([
      'killa|THE MATCHUP|TRAVIS KELCE|2|77|250|sticky|routeRunning catching contestedCatch footballIQ agility composure',
      'people|THE PEOPLE\'S TIGHT END|GEORGE KITTLE|1|76|250|lead|runBlock physicality catching strength toughness speed',
      'gronk|THE WRECKING BALL|ROB GRONKOWSKI|3|78|265|truck|contestedCatch strength physicality jumping catching runBlock',
      'vault|THE VAULT|TONY GONZALEZ|2|77|247|spectacular|catching jumping contestedCatch routeRunning composure agility',
      'track|THE TRACK STAR|VERNON DAVIS|2|75|248|breakaway|speed acceleration routeRunning catching strength jumping',
      'anchor|THE SIXTH LINEMAN|MARCEDES LEWIS|1|78|267|lead|runBlock passBlock strength physicality balance toughness'
    ]),
    OL: styles([
      'silver|THE MOUNTAIN|TRENT WILLIAMS|2|77|320|pancake|runBlock strength agility footwork toughness anchor',
      'mauler|THE MAULER|QUENTON NELSON|2|77|330|pancake|runBlock strength anchor toughness handPlacement passBlock',
      'wall|THE WALL|JOE THOMAS|1|78|312|brickwall|passBlock footwork handPlacement anchor recognition durability',
      'puller|THE PULLER|JASON KELCE|3|75|295|lead|footwork acceleration runBlock recognition agility leadership',
      'tech|THE CRAFTSMAN|ZACK MARTIN|1|76|315|brickwall|handPlacement passBlock runBlock footballIQ anchor balance',
      'dancer|THE DANCING BEAR|PENEI SEWELL|3|77|335|lead|footwork strength runBlock passBlock acceleration agility'
    ]),
    DL: styles([
      'aaron|THE NIGHTMARE|AARON DONALD|3|73|280|bull|powerMoves passRush strength blockShed acceleration agility',
      'flash|THE FREAK SHOW|MYLES GARRETT|2|76|272|motor|passRush finesseMoves speed acceleration powerMoves strength',
      'truckdl|THE BOULDER|VITA VEA|1|76|347|shed|strength blockShed powerMoves balance tackling durability',
      'texan|THE SWATTER|J.J. WATT|2|77|288|shed|blockShed passRush powerMoves pursuit workEthic strength',
      'minister|THE MINISTER|REGGIE WHITE|3|77|300|bull|powerMoves strength passRush blockShed leadership tackling',
      'bosa|THE BENDER|NICK BOSA|2|76|266|motor|finesseMoves passRush pursuit agility acceleration balance'
    ]),
    LB: styles([
      'ray|THE HEART|RAY LEWIS|1|73|240|hitstick|tackling recognition leadership pursuit strength toughness',
      'lion|THE LION|MICAH PARSONS|2|75|245|motor|passRush speed acceleration pursuit blockShed agility',
      'fred|THE FIELD MARSHAL|FRED WARNER|3|75|230|breaker|zoneCoverage recognition pursuit agility speed footballIQ',
      'lt|THE GAME WRECKER|LAWRENCE TAYLOR|2|75|237|shed|passRush strength speed tackling blockShed toughness',
      'luke|THE PROFESSOR|LUKE KUECHLY|1|75|238|hawk|recognition footballIQ tackling zoneCoverage awareness pursuit',
      'tj|THE TERMINATOR|T.J. WATT|2|76|252|motor|passRush pursuit blockShed acceleration strength workEthic'
    ]),
    DB: styles([
      'prime|PRIME TIME|DEION SANDERS|1|73|198|hawk|speed manCoverage recoverySpeed ballSkills acceleration confidence',
      'island|THE ISLAND|DARRELLE REVIS|1|71|198|lockdown|manCoverage press recoverySpeed agility footballIQ ballSkills',
      'sauce|THE SAUCE|SAUCE GARDNER|1|75|200|breaker|press manCoverage ballSkills zoneCoverage jumping recoverySpeed',
      'thief|THE THIEF|TREVON DIGGS|2|73|195|hawk|ballSkills jumping zoneCoverage acceleration awareness speed',
      'pat|THE BLANKET|PATRICK SURTAIN II|3|74|202|lockdown|zoneCoverage manCoverage recoverySpeed awareness press ballSkills',
      'wood|THE HEISMAN|CHARLES WOODSON|2|73|210|hawk|ballSkills tackling zoneCoverage footballIQ recoverySpeed strength'
    ]),
    S: styles([
      'reed|THE BALL HAWK|ED REED|1|71|205|hawk|ballSkills zoneCoverage recognition footballIQ speed awareness',
      'troy|THE HAIR|TROY POLAMALU|3|70|207|motor|pursuit recognition hitPower acceleration ballSkills jumping',
      'dawk|WEAPON X|BRIAN DAWKINS|2|72|210|hitstick|hitPower tackling pursuit toughness strength speed',
      'derwin|THE CHESS PIECE|DERWIN JAMES|3|74|215|hitstick|recognition tackling hitPower zoneCoverage strength pursuit',
      'kyle|THE EVERYTHING|KYLE HAMILTON|3|76|220|breaker|zoneCoverage recognition jumping pursuit tackling ballSkills',
      'sean|THE MISSILE|SEAN TAYLOR|2|74|212|hitstick|hitPower speed ballSkills tackling pursuit strength'
    ]),
    K: styles([
      'tuck|THE AUTOMATIC|JUSTIN TUCKER|2|73|183|automatic|kickAccuracy consistency kickPower composure timing',
      'aubrey|THE BOOM|BRANDON AUBREY|1|75|207|bigleg|kickPower kickoffPower kickAccuracy consistency strength',
      'vinny|MR. CLUTCH|ADAM VINATIERI|3|72|212|clutch|composure timing kickAccuracy consistency confidence',
      'seabass|THE TANK|SEBASTIAN JANIKOWSKI|1|73|258|bigleg|kickPower strength kickoffPower toughness kickAccuracy'
    ])
  };

  // ---- Badges ---------------------------------------------------------------------
  // gate: the skill a tier checks (the first one the position has).
  // v: the effect at Bronze, Silver, Gold and Hall of Fame.
  var BADGES = {
    deadeye: {name: 'DEADEYE', gate: ['shortAccuracy'], v: [.25, .45, .65, .9], text: 'Your passes stray off target less often', unit: 'fewer misthrows'},
    touch: {name: 'TOUCH PASSER', gate: ['deepAccuracy'], v: [.2, .35, .55, .8], text: 'Lobs drop where you aim them', unit: 'fewer lob misses'},
    laser: {name: 'LASER ARM', gate: ['throwPower'], v: [.03, .06, .09, .13], text: 'Passes reach the receiver faster', unit: 'pass speed'},
    bomb: {name: 'BOMBS AWAY', gate: ['throwPower'], v: [.03, .06, .09, .13], text: 'Throw it farther down the field', unit: 'throwing range'},
    escape: {name: 'ESCAPE ARTIST', gate: ['agility'], v: [.07, .12, .18, .25], text: 'A burst of speed when you take off', unit: 'scramble burst'},
    pocket: {name: 'POCKET GENERAL', gate: ['pocketPresence'], v: [.05, .09, .14, .2], text: 'Your line holds its blocks longer', unit: 'team pass blocking'},
    breakaway: {name: 'BREAKAWAY', gate: ['speed'], v: [.012, .024, .036, .05], text: 'Raises your top speed', unit: 'speed'},
    truck: {name: 'TRUCK STICK', gate: ['trucking', 'physicality', 'strength'], v: [.08, .15, .23, .33], text: 'Takes more to wrestle you down', unit: 'tackle resistance'},
    stiff: {name: 'STIFF ARM KING', gate: ['stiffArm', 'strength'], v: [.2, .4, .65, 1], text: 'Chance of an extra stiff arm each play', unit: 'chance'},
    ankles: {name: 'ANKLE BREAKER', gate: ['elusiveness', 'agility'], v: [.07, .13, .2, .3], text: 'Slip out of diving tackles', unit: 'chance'},
    hurdler: {name: 'HURDLER', gate: ['jumping'], v: [.15, .3, .5, .75], text: 'Chance to leap a diving tackler', unit: 'chance'},
    softhands: {name: 'SOFT HANDS', gate: ['catching'], v: [.8, 1.4, 2.1, 3], text: 'Catch passes farther from your body', unit: 'px catch reach', plain: true},
    burst: {name: 'OFF THE LINE', gate: ['release'], v: [.025, .045, .07, .1], text: 'Explode into your route', unit: 'release burst'},
    spectacular: {name: 'MOSSED', gate: ['spectacularCatch', 'contestedCatch'], v: [1, 1.7, 2.5, 3.5], text: 'Reel in passes nobody else reaches', unit: 'px catch reach', plain: true},
    sticky: {name: 'STICKY GLOVES', gate: ['catching'], v: [.25, .45, .65, .9], text: 'Hang on to passes you would bobble', unit: 'chance'},
    lead: {name: 'LEAD BLOCKER', gate: ['runBlock', 'footwork'], v: [.06, .11, .17, .25], text: 'Hit harder when you block on runs', unit: 'run block power'},
    brickwall: {name: 'BRICK WALL', gate: ['passBlock'], v: [.07, .13, .2, .28], text: 'Hold your block longer', unit: 'block strength'},
    pancake: {name: 'PANCAKE', gate: ['runBlock'], v: [.07, .13, .2, .3], text: 'Flatten defenders on any play', unit: 'block power'},
    captain: {name: 'LINE CAPTAIN', gate: ['leadership'], v: [.03, .06, .09, .13], text: 'The whole line blocks better', unit: 'team blocking'},
    shed: {name: 'QUICK SHED', gate: ['blockShed'], v: [.06, .11, .17, .25], text: 'Throw blockers off you', unit: 'block shedding'},
    bull: {name: 'BULL RUSH', gate: ['powerMoves', 'passRush'], v: [.07, .13, .2, .3], text: 'Drive blockers back on passing downs', unit: 'rush power'},
    hitstick: {name: 'HIT STICK', gate: ['hitPower', 'tackling'], v: [.06, .11, .17, .25], text: 'Hit ball carriers harder', unit: 'tackle power'},
    motor: {name: 'HIGH MOTOR', gate: ['pursuit', 'recoverySpeed', 'speed'], v: [.012, .024, .036, .05], text: 'Chase plays down faster', unit: 'speed'},
    hawk: {name: 'BALL HAWK', gate: ['ballSkills', 'zoneCoverage', 'recognition'], v: [.2, .4, .65, 1], text: 'Win more jump balls for a pick', unit: 'interception odds'},
    breaker: {name: 'NO FLY ZONE', gate: ['press', 'zoneCoverage'], v: [.12, .22, .34, .5], text: 'Knock down more contested passes', unit: 'pass breakups'},
    lockdown: {name: 'LOCKDOWN', gate: ['manCoverage', 'zoneCoverage'], v: [.012, .022, .034, .048], text: 'Stick with any receiver stride for stride', unit: 'coverage speed'},
    ice: {name: 'ICE IN THE VEINS', gate: ['timing'], v: [.08, .15, .23, .32], text: 'Slows the kicking meter', unit: 'slower meter'},
    bigleg: {name: 'BIG LEG', gate: ['kickPower'], v: [.015, .03, .045, .065], text: 'Kick it farther', unit: 'kick power'},
    automatic: {name: 'AUTOMATIC', gate: ['kickAccuracy'], v: [.05, .1, .16, .24], text: 'Straighter kicks', unit: 'kick accuracy'},
    workhorse: {name: 'WORKHORSE', gate: ['stamina'], v: [.08, .15, .23, .33], text: 'Stay fresh deep into games', unit: 'stamina'},
    clutch: {name: 'CLUTCH GENE', gate: ['composure'], v: [.012, .022, .034, .05], text: 'Better in a close fourth quarter', unit: 'speed, double for skill'}
  };
  Object.keys(BADGES).forEach(function (id) { BADGES[id].id = id; });
  var POSITION_BADGES = {
    QB: 'deadeye touch laser bomb escape pocket workhorse clutch',
    RB: 'breakaway truck stiff ankles hurdler softhands workhorse clutch',
    WR: 'burst spectacular sticky breakaway ankles stiff workhorse clutch',
    TE: 'spectacular sticky lead truck stiff breakaway workhorse clutch',
    OL: 'brickwall pancake lead captain workhorse clutch',
    DL: 'shed bull hitstick motor workhorse clutch',
    LB: 'hitstick shed motor hawk breaker workhorse clutch',
    DB: 'hawk breaker lockdown hitstick workhorse clutch',
    S: 'hawk breaker hitstick motor workhorse clutch',
    K: 'ice bigleg automatic clutch'
  };
  Object.keys(POSITION_BADGES).forEach(function (pos) { POSITION_BADGES[pos] = POSITION_BADGES[pos].split(' '); });

  // 7x7 pixel icons, drawn on the badge shield.
  var ICONS = {
    deadeye: '..###../.#...#./#..#..#/#.###.#/#..#..#/.#...#./..###..',
    touch: '...#.../..###../.#.#.#./...#.../...#.../.#...#./..###..',
    laser: '......./#....../###..#./#######/###..#./#....../.......',
    bomb: '....##./...#..#/.###.../#####../#####../#####../.###...',
    escape: '....#../...##../#######/#######/...##../....#../.......',
    pocket: '#.#.#.#/#######/#.....#/#..#..#/#..#..#/#.....#/#######',
    breakaway: '....##./...##../..####./...###./..##.../.##..../.#.....',
    truck: '......./####.../####.##/#######/#######/.#...#./.......',
    stiff: '......./.....##/#######/#######/.....##/......./.......',
    ankles: '#....../##...../.##..../..##.../.##...#/##...##/#######',
    hurdler: '...#.../..#.#../.#...#./#.....#/......./#.....#/#.....#',
    softhands: '#.#.#../#.#.#../#####.#/######./#####../.####../..###..',
    burst: '#...#../.#...#./..#...#/...#..#/..#...#/.#...#./#...#..',
    spectacular: '...#.../..###../.#####./...#.../...#.../..###../.#####.',
    sticky: '.##.##./#######/#######/.#####./..###../...#.../.......',
    lead: '...#.../..##.../.######/#######/.######/..##.../...#...',
    brickwall: '###.###/###.###/......./.#####./.#####./......./###.###',
    pancake: '......./......./.#####./......./#######/......./.#####.',
    captain: '...#.../..###../#######/.#####./..###../.##.##./.#...#.',
    shed: '#.....#/.#...#./..#.#../...#.../..#.#../.#...#./#.....#',
    bull: '#.....#/##...##/.#####./.#.#.#./.#####./..###../..###..',
    hitstick: '.#...#./..#.#../#######/..###../#######/..#.#../.#...#.',
    motor: '..###../.#...#./#..#..#/#..##.#/#.....#/.#...#./..###..',
    hawk: '#.....#/##...##/###.###/.#####./..###../...#.../.......',
    breaker: '..###../.#...##/#...#.#/#..#..#/#.#...#/##...#./..###..',
    lockdown: '..###../.#...#./.#...#./#######/###.###/###.###/#######',
    ice: '#..#..#/.#.#.#./..###../#######/..###../.#.#.#./#..#..#',
    bigleg: '##...../##...../##...../##...../###..../######./#######',
    automatic: '#.....#/#.....#/#.....#/#######/...#.../...#.../...#...',
    workhorse: '.##.##./#######/#######/#######/.#####./..###../...#...',
    clutch: '.#####./...#.../..###../.#.#.#./.#.##.#/.#....#/..####.'
  };

  // ---- Equipment --------------------------------------------------------------------
  // boost: ratings added on game day only. 'hands' is every position skill.
  function gear(name, slot, price, level, rgb, boost, extra) {
    return Object.assign({name: name, slot: slot, price: price, level: level,
      rgb: rgb.match(/../g).map(function (h) { return parseInt(h, 16) / 255; }), boost: boost || {}}, extra);
  }
  var GEAR = {
    'red-sleeves': gear('RED SLEEVES', 'sleeves', 350, 3, 'dc2a2e', {strength: 1}),
    'pink-sleeves': gear('PINK SLEEVES', 'sleeves', 350, 4, 'ff7ac0', {strength: 1}),
    'gold-sleeves': gear('GOLD SLEEVES', 'sleeves', 700, 8, 'eeae33', {strength: 2}),
    'volt-sleeves': gear('VOLT SLEEVES', 'sleeves', 1000, 12, 'c8ff2e', {strength: 2, balance: 1}),
    'chrome-sleeves': gear('CHROME SLEEVES', 'sleeves', 1500, 17, 'b9c6da', {strength: 2, balance: 2}),
    'void-sleeves': gear('VOID SLEEVES', 'sleeves', 2500, 25, '6a2bd9', {strength: 3, balance: 3}),

    'black-cleats': gear('BLACK CLEATS', 'cleats', 200, 1, '1f1f28'),
    'blue-cleats': gear('BLUE CLEATS', 'cleats', 400, 4, '2f7bff', {acceleration: 1}),
    'volt-cleats': gear('VOLT CLEATS', 'cleats', 800, 7, 'c8ff2e', {speed: 1, acceleration: 1}),
    'pink-cleats': gear('PINK CLEATS', 'cleats', 800, 9, 'ff7ac0', {agility: 2}),
    'chrome-cleats': gear('CHROME CLEATS', 'cleats', 1800, 16, 'b9c6da', {speed: 2, acceleration: 2}),
    'galaxy-cleats': gear('GALAXY CLEATS', 'cleats', 3000, 24, '6a2bd9', {speed: 3, acceleration: 2, agility: 2}),
    'diamond-cleats': gear('DIAMOND CLEATS', 'cleats', 0, 1, '9ff6ff', {speed: 3, acceleration: 3, agility: 3},
      {need: 'hof', needText: 'OWN A HALL OF FAME BADGE'}),

    'blue-visor': gear('BLUE VISOR', 'mask', 300, 3, '2f7bff', {awareness: 1}),
    'red-visor': gear('RED VISOR', 'mask', 450, 6, 'dc2a2e', {awareness: 1, confidence: 1}),
    'gold-visor': gear('GOLD VISOR', 'mask', 800, 10, 'eeae33', {awareness: 2}),
    'chrome-visor': gear('CHROME VISOR', 'mask', 1400, 15, 'e4ecf7', {awareness: 2, composure: 2}),
    'void-visor': gear('VOID VISOR', 'mask', 2400, 22, '6a2bd9', {awareness: 3, composure: 3}),
    'mvp-visor': gear('MVP VISOR', 'mask', 0, 1, '49f0a8', {awareness: 4, composure: 4},
      {need: 'elite', needText: 'RATE 12+ IN 10 GAMES'}),

    'red-socks': gear('RED SOCKS', 'socks', 150, 2, 'dc2a2e', null, {high: true}),
    'gold-socks': gear('GOLD SOCKS', 'socks', 300, 6, 'eeae33', {stamina: 1}, {high: true}),
    'pink-socks': gear('PINK SOCKS', 'socks', 300, 8, 'ff7ac0', {stamina: 1}, {high: true}),
    'volt-socks': gear('VOLT SOCKS', 'socks', 600, 11, 'c8ff2e', {stamina: 2}, {high: true}),
    'chrome-socks': gear('CHROME SOCKS', 'socks', 1000, 18, 'b9c6da', {stamina: 3, recovery: 2}, {high: true}),

    'white-gloves': gear('WHITE GLOVES', 'gloves', 0, 1, 'f5f5f5'),
    'black-gloves': gear('BLACK GLOVES', 'gloves', 0, 1, '1f1f28'),
    'red-gloves': gear('RED GLOVES', 'gloves', 300, 3, 'dc2a2e', {hands: 1}),
    'blue-gloves': gear('BLUE GLOVES', 'gloves', 350, 5, '2f7bff', {hands: 1}),
    'gold-gloves': gear('GOLD GLOVES', 'gloves', 700, 9, 'eeae33', {hands: 2}),
    'volt-gloves': gear('VOLT GLOVES', 'gloves', 1200, 14, 'c8ff2e', {hands: 2}),
    'chrome-gloves': gear('CHROME GLOVES', 'gloves', 2200, 20, 'b9c6da', {hands: 3}),
    'legend-gloves': gear('LEGEND GLOVES', 'gloves', 0, 1, 'ff5df0', {hands: 4},
      {need: 'gold5', needText: 'OWN 5 GOLD BADGES'}),

    'white-towel': gear('WHITE TOWEL', 'towel', 0, 1, 'f5f5f5'),
    'black-towel': gear('BLACK TOWEL', 'towel', 75, 2, '1f1f28'),
    'red-towel': gear('RED TOWEL', 'towel', 200, 5, 'dc2a2e', {confidence: 1}),
    'gold-towel': gear('GOLD TOWEL', 'towel', 500, 11, 'eeae33', {confidence: 2}),
    'champ-towel': gear('CHAMP TOWEL', 'towel', 0, 1, '9ff6ff', {confidence: 3, composure: 2},
      {need: 'wins25', needText: 'WIN 25 GAMES'})
  };
  // Boosts for the items the original game already sells.
  var OLD_BOOSTS = {'white-sleeves': {}, 'black-sleeves': {}, 'ice-sleeves': {strength: 1}, 'white-cleats': {},
    'red-cleats': {acceleration: 1}, 'gold-cleats': {speed: 1, acceleration: 1}, 'tint': {composure: 1}, 'clear': {},
    'high-socks': {}, 'low-socks': {}};
  var SLOTS = [['sleeves', 'SLEEVES'], ['gloves', 'GLOVES'], ['cleats', 'CLEATS'], ['mask', 'VISOR'], ['socks', 'SOCKS'], ['towel', 'TOWEL'], ['helmet', 'HELMET']];

  // ---- Hair --------------------------------------------------------------------------
  // Each row starts at the 7th pixel of a 32 pixel portrait and is 19 wide.
  // a = hair, b = shadow, c = highlight, k = stubble, s = skin, r/R = cloth or beads.
  // field: how far hair hangs out of the back of the helmet (0-3).
  function hair(name, level, field, top, rows) {
    return {name: name, level: level, field: field, top: top,
      rows: rows.split('/').map(function (row) { return (row + '...................').slice(0, 19); }), drawn: rows};
  }
  var HAIR = {
    bald: hair('BALD', 1, 0, 0, ''),
    buzz: hair('BUZZ CUT', 1, 0, 4, '......kkkkkkk....../.....kkkkkkkkk...../....kkkkkkkkkkk..../....kkkssssskkk..../....ksssssssssk....'),
    waves: hair('360 WAVES', 1, 0, 4, '......aaaaaaa....../.....acacacaca...../....acacacacaca..../....acabacabaca..../....ksssssssssk....'),
    crew: hair('CREW CUT', 1, 0, 3, '......aaaaaaa....../.....acacacaca...../....aaaaaaaaaaa..../....abaaaaaaaba..../....kkssssssskk..../....ksssssssssk....'),
    fade: hair('FADE', 1, 0, 3, '.....aaaaaaaaa...../....aacaacaacaa..../....aaaaaaaaaaa..../....aaabbbbbaaa..../....kkssssssskk..../....ksssssssssk....'),
    slick: hair('SLICK BACK', 1, 0, 3, '......ccaaacc....../.....acaaacaaa...../....aacaaacaaca..../....acaaacaaaca..../....abbbbbbbbba..../....bsssssssssb..../....b.........b....'),
    curly: hair('CURLY TOP', 1, 0, 1, '......a.aa.a......./.....acaacaaca...../....acaacaacaaca.../....aacaacaacaa..../...acaacaacaacaa.../....aabaabaabaa..../....kkssassaskk..../....ksssssssssk....'),
    twists: hair('TWISTS', 1, 0, 2, '.....a..a..a.a...../....aacaacaacaa..../...aaaaaaaaaaaaa.../...acaaacaaacaaa.../...aabaabaabaaba.../...absssssssssba.../....ksssssssssk....'),
    cornrows: hair('CORNROWS', 1, 1, 4, '......akakaka....../.....akakakaka...../....akakakakaka..../....akakakakaka..../....asksksksksa..../...a...........a.../...a...........a.../...b...........b...'),
    afro: hair('AFRO', 1, 0, 1, '......aaaaaaa....../....aacaaacaaaa..../...aaaaacaaaacaa.../..aacaaaaaaaaacaa../..aaaaaaaaaaaaaaa../..aaabbbbbbbbbaaa../..aabsssssssssbaa../..aabsssssssssbaa../..aab.........baa../...ab.........ba.../...b...........b...'),
    dreads: hair('DREADS', 1, 2, 2, '......aacacaa....../....aacaaaaacaa..../...aacaacacaacaa.../...acaaacacaaaca.../...acabbbbbbbaca.../..aacasssssssacaa../..acabsssssssbaca../..aca.........aca../..aab.........baa../..aca.........aca../..aab.........baa../..aca.........aca../..b.b.........b.b..'),
    surfer: hair('SURFER', 1, 3, 2, '......aaaaaaa....../.....acaaaaaca...../....acaaaaaaaca..../...aacaabbbaacaa.../...acabsssssbaca.../..aacabsssssbacaa../..acabsssssssbaca../..acb.........bca../..aca.........aca../..acb.........bca../..aca.........aca../..acb.........bca../..aca.........aca../..acb.........bca../..aca.........aca../..ac...........ca..'),
    durag: hair('DURAG', 2, 2, 4, '......rrrrrrr....../.....rrRrrrRrr...../....rrrrrrrrrrr..../....rrrrrrrrrrr..../....RRRRRRRRRRR..../...R...........R.../..rR.............../..r................/..r................/..R................'),
    spikes: hair('SPIKES', 2, 0, 1, '......a..a..a....../.....ca.ca.ca.a..../.....aacaacaac...../....aaaaaaaaaaa..../....acaacaacaac..../....aababababaa..../....ksssssssssk....'),
    hightop: hair('HIGH TOP', 3, 0, 0, '.....aaaaaaaaa...../....aacacacacaa..../....aaaaaaaaaaa..../....acaaaaaaaca..../....aaaaacaaaaa..../....aaaaaaaaaaa..../....bbbbbbbbbbb..../....kkssssssskk..../....ksssssssssk....'),
    bigfro: hair('BIG AFRO', 4, 1, 0, '.....aaaaaaaaa...../...aaacaaaacaaaa.../..aacaaaaaaaacaaa../.aaaaaacaaaaaaacaa./.acaaaaaaaacaaaaaa./aaaaaaaaaaaaaaaaaaa/aacaabbbbbbbbbaacaa/aaaabsssssssssbaaaa/aaaabsssssssssbaaaa/aacab.........bacaa/aaaab.........baaaa/.aaab.........baaa./..aa...........aa..'),
    mohawk: hair('MOHAWK', 5, 0, 0, '........aca......../........aaa......../.......aacaa......./.......aaaaa......./......kaacaak....../.....skaaaaaks...../....ssskaaaksss..../....ssssbbbssss....'),
    braids: hair('BOX BRAIDS', 6, 3, 3, '.....aaacacaaa...../....aacacacacaa..../...aacaacacaacaa.../...acabbbbbbbaca.../...acasssssssaca.../...cab.......bac.../...ac.........ca.../...ca.........ac.../...ac.........ca.../...ca.........ac.../...ac.........ca.../...ca.........ac.../...ac.........ca.../...ca.........ac.../...rr.........rr...'),
    frohawk: hair('FROHAWK', 7, 0, 0, '.......aacaa......./......acaaaca....../.....aaaacaaaa...../.....acaaaaaca...../.....aaacaaaaa...../.....kaaaaaaak...../....kkaaaaaaakk..../....kksbbbbbskk..../....ksssssssssk....'),
    mullet: hair('MULLET', 8, 2, 3, '......aaaaaaa....../.....aacaaacaa...../....aaaaaaaaaaa..../....acaaaaaaaca..../....aabbbbbbbaa..../....abs.....sba..../...aa.........aa.../...a...........a.../...a...........a.../...a...........a.../...a...........a.../..aab.........baa../..aca.........aca../..aaa.........aaa../..aca.........aca../...ab.........ba...'),
    bun: hair('DREAD BUN', 9, 1, 0, '.......aacaa......./......acaaaca....../......aaacaaa....../.......bbbbb......./.....aacacacaa...../....acaacaacaca..../....acacacacaca..../....akskskskska..../....ksssssssssk....'),
    longdreads: hair('LONG DREADS', 11, 3, 2, '......aacacaa....../....aacaaaaacaa..../...aacaacacaacaa.../...acaaacacaaaca.../...acabbbbbbbaca.../..aacasssssssacaa../..acabsssssssbaca../..aca.........aca../..aab.........baa../..aca.........aca../..aab.........baa../..aca.........aca../..aab.........baa../..aca.........aca../..aab.........baa../..aca.........aca../..acb.........bca../..ac...........ca../..aa...........aa../..b.............b..'),
    headband: hair('HEADBAND FRO', 13, 1, 1, '......aaaaaaa....../....aacaaacaaaa..../...aaaaacaaaacaa.../..aacaaaaaaaaacaa../..aaaaaaaaaaaaaaa../..aaabbbbbbbbbaaa../..aarrrrrrrrrrraa../..aaRRRRRRRRRRRaa../..aab.........baa../...ab.........ba.../...b...........b...')
  };
  Object.keys(HAIR).forEach(function (id) { HAIR[id].id = id; });
  // Cloth and beads: [light, dark]. A durag takes the hair colour instead.
  HAIR.headband.cloth = [[242, 242, 242], [188, 188, 196]];
  HAIR.braids.cloth = [[245, 192, 44], [185, 130, 16]];
  // main, shadow, highlight
  var DYES = {
    black: {name: 'BLACK', level: 1, c: ['1c1a20', '0e0d12', '3a3742']},
    darkbrown: {name: 'DARK BROWN', level: 1, c: ['3b2620', '241511', '5a3c31']},
    brown: {name: 'BROWN', level: 1, c: ['6b4327', '4a2c18', '8c5c38']},
    ginger: {name: 'GINGER', level: 1, c: ['b8541d', '8a3b12', 'dd7a35']},
    blonde: {name: 'BLONDE', level: 1, c: ['d9b45a', 'a98437', 'f2d98c']},
    gray: {name: 'SILVER FOX', level: 1, c: ['8f939c', '666a73', 'b9bdc6']},
    platinum: {name: 'PLATINUM', level: 4, c: ['efe9d8', 'c4bca4', 'ffffff']},
    red: {name: 'FIRE RED', level: 6, c: ['d3222a', '94141b', 'ff5a50']},
    blue: {name: 'ICE BLUE', level: 8, c: ['2f8cff', '1b5cb8', '7cc0ff']},
    green: {name: 'TOXIC GREEN', level: 10, c: ['3ec94a', '238a2e', '8df58e']},
    pink: {name: 'HOT PINK', level: 12, c: ['ff5fae', 'c23a7e', 'ffa3d2']},
    purple: {name: 'ROYAL PURPLE', level: 15, c: ['8a45e6', '5b27a6', 'b98aff']},
    gold: {name: '24K GOLD', level: 20, c: ['f5c02c', 'b98210', 'ffe98a']}
  };
  Object.keys(DYES).forEach(function (id) {
    DYES[id].id = id;
    DYES[id].rgb = DYES[id].c.map(function (hex) { return hex.match(/../g).map(function (h) { return parseInt(h, 16); }); });
  });

  var api = {RULES: RULES, TIERS: TIERS, TIER_COLOR: TIER_COLOR, skillCost: skillCost, levelAt: levelAt, STAGES: STAGES, SIGNATURE: SIGNATURE, growLimit: growLimit, MAJOR: MAJOR, GOALS: GOALS, GOAL_SP: GOAL_SP, SWEEP_SP: SWEEP_SP,
    PLAYSTYLES: PLAYSTYLES, BADGES: BADGES, POSITION_BADGES: POSITION_BADGES, ICONS: ICONS,
    GEAR: GEAR, OLD_BOOSTS: OLD_BOOSTS, SLOTS: SLOTS, HAIR: HAIR, DYES: DYES};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.LTBData = api;
})(typeof window !== 'undefined' ? window : null);
