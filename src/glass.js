import gsap from 'gsap';

/* Verre liquide interactif :
   - le reflet suit le pointeur sur toute surface de verre ;
   - cartes et contrôles se déforment sous le doigt : attraction, inclinaison 3D, retour en ressort ;
   - réfraction du fond (filtre SVG #liquid) sur les navigateurs Chromium. */
const SURFACES = '.card,.ring-tile,.contact-form,.stamp,dialog#modal,.links a,.btn,.filters button,.freeze,.scroll-btn,.list-toggle,button.chip,.send,.brand,.theme-toggle,#modal .close,.hot';
const PULL = '.card,.ring-tile,.links a,.btn,.filters button,.freeze,.scroll-btn,.list-toggle,button.chip,.send,.brand,.theme-toggle,#modal .close';

/* Déformation fluide : une bosse de réfraction suit le pointeur sur l'élément survolé et traîne
   derrière lui (viscosité), comme la démo « fluid interaction » de liquidGL. Un seul filtre SVG
   partagé (#fluid) : lumière ponctuelle -> carte d'influence -> déplacement dans le sens du geste. */
function createFluid() {
  const light = document.getElementById('fluid-light'), map = document.getElementById('fluid-map');
  const lightS = document.getElementById('fluid-self-light'), mapS = document.getElementById('fluid-self-map');
  if (!light || !map || !lightS || !mapS) return null;
  let el = null, lx = 0, ly = 0, px = 0, py = 0, vx = 0, vy = 0, lastT = 0, lastX = 0, lastY = 0, raf = 0, bw = 1, bh = 1, pullX = 0, pullY = 0;
  const render = () => {
    raf = 0;
    lx += (px - lx) * 0.28; ly += (py - ly) * 0.28;            // la bosse suit avec du retard
    vx *= 0.92; vy *= 0.92;                                    // la matière se rassied
    /* en plus du geste, la surface est tirée vers le pointeur : les bords se gonflent de son côté */
    pullX += ((el ? (px - bw / 2) / bw : 0) - pullX) * 0.12;
    pullY += ((el ? (py - bh / 2) / bh : 0) - pullY) * 0.12;
    const ax = (-(vx + pullX * 0.9)).toFixed(3), ay = (-(vy + pullY * 0.9)).toFixed(3);
    const values = `${ax} 0 0 0 .5 ${ay} 0 0 0 .5 0 0 0 0 .5 0 0 0 0 1`;
    for (const l of [light, lightS]) { l.setAttribute('x', lx.toFixed(1)); l.setAttribute('y', ly.toFixed(1)); }
    map.setAttribute('values', values); mapS.setAttribute('values', values);
    if (el || Math.abs(vx) + Math.abs(vy) + Math.abs(pullX) + Math.abs(pullY) > 0.01) raf = requestAnimationFrame(render);
    else release();
  };
  const release = () => { if (prevEl) { prevEl.style.removeProperty('--bf'); prevEl.style.removeProperty('--bf-lg'); prevEl.style.removeProperty('filter'); } prevEl = null; };
  let prevEl = null;
  return {
    move(target, x, y, w, h, t, cx, cy) {
      if (target !== el) {
        if (prevEl && prevEl !== target) { prevEl.style.removeProperty('--bf'); prevEl.style.removeProperty('--bf-lg'); prevEl.style.removeProperty('filter'); }
        el = prevEl = target; lx = px = x; ly = py = y; vx = vy = 0; lastX = cx; lastY = cy; lastT = t;
        bw = w; bh = h; pullX = pullY = 0;
        const z = String(Math.min(Math.max(Math.min(w, h) * 0.7, 40), 110));
        light.setAttribute('z', z); lightS.setAttribute('z', z);
        target.style.filter = 'url(#fluid-self)';
        for (const v of ['--bf', '--bf-lg']) target.style.setProperty(v, 'url(#fluid) blur(2px) saturate(175%)');
      }
      px = x; py = y;
      const dt = Math.max(8, t - lastT);
      vx += ((cx - lastX) / dt / 1.2 - vx) * 0.4; vy += ((cy - lastY) / dt / 1.2 - vy) * 0.4;
      vx = Math.max(-1, Math.min(1, vx)); vy = Math.max(-1, Math.min(1, vy));
      lastX = cx; lastY = cy; lastT = t;
      if (!raf) raf = requestAnimationFrame(render);
    },
    leave() { el = null; },
  };
}

export function initGlass() {
  const chromium = navigator.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand));
  if (chromium && !matchMedia('(prefers-reduced-transparency: reduce)').matches) document.documentElement.classList.add('refract');
  if (!matchMedia('(hover:hover)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const fluid = document.documentElement.classList.contains('refract') ? createFluid() : null;
  let raf = 0, ev = null, cur = null;
  const settle = (el) => gsap.to(el, { x: 0, y: 0, rotationX: 0, rotationY: 0, duration: 0.9, ease: 'elastic.out(1, 0.5)', overwrite: 'auto' });
  const apply = () => {
    raf = 0;
    if (document.documentElement.classList.contains('frozen')) { if (cur) { settle(cur); cur = null; } fluid?.leave(); return; }
    const el = ev.target.closest?.(SURFACES);
    if (cur && cur !== el) { settle(cur); cur = null; }
    if (!el) { fluid?.leave(); return; }
    const r = el.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    el.style.setProperty('--mx', `${x}px`);
    el.style.setProperty('--my', `${y}px`);
    if (!el.matches(PULL) || el.closest('dialog')) { fluid?.leave(); return; }
    fluid?.move(el, x, y, r.width, r.height, ev.timeStamp, ev.clientX, ev.clientY);
    cur = el;
    const nx = (x / r.width) * 2 - 1, ny = (y / r.height) * 2 - 1;
    const card = el.classList.contains('card') || el.classList.contains('ring-tile');
    gsap.to(el, {
      x: nx * (card ? 6 : 4), y: ny * (card ? 6 : 4),
      rotationX: card ? -ny * 5 : 0, rotationY: card ? nx * 5 : 0,
      transformPerspective: 800, duration: 0.45, ease: 'power3.out', overwrite: 'auto',
    });
  };
  document.addEventListener('pointermove', (e) => { ev = e; raf ||= requestAnimationFrame(apply); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { if (cur) { settle(cur); cur = null; } });
}
