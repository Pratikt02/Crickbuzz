import { useState } from 'react';
import { call } from './useMatch.js';
import { Brand } from './Brand.jsx';

export default function AuthPage({ onDone, onClose }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const creating = mode === 'signup';
  const strength = [form.password.length >= 6, form.password.length >= 10, /\d/.test(form.password), /[^a-z0-9]/i.test(form.password)].filter(Boolean).length;

  const field = (name, label, props) => (
    <label>{label}
      <input name={name} value={form[name]} required onChange={(e) => setForm({ ...form, [name]: e.target.value })} {...props} />
    </label>
  );

  async function submit(event) {
    event.preventDefault();
    if (creating && form.password !== form.confirm) return setError('The two passwords do not match.');
    setBusy(true);
    setError('');
    try {
      const { name, email, password } = form;
      onDone(await call(`/api/auth/${mode}`, creating ? { name, email, password } : { email, password }));
    } catch (e) {
      setError(e.status ? e.message : 'Cannot reach the server. Check your connection.');
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <div className="pitch">
        <strong><Brand live /></strong>
        <h1>Call the next over before it’s bowled.</h1>
        <p>Follow every ball live, predict runs, climb the leaderboard and chat with other fans.</p>
      </div>
      <form onSubmit={submit}>
        <div className="tabs">
          {[['login', 'Log in'], ['signup', 'Create account']].map(([key, text]) => (
            <button type="button" key={key} aria-pressed={mode === key} onClick={() => { setMode(key); setError(''); }}>{text}</button>
          ))}
        </div>
        {creating && field('name', 'Display name', { autoComplete: 'nickname', maxLength: 30 })}
        {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
        {field('password', 'Password', { type: show ? 'text' : 'password', minLength: 6, autoComplete: creating ? 'new-password' : 'current-password' })}
        {creating && <>
          <meter min="0" max="4" low="2" high="3" optimum="4" value={strength} aria-label="Password strength" />
          {field('confirm', 'Confirm password', { type: show ? 'text' : 'password', autoComplete: 'new-password' })}
        </>}
        <label className="check"><input type="checkbox" checked={show} onChange={() => setShow(!show)} /> Show password</label>
        <p role="alert">{error}</p>
        <button className="primary" disabled={busy}>{busy ? 'Please wait…' : creating ? 'Create account' : 'Log in'}</button>
        <button type="button" className="link" onClick={onClose}>Watch as a guest</button>
      </form>
    </div>
  );
}
