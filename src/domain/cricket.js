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

export function winningProbabilities(balls, innings = balls[0]?.innings || 1, target = null) {
  if (!balls.length) return { india: 50, australia: 50 };

  const current = score(balls, innings);
  const logistic = (value) => 1 / (1 + Math.exp(-value));
  const percent = (value) => Math.max(1, Math.min(99, Math.round(logistic(value) * 100)));
  let battingChance;

  if (innings === 2 && target) {
    const runsNeeded = Math.max(0, target - current.runs);
    const ballsLeft = Math.max(0, 120 - current.legal);
    const wicketsLeft = Math.max(0, 10 - current.wkts);

    if (runsNeeded === 0) {
      battingChance = 100;
    } else if (ballsLeft === 0 || wicketsLeft === 0) {
      battingChance = 0;
    } else {
      const baseRate = 8;
      const observedWeight = Math.min(0.72, current.legal / 72);
      const observedRate = current.legal ? current.rr : baseRate;
      const expectedRate = baseRate + (observedRate - baseRate) * observedWeight;
      const wicketFactor = 0.78 + wicketsLeft * 0.022;
      const expectedRunsLeft = ballsLeft / 6 * expectedRate * wicketFactor;
      const uncertainty = 18 + ballsLeft * 0.08;
      battingChance = percent((expectedRunsLeft - runsNeeded) / uncertainty);
    }
  } else {
    const ballsLeft = Math.max(0, 120 - current.legal);
    const baseRate = 8.2;
    const observedWeight = Math.min(0.82, current.legal / 80);
    const observedRate = current.legal ? current.rr : baseRate;
    const expectedRate = baseRate + (observedRate - baseRate) * observedWeight;
    const wicketFactor = Math.max(0.72, 1 - current.wkts * 0.028);
    const lateOversLift = current.legal >= 90 ? 1.2 : current.legal >= 60 ? 0.45 : 0;
    const projectedTotal = current.runs
      + ballsLeft / 6 * (expectedRate * wicketFactor + lateOversLift);
    battingChance = percent((projectedTotal - 164) / 22);
  }

  const india = innings === 2 ? 100 - battingChance : battingChance;
  return { india, australia: 100 - india };
}
