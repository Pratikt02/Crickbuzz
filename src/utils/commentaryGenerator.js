const TEMPLATES = {
  0: [
    'Good length at off stump; defended safely.',
    'Tight outside off; the batter leaves it alone.',
    'Flatter on middle; worked straight to cover.',
  ],
  1: [
    'Tucked off the pads into space for a quick single.',
    'Soft hands into the off side; they hurry through for one.',
    'Punched into the gap and they take the easy run.',
  ],
  2: [
    'Clipped into the mid-wicket gap; good running brings two.',
    'Driven through cover; the fielder keeps it to a couple.',
  ],
  3: [
    'Threaded through the off side; they sprint back for three.',
    'Timed past point; they turn quickly and come back for a third.',
  ],
  4: [
    'Square cut beats point and races to the rope.',
    'Flicked through mid-wicket; the fielder cannot stop the boundary.',
    'Driven firmly through the covers for four.',
  ],
  6: [
    'Launched cleanly over long-on into the stands.',
    'Pulled high over deep square leg for six.',
    'Lofted straight down the ground and clears the rope.',
  ],
  W: [
    'The wicket falls; a timely breakthrough for the fielding side.',
    'The batter is out, and the bowling side has its moment.',
  ],
  wd: [
    'Slides down the leg side; the umpire calls wide.',
    'Sprays it beyond the marker for an extra.',
  ],
  nb: [
    'Oversteps the mark; a no-ball is called.',
    'A front-foot fault gives the batting side an extra.',
  ],
};

export function generateDescriptiveCommentary({
  runs = 0,
  isWicket = false,
  extra = null,
  customNote = '',
}) {
  const manual = String(customNote || '').trim();
  if (manual) return manual;

  const key = isWicket ? 'W' : extra || runs;
  const pool = TEMPLATES[key] || [`${runs} runs added to the total.`];
  return pool[Math.floor(Math.random() * pool.length)];
}
