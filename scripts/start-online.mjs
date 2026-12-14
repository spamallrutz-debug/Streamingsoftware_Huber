import { spawn, execFile } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const children = [];
let stopping = false;
function stop(code = 0) {
  if (stopping) return; stopping = true;
  for (const child of children) child.kill();
  process.exitCode = code;
  setTimeout(() => process.exit(code), 300).unref();
}
try {
  try { process.loadEnvFile(path.join(root, '.env')); } catch { throw new Error('Bitte zuerst EINRICHTEN-ONLINE.cmd ausfuehren.'); }
  const mediaUrl = new URL(process.env.LIVEKIT_PUBLIC_URL || '');
  if (mediaUrl.protocol !== 'wss:' || ['localhost', '127.0.0.1'].includes(mediaUrl.hostname)) throw new Error('Fuer den Online-Test fehlt eine erreichbare wss://-Adresse. Bitte EINRICHTEN-ONLINE.cmd ausfuehren.');
  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Ungueltiger PORT in .env.');
  const occupied = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(1000) }).then(() => true).catch(() => false);
  if (occupied) throw new Error(`Port ${port} ist bereits belegt. Alte Seminarraum-Fenster bitte mit Strg+C schliessen.`);
  const executable = path.join(root, 'runtime', process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared');
  if (!existsSync(executable)) throw new Error('Der Testtunnel fehlt. Bitte das vollstaendige Windows-Paket entpacken.');
  console.log('Seminarraum V03 - Online-Test\nDieses Fenster waehrend des Meetings geoeffnet lassen. Strg+C beendet den Zugang.\n');
  const server = spawn(process.execPath, ['--env-file-if-exists=.env', 'server.mjs'], { cwd: root, stdio: 'inherit' }); children.push(server);
  server.on('exit', code => { if (!stopping) { console.error('Der Webserver wurde beendet.'); stop(code || 1); } });
  server.on('error', () => { console.error('Der Webserver konnte nicht gestartet werden.'); stop(1); });
  let ready = false;
  for (let i = 0; i < 50; i++) {
    ready = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(700) }).then(r => r.ok).catch(() => false);
    if (ready || stopping) break; await new Promise(resolve => setTimeout(resolve, 200));
  }
  if (!ready) throw new Error('Der Webserver wurde nicht rechtzeitig bereit.');
  const tunnelEnv = { ...process.env }; delete tunnelEnv.LIVEKIT_API_KEY; delete tunnelEnv.LIVEKIT_API_SECRET;
  const tunnel = spawn(executable, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`], { cwd: root, env: tunnelEnv, stdio: ['ignore', 'pipe', 'pipe'] }); children.push(tunnel);
  let shown = false, log = '';
  const listen = chunk => {
    const text = chunk.toString(); log = (log + text).slice(-16_000);
    const match = log.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/);
    if (match && !shown) {
      shown = true; const url = match[0];
      console.log('\nDEIN MEETING-ZUGANG:\n' + url + '\n\nAuch selbst diese HTTPS-Adresse oeffnen. Dort als Host den Raum starten und den Einladungslink kopieren.\n');
      writeFile(path.join(root, 'MEETING-LINK.txt'), url + '\n').catch(() => {});
      if (process.platform === 'win32') execFile('cmd.exe', ['/c', 'start', '', url], { windowsHide: true }, () => {});
    }
    if (/ERR|failed|error/i.test(text)) process.stderr.write(text);
  };
  tunnel.stdout.on('data', listen); tunnel.stderr.on('data', listen);
  tunnel.on('exit', () => { if (!stopping) { console.error('Der Testtunnel wurde beendet. Bitte die Verbindung pruefen und neu starten.'); stop(1); } });
  tunnel.on('error', () => { console.error('Der Testtunnel konnte nicht gestartet werden.'); stop(1); });
  const timer = setTimeout(() => { if (!shown) console.log('Noch kein Link erhalten. Pruefe Internetverbindung und die Tunnel-Meldungen.'); }, 30_000); timer.unref();
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop());
} catch (error) { console.error(error.message); stop(1); }
