import { test } from 'node:test';
import assert from 'node:assert/strict';
import { predict } from '../src/services/predict.js';

const series = (field, values) => values.map((v, i) => ({ receivedAt: new Date(i * 5000), [field]: v }));

test('warns before fading Wi-Fi crosses the limit', () => {
  const [warning] = predict(series('wifiSignal', [-55, -60, -65, -70]));
  assert.equal(warning.field, 'wifiSignal');
  assert.equal(warning.seconds, 10);
});

test('warns about a draining battery', () => {
  assert.equal(predict(series('batteryVoltage', [3.8, 3.72, 3.64, 3.56]))[0].field, 'batteryVoltage');
});

test('stays quiet for steady, noisy, improving or short data', () => {
  assert.deepEqual(predict(series('wifiSignal', [-55, -55, -55, -55])), []);
  assert.deepEqual(predict(series('wifiSignal', [-55, -58, -55, -57])), []);
  assert.deepEqual(predict(series('wifiSignal', [-75, -70, -65, -60])), []);
  assert.deepEqual(predict(series('wifiSignal', [-55, -70])), []);
});

test('leaves values already past the limit to the diagnosis rules', () => {
  assert.deepEqual(predict(series('wifiSignal', [-70, -76, -82, -88])), []);
});
