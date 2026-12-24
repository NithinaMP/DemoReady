import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const DAY = 24 * 60 * 60 * 1000;

function safeEqual(a, b) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

// Passwords are stored as salt:hash using scrypt, which is deliberately slow.
export function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

export function checkPassword(password, stored) {
  const [salt] = stored.split(':');
  return safeEqual(hashPassword(password, salt), stored);
}

const sign = (data) => createHmac('sha256', process.env.JWT_SECRET).update(data).digest('base64url');

// A signed token: the server can tell if anyone has changed it.
export function createToken(teamId, now = Date.now()) {
  const data = Buffer.from(JSON.stringify({ teamId, expires: now + DAY })).toString('base64url');
  return `${data}.${sign(data)}`;
}

export function readToken(token, now = Date.now()) {
  const [data, signature] = String(token).split('.');
  if (!data || !signature || !safeEqual(signature, sign(data))) return null;
  const { teamId, expires } = JSON.parse(Buffer.from(data, 'base64url').toString());
  return expires > now ? teamId : null;
}

export function requireTeam(req, res, next) {
  const teamId = readToken((req.get('authorization') || '').replace('Bearer ', ''));
  if (!teamId) return res.status(401).json({ error: 'Please log in again' });
  req.teamId = teamId;
  next();
}
