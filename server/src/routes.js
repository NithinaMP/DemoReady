import { Router } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { Device, Heartbeat, Incident } from './models/index.js';
import { ACTIVE, diagnoseDevice, openIncident } from './services/monitor.js';

const router = Router();
const hashKey = (key) => createHash('sha256').update(key).digest('hex');
const text = (value) => (typeof value === 'string' ? value.trim().slice(0, 60) : '');
const NUMBERS = ['wifiSignal', 'batteryVoltage', 'freeMemory', 'uptime', 'sensorValue'];
const CAUSES = ['wifi', 'power', 'restart', 'stuck_sensor', 'unknown'];

router.post('/devices', async (req, res) => {
  const teamId = text(req.body?.teamId);
  const name = text(req.body?.name);
  const type = req.body?.type;
  if (!teamId || !name || !['device', 'server'].includes(type)) {
    return res.status(400).json({ error: 'teamId, name and type (device or server) are required' });
  }
  // The key is returned once. Only its hash is stored.
  const key = randomBytes(24).toString('hex');
  const device = await Device.create({ teamId, name, type, secretKeyHash: hashKey(key) });
  res.status(201).json({ id: device._id, name, key });
});

router.get('/devices', async (req, res) => {
  const teamId = text(req.query.teamId);
  if (!teamId) return res.status(400).json({ error: 'teamId is required' });
  res.json(await Device.find({ teamId }).select('-secretKeyHash').sort({ name: 1 }).lean());
});

router.get('/devices/:id/heartbeats', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
  const latest = await Heartbeat.find({ deviceId: req.params.id })
    .sort({ receivedAt: -1 })
    .limit(30)
    .lean();
  res.json(latest.reverse());
});

router.post('/heartbeats', async (req, res) => {
  const key = req.get('x-device-key');
  const device = key && (await Device.findOne({ secretKeyHash: hashKey(key) }));
  if (!device) return res.status(401).json({ error: 'Unknown device key' });

  const reading = { deviceId: device._id };
  for (const field of NUMBERS) {
    const value = req.body?.[field];
    if (value === undefined) continue;
    if (!Number.isFinite(value)) return res.status(400).json({ error: `${field} must be a number` });
    reading[field] = value;
  }
  const restartReason = text(req.body?.restartReason);
  if (restartReason) reading.restartReason = restartReason;

  await Heartbeat.create(reading);
  await Device.updateOne({ _id: device._id }, { status: 'online', lastHeartbeatAt: new Date() });

  // Problems such as a stuck sensor show up while the device is still online.
  const result = await diagnoseDevice(device._id);
  if (result.cause !== 'unknown') await openIncident(device._id, result);

  res.status(201).json({ ok: true });
});

async function teamDevices(teamId) {
  return Device.find({ teamId }).select('-secretKeyHash').lean();
}

router.get('/incidents', async (req, res) => {
  const teamId = text(req.query.teamId);
  if (!teamId) return res.status(400).json({ error: 'teamId is required' });
  const devices = await teamDevices(teamId);
  const names = new Map(devices.map((d) => [String(d._id), d.name]));
  const incidents = await Incident.find({ deviceId: { $in: devices.map((d) => d._id) } })
    .sort({ openedAt: -1 })
    .limit(50)
    .lean();
  res.json(incidents.map((i) => ({ ...i, deviceName: names.get(String(i.deviceId)) })));
});

// Moves an incident to its next state only if it is still in the expected one.
async function move(req, res, from, changes) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
  const incident = await Incident.findOneAndUpdate(
    { _id: req.params.id, status: from },
    changes,
    { returnDocument: 'after' },
  );
  if (!incident) return res.status(409).json({ error: `Incident is not ${from}` });
  res.json(incident);
}

router.patch('/incidents/:id/claim', async (req, res) => {
  const name = text(req.body?.name);
  if (!name) return res.status(400).json({ error: 'Your name is required' });
  await move(req, res, 'open', { status: 'claimed', claimedBy: name, claimedAt: new Date() });
});

router.patch('/incidents/:id/resolve', async (req, res) => {
  const name = text(req.body?.name);
  const cause = req.body?.cause;
  if (!name || !CAUSES.includes(cause)) {
    return res.status(400).json({ error: 'Your name and a valid cause are required' });
  }
  const now = new Date();
  await move(req, res, 'claimed', {
    status: 'resolved',
    cause,
    resolvedBy: name,
    resolvedAt: now,
    closedAt: now,
  });
});

router.get('/readiness', async (req, res) => {
  const teamId = text(req.query.teamId);
  if (!teamId) return res.status(400).json({ error: 'teamId is required' });
  const devices = await teamDevices(teamId);
  const active = await Incident.find({
    deviceId: { $in: devices.map((d) => d._id) },
    status: { $in: ACTIVE },
  }).lean();

  const reasons = devices.length ? [] : ['No devices registered'];
  for (const device of devices) {
    if (device.status !== 'online') reasons.push(`${device.name} is offline`);
    const incident = active.find((i) => String(i.deviceId) === String(device._id));
    if (incident) reasons.push(`${device.name} has an unresolved incident (${incident.cause})`);
  }
  res.json({ ready: reasons.length === 0, reasons });
});

export default router;
