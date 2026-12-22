import { useEffect, useState } from 'react';

export default function App() {
  const [status, setStatus] = useState('Checking...');

  useEffect(() => {
    fetch('/api/health')
      .then((res) => {
        if (!res.ok) throw new Error('Request failed');
        return res.json();
      })
      .then((data) => setStatus(`Server: ${data.server}, Database: ${data.database}`))
      .catch(() => setStatus('Cannot reach the server'));
  }, []);

  return (
    <main>
      <h1>DemoReady</h1>
      <p>{status}</p>
    </main>
  );
}