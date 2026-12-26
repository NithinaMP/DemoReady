import { useEffect } from 'react';

const WORDS = { good: 'GO', risk: 'HOLD', bad: 'STOP' };

// A full-screen view to leave on the projector during a presentation.
export default function Stage({ tone, devices, stateOf, lines, onFix, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const fixable = devices.filter(
    (d) => d.action && !['pending', 'sent'].includes(d.command?.status),
  );

  return (
    <div className={`stage ${tone}`} role="dialog" aria-label="Stage mode">
      <button className="stage-exit" onClick={onClose}>
        Exit (Esc)
      </button>
      <p className="stage-word" aria-live="assertive">
        {WORDS[tone]}
      </p>
      <p className="stage-line">{lines[0] ?? 'Every device is online. Take the stage.'}</p>
      <div className="orbs">
        {devices.slice(0, 120).map((d) => (
          <i key={d._id} className={`orb ${stateOf(d)}`} title={d.name} />
        ))}
      </div>
      <div className="row">
        {fixable.slice(0, 3).map((d) => (
          <button key={d._id} onClick={() => onFix(d)}>
            Rescue {d.name}
          </button>
        ))}
      </div>
    </div>
  );
}
