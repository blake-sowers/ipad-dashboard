// App shell: hash router, module lifecycle, and boot.
//   #/          launcher
//   #/settings  settings (reach it by long-pressing the launcher)
//   #/<id>      a module from modules/registry.js
import { modules } from '../modules/registry.js';
import * as storage from './storage.js';
import * as audio from './audio.js';
import * as alerts from './alerts.js';
import { h, clear } from './dom.js';
import { keepAwake } from './wakelock.js';
import { startUpdateChecks } from './update.js';
import { launcher } from './launcher.js';
import { settings } from './settings.js';

const appEl = document.getElementById('app');
let current = null; // the screen object that is mounted right now
let ignoreClicksUntil = 0;

function getSettings() {
  return storage.load('settings', { hidden: [] });
}

// Shared context handed to every module and screen.
const ctx = {
  storage,
  audio,
  alerts,
  modules,
  getSettings,
  saveSettings: (s) => storage.save('settings', s),
  visibleModules: () => {
    const hidden = getSettings().hidden || [];
    return modules.filter((m) => hidden.indexOf(m.id) === -1);
  },
  go: (hash) => { location.hash = hash; },
};

// Wraps a module with a Home button. Fullscreen modules get a floating button instead of a bar.
function moduleScreen(mod) {
  let body = null;
  return {
    mount(el) {
      const home = h('button', { class: 'home-btn', 'aria-label': 'Home', onclick: () => ctx.go('#/') }, '‹ Home');
      body = h('div', { class: 'module-body' });
      if (mod.fullscreen) {
        el.appendChild(h('div', { class: 'screen module-screen fullscreen' }, body, home));
      } else {
        el.appendChild(h('div', { class: 'screen module-screen' },
          h('div', { class: 'topbar' }, home, h('div', { class: 'topbar-title' }, mod.title)),
          body));
      }
      mod.mount(body, ctx);
    },
    unmount() {
      if (mod.unmount) mod.unmount();
    },
  };
}

function unmountCurrent() {
  if (current) {
    try { current.unmount(); } catch (e) { reportError(e); }
  }
  current = null;
  clear(appEl);
}

function route() {
  const path = (location.hash || '').replace(/^#\/?/, '');
  unmountCurrent();
  // Swallow the "ghost" click that lands on the new screen under the finger.
  ignoreClicksUntil = Date.now() + 350;

  let screen;
  if (!path) screen = launcher;
  else if (path === 'settings') screen = settings;
  else {
    const mod = modules.find((m) => m.id === path);
    if (!mod) { location.replace('#/'); return; }
    screen = moduleScreen(mod);
  }
  current = screen;
  try {
    screen.mount(appEl, ctx);
  } catch (e) {
    reportError(e);
    appEl.appendChild(h('div', { class: 'screen center' },
      h('p', null, 'This module failed to load.'),
      h('button', { class: 'btn btn-big', onclick: () => ctx.go('#/') }, 'Back to Home')));
  }
}

// iPad has no dev tools, so show errors on screen. Tap to dismiss.
const errorsEl = document.getElementById('errors');
function reportError(e) {
  console.error(e);
  const msg = (e && (e.message || e.reason && e.reason.message)) || String(e);
  errorsEl.appendChild(h('div', { class: 'error-line', onclick: (ev) => ev.currentTarget.remove() }, '⚠ ' + msg));
}
window.addEventListener('error', (e) => reportError(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => reportError(e.reason));

document.addEventListener('click', (e) => {
  if (Date.now() < ignoreClicksUntil) { e.stopPropagation(); e.preventDefault(); }
}, true);
document.addEventListener('contextmenu', (e) => e.preventDefault());

// First touch: unlock audio (iOS rule) and ask for a wake lock where supported.
let audioUnlocked = false;
function onFirstTouch() {
  if (!audioUnlocked) { audio.unlockAudio(); audioUnlocked = true; }
  keepAwake();
}
document.addEventListener('touchend', onFirstTouch, { passive: true });
document.addEventListener('click', onFirstTouch);

// Stop all redraws while the screen is off or the app is in the background,
// and remount fresh when it comes back.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') unmountCurrent();
  else route();
});

window.addEventListener('hashchange', route);

// Modules that need to run app-wide (e.g. timers alerting from any screen) get init() once.
modules.forEach((m) => {
  if (m.init) {
    try { m.init(ctx); } catch (e) { reportError(e); }
  }
});
startUpdateChecks();
route();
