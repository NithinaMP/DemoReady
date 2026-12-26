import { useCallback, useState } from 'react';
import Dashboard from './components/Dashboard.jsx';
import Landing from './components/Landing.jsx';
import Login from './components/Login.jsx';

function readSession() {
  try {
    return JSON.parse(sessionStorage.getItem('session'));
  } catch {
    return null;
  }
}

export default function App() {
  const [session, setSession] = useState(readSession);
  const [signingIn, setSigningIn] = useState(false);

  const update = useCallback((next) => {
    try {
      if (next) sessionStorage.setItem('session', JSON.stringify(next));
      else sessionStorage.removeItem('session');
    } catch {
      // Storage only keeps you logged in after a refresh.
    }
    setSession(next);
  }, []);

  const logout = useCallback(() => update(null), [update]);

  if (session) return <Dashboard session={session} onLogout={logout} />;
  if (signingIn) return <Login onLogin={update} onBack={() => setSigningIn(false)} />;
  return <Landing onStart={() => setSigningIn(true)} />;
}
