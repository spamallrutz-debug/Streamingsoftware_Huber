// Runtime configuration only. No credentials are written to files or logs here.
function address(value, label, protocols) {
  let url;
  try { url = new URL(value); } catch { throw new Error(`${label}: eine gültige Adresse wird benötigt.`); }
  if (!protocols.includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error(`${label}: reine ${protocols.join(' / ')}-Adresse ohne Pfad oder Zugangsdaten verwenden.`);
  }
  return url;
}
const local = host => ['localhost', '127.0.0.1', '[::1]', '0.0.0.0'].includes(host);
export function readConfiguration(env = process.env) {
  const production = env.NODE_ENV === 'production' || env.RENDER === 'true';
  const port = Number(env.PORT || 3000), maxParticipants = Number(env.MAX_PARTICIPANTS || 50);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT muss eine ganze Zahl zwischen 1 und 65535 sein.');
  if (!Number.isInteger(maxParticipants) || maxParticipants < 2 || maxParticipants > 50) throw new Error('MAX_PARTICIPANTS muss zwischen 2 und 50 liegen.');
  const username = env.TEST_ACCESS_USER || '', password = env.TEST_ACCESS_PASSWORD || '';
  if ((username || password || production) && (!username || username.includes(':') || /[\r\n]/.test(username) || password.length < 16 || password.length > 512 || /[\r\n]/.test(password))) {
    throw new Error('Geschützter Testzugang: TEST_ACCESS_USER und ein TEST_ACCESS_PASSWORD mit 16 bis 512 Zeichen werden benötigt.');
  }
  const originValue = env.PUBLIC_ORIGIN || env.RENDER_EXTERNAL_URL || '';
  const origin = originValue ? address(originValue, 'PUBLIC_ORIGIN', production ? ['https:'] : ['http:', 'https:']) : null;
  if (production && (!origin || local(origin.hostname))) throw new Error('Für Produktion PUBLIC_ORIGIN als öffentliche HTTPS-Adresse setzen; Render setzt RENDER_EXTERNAL_URL automatisch.');
  const apiUrl = address(env.LIVEKIT_API_URL || (production ? '' : 'http://127.0.0.1:7880'), 'LIVEKIT_API_URL', production ? ['https:'] : ['http:', 'https:']);
  const publicUrl = address(env.LIVEKIT_PUBLIC_URL || (production ? '' : 'ws://localhost:7880'), 'LIVEKIT_PUBLIC_URL', production ? ['wss:'] : ['ws:', 'wss:']);
  const apiKey = env.LIVEKIT_API_KEY || (production ? '' : 'devkey');
  const apiSecret = env.LIVEKIT_API_SECRET || (production ? '' : 'secret');
  if (production && (local(apiUrl.hostname) || local(publicUrl.hostname) || apiKey.length < 8 || apiSecret.length < 8 || apiKey === 'devkey' || apiSecret === 'secret')) {
    throw new Error('Für Produktion erreichbare LiveKit-Adressen und eigene LIVEKIT_API_KEY / LIVEKIT_API_SECRET setzen; lokale Entwicklungswerte sind nicht erlaubt.');
  }
  return {
    production, port, host: env.HOST || '0.0.0.0', maxParticipants,
    media: { apiUrl: apiUrl.origin, publicUrl: publicUrl.origin, apiKey, apiSecret },
    access: username ? { username, password, origin: origin?.origin || null, secure: origin?.protocol === 'https:' } : null,
  };
}
