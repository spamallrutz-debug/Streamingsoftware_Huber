import '/vendor/livekit-client.umd.js';
import { selectStage, wantsVideo, recordSpeakers } from '/layout.js';
const { Room, RoomEvent, Track, DisconnectReason } = window.LivekitClient;
const $ = id => document.getElementById(id);
const attached = new WeakMap();
const state = {
  token: null, self: null, config: null, source: null, lk: null,
  members: new Map(), tiles: new Map(), shares: new Map(), messages: new Set(),
  desired: { audio: false, camera: false }, preview: { audio: null, camera: null }, previewGeneration: { audio: 0, camera: 0 }, previewBusy: 0,
  localPin: null, share: null, gallery: true, galleryPins: [], recentSpeakers: [], speakingNow: new Set(), screenLease: null, screenTracks: [],
  appConnected: false, mediaConnected: false, connectingMedia: false, attempt: 0,
  tab: 'chat', unread: 0, joining: false, leaving: false, syncQueue: Promise.resolve(),
};
const svg = name => {
  const element = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#i-${name}`); element.append(use); return element;
};
const textElement = (tag, className, value) => {
  const element = document.createElement(tag); element.className = className; element.textContent = value; return element;
};
const initials = name => name.trim().split(/\s+/).slice(0, 2).map(p => [...p][0]).join('').toLocaleUpperCase('de-DE');
const samePin = (a, b) => a?.id === b?.id && a?.source === b?.source;
function toast(message) {
  $('toast').textContent = message; $('toast').hidden = false;
  clearTimeout(state.toastTimer); state.toastTimer = setTimeout(() => { $('toast').hidden = true; }, 5000);
}
function warning(message) { $('media-warning').textContent = message; $('media-warning').hidden = !message; }
async function api(endpoint, data, authenticated = true) {
  const res = await fetch(`/api/${endpoint}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(authenticated ? { Authorization: `Bearer ${state.token}` } : {}) }, body: JSON.stringify(data),
  });
  const result = await res.json();
  if (!res.ok) throw Object.assign(new Error(result.error || 'Die Anfrage ist fehlgeschlagen.'), { status: res.status });
  return result;
}
function mediaError(error, label) {
  if (!window.isSecureContext) return `${label}: Bitte localhost oder eine HTTPS-Adresse verwenden.`;
  if (error.name === 'NotAllowedError') return `${label} wurde nicht freigegeben. Du kannst Chat und Handheben weiter nutzen.`;
  if (error.name === 'NotFoundError') return `Kein Gerät für ${label} gefunden.`;
  if (error.name === 'NotReadableError') return `${label} ist möglicherweise in einer anderen Anwendung belegt.`;
  return `${label} konnte nicht gestartet werden. Prüfe Gerät und Browserfreigabe.`;
}
function localState() {
  const p = state.lk?.localParticipant;
  return { mic: Boolean(state.mediaConnected && p?.isMicrophoneEnabled), camera: Boolean(state.mediaConnected && p?.isCameraEnabled), sharing: Boolean(state.mediaConnected && p?.isScreenShareEnabled), hand: Boolean(state.self?.handRaisedAt) };
}
function syncState() {
  if (!state.token) return Promise.resolve();
  const token = state.token, data = localState();
  if (state.self) Object.assign(state.self, { mic: data.mic, camera: data.camera });
  state.syncQueue = state.syncQueue.catch(() => {}).then(async () => {
    if (state.token !== token) return;
    const result = await api('state', data);
    if (state.token === token && state.self) { Object.assign(state.self, result.participant); renderMembers(); updateControls(); }
  });
  return state.syncQueue;
}
function updateConnectionStatus() {
  $('connection-status').textContent = !state.appConnected ? 'Raumverbindung wird aufgebaut …' : state.mediaConnected ? 'Audio, Video und Chat verbunden' : 'Chat verbunden · Medien offline';
  $('connection-status').classList.toggle('connected', state.appConnected && state.mediaConnected);
  $('media-status').textContent = state.mediaConnected ? 'Medien verbunden' : state.connectingMedia ? 'Medien werden verbunden …' : 'Audio und Video nicht verbunden';
  $('media-status').classList.toggle('connected', state.mediaConnected);
  $('retry-media').hidden = state.mediaConnected || state.connectingMedia;
}
function updatePreview() {
  const track = state.preview.camera, on = Boolean(track?.enabled);
  $('preview-video').hidden = !on; $('preview-avatar').hidden = on;
  $('preview-video').srcObject = on ? new MediaStream([track]) : null;
  $('prejoin-video').srcObject = on ? new MediaStream([track]) : null;
  $('prejoin-video').hidden = !on; $('prejoin-placeholder').hidden = on;
  for (const [kind, id] of [['audio', 'preview-mic'], ['camera', 'preview-camera']]) {
    const enabled = state.desired[kind]; $(id).classList.toggle('off', !enabled); $(id).setAttribute('aria-pressed', String(enabled));
    $(`prejoin-${kind}`).checked = enabled;
    $(id).setAttribute('aria-label', `${kind === 'audio' ? 'Mikrofon' : 'Kamera'} beim Beitritt ${enabled ? 'ausschalten' : 'einschalten'}`);
  }
}
function stopPreview() { for (const kind of ['audio', 'camera']) { state.previewGeneration[kind]++; state.preview[kind]?.stop(); state.preview[kind] = null; } updatePreview(); }
async function setPreview(kind, enabled) {
  const generation = ++state.previewGeneration[kind]; state.desired[kind] = enabled;
  state.preview[kind]?.stop(); state.preview[kind] = null;
  if (!enabled) { updatePreview(); return; }
  state.previewBusy++; $('prejoin-enter').disabled = true; $(`prejoin-${kind}`).disabled = true;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Nicht verfügbar');
    const stream = await navigator.mediaDevices.getUserMedia(kind === 'audio' ? { audio: { echoCancellation: true }, video: false } : { video: { width: { ideal: 960 }, height: { ideal: 540 } }, audio: false });
    if (generation !== state.previewGeneration[kind]) { stream.getTracks().forEach(t => t.stop()); return; }
    state.preview[kind] = stream.getTracks()[0];
  } catch (error) { if (generation === state.previewGeneration[kind]) state.desired[kind] = false; throw error; }
  finally { state.previewBusy--; $(`prejoin-${kind}`).disabled = false; $('prejoin-enter').disabled = state.joining || state.previewBusy > 0; updatePreview(); }
}
async function testDevices() {
  $('test-devices').disabled = true; const errors = [];
  for (const kind of ['audio', 'camera']) {
    try { await setPreview(kind, true); } catch (error) { errors.push(mediaError(error, kind === 'audio' ? 'Mikrofon' : 'Kamera')); }
  }
  $('lobby-message').textContent = errors.join(' ') || 'Die Geräte sind bereit. Die Vorschau bleibt bis zum Beitritt bei dir.';
  $('lobby-message').classList.toggle('error', errors.length > 0); $('test-devices').disabled = false;
}
function updateRoleForm() {
  const host = $('entry-role').value === 'host'; $('host-code-field').hidden = !host; $('host-code').required = host;
  $('join-button').replaceChildren(svg(host ? 'host' : 'camera'), document.createTextNode(host ? 'Raum als Host öffnen' : 'Raum betreten'));
}
async function performJoin(event) {
  event.preventDefault(); if (state.joining) return;
  state.joining = true; state.leaving = false; $('join-button').disabled = true;
  try {
    const name = $('display-name').value.trim(), room = $('room-name').value.trim().toLowerCase();
    if (!name) throw new Error('Bitte gib deinen Namen ein.');
    const configResponse = await fetch('/api/config'); if (!configResponse.ok) throw new Error('Der Server ist nicht erreichbar.');
    state.config = await configResponse.json();
    const result = await api('join', { name, room, role: $('entry-role').value, hostCode: $('entry-role').value === 'host' ? $('host-code').value : undefined }, false);
    state.token = result.token; state.self = result.participant; state.share = null; state.localPin = null; state.galleryPins = []; state.recentSpeakers = []; state.speakingNow = new Set();
    state.disconnectedAt = null; state.members = new Map([[state.self.id, state.self]]); state.messages.clear(); state.unread = 0;
    const url = new URL(location.href); url.searchParams.set('room', result.room); history.replaceState({}, '', url);
    $('room-title').textContent = result.room; $('control-room-name').textContent = result.room;
    $('prejoin-dialog').close(); $('lobby').hidden = true; $('meeting').hidden = false; document.title = `${result.room} · Seminarraum`;
    $('chat-messages').replaceChildren(textElement('div', 'chat-empty', 'Euer Gespräch beginnt hier.')); $('chat-messages').firstChild.id = 'chat-empty';
    if (matchMedia('(max-width: 760px)').matches) setSidebar(false);
    warning(''); stopPreview(); renderMembers(); openEvents();
    state.startedAt = Date.now(); updateClock(); state.timer = setInterval(updateClock, 1000);
    await connectMedia(); $('toggle-mic').focus();
  } catch (error) {
    if (state.token) await leave(false);
    $('prejoin-message').textContent = error.message; $('lobby-message').textContent = error.message; $('lobby-message').classList.add('error');
  } finally { state.joining = false; $('join-button').disabled = false; $('prejoin-enter').disabled = false; updateRoleForm(); }
}
function openEvents() {
  const url = new URL('/api/events', location.href); url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'; url.searchParams.set('token', state.token);
  const source = new WebSocket(url); state.source = source;
  source.onmessage = async message => {
    if (source !== state.source) return;
    const { event, data } = JSON.parse(message.data);
    if (event === 'snapshot') {
      setParticipants(data); for (const item of data.messages) addMessage(item, false);
      state.appConnected = true; state.disconnectedAt = null; clearTimeout(state.reconnectTimer); updateConnectionStatus();
    } else if (event === 'participants') setParticipants(data);
    else if (event === 'chat') addMessage(data, true);
    else if (event === 'control') {
      if (data.action === 'mute') { try { await state.lk?.localParticipant.setMicrophoneEnabled(false); state.desired.audio = false; await syncState(); } catch { toast('Mikrofon bitte selbst ausschalten.'); } updateControls(); }
      if (data.action === 'lower-hand' && state.self) { state.self.handRaisedAt = null; updateControls(); }
      if (data.action === 'stop-share' && data.lease === state.screenLease) { await stopScreen(false); if (data.reason) toast(data.reason); }
    } else if (event === 'kicked' || event === 'ended') {
      await leave(false); $('lobby-message').textContent = data.reason; $('lobby-message').classList.add('error'); toast(data.reason);
    }
  };
  source.onclose = async () => {
    if (state.leaving || source !== state.source) return;
    state.appConnected = false; state.disconnectedAt ||= Date.now(); updateConnectionStatus();
    if (Date.now() - state.disconnectedAt > 22_000) { await leave(false); toast('Der Raum ist nicht mehr erreichbar oder wurde beendet.'); return; }
    state.reconnectTimer = setTimeout(() => { if (state.token && !state.leaving) openEvents(); }, 1000);
  };
  source.onerror = () => {};
}
function setParticipants(data) {
  if (!state.self) return;
  const next = new Map(data.participants.map(member => [member.id, member]));
  const me = next.get(state.self.id); if (me) Object.assign(state.self, me);
  next.set(state.self.id, state.self); state.members = next; state.share = data.share;
  if (state.screenLease && data.share?.id !== state.self.id) stopScreen(false).catch(() => {});
  renderMembers(); updateControls();
}
async function connectMedia() {
  if (!state.token || state.connectingMedia) return;
  state.connectingMedia = true; const attempt = ++state.attempt; updateConnectionStatus();
  try {
    if (state.screenLease) await stopScreen();
    const previous = state.lk; state.lk = null; state.mediaConnected = false;
    if (previous) await previous.disconnect();
    const info = await api('media/token', {});
    if (attempt !== state.attempt || !state.token) return;
    const mediaUrl = new URL(info.url);
    if (location.protocol === 'https:' && mediaUrl.protocol !== 'wss:') throw new Error('Für externe HTTPS-Zugriffe muss LIVEKIT_PUBLIC_URL eine erreichbare wss://-Adresse des Medienservers sein. Ein einzelner Website-Tunnel reicht dafür nicht.');
    if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && ['localhost', '127.0.0.1', '[::1]'].includes(mediaUrl.hostname)) throw new Error('LIVEKIT_PUBLIC_URL zeigt noch auf localhost. Für andere Geräte bitte die erreichbare Adresse des Medienservers eintragen.');
    const room = new Room({ adaptiveStream: true, dynacast: true, videoCaptureDefaults: { resolution: { width: 960, height: 540, frameRate: 24 } }, publishDefaults: { simulcast: true, videoCodec: 'vp8', videoEncoding: { maxBitrate: 800_000, maxFramerate: 24 } } });
    state.lk = room;
    const changed = () => { renderMembers(); };
    for (const event of [RoomEvent.TrackSubscribed, RoomEvent.TrackUnsubscribed, RoomEvent.TrackPublished, RoomEvent.TrackUnpublished, RoomEvent.TrackMuted, RoomEvent.TrackUnmuted, RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected]) room.on(event, changed);
    for (const event of [RoomEvent.LocalTrackPublished, RoomEvent.LocalTrackUnpublished]) room.on(event, () => { updateControls(); syncState().catch(() => {}); });
    room.on(RoomEvent.ActiveSpeakersChanged, participants => {
      const ids = participants.map(p => p.identity); const started = ids.filter(id => !state.speakingNow.has(id));
      state.speakingNow = new Set(ids); state.recentSpeakers = recordSpeakers(state.recentSpeakers, started); renderMembers();
    });
    for (const event of [RoomEvent.TrackMuted, RoomEvent.TrackUnmuted]) room.on(event, (_publication, participant) => {
      if (participant?.identity === state.self?.id) { updateControls(); syncState().catch(() => {}); }
    });
    room.on(RoomEvent.AudioPlaybackStatusChanged, () => { $('enable-playback').hidden = room.canPlaybackAudio; });
    room.on(RoomEvent.Reconnecting, () => { state.mediaConnected = false; updateConnectionStatus(); });
    room.on(RoomEvent.Reconnected, () => { state.mediaConnected = true; updateConnectionStatus(); syncState().catch(() => {}); renderMembers(); });
    room.on(RoomEvent.Disconnected, async reason => {
      if (state.lk !== room || state.leaving) return;
      state.mediaConnected = false; if (state.screenLease) await stopScreen();
      if (state.lk !== room || state.leaving) return;
      updateConnectionStatus(); syncState().catch(() => {}); renderMembers(); updateControls();
      if (reason === DisconnectReason.PARTICIPANT_REMOVED) {
        await leave(false); $('lobby-message').textContent = 'Deine Teilnahme wurde vom Host beendet.'; $('lobby-message').classList.add('error');
      } else warning('Die Medienverbindung wurde getrennt. Du kannst sie erneut verbinden; Chat und Handheben bleiben verfügbar.');
    });
    await room.connect(info.url, info.token, { autoSubscribe: false });
    if (attempt !== state.attempt || !state.token) { await room.disconnect(); return; }
    state.mediaConnected = true; warning('');
    const errors = [];
    for (const [kind, label] of [['audio', 'Mikrofon'], ['camera', 'Kamera']]) {
      if (!state.desired[kind]) continue;
      try { await setMedia(kind, true); } catch (error) { errors.push(mediaError(error, label)); }
    }
    if (errors.length) warning(errors.join(' '));
    await syncState(); renderMembers();
  } catch (error) {
    if (attempt !== state.attempt) return;
    const failed = state.lk; state.lk = null; failed?.disconnect(); state.mediaConnected = false;
    warning(`${error.message || 'Die Medienverbindung konnte nicht aufgebaut werden.'} Chat und Handheben können weiter genutzt werden.`);
  } finally {
    if (attempt === state.attempt) { state.connectingMedia = false; updateConnectionStatus(); updateControls(); }
  }
}
async function setMedia(kind, enabled) {
  if (!state.mediaConnected) throw new Error('Bitte zuerst die Medienverbindung herstellen.');
  if (kind === 'audio') await state.lk.localParticipant.setMicrophoneEnabled(enabled, { echoCancellation: true, noiseSuppression: true });
  else await state.lk.localParticipant.setCameraEnabled(enabled);
}
async function toggleMedia(kind, button) {
  if (!state.mediaConnected) { toast('Audio und Video zuerst über „Audio und Video verbinden“ verbinden.'); return; }
  button.disabled = true;
  try {
    const enabled = kind === 'audio' ? state.lk.localParticipant.isMicrophoneEnabled : state.lk.localParticipant.isCameraEnabled;
    await setMedia(kind, !enabled); state.desired[kind] = !enabled; await syncState();
  } catch (error) { warning(mediaError(error, kind === 'audio' ? 'Mikrofon' : 'Kamera')); }
  finally { updateControls(); renderMembers(); button.disabled = false; }
}
async function stopScreen(release = true) {
  const lease = state.screenLease, tracks = state.screenTracks; state.screenLease = null; state.screenTracks = [];
  for (const track of tracks) { try { await state.lk?.localParticipant.unpublishTrack(track); } catch {} track.stop(); }
  if (release && lease && state.token) { try { await api('share/release', { lease }); } catch (error) { if (error.status !== 409 && error.status !== 401) toast(error.message); } }
  updateControls(); renderMembers();
}
async function waitScreenPermission(room) {
  for (let i = 0; i < 60; i++) {
    const permission = room.localParticipant.permissions;
    if (permission?.canPublishSources?.includes(3)) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error('Die Freigabeberechtigung kam nicht rechtzeitig an. Bitte erneut versuchen.');
}
async function toggleScreen() {
  if (state.screenLease) { await stopScreen(); return; }
  if (!state.mediaConnected) { toast('Bitte zuerst Audio und Video verbinden.'); return; }
  if (state.share?.id && state.members.get(state.share.id)?.role === 'host' && state.share.id !== state.self.id) { toast('Die Freigabe des Hosts ist geschützt.'); return; }
  const room = state.lk, attempt = state.attempt; $('toggle-screen').disabled = true; let tracks = [], lease = null;
  try {
    // Capture must start in the user's click handler, before any network round trip.
    tracks = await room.localParticipant.createScreenTracks({ audio: true, resolution: { width: 1920, height: 1080, frameRate: 15 } });
    if (attempt !== state.attempt || !state.token) { tracks.forEach(t => t.stop()); return; }
    ({ lease } = await api('share/acquire', {})); state.screenLease = lease; state.screenTracks = tracks;
    await waitScreenPermission(room);
    if (state.screenLease !== lease || attempt !== state.attempt) throw new Error('Diese Freigabe wurde inzwischen beendet.');
    for (const track of tracks) {
      await room.localParticipant.publishTrack(track, { source: track.kind === Track.Kind.Audio ? Track.Source.ScreenShareAudio : Track.Source.ScreenShare, simulcast: track.kind === Track.Kind.Video, videoEncoding: { maxBitrate: 2_000_000, maxFramerate: 15 } });
      if (track.kind === Track.Kind.Video) track.mediaStreamTrack.addEventListener('ended', () => { if (state.screenLease === lease) stopScreen().catch(() => {}); });
    }
    await api('share/commit', { lease });
    if (!tracks.some(t => t.kind === Track.Kind.Audio)) toast('Bildschirm geteilt. Für Tab-Ton im Browserdialog auch die Audiofreigabe auswählen.');
  } catch (error) {
    if (state.screenLease === lease && lease) await stopScreen(); else tracks.forEach(t => t.stop());
    if (error.name !== 'NotAllowedError') warning(error.message || mediaError(error, 'Bildschirmfreigabe'));
  } finally { $('toggle-screen').disabled = false; updateControls(); renderMembers(); }
}
async function toggleScreenAudio() {
  const track = state.screenTracks.find(t => t.kind === Track.Kind.Audio); if (!track) { toast('Beim Teilen eines Browser-Tabs muss auch dessen Audio freigegeben werden.'); return; }
  try { if (track.isMuted) await track.unmute(); else await track.mute(); updateControls(); } catch { toast('Tab-Ton konnte nicht umgeschaltet werden.'); }
}
function participant(id) { return id === state.self?.id ? state.lk?.localParticipant : state.lk?.remoteParticipants.get(id); }
function publication(id, source) { return participant(id)?.getTrackPublication(source); }
function attach(element, track) {
  const previous = attached.get(element); if (previous === track) return;
  previous?.detach(element); attached.delete(element);
  if (track) { track.attach(element); attached.set(element, track); }
  else element.srcObject = null;
}
function detachTile(tile) { attach(tile.video, null); if (tile.audio) attach(tile.audio, null); }
function action(label, icon, fn, className = '') {
  const button = document.createElement('button'); button.type = 'button'; button.className = `tile-action ${className}`;
  button.title = label; button.setAttribute('aria-label', label); button.append(svg(icon)); button.onclick = fn; return button;
}
function pin(id, source) {
  const next = { id, source }; state.localPin = samePin(state.localPin, next) ? null : next;
  renderMembers(); toast(state.localPin ? 'Dieses Fenster bleibt für dich groß.' : 'Eigene Fixierung gelöst.');
}
function pinGallery(id) {
  if (state.galleryPins.includes(id)) state.galleryPins = state.galleryPins.filter(item => item !== id);
  else if (state.galleryPins.length < 5) state.galleryPins.push(id);
  else { toast('Es können höchstens fünf Personen in der Galerie angeheftet werden. Löse zuerst eine Anheftung.'); return; }
  renderMembers();
}
async function muteParticipant(id) {
  try { const result = await api('mute', { id }); toast(`${result.count} Mikrofon(e) stummgeschaltet.`); } catch (error) { toast(error.message); }
}
async function lowerHand(id) { try { await api('hand/lower', { id }); } catch (error) { toast(error.message); } }
async function kick(member) {
  if (!window.confirm(`${member.name} wirklich aus diesem Raum entfernen?`)) return;
  try { await api('kick', { id: member.id }); toast(`${member.name} wurde entfernt.`); }
  catch (error) { toast(error.message); }
}
function createTile(member, index) {
  const card = document.createElement('article'); card.className = `video-card${member.id === state.self.id ? ' self' : ''}`; card.dataset.tone = String(index % 4);
  card.setAttribute('aria-label', `Video von ${member.name}`);
  const video = document.createElement('video'); video.autoplay = true; video.muted = true; video.playsInline = true; video.hidden = true;
  const avatar = textElement('div', 'person-avatar', initials(member.name)), caption = textElement('span', 'camera-caption', 'Kamera ausgeschaltet');
  const label = textElement('div', 'tile-label', ''), badges = textElement('div', 'tile-status', ''), actions = textElement('div', 'tile-actions', '');
  const audio = document.createElement('audio'); audio.autoplay = true;
  card.append(video, avatar, caption, label, badges, actions, audio); $('video-grid').append(card);
  return { card, video, avatar, caption, label, badges, actions, audio };
}
function createShare(member) {
  const card = document.createElement('article'); card.className = 'share-card';
  const video = document.createElement('video'); video.autoplay = true; video.muted = true; video.playsInline = true;
  const label = textElement('span', 'share-label', `${member.name} teilt den Bildschirm`), actions = textElement('div', 'tile-actions', '');
  const full = action('Vollbild öffnen', 'full', () => card.requestFullscreen?.().catch(() => toast('Vollbild ist hier nicht verfügbar.')), 'full-button');
  const audio = document.createElement('audio'); audio.autoplay = true;
  card.append(video, label, actions, full, audio); $('share-stage').append(card); return { card, video, audio, actions };
}
function updateTileActions(tile, member, source) {
  tile.actions.replaceChildren(); if (source !== 'camera') return;
  tile.actions.append(action('Im Hauptfenster fixieren', 'pin', () => pin(member.id, 'camera'), state.localPin?.id === member.id ? 'selected' : ''));
  tile.actions.append(action('In der Galerie anheften', 'gallery', () => pinGallery(member.id), state.galleryPins.includes(member.id) ? 'selected' : ''));
}
function renderMembers() {
  if (!state.self) return;
  const members = [...state.members.values()].sort((a, b) => (b.role === 'host') - (a.role === 'host') || a.joinedAt - b.joinedAt);
  for (const [id, tile] of state.tiles) if (!state.members.has(id)) { detachTile(tile); tile.card.remove(); state.tiles.delete(id); }
  for (const [id, share] of state.shares) if (!state.members.get(id)?.sharing) { detachTile(share); share.card.remove(); state.shares.delete(id); }
  const layout = selectStage(members, { localPin: state.localPin, share: state.share, gallery: state.gallery, galleryPins: state.galleryPins, recentSpeakers: state.recentSpeakers });
  state.localPin = layout.localPin; state.galleryPins = layout.galleryPins;
  const { focus, galleryIds: visibleIds } = layout;
  members.forEach((member, index) => {
    let tile = state.tiles.get(member.id); if (!tile) { tile = createTile(member, index); state.tiles.set(member.id, tile); }
    const focused = focus.id === member.id && focus.source === 'camera';
    const parent = focused ? $('focus-stage') : $('video-grid'); if (tile.card.parentElement !== parent) parent.append(tile.card);
    tile.card.hidden = !focused && !visibleIds.has(member.id); tile.card.classList.toggle('focused', focused);
    tile.label.replaceChildren(textElement('span', 'name', `${member.name}${member.id === state.self.id ? ' (Du)' : ''}`));
    if (member.role === 'host') tile.label.append(textElement('span', 'host-badge', 'Host'));
    tile.badges.replaceChildren();
    if (member.handRaisedAt) { const badge = textElement('span', 'hand', ''); badge.title = 'Hand gehoben'; badge.append(svg('hand')); tile.badges.append(badge); }
    if (!member.mic) { const badge = textElement('span', '', ''); badge.title = 'Mikrofon aus'; badge.append(svg('mic')); tile.badges.append(badge); }
    updateTileActions(tile, member, 'camera');
    const camera = publication(member.id, Track.Source.Camera)?.track, audio = publication(member.id, Track.Source.Microphone)?.track;
    const show = member.camera && camera && !camera.isMuted;
    tile.video.hidden = !show; tile.avatar.hidden = Boolean(show); tile.caption.hidden = Boolean(show);
    tile.caption.textContent = member.camera ? 'Video wird verbunden …' : 'Kamera ausgeschaltet';
    attach(tile.video, camera); if (member.id !== state.self.id) attach(tile.audio, audio);
    if (member.sharing && !state.shares.has(member.id)) state.shares.set(member.id, createShare(member));
    const share = state.shares.get(member.id);
    if (share) {
      const selected = focus.id === member.id && focus.source === 'screen', shareParent = selected ? $('focus-stage') : $('share-stage');
      if (share.card.parentElement !== shareParent) shareParent.append(share.card);
      share.card.hidden = !selected; updateTileActions(share, member, 'screen'); attach(share.video, publication(member.id, Track.Source.ScreenShare)?.track); if (member.id !== state.self.id) attach(share.audio, publication(member.id, Track.Source.ScreenShareAudio)?.track);
    }
  });
  const focusMember = state.members.get(focus.id);
  $('focus-label').textContent = `${focusMember.name} · ${focus.source === 'screen' ? 'Bildschirmfreigabe' : 'Kamera'}${state.localPin?.id === focus.id && focus.source === 'camera' ? ' · Für dich fixiert' : ''}`;
  $('clear-pin').hidden = !state.localPin; $('clear-pin').textContent = 'Fixierung lösen';
  $('gallery-section').hidden = !state.gallery || !visibleIds.size;
  $('toggle-gallery').textContent = state.gallery ? 'Galerie ausblenden' : 'Galerie einblenden'; $('toggle-gallery').setAttribute('aria-expanded', String(state.gallery));
  $('gallery-description').textContent = state.galleryPins.length ? `${state.galleryPins.length} angeheftet · übrige Plätze zuletzt Sprechende` : 'Zuletzt Sprechende';
  $('waiting-note').hidden = members.length !== 1; $('stage-count').textContent = `${members.length} ${members.length === 1 ? 'Person' : 'Personen'}`; $('people-count').textContent = members.length;
  for (const remote of state.lk?.remoteParticipants.values() || []) {
    for (const pub of remote.trackPublications.values()) {
      const wanted = state.members.has(remote.identity) && ((pub.kind === Track.Kind.Audio && (pub.source !== Track.Source.ScreenShareAudio || (state.share?.active && state.share.id === remote.identity))) || wantsVideo(remote.identity, pub.source, focus, visibleIds));
      if (pub.isDesired !== wanted) pub.setSubscribed(wanted);
    }
  }
  $('mute-all').hidden = state.self.role !== 'host';
  $('leave-meeting').lastElementChild.textContent = state.self.role === 'host' ? 'Meeting beenden' : 'Verlassen';
  const hands = members.filter(m => m.handRaisedAt).length; $('hand-count').hidden = hands === 0; $('hand-count').textContent = `${hands} Handzeichen`;
  renderPeople(members);
}
function renderPeople(members) {
  const list = $('people-list'); list.replaceChildren();
  [...members].sort((a, b) => (a.handRaisedAt || Infinity) - (b.handRaisedAt || Infinity) || a.joinedAt - b.joinedAt).forEach(member => {
    const li = textElement('li', 'person-row', ''); li.append(textElement('span', 'small-avatar', initials(member.name)));
    const info = document.createElement('div'); info.append(textElement('strong', '', `${member.name}${member.id === state.self.id ? ' (Du)' : ''}${member.role === 'host' ? ' · Host' : ''}`));
    info.append(textElement('small', '', member.handRaisedAt ? 'Möchte etwas sagen' : member.mic ? 'Mikrofon an' : 'Mikrofon aus')); li.append(info);
    if (member.handRaisedAt) { const hand = svg('hand'); hand.classList.add('row-hand'); li.append(hand); }
    li.append(action(`${member.name} für mich fixieren`, 'pin', () => pin(member.id, 'camera')));
    li.append(action(`${member.name} in Galerie anheften`, 'gallery', () => pinGallery(member.id), state.galleryPins.includes(member.id) ? 'selected' : ''));
    if (state.self.role === 'host') {
      if (member.id !== state.self.id) { li.append(action(`${member.name} stummschalten`, 'mic', () => muteParticipant(member.id))); li.append(action(`${member.name} entfernen`, 'remove', () => kick(member), 'remove-action')); }
      if (member.handRaisedAt) li.append(action(`Hand von ${member.name} senken`, 'hand', () => lowerHand(member.id)));
    }
    list.append(li);
  });
}
function updateControls() {
  const p = state.lk?.localParticipant;
  for (const [enabled, id, label] of [[state.mediaConnected && p?.isMicrophoneEnabled, 'toggle-mic', 'Mikrofon'], [state.mediaConnected && p?.isCameraEnabled, 'toggle-camera', 'Kamera']]) {
    $(id).classList.toggle('off', !enabled); $(id).setAttribute('aria-pressed', String(Boolean(enabled))); $(id).setAttribute('aria-label', `${label} ${enabled ? 'ausschalten' : 'einschalten'}`);
  }
  const sharing = Boolean(state.screenLease); $('toggle-screen').classList.toggle('active', sharing); $('toggle-screen').setAttribute('aria-pressed', String(sharing));
  const audio = state.screenTracks.find(t => t.kind === Track.Kind.Audio); $('toggle-share-audio').hidden = !sharing; $('toggle-share-audio').disabled = !audio; $('toggle-share-audio').setAttribute('aria-pressed', String(Boolean(audio && !audio.isMuted))); $('toggle-share-audio').lastElementChild.textContent = audio?.isMuted ? 'Tab-Ton aus' : 'Tab-Ton';
  $('toggle-screen').hidden = !navigator.mediaDevices?.getDisplayMedia;
  const raised = Boolean(state.self?.handRaisedAt); $('toggle-hand').classList.toggle('hand-up', raised); $('toggle-hand').setAttribute('aria-pressed', String(raised)); $('toggle-hand').lastElementChild.textContent = raised ? 'Hand senken' : 'Hand heben';
}
function addMessage(message, notify) {
  if (state.messages.has(message.id)) return; state.messages.add(message.id); $('chat-empty')?.remove();
  const list = $('chat-messages'), nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 90, mine = message.senderId === state.self?.id;
  const element = textElement('article', `message${mine ? ' mine' : ''}`, ''), meta = textElement('div', 'message-meta', '');
  meta.append(textElement('span', 'message-name', `${message.name}${mine ? ' (Du)' : ''}`));
  const time = textElement('time', 'message-time', new Date(message.time).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })); time.dateTime = new Date(message.time).toISOString(); meta.append(time);
  element.append(meta, textElement('div', 'message-text', message.text)); list.append(element);
  if (nearBottom || mine) list.scrollTop = list.scrollHeight;
  if (notify && !mine && (state.tab !== 'chat' || $('meeting-body').classList.contains('sidebar-hidden'))) { state.unread++; $('unread-badge').textContent = state.unread; $('unread-badge').hidden = false; }
}
async function sendChat(event) {
  event.preventDefault(); const text = $('chat-input').value.trim(); if (!text) return; $('send-message').disabled = true;
  try { await api('chat', { text }); if ($('chat-input').value.trim() === text) $('chat-input').value = ''; }
  catch (error) { toast(error.message); }
  finally { $('send-message').disabled = false; $('chat-input').focus(); }
}
function selectTab(tab) {
  state.tab = tab;
  for (const name of ['chat', 'people']) { $(`${name}-tab`).classList.toggle('active', name === tab); $(`${name}-tab`).setAttribute('aria-selected', String(name === tab)); $(`${name}-tab`).tabIndex = name === tab ? 0 : -1; $(`${name}-panel`).hidden = name !== tab; }
  if (tab === 'chat') { state.unread = 0; $('unread-badge').hidden = true; $('chat-messages').scrollTop = $('chat-messages').scrollHeight; }
}
function setSidebar(visible) { $('meeting-body').classList.toggle('sidebar-hidden', !visible); $('toggle-sidebar').setAttribute('aria-expanded', String(visible)); if (visible && state.tab === 'chat') selectTab('chat'); }
function roomLink() { const url = new URL(location.href); url.search = ''; url.searchParams.set('room', $('room-title').textContent); url.hash = ''; return url.toString(); }
async function copyLink() {
  $('invite-url').value = roomLink();
  try { await navigator.clipboard.writeText(roomLink()); toast('Raumlink kopiert. Der Host-Code ist nicht enthalten.'); }
  catch { if (!$('invite-dialog').open) $('invite-dialog').showModal(); $('invite-url').focus(); $('invite-url').select(); }
}
function updateClock() { const seconds = Math.floor((Date.now() - state.startedAt) / 1000); $('meeting-clock').textContent = `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`; }
async function leave(notify = true) {
  state.leaving = true; state.desired = { audio: false, camera: false }; state.attempt++; clearInterval(state.timer); clearTimeout(state.reconnectTimer); state.source?.close();
  const token = state.token, room = state.lk; state.token = null; state.lk = null; state.mediaConnected = false; state.appConnected = false; state.connectingMedia = false;
  room?.disconnect(); stopPreview();
  for (const tile of state.tiles.values()) detachTile(tile); for (const share of state.shares.values()) detachTile(share);
  state.members.clear(); state.tiles.clear(); state.shares.clear(); state.self = null; state.localPin = null; state.share = null; state.galleryPins = []; state.screenTracks.forEach(t => t.stop()); state.screenTracks = []; state.screenLease = null;
  $('video-grid').replaceChildren(); $('share-stage').replaceChildren(); $('focus-stage').replaceChildren(); $('meeting').hidden = true; $('lobby').hidden = false; $('invite-dialog').close(); $('enable-playback').hidden = true;
  document.title = 'Seminarraum · Gemeinsam im Gespräch'; $('lobby-message').textContent = 'Du hast den Raum verlassen. Du kannst wieder beitreten.'; $('lobby-message').classList.remove('error');
  if (token) { try { await fetch('/api/leave', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, keepalive: true }); } catch {} }
  if (notify) toast('Bis zum nächsten Gespräch!');
}

$('join-form').addEventListener('submit', event => { event.preventDefault(); $('prejoin-message').textContent = ''; updatePreview(); $('prejoin-dialog').showModal(); });
$('prejoin-form').addEventListener('submit', event => { $('prejoin-enter').disabled = true; performJoin(event); });
$('prejoin-dialog').addEventListener('cancel', event => { if (state.joining) event.preventDefault(); else stopPreview(); });
$('prejoin-cancel').onclick = () => { if (!state.joining) { stopPreview(); $('prejoin-dialog').close(); } };
for (const kind of ['audio', 'camera']) $(`prejoin-${kind}`).onchange = async event => {
  try { await setPreview(kind, event.target.checked); } catch (error) { $('prejoin-message').textContent = mediaError(error, kind === 'audio' ? 'Mikrofon' : 'Kamera'); }
};
$('entry-role').onchange = updateRoleForm;
$('display-name').oninput = () => { $('preview-avatar').textContent = initials($('display-name').value) || 'DU'; };
const roomFromUrl = new URL(location.href).searchParams.get('room');
if (roomFromUrl && /^[a-z0-9][a-z0-9-]{0,47}$/.test(roomFromUrl)) { $('room-name').value = roomFromUrl; $('entry-role').value = 'participant'; }
for (const [kind, id] of [['audio', 'preview-mic'], ['camera', 'preview-camera']]) $(id).onclick = () => { state.desired[kind] = !state.desired[kind]; if (state.preview[kind]) state.preview[kind].enabled = state.desired[kind]; updatePreview(); };
$('test-devices').onclick = testDevices;
$('toggle-mic').onclick = () => toggleMedia('audio', $('toggle-mic')); $('toggle-camera').onclick = () => toggleMedia('camera', $('toggle-camera')); $('toggle-screen').onclick = toggleScreen;
$('retry-media').onclick = connectMedia;
$('toggle-hand').onclick = async () => {
  if (!state.self) return; $('toggle-hand').disabled = true; const previous = state.self.handRaisedAt;
  state.self.handRaisedAt = previous ? null : Date.now(); updateControls(); renderMembers();
  try { await syncState(); }
  catch (error) { if (state.self) state.self.handRaisedAt = previous; renderMembers(); updateControls(); toast(error.message); }
  finally { $('toggle-hand').disabled = false; }
};
$('toggle-gallery').onclick = () => { state.gallery = !state.gallery; renderMembers(); };
$('mute-all').onclick = () => muteParticipant('all');
$('toggle-share-audio').onclick = toggleScreenAudio;
$('clear-pin').onclick = () => { state.localPin = null; renderMembers(); };
$('leave-meeting').onclick = () => { if (state.self?.role !== 'host' || window.confirm('Das Meeting für alle beenden?')) leave(); };
$('copy-link').onclick = () => { $('invite-url').value = roomLink(); $('invite-dialog').showModal(); }; $('copy-waiting').onclick = copyLink; $('copy-dialog-link').onclick = copyLink;
$('chat-form').addEventListener('submit', sendChat); $('chat-input').onkeydown = event => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); $('chat-form').requestSubmit(); } };
$('chat-tab').onclick = () => selectTab('chat'); $('people-tab').onclick = () => selectTab('people');
for (const tab of ['chat', 'people']) $(`${tab}-tab`).onkeydown = event => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) { event.preventDefault(); const target = event.key === 'Home' ? 'chat' : event.key === 'End' ? 'people' : tab === 'chat' ? 'people' : 'chat'; selectTab(target); $(`${target}-tab`).focus(); } };
$('toggle-sidebar').onclick = () => setSidebar($('meeting-body').classList.contains('sidebar-hidden')); $('close-sidebar').onclick = () => { setSidebar(false); $('toggle-sidebar').focus(); };
$('enable-playback').onclick = async () => { try { await state.lk?.startAudio(); $('enable-playback').hidden = true; } catch { toast('Ton konnte noch nicht aktiviert werden. Bitte erneut versuchen.'); } };
window.addEventListener('pagehide', () => { if (state.token) fetch('/api/leave', { method: 'POST', headers: { Authorization: `Bearer ${state.token}` }, keepalive: true }).catch(() => {}); state.lk?.disconnect(); stopPreview(); });
updateRoleForm(); updatePreview(); updateControls();

const sizeDefaults = { gallery: 96, panel: 280, focus: 360 };
let sizes = { ...sizeDefaults };
try { sizes = { ...sizes, ...JSON.parse(localStorage.getItem('seminarraum-v03-sizes') || '{}') }; } catch {}
function applySizes() {
  for (const [key, min, max] of [['gallery', 64, 180], ['panel', 240, 420], ['focus', 220, 600]]) {
    sizes[key] = Math.min(max, Math.max(min, Number(sizes[key]) || sizeDefaults[key]));
    document.documentElement.style.setProperty(`--${key}-size`, `${sizes[key]}px`); $(`size-${key}`).value = sizes[key]; $(`size-${key}-value`).textContent = `${sizes[key]} px`;
  }
  try { localStorage.setItem('seminarraum-v03-sizes', JSON.stringify(sizes)); } catch {}
}
for (const key of ['gallery', 'panel', 'focus']) $(`size-${key}`).oninput = event => { sizes[key] = Number(event.target.value); applySizes(); };
$('open-settings').onclick = () => $('settings-dialog').showModal(); $('reset-sizes').onclick = () => { sizes = { ...sizeDefaults }; applySizes(); };
applySizes();

$('hand-count').onclick = () => { selectTab('people'); setSidebar(true); };

window.addEventListener('pageshow', event => { if (event.persisted && state.token) leave(false); });
