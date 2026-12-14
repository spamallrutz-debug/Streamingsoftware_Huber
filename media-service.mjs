import { AccessToken, RoomServiceClient, TrackSource } from 'livekit-server-sdk';
const sources = screen => [TrackSource.CAMERA, TrackSource.MICROPHONE, ...(screen ? [TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO] : [])];
export function createMediaService({ apiUrl, publicUrl, apiKey, apiSecret }) {
  const client = new RoomServiceClient(apiUrl, apiKey, apiSecret, { requestTimeout: 8 });
  const creating = new Map();
  const missing = error => { if (error.status !== 404 && error.code !== 'not_found') throw error; };
  return {
    async issueToken(room, identity, name, maxParticipants, { screen = false } = {}) {
      if (!creating.has(room)) creating.set(room, client.createRoom({ name: room, maxParticipants, emptyTimeout: 300, departureTimeout: 30 }));
      const task = creating.get(room); try { await task; } finally { if (creating.get(room) === task) creating.delete(room); }
      const token = new AccessToken(apiKey, apiSecret, { identity, name, ttl: '2m' });
      token.addGrant({ roomJoin: true, room, canPublish: true, canSubscribe: true, canPublishData: false, canPublishSources: sources(screen) });
      return { url: publicUrl, token: await token.toJwt() };
    },
    async allowScreen(room, identity, allowed) { await client.updateParticipant(room, identity, { permission: { canPublish: true, canSubscribe: true, canPublishData: false, canPublishSources: sources(allowed) } }); },
    async stopScreen(room, identity) {
      try {
        await this.allowScreen(room, identity, false);
        const participant = await client.getParticipant(room, identity);
        await Promise.all(participant.tracks.filter(t => [TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO].includes(t.source)).map(t => client.mutePublishedTrack(room, identity, t.sid, true)));
      } catch (error) { missing(error); }
    },
    async muteMicrophones(room, ids) {
      const participants = await client.listParticipants(room), failed = [];
      await Promise.all(ids.map(async id => {
        const participant = participants.find(p => p.identity === id); if (!participant) return;
        try { await Promise.all(participant.tracks.filter(t => t.source === TrackSource.MICROPHONE).map(t => client.mutePublishedTrack(room, id, t.sid, true))); }
        catch { failed.push(id); }
      })); return failed;
    },
    async removeParticipant(room, identity) { try { await client.removeParticipant(room, identity); } catch (error) { missing(error); } },
    async deleteRoom(room) { creating.delete(room); try { await client.deleteRoom(room); } catch (error) { missing(error); } },
  };
}
