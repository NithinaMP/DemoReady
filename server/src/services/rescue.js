// Pure rules for Remote Rescue: which fix to offer, and whether it worked.
export const TIMEOUT_MS = 60_000;

const WORKED = {
  switch_hotspot: (r) => r.every((x) => x.wifiSignal > -70),
  reset_sensor: (r) => r.every((x) => Number.isFinite(x.sensorValue)) && new Set(r.map((x) => x.sensorValue)).size > 1,
};

export function actionFor(warnings, activeIncidents) {
  if (warnings.some((w) => w.field === 'wifiSignal') || activeIncidents.some((i) => i.cause === 'wifi')) {
    return 'switch_hotspot';
  }
  if (activeIncidents.some((i) => i.cause === 'stuck_sensor')) return 'reset_sensor';
  return null;
}

// Readings are oldest first. Returns "worked", "failed" or "waiting".
export function checkCommand(command, readings, now = Date.now()) {
  if (command.sentAt) {
    const sent = new Date(command.sentAt).getTime();
    const after = readings.filter((r) => new Date(r.receivedAt).getTime() > sent).slice(-3);
    if (after.length === 3 && WORKED[command.action](after)) return 'worked';
  }
  const started = new Date(command.sentAt ?? command.createdAt).getTime();
  return now - started >= TIMEOUT_MS ? 'failed' : 'waiting';
}
