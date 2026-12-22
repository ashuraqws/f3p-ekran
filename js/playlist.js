export const FIXED_NAMES = Object.freeze({
  video: 'F3P videosu',
  clock: 'Saat ve YKS',
  poster: 'Afiş',
});

export const TEMPLATES = Object.freeze({
  kutu: 'Kutu',
  bant: 'Bant',
  tamekran: 'Tam ekran',
  yanyana: 'Yan yana',
  duyuru: 'Duyuru',
  etkinlik: 'Etkinlik',
  gerisayim: 'Geri sayım',
  sayi: 'Büyük sayı',
  kutlama: 'Kutlama',
  program: 'Program',
  galeri: 'Galeri',
});

export const TEMPLATE_MEDIA = Object.freeze({
  kutu: 'required',
  bant: 'required',
  tamekran: 'required',
  yanyana: 'required',
  duyuru: 'none',
  etkinlik: 'optional',
  gerisayim: 'none',
  sayi: 'none',
  kutlama: 'optional',
  program: 'none',
  galeri: 'multi',
});

export function validDuration(value) {
  return Number.isInteger(value) && value >= 3 && value <= 600;
}

const filled = value => typeof value === 'string' && !!value.trim();

// 'YYYY-MM-DD' ve istenirse 'HH:MM' gerçekten var olan bir an mı?
function realDate(date, time = '00:00') {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^([01]\d|2[0-3]):[0-5]\d$/.exec(time);
  if (!d || !t) return false;
  const [y, m, day] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const value = new Date(Date.UTC(y, m - 1, day));
  return value.getUTCFullYear() === y && value.getUTCMonth() === m - 1 && value.getUTCDate() === day;
}

export function validData(template, data) {
  const d = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  if (template === 'etkinlik') {
    if (typeof d.date !== 'string' || !realDate(d.date)) return 'Etkinlik tarihini seçin.';
    if (d.time != null && d.time !== '' && (typeof d.time !== 'string' || !realDate(d.date, d.time))) return 'Saat SS:DD biçiminde olmalı.';
    if (d.place != null && typeof d.place !== 'string') return 'Yer yazı olmalı.';
  } else if (template === 'gerisayim') {
    const parts = typeof d.target === 'string' ? d.target.split('T') : [];
    if (parts.length !== 2 || !realDate(parts[0], parts[1])) return 'Hedef tarih ve saati seçin.';
  } else if (template === 'sayi') {
    if (!filled(d.number)) return 'Gösterilecek sayıyı yazın.';
    if (d.number.length > 12) return 'Sayı en çok 12 karakter olabilir.';
  } else if (template === 'kutlama') {
    if (!filled(d.name)) return 'Adı yazın.';
    if (d.name.length > 60) return 'Ad en çok 60 karakter olabilir.';
  } else if (template === 'program') {
    if (!Array.isArray(d.items) || !d.items.length) return 'En az bir program satırı ekleyin.';
    if (d.items.length > 8) return 'En çok 8 program satırı olabilir.';
    if (!d.items.every(item => item && filled(item.text) && (item.time == null || typeof item.time === 'string'))) return 'Her satıra bir açıklama yazın.';
  } else if (template === 'galeri') {
    if (!Array.isArray(d.media) || d.media.length < 2 || d.media.length > 4) return '2 ile 4 arasında görsel seçin.';
    if (!d.media.every(path => filled(path) && !/\.(mp4|webm|mov|m4v|ogv)$/i.test(path))) return 'Galeriye yalnız görsel eklenebilir.';
  }
  return '';
}

// Hazır slaytlar: panelden düzenlenir, silinir ve yeniden eklenir. Her birinden en çok bir tane olur.
export const CLOCK_DESIGNS = Object.freeze({
  rota: 'Uçuş rotası',
  tabela: 'Kalkış tabelası',
  kokpit: 'Kokpit göstergesi',
});
export const CLOCK_THEMES = Object.freeze({ acik: 'Açık', koyu: 'Lacivert' });
export const FIXED_DURATION = Object.freeze({ video: null, clock: 30, poster: 15 });
export const CLOCK_DEFAULTS = Object.freeze({ design: 'rota', theme: 'acik', label: "YKS'ye", target: '2027-06-19T10:15' });

// Eksik ya da bozuk alan varsayılana döner: saat her durumda çizilebilir.
export function clockData(data) {
  const d = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  return {
    design: typeof d.design === 'string' && Object.hasOwn(CLOCK_DESIGNS, d.design) ? d.design : CLOCK_DEFAULTS.design,
    theme: typeof d.theme === 'string' && Object.hasOwn(CLOCK_THEMES, d.theme) ? d.theme : CLOCK_DEFAULTS.theme,
    label: filled(d.label) ? d.label.trim().slice(0, 24) : CLOCK_DEFAULTS.label,
    target: validData('gerisayim', d) ? CLOCK_DEFAULTS.target : d.target,
  };
}

// Panelin kaydetmeden önceki denetimi: sorun varsa kısa mesaj, yoksa ''.
export function validFixed(key, data, mediaType) {
  if (key === 'video') return mediaType && mediaType !== 'video' ? 'Bu slayt için bir video seç.' : '';
  if (key === 'poster') return mediaType && mediaType !== 'image' ? 'Afiş için bir görsel seç.' : '';
  const d = data && typeof data === 'object' ? data : {};
  if (!Object.hasOwn(CLOCK_DESIGNS, d.design ?? '')) return 'Saat tasarımını seç.';
  if (!Object.hasOwn(CLOCK_THEMES, d.theme ?? '')) return 'Saat rengini seç.';
  if (!filled(d.label)) return 'Sayaç yazısını yaz.';
  if (d.label.trim().length > 24) return 'Sayaç yazısı en çok 24 karakter olabilir.';
  return validData('gerisayim', d) ? 'Sayacın hedef tarih ve saatini seç.' : '';
}

export function isActive(row, now = Date.now()) {
  if (!row || typeof row !== 'object') return false;
  const time = value => typeof value === 'string' || value instanceof Date ? new Date(value).getTime() : NaN;
  const start = time(row.starts_at), end = time(row.ends_at);
  // NaN (boş ya da bozuk tarih) sınır sayılmaz.
  return !(Number(now) < start) && !(Number(now) >= end);
}

export function buildPlaylist(rows, now) {
  function valid(row) {
    if (!row || typeof row.id !== 'string' || !row.id.trim() || !Number.isInteger(row.position)) return false;
    if (row.kind === 'fixed') {
      return typeof row.fixed_key === 'string' && Object.hasOwn(FIXED_NAMES, row.fixed_key) &&
        (row.fixed_key === 'video' || validDuration(row.duration_s));
    }
    if (row.kind !== 'custom' || typeof row.template !== 'string' || !Object.hasOwn(TEMPLATES, row.template)) return false;
    if (validData(row.template, row.data)) return false;
    const media = TEMPLATE_MEDIA[row.template];
    if (media === 'none') return validDuration(row.duration_s);
    if (media === 'multi') return row.media_type === 'image' && validDuration(row.duration_s);
    const video = filled(row.media_path) && row.media_type === 'video';
    if (media === 'optional') return video || validDuration(row.duration_s);
    return filled(row.media_path) && (video || (row.media_type === 'image' && validDuration(row.duration_s)));
  }

  const seen = new Set();
  const sorted = (Array.isArray(rows) ? rows : [])
    .filter(row => valid(row) && (now === undefined || isActive(row, now)))
    .sort((a, b) => a.position - b.position);
  const playlist = sorted.filter(row => {
    const key = row.kind === 'fixed' ? 'fixed:' + row.fixed_key : row.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (playlist.length) return playlist;
  // Hiç liste yoksa üç hazır slayt döner. Liste var ama o an yayında slayt yoksa silinenler geri gelmesin: yalnız saat kalır.
  const listed = now !== undefined && buildPlaylist(rows).some(row => !row.id.startsWith('default-'));
  return (listed ? ['clock'] : Object.keys(FIXED_NAMES)).map((fixed_key, i) => ({
    id: 'default-' + fixed_key, kind: 'fixed', fixed_key, position: i + 1, duration_s: FIXED_DURATION[fixed_key],
  }));
}
