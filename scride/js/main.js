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
  // Brand colour drives the layered preview: accent, text on accent, and the white theme for the white swatch.
  const preview = $('.builder .pv');
  let lastAccent = '#0071e3';
  const luminance = hex => {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
    return .2126 * r + .7152 * g + .0722 * b;
  };
  function pickSwatch(swatch, color) {
    $$('.swatch').forEach(el => { const active = el === swatch; el.classList.toggle('is-selected', active); if (el.tagName === 'BUTTON') el.setAttribute('aria-pressed', String(active)); });
    const light = color.toLowerCase() === '#fafafa';
    if (!light) lastAccent = color;
    const accent = light ? lastAccent : color, lum = luminance(accent);
    builder.classList.toggle('is-light', light); preview?.classList.toggle('is-light', light);
    builder.style.setProperty('--brand-accent', accent);
    builder.style.setProperty('--on-accent', lum > .55 ? '#151515' : '#fff');
    builder.style.setProperty('--on-accent-ico', lum > .55 ? 'brightness(0) opacity(.8)' : 'none');
    builder.style.setProperty('--accent-ring', lum < .02 ? '#ffffff47' : 'transparent');
  }
  $$('.swatch[data-color]').forEach(el => el.classList.toggle('is-pale', luminance(el.dataset.color) > .55));
  $$('button.swatch').forEach(button => button.addEventListener('click', () => pickSwatch(button, button.dataset.color)));
  const customColor = $('[data-custom-color]');
  if (customColor) {
    const custom = customColor.closest('.swatch');
    const applyCustom = () => { custom.style.setProperty('--swatch', customColor.value); custom.classList.add('has-color'); custom.classList.toggle('is-pale', luminance(customColor.value) > .55); pickSwatch(custom, customColor.value); };
    customColor.addEventListener('input', applyCustom); customColor.addEventListener('change', applyCustom);
    customColor.addEventListener('click', () => { if (custom.classList.contains('has-color')) pickSwatch(custom, customColor.value); });
  }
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

  // Back office: tabs, arrows and thumbnails switch the main screen.
  const controlViews = {
    dashboard: ['Dashboard', 'Track revenue, deposits and player activity in one dashboard. Compare periods and keep key performance metrics in view.'],
    retention: ['Retention analytics', 'Follow cohorts, churn and lifetime value. See which players come back and which campaigns bring them.'],
    support: ['Support chat', 'Answer players in real time from the same workspace. Queues, history and player context in one window.'],
    catalog: ['Game catalog', 'Manage every title in your lobby. Sort, feature and switch games on or off in a few clicks.']
  };
  const controlTabs = $$('.control-tabs [role="tab"]'), controlKeys = controlTabs.map(t => t.dataset.view);
  let controlIndex = 0;
  function showControl(index, focus) {
    if (!controlTabs.length) return;
    controlIndex = (index + controlKeys.length) % controlKeys.length;
    const key = controlKeys[controlIndex], [title, text] = controlViews[key];
    controlTabs.forEach((tab, i) => { const active = i === controlIndex; tab.setAttribute('aria-selected', String(active)); tab.tabIndex = active ? 0 : -1; });
    const tab = controlTabs[controlIndex], strip = tab.parentElement;
    strip.scrollTo({ left: tab.offsetLeft - strip.offsetLeft - 16, behavior: reduced.matches ? 'instant' : 'smooth' });
    if (focus) tab.focus({ preventScroll: true });
    $('#control-panel').setAttribute('aria-labelledby', tab.id);
    $('#control-caption-title').textContent = title; $('#control-caption-text').textContent = text;
    const img = $('.control-main img'), src = `assets/v2/bo-${key}.webp`;
    if (!img.src.endsWith(src)) {
      img.classList.add('is-swapping');
      const swap = () => { img.src = src; img.alt = `SCRIDE back office: ${title}`; img.classList.remove('is-swapping'); };
      if (reduced.matches) swap(); else setTimeout(swap, 200);
    }
    $$('.control-thumb').forEach((thumb, i) => {
      const k = controlKeys[(controlIndex + 1 + i) % controlKeys.length];
      thumb.dataset.view = k; thumb.setAttribute('aria-label', `Show ${controlViews[k][0]}`);
      $('img', thumb).src = `assets/v2/bo-${k}.webp`;
    });
  }
  controlTabs.forEach((tab, i) => {
    tab.addEventListener('click', () => showControl(i));
    tab.addEventListener('keydown', e => {
      const map = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: controlTabs.length - 1 };
      if (!(e.key in map)) return; e.preventDefault(); showControl(map[e.key], true);
    });
  });
  $$('.control-thumb').forEach(thumb => thumb.addEventListener('click', () => showControl(controlKeys.indexOf(thumb.dataset.view))));
  $('.control-prev')?.addEventListener('click', () => showControl(controlIndex - 1));
  $('.control-next')?.addEventListener('click', () => showControl(controlIndex + 1));

  const dialog = $('.demo-dialog'), success = $('.success-dialog'); let returnFocus, confirmationFocus;

  // Modal visual: depth parallax. Rock is far (moves least), phone in the middle, wordmark in front (moves most).
  const depthLayers = [['.dv-rock', 1.5], ['.dv-phone', 3.5], ['.dv-wordmark', 6.5]]
    .map(([s, k]) => [$(s, dialog), k]).filter(([el]) => el);
  const finePointer = matchMedia('(hover:hover) and (pointer:fine)');
  let depthX = 0, depthY = 0, depthTX = 0, depthTY = 0, depthFrame = 0;
  function depthTick() {
    depthX += (depthTX - depthX) * 0.12; depthY += (depthTY - depthY) * 0.12;
    depthLayers.forEach(([el, k]) => { el.style.translate = `${(depthX * k).toFixed(2)}px ${(depthY * k * 0.4).toFixed(2)}px`; });
    depthFrame = Math.abs(depthTX - depthX) + Math.abs(depthTY - depthY) > 0.001 ? requestAnimationFrame(depthTick) : 0;
  }
  function depthTo(x, y) { depthTX = x; depthTY = y; if (!depthFrame) depthFrame = requestAnimationFrame(depthTick); }
  dialog.addEventListener('pointermove', e => {
    if (reduced.matches || !finePointer.matches || e.pointerType !== 'mouse') return;
    const r = dialog.getBoundingClientRect();
    depthTo(Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)), Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1)));
  });
  dialog.addEventListener('pointerleave', () => depthTo(0, 0));
  dialog.addEventListener('close', () => { depthTX = depthTY = depthX = depthY = 0; depthLayers.forEach(([el]) => { el.style.translate = ''; }); });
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
