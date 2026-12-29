/* LTB Retro Bowl Mod: real records and Super Bowls, for the League pages.
 *
 * Records are regular season NFL marks, and official NCAA FBS marks (bowl
 * games count from 2002 on). [value, holder, year(s)]; + means shared.
 * Read December 2026 from Wikipedia's NFL individual records, FBS passing,
 * rushing, receiving and NCAA records lists, and ESPN for Ferguson's sacks.
 * College tackles are left out: they were not official before 2000.
 * Real college champions come with the game (RBC27RealHistoryData). */
(function (root) {
  'use strict';
  var Records = {
    n: {
      game: {pyd: [554, 'Van Brocklin', '1951'], ptd: [7, 'P. Manning +', '2013'], ryd: [296, 'A. Peterson', '2007'], rtd: [6, 'A. Kamara +', '2020'], rec: [21, 'B. Marshall', '2009'], cyd: [336, 'F. Anderson', '1989'], ctd: [5, 'J. Rice +', '1990'],
        sck: [7, 'D. Thomas', '1990'], int: [4, 'D. Hall +', '2010'], tkl: [24, 'L. Kuechly +', '2013'], fgm: [8, 'R. Bironas', '2007']},
      season: {pyd: [5477, 'P. Manning', '2013'], ptd: [55, 'P. Manning', '2013'], ryd: [2105, 'E. Dickerson', '1984'], rtd: [28, 'L. Tomlinson', '2006'], rec: [149, 'M. Thomas', '2019'], cyd: [1964, 'C. Johnson', '2012'], ctd: [23, 'R. Moss', '2007'],
        sck: [23, 'M. Garrett', '2025'], int: [14, 'N. Lane', '1952'], tkl: [214, 'H. Nickerson', '1993'], fgm: [44, 'D. Akers +', '2011']},
      career: {pyd: [89214, 'T. Brady', '2000-22'], ptd: [649, 'T. Brady', '2000-22'], ryd: [18355, 'E. Smith', '1990-04'], rtd: [164, 'E. Smith', '1990-04'], rec: [1549, 'J. Rice', '1985-04'], cyd: [22895, 'J. Rice', '1985-04'], ctd: [197, 'J. Rice', '1985-04'],
        sck: [200, 'B. Smith', '1985-03'], int: [81, 'P. Krause', '1964-79'], tkl: [2059, 'R. Lewis', '1996-12'], fgm: [599, 'A. Vinatieri', '1996-19']}
    },
    c: {
      game: {pyd: [734, 'P. Mahomes +', '2016'], ptd: [11, 'D. Klingler', '1990'], ryd: [427, 'S. Perine', '2014'], rtd: [8, 'Patterson +', '2020'], rec: [23, 'T. Jones +', '2008'], cyd: [405, 'T. Edwards', '1998'], ctd: [7, 'R. Woods', '2003'],
        sck: [6, 'E. Dumervil +', '2005'], int: [5, 'L. Cook +', '1942'], fgm: [7, 'D. Klein +', '1985']},
      season: {pyd: [5967, 'B. Zappe', '2021'], ptd: [62, 'B. Zappe', '2021'], ryd: [2628, 'B. Sanders', '1988'], rtd: [37, 'B. Sanders', '1988'], rec: [158, 'Z. Jones', '2016'], cyd: [2060, 'T. Insley', '1999'], ctd: [27, 'T. Edwards', '1998'],
        sck: [24, 'T. Suggs', '2002'], int: [14, 'G. Holliman +', '2014'], fgm: [31, 'B. Bennett', '2003']},
      career: {pyd: [19217, 'C. Keenum', '2007-11'], ptd: [155, 'C. Keenum +', '2007-11'], ryd: [6405, 'D. Pumphrey', '2013-16'], rtd: [88, 'K. Reynolds', '2012-15'], rec: [399, 'Z. Jones', '2013-16'], cyd: [5278, 'C. Davis', '2013-16'], ctd: [60, 'J. Dillard', '2005-08'],
        sck: [45, 'J. Ferguson', '2015-18'], int: [29, 'A. Brosky', '1950-52'], fgm: [97, 'C. Dunn', '2018-22']}
    },
    // [season, winner, points, loser, points], by the club each franchise is today.
    bowls: [[2025, 23, 29, 2, 13], [2024, 18, 40, 5, 22], [2023, 5, 25, 22, 22], [2022, 5, 38, 18, 35], [2021, 21, 23, 9, 20], [2020, 31, 31, 5, 9], [2019, 5, 31, 22, 20], [2018, 2, 13, 21, 3], [2017, 18, 41, 2, 33], [2016, 2, 34, 28, 28],
      [2015, 4, 24, 29, 10], [2014, 2, 28, 23, 24], [2013, 23, 43, 4, 8], [2012, 8, 34, 22, 31], [2011, 17, 21, 2, 17], [2010, 26, 31, 11, 25], [2009, 30, 31, 13, 17], [2008, 11, 27, 20, 23], [2007, 17, 17, 2, 14], [2006, 13, 29, 24, 17],
      [2005, 11, 21, 23, 10], [2004, 2, 24, 18, 21], [2003, 2, 32, 29, 29], [2002, 31, 48, 7, 21], [2001, 2, 20, 21, 17], [2000, 8, 34, 17, 7], [1999, 21, 23, 15, 16], [1998, 4, 34, 28, 19], [1997, 4, 31, 26, 24], [1996, 26, 35, 2, 21],
      [1995, 16, 27, 11, 17], [1994, 22, 49, 6, 26], [1993, 16, 30, 0, 13], [1992, 16, 52, 0, 17], [1991, 19, 37, 0, 24], [1990, 17, 20, 0, 19], [1989, 22, 55, 4, 10], [1988, 22, 20, 9, 16], [1987, 19, 42, 4, 10], [1986, 17, 39, 4, 20],
      [1985, 24, 46, 2, 10], [1984, 22, 38, 1, 16], [1983, 7, 38, 19, 9], [1982, 19, 27, 1, 17], [1981, 22, 26, 9, 21], [1980, 7, 27, 18, 10], [1979, 11, 31, 21, 19], [1978, 11, 35, 16, 31], [1977, 16, 27, 4, 10], [1976, 7, 32, 27, 14],
      [1975, 11, 21, 16, 17], [1974, 11, 16, 27, 6], [1973, 1, 24, 27, 7], [1972, 1, 14, 19, 7], [1971, 16, 24, 1, 3], [1970, 13, 16, 16, 13], [1969, 5, 23, 27, 7], [1968, 3, 16, 13, 7], [1967, 26, 33, 7, 14], [1966, 26, 35, 5, 10]]
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Records;
  else root.LTBRecords = Records;
})(typeof window !== 'undefined' ? window : globalThis);
