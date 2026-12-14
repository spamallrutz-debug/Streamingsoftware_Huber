import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.mjs';
async function participants(t, options) {
  const app = await setup(t, options), host = await app.join('Prof', { host: true }), a = await app.join('Anna'), b = await app.join('Ben');
  for (const user of [host, a, b]) { const stream = await app.events(user.token); await stream.next('snapshot'); user.events = stream; await app.post('media/token', {}, user.token); }
  return { app, host, a, b };
}
const acquire = async (app, user) => { const result = await app.post('share/acquire', {}, user.token); assert.equal(result.status, 200, result.data.error); return result.data.lease; };
test('Genau eine Freigabe: Gast ersetzt Gast, alte Freigabe kann neue nicht beenden', { timeout: 10_000 }, async t => {
  const { app, a, b } = await participants(t); const first = await acquire(app, a); await app.post('share/commit', { lease: first }, a.token);
  const second = await acquire(app, b); const command = await a.events.next('control', c => c.action === 'stop-share'); assert.equal(command.lease, first);
  assert.equal((await app.post('share/release', { lease: first }, a.token)).status, 409);
  assert.equal((await app.post('share/commit', { lease: second }, b.token)).status, 200);
  const snapshot = await a.events.next('participants', p => p.share?.active && p.share.id === b.participant.id);
  assert.equal(snapshot.participants.filter(p => p.sharing).length, 1); assert.equal(snapshot.participants.find(p => p.id === a.participant.id).sharing, false);
});
test('Host-Freigabe ist geschützt; Host kann Gäste ablösen', { timeout: 10_000 }, async t => {
  const { app, host, a, b } = await participants(t); const guestLease = await acquire(app, a); await app.post('share/commit', { lease: guestLease }, a.token);
  const hostLease = await acquire(app, host); await app.post('share/commit', { lease: hostLease }, host.token);
  for (const user of [a, b]) assert.equal((await app.post('share/acquire', {}, user.token)).status, 409);
  assert.equal((await app.post('share/release', { lease: hostLease }, host.token)).status, 200); assert.equal((await app.post('share/acquire', {}, b.token)).status, 200);
});
test('Gleichzeitige Anfragen: nur die neueste Berechtigung kann bestätigt werden', { timeout: 10_000 }, async t => {
  const { app, a, b } = await participants(t);
  const [one, two] = await Promise.all([app.post('share/acquire', {}, a.token), app.post('share/acquire', {}, b.token)]); assert.equal(one.status, 200); assert.equal(two.status, 200);
  const commits = await Promise.all([app.post('share/commit', { lease: one.data.lease }, a.token), app.post('share/commit', { lease: two.data.lease }, b.token)]);
  assert.equal(commits.filter(c => c.status === 200).length, 1); assert.equal(commits.filter(c => c.status === 409).length, 1);
});
test('Nicht gestartete Freigabe läuft ab; Sharing kann nicht per Statusfeld gefälscht werden', { timeout: 10_000 }, async t => {
  const { app, a } = await participants(t, { shareTimeoutMs: 50 }); const lease = await acquire(app, a);
  assert.equal((await app.post('state', { sharing: true }, a.token)).data.participant.sharing, false);
  await new Promise(resolve => setTimeout(resolve, 120)); assert.equal((await app.post('share/commit', { lease }, a.token)).status, 409);
});
test('Keine Freigabe nach Meetingende oder ohne Medienverbindung', { timeout: 10_000 }, async t => {
  const app = await setup(t), host = await app.join('Prof', { host: true }), guest = await app.join('Gast');
  assert.equal((await app.post('share/acquire', {}, guest.token)).status, 409);
  await app.post('leave', {}, host.token); assert.equal((await app.post('share/commit', { lease: 'old' }, guest.token)).status, 401);
});
