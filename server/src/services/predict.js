// Early warning: fit a straight line to recent readings and estimate when it crosses a limit.
const LIMITS = [
  { field: 'wifiSignal', limit: -80, minDrop: 8, label: 'Wi-Fi signal is fading' },
  { field: 'batteryVoltage', limit: 3.4, minDrop: 0.1, label: 'Battery is draining' },
];
const WINDOW = 8;
const HORIZON_SECONDS = 600;

// Least-squares slope: how much y changes per second.
export function slope(points) {
  const n = points.length;
  const meanX = points.reduce((sum, p) => sum + p.x, 0) / n;
  const meanY = points.reduce((sum, p) => sum + p.y, 0) / n;
  const top = points.reduce((sum, p) => sum + (p.x - meanX) * (p.y - meanY), 0);
  const bottom = points.reduce((sum, p) => sum + (p.x - meanX) ** 2, 0);
  return bottom ? top / bottom : 0;
}

// Readings are oldest first. Returns a list of { field, message, seconds }.
export function predict(readings) {
  return LIMITS.flatMap(({ field, limit, minDrop, label }) => {
    const points = readings
      .filter((r) => Number.isFinite(r[field]))
      .slice(-WINDOW)
      .map((r) => ({ x: new Date(r.receivedAt).getTime() / 1000, y: r[field] }));
    if (points.length < 4) return [];

    const rate = slope(points);
    const current = points.at(-1).y;
    const fall = -rate * (points.at(-1).x - points[0].x);
    // Ignore small wobbles, and values that have already crossed the limit.
    if (fall < minDrop || current <= limit) return [];

    const seconds = Math.round((current - limit) / -rate);
    if (seconds > HORIZON_SECONDS) return [];
    return [{ field, seconds, message: `${label}: may fail in about ${Math.max(1, Math.round(seconds / 60))} min` }];
  });
}
