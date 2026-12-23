export const BAT = [
  'Rohit',
  'Gill',
  'Kohli',
  'Iyer',
  'Rahul',
  'Pandya',
  'Jadeja',
  'Axar',
  'Kuldeep',
  'Bumrah',
  'Siraj',
];

const AUSTRALIA = [
  'Head',
  'Warner',
  'Marsh',
  'Maxwell',
  'Green',
  'David',
  'Wade',
  'Cummins',
  'Starc',
  'Zampa',
  'Hazlewood',
];

export const TEAMS = ['India', 'Australia'];

export const BOWLERS = [
  ['Starc', 'Hazlewood', 'Cummins', 'Zampa', 'Stoinis'],
  ['Bumrah', 'Siraj', 'Kuldeep', 'Axar', 'Pandya'],
];

const PREDICTION_BUCKETS = ['0-5', '6-10', '11+'];

export function bucketOf(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function points(pick, real) {
  const distance = Math.abs(
    PREDICTION_BUCKETS.indexOf(pick) - PREDICTION_BUCKETS.indexOf(real),
  );

  return [10, 3, 0][distance];
}

export function score(balls, innings = balls[0]?.innings || 1) {
  const playingEleven = innings === 2 ? AUSTRALIA : BAT;
  const scorecard = {
    runs: 0,
    wkts: 0,
    legal: 0,
    batters: {},
    bowlers: {},
    striker: playingEleven[0],
    other: playingEleven[1],
  };

  for (const ball of balls) {
    scorecard.runs += ball.runs;
    if (ball.legal) scorecard.legal++;

    const batter = scorecard.batters[ball.batter] ??= {
      runs: 0,
      balls: 0,
      out: false,
    };
    const bowler = scorecard.bowlers[ball.bowler] ??= {
      runs: 0,
      wkts: 0,
      balls: 0,
    };

    batter.runs += ball.runs - (ball.extra ? 1 : 0);
    if (ball.extra !== 'wd') batter.balls++;

    bowler.runs += ball.runs;
    if (ball.legal) bowler.balls++;

    let [striker, other] = [scorecard.striker, scorecard.other];
    if ((ball.runs - (ball.extra ? 1 : 0)) % 2) {
      [striker, other] = [other, striker];
    }

    if (ball.wicket) {
      scorecard.wkts++;
      bowler.wkts++;
      batter.out = true;

      if (scorecard.wkts < 10) {
        const nextBatter = playingEleven[scorecard.wkts + 1];
        if (striker === ball.batter) {
          striker = nextBatter;
        } else {
          other = nextBatter;
        }
      }
    }

    if (ball.legal && scorecard.legal % 6 === 0) {
      [striker, other] = [other, striker];
    }

    scorecard.striker = striker;
    scorecard.other = other;
  }

  scorecard.overs = `${Math.floor(scorecard.legal / 6)}.${scorecard.legal % 6}`;
  scorecard.rr = scorecard.legal
    ? +(scorecard.runs * 6 / scorecard.legal).toFixed(2)
    : 0;

  return scorecard;
}

export function inningsOver(scorecard, target) {
  return (
    scorecard.wkts >= 10
    || scorecard.legal >= 120
    || (!!target && scorecard.runs >= target)
  );
}
