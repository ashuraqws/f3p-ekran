import { URL, KEY, PANEL_EMAIL, mediaUrl } from '../js/config.js';
import { FIXED_NAMES, TEMPLATES, validDuration } from '../js/playlist.js';
import { render, slideStyle } from '../js/templates.js';

const $ = id => document.getElementById(id);
const pageButtons = [...document.querySelectorAll('[data-page]')];
const steps = [...document.querySelectorAll('.step')];
const stepLabels = [...document.querySelectorAll('.steps li')];
const formats = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp',
  'image/gif': '.gif', 'video/mp4': '.mp4', 'video/webm': '.webm',
};
const styleFields = ['bg', 'accent', 'text', 'radius', 'align', 'textPos'];
const nameKey = 'f3p-panel-name';
let supabase, who = '', rows = [], busy = false, page;
let edited, file, objectUrl, step, previewKey;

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

function label(row) {
  return row.kind === 'fixed' ? FIXED_NAMES[row.fixed_key] : row.title?.trim() || TEMPLATES[row.template] || 'Özel slayt';
}

function durationLabel(row) {
  return row.fixed_key === 'video' || (row.template !== 'duyuru' && row.media_type === 'video')
    ? 'Video süresi' : row.duration_s + ' sn';
}

async function readRows() {
  return dataOf(await supabase.from('slides').select('*').order('position').order('id'), 'Slaytlar okunamadı. Bağlantını kontrol et.');
}

async function log(action, detail = '') {
  try {
    const { error } = await supabase.from('activity_log').insert({ who, action, detail: [...detail].slice(0, 300).join('') });
    if (!error) return '';
  } catch {
    // Slayt kaydedildiyse geçmiş hatası yüzünden geri alınmaz.
  }
  return ' İşlem geçmişe yazılamadı.';
}

function showLogin() {
  $('login').hidden = false;
  $('panel').hidden = true;
  who = '';
  if (!busy) clearMedia();
}

async function openPanel() {
  $('user-name').textContent = who;
  $('panel').hidden = false;
  $('login').hidden = true;
  await navigate('slides');
}

$('login-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (!supabase || $('login-button').disabled) return;
  const name = $('name').value.trim();
  if (!name || [...name].length > 40) {
    status('login-status', 'Adını 1–40 karakter arasında yaz.', true);
    $('name').focus();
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
    who = name;
    localStorage.setItem(nameKey, name);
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
  if (busy) return;
  await operate('panel-status', 'Çıkış yapılıyor…', async () => {
    dataOf(await supabase.auth.signOut({ scope: 'local' }), 'Çıkış yapılamadı. Tekrar dene.');
    showLogin();
    $('password').focus();
  });
});

function selectPage(destination) {
  page = destination;
  for (const button of pageButtons) {
    button.removeAttribute('aria-current');
    if (button.dataset.page === page) button.setAttribute('aria-current', 'page');
    $(button.dataset.page).hidden = button.dataset.page !== page;
  }
  if (page !== 'wizard') {
    clearMedia();
    $('preview').replaceChildren();
  }
  $(page + '-title').focus();
}

async function navigate(destination, slide) {
  if (busy || !who) return;
  selectPage(destination);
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
      if (slide && !rows.some(row => row.id === slide.id)) throw new Error('Bu slayt artık yayında değil.');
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
    $('slide-list').replaceChildren();
    await operate('panel-status', 'Slaytlar yükleniyor…', loadSlides);
  } else {
    $('log-list').replaceChildren();
    $('history-empty').hidden = true;
    await operate('panel-status', 'Geçmiş yükleniyor…', loadHistory);
  }
}

for (const button of pageButtons) button.addEventListener('click', () => navigate(button.dataset.page));
$('new-slide').addEventListener('click', () => navigate('wizard'));

async function operate(statusId, waiting, task) {
  if (busy || !who) return false;
  busy = true;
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
    $('next').disabled = false;
    if (!who) clearMedia();
  }
}

async function loadSlides() {
  rows = await readRows();
  drawSlides();
  if (!rows.length) return { message: 'Henüz slayt yok.' };
}

function drawSlides() {
  $('slide-list').replaceChildren(...rows.map((row, index) => {
    const li = element('li');
    li.className = 'slide-row card';
    const image = row.kind === 'custom' && row.media_type === 'image' && row.media_path;
    const thumb = image ? element('img') : element('span', { clock: '◷', poster: '▧' }[row.fixed_key] ||
      (row.media_type === 'video' || row.fixed_key === 'video' ? '▶' : '▤'));
    thumb.className = 'thumb';
    thumb.setAttribute('aria-hidden', 'true');
    if (image) {
      thumb.alt = '';
      thumb.loading = 'lazy';
      thumb.src = mediaUrl(row.media_path);
    }
    const info = element('div');
    info.className = 'slide-info';
    info.append(element('h2', label(row)));
    const meta = element('p', [row.kind === 'fixed' ? 'Sabit slayt' : TEMPLATES[row.template] || 'Özel slayt',
      durationLabel(row), 'Ekleyen: ' + (row.created_by || '—')].join(' · '));
    meta.className = 'hint';
    info.append(meta);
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

    li.dataset.id = row.id;
    action('Yukarı', () => moveSlide(row.id, -1), index === 0);
    action('Aşağı', () => moveSlide(row.id, 1), index === rows.length - 1);
    if (row.kind === 'custom') {
      action('Düzenle', () => navigate('wizard', row));
      action('Sil', () => deleteSlide(row)).className = 'danger';
    }
    li.append(thumb, info, actions);
    return li;
  }));
}

async function setPosition(id, before, after) {
  const changed = dataOf(await supabase.from('slides').update({ position: after }).eq('id', id)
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
      restored = false;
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
      const updatedAt = await setPosition(row.id, row.before, after);
      changes.push({ id: row.id, before: row.before, after, updatedAt });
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
    try {
      await writeOrder(fresh);
    } catch (error) {
      await refreshAfterFailure();
      throw error;
    }
    const warning = await log('sıra değiştirdi', "'" + label(fresh[other]) + "' · " + (other + 1) + '. sıra');
    rows = fresh.map((row, i) => ({ ...row, position: i + 1 }));
    drawSlides();
    const actions = $('slide-list').children[other].querySelectorAll('button');
    const preferred = actions[direction === -1 ? 0 : 1];
    (preferred.disabled ? actions[direction === -1 ? 1 : 0] : preferred).focus();
    return { message: 'Sıra kaydedildi.' + warning, warning: !!warning };
  });
}

async function removeSlide(id) {
  return dataOf(await supabase.from('slides').delete().eq('id', id).eq('kind', 'custom')
    .select('id,media_path').maybeSingle(), 'Slayt silinemedi.');
}

async function removeUnusedMedia(path) {
  if (!path) return '';
  try {
    const { data, error } = await supabase.from('slides').select('id').eq('media_path', path).limit(1);
    if (error) return ' Medya dosyasının kullanım durumu doğrulanamadı.';
    if (data.length) return '';
    const result = await supabase.storage.from('media').remove([path]);
    if (!result.error) return '';
  } catch {
    // Dosya silme hatasını, veritabanındaki işlemin sonucundan ayrı göster.
  }
  return ' Medya dosyası silinemedi.';
}

async function deleteSlide(row) {
  if (busy || !confirm('“' + label(row) + '” slaytı silinsin mi?')) return;
  await operate('panel-status', 'Slayt siliniyor…', async () => {
    const deleted = await removeSlide(row.id);
    if (!deleted) throw new Error('Slayt bulunamadı. Listeyi yenileyip tekrar dene.');
    const warning = await log('slayt sildi', "'" + label(row) + "'") + await removeUnusedMedia(deleted.media_path);
    rows = rows.filter(item => item.id !== row.id);
    drawSlides();
    $('slides-title').focus();
    await refreshAfterFailure();
    return { message: 'Slayt silindi.' + warning, warning: !!warning };
  });
}

async function loadHistory() {
  const records = dataOf(await supabase.from('activity_log').select('at,who,action,detail')
    .order('at', { ascending: false }).limit(200), 'Geçmiş okunamadı. Bağlantını kontrol et.');
  const format = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'medium' });
  const list = records.map(record => {
    const tr = element('tr');
    const date = new Date(record.at);
    tr.append(...[Number.isNaN(date.getTime()) ? '—' : format.format(date), record.who, record.action, record.detail]
      .map(value => element('td', value)));
    return tr;
  });
  $('history-empty').hidden = list.length !== 0;
  $('log-list').replaceChildren(...list);
}

for (const [value, caption] of Object.entries(TEMPLATES)) {
  const card = element('label');
  const input = element('input');
  Object.assign(input, { type: 'radio', name: 'template', value });
  const tile = element('span');
  tile.className = 'template-tile';
  const image = element('span');
  image.className = 'mini ' + value;
  image.setAttribute('aria-hidden', 'true');
  tile.append(image, element('span', caption));
  card.append(input, tile);
  $('template-options').append(card);
  input.addEventListener('change', () => {
    $('textPos').value = slideStyle(null, value).textPos;
    updatePreview();
  });
}

function clearMedia(clearInput = true) {
  if (objectUrl) window.URL.revokeObjectURL(objectUrl);
  objectUrl = null;
  file = null;
  previewKey = null;
  if (clearInput) $('media').value = '';
}

function startWizard(slide) {
  edited = slide;
  clearMedia();
  $('preview').replaceChildren();
  $('wizard-form').reset();
  const template = Object.hasOwn(TEMPLATES, slide?.template) ? slide.template : 'kutu';
  for (const input of $('template-options').querySelectorAll('input')) input.checked = input.value === template;
  const style = slideStyle(slide?.style, template);
  for (const key of styleFields) $(key).value = style[key];
  $('title').value = slide?.title || '';
  $('body').value = slide?.body || '';
  $('duration').value = validDuration(slide?.duration_s) ? slide.duration_s : 10;
  $('wizard-title').textContent = slide ? 'Slaytı Düzenle' : 'Yeni Slayt';
  const others = rows.filter(row => row.id !== slide?.id);
  $('after').replaceChildren(new Option('Listenin başına', ''),
    ...others.map(row => new Option(label(row), row.id)));
  $('after').value = slide ? (rows[rows.findIndex(row => row.id === slide.id) - 1]?.id || '') : (others.at(-1)?.id || '');
  showMediaName();
  showStep(0);
}

function draft() {
  const template = $('template-options').querySelector('input:checked').value;
  const mediaType = template === 'duyuru' ? null : file ? file.type.split('/')[0] : edited?.media_type || null;
  return {
    template, media_type: mediaType,
    media_path: template === 'duyuru' ? null : edited?.media_path || null,
    duration_s: mediaType === 'video' ? null : $('duration').valueAsNumber,
    style: slideStyle(Object.fromEntries(styleFields.map(key => [key, key === 'radius' ? $(key).valueAsNumber : $(key).value])), template),
    title: $('title').value.trim(), body: $('body').value.trim(),
  };
}

function showMediaName() {
  $('media-name').textContent = file?.name || (edited?.media_path ? 'Mevcut medya kullanılacak.' : 'Medya seçilmedi.');
}

$('media').addEventListener('change', () => {
  const chosen = $('media').files[0];
  clearMedia(false);
  let warning = '';
  if (chosen) {
    if (!chosen.size) warning = 'Bu dosya boş. Başka bir dosya seç.';
    else if (chosen.size > 50 * 1024 * 1024) warning = 'Dosya 50 MB sınırını aşıyor.';
    else if (!Object.hasOwn(formats, chosen.type)) warning = 'Bu dosya türü desteklenmiyor. JPEG, PNG, WebP, GIF, MP4 veya WebM seç.';
    else {
      file = chosen;
      objectUrl = window.URL.createObjectURL(file);
    }
  }
  if (warning) $('media').value = '';
  status('wizard-status', warning, !!warning);
  showMediaName();
  updatePreview();
});

function updatePreview() {
  const slide = draft();
  $('radius-value').textContent = slide.style.radius + ' px';
  const isVideo = slide.media_type === 'video';
  $('duration-field').hidden = isVideo;
  $('video-duration').hidden = !isVideo;
  const url = slide.template === 'duyuru' ? '' : objectUrl || mediaUrl(slide.media_path);
  const key = JSON.stringify([slide.style, slide.template, slide.title, slide.body, slide.media_type, url]);
  if (previewKey === key) return;
  const scene = render(slide, url);
  const previous = $('preview').querySelector('video');
  let previewVideo = scene.querySelector('video');
  if (previewVideo) {
    if (previous?.getAttribute('src') === url) {
      previous.style.objectPosition = previewVideo.style.objectPosition;
      previewVideo.replaceWith(previous);
      previewVideo = previous;
    }
    previewVideo.loop = true;
  }
  $('preview').replaceChildren(scene);
  previewVideo?.play().catch(() => {});
  previewKey = key;
  fitPreview();
}

function fitPreview() {
  const scene = $('preview').firstElementChild;
  if (scene) scene.style.transform = 'scale(' + $('preview').clientWidth / 1920 + ')';
}

new ResizeObserver(fitPreview).observe($('preview'));
$('wizard-form').addEventListener('input', event => {
  if (!['radio', 'file'].includes(event.target.type)) updatePreview();
});

function showStep(index) {
  step = index;
  steps.forEach((section, i) => {
    section.hidden = i !== step;
    stepLabels[i].removeAttribute('aria-current');
  });
  stepLabels[step].setAttribute('aria-current', 'step');
  $('back').hidden = step === 0;
  $('next').textContent = step === 4 ? 'Yayınla' : 'İleri';
  status('wizard-status');
  updatePreview();
  if (step === 4) {
    const slide = draft();
    const after = $('after').selectedOptions[0]?.textContent;
    $('summary').replaceChildren(...[
      ['Slayt', label(slide)], ['Şablon', TEMPLATES[slide.template]],
      ['Süre', durationLabel(slide)], ['Sıra', $('after').value ? after + ' sonrasında' : after],
    ].flatMap(([name, value]) => [element('dt', name), element('dd', value)]));
  }
  steps[step].querySelector('h2').focus();
}

$('back').addEventListener('click', () => {
  if (!busy) showStep(step - 1);
});

$('wizard-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  const slide = draft();
  if (step === 1 && slide.template !== 'duyuru' && !file && !slide.media_path) {
    status('wizard-status', 'Bu şablon için Medya adımında dosya seç veya Duyuru şablonunu kullan.', true);
    return;
  }
  if (step === 2 && slide.template === 'duyuru' && !slide.title) {
    status('wizard-status', 'Duyuru için bir başlık yaz.', true);
    $('title').focus();
    return;
  }
  if (step === 3 && slide.media_type !== 'video' && !validDuration(slide.duration_s)) {
    status('wizard-status', 'Süreyi 3–600 arasında tam saniye olarak gir.', true);
    $('duration').focus();
    return;
  }
  if (step < 4) showStep(step + 1);
  else await publish(slide);
});

async function publish(slide) {
  const afterId = $('after').value;
  let warning = '';
  const success = await operate('wizard-status', 'Slayt hazırlanıyor…', async () => {
    let uploaded, insertAttempted = false, orderChanges = [];
    const id = edited?.id || crypto.randomUUID();
    try {
      if (file && slide.template !== 'duyuru') {
        status('wizard-status', 'Dosya yükleniyor…');
        const path = crypto.randomUUID() + formats[file.type];
        dataOf(await supabase.storage.from('media').upload(path, file, { contentType: file.type }),
          'Dosya yüklenemedi. Bağlantını kontrol edip tekrar dene.');
        uploaded = path;
        slide.media_path = uploaded;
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
      const row = { ...slide, updated_by: who };
      if (!edited) {
        insertAttempted = true;
        dataOf(await supabase.from('slides').insert({ ...row, id, kind: 'custom', position, created_by: who }),
          'Slayt eklenemedi. Tekrar dene.');
      }
      order.splice(after + 1, 0, previous || { id, position });
      orderChanges = await writeOrder(order);
      if (previous) {
        const change = supabase.from('slides').update(row).eq('id', id).eq('kind', 'custom');
        const lastMove = orderChanges.findLast(move => move.id === id);
        const updatedAt = lastMove ? lastMove.updatedAt : previous.updated_at;
        const check = updatedAt ? change.eq('updated_at', updatedAt) : change.is('updated_at', null);
        const saved = dataOf(await check.select('id').maybeSingle(), 'Slayt güncellenemedi.');
        if (!saved) throw new Error('Slayt başka bir oturumda değişti. Slaytlar menüsünden tekrar aç.');
      }
      const detail = "'" + label(slide) + "' · " + slide.template + ' · ' + durationLabel(slide) +
        ' · ' + (anchor ? label(anchor) + ' sonrasında' : 'listenin başında');
      warning += await log(edited ? 'slayt düzenledi' : 'slayt ekledi', detail);
      if (previous?.media_path !== slide.media_path) warning += await removeUnusedMedia(previous?.media_path);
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
      cleanupWarning += await removeUnusedMedia(uploaded);
      throw new Error(error.message + cleanupWarning);
    }
  });
  if (success) {
    await navigate('slides');
    const loadError = $('panel-status').classList.contains('error') ? ' ' + $('panel-status').textContent : '';
    status('panel-status', 'Slayt yayınlandı.' + warning + loadError, !!(warning || loadError));
  }
}

try {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm');
  supabase = createClient(URL, KEY, { auth: { detectSessionInUrl: false } });
  $('name').value = (localStorage.getItem(nameKey) || '').slice(0, 40);
  supabase.auth.onAuthStateChange(event => {
    if (event === 'SIGNED_OUT') showLogin();
  });
  const { data, error } = await supabase.auth.getSession();
  if (data?.session?.user?.email === PANEL_EMAIL && $('name').value.trim()) {
    who = $('name').value.trim();
    await openPanel();
  }
  $('login-button').disabled = false;
  status('login-status', error ? 'Oturum kontrol edilemedi. Tekrar giriş yap.' : '', !!error);
} catch {
  status('login-status', 'Panel yüklenemedi. Bağlantını kontrol edip sayfayı yenile.', true);
}
