import { useEffect, useState } from 'react';
import { api, call } from './useMatch.js';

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
  useEffect(() => {
    if (!token || !('serviceWorker' in navigator)) return undefined;
    let active = true;
    setText('');
    async function restoreSubscription() {
      try {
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
        if (active) setText('Wicket alerts are on.');
      } catch (error) {
        if (active && error.status) setText(error.message || 'Could not verify wicket alerts.');
      }
    }
    restoreSubscription();
    return () => { active = false; };
  }, [token]);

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
      setText('Wicket alerts are on.');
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
        try {
          await call('/api/push/unsubscribe', { endpoint: subscription.endpoint }, token);
        } catch {
          serverCleanupFailed = true;
        }
        await subscription.unsubscribe();
      }
      setText(serverCleanupFailed
        ? 'Alerts are off on this device; server cleanup failed.'
        : 'Wicket alerts are off.');
    } catch (error) {
      setText(error.message || 'Could not turn off wicket alerts. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const enabled = text === 'Wicket alerts are on.';
  const error = text && !busy && !enabled && text !== 'Wicket alerts are off.';
  return (
    <div className={`wicket-alert-card ${enabled ? 'alerts-enabled' : error ? 'alerts-error' : ''}`}>
      <span className="wicket-alert-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M18 9a6 6 0 0 0-12 0c0 7-2.5 7-2.5 9h17C20.5 16 18 16 18 9ZM10 21h4"/></svg></span>
      <span className="wicket-alert-copy"><b>Wicket alerts</b><small>{text || 'Get a heads-up when the stumps fall.'}</small></span>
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
  );
}
