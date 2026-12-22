// Giriş ekranında kartın çevresinden geçen hafif uçak. Yüklenemezse ya da WebGL yoksa ekran sade kalır.
export async function startLoginPlane(canvas, stillNeeded) {
  let plane;
  try {
    const { createPlane } = await import('../js/plane.js?v=10');
    if (!stillNeeded()) return null;
    plane = createPlane(canvas);
  } catch {
    return null;
  }
  if (!plane) return null;

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let frame, w = 0, h = 0, started;
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    plane.resize(w, h);
  }
  // Kartın üstünden geçen yay: soldan girer, sağdan çıkar.
  function point(t) {
    const top = Math.min(h * .17, 150);
    return { x: -.12 * w + t * 1.24 * w, y: top + (h * .3) * (2 * t - 1) ** 2 };
  }
  function draw(now) {
    started ??= now;
    const seconds = (now - started) / 1000;
    // Hareket azaltma açıkken bir kez yavaşça gelip durur.
    const t = calm.matches ? .72 * (1 - (1 - Math.min(1, seconds / 2.5)) ** 3) : (seconds / 22 + .12) % 1;
    const a = point(t), b = point(t + .004);
    plane.setPose({ x: a.x, y: a.y, angle: Math.atan2(b.y - a.y, b.x - a.x), roll: calm.matches ? 0 : Math.sin(seconds * .9) * .22, size: Math.max(90, Math.min(190, w * .13)) });
    plane.render(now);
    frame = calm.matches && seconds > 3 ? undefined : requestAnimationFrame(draw);
  }
  const observer = new ResizeObserver(() => {
    resize();
    if (!frame) frame = requestAnimationFrame(draw);
  });
  observer.observe(canvas);
  resize();
  frame = requestAnimationFrame(draw);
  canvas.classList.add('on');

  return function stop() {
    cancelAnimationFrame(frame);
    observer.disconnect();
    plane.dispose();
    // Atılan WebGL bağlamı aynı canvas'ta yeniden kullanılamaz.
    const fresh = canvas.cloneNode();
    fresh.classList.remove('on');
    canvas.replaceWith(fresh);
  };
}
