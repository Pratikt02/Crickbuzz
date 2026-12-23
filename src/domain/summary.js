import { score, TEAMS } from './cricket.js';

/* Every number here is computed from stored balls. */
export function inningsFacts(balls) {
  const card = score(balls);
  const best = (stats, field) => Object.entries(stats).sort((a, b) => b[1][field] - a[1][field])[0];
  const [batter, bat] = best(card.batters, 'runs');
  const [bowler, bowl] = best(card.bowlers, 'wkts');
  return {
    headline: `${TEAMS[balls[0].innings - 1]} made ${card.runs}/${card.wkts} in ${card.overs} overs.`,
    highlights: [
      `${batter} top-scored with ${bat.runs} off ${bat.balls} balls.`,
      `${bowler} took ${bowl.wkts} wicket(s) for ${bowl.runs} runs.`,
      `${balls.filter((b) => !b.extra && b.runs >= 4).length} boundaries were hit.`,
    ],
  };
}

/* Reject model text that contains a number the facts do not. */
export function onlyKnownNumbers(text, facts) {
  const known = new Set(JSON.stringify(facts).match(/\d+/g));
  return (text.match(/\d+/g) || []).every((n) => known.has(n));
}
