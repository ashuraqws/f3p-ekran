// Şablonlar: yarım taslaklar hata fırlatmaz, metin yalnız textContent ile basılır, renk setleri okunur.
// Görsel taşma kontrolü tarayıcı ister; burada yalnız küçük bir sahte DOM var.
import assert from 'node:assert/strict';

class Node {
  constructor(tag) { this.tag = tag; this.style = {}; this.children = []; this.textContent = ''; this.isConnected = false; }
  append(...nodes) { this.children.push(...nodes); }
  setAttribute() {}
  set innerHTML(_) { throw new Error('innerHTML kullanılmamalı'); }
}
globalThis.ResizeObserver = class { observe() {} disconnect() {} };
const head = new Node('head');
globalThis.document = { head, createElement: tag => new Node(tag), getElementById: id => head.children.find(n => n.id === id) };

const { render, PRESETS, slideStyle } = await import('../js/templates.js');
const { TEMPLATES, TEMPLATE_MEDIA } = await import('../js/playlist.js');
const walk = node => [node, ...node.children.flatMap(walk)];
const text = node => walk(node).map(n => n.textContent).join(' | ');

const evil = '<img src=x onerror=alert(1)>';
const drafts = [{}, { title: null, body: null, data: null, style: null }, { title: '', data: {} }, { data: 'x', title: 5 },
  { data: { items: 'x', media: 'x', number: {}, name: 7, date: 'bozuk', target: '2027-99-99T99:99' } },
  { data: { items: [null, 1, { time: 5 }], media: [null], target: '2027-01-01' } },
  { title: evil, body: evil, data: { place: evil, name: evil, number: evil, date: '2027-03-18', target: '2000-01-01T00:00', items: [{ time: evil, text: evil }] } }];
for (const template of Object.keys(TEMPLATES)) {
  for (const draft of drafts) {
    if (TEMPLATE_MEDIA[template] === 'required' || template === 'duyuru') {
      if (draft.title === 5 || draft.data) continue;
    }
    for (const [url, urls] of [['', undefined], [undefined, null], ['a.jpg', ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg', 'e.jpg']]]) {
      const stage = render({ ...draft, template }, url, urls);
      assert.equal(stage.tag, 'article', template);
      assert.equal(stage.style.width, '1920px');
      assert.equal(stage.style.height, '1080px');
      assert.ok(!walk(stage).some(n => n.tag === 'img' && n.src === 'x'));
      assert.ok(walk(stage).filter(n => n.tag === 'img').length <= 4);
    }
  }
}
assert.equal(head.children.length, 1, 'stil bir kez eklenir');

const event = text(render({ template: 'etkinlik', title: 'Gösteri', data: { date: '2027-03-18', time: '14:30', place: 'Salon' } }));
for (const part of ['MART', '18', 'Perşembe', '14:30', 'Salon', 'Gösteri']) assert.ok(event.includes(part), part);
assert.ok(text(render({ template: 'gerisayim', title: 'x', data: { target: '2000-01-01T00:00' } })).includes('Başladı'));
assert.ok(text(render({ template: 'kutlama', data: { name: 'Takım' } })).includes('Tebrikler'));
const video = render({ template: 'kutlama', media_type: 'video', data: { name: 'x' } }, 'a.mp4');
assert.equal(walk(video).filter(n => n.tag === 'video' && n.muted).length, 1);
const gallery = render({ template: 'galeri', data: { media: ['a', 'b'] } }, '', ['a.jpg', 'b.jpg']);
assert.equal(walk(gallery).filter(n => n.tag === 'img').length, 2);

const luminance = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
  .reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);
const allowed = ['#0f2a5c', '#1d3f7a', '#d62828', '#eaf1fa', '#14213d', '#ffffff'];
assert.deepEqual(Object.keys(PRESETS), ['lacivert', 'beyaz', 'buz', 'kirmizi']);
for (const [key, preset] of Object.entries(PRESETS)) {
  const { name, bg, accent, text: ink } = preset;
  assert.ok(name && [bg, accent, ink].every(color => allowed.includes(color)), key);
  const [hi, lo] = [luminance(bg), luminance(ink)].sort((a, b) => b - a);
  assert.ok((hi + .05) / (lo + .05) >= 4.5, key);
  assert.equal(slideStyle(preset).bg, bg);
}
console.log('Şablon testleri geçti.');
