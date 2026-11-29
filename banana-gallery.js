// Banana Padel: THE90's centered, looping screen rail with a stationary iPhone.
(() => {
  const root = document.querySelector('[data-banana-gallery]');
  if (!root) return;
  const stage = root.querySelector('[data-gallery-stage]');
  const rail = root.querySelector('[data-gallery-rail]');
  const caption = root.querySelector('[data-gallery-caption]');
  const status = root.querySelector('[data-gallery-status]');
  const pauseButton = root.querySelector('[data-gallery-pause]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const originals = [...rail.children];
  const count = originals.length;
  const middle = count * 2;
  let position = middle + 2;
  let timer;
  let inView = false;
  let paused = reducedMotion.matches;
  let hovered = false;
  let focused = false;
  let dragging = null;
  let suppressClick = false;
  const copy = {
    en: {
      title: 'Explore the app', gallery: 'Banana Padel app screens', show: 'Show screen',
      pause: 'Pause slideshow', play: 'Play slideshow',
      names: ['Welcome', 'Log in', 'Home', 'Player profile', 'Find a tournament', 'Settings', 'Tournament details', 'Create a tournament', 'Match scores', 'Final standings'],
    },
    uk: {
      title: 'Знайомтеся із застосунком', gallery: 'Екрани застосунку Banana Padel', show: 'Показати екран',
      pause: 'Зупинити слайди', play: 'Відтворити слайди',
      names: ['Вітання', 'Вхід', 'Головна', 'Профіль гравця', 'Пошук турніру', 'Налаштування', 'Деталі турніру', 'Створення турніру', 'Рахунки матчів', 'Підсумкова таблиця'],
    },
  };
  const strings = () => copy[document.documentElement.lang === 'uk' ? 'uk' : 'en'];
  for (let repeat = 1; repeat < 5; repeat++) {
    originals.forEach((slide) => rail.append(slide.cloneNode(true)));
  }
  const slides = [...rail.children];
  const step = () => slides[1].getBoundingClientRect().left - slides[0].getBoundingClientRect().left;
  const current = () => ((position % count) + count) % count;
  const trackX = () => -(position * step() + slides[0].getBoundingClientRect().width / 2);

  function draw(announce = false) {
    rail.style.setProperty('--gallery-x', `${trackX()}px`);
    slides.forEach((slide, index) => {
      const active = index === position;
      slide.classList.toggle('is-active', active);
      slide.setAttribute('aria-current', String(active));
      const visible = Math.abs(index - position) * step() < (stage.clientWidth + slide.offsetWidth) / 2;
      slide.setAttribute('aria-hidden', String(!visible));
      slide.tabIndex = visible ? 0 : -1;
    });
    caption.textContent = `${String(current() + 1).padStart(2, '0')} / ${count} — ${strings().names[current()]}`;
    if (announce) status.textContent = caption.textContent;
  }
  function stop() { clearInterval(timer); timer = undefined; }
  function start() {
    stop();
    if (inView && !document.hidden && !paused && !hovered && !focused && !dragging && !reducedMotion.matches) {
      timer = setInterval(() => { position++; draw(); }, 4000);
    }
  }
  function settle() {
    const next = middle + current();
    if (position === next) return;
    const activeFocus = document.activeElement === slides[position];
    position = next;
    rail.classList.add('is-reset');
    draw();
    void rail.offsetWidth;
    rail.classList.remove('is-reset');
    if (activeFocus) slides[position].focus({ preventScroll: true });
  }
  function select(next, keyboard = false) {
    position = Math.max(0, Math.min(slides.length - 1, next));
    draw(true);
    if (keyboard) slides[position].focus({ preventScroll: true });
    if (reducedMotion.matches) settle();
    start();
  }
  function translate() {
    const text = strings();
    root.querySelector('[data-gallery-title]').textContent = text.title;
    stage.setAttribute('aria-label', text.gallery);
    slides.forEach((slide, index) => slide.setAttribute('aria-label', `${text.show} ${index % count + 1}: ${text.names[index % count]}`));
    pauseButton.textContent = paused ? text.play : text.pause;
    pauseButton.setAttribute('aria-pressed', String(paused));
    draw();
  }
  rail.addEventListener('transitionend', (event) => {
    if (event.target === rail && event.propertyName === 'transform') settle();
  });
  rail.addEventListener('click', (event) => {
    if (suppressClick) { suppressClick = false; event.preventDefault(); return; }
    const slide = event.target.closest('[data-gallery-slide]');
    if (slide) select(slides.indexOf(slide));
  });
  stage.addEventListener('keydown', (event) => {
    const directions = { ArrowLeft: -1, ArrowRight: 1 };
    if (event.key in directions) {
      event.preventDefault(); select(position + directions[event.key], true);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault(); select(middle + (event.key === 'Home' ? 0 : count - 1), true);
    }
  });
  root.addEventListener('pointerenter', () => { hovered = true; stop(); });
  root.addEventListener('pointerleave', () => { hovered = false; start(); });
  root.addEventListener('focusin', () => { focused = true; stop(); });
  root.addEventListener('focusout', (event) => {
    focused = root.contains(event.relatedTarget); start();
  });
  stage.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, horizontal: false };
    stop();
  });
  stage.addEventListener('pointermove', (event) => {
    if (!dragging || event.pointerId !== dragging.id) return;
    const dx = event.clientX - dragging.x;
    const dy = event.clientY - dragging.y;
    if (!dragging.horizontal && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      dragging.horizontal = true;
      stage.setPointerCapture(event.pointerId);
      rail.classList.add('is-dragging');
    }
    if (dragging.horizontal) {
      dragging.dx = dx;
      rail.style.setProperty('--gallery-x', `${trackX() + dx}px`);
    }
  });
  function endDrag(event) {
    if (!dragging || event.pointerId !== dragging.id) return;
    const drag = dragging;
    dragging = null;
    rail.classList.remove('is-dragging');
    if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId);
    if (drag.horizontal) {
      suppressClick = true;
      const delta = event.type === 'pointercancel' ? 0 : Math.round(drag.dx / step());
      select(position - delta);
      // A captured drag may not emit click; don't swallow the next deliberate tap.
      setTimeout(() => { suppressClick = false; }, 0);
    } else start();
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  pauseButton.addEventListener('click', () => { paused = !paused; translate(); start(); });
  document.addEventListener('visibilitychange', start);
  reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) paused = true; translate(); start(); });
  new MutationObserver(translate).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  new ResizeObserver(() => {
    rail.classList.add('is-reset'); draw(); void rail.offsetWidth; rail.classList.remove('is-reset');
  }).observe(stage);
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; start(); }, { threshold: .2 }).observe(root);
  rail.classList.add('is-reset');
  translate();
  void rail.offsetWidth;
  rail.classList.remove('is-reset');
})();
