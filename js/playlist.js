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
});

export function validDuration(value) {
  return Number.isInteger(value) && value >= 3 && value <= 600;
}

export function buildPlaylist(rows) {
  function valid(row) {
    if (!row || typeof row.id !== 'string' || !row.id.trim() || !Number.isInteger(row.position)) return false;
    if (row.kind === 'fixed') {
      return Object.hasOwn(FIXED_NAMES, row.fixed_key) &&
        (row.fixed_key === 'video' || validDuration(row.duration_s));
    }
    if (row.kind !== 'custom' || !Object.hasOwn(TEMPLATES, row.template)) return false;
    if (row.template === 'duyuru') return validDuration(row.duration_s);
    return typeof row.media_path === 'string' && !!row.media_path.trim() &&
      (row.media_type === 'video' || (row.media_type === 'image' && validDuration(row.duration_s)));
  }

  const seen = new Set();
  const sorted = (Array.isArray(rows) ? rows : []).filter(valid).sort((a, b) => a.position - b.position);
  const playlist = sorted.filter(row => {
    const key = row.kind === 'fixed' ? 'fixed:' + row.fixed_key : row.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return playlist.length ? playlist : Object.keys(FIXED_NAMES).map((fixed_key, i) => ({
    id: 'default-' + fixed_key, kind: 'fixed', fixed_key, position: i + 1, duration_s: [null, 30, 15][i],
  }));
}
