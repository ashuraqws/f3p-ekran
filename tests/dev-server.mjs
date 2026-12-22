// Yerel deneme sunucusu: siteyi ve bellekteki sahte Supabase'i aynı adreste sunar. Canlı veriye dokunmaz.
// Kullanım: node tests/dev-server.mjs [port]   ·   Panel şifresi: deneme
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2]) || 4173;
const origin = 'http://localhost:' + port;
const TEMPLATES = ['kutu', 'bant', 'tamekran', 'yanyana', 'duyuru', 'etkinlik', 'gerisayim', 'sayi', 'kutlama', 'program', 'galeri'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.json': 'application/json' };
const day = 86400000, iso = offset => new Date(Date.now() + offset).toISOString();
const localDay = offset => { const d = new Date(Date.now() + offset); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };

let position = 0;
const row = values => ({
  id: randomUUID(), kind: 'custom', fixed_key: null, position: ++position, duration_s: 10, template: null, style: {}, data: {},
  title: null, body: null, media_path: null, media_type: null, starts_at: null, ends_at: null,
  created_by: 'Panel', updated_by: 'Panel', created_at: iso(0), updated_at: iso(0), ...values,
});
const db = {
  slides: [
    row({ kind: 'fixed', fixed_key: 'video', duration_s: null }),
    row({ kind: 'fixed', fixed_key: 'clock', duration_s: 30 }),
    row({ kind: 'fixed', fixed_key: 'poster', duration_s: 15 }),
    row({ template: 'bant', title: 'Örnek bant başlığı', media_path: 'ornek.jpg', media_type: 'image' }),
    row({ template: 'etkinlik', title: 'Model Uçak Gösterisi', body: 'Bütün sınıflar davetlidir.', data: { date: localDay(6 * day), time: '14:30', place: 'Spor salonu' } }),
    row({ template: 'gerisayim', title: 'Yarışmaya kalan', body: 'F3P salon uçuşu', data: { target: localDay(12 * day) + 'T09:00' } }),
    row({ template: 'sayi', title: 'Örnek sayı', body: 'Kısa açıklama satırı', data: { number: '128' } }),
    row({ template: 'kutlama', title: 'Tebrikler', body: 'Örnek başarı açıklaması', data: { name: 'Örnek Takım' }, media_path: 'ornek.jpg', media_type: 'image' }),
    row({ template: 'program', title: 'Atölye programı', data: { items: [{ time: '09:00', text: 'Tanışma' }, { time: '10:30', text: 'Kanat kesimi' }, { time: '13:00', text: 'Montaj' }, { time: '15:00', text: 'İlk uçuş' }] } }),
    row({ template: 'galeri', title: 'Atölyeden kareler', data: { media: ['ornek.jpg', 'ornek2.jpg', 'ornek3.jpg'] }, media_path: 'ornek.jpg', media_type: 'image' }),
    row({ template: 'duyuru', title: 'Gelecek hafta görünecek', body: 'Planlı slayt', starts_at: iso(7 * day), ends_at: iso(9 * day) }),
    row({ template: 'duyuru', title: 'Süresi dolmuş', body: 'Ekranda görünmemeli', starts_at: iso(-9 * day), ends_at: iso(-2 * day) }),
  ],
  activity_log: [{ id: 1, who: 'Panel', action: 'giriş yaptı', detail: '', at: iso(-3600000) }],
  announcement: [{ id: 1, text: '', active: false, ends_at: null, updated_at: iso(0) }],
};
const uploads = new Map();
const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const user = { id: randomUUID(), aud: 'authenticated', role: 'authenticated', email: 'panel@f3p.okul', app_metadata: {}, user_metadata: {}, created_at: iso(0) };
const token = [b64({ alg: 'HS256', typ: 'JWT' }), b64({ sub: user.id, email: user.email, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 86400 }), 'imza'].join('.');

function violation(table, r) {
  if (table === 'announcement') {
    if (r.text.length > 240) return 'text';
    if (r.active && !r.text.trim()) return 'active';
    return '';
  }
  if (table !== 'slides') return '';
  if ((r.kind === 'fixed') !== (r.fixed_key !== null) || (r.fixed_key !== null && !['video', 'clock', 'poster'].includes(r.fixed_key))) return 'slides_fixed_key_check';
  if (r.fixed_key !== null && db.slides.some(other => other.id !== r.id && other.fixed_key === r.fixed_key)) return 'slides_fixed_key_key';
  if (r.kind === 'custom' && !TEMPLATES.includes(r.template)) return 'slides_template_check';
  if (r.duration_s !== null && !(Number.isInteger(r.duration_s) && r.duration_s >= 3 && r.duration_s <= 600)) return 'slides_duration_s_check';
  if ((r.title || '').length > 1000 || (r.body || '').length > 3000) return 'length';
  if (r.media_type !== null && !['image', 'video'].includes(r.media_type)) return 'slides_media_type_check';
  if (!r.data || typeof r.data !== 'object' || Array.isArray(r.data)) return 'slides_data_check';
  if (r.starts_at && r.ends_at && !(new Date(r.ends_at) > new Date(r.starts_at))) return 'slides_dates_check';
  return '';
}

function rest(req, url, body, authed) {
  const table = url.pathname.split('/').pop();
  if (!Object.hasOwn(db, table)) return [404, { code: 'PGRST205', message: 'Tablo yok' }];
  if (req.method !== 'GET' && !authed) return [401, { code: '42501', message: 'Yetki yok' }];
  if (table === 'activity_log' && !authed) return [200, []];
  const filters = [...url.searchParams].filter(([k]) => !['select', 'order', 'limit', 'columns'].includes(k));
  const match = r => filters.every(([k, v]) => {
    const [op, ...rest] = v.split('.'), value = rest.join('.');
    if (op === 'is') return value === 'null' && r[k] === null;
    if (op === 'eq') return String(r[k]) === value;
    if (op === 'in') return value.slice(1, -1).split(',').map(x => x.replace(/^"|"$/g, '')).includes(String(r[k]));
    throw new Error('Desteklenmeyen filtre: ' + k + '=' + v);
  });
  let result;
  if (req.method === 'GET') {
    result = db[table].filter(match);
    if (table === 'announcement' && !authed) result = result.filter(r => r.active && (!r.ends_at || new Date(r.ends_at) > new Date()));
    for (const part of (url.searchParams.get('order') || '').split(',').reverse().filter(Boolean)) {
      const [key, dir] = part.split('.');
      result.sort((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * (dir === 'desc' ? -1 : 1));
    }
    const limit = url.searchParams.get('limit');
    if (limit) result = result.slice(0, Number(limit));
  } else if (req.method === 'POST') {
    result = [].concat(body).map(value => table === 'slides' ? { ...row({}), ...value } : { id: db[table].length + 1, at: iso(0), detail: null, ...value });
    const bad = result.map(r => violation(table, r)).find(Boolean);
    if (bad) return [400, { code: bad === 'slides_fixed_key_key' ? '23505' : '23514', message: 'check: ' + bad }];
    db[table].push(...result);
  } else if (req.method === 'PATCH') {
    const targets = db[table].filter(match);
    const bad = targets.map(r => violation(table, { ...r, ...body })).find(Boolean);
    if (bad) return [400, { code: bad === 'slides_fixed_key_key' ? '23505' : '23514', message: 'check: ' + bad }];
    result = targets.map(r => Object.assign(r, body));
  } else if (req.method === 'DELETE') {
    result = db[table].filter(match);
    db[table] = db[table].filter(r => !result.includes(r));
  } else return [405, {}];
  if ((req.headers.accept || '').includes('vnd.pgrst.object')) {
    return result.length === 1 ? [200, result[0]] : [406, { code: 'PGRST116', details: 'The result contains ' + result.length + ' rows', message: 'Tek satır değil' }];
  }
  if (req.method !== 'GET' && !(req.headers.prefer || '').includes('return=representation')) return [req.method === 'POST' ? 201 : 204, null];
  return [200, result];
}

http.createServer(async (req, res) => {
  const send = (code, body, type = 'application/json') => {
    res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' });
    res.end(body === null ? undefined : Buffer.isBuffer(body) || typeof body === 'string' ? body : JSON.stringify(body));
  };
  try {
    if (req.method === 'OPTIONS') return send(204, null);
    const url = new URL(req.url, origin), p = decodeURIComponent(url.pathname);
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks), authed = req.headers.authorization === 'Bearer ' + token;
    const json = () => raw.length ? JSON.parse(raw) : {};
    if (p === '/auth/v1/token') {
      return json().password === 'deneme' || url.searchParams.get('grant_type') === 'refresh_token'
        ? send(200, { access_token: token, token_type: 'bearer', expires_in: 86400, expires_at: Math.floor(Date.now() / 1000) + 86400, refresh_token: 'yenile', user })
        : send(400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
    }
    if (p === '/auth/v1/user') return send(200, user);
    if (p === '/auth/v1/logout') return send(204, null);
    if (p.startsWith('/rest/v1/')) return send(...rest(req, url, ['POST', 'PATCH'].includes(req.method) ? json() : null, authed));
    if (p.startsWith('/storage/v1/object/public/media/')) {
      const name = p.split('/media/')[1];
      if (uploads.has(name)) return send(200, uploads.get(name).data, uploads.get(name).type);
      return /^ornek\d?\.jpg$/.test(name) ? send(200, await readFile(path.join(root, 'media/afis.jpg')), 'image/jpeg') : send(404, {});
    }
    if (p.startsWith('/storage/v1/object/media')) {
      if (!authed) return send(403, { message: 'Yetki yok' });
      if (req.method === 'DELETE') return send(200, (json().prefixes || []).filter(name => uploads.delete(name)).map(name => ({ name })));
      const name = p.split('/media/')[1];
      let data = raw, type = req.headers['content-type'];
      const boundary = /boundary=(.+)$/.exec(type || '')?.[1];
      if (boundary) {
        const form = await new Response(raw, { headers: { 'content-type': type } }).formData();
        const file = [...form.values()].find(value => typeof value !== 'string');
        data = Buffer.from(await file.arrayBuffer()); type = file.type;
      }
      uploads.set(name, { data, type });
      return send(200, { Key: 'media/' + name, Id: randomUUID(), path: name });
    }
    const file = path.resolve(root, '.' + (p.endsWith('/') ? p + 'index.html' : p));
    if (!file.startsWith(root + path.sep) || file.includes(path.sep + '.git')) return send(404, 'yok', 'text/plain');
    let data = await readFile(file);
    if (p === '/js/config.js') data = data.toString().replace(/https:\/\/[a-z0-9]+\.supabase\.co/, origin);
    const type = TYPES[path.extname(file)] || 'application/octet-stream', range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (range) {
      const start = Number(range[1]), end = Math.min(range[2] ? Number(range[2]) : data.length - 1, data.length - 1);
      res.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${data.length}`, 'content-length': end - start + 1 });
      return res.end(data.subarray(start, end + 1));
    }
    send(200, data, type);
  } catch (error) {
    send(error.code === 'ENOENT' ? 404 : 500, { message: error.message });
  }
}).listen(port, '127.0.0.1', () => console.log('Deneme sunucusu: ' + origin + '/  panel: ' + origin + '/admin/'));
