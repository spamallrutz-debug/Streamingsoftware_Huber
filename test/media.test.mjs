import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { TokenVerifier } from 'livekit-server-sdk';
import { createMediaService } from '../media-service.mjs';

test('Echte SDK-Anfragen: Raumlimit 50, private Admin-Schlüssel, kurze Teilnehmer-Token und RemoveParticipant', { timeout: 10_000 }, async t => {
  const calls = [];
  const server = http.createServer(async (req, res) => {
    let body = ''; for await (const chunk of req) body += chunk;
    calls.push({ route: req.url, body: JSON.parse(body), authorization: req.headers.authorization });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(req.url.endsWith('/CreateRoom') ? JSON.stringify({ sid: 'RM_test', name: 'kurs', maxParticipants: 50 }) : '{}');
  });
  server.listen(0, '127.0.0.1'); await once(server, 'listening'); t.after(() => new Promise(resolve => server.close(resolve)));
  const apiKey = 'test-key', apiSecret = 'test-secret-with-more-than-thirty-two-characters';
  const media = createMediaService({ apiUrl: `http://127.0.0.1:${server.address().port}`, publicUrl: 'wss://medien.example.org', apiKey, apiSecret });
  const result = await media.issueToken('kurs', 'person-id', 'Professor', 50);
  const payload = await new TokenVerifier(apiKey, apiSecret).verify(result.token);
  assert.equal(result.url, 'wss://medien.example.org'); assert.equal(payload.sub, 'person-id'); assert.equal(payload.video.room, 'kurs');
  assert.equal(payload.video.roomJoin, true); assert.ok(!payload.video.roomAdmin); assert.equal(payload.video.canPublishData, false); assert.ok(payload.exp - payload.nbf <= 120);
  assert.equal(calls[0].body.maxParticipants, 50); assert.ok(calls[0].authorization.startsWith('Bearer '));
  // Re-ensure on later requests: an empty SFU room might have expired meanwhile.
  await media.issueToken('kurs', 'zweite-person', 'Gast', 50); assert.equal(calls.filter(c => c.route.endsWith('/CreateRoom')).length, 2);
  await media.removeParticipant('kurs', 'person-id'); assert.equal(calls.at(-1).body.identity, 'person-id');
  await media.deleteRoom('kurs'); assert.ok(calls.at(-1).route.endsWith('/DeleteRoom'));
});

test('SDK setzt Freigabequellen und schaltet ausschließlich die angeforderten Mikrofon-/Bildschirmspuren stumm', { timeout: 10_000 }, async t => {
  const calls = [];
  const tracks = [{ sid: 'mic', source: 'MICROPHONE', type: 'AUDIO' }, { sid: 'cam', source: 'CAMERA', type: 'VIDEO' }, { sid: 'screen', source: 'SCREEN_SHARE', type: 'VIDEO' }, { sid: 'sound', source: 'SCREEN_SHARE_AUDIO', type: 'AUDIO' }];
  const server = http.createServer(async (req, res) => {
    let body = ''; for await (const chunk of req) body += chunk; const data = JSON.parse(body); calls.push({ route: req.url, data });
    const person = { sid: 'PA_test', identity: 'gast', tracks };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(req.url.endsWith('/ListParticipants') ? { participants: [person] } : req.url.endsWith('/GetParticipant') || req.url.endsWith('/UpdateParticipant') ? person : req.url.endsWith('/CreateRoom') ? { name: 'kurs', sid: 'RM_test' } : {}));
  });
  server.listen(0, '127.0.0.1'); await once(server, 'listening'); t.after(() => new Promise(resolve => server.close(resolve)));
  const key = 'key-test', secret = 'long-test-secret-that-has-more-than-thirty-two-characters';
  const media = createMediaService({ apiUrl: `http://127.0.0.1:${server.address().port}`, publicUrl: 'wss://example.livekit.cloud', apiKey: key, apiSecret: secret });
  const initial = await media.issueToken('kurs', 'gast', 'Gast', 50), verifier = new TokenVerifier(key, secret);
  assert.deepEqual((await verifier.verify(initial.token)).video.canPublishSources, ['camera', 'microphone']);
  await media.allowScreen('kurs', 'gast', true);
  assert.deepEqual(calls.at(-1).data.permission.canPublishSources, ['CAMERA', 'MICROPHONE', 'SCREEN_SHARE', 'SCREEN_SHARE_AUDIO']);
  await media.muteMicrophones('kurs', ['gast']);
  assert.deepEqual(calls.filter(c => c.route.endsWith('/MutePublishedTrack')).map(c => c.data.trackSid), ['mic']);
  calls.length = 0; await media.stopScreen('kurs', 'gast');
  assert.deepEqual(calls.find(c => c.route.endsWith('/UpdateParticipant')).data.permission.canPublishSources, ['CAMERA', 'MICROPHONE']);
  assert.deepEqual(calls.filter(c => c.route.endsWith('/MutePublishedTrack')).map(c => c.data.trackSid).sort(), ['screen', 'sound']);
});
