// A simulated fleet that runs inside the browser, so anyone can try the app without hardware.
import { api } from './api.js';

export const DEMO_PREFIX = 'Demo ';
const ROOMS = ['thermostat', 'door lock', 'air monitor', 'water pump', 'light hub', 'camera'];

function scenarioFor(index) {
  if (index % 12 === 2) return 'fading';
  if (index % 12 === 6) return 'stuck';
  if (index % 12 === 9) return 'draining';
  return 'healthy';
}

function reading(node, interval) {
  node.beat += 1;
  const over = Math.max(0, node.beat - 6);
  return {
    wifiSignal: node.scenario === 'fading' ? Math.max(-95, -55 - over * 5) : -52 - ((node.beat + node.index) % 5),
    batteryVoltage: node.scenario === 'draining' ? Math.max(3.1, 3.8 - over * 0.05) : 3.9,
    freeMemory: 180000,
    uptime: node.beat * (interval / 1000),
    restartReason: 'power_on',
    sensorValue: node.scenario === 'stuck' ? 25 : 24 + ((node.beat + node.index) % 9) / 10,
  };
}

// Returns a function that stops the fleet.
export async function startDemo(token, size, onProgress) {
  // A large fleet reports less often so that a small server can keep up.
  const interval = size > 20 ? 30_000 : 5_000;
  const nodes = [];
  for (let index = 0; index < size; index += 1) {
    const name = `${DEMO_PREFIX}${ROOMS[index % ROOMS.length]} ${index + 1}`;
    const { key } = await api('/devices', { token, method: 'POST', body: { name, type: 'device' } });
    nodes.push({ key, index, beat: 0, scenario: scenarioFor(index) });
    onProgress(index + 1);
  }

  async function send(node) {
    // Fading and draining devices eventually go silent unless they are rescued.
    if (['fading', 'draining'].includes(node.scenario) && node.beat >= 20) return;
    try {
      const res = await fetch('/api/heartbeats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-device-key': node.key },
        body: JSON.stringify(reading(node, interval)),
      });
      const { command } = await res.json();
      if (command === 'switch_hotspot' && node.scenario === 'fading') node.scenario = 'healthy';
      if (command === 'reset_sensor' && node.scenario === 'stuck') node.scenario = 'healthy';
    } catch {
      // A missed heartbeat is exactly what the app is designed to notice.
    }
  }

  // Spread the devices across the interval instead of sending all at once.
  const timers = nodes.map((node, i) => {
    const timer = { repeat: null, first: null };
    timer.first = setTimeout(() => {
      send(node);
      timer.repeat = setInterval(() => send(node), interval);
    }, (i * interval) / size);
    return timer;
  });

  return () =>
    timers.forEach((t) => {
      clearTimeout(t.first);
      clearInterval(t.repeat);
    });
}
