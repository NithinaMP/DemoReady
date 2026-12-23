import test from 'node:test';
import assert from 'node:assert/strict';
import { diagnose } from '../src/services/diagnose.js';

// Helpers ---------------------------------------------------------------

const base = (over = {}) => ({
  wifiSignal: -60,
  batteryVoltage: 3.9,
  uptime: 100,
  restartReason: 'power_on',
  freeMemory: 50000,
  sensorValue: 22,
  receivedAt: new Date('2025-01-01T00:00:00Z'),
  ...over
});

// Power -------------------------------------------------------------------

test('power: matches when latest batteryVoltage is below 3.4 and lower than the first', () => {
  const heartbeats = [
    base({ batteryVoltage: 3.8 }),
    base({ batteryVoltage: 3.6 }),
    base({ batteryVoltage: 3.3 })
  ];
  const { cause, evidence } = diagnose(heartbeats);
  assert.equal(cause, 'power');
  // Evidence contains the readings that caused the match: first and latest.
  assert.equal(evidence.length, 2);
  assert.equal(evidence[0].batteryVoltage, 3.8);
  assert.equal(evidence[1].batteryVoltage, 3.3);
});

test('power: does not match when the battery is low but not falling', () => {
  const heartbeats = [
    base({ batteryVoltage: 3.3 }),
    base({ batteryVoltage: 3.3 })
  ];
  assert.equal(diagnose(heartbeats).cause, 'unknown');
});

test('power: does not match when the battery is falling but not below 3.4', () => {
  const heartbeats = [
    base({ batteryVoltage: 3.9 }),
    base({ batteryVoltage: 3.5 })
  ];
  assert.equal(diagnose(heartbeats).cause, 'unknown');
});

test('power: does not match when batteryVoltage is missing', () => {
  const heartbeats = [
    base({ batteryVoltage: undefined }),
    base({ batteryVoltage: undefined })
  ];
  assert.equal(diagnose(heartbeats).cause, 'unknown');
});

// Wi-Fi -------------------------------------------------------------------

test('wifi: matches when latest wifiSignal is below -80', () => {
  const heartbeats = [
    base({ wifiSignal: -70 }),
    base({ wifiSignal: -85 })
  ];
  const { cause, evidence } = diagnose(heartbeats);
  assert.equal(cause, 'wifi');
  assert.equal(evidence.length, 1);
  assert.equal(evidence[0].wifiSignal, -85);
});

test('wifi: does not match when latest wifiSignal is exactly -80', () => {
  const heartbeats = [base({ wifiSignal: -75 }), base({ wifiSignal: -80 })];
  assert.equal(diagnose(heartbeats).cause, 'unknown');
});

test('wifi: does not match when wifiSignal is missing', () => {
  const heartbeats = [base({ wifiSignal: undefined }), base({ wifiSignal: undefined })];
  assert.equal(diagnose(heartbeats).cause, 'unknown');
});

// Restart -----------------------------------------------------------------

test('restart: matches when uptime goes back to a lower value', () => {
  const heartbeats = [
    base({ uptime: 100 }),
    base({ uptime: 200 }),
    base({ uptime: 50 })
  ];
  const { cause, evidence } = diagnose(heartbeats);
  assert.equal(cause, 'restart');
  assert.equal(evidence.length, 2);
  assert.equal(evidence[0].uptime, 200);
  assert.equal(evidence[1].uptime, 50);
});

test('restart: does not match when uptime is rising', () => {
  const heartbeats = [
    base({ uptime: 100 }),
    base({ uptime: 150 })
  ];
  assert.equal(diagnose(heartbeats).cause, 'unknown');
});

test('restart: does not match when uptime is missing in either reading', () => {
  const heartbeats = [
    base({ uptime: undefined }),
    base({ uptime: 100 })
  ];
  assert.equal(diagnose(heartbeats).cause, 'unknown');
});

// Stuck sensor --------------------------------------------------------------

test('stuck_sensor: matches when the last 10 sensorValue readings are identical', () => {
  const heartbeats = Array.from({ length: 12 }, (_, i) =>
    base({ sensorValue: 7, receivedAt: new Date(Date.parse('2025-01-01T00:00:00Z') + i * 30000) })
  );
  const { cause, evidence } = diagnose(heartbeats);
  assert.equal(cause, 'stuck_sensor');
  // Evidence: exactly the last 10 readings, oldest first.
  assert.equal(evidence.length, 10);
  assert.deepEqual(
    evidence.map((hb) => hb.sensorValue),
    Array(10).fill(7)
  );
});

test('stuck_sensor: does not match when only 9 identical readings', () => {
  const heartbeats = Array.from({ length: 9 }, () => base({ sensorValue: 7 }));
  assert.equal(diagnose(heartbeats).cause, 'unknown');
});

test('stuck_sensor: does not match when one of the last 10 differs', () => {
  const heartbeats = Array.from({ length: 10 }, (_, i) =>
    base({ sensorValue: i === 5 ? 8 : 7 })
  );
  assert.equal(diagnose(heartbeats).cause, 'unknown');
});

test('stuck_sensor: does not match when sensorValue is missing', () => {
  const heartbeats = Array.from({ length: 10 }, (_, i) =>
    base({ sensorValue: i === 9 ? undefined : 7 })
  );
  assert.equal(diagnose(heartbeats).cause, 'unknown');
});

// Rule order ---------------------------------------------------------------

test('rules are checked in order: power before wifi', () => {
  const heartbeats = [
    base({ batteryVoltage: 3.9, wifiSignal: -85 }),
    base({ batteryVoltage: 3.3, wifiSignal: -85 })
  ];
  // Both power and wifi would match; power wins.
  const { cause } = diagnose(heartbeats);
  assert.equal(cause, 'power');
});

test('wifi is checked before restart', () => {
  const heartbeats = [
    base({ wifiSignal: -85, uptime: 200 }),
    base({ wifiSignal: -85, uptime: 50 })
  ];
  const { cause } = diagnose(heartbeats);
  assert.equal(cause, 'wifi');
});

test('restart is checked before stuck_sensor', () => {
  const heartbeats = Array.from({ length: 10 }, (_, i) =>
    base({ sensorValue: 7, uptime: i === 9 ? 3 : 100 })
  );
  const { cause } = diagnose(heartbeats);
  assert.equal(cause, 'restart');
});

// Empty list -----------------------------------------------------------------

test('empty list returns unknown with empty evidence', () => {
  const result = diagnose([]);
  assert.equal(result.cause, 'unknown');
  assert.deepEqual(result.evidence, []);
});

test('single reading returns unknown', () => {
  assert.equal(diagnose([base()]).cause, 'unknown');
});
