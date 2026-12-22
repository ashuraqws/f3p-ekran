// Saat slaytı: üç tasarım (rota, tabela, kokpit), her biri açık ve lacivert.
// createClock(options, { live }) → { node, start(), stop(), dispose() }
//   options: slaytın ham data alanı ({ design, theme, label, target }); eksik ya da bozuksa varsayılana döner.
//   live: true  → yayın ekranı: giriş hareketi, 3D uçak, start() ile stop() arasında çizim döngüsü.
//   live: false → panel: WebGL ve giriş hareketi yok, duran düz uçak, saniyede bir güncelleme, sayfadan çıkınca kendini durdurur.
import { clockData, CLOCK_DEFAULTS } from './playlist.js?v=12';

const CSS = `
.clk{--navy:#0f2a5c;--navy2:#1d3f7a;--ink:#14213d;--red:#d62828;--ice:#eaf1fa;
  --bg:radial-gradient(120% 90% at 15% 5%,#fff 0,var(--ice) 55%);--fg:var(--ink);--strong:var(--navy);--mid:var(--navy2);--num:var(--red);
  --ct:var(--navy2);--cb:var(--navy);--cfg:#fff;--shade:rgba(15,42,92,.6);--dot:#fff;--face:#fff;--bezel:var(--navy);
  position:relative;display:block;width:1920px;height:1080px;overflow:hidden;background:var(--bg);color:var(--fg);font-family:'Segoe UI',system-ui,sans-serif;font-style:normal;text-align:left;letter-spacing:normal}
.clk.k-koyu{--bg:radial-gradient(120% 90% at 15% 5%,var(--navy2) 0,var(--navy) 60%);--fg:var(--ice);--strong:#fff;--mid:var(--ice);--num:#fff;
  --ct:#fff;--cb:var(--ice);--cfg:var(--navy);--shade:rgba(20,33,61,.9);--dot:var(--navy);--face:var(--ink);--bezel:var(--ice)}
.clk *{box-sizing:border-box;margin:0;padding:0}
.k-brand{position:absolute;left:96px;top:64px;display:flex;align-items:center;gap:28px;color:var(--strong);white-space:nowrap}
.k-brand b{font-weight:800;font-size:104px;line-height:104px;letter-spacing:-3px}
.k-brand span{padding-left:28px;border-left:7px solid var(--red);font-weight:700;font-size:40px;line-height:50px}
.k-date{position:absolute;right:96px;top:64px;text-align:right;font-weight:700;font-size:44px;line-height:50px;color:var(--mid);white-space:nowrap}
.k-date b{display:block;font-weight:800;font-size:54px;line-height:54px;color:var(--strong)}

/* Yapraklı kart: üst yarı katlanır, yeni alt yarı düşer */
.k-fd{--h:410px;--r:28px;position:relative;flex:none;width:300px;height:var(--h);border-radius:var(--r);color:var(--cfg);font-weight:800;font-size:396px;text-align:center;box-shadow:0 30px 56px -22px var(--shade);perspective:1500px}
.k-fd i{position:absolute;left:0;right:0;height:50%;overflow:hidden;font-style:normal;backface-visibility:hidden}
.k-fd i b{position:absolute;left:0;right:0;height:var(--h);line-height:380px;letter-spacing:-4px;font-weight:inherit}
.k-fd .k-t{top:0;border-radius:var(--r) var(--r) 0 0;background:var(--ct);transform-origin:50% 100%}
.k-fd .k-b{bottom:0;border-radius:0 0 var(--r) var(--r);background:var(--cb);transform-origin:50% 0}
.k-fd .k-t b{top:0}
.k-fd .k-b b{bottom:0}
.k-fd .k-f{display:none}
.k-fd::after{content:"";position:absolute;left:0;right:0;top:50%;height:4px;margin-top:-2px;background:rgba(15,42,92,.9)}
.k-koyu .k-fd::after{background:var(--navy)}
.k-fd.k-tick .k-f{display:block}
.k-fd.k-tick .k-t.k-f{animation:clk-foldT .28s cubic-bezier(.5,0,.9,.6) both}
.k-fd.k-tick .k-b.k-f{animation:clk-foldB .42s cubic-bezier(.2,.9,.3,1.15) .28s both}
@keyframes clk-foldT{to{transform:rotateX(-90deg)}}
@keyframes clk-foldB{from{transform:rotateX(90deg)}to{transform:none}}
.k-colon{flex:none;display:flex;flex-direction:column;gap:76px;width:84px;align-items:center}
.k-live .k-colon,.k-live .k-digital i{animation:clk-blink 2s steps(1) infinite}
.k-colon::before,.k-colon::after{content:"";width:52px;height:52px;border-radius:50%;background:var(--red)}

/* Uçak kutusu: 3D canvas ya da düz çizim. Yalnız transform/opacity değişir, zayıf bilgisayarda da akıcı kalır. */
.k-plane{position:absolute;left:0;top:0;width:400px;height:400px}
.k-live .k-plane{will-change:transform}
.k-plane canvas,.k-plane svg{position:absolute;left:0;top:0;width:100%;height:100%;display:block;max-width:none}
.k-plane canvas,.k-plane.k-gl svg{visibility:hidden}
.k-plane.k-gl canvas{visibility:inherit}
.k-koyu .k-plane canvas,.k-koyu .k-plane svg{filter:drop-shadow(0 0 1.5px var(--ice)) drop-shadow(0 0 1.5px var(--ice))} /* lacivert kanat uçları lacivert zeminde seçilsin */

/* Uçuş rotası */
.k-flip{position:absolute;left:0;right:0;top:208px;display:flex;align-items:center;justify-content:center;gap:24px;perspective:2400px}
.k-count{--k:1;position:absolute;left:0;right:0;top:654px;display:flex;align-items:baseline;justify-content:center;gap:calc(20px*var(--k));white-space:nowrap;font-weight:700;font-size:calc(60px*var(--k));line-height:140px;color:var(--fg)}
.k-count b{margin-left:calc(32px*var(--k));font-weight:800;font-size:calc(136px*var(--k));letter-spacing:-3px;color:var(--num);font-variant-numeric:tabular-nums}
.k-count.k-past{font-weight:800;font-size:96px;color:var(--num)}
.k-route,.k-lines,.k-fly,.k-done,.k-done svg{position:absolute;left:0;top:0;width:1920px;height:1080px}
.k-route{pointer-events:none}
.k-route .k-lines svg{display:block;max-width:none;fill:none;stroke-linecap:round;stroke-linejoin:round}
.k-done{left:-400px;width:2320px;overflow:hidden} /* soldaki pay: uçak sağdan çıkarken iz sol kenardan kopmasın */
.k-live .k-done,.k-live .k-done svg{will-change:transform}

/* Kalkış tabelası */
.k-tabela{--ct:var(--navy2);--cb:var(--navy);--cfg:#fff}
.k-tabela.k-koyu{--ct:var(--ink);--cb:var(--ink);--cfg:#fff}
.k-bar{position:absolute;left:0;right:0;top:0;height:156px;background:var(--navy);overflow:hidden}
.k-koyu .k-bar{background:var(--navy2)}
.k-tabela .k-brand{top:26px;color:#fff}
.k-tabela .k-date{top:24px;color:var(--ice)}
.k-tabela .k-date b{color:#fff}
.k-sec{position:absolute;left:0;top:156px;width:100%;height:10px;background:var(--red);transform-origin:0 50%}
.k-live .k-sec{transition:transform 1s linear}
.k-row{position:absolute;left:96px;width:1728px;display:flex;justify-content:space-between;align-items:center}
.k-tabela .k-fd{box-shadow:0 10px 20px -10px var(--shade)}
.k-tabela .k-fd i b{line-height:calc(var(--h) - .128em);letter-spacing:0}
.k-tabela.k-koyu .k-fd{box-shadow:0 0 0 2px var(--navy2)}
.k-hero{top:206px}
.k-hero .k-fd{--h:404px;--r:16px;width:382px;font-size:430px}
.k-hero .k-colon{width:104px}
.k-name{top:650px}
.k-name .k-fd{--h:96px;--r:7px;width:66px;font-size:58px;perspective:400px}
.k-left{top:780px;align-items:flex-end}
.k-group>span{display:block;font-weight:700;font-size:44px;line-height:54px;margin-bottom:12px;color:var(--strong)}
.k-group>div{display:flex;gap:6px}
.k-left .k-fd{--h:142px;--r:9px;width:104px;font-size:124px;perspective:600px}
.k-left .k-day .k-fd{width:66px;font-size:88px}
.k-left .k-fd::after,.k-name .k-fd::after{height:3px;margin-top:-1px}

/* Kokpit göstergesi */
.k-dial,.k-hand{position:absolute;left:0;top:0;width:1080px;height:1080px}
.k-dial svg,.k-hand svg{display:block;width:100%;height:100%;max-width:none}
.k-hand path{fill:var(--strong);stroke:var(--face);stroke-width:14;paint-order:stroke;stroke-linejoin:round} /* rakamın üstünden geçerken ayrışsın */
.k-face{fill:var(--face);stroke:var(--bezel);stroke-width:20}
.k-dial text{font-weight:800;font-size:78px;text-anchor:middle;fill:var(--strong)}
.k-side{position:absolute;left:1112px;width:712px;white-space:nowrap}
.k-kokpit .k-brand{left:1112px;top:60px}
.k-digital{top:186px;display:flex;justify-content:space-between;align-items:center;height:300px;font-weight:800;font-size:280px;line-height:290px;color:var(--strong);letter-spacing:-8px;font-variant-numeric:tabular-nums}
.k-digital span{margin-left:-4px}
.k-digital i{display:flex;flex-direction:column;gap:56px;margin-top:22px}
.k-digital i::before,.k-digital i::after{content:"";width:38px;height:38px;border-radius:50%;background:var(--red)}
.k-kokpit .k-date{left:1112px;right:auto;top:506px;text-align:left;font-size:52px;line-height:60px}
.k-kokpit .k-date b{font-size:68px;line-height:74px}
.k-panel{top:676px;height:344px;border-radius:28px;background:var(--navy);color:#fff;padding:26px 36px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;box-shadow:0 30px 56px -22px var(--shade)}
.k-koyu .k-panel{background:var(--ice);color:var(--navy)}
.k-panel p{font-weight:700;font-size:54px;line-height:62px}
.k-panel>div{display:flex;justify-content:space-between}
.k-panel>div>span{flex:none;font-weight:700;font-size:46px;line-height:54px}
.k-panel b{display:block;font-weight:800;font-size:142px;line-height:142px;letter-spacing:-4px;font-variant-numeric:tabular-nums}
.k-panel.k-four b{font-size:122px}
.k-koyu .k-panel b{color:var(--red)}
.k-panel.k-past{justify-content:center}
.k-panel.k-past p{font-weight:800;font-size:76px;line-height:96px;white-space:normal}
.k-panel.k-past>div{display:none}

/* Giriş hareketleri (her gösterimde yeniden başlar) */
.k-in .k-brand{animation:clk-inL .9s cubic-bezier(.2,.8,.2,1) .25s both}
.k-in .k-date{animation:clk-inR .9s cubic-bezier(.2,.8,.2,1) .25s both}
.k-in .k-fd{animation:clk-flip .8s cubic-bezier(.2,.8,.2,1) var(--d,.3s) both}
.k-in .k-count{animation:clk-up .9s cubic-bezier(.2,.8,.2,1) .8s both}
.k-in .k-lines{animation:clk-draw 1.6s cubic-bezier(.6,0,.2,1) .5s both}
.k-in .k-fly{animation:clk-flyin 1.4s cubic-bezier(.2,.8,.2,1) 1s both}
.k-in .k-group>span{animation:clk-up .7s cubic-bezier(.2,.8,.2,1) .8s both}
.k-in .k-dial{animation:clk-dial 1.1s cubic-bezier(.2,.8,.2,1) .2s both}
.k-in.k-kokpit .k-brand,.k-in .k-digital{animation:clk-inR .9s cubic-bezier(.2,.8,.2,1) .35s both}
.k-in.k-kokpit .k-date{animation-delay:.5s}
.k-in .k-panel{animation:clk-up .9s cubic-bezier(.2,.8,.2,1) .65s both}
.k-in.k-kokpit .k-fly{animation:clk-fade .8s ease 1s both}
@keyframes clk-flip{from{transform:rotateX(-90deg);opacity:.2}to{transform:none;opacity:1}}
@keyframes clk-blink{50%{opacity:.25}}
@keyframes clk-inL{from{opacity:0;transform:translateX(-50px)}}
@keyframes clk-inR{from{opacity:0;transform:translateX(50px)}}
@keyframes clk-up{from{opacity:0;transform:translateY(40px)}}
@keyframes clk-draw{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0)}}
@keyframes clk-flyin{from{opacity:0;transform:translateX(-260px)}}
@keyframes clk-dial{from{opacity:0;transform:scale(.9) rotate(-14deg)}}
@keyframes clk-fade{from{opacity:0}}
`;

const FLAT = `<svg viewBox="-200 -200 400 400"><g stroke="#0f2a5c" stroke-width="2.5">
<path fill="#fff" d="M43 -5L48 -23L-11 -32L-25 -5z"/>
<path fill="#d62828" d="M48 -25L52 -39L-2 -47L-10 -33z"/>
<path fill="#0f2a5c" d="M52 -40L59 -62L54 -66L8 -66L-1 -48z"/>
<path fill="#fff" d="M-28 -7L5 -66L-18 -66L-35 -55L-57 -8z"/>
<path fill="#fff" d="M-63 -4L-67 -28L-81 -28L-92 -4z"/>
<path fill="#0f2a5c" d="M-95 -4L-82 -32L-105 -32L-120 -23L-125 -6z"/>
<path fill="#fff" d="M109 7L107 -7L75 -12L36 -24L5 -24L-32 -15L-67 -13L-93 -45L-103 -47L-92 9L-45 16L28 19L84 14z"/>
<path fill="#0f2a5c" d="M70 -11L37 -21L7 -21L-20 -15L3 -9z"/>
<path fill="#d62828" d="M107 4L105 -2L24 -3L-93 -6L-91 3L26 9z"/>
<path fill="#d62828" d="M-93 20L-107 -50L-121 -53L-137 -50L-138 -17L-129 13L-111 22z"/>
<path fill="#fff" d="M39 5L26 23L-40 32L-30 5z"/>
<path fill="#d62828" d="M25 25L17 39L-45 47L-40 33z"/>
<path fill="#0f2a5c" d="M16 40L2 62L-6 66L-52 66L-45 48z"/>
<path fill="#fff" d="M-34 7L-55 66L-78 66L-85 55L-65 8z"/>
<path fill="#fff" d="M-67 4L-92 28L-106 28L-96 4z"/>
<path fill="#0f2a5c" d="M-99 4L-112 32L-135 32L-142 23L-130 6z"/>
<ellipse cx="121" cy="0" rx="10" ry="34" fill="#0f2a5c" stroke="none" opacity=".18"/><circle cx="121" cy="0" r="6" fill="#d62828"/></g></svg>`;
const PLANE = `<div class="k-fly"><div class="k-plane">${FLAT}</div></div>`;
const BRAND = '<div class="k-brand"><b>F3P</b><span>Model Uçak<br>Havacılık Kulübü</span></div>';
const DATE = '<div class="k-date"><b></b><span></span></div>';
const COLON = '<span class="k-colon"></span>';
const UNITS = ['gün', 'saat', 'dakika'];
const BOX = 400, TAU = Math.PI * 2;

const two = n => String(n).padStart(2, '0');
const upper = text => text.toLocaleUpperCase('tr-TR');
function setText(node, text) { if (node.textContent !== text) node.textContent = text; }

let pen;
function textWidth(text, px, weight) { // sayfaya eklenmemiş saat de ölçülebilsin diye canvas ile
  pen ||= document.createElement('canvas').getContext('2d');
  pen.font = `${weight} ${px}px 'Segoe UI', system-ui, sans-serif`;
  return pen.measureText(text).width;
}

/* ---------- 3D uçak: sayfada tek canvas, tek WebGL bağlamı. Hangi saat çalışıyorsa canvas onun kutusuna taşınır. ---------- */
const gl = { canvas: null, plane: null, state: '', ok: false, box: null };
const pixelScale = () => Math.max(.5, Math.min(2, Math.min(innerWidth / 1920, innerHeight / 1080))); // canvas, ekranda göründüğü boyda çizilir
function markBox() { gl.box?.classList.toggle('k-gl', gl.ok); }
function sizePlane() {
  const side = BOX * pixelScale();
  gl.plane?.resize(side, side);
}
function claimPlane(box) {
  if (gl.box !== box) gl.box?.classList.remove('k-gl');
  gl.box = box;
  if (gl.canvas) {
    if (gl.canvas.parentNode !== box) box.prepend(gl.canvas);
    sizePlane();
    markBox();
  }
  loadPlane();
}
function releasePlane(box) {
  if (gl.box !== box) return;
  gl.canvas?.remove();
  box.classList.remove('k-gl');
  gl.box = null;
}
// Three.js gösterimden bağımsız yüklenir; yüklenemezse ya da WebGL yoksa düz SVG uçak uçar.
async function loadPlane() {
  if (gl.state) return;
  gl.state = 'loading';
  try {
    const { createPlane } = await import('./plane.js?v=10');
    const canvas = document.createElement('canvas');
    gl.plane = createPlane(canvas);
    gl.state = 'ready';
    if (!gl.plane) return;
    gl.canvas = canvas;
    gl.ok = true;
    canvas.addEventListener('webglcontextlost', () => { gl.ok = false; markBox(); });
    canvas.addEventListener('webglcontextrestored', () => { gl.ok = true; markBox(); });
    if (gl.box) claimPlane(gl.box);
  } catch {
    gl.state = gl.plane ? 'ready' : ''; // ağ hatasıysa saat bir daha gösterilince yeniden dene
  }
}
function drawPlane(box, x, y, angle, roll, size, now) {
  box.style.transform = `translate(${(x - BOX / 2).toFixed(2)}px,${(y - BOX / 2).toFixed(2)}px)`;
  if (gl.box === box && gl.ok) {
    try {
      const p = pixelScale();
      gl.plane.setPose({ x: BOX / 2 * p, y: BOX / 2 * p, angle, roll, size: size * p });
      gl.plane.render(now);
      return;
    } catch {
      gl.ok = false;
      markBox();
    }
  }
  box.querySelector('svg').style.transform = `rotate(${angle.toFixed(4)}rad) scale(${(size / 252).toFixed(3)})`;
}
const easeInOut = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(2 - 2 * p, 3) / 2;
// Dakikada bir tam tono
const spin = s => easeInOut(Math.max(0, Math.min(1, (s - 27.8) / 3.4))) * TAU;

/* ---------- Yapraklı kart ---------- */
function makeCard(delay) {
  const node = document.createElement('span');
  node.className = 'k-fd';
  node.style.setProperty('--d', delay.toFixed(2) + 's');
  node.innerHTML = '<i class="k-t"><b></b></i><i class="k-b"><b></b></i><i class="k-t k-f"><b></b></i><i class="k-b k-f"><b></b></i>';
  const [top, bottom, oldTop, newBottom] = node.querySelectorAll('b');
  let shown, timer = 0;
  function settle() {
    clearTimeout(timer);
    timer = 0;
    bottom.textContent = shown;
    node.classList.remove('k-tick');
  }
  return {
    node,
    settle() { if (timer) settle(); },
    set(char, animate) {
      if (shown === char) return;
      const old = shown;
      if (timer) settle();
      shown = top.textContent = char;
      if (!animate) { bottom.textContent = char; return; }
      bottom.textContent = oldTop.textContent = old;
      newBottom.textContent = char;
      void node.offsetWidth;
      node.classList.add('k-tick');
      timer = setTimeout(settle, 800);
    },
  };
}
function makeCards(parent, count, delay, step = .1) {
  const cards = Array.from({ length: count }, (_, i) => makeCard(delay + i * step));
  parent.append(...cards.map(card => card.node));
  return cards;
}

/* ---------- Tasarımlar: her biri { cards, update(view, animate), frame(s, now)?, box? } döndürür ---------- */

// Uçak dakikanın 0. saniyesinde solda, 59. saniyesinde sağda tamamen ekran dışındadır; son saniyede kırmızı iz söner.
const EDGE = 190, FLIGHT_S = 59, WAVE = TAU / 1150;
const routeY = x => 927 + 26 * Math.cos((x - 960) * WAVE);
const routeSlope = x => -26 * WAVE * Math.sin((x - 960) * WAVE);
const secondX = s => -EDGE + (1920 + 2 * EDGE) * Math.min(1, s / FLIGHT_S);

function rota(node, { label }) {
  let d = '';
  for (let x = -40; x <= 1960; x += 10) d += (d ? 'L' : 'M') + x + ' ' + routeY(x).toFixed(2);
  const dots = attrs => [10, 20, 30, 40, 50].map(secondX).map(x => `<circle cx="${x.toFixed(1)}" cy="${routeY(x).toFixed(1)}" r="13" style="fill:var(--dot)" ${attrs}/>`).join('');
  node.innerHTML = BRAND + DATE + `<div class="k-flip">${COLON}</div><div class="k-count"></div>
    <div class="k-route" aria-hidden="true"><div class="k-lines">
      <svg viewBox="0 0 1920 1080" style="stroke:var(--mid)"><path d="${d}" stroke-opacity=".5" stroke-width="7" stroke-dasharray="22 20"/>${dots('stroke-width="7"')}</svg>
      <div class="k-done"><svg viewBox="0 0 1920 1080" stroke="#d62828"><path d="${d}" stroke-width="10"/>${dots('stroke-width="9"')}</svg></div>
    </div>${PLANE}</div>`;
  const flip = node.querySelector('.k-flip'), colon = flip.firstElementChild;
  const cards = makeCards(flip, 4, .3);
  cards[1].node.after(colon);
  const line = node.querySelector('.k-count'), done = node.querySelector('.k-done'), doneLine = done.firstElementChild, box = node.querySelector('.k-plane');
  const numbers = UNITS.map(() => document.createElement('b'));
  const units = UNITS.map(text => Object.assign(document.createElement('span'), { textContent: text }));
  const fixed = textWidth(label, 60, 700) + UNITS.reduce((sum, text) => sum + textWidth(text, 60, 700), 0) + 6 * 20 + 3 * 32;
  return {
    cards, box,
    update({ time, left, past }, animate) {
      cards.forEach((card, i) => card.set(time[i], animate));
      line.classList.toggle('k-past', !!past);
      if (past) { setText(line, past); return; }
      if (!numbers[0].isConnected && numbers[0].parentNode !== line) line.replaceChildren(label, ...numbers.flatMap((number, i) => [number, units[i]]));
      left.forEach((value, i) => setText(numbers[i], String(value)));
      // Uzun yazı ya da dört haneli gün sığmazsa satır birlikte küçülür
      const k = Math.min(1, Math.max(.72, 1760 / (fixed + textWidth(left.join(''), 136, 800))));
      line.style.setProperty('--k', k.toFixed(3));
    },
    frame(s, now) {
      const x = secondX(s), slope = routeSlope(x);
      done.style.transform = `translateX(${(x - 1920).toFixed(2)}px)`;
      doneLine.style.transform = `translateX(${(2320 - x).toFixed(2)}px)`;
      done.style.opacity = s < FLIGHT_S ? 1 : Math.max(0, 1 - (s - FLIGHT_S) / .9).toFixed(3);
      drawPlane(box, x, routeY(x), Math.atan(slope), slope * 1.9 + spin(s), 252, now);
    },
    still: 37,
  };
}

function tabela(node, { label, target }) {
  const group = (cls, text) => `<div class="k-group ${cls}"><span>${text}</span><div></div></div>`;
  node.innerHTML = `<div class="k-bar"></div><div class="k-sec"></div>${BRAND}${DATE}
    <div class="k-row k-hero">${COLON}</div><div class="k-row k-name"></div>
    <div class="k-row k-left">${group('k-day', 'TARİH')}${UNITS.map(text => group('', upper(text))).join('')}</div>`;
  const hero = node.querySelector('.k-hero'), colon = hero.firstElementChild, bar = node.querySelector('.k-sec');
  const [dayBox, ...boxes] = node.querySelectorAll('.k-group>div');
  const digits = makeCards(hero, 4, .3);
  digits[1].node.after(colon);
  const name = makeCards(node.querySelector('.k-name'), 24, .55, .025);
  const day = makeCards(dayBox, 10, .8, .03);
  const left = boxes.map((parent, i) => makeCards(parent, i ? 2 : 3, .95 + i * .15, .05));
  const cards = [...digits, ...name, ...day, ...left.flat()];
  const [y, m, d] = target.slice(0, 10).split('-');
  const write = (list, text, animate) => list.forEach((card, i) => card.set((text[i] ?? '').trim(), animate));
  write(day, `${d}.${m}.${y}`, false);
  // Kısa sayaç yazısının yanındaki boş yapraklar cümleyi tamamlar
  let title = upper(label);
  const at = /KALAN/.test(title) ? 0 : title.length <= 10 ? 11 : title.length <= 13 ? 14 : 0;
  if (at) title = title.padEnd(at) + 'KALAN SÜRE';
  let last = -1;
  return {
    cards,
    update(view, animate) {
      write(digits, view.time, animate);
      write(name, view.past ? upper(view.past) : title, animate);
      const days = String(view.left[0]).padStart(3, '0');
      while (left[0].length < days.length) { // 1000 gün ve üstü: bir yaprak daha
        const [card] = makeCards(boxes[0], 1, 1.1);
        left[0].push(card);
        cards.push(card);
      }
      write(left[0], days.padStart(left[0].length, '0'), animate);
      write(left[1], two(view.left[1]), animate);
      write(left[2], two(view.left[2]), animate);
      // Kırmızı çizgi dakikayı doldurur
      if (view.second < last || !animate) {
        bar.style.transition = 'none';
        bar.style.transform = `scaleX(${view.second / 60})`;
        void bar.offsetWidth;
        bar.style.transition = '';
      }
      if (animate) bar.style.transform = `scaleX(${(view.second + 1) / 60})`;
      last = view.second;
    },
  };
}

const CX = 540, CY = 540, ORBIT = 462;
function kokpit(node, { label }) {
  let marks = '';
  for (let i = 0; i < 60; i++) {
    marks += `<path d="M540 ${i % 5 ? 176 : 170}V${i % 5 ? 196 : 212}" stroke-width="${i % 5 ? 6 : 13}" transform="rotate(${i * 6} 540 540)"/>`;
  }
  let hours = '';
  for (let i = 1; i <= 12; i++) {
    const a = i * TAU / 12;
    hours += `<text x="${(CX + 270 * Math.sin(a)).toFixed(1)}" y="${(CY - 270 * Math.cos(a) + 28).toFixed(1)}">${i}</text>`;
  }
  node.innerHTML = `<div class="k-dial" aria-hidden="true">
      <svg viewBox="0 0 1080 1080" fill="none">
        <circle cx="540" cy="540" r="${ORBIT}" style="stroke:var(--mid)" stroke-opacity=".5" stroke-width="7" stroke-dasharray="22.02 20" stroke-linecap="round"/>
        <circle class="k-trail" cx="540" cy="540" r="${ORBIT}" stroke="#d62828" stroke-width="10" pathLength="60" transform="rotate(-90 540 540)"/>
        <circle cx="540" cy="540" r="384" class="k-face"/>
        <g style="stroke:var(--strong)">${marks}</g>${hours}
      </svg>
      <div class="k-hand"><svg viewBox="0 0 1080 1080"><path d="M522 590L524 366L540 344L556 366L558 590z"/></svg></div>
      <div class="k-hand"><svg viewBox="0 0 1080 1080"><path d="M529 606L531 242L540 222L549 242L551 606z"/><circle cx="540" cy="540" r="34" style="fill:var(--strong)"/><circle cx="540" cy="540" r="18" fill="#d62828"/></svg></div>
    </div>${PLANE}${BRAND}
    <div class="k-side k-digital"><span></span><i></i><span></span></div>${DATE}
    <div class="k-side k-panel"><p></p><div>${UNITS.map(text => `<span><b></b>${text}</span>`).join('')}</div></div>`;
  const [hourHand, minuteHand] = node.querySelectorAll('.k-hand'), trail = node.querySelector('.k-trail'), box = node.querySelector('.k-plane');
  const [hh, mm] = node.querySelectorAll('.k-digital span'), panel = node.querySelector('.k-panel'), title = panel.querySelector('p');
  const numbers = panel.querySelectorAll('b');
  title.style.fontSize = Math.min(54, Math.max(43, 54 * 640 / textWidth(label, 54, 700))).toFixed(1) + 'px';
  return {
    cards: [], box,
    update({ time, left, past, date, second }, animate) {
      setText(hh, time.slice(0, 2));
      setText(mm, time.slice(2));
      const minutes = date.getMinutes() + second / 60;
      minuteHand.style.transform = `rotate(${(minutes * 6).toFixed(2)}deg)`;
      hourHand.style.transform = `rotate(${((date.getHours() % 12) * 30 + minutes / 2).toFixed(2)}deg)`;
      panel.classList.toggle('k-past', !!past);
      panel.classList.toggle('k-four', left[0] > 999);
      setText(title, past || label);
      if (past) title.style.fontSize = '';
      else left.forEach((value, i) => setText(numbers[i], String(value)));
      if (animate) this.trail(second);
    },
    trail(second) { trail.setAttribute('stroke-dasharray', `${second} 120`); trail.style.opacity = second ? 1 : 0; }, // ucu hep uçağın altında kalır
    frame(s, now) {
      const a = s / 60 * TAU;
      drawPlane(box, CX + ORBIT * Math.sin(a), CY - ORBIT * Math.cos(a), a, spin(s), 196, now);
    },
    still: 8,
  };
}

const DESIGNS = { rota, tabela, kokpit };

export function createClock(options, { live = false } = {}) {
  const data = clockData(options), target = new Date(data.target);
  if (!document.getElementById('clk-style')) {
    document.head.append(Object.assign(document.createElement('style'), { id: 'clk-style', textContent: CSS }));
  }
  const node = document.createElement('article');
  node.className = `clk k-${data.design} k-${data.theme}` + (live ? ' k-live' : '');
  const design = DESIGNS[data.design](node, data);
  const dateBox = node.querySelector('.k-date').children;
  let running = false, disposed = false, timer = 0, frameId = 0, waits = 0, seen = false;

  function draw(animate) {
    const now = new Date(), minutes = Math.floor((target - now) / 60000);
    let past = '';
    if (minutes < 0) {
      past = data.target !== CLOCK_DEFAULTS.target ? 'Geri sayım bitti' : minutes > -2880 ? 'YKS 2027 başladı' : 'YKS 2027 tamamlandı';
    }
    const rest = Math.max(0, minutes);
    setText(dateBox[0], now.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }));
    setText(dateBox[1], now.toLocaleDateString('tr-TR', { weekday: 'long' }));
    design.update({
      date: now, second: now.getSeconds(), time: two(now.getHours()) + two(now.getMinutes()), past,
      left: [Math.floor(rest / 1440), Math.floor(rest % 1440 / 60), rest % 60],
    }, animate);
  }
  function still() { // duran uçak: her zaman görünen sabit bir yerde
    design.frame?.(design.still, 0);
    design.trail?.(design.still);
  }
  function schedule() { timer = setTimeout(tick, 1000 - Date.now() % 1000 + 10); } // saniye başına hizalı
  function tick() {
    // Panelde: sayfadan çıkınca ya da 10 saniye içinde hiç eklenmezse durur; start() yeniden başlatır.
    if (!live) {
      if (node.isConnected) seen = true;
      else if (seen || ++waits > 10) return stop();
    }
    draw(live);
    schedule();
  }
  function flight(now) {
    frameId = requestAnimationFrame(flight);
    design.frame(Date.now() % 60000 / 1000, now);
  }

  function start() {
    if (disposed) return;
    stop();
    running = true;
    waits = 0;
    seen = false;
    draw(false);
    schedule();
    if (!live) return still();
    if (design.box) {
      claimPlane(design.box);
      addEventListener('resize', sizePlane);
      design.trail?.(new Date().getSeconds());
      flight(performance.now());
    }
    node.classList.remove('k-in');
    void node.offsetWidth;
    node.classList.add('k-in');
  }
  function stop() {
    if (!running) return;
    running = false;
    clearTimeout(timer);
    cancelAnimationFrame(frameId);
    removeEventListener('resize', sizePlane);
    design.cards.forEach(card => card.settle());
  }
  function dispose() {
    stop();
    disposed = true;
    if (design.box) releasePlane(design.box);
    node.remove();
  }

  if (live) {
    draw(false);
    if (design.box) loadPlane(); // ilk gösterimden önce hazır olsun
  } else start(); // panelde start() çağırmak gerekmez
  return { node, start, stop, dispose };
}
