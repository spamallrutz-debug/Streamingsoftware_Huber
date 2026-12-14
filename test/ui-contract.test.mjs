import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = name => readFile(new URL('../' + name, import.meta.url), 'utf8');
test('Oberfläche enthält alle benötigten Bedienelemente, eindeutige IDs und den freigegebenen Text', async () => {
  const html = await read('public/index.html'), js = await read('public/app.js');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length);
  const references = [...js.matchAll(/\$\('([^']+)'\)/g)].map(m => m[1]); assert.deepEqual([...new Set(references)].filter(id => !ids.includes(id)), []);
  for (const id of ['prejoin-audio', 'prejoin-camera', 'size-gallery', 'size-panel', 'size-focus', 'mute-all', 'hand-count', 'toggle-share-audio']) assert.ok(ids.includes(id));
  assert.ok(html.includes('PROTOTYP V03')); assert.ok(html.includes('Raum öffnen<br>oder teilnehmen'));
  assert.ok(!html.includes('ZUSAMMEN KOMMT MAN WEITER')); assert.ok(!html.includes('Gute Ideen')); assert.ok(!html.includes('Ein Link. Ein Browser.'));
  assert.ok(!/id="prejoin-(?:audio|camera)"[^>]*\bchecked/.test(html));
  assert.ok(!html.includes('gallery-next')); assert.ok(!js.includes('spotlight')); assert.ok(!js.includes('new EventSource'));
  assert.ok(!/<(?:script|link)[^>]+(?:src|href)="https?:/.test(html));
});
test('Lieferung bleibt auf feste Paketversionen gesetzt und enthält Online- sowie lokalen Start', async () => {
  const pkg = JSON.parse(await read('package.json')), lock = JSON.parse(await read('package-lock.json'));
  assert.equal(pkg.version, '0.3.0'); assert.equal(lock.version, pkg.version); assert.deepEqual(pkg.dependencies, lock.packages[''].dependencies);
  assert.ok(Object.values(pkg.dependencies).every(v => /^\d+\.\d+\.\d+$/.test(v)));
  const online = await read('scripts/start-online.mjs'); assert.ok(online.includes('--no-autoupdate')); assert.ok(online.includes('delete tunnelEnv.LIVEKIT_API_SECRET'));
  for (const file of ['START-ONLINE.cmd', 'EINRICHTEN-ONLINE.cmd', 'START-WINDOWS.cmd']) assert.ok((await read(file)).includes('node'));
});
