import { useState } from 'react';

const PAGES = [
  ['Welcome to DemoReady', 'It tells you when a device is failing, why that is likely, and what to do.'],
  ['The Pulse Wall', 'Every tile is a device. Green is healthy, amber is at risk, red needs attention. Click a tile for details.'],
  ['When something breaks', 'An incident appears on the right. Claim it, follow the steps and resolve it once the device is back.'],
  ['No hardware? Try the demo', 'Press "Run live demo". Simulated devices start reporting, and some of them will begin to fail.'],
];

export default function Guide({ onClose }) {
  const [page, setPage] = useState(0);
  const [title, text] = PAGES[page];
  const last = page === PAGES.length - 1;

  return (
    <div className="overlay">
      <div className="guide" role="dialog" aria-modal="true" aria-label="How to use DemoReady">
        <p className="eyebrow">
          Step {page + 1} of {PAGES.length}
        </p>
        <h2>{title}</h2>
        <p>{text}</p>
        <div className="row">
          <button className="link" onClick={onClose}>
            Skip
          </button>
          {page > 0 && (
            <button className="ghost" onClick={() => setPage(page - 1)}>
              Back
            </button>
          )}
          <button onClick={() => (last ? onClose() : setPage(page + 1))}>{last ? 'Start' : 'Next'}</button>
        </div>
      </div>
    </div>
  );
}
