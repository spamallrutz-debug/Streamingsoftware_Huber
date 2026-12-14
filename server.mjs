import http from 'node:http';
import { randomUUID, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import { createMediaService } from './media-service.mjs';
import { readConfiguration } from './config.mjs';
import { createTestAccess } from './test-access.mjs';

export const VERSION = '0.3.0';
const publicDirectory = fileURLToPath(new URL('./public/', import.meta.url));
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ...['app.js', 'layout.js'].map(name => ['/' + name, [name, 'text/javascript; charset=utf-8']]),
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']], ['/favicon.svg', ['favicon.svg', 'image/svg+xml']],
]);
export function createPrototypeServer({ maxParticipants = 50, disconnectGraceMs = 20_000, shareTimeoutMs = 30_000, media = null, access = null, shutdownGraceMs = 10_000 } = {}) {
  if (!Number.isInteger(maxParticipants) || maxParticipants < 2 || maxParticipants > 50) throw new Error('Das Raumlimit muss zwischen 2 und 50 liegen.');
  const rooms = new Map(), sessions = new Map(), timers = new Set();
  const gate = access ? createTestAccess(access) : null;
  let stopping = false, shutdownPromise;
  const fail = (status, message) => Object.assign(new Error(message), { status });
  const defer = (fn, delay) => {
    const timer = setTimeout(() => { timers.delete(timer); fn(); }, delay); timer.unref(); timers.add(timer); return timer;
  };
  const clearTimer = timer => { clearTimeout(timer); timers.delete(timer); };
  const visible = member => ({ id: member.id, name: member.name, role: member.room.hostId === member.id ? 'host' : 'participant', joinedAt: member.joinedAt, mic: member.mic, camera: member.camera, sharing: member.sharing, handRaisedAt: member.handRaisedAt });
  const emit = (member, event, data) => { if (member.socket?.readyState === WebSocket.OPEN) member.socket.send(JSON.stringify({ event, data })); };
  const broadcast = (room, event, data) => { if (!room.ended) for (const member of room.members.values()) emit(member, event, data); };
  const snapshot = room => ({ participants: [...room.members.values()].filter(m => m.connected).map(visible), share: room.share ? { id: room.share.id, active: room.share.active } : null });
  const presence = room => broadcast(room, 'participants', snapshot(room));
  const lock = (room, fn) => {
    const task = room.queue.catch(() => {}).then(() => { if (room.ended) throw fail(410, 'Das Meeting ist beendet.'); return fn(); });
    room.queue = task; return task;
  };
  const checkSession = member => { if (!sessions.has(member.token) || member.removing) throw fail(401, 'Die Sitzung ist beendet.'); };
  const requireHost = member => { checkSession(member); if (member.room.hostId !== member.id) throw fail(403, 'Diese Funktion ist nur für den Host verfügbar.'); };
  const removeMedia = async member => { if (media && member.mediaIssued) await media.removeParticipant(member.room.mediaName, member.id); };
  const detach = member => {
    clearTimer(member.timer); sessions.delete(member.token); member.room.members.delete(member.id); member.connected = false;
    if (member.room.share?.id === member.id) { clearTimer(member.room.share.timer); member.room.share = null; }
    member.socket?.close(1000, 'Sitzung beendet');
  };
  const endRoom = async (room, reason) => {
    if (room.ended) return;
    broadcast(room, 'ended', { reason }); room.ended = true; clearTimer(room.share?.timer); room.share = null;
    for (const member of [...room.members.values()]) detach(member);
    rooms.delete(room.slug);
    if (media) await media.deleteRoom(room.mediaName);
  };
  const expire = member => {
    if (!sessions.has(member.token)) return;
    if (member.room.hostId === member.id) endRoom(member.room, 'Der Host hat die Verbindung verloren. Das Meeting wurde beendet.').catch(() => {});
    else { detach(member); presence(member.room); removeMedia(member).catch(() => {}); }
  };
  const stopShare = async (room, share, reason) => {
    const owner = room.members.get(share.id);
    if (media && owner?.mediaIssued) { try { await media.stopScreen(room.mediaName, owner.id); } catch { throw fail(502, 'Die bisherige Bildschirmfreigabe konnte nicht beendet werden. Bitte erneut versuchen.'); } }
    clearTimer(share.timer);
    if (owner) { owner.sharing = false; emit(owner, 'control', { action: 'stop-share', lease: share.lease, reason }); }
    if (room.share?.lease === share.lease) room.share = null;
  };
  const json = (res, status, value) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value)); };
  const body = async req => {
    let text = ''; for await (const chunk of req) { text += chunk; if (Buffer.byteLength(text) > 65_536) throw fail(413, 'Die Nachricht ist zu groß.'); }
    let value; try { value = JSON.parse(text || '{}'); } catch { throw fail(400, 'Ungültiges JSON.'); }
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw fail(400, 'Ein JSON-Objekt wird benötigt.'); return value;
  };
  const server = http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), display-capture=(self)');
    if (access?.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    let url; try { url = new URL(req.url, 'http://localhost'); } catch { return json(res, 400, { error: 'Ungültige Adresse.' }); }
    try {
      if (stopping) return json(res, 503, { error: 'Der Server wird neu gestartet. Bitte anschließend erneut beitreten.' });
      if (req.method === 'GET' && url.pathname === '/health') return json(res, 200, { ok: true, version: VERSION });
      if (gate && !gate.authorize(req, res)) return;
      if (req.method === 'GET' && url.pathname === '/api/config') return json(res, 200, { version: VERSION, maxParticipants, testTarget: 10, eventTransport: 'websocket', mediaMode: 'sfu', mediaConfigured: Boolean(media) });
      if (req.method === 'POST' && url.pathname === '/api/join') {
        const data = await body(req), name = typeof data.name === 'string' ? data.name.trim() : '', slug = typeof data.room === 'string' ? data.room.trim().toLowerCase() : '';
        const asHost = data.role === 'host', hostCode = typeof data.hostCode === 'string' ? data.hostCode : '';
        if (!name || name.length > 40) throw fail(400, 'Bitte einen Namen mit höchstens 40 Zeichen eingeben.');
        if (!/^[a-z0-9][a-z0-9-]{0,47}$/.test(slug)) throw fail(400, 'Der Raumname darf a–z, Zahlen und Bindestriche enthalten.');
        if (asHost && (hostCode.length < 8 || hostCode.length > 100)) throw fail(400, 'Bitte einen Host-Code mit 8 bis 100 Zeichen eingeben.');
        let room = rooms.get(slug);
        if (!room) {
          if (!asHost) throw fail(404, 'Der Host muss diesen Raum zuerst öffnen.');
          const salt = randomBytes(16); room = { slug, mediaName: `${slug}-${randomUUID()}`, salt, hostHash: scryptSync(hostCode, salt, 32), hostId: null, members: new Map(), messages: [], share: null, ended: false, queue: Promise.resolve() }; rooms.set(slug, room);
        } else if (asHost) {
          if (!timingSafeEqual(room.hostHash, scryptSync(hostCode, room.salt, 32))) throw fail(403, 'Der Host-Code stimmt nicht.');
          const old = room.members.get(room.hostId);
          if (old?.connected) throw fail(409, 'Der Host ist bereits verbunden. Bitte zuerst die bestehende Host-Sitzung verlassen.');
          if (old) { detach(old); removeMedia(old).catch(() => {}); }
        }
        if (room.members.size >= maxParticipants) throw fail(409, `Dieser Raum erlaubt insgesamt ${maxParticipants} Personen inklusive Host.`);
        const member = { id: randomUUID(), token: randomUUID(), room, name, joinedAt: Date.now(), mic: false, camera: false, sharing: false, handRaisedAt: null, connected: false, socket: null, timer: null, mediaIssued: false, removing: false };
        room.members.set(member.id, member); sessions.set(member.token, member); if (asHost) room.hostId = member.id;
        member.timer = defer(() => expire(member), disconnectGraceMs); presence(room);
        return json(res, 201, { token: member.token, participant: visible(member), room: slug });
      }
      if (url.pathname.startsWith('/api/')) {
        const token = req.headers.authorization?.replace(/^Bearer /, ''), member = sessions.get(token); if (!member) throw fail(401, 'Die Sitzung ist beendet. Bitte erneut beitreten.');
        checkSession(member); if (req.method !== 'POST') throw fail(404, 'Nicht gefunden.'); const data = await body(req);
        if (url.pathname === '/api/leave') {
          if (member.room.hostId === member.id) {
            try { await endRoom(member.room, 'Der Host hat das Meeting beendet.'); } catch { throw fail(502, 'Der Raum wurde geschlossen, aber die Medienbereinigung ist fehlgeschlagen.'); }
          } else { detach(member); presence(member.room); removeMedia(member).catch(() => {}); }
          return json(res, 200, { ok: true });
        }
        if (url.pathname === '/api/media/token') {
          if (!media) throw fail(503, 'Der Medienserver ist noch nicht eingerichtet.');
          let result; try { result = await media.issueToken(member.room.mediaName, member.id, member.name, maxParticipants, { screen: member.room.share?.id === member.id }); }
          catch { throw fail(503, 'Der Medienserver ist nicht erreichbar. Prüfe den lokalen Medienserver bzw. die LiveKit-Einstellungen.'); }
          checkSession(member); member.mediaIssued = true; return json(res, 200, result);
        }
        if (url.pathname === '/api/kick') return await lock(member.room, async () => {
          requireHost(member); const target = member.room.members.get(data.id);
          if (!target) throw fail(404, 'Diese Person ist nicht mehr im Raum.'); if (target.id === member.id) throw fail(400, 'Zum eigenen Verlassen bitte „Meeting beenden“ verwenden.');
          target.removing = true; try { await removeMedia(target); } catch { target.removing = false; throw fail(502, 'Die Medienverbindung konnte nicht beendet werden.'); }
          emit(target, 'kicked', { reason: 'Du wurdest vom Host entfernt. Du kannst erneut beitreten.' }); detach(target); presence(member.room); return json(res, 200, { ok: true });
        });
        if (url.pathname === '/api/mute') return await lock(member.room, async () => {
          requireHost(member);
          const targets = data.id === 'all' ? [...member.room.members.values()].filter(m => m.id !== member.id) : [member.room.members.get(data.id)];
          if (!targets[0] && data.id !== 'all') throw fail(404, 'Diese Person ist nicht im Raum.');
          const ids = targets.filter(m => m.mediaIssued).map(m => m.id); let failed = [];
          if (ids.length) {
            if (!media) throw fail(503, 'Der Medienserver ist nicht eingerichtet.');
            try { failed = await media.muteMicrophones(member.room.mediaName, ids); } catch { throw fail(502, 'Die Mikrofone konnten nicht stummgeschaltet werden.'); }
          }
          for (const target of targets) if (!failed.includes(target.id)) { target.mic = false; emit(target, 'control', { action: 'mute' }); }
          presence(member.room); return json(res, failed.length ? 502 : 200, { ok: !failed.length, failed, error: failed.length ? 'Einige Mikrofone konnten nicht stummgeschaltet werden.' : undefined, count: targets.length - failed.length });
        });
        if (url.pathname === '/api/hand/lower') {
          requireHost(member); const target = member.room.members.get(data.id); if (!target) throw fail(404, 'Diese Person ist nicht im Raum.');
          target.handRaisedAt = null; emit(target, 'control', { action: 'lower-hand' }); presence(member.room); return json(res, 200, { ok: true });
        }
        if (url.pathname === '/api/share/acquire') return await lock(member.room, async () => {
          checkSession(member); const room = member.room;
          if (!media || !member.mediaIssued) throw fail(409, 'Bitte zuerst Audio und Video verbinden.');
          if (room.share?.id === room.hostId && room.share.id !== member.id) throw fail(409, 'Die Bildschirmfreigabe des Hosts kann nicht ersetzt werden.');
          if (room.share) await stopShare(room, room.share, 'Deine Freigabe wurde durch eine neue Freigabe ersetzt.');
          try { await media.allowScreen(room.mediaName, member.id, true); }
          catch { presence(room); throw fail(502, 'Die Bildschirmfreigabe konnte nicht freigegeben werden.'); }
          checkSession(member);
          const share = { id: member.id, lease: randomUUID(), active: false, timer: null }; room.share = share;
          share.timer = defer(() => lock(room, async () => { if (room.share?.lease === share.lease) { try { await stopShare(room, share, 'Die Freigabe wurde nicht rechtzeitig gestartet.'); } finally { if (room.share?.lease === share.lease) { room.share = null; member.sharing = false; emit(member, 'control', { action: 'stop-share', lease: share.lease, reason: 'Die Freigabe ist abgelaufen.' }); } presence(room); } } }).catch(() => {}), shareTimeoutMs);
          presence(room); return json(res, 200, { lease: share.lease });
        });
        if (url.pathname === '/api/share/commit' || url.pathname === '/api/share/release') return await lock(member.room, async () => {
          checkSession(member); const room = member.room, share = room.share;
          if (!share || share.id !== member.id || share.lease !== data.lease) throw fail(409, 'Diese Bildschirmfreigabe ist nicht mehr aktiv.');
          if (url.pathname.endsWith('/commit')) { clearTimer(share.timer); share.active = true; member.sharing = true; }
          else await stopShare(room, share, 'Bildschirmfreigabe beendet.');
          presence(room); return json(res, 200, { ok: true });
        });
        if (url.pathname === '/api/state') {
          for (const field of ['mic', 'camera']) if (typeof data[field] === 'boolean') member[field] = data[field];
          if (typeof data.hand === 'boolean') member.handRaisedAt = data.hand ? (member.handRaisedAt || Date.now()) : null;
          presence(member.room); return json(res, 200, { participant: visible(member) });
        }
        if (url.pathname === '/api/chat') {
          const text = typeof data.text === 'string' ? data.text.trim() : ''; if (!text || text.length > 2000) throw fail(400, 'Bitte eine Nachricht mit 1 bis 2000 Zeichen eingeben.');
          const message = { id: randomUUID(), senderId: member.id, name: member.name, text, time: Date.now() }; member.room.messages.push(message); if (member.room.messages.length > 100) member.room.messages.shift();
          broadcast(member.room, 'chat', message); return json(res, 201, { ok: true });
        }
        throw fail(404, 'Nicht gefunden.');
      }
      if (req.method === 'GET' && url.pathname === '/vendor/livekit-client.umd.js') {
        const sdk = await readFile(new URL('./node_modules/livekit-client/dist/livekit-client.umd.js', import.meta.url)); res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': gate ? 'private, no-store' : 'public, max-age=3600' }); return res.end(sdk);
      }
      if (req.method === 'GET' && files.has(url.pathname)) { const [filename, type] = files.get(url.pathname); res.writeHead(200, { 'Content-Type': type, 'Cache-Control': gate ? 'private, no-store' : 'no-cache' }); return res.end(await readFile(path.join(publicDirectory, filename))); }
      json(res, 404, { error: 'Nicht gefunden.' });
    } catch (error) { if (!res.headersSent) json(res, error.status || 500, { error: error.status ? error.message : 'Ein Serverfehler ist aufgetreten.' }); else res.end(); }
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  server.on('upgrade', (req, socket, head) => {
    const reject = code => socket.end(`HTTP/1.1 ${code} ${code === 403 ? 'Forbidden' : code === 429 ? 'Too Many Requests' : code === 503 ? 'Service Unavailable' : 'Unauthorized'}\r\nConnection: close\r\n\r\n`);
    if (stopping) return reject(503);
    if (gate) { const status = gate.status(req, true); if (status !== 200) return reject(status); }
    let url; try { url = new URL(req.url, 'http://localhost'); } catch { return reject(401); }
    const member = sessions.get(url.searchParams.get('token'));
    if (url.pathname !== '/api/events' || !member || member.removing) { socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n'); return; }
    wss.handleUpgrade(req, socket, head, ws => {
      clearTimer(member.timer); const old = member.socket; member.socket = ws; member.connected = true; old?.close(1000, 'Neu verbunden');
      emit(member, 'snapshot', { ...snapshot(member.room), messages: member.room.messages }); presence(member.room);
      ws.alive = true; ws.on('pong', () => { ws.alive = true; });
      ws.on('error', () => {});
      ws.on('close', () => { if (member.socket !== ws || !sessions.has(member.token)) return; member.socket = null; member.connected = false; presence(member.room); member.timer = defer(() => expire(member), disconnectGraceMs); });
    });
  });
  const heartbeat = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) ws.terminate(); else { ws.alive = false; ws.ping(); } } }, 15_000); heartbeat.unref();
  server.on('close', () => { clearInterval(heartbeat); for (const timer of timers) clearTimeout(timer); });
  server.shutdown = () => {
    if (shutdownPromise) return shutdownPromise;
    stopping = true;
    shutdownPromise = (async () => {
      // Best effort, bounded cleanup. No meeting state is persisted or logged.
      let timeout;
      const cleanup = Promise.allSettled([...rooms.values()].map(room => endRoom(room, 'Der Server wird neu gestartet. Bitte anschließend erneut beitreten.')));
      try { await Promise.race([cleanup, new Promise(resolve => { timeout = setTimeout(resolve, shutdownGraceMs); })]); }
      finally { clearTimeout(timeout); }
      for (const ws of wss.clients) ws.terminate();
      wss.close(); server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
    })();
    return shutdownPromise;
  };
  return server;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const config = readConfiguration();
    const media = createMediaService(config.media);
    const server = createPrototypeServer({ maxParticipants: config.maxParticipants, media, access: config.access });
    server.on('error', () => { console.error('Serverstart fehlgeschlagen. PORT, HOST und laufende Instanzen prüfen.'); process.exitCode = 1; });
    server.listen(config.port, config.host, () => console.log(`Seminarraum V03 bereit auf Port ${config.port}; Testzugang ${config.access ? 'geschützt' : 'lokal ohne vorgeschaltete Anmeldung'}.`));
    for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => { await server.shutdown(); process.exit(0); });
  } catch (error) { console.error(`Konfiguration ungültig: ${error.message}`); process.exitCode = 1; }
}
