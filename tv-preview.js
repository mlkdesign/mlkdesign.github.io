// MLK.STUDIO — Interactive 3D TV hero (test page only: tv-preview.html).
// Wires the 3D TV (assets/js/tv-controller.js), the dot-matrix screen (tv-screen.js) and the
// runner game (tv-runner.js) to the page: a single state machine, live portfolio data read
// from the published index.html, localisation, keyboard and touch input, and fallbacks.
// Everything else on the page (background shader, menu, cursor, request form, page
// transitions, language switch) is the production app.js, untouched.

import * as THREE from 'three';
import { TVScreen } from './assets/js/tv-screen.js';

const MOBILE_QUERY = window.matchMedia('(max-width: 800px)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarsePointer = window.matchMedia('(hover: none), (pointer: coarse)').matches;
const STATE_KEY = 'mlk-tv-state';
const ASSET_VERSION = '20261201';

const STRINGS = {
  en: {
    brand: 'MLK.STUDIO',
    loading: 'LOADING',
    ourCases: 'OUR CASES',
    selectProject: 'SELECT A PROJECT',
    viewProject: 'VIEW PROJECT',
    game: 'GAME',
    cases: 'CASES',
    contact: 'CONTACT US',
    startGame: 'START GAME',
    pressSpace: 'PRESS SPACE',
    tapToStart: 'TAP THE SCREEN',
    go: 'GO!',
    score: 'SCORE',
    coins: 'COINS',
    speed: 'SPD',
    gameOver: 'GAME OVER',
    yourScore: 'YOUR SCORE',
    workTogether: "LET'S WORK TOGETHER",
    retry: 'PRESS ENTER TO RETRY',
    tapRetry: 'TAP TO RETRY',
    casesError: 'CASES UNAVAILABLE',
    casesErrorSub: 'PLEASE TRY LATER',
    prevLabel: 'Previous project',
    nextLabel: 'Next project',
    modeLabel: 'Screen mode',
    screenStart: 'Start game',
    screenJump: 'Jump',
    screenRetry: 'Play again',
    liveCase: (n, i, t) => `Project ${i} of ${t}: ${n}`,
    liveIntro: (t) => `Our cases: ${t} projects. Use the arrows to select one.`,
    liveGame: 'Game mode. Press Space to start.',
    liveOver: (s) => `Game over. Your score: ${s}.`,
    fallback: 'Interactive 3D is unavailable in this browser.',
  },
  uk: {
    brand: 'MLK.STUDIO',
    loading: 'ЗАВАНТАЖЕННЯ',
    ourCases: 'НАШІ КЕЙСИ',
    selectProject: 'ОБЕРІТЬ ПРОЄКТ',
    viewProject: 'ВІДКРИТИ ПРОЄКТ',
    game: 'ГРА',
    cases: 'КЕЙСИ',
    contact: 'ЗВ’ЯЗАТИСЯ',
    startGame: 'ПОЧАТИ ГРУ',
    pressSpace: 'НАТИСНІТЬ ПРОБІЛ',
    tapToStart: 'ТОРКНІТЬСЯ ЕКРАНА',
    go: 'ВПЕРЕД!',
    score: 'РАХУНОК',
    coins: 'МОНЕТИ',
    speed: 'ШВ',
    gameOver: 'КІНЕЦЬ ГРИ',
    yourScore: 'ВАШ РАХУНОК',
    workTogether: 'ПРАЦЮЙМО РАЗОМ',
    retry: 'ENTER — ЩЕ РАЗ',
    tapRetry: 'ТОРКНІТЬСЯ, ЩОБ ПОВТОРИТИ',
    casesError: 'КЕЙСИ НЕДОСТУПНІ',
    casesErrorSub: 'СПРОБУЙТЕ ПІЗНІШЕ',
    prevLabel: 'Попередній проєкт',
    nextLabel: 'Наступний проєкт',
    modeLabel: 'Режим екрана',
    screenStart: 'Почати гру',
    screenJump: 'Стрибок',
    screenRetry: 'Грати знову',
    liveCase: (n, i, t) => `Проєкт ${i} з ${t}: ${n}`,
    liveIntro: (t) => `Наші кейси: ${t} проєктів. Оберіть стрілками.`,
    liveGame: 'Режим гри. Натисніть пробіл, щоб почати.',
    liveOver: (s) => `Кінець гри. Ваш рахунок: ${s}.`,
    fallback: 'Інтерактивне 3D недоступне в цьому браузері.',
  },
};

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
  const response = await fetch(`index.html?tv=${Date.now()}`, { credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok) throw new Error(`index.html ${response.status}`);
  const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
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
    return [{ key: card.dataset.caseKey, name, url }];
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
  RunnerClass: null,
  gameMix: { value: 0 },
  gameMixTarget: 0,
  timers: [],
  countdown: null,
  overAt: 0,
  hudScore: -1,
  hudCoins: -1,
  heroVisible: true,
};

const S = () => app.screen.size;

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

function header(right) {
  const s = app.screen;
  s.text('hdrL', t('brand'), S() * 0.075, S() * 0.07, { align: 'left', alpha: 0.9 });
  s.text('hdrR', right, S() * 0.925, S() * 0.07, { align: 'right', alpha: 0.9 });
}

function go(next, data = {}) {
  if (!STATES.includes(next)) throw new Error(`Unknown TV state ${next}`);
  const prev = app.state;
  clearTimers();
  if ((prev === 'GAME_RUNNING' || prev === 'GAME_COUNTDOWN' || prev === 'GAME_OVER' || prev === 'GAME_INTRO')
    && !next.startsWith('GAME')) {
    disposeGame();
  }
  app.state = next;
  stage.dataset.tvState = next.toLowerCase();
  const s = app.screen;
  const total = app.cases ? pad(app.cases.length, 2) : '--';

  switch (next) {
    case 'BOOT': {
      s.clearLayers();
      s.setTitle('', { instant: true });
      s.startNoise(0.55);
      later(420, () => {
        s.setTitle(t('brand'), { box: { cx: S() / 2, cy: S() * 0.43, w: S() * 0.7, h: S() * 0.12 }, maxCell: S() / 64, duration: 0.4 });
        let dots = 0;
        const tick = () => {
          s.text('sub', `${t('loading')}${'.'.repeat(dots)}`.padEnd(t('loading').length + 3, ' '), S() / 2, S() * 0.6, { alpha: 0.85, instant: true });
          dots = (dots + 1) % 4;
          app.timers.push(setTimeout(tick, 160));
        };
        tick();
      });
      later(1000, () => {
        const proceed = () => (app.mode === 'game' ? go('GAME_INTRO') : (app.index >= 0 && app.cases ? go('CASES_SELECTED') : go('CASES_INTRO')));
        if (app.cases || app.casesError) proceed();
        else app.pending = proceed;
      });
      break;
    }
    case 'CASES_INTRO': {
      app.index = -1;
      s.clearLayer('hud1');
      s.clearLayer('hud2');
      s.clearLayer('l1');
      s.clearLayer('l2');
      s.clearLayer('l3');
      if (app.casesError) {
        header('-- / --');
        s.setTitle(t('casesError'), { maxCell: S() / 52 });
        s.text('sub', t('casesErrorSub'), S() / 2, S() * 0.79, { alpha: 0.8 });
      } else {
        header(`-- / ${total}`);
        s.setTitle(t('ourCases'));
        s.text('sub', t('selectProject'), S() / 2, S() * 0.79, { alpha: 0.9 });
        announce(STRINGS[lang()].liveIntro(app.cases.length));
      }
      s.corners(true);
      setGameMix(0);
      break;
    }
    case 'CASES_SELECTED': {
      const item = app.cases[app.index];
      header(`${pad(app.index + 1, 2)} / ${total}`);
      s.setTitle(item.name);
      s.text('sub', t('viewProject'), S() / 2, S() * 0.79, { alpha: 0.95, action: 'view', underline: true });
      s.corners(true);
      setGameMix(0);
      if (viewLink) {
        viewLink.href = item.url;
        viewLink.hidden = false;
        viewLink.setAttribute('aria-label', `${t('viewProject')}: ${item.name}`);
      }
      announce(STRINGS[lang()].liveCase(item.name, app.index + 1, app.cases.length));
      break;
    }
    case 'GAME_INTRO': {
      ensureGame().then(() => {
        if (app.state !== 'GAME_INTRO') return;
        app.runner.reset();
        setGameMix(0.55);
      });
      ['hud1', 'hud2', 'l1', 'l2', 'l3'].forEach((k) => s.clearLayer(k));
      header(t('game'));
      s.corners(false);
      s.setTitle(t('startGame'), { box: { cx: S() / 2, cy: S() * 0.3, w: S() * 0.74, h: S() * 0.28 }, maxCell: S() / 40 });
      s.text('sub', coarsePointer ? t('tapToStart') : t('pressSpace'), S() / 2, S() * 0.87, { alpha: 0.95, action: 'start' });
      announce(t('liveGame'));
      break;
    }
    case 'GAME_COUNTDOWN': {
      ['sub', 'hdrR', 'l1', 'l2', 'l3', 'hud1', 'hud2'].forEach((k) => s.clearLayer(k));
      header('');
      setGameMix(0.8);
      const steps = ['3', '2', '1', t('go')];
      steps.forEach((label, i) => {
        later(i * 620, () => {
          s.setTitle(label, { box: { cx: S() / 2, cy: S() * 0.36, w: S() * 0.6, h: S() * 0.3 }, maxCell: S() / 26, duration: 0.22 });
          s.popTitle(0.38);
        });
      });
      later(steps.length * 620 - 200, () => go('GAME_RUNNING'));
      break;
    }
    case 'GAME_RUNNING': {
      s.setTitle('', { duration: 0.3 });
      s.clearLayer('hdrL');
      s.clearLayer('hdrR');
      app.hudScore = -1;
      app.hudCoins = -1;
      setGameMix(1);
      app.runner.start();
      updateHud(true);
      break;
    }
    case 'GAME_OVER': {
      const score = data.score ?? app.runner?.scoreValue() ?? 0;
      s.clearLayer('hud1');
      s.clearLayer('hud2');
      header(t('game'));
      setGameMix(0.16);
      s.setTitle(t('gameOver'), { box: { cx: S() / 2, cy: S() * 0.3, w: S() * 0.74, h: S() * 0.26 }, maxCell: S() / 40 });
      s.text('l1', `${t('yourScore')}: ${score}`, S() / 2, S() * 0.56, { alpha: 0.95 });
      s.text('l2', t('workTogether'), S() / 2, S() * 0.68, { alpha: 1, action: 'contact', underline: true, scale: 1.08 });
      s.text('l3', coarsePointer ? t('tapRetry') : t('retry'), S() / 2, S() * 0.85, { alpha: 0.7, action: 'retry' });
      app.overAt = performance.now();
      announce(STRINGS[lang()].liveOver(score));
      break;
    }
    default:
      break;
  }

  if (next !== 'CASES_SELECTED' && viewLink) {
    viewLink.hidden = true;
  }
  syncControls();
  saveState();
}

function setGameMix(value) {
  app.gameMixTarget = value;
}

function updateHud(force = false) {
  if (app.state !== 'GAME_RUNNING' || !app.runner) return;
  const score = app.runner.scoreValue();
  const coins = app.runner.coinsTaken;
  if (force || score !== app.hudScore) {
    app.hudScore = score;
    app.screen.text('hud1', `${t('score')}: ${pad(score, 6)}`, S() * 0.06, S() * 0.06, { align: 'left', instant: true });
  }
  if (force || coins !== app.hudCoins) {
    app.hudCoins = coins;
    app.screen.text('hud2', `${t('coins')}: ${coins}`, S() * 0.94, S() * 0.06, { align: 'right', instant: true });
  }
}

// ---------------------------------------------------------------------------
// Game lifecycle: created when GAME opens, disposed (GPU memory freed) when it closes.
// ---------------------------------------------------------------------------
async function ensureGame() {
  if (app.runner) return app.runner;
  if (!app.RunnerClass) {
    ({ TVRunner: app.RunnerClass } = await import(`./assets/js/tv-runner.js?v=${ASSET_VERSION}`));
  }
  if (app.runner || !app.state?.startsWith('GAME')) return app.runner;
  const mobile = MOBILE_QUERY.matches;
  app.runner = new app.RunnerClass(app.tv.renderer, {
    resolution: mobile ? 104 : 136,
    lowQuality: mobile,
    onCrash: () => {
      app.timers.push(setTimeout(() => {
        if (app.state === 'GAME_RUNNING') go('GAME_OVER', { score: app.runner.scoreValue() });
      }, reducedMotion ? 200 : 900));
    },
  });
  app.tv.screenUniforms.uGame.value = app.runner.texture;
  app.tv.screenUniforms.uDots.value = mobile ? 104 : 136;
  return app.runner;
}

function disposeGame() {
  if (!app.runner) return;
  app.tv.screenUniforms.uGame.value = null;
  app.runner.dispose();
  app.runner = null;
  app.gameMix.value = 0;
  app.gameMixTarget = 0;
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------
function step(direction) {
  if (!app.cases) {
    if (app.mode !== 'cases') setMode('cases');
    return;
  }
  if (app.mode !== 'cases') {
    app.mode = 'cases';
    app.tv.setMode('cases');
    refreshLabels();
  }
  const n = app.cases.length;
  if (app.index < 0) app.index = direction > 0 ? 0 : n - 1;
  else app.index = (app.index + direction + n) % n;
  go('CASES_SELECTED');
}

function setMode(mode) {
  if (app.mode === mode && app.state !== 'BOOT') return;
  app.mode = mode;
  app.tv.setMode(mode);
  refreshLabels();
  if (app.state === 'BOOT') return;
  if (mode === 'game') go('GAME_INTRO');
  else if (app.index >= 0 && app.cases) go('CASES_SELECTED');
  else go('CASES_INTRO');
}

function openContact() {
  hit.btn_contact?.click();   // app.js opens the existing .form-modal
}

function openProject() {
  if (app.state !== 'CASES_SELECTED' || !viewLink) return;
  viewLink.click();           // app.js plays the page transition for [data-case-link]
}

function screenAction(kind) {
  switch (app.state) {
    case 'CASES_SELECTED':
      if (kind === 'view') openProject();
      break;
    case 'GAME_INTRO':
      startCountdown();
      break;
    case 'GAME_RUNNING':
      app.runner?.jump();
      break;
    case 'GAME_OVER':
      if (kind === 'contact') openContact();
      else if (performance.now() - app.overAt > 450) startCountdown();
      break;
    default:
      break;
  }
}

function startCountdown() {
  ensureGame().then(() => {
    if (app.state === 'GAME_INTRO' || app.state === 'GAME_OVER') {
      app.runner.reset();
      go('GAME_COUNTDOWN');
    }
  });
}

function canvasAction(uv) {
  if (!uv) return null;
  const x = uv.x * S();
  const y = uv.y * S();
  const action = app.screen.hitTest(x, y);
  if (app.state === 'CASES_SELECTED' && !action && app.screen.titleRect) {
    const r = app.screen.titleRect;
    if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) return 'view';
  }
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
    b.addEventListener('click', () => { app.tv.flash('switch_track'); setMode(b.dataset.tvMode); });
    b.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const nextMode = app.mode === 'game' ? 'cases' : 'game';
      setMode(nextMode);
      modeButtons.find((m) => m.dataset.tvMode === nextMode)?.focus();
    });
  });
  screenButton?.addEventListener('click', () => screenAction('screen'));

  // Global keys for the game: Space / Enter, only while the TV is on screen and nothing
  // else (form, menu, a text field or a focused control) owns the keyboard.
  document.addEventListener('keydown', (event) => {
    if (app.mode !== 'game' || !app.heroVisible) return;
    if (document.body.classList.contains('form-open') || document.body.classList.contains('menu-open')) return;
    const target = event.target;
    if (target instanceof Element && target.closest('input, textarea, select, [contenteditable], a, button')) return;
    const isSpace = event.code === 'Space' || event.key === ' ';
    const isEnter = event.key === 'Enter';
    if (!isSpace && !isEnter) return;
    if (app.state === 'GAME_INTRO' || app.state === 'GAME_RUNNING' || app.state === 'GAME_OVER' || app.state === 'GAME_COUNTDOWN') {
      event.preventDefault();
    }
    if (event.repeat && app.state !== 'GAME_RUNNING') return;
    if (app.state === 'GAME_INTRO') startCountdown();
    else if (app.state === 'GAME_RUNNING' && isSpace) app.runner?.jump();
    else if (app.state === 'GAME_OVER' && performance.now() - app.overAt > 450) startCountdown();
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

  app.screen = new TVScreen({ size: MOBILE_QUERY.matches ? 768 : 1024, reducedMotion });
  const screenTexture = new THREE.CanvasTexture(app.screen.canvas);

  try {
    app.tv = new TVController({
      canvas,
      stage,
      reducedMotion,
      isMobile: () => MOBILE_QUERY.matches,
      onAction: (name, uv) => {
        if (name === 'btn_prev') step(-1);
        else if (name === 'btn_next') step(1);
        else if (name === 'switch_track') setMode(app.mode === 'game' ? 'cases' : 'game');
        else if (name === 'btn_contact') openContact();
        else if (name === 'screen') {
          const action = canvasAction(uv);
          if (action && app.state !== 'GAME_RUNNING') screenAction(action);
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
      onScreenDown: (uv) => {
        // Jump fires on press, not release, so it feels immediate on touch screens.
        if (app.state === 'GAME_RUNNING') {
          app.runner?.jump();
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
      modelUrl: `assets/models/mlk-tv.glb?v=${ASSET_VERSION}`,
      hdrUrl: 'assets/hdri/wooden_studio_17_1k.hdr',
      screenTexture,
      gameUniforms: { texture: null, mix: app.gameMix },
    });
  } catch (error) {
    showFallback(error);
    return;
  }

  app.tv.setMode(app.mode, true);
  refreshLabels();
  bindControls();
  stage.classList.add('is-ready');

  // Single loop: screen animation, game step, HUD and texture upload.
  app.tv.onTick((dt) => {
    let busy = false;
    if (app.runner && app.state?.startsWith('GAME')) {
      app.runner.update(dt);
      app.runner.render();
      busy = true;
      if (app.state === 'GAME_RUNNING') updateHud();
    }
    const mix = app.gameMix;
    if (Math.abs(mix.value - app.gameMixTarget) > 0.002) {
      mix.value += (app.gameMixTarget - mix.value) * Math.min(1, dt * 6);
      busy = true;
    }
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

  new IntersectionObserver(([entry]) => {
    app.heroVisible = entry.isIntersecting && entry.intersectionRatio > 0.15;
    app.tv.setActive(entry.isIntersecting);
  }, { threshold: [0, 0.15, 0.5] }).observe(stage);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) app.tv.start();
  });

  app.tv.start();
  await waitForPreloader();
  await Promise.race([casesPromise, new Promise((r) => setTimeout(r, 2500))]);
  if (app.cases && app.index >= app.cases.length) app.index = -1;

  if (restored && !reducedMotion) {
    // Coming back from a language switch: a short power-on, not the full boot.
    app.screen.startNoise(0.25);
    setTimeout(() => restoreState(), 260);
  } else if (reducedMotion) {
    restoreState();
  } else {
    go('BOOT');
  }
}

function restoreState() {
  if (app.mode === 'game') go('GAME_INTRO');
  else if (app.index >= 0 && app.cases) go('CASES_SELECTED');
  else go('CASES_INTRO');
}

if (new URLSearchParams(window.location.search).has('tvdebug')) window.__tv = app;
init();
