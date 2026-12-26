const STEPS = [
  ['Connect', 'Add each device and give it a secret key. It reports in every few seconds.'],
  ['Watch', 'One wall shows every device. Fading signal or a draining battery is flagged early.'],
  ['Rescue', 'Send a remote fix, follow guided steps and confirm the device really recovered.'],
];

const FEATURES = [
  ['Early warning', 'Trend lines estimate when a reading will cross its limit.'],
  ['Failure replay', 'See signal, battery and sensor values leading up to the failure.'],
  ['Remote Rescue', 'Switch to a backup hotspot or reset a sensor, then verify it worked.'],
  ['Clear ownership', 'A teammate claims each incident, so nobody works on it twice.'],
];

export default function Landing({ onStart }) {
  return (
    <div className="landing">
      <nav>
        <b>
          Demo<span>Ready</span>
        </b>
        <button className="ghost" onClick={onStart}>
          Sign in
        </button>
      </nav>
      <section className="hero">
        <p className="eyebrow">IoT failure detection and recovery</p>
        <h1>
          Know your device is failing <em>before your audience does.</em>
        </h1>
        <p>
          DemoReady watches your devices during the moments that matter, warns you early and helps you bring them back.
        </p>
        <button onClick={onStart}>Get started</button>
        <svg viewBox="0 0 600 90" className="heartbeat" aria-hidden="true">
          <path d="M0 45H150l18-30 22 60 20-45 14 15h110l18-30 22 60 20-45 14 15h192" pathLength="1" />
        </svg>
      </section>
      <section className="trio">
        {STEPS.map(([title, text], i) => (
          <article key={title}>
            <b>{i + 1}</b>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </section>
      <section className="features">
        {FEATURES.map(([title, text]) => (
          <article key={title}>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </section>
      <footer>Works with any device that can send an HTTP request.</footer>
    </div>
  );
}
