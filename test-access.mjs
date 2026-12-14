import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const digest = value => createHash('sha256').update(value).digest();
const equal = (a, b) => timingSafeEqual(digest(a), digest(b));

// HTTP Basic supplies the initial browser prompt. An independent signed cookie is
// essential: existing meeting API calls already use Authorization: Bearer ... .
export function createTestAccess({ username, password, origin = null, secure = false, now = Date.now, maxFailures = 30 } = {}) {
  if (!username || username.includes(':') || !password || password.length < 16) throw new Error('Ein gültiger Testbenutzer und mindestens 16 Passwortzeichen werden benötigt.');
  const name = secure ? '__Host-seminarraum-test' : 'seminarraum_test';
  const signingKey = digest(`seminarraum-test-cookie\0${username}\0${password}`);
  const failures = new Map(), windowMs = 60_000, lifetimeMs = 12 * 60 * 60 * 1000;
  const signature = payload => createHmac('sha256', signingKey).update(payload).digest('base64url');
  const validCookie = req => {
    const cookie = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(name + '='))?.slice(name.length + 1);
    if (!cookie || cookie.length > 512) return false;
    const pieces = cookie.split('.'); if (pieces.length !== 2 || !equal(signature(pieces[0]), pieces[1])) return false;
    try { const data = JSON.parse(Buffer.from(pieces[0], 'base64url').toString('utf8')); return Number.isSafeInteger(data.exp) && data.exp > now() && data.exp <= now() + lifetimeMs; }
    catch { return false; }
  };
  const validBasic = req => {
    const value = req.headers.authorization || ''; if (!/^Basic [A-Za-z0-9+/]+=*$/i.test(value) || value.length > 4096) return false;
    const credentials = Buffer.from(value.slice(6), 'base64').toString('utf8');
    return equal(credentials, `${username}:${password}`);
  };
  const allowedOrigin = (req, upgrade = false) => {
    if (req.headers['sec-fetch-site'] === 'cross-site') return false;
    if (!origin) return true;
    const supplied = req.headers.origin;
    if (supplied !== undefined) return supplied === origin;
    return !upgrade && ['GET', 'HEAD'].includes(req.method);
  };
  const stateFor = req => {
    // Do not trust arbitrary client-provided X-Forwarded-For values.
    const id = req.socket.remoteAddress || 'unknown'; let state = failures.get(id);
    if (!state || state.until <= now()) { state = { count: 0, until: now() + windowMs }; failures.set(id, state); }
    if (failures.size > 1000) for (const [key, value] of failures) { if (value.until <= now() || failures.size > 1000) failures.delete(key); }
    return state;
  };
  const status = (req, upgrade = false) => {
    if (!allowedOrigin(req, upgrade)) return 403;
    if (validCookie(req)) return 200;
    const state = stateFor(req); if (state.count >= maxFailures) return 429;
    if (validBasic(req)) { state.count = 0; return 200; }
    state.count++; return 401;
  };
  return {
    status,
    authorize(req, res) {
      const code = status(req);
      res.setHeader('Cache-Control', 'private, no-store');
      if (code !== 200) {
        if (code === 401) res.setHeader('WWW-Authenticate', 'Basic realm="Seminarraum Testzugang", charset="UTF-8"');
        if (code === 429) res.setHeader('Retry-After', '60');
        res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: code === 403 ? 'Dieser Zugriff ist nur von der eigenen Website erlaubt.' : code === 429 ? 'Zu viele fehlgeschlagene Zugriffe. Bitte eine Minute warten.' : 'Ein Testzugang wird benötigt.' }));
        return false;
      }
      if (validBasic(req)) {
        const payload = Buffer.from(JSON.stringify({ exp: now() + lifetimeMs, nonce: randomBytes(16).toString('hex') })).toString('base64url');
        res.setHeader('Set-Cookie', `${name}=${payload}.${signature(payload)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${lifetimeMs / 1000}${secure ? '; Secure' : ''}`);
      }
      return true;
    },
  };
}
