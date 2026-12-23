import { useState } from 'react';

import { api, call, useMatch } from './useMatch.js';
import { Summary, VoiceAsk, WicketAlerts } from './Extras.jsx';
import AuthPage from './Auth.jsx';
import { score, TEAMS } from '../../src/domain/cricket.js';

function getBallMark(ball) {
  if (ball.wicket) return 'W';
  if (ball.extra) return ball.extra;
  return ball.runs;
}

function getBallTone(ball) {
  if (ball.wicket) return 'out';
  if (ball.runs >= 4 && !ball.extra) return 'four';
  return '';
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

export default function App() {
  const { balls, chat, ranks, open, status } = useMatch();
  const [token, setToken] = useState(() =>
    localStorage.getItem('t'),
  );
  const [name, setName] = useState(() => localStorage.getItem('n'));
  const [showAuth, setShowAuth] = useState(false);
  const [chatNote, setChatNote] = useState('');
  const [sending, setSending] = useState(false);
  const [mainTab, setMainTab] = useState('Commentary');
  const [sideTab, setSideTab] = useState('Chat');
  const [notice, setNotice] = useState('');
  const [answer, setAnswer] = useState('');
  const [picked, setPicked] = useState({});

  const latestBall = balls.at(-1);
  const scorecard = score(balls);
  const battingTeam =
    TEAMS[(latestBall?.innings || 1) - 1];
  const currentOver = latestBall
    ? balls.filter((ball) => ball.over === latestBall.over)
    : [];
  const openKey =
    open && `${open.game}-${open.innings}-${open.over}`;
  const runsNeeded =
    latestBall?.board.target
      ? Math.max(0, latestBall.board.target - scorecard.runs)
      : null;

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
    if (!token) {
      setShowAuth(true);
      return;
    }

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
      setPicked({ [openKey]: bucket });
      setNotice(`Locked in: ${bucket} runs in over ${open.over}.`);
    } catch (error) {
      setNotice(explain(error));
    }
  };

  const askQuestion = async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setAnswer('Checking the scorebook…');
    try {
      setAnswer((await call(`${api}ask`, data, token)).answer);
    } catch (error) {
      setAnswer(explain(error));
    }
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    setSending(true);
    setChatNote('');
    try {
      await call(`${api}chat`, Object.fromEntries(new FormData(form)), token);
      form.reset();
    } catch (error) {
      setChatNote(explain(error));
    }
    setSending(false);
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
        <strong><span className="brand-mark">K</span> krikbuzz<span className="brand-live">LIVE</span></strong>
        <span className="nav-caption">THE GAME, AS IT HAPPENS</span>
        <span
          role="status"
          className={status === 'Live' ? 'live' : ''}
        >
          {status}
        </span>
        {token && <em className="who">{name}</em>}
        <button
          type="button"
          onClick={token ? logout : () => setShowAuth(true)}
        >
          {token ? 'Log out' : 'Log in'}
        </button>
      </nav>

      <header>
        <div className="wrap">
          <div className="match-kicker"><span className="live-dot"/> T20 INTERNATIONAL <span>·</span> AHMEDABAD</div>
          <div className="match-meta"><span>🇮🇳 INDIA</span><span className="versus">V</span><span>AUSTRALIA 🇦🇺</span><span className="innings-tag">{latestBall ? `INNINGS ${latestBall.innings}` : 'MATCH CENTRE'}</span></div>
          <div className="score" aria-live="polite">
            <h1>{battingTeam}</h1>
            <span className="runs">
              {latestBall
                ? `${scorecard.runs}/${scorecard.wkts}`
                : '–'}
            </span>
            <span>{scorecard.overs} overs</span>
          </div>

          <p className="score-context">
            <span>RUN RATE <b>{scorecard.rr}</b></span>
            {runsNeeded !== null &&
              <span className="chase">NEED <b>{runsNeeded}</b> FROM <b>{120 - scorecard.legal}</b> BALLS</span>}
          </p>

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
                className={getBallTone(ball)}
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
        </div>
      </header>

      <main className="wrap">
        <div className="section-heading"><div><span className="eyebrow">THE ACTION</span><h2>Match centre</h2></div><span className="ball-count">BALL {latestBall?.seq || '—'} <i className="live-dot"/></span></div>
        <div className="extras">
          <Summary inningsKey={latestBall && `${latestBall.game}-${latestBall.innings}`} />
          {token && <><VoiceAsk token={token} /><WicketAlerts token={token} /></>}
        </div>
        <div>
            <div className="panel-heading"><div><span className="eyebrow">LIVE FROM THE MIDDLE</span><h2>Ball by ball</h2></div><Tabs
            items={['Commentary', 'Scorecard']}
            value={mainTab}
            onChange={setMainTab}
          /></div>

          {!latestBall ? (
            <p className="blank">
              Waiting for the first ball of the innings.
            </p>
          ) : mainTab === 'Commentary' ? (
            <ul className="feed" aria-live="polite">
              {[...balls].reverse().map((ball) => (
                <li key={ball.seq}>
                  <time>{ball.over - 1}.{ball.ball}</time>
                  <i className={getBallTone(ball)}>
                    {getBallMark(ball)}
                  </i>
                  <p>
                    {ball.commentary ||
                      `${ball.bowler} to ${ball.batter}`}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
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
            </>
          )}
        </div>

        <aside>
          <section>
            <span className="eyebrow">YOUR CALL</span>
            <h2>{open ? `Runs in over ${open.over}?` : 'Predictions'}</h2>
            <p className="hint">
              10 points if you’re right, 3 if you’re one range out.
            </p>
            <div className="picks">
              {['0-5', '6-10', '11+'].map((bucket) => (
                <button
                  key={bucket}
                  type="button"
                  disabled={!open}
                  aria-pressed={picked[openKey] === bucket}
                  onClick={() => predict(bucket)}
                >
                  {bucket}
                </button>
              ))}
            </div>
            <p role="alert">{notice}</p>
          </section>

          <section>
            <span className="eyebrow">THE STANDS</span>
            <Tabs
              items={['Chat', 'Leaderboard']}
              value={sideTab}
              onChange={setSideTab}
            />

            {sideTab === 'Chat' ? (
              <>
                <ul className="chat" aria-live="polite">
                  {!chat.length && (
                    <li>Quiet in the stands. Start the chat.</li>
                  )}
                  {[...chat].reverse().map((message, index) => (
                    <li
                      key={message.at + message.name + index}
                    >
                      <b>{message.name}</b> {message.text}
                    </li>
                  ))}
                </ul>
                {token ? (
                  <form onSubmit={sendMessage}>
                    <input
                      name="text"
                      aria-label="Message"
                      placeholder="Say something"
                      maxLength="280"
                      required
                    />
                    <button type="submit" className="primary" disabled={sending}>
                      {sending ? 'Sending…' : 'Send'}
                    </button>
                  </form>
                ) : loginGate}
                <p role="alert">{chatNote}</p>
              </>
            ) : (
              <ol className="ranks">
                {!ranks.length && <li>No points yet.</li>}
                {ranks.map((rank, index) => (
                  <li key={index}>
                    <span>{rank.name}</span>
                    <b>{rank.points}</b>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section>
            <span className="eyebrow">ON THE SCORECARD</span>
            <h2>Ask the match</h2>
            {token ? (
              <form onSubmit={askQuestion}>
                <input
                  name="question"
                  aria-label="Question"
                  placeholder="Who is the top scorer?"
                  required
                />
                <button type="submit" className="primary">
                  Ask
                </button>
              </form>
            ) : loginGate}
            <p aria-live="polite">{answer}</p>
          </section>
        </aside>
      </main>

    </>
  );
}
