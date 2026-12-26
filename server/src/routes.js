import { Router } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { Device, Heartbeat, Incident } from './models/index.js';
import { requireTeam } from './services/auth.js';
import { ACTIVE, diagnoseDevice, openIncident } from './services/monitor.js';
import { predict } from './services/predict.js';
import { Command } from './models/command.js';
import { createCommand, nextCommand } from './services/commands.js';
import { actionFor } from './services/rescue.js';

const router = Router();
const hashKey = (key) => createHash('sha256').update(key).digest('hex');
const text = (value) => (typeof value === 'string' ? value.trim().slice(0, 60) : '');
const NUMBERS = ['wifiSignal', 'batteryVoltage', 'freeMemory', 'uptime', 'sensorValue'];
const CAUSES = ['wifi', 'power', 'restart', 'stuck_sensor', 'unknown'];

// Devices sign in with their own key, so this route comes before the team login.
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

  // The reply carries any fix the device should carry out.
  res.status(201).json({ ok: true, command: await nextCommand(device) });
});

router.use(requireTeam);

const teamDevices = (teamId) => Device.find({ teamId }).select('-secretKeyHash').sort({ name: 1 }).lean();

// Returns the device or incident only if it belongs to the logged-in team.
async function ownDevice(req) {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  return Device.findOne({ _id: req.params.id, teamId: req.teamId });
}

async function ownIncident(req) {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  const incident = await Incident.findOne({ _id: req.params.id });
  if (!incident) return null;
  const device = await Device.findOne({ _id: incident.deviceId, teamId: req.teamId });
  return device ? incident : null;
}

const notFound = (res) => res.status(404).json({ error: 'Not found' });

router.post('/devices', async (req, res) => {
  const name = text(req.body?.name);
  const type = req.body?.type;
  if (!name || !['device', 'server'].includes(type)) {
    return res.status(400).json({ error: 'name and type (device or server) are required' });
  }
  // The key is returned once. Only its hash is stored.
  const key = randomBytes(24).toString('hex');
  const device = await Device.create({ teamId: req.teamId, name, type, secretKeyHash: hashKey(key) });
  res.status(201).json({ id: device._id, name, key });
});

router.delete('/devices/:id', async (req, res) => {
  const device = await ownDevice(req);
  if (!device) return notFound(res);
  await Heartbeat.deleteMany({ deviceId: device._id });
  await Incident.deleteMany({ deviceId: device._id });
  await Command.deleteMany({ deviceId: device._id });
  await Device.deleteOne({ _id: device._id });
  res.json({ ok: true });
});

router.post('/devices/:id/commands', async (req, res) => {
  const device = await ownDevice(req);
  if (!device) return notFound(res);
  if (device.status !== 'online') return res.status(409).json({ error: 'The device is offline' });

  // The server decides the action, so a client cannot send an arbitrary command.
  const latest = await Heartbeat.find({ deviceId: device._id }).sort({ receivedAt: -1 }).limit(20).lean();
  const incidents = await Incident.find({ deviceId: device._id, status: { $in: ACTIVE } }).lean();
  const action = actionFor(predict(latest.reverse()), incidents);
  if (!action) return res.status(409).json({ error: 'There is nothing to fix remotely' });

  const command = await createCommand(device._id, action);
  if (!command) return res.status(409).json({ error: 'A fix is already in progress' });
  res.status(201).json(command);
});

router.patch('/devices/:id/autofix', async (req, res) => {
  const device = await ownDevice(req);
  if (!device) return notFound(res);
  if (typeof req.body?.on !== 'boolean') return res.status(400).json({ error: 'on must be true or false' });
  await Device.updateOne({ _id: device._id }, { autoFix: req.body.on });
  res.json({ ok: true });
});

// Groups documents by deviceId, keeping their order.
function byDevice(items) {
  const groups = new Map();
  for (const item of items) {
    const id = String(item.deviceId);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(item);
  }
  return groups;
}

// One call gives the dashboard everything. The number of queries stays the same
// however many devices a team has.
router.get('/overview', async (req, res) => {
  const devices = await teamDevices(req.teamId);
  const ids = devices.map((d) => d._id);
  const recently = new Date(Date.now() - 10 * 60_000);

  const [active, resolved, heartbeats, commands] = await Promise.all([
    Incident.find({ deviceId: { $in: ids }, status: { $in: ACTIVE } }).sort({ openedAt: -1 }).lean(),
    Incident.find({ deviceId: { $in: ids }, status: 'resolved' }).sort({ openedAt: -1 }).limit(20).lean(),
    Heartbeat.find({ deviceId: { $in: ids }, receivedAt: { $gte: recently } }).sort({ receivedAt: 1 }).lean(),
    Command.find({ deviceId: { $in: ids }, createdAt: { $gte: recently } }).sort({ createdAt: -1 }).lean(),
  ]);
  const readingsOf = byDevice(heartbeats);
  const commandsOf = byDevice(commands);
  const activeOf = byDevice(active);

  const reasons = devices.length ? [] : ['No devices registered'];
  const warnings = [];
  let healthy = 0;

  const cards = devices.map((device) => {
    const id = String(device._id);
    const readings = (readingsOf.get(id) ?? []).slice(-20);
    const incidents = activeOf.get(id) ?? [];
    const online = device.status === 'online';
    const early = online ? predict(readings) : [];

    if (!online) reasons.push(`${device.name} is offline`);
    else if (incidents.length) reasons.push(`${device.name} has an unresolved incident (${incidents[0].cause})`);
    else healthy += 1;
    warnings.push(...early.map((w) => `${device.name}: ${w.message}`));

    return {
      ...device,
      signal: readings.map((r) => r.wifiSignal).filter(Number.isFinite),
      battery: readings.at(-1)?.batteryVoltage,
      sensor: readings.at(-1)?.sensorValue,
      warnings: early,
      command: commandsOf.get(id)?.[0],
      action: online ? actionFor(early, incidents) : null,
    };
  });

  const names = new Map(devices.map((d) => [String(d._id), d.name]));
  res.json({
    devices: cards,
    incidents: [...active, ...resolved].map((i) => ({ ...i, deviceName: names.get(String(i.deviceId)) })),
    ready: reasons.length === 0,
    score: devices.length ? Math.round((healthy / devices.length) * 100) : 0,
    reasons,
    warnings,
  });
});

// The readings from five minutes before an incident to two minutes after it.
router.get('/incidents/:id/replay', async (req, res) => {
  const incident = await ownIncident(req);
  if (!incident) return notFound(res);
  const opened = new Date(incident.openedAt).getTime();
  const readings = await Heartbeat.find({
    deviceId: incident.deviceId,
    receivedAt: { $gte: new Date(opened - 5 * 60_000), $lte: new Date(opened + 2 * 60_000) },
  })
    .sort({ receivedAt: -1 })
    .limit(100)
    .lean();
  res.json({ openedAt: incident.openedAt, readings: readings.reverse() });
});

// Moves an incident to its next state only if it is still in the expected one.
async function move(req, res, from, changes) {
  if (!(await ownIncident(req))) return notFound(res);
  const incident = await Incident.findOneAndUpdate({ _id: req.params.id, status: from }, changes, {
    returnDocument: 'after',
  });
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
  // "Resolved" must mean recovered: the device has to be sending readings again.
  const incident = await ownIncident(req);
  if (!incident) return notFound(res);
  const device = await Device.findOne({ _id: incident.deviceId });
  if (device.status !== 'online') {
    return res.status(409).json({ error: 'The device is still offline' });
  }

  const now = new Date();
  await move(req, res, 'claimed', { status: 'resolved', cause, resolvedBy: name, resolvedAt: now, closedAt: now });
});

export default router;
