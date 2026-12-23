import { useCallback, useEffect, useState } from 'react';

const CAUSES = {
  wifi: 'Wi-Fi problem',
  power: 'Power problem',
  restart: 'Device restarting',
  stuck_sensor: 'Sensor stuck',
  unknown: 'Cause unknown',
};

async function api(path, options) {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Cannot reach the server');
  return data;
}

function readSaved(key) {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage is only a convenience.
  }
}

function Chart({ label, values }) {
  const points = values.filter((v) => typeof v === 'number');
  if (points.length < 2) return <p className="muted">{label}: waiting for readings</p>;
  const min = Math.min(...points);
  const range = Math.max(...points) - min || 1;
  const line = points
    .map((v, i) => `${(i / (points.length - 1)) * 200},${36 - ((v - min) / range) * 32}`)
    .join(' ');
  return (
    <figure>
      <figcaption>
        {label}: {points.at(-1).toFixed(label === 'Battery (V)' ? 2 : 0)}
      </figcaption>
      <svg viewBox="0 0 200 40" role="img" aria-label={label}>
        <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    </figure>
  );
}

function Device({ device }) {
  const [readings, setReadings] = useState([]);

  useEffect(() => {
    api(`/devices/${device._id}/heartbeats`).then(setReadings).catch(() => {});
  }, [device]);

  return (
    <article className="card">
      <h3>
        {device.name} <span className={`badge ${device.status}`}>{device.status}</span>
      </h3>
      <p className="muted">
        {device.lastHeartbeatAt
          ? `Last seen ${new Date(device.lastHeartbeatAt).toLocaleTimeString()}`
          : 'Never connected'}
      </p>
      <Chart label="Wi-Fi (dBm)" values={readings.map((r) => r.wifiSignal)} />
      <Chart label="Battery (V)" values={readings.map((r) => r.batteryVoltage)} />
    </article>
  );
}

function Evidence({ evidence }) {
  const readings = [evidence].flat().filter(Boolean);
  if (readings.length === 0) return null;
  return (
    <details>
      <summary>Evidence</summary>
      <pre>{JSON.stringify(readings, null, 2)}</pre>
    </details>
  );
}

function Incident({ incident, name, onAction }) {
  const [cause, setCause] = useState('');
  const chosen = cause || incident.cause;

  return (
    <article className="card">
      <h3>
        {incident.deviceName}: {CAUSES[incident.cause]}{' '}
        <span className={`badge ${incident.status}`}>{incident.status}</span>
      </h3>
      <p className="muted">
        Opened {new Date(incident.openedAt).toLocaleString()}
        {incident.claimedBy && ` · Claimed by ${incident.claimedBy}`}
        {incident.closedAt &&
          ` · Resolved in ${Math.round((new Date(incident.closedAt) - new Date(incident.openedAt)) / 60000)} min`}
      </p>
      <Evidence evidence={incident.evidence} />
      {incident.status === 'open' && (
        <button disabled={!name} onClick={() => onAction(incident._id, 'claim', { name })}>
          I&apos;m fixing it
        </button>
      )}
      {incident.status === 'claimed' && (
        <div className="row">
          <select aria-label="Actual cause" value={chosen} onChange={(e) => setCause(e.target.value)}>
            {Object.entries(CAUSES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <button disabled={!name} onClick={() => onAction(incident._id, 'resolve', { name, cause: chosen })}>
            Resolve
          </button>
        </div>
      )}
    </article>
  );
}

export default function App() {
  const [team, setTeam] = useState(() => readSaved('team'));
  const [name, setName] = useState(() => readSaved('name'));
  const [form, setForm] = useState({ name: '', type: 'device' });
  const [devices, setDevices] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [readiness, setReadiness] = useState(null);
  const [newDevice, setNewDevice] = useState(null);
  const [error, setError] = useState('');

  const teamId = team.trim();

  const load = useCallback(async () => {
    if (!teamId) return;
    const query = `?teamId=${encodeURIComponent(teamId)}`;
    try {
      const [d, i] = await Promise.all([api(`/devices${query}`), api(`/incidents${query}`)]);
      setDevices(d);
      setIncidents(i);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [teamId]);

  useEffect(() => {
    save('team', team);
    save('name', name);
  }, [team, name]);

  useEffect(() => {
    setDevices([]);
    setIncidents([]);
    setReadiness(null);
    setNewDevice(null);
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [load]);

  async function run(action) {
    try {
      await action();
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  function register(event) {
    event.preventDefault();
    run(async () => {
      const created = await api('/devices', {
        method: 'POST',
        body: JSON.stringify({ ...form, teamId }),
      });
      setNewDevice(created);
      setForm({ name: '', type: 'device' });
    });
  }

  const onAction = (id, action, body) =>
    run(() => api(`/incidents/${id}/${action}`, { method: 'PATCH', body: JSON.stringify(body) }));

  const check = () =>
    run(async () => {
      const result = await api(`/readiness?teamId=${encodeURIComponent(teamId)}`);
      setReadiness({ ...result, at: new Date().toLocaleTimeString() });
    });

  return (
    <main>
      <h1>DemoReady</h1>
      <p className="muted">Know your device has failed before the examiner does.</p>

      <div className="row">
        <input placeholder="Team name" maxLength={60} value={team} onChange={(e) => setTeam(e.target.value)} />
        <input placeholder="Your name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!teamId && <p>Enter a team name to begin.</p>}

      {teamId && (
        <>
          <section>
            <button onClick={check}>Run pre-demo check</button>
            {readiness && (
              <div className={`card ${readiness.ready ? 'ready' : 'not-ready'}`}>
                <strong>{readiness.ready ? 'Ready' : 'Not ready'}</strong> (checked {readiness.at})
                <ul>
                  {readiness.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section>
            <h2>Devices</h2>
            <form className="row" onSubmit={register}>
              <input
                required
                placeholder="Device name"
                maxLength={60}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <select aria-label="Type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="device">Device</option>
                <option value="server">Server</option>
              </select>
              <button type="submit">Add</button>
            </form>
            {newDevice && (
              <div className="card">
                <p>Copy this now. The key for {newDevice.name} is shown only once.</p>
                <pre>node simulator.js {newDevice.key} normal</pre>
                <button onClick={() => setNewDevice(null)}>I have copied it</button>
              </div>
            )}
            <div className="grid">
              {devices.map((device) => (
                <Device key={device._id} device={device} />
              ))}
            </div>
          </section>

          <section>
            <h2>Incidents</h2>
            {incidents.length === 0 && <p className="muted">No incidents yet.</p>}
            {incidents.map((incident) => (
              <Incident key={incident._id} incident={incident} name={name.trim()} onAction={onAction} />
            ))}
          </section>
        </>
      )}
    </main>
  );
}
