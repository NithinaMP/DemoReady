import { useState } from 'react';
import { CAUSES } from '../api.js';
import Replay from './Replay.jsx';

const FIX_STEPS = {
  wifi: ['Move the device closer to the hotspot', 'Check that the hotspot is on and uses 2.4 GHz', 'Restart the device'],
  power: ['Plug in the charger or fit a charged battery', 'Check the power cable and connector', 'Wait for readings to return'],
  restart: ['Use a stronger power supply', 'Disconnect extra sensors or motors and test again', 'Check the serial monitor for crash messages'],
  stuck_sensor: ['Check the sensor wiring', 'Restart the device', 'Replace the sensor if the value still does not change'],
  unknown: ['Check power and cables', 'Check the Wi-Fi connection', 'Restart the device and watch the serial monitor'],
};

export default function IncidentCard({ incident, online, onAction, token }) {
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
      {incident.status !== 'resolved' && (
        <>
          <strong>How to fix it</strong>
          <ol>
            {FIX_STEPS[incident.cause].map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </>
      )}
      {incident.status === 'claimed' && !online && (
        <p className="muted">You can resolve this once the device is back online.</p>
      )}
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
            <button disabled={!online} onClick={() => onAction(incident._id, 'resolve', chosen)}>
              Resolve
            </button>
          </>
        )}
      </div>
      {replay && <Replay incidentId={incident._id} token={token} />}
    </article>
  );
}

