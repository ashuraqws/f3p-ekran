import assert from 'node:assert/strict';
import { buildPlaylist, isActive, validData, TEMPLATES, TEMPLATE_MEDIA } from '../js/playlist.js';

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

// Şablon sözleşmesi
assert.deepEqual(Object.keys(TEMPLATES), ['kutu', 'bant', 'tamekran', 'yanyana', 'duyuru', 'etkinlik', 'gerisayim', 'sayi', 'kutlama', 'program', 'galeri']);
assert.deepEqual(Object.keys(TEMPLATE_MEDIA), Object.keys(TEMPLATES));
assert.deepEqual(Object.values(TEMPLATE_MEDIA), ['required', 'required', 'required', 'required', 'none', 'optional', 'none', 'none', 'optional', 'none', 'multi']);

const good = {
  etkinlik: { date: '2027-02-28', time: '', place: 'Salon' },
  gerisayim: { target: '2027-06-19T10:15' },
  sayi: { number: '123456789012' },
  kutlama: { name: 'A'.repeat(60) },
  program: { items: [{ time: '', text: 'Açılış' }] },
  galeri: { media: ['a.jpg', 'b.jpg'] },
};
const bad = {
  etkinlik: [{}, { date: '2027-02-29' }, { date: '2027-2-1' }, { date: '2027-02-01', time: '24:00' }, { date: 5 }, { date: '2027-02-01', place: 3 }],
  gerisayim: [{}, { target: '2027-06-19' }, { target: '2027-13-01T10:00' }, { target: '2027-06-19T10:60' }, { target: 1 }],
  sayi: [{}, { number: ' ' }, { number: '1234567890123' }, { number: 12 }],
  kutlama: [{}, { name: '' }, { name: 'A'.repeat(61) }],
  program: [{}, { items: [] }, { items: Array(9).fill({ text: 'x' }) }, { items: [null] }, { items: [{ time: '09:00' }] }, { items: 'x' }],
  galeri: [{}, { media: ['a.jpg'] }, { media: ['a', 'b', 'c', 'd', 'e'] }, { media: ['a.jpg', ''] }, { media: ['a.jpg', 'b.MP4'] }, { media: ['a.jpg', 2] }],
};
for (const [template, data] of Object.entries(good)) assert.equal(validData(template, data), '', template);
for (const [template, list] of Object.entries(bad)) {
  for (const data of [...list, null, undefined, 'x', 7, []]) {
    const message = validData(template, data);
    assert.ok(typeof message === 'string' && message.length > 0 && message.length < 60, template + ' ' + JSON.stringify(data));
  }
}
for (const template of ['kutu', 'bant', 'tamekran', 'yanyana', 'duyuru']) assert.equal(validData(template, null), '');

const custom = (template, extra = {}) => ({ id: template, kind: 'custom', position: 1, template, duration_s: 10, data: good[template], ...extra });
const shown = row => buildPlaylist([row])[0].id === row.id;
for (const template of ['gerisayim', 'sayi', 'program']) {
  assert.ok(shown(custom(template)), template);
  assert.ok(!shown(custom(template, { duration_s: null })), template);
  assert.ok(!shown(custom(template, { data: null })), template);
}
for (const template of ['etkinlik', 'kutlama']) {
  assert.ok(shown(custom(template)), template);
  assert.ok(shown(custom(template, { media_path: 'a.jpg', media_type: 'image' })));
  assert.ok(shown(custom(template, { media_path: 'a.mp4', media_type: 'video', duration_s: null })));
  assert.ok(!shown(custom(template, { media_path: 'a.jpg', media_type: 'image', duration_s: null })));
  assert.ok(!shown(custom(template, { media_path: null, media_type: 'video', duration_s: null })));
  assert.ok(!shown(custom(template, { duration_s: 2 })));
}
const gallery = custom('galeri', { media_path: 'a.jpg', media_type: 'image' });
assert.ok(shown(gallery));
assert.ok(!shown({ ...gallery, media_type: 'video' }));
assert.ok(!shown({ ...gallery, duration_s: null }));
// data alanı olmayan eski satırlar
assert.ok(shown({ id: 'old', kind: 'custom', position: 1, template: 'kutu', media_path: 'a.jpg', media_type: 'image', duration_s: 10 }));

// Tarihli yayın
const at = Date.parse('2027-01-10T12:00:00Z');
const span = (starts_at, ends_at) => isActive({ starts_at, ends_at }, at);
assert.ok(span(null, null) && span(undefined, undefined) && span('bozuk', 'bozuk') && span(5, {}));
assert.ok(span('2027-01-10T12:00:00Z', null));
assert.ok(!span('2027-01-10T12:00:01Z', null));
assert.ok(!span(null, '2027-01-10T12:00:00Z'));
assert.ok(span(null, '2027-01-10T12:00:01+00:00'));
assert.ok(isActive({}) && !isActive(null));
const planned = { ...clock, id: 'planned', kind: 'custom', template: 'duyuru', starts_at: '2027-01-11T00:00:00Z' };
assert.deepEqual(buildPlaylist([planned, poster], at), [poster]);
assert.deepEqual(buildPlaylist([planned, poster]), [planned, poster]);
assert.deepEqual(buildPlaylist([planned], at).map(row => row.fixed_key), ['clock']);

// Bozuk satırlar hata fırlatmaz
const junk = [undefined, 0, 'x', [], {}, { id: 1 }, custom('sayi', { data: 'x' }), custom('program', { data: { items: {} } }),
  { ...clock, fixed_key: { toString: 1, valueOf: 1 } }, custom('sayi', { template: { toString: 1, valueOf: 1 } }),
  custom('duyuru', { position: '1' })];
assert.deepEqual(buildPlaylist(junk, at), defaults);
assert.deepEqual(buildPlaylist('x'), defaults);
assert.ok(shown(custom('duyuru', { starts_at: 'dün', ends_at: 42, data: null })));
console.log('Şablon, veri ve tarih testleri geçti.');

// Hazır slaytlar
{
  const { clockData, validFixed, CLOCK_DEFAULTS } = await import('../js/playlist.js');
  assert.deepEqual(clockData(null), { ...CLOCK_DEFAULTS });
  assert.deepEqual(clockData({ design: 'constructor', theme: 5, label: ' ', target: '2027-02-30T10:00' }), { ...CLOCK_DEFAULTS });
  assert.deepEqual(clockData({ design: 'kokpit', theme: 'koyu', label: ' Yarışmaya ', target: '2027-03-01T09:00' }), { design: 'kokpit', theme: 'koyu', label: 'Yarışmaya', target: '2027-03-01T09:00' });
  assert.equal(validFixed('clock', { ...CLOCK_DEFAULTS }), '');
  assert.notEqual(validFixed('clock', { ...CLOCK_DEFAULTS, label: '' }), '');
  assert.notEqual(validFixed('clock', { ...CLOCK_DEFAULTS, target: '' }), '');
  assert.equal(validFixed('video', {}, null), '');
  assert.notEqual(validFixed('video', {}, 'image'), '');
  assert.notEqual(validFixed('poster', {}, 'video'), '');
  // Bütün slaytlar tarih dışındaysa silinen video ve afiş geri gelmez.
  const gone = { id: 'n1', kind: 'custom', position: 1, template: 'duyuru', duration_s: 10, ends_at: '2020-01-01T00:00:00Z' };
  assert.deepEqual(buildPlaylist([gone], Date.now()).map(row => row.fixed_key), ['clock']);
  assert.deepEqual(buildPlaylist([], Date.now()).map(row => row.fixed_key), ['video', 'clock', 'poster']);
  console.log('Hazır slayt testleri geçti.');
}
