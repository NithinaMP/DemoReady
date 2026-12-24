import { useEffect, useState } from 'react';
import { api } from '../api.js';

const SERIES = [
  ['wifiSignal', 'Wi-Fi signal (dBm)'],
  ['batteryVoltage', 'Battery (V)'],
  ['sensorValue', 'Sensor value'],
  ['uptime', 'Uptime (seconds)'],
];
const WIDTH = 600;

function Track({ label, field, readings, start, end, opened }) {
  const points = readings.filter((r) => typeof r[field] === 'number');
  if (points.length === 0) return null;
  const values = points.map((r) => r[field]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const x = (time) => ((new Date(time).getTime() - start) / (end - start || 1)) * WIDTH;
  const y = (v) => (max === min ? 30 : 54 - ((v - min) / (max - min)) * 48);
  const last = x(points.at(-1).receivedAt);

  return (
    <figure>
      <figcaption>
        {label}: {+min.toFixed(2)} to {+max.toFixed(2)}
      </figcaption>
      <svg viewBox={`0 0 ${WIDTH} 60`} preserveAspectRatio="none" role="img" aria-label={label}>
        {opened > last && <rect className="silent" x={last} y="0" width={x(opened) - last} height="60" />}
        <line className="marker" x1={x(opened)} x2={x(opened)} y1="0" y2="60" />
        <polyline points={points.map((r) => `${x(r.receivedAt)},${y(r[field])}`).join(' ')} />
      </svg>
    </figure>
  );
}

export default function Replay({ incidentId, token }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/incidents/${incidentId}/replay`, { token })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [incidentId, token]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="muted">Loading replay...</p>;
  if (data.readings.length === 0) return <p className="muted">The readings have expired (kept for 7 days).</p>;

  const opened = new Date(data.openedAt).getTime();
  const start = new Date(data.readings[0].receivedAt).getTime();
  const end = Math.max(opened, new Date(data.readings.at(-1).receivedAt).getTime());

  return (
    <div className="replay">
      <p className="muted">
        The red line marks when the incident opened. A shaded area means the device was silent.
      </p>
      {SERIES.map(([field, label]) => (
        <Track key={field} field={field} label={label} readings={data.readings} start={start} end={end} opened={opened} />
      ))}
    </div>
  );
}
