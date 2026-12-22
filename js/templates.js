function element(tag, css, content) {
  const node = document.createElement(tag);
  Object.assign(node.style, css);
  if (content) node.textContent = content;
  return node;
}

export function slideStyle(style, template) {
  const { bg, accent, text, radius, align, textPos } = style || {};
  const color = (value, fallback) => typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
  return {
    bg: color(bg, '#0f2a5c'),
    accent: color(accent, '#d62828'),
    text: color(text, '#ffffff'),
    radius: Number.isFinite(radius) ? Math.max(0, Math.min(48, radius)) : 16,
    align: ['sol', 'orta', 'sag'].includes(align) ? align : 'orta',
    textPos: ['ust', 'alt'].includes(textPos) ? textPos : (['bant', 'tamekran'].includes(template) ? 'alt' : 'ust'),
  };
}

export function render(slide, mediaUrl, mediaUrls = []) {
  if (Object.hasOwn(LAYOUTS, slide.template)) return layout(slide, mediaUrl, mediaUrls);
  const { template, title, body } = slide;
  const { bg, accent, text, radius, align, textPos } = slideStyle(slide.style, template);
  const top = textPos === 'ust';
  const round = radius + 'px';
  const horizontal = { sol: 'flex-start', orta: 'center', sag: 'flex-end' }[align];
  const crop = { sol: 'left center', orta: 'center', sag: 'right center' }[align];
  const stage = element('article', {
    width: '1920px', height: '1080px', position: 'relative', overflow: 'hidden',
    background: bg, color: text, fontFamily: '"Segoe UI", system-ui, sans-serif',
    display: 'flex', boxSizing: 'border-box',
  });
  const copy = element('div', {
    display: 'grid', gap: '12px', maxWidth: '100%', overflowWrap: 'anywhere', minWidth: '0',
  });
  const side = template === 'yanyana';
  const announcement = template === 'duyuru';
  const announcementTitleSize = title?.length > 300 ? '28px' : title?.length > 120 ? '38px' : title?.length > 64 ? '50px' : title?.length > 36 ? '72px' : '100px';
  if (title) copy.append(element('h1', {
    margin: '0', fontWeight: '800', lineHeight: '1.06', whiteSpace: 'pre-line',
    fontSize: announcement ? announcementTitleSize : side ? (title.length > 300 ? '24px' : title.length > 120 ? '32px' : title.length > 64 ? '42px' : '62px') : '57px',
  }, title));
  if (body) copy.append(element('p', {
    margin: '0', fontSize: announcement ? (body.length > 600 ? '24px' : body.length > 200 ? '34px' : '54px')
      : side ? (body.length > 600 ? '20px' : body.length > 260 ? '26px' : '39px') : '32px',
    lineHeight: '1.23', whiteSpace: 'pre-line',
    ...(announcement ? {} : {
      display: '-webkit-box', WebkitBoxOrient: 'vertical',
      WebkitLineClamp: template === 'bant' || template === 'kutu' ? '8' : '16', overflow: 'hidden',
    }),
  }, body));

  if (template === 'duyuru') {
    const verticalPadding = 100;
    const textAlign = { sol: 'left', orta: 'center', sag: 'right' }[align];
    Object.assign(stage.style, {
      flexDirection: 'column', padding: verticalPadding + 'px 130px', alignItems: horizontal,
      justifyContent: top ? 'flex-start' : 'flex-end',
    });
    Object.assign(copy.style, {
      background: bg, borderLeft: '18px solid ' + accent, borderRadius: round,
      boxSizing: 'border-box', flexShrink: '0', padding: '40px 50px', textAlign,
      transformOrigin: textAlign + (top ? ' top' : ' bottom'),
    });
    stage.append(copy);
    const fitCopy = new ResizeObserver(() => {
      fitCopy.disconnect();
      const availableHeight = stage.clientHeight - 2 * verticalPadding;
      if (availableHeight > 0 && copy.offsetHeight > availableHeight) {
        copy.style.transform = 'scale(' + availableHeight / copy.offsetHeight + ')';
      }
    });
    fitCopy.observe(copy);
    return stage;
  }

  const frame = element('div', {
    minHeight: '0', minWidth: '0', overflow: 'hidden', boxSizing: 'border-box',
    background: 'rgba(0,0,0,.2)', borderRadius: round,
  });
  if (mediaUrl) {
    const video = slide.media_type === 'video';
    const media = element(video ? 'video' : 'img', {
      width: '100%', height: '100%', display: 'block', objectFit: 'cover', objectPosition: crop,
    });
    if (video) {
      media.muted = media.defaultMuted = media.playsInline = media.autoplay = true;
      media.setAttribute('muted', '');
    } else {
      media.alt = '';
    }
    media.src = mediaUrl;
    frame.append(media);
  }

  if (template === 'tamekran') {
    Object.assign(frame.style, { position: 'absolute', inset: '0', borderRadius: '0' });
    stage.append(frame);
    if (copy.childElementCount) {
      Object.assign(copy.style, {
        position: 'absolute', [top ? 'top' : 'bottom']: '60px', left: '75px', right: '75px',
        padding: '27px 38px', borderLeft: '16px solid ' + accent, borderRadius: round,
        background: 'rgba(255,255,255,.88)', color: '#14213d',
      });
      stage.append(copy);
    }
    return stage;
  }

  if (template === 'yanyana') {
    Object.assign(stage.style, {
      padding: '85px', gap: '65px', alignItems: 'stretch',
      flexDirection: align === 'sag' ? 'row-reverse' : 'row',
    });
    Object.assign(frame.style, { flex: align === 'orta' ? '1 1 50%' : '1 1 55%', border: '10px solid ' + accent });
    Object.assign(copy.style, {
      flex: '1 1 45%', alignContent: top ? 'start' : 'end', padding: '35px 0',
    });
    stage.append(frame, copy);
    return stage;
  }

  const band = template === 'bant';
  Object.assign(stage.style, {
    flexDirection: 'column', alignItems: band ? 'stretch' : horizontal,
    gap: '20px', padding: band ? '36px 0' : '48px 90px',
  });
  Object.assign(frame.style, {
    flex: '1 1 0', width: band ? '100%' : '82%',
    ...(band ? { borderBlock: '16px solid ' + accent, borderRadius: '0' } : { border: '12px solid ' + accent }),
  });
  Object.assign(copy.style, { paddingInline: band ? '75px' : '0', width: band ? '100%' : '82%' });
  if (copy.childElementCount) stage.append(...(top ? [copy, frame] : [frame, copy]));
  else stage.append(frame);
  return stage;
}

// ── Yeni şablonlar ──────────────────────────────────────────────────────────

export const PRESETS = Object.freeze({
  lacivert: Object.freeze({ name: 'Lacivert', bg: '#0f2a5c', accent: '#d62828', text: '#ffffff' }),
  beyaz: Object.freeze({ name: 'Beyaz', bg: '#ffffff', accent: '#d62828', text: '#14213d' }),
  buz: Object.freeze({ name: 'Buz', bg: '#eaf1fa', accent: '#d62828', text: '#14213d' }),
  kirmizi: Object.freeze({ name: 'Kırmızı', bg: '#d62828', accent: '#0f2a5c', text: '#ffffff' }),
});

const str = value => typeof value === 'string' ? value : Number.isFinite(value) ? String(value) : '';

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b;
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + .05) / (lo + .05);
}

// Verilen zemin üstünde okunacak paletteki yazı rengi.
const on = color => contrast('#ffffff', color) >= contrast('#14213d', color) ? '#ffffff' : '#14213d';

function block(css, content, tag = 'div') {
  return element(tag, { boxSizing: 'border-box', margin: '0', minWidth: '0', ...css }, content);
}

// Sahnede sabit ölçülü bir kutu; içindekiler dışına taşamaz.
function area(parent, x, y, width, height, css = {}) {
  const node = block({
    position: 'absolute', left: x + 'px', top: y + 'px', width: width + 'px', height: height + 'px',
    overflow: 'hidden', display: 'flex', flexDirection: 'column', zIndex: '1', ...css,
  });
  parent.append(node);
  return node;
}

// Sayfaya bağlanmadan ölçü bilinmez: önce yazı uzunluğundan tahmin, bağlanınca ölçerek küçültme.
function words(content, width, maxHeight, max, css = {}, tag = 'div') {
  const length = Math.max(1, content.length);
  const estimate = Math.floor(Math.min(max, Math.sqrt(width * maxHeight / (length * .8)), css.whiteSpace === 'nowrap' ? width / (length * .62) : max));
  return block({
    width: width + 'px', maxHeight: maxHeight + 'px', overflow: 'hidden', flexShrink: '0',
    fontSize: Math.max(12, estimate) + 'px', lineHeight: '1.16', whiteSpace: 'pre-line', overflowWrap: 'anywhere', paddingBottom: '.12em', ...css,
  }, content, tag);
}

// Alt satıra geçmek de yer kaplar: her satır sonu yaklaşık 40 karakter sayılır.
const bulk = text => text.length + (text.split('\n').length - 1) * 40;

function fit(node, maxHeight, max) {
  node.style.maxHeight = Math.max(0, Math.floor(maxHeight)) + 'px';
  let low = 8, high = max;
  while (low < high) {
    const size = Math.ceil((low + high) / 2);
    node.style.fontSize = size + 'px';
    if (node.scrollHeight <= maxHeight + 1 && node.scrollWidth <= node.clientWidth + 1) low = size;
    else high = size - 1;
  }
  node.style.fontSize = low + 'px';
}

// Başlık ve açıklama aynı yüksekliği paylaşır: kısa olan yerini diğerine bırakır, uzunlar metin boyuna göre bölüşür.
function fitPair(title, body, height, titleMax, bodyMax, gap) {
  if (!body) return fit(title, height, titleMax);
  const weight = bulk(title.textContent) * 2;
  const share = Math.max(.3, Math.min(.65, weight / (weight + bulk(body.textContent))));
  fit(body, height * (1 - share), bodyMax);
  fit(title, height - body.offsetHeight - gap, titleMax);
  fit(body, height - title.offsetHeight - gap, bodyMax);
}

function whenShown(stage, work) {
  if (typeof ResizeObserver !== 'function') return;
  const observer = new ResizeObserver(() => {
    if (!stage.clientWidth) return;
    observer.disconnect();
    work();
  });
  observer.observe(stage);
}

function mediaElement(slide, url, crop = 'center') {
  const video = slide.media_type === 'video';
  const media = element(video ? 'video' : 'img', {
    width: '100%', height: '100%', display: 'block', objectFit: 'cover', objectPosition: crop,
  });
  if (video) {
    media.muted = media.defaultMuted = media.playsInline = media.autoplay = true;
    media.setAttribute('muted', '');
  } else {
    media.alt = '';
  }
  media.src = url;
  return media;
}

// Dış ölçü sabit kalsın diye kenarlıklar içe doğrudur.
function photo(parent, x, y, width, height, css) {
  return area(parent, x, y, width, height, { display: 'block', background: 'rgba(0,0,0,.2)', ...css });
}

const flip = (x, width, mirrored) => mirrored ? 1920 - x - width : x;

function parseLocal(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(str(value));
  if (!m) return null;
  const [y, month, day, hour = 0, minute = 0] = m.slice(1).map(n => n === undefined ? undefined : Number(n));
  const date = new Date(y, month - 1, day, hour, minute);
  return date.getMonth() === month - 1 && date.getDate() === day && date.getHours() < 24 ? date : null;
}

const format = (date, options) => date.toLocaleDateString('tr-TR', options);
const upper = value => value.toLocaleUpperCase('tr-TR');

function etkinlik(c) {
  const { stage, data, mediaUrl, bg, accent, text, round, mirrored, bottom } = c;
  const date = parseLocal(str(data.date));
  const media = !!mediaUrl;

  if (media) {
    const frame = photo(stage, flip(1140, 780, mirrored), 0, 780, 1080, {
      [mirrored ? 'borderRight' : 'borderLeft']: '18px solid ' + accent,
    });
    frame.append(mediaElement(c.slide, mediaUrl));
  }

  // Takvim yaprağı
  const cal = media ? { x: 90, y: 90, w: 350, h: 410 } : { x: 110, y: 110, w: 600, h: 860 };
  const k = media ? .5 : 1;
  const sheet = area(stage, flip(cal.x, cal.w, mirrored), cal.y, cal.w, cal.h, {
    background: text, color: bg, borderRadius: round, textAlign: 'center',
    boxShadow: '0 30px 60px -30px rgba(0,0,0,.55)',
  });
  const month = block({
    height: Math.round(cal.h * .24) + 'px', flexShrink: '0', background: accent, color: on(accent),
    fontWeight: '800', fontSize: (media ? 52 : 92) + 'px', lineHeight: Math.round(cal.h * .24) + 'px', whiteSpace: 'nowrap',
  }, date ? upper(format(date, { month: 'long' })) : 'AY');
  const day = block({
    flex: '1 1 0', display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: '800', fontSize: Math.round(430 * k) + 'px', lineHeight: '1', letterSpacing: '-.04em',
    fontVariantNumeric: 'tabular-nums',
  }, date ? String(date.getDate()) : '–');
  const week = block({
    flexShrink: '0', paddingBottom: Math.round(cal.h * .06) + 'px', fontWeight: '700',
    fontSize: (media ? 46 : 70) + 'px', lineHeight: '1.2', whiteSpace: 'nowrap',
  }, date ? format(date, { weekday: 'long' }) : 'Gün');
  sheet.append(month, day, week);

  const metaRows = [['SAAT', str(data.time)], ['YER', str(data.place).trim()]].filter(([, value]) => value);
  const chip = (label, value, width, height) => {
    const item = block({ borderLeft: '10px solid ' + accent, paddingLeft: '28px', width: width + 'px', flexShrink: '0' });
    item.append(block({ fontSize: '43px', fontWeight: '700', lineHeight: '1.15', opacity: '.8' }, label));
    const content = words(value, width - 38, height, label === 'SAAT' ? 96 : 68, { fontWeight: '800', lineHeight: '1.14' });
    item.append(content);
    return { item, content, height, max: label === 'SAAT' ? 96 : 68 };
  };

  const textX = media ? 90 : 800, textW = media ? 960 : 1010;
  let chips, meta;
  if (media) {
    meta = area(stage, flip(480, 570, mirrored), cal.y, 570, cal.h, { justifyContent: 'center', gap: '36px' });
    chips = metaRows.map(([label, value]) => chip(label, value, 570, label === 'SAAT' ? 112 : 150));
  } else {
    chips = metaRows.map(([label, value]) => chip(label, value, textW, label === 'SAAT' ? 130 : 165));
  }

  const copy = area(stage, flip(textX, textW, mirrored), media ? 550 : 110, textW, media ? 440 : 860, {
    gap: '26px', justifyContent: bottom ? 'flex-end' : 'flex-start',
  });
  const title = words(c.title || 'Etkinlik adı', textW, media ? 300 : 420, media ? 100 : 132, {
    fontWeight: '800', lineHeight: '1.12', opacity: c.title ? '1' : '.45',
  }, 'h1');
  const body = c.body ? words(c.body, textW, 220, media ? 50 : 56, { lineHeight: '1.3' }, 'p') : null;
  copy.append(title);
  if (body) copy.append(body);
  chips.forEach(entry => (meta || copy).append(entry.item));
  // Resimsiz düzende saat ve yer sütunun dibine oturur.
  if (!media && chips.length && !bottom) chips[0].item.style.marginTop = 'auto';

  c.later(() => {
    chips.forEach(entry => fit(entry.content, entry.height, entry.max));
    const used = media ? 0 : chips.reduce((sum, entry) => sum + entry.item.offsetHeight + 26, 0);
    fitPair(title, body, copy.clientHeight - used, media ? 100 : 132, media ? 50 : 56, 26);
  });
}

// Geri sayım. Zamanlayıcı yalnız zayıf başvuru tutar: sahne hiç bağlanmadan atılırsa da durur.
function remaining(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(s / 86400), Math.floor(s % 86400 / 3600), Math.floor(s % 3600 / 60), s % 60]
    .map((value, i) => i ? String(value).padStart(2, '0') : String(value));
}

function countdown(reference, target) {
  let connected = false, waited = 0;
  const timer = setInterval(() => {
    const stage = reference.deref();
    if (stage?.isConnected) {
      connected = true;
      stage.updateCountdown(target - Date.now());
    } else if (!stage || connected || ++waited > 1200) {
      clearInterval(timer);
    }
  }, 500);
}

function gerisayim(c) {
  const { stage, data, bg, accent, text, round, align, bottom } = c;
  const date = parseLocal(str(data.target));
  const target = date && str(data.target).includes('T') ? date.getTime() : NaN;

  const head = area(stage, 100, bottom ? 690 : 70, 1720, 320, {
    gap: '10px', textAlign: align, justifyContent: bottom ? 'flex-end' : 'center',
  });
  const title = words(c.title || 'Neye geri sayılıyor?', 1720, 210, 124, {
    fontWeight: '800', lineHeight: '1.12', opacity: c.title ? '1' : '.45',
  }, 'h1');
  const body = c.body ? words(c.body, 1720, 100, 52, { lineHeight: '1.25' }, 'p') : null;
  head.append(title);
  if (body) head.append(body);

  const top = bottom ? 190 : 430;
  const board = area(stage, 100, top, 1720, 450, { flexDirection: 'row', gap: '32px' });
  const digits = [], tiles = [];
  ['GÜN', 'SAAT', 'DAKİKA', 'SANİYE'].forEach((label, i) => {
    const seconds = i === 3;
    const tile = block({
      flex: (i ? 1 : 1.3) + ' 1 0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      background: seconds ? accent : text, color: seconds ? on(accent) : bg, borderRadius: round,
      boxShadow: '0 30px 55px -28px rgba(0,0,0,.55)',
    });
    const value = block({
      fontSize: '250px', fontWeight: '800', lineHeight: '1.1', letterSpacing: '-.03em', whiteSpace: 'nowrap',
      fontVariantNumeric: 'tabular-nums',
    }, '––');
    tile.append(value, block({ fontSize: '52px', fontWeight: '700', lineHeight: '1.2' }, label));
    board.append(tile);
    digits.push(value);
    tiles.push(tile);
  });
  const started = area(stage, 100, top, 1720, 450, {
    display: 'none', alignItems: 'center', justifyContent: 'center', background: accent, color: on(accent),
    borderRadius: round, fontSize: '280px', fontWeight: '800', lineHeight: '1.1',
  });
  started.textContent = 'Başladı';

  // Hedefe giden kesikli rota ve tarih satırı
  const line = area(stage, 100, top + 490, 1720, 84, { flexDirection: 'row', alignItems: 'center', gap: '36px' });
  const dash = () => block({ flex: '1 1 0', borderTop: '8px dashed ' + accent });
  line.append(dash(), block({ fontSize: '54px', fontWeight: '700', lineHeight: '1.3', whiteSpace: 'nowrap' },
    Number.isNaN(target) ? 'Hedef tarih seçilmedi'
      : format(date, { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }) + ' · ' + str(data.target).slice(11, 16)), dash());

  stage.updateCountdown = ms => {
    const done = ms <= 0;
    board.style.display = done ? 'none' : 'flex';
    started.style.display = done ? 'flex' : 'none';
    if (!done) remaining(ms).forEach((value, i) => {
      if (digits[i].textContent === value) return;
      digits[i].textContent = value;
      // Dört haneli gün sayısı da karta sığsın.
      digits[i].style.fontSize = Math.min(250, Math.floor((i ? 340 : 440) / (value.length * .56))) + 'px';
    });
  };
  if (!Number.isNaN(target)) {
    stage.updateCountdown(target - Date.now());
    if (target > Date.now() && typeof WeakRef === 'function') countdown(new WeakRef(stage), target);
  }

  c.later(() => fitPair(title, body, head.clientHeight, 124, 52, 10));
}

function sayi(c) {
  const { stage, data, bg, accent, text, round, align, bottom } = c;
  const number = str(data.number).trim().slice(0, 12);

  // Yazı paneli: metin rengi zemin, zemin rengi yazı. Uzun yazıda panel büyür.
  const long = bulk(c.title) + bulk(c.body) > 200;
  const panelHeight = long ? 660 : 390, spaceHeight = 1080 - panelHeight;
  const panel = area(stage, 0, bottom ? spaceHeight : 0, 1920, panelHeight, {
    background: text, color: bg, padding: '34px 110px', justifyContent: 'center', gap: '8px', textAlign: align,
    [bottom ? 'borderTop' : 'borderBottom']: '24px solid ' + accent,
  });
  const title = words(c.title || 'Sayının adı', 1700, long ? 320 : 200, 120, {
    fontWeight: '800', lineHeight: '1.12', opacity: c.title ? '1' : '.45',
  }, 'h1');
  const body = c.body ? words(c.body, 1700, long ? 250 : 130, 56, { lineHeight: '1.25' }, 'p') : null;
  panel.append(title);
  if (body) panel.append(body);

  const space = area(stage, 0, bottom ? 0 : panelHeight, 1920, spaceHeight, {
    justifyContent: 'center', alignItems: { left: 'flex-start', center: 'center', right: 'flex-end' }[align], padding: '0 110px',
  });
  const shown = number || '?';
  const limit = Math.min(600, spaceHeight - 40);
  const size = Math.min(limit, Math.floor(1650 / (shown.length * .58)));
  const value = block({
    fontSize: size + 'px', fontWeight: '800', lineHeight: '1', letterSpacing: '-.035em', whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums', opacity: number ? '1' : '.45', flexShrink: '0',
  }, shown);
  space.append(value);

  c.later(() => {
    fitPair(title, body, panelHeight - 68 - 24, 120, 56, 8);
    let low = 40, high = limit;
    while (low < high) {
      const next = Math.ceil((low + high) / 2);
      value.style.fontSize = next + 'px';
      if (value.offsetWidth <= 1680) low = next;
      else high = next - 1;
    }
    value.style.fontSize = low + 'px';
  });
}

function confetti(stage, colors) {
  const layer = area(stage, 0, 0, 1920, 1080, { display: 'block', zIndex: '0', pointerEvents: 'none' });
  // Sabit tohumlu dağılım: küçük resim ve ekran aynı görünür.
  const random = (i, salt) => { const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 56; i++) {
    const round = i % 5 === 0, duration = 7 + random(i, 1) * 7;
    const piece = block({
      position: 'absolute', top: '-60px', left: (i / 56 * 100 + random(i, 2) * 1.7).toFixed(2) + '%',
      width: (round ? 20 : 14) + 'px', height: (round ? 20 : 34) + 'px', borderRadius: round ? '50%' : '3px',
      background: colors[i % colors.length], opacity: (.55 + random(i, 3) * .4).toFixed(2),
      animation: 'tpl-confetti ' + duration.toFixed(2) + 's linear ' + (-random(i, 4) * duration).toFixed(2) + 's infinite',
    });
    layer.append(piece);
  }
}

function styles() {
  if (!document.head || document.getElementById('tpl-styles')) return;
  const sheet = document.createElement('style');
  sheet.id = 'tpl-styles';
  sheet.textContent = '@keyframes tpl-confetti{from{transform:translate3d(0,0,0) rotate(0)}50%{transform:translate3d(36px,590px,0) rotate(300deg)}to{transform:translate3d(-8px,1180px,0) rotate(620deg)}}';
  document.head.append(sheet);
}

function kutlama(c) {
  const { stage, data, mediaUrl, bg, accent, text, round, align, mirrored, bottom } = c;
  const media = !!mediaUrl;
  const name = str(data.name).trim();
  styles();
  confetti(stage, [accent, text, '#d62828', '#eaf1fa', '#1d3f7a'].filter(color => color.toLowerCase() !== bg.toLowerCase()));

  if (media) {
    const frame = photo(stage, flip(1110, 700, mirrored), 110, 700, 860, {
      border: '20px solid #ffffff', borderRadius: round, transform: 'rotate(' + (mirrored ? '-' : '') + '2.5deg)',
      boxShadow: '0 40px 70px -30px rgba(0,0,0,.6)',
    });
    frame.append(mediaElement(c.slide, mediaUrl));
  }

  const width = media ? 900 : 1640;
  const x = media ? flip(100, 900, mirrored) : 140;
  const textAlign = media && align === 'center' ? 'left' : align;
  const side = { left: 'flex-start', center: 'center', right: 'flex-end' }[textAlign];
  const copy = area(stage, x, 90, width, 900, {
    gap: '30px', textAlign, alignItems: side, justifyContent: bottom ? 'flex-end' : 'center',
  });
  const headline = c.title || 'Tebrikler';
  const ribbon = block({
    background: accent, color: on(accent), borderRadius: round, padding: '14px 46px', maxWidth: '100%', flexShrink: '0',
  });
  const head = words(headline, width - 92, 190, 82, { fontWeight: '800', lineHeight: '1.18', width: 'max-content', maxWidth: width - 92 + 'px' }, 'h1');
  ribbon.append(head);
  const hero = words(name || 'Adı soyadı', width, 430, media ? 180 : 230, {
    fontWeight: '800', lineHeight: '1.08', letterSpacing: '-.02em', opacity: name ? '1' : '.45',
  });
  const body = c.body ? words(c.body, width, 230, 56, { lineHeight: '1.3' }, 'p') : null;
  copy.append(ribbon, hero);
  if (body) copy.append(body);

  c.later(() => {
    fit(head, 190, 82);
    fitPair(hero, body, 900 - ribbon.offsetHeight - 60, media ? 180 : 230, 56, 30);
  });
}

function program(c) {
  const { stage, data, accent, mirrored, bottom } = c;
  const list = (Array.isArray(data.items) ? data.items : []).slice(0, 8)
    .map(item => ({ time: str(item?.time).trim(), text: str(item?.text).trim() }));
  const items = list.length ? list : [{ time: '', text: '' }, { time: '', text: '' }, { time: '', text: '' }];
  const textAlign = mirrored ? 'right' : 'left';
  const direction = mirrored ? 'row-reverse' : 'row';

  // Satır çoksa başlık toplanır, satırlara yer açılır.
  const dense = items.length > 5;
  const headHeight = dense ? 150 : 190, titleMax = dense ? 90 : 108;
  const header = area(stage, 100, bottom ? 1040 - headHeight - (dense ? 0 : 20) : dense ? 36 : 60, 1720, headHeight, {
    justifyContent: 'center', textAlign, [bottom ? 'borderTop' : 'borderBottom']: '12px solid ' + accent,
  });
  const title = words(c.title || 'Program başlığı', 1720, headHeight - 25, titleMax, {
    fontWeight: '800', lineHeight: '1.14', opacity: c.title ? '1' : '.45',
  }, 'h1');
  header.append(title);

  const height = dense ? 838 : 750, gap = dense ? 12 : 18;
  const rows = area(stage, 100, bottom ? (dense ? 28 : 50) : (dense ? 214 : 285), 1720, height, { gap: gap + 'px', justifyContent: 'center' });
  const rowHeight = Math.min(360, Math.floor((height - gap * (items.length - 1)) / items.length));
  const timed = items.some(item => item.time) || !list.length;
  const max = Math.min(150, Math.floor(rowHeight * (dense ? .66 : .58)));
  const timeWidth = Math.max(330, Math.round(max * 3.3)), textWidth = 1720 - (timed ? timeWidth + 44 : 44);
  const entries = items.map(item => {
    const row = block({
      height: rowHeight + 'px', flexShrink: '0', display: 'flex', flexDirection: direction, alignItems: 'center', gap: '44px',
      background: 'rgba(127,145,180,.16)', borderRadius: c.round, overflow: 'hidden',
    });
    if (timed) {
      const pill = block({
        width: timeWidth + 'px', height: '100%', flexShrink: '0', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: accent, color: on(accent),
      });
      const time = words(item.time || (list.length ? '' : '--:--'), timeWidth - 40, rowHeight - 6, max, {
        fontWeight: '800', textAlign: 'center', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', lineHeight: '1.1',
      });
      pill.append(time);
      row.append(pill);
      item.timeNode = time;
    } else {
      row.append(block({ width: '0', height: '100%', flexShrink: '0', [mirrored ? 'borderRight' : 'borderLeft']: '18px solid ' + accent }));
    }
    const label = words(item.text || 'Program satırı', textWidth - 30, rowHeight - 6, max, {
      fontWeight: '600', textAlign, opacity: item.text ? '1' : '.45', lineHeight: '1.16',
    });
    row.append(label);
    rows.append(row);
    return { label, time: item.timeNode };
  });

  c.later(() => {
    fit(title, headHeight - 25, titleMax);
    entries.forEach(({ label, time }) => {
      fit(label, rowHeight - 6, max);
      if (time) fit(time, rowHeight - 6, max);
    });
  });
}

function galeri(c) {
  const { stage, data, mediaUrls, accent, round, mirrored, bottom } = c;
  const urls = (Array.isArray(mediaUrls) ? mediaUrls : []).slice(0, 4);
  const paths = Array.isArray(data.media) ? data.media.length : 0;
  const count = Math.min(4, Math.max(2, urls.length, paths) || 3);
  const n = urls.length || paths ? count : 3;
  const caption = !!(c.title || c.body || !urls.length);
  const gap = 20, margin = 30;
  const captionHeight = !caption ? 0 : bulk(c.title) + bulk(c.body) > 200 ? 430 : 230;
  const room = captionHeight - 30;
  const box = {
    x: margin, y: margin + (caption && !bottom ? captionHeight : 0),
    w: 1920 - 2 * margin, h: 1080 - 2 * margin - captionHeight,
  };

  // Her hücre kutunun oranlarıdır: [x, y, genişlik, yükseklik]
  const split = (size, ratio) => [Math.round((size - gap) * ratio), size - gap - Math.round((size - gap) * ratio)];
  let cells;
  if (n === 2) {
    const [a, b] = split(box.w, .56);
    cells = [[0, 0, a, box.h], [a + gap, 0, b, box.h]];
  } else if (n === 3) {
    const [a, b] = split(box.w, .62), [top, low] = split(box.h, .5);
    cells = [[0, 0, a, box.h], [a + gap, 0, b, top], [a + gap, top + gap, b, low]];
  } else {
    const [a, b] = split(box.w, .58), [c1, c2] = split(box.w, .42), [top, low] = split(box.h, .54);
    cells = [[0, 0, a, top], [a + gap, 0, b, top], [0, top + gap, c1, low], [c1 + gap, top + gap, c2, low]];
  }
  cells.forEach(([x, y, w, h], i) => {
    const frame = photo(stage, box.x + (mirrored ? box.w - x - w : x), box.y + y, w, h, { borderRadius: round });
    if (urls[i]) frame.append(mediaElement({ media_type: 'image' }, urls[i]));
    else {
      Object.assign(frame.style, {
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '54px', fontWeight: '700',
        border: '6px dashed ' + accent, background: 'rgba(127,145,180,.16)',
      });
      frame.textContent = 'Fotoğraf ' + (i + 1);
    }
  });

  if (!caption) return;
  const band = area(stage, margin, bottom ? 1080 - captionHeight : 0, box.w, captionHeight, {
    flexDirection: mirrored ? 'row-reverse' : 'row', alignItems: 'center', gap: '40px',
  });
  const mark = block({ width: '16px', height: '150px', flexShrink: '0', background: accent, borderRadius: '8px' });
  const copy = block({ width: box.w - 56 + 'px', height: captionHeight - 24 + 'px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '6px', textAlign: mirrored ? 'right' : 'left' });
  const title = words(c.title || (c.body ? '' : 'Galeri başlığı'), box.w - 56, room * .65, 92, {
    fontWeight: '800', lineHeight: '1.12', opacity: c.title ? '1' : '.45',
  }, 'h1');
  const body = c.body ? words(c.body, box.w - 56, room * .35, 48, { lineHeight: '1.22' }, 'p') : null;
  if (title.textContent) copy.append(title);
  if (body) copy.append(body);
  band.append(mark, copy);
  c.later(() => title.textContent ? fitPair(title, body, room, 92, 48, 6) : fit(body, room, 56));
}

const LAYOUTS = { etkinlik, gerisayim, sayi, kutlama, program, galeri };

function layout(slide, mediaUrl, mediaUrls) {
  const look = slideStyle(slide.style, slide.template);
  const stage = element('article', {
    width: '1920px', height: '1080px', position: 'relative', overflow: 'hidden', boxSizing: 'border-box',
    background: look.bg, color: look.text, fontFamily: '"Segoe UI", system-ui, sans-serif', textAlign: 'left',
  });
  const jobs = [];
  LAYOUTS[slide.template]({
    slide, stage, mediaUrl, mediaUrls,
    data: slide.data && typeof slide.data === 'object' ? slide.data : {},
    title: str(slide.title).trim(), body: str(slide.body).trim(),
    bg: look.bg, accent: look.accent, text: look.text, round: look.radius + 'px',
    align: { sol: 'left', orta: 'center', sag: 'right' }[look.align],
    mirrored: look.align === 'sag', bottom: look.textPos === 'alt',
    later: job => jobs.push(job),
  });
  whenShown(stage, () => jobs.forEach(job => job()));
  return stage;
}
