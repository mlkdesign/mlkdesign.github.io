// MLK.STUDIO — Interactive 3D TV hero (first screen of index.html).
// Wires the 3D TV (assets/js/tv-controller.js), the dot-matrix screen (tv-screen.js) and the
// runner game (tv-runner.js) to the page: a single state machine, live portfolio data read
// from the published index.html, localisation, keyboard and touch input, and fallbacks.
// Everything else on the page (background shader, menu, cursor, request form, page
// transitions, language switch) is the production app.js, untouched.

import * as THREE from 'three';
import { TVScreen, GRID } from './assets/js/tv-screen.js?v=20261201i';
import { PixelRunner } from './assets/js/tv-runner.js?v=20261201i';

const MOBILE_QUERY = window.matchMedia('(max-width: 800px)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarsePointer = window.matchMedia('(hover: none), (pointer: coarse)').matches;
const STATE_KEY = 'mlk-tv-state';
const ASSET_VERSION = '20261201m';

const STRINGS = {
  en: {
    brand: 'PROJECTS',
    loading: 'LOADING',
    ourCases: 'PROJECTS',
    selectProject: 'SELECT A PROJECT',
    viewProject: 'VIEW PROJECT',
    game: 'GAME',
    cases: 'PROJECTS',
    contact: 'CONTACT US',
    startGame: 'START GAME',
    pressSpace: 'PRESS SPACE',
    tapToStart: 'TAP TO START',
    go: 'GO!',
    score: 'SCORE',
    coins: 'COINS',
    speed: 'SPD',
    gameOver: 'GAME OVER',
    yourScore: 'YOUR SCORE',
    workTogether: "LET'S WORK TOGETHER",
    retry: 'PRESS SPACE TO RETRY',
    tapRetry: 'TAP TO RETRY',
    casesError: 'PROJECTS UNAVAILABLE',
    casesErrorSub: 'PLEASE TRY LATER',
    prevLabel: 'Previous project',
    nextLabel: 'Next project',
    modeLabel: 'Screen mode',
    screenStart: 'Start game',
    screenJump: 'Jump',
    screenRetry: 'Play again',
    liveCase: (n, i, t) => `Project ${i} of ${t}: ${n}`,
    liveIntro: (t) => `Projects: ${t}. Use the arrows to select one.`,
    liveGame: 'Game mode. Press Space to start.',
    liveOver: (s) => `Game over. Your score: ${s}.`,
    fallback: 'Interactive 3D is unavailable in this browser.',
  },
  uk: {
    brand: 'ПРОЄКТИ',
    loading: 'ЗАВАНТАЖЕННЯ',
    ourCases: 'ПРОЄКТИ',
    selectProject: 'ОБЕРІТЬ ПРОЄКТ',
    viewProject: 'ВІДКРИТИ ПРОЄКТ',
    game: 'ГРА',
    cases: 'ПРОЄКТИ',
    contact: 'ЗВ’ЯЗАТИСЯ',
    startGame: 'ПОЧАТИ ГРУ',
    pressSpace: 'НАТИСНІТЬ ПРОБІЛ',
    tapToStart: 'ТОРКНІТЬСЯ',
    go: 'ВПЕРЕД!',
    score: 'РАХУНОК',
    coins: 'МОНЕТИ',
    speed: 'ШВ',
    gameOver: 'КІНЕЦЬ ГРИ',
    yourScore: 'ВАШ РАХУНОК',
    workTogether: 'ПРАЦЮЙМО РАЗОМ',
    retry: 'ПРОБІЛ — ЩЕ РАЗ',
    tapRetry: 'ТОРКНІТЬСЯ, ЩОБ ПОВТОРИТИ',
    casesError: 'ПРОЄКТИ НЕДОСТУПНІ',
    casesErrorSub: 'СПРОБУЙТЕ ПІЗНІШЕ',
    prevLabel: 'Попередній проєкт',
    nextLabel: 'Наступний проєкт',
    modeLabel: 'Режим екрана',
    screenStart: 'Почати гру',
    screenJump: 'Стрибок',
    screenRetry: 'Грати знову',
    liveCase: (n, i, t) => `Проєкт ${i} з ${t}: ${n}`,
    liveIntro: (t) => `Проєкти: ${t}. Оберіть стрілками.`,
    liveGame: 'Режим гри. Натисніть пробіл, щоб почати.',
    liveOver: (s) => `Кінець гри. Ваш рахунок: ${s}.`,
    fallback: 'Інтерактивне 3D недоступне в цьому браузері.',
  },
};

// One script serves several sites; <main class="hero tvh" data-tv-site="…"> picks the wording.
// personal: Jack Milka's own site (MLK.DESIGN); upwork: the same, but with no
// contact anywhere: the orange button opens the CV and the game-over screen has no contact link.
const SITE = document.querySelector('.hero.tvh')?.dataset.tvSite || 'studio';
const PERSONAL = {
  en: {
    brand: 'MLK.DESIGN',
    contact: 'CONTACT ME',
  },
  uk: {
    brand: 'MLK.DESIGN',
  },
};
const SITE_STRINGS = {
  personal: PERSONAL,
  upwork: {
    en: { ...PERSONAL.en, contact: 'VIEW CV' },
    uk: { ...PERSONAL.uk, contact: 'ВІДКРИТИ CV' },
  },
};
Object.entries(SITE_STRINGS[SITE] || {}).forEach(([code, strings]) => Object.assign(STRINGS[code], strings));
const CONTACT_ON_SCREEN = SITE !== 'upwork';
// Model, environment and textures sit next to this script, so a page in another folder
// (the Upwork edition) loads them from here too.
const asset = (path) => new URL(path, import.meta.url).href;

const lang = () => (document.documentElement.lang === 'uk' ? 'uk' : 'en');
const t = (key) => STRINGS[lang()][key];
const pad = (n, len) => String(n).padStart(len, '0');

// ---------------------------------------------------------------------------
// DOM
// ---------------------------------------------------------------------------
const stage = document.querySelector('.tvh-stage');
const canvas = stage?.querySelector('.tvh-canvas');
const controls = stage?.querySelector('.tvh-controls');
const live = stage?.querySelector('[data-tv-live]');
const hit = {
  btn_prev: controls?.querySelector('[data-tv-action="prev"]'),
  btn_next: controls?.querySelector('[data-tv-action="next"]'),
  switch_track: controls?.querySelector('.tvh-hit--switch'),
  btn_contact: controls?.querySelector('[data-tv-action="contact"]'),
  screen: controls?.querySelector('.tvh-hit--screen'),
};
const modeButtons = Array.from(controls?.querySelectorAll('[data-tv-mode]') || []);
const viewLink = controls?.querySelector('[data-tv-view]');
const screenButton = controls?.querySelector('[data-tv-action="screen"]');

// ---------------------------------------------------------------------------
// Portfolio data: read the live cards from the published index.html, so the TV follows the
// portfolio automatically (names, links, order and count are never duplicated here).
// ---------------------------------------------------------------------------
async function loadCases() {
  // The portfolio cards live on this same page; read them directly (no extra request).
  // Another page embedding the TV falls back to the published index.html.
  let doc = document;
  if (!document.querySelector('.works .work-card[data-case-key]')) {
    const response = await fetch('index.html', { credentials: 'same-origin', cache: 'no-cache' });
    if (!response.ok) throw new Error(`index.html ${response.status}`);
    doc = new DOMParser().parseFromString(await response.text(), 'text/html');
  }
  const cards = Array.from(doc.querySelectorAll('.works .work-card[data-case-key]'));
  const seen = new Set();
  const list = cards.flatMap((card) => {
    if (card.hidden || card.getAttribute('aria-hidden') === 'true' || card.classList.contains('work-card--cta')) return [];
    if (card.closest('[hidden]')) return [];
    const link = card.querySelector('a[data-case-link][href]');
    const name = link?.dataset.workName?.trim();
    const href = link?.getAttribute('href')?.trim();
    if (!name || !href || href === '#' || href.startsWith('javascript:')) return [];
    const url = new URL(href, new URL('index.html', window.location.href)).href;
    if (seen.has(url)) return [];
    seen.add(url);
    const kind = card.querySelector('.work-card__kind');
    return [{ key: card.dataset.caseKey, name, url, kindEn: kind?.dataset.workEn || kind?.textContent.trim() || '', kindUk: kind?.dataset.workUk || '' }];
  });
  if (!list.length) throw new Error('No published cases');
  return list;
}

// ---------------------------------------------------------------------------
// State machine
// ---------------------------------------------------------------------------
const STATES = ['BOOT', 'CASES_INTRO', 'CASES_SELECTED', 'GAME_INTRO', 'GAME_COUNTDOWN', 'GAME_RUNNING', 'GAME_OVER'];

const app = {
  state: null,
  mode: 'cases',
  cases: null,
  casesError: null,
  index: -1,
  tv: null,
  screen: null,
  runner: null,
  timers: [],
  overAt: 0,
  heroVisible: true,
  autoTimer: 0,
};

// The projects advance on their own every 3 s; an arrow press restarts the count.
const AUTO_MS = 3000;
function scheduleAuto() {
  clearTimeout(app.autoTimer);
  app.autoTimer = setTimeout(() => {
    if (app.state !== 'CASES_SELECTED' || app.mode !== 'cases') return;
    if (!app.heroVisible || document.hidden || document.body.classList.contains('form-open')) scheduleAuto();
    else step(1);
  }, AUTO_MS);
}

const isGameState = (state) => Boolean(state && state.startsWith('GAME'));

function clearTimers() {
  app.timers.forEach(clearTimeout);
  app.timers = [];
}

function later(ms, fn) {
  app.timers.push(setTimeout(fn, reducedMotion ? Math.min(ms, 60) : ms));
}

function saveState() {
  try {
    sessionStorage.setItem(STATE_KEY, JSON.stringify({ mode: app.mode, index: app.index }));
  } catch {
    // Private mode: the TV simply boots fresh next time.
  }
}

function announce(text) {
  if (live) live.textContent = text;
}

// Screen layout on the shared dot matrix (cells of a GRID x GRID lattice). One interface band
// from 9 % to 91 % of the glass: the logo starts at its left edge, the counter ends at its
// right edge, and the corner marks sit exactly on those two verticals. VIEW PROJECT sits
// halfway between the lower marks and the bottom of the glass.
const UI = {
  left: 14,
  right: 146,
  headerY: 13,
  marks: { x0: 14, x1: 146, y0: 28, y1: 110 },
  title: { x: 20, y: 34, w: 120, h: 70 },
  kindTitle: { x: 20, y: 42, w: 120, h: 48 },   // case name leaves room for its type below
  footerY: 132,                         // 7-row text centred on y = 135 = (110 + 160) / 2
  game: { x: 16, y: 50, w: 128, h: 56 },
};
const LINK_DIM = 0.68;                  // clickable screen text brightens to 1 on hover

function header(right) {
  const s = app.screen;
  s.text('hdrL', t('brand'), UI.left, UI.headerY, { align: 'left', bright: 0.9, phase: 'header' });
  s.text('hdrR', right, UI.right, UI.headerY, { align: 'right', bright: 0.9, phase: 'header' });
}

function renderCases() {
  const s = app.screen;
  const total = app.cases ? pad(app.cases.length, 2) : '--';
  s.clearLayers();
  s.corners('marks', UI.marks);
  if (app.casesError) {
    header('-- / --');
    s.title('title', t('casesError'), UI.title, { maxS: 2 });
    s.text('sub', t('casesErrorSub'), GRID / 2, UI.footerY, { align: 'center', bright: 0.8 });
    return;
  }
  if (app.index >= 0 && app.cases) {
    const item = app.cases[app.index];
    header(`${pad(app.index + 1, 2)} / ${total}`);
    s.title('title', item.name, UI.kindTitle, { maxS: 3 });
    // What the project is (Landing page, iOS & Android app...) under its name, wrapped to fit.
    const kind = (lang() === 'uk' && item.kindUk) || item.kindEn;
    if (kind && s.titleRect) {
      const maxChars = Math.floor((UI.right - UI.left + 1) / 6);
      const lines = [];
      kind.split(/\s+/).forEach((word) => {
        const last = lines[lines.length - 1];
        if (last && (`${last} ${word}`).length <= maxChars) lines[lines.length - 1] = `${last} ${word}`;
        else lines.push(word);
      });
      lines.slice(0, 2).forEach((line, i) => {
        s.text(`kind${i}`, line, GRID / 2, s.titleRect.y + s.titleRect.h + 6 + i * 10, { align: 'center', bright: 0.6 });
      });
    }
    s.text('sub', t('viewProject'), GRID / 2, UI.footerY, { align: 'center', action: 'view', underline: true, bright: LINK_DIM });
  } else {
    header(`-- / ${total}`);
    s.title('title', t('ourCases'), UI.title, { maxS: 3 });
    s.text('sub', t('selectProject'), GRID / 2, UI.footerY, { align: 'center', bright: 0.9 });
  }
}

function go(nextState, data = {}) {
  let next = nextState;
  if (!STATES.includes(next)) throw new Error(`Unknown TV state ${next}`);
  // There is no "select a project" screen: the list opens on the first project.
  if (next === 'CASES_INTRO' && app.cases?.length && !app.casesError) {
    if (app.index < 0) app.index = 0;
    next = 'CASES_SELECTED';
  }
  const prev = app.state;
  const s = app.screen;
  clearTimers();
  if (isGameState(prev) && !isGameState(next)) stopGame();
  app.state = next;
  stage.dataset.tvState = next.toLowerCase();
  s.gameLive = false;

  switch (next) {
    case 'BOOT': {
      // First power-on only: the matrix wakes up over the real interface underneath.
      if (app.mode === 'game') {
        ensureGame().reset();
        s.setGame(app.runner.canvas, 1);
        s.clearLayers();
        s.title('title', coarsePointer ? t('tapToStart') : t('pressSpace'), UI.game, { maxS: 3, action: 'start' });
      } else {
        renderCases();
      }
      s.startBoot(1.5);
      later(1500, () => {
        const proceed = () => (app.mode === 'game' ? go('GAME_INTRO') : (app.index >= 0 && app.cases ? go('CASES_SELECTED') : go('CASES_INTRO')));
        if (app.cases || app.casesError) proceed();
        else app.pending = proceed;
      });
      break;
    }
    case 'CASES_INTRO':
      app.index = -1;
      renderCases();
      if (app.cases) announce(STRINGS[lang()].liveIntro(app.cases.length));
      break;
    case 'CASES_SELECTED': {
      const item = app.cases[app.index];
      renderCases();
      if (viewLink) {
        viewLink.href = item.url;
        viewLink.hidden = false;
        viewLink.setAttribute('aria-label', `${t('viewProject')}: ${item.name}`);
      }
      announce(STRINGS[lang()].liveCase(item.name, app.index + 1, app.cases.length));
      break;
    }
    case 'GAME_INTRO': {
      const runner = ensureGame();
      runner.reset();
      runner.dim = 1;
      runner.draw();
      s.setGame(runner.canvas, 1);
      s.clearLayers();
      s.title('title', coarsePointer ? t('tapToStart') : t('pressSpace'), UI.game, { maxS: 3, action: 'start' });
      announce(t('liveGame'));
      break;
    }
    case 'GAME_COUNTDOWN': {
      const runner = ensureGame();
      runner.reset();
      runner.dim = 1;
      runner.draw();
      s.setGame(runner.canvas, 1);
      s.clearLayers();
      ['3', '2', '1', t('go')].forEach((label, i, all) => {
        later(i * 560, () => s.title('title', label, UI.game, { maxS: label.length > 1 ? 3 : 5 }));
        if (i === all.length - 1) later(all.length * 560 - 160, () => go('GAME_RUNNING'));
      });
      break;
    }
    case 'GAME_RUNNING':
      s.clearLayers();
      s.gameLive = true;
      app.runner.start();
      break;
    case 'GAME_OVER': {
      const score = data.score ?? app.runner?.score ?? 0;
      app.runner.dim = 0.3;
      app.runner.draw();
      s.setGame(app.runner.canvas, 1);
      s.clearLayers();
      s.title('title', t('gameOver'), { x: 20, y: 34, w: 120, h: 22 }, { maxS: 2 });
      s.text('l1', `${t('yourScore')}: ${pad(score, 5)}`, GRID / 2, 66, { align: 'center', bright: 0.95 });
      if (CONTACT_ON_SCREEN) s.text('l2', t('workTogether'), GRID / 2, 82, { align: 'center', action: 'contact', underline: true, bright: LINK_DIM });
      s.text('l3', coarsePointer ? t('tapRetry') : t('retry'), GRID / 2, 140, { align: 'center', bright: 0.75, action: 'retry' });
      app.overAt = performance.now();
      announce(STRINGS[lang()].liveOver(score));
      break;
    }
    default:
      break;
  }

  if (next !== 'CASES_SELECTED' && viewLink) viewLink.hidden = true;
  if (next === 'CASES_SELECTED') scheduleAuto();
  else clearTimeout(app.autoTimer);
  syncControls();
  saveState();
}

// ---------------------------------------------------------------------------
// Game lifecycle: the pixel runner exists only while the screen is in GAME mode.
// It has no timers or listeners of its own; the TV loop steps it.
// ---------------------------------------------------------------------------
function ensureGame() {
  if (!app.runner) {
    app.runner = new PixelRunner({
      onCrash: (score) => {
        if (app.state === 'GAME_RUNNING') later(reducedMotion ? 60 : 380, () => go('GAME_OVER', { score }));
      },
    });
  }
  return app.runner;
}

function stopGame() {
  app.runner = null;
  app.screen.setGame(null);
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------
function step(direction) {
  if (app.mode !== 'cases') setMode('cases', { restore: false });
  if (!app.cases) return;
  const n = app.cases.length;
  if (app.index < 0) app.index = direction > 0 ? 0 : n - 1;
  else app.index = (app.index + direction + n) % n;
  // Swipe: the old name slides out of the matrix, the new one slides in; nothing else moves.
  const swipe = app.state === 'CASES_SELECTED' || app.state === 'CASES_INTRO';
  if (swipe) app.screen.beginSwipe(['title', 'kind0', 'kind1'], direction);
  go('CASES_SELECTED');
  if (swipe) app.screen.endSwipe();
}

// Single-selection segmented control: the active segment never reacts.
function setMode(nextMode, { restore = true } = {}) {
  if (nextMode === app.mode) return false;
  app.mode = nextMode;
  app.tv.setMode(nextMode);
  refreshLabels();
  if (app.state === 'BOOT') return true;
  if (nextMode === 'game') go('GAME_INTRO');
  else if (restore) {
    if (app.index >= 0 && app.cases) go('CASES_SELECTED');
    else go('CASES_INTRO');
  }
  return true;
}

function openContact() {
  hit.btn_contact?.click();   // app.js opens the existing .form-modal (Upwork: a link to the CV)
}

function openProject() {
  if (app.state !== 'CASES_SELECTED' || !viewLink) return;
  viewLink.click();           // app.js plays the page transition for [data-case-link]
}

function startCountdown() {
  if (app.state === 'GAME_INTRO' || (app.state === 'GAME_OVER' && performance.now() - app.overAt > 400)) {
    go('GAME_COUNTDOWN');
  }
}

// One entry point for Space, Arrow Up, taps on the screen and the screen mirror button.
function gameInput() {
  if (app.state === 'GAME_INTRO' || app.state === 'GAME_OVER') startCountdown();
  else if (app.state === 'GAME_RUNNING') app.runner?.jump();
}

function screenAction(kind) {
  if (app.state === 'CASES_SELECTED') {
    if (kind === 'view') openProject();
  } else if (app.state === 'GAME_OVER' && kind === 'contact') {
    openContact();
  } else if (isGameState(app.state)) {
    gameInput();
  }
}

function canvasAction(uv) {
  if (!uv) return null;
  const action = app.screen.hitTest(uv.x, uv.y);
  if (app.state === 'GAME_INTRO' || app.state === 'GAME_RUNNING') return 'screen';
  if (app.state === 'GAME_OVER') return action || 'retry';
  return action;
}

// ---------------------------------------------------------------------------
// Labels, mirror controls, hit zones
// ---------------------------------------------------------------------------
function refreshLabels() {
  app.tv?.setLabels({ game: t('game'), cases: t('cases'), contact: t('contact'), mode: app.mode });
  modeButtons.forEach((b) => {
    const on = b.dataset.tvMode === app.mode;
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
    b.textContent = t(b.dataset.tvMode);
  });
  if (hit.btn_prev) hit.btn_prev.setAttribute('aria-label', t('prevLabel'));
  if (hit.btn_next) hit.btn_next.setAttribute('aria-label', t('nextLabel'));
  hit.switch_track?.setAttribute('aria-label', t('modeLabel'));
  const contactText = hit.btn_contact?.querySelector('span');
  if (contactText) contactText.textContent = t('contact');
}

function syncControls() {
  if (!screenButton) return;
  const label = {
    GAME_INTRO: t('screenStart'),
    GAME_RUNNING: t('screenJump'),
    GAME_OVER: t('screenRetry'),
  }[app.state];
  screenButton.hidden = !label;
  if (label) screenButton.setAttribute('aria-label', label);
}

function placeHitZones() {
  if (!app.tv?.model) return;
  const zones = app.tv.hitZones();
  Object.entries(hit).forEach(([name, el]) => {
    const z = zones[name];
    if (!el || !z) return;
    el.style.transform = `translate(${z.x.toFixed(1)}px, ${z.y.toFixed(1)}px)`;
    el.style.width = `${z.w.toFixed(1)}px`;
    el.style.height = `${z.h.toFixed(1)}px`;
  });
  if (viewLink && zones.screen) {
    const z = zones.screen;
    viewLink.style.transform = `translate(${(z.x + z.w * 0.2).toFixed(1)}px, ${(z.y + z.h * 0.74).toFixed(1)}px)`;
    viewLink.style.width = `${(z.w * 0.6).toFixed(1)}px`;
    viewLink.style.height = `${(z.h * 0.12).toFixed(1)}px`;
  }
  app.tv.hitZonesDirty = false;
}

function bindControls() {
  hit.btn_prev?.addEventListener('click', () => { app.tv.flash('btn_prev'); step(-1); });
  hit.btn_next?.addEventListener('click', () => { app.tv.flash('btn_next'); step(1); });
  hit.btn_contact?.addEventListener('click', () => app.tv.flash('btn_contact'));
  modeButtons.forEach((b) => {
    b.addEventListener('click', () => {
      if (b.dataset.tvMode === app.mode) return;     // checked before any press or animation
      app.tv.flash('switch_track');
      setMode(b.dataset.tvMode);
    });
    b.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const nextMode = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? 'game' : 'cases';
      if (nextMode === app.mode) return;
      app.tv.flash('switch_track');
      setMode(nextMode);
      modeButtons.find((m) => m.dataset.tvMode === nextMode)?.focus();
    });
  });
  screenButton?.addEventListener('click', () => gameInput());

  // Game keys: Space / Arrow Up (Enter also retries). Only while the TV is in GAME mode, on
  // screen, and nothing else owns the keyboard. The page never scrolls from these keys.
  document.addEventListener('keydown', (event) => {
    if (app.mode !== 'game' || !app.heroVisible) return;
    if (document.body.classList.contains('form-open') || document.body.classList.contains('menu-open')) return;
    const target = event.target;
    if (target instanceof Element && target.closest('input, textarea, select, [contenteditable], a, button')) return;
    const jumpKey = event.code === 'Space' || event.key === ' ' || event.key === 'ArrowUp';
    const enter = event.key === 'Enter';
    if (!jumpKey && !enter) return;
    event.preventDefault();
    if (event.repeat) return;
    if (enter && app.state !== 'GAME_OVER' && app.state !== 'GAME_INTRO') return;
    gameInput();
  });
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
function waitForPreloader() {
  return new Promise((resolve) => {
    const reveal = document.querySelector('.stair-reveal');
    if (!reveal) {
      resolve();
      return;
    }
    const check = () => {
      if (!document.contains(reveal) || reveal.classList.contains('is-open')) {
        observer.disconnect();
        resolve();
      }
    };
    const observer = new MutationObserver(check);
    observer.observe(reveal, { attributes: true, attributeFilter: ['class'] });
    observer.observe(document.body, { childList: true });
    check();
  });
}

function showFallback(reason) {
  console.warn('TV hero fallback:', reason);
  stage?.classList.add('is-fallback');
  const still = stage?.querySelector('.tvh-fallback img[data-src]');
  if (still) still.src = still.dataset.src;     // the still image loads only when it is needed
  const note = stage?.querySelector('.tvh-fallback-note');
  if (note) note.textContent = t('fallback');
}

async function init() {
  if (!stage || !canvas) return;
  const casesPromise = loadCases().then((list) => {
    app.cases = list;
  }).catch((error) => {
    console.warn('TV portfolio data unavailable:', error);
    app.casesError = error;
  }).finally(() => {
    if (app.pending) {
      const fn = app.pending;
      app.pending = null;
      fn();
    }
  });

  let TVController;
  try {
    ({ TVController } = await import(`./assets/js/tv-controller.js?v=${ASSET_VERSION}`));
    const probe = document.createElement('canvas');
    const forced = new URLSearchParams(window.location.search).has('tvfallback');
    if (forced || !(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('WebGL unavailable');
  } catch (error) {
    showFallback(error);
    return;
  }

  app.screen = new TVScreen({ size: MOBILE_QUERY.matches ? 640 : 960, reducedMotion });
  const screenTexture = new THREE.CanvasTexture(app.screen.canvas);

  try {
    app.tv = new TVController({
      canvas,
      stage,
      reducedMotion,
      isMobile: () => MOBILE_QUERY.matches,
      onAction: (name, uv, segment) => {
        if (name === 'btn_prev') step(-1);
        else if (name === 'btn_next') step(1);
        else if (name === 'switch_track') setMode(segment);
        else if (name === 'btn_contact') openContact();
        else if (name === 'screen') {
          const action = canvasAction(uv);
          if (action && app.state !== 'GAME_RUNNING' && app.state !== 'GAME_INTRO') screenAction(action);
        }
      },
      onHover: (name, uv) => {
        if (name !== 'screen') {
          app.screen.setHover(null);
          return null;
        }
        const action = canvasAction(uv);
        app.screen.setHover(action);
        return action;
      },
      onScreenDown: () => {
        // Jump and start fire on press, not release, so they feel immediate on touch screens.
        if (app.state === 'GAME_RUNNING' || app.state === 'GAME_INTRO') {
          gameInput();
          return true;
        }
        return false;
      },
    });
  } catch (error) {
    showFallback(error);
    return;
  }

  // Restore mode and case after the language reload (app.js reloads the page to switch).
  let restored = null;
  try {
    restored = JSON.parse(sessionStorage.getItem(STATE_KEY) || 'null');
  } catch {
    restored = null;
  }
  if (restored) {
    app.mode = restored.mode === 'game' ? 'game' : 'cases';
    app.index = Number.isInteger(restored.index) ? restored.index : -1;
  }

  try {
    await app.tv.load({
      modelUrl: asset(`assets/models/mlk-tv.glb?v=${ASSET_VERSION}`),
      hdrUrl: asset('assets/hdri/wooden_studio_17_256.hdr'),
      bodyTextureUrl: asset('assets/models/tv-body-texture.webp'),
      podiumTextureUrl: asset('assets/models/tv-podium-texture.webp'),
      screenTexture,
    });
  } catch (error) {
    showFallback(error);
    return;
  }

  app.tv.setMode(app.mode, true);
  // Button labels use the site's Noto Sans; wait for it so no fallback font is painted.
  try {
    await document.fonts.load('300 64px "Noto Sans"');
  } catch {
    // The label still draws; it is redrawn when the font arrives.
  }
  refreshLabels();
  document.fonts?.addEventListener?.('loadingdone', () => refreshLabels());
  bindControls();
  stage.classList.add('is-ready');

  // Single loop: screen animation, game step, HUD and texture upload.
  app.tv.onTick((dt) => {
    let busy = false;
    // The runner only steps while running; on the other game screens it is a still frame.
    if (app.runner && app.state === 'GAME_RUNNING') app.runner.update(dt);
    if (app.screen.update(dt)) {
      screenTexture.needsUpdate = true;
      busy = true;
    }
    if (app.tv.hitZonesDirty) placeHitZones();
    return busy;
  });

  const relayout = () => {
    app.tv.layout();
    placeHitZones();
  };
  new ResizeObserver(relayout).observe(stage);
  window.addEventListener('resize', relayout, { passive: true });
  MOBILE_QUERY.addEventListener('change', relayout);

  // Rendering pauses while the request form covers the page, so the form stays smooth.
  const formOpen = () => document.body.classList.contains('form-open');
  let stageInView = true;
  new MutationObserver(() => app.tv.setActive(stageInView && !formOpen()))
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });

  new IntersectionObserver(([entry]) => {
    stageInView = entry.isIntersecting;
    app.heroVisible = entry.isIntersecting && entry.intersectionRatio > 0.15;
    app.tv.setActive(entry.isIntersecting && !formOpen());
  }, { threshold: [0, 0.15, 0.5] }).observe(stage);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) app.tv.start();
  });

  app.tv.start();
  await waitForPreloader();
  await Promise.race([casesPromise, new Promise((r) => setTimeout(r, 2500))]);
  if (app.cases?.length && (app.index < 0 || app.index >= app.cases.length)) app.index = 0;

  // The matrix boot runs on every page load; the last mode and case are restored under it.
  if (reducedMotion) restoreState();
  else go('BOOT');
}

function restoreState() {
  if (app.mode === 'game') go('GAME_INTRO');
  else if (app.index >= 0 && app.cases) go('CASES_SELECTED');
  else go('CASES_INTRO');
}

// ---------------------------------------------------------------------------
// Hero grid: empty cells light up under the cursor and fade out (as in the Team block).
// Cells under the TV and the social tiles are skipped.
// ---------------------------------------------------------------------------
// The grid cell is a whole number of pixels, so background lines and tiles never drift apart.
function snapGrid() {
  const hero = document.querySelector('.hero.tvh');
  if (!hero) return;
  if (MOBILE_QUERY.matches) {
    hero.style.removeProperty('--tvh-cell');
    hero.style.removeProperty('--tvh-grid-top');
    return;
  }
  const cell = Math.round(Math.min(128, Math.max(56, window.innerWidth * 0.065)));
  hero.style.setProperty('--tvh-cell', `${cell}px`);
  hero.style.setProperty('--tvh-grid-top', `${Math.round(cell * 0.67)}px`);
}

// Scroll parallax: the background (app.js) and the grid with its social tiles drift slower
// than the page; the TV scrolls with the content.
const PARALLAX = 0.3;
let parallaxOffset = 0;
function setupParallax() {
  const hero = document.querySelector('.hero.tvh');
  const layers = [hero?.querySelector('.tvh-grid'), hero?.querySelector('.tvh-socials')].filter(Boolean);
  if (!layers.length || reducedMotion) return;
  let frame = 0;
  const apply = () => {
    frame = 0;
    const offset = MOBILE_QUERY.matches ? 0 : Math.min(window.innerHeight, Math.max(0, window.scrollY)) * PARALLAX;
    if (Math.abs(offset - parallaxOffset) < 0.1) return;
    parallaxOffset = offset;
    layers.forEach((el) => { el.style.transform = offset ? `translate3d(0, ${offset.toFixed(1)}px, 0)` : ''; });
  };
  window.addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(apply); }, { passive: true });
  apply();
}

function setupGridCells() {
  const hero = document.querySelector('.hero.tvh');
  const grid = hero?.querySelector('.tvh-grid');
  if (!hero || !grid || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const lit = new Map();
  let current = null;
  const taken = new Set(Array.from(hero.querySelectorAll('.tvh-tile')).map((tile) => {
    const style = tile.style;
    return `${style.getPropertyValue('--c').trim()},${style.getPropertyValue('--r').trim()}`;
  }));
  const release = (key) => {
    const cell = lit.get(key);
    if (!cell) return;
    cell.classList.remove('is-lit');
    lit.delete(key);
    setTimeout(() => cell.remove(), 1100);
  };
  hero.addEventListener('pointermove', (event) => {
    if (MOBILE_QUERY.matches) return;
    const rect = hero.getBoundingClientRect();
    const size = parseFloat(hero.style.getPropertyValue('--tvh-cell')) || 100;   // one grid cell (snapGrid)
    const top = size * 0.67;
    const c = Math.floor((event.clientX - rect.left - rect.width / 2) / size);
    const r = Math.floor((event.clientY - rect.top - parallaxOffset - top) / size);
    const key = `${c},${r}`;
    if (key === current) return;
    if (current) release(current);
    current = null;
    // Skip the TV column band, the tiles and the rows outside the lined area.
    if (r < 0 || r > 6 || (c >= -3 && c <= 2) || taken.has(key)) return;
    const cell = document.createElement('div');
    cell.className = 'tvh-cell';
    cell.style.left = `calc(50% + ${c} * var(--tvh-cell))`;
    cell.style.top = `calc(var(--tvh-grid-top) + ${r} * var(--tvh-cell))`;
    grid.appendChild(cell);
    requestAnimationFrame(() => cell.classList.add('is-lit'));
    lit.set(key, cell);
    current = key;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => {
    if (current) release(current);
    current = null;
  });
}

if (new URLSearchParams(window.location.search).has('tvdebug')) window.__tv = app;
snapGrid();
window.addEventListener('resize', snapGrid, { passive: true });
setupParallax();
setupGridCells();
init();
