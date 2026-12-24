import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPassword, createToken, hashPassword, readToken } from '../src/services/auth.js';

process.env.JWT_SECRET = 'test-secret';

test('a password matches its own hash only', () => {
  const stored = hashPassword('correct horse');
  assert.ok(checkPassword('correct horse', stored));
  assert.ok(!checkPassword('wrong horse', stored));
  assert.ok(!stored.includes('correct horse'));
});

test('a valid token gives back the team', () => {
  assert.equal(readToken(createToken('Smart Boys')), 'Smart Boys');
});

test('changed, expired and empty tokens are refused', () => {
  const token = createToken('A');
  const forged = `${Buffer.from('{"teamId":"B","expires":9999999999999}').toString('base64url')}.${token.split('.')[1]}`;
  assert.equal(readToken(forged), null);
  assert.equal(readToken(createToken('A', 0)), null);
  assert.equal(readToken(''), null);
});
