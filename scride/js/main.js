(() => {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const smooth = () => window.ScrideMotion?.scroll;

  const nav = $('.nav'), menu = $('.menu-toggle');
  function closeMenu() { nav.classList.remove('is-open'); menu.setAttribute('aria-expanded', 'false'); menu.setAttribute('aria-label', 'Open navigation'); }
  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    nav.classList.toggle('is-open', open); menu.setAttribute('aria-expanded', String(open)); menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  });
  document.addEventListener('click', e => { if (!nav.contains(e.target)) closeMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  document.addEventListener('click', e => {
    const link = e.target.closest('a[href^="#"]'); if (!link) return;
    const hash = link.getAttribute('href'), target = hash.length > 1 && document.getElementById(hash.slice(1)); if (!target) return;
    e.preventDefault(); closeMenu();
    history.replaceState(null, '', hash);
    if (smooth()) smooth().scrollTo(target, { offset: hash === '#top' ? 0 : -100, duration: .7 });
    else target.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth', block: 'start' });
  });

  // Ecosystem cards support native touch, trackpad, keyboard and progress indicators.
  const carousel = $('.ecosystem-cards');
  carousel.addEventListener('scroll', () => {
    const cards = $$('.ecosystem-card', carousel), index = cards.reduce((best, card, i) => Math.abs(card.offsetLeft - carousel.offsetLeft - carousel.scrollLeft) < Math.abs(cards[best].offsetLeft - carousel.offsetLeft - carousel.scrollLeft) ? i : best, 0);
    $$('.gallery-pagination i').forEach((dot, i) => dot.classList.toggle('active', i === index));
  }, { passive: true });
  carousel.addEventListener('keydown', e => { if (['ArrowLeft', 'ArrowRight'].includes(e.key)) { e.preventDefault(); carousel.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * (carousel.firstElementChild.offsetWidth + 20), behavior: reduced.matches ? 'instant' : 'smooth' }); } });

  const builder = $('.builder'), controls = $('.builder-controls'), brandInput = $('#brand-name');
  function updateBrand() {
    const name = brandInput.value.trim() || 'SCRIDE';
    $$('.builder .brand-preview-name').forEach(el => el.textContent = name === 'SCRIDE' ? 'scride' : name);
  }
  brandInput.addEventListener('input', updateBrand);
  $$('.swatch').forEach(button => button.addEventListener('click', () => {
    $$('.swatch').forEach(el => { const active = el === button; el.classList.toggle('is-selected', active); el.setAttribute('aria-pressed', String(active)); });
    builder.style.setProperty('--brand-accent', button.dataset.color);
  }));
  controls.addEventListener('submit', e => e.preventDefault());
  let step = 0; const steps = $$('.builder-step'), back = $('.quiz-back'), next = $('.quiz-next');
  function showStep(n) {
    step = Math.max(0, Math.min(steps.length - 1, n));
    steps.forEach((el, i) => el.classList.toggle('is-current', i === step));
    back.hidden = step === 0;
    $('.quiz-progress').textContent = `${step + 1} / ${steps.length}`;
    next.firstChild.textContent = step === steps.length - 1 ? 'Prepare my brief ' : 'Next ';
  }
  back.addEventListener('click', () => showStep(step - 1));
  next.addEventListener('click', () => {
    if (step === steps.length - 1) openDemo(); else { showStep(step + 1); if (matchMedia('(max-width:768px)').matches) $('.builder-intro').scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth', block: 'start' }); }
  });

  const gameCopy = {
    avia: ['A new look.\nThe same rush.', 'Make every round feel like your brand. Custom environments, visual effects and interface styling create a cohesive experience.'],
    dice: ['Your identity.\nIn every roll.', 'Adapt the game table, dice, colors and interface to your visual identity. Familiar gameplay becomes part of your brand.'],
    crash: ['A different world.\nThe same thrill.', 'Create your own setting for every round, from the flight environment to the multiplier effects and cash-out interface.']
  };
  const tabs = $$('.game-tabs [role="tab"]');
  function selectGame(tab) {
    tabs.forEach(el => { const active = el === tab; el.setAttribute('aria-selected', String(active)); el.tabIndex = active ? 0 : -1; });
    $('#game-panel').setAttribute('aria-labelledby', tab.id);
    const [title, description] = gameCopy[tab.dataset.game];
    $('#game-title').replaceChildren(...title.split('\n').flatMap((line, i) => i ? [document.createElement('br'), document.createTextNode(line)] : [document.createTextNode(line)]));
    $('#game-description').textContent = description;
  }
  tabs.forEach((tab, i) => { tab.addEventListener('click', () => selectGame(tab)); tab.addEventListener('keydown', e => {
    let index; if (e.key === 'ArrowRight') index = (i + 1) % tabs.length; else if (e.key === 'ArrowLeft') index = (i + tabs.length - 1) % tabs.length; else if (e.key === 'Home') index = 0; else if (e.key === 'End') index = tabs.length - 1; else return;
    e.preventDefault(); selectGame(tabs[index]); tabs[index].focus();
  }); });

  const dialog = $('.demo-dialog'), success = $('.success-dialog'); let returnFocus, confirmationFocus;
  function openDemo() {
    returnFocus = document.activeElement;
    dialog.showModal(); smooth()?.stop();
  }
  $$('[data-demo]').forEach(button => button.addEventListener('click', openDemo));
  $('.dialog-close', dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { const rect = dialog.getBoundingClientRect(); if (e.target === dialog && (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)) dialog.close(); });
  dialog.addEventListener('close', () => { if (!success.open) { smooth()?.start(); returnFocus?.focus({ preventScroll: true }); } });
  $$('.success-dialog button').forEach(button => button.addEventListener('click', () => success.close()));
  success.addEventListener('click', e => { const rect = success.getBoundingClientRect(); if (e.target === success && (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)) success.close(); });
  success.addEventListener('close', () => { smooth()?.start(); confirmationFocus?.focus({preventScroll:true}); });
  // Demo-only confirmation, as requested. No network request or lead submission.
  $$('.demo-form').forEach(form => {
    form.addEventListener('submit', e => {
      e.preventDefault(); if (!form.reportValidity()) return;
      confirmationFocus = dialog.open ? returnFocus : $('button[type="submit"]',form);
      if (dialog.open) dialog.close();
      success.showModal(); smooth()?.stop();
    });
  });
})();
