import { useEffect, useRef, useState } from 'react';

import { api, call, useMatch } from './useMatch.js';
import { ChitBurst } from './ChitBurst.jsx';
import { FanPollQuiz, Summary, VoiceAsk, WicketAlerts } from './Extras.jsx';
import AuthPage from './Auth.jsx';
import { Brand } from './Brand.jsx';
import { score, TEAMS, winningProbabilities } from '../../src/domain/cricket.js';

function getBallMark(ball) {
  if (ball.wicket) return 'W';
  if (ball.extra) return ball.extra;
  return ball.runs;
}

function getBallTone(ball) {
  if (ball.wicket) return 'out';
  if (ball.runs === 6 && !ball.extra) return 'six';
  if (ball.runs >= 4 && !ball.extra) return 'four';
  return '';
}

function getCommentaryOutcome(ball) {
  if (ball.wicket) return { label: 'WICKET!', tone: 'is-wicket' };
  if (ball.extra === 'wd') return { label: 'WIDE!', tone: 'is-extra' };
  if (ball.extra === 'nb') return { label: 'NO-BALL!', tone: 'is-extra' };
  if (ball.runs === 4) return { label: 'FOUR!', tone: 'is-four' };
  if (ball.runs === 6) return { label: 'SIX!', tone: 'is-six' };
  if (ball.runs === 0) return { label: 'no run.', tone: 'is-normal' };
  return {
    label: `${ball.runs} ${ball.runs === 1 ? 'run.' : 'runs.'}`,
    tone: 'is-normal',
  };
}

function CommentaryLine({ ball }) {
  const outcome = getCommentaryOutcome(ball);
  const text = ball.commentary || 'The score moves on.';
  return <>
    <strong className="commentary-heading">
      {ball.bowler} to {ball.batter},{' '}
      <span className={`commentary-outcome ${outcome.tone}`}>{outcome.label}</span>
    </strong>
    <span className="commentary-description">{text}</span>
  </>;
}

function Tabs({ items, value, onChange }) {
  return (
    <div className="tabs">
      {items.map((item) => (
        <button
          key={item}
          type="button"
          aria-pressed={value === item}
          onClick={() => onChange(item)}
        >
          {item}
        </button>
      ))}
    </div>
  );
}

function Table({ head, rows }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {head.map((heading) => (
              <th key={heading}>{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, index) => (
                <td key={index}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FieldMaps({ balls }) {
  const shots = balls.filter((ball) => ball.shot).slice(-60);
  const deliveries = balls.filter((ball) => ball.pitch).slice(-60);
  const wheelColor = (ball) => ball.shot.runs >= 6
    ? '#d7a632'
    : ball.shot.runs >= 4
      ? '#10a878'
      : '#719180';

  return (
    <div className="field-maps">
      <section className="insight-card">
        <div className="insight-heading"><div><span className="eyebrow">SHOT PLACEMENT · DEMO DATA</span><h3>Wagon wheel</h3></div><span>{shots.length} shots</span></div>
        {shots.length ? <svg className="wagon-wheel" viewBox="0 0 200 180" role="img" aria-label={`Wagon wheel showing ${shots.length} recent shot directions`}>
          <ellipse cx="100" cy="90" rx="86" ry="72" />
          <ellipse cx="100" cy="90" rx="58" ry="48" />
          <path d="M76 81h48v18H76z" className="wagon-pitch" />
          <line x1="100" y1="90" x2="100" y2="18" className="wagon-axis" />
          <line x1="100" y1="90" x2="186" y2="90" className="wagon-axis" />
          <line x1="100" y1="90" x2="100" y2="162" className="wagon-axis" />
          <line x1="100" y1="90" x2="14" y2="90" className="wagon-axis" />
          {shots.map((ball) => {
            const radians = ball.shot.angle * Math.PI / 180;
            const radius = ball.shot.distance * 0.78;
            const x = 100 + Math.cos(radians) * radius;
            const y = 90 + Math.sin(radians) * radius * 0.72;
            return <g key={ball.seq}>
              <line x1="100" y1="90" x2={x} y2={y} stroke={wheelColor(ball)} />
              <circle cx={x} cy={y} r={ball.shot.runs >= 4 ? 2.6 : 1.7} fill={wheelColor(ball)}>
                <title>{`${ball.over - 1}.${ball.ball}: ${ball.shot.zone}, ${ball.shot.runs} off the bat`}</title>
              </circle>
            </g>;
          })}
          <circle cx="100" cy="90" r="3" className="wagon-center" />
        </svg> : <p className="blank">Shot locations will appear as new balls are recorded.</p>}
        <div className="map-legend"><span><i className="legend-single"/> 1–3</span><span><i className="legend-four"/> FOUR</span><span><i className="legend-six"/> SIX</span></div>
      </section>

      <section className="insight-card">
        <div className="insight-heading"><div><span className="eyebrow">LINE & LENGTH · DEMO DATA</span><h3>Pitch map</h3></div><span>{deliveries.length} balls</span></div>
        {deliveries.length ? <svg className="pitch-map" viewBox="0 0 140 190" role="img" aria-label={`Pitch map showing ${deliveries.length} recent delivery line and length locations`}>
          <text x="70" y="12" textAnchor="middle">BOWLER</text>
          <rect x="26" y="20" width="88" height="150" rx="4" className="pitch-surface" />
          <line x1="70" y1="20" x2="70" y2="170" className="pitch-center-line" />
          <line x1="22" y1="33" x2="118" y2="33" className="pitch-crease" />
          <line x1="22" y1="157" x2="118" y2="157" className="pitch-crease" />
          {deliveries.map((ball) => {
            const x = 26 + ball.pitch.x * 0.88;
            const y = 20 + ball.pitch.y * 1.5;
            const boundary = ball.shot ? ball.shot.runs >= 4 : ball.runs >= 4 && !ball.extra;
            const fill = ball.wicket ? '#dc4d46' : boundary ? '#d7a632' : '#238b61';
            return <circle key={ball.seq} cx={x} cy={y} r="3" fill={fill}>
              <title>{`${ball.over - 1}.${ball.ball}: ${ball.pitch.length}, ${ball.pitch.line}`}</title>
            </circle>;
          })}
          <text x="70" y="185" textAnchor="middle">BATTER</text>
        </svg> : <p className="blank">Delivery locations will appear as new balls are recorded.</p>}
        <div className="map-legend"><span><i className="legend-single"/> Normal</span><span><i className="legend-six"/> Boundary</span><span><i className="legend-wicket"/> Wicket</span></div>
      </section>
    </div>
  );
}

function BowlingAnalysis({ balls, scorecard }) {
  const spells = Object.entries(scorecard.bowlers).map(([name, figures]) => {
    const deliveries = balls.filter((ball) => ball.bowler === name);
    const legal = deliveries.filter((ball) => ball.legal).length;
    const dots = deliveries.filter((ball) => ball.legal && ball.runs === 0).length;
    const fours = deliveries.filter((ball) => ball.shot
      ? ball.shot.runs === 4
      : !ball.extra && ball.runs === 4).length;
    const sixes = deliveries.filter((ball) => ball.shot
      ? ball.shot.runs === 6
      : !ball.extra && ball.runs === 6).length;
    return {
      name,
      overs: `${Math.floor(legal / 6)}.${legal % 6}`,
      runs: figures.runs,
      wickets: figures.wkts,
      economy: legal ? (figures.runs * 6 / legal).toFixed(2) : '—',
      dotRate: legal ? `${Math.round(dots / legal * 100)}%` : '—',
      boundaries: `${fours}×4 · ${sixes}×6`,
    };
  });

  return <section className="insight-card bowling-analysis">
    <div className="insight-heading"><div><span className="eyebrow">BOWLING FIGURES</span><h3>Spell analysis</h3></div><span>THIS INNINGS</span></div>
    {spells.length ? <div className="spell-list">{spells.map((spell) => <article className="spell-row" key={spell.name}>
      <b>{spell.name}</b>
      <div><span>O</span><strong>{spell.overs}</strong></div>
      <div><span>R</span><strong>{spell.runs}</strong></div>
      <div><span>W</span><strong>{spell.wickets}</strong></div>
      <div><span>ECON</span><strong>{spell.economy}</strong></div>
      <div><span>DOT</span><strong>{spell.dotRate}</strong></div>
      <small>{spell.boundaries}</small>
    </article>)}</div> : <p className="blank">Bowling figures will appear after the first delivery.</p>}
  </section>;
}

function MatchTimeline({ events }) {
  return <section className="insight-card match-timeline-card">
    <div className="insight-heading"><div><span className="eyebrow">KEY MOMENTS</span><h3>Match timeline</h3></div><span>RECENT EVENTS</span></div>
    {events.length ? <ol className="match-timeline">{events.slice().reverse().slice(0, 12).map((event) => <li className={`timeline-${event.type}`} key={`${event.seq}-${event.type}-${event.title}`}>
      <span className="timeline-icon" aria-hidden="true">{event.type === 'wicket' ? 'W' : event.type === 'review' ? 'DRS' : event.type === 'innings-break' ? 'II' : event.type === 'match-finished' ? '✓' : '★'}</span>
      <div><div className="timeline-meta"><b>{event.title}</b><span>INN {event.innings} · {event.delivery}</span></div><p>{event.detail}</p></div>
    </li>)}</ol> : <p className="blank">Wickets and milestones will show up here as the innings unfolds.</p>}
  </section>;
}

export default function App() {
  const { balls, chat, ranks, open, status, predictionUpdate, fanPollUpdate } = useMatch();
  const [token, setToken] = useState(() =>
    localStorage.getItem('t'),
  );
  const [name, setName] = useState(() => localStorage.getItem('n'));
  const [showAuth, setShowAuth] = useState(false);
  const [chatNote, setChatNote] = useState('');
  const [sending, setSending] = useState(false);
  const [mainTab, setMainTab] = useState('Commentary');
  const [notice, setNotice] = useState('');
  const [askDraft, setAskDraft] = useState('');
  const [askHistory, setAskHistory] = useState([]);
  const [asking, setAsking] = useState(false);
  const [picked, setPicked] = useState({});
  const [predictionHistory, setPredictionHistory] = useState([]);
  const [predictionCelebration, setPredictionCelebration] = useState(null);
  const predictionResultsRef = useRef({ token: null, scores: new Map() });
  const [feedFilter, setFeedFilter] = useState('innings');
  const [showEarlierBalls, setShowEarlierBalls] = useState(false);
  const [followed, setFollowed] = useState(() => localStorage.getItem('follow-demo') === 'yes');
  const [shareNote, setShareNote] = useState('');
  const [chatDraft, setChatDraft] = useState('');
  const chatListRef = useRef(null);
  const previousBallSeq = useRef(0);
  const momentTimer = useRef(null);
  const [moment, setMoment] = useState(null);
  const [wicketToast, setWicketToast] = useState(null);
  const [voteCounts, setVoteCounts] = useState({ '0-5': 0, '6-10': 0, '11+': 0 });
  const [timeline, setTimeline] = useState([]);

  const latestBall = balls.at(-1);
  const scorecard = score(balls);
  const winChances = latestBall
    ? winningProbabilities(balls, latestBall.innings, latestBall.board?.target)
    : null;
  const battingTeam =
    TEAMS[(latestBall?.innings || 1) - 1];
  const currentOver = latestBall
    ? balls.filter((ball) => ball.over === latestBall.over)
    : [];
  const overStats = Object.values(balls.reduce((totals, ball) => {
    const row = totals[ball.over] ||= { over: ball.over, runs: 0, wickets: 0 };
    row.runs += ball.runs;
    row.wickets += Number(ball.wicket);
    return totals;
  }, {})).slice(-8);
  const recentStand = balls.slice().reverse().slice(0, (() => {
    const wicket = balls.slice().reverse().findIndex((ball) => ball.wicket);
    return wicket < 0 ? balls.length : wicket;
  })());
  const standRuns = recentStand.reduce((total, ball) => total + ball.runs, 0);
  const standBalls = recentStand.filter((ball) => ball.legal).length;
  const boundaryCount = balls.filter((ball) => !ball.extra && (ball.runs === 4 || ball.runs === 6)).length;
  const dotCount = balls.filter((ball) => ball.legal && ball.runs === 0 && !ball.wicket).length;
  const extrasCount = balls.reduce((total, ball) => total + (ball.extra === 'wd' ? ball.runs : ball.extra ? 1 : 0), 0);
  const openKey =
    open && `${open.game}-${open.innings}-${open.over}`;
  const runsNeeded =
    latestBall?.board.target
      ? Math.max(0, latestBall.board.target - scorecard.runs)
      : null;
  const scoreLine = `${battingTeam} ${scorecard.runs}/${scorecard.wkts} (${scorecard.overs} ov) · ${latestBall?.innings === 2 && latestBall.board.target ? `Need ${runsNeeded} from ${120 - scorecard.legal} balls` : `RR ${scorecard.rr}`} · Krikbuzz LIVE`;
  const visibleFeed = (feedFilter === 'over' ? currentOver : balls).slice().reverse();
  const displayedFeed = feedFilter === 'innings' && !showEarlierBalls
    ? visibleFeed.slice(0, 15)
    : visibleFeed;
  const earlierBallCount = Math.max(0, visibleFeed.length - 15);

  useEffect(() => {
    if (chatListRef.current) chatListRef.current.scrollTop = chatListRef.current.scrollHeight;
  }, [chat]);

  useEffect(() => {
    if (!latestBall) return;
    if (status !== 'Live') {
      previousBallSeq.current = latestBall.seq;
      return;
    }
    const previous = previousBallSeq.current;
    previousBallSeq.current = latestBall.seq;
    clearTimeout(momentTimer.current);
    setMoment(null);
    if (!previous || latestBall.seq !== previous + 1) return;
    const type = latestBall.wicket ? 'wicket' : latestBall.runs === 6 && !latestBall.extra ? 'six' : latestBall.runs === 4 && !latestBall.extra ? 'four' : null;
    if (!type) return;
    setMoment({ type, seq: latestBall.seq });
    if (type === 'wicket') {
      setWicketToast({
        seq: latestBall.seq,
        batter: latestBall.batter,
        bowler: latestBall.bowler,
        runs: latestBall.board?.runs,
        wkts: latestBall.board?.wkts,
      });
    }
    momentTimer.current = setTimeout(() => setMoment(null), type === 'wicket' ? 2500 : 1900);
    return () => clearTimeout(momentTimer.current);
  }, [latestBall?.seq, status]);

  useEffect(() => {
    if (!wicketToast) return undefined;
    const timer = setTimeout(() => setWicketToast(null), 6000);
    return () => clearTimeout(timer);
  }, [wicketToast?.seq]);

  useEffect(() => {
    if (!predictionCelebration) return undefined;
    const timer = setTimeout(() => setPredictionCelebration(null), 6500);
    return () => clearTimeout(timer);
  }, [predictionCelebration?.key]);

  useEffect(() => {
    if (!token || !openKey) return;
    let active = true;
    call(`${api}predictions/current`, undefined, token)
      .then(({ prediction, history = [] }) => {
        if (!active) return;
        setPredictionHistory(history);
        if (prediction) setPicked((current) => ({ ...current, [openKey]: prediction.bucket }));

        const tracker = predictionResultsRef.current;
        if (tracker.token !== token) {
          const scores = new Map();
          for (const item of history) {
            scores.set(`${item.game}-${item.innings}-${item.over}`, item.pts ?? null);
          }
          predictionResultsRef.current = { token, scores };
          return;
        }

        const newlyScored = [];
        for (const item of history) {
          const key = `${item.game}-${item.innings}-${item.over}`;
          const previousScore = tracker.scores.get(key);
          if (item.pts != null && previousScore == null && item.pts > 0) {
            newlyScored.push({ ...item, key });
          }
          if (item.pts != null || !tracker.scores.has(key)) {
            tracker.scores.set(key, item.pts ?? null);
          }
        }
        if (newlyScored.length) {
          const latestAward = newlyScored[0];
          setPredictionCelebration({
            ...latestAward,
          });
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [token, openKey, status, ranks]);

  useEffect(() => {
    if (!openKey || status !== 'Live') return;
    let active = true;
    setVoteCounts({ '0-5': 0, '6-10': 0, '11+': 0 });
    call(`${api}predictions/poll`)
      .then((result) => {
        if (
          active
          && `${result.game}-${result.innings}-${result.over}` === openKey
        ) {
          setVoteCounts(result.voteCounts);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [openKey, status]);

  useEffect(() => {
    if (!latestBall) {
      setTimeline([]);
      return undefined;
    }
    let active = true;
    call(`${api}timeline`)
      .then(({ events }) => { if (active) setTimeline(events || []); })
      .catch(() => { if (active) setTimeline([]); });
    return () => { active = false; };
  }, [latestBall?.seq]);

  useEffect(() => {
    setNotice('');
  }, [openKey]);

  useEffect(() => {
    if (
      predictionUpdate
      && predictionUpdate.game === open?.game
      && predictionUpdate.innings === open?.innings
      && predictionUpdate.over === open?.over
    ) {
      setVoteCounts(predictionUpdate.voteCounts);
    }
  }, [predictionUpdate, open?.game, open?.innings, open?.over]);

  const signedIn = (result) => {
    localStorage.setItem('t', result.token);
    localStorage.setItem('n', result.user.name);
    setToken(result.token);
    setName(result.user.name);
    setShowAuth(false);
    setNotice('');
  };

  const logout = () => {
    localStorage.removeItem('t');
    localStorage.removeItem('n');
    setToken(null);
  };

  /* An expired session sends the fan back to the login page. */
  const explain = (error) => {
    if (error.status === 401) {
      logout();
      setShowAuth(true);
    }
    return error.message;
  };

  const predict = async (bucket) => {
    if (!open || !openKey) return;
    if (!token) {
      setShowAuth(true);
      return;
    }

    const requestedKey = openKey;
    try {
      await call(
        `${api}predictions`,
        {
          innings: open.innings,
          over: open.over,
          bucket,
        },
        token,
      );
      setPicked((current) => ({ ...current, [requestedKey]: bucket }));
      const result = await call(`${api}predictions/current`, undefined, token);
      setPredictionHistory(result.history || []);
      setNotice('');
    } catch (error) {
      setNotice(explain(error));
    }
  };

  const askQuestion = async (event) => {
    event.preventDefault();
    const question = askDraft.trim();
    if (!question || asking) return;
    setAsking(true);
    setAskDraft('');
    try {
      const result = await call(`${api}ask`, { question }, token);
      setAskHistory((current) => [...current, { question, answer: result.answer, at: Date.now() }].slice(-6));
    } catch (error) {
      setAskHistory((current) => [...current, { question, answer: explain(error), at: Date.now(), error: true }].slice(-6));
    } finally {
      setAsking(false);
    }
  };

  const addAskAnswer = (question, answer) => setAskHistory((current) => [...current, { question, answer, at: Date.now() }].slice(-6));

  const sendMessage = async (event) => {
    event.preventDefault();
    const text = chatDraft.trim();
    if (!text || sending) return;
    setSending(true);
    setChatNote('');
    try {
      await call(`${api}chat`, { text }, token);
      setChatDraft('');
    } catch (error) {
      setChatNote(explain(error));
    }
    setSending(false);
  };

  const addChatPrompt = (text) => setChatDraft((current) => `${current}${current ? ' ' : ''}${text}`.slice(0, 280));

  const toggleFollow = () => {
    const next = !followed;
    setFollowed(next);
    localStorage.setItem('follow-demo', next ? 'yes' : 'no');
  };

  const shareScore = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'Krikbuzz LIVE', text: scoreLine });
      else {
        await navigator.clipboard.writeText(scoreLine);
        setShareNote('Score copied');
        window.setTimeout(() => setShareNote(''), 2200);
      }
    } catch (error) {
      if (error.name !== 'AbortError') setShareNote('Could not share right now');
    }
  };

  const goTo = (section, tab) => {
    if (tab) setMainTab(tab);
    document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (showAuth) return <AuthPage onDone={signedIn} onClose={() => setShowAuth(false)} />;

  const loginGate = (
    <button
      type="button"
      className="primary wide"
      onClick={() => setShowAuth(true)}
    >
      Log in to join
    </button>
  );

  return (
    <>
      <nav>
        <strong><Brand live /></strong>
        <span className="nav-caption">THE GAME, AS IT HAPPENS</span>
        <span
          role="status"
          className={`connection-status ${status === 'Live' ? 'live' : 'offline'}`}
        >
          <i aria-hidden="true" />{status === 'Live' ? 'LIVE NOW' : status}
        </span>
        {token && <em className="who">{name}</em>}
        <button
          type="button"
          onClick={token ? logout : () => setShowAuth(true)}
        >
          {token ? 'Log out' : 'Log in'}
        </button>
      </nav>

      <div className="site-nav-wrap"><div className="site-nav" aria-label="Match navigation"><button type="button" className="selected" onClick={() => goTo('live-score')}>Live scores</button><button type="button" onClick={() => goTo('match-center', 'Commentary')}>Commentary</button><button type="button" onClick={() => goTo('match-center', 'Scorecard')}>Scorecard</button><button type="button" onClick={() => goTo('match-center', 'Stats')}>Match stats</button><button type="button" onClick={() => goTo('fan-zone')}>Fan zone</button></div></div>

      <div className="live-match-rail"><span className="rail-heading"><i/> LIVE MATCH</span><button type="button" onClick={() => goTo('live-score')}><b>IND</b><span>{latestBall?.innings === 1 ? `${scorecard.runs}/${scorecard.wkts}` : 'T20'}</span><em>v</em><b>AUS</b><span>{latestBall?.innings === 2 ? `${scorecard.runs}/${scorecard.wkts}` : 'T20'}</span><small>DEMO</small></button><span className="rail-caption">Follow the ball, join the stands</span></div>
      {wicketToast && <div className="wicket-live-toast" role="status" aria-live="assertive"><span className="wicket-toast-mark" aria-hidden="true">W</span><span><b>WICKET ALERT</b><strong>{wicketToast.batter} is out</strong><small>{wicketToast.bowler} · {wicketToast.runs}/{wicketToast.wkts}</small></span><button type="button" onClick={() => setWicketToast(null)} aria-label="Dismiss wicket alert">×</button></div>}
      {predictionCelebration && <div className="prediction-win-toast" role="status" aria-live="polite"><span className="prediction-win-icon" aria-hidden="true">{predictionCelebration.pts === 10 ? '🏆' : '👏'}</span><span><b>{predictionCelebration.pts === 10 ? 'PERFECT CALL' : 'NICE PICK'}</b><strong>{predictionCelebration.pts === 10 ? '🎉 Congratulations! You earned 10 points! 🎯' : '👏 Congratulations! You earned 3 points! 🎉'}</strong><small>Over {predictionCelebration.over} · points added to your leaderboard total</small></span><button type="button" onClick={() => setPredictionCelebration(null)} aria-label="Dismiss prediction result">×</button></div>}

      <header id="live-score">
        <div className="wrap">
          {moment && latestBall?.seq === moment.seq && ['four', 'six'].includes(moment.type) && <ChitBurst type={moment.type === 'six' ? 6 : 4} triggerKey={moment.seq} />}
          {moment && latestBall?.seq === moment.seq && <div className={`moment-fx moment-${moment.type}`} key={moment.seq + moment.type} role="status" aria-live="polite"><span className="moment-glow" aria-hidden="true"/><span className="moment-word">{moment.type === 'six' ? 'SIX!' : moment.type === 'four' ? 'FOUR!' : 'WICKET'}</span><span className="moment-caption">{moment.type === 'wicket' ? 'A big moment for the fielding side' : moment.type === 'six' ? 'That one is out of here' : 'Raced away to the rope'}</span>{moment.type === 'wicket' ? <svg className="falling-stumps" viewBox="0 0 76 52" aria-hidden="true"><path className="stump-stay" d="M20 17v29m36-29v29"/><path className="stump-fly stump-mid" d="M29 17v29"/><path className="stump-fly stump-off" d="M47 17v29"/><path className="bail-fly bail-one" d="M19 15h14"/><path className="bail-fly bail-two" d="M42 15h15"/><path className="stump-ground" d="M14 47h48"/></svg> : moment.type === 'six' ? <><svg className="six-arc" viewBox="0 0 180 90" aria-hidden="true"><path d="M5 82 Q78 -18 166 28"/><circle cx="166" cy="28" r="3"/></svg><span className="confetti" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--i': i }}/>)}</span></> : <span className="four-streak" aria-hidden="true"/>}</div>}
          {!moment && latestBall && <div className="hero-mini-card"><span className="mini-kicker">INNINGS WATCH</span><div><small>Current stand</small><b>{standRuns} <i>({standBalls})</i></b></div><span className="mini-divider"/><div><small>Projected at current rate</small><b>{Math.round(scorecard.rr * 20)}</b></div></div>}
          <div className="match-topline"><div className="match-kicker"><span className="live-dot"/> T20 INTERNATIONAL <span>·</span> AHMEDABAD</div><div className="match-actions"><button type="button" className={followed ? 'follow-button following' : 'follow-button'} aria-pressed={followed} onClick={toggleFollow}>{followed ? '✓ Following' : '+ Follow match'}</button><button type="button" className="share-button" onClick={shareScore}>↗ Share score</button>{shareNote && <span className="share-note" role="status">{shareNote}</span>}</div></div>
          <div className="match-meta"><span>🇮🇳 INDIA</span><span className="versus">V</span><span>AUSTRALIA 🇦🇺</span><span className="innings-tag">{latestBall ? `INNINGS ${latestBall.innings}` : 'MATCH CENTRE'}</span></div>
          <div className={`score ${moment && moment.seq === latestBall?.seq ? `score-${moment.type}` : ''}`} aria-live="polite" key={latestBall?.seq || 'empty'}>
            <h1>{battingTeam}</h1>
            <span className="runs">
              {latestBall ? <><span className="run-total">{scorecard.runs}</span><span className="score-divider">/</span><span className="wicket-count" key={`wickets-${scorecard.wkts}`}>{scorecard.wkts}</span></> : '–'}
            </span>
            <span>{scorecard.overs} overs</span>
          </div>

          <p className="score-context">
            <span>RUN RATE <b>{scorecard.rr}</b></span>
            {runsNeeded !== null &&
              <span className="chase">NEED <b>{runsNeeded}</b> FROM <b>{120 - scorecard.legal}</b> BALLS</span>}
          </p>

          {winChances && <div className="win-probability" role="img" title="Estimated from the current score, wickets, overs and target" aria-label={`Estimated win chance: India ${winChances.india} percent, Australia ${winChances.australia} percent`}>
            <div className="win-probability-heading"><span>WIN CHANCE</span><small>LIVE ESTIMATE</small></div>
            <div className="win-probability-row">
              <span className="win-probability-team"><b>IND</b><strong>{winChances.india}%</strong></span>
              <div className="win-probability-track" aria-hidden="true">
                <i className="win-probability-india" style={{ width: `${winChances.india}%` }}/>
                <i className="win-probability-australia" style={{ width: `${winChances.australia}%` }}/>
              </div>
              <span className="win-probability-team australia"><strong>{winChances.australia}%</strong><b>AUS</b></span>
            </div>
          </div>}

          {latestBall && (
            <p className="crease">
              {[scorecard.striker, scorecard.other].map(
                (name, index) => (
                  <span key={name}>
                    <b>{name}{index === 0 && ' *'}</b>{' '}
                    {scorecard.batters[name]?.runs || 0}
                    {' '}({scorecard.batters[name]?.balls || 0})
                  </span>
                ),
              )}
              <span>Bowling: {latestBall.bowler}</span>
            </p>
          )}

          <ol aria-label="This over">
            {currentOver.map((ball) => (
              <li
                key={ball.seq}
                className={`${getBallTone(ball)} runs-${ball.runs} ${ball.seq === latestBall?.seq ? 'latest-ball-mark' : ''}`}
              >
                {getBallMark(ball)}
              </li>
            ))}
            {Array.from(
              {
                length: Math.max(
                  0,
                  6 - currentOver.filter((ball) => ball.legal).length,
                ),
              },
              (_, index) => (
                <li
                  key={`empty-${index}`}
                  className="empty"
                  aria-hidden="true"
                />
              ),
            )}
          </ol>
          {latestBall && <div className={`last-delivery ${latestBall.wicket ? 'delivery-wicket' : latestBall.runs >= 4 && !latestBall.extra ? 'delivery-boundary' : ''}`} key={`delivery-${latestBall.seq}`}><span className="delivery-label">JUST BOWLED</span><b>{latestBall.wicket ? 'WICKET' : latestBall.extra ? latestBall.extra.toUpperCase() : `${latestBall.runs} RUN${latestBall.runs === 1 ? '' : 'S'}`}</b><span>{latestBall.bowler} to {latestBall.batter}</span></div>}
        </div>
      </header>

      <main className="wrap">
        <div className="section-heading"><div><span className="eyebrow">THE ACTION</span><h2>Match centre</h2></div><span className="ball-count">BALL {latestBall?.seq || '—'} <i className="live-dot"/></span></div>
        <div className="match-center-left">
        <div className="match-feed-panel" id="match-center">
            <div className="panel-heading"><div><span className="eyebrow">LIVE FROM THE MIDDLE</span><h2>{mainTab === 'Commentary' ? 'Ball by ball' : mainTab === 'Scorecard' ? 'Full scorecard' : 'Match stats'}</h2></div><Tabs
            items={['Commentary', 'Scorecard', 'Stats']}
            value={mainTab}
            onChange={setMainTab}
          /></div>

          {!latestBall ? (
            <p className="blank">
              Waiting for the first ball of the innings.
            </p>
          ) : mainTab === 'Commentary' ? (
            <>
            <div className="feed-tools"><span className="feed-label">{feedFilter === 'over' ? `OVER ${latestBall?.over || 1}` : 'INNINGS FEED'}</span><div className="feed-switch"><button type="button" aria-pressed={feedFilter === 'over'} onClick={() => { setFeedFilter('over'); setShowEarlierBalls(false); }}>This over</button><button type="button" aria-pressed={feedFilter === 'innings'} onClick={() => { setFeedFilter('innings'); setShowEarlierBalls(false); }}>All balls</button></div></div>
            <ul id="ball-feed" className="feed" aria-live="polite">
              {displayedFeed.map((ball) => (
                <li key={ball.seq} className={ball.wicket ? 'commentary-wicket' : ball.runs === 6 && !ball.extra ? 'commentary-six' : ball.runs === 4 && !ball.extra ? 'commentary-four' : ''}>
                  <time>{ball.over - 1}.{ball.ball}{ball.extra ? ` ${ball.extra}` : ''}</time>
                  <i className={getBallTone(ball)}>
                    {getBallMark(ball)}
                  </i>
                  <p><CommentaryLine ball={ball}/></p>
                </li>
              ))}
            </ul>
            {feedFilter === 'innings' && earlierBallCount > 0 && (
              <button
                className="show-earlier-balls"
                type="button"
                aria-controls="ball-feed"
                aria-expanded={showEarlierBalls}
                onClick={() => setShowEarlierBalls((current) => !current)}
              >
                {showEarlierBalls ? 'Show latest 15 balls' : `Show earlier balls (${earlierBallCount})`}
              </button>
            )}
            </>
          ) : mainTab === 'Scorecard' ? (
            <>
              <Table
                head={['Batter', 'R', 'B', 'SR']}
                rows={Object.entries(scorecard.batters).map(
                  ([name, batter]) => [
                    name + (batter.out ? '' : ' *'),
                    batter.runs,
                    batter.balls,
                    batter.balls
                      ? (batter.runs * 100 / batter.balls).toFixed(1)
                      : '–',
                  ],
                )}
              />
              <Table
                head={['Bowler', 'O', 'R', 'W']}
                rows={Object.entries(scorecard.bowlers).map(
                  ([name, bowler]) => [
                    name,
                    `${Math.floor(bowler.balls / 6)}.${bowler.balls % 6}`,
                    bowler.runs,
                    bowler.wkts,
                  ],
                )}
              />
              <div className="innings-summary"><span>INNINGS TOTAL</span><b>{scorecard.runs}/{scorecard.wkts}</b><span>{scorecard.overs} overs · RR {scorecard.rr}</span></div>
            </>
          ) : (
            <div className="stats-view">
              <div className="stat-grid">
                <article><span>PARTNERSHIP</span><b>{standRuns}</b><small>{standBalls} balls</small></article>
                <article><span>BOUNDARIES</span><b>{boundaryCount}</b><small>fours + sixes</small></article>
                <article><span>DOT BALLS</span><b>{dotCount}</b><small>legal deliveries</small></article>
                <article><span>EXTRAS</span><b>{extrasCount}</b><small>wide + no-ball</small></article>
              </div>
              <div className="momentum-card"><div className="momentum-title"><div><span className="eyebrow">SCORING RHYTHM</span><h3>Runs by over</h3></div><span>LAST {overStats.length} OVERS</span></div>
                {overStats.length ? <div className="over-chart" aria-label="Runs scored in the last eight overs">{overStats.map((item) => <div className="over-column" key={item.over}><span className="over-value">{item.runs}</span><div className="over-track"><div className={`over-bar ${item.wickets ? 'has-wicket' : ''}`} style={{ height: `${Math.max(8, Math.min(100, item.runs / Math.max(12, ...overStats.map((entry) => entry.runs)) * 100))}%` }}/></div><small>{item.over}</small></div>)}</div> : <p className="blank">Over stats will appear after the first delivery.</p>}
              </div>
              <div className="recent-card"><span className="eyebrow">AT THE CREASE</span><h3>Current partnership</h3><div className="partnership-pair"><b>{scorecard.striker || '—'} <i>*</i></b><span>+</span><b>{scorecard.other || '—'}</b></div><p>{standRuns} runs from {standBalls} legal balls since the last wicket.</p></div>
              <FieldMaps balls={balls}/>
              <BowlingAnalysis balls={balls} scorecard={scorecard}/>
              <MatchTimeline events={timeline}/>
            </div>
          )}
        </div>
        <section className="match-ask-panel" aria-labelledby="ask-match-title">
          <span className="eyebrow">ON THE SCORECARD</span>
          <div className="ask-heading">
            <div><h2 id="ask-match-title">Ask the match</h2><p>Answers grounded in the live scorebook.</p></div>
            <span className="ask-spark" aria-hidden="true">✳</span>
          </div>
          {token ? (
            <>
              {askHistory.length > 0 ? (
                <div className="ask-thread" aria-live="polite">
                  {askHistory.map((item) => (
                    <article className={`qa-item ${item.error ? 'qa-error' : ''}`} key={item.at}>
                      <p className="qa-question"><span>YOU ASKED</span>{item.question}</p>
                      <div className="qa-answer"><span className="scorebook-icon">K</span><p>{item.answer}</p></div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="ask-welcome"><span className="scorebook-icon">K</span><p>Curious about the game? Ask for a score, player stats or what just happened.</p></div>
              )}
              <div className="ask-suggestions" aria-label="Suggested questions">
                {['Who is the top scorer?', 'How many runs this over?', 'What happened last ball?'].map((suggestion) => (
                  <button type="button" key={suggestion} onClick={() => setAskDraft(suggestion)}>{suggestion}<span>↗</span></button>
                ))}
              </div>
              <details className="ask-more">
                <summary>More things to ask <span>＋</span></summary>
                <div className="ask-suggestions" aria-label="More suggested questions">
                  {['Who is on strike?', 'What is the run rate?', 'How many fours and sixes?', 'How many wickets have fallen?', 'Who has the most wickets?', 'What is the target?', 'How many runs are needed?', 'How is the current partnership?', 'How many extras so far?'].map((suggestion) => (
                    <button type="button" key={suggestion} onClick={() => setAskDraft(suggestion)}>{suggestion}<span>↗</span></button>
                  ))}
                </div>
              </details>
              <form className="ask-compose" onSubmit={askQuestion}>
                <input
                  value={askDraft}
                  onChange={(event) => setAskDraft(event.target.value.slice(0, 200))}
                  aria-label="Question"
                  placeholder="Ask anything about this innings…"
                  maxLength="200"
                  required
                />
                <button type="submit" className="ask-send" disabled={asking || !askDraft.trim()} aria-label="Ask the match">
                  {asking ? <span className="ask-loader"/> : '↗'}
                </button>
              </form>
              <div className="ask-footer"><span>Scorebook grounded · No made-up stats</span><VoiceAsk token={token} onAnswer={addAskAnswer}/></div>
            </>
          ) : <>{loginGate}<p className="ask-guest-note">Sign in to ask about the live score and player stats.</p></>}
        </section>
        </div>

        <aside>
          <div className="match-side-tools"><Summary inningsKey={latestBall && `${latestBall.game}-${latestBall.innings}`} />{token && <WicketAlerts token={token} />}</div>
          <section id="predictions">
            <span className="eyebrow">YOUR CALL</span>
            <h2>{open ? `Runs in over ${open.over}?` : 'Predictions'}</h2>
            <p className="hint">{picked[openKey] ? `Your pick is locked: ${picked[openKey]} runs for this over.` : '10 points if you’re right, 3 if you’re one range out.'}</p>
            <div className="picks">
              {['0-5', '6-10', '11+'].map((bucket) => (
                <button
                  key={bucket}
                  type="button"
                  disabled={!open || Boolean(picked[openKey])}
                  aria-pressed={picked[openKey] === bucket}
                  onClick={() => predict(bucket)}
                >
                  {bucket}
                </button>
              ))}
            </div>
            {open && (() => { const total = Object.values(voteCounts).reduce((sum, value) => sum + value, 0); return total > 0 && <div className="prediction-poll" aria-label="Fan prediction split">{['0-5', '6-10', '11+'].map((bucket) => { const percent = Math.round(voteCounts[bucket] / total * 100); return <div className={picked[openKey] === bucket ? 'poll-row picked-poll' : 'poll-row'} key={bucket}><span>{bucket}</span><div><i style={{ width: `${percent}%` }}/></div><b>{percent}%</b></div>; })}<small>{total} fan pick{total === 1 ? '' : 's'}</small></div>; })()}
            <p role="alert">{notice}</p>
            {token && predictionHistory.length > 0 && <details className="prediction-history"><summary>My recent picks <span>{predictionHistory.reduce((sum, item) => sum + (item.pts || 0), 0)} pts</span></summary><ol>{predictionHistory.map((item) => <li key={`${item.game}-${item.innings}-${item.over}`}><span><b>Over {item.over}</b><small>Inn. {item.innings} · {item.bucket} runs</small></span><strong className={item.pts === null ? 'pending-points' : ''}>{item.pts === null ? 'Pending' : `+${item.pts} pts`}</strong></li>)}</ol></details>}
            <div className="your-call-leaderboard">
              <div className="your-call-leaderboard-heading"><h3>Leaderboard</h3><span>PICKS ONLY</span></div>
              <ol className="ranks">
                {!ranks.length && <li>No points yet.</li>}
                {ranks.slice(0, 5).map((rank, index) => (
                  <li key={`${rank.name}-${index}`}>
                    <span><em className="rank-place">{index + 1}</em>{rank.name}</span>
                    <b>{rank.points}<small> pts</small></b>
                  </li>
                ))}
              </ol>
              <p className="leaderboard-note">Only Your Call prediction points count toward these standings.</p>
            </div>
          </section>

          <FanPollQuiz
            token={token}
            game={open?.game || latestBall?.game || 1}
            innings={open?.innings || latestBall?.innings || 1}
            over={open?.over || 1}
            pollUpdate={fanPollUpdate}
            onLogin={() => setShowAuth(true)}
          />

          <section id="fan-zone">
            <span className="eyebrow">THE STANDS</span>
            <div className="stands-heading"><div><h2>Fan chat</h2><p>Match day is better together.</p></div><span className={`chat-live ${status === 'Live' ? 'connected' : ''}`}><i/>{status === 'Live' ? 'LIVE' : 'CONNECTING'}</span></div>
            <ul className="chat" aria-label="Fan messages" aria-live="polite" ref={chatListRef}>
              {!chat.length && (
                <li className="chat-empty"><span className="empty-ball">✦</span><b>First one in the stands?</b><span>Drop a quick take. The fans are listening.</span></li>
              )}
              {chat.map((message, index) => (
                <li
                  key={message.at + message.name + index}
                  className={message.name === name ? 'chat-message mine' : 'chat-message'}
                >
                  <span className="chat-avatar" aria-hidden="true">{message.name?.trim().charAt(0).toUpperCase() || 'F'}</span>
                  <div className="chat-bubble-wrap"><div className="chat-meta"><b>{message.name}{message.role === 'admin' && <em className="admin-tag">ADMIN</em>}{message.name === name && <em>YOU</em>}</b><time>{new Date(message.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time></div><p className="chat-bubble">{message.text}</p></div>
                </li>
              ))}
            </ul>
            {token ? (
              <>
                <div className="chat-prompts" aria-label="Quick message starters"><button type="button" onClick={() => addChatPrompt('What a shot! 🔥')}>🔥 What a shot</button><button type="button" onClick={() => addChatPrompt('Come on India! 🇮🇳')}>🇮🇳 Come on India</button><button type="button" onClick={() => addChatPrompt('Big over incoming ⚡')}>⚡ Big over</button></div>
                <form className="chat-compose" onSubmit={sendMessage}><label className="sr-only" htmlFor="fan-message">Write a message</label><input id="fan-message" value={chatDraft} onChange={(event) => setChatDraft(event.target.value.slice(0, 280))} placeholder="Add to the conversation…" maxLength="280" autoComplete="off"/><span className="chat-count" aria-live="off">{chatDraft.length}/280</span><button type="submit" className="send-chat" aria-label="Send message" disabled={sending || !chatDraft.trim()}>{sending ? '…' : '↑'}</button></form>
                <p className="chat-guideline">Keep it kind · 5 messages per 10 seconds</p>
              </>
            ) : loginGate}
            <p role="alert">{chatNote}</p>
          </section>

        </aside>
      </main>

    </>
  );
}
