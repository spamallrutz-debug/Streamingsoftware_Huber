import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { WebSocket } from 'ws';
import { createPrototypeServer } from '../server.mjs';
import { readConfiguration } from '../config.mjs';
import { mockMedia } from './helpers.mjs';

const origin = 'https://seminarraum.example';
const credentials = () => ({ username: 'test-fixture', password: randomBytes(24).toString('base64url'), origin, secure: true });
const basic = access => 'Basic ' + Buffer.from(`${access.username}:${access.password}`).toString('base64');
const environment = () => ({ NODE_ENV: 'production', RENDER_EXTERNAL_URL: origin, TEST_ACCESS_USER: 'tester', TEST_ACCESS_PASSWORD: randomBytes(24).toString('hex'), LIVEKIT_API_URL: 'https://fixture.livekit.cloud', LIVEKIT_PUBLIC_URL: 'wss://fixture.livekit.cloud', LIVEKIT_API_KEY: 'test-api-key', LIVEKIT_API_SECRET: randomBytes(24).toString('hex') });

async function fixture(t, options = {}) {
  const access = options.access || credentials(), media = options.media || mockMedia();
  const server = createPrototypeServer({ access, media, ...options }); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`, sockets = [];
  t.after(async () => { sockets.forEach(s => s.terminate()); await server.shutdown(); });
  const login = async () => {
    const response = await fetch(base, { headers: { Authorization: basic(access) } }); assert.equal(response.status, 200);
    return response.headers.get('set-cookie').split(';')[0];
  };
  const post = (route, data, cookie, token, siteOrigin = origin) => fetch(`${base}/api/${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: siteOrigin, ...(cookie ? { Cookie: cookie } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(data) });
  const socket = (token, headers) => { const ws = new WebSocket(base.replace('http:', 'ws:') + '/api/events?token=' + token, { headers }); sockets.push(ws); ws.on('error', () => {}); return ws; };
  const rejectedSocket = async (token, headers) => {
    const ws = socket(token, headers);
    const [, response] = await once(ws, 'unexpected-response'); const status = response.statusCode; response.resume(); ws.terminate(); return status;
  };
  return { access, server, media, base, login, post, socket, rejectedSocket };
}

test('Lokale Entwicklungswerte bleiben erhalten; dynamischer Port und HOST werden übernommen', () => {
  const config = readConfiguration({}); assert.equal(config.port, 3000); assert.equal(config.host, '0.0.0.0'); assert.equal(config.access, null); assert.equal(config.media.publicUrl, 'ws://localhost:7880');
  const custom = readConfiguration({ PORT: '10000', HOST: '127.0.0.1', MAX_PARTICIPANTS: '10' }); assert.equal(custom.port, 10000); assert.equal(custom.maxParticipants, 10); assert.equal(custom.host, '127.0.0.1');
});

test('Render-Konfiguration verwendet die externe HTTPS-Origin ohne lokale Medien-Defaults', () => {
  const env = environment(); delete env.NODE_ENV; env.RENDER = 'true'; env.PORT = '10000';
  const config = readConfiguration(env); assert.equal(config.production, true); assert.equal(config.port, 10000); assert.equal(config.access.secure, true); assert.equal(config.access.origin, origin);
});

test('Produktion verweigert fehlenden Testschutz, Entwicklungs-Schlüssel und falsche Origins/Medien-URLs', () => {
  const env = environment(); assert.doesNotThrow(() => readConfiguration(env));
  for (const [field, value] of [['TEST_ACCESS_PASSWORD', ''], ['TEST_ACCESS_PASSWORD', 'zu-kurz'], ['LIVEKIT_API_KEY', 'devkey'], ['LIVEKIT_API_SECRET', 'secret'], ['LIVEKIT_PUBLIC_URL', 'ws://localhost:7880'], ['LIVEKIT_API_URL', 'http://127.0.0.1:7880'], ['RENDER_EXTERNAL_URL', 'http://seminarraum.example'], ['PUBLIC_ORIGIN', 'https://seminarraum.example/pfad'], ['PORT', '0'], ['PORT', '3.5'], ['MAX_PARTICIPANTS', '51']]) {
    assert.throws(() => readConfiguration({ ...env, [field]: value }), undefined, field);
  }
  for (const field of ['LIVEKIT_API_URL', 'LIVEKIT_PUBLIC_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET', 'RENDER_EXTERNAL_URL']) { const copy = { ...env }; delete copy[field]; assert.throws(() => readConfiguration(copy), undefined, field); }
});

test('Alle Seiten, Bibliotheken und APIs sind geschützt; nur der minimale Healthcheck ist öffentlich', async t => {
  const app = await fixture(t);
  for (const route of ['/', '/app.js', '/styles.css', '/vendor/livekit-client.umd.js', '/api/config', '/.env', '/package.json']) {
    const res = await fetch(app.base + route); assert.equal(res.status, 401, route); assert.match(res.headers.get('www-authenticate'), /^Basic /); assert.equal(res.headers.get('cache-control'), 'private, no-store');
  }
  const res = await fetch(app.base + '/health'); assert.deepEqual(await res.json(), { ok: true, version: '0.3.0' });
});

test('Signiertes Secure-HttpOnly-Cookie erlaubt bestehende Bearer-API-Sitzungen ohne Schlüssel im Frontend', async t => {
  const app = await fixture(t);
  const response = await fetch(app.base, { headers: { Authorization: basic(app.access) } });
  const setCookie = response.headers.get('set-cookie'); assert.match(setCookie, /__Host-seminarraum-test=/); assert.match(setCookie, /HttpOnly/); assert.match(setCookie, /SameSite=Strict/); assert.match(setCookie, /; Secure/);
  const html = await response.text(); assert.ok(!html.includes(app.access.password));
  const cookie = setCookie.split(';')[0];
  const joined = await app.post('join', { name: 'Host', room: 'geschuetzt', role: 'host', hostCode: 'test-code-123' }, cookie); assert.equal(joined.status, 201); const host = await joined.json();
  assert.equal((await app.post('state', { hand: true }, cookie, host.token)).status, 200);
  assert.equal((await app.post('state', {}, null, host.token)).status, 401);
  const config = await fetch(app.base + '/api/config', { headers: { Cookie: cookie } }); assert.equal(config.status, 200); assert.ok(!(await config.text()).includes(app.access.password));
  for (const route of ['/app.js', '/vendor/livekit-client.umd.js']) { const res = await fetch(app.base + route, { headers: { Cookie: cookie } }); assert.equal(res.status, 200); assert.equal(res.headers.get('cache-control'), 'private, no-store'); }
});

test('Manipulierte oder abgelaufene Cookies und Cookies nach Passwortwechsel werden abgewiesen', async t => {
  let clock = Date.now(); const access = { ...credentials(), now: () => clock }; const app = await fixture(t, { access });
  const cookie = await app.login(); const get = c => fetch(app.base, { headers: { Cookie: c } });
  const last = cookie.at(-1), tampered = cookie.slice(0, -1) + (last === 'a' ? 'b' : 'a'); assert.equal((await get(tampered)).status, 401);
  clock += 12 * 60 * 60 * 1000 + 1; assert.equal((await get(cookie)).status, 401);
  const other = await fixture(t, { access: { ...credentials(), username: access.username } }); assert.equal((await fetch(other.base, { headers: { Cookie: cookie } })).status, 401);
});

test('Cross-Origin- und Cross-Site-POSTs werden auch mit gültigem Testzugang abgewiesen', async t => {
  const app = await fixture(t), cookie = await app.login();
  assert.equal((await app.post('join', {}, cookie, null, 'https://fremd.example')).status, 403);
  const noOrigin = await fetch(app.base + '/api/join', { method: 'POST', headers: { Cookie: cookie }, body: '{}' }); assert.equal(noOrigin.status, 403);
  const cross = await fetch(app.base, { headers: { Cookie: cookie, 'Sec-Fetch-Site': 'cross-site' } }); assert.equal(cross.status, 403); assert.equal(cross.headers.get('access-control-allow-origin'), null);
  const options = await fetch(app.base + '/api/join', { method: 'OPTIONS', headers: { Origin: 'https://fremd.example' } }); assert.equal(options.status, 403);
});

test('WebSocket-Upgrade verlangt zusätzlich zum Raumtoken ein gültiges Cookie und die eigene Origin', async t => {
  const app = await fixture(t), cookie = await app.login();
  const host = await (await app.post('join', { name: 'Host', room: 'ws-test', role: 'host', hostCode: 'test-code-123' }, cookie)).json();
  assert.equal(await app.rejectedSocket(host.token, { Origin: origin }), 401);
  assert.equal(await app.rejectedSocket(host.token, { Cookie: cookie, Origin: 'https://fremd.example' }), 403);
  assert.equal(await app.rejectedSocket(host.token, { Cookie: cookie }), 403);
  const ws = app.socket(host.token, { Cookie: cookie, Origin: origin }); const message = once(ws, 'message'); await once(ws, 'open');
  assert.equal(JSON.parse((await message)[0].toString()).event, 'snapshot');
});

test('Fehlversuche werden begrenzt; vorhandene gültige Cookies bleiben benutzbar', async t => {
  let clock = Date.now(); const app = await fixture(t, { access: { ...credentials(), maxFailures: 2, now: () => clock } }); const cookie = await app.login();
  const wrong = () => fetch(app.base, { headers: { Authorization: 'Basic ' + Buffer.from('falsch:falsch').toString('base64') } });
  assert.equal((await wrong()).status, 401); assert.equal((await wrong()).status, 401); const limit = await wrong(); assert.equal(limit.status, 429); assert.equal(limit.headers.get('retry-after'), '60');
  assert.equal((await fetch(app.base, { headers: { Cookie: cookie } })).status, 200);
  clock += 60_001; assert.equal((await wrong()).status, 401);
});

test('Reguläres Herunterfahren beendet ein Meeting und bereinigt den Medienraum; mehrfaches Stoppen ist sicher', async t => {
  const app = await fixture(t), cookie = await app.login();
  const host = await (await app.post('join', { name: 'Host', room: 'shutdown', role: 'host', hostCode: 'test-code-123' }, cookie)).json();
  const ws = app.socket(host.token, { Cookie: cookie, Origin: origin }); await once(ws, 'open');
  const ended = new Promise(resolve => ws.on('message', raw => { const event = JSON.parse(raw); if (event.event === 'ended') resolve(event.data); }));
  await Promise.all([app.server.shutdown(), app.server.shutdown()]); assert.match((await ended).reason, /Server/); assert.ok(app.media.calls.some(call => call.action === 'delete'));
});

test('Herunterfahren bleibt auch bei hängender Medienbereinigung zeitlich begrenzt', async t => {
  const media = mockMedia(); media.deleteRoom = () => new Promise(() => {});
  const app = await fixture(t, { media, shutdownGraceMs: 20 }), cookie = await app.login();
  await app.post('join', { name: 'Host', room: 'shutdown-timeout', role: 'host', hostCode: 'test-code-123' }, cookie);
  const before = Date.now(); await app.server.shutdown(); assert.ok(Date.now() - before < 1000);
});
