import { URL, KEY, PANEL_EMAIL, mediaUrl } from '../js/config.js';
import {
  CLOCK_DEFAULTS, CLOCK_DESIGNS, CLOCK_THEMES, FIXED_DURATION, FIXED_NAMES, TEMPLATES, TEMPLATE_MEDIA,
  clockData, isActive, validData, validDuration, validFixed,
} from '../js/playlist.js?v=12';
import { PRESETS, render, slideStyle } from '../js/templates.js?v=12';
import { createClock } from '../js/clock.js?v=12';
import { drawTemplate } from './drawings.js?v=12';
import { startLoginPlane } from './login-plane.js?v=10';

const $ = id => document.getElementById(id);
const pageButtons = [...document.querySelectorAll('[data-page]')];
const steps = [...document.querySelectorAll('.step')];
const stepButtons = [...document.querySelectorAll('.steps button')];
const formats = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp',
  'image/gif': '.gif', 'video/mp4': '.mp4', 'video/webm': '.webm',
};
const styleFields = ['bg', 'accent', 'text', 'radius', 'align', 'textPos'];
const MAX_FILE = 50 * 1024 * 1024;
const LAST_STEP = steps.length - 1;
const groups = [
  ['Medya', 'Fotoğraf veya video öne çıkar', ['kutu', 'bant', 'tamekran', 'yanyana', 'galeri']],
  ['Bilgi', 'Yazı ve sayı öne çıkar', ['duyuru', 'etkinlik', 'gerisayim', 'sayi', 'kutlama', 'program']],
  ['Hazır slaytlar', 'Her birinden bir tane olur', ['clock', 'video', 'poster']],
];
const APPEARANCE_STEP = 2;
const fixedFiles = { video: '../media/f3p.mp4', poster: '../media/afis.jpg' };
const designHints = { rota: 'Uçak, dakika boyunca rotayı uçar', tabela: 'Havaalanı panosu gibi', kokpit: 'Uçak göstergesi gibi' };
const imageTypes = Object.keys(formats).filter(type => type.startsWith('image/')), videoTypes = Object.keys(formats).filter(type => type.startsWith('video/'));
const describe = {
  kutu: 'Çerçeve içinde', bant: 'Boydan boya', tamekran: 'Bütün ekran', yanyana: 'Yanında yazı', galeri: '2–4 fotoğraf',
  duyuru: 'Büyük yazı', etkinlik: 'Tarih, saat, yer', gerisayim: 'Bir güne kalan süre', sayi: 'Tek sayı öne çıkar',
  kutlama: 'İsim ve tebrik', program: 'Saatli liste',
  clock: '3 tasarım, sınav sayacı', video: 'Tanıtım videosu', poster: 'Tam ekran görsel',
};
// Şablona göre başlık alanı: [etiket, zorunlu mu, boşsa uyarı, ipucu]
const titleField = {
  duyuru: ['Başlık', true, 'Duyuru için bir başlık yaz.'],
  etkinlik: ['Etkinliğin adı', true, 'Etkinliğin adını yaz.'],
  gerisayim: ['Neye geri sayılıyor?', true, 'Neye geri sayıldığını yaz.', 'Örnek: Yarışmaya kalan'],
  sayi: ['Sayının adı', true, 'Sayının neyi gösterdiğini yaz.', 'Örnek: Toplam uçuş'],
  kutlama: ['Üst başlık', false, '', 'Boş bırakırsan “Tebrikler” yazar.'],
};
// Bir veri alanının tek başına geçerli hali; hatanın hangi alandan geldiğini bulmak için.
const goodData = {
  etkinlik: { date: '2026-01-01', time: '', place: '' }, gerisayim: { target: '2026-01-01T09:00' },
  sayi: { number: '1' }, kutlama: { name: 'A' },
};
let supabase, signedIn = false, rows = [], busy = false, page;
let edited, file, objectUrl, mediaRemoved = false, gallery = [], step, previewKey, designKey, usualDuration;
let dirty = false, sizeCheck = 0;
let thumbs = new Map(), stopPlane, planeWanted = false, announcement;

function element(tag, content) {
  const node = document.createElement(tag);
  if (content != null) node.textContent = content;
  return node;
}

function status(id, message = '', error = false) {
  $(id).textContent = message;
  $(id).classList.toggle('error', error);
}

function dataOf({ data, error }, message) {
  if (error) throw new Error(message);
  return data;
}

const isFixed = key => Object.hasOwn(FIXED_NAMES, key ?? '');

function fileMode(template) {
  return isFixed(template) ? (template === 'clock' ? 'none' : 'optional') : TEMPLATE_MEDIA[template];
}

function clockLabel(data) {
  const { design, theme } = clockData(data);
  return CLOCK_DESIGNS[design] + ', ' + CLOCK_THEMES[theme];
}

function label(row) {
  // Kutlamada üst başlık hep aynıdır; satırı isim ayırt eder.
  if (row.template === 'kutlama' && row.data?.name) return (row.title?.trim() || 'Tebrikler') + ': ' + row.data.name;
  return isFixed(row.fixed_key) ? FIXED_NAMES[row.fixed_key] : row.title?.trim() || TEMPLATES[row.template] || 'Özel slayt';
}

function durationLabel(row) {
  return row.fixed_key === 'video' || (TEMPLATE_MEDIA[row.template] !== 'none' && row.media_type === 'video')
    ? 'Video süresi' : row.duration_s + ' sn';
}

const shortDate = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const longDate = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const clockTime = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit' });

function timeOf(value) {
  const time = value ? new Date(value).getTime() : NaN;
  return Number.isNaN(time) ? null : time;
}

function stateOf(row, now = Date.now()) {
  if (isActive(row, now)) return 'live';
  const start = timeOf(row.starts_at), end = timeOf(row.ends_at);
  return start !== null && start > now && !(end !== null && end <= now) ? 'planned' : 'expired';
}

function mediaPaths(row) {
  const list = Array.isArray(row?.data?.media) ? row.data.media : [];
  return new Set([row?.media_path, ...list].filter(path => typeof path === 'string' && path));
}

async function readRows() {
  return dataOf(await supabase.from('slides').select('*').order('position').order('id'), 'Slaytlar okunamadı. Bağlantını kontrol et.');
}

async function log(action, detail = '') {
  try {
    const { error } = await supabase.from('activity_log').insert({ who: 'Panel', action, detail: [...detail].slice(0, 300).join('') });
    if (!error) return '';
  } catch {
    // Slayt kaydedildiyse geçmiş hatası yüzünden geri alınmaz.
  }
  return ' İşlem geçmişe yazılamadı.';
}

function showLogin() {
  $('login').hidden = false;
  $('panel').hidden = true;
  signedIn = false;
  dirty = false;
  closeScreen();
  clearSlides();
  clearPreview();
  if (!busy) clearMedia();
  startPlane();
}

async function startPlane() {
  if (planeWanted) return;
  planeWanted = true;
  const stop = await startLoginPlane($('login-plane'), () => planeWanted);
  if (planeWanted) stopPlane = stop;
  else stop?.();
}

function endPlane() {
  planeWanted = false;
  stopPlane?.();
  stopPlane = undefined;
}

async function openPanel() {
  signedIn = true;
  $('panel').hidden = false;
  $('login').hidden = true;
  endPlane();
  await navigate('slides');
}

// Ortak şifrenin yanında yalnız bu adlar kabul edilir. Asıl koruma şifredir.
const USERNAMES = ['kayra', 'poyraz', 'muhammed'];

$('login-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (!supabase || $('login-button').disabled) return;
  if (!USERNAMES.includes($('username').value.trim().toLocaleLowerCase('tr'))) {
    status('login-status', 'Bu kullanıcı adıyla giriş yapılamaz.', true);
    $('username').focus();
    return;
  }
  $('login-button').disabled = true;
  status('login-status', 'Giriş yapılıyor…');
  try {
    const input = $('password');
    const request = supabase.auth.signInWithPassword({ email: PANEL_EMAIL, password: input.value });
    input.value = '';
    const { error } = await request;
    if (error) {
      status('login-status', error.code === 'invalid_credentials' || error.status === 400
        ? 'Şifre yanlış. Tekrar dene.' : 'Giriş yapılamadı. Bağlantını kontrol edip tekrar dene.', true);
      input.focus();
      return;
    }
    const warning = await log('giriş yaptı');
    status('login-status');
    await openPanel();
    if (warning) status('panel-status', 'Giriş yapıldı.' + warning, true);
  } catch {
    status('login-status', 'Giriş tamamlanamadı. Tekrar dene.', true);
  } finally {
    $('password').value = '';
    $('login-button').disabled = false;
  }
});

$('logout').addEventListener('click', async () => {
  if (busy || !mayLeave()) return;
  await operate('panel-status', 'Çıkış yapılıyor…', async () => {
    dataOf(await supabase.auth.signOut({ scope: 'local' }), 'Çıkış yapılamadı. Tekrar dene.');
    showLogin();
    $('username').focus();
  });
});

function selectPage(destination, menu = destination) {
  page = destination;
  for (const button of pageButtons) {
    button.removeAttribute('aria-current');
    if (button.dataset.page === menu) button.setAttribute('aria-current', 'page');
    $(button.dataset.page).hidden = button.dataset.page !== page;
  }
  if (page !== 'wizard') {
    clearMedia();
    clearPreview();
  }
  if (page !== 'slides') clearSlides();
  $(page + '-title').focus();
}

function mayLeave() {
  return !dirty || confirm('Kaydedilmemiş değişiklikler silinsin mi?');
}

addEventListener('beforeunload', event => {
  if (dirty || busy) event.preventDefault();
});

async function navigate(destination, slide) {
  if (busy || !signedIn || !mayLeave()) return;
  dirty = false;
  selectPage(destination, slide ? 'slides' : destination);
  status('panel-status');

  if (page === 'wizard') {
    const form = $('wizard-form');
    form.inert = true;
    const opened = await operate('panel-status', 'Slayt sırası yükleniyor…', async () => {
      try {
        rows = await readRows();
      } catch {
        throw new Error('Sihirbaz açılamadı. Slaytlar okunamadı. Bağlantını kontrol edip tekrar dene.');
      }
      if (slide && !rows.some(row => row.id === slide.id)) throw new Error('Bu slayt artık listede yok.');
      startWizard(slide ? rows.find(row => row.id === slide.id) : null);
    });
    form.inert = false;
    if (!opened) {
      edited = null;
      step = 0;
      form.reset();
      status('wizard-status');
      selectPage('slides');
      drawSlides();
    }
  } else if (page === 'slides') {
    clearSlides();
    await operate('panel-status', 'Slaytlar yükleniyor…', loadSlides);
  } else if (page === 'breaking') {
    $('breaking-body').hidden = true;
    await operate('panel-status', 'Duyuru yükleniyor…', loadAnnouncement);
  } else {
    $('log-list').replaceChildren();
    $('history-empty').hidden = true;
    await operate('panel-status', 'Geçmiş yükleniyor…', loadHistory);
  }
}

for (const button of pageButtons) button.addEventListener('click', () => navigate(button.dataset.page));
$('new-slide').addEventListener('click', () => navigate('wizard'));

async function operate(statusId, waiting, task) {
  if (busy || !signedIn) return false;
  busy = true;
  $('panel').setAttribute('aria-busy', 'true');
  $('next').disabled = true;
  status(statusId, waiting);
  try {
    const result = await task();
    status(statusId, result?.message, result?.warning);
    return true;
  } catch (error) {
    status(statusId, error.message || 'İşlem tamamlanamadı.', true);
    return false;
  } finally {
    busy = false;
    $('panel').removeAttribute('aria-busy');
    $('next').disabled = false;
    if (!signedIn) clearMedia();
  }
}

async function loadSlides() {
  rows = await readRows();
  drawSlides();
  if (!rows.length) return { message: 'Henüz slayt yok.' };
}

// Küçük resimler tek gözlemciyle ölçeklenir; satır atılınca gözlem de biter.
const thumbSizes = new ResizeObserver(entries => {
  for (const { target } of entries) scaleScene(target);
});

function scaleScene(box) {
  const scene = box.firstElementChild;
  if (scene && box.clientWidth) scene.style.transform = 'scale(' + box.clientWidth / 1920 + ')';
}

// Saatin zamanlayıcısı kutusuyla birlikte kapanır.
const clocks = new WeakMap();

function clockScene(data, start = false) {
  const clock = createClock(data, { live: false });
  clocks.set(clock.node, clock);
  if (start) clock.start();
  return clock.node;
}

function fixedScene(row, url) {
  if (row.fixed_key === 'clock') return clockScene(row.data);
  const scene = element('article'), video = row.fixed_key === 'video', media = element(video ? 'video' : 'img');
  scene.className = 'fixed-scene';
  if (video) Object.assign(media, { muted: true, playsInline: true });
  else media.alt = '';
  media.src = url || fixedFiles[row.fixed_key];
  scene.append(media);
  return scene;
}

function releaseScene(node) {
  for (const scene of node.children) clocks.get(scene)?.dispose();
  for (const video of node.querySelectorAll('video')) {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
}

function clearSlides() {
  for (const { box } of thumbs.values()) {
    thumbSizes.unobserve(box);
    releaseScene(box);
  }
  thumbs.clear();
  $('slide-list').replaceChildren();
  $('slide-count').textContent = '';
}

function buildThumb(row) {
  const box = element('div');
  box.className = 'thumb';
  box.setAttribute('aria-hidden', 'true');
  box.inert = true;
  try {
    const scene = row.kind === 'fixed' ? fixedScene(row, mediaUrl(row.media_path))
      : render(row, mediaUrl(row.media_path), row.template === 'galeri' ? [...mediaPaths({ data: row.data })].map(mediaUrl) : []);
    for (const video of scene.querySelectorAll('video')) {
      // Yalnız ilk kare: oynatma yok, dosyanın tamamı indirilmez.
      video.autoplay = false;
      video.muted = true;
      video.preload = 'metadata';
      video.src = video.getAttribute('src') + (row.fixed_key === 'video' && !row.media_path ? '#t=3' : '#t=0.1');
    }
    for (const image of scene.querySelectorAll('img')) image.loading = 'lazy';
    box.append(scene);
  } catch {
    box.textContent = label(row);
  }
  thumbSizes.observe(box);
  return box;
}

function thumbOf(row) {
  const key = JSON.stringify([row.kind, row.fixed_key, row.template, row.style, row.title, row.body, row.data, row.media_path, row.media_type]);
  const known = thumbs.get(row.id);
  if (known?.key === key) return known.box;
  if (known) {
    thumbSizes.unobserve(known.box);
    releaseScene(known.box);
  }
  const box = buildThumb(row);
  thumbs.set(row.id, { key, box });
  return box;
}

const LAST_SLIDE = 'Son kalan slayt silinemez. Silmek için önce yeni bir slayt ekle.';

function drawSlides() {
  const ids = new Set(rows.map(row => row.id));
  for (const [id, { box }] of thumbs) {
    if (ids.has(id)) continue;
    thumbSizes.unobserve(box);
    releaseScene(box);
    thumbs.delete(id);
  }
  $('slide-list').replaceChildren(...rows.map((row, index) => {
    const li = element('li');
    li.className = 'slide-row';
    li.dataset.id = row.id;
    const handle = element('span');
    handle.className = 'handle';
    handle.title = 'Sürükleyerek sırala';
    handle.setAttribute('aria-hidden', 'true');
    handle.addEventListener('pointerdown', event => startDrag(event, li));
    const number = element('span', index + 1);
    number.className = 'order';
    const info = element('div');
    info.className = 'slide-info';
    const badge = element('span');
    badge.className = 'badge';
    const until = element('span');
    until.className = 'until';
    const state = element('p');
    state.className = 'slide-state';
    state.append(badge, until);
    const meta = element('p', [row.kind === 'fixed' ? 'Hazır slayt' : TEMPLATES[row.template] || 'Özel slayt',
      durationLabel(row)].join(' · '));
    meta.className = 'hint';
    info.append(element('h2', label(row)), meta, state);
    const actions = element('div');
    actions.className = 'slide-actions';

    function action(text, click, disabled = false) {
      const button = element('button', text);
      button.type = 'button';
      button.disabled = disabled;
      button.dataset.action = text;
      button.setAttribute('aria-label', label(row) + ' — ' + text);
      button.addEventListener('click', click);
      actions.append(button);
      return button;
    }

    action('Yukarı', () => moveSlide(row.id, -1), index === 0);
    action('Aşağı', () => moveSlide(row.id, 1), index === rows.length - 1);
    action('Düzenle', () => navigate('wizard', row));
    const remove = action('Sil', () => deleteSlide(row), rows.length === 1);
    remove.className = 'danger';
    if (remove.disabled) {
      const reason = element('p', LAST_SLIDE);
      reason.className = 'hint';
      reason.id = 'last-slide';
      remove.setAttribute('aria-describedby', reason.id);
      info.append(reason);
    }
    li.append(handle, number, thumbOf(row), info, actions);
    return li;
  }));
  $('drag-hint').hidden = rows.length < 2;
  drawStates();
}

// Etiketler saate bağlıdır; sayfa açık kaldıkça tazelenir.
function drawStates() {
  const now = Date.now(), count = { live: 0, planned: 0, expired: 0 };
  for (const li of $('slide-list').children) {
    const row = rows.find(item => item.id === li.dataset.id);
    if (!row) continue;
    const state = stateOf(row, now), end = timeOf(row.ends_at);
    count[state]++;
    li.dataset.state = state;
    const badge = li.querySelector('.badge');
    badge.dataset.state = state;
    badge.textContent = { live: 'Yayında', planned: 'Planlı · ' + (state === 'planned' ? shortDate.format(timeOf(row.starts_at)) : ''), expired: 'Süresi doldu' }[state];
    li.querySelector('.until').textContent = end === null ? '' : shortDate.format(end) + (state === 'expired' ? ' tarihinde bitti' : ' tarihinde biter');
  }
  $('slide-count').textContent = rows.length ? [
    count.live + ' yayında', count.planned && count.planned + ' planlı', count.expired && count.expired + ' süresi dolmuş',
  ].filter(Boolean).join(' · ') : '';
}

setInterval(() => {
  if (!signedIn || busy) return;
  if (page === 'slides') drawStates();
  if (page === 'breaking' && announcement) drawAnnouncement();
}, 15000);

function startDrag(event, li) {
  if (busy || event.button || !event.isPrimary || rows.length < 2) return;
  event.preventDefault();
  const list = $('slide-list'), handle = event.currentTarget;
  const others = [...list.children].filter(item => item !== li);
  const from = [...list.children].indexOf(li);
  const mark = element('li');
  mark.className = 'drop-mark';
  mark.setAttribute('aria-hidden', 'true');
  const startY = event.clientY + scrollY;
  let y = event.clientY, target = from, frame;
  handle.setPointerCapture(event.pointerId);
  li.classList.add('dragging');
  list.classList.add('sorting');
  list.append(mark);

  // Yerler sürükleme başında ölçülür; öteki satırlar yalnız görünüşte kayıp boşluk açar.
  const slots = others.map(item => ({ top: item.offsetTop, height: item.offsetHeight }));
  const own = { top: li.offsetTop, height: li.offsetHeight };
  const room = own.height + (parseFloat(getComputedStyle(list).rowGap) || 0);
  mark.style.height = own.height + 'px';

  function place() {
    li.style.transform = 'translateY(' + (y + scrollY - startY) + 'px)';
    const at = y - list.getBoundingClientRect().top;
    target = slots.filter(slot => at > slot.top + slot.height / 2).length;
    others.forEach((item, i) => {
      const shift = i >= from && i < target ? -room : i < from && i >= target ? room : 0;
      item.style.transform = shift ? 'translateY(' + shift + 'px)' : '';
    });
    const last = slots[target - 1];
    mark.style.top = (target === from ? own.top : target > from ? last.top + last.height - own.height : slots[target].top) + 'px';
  }
  function scroll() {
    if (!li.isConnected) return finish(false);
    const edge = 80, speed = y < edge ? y - edge : y > innerHeight - edge ? y - innerHeight + edge : 0;
    if (speed) {
      scrollBy({ top: speed / 5, behavior: 'instant' });
      place();
    }
    frame = requestAnimationFrame(scroll);
  }
  function move(next) {
    if (next.pointerId !== event.pointerId) return;
    y = next.clientY;
    place();
  }
  function finish(save) {
    cancelAnimationFrame(frame);
    listeners.abort();
    li.classList.remove('dragging');
    for (const item of [li, ...others]) item.style.transform = '';
    list.classList.remove('sorting');
    mark.remove();
    if (!save || target === from) return;
    // Yeni sıra hemen görünür; kaydedilemezse gerçek liste geri yüklenir.
    list.insertBefore(li, others[target] || null);
    dropSlide(li.dataset.id, others[target - 1]?.dataset.id);
  }
  const listeners = new AbortController(), { signal } = listeners;
  handle.addEventListener('pointermove', move, { signal });
  handle.addEventListener('pointerup', () => finish(true), { signal });
  handle.addEventListener('pointercancel', () => finish(false), { signal });
  handle.addEventListener('lostpointercapture', () => finish(false), { signal });
  addEventListener('keydown', key => {
    if (key.key === 'Escape') finish(false);
  }, { signal });
  place();
  scroll();
}

async function setPosition(id, before, after) {
  const changed = dataOf(await supabase.from('slides').update({ position: after, updated_by: 'Panel' }).eq('id', id)
    .eq('position', before).select('id,updated_at').maybeSingle(), 'Slayt sırası kaydedilemedi.');
  if (!changed) throw new Error('Slayt sırası başka bir oturumda değişti. Listeyi yenileyip tekrar dene.');
  return changed.updated_at;
}

async function restoreOrder(changes) {
  let restored = true;
  for (const { id, before, after } of changes.reverse()) {
    try {
      await setPosition(id, after, before);
    } catch {
      // Taşıma hiç kaydedilmemiş ya da geri almanın yanıtı kaybolmuş olabilir: satır zaten yerindeyse sorun yok.
      try {
        const { data, error } = await supabase.from('slides').select('position').eq('id', id).maybeSingle();
        if (error || data?.position !== before) restored = false;
      } catch {
        restored = false;
      }
    }
  }
  return restored;
}

async function writeOrder(order) {
  const remaining = order.map((row, index) => ({ id: row.id, before: row.position, target: index + 1 }))
    .filter(row => row.before !== row.target);
  const positions = new Map(order.map(row => [row.id, row.position]));
  const spare = 1 + order.reduce((max, row) => Math.max(max, row.position), order.length);
  const changes = [];
  try {
    while (remaining.length) {
      // Boş konum kullanmak, konumlar benzersiz olduğunda da yer değiştirmeyi sağlar.
      const taken = new Set(positions.values());
      const ready = remaining.find(row => !taken.has(row.target));
      const row = ready || remaining[0];
      const after = ready ? row.target : spare;
      // Yanıt kaybolsa da değişiklik kaydedilmiş olabilir; geri alma listesine önce yazılır.
      const change = { id: row.id, before: row.before, after };
      changes.push(change);
      change.updatedAt = await setPosition(row.id, row.before, after);
      positions.set(row.id, after);
      row.before = after;
      if (ready) remaining.splice(remaining.indexOf(row), 1);
    }
    return changes;
  } catch (error) {
    if (!await restoreOrder(changes)) throw new Error(error.message + ' Önceki sıra tam geri alınamadı.');
    throw error;
  }
}

async function refreshAfterFailure() {
  try {
    await loadSlides();
  } catch {
    // İşlem hatası ekranda kalsın.
  }
}

async function saveOrder(order, id) {
  try {
    await writeOrder(order);
  } catch (error) {
    await refreshAfterFailure();
    throw error;
  }
  const index = order.findIndex(row => row.id === id);
  const warning = await log('sıra değiştirdi', "'" + label(order[index]) + "' · " + (index + 1) + '. sıra');
  rows = order.map((row, i) => ({ ...row, position: i + 1 }));
  drawSlides();
  return { index, result: { message: 'Sıra kaydedildi.' + warning, warning: !!warning } };
}

async function moveSlide(id, direction) {
  if (busy) return;
  await operate('panel-status', 'Sıra kaydediliyor…', async () => {
    const fresh = await readRows();
    const index = fresh.findIndex(row => row.id === id);
    const other = index + direction;
    if (index < 0 || other < 0 || other >= fresh.length) {
      rows = fresh;
      drawSlides();
      return { message: 'Liste güncellendi. Slaytın sırasını tekrar kontrol et.', warning: true };
    }
    [fresh[index], fresh[other]] = [fresh[other], fresh[index]];
    const { result } = await saveOrder(fresh, id);
    const actions = $('slide-list').children[other].querySelectorAll('button');
    const preferred = actions[direction === -1 ? 0 : 1];
    (preferred.disabled ? actions[direction === -1 ? 1 : 0] : preferred).focus();
    return result;
  });
}

async function dropSlide(id, afterId) {
  const saved = await operate('panel-status', 'Sıra kaydediliyor…', async () => {
    const fresh = await readRows();
    const moved = fresh.find(row => row.id === id);
    const order = fresh.filter(row => row.id !== id);
    const after = afterId ? order.findIndex(row => row.id === afterId) : -1;
    if (!moved || (afterId && after < 0)) {
      rows = fresh;
      drawSlides();
      return { message: 'Liste başka bir oturumda değişmiş. Güncel hali yüklendi, tekrar dene.', warning: true };
    }
    order.splice(after + 1, 0, moved);
    return (await saveOrder(order, id)).result;
  });
  // Okuma bile yapılamadıysa ekrandaki geçici sırayı geri al.
  if (!saved && page === 'slides') drawSlides();
}

async function removeSlide(id) {
  return dataOf(await supabase.from('slides').delete().eq('id', id)
    .select('id,media_path,data').maybeSingle(), 'Slayt silinemedi.');
}

async function removeUnusedMedia(path, mayBeMissing = false) {
  if (!path) return '';
  try {
    // Galeriler dosyayı data.media içinde tutar; bu yüzden bütün satırlara bakılır.
    const { data, error } = await supabase.from('slides').select('id,media_path,data');
    if (error || !Array.isArray(data)) return ' Medya dosyasının kullanım durumu doğrulanamadı, dosya silinmedi.';
    if (data.some(row => mediaPaths(row).has(path))) return '';
    const result = await supabase.storage.from('media').remove([path]);
    // Depo, silinen dosyaları döndürür; boş yanıt hiçbir şey silinmedi demektir.
    if (!result.error && (result.data?.length || mayBeMissing)) return '';
  } catch {
    // Dosya silme hatasını, veritabanındaki işlemin sonucundan ayrı göster.
  }
  return ' Medya dosyası silinemedi.';
}

async function removeUnusedFiles(paths, unconfirmed) {
  const warnings = new Set();
  for (const path of paths) warnings.add(await removeUnusedMedia(path, path === unconfirmed));
  return [...warnings].join('');
}

async function deleteSlide(row) {
  if (busy || !confirm('“' + label(row) + '” slaytı silinsin mi?' +
    (row.kind === 'fixed' ? ' İstersen sonra Yeni Slayt bölümünden tekrar ekleyebilirsin.' : ''))) return;
  await operate('panel-status', 'Slayt siliniyor…', async () => {
    // Liste başka bir oturumda kısalmış olabilir; ekran boş kalmasın.
    const fresh = await readRows();
    if (fresh.length === 1 && fresh[0].id === row.id) {
      rows = fresh;
      drawSlides();
      throw new Error(LAST_SLIDE);
    }
    const shown = fresh.find(item => item.id === row.id);
    if (shown && shown.updated_at !== row.updated_at) {
      rows = fresh;
      drawSlides();
      throw new Error('Bu slayt başka bir oturumda değişti. Son hâline bakıp tekrar dene.');
    }
    const deleted = await removeSlide(row.id);
    if (!deleted) throw new Error('Slayt bulunamadı. Listeyi yenileyip tekrar dene.');
    const warning = await log('slayt sildi', "'" + label(row) + "'") + await removeUnusedFiles(mediaPaths(deleted));
    rows = rows.filter(item => item.id !== row.id);
    drawSlides();
    $('slides-title').focus();
    await refreshAfterFailure();
    return { message: 'Slayt silindi.' + warning, warning: !!warning };
  });
}

async function loadHistory() {
  const records = dataOf(await supabase.from('activity_log').select('at,action,detail')
    .order('at', { ascending: false }).limit(200), 'Geçmiş okunamadı. Bağlantını kontrol et.');
  const format = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'medium' });
  const list = records.map(record => {
    const tr = element('tr');
    const date = new Date(record.at);
    tr.append(...[Number.isNaN(date.getTime()) ? '—' : format.format(date), record.action, record.detail]
      .map(value => element('td', value)));
    return tr;
  });
  $('history-empty').hidden = list.length !== 0;
  $('log-list').replaceChildren(...list);
}

for (const [name, hint, keys] of groups) {
  const group = element('fieldset');
  group.className = 'template-group';
  group.dataset.fixed = keys.some(isFixed);
  const legend = element('legend', name);
  legend.append(element('small', hint));
  const options = element('div');
  options.className = 'template-options';
  for (const value of keys) {
    const card = element('label');
    const input = element('input');
    Object.assign(input, { type: 'radio', name: 'template', value });
    const tile = element('span');
    tile.className = 'template-tile';
    const caption = element('span', value === 'clock' ? 'Saat' : TEMPLATES[value] || FIXED_NAMES[value]);
    caption.className = 'template-name';
    tile.append(drawTemplate(value), caption, element('small', describe[value]));
    card.append(input, tile);
    options.append(card);
    input.addEventListener('change', () => {
      if (!isFixed(value)) $('textPos').value = slideStyle(null, value).textPos;
      // Hazır slayta uymayan dosya taşınmaz: videoya yalnız video, afişe yalnız görsel.
      if (file && isFixed(value) && fileMode(value) !== 'none' && !fileTypes(value).includes(file.type)) clearMedia(false);
      if ($('duration').value === String(usualDuration)) $('duration').value = FIXED_DURATION[value] || 10;
      usualDuration = FIXED_DURATION[value] || 10;
      showFields();
      updatePreview();
    });
  }
  group.append(legend, options);
  $('template-options').append(group);
}

for (const [value, name] of Object.entries(CLOCK_DESIGNS)) {
  const card = element('label'), input = element('input'), tile = element('span'), box = element('span'), text = element('span');
  Object.assign(input, { type: 'radio', name: 'clock-design', value });
  tile.className = 'design-tile';
  box.className = 'thumb';
  box.setAttribute('aria-hidden', 'true');
  text.append(element('b', name), element('small', designHints[value]));
  tile.append(box, text);
  card.append(input, tile);
  $('clock-designs').append(card);
  input.addEventListener('change', updatePreview);
  thumbSizes.observe(box);
}
for (const [value, name] of Object.entries(CLOCK_THEMES)) {
  const card = element('label'), input = element('input');
  Object.assign(input, { type: 'radio', name: 'clock-theme', value });
  input.addEventListener('change', updatePreview);
  card.append(input, element('span', name));
  $('clock-themes').append(card);
}

function fillClock(data) {
  radio('clock-design', data.design);
  radio('clock-theme', data.theme);
  $('clock-label').value = data.label;
  $('clock-target').value = data.target;
}

$('clock-reset').addEventListener('click', () => {
  fillClock(CLOCK_DEFAULTS);
  clearErrors();
  updatePreview();
});

// Seçenekler, yazılan sayaç ve renkle birlikte gerçek küçük saatlerdir.
function drawDesigns(data) {
  const key = data && JSON.stringify([data.theme, data.label, data.target]);
  if (designKey === key) return;
  designKey = key;
  for (const input of $('clock-designs').querySelectorAll('input')) {
    const box = input.parentNode.querySelector('.thumb');
    releaseScene(box);
    box.replaceChildren(...data ? [clockScene({ ...data, design: input.value })] : []);
    scaleScene(box);
  }
}

for (const [key, preset] of Object.entries(PRESETS)) {
  const button = element('button');
  button.type = 'button';
  button.className = 'preset';
  button.dataset.preset = key;
  const sample = element('span', 'Aa');
  sample.setAttribute('aria-hidden', 'true');
  Object.assign(sample.style, { background: preset.bg, color: preset.text, borderBottomColor: preset.accent });
  button.append(sample, preset.name);
  button.addEventListener('click', () => {
    for (const field of ['bg', 'accent', 'text']) $(field).value = preset[field];
    updatePreview();
  });
  $('presets').append(button);
}

function clearMedia(clearInput = true) {
  if (objectUrl) window.URL.revokeObjectURL(objectUrl);
  objectUrl = null;
  file = null;
  previewKey = null;
  if (clearInput) {
    $('media').value = '';
    for (const item of gallery) if (item.url) window.URL.revokeObjectURL(item.url);
    gallery = [];
  }
}

function clearPreview() {
  releaseScene($('preview'));
  $('preview').replaceChildren();
  drawDesigns();
  sizeCheck++;
  setNote('size-note', '');
}

function chosenTemplate() {
  return $('wizard-form').querySelector('input[name="template"]:checked').value;
}

function usesSingleMedia(template) {
  return ['required', 'optional'].includes(fileMode(template));
}

// datetime-local yerel saattir; veritabanına ISO yazılır.
function toLocal(iso) {
  const time = timeOf(iso);
  if (time === null) return '';
  const date = new Date(time), two = n => String(n).padStart(2, '0');
  return String(date.getFullYear()).padStart(4, '0') + '-' + two(date.getMonth() + 1) + '-' + two(date.getDate()) + 'T' + two(date.getHours()) + ':' + two(date.getMinutes());
}

function toIso(id, original) {
  const local = $(id).value;
  if (!local) return null;
  // Dokunulmayan tarih saniyesini kaybetmesin.
  if (original && toLocal(original) === local) return original;
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function radio(name, value) {
  const inputs = [...document.querySelectorAll('input[name="' + name + '"]')];
  if (value !== undefined) for (const input of inputs) input.checked = input.value === value;
  return inputs.find(input => input.checked)?.value;
}

function startWizard(slide) {
  edited = slide;
  dirty = false;
  clearMedia();
  clearPreview();
  $('wizard-form').reset();
  mediaRemoved = false;
  const fixed = slide?.kind === 'fixed';
  const template = fixed ? slide.fixed_key : Object.hasOwn(TEMPLATES, slide?.template) ? slide.template : 'kutu';
  showTemplates(slide);
  radio('template', template);
  const style = slideStyle(slide?.style, fixed ? 'kutu' : template);
  for (const key of styleFields) $(key).value = style[key];
  const data = slide?.data && typeof slide.data === 'object' ? slide.data : {};
  $('title').value = slide?.title || '';
  $('body').value = slide?.body || '';
  fillClock(clockData(template === 'clock' ? data : null));
  for (const key of ['date', 'time', 'place', 'target', 'number', 'name']) $(key).value = data[key] ?? '';
  $('program-list').replaceChildren();
  const items = Array.isArray(data.items) && data.items.length ? data.items : [{}, {}, {}];
  for (const item of items.slice(0, 8)) addProgramRow(item);
  // Var olan görsel, galeriye geçilirse ilk kare olur.
  gallery = (Array.isArray(data.media) ? data.media : slide?.media_type === 'image' && slide.media_path ? [slide.media_path] : [])
    .slice(0, 4).map(path => ({ path }));
  usualDuration = FIXED_DURATION[template] || 10;
  $('duration').value = validDuration(slide?.duration_s) ? slide.duration_s : usualDuration;
  $('starts').value = toLocal(slide?.starts_at);
  $('ends').value = toLocal(slide?.ends_at);
  radio('start', $('starts').value ? 'date' : 'now');
  radio('end', $('ends').value ? 'date' : 'never');
  $('wizard-title').textContent = slide ? 'Slaytı Düzenle' : 'Yeni Slayt';
  const others = rows.filter(row => row.id !== slide?.id);
  $('after').replaceChildren(new Option('Listenin başına', ''),
    ...others.map(row => new Option(label(row), row.id)));
  $('after').value = slide ? (rows[rows.findIndex(row => row.id === slide.id) - 1]?.id || '') : (others.at(-1)?.id || '');
  drawGallery();
  showFields();
  showDates();
  // Hazır slaytın türü değişmez; düzenleme doğrudan içerikten başlar.
  showStep(fixed ? 1 : 0);
}

function showTemplates(slide) {
  const fixed = slide?.kind === 'fixed';
  $('template-note').hidden = !fixed;
  for (const group of $('template-options').children) {
    group.hidden = !!slide && (group.dataset.fixed === 'true') !== fixed;
    if (group.dataset.fixed !== 'true') continue;
    for (const input of group.querySelectorAll('input')) {
      const listed = rows.some(row => row.fixed_key === input.value);
      input.disabled = !slide && listed;
      input.parentNode.hidden = fixed && input.value !== slide.fixed_key;
      input.parentNode.querySelector('small').textContent = input.disabled ? 'Zaten listede' : describe[input.value];
    }
  }
}

function programRows() {
  return [...$('program-list').children].map(li => {
    const [time, text] = li.querySelectorAll('input');
    return { li, time, text, item: { time: time.value, text: text.value.trim() } };
  });
}

function addProgramRow(item = {}, focus = false) {
  const li = element('li');
  const time = element('input'), text = element('input'), remove = element('button', 'Sil');
  time.type = 'time';
  time.value = item.time || '';
  text.type = 'text';
  text.maxLength = 120;
  text.placeholder = 'Ne yapılacak?';
  text.value = item.text || '';
  remove.type = 'button';
  remove.className = 'danger';
  remove.addEventListener('click', () => {
    const next = li.nextElementSibling || li.previousElementSibling;
    li.remove();
    numberProgram();
    updatePreview();
    (next?.querySelector('button') || $('program-add')).focus();
  });
  li.append(time, text, remove);
  $('program-list').append(li);
  numberProgram();
  if (focus) time.focus();
}

function numberProgram() {
  const list = [...$('program-list').children];
  list.forEach((li, i) => {
    const [time, text] = li.querySelectorAll('input');
    time.setAttribute('aria-label', (i + 1) + '. satır saati');
    text.setAttribute('aria-label', (i + 1) + '. satır yazısı');
    text.setAttribute('aria-describedby', 'program-error');
    li.querySelector('button').setAttribute('aria-label', (i + 1) + '. satırı sil');
    li.querySelector('button').disabled = list.length === 1;
  });
  $('program-add').disabled = list.length >= 8;
}

$('program-add').addEventListener('click', () => {
  addProgramRow({}, true);
  updatePreview();
});

function dataOfTemplate(template) {
  if (template === 'etkinlik') return { date: $('date').value, time: $('time').value, place: $('place').value.trim() };
  if (template === 'gerisayim') return { target: $('target').value };
  if (template === 'sayi') return { number: $('number').value.trim() };
  if (template === 'kutlama') return { name: $('name').value.trim() };
  // Tamamen boş satırlar kaydedilmez.
  if (template === 'program') return { items: programRows().map(row => row.item).filter(item => item.time || item.text) };
  if (template === 'galeri') return { media: gallery.map(item => item.path || 'yeni.jpg') };
  return {};
}

function draft() {
  const template = chosenTemplate(), mode = fileMode(template), fixed = isFixed(template);
  const kept = mode === 'optional' && mediaRemoved ? null : edited;
  const data = fixed ? (template === 'clock' ? {
    design: radio('clock-design'), theme: radio('clock-theme'), label: $('clock-label').value.trim(), target: $('clock-target').value,
  } : {}) : dataOfTemplate(template);
  const single = usesSingleMedia(template);
  const mediaType = mode === 'multi' ? 'image' : !single ? null : file ? file.type.split('/')[0] : kept?.media_path && kept.media_type || null;
  const content = fixed ? { kind: 'fixed', fixed_key: template, template: null, style: {}, title: null, body: null } : {
    kind: 'custom', template,
    style: slideStyle(Object.fromEntries(styleFields.map(key => [key, key === 'radius' ? $(key).valueAsNumber : $(key).value])), template),
    title: $('title').value.trim(), body: template === 'program' ? '' : $('body').value.trim(),
  };
  return {
    ...content, media_type: mediaType,
    media_path: mode === 'multi' ? data.media[0] || null : single ? kept?.media_path || null : null,
    duration_s: mediaType === 'video' || template === 'video' ? null : $('duration').valueAsNumber,
    data,
    starts_at: radio('start') === 'date' ? toIso('starts', edited?.starts_at) : null,
    ends_at: radio('end') === 'date' ? toIso('ends', edited?.ends_at) : null,
  };
}

function fileTypes(template) {
  return template === 'video' ? videoTypes : template === 'poster' ? imageTypes : Object.keys(formats);
}

function showFields() {
  const template = chosenTemplate(), mode = fileMode(template), fixed = isFixed(template);
  const [caption, required, , hint] = titleField[template] || ['Başlık', false];
  $('media-field').hidden = !usesSingleMedia(template);
  $('media-label').textContent = fixed ? FIXED_NAMES[template] : 'Görsel veya video' + (mode === 'optional' ? ' (isteğe bağlı)' : '');
  $('media').accept = fileTypes(template).join();
  $('media-help').textContent = 'En fazla 50 MB. ' + (template === 'video' ? 'MP4 veya WebM.' : template === 'poster' ? 'JPEG, PNG, WebP veya GIF.' : 'JPEG, PNG, WebP, GIF, MP4 veya WebM.');
  $('content-title').textContent = template === 'clock' ? 'Saatin tasarımı ve sayacı' : fixed ? 'Gösterilecek ' + (template === 'video' ? 'video' : 'görsel') : 'İçerik';
  $('clock-field').hidden = template !== 'clock';
  $('title-field').hidden = fixed;
  stepButtons[APPEARANCE_STEP].disabled = fixed;
  stepButtons[APPEARANCE_STEP].title = fixed ? 'Hazır slaytta bu adım gerekmez' : '';
  $('gallery-field').hidden = mode !== 'multi';
  $('event-field').hidden = template !== 'etkinlik';
  $('target-field').hidden = template !== 'gerisayim';
  $('number-field').hidden = template !== 'sayi';
  $('name-field').hidden = template !== 'kutlama';
  $('program-field').hidden = template !== 'program';
  $('body-field').hidden = fixed || template === 'program';
  $('title-label').textContent = caption;
  if (!required) $('title-label').append(' ', element('small', 'isteğe bağlı'));
  $('title').required = required;
  $('title-help').textContent = hint || 'Alt satıra geçmek için Enter’a bas.';
  clearErrors();
  showMedia();
}

function showMedia() {
  const slide = draft(), template = chosenTemplate(), single = usesSingleMedia(template), site = fixedFiles[template];
  const path = file ? null : single ? slide.media_path : null;
  const url = file ? objectUrl : mediaUrl(path) || site, video = template === 'video' || slide.media_type === 'video';
  const thumb = $('media-thumb');
  releaseScene(thumb);
  thumb.replaceChildren();
  if (url && single) {
    const node = element(video ? 'video' : 'img');
    if (video) {
      node.muted = true;
      node.preload = 'metadata';
    } else node.alt = '';
    node.src = url + (!video ? '' : url === site ? '#t=3' : '#t=0.1');
    thumb.append(node);
  }
  $('media-name').textContent = file?.name || (site ? (path ? 'Senin yüklediğin dosya gösteriliyor.' : 'Sitedeki asıl dosya gösteriliyor.')
    : path ? 'Mevcut medya kullanılacak.' : 'Henüz dosya seçilmedi.');
  $('media-button').textContent = site ? (template === 'video' ? 'Başka video seç' : 'Başka görsel seç') : file || path ? 'Değiştir' : 'Dosya seç';
  $('media-remove').textContent = site ? 'Sitedeki asıl dosyaya dön' : 'Kaldır';
  $('media-remove').hidden = !(file || path) || fileMode(template) !== 'optional';
}

function fileProblem(chosen, imagesOnly) {
  if (!chosen.size) return 'Bu dosya boş. Başka bir dosya seç.';
  if (chosen.size > MAX_FILE) return 'Dosya 50 MB sınırını aşıyor. Küçültüp tekrar dene.';
  if (imagesOnly && !(Object.hasOwn(formats, chosen.type) && chosen.type.startsWith('image/'))) return 'Galeriye yalnız görsel eklenir. JPEG, PNG, WebP veya GIF seç.';
  if (!Object.hasOwn(formats, chosen.type)) return 'Bu dosya türü desteklenmiyor. JPEG, PNG, WebP, GIF, MP4 veya WebM seç.';
  return '';
}

function wrongKind(chosen, template) {
  if (fileTypes(template).includes(chosen.type)) return '';
  return template === 'video' ? 'Buraya yalnız video konur. MP4 veya WebM seç.' : 'Buraya yalnız görsel konur. JPEG, PNG, WebP veya GIF seç.';
}

$('media').addEventListener('change', () => {
  const chosen = $('media').files[0];
  // Seçim penceresi iptal edilirse önceki dosya kalır.
  if (!chosen) return;
  const problem = fileProblem(chosen, false) || wrongKind(chosen, chosenTemplate());
  if (!problem) {
    clearMedia(false);
    file = chosen;
    objectUrl = window.URL.createObjectURL(file);
    mediaRemoved = false;
  }
  $('media').value = '';
  fieldError('media', problem);
  showMedia();
  updatePreview();
});

$('media-remove').addEventListener('click', () => {
  clearMedia(false);
  mediaRemoved = true;
  showMedia();
  updatePreview();
  $('media').focus();
});

$('gallery').addEventListener('change', () => {
  let problem = '';
  for (const chosen of $('gallery').files) {
    if (gallery.length >= 4) {
      problem = 'En fazla 4 görsel eklenebilir. Fazlası alınmadı.';
      break;
    }
    const reason = fileProblem(chosen, true);
    if (reason) problem = '“' + chosen.name + '” eklenmedi. ' + reason;
    else gallery.push({ file: chosen, url: window.URL.createObjectURL(chosen) });
  }
  $('gallery').value = '';
  drawGallery();
  fieldError('gallery', problem);
  updatePreview();
});

function drawGallery(focusAt, focusAction) {
  $('gallery-list').replaceChildren(...gallery.map((item, index) => {
    const li = element('li');
    const image = element('img');
    image.src = item.url || mediaUrl(item.path);
    image.alt = (index + 1) + '. görsel' + (item.file ? ': ' + item.file.name : '');
    const actions = element('div');
    const action = (key, text, name, change, disabled = false) => {
      const button = element('button', text);
      button.type = 'button';
      button.disabled = disabled;
      button.dataset.action = key;
      button.setAttribute('aria-label', (index + 1) + '. görseli ' + name);
      button.addEventListener('click', () => {
        const next = change();
        fieldError('gallery', '');
        drawGallery(next, key);
        updatePreview();
      });
      actions.append(button);
    };
    const swap = other => {
      [gallery[index], gallery[other]] = [gallery[other], gallery[index]];
      return other;
    };
    action('back', '‹', 'öne al', () => swap(index - 1), index === 0);
    action('forward', '›', 'arkaya al', () => swap(index + 1), index === gallery.length - 1);
    action('remove', 'Sil', 'sil', () => {
      if (item.url) window.URL.revokeObjectURL(item.url);
      gallery.splice(index, 1);
      return Math.min(index, gallery.length - 1);
    });
    li.append(image, actions);
    return li;
  }));
  $('gallery').disabled = gallery.length >= 4;
  if (focusAt === undefined) return;
  const buttons = $('gallery-list').children[focusAt]?.querySelectorAll('button');
  const wanted = buttons && [...buttons].find(button => button.dataset.action === focusAction && !button.disabled);
  (wanted || buttons?.[2] || $('gallery')).focus();
}

function showDates() {
  $('starts-field').hidden = radio('start') !== 'date';
  $('ends-field').hidden = radio('end') !== 'date';
}
for (const input of document.querySelectorAll('input[name="start"], input[name="end"]')) input.addEventListener('change', () => {
  showDates();
  fieldError('starts', '');
  fieldError('ends', '');
});

function setNote(id, message) {
  if ($(id).textContent !== message) $(id).textContent = message;
}

function pastNote({ template, fixed_key, data }) {
  if (fixed_key === 'clock' && data.target && new Date(data.target) <= Date.now()) return 'Hedef tarih geçmiş. Ekranda sayaç yerine sürenin bittiği yazacak.';
  if (template === 'gerisayim' && data.target && new Date(data.target) <= Date.now()) return 'Hedef tarih geçmiş. Ekranda “Başladı” yazacak.';
  if (template === 'etkinlik' && data.date && new Date(data.date + 'T23:59:59') < Date.now()) return 'Etkinlik tarihi geçmiş. Tarihi kontrol et.';
  return '';
}

// Şablon yazıyı sığdırdıktan sonra ekrandaki gerçek boyuta bakar; şablonun kendi etiketleri sayılmaz.
function checkTextSize(slide, scene) {
  const { items = [], ...fields } = slide.data;
  const own = new Set([slide.title, slide.body, fields.name, fields.number, fields.place, ...items.flatMap(item => [item.time, item.text])]
    .filter(Boolean));
  const check = ++sizeCheck;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const scale = scene.getBoundingClientRect().width / 1920;
    if (check !== sizeCheck || !scale) return;
    const small = [...scene.querySelectorAll('*')].some(node => {
      if (node.childElementCount || !node.offsetHeight || !own.has(node.textContent)) return false;
      const shrink = node.getBoundingClientRect().height / node.offsetHeight / scale;
      return parseFloat(getComputedStyle(node).fontSize) * shrink < 31.5;
    });
    setNote('size-note', small ? 'Yazı uzun olduğu için ekranda küçük görünecek. Kısaltırsan uzaktan daha rahat okunur.' : '');
  }));
}

function updatePreview() {
  const slide = draft(), fixed = slide.kind === 'fixed';
  $('radius-value').textContent = (slide.style.radius ?? $('radius').value) + ' px';
  if (!fixed) for (const button of $('presets').children) {
    const preset = PRESETS[button.dataset.preset];
    button.setAttribute('aria-pressed', String(['bg', 'accent', 'text'].every(key => preset[key].toLowerCase() === slide.style[key].toLowerCase())));
  }
  const isVideo = slide.duration_s === null;
  $('duration-field').hidden = isVideo;
  $('video-duration').hidden = !isVideo;
  const noMedia = TEMPLATE_MEDIA[slide.template] === 'required' && !file && !slide.media_path;
  const missing = (fixed ? validFixed(slide.fixed_key, slide.data, slide.media_type) : validData(slide.template, slide.data)) || (titleField[slide.template]?.[1] && !slide.title);
  setNote('preview-note', noMedia ? 'Seçeceğin görsel veya video koyu alanda görünecek.' : missing ? (fixed ? 'Eksik alanların yerinde şimdilik varsayılan görünüyor.' : 'Eksik alanlar şimdilik soluk ya da boş görünüyor.') : '');
  setNote('past-note', pastNote(slide));
  drawDesigns(slide.fixed_key === 'clock' ? slide.data : undefined);
  const url = usesSingleMedia(chosenTemplate()) ? (file ? objectUrl : mediaUrl(slide.media_path)) : '';
  const urls = slide.template === 'galeri' ? gallery.map(item => item.url || mediaUrl(item.path)) : [];
  const key = JSON.stringify([slide.style, slide.fixed_key, slide.template, slide.title, slide.body, slide.data, slide.media_type, url, urls]);
  if (previewKey === key) return;
  const scene = slide.fixed_key === 'clock' ? clockScene(slide.data, true) : fixed ? fixedScene(slide, url) : render(slide, url, urls);
  const previous = $('preview').querySelector('video');
  let previewVideo = scene.querySelector('video');
  if (previewVideo) {
    if (previous && previous.getAttribute('src') === previewVideo.getAttribute('src')) {
      previous.style.cssText = previewVideo.style.cssText;
      previewVideo.removeAttribute('src');
      previewVideo.replaceWith(previous);
      previewVideo = previous;
    }
    previewVideo.loop = true;
  }
  if (!previous || previous !== previewVideo) releaseScene($('preview'));
  $('preview').replaceChildren(scene);
  previewVideo?.play().catch(() => {});
  previewKey = key;
  scaleScene($('preview'));
  if (!fixed) return checkTextSize(slide, scene);
  sizeCheck++;
  setNote('size-note', '');
}

new ResizeObserver(() => scaleScene($('preview'))).observe($('preview'));
for (const type of ['input', 'change']) $('wizard-form').addEventListener(type, () => { dirty = true; });
// Adımların içindeki düğmeler (renk, satır, görsel) de içeriği değiştirir.
$('wizard-form').addEventListener('click', event => {
  if (event.target.closest('button')?.closest('.step')) dirty = true;
}, { capture: true });
$('wizard-form').addEventListener('input', event => {
  if (event.target.id && $(event.target.id + '-error')) fieldError(event.target.id, '');
  if (event.target.closest('#program-list')) fieldError('program', '');
  if (!['radio', 'file'].includes(event.target.type)) updatePreview();
});

function fieldError(id, message, control = $(id)) {
  $(id + '-error').textContent = message;
  if (message) control?.setAttribute('aria-invalid', 'true');
  else if (id === 'program') for (const input of $('program-list').querySelectorAll('[aria-invalid]')) input.removeAttribute('aria-invalid');
  else control?.removeAttribute('aria-invalid');
}

function clearErrors() {
  for (const node of $('wizard-form').querySelectorAll('.field-error')) node.textContent = '';
  for (const node of $('wizard-form').querySelectorAll('[aria-invalid]')) node.removeAttribute('aria-invalid');
}

// Yarım yazılmış ya da yılı eksik tarih, boş ya da çok eski tarih gibi görünür.
function dateProblem(id) {
  if ($(id).validity.badInput) return $(id).type === 'time' ? 'Saati tam yaz ya da boş bırak.' : 'Tarihi tam yaz.';
  if ($(id).type !== 'time' && $(id).value && !/^20\d\d-/.test($(id).value)) return 'Yılı dört haneli yaz. Örnek: 2027';
  return '';
}

function findProblems(index, slide) {
  const problems = [];
  const add = (id, message, control) => message && problems.push([id, message, control]);
  if (index === 1 && slide.kind === 'fixed') {
    const clock = slide.fixed_key === 'clock';
    if (clock && !slide.data.label) add('clock-label', 'Sayaç yazısını yaz.');
    if (clock) add('clock-target', dateProblem('clock-target') || (validData('gerisayim', slide.data) && 'Sayacın hedef tarih ve saatini seç.'));
    const wrong = validFixed(slide.fixed_key, slide.data, slide.media_type);
    if (!problems.length) add(clock ? 'clock-label' : 'media', wrong);
  } else if (index === 1) {
    const mode = TEMPLATE_MEDIA[slide.template];
    if (mode === 'required' && !file && !slide.media_path) add('media', 'Bu şablon için bir görsel veya video seç.');
    const [, required, message] = titleField[slide.template] || [];
    if (required && !slide.title) add('title', message);
    const dates = { etkinlik: ['date', 'time'], gerisayim: ['target'] }[slide.template] || [];
    for (const id of dates) add(id, dateProblem(id));
    const wrong = validData(slide.template, slide.data);
    const halfTime = slide.template === 'program' && programRows().find(row => row.time.validity.badInput);
    if (halfTime) add('program', 'Saati tam yaz ya da boş bırak.', halfTime.time);
    else if (wrong && slide.template === 'program') {
      const blank = programRows().find(row => row.item.time && !row.item.text);
      add('program', wrong, blank?.text || $('program-list').querySelectorAll('input')[1]);
    } else if (wrong && slide.template === 'galeri') add('gallery', wrong);
    else if (wrong) {
      const good = goodData[slide.template] || {};
      const id = Object.keys(good).find(key => validData(slide.template, { ...slide.data, [key]: good[key] }) !== wrong) || 'title';
      if (!problems.some(([known]) => known === id)) add(id, wrong);
    }
  }
  if (index === 3) {
    if (slide.duration_s !== null && !validDuration(slide.duration_s)) add('duration', 'Süreyi 3–600 arasında tam saniye olarak gir.');
    if (radio('start') === 'date') add('starts', dateProblem('starts') || (slide.starts_at ? '' : 'Başlangıç tarihini ve saatini seç.'));
    if (radio('end') === 'date') {
      add('ends', dateProblem('ends') || (!slide.ends_at ? 'Bitiş tarihini ve saatini seç.'
        : timeOf(slide.ends_at) <= Date.now() ? 'Bitiş tarihi geçmişte. İleri bir tarih seç.'
          : slide.starts_at && timeOf(slide.ends_at) <= timeOf(slide.starts_at) ? 'Bitiş, başlangıçtan sonra olmalı.' : ''));
    }
  }
  return problems;
}

// Adımdaki sorunları alanların yanında gösterir, ilkine odaklanır.
function stepIsValid(index, slide) {
  const problems = findProblems(index, slide);
  if (!problems.length) return true;
  if (step !== index) showStep(index);
  clearErrors();
  for (const [id, message, control] of problems) fieldError(id, message, control);
  (problems[0][2] || $(problems[0][0])).focus();
  return false;
}

function scheduleLabel(slide) {
  return (slide.starts_at && timeOf(slide.starts_at) > Date.now() ? longDate.format(timeOf(slide.starts_at)) + ' tarihinde başlar' : 'Hemen başlar') +
    ', ' + (slide.ends_at ? longDate.format(timeOf(slide.ends_at)) + ' tarihinde kalkar' : 'süresiz');
}

function showStep(index) {
  step = index;
  steps.forEach((section, i) => {
    section.hidden = i !== step;
    stepButtons[i].removeAttribute('aria-current');
    stepButtons[i].classList.toggle('done', i < step);
  });
  stepButtons[step].setAttribute('aria-current', 'step');
  $('back').hidden = step === 0;
  $('next').textContent = step === LAST_STEP ? 'Yayınla' : 'İleri';
  status('wizard-status');
  updatePreview();
  if (step === LAST_STEP) {
    const slide = draft();
    const after = $('after').selectedOptions[0]?.textContent;
    $('summary').replaceChildren(...[
      ['Slayt', label(slide)], ['Şablon', TEMPLATES[slide.template] || 'Hazır slayt'],
      ...slide.fixed_key === 'clock' ? [['Tasarım', clockLabel(slide.data)], ['Sayaç', slide.data.label + ' · ' + longDate.format(new Date(slide.data.target))]]
        : slide.fixed_key ? [['Dosya', file?.name || (slide.media_path ? 'Senin yüklediğin dosya' : 'Sitedeki asıl dosya')]] : [],
      ['Süre', durationLabel(slide)], ['Sıra', $('after').value ? after + ' sonrasında' : after],
      ['Yayın', scheduleLabel(slide)],
    ].flatMap(([name, value]) => [element('dt', name), element('dd', value)]));
  }
  steps[step].querySelector('h2').focus();
}

function nextStep(direction) {
  const next = step + direction;
  return stepButtons[next].disabled ? next + direction : next;
}

$('back').addEventListener('click', () => {
  if (!busy) showStep(nextStep(-1));
});

stepButtons.forEach((button, index) => button.addEventListener('click', () => {
  if (busy || index === step) return;
  const slide = draft();
  for (let i = step; i < index; i++) if (!stepIsValid(i, slide)) return;
  showStep(index);
}));

$('wizard-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  const slide = draft();
  if (step < LAST_STEP) {
    if (stepIsValid(step, slide)) showStep(nextStep(1));
    return;
  }
  // Beklerken bitiş saati geçmiş olabilir; son kez bütün adımlara bak.
  for (let i = 0; i < LAST_STEP; i++) if (!stepIsValid(i, slide)) return;
  await publish(slide);
});

async function publish(slide) {
  const afterId = $('after').value;
  const chosen = usesSingleMedia(chosenTemplate()) ? file : null;
  const pictures = slide.template === 'galeri' ? [...gallery] : [];
  const files = chosen ? [chosen] : pictures.map(item => item.file).filter(Boolean);
  let warning = '';
  const success = await operate('wizard-status', 'Slayt hazırlanıyor…', async () => {
    const uploaded = [];
    let unconfirmed, insertAttempted = false, orderChanges = [];
    const id = edited?.id || crypto.randomUUID();
    try {
      const paths = new Map();
      for (const [index, item] of files.entries()) {
        status('wizard-status', files.length > 1 ? 'Dosyalar yükleniyor… (' + (index + 1) + '/' + files.length + ')' : 'Dosya yükleniyor…');
        const path = crypto.randomUUID() + formats[item.type];
        // Yanıt kaybolsa da dosya yüklenmiş olabilir; temizlik listesine önce yazılır.
        uploaded.push(path);
        unconfirmed = path;
        dataOf(await supabase.storage.from('media').upload(path, item, { contentType: item.type, cacheControl: '31536000' }),
          'Dosya yüklenemedi. Bağlantını kontrol edip tekrar dene.');
        unconfirmed = undefined;
        paths.set(item, path);
      }
      if (chosen) slide.media_path = paths.get(chosen);
      if (pictures.length) {
        slide.data = { media: pictures.map(item => item.file ? paths.get(item.file) : item.path) };
        slide.media_path = slide.data.media[0];
      }
      status('wizard-status', 'Slayt kaydediliyor…');
      const fresh = await readRows();
      const previous = fresh.find(row => row.id === edited?.id);
      if (edited && (!previous || previous.updated_at !== edited.updated_at)) {
        throw new Error('Slayt başka bir oturumda değişti. Slaytlar menüsünden tekrar aç.');
      }
      const order = fresh.filter(row => row.id !== edited?.id);
      const after = order.findIndex(row => row.id === afterId);
      if (afterId && after < 0) throw new Error('Seçilen sıra değişti. Slaytı yeniden açıp sıra seç.');
      const anchor = order[after];
      const position = 1 + fresh.reduce((max, row) => Math.max(max, row.position), 0);
      const { kind, ...fields } = slide, row = { ...fields, updated_by: 'Panel' };
      if (!edited) {
        const twice = '“' + label(slide) + '” az önce başka bir oturumda eklendi. Slaytlar listesinden düzenleyebilirsin.';
        if (kind === 'fixed' && fresh.some(item => item.fixed_key === slide.fixed_key)) throw new Error(twice);
        insertAttempted = true;
        const added = await supabase.from('slides').insert({ ...row, id, kind, position, created_by: 'Panel' });
        // 23505: aynı hazır slayt tam bu arada eklendi.
        dataOf(added, kind === 'fixed' && added.error?.code === '23505' ? twice : 'Slayt eklenemedi. Tekrar dene.');
      }
      order.splice(after + 1, 0, previous || { id, position });
      orderChanges = await writeOrder(order);
      if (previous) {
        const change = supabase.from('slides').update({ ...row, updated_at: new Date().toISOString() }).eq('id', id).eq('kind', kind);
        const updatedAt = previous.updated_at; // sıra değişikliği bu değeri değiştirmez; arada içerik değiştiyse kayıt reddedilir
        const check = updatedAt ? change.eq('updated_at', updatedAt) : change.is('updated_at', null);
        const saved = dataOf(await check.select('id').maybeSingle(), 'Slayt güncellenemedi.');
        if (!saved) throw new Error('Slayt başka bir oturumda değişti. Slaytlar menüsünden tekrar aç.');
      }
      const detail = "'" + label(slide) + "' · " + (kind === 'fixed' ? 'hazır slayt' + (slide.fixed_key === 'clock' ? ' · ' + clockLabel(slide.data) : '') : slide.template) + ' · ' + durationLabel(slide) +
        ' · ' + (anchor ? label(anchor) + ' sonrasında' : 'listenin başında') +
        (slide.starts_at || slide.ends_at ? ' · ' + scheduleLabel(slide) : '');
      warning += await log(edited ? 'slayt düzenledi' : 'slayt ekledi', detail);
      const kept = mediaPaths(slide);
      warning += await removeUnusedFiles([...mediaPaths(previous)].filter(path => !kept.has(path)));
    } catch (error) {
      let cleanupWarning = '';
      if (!await restoreOrder(orderChanges)) cleanupWarning += ' Önceki sıra tam geri alınamadı.';
      if (insertAttempted) {
        try {
          await removeSlide(id);
        } catch {
          cleanupWarning += ' Yeni slayt geri alınamadı. Slaytlar listesini kontrol et.';
        }
      }
      // Yüklemesi onaylanmayan dosya depoda hiç olmayabilir; bulunmaması sorun değildir.
      cleanupWarning += await removeUnusedFiles(uploaded, unconfirmed);
      throw new Error(error.message + cleanupWarning);
    }
  });
  if (success) {
    dirty = false;
    await navigate('slides');
    const loadError = $('panel-status').classList.contains('error') ? ' ' + $('panel-status').textContent : '';
    const state = stateOf(slide);
    status('panel-status', (state === 'planned' ? 'Slayt kaydedildi, ' + shortDate.format(timeOf(slide.starts_at)) + ' tarihinde yayına girecek.' : 'Slayt yayınlandı.') + warning + loadError, !!(warning || loadError));
  }
}

function closeScreen() {
  if ($('screen-dialog').open) $('screen-dialog').close();
}

$('open-screen').addEventListener('click', () => {
  const frame = element('iframe');
  frame.title = 'Okul ekranı önizlemesi';
  frame.src = '../index.html';
  $('screen-frame').replaceChildren(frame);
  $('screen-dialog').showModal();
});
$('close-screen').addEventListener('click', closeScreen);
$('screen-dialog').addEventListener('click', event => {
  if (event.target === $('screen-dialog')) closeScreen();
});
$('screen-dialog').addEventListener('close', () => $('screen-frame').replaceChildren());

function announcementLive(now = Date.now()) {
  const end = timeOf(announcement?.ends_at);
  return !!announcement?.active && (end === null || end > now);
}

function schoolEnd() {
  const end = new Date();
  end.setHours(17, 0, 0, 0);
  return end.getTime();
}

function dayTime(time) {
  return (new Date(time).toDateString() === new Date().toDateString() ? 'bugün ' + clockTime.format(time) : shortDate.format(time)) + ' saatine kadar';
}

function announcementRow({ data, error }) {
  if (error && (['PGRST205', '42P01'].includes(error.code))) {
    throw new Error('Son Dakika henüz kurulmadı. Önce veritabanı güncellemesi yapılmalı; diğer sayfalar çalışmaya devam eder.');
  }
  if (error) throw new Error('Duyuru işlemi tamamlanamadı. Bağlantını kontrol edip tekrar dene.');
  if (!data) throw new Error('Son Dakika kaydı bulunamadı. Çıkış yapıp yeniden gir; sürerse veritabanı güncellemesini kontrol et.');
  return data;
}

async function loadAnnouncement() {
  announcement = undefined;
  announcement = announcementRow(await supabase.from('announcement').select('*').eq('id', 1).maybeSingle());
  $('breaking-text').value = announcement.text || '';
  fillAnnouncement();
}

function fillAnnouncement() {
  const live = announcementLive();
  drawAnnouncement();
  radio('breaking-end', live ? (announcement.ends_at ? 'keep' : 'never') : '60');
  fieldError('breaking', '', $('breaking-text'));
  $('end-error').textContent = '';
  $('breaking-body').hidden = false;
  drawBand();
}

function drawAnnouncement() {
  const now = Date.now(), live = announcementLive(now), end = timeOf(announcement.ends_at);
  $('live-card').dataset.live = live;
  $('live-badge').dataset.state = live ? 'live' : 'expired';
  $('live-badge').textContent = live ? 'Şu an yayında' : 'Bant kapalı';
  $('live-until').textContent = live ? (end === null ? 'Sen kapatana kadar' : dayTime(end).replace(/^b/, 'B')) : '';
  $('live-text').textContent = live ? announcement.text : 'Ekranda son dakika bandı yok.';
  $('breaking-remove').hidden = !live;
  $('breaking-save').textContent = live ? 'Güncelle' : 'Yayınla';
  const keep = live && end !== null;
  $('keep-choice').hidden = !keep;
  if (keep) $('keep-label').textContent = 'Aynı kalsın (' + (new Date(end).toDateString() === new Date(now).toDateString() ? clockTime : shortDate).format(end) + ')';
  if (!keep && radio('breaking-end') === 'keep') radio('breaking-end', '60');
  const late = schoolEnd() <= now;
  $('school-choice').hidden = late;
  if (late && radio('breaking-end') === 'school') radio('breaking-end', '60');
}

function breakingText() {
  return $('breaking-text').value.replace(/\s+/g, ' ').trim();
}

function drawBand() {
  const text = breakingText(), length = $('breaking-text').value.length;
  $('breaking-count').textContent = length + ' / 240';
  $('breaking-count').classList.toggle('near', length >= 220);
  $('band-text').textContent = text || 'Duyuru yazısı burada görünür';
  $('band-text').classList.toggle('sample', !text);
  scaleScene($('band-preview'));
  $('band-note').hidden = $('band-text').scrollWidth <= $('band-text').clientWidth;
}

new ResizeObserver(drawBand).observe($('band-preview'));
$('breaking-text').addEventListener('input', () => {
  fieldError('breaking', '', $('breaking-text'));
  drawBand();
});
$('breaking-ends').addEventListener('change', () => { $('end-error').textContent = ''; });

async function writeAnnouncement(change) {
  const known = announcement;
  const update = supabase.from('announcement').update({ ...change, updated_at: new Date().toISOString() }).eq('id', 1);
  const { data, error } = await (known.updated_at ? update.eq('updated_at', known.updated_at) : update.is('updated_at', null))
    .select('*').maybeSingle();
  if (error || data) {
    announcement = announcementRow({ data, error });
    return;
  }
  const fresh = announcementRow(await supabase.from('announcement').select('*').eq('id', 1).maybeSingle());
  if (fresh.updated_at === known.updated_at) throw new Error('Duyuru kaydedilemedi. Çıkış yapıp yeniden gir ve tekrar dene.');
  announcement = fresh;
  // Kullanıcının yeni yazdığı metin kaybolmasın; dokunulmadıysa güncel yazı gelir.
  if (breakingText() === known.text) $('breaking-text').value = fresh.text;
  fillAnnouncement();
  throw new Error('Duyuru başka bir oturumda değişti. Güncel hali yüklendi; kontrol edip tekrar dene.');
}

$('breaking-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || !announcement) return;
  const text = breakingText(), choice = radio('breaking-end'), live = announcementLive();
  if (!text) {
    fieldError('breaking', 'Duyuru yazısını yaz.', $('breaking-text'));
    $('breaking-text').focus();
    return;
  }
  if ((choice === 'school' && schoolEnd() <= Date.now()) || (choice === 'keep' && !live)) {
    drawAnnouncement();
    $('end-error').textContent = 'Seçtiğin saat geçti. Yeni bir bitiş seç.';
    return;
  }
  const ends = { keep: announcement.ends_at, never: null, school: new Date(schoolEnd()).toISOString() };
  const ends_at = Object.hasOwn(ends, choice) ? ends[choice] : new Date(Date.now() + Number(choice) * 60000).toISOString();
  await operate('panel-status', 'Duyuru kaydediliyor…', async () => {
    await writeAnnouncement({ text, active: true, ends_at });
    const warning = await log(live ? 'son dakika güncelledi' : 'son dakika yayınladı',
      "'" + text + "' · " + (ends_at ? dayTime(timeOf(ends_at)) : 'kapatana kadar'));
    $('breaking-text').value = announcement.text;
    fillAnnouncement();
    return { message: (live ? 'Duyuru güncellendi.' : 'Duyuru yayınlandı.') + ' Ekranda yaklaşık 1 dakika içinde görünür.' + warning, warning: !!warning };
  });
});

$('breaking-remove').addEventListener('click', async () => {
  if (busy || !announcement) return;
  await operate('panel-status', 'Duyuru kaldırılıyor…', async () => {
    const text = announcement.text;
    await writeAnnouncement({ active: false, ends_at: null });
    const warning = await log('son dakika kaldırdı', "'" + text + "'");
    fillAnnouncement();
    $('breaking-title').focus();
    return { message: 'Duyuru kaldırıldı. Ekrandan yaklaşık 1 dakika içinde kalkar.' + warning, warning: !!warning };
  });
});

try {
  localStorage.removeItem('f3p-panel-name');
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm');
  supabase = createClient(URL, KEY, { auth: { detectSessionInUrl: false } });
  supabase.auth.onAuthStateChange(event => {
    if (event === 'SIGNED_OUT') showLogin();
  });
  const { data, error } = await supabase.auth.getSession();
  if (data?.session?.user?.email === PANEL_EMAIL) {
    await openPanel();
  } else {
    startPlane();
  }
  $('login-button').disabled = false;
  status('login-status', error ? 'Oturum kontrol edilemedi. Tekrar giriş yap.' : '', !!error);
} catch {
  status('login-status', 'Panel yüklenemedi. Bağlantını kontrol edip sayfayı yenile.', true);
}
