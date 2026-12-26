const CUES = [
  ['CUE 01', 'Connect', 'Each device gets a secret key and reports in every few seconds.'],
  ['CUE 02', 'Watch', 'A fading signal or draining battery raises a HOLD before anything dies.'],
  ['CUE 03', 'Rescue', 'Send a remote fix, or follow guided steps. Recovery is checked, not assumed.'],
  ['CUE 04', 'Replay', 'See what the signal, battery and sensor did before the failure.'],
];
const TICKER = 'EARLY WARNING ✦ FAILURE REPLAY ✦ REMOTE RESCUE ✦ STAGE MODE ✦ ';
const LAMPS = ['ok', 'ok', 'ok', 'warn', 'ok', 'ok', 'ok', 'ok', 'stop', 'ok', 'ok', 'ok'];

export default function Landing({ onStart }) {
  return (
    <div className="landing">
      <nav>
        <b className="logo">
          Demo<span>Ready</span>
        </b>
        <button className="ghost" onClick={onStart}>
          Sign in
        </button>
      </nav>

      <section className="hero">
        <div>
          <p className="eyebrow">The backstage crew for your IoT project</p>
          <h1>
            Your device will not <mark>die on stage</mark> unnoticed.
          </h1>
          <p>Live health, early warnings and remote rescue for the ten minutes that decide your grade.</p>
          <button onClick={onStart}>Open the control desk →</button>
        </div>
        <figure className="board" aria-label="Illustration of a device board">
          <figcaption>ILLUSTRATION · CUE BOARD</figcaption>
          <div>
            {LAMPS.map((state, i) => (
              <i key={i} className={`lamp ${state}`} style={{ animationDelay: `${i * 0.15}s` }} />
            ))}
          </div>
          <strong>HOLD</strong>
        </figure>
      </section>

      <div className="ticker" aria-hidden="true">
        <span>{TICKER.repeat(4)}</span>
      </div>

      <section className="cues">
        {CUES.map(([cue, title, text]) => (
          <article key={cue}>
            <small>{cue}</small>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </section>
      <footer>Works with any device that can send an HTTP request.</footer>
    </div>
  );
}
