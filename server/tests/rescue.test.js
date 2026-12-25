import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actionFor, checkCommand } from '../src/services/rescue.js';

const readings = (field, values) => values.map((v, i) => ({ receivedAt: new Date((i + 1) * 1000), [field]: v }));
const sent = (action) => ({ action, createdAt: new Date(0), sentAt: new Date(0) });

test('offers a fix only for problems that can be fixed remotely', () => {
  assert.equal(actionFor([{ field: 'wifiSignal' }], []), 'switch_hotspot');
  assert.equal(actionFor([], [{ cause: 'stuck_sensor' }]), 'reset_sensor');
  assert.equal(actionFor([], [{ cause: 'power' }]), null);
});

test('a hotspot switch works when three later readings are strong', () => {
  assert.equal(checkCommand(sent('switch_hotspot'), readings('wifiSignal', [-55, -56, -57]), 5000), 'worked');
});

test('a sensor reset works when the value changes again', () => {
  assert.equal(checkCommand(sent('reset_sensor'), readings('sensorValue', [25, 25.1, 25.2]), 5000), 'worked');
});

test('waits first, then fails, when the problem stays or the device goes silent', () => {
  const weak = readings('wifiSignal', [-85, -86, -87]);
  assert.equal(checkCommand(sent('switch_hotspot'), weak, 5000), 'waiting');
  assert.equal(checkCommand(sent('switch_hotspot'), weak, 60_000), 'failed');
  assert.equal(checkCommand(sent('reset_sensor'), [], 60_000), 'failed');
});
