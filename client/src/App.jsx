import { useCallback, useEffect, useState } from 'react';
import { api, CAUSES } from './api.js';
import Login from './components/Login.jsx';
import Replay from './components/Replay.jsx';

function readSession() {
  try {
    return JSON.parse(sessionStorage.getItem('session'));
  } catch {
    return null;
  }
}

function Incident({ incident, onAction, token }) {
  const [cause, setCause] = useState('');
  const [replay, setReplay] = useState(false);
  const chosen = cause || incident.cause;

  return (
    <article className={`panel incident ${incident.status}`}>
      <h3>
        {incident.deviceName}: {CAUSES[incident.cause]}
        <span className="badge">{incident.status}</span>
      </h3>
      <p className="muted">
        Opened {new Date(incident.openedAt).toLocaleString()}
        {incident.claimedBy && ` · Claimed by ${incident.claimedBy}`}
        {incident.closedAt &&
          ` · Resolved in ${Math.round((new Date(incident.closedAt) - new Date(incident.openedAt)) / 60000)} min`}
      </p>
      <div className="row">
        <button className="ghost" onClick={() => setReplay(!replay)}>
          {replay ? 'Hide replay' : 'Replay failure'}
        </button>
        {incident.status === 'open' && (
          <button onClick={() => onAction(incident._id, 'claim')}>I&apos;m fixing it</button>
        )}
        {incident.status === 'claimed' && (
          <>
            <select aria-label="Actual cause" value={chosen} onChange={(e) => setCause(e.target.value)}>
              {Object.entries(CAUSES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <button onClick={() => onAction(incident._id, 'resolve', chosen)}>Resolve</button>
          </>
        )}
      </div>
      {replay && <Replay incidentId={incident._id} token={token} />}
    </article>
  );
}

function Dashboard({ session, onLogout }) {
  const { token, teamId, name } = session;
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ name: '', type: 'device' });
  const [newDevice, setNewDevice] = useState(null);
  const [error, setError] = useState('');

  const fail = useCallback(
    (e) => (e.status === 401 ? onLogout() : setError(e.message)),
    [onLogout],
  );

  const load = useCallback(
    () =>
      api('/overview', { token })
        .then((result) => {
          setData(result);
          setError('');
        })
        .catch(fail),
    [token, fail],
  );

  useEffect(() => {
    load();
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [load]);

  const run = (request) => request.then(load).catch(fail);

  function register(event) {
    event.preventDefault();
    run(
      api('/devices', { token, method: 'POST', body: form }).then((created) => {
        setNewDevice(created);
        setForm({ name: '', type: 'device' });
      }),
    );
  }

  const onAction = (id, action, cause) =>
    run(api(`/incidents/${id}/${action}`, { token, method: 'PATCH', body: { name, cause } }));

  function remove(device) {
    if (window.confirm(`Delete ${device.name} and its history?`)) {
      run(api(`/devices/${device._id}`, { token, method: 'DELETE' }));
    }
  }

  return (
    <main>
      <header>
        <h1>
          Demo<span>Ready</span>
        </h1>
        <p>
          {teamId} · {name}
        </p>
        <button className="ghost" onClick={onLogout}>
          Log out
        </button>
      </header>
      {error && <p className="error" role="alert">{error}</p>}

      {data && (
        <>
          <section className={`panel verdict ${data.ready ? 'good' : 'bad'}`} aria-live="polite">
            <div className="score">{data.score}%</div>
            <div>
              <h2>{data.ready ? 'Ready for the demo' : 'Not ready'}</h2>
              {data.reasons.map((reason) => (
                <p key={reason}>{reason}</p>
              ))}
              {data.ready && <p>Every device is online with no open incidents.</p>}
            </div>
          </section>

          <h2>Devices</h2>
          <div className="grid">
            {data.devices.map((device) => (
              <article key={device._id} className={`panel tile ${device.status}`}>
                <h3>{device.name}</h3>
                <p>{device.status}</p>
                <p className="muted">
                  {device.lastHeartbeatAt
                    ? `Last seen ${new Date(device.lastHeartbeatAt).toLocaleTimeString()}`
                    : 'Never connected'}
                </p>
                <button className="link" onClick={() => remove(device)}>
                  Delete
                </button>
              </article>
            ))}
          </div>

          <form className="row" onSubmit={register}>
            <input
              required
              maxLength={60}
              placeholder="New device name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <select aria-label="Type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="device">Device</option>
              <option value="server">Server</option>
            </select>
            <button type="submit">Add device</button>
          </form>
          {newDevice && (
            <div className="panel">
              <p>Copy this now. The key for {newDevice.name} is shown only once.</p>
              <pre>node simulator.js {newDevice.key} dying</pre>
              <button onClick={() => setNewDevice(null)}>I have copied it</button>
            </div>
          )}

          <h2>Incidents</h2>
          {data.incidents.length === 0 && <p className="muted">No incidents yet.</p>}
          {data.incidents.map((incident) => (
            <Incident key={incident._id} incident={incident} onAction={onAction} token={token} />
          ))}
        </>
      )}
    </main>
  );
}

export default function App() {
  const [session, setSession] = useState(readSession);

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

  return session ? <Dashboard session={session} onLogout={logout} /> : <Login onLogin={update} />;
}
