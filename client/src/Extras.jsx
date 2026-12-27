import { useEffect, useRef, useState } from 'react';
import { api, call } from './useMatch.js';

const PUSH_HEARTBEAT_MS = 20_000;

function newPushSessionId() {
  return window.crypto?.randomUUID?.()
    || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

function stopPushSession(endpoint, sessionId, token) {
  if (!endpoint || !sessionId || !token) return;
  fetch('/api/push/session', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ endpoint, sessionId, active: false }),
    keepalive: true,
  }).catch(() => {});
}

function decodeVapidKey(key) {
  return Uint8Array.from(
    atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - key.length % 4) % 4)),
    (character) => character.charCodeAt(0),
  );
}

function subscriptionUsesKey(subscription, keyBytes) {
  const applicationServerKey = subscription?.options?.applicationServerKey;
  if (!applicationServerKey) return false;
  const existingBytes = new Uint8Array(applicationServerKey);
  return existingBytes.length === keyBytes.length
    && existingBytes.every((byte, index) => byte === keyBytes[index]);
}

export function Summary({ inningsKey }) {
  const [summary, setSummary] = useState(null);
  useEffect(() => {
    const load = () => call(`${api}summary`).then((d) => setSummary(d.summary)).catch(() => {});
    load();
    const timer = setTimeout(load, 8000);
    return () => clearTimeout(timer);
  }, [inningsKey]);
  if (!summary) return null;
  return (
    <details className="summary-card">
      <summary><span className="summary-icon" aria-hidden="true">◷</span><span className="summary-title"><b>Last innings</b><small>Summary & key moments</small></span><span className="summary-toggle" aria-hidden="true">⌄</span></summary>
      <div className="summary-content"><p>{summary.text}</p>
      <ul>{summary.highlights.map((h, index) => <li key={h}><span>{String(index + 1).padStart(2, '0')}</span>{h}</li>)}</ul></div>
    </details>
  );
}

export function VoiceAsk({ token, onAnswer }) {
  const [text, setText] = useState('');
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return null;
  function listen() {
    const recognition = new Recognition();
    recognition.lang = 'en-IN';
    recognition.onerror = () => setText('Could not hear you. Check the microphone permission.');
    recognition.onresult = async (event) => {
      try {
        const question = event.results[0][0].transcript;
        const { answer } = await call(`${api}ask`, { question }, token);
        onAnswer?.(question, answer);
        setText(answer);
        speechSynthesis.speak(new SpeechSynthesisUtterance(answer));
      } catch (error) {
        setText(error.message);
      }
    };
    setText('Listening…');
    recognition.start();
  }
  return <div><button type="button" onClick={listen}>Ask by voice</button> <span aria-live="polite">{text}</span></div>;
}

export function WicketAlerts({ token }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [subscriptionEndpoint, setSubscriptionEndpoint] = useState('');
  const sessionIdRef = useRef('');
  if (!sessionIdRef.current) sessionIdRef.current = newPushSessionId();

  useEffect(() => {
    if (!token || !('serviceWorker' in navigator)) {
      setSubscriptionEndpoint('');
      return undefined;
    }
    let active = true;
    setText('');
    async function restoreSubscription() {
      try {
        if (!('Notification' in window)) {
          if (active) setText('This browser does not support notifications.');
          return;
        }
        if (Notification.permission === 'denied') {
          if (active) setText('Notifications are blocked in browser settings. Allow them, then enable alerts again.');
          return;
        }
        if (Notification.permission !== 'granted') {
          if (active) setText('Tap Enable and allow notifications in your browser.');
          return;
        }
        const { key } = await call('/api/push/key');
        if (!key) {
          if (active) setText('Alerts are not set up on this server.');
          return;
        }
        const registration = await navigator.serviceWorker.getRegistration();
        const subscription = await registration?.pushManager?.getSubscription();
        if (!active || !subscription) return;
        if (!subscriptionUsesKey(subscription, decodeVapidKey(key))) {
          setText('Alert setup needs refresh. Press Enable to reconnect.');
          return;
        }
        await call('/api/push/subscribe', subscription.toJSON(), token);
        await call('/api/push/session', {
          endpoint: subscription.endpoint,
          sessionId: sessionIdRef.current,
          active: true,
        }, token);
        if (active) {
          setSubscriptionEndpoint(subscription.endpoint);
          setText('Wicket alerts are on while Krikbuzz is open. Background tabs stay covered.');
        }
      } catch (error) {
        if (active && error.status) setText(error.message || 'Could not verify wicket alerts.');
      }
    }
    restoreSubscription();
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    if (!token || !subscriptionEndpoint) return undefined;
    let stopped = false;
    let heartbeatInFlight = false;
    const sessionId = sessionIdRef.current;
    const heartbeat = async () => {
      if (stopped || heartbeatInFlight) return;
      heartbeatInFlight = true;
      try {
        await call('/api/push/session', { endpoint: subscriptionEndpoint, sessionId, active: true }, token);
      } catch {
        // The next heartbeat or page resume will retry the session lease.
      } finally {
        heartbeatInFlight = false;
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') heartbeat();
    };

    heartbeat();
    const interval = window.setInterval(heartbeat, PUSH_HEARTBEAT_MS);
    const onPageHide = () => stopPushSession(subscriptionEndpoint, sessionId, token);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', heartbeat);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      stopped = true;
      window.clearInterval(interval);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', heartbeat);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      stopPushSession(subscriptionEndpoint, sessionId, token);
    };
  }, [token, subscriptionEndpoint]);

  async function enable() {
    if (busy) return;
    setBusy(true);
    setText('Setting up wicket alerts…');
    try {
      const { key } = await call('/api/push/key');
      if (!key) throw Error('Alerts are not set up on this server.');
      if (!('Notification' in window)) throw Error('This browser does not support notifications.');
      if (!('serviceWorker' in navigator)) throw Error('This browser cannot run wicket alerts.');
      const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
      if (permission !== 'granted') throw Error('Notifications are blocked. Allow them in your browser settings and try again.');
      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      if (!registration.pushManager) throw Error('Push notifications are not supported by this browser.');
      const bytes = decodeVapidKey(key);
      const existing = await registration.pushManager.getSubscription();
      let subscription = existing;
      if (existing && !subscriptionUsesKey(existing, bytes)) {
        await call('/api/push/unsubscribe', { endpoint: existing.endpoint }, token).catch(() => {});
        await existing.unsubscribe();
        subscription = null;
      }
      subscription ||= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
      await call('/api/push/subscribe', subscription.toJSON(), token);
      await call('/api/push/session', {
        endpoint: subscription.endpoint,
        sessionId: sessionIdRef.current,
        active: true,
      }, token);
      setSubscriptionEndpoint(subscription.endpoint);
      setText('Wicket alerts are on while Krikbuzz is open. Background tabs stay covered.');
    } catch (error) {
      setText(error.message || 'Could not enable wicket alerts. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    if (busy) return;
    setBusy(true);
    setText('Turning off wicket alerts…');
    let serverCleanupFailed = false;
    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      const subscription = await registration?.pushManager?.getSubscription();
      if (subscription) {
        await call('/api/push/session', {
          endpoint: subscription.endpoint,
          sessionId: sessionIdRef.current,
          active: false,
        }, token).catch(() => {});
        try {
          await call('/api/push/unsubscribe', { endpoint: subscription.endpoint }, token);
        } catch {
          serverCleanupFailed = true;
        }
        await subscription.unsubscribe();
      }
      setSubscriptionEndpoint('');
      setText(serverCleanupFailed
        ? 'Alerts are off on this device; server cleanup failed.'
        : 'Wicket alerts are off.');
    } catch (error) {
      setText(error.message || 'Could not turn off wicket alerts. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function testAlert() {
    if (busy) return;
    setBusy(true);
    setText('Wicket alerts are on. Sending a test alert…');
    let timeoutId;
    let onWorkerMessage;
    const workerResult = new Promise((resolve) => {
      onWorkerMessage = (event) => {
        const message = event.data;
        if (message?.type !== 'wicket-push-status' || message.kind !== 'test') return;
        clearTimeout(timeoutId);
        navigator.serviceWorker.removeEventListener('message', onWorkerMessage);
        resolve(message);
      };
      navigator.serviceWorker.addEventListener('message', onWorkerMessage);
      timeoutId = setTimeout(() => {
        navigator.serviceWorker.removeEventListener('message', onWorkerMessage);
        resolve(null);
      }, 8000);
    });
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager?.getSubscription();
      if (!subscription) throw Error('Enable wicket alerts on this device first.');
      await call('/api/push/session', {
        endpoint: subscription.endpoint,
        sessionId: sessionIdRef.current,
        active: true,
      }, token);
      const previous = await registration.getNotifications?.({ tag: 'krikbuzz-test' }) || [];
      previous.forEach((notification) => notification.close());
      await registration.showNotification('Krikbuzz test alert', {
        body: 'This device can display Krikbuzz wicket alerts.',
        icon: '/icon.svg',
        badge: '/icon.svg',
        tag: 'krikbuzz-test',
        renotify: true,
        silent: false,
        requireInteraction: true,
        vibrate: [180, 90, 180],
        data: { url: '/' },
      });
      const result = await call('/api/push/test', {}, token);
      const status = await workerResult;
      setText(status?.shown
        ? 'Wicket alerts are on. Device display and background push both responded.'
        : status
          ? `Wicket alerts are on. Browser could not show the alert: ${status.error}`
          : `Wicket alerts are on. Device display worked; push service accepted ${result.accepted}/${result.total}, but this browser did not confirm background receipt.`);
    } catch (error) {
      clearTimeout(timeoutId);
      navigator.serviceWorker.removeEventListener('message', onWorkerMessage);
      setText(`Wicket alerts are on. Test failed: ${error.message}`);
    } finally {
      setBusy(false);
    }
  }

  const enabled = text.startsWith('Wicket alerts are on.');
  const error = text && !busy && !enabled && text !== 'Wicket alerts are off.';
  return (
    <div className={`wicket-alert-card ${enabled ? 'alerts-enabled' : error ? 'alerts-error' : ''}`}>
      <span className="wicket-alert-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M18 9a6 6 0 0 0-12 0c0 7-2.5 7-2.5 9h17C20.5 16 18 16 18 9ZM10 21h4"/></svg></span>
      <span className="wicket-alert-copy"><b>Wicket alerts</b><small>{text || 'Get a heads-up when the stumps fall.'}</small></span>
      <div className="wicket-alert-actions">
        {enabled && <button type="button" className="wicket-alert-test" onClick={testAlert} disabled={busy}>Test</button>}
        <button
          type="button"
          className={enabled ? 'wicket-alert-disable' : ''}
          onClick={enabled ? disable : enable}
          disabled={busy}
          aria-label={busy ? 'Updating wicket alerts' : enabled ? 'Turn off wicket alerts' : 'Get wicket alerts'}
        >
          {busy ? <span className="alert-spinner"/> : enabled ? 'Turn off' : 'Enable'}
        </button>
      </div>
    </div>
  );
}

export function FanPollQuiz({ token, game = 1, innings = 1, over = 1, pollUpdate, onLogin }) {
  const [poll, setPoll] = useState(null);
  const [quiz, setQuiz] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setPoll(null);
      setQuiz(null);
      return undefined;
    }
    let active = true;
    setQuiz(null);
    setMessage('');
    Promise.all([
      call(`${api}fan-poll`, undefined, token),
      call(`${api}quiz`, undefined, token),
    ]).then(([nextPoll, nextQuiz]) => {
      if (!active) return;
      setPoll(nextPoll);
      setQuiz(nextQuiz);
    }).catch(() => {
      if (active) setMessage('Fan poll and quiz are temporarily unavailable.');
    });
    return () => { active = false; };
  }, [token, game, innings, over]);

  useEffect(() => {
    if (!poll || pollUpdate?.game !== poll.game) return;
    setPoll((current) => current
      ? { ...current, counts: pollUpdate.counts, total: pollUpdate.total }
      : current);
  }, [pollUpdate, poll?.game]);

  async function vote(choice) {
    if (!token) {
      onLogin?.();
      return;
    }
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      setPoll(await call(`${api}fan-poll`, { choice }, token));
    } catch (error) {
      setMessage(error.status === 401 ? 'Please sign in again to vote.' : error.message);
      if (error.status === 401) onLogin?.();
    } finally {
      setBusy(false);
    }
  }

  async function answer(choice) {
    if (!token) {
      onLogin?.();
      return;
    }
    if (busy || quiz?.result) return;
    setBusy(true);
    setMessage('');
    try {
      const result = await call(`${api}quiz`, { game, innings, over, choice }, token);
      setQuiz((current) => current
        ? { ...current, totalPoints: result.totalPoints ?? current.totalPoints, result }
        : current);
    } catch (error) {
      setMessage(error.status === 401 ? 'Please sign in again to play.' : error.message);
      if (error.status === 401) onLogin?.();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="fan-games" aria-label="Fan poll and match quiz">
      <span className="eyebrow">JOIN THE CROWD</span>
      <div className="fan-game-block">
        <div className="fan-game-heading"><h2>Fan poll</h2><span>GAME {game}</span></div>
        <p className="fan-game-question">Who will win this match?</p>
        {token && poll ? (
          <>
            <div className="fan-poll-options">
              {poll.choices.map((choice) => {
                const percent = poll.total ? Math.round(poll.counts[choice] / poll.total * 100) : 0;
                return (
                  <button
                    key={choice}
                    type="button"
                    className={poll.userChoice === choice ? 'fan-poll-choice selected' : 'fan-poll-choice'}
                    aria-pressed={poll.userChoice === choice}
                    disabled={busy}
                    onClick={() => vote(choice)}
                  >
                    <span>{choice}</span><b>{percent}%</b>
                    <i style={{ width: `${percent}%` }} />
                  </button>
                );
              })}
            </div>
            <small className="fan-game-note">{poll.total} vote{poll.total === 1 ? '' : 's'} · You can change your pick.</small>
          </>
        ) : token ? <p className="fan-game-note">Loading poll…</p> : <button className="fan-game-login" type="button" onClick={onLogin}>Sign in to vote</button>}
      </div>

      <div className="fan-game-block fan-quiz-block">
        <div className="fan-game-heading"><h2>Quick quiz</h2><span>INN {innings} · OVER {over} · +5 PTS</span></div>
        {token && quiz ? (
          <>
            <div className="fan-quiz-total"><span>Your quiz points</span><strong>{quiz.totalPoints || 0} pts</strong></div>
            <p className="fan-game-question">{quiz.question}</p>
            <div className="fan-quiz-options">
              {quiz.choices.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  aria-pressed={quiz.result?.choice === choice}
                  disabled={busy || Boolean(quiz.result)}
                  className={quiz.result?.choice === choice ? 'selected' : ''}
                  onClick={() => answer(choice)}
                >{choice}</button>
              ))}
            </div>
            {quiz.result && <p className={quiz.result.correct ? 'quiz-result correct' : 'quiz-result'} role="status">
              {quiz.result.correct
                ? `Correct! +${quiz.result.points} quiz points 🎉`
                : `Answer: ${quiz.result.correctAnswer}. Try the next over!`}
            </p>}
          </>
        ) : token ? <p className="fan-game-note">Loading quiz…</p> : <button className="fan-game-login" type="button" onClick={onLogin}>Sign in to play</button>}
      </div>
      {message && <p className="fan-game-message" role="alert">{message}</p>}
    </section>
  );
}
