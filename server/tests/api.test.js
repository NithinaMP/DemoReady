// Integration tests against a real MongoDB. They run only when MONGODB_TEST_URI is set.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import '../src/models/index.js';
import { checkOfflineDevices } from '../src/services/monitor.js';

const uri = process.env.MONGODB_TEST_URI;
process.env.JWT_SECRET = 'test-secret';
let server;
let base;

async function call(method, path, body, headers = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
}

const register = async (teamId) => {
  const res = await call('POST', '/auth/register', { teamId, password: 'password123' });
  return { Authorization: `Bearer ${res.data.token}` };
};

before(async () => {
  if (!uri) return;
  await mongoose.connect(uri);
  // These tests erase the database, so refuse anything not named for testing.
  assert.match(mongoose.connection.name, /test/i);
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}/api`;
});

after(async () => {
  server?.close();
  if (uri) await mongoose.disconnect();
});

test('a silent device opens one incident, which is claimed and resolved', { skip: !uri }, async () => {
  const auth = await register('alpha');
  const { data: device } = await call('POST', '/devices', { name: 'esp32', type: 'device' }, auth);
  const beat = await call('POST', '/heartbeats', { wifiSignal: -60, uptime: 5 }, { 'x-device-key': device.key });
  assert.equal(beat.status, 201);
  assert.equal((await call('GET', '/overview', null, auth)).data.ready, true);

  await checkOfflineDevices(Date.now() + 100_000);
  await checkOfflineDevices(Date.now() + 100_000);
  const { data } = await call('GET', '/overview', null, auth);
  assert.equal(data.incidents.length, 1);
  assert.equal(data.ready, false);

  const id = data.incidents[0]._id;
  const resolve = { name: 'Tintu', cause: 'unknown' };
  assert.equal((await call('PATCH', `/incidents/${id}/resolve`, resolve, auth)).status, 409);
  assert.equal((await call('PATCH', `/incidents/${id}/claim`, { name: 'Tintu' }, auth)).status, 200);
  // Still offline, so it cannot be resolved yet.
  assert.equal((await call('PATCH', `/incidents/${id}/resolve`, resolve, auth)).status, 409);
  await call('POST', '/heartbeats', { wifiSignal: -60, uptime: 10 }, { 'x-device-key': device.key });
  assert.equal((await call('PATCH', `/incidents/${id}/resolve`, resolve, auth)).status, 200);
  assert.equal((await call('GET', `/incidents/${id}/replay`, null, auth)).data.readings.length, 2);

  const other = await register('bravo');
  assert.equal((await call('GET', `/incidents/${id}/replay`, null, other)).status, 404);
  assert.equal((await call('DELETE', `/devices/${device.id}`, null, other)).status, 404);
});

test('requests without a login or with bad input are refused', { skip: !uri }, async () => {
  assert.equal((await call('GET', '/overview')).status, 401);
  assert.equal((await call('POST', '/heartbeats', {})).status, 401);
  assert.equal((await call('POST', '/auth/register', { teamId: 'x', password: 'short' })).status, 400);
});
