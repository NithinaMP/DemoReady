const ACTIONS = { switch_hotspot: 'Switch to backup hotspot', reset_sensor: 'Reset the sensor' };
const PROGRESS = { pending: 'Sending', sent: 'Checking', worked: 'Fix worked', failed: 'Fix failed' };

function Rescue({ device, onFix, onAutoFix }) {
  const { command, action } = device;
  const busy = command && ['pending', 'sent'].includes(command.status);
  return (
    <div className="rescue">
      {command && (
        <p className={`progress ${command.status}`}>
          {ACTIONS[command.action]}: {PROGRESS[command.status]}
        </p>
      )}
      {action && !busy && <button onClick={() => onFix(device)}>{ACTIONS[action]}</button>}
      <label>
        <input type="checkbox" checked={Boolean(device.autoFix)} onChange={(e) => onAutoFix(device, e.target.checked)} />
        Auto-fix
      </label>
    </div>
  );
}

export default function DeviceDrawer({ device, onClose, onFix, onAutoFix, onDelete }) {
  const facts = [
    ['Status', device.status],
    ['Wi-Fi', device.signal.length ? `${device.signal.at(-1)} dBm` : 'no data'],
    ['Battery', Number.isFinite(device.battery) ? `${device.battery.toFixed(2)} V` : 'no data'],
    ['Sensor', Number.isFinite(device.sensor) ? device.sensor : 'no data'],
    ['Last seen', device.lastHeartbeatAt ? new Date(device.lastHeartbeatAt).toLocaleTimeString() : 'never'],
  ];
  const points = device.signal
    .map((v, i) => `${(i / Math.max(1, device.signal.length - 1)) * 200},${((-45 - v) / 50) * 40}`)
    .join(' ');

  return (
    <aside className="drawer" aria-label={device.name}>
      <button className="link" onClick={onClose}>
        Close
      </button>
      <h2>{device.name}</h2>
      {device.signal.length > 1 && (
        <svg className="spark" viewBox="0 0 200 40" preserveAspectRatio="none" role="img" aria-label="Wi-Fi trend">
          <polyline points={points} />
        </svg>
      )}
      <dl>
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {device.warnings.map((w) => (
        <p key={w.field} className="warning">
          {w.message}
        </p>
      ))}
      <Rescue device={device} onFix={onFix} onAutoFix={onAutoFix} />
      <button className="ghost" onClick={() => onDelete(device)}>
        Delete device
      </button>
    </aside>
  );
}
