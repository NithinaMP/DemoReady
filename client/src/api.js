export async function api(path, { token, method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || 'Cannot reach the server');
    error.status = res.status;
    throw error;
  }
  return data;
}

export const CAUSES = {
  wifi: 'Wi-Fi problem',
  power: 'Power problem',
  restart: 'Device restarting',
  stuck_sensor: 'Sensor stuck',
  unknown: 'Cause unknown',
};
