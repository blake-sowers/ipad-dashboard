// Home screen: a header clock and a grid of big tiles. Hold anywhere ~0.8s for settings.
import { h, fmtClock } from './dom.js';
import { reloadIfUpdated } from './update.js';

const LONG_PRESS_MS = 800;
let timer = null;
let cleanup = null;

export const launcher = {
  mount(el, ctx) {
    if (reloadIfUpdated()) return;

    let pressTimer = null;
    let armed = false;
    let startX = 0;
    let startY = 0;

    const timeEl = h('span', { class: 'launcher-time' });
    const dateEl = h('span', { class: 'launcher-date' });
    const grid = h('div', { class: 'tile-grid' });

    ctx.visibleModules().forEach((m) => {
      grid.appendChild(h('button', {
        class: 'tile',
        onclick: () => { if (!armed) ctx.go('#/' + m.id); },
      }, h('div', { class: 'tile-icon' }, m.icon), h('div', { class: 'tile-title' }, m.title)));
    });
    if (!grid.firstChild) {
      grid.appendChild(h('p', { class: 'muted' }, 'All tiles are hidden. Hold anywhere to open settings.'));
    }

    const root = h('div', { class: 'screen launcher' },
      h('header', { class: 'launcher-header' }, timeEl, dateEl),
      grid,
      h('footer', { class: 'launcher-hint' }, 'Hold anywhere for settings'));
    el.appendChild(root);

    // Long-press detection. Navigation happens on release so the lifted finger
    // doesn't tap something on the settings screen.
    const cancel = () => { clearTimeout(pressTimer); pressTimer = null; };
    const onDown = (e) => {
      armed = false;
      startX = e.clientX; startY = e.clientY;
      cancel();
      pressTimer = setTimeout(() => { armed = true; root.classList.add('armed'); }, LONG_PRESS_MS);
    };
    const onMove = (e) => {
      if (Math.abs(e.clientX - startX) > 12 || Math.abs(e.clientY - startY) > 12) cancel();
    };
    const onUp = () => {
      cancel();
      if (armed) ctx.go('#/settings');
    };
    root.addEventListener('pointerdown', onDown);
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', onUp);
    root.addEventListener('pointercancel', () => { cancel(); armed = false; root.classList.remove('armed'); });

    const tick = () => {
      const now = new Date();
      const c = fmtClock(now);
      timeEl.textContent = `${c.time} ${c.ampm}`;
      dateEl.textContent = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
      if (reloadIfUpdated()) return;
      timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
    };
    tick();
    cleanup = cancel;
  },

  unmount() {
    clearTimeout(timer);
    if (cleanup) cleanup();
  },
};
