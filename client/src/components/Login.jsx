import { useState } from 'react';
import { api } from '../api.js';

export default function Login({ onLogin, onBack }) {
  const [form, setForm] = useState({ teamId: '', name: '', password: '' });
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState('');

  const field = (key) => ({
    value: form[key],
    onChange: (e) => setForm({ ...form, [key]: e.target.value }),
    required: true,
  });

  async function submit(event) {
    event.preventDefault();
    try {
      const session = await api(`/auth/${isNew ? 'register' : 'login'}`, {
        method: 'POST',
        body: { teamId: form.teamId, password: form.password },
      });
      onLogin({ ...session, name: form.name.trim() });
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <main className="login">
      <button type="button" className="link" onClick={onBack}>
        Back to home
      </button>
      <h1>
        Demo<span>Ready</span>
      </h1>
      <p>Know your device has failed before the examiner does.</p>
      <form className="panel" onSubmit={submit}>
        <label>
          Team name
          <input maxLength={60} {...field('teamId')} />
        </label>
        <label>
          Your name
          <input maxLength={60} {...field('name')} />
        </label>
        <label>
          Team password
          <input type="password" minLength={8} maxLength={100} {...field('password')} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit">{isNew ? 'Create team' : 'Log in'}</button>
        <button type="button" className="link" onClick={() => setIsNew(!isNew)}>
          {isNew ? 'I already have a team' : 'Create a new team'}
        </button>
      </form>
    </main>
  );
}
