import gsap from 'gsap';

/* Barre de navigation en verre : une lentille que l'on glisse d'un onglet à l'autre.
   Elle suit le défilement, s'étire selon la vitesse du geste, s'accroche à l'onglet le plus
   proche au relâchement (ressort), et réagit au clavier (flèches, Début, Fin).
   La réfraction vient de la matière CSS (glass.css) : elle voit le vrai fond, arbre 3D compris. */
const ICONS = [
  '<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1z"/>',
  '<path d="M12 4 3 9l9 5 9-5zM3 14l9 5 9-5"/>',
  '<path d="m9 8-4 4 4 4M15 8l4 4-4 4M13.5 6l-3 12"/>',
  '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  '<path d="M5 20V12M12 20V5M19 20v-5"/>',
  '<path d="M7 17 17 7M9 7h8v8"/>',
  '<rect x="3.5" y="6" width="17" height="12" rx="2"/><path d="m4 8 8 6 8-6"/>',
];
const LABELS = ['Accueil', 'Bases', 'Parcours', 'Projets', 'Bilan', 'Après', 'Contact'];

export function initDock({ scenes, lenis, reduce }) {
  const dock = document.getElementById('dock');
  const lens = document.getElementById('lens');
  dock.insertAdjacentHTML('afterbegin', scenes.map((s, i) =>
    `<a class="tab" href="#${s.id}" aria-label="${s.dataset.title}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[i]}</svg><span>${LABELS[i]}</span></a>`).join(''));
  const tabs = [...dock.querySelectorAll('.tab')];

  const SPRING = reduce ? 'none' : 'elastic.out(1, 0.7)';
  const dur = (d) => (reduce ? 0 : d);
  let active = -1, lock = -1, dragging = false;

  const rect = (i) => ({ left: tabs[i].offsetLeft, width: tabs[i].offsetWidth });
  const press = (on) => gsap.to(lens, on
    ? { scale: 1.14, duration: dur(0.25), ease: 'power2.out', overwrite: 'auto' }
    : { scale: 1, duration: dur(0.7), ease: SPRING, overwrite: 'auto' });

  function snap(i, animate = true) {
    const r = rect(i);
    gsap.to(lens, { left: r.left, width: r.width, duration: animate ? dur(0.7) : 0, ease: SPRING, overwrite: 'auto' });
  }
  const mark = (i) => tabs.forEach((t, j) => {
    t.classList.toggle('on', j === i);
    j === active ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current');
  });

  /* onglet courant ; `force` quand l'ordre vient d'un geste */
  function setActive(i, force = false) {
    if (!force && lock !== -1 && i !== lock) return;
    if (i === active) return;
    active = i; mark(i);
    if (!dragging) snap(i);
  }
  function go(i) {
    lock = i;
    setActive(i, true);
    lenis.scrollTo(scenes[i], { onComplete: () => { lock = -1; } });
  }

  tabs.forEach((t, i) => {
    t.addEventListener('click', (e) => { e.preventDefault(); go(i); });
    t.addEventListener('pointerdown', () => press(true));
    t.addEventListener('pointerup', () => press(false));
    t.addEventListener('pointercancel', () => press(false));
    t.addEventListener('keydown', (e) => {
      const n = { ArrowLeft: Math.max(0, i - 1), ArrowRight: Math.min(tabs.length - 1, i + 1), Home: 0, End: tabs.length - 1 }[e.key];
      if (n === undefined) return;
      e.preventDefault(); tabs[n].focus(); go(n);
    });
  });
  addEventListener('resize', () => active >= 0 && snap(active, false));
  document.fonts?.ready.then(() => active >= 0 && snap(active, false));

  /* ── glisser la lentille ── */
  let x0 = 0, left0 = 0, lastX = 0, moved = false;
  const nearest = () => {
    const c = lens.offsetLeft + lens.offsetWidth / 2;
    let n = 0, best = Infinity;
    tabs.forEach((t, i) => { const d = Math.abs(t.offsetLeft + t.offsetWidth / 2 - c); if (d < best) { best = d; n = i; } });
    return n;
  };
  lens.addEventListener('pointerdown', (e) => {
    lens.setPointerCapture(e.pointerId);
    dragging = true; moved = false; x0 = lastX = e.clientX; left0 = lens.offsetLeft;
    gsap.killTweensOf(lens); press(true);
  });
  lens.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - x0;
    if (Math.abs(dx) > 4) moved = true;
    const left = Math.min(Math.max(left0 + dx, 6), dock.clientWidth - 6 - lens.offsetWidth);
    const stretch = reduce ? 0 : Math.min(Math.abs(e.clientX - lastX) * 0.02, 0.35);
    gsap.set(lens, { left, width: rect(Math.max(active, 0)).width * (1 + stretch) });
    lastX = e.clientX;
    mark(nearest());
  });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    const n = moved ? nearest() : active;
    active = -1; go(n); press(false);
  };
  lens.addEventListener('pointerup', release);
  lens.addEventListener('pointercancel', release);

  return { setActive };
}
