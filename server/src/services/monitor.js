import { Device, Heartbeat, Incident } from '../models/index.js';
import * as rules from './diagnose.js';

const diagnose = rules.diagnose ?? rules.default;

export const OFFLINE_AFTER_MS = Number(process.env.OFFLINE_AFTER_MS) || 90_000;
export const ACTIVE = ['open', 'claimed'];

// Runs the rules on the latest 20 readings, passed oldest first.
export async function diagnoseDevice(deviceId) {
  const latest = await Heartbeat.find({ deviceId }).sort({ receivedAt: -1 }).limit(20).lean();
  return diagnose(latest.reverse());
}

// The unique index allows only one active incident per device.
export async function openIncident(deviceId, { cause, evidence }) {
  try {
    await Incident.create({ deviceId, cause, evidence });
  } catch (error) {
    if (error.code !== 11000) throw error;
    // One is already active: fill in the cause if it was not known before.
    if (cause !== 'unknown') {
      await Incident.updateOne(
        { deviceId, status: { $in: ACTIVE }, cause: 'unknown' },
        { cause, evidence },
      );
    }
  }
}

export async function checkOfflineDevices(now = Date.now()) {
  const silent = { status: 'online', lastHeartbeatAt: { $lt: new Date(now - OFFLINE_AFTER_MS) } };
  const devices = await Device.find(silent).lean();

  for (const device of devices) {
    // Filter again so a heartbeat that has just arrived wins.
    const changed = await Device.findOneAndUpdate(
      { _id: device._id, ...silent },
      { status: 'offline' },
      { returnDocument: 'after' },
    );
    if (changed) await openIncident(device._id, await diagnoseDevice(device._id));
  }
}

export function startOfflineMonitor(intervalMs = 10_000) {
  return setInterval(() => {
    checkOfflineDevices().catch((error) => console.error('Offline check failed:', error.message));
  }, intervalMs);
}
