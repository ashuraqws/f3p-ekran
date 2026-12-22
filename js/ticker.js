import { URL, KEY } from './config.js';

const SPEED = 150; // px/sn: 5 metreden rahat okunur

/** Son dakika bandı. stage: `band` sınıfını alan sahne, band: içinde `.lane > .track` olan şerit. */
export function createTicker(stage, band) {
  const lane = band.querySelector('.lane'), track = band.querySelector('.track');
  let announcement = null, shown = '', cleanup;

  function copy(text, hidden) {
    const span = document.createElement('span');
    span.textContent = text;
    if (hidden) span.setAttribute('aria-hidden', 'true');
    return span;
  }

  function write(text) {
    track.classList.remove('run');
    track.style.animationDuration = '';
    track.replaceChildren(copy(text));
    const style = getComputedStyle(lane);
    const room = lane.clientWidth - parseFloat(style.paddingLeft) - 48;
    if (track.offsetWidth <= room) return;
    // İki eş kopya: yarı genişlik kayınca başa döner, ek yeri görünmez.
    track.append(copy(text, true));
    track.classList.add('run');
    track.style.animationDuration = track.offsetWidth / 2 / SPEED + 's';
  }

  // Süre dolumu internetten bağımsızdır: her saniye yerel saatle denetlenir.
  function apply() {
    const live = announcement && !(announcement.ends <= Date.now());
    const text = live ? announcement.text : '';
    if (text === shown) return;
    shown = text;
    clearTimeout(cleanup);
    if (text) write(text);
    else cleanup = setTimeout(() => { track.classList.remove('run'); track.replaceChildren(); }, 900); // kapanış bitince
    stage.classList.toggle('band', !!text);
  }
  setInterval(apply, 1000);

  async function refresh(timeout = 15000) {
    try {
      const response = await fetch(URL + '/rest/v1/announcement?select=text,active,ends_at&id=eq.1', {
        headers: { apikey: KEY, Authorization: 'Bearer ' + KEY },
        cache: 'no-store', signal: AbortSignal.timeout(timeout),
      });
      if (!response.ok) return;
      const data = await response.json();
      if (!Array.isArray(data)) return;
      const row = data[0], text = typeof row?.text === 'string' ? row.text.trim() : '';
      // Bitiş yoksa ya da bozuksa NaN: süresiz sayılır.
      announcement = row?.active && text ? { text, ends: row.ends_at ? Date.parse(row.ends_at) : NaN } : null;
      apply();
    } catch {
      // Bağlantı yokken son bilinen duyuru süresi dolana kadar kalır.
    }
  }

  return { refresh };
}
