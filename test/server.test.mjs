import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, mockMedia } from './helpers.mjs';

test('Zehn echte WebSocket-Sitzungen: Chat, Handzeichen und gemeinsame Zustände', { timeout: 15_000 }, async t => {
  const app = await setup(t), users = [], streams = [];
  for (let i = 0; i < 10; i++) { const user = await app.join(`Person ${i}`, { host: i === 0 }); users.push(user); const stream = await app.events(user.token); streams.push(stream); assert.equal((await stream.next('snapshot')).participants.length, i + 1); }
  await app.post('chat', { text: 'Hallo <script>bleibt Text</script>' }, users[3].token);
  for (const stream of streams) assert.equal((await stream.next('chat')).name, 'Person 3');
  await app.post('state', { hand: true }, users[5].token);
  const raised = await streams[0].next('participants', s => s.participants.find(p => p.id === users[5].participant.id)?.handRaisedAt);
  assert.equal(raised.participants.length, 10); assert.ok(!JSON.stringify(raised).includes('Professor-2026'));
});
test('50-Plätze-Grenze bleibt atomar; Testziel ist zehn', { timeout: 10_000 }, async t => {
  const app = await setup(t); await app.join('Professor', { host: true });
  const all = await Promise.all(Array.from({ length: 60 }, (_, i) => app.post('join', { name: `Gast ${i}`, room: 'test' })));
  assert.equal(all.filter(r => r.status === 201).length, 49); assert.equal(all.filter(r => r.status === 409).length, 11);
  const config = await (await fetch(app.base + '/api/config')).json(); assert.equal(config.testTarget, 10); assert.equal(config.eventTransport, 'websocket');
});
test('Nur Host darf entfernen, stummschalten und Hände senken; Rollen nicht fälschbar', { timeout: 10_000 }, async t => {
  const app = await setup(t); assert.equal((await app.post('join', { name: 'Gast', room: 'test' })).status, 404);
  const host = await app.join('Prof', { host: true }), hostStream = await app.events(host.token); await hostStream.next('snapshot');
  const guest = await app.join('Anna');
  assert.equal((await app.post('join', { name: 'Falsch', room: 'test', role: 'host', hostCode: 'falscher-code' })).status, 403);
  assert.equal((await app.post('join', { name: 'Zweiter Host', room: 'test', role: 'host', hostCode: 'Professor-2026' })).status, 409);
  assert.equal((await app.post('state', { role: 'host', sharing: true }, guest.token)).data.participant.role, 'participant');
  for (const route of ['kick', 'mute', 'hand/lower']) assert.equal((await app.post(route, { id: host.participant.id }, guest.token)).status, 403);
  assert.equal((await app.post('kick', { id: host.participant.id }, host.token)).status, 400);
});
test('Einzel- und Gruppenstummschaltung; Gast darf sich selbst wieder einschalten', { timeout: 10_000 }, async t => {
  const app = await setup(t), host = await app.join('Prof', { host: true }), a = await app.join('Anna'), b = await app.join('Ben');
  const stream = await app.events(a.token); await stream.next('snapshot');
  for (const u of [a, b]) await app.post('media/token', {}, u.token);
  await app.post('state', { mic: true }, a.token);
  assert.equal((await app.post('mute', { id: a.participant.id }, host.token)).status, 200);
  assert.equal((await stream.next('control')).action, 'mute');
  assert.equal((await app.post('state', { mic: true }, a.token)).data.participant.mic, true);
  assert.equal((await app.post('mute', { id: 'all' }, host.token)).data.count, 2);
  assert.equal(app.media.calls.filter(c => c.action === 'mute').at(-1).ids.length, 2);
});
test('Host senkt Hand; Entfernen sperrt Sitzung, erneuter Beitritt ist erlaubt', { timeout: 10_000 }, async t => {
  const app = await setup(t), host = await app.join('Prof', { host: true }), guest = await app.join('Anna'), stream = await app.events(guest.token); await stream.next('snapshot');
  await app.post('state', { hand: true }, guest.token);
  assert.equal((await app.post('hand/lower', { id: guest.participant.id }, host.token)).status, 200);
  assert.equal((await stream.next('control')).action, 'lower-hand');
  assert.equal((await app.post('state', {}, guest.token)).data.participant.handRaisedAt, null);
  await app.post('media/token', {}, guest.token);
  assert.equal((await app.post('kick', { id: guest.participant.id }, host.token)).status, 200); assert.match((await stream.next('kicked')).reason, /erneut/);
  for (const route of ['state', 'chat', 'media/token', 'share/acquire']) assert.equal((await app.post(route, {}, guest.token)).status, 401);
  const again = await app.join('Anna'); assert.notEqual(again.participant.id, guest.participant.id);
});
test('Host verlässt: alle Sitzungen beendet, Medienraum gelöscht, alter Gastlink tritt nicht neu bei', { timeout: 10_000 }, async t => {
  const app = await setup(t), host = await app.join('Prof', { host: true }), guest = await app.join('Gast'), stream = await app.events(guest.token); await stream.next('snapshot');
  assert.equal((await app.post('leave', {}, host.token)).status, 200); assert.match((await stream.next('ended')).reason, /Host/);
  for (const u of [host, guest]) assert.equal((await app.post('media/token', {}, u.token)).status, 401);
  assert.equal(app.media.calls.at(-1).action, 'delete'); assert.equal((await app.post('join', { name: 'Gast', room: 'test' })).status, 404);
});
test('Kurzer Verbindungsabbruch kann wiederverbinden; verwaister Host beendet später den Raum', { timeout: 10_000 }, async t => {
  const app = await setup(t, { disconnectGraceMs: 200 }), host = await app.join('Prof', { host: true }), guest = await app.join('Gast');
  const guestStream = await app.events(guest.token); await guestStream.next('snapshot');
  const stream = await app.events(host.token); await stream.next('snapshot'); stream.close();
  await new Promise(resolve => setTimeout(resolve, 30)); const reconnected = await app.events(host.token); await reconnected.next('snapshot');
  await new Promise(resolve => setTimeout(resolve, 240)); assert.equal((await app.post('state', {}, guest.token)).status, 200);
  reconnected.close(); await new Promise(resolve => setTimeout(resolve, 260)); assert.equal((await app.post('state', {}, guest.token)).status, 401);
});
test('Medienfehler erzeugt keinen vorgetäuschten erfolgreichen Ausschluss', { timeout: 10_000 }, async t => {
  const media = mockMedia(); media.removeParticipant = async () => { throw Error('offline'); };
  const app = await setup(t, { media }), host = await app.join('Prof', { host: true }), guest = await app.join('Gast'); await app.post('media/token', {}, guest.token);
  assert.equal((await app.post('kick', { id: guest.participant.id }, host.token)).status, 502); assert.equal((await app.post('state', {}, guest.token)).status, 200);
});
test('Raumtrennung, Eingabeprüfung und lokal ausgeliefertes SDK', { timeout: 10_000 }, async t => {
  const app = await setup(t), h = await app.join('Prof', { host: true }), guest = await app.join('Gast'), other = await app.join('Anderer Prof', { host: true, room: 'anders' });
  for (const route of ['kick', 'mute', 'hand/lower']) assert.equal((await app.post(route, { id: guest.participant.id }, other.token)).status, 404);
  assert.equal((await app.post('chat', { text: 'x'.repeat(2001) }, h.token)).status, 400);
  for (const route of ['/', '/app.js', '/layout.js', '/styles.css', '/vendor/livekit-client.umd.js']) assert.equal((await fetch(app.base + route)).status, 200);
  for (const route of ['/server.mjs', '/.env']) assert.equal((await fetch(app.base + route)).status, 404);
  assert.equal((await app.post('spotlight', { id: guest.participant.id }, h.token)).status, 404);
});
