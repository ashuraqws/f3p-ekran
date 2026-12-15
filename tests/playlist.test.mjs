import assert from 'node:assert/strict';
import { buildPlaylist } from '../js/playlist.js';

const defaults = buildPlaylist([]);
assert.deepEqual(defaults.map(row => row.fixed_key), ['video', 'clock', 'poster']);
assert.deepEqual(defaults.map(row => row.duration_s), [null, 30, 15]);
assert.deepEqual(buildPlaylist(null), defaults);
assert.deepEqual(buildPlaylist([{ kind: 'unknown', position: 1 }, null]), defaults);

const clock = { id: 'clock', kind: 'fixed', fixed_key: 'clock', position: 3, duration_s: 42 };
const poster = { id: 'poster', kind: 'fixed', fixed_key: 'poster', position: 4, duration_s: 18 };
const video = { id: 'clip', kind: 'custom', position: 1, template: 'kutu', media_path: 'clip.mp4', media_type: 'video', duration_s: null };
const notice = { id: 'notice', kind: 'custom', position: 2, template: 'duyuru', duration_s: 3 };
const rows = Object.freeze([
  Object.freeze(clock), video, poster, notice,
  { ...clock, id: 'duplicate', position: 6 },
  { ...clock, id: 'bad-fixed', fixed_key: 'constructor' },
  { ...video, id: 'bad-media', media_path: null },
  { ...notice, id: 'bad-template', template: 'constructor' },
  { ...notice, id: 'bad-duration', duration_s: 601 },
]);
assert.deepEqual(buildPlaylist(rows), [video, notice, clock, poster]);
assert.equal(rows[0], clock);
assert.deepEqual(buildPlaylist([{ ...video, media_type: 'image', duration_s: 600 }]).map(row => row.id), ['clip']);
assert.deepEqual(buildPlaylist([{ ...video, media_type: 'image', duration_s: 2 }]), defaults);
console.log('Oynatma listesi testleri geçti.');
