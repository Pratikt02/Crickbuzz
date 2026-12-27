import { inningsOver, score, TEAMS } from './cricket.js';

const TEAM_MILESTONES = [50, 100, 150, 200];
const BATTER_MILESTONES = [50, 100];

export function buildMatchTimeline(balls) {
  const events = [];
  let activeInnings = '';
  let inningsBalls = [];
  let batterTotals = new Map();
  let teamMilestones = new Set();
  let inningsEnded = false;

  for (const ball of balls) {
    const inningsKey = `${ball.game}-${ball.innings}`;
    if (inningsKey !== activeInnings) {
      activeInnings = inningsKey;
      inningsBalls = [];
      batterTotals = new Map();
      teamMilestones = new Set();
      inningsEnded = false;
    }
    inningsBalls.push(ball);

    const scorecard = score(inningsBalls, ball.innings);
    const scoreText = `${scorecard.runs}/${scorecard.wkts}`;
    const delivery = `${ball.over - 1}.${ball.ball}`;

    if (ball.wicket) {
      events.push({
        seq: ball.seq,
        innings: ball.innings,
        delivery,
        type: 'wicket',
        title: 'Wicket',
        detail: `${ball.batter} out; ${ball.bowler} gets the breakthrough. ${scoreText}.`,
      });
    }

    if (ball.review) {
      events.push({
        seq: ball.seq,
        innings: ball.innings,
        delivery,
        type: 'review',
        title: 'Review',
        detail: ball.review,
      });
    }

    const batter = batterTotals.get(ball.batter) || { runs: 0, balls: 0 };
    const before = batter.runs;
    batter.runs += Math.max(0, ball.runs - (ball.extra ? 1 : 0));
    if (ball.extra !== 'wd') batter.balls++;
    batterTotals.set(ball.batter, batter);

    for (const milestone of BATTER_MILESTONES) {
      if (before < milestone && batter.runs >= milestone) {
        events.push({
          seq: ball.seq,
          innings: ball.innings,
          delivery,
          type: 'milestone',
          title: `${ball.batter} reaches ${milestone}`,
          detail: `${ball.batter} gets to ${milestone} from ${batter.balls} balls.`,
        });
      }
    }

    for (const milestone of TEAM_MILESTONES) {
      if (scorecard.runs >= milestone && !teamMilestones.has(milestone)) {
        teamMilestones.add(milestone);
        events.push({
          seq: ball.seq,
          innings: ball.innings,
          delivery,
          type: 'milestone',
          title: `${TEAMS[ball.innings - 1]} reach ${milestone}`,
          detail: `${scoreText} at ${delivery} overs.`,
        });
      }
    }

    if (!inningsEnded && inningsOver(scorecard, ball.board?.target || 0)) {
      inningsEnded = true;
      events.push({
        seq: ball.seq,
        innings: ball.innings,
        delivery,
        type: ball.innings === 1 ? 'innings-break' : 'match-finished',
        title: ball.innings === 1 ? 'Innings break' : 'Match complete',
        detail: `${TEAMS[ball.innings - 1]} finish on ${scoreText}.`,
      });
    }
  }

  return events.slice(-60);
}

const QUIZZES = [
  {
    question: 'How many legal balls are in a full 20-over innings?',
    choices: ['60', '90', '100', '120'],
    answer: '120',
  },
  {
    question: 'How many legal balls make one over?',
    choices: ['4', '5', '6', '8'],
    answer: '6',
  },
  {
    question: 'How many wickets can fall before a side is all out?',
    choices: ['8', '9', '10', '11'],
    answer: '10',
  },
  {
    question: 'How many runs does a six count when the ball clears the rope?',
    choices: ['4', '5', '6', '8'],
    answer: '6',
  },
  {
    question: 'What is the minimum number of runs for a boundary after the ball bounces?',
    choices: ['2', '3', '4', '6'],
    answer: '4',
  },
  {
    question: 'Which player stands behind the stumps to take the ball?',
    choices: ['Wicketkeeper', 'Cover fielder', 'Bowler', 'Umpire'],
    answer: 'Wicketkeeper',
  },
  {
    question: 'What does LBW stand for?',
    choices: ['Leg before wicket', 'Line beyond wicket', 'Long boundary wide', 'Leg by wicket'],
    answer: 'Leg before wicket',
  },
  {
    question: 'How many players from one side are on the field?',
    choices: ['9', '10', '11', '12'],
    answer: '11',
  },
  {
    question: 'What is a duck in cricket?',
    choices: ['A batter out for 0', 'A dropped catch', 'A wide ball', 'A no-ball'],
    answer: 'A batter out for 0',
  },
  {
    question: 'What does DRS stand for?',
    choices: ['Decision Review System', 'Delivery Run Signal', 'Direct Replay Score', 'Dismissal Review Signal'],
    answer: 'Decision Review System',
  },
  {
    question: 'What is a maiden over?',
    choices: ['No runs charged to the bowler', 'Six wickets in an over', 'A new batter’s first over', 'An over with six dots only'],
    answer: 'No runs charged to the bowler',
  },
  {
    question: 'What is a hat-trick by a bowler?',
    choices: ['Three wickets in successive deliveries', 'Three fours in an over', 'Three maidens in a row', 'Three catches by one fielder'],
    answer: 'Three wickets in successive deliveries',
  },
  {
    question: 'What does a run rate describe?',
    choices: ['Runs scored per over', 'Wickets per innings', 'Runs per batter', 'Overs left in a match'],
    answer: 'Runs scored per over',
  },
  {
    question: 'What is a yorker?',
    choices: ['A full ball near the batter’s feet', 'A short ball above the head', 'A slow ball outside the pitch', 'A throw from the boundary'],
    answer: 'A full ball near the batter’s feet',
  },
  {
    question: 'What is a bouncer?',
    choices: ['A short ball that rises toward the batter', 'A full toss below the waist', 'A ball that pitches twice', 'A delivery down leg side'],
    answer: 'A short ball that rises toward the batter',
  },
  {
    question: 'How many runs are scored if a batter hits a six?',
    choices: ['4', '5', '6', '7'],
    answer: '6',
  },
  {
    question: 'What happens at the toss before a match?',
    choices: ['The winner chooses to bat or bowl', 'The winner gets six runs', 'The captains pick the umpires', 'The winner starts with a wicket'],
    answer: 'The winner chooses to bat or bowl',
  },
  {
    question: 'Which official signals a wide delivery?',
    choices: ['The umpire', 'The wicketkeeper', 'The captain', 'The scorer'],
    answer: 'The umpire',
  },
  {
    question: 'What is the usual result when a batter hits the ball over the rope without it bouncing?',
    choices: ['Four runs', 'Five runs', 'Six runs', 'No runs'],
    answer: 'Six runs',
  },
  {
    question: 'What is a no-ball?',
    choices: ['An illegal delivery', 'A ball not faced by a batter', 'A ball caught by the keeper', 'A dot ball'],
    answer: 'An illegal delivery',
  },
];

function quizIndex(game, innings, over) {
  const deliveryWindow = game * 40 + (innings - 1) * 20 + over - 1;
  return ((deliveryWindow % QUIZZES.length) + QUIZZES.length) % QUIZZES.length;
}

export function quizForOver(game, innings, over) {
  const index = quizIndex(game, innings, over);
  const { answer, ...quiz } = QUIZZES[index];
  return { game, innings, over, question: quiz.question, choices: quiz.choices };
}

export function isQuizAnswerCorrect(game, innings, over, choice) {
  const index = quizIndex(game, innings, over);
  return QUIZZES[index].answer === choice;
}
