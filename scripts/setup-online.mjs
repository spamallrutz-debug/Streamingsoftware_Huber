import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { RoomServiceClient } from 'livekit-server-sdk';
const root = fileURLToPath(new URL('../', import.meta.url));
let hidden = false;
const output = new Writable({ write(chunk, _encoding, callback) { if (!hidden) process.stdout.write(chunk); callback(); } });
const rl = createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY) });
const ask = async (label, secret = false) => {
  process.stdout.write(label); hidden = secret; const value = (await rl.question('')).trim(); hidden = false; if (secret) process.stdout.write('\n'); return value;
};
try {
  console.log('Seminarraum V03 - kostenlosen Online-Test einrichten\n');
  console.log('Erstelle auf https://cloud.livekit.io ein Projekt im kostenlosen Build-Tarif.');
  console.log('Keinen bezahlten Tarif aktivieren. Projekt-URL und API-Schluessel findest du im Projekt.');
  console.log('Die Eingaben werden nur lokal in .env gespeichert. Das Secret wird nicht angezeigt.\n');
  const url = new URL(await ask('LiveKit-Projekt-URL (wss://...livekit.cloud): '));
  if (url.protocol !== 'wss:' || !url.hostname.endsWith('.livekit.cloud') || url.username || url.password || url.search || url.hash || !['', '/'].includes(url.pathname)) throw new Error('Bitte die reine wss://-Projektadresse aus LiveKit Cloud eingeben.');
  const key = await ask('API Key: '), secret = await ask('API Secret (Eingabe bleibt verborgen): ', true);
  if (![key, secret].every(v => v.length >= 8 && v.length <= 512 && !/[\s"'\\]/.test(v))) throw new Error('Bitte die unveraenderten einzeiligen Schluessel aus dem Projekt verwenden.');
  const apiUrl = new URL(url); apiUrl.protocol = 'https:';
  process.stdout.write('Zugang wird geprueft ... ');
  try { await new RoomServiceClient(apiUrl.origin, key, secret, { requestTimeout: 10 }).listRooms(); }
  catch { throw new Error('Zugang nicht bestaetigt. Bitte URL, API Key und Secret pruefen. Vorhandene Einstellungen wurden nicht ersetzt.'); }
  console.log('OK');
  const content = `PORT=3000\nMAX_PARTICIPANTS=50\nLIVEKIT_API_URL=${apiUrl.origin}\nLIVEKIT_PUBLIC_URL=${url.origin}\nLIVEKIT_API_KEY=${key}\nLIVEKIT_API_SECRET=${secret}\n`;
  await writeFile(root + '.env.tmp', content, { mode: 0o600 }); await rename(root + '.env.tmp', root + '.env');
  console.log('\nGespeichert. Starte jetzt START-ONLINE.cmd.');
} catch (error) { console.error('\nEinrichtung nicht abgeschlossen:', error.message); process.exitCode = 1; }
finally { rl.close(); }
