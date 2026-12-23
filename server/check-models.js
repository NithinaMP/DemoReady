import { Device, Heartbeat, Incident } from './src/models/index.js';

for (const [name, model] of Object.entries({ Device, Heartbeat, Incident })) {
  console.log(name, JSON.stringify(model.schema.indexes()));
}

const deviceId = '000000000000000000000000';

const bad = new Heartbeat({ deviceId, wifiSignal: 10, batteryVoltage: 9 });
const badError = bad.validateSync();
console.log('Bad values rejected:', Object.keys(badError?.errors ?? {}).join(', ') || 'NONE');

const good = new Heartbeat({ deviceId, wifiSignal: -75, batteryVoltage: 3.7 });
const goodError = good.validateSync();
console.log('Good values:', goodError ? Object.keys(goodError.errors).join(', ') : 'accepted');