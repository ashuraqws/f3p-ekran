// Şablon seçme ekranındaki küçük çizimler ve sabit slaytların minyatürleri.
const N = '#0f2a5c', M = '#8ea6cb', R = '#d62828', W = '#fff', L = '#c5d3e8';
const photo = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${L}"/>` +
  `<path d="M${x} ${y + h}l${w * .32} ${-h * .5} ${w * .2} ${h * .25} ${w * .2} ${-h * .37} ${w * .28} ${h * .62}z" fill="${M}"/>` +
  `<circle cx="${x + w * .25}" cy="${y + h * .25}" r="${h * .09}" fill="${W}"/>`;
const line = (x, y, w, h = 4, fill = W) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(h / 2, 2)}" fill="${fill}"/>`;
const words = (value, x, y, size, fill = W, anchor = 'middle') =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="800" fill="${fill}" text-anchor="${anchor}">${value}</text>`;

const drawings = {
  kutu: line(48, 11, 64, 6) + photo(24, 25, 112, 53) + `<rect x="24" y="25" width="112" height="53" fill="none" stroke="${R}" stroke-width="3"/>`,
  bant: photo(0, 11, 160, 50) + line(0, 9, 160, 3, R) + line(0, 60, 160, 3, R) + line(10, 71, 74, 6),
  tamekran: photo(0, 0, 160, 90) + `<rect x="10" y="60" width="140" height="21" fill="${W}"/><rect x="10" y="60" width="4" height="21" fill="${R}"/>` + line(22, 66, 64, 4, N) + line(22, 73, 42, 3, M),
  yanyana: photo(10, 13, 74, 64) + `<rect x="10" y="13" width="74" height="64" fill="none" stroke="${R}" stroke-width="3"/>` + line(95, 24, 52, 6) + line(95, 38, 46, 3, M) + line(95, 45, 50, 3, M) + line(95, 52, 34, 3, M),
  galeri: photo(8, 8, 84, 74) + photo(97, 8, 55, 34.5) + photo(97, 47.5, 55, 34.5),
  duyuru: `<rect x="22" y="25" width="4" height="40" fill="${R}"/>` + line(35, 28, 100, 10) + line(35, 47, 88, 4, M) + line(35, 57, 66, 4, M),
  etkinlik: `<rect x="14" y="19" width="44" height="52" rx="4" fill="${W}"/><path d="M14 33V23a4 4 0 0 1 4-4h36a4 4 0 0 1 4 4v10z" fill="${R}"/>` + words('24', 36, 60, 24, N) + line(70, 25, 74, 8) + line(70, 43, 50, 4, M) + line(70, 53, 60, 4, M),
  gerisayim: line(44, 16, 72, 5) + [['12', 32], ['05', 80], ['30', 128]].map(([n, x]) => `<rect x="${x - 20}" y="31" width="40" height="36" rx="4" fill="${W}"/>` + words(n, x, 57, 22, R) + line(x - 10, 74, 20, 3, M)).join(''),
  sayi: words('128', 80, 58, 52) + `<rect x="66" y="66" width="28" height="3" fill="${R}"/>` + line(50, 75, 60, 4, M),
  kutlama: `<path d="M80 9l5 10 11 1.6-8 7.8 1.9 11L80 34.2l-9.9 5.2 1.9-11-8-7.8 11-1.6z" fill="${R}"/>` + line(30, 50, 100, 11) + line(50, 70, 60, 4, M) +
    `<g fill="${M}"><circle cx="24" cy="22" r="2.5"/><circle cx="136" cy="18" r="2.5"/><circle cx="118" cy="35" r="2"/><circle cx="42" cy="36" r="2"/></g>`,
  program: line(14, 10, 60, 7) + [27, 42, 57, 72].map((y, i) => `<rect x="14" y="${y}" width="22" height="9" rx="2" fill="${R}"/>` + line(45, y + 2, [88, 70, 96, 58][i], 5)).join(''),
};

export function drawTemplate(key) {
  const box = document.createElement('span');
  box.className = 'drawing';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = `<svg viewBox="0 0 160 90"><rect width="160" height="90" fill="${N}"/>${drawings[key] || ''}</svg>`;
  return box;
}

// Sabit slaytlar index.html içinde çizilir; listede yalnız duran bir benzeri görünür.
export function drawFixed(key) {
  const scene = document.createElement('article');
  scene.className = 'fixed-scene ' + key;
  if (key === 'clock') {
    const now = new Date();
    const digits = [now.getHours(), now.getMinutes()].map(n => String(n).padStart(2, '0'));
    scene.innerHTML = `<div class="fs-brand"><b>F3P</b><span>Model Uçak</span></div><div class="fs-clock">${
      [...digits[0]].map(n => `<b>${n}</b>`).join('')}<i>:</i>${[...digits[1]].map(n => `<b>${n}</b>`).join('')}</div><div class="fs-yks">YKS sayacı</div>` +
      `<svg viewBox="0 0 1920 220"><path d="M120 150C520 40 1340 40 1800 150" fill="none" stroke="${M}" stroke-width="10" stroke-dasharray="26 26"/><path d="M120 150C330 92 640 64 960 64" fill="none" stroke="${R}" stroke-width="12"/><path d="M930 28l92 36-92 36 20-36z" fill="${N}"/></svg>`;
  } else {
    const media = document.createElement(key === 'video' ? 'video' : 'img');
    if (key === 'poster') media.alt = '';
    media.src = key === 'video' ? '../media/f3p.mp4' : '../media/afis.jpg';
    scene.append(media);
  }
  return scene;
}
