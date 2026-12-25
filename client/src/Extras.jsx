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
    <details>
      <summary>Last innings summary</summary>
      <p>{summary.text}</p>
      <ul>{summary.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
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
  async function enable() {
    try {
      const { key } = await call('/api/push/key');
      if (!key) throw Error('Alerts are not set up on this server.');
      if ((await Notification.requestPermission()) !== 'granted') throw Error('Notifications are blocked.');
      const registration = await navigator.serviceWorker.ready;
      const bytes = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
      await call('/api/push/subscribe', subscription.toJSON(), token);
      setText('Wicket alerts are on.');
    } catch (error) {
      setText(error.message);
    }
  }
  return <div><button type="button" onClick={enable}>Get wicket alerts</button> <span aria-live="polite">{text}</span></div>;
}
