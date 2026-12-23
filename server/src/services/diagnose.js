// Diagnosis rules (PROJECT.md "Diagnosis rules (starting values)").
// diagnose(heartbeats) takes one device's readings, oldest first,
// and returns { cause, evidence }.
//
// Rules are checked in this order; the first match wins:
//   1. power:    latest batteryVoltage is below 3.4 and lower than the first reading
//   2. wifi:     latest wifiSignal is below -80
//   3. restart:  uptime is lower than in the previous reading
//   4. stuck_sensor: the last 10 sensorValue readings are identical
//   5. unknown: otherwise (also for an empty list)
//
// A value is "present" only when it is a finite number
// (Number.isFinite). Missing values never satisfy a rule.
//
// evidence is the array of heartbeat objects that caused the match,
// oldest first. For unknown it is [].

const POWER_THRESHOLD_VOLTS = 3.4;
const WIFI_SIGNAL_THRESHOLD_DBM = -80;
const STUCK_WINDOW = 10;

function isPresent(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function isLowBatteryAndFalling(heartbeats) {
  const latest = heartbeats[heartbeats.length - 1];
  const first = heartbeats[0];
  if (!isPresent(latest.batteryVoltage) || !isPresent(first.batteryVoltage)) {
    return false;
  }
  return (
    latest.batteryVoltage < POWER_THRESHOLD_VOLTS &&
    latest.batteryVoltage < first.batteryVoltage
  );
}

function isWeakWifi(latest) {
  return isPresent(latest.wifiSignal) && latest.wifiSignal < WIFI_SIGNAL_THRESHOLD_DBM;
}

function isRestart(latest, previous) {
  if (!isPresent(latest.uptime) || !isPresent(previous.uptime)) {
    return false;
  }
  return latest.uptime < previous.uptime;
}

function isStuckSensor(latestN) {
  if (latestN.length < STUCK_WINDOW) {
    return false;
  }
  const first = latestN[0].sensorValue;
  return latestN.every((hb) => isPresent(hb.sensorValue) && hb.sensorValue === first);
}

export function diagnose(heartbeats) {
  if (!Array.isArray(heartbeats) || heartbeats.length === 0) {
    return { cause: 'unknown', evidence: [] };
  }

  const latest = heartbeats[heartbeats.length - 1];

  if (isLowBatteryAndFalling(heartbeats)) {
    return { cause: 'power', evidence: [heartbeats[0], latest] };
  }

  if (isWeakWifi(latest)) {
    return { cause: 'wifi', evidence: [latest] };
  }

  if (heartbeats.length >= 2 && isRestart(latest, heartbeats[heartbeats.length - 2])) {
    return { cause: 'restart', evidence: [heartbeats[heartbeats.length - 2], latest] };
  }

  const latestN = heartbeats.slice(-STUCK_WINDOW);
  if (isStuckSensor(latestN)) {
    return { cause: 'stuck_sensor', evidence: latestN };
  }

  return { cause: 'unknown', evidence: [] };
}
