// Pretends to be an IoT device.
// Usage: node simulator.js <device-key> [scenario]
const [key, start = 'normal'] = process.argv.slice(2);
let scenario = start;
const SCENARIOS = ['normal', 'weak-wifi', 'low-battery', 'restart', 'stuck', 'dying'];

if (!key || !SCENARIOS.includes(scenario)) {
  console.log(`Usage: node simulator.js <device-key> [${SCENARIOS.join('|')}]`);
  process.exit(1);
}

const url = process.env.API_URL || 'http://localhost:5000/api/heartbeats';
const interval = Number(process.env.INTERVAL_MS) || 5000;
let count = 0;
let uptime = 0;

async function send() {
  count += 1;
  uptime += interval / 1000;
  if (scenario === 'restart' && count % 5 === 0) uptime = 1;

  // "dying" is healthy for a while, loses signal gradually, then goes silent.
  const fading = scenario === 'weak-wifi' ? count : scenario === 'dying' ? Math.max(0, count - 6) : 0;

  const reading = {
    wifiSignal: fading ? Math.max(-95, -60 - fading * 5) : -55 - (count % 4),
    batteryVoltage: scenario === 'low-battery' ? Math.max(3, 3.7 - count * 0.08) : 3.9,
    freeMemory: 180000,
    uptime,
    restartReason: 'power_on',
    sensorValue: scenario === 'stuck' ? 25 : 25 + (count % 7) / 10,
  };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-device-key': key },
      body: JSON.stringify(reading),
    });
    const { command } = await res.json();
    if (command) {
      // A real device would act on this in its firmware.
      console.log(`>>> Received command: ${command}`);
      if (command === 'switch_hotspot' && ['weak-wifi', 'dying'].includes(scenario)) scenario = 'normal';
      if (command === 'reset_sensor' && scenario === 'stuck') scenario = 'normal';
    }
    console.log(`#${count} ${res.status}  signal ${reading.wifiSignal} dBm  battery ${reading.batteryVoltage.toFixed(2)} V`);
  } catch (error) {
    console.log(`#${count} could not reach the server: ${error.message}`);
  }

  if (scenario === 'dying' && count >= 20) {
    console.log('The device has stopped. Watch the dashboard.');
    process.exit(0);
  }
}

send();
setInterval(send, interval);
