export const GALLERY_SIZE = 5;
export function selectStage(members, { localPin = null, gallery = true, galleryPins = [], recentSpeakers = [], share = null } = {}) {
  if (!members.length) return { focus: null, localPin: null, galleryIds: new Set(), galleryPins: [] };
  const ids = new Set(members.map(m => m.id));
  if (!ids.has(localPin?.id)) localPin = null;
  const sharing = share?.active && members.find(m => m.id === share.id);
  const host = members.find(m => m.role === 'host');
  const focus = sharing ? { id: sharing.id, source: 'screen' } : localPin || { id: (host || members[0]).id, source: 'camera' };
  galleryPins = [...new Set(galleryPins)].filter(id => ids.has(id)).slice(0, GALLERY_SIZE);
  const eligible = id => ids.has(id) && !(focus.source === 'camera' && focus.id === id);
  const order = [...galleryPins, ...recentSpeakers, ...members.map(m => m.id)];
  const galleryIds = new Set(gallery ? [...new Set(order)].filter(eligible).slice(0, GALLERY_SIZE) : []);
  return { focus, localPin, galleryIds, galleryPins };
}
export function recordSpeakers(previous, speaking, max = 50) {
  return [...new Set([...speaking.slice().reverse(), ...previous])].slice(0, max);
}
export function wantsVideo(identity, source, focus, galleryIds) {
  if (source === 'camera') return Boolean((focus?.id === identity && focus.source === 'camera') || galleryIds.has(identity));
  return source === 'screen_share' && focus?.id === identity && focus.source === 'screen';
}
