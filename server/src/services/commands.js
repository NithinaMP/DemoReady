import { Heartbeat, Incident } from '../models/index.js';
import { Command } from '../models/command.js';
import { actionFor, checkCommand } from './rescue.js';
import { ACTIVE } from './monitor.js';
import { predict } from './predict.js';

const UNFINISHED = ['pending', 'sent'];
const AUTO_GAP_MS = 2 * 60_000;
const CAUSE = { switch_hotspot: 'wifi', reset_sensor: 'stuck_sensor' };

async function recent(deviceId) {
  const latest = await Heartbeat.find({ deviceId }).sort({ receivedAt: -1 }).limit(20).lean();
  return latest.reverse();
}

// Returns null if a command is already in progress.
export async function createCommand(deviceId, action) {
  try {
    return await Command.create({ deviceId, action });
  } catch (error) {
    if (error.code === 11000) return null;
    throw error;
  }
}

// Marks an unfinished command as worked or failed when the readings show it.
export async function settle(command, now = Date.now()) {
  const result = checkCommand(command, await recent(command.deviceId), now);
  if (result === 'waiting') return;
  const finishedAt = new Date(now);
  await Command.updateOne({ _id: command._id }, { status: result, finishedAt });
  if (result === 'worked') {
    await Incident.updateOne(
      { deviceId: command.deviceId, cause: CAUSE[command.action], status: { $in: ACTIVE } },
      { status: 'resolved', resolvedBy: 'Remote Rescue', resolvedAt: finishedAt, closedAt: finishedAt },
    );
  }
}

export async function settleAll(now = Date.now()) {
  const unfinished = await Command.find({ status: { $in: UNFINISHED } }).lean();
  for (const command of unfinished) await settle(command, now);
}

async function autoFix(device) {
  const warnings = predict(await recent(device._id));
  const incidents = await Incident.find({ deviceId: device._id, status: { $in: ACTIVE } }).lean();
  const action = actionFor(warnings, incidents);
  if (!action) return;
  const [last] = await Command.find({ deviceId: device._id }).sort({ createdAt: -1 }).limit(1).lean();
  if (last && Date.now() - new Date(last.createdAt).getTime() < AUTO_GAP_MS) return;
  await createCommand(device._id, action);
}

// Called on each heartbeat. Returns the action the device should carry out, if any.
export async function nextCommand(device) {
  const current = await Command.findOne({ deviceId: device._id, status: { $in: UNFINISHED } });
  if (current) await settle(current);
  if (device.autoFix) await autoFix(device);
  const command = await Command.findOneAndUpdate(
    { deviceId: device._id, status: 'pending' },
    { status: 'sent', sentAt: new Date() },
    { returnDocument: 'after' },
  );
  return command?.action ?? null;
}
