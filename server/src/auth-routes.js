import { Router } from 'express';
import { Team } from './models/team.js';
import { checkPassword, createToken, hashPassword } from './services/auth.js';

const router = Router();
const attempts = new Map();

// At most 20 tries per address in 15 minutes, to slow down password guessing.
function limit(req, res, next) {
  const now = Date.now();
  const entry = attempts.get(req.ip);
  if (!entry || now > entry.until) attempts.set(req.ip, { count: 1, until: now + 15 * 60 * 1000 });
  else if (++entry.count > 20) return res.status(429).json({ error: 'Too many attempts. Try later.' });
  next();
}

function credentials(req) {
  const { teamId, password } = req.body ?? {};
  const name = typeof teamId === 'string' ? teamId.trim() : '';
  const valid =
    name && name.length <= 60 && typeof password === 'string' && password.length >= 8 && password.length <= 100;
  return valid ? { name, password } : null;
}

const INVALID = { error: 'Enter a team name and a password of at least 8 characters' };

router.post('/register', limit, async (req, res) => {
  const input = credentials(req);
  if (!input) return res.status(400).json(INVALID);
  try {
    await Team.create({ name: input.name, passwordHash: hashPassword(input.password) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'That team name is taken' });
    throw error;
  }
  res.status(201).json({ teamId: input.name, token: createToken(input.name) });
});

router.post('/login', limit, async (req, res) => {
  const input = credentials(req);
  if (!input) return res.status(400).json(INVALID);
  const team = await Team.findOne({ name: input.name });
  if (!team || !checkPassword(input.password, team.passwordHash)) {
    return res.status(401).json({ error: 'Wrong team name or password' });
  }
  res.json({ teamId: team.name, token: createToken(team.name) });
});

export default router;
