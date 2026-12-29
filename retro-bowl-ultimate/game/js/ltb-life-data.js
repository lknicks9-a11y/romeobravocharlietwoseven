/*
 * LTB Retro Bowl Mod: names and numbers for life outside the game.
 *
 * Edit this file to change house prices, upgrades, injuries, award names or
 * recruiting. No game calls here; ltb-life.js does the work.
 */
(function (root) {
  'use strict';

  // ---- Real estate ------------------------------------------------------------------
  // price is for an average city; a city's index multiplies it.
  function home(name, art, stage, price, beds, baths, sqft, perk, city) {
    return {name: name, art: art, stage: stage, price: price, beds: beds, baths: baths, sqft: sqft, perk: perk, city: city || ''};
  }
  var HOMES = {
    studio: home('STUDIO CONDO', 'condo', 'college', 145000, 1, 1, 620, {stress: -2, joy: 1}),
    campus: home('CAMPUS TOWNHOUSE', 'townhouse', 'college', 235000, 3, 2, 1450, {stress: -2, joy: 2, team: 1}),
    starter: home('STARTER HOME', 'suburban', 'college', 310000, 3, 2, 1700, {stress: -3, joy: 2, family: 1}),
    condo: home('DOWNTOWN CONDO', 'condo', 'pro', 720000, 2, 2, 1400, {stress: -3, joy: 2}),
    town: home('BRICK TOWNHOUSE', 'townhouse', 'pro', 1150000, 4, 3, 2600, {stress: -3, joy: 3}),
    suburb: home('FAMILY HOUSE', 'suburban', 'pro', 1900000, 5, 4, 4200, {stress: -4, joy: 3, family: 3}),
    ranch: home('COUNTRY RANCH', 'ranch', 'pro', 2600000, 5, 5, 5200, {stress: -7, joy: 2, family: 2}),
    penthouse: home('SKYLINE PENTHOUSE', 'penthouse', 'pro', 4800000, 3, 4, 3900, {stress: -3, joy: 5, fans: 150}),
    mansion: home('GATED MANSION', 'mansion', 'pro', 6900000, 6, 8, 8800, {stress: -5, joy: 5, family: 3, fans: 100}),
    estate: home('MODERN ESTATE', 'modern', 'pro', 14500000, 8, 11, 15000, {stress: -6, joy: 7, family: 4, fans: 250}),
    lake: home('LAKE HOUSE', 'lake', 'vacation', 1350000, 4, 3, 3100, {stress: -4, joy: 2}, 'LAKE TAHOE'),
    chalet: home('SKI CHALET', 'chalet', 'vacation', 3900000, 5, 5, 4600, {stress: -4, joy: 3, fans: 40}, 'ASPEN'),
    beach: home('BEACH VILLA', 'beach', 'vacation', 5400000, 6, 7, 6200, {stress: -5, joy: 4, fans: 120}, 'MIAMI BEACH')
  };
  Object.keys(HOMES).forEach(function (id) { HOMES[id].id = id; });
  // Places to rent while in college: weekly cost and what they do for you.
  var RENTALS = {
    dorm: {name: 'DORM ROOM', art: 'dorm', cost: 0, perk: {}, text: 'Free with your scholarship'},
    shared: {name: 'SHARED APARTMENT', art: 'dorm', cost: 175, perk: {joy: 1, team: 1}, text: 'Three teammates, one bathroom'},
    onebed: {name: 'ONE BEDROOM', art: 'condo', cost: 325, perk: {stress: -2, joy: 1}, text: 'Quiet place to sleep'},
    luxury: {name: 'LUXURY LOFT', art: 'penthouse', cost: 650, perk: {stress: -3, joy: 3, fans: 25}, text: 'Pool, gym and a doorman'}
  };
  // share: cost as part of the home's price. 70% of it is added to the value.
  var UPGRADES = {
    gym: {name: 'HOME GYM', share: .03, min: 9000, perk: {drive: 2}, sp: 1, text: '+1 skill point a week'},
    rehab: {name: 'RECOVERY ROOM', share: .035, min: 12000, perk: {stress: -2}, heal: true, text: 'Injuries heal a week sooner'},
    film: {name: 'FILM ROOM', share: .02, min: 6000, perk: {focus: 2}, text: 'Focus +2 a week'},
    kitchen: {name: 'CHEF KITCHEN', share: .04, min: 14000, perk: {joy: 1, family: 1}, text: 'Family +1, joy +1 a week'},
    pool: {name: 'POOL', share: .045, min: 25000, perk: {joy: 3}, text: 'Joy +3 a week'},
    theater: {name: 'THEATER', share: .03, min: 10000, perk: {joy: 1, team: 2}, text: 'Teammates +2 a week'},
    trophy: {name: 'TROPHY ROOM', share: .025, min: 8000, perk: {belief: 2}, text: 'Confidence +2 a week'},
    solar: {name: 'SOLAR ROOF', share: .03, min: 15000, perk: {}, green: true, text: 'Cuts upkeep by a third'}
  };
  var MARKET = {
    rate: 6.4,           // mortgage rate in percent with good credit
    years: 30,
    upkeep: .022,        // tax, insurance and repairs, share of value a year
    rentYield: .08,      // rent collected, share of value a year
    vacancy: .08,        // chance a rental sits empty in a week
    growth: .0009,       // average change in value a week
    swing: .004,
    sellFee: .06,
    maxDebt: .45,        // housing cost a bank allows, share of weekly income
    minCredit: 600,
    startCredit: 690,
    maxHomes: 6
  };
  // Home prices against the national average, by city.
  var CITY = {'SAN FRANCISCO': 1.75, 'NEW YORK': 1.7, 'LOS ANGELES': 1.6, 'NEW ENGLAND': 1.4, MIAMI: 1.35, SEATTLE: 1.3, WASHINGTON: 1.25, DENVER: 1.1,
    'LAS VEGAS': .95, DALLAS: .95, CHICAGO: .95, PHILADELPHIA: .95, 'TAMPA BAY': .95, TENNESSEE: .95, ARIZONA: .95, ATLANTA: .9, HOUSTON: .85,
    CAROLINA: .85, MINNESOTA: .85, BALTIMORE: .85, JACKSONVILLE: .8, 'NEW ORLEANS': .8, 'KANSAS CITY': .7, INDIANAPOLIS: .7, CINCINNATI: .7,
    PITTSBURGH: .65, DETROIT: .65, CLEVELAND: .62, BUFFALO: .6, 'GREEN BAY': .55};
  var STATE_PRICE = {CA: 1.7, HI: 1.8, MA: 1.5, NY: 1.4, WA: 1.35, NJ: 1.35, CO: 1.3, OR: 1.2, CT: 1.15, MD: 1.15, VA: 1.1, UT: 1.15, FL: 1.1, AZ: 1.05, NV: 1.05,
    TX: .9, NC: .95, GA: .95, TN: .9, SC: .9, IL: .8, PA: .8, MI: .75, WI: .8, MN: .9, OH: .7, IN: .7, MO: .7, KY: .65, AL: .65, LA: .65, OK: .6, KS: .65,
    NE: .7, IA: .65, AR: .6, MS: .55, WV: .5};
  // Pro clubs whose state takes no income tax.
  var NO_TAX = ['MIAMI', 'TAMPA BAY', 'JACKSONVILLE', 'DALLAS', 'HOUSTON', 'TENNESSEE', 'LAS VEGAS', 'SEATTLE'];
  var PAY = {federal: .35, state: .055, agent: .03};

  // Pixel pictures: [x, y, w, h, colour] on a 48 x 30 grid.
  var SKY = '#8ec7f0', GRASS = '#4f9444', DARKG = '#3b7434', WIN = '#cfe9ff', LIT = '#ffe08a';
  function windows(x, y, cols, rows, dx, dy, w, h, c, alt) {
    var out = [];
    for (var j = 0; j < rows; j++) for (var i = 0; i < cols; i++) out.push([x + i * dx, y + j * dy, w, h, alt && (i * 3 + j * 5) % 4 === 0 ? alt : c]);
    return out;
  }
  function gable(x, y, w, c) { var out = []; for (var i = 0; w - i * 2 > 0 && i < 6; i++) out.push([x + i, y - i, w - i * 2, 1, c]); return out; }
  function tree(x, y) { return [[x + 1, y + 5, 1, 3, '#6b4426'], [x, y, 3, 5, DARKG], [x - 1, y + 1, 5, 3, DARKG]]; }
  function palm(x, y) { return [[x + 2, y + 2, 1, 9, '#8a6238'], [x, y + 1, 5, 1, '#3f9a4a'], [x - 1, y + 2, 2, 1, '#3f9a4a'], [x + 4, y + 2, 2, 1, '#3f9a4a'], [x + 1, y, 3, 1, '#3f9a4a']]; }
  var day = [[0, 0, 48, 24, SKY], [36, 3, 5, 5, '#fff1a8'], [6, 4, 8, 2, '#ffffff'], [8, 3, 4, 1, '#ffffff'], [0, 24, 48, 6, GRASS]];
  var ART = {
    dorm: day.concat([[9, 6, 30, 19, '#a4553f'], [9, 5, 30, 1, '#7c3c2b']], windows(12, 8, 6, 4, 4, 4, 2, 2, WIN, LIT), [[22, 21, 4, 4, '#4b2a1e']], tree(3, 17), tree(42, 17)),
    condo: day.concat([[12, 4, 24, 21, '#d6dbe4'], [12, 4, 24, 1, '#8b93a5'], [30, 5, 6, 20, '#9aa6bd']], windows(14, 7, 4, 4, 4, 4, 3, 2, '#6fa8d8', LIT), windows(31, 7, 1, 4, 4, 4, 4, 2, '#6fa8d8'), [[21, 22, 4, 3, '#4f5a70']], tree(5, 17), tree(40, 17)),
    townhouse: day.concat([[7, 11, 11, 14, '#b5533c'], [18, 9, 11, 16, '#d9b27a'], [29, 11, 11, 14, '#7f97b5']], gable(7, 10, 11, '#5a2f24'), gable(18, 8, 11, '#6e4a2c'), gable(29, 10, 11, '#3f4f66'),
      windows(9, 13, 2, 2, 5, 4, 2, 2, WIN), windows(20, 11, 2, 2, 5, 4, 2, 2, WIN), windows(31, 13, 2, 2, 5, 4, 2, 2, WIN), [[11, 21, 3, 4, '#3a1f17'], [22, 20, 3, 5, '#5b3518'], [33, 21, 3, 4, '#26324a']]),
    suburban: day.concat([[8, 14, 20, 11, '#e9e2cf'], [28, 16, 12, 9, '#d8cfb8']], gable(6, 13, 24, '#7a4433'), gable(27, 15, 14, '#7a4433'), windows(10, 16, 2, 1, 12, 4, 4, 3, WIN), [[17, 18, 3, 7, '#8c3b2c'], [30, 18, 8, 7, '#ffffff'], [30, 20, 8, 1, '#c9c9c9'], [30, 22, 8, 1, '#c9c9c9']], tree(2, 17)),
    ranch: day.concat([[0, 20, 48, 4, '#a9b34f'], [6, 17, 34, 8, '#a5713f'], [6, 17, 34, 1, '#7d522b']], [[4, 14, 38, 3, '#5b3a24'], [6, 13, 34, 1, '#5b3a24']], windows(9, 19, 2, 1, 6, 4, 4, 3, WIN), windows(28, 19, 2, 1, 6, 4, 4, 3, WIN), [[21, 19, 4, 6, '#3f2513'], [0, 26, 48, 1, '#e7dfca'], [4, 25, 1, 3, '#e7dfca'], [14, 25, 1, 3, '#e7dfca'], [33, 25, 1, 3, '#e7dfca'], [43, 25, 1, 3, '#e7dfca']]),
    penthouse: [[0, 0, 48, 30, '#1b2147'], [38, 3, 4, 4, '#f4efcf'], [0, 14, 8, 16, '#2c3568'], [9, 10, 7, 20, '#353f78'], [33, 12, 7, 18, '#2c3568'], [41, 8, 7, 22, '#353f78'], [17, 3, 15, 27, '#56639c'], [17, 3, 15, 5, '#c7d2ff'], [18, 4, 13, 3, LIT], [24, 0, 1, 3, '#9aa6d8']].concat(
      windows(19, 10, 4, 6, 3, 3, 2, 2, '#2c3568', LIT), windows(10, 12, 2, 6, 3, 3, 1, 1, LIT, '#2c3568'), windows(42, 10, 2, 7, 3, 3, 1, 1, LIT, '#2c3568'), windows(1, 16, 2, 4, 3, 3, 1, 1, LIT, '#2c3568')),
    mansion: day.concat([[4, 13, 40, 12, '#f3ecdc'], [16, 10, 16, 15, '#fff8ea']], gable(15, 9, 18, '#5c6470'), [[4, 11, 12, 2, '#5c6470'], [32, 11, 12, 2, '#5c6470']], windows(6, 15, 3, 2, 3, 5, 2, 3, WIN), windows(34, 15, 3, 2, 3, 5, 2, 3, WIN), windows(18, 12, 2, 1, 10, 3, 2, 2, WIN),
      [[17, 15, 1, 10, '#cfc6b2'], [21, 15, 1, 10, '#cfc6b2'], [26, 15, 1, 10, '#cfc6b2'], [30, 15, 1, 10, '#cfc6b2'], [22, 17, 4, 8, '#5b3518'], [20, 25, 8, 5, '#d8d2c2']]),
    modern: day.concat([[6, 8, 26, 8, '#fdfdfd'], [14, 16, 28, 9, '#e3e6ea'], [8, 10, 22, 4, '#6fa8d8'], [6, 7, 28, 1, '#5c6470'], [14, 16, 30, 1, '#5c6470'], [24, 18, 14, 5, '#8fc1e8'], [16, 18, 5, 7, '#6b4b35'], [2, 26, 24, 3, '#4fc3e8'], [2, 26, 24, 1, '#a6e6f8']], palm(40, 11), palm(1, 12)),
    lake: [[0, 0, 48, 17, SKY], [0, 9, 14, 8, '#6d8fa8'], [4, 6, 6, 3, '#6d8fa8'], [30, 8, 18, 9, '#6d8fa8'], [36, 5, 7, 3, '#6d8fa8'], [0, 16, 48, 3, DARKG], [0, 19, 48, 11, '#3f7fb5'], [4, 23, 10, 1, '#7fb6dc'], [28, 26, 14, 1, '#7fb6dc'], [15, 11, 18, 9, '#a5713f']].concat(gable(13, 10, 22, '#5b3a24'), windows(18, 13, 2, 1, 8, 4, 4, 3, LIT), [[23, 15, 3, 5, '#3f2513'], [22, 20, 5, 6, '#8a6238']], tree(6, 11), tree(38, 11)),
    chalet: [[0, 0, 48, 30, '#bcdcf2'], [2, 10, 20, 12, '#8aa0b8'], [7, 6, 10, 4, '#8aa0b8'], [9, 4, 6, 3, '#ffffff'], [26, 9, 20, 13, '#8aa0b8'], [32, 5, 8, 4, '#8aa0b8'], [34, 3, 4, 3, '#ffffff'], [0, 22, 48, 8, '#f7fbff'], [13, 14, 22, 10, '#8a5a34']].concat(gable(10, 13, 28, '#ffffff'), [[15, 13, 18, 1, '#5b3a24']], windows(16, 16, 4, 1, 5, 4, 3, 3, LIT), [[22, 20, 4, 4, '#3f2513']], tree(3, 16), tree(42, 16)),
    beach: [[0, 0, 48, 18, '#7fd0f5'], [6, 3, 5, 5, '#fff1a8'], [0, 16, 48, 5, '#2f9fd0'], [0, 17, 48, 1, '#9fe0f2'], [0, 21, 48, 9, '#f0dba4'], [12, 10, 26, 13, '#fff6ea'], [10, 9, 30, 1, '#e08a5c'], [16, 6, 16, 3, '#fff6ea'], [15, 5, 18, 1, '#e08a5c']].concat(windows(14, 12, 5, 1, 5, 4, 3, 3, '#6fc3e8'), windows(18, 7, 3, 1, 5, 4, 3, 1, '#6fc3e8'), [[22, 17, 6, 6, '#8fd6ee'], [16, 25, 16, 3, '#4fc3e8']], palm(3, 12), palm(40, 12))
  };

  // ---- Recruiting ----------------------------------------------------------------------
  // Where top players come from and what they play, as shares of a class.
  var STATES = {FL: .135, TX: .13, GA: .1, CA: .09, AL: .045, LA: .045, OH: .042, NC: .04, VA: .035, TN: .035, PA: .032, MS: .03, MI: .028, SC: .028, MD: .026,
    NJ: .024, IL: .022, AZ: .02, IN: .016, MO: .015, OK: .013, NV: .01, WA: .01, UT: .01, KY: .009, AR: .009, CO: .007, NY: .007, MN: .006, WI: .006, IA: .005, KS: .005,
    MA: .005, CT: .004, OR: .004, NE: .004, DC: .006, HI: .003, DE: .002, NM: .001, WV: .001, ID: .001};
  var POSITIONS = {DL: .17, OL: .16, WR: .16, DB: .13, LB: .11, RB: .085, S: .065, QB: .06, TE: .05, K: .01};
  // Composite rating to national rank, as real services spread them.
  var CURVE = [[.9999, 1], [.9985, 3], [.995, 10], [.9834, 32], [.97, 65], [.95, 125], [.92, 235], [.89, 420], [.87, 750], [.845, 1300], [.82, 2100], [.797, 3000], [.76, 4200], [.7, 6500]];
  // The rating at the bottom of each star, and a perfect one.
  var STARS = [.7, .7, .76, .797, .89, .9834, .9999];
  var FIRST = ('Jalen Tyler Marcus Devin Isaiah Caleb Jordan Malik Xavier Trey Andre Bryce Cam Darius Elijah Grant Hunter Jaylen Kendrick Landon Mason Noah Omar Preston Quincy ' +
    'Ryan Seth Terrance Uriah Victor Wyatt Zion Amari Brock Cole Dante Emeka Finn Gavin Hakeem Ivan Jaden Kobe Levi Micah Nate Owen Parker Rashad Shawn Tate Tavion Trent Zeke Ace Boston ' +
    'Colt Deuce Jax Kade Kyron Luke Maddox Nico Roman Sawyer Titus').split(' ');
  var LAST = ('Adams Banks Barnes Bell Bennett Booker Boyd Brooks Bryant Burke Carter Chandler Coleman Cooper Cross Daniels Davis Dawson Dixon Drake Edwards Ellis Evans Fields Fletcher ' +
    'Foster Franklin Gaines Gibson Graham Grant Greene Griffin Hall Hampton Harris Hayes Henderson Hicks Holmes Hughes Hunter Ingram Jackson James Jefferson Jenkins Johnson Jones Jordan Kelly King Knight ' +
    'Lane Lawson Lewis Logan Love Marshall Mason Matthews McCoy Miller Mitchell Monroe Moore Morgan Nelson Odom Owens Parker Payne Perry Pierce Porter Powell Price Quinn Reed Reese Rhodes Rivers ' +
    'Robinson Ross Rucker Sanders Scott Sharp Simmons Slater Stokes Sutton Taylor Thomas Tucker Turner Vaughn Walker Wallace Ware Washington Watkins Watts Webb West White Wilson Woods Wright Young').split(' ');

  // ---- Injuries -------------------------------------------------------------------------
  // name | weeks low-high | ratings it hurts | how often
  var INJURIES = [
    ['ANKLE SPRAIN', 1, 3, {agility: -7, acceleration: -6, speed: -4}, 20],
    ['HAMSTRING STRAIN', 2, 4, {speed: -9, acceleration: -9}, 16],
    ['BRUISED RIBS', 1, 2, {strength: -5, balance: -6, toughness: -3}, 13],
    ['STINGER', 1, 1, {strength: -6}, 9],
    ['CONCUSSION PROTOCOL', 1, 2, {awareness: -8, composure: -6}, 9],
    ['TURF TOE', 2, 4, {acceleration: -8, agility: -5}, 8],
    ['SHOULDER SPRAIN', 2, 5, {strength: -8, throwPower: -9, deepAccuracy: -6, tackling: -6}, 8],
    ['MCL SPRAIN', 3, 6, {agility: -10, speed: -7, balance: -6}, 7],
    ['BROKEN FINGER', 2, 4, {catching: -8, shortAccuracy: -6, ballSkills: -6, carrying: -5}, 6],
    ['HIGH ANKLE SPRAIN', 4, 7, {speed: -9, agility: -10, acceleration: -9}, 6],
    ['TORN ACL', 12, 16, {speed: -16, agility: -18, acceleration: -16, jumping: -14}, 1.5],
    ['TORN ACHILLES', 13, 17, {acceleration: -19, jumping: -18, speed: -14}, 1]
  ].map(function (r) { return {name: r[0], low: r[1], high: r[2], hurts: r[3], weight: r[4], major: r[1] >= 12}; });
  var INJURY = {chance: .045, position: {QB: .8, RB: 1.35, WR: 1.05, TE: 1.1, OL: 1, DL: 1.05, LB: 1.1, DB: 1, S: 1.05, K: .15}, playThrough: 1.7, reinjure: .16};
  // Age a position starts to slow down.
  var DECLINE = {QB: 36, RB: 28, WR: 31, TE: 32, OL: 33, DL: 32, LB: 31, DB: 31, S: 32, K: 41};

  // ---- Awards -----------------------------------------------------------------------------
  // p: weight. It sets the skill points (x2), badge points (/3) and fame you
  // get, and counts toward the Hall of Fame.
  var AWARDS = {
    // High school
    gatorade: ['GATORADE NATIONAL PLAYER OF THE YEAR', 8], usarmy: ['ALL-AMERICAN BOWL SELECTION', 4], maxpreps: ['MAXPREPS ALL-AMERICAN', 4],
    mrfootball: ['MR. FOOTBALL', 5], gatstate: ['GATORADE STATE PLAYER OF THE YEAR', 4], elite11: ['ELITE 11 FINALIST', 3], allstate: ['ALL-STATE FIRST TEAM', 2], allregion: ['ALL-REGION', 1],
    // College
    heisman: ['HEISMAN TROPHY', 15], maxwell: ['MAXWELL AWARD', 9], camp: ['WALTER CAMP PLAYER OF THE YEAR', 9], appoy: ['AP PLAYER OF THE YEAR', 8],
    obrien: ['DAVEY O\'BRIEN AWARD', 7], unitas: ['JOHNNY UNITAS GOLDEN ARM', 5], doak: ['DOAK WALKER AWARD', 7], biletnikoff: ['BILETNIKOFF AWARD', 7], mackey: ['JOHN MACKEY AWARD', 7],
    outland: ['OUTLAND TROPHY', 7], joemoore: ['RIMINGTON TROPHY', 5], lombardi: ['LOMBARDI AWARD', 6], nagurski: ['BRONKO NAGURSKI TROPHY', 7], bednarik: ['CHUCK BEDNARIK AWARD', 7],
    hendricks: ['TED HENDRICKS AWARD', 6], butkus: ['BUTKUS AWARD', 7], thorpe: ['JIM THORPE AWARD', 7], groza: ['LOU GROZA AWARD', 7], alexander: ['SHAUN ALEXANDER FRESHMAN AWARD', 5],
    aa1: ['AP ALL-AMERICA FIRST TEAM', 6], aa2: ['AP ALL-AMERICA SECOND TEAM', 4], aa3: ['AP ALL-AMERICA THIRD TEAM', 3], conf1: ['ALL-CONFERENCE FIRST TEAM', 3], conf2: ['ALL-CONFERENCE SECOND TEAM', 2],
    natl: ['NATIONAL CHAMPION', 10], confring: ['CONFERENCE CHAMPION', 4],
    payton: ['WALTER PAYTON AWARD (FCS)', 8], buchanan: ['BUCK BUCHANAN AWARD (FCS)', 8], rice: ['JERRY RICE AWARD (FCS)', 5], harlon: ['HARLON HILL TROPHY (D2)', 8], smallaa: ['FCS / D2 ALL-AMERICAN', 4],
    // NFL
    mvp: ['AP NFL MOST VALUABLE PLAYER', 15], opoy: ['OFFENSIVE PLAYER OF THE YEAR', 11], dpoy: ['DEFENSIVE PLAYER OF THE YEAR', 11], oroy: ['OFFENSIVE ROOKIE OF THE YEAR', 8], droy: ['DEFENSIVE ROOKIE OF THE YEAR', 8],
    cpoy: ['COMEBACK PLAYER OF THE YEAR', 6], wpmoy: ['WALTER PAYTON MAN OF THE YEAR', 8], allpro1: ['ALL-PRO FIRST TEAM', 8], allpro2: ['ALL-PRO SECOND TEAM', 5], probowl: ['PRO BOWL', 4],
    superbowl: ['SUPER BOWL CHAMPION', 10], sbmvp: ['SUPER BOWL MVP', 10], passing: ['NFL PASSING LEADER', 5], rushing: ['NFL RUSHING LEADER', 5], receiving: ['NFL RECEIVING LEADER', 5],
    sacks: ['NFL SACK LEADER', 5], picks: ['NFL INTERCEPTIONS LEADER', 5]
  };
  // Cash that comes with a pro award.
  var BONUS = {mvp: 500000, opoy: 250000, dpoy: 250000, oroy: 150000, droy: 150000, allpro1: 125000, allpro2: 75000, probowl: 88000, superbowl: 171000, sbmvp: 100000};
  // First team size by position, college then NFL. A Pro Bowl takes bowl[] from each conference.
  var TEAM = {QB: 1, RB: 2, WR: 3, TE: 1, OL: 5, DL: 4, LB: 3, DB: 2, S: 2, K: 1};
  var BOWL = {QB: 3, RB: 3, WR: 4, TE: 2, OL: 8, DL: 6, LB: 6, DB: 4, S: 3, K: 1};

  var api = {HOMES: HOMES, RENTALS: RENTALS, UPGRADES: UPGRADES, MARKET: MARKET, CITY: CITY, STATE_PRICE: STATE_PRICE, NO_TAX: NO_TAX, PAY: PAY, ART: ART,
    STATES: STATES, POSITIONS: POSITIONS, CURVE: CURVE, STARS: STARS, FIRST: FIRST, LAST: LAST, INJURIES: INJURIES, INJURY: INJURY, DECLINE: DECLINE,
    AWARDS: AWARDS, BONUS: BONUS, TEAM: TEAM, BOWL: BOWL};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.LTBLifeData = api;
})(typeof window !== 'undefined' ? window : null);
