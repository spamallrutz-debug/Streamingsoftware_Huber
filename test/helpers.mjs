import assert from 'node:assert/strict';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { createPrototypeServer } from '../server.mjs';
export const mockMedia = () => ({
  calls: [],
  async issueToken(room, identity, name, cap, options) { this.calls.push({ action: 'token', room, identity, cap, options }); return { url: 'wss://example.livekit.cloud', token: 'test-token' }; },
  async allowScreen(room, identity, allowed) { this.calls.push({ action: 'allow', room, identity, allowed }); },
  async stopScreen(room, identity) { this.calls.push({ action: 'stop', room, identity }); },
  async muteMicrophones(room, ids) { this.calls.push({ action: 'mute', room, ids }); return []; },
  async removeParticipant(room, identity) { this.calls.push({ action: 'remove', room, identity }); },
  async deleteRoom(room) { this.calls.push({ action: 'delete', room }); },
});
export async function setup(t, options = {}) {
  const media = options.media === undefined ? mockMedia() : options.media;
  const server = createPrototypeServer({ ...options, media }); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`, sockets = [];
  t.after(async () => { sockets.forEach(s => s.terminate()); await server.shutdown(); });
  const post = async (route, data = {}, token) => {
    const response = await fetch(`${base}/api/${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(data), signal: AbortSignal.timeout(4000) });
    return { status: response.status, data: await response.json() };
  };
  const join = async (name, { room = 'test', host = false, code = 'Professor-2026' } = {}) => {
    const result = await post('join', { name, room, role: host ? 'host' : 'participant', hostCode: host ? code : undefined }); assert.equal(result.status, 201, result.data.error); return result.data;
  };
  const events = async token => {
    const socket = new WebSocket(base.replace('http:', 'ws:') + '/api/events?token=' + token); sockets.push(socket);
    const queue = [], waiters = [];
    socket.on('message', raw => {
      const message = JSON.parse(raw.toString()), index = waiters.findIndex(w => w.type === message.event && w.test(message.data));
      if (index >= 0) { const waiter = waiters.splice(index, 1)[0]; clearTimeout(waiter.timer); waiter.resolve(message.data); }
      else queue.push(message);
    });
    socket.on('error', () => {}); await once(socket, 'open');
    const next = (type, test = () => true) => {
      const index = queue.findIndex(m => m.event === type && test(m.data)); if (index >= 0) return Promise.resolve(queue.splice(index, 1)[0].data);
      return new Promise((resolve, reject) => { const waiter = { type, test, resolve }; waiter.timer = setTimeout(() => { const i = waiters.indexOf(waiter); if (i >= 0) waiters.splice(i, 1); reject(new Error('Ereignis fehlt: ' + type)); }, 2000); waiters.push(waiter); });
    };
    return { next, close: () => socket.terminate(), socket };
  };
  return { base, post, join, events, media };
}
