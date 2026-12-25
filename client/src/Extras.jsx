import { useEffect, useState } from 'react';
import { api, call } from './useMatch.js';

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
      const bytes = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - key.length % 4) % 4)), (c) => c.charCodeAt(0));
      const existing = await registration.pushManager.getSubscription();
      const subscription = existing || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
      await call('/api/push/subscribe', subscription.toJSON(), token);
      setText('Wicket alerts are on.');
    } catch (error) {
      setText(error.message || 'Could not enable wicket alerts. Try again.');
    } finally {
      setBusy(false);
    }
  }
  return <div className={`wicket-alert-card ${text === 'Wicket alerts are on.' ? 'alerts-enabled' : text && !busy ? 'alerts-error' : ''}`}><span className="wicket-alert-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M18 9a6 6 0 0 0-12 0c0 7-2.5 7-2.5 9h17C20.5 16 18 16 18 9ZM10 21h4"/></svg></span><span className="wicket-alert-copy"><b>Wicket alerts</b><small>{text || 'Get a heads-up when the stumps fall.'}</small></span><button type="button" onClick={enable} disabled={busy} aria-label={busy ? 'Setting up wicket alerts' : text === 'Wicket alerts are on.' ? 'Wicket alerts are enabled' : 'Get wicket alerts'}>{busy ? <span className="alert-spinner"/> : text === 'Wicket alerts are on.' ? '✓ On' : 'Enable'}</button></div>;
}
