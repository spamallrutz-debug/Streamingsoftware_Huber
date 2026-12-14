import test from 'node:test';
import assert from 'node:assert/strict';
import { selectStage, wantsVideo, recordSpeakers } from '../public/layout.js';
const members = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, role: i === 0 ? 'host' : 'participant' }));
test('Host standardmäßig groß; Galerie zeigt höchstens fünf zuletzt Sprechende', () => {
  const result = selectStage(members, { recentSpeakers: ['p8', 'p7', 'p6', 'p5', 'p4', 'p3'] });
  assert.equal(result.focus.id, 'p0'); assert.deepEqual([...result.galleryIds], ['p8', 'p7', 'p6', 'p5', 'p4']);
});
test('Persönliche Galerie-Anheftungen behalten Vorrang; fünf Slots insgesamt', () => {
  const result = selectStage(members, { galleryPins: ['p1', 'p2'], recentSpeakers: ['p8', 'p7', 'p6', 'p5'] });
  assert.deepEqual([...result.galleryIds], ['p1', 'p2', 'p8', 'p7', 'p6']);
  assert.equal(selectStage(members, { galleryPins: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'] }).galleryPins.length, 5);
});
test('Bildschirm hat Vorrang vor Kamerafixierung; danach kehrt die persönliche Auswahl zurück', () => {
  const options = { localPin: { id: 'p7', source: 'camera' }, share: { id: 'p3', active: true } };
  const sharing = selectStage(members, options); assert.deepEqual(sharing.focus, { id: 'p3', source: 'screen' }); assert.equal(sharing.localPin.id, 'p7');
  assert.equal(selectStage(members, { ...options, share: null }).focus.id, 'p7');
});
test('Galerie ausgeblendet: nur Hauptvideo; ungültige Fixierungen werden entfernt', () => {
  const result = selectStage(members, { gallery: false, localPin: { id: 'p5', source: 'camera' }, galleryPins: ['weg', 'p2'] });
  assert.equal(result.galleryIds.size, 0); assert.deepEqual(result.galleryPins, ['p2']);
  assert.deepEqual(members.filter(m => wantsVideo(m.id, 'camera', result.focus, result.galleryIds)).map(m => m.id), ['p5']);
  assert.equal(selectStage(members, { localPin: { id: 'weg', source: 'camera' } }).focus.id, 'p0');
});
test('Sprechhistorie enthält eindeutige letzte Wortmeldungen und ist begrenzt', () => {
  assert.deepEqual(recordSpeakers(['p1', 'p2', 'p3'], ['p2', 'p4']), ['p4', 'p2', 'p1', 'p3']);
  assert.equal(recordSpeakers(Array.from({ length: 60 }, (_, i) => '' + i), ['neu']).length, 50);
});
