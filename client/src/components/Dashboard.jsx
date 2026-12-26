import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { DEMO_PREFIX, startDemo } from '../demo.js';
import DeviceDrawer from './DeviceDrawer.jsx';
import Guide from './Guide.jsx';
import IncidentCard from './IncidentCard.jsx';
import Stage from './Stage.jsx';

const FILTERS = ['all', 'healthy', 'risk', 'down'];
const LABELS = { all: 'All', healthy: 'Healthy', risk: 'At risk', down: 'Needs attention' };

function seenGuide() {
  try {
    return localStorage.getItem('guide') === 'seen';
  } catch {
    return false;
  }
}

export default function Dashboard({ session, onLogout }) {
  const { token, teamId, name } = session;
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ name: '', type: 'device' });
  const [newDevice, setNewDevice] = useState(null);
  const [guide, setGuide] = useState(() => !seenGuide());
  const [demo, setDemo] = useState('off');
  const stopDemo = useRef(null);
  const [leaving, setLeaving] = useState(false);
  const [stage, setStage] = useState(false);

  const fail = useCallback((e) => (e.status === 401 ? onLogout() : setError(e.message)), [onLogout]);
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
    const timer = setInterval(load, 4000);
    return () => {
      clearInterval(timer);
      stopDemo.current?.();
    };
  }, [load]);

  const run = (request) => request.then(load).catch(fail);

  function closeGuide() {
    try {
      localStorage.setItem('guide', 'seen');
    } catch {
      // The guide will simply show again next time.
    }
    setGuide(false);
  }

  async function removeDemoDevices() {
    const { devices } = await api('/overview', { token });
    for (const device of devices.filter((d) => d.name.startsWith(DEMO_PREFIX))) {
      await api(`/devices/${device._id}`, { token, method: 'DELETE' });
    }
  }

  async function runDemo(size) {
    try {
      setDemo('Preparing...');
      await removeDemoDevices();
      stopDemo.current = await startDemo(token, size, (n) => setDemo(`Adding ${n} of ${size}`));
      setDemo('running');
    } catch (e) {
      setDemo('off');
      fail(e);
    }
  }

  async function endDemo() {
    stopDemo.current?.();
    setDemo('Cleaning up...');
    await removeDemoDevices().catch(fail);
    setDemo('off');
    load();
  }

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
  const onFix = (device) => run(api(`/devices/${device._id}/commands`, { token, method: 'POST' }));
  const onAutoFix = (device, on) =>
    run(api(`/devices/${device._id}/autofix`, { token, method: 'PATCH', body: { on } }));

  function onDelete(device) {
    if (window.confirm(`Delete ${device.name} and its history?`)) {
      setSelected(null);
      run(api(`/devices/${device._id}`, { token, method: 'DELETE' }));
    }
  }

  const devices = data?.devices ?? [];
  const active = data?.incidents.filter((i) => i.status !== 'resolved') ?? [];
  const history = data?.incidents.filter((i) => i.status === 'resolved') ?? [];
  const broken = new Set(active.map((i) => i.deviceId));

  function stateOf(device) {
    if (device.status !== 'online' || broken.has(device._id)) return 'down';
    return device.warnings.length ? 'risk' : 'healthy';
  }

  const count = (state) => (state === 'all' ? devices.length : devices.filter((d) => stateOf(d) === state).length);
  const visible = devices.filter(
    (d) => (filter === 'all' || stateOf(d) === filter) && d.name.toLowerCase().includes(search.toLowerCase()),
  );
  const current = devices.find((d) => d._id === selected);
  const tone = !data?.ready ? 'bad' : data.warnings.length ? 'risk' : 'good';
  const title = { bad: 'Stop. Not ready.', risk: 'Hold. Something is fading.', good: 'Go. You are ready.' }[tone];
  const lines = data ? [...data.reasons, ...data.warnings] : [];

  const card = (incident) => (
    <IncidentCard
      key={incident._id}
      incident={incident}
      online={devices.some((d) => d._id === incident.deviceId && d.status === 'online')}
      onAction={onAction}
      token={token}
    />
  );

  return (
    <>
      {guide && <Guide onClose={closeGuide} />}
      {stage && data && (
        <Stage tone={tone} devices={devices} stateOf={stateOf} lines={lines} onFix={onFix} onClose={() => setStage(false)} />
      )}
      {leaving && (
        <div className="overlay">
          <div className="guide" role="alertdialog" aria-modal="true" aria-labelledby="leave-title">
            <h2 id="leave-title">Are you sure you want to log out?</h2>
            {demo === 'running' && <p>The live demo will stop.</p>}
            <div className="row">
              <button className="ghost" autoFocus onClick={() => setLeaving(false)}>
                Stay
              </button>
              <button onClick={onLogout}>Log out</button>
            </div>
          </div>
        </div>
      )}
      <header>
        <h1>
          Demo<span>Ready</span>
        </h1>
        <p>
          <strong>{teamId}</strong> · {name}
        </p>
        <button className="ghost" onClick={() => setGuide(true)}>
          How it works
        </button>
        <button className="ghost" onClick={() => setStage(true)}>
          Stage mode
        </button>
        <button className="ghost" onClick={() => setLeaving(true)}>
          Log out
        </button>
      </header>
      <main>
        {error && <p className="error" role="alert">{error}</p>}
        {!data && <p className="muted">Connecting. A sleeping server can take a minute to wake.</p>}
        {data && (
          <>
            <section className={`verdict ${tone}`} aria-live="polite">
              <div className="ring" style={{ '--score': data.score }}>
                <span>{data.score}%</span>
              </div>
              <div>
                <h2>{title}</h2>
                {lines.slice(0, 3).map((line) => (
                  <p key={line}>{line}</p>
                ))}
                {lines.length > 3 && <p>and {lines.length - 3} more</p>}
                {tone === 'good' && <p>Every device is online with no open incidents.</p>}
              </div>
              <div className="demo">
                {demo === 'off' && (
                  <>
                    <button onClick={() => runDemo(12)}>Run live demo</button>
                    <button className="ghost" onClick={() => runDemo(100)}>
                      Try 100 devices
                    </button>
                  </>
                )}
                {demo === 'running' && <button onClick={endDemo}>Stop and clear demo</button>}
                {!['off', 'running'].includes(demo) && <p>{demo}</p>}
                {demo === 'running' && <small>Simulated devices. Keep this tab open.</small>}
              </div>
            </section>

            <div className="columns">
              <section>
                <h2>Pulse Wall</h2>
                <div className="row">
                  {FILTERS.map((f) => (
                    <button key={f} className={`chip ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>
                      {LABELS[f]} {count(f)}
                    </button>
                  ))}
                  <input placeholder="Search devices" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                {devices.length === 0 && (
                  <p className="panel">No devices yet. Run the live demo, or add your own below.</p>
                )}
                <div className={`wall ${devices.length > 30 ? 'dense' : ''}`}>
                  {visible.map((device) => (
                    <button
                      key={device._id}
                      className={`tile ${stateOf(device)}`}
                      onClick={() => setSelected(device._id)}
                      title={`${device.name}: ${LABELS[stateOf(device)]}`}
                    >
                      <b>{device.name.replace(DEMO_PREFIX, '')}</b>
                      <small>
                        {device.status === 'online' ? `${device.signal.at(-1) ?? '–'} dBm` : 'offline'}
                      </small>
                    </button>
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
                    <pre>{newDevice.key}</pre>
                    <button onClick={() => setNewDevice(null)}>I have copied it</button>
                  </div>
                )}
              </section>

              <section>
                <h2>Needs attention</h2>
                {active.length === 0 && <p className="panel muted">Nothing is broken right now.</p>}
                {active.map(card)}
                {history.length > 0 && <h2>History</h2>}
                {history.slice(0, 5).map(card)}
              </section>
            </div>
          </>
        )}
      </main>
      {current && (
        <DeviceDrawer
          device={current}
          onClose={() => setSelected(null)}
          onFix={onFix}
          onAutoFix={onAutoFix}
          onDelete={onDelete}
        />
      )}
    </>
  );
}
