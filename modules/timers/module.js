// Multi-timers. Timers store an end time (not a countdown), so they stay correct
// across screen changes and reloads. init() runs a 1-second check app-wide, so an
// alarm fires even while you're looking at another module.
import { h, clear, fmtDuration, fmtTimeShort, loadStyle } from '../../core/dom.js';
import { load, save } from '../../core/storage.js';

const KEY = 'timers';
const QUICK = [1, 3, 5, 10, 15, 30, 60]; // minutes
const MIN = 60 * 1000;

let timers = load(KEY, []);
const listeners = [];

function persist() {
  save(KEY, timers);
  listeners.forEach((f) => f());
}
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function remainingOf(t, now) { return t.endAt ? Math.max(0, t.endAt - now) : t.remaining; }
function quickName(min) { return min >= 60 ? `${min / 60} hr` : `${min} min`; }

function addTimer(name, ms, start) {
  timers.push({ id: uid(), name, duration: ms, remaining: ms, endAt: start ? Date.now() + ms : null, done: false });
  persist();
}
function startTimer(t) {
  if (t.done || t.remaining <= 0) { t.remaining = t.duration; t.done = false; }
  t.endAt = Date.now() + t.remaining;
  persist();
}
function pauseTimer(t) { t.remaining = remainingOf(t, Date.now()); t.endAt = null; persist(); }
function resetTimer(t) { t.endAt = null; t.remaining = t.duration; t.done = false; persist(); }
function removeTimer(t) { timers = timers.filter((x) => x !== t); persist(); }

// ---------- App-wide alarm check ----------
let alerts = null;
function check() {
  const now = Date.now();
  let changed = false;
  timers.forEach((t) => {
    if (t.endAt && t.endAt <= now) {
      const finishedAt = t.endAt;
      t.endAt = null;
      t.remaining = 0;
      t.done = true;
      changed = true;
      const late = now - finishedAt > 5000; // e.g. the app was closed when it ended
      alerts.show({ title: `⏰ ${t.name}`, message: late ? `Finished at ${fmtTimeShort(new Date(finishedAt))}` : 'Time’s up!' });
    }
  });
  if (changed) persist();
}

// ---------- View ----------
let viewTick = null;
let unsubscribe = null;

function mountView(el) {
  loadStyle(new URL('./style.css', import.meta.url));
  const cards = h('div', { class: 'tm-grid' });
  const timeEls = {}; // id → {time, bar}

  const quickRow = h('div', { class: 'tm-quick' },
    QUICK.map((m) => h('button', { class: 'btn btn-big', onclick: () => addTimer(quickName(m), m * MIN, true) }, quickName(m))),
    h('button', { class: 'btn btn-big btn-primary', onclick: () => openCustom(el) }, '+ Custom'));

  function render() {
    clear(cards);
    for (const k in timeEls) delete timeEls[k];
    if (!timers.length) {
      cards.appendChild(h('div', { class: 'tm-empty muted' }, 'Tap a time above to start a timer.'));
      return;
    }
    const now = Date.now();
    timers.forEach((t) => {
      const running = !!t.endAt;
      const time = h('div', { class: 'tm-time' }, fmtDuration(remainingOf(t, now)));
      const bar = h('div', { class: 'tm-bar-fill' });
      timeEls[t.id] = { time, bar, t };
      cards.appendChild(h('div', { class: 'tm-card' + (t.done ? ' done' : running ? ' running' : '') },
        h('div', { class: 'tm-head' },
          h('div', { class: 'tm-name' }, t.name),
          h('button', { class: 'btn btn-ghost tm-x', 'aria-label': 'Delete', onclick: () => removeTimer(t) }, '✕')),
        t.done ? h('div', { class: 'tm-time' }, 'Done') : time,
        h('div', { class: 'tm-bar' }, bar),
        h('div', { class: 'tm-actions' },
          t.done
            ? h('button', { class: 'btn btn-big btn-good', onclick: () => startTimer(t) }, 'Restart')
            : running
              ? h('button', { class: 'btn btn-big btn-warn', onclick: () => pauseTimer(t) }, 'Pause')
              : h('button', { class: 'btn btn-big btn-good', onclick: () => startTimer(t) }, t.remaining < t.duration ? 'Resume' : 'Start'),
          h('button', { class: 'btn btn-big', onclick: () => resetTimer(t) }, 'Reset'))));
    });
    update();
  }

  function update() {
    const now = Date.now();
    for (const id in timeEls) {
      const { time, bar, t } = timeEls[id];
      const rem = remainingOf(t, now);
      const txt = fmtDuration(rem);
      if (time.textContent !== txt) time.textContent = txt;
      bar.style.width = (t.duration ? (100 * rem) / t.duration : 0).toFixed(1) + '%';
    }
  }

  el.appendChild(h('div', { class: 'tm' }, quickRow, cards));
  render();
  listeners.push(render);
  unsubscribe = () => { const i = listeners.indexOf(render); if (i !== -1) listeners.splice(i, 1); };
  viewTick = setInterval(update, 500);
}

function openCustom(el) {
  let ms = 0;
  const nameInput = h('input', { class: 'tm-input', type: 'text', placeholder: `Timer ${timers.length + 1}`, maxlength: '30' });
  const total = h('div', { class: 'tm-total' }, '0:00');
  const set = (v) => { ms = Math.max(0, v); total.textContent = fmtDuration(ms); };
  const step = (label, delta) => h('button', { class: 'btn btn-big', onclick: () => set(ms + delta) }, label);
  const close = () => sheet.remove();
  const create = (start) => {
    if (!ms) return;
    addTimer(nameInput.value.trim() || nameInput.placeholder, ms, start);
    close();
  };

  const sheet = h('div', { class: 'tm-sheet' },
    h('div', { class: 'tm-sheet-card' },
      h('div', { class: 'tm-sheet-title' }, 'New timer'),
      nameInput,
      total,
      h('div', { class: 'tm-steps' },
        step('+1 hr', 60 * MIN), step('+10 min', 10 * MIN), step('+5 min', 5 * MIN),
        step('+1 min', MIN), step('+30 sec', 30000), h('button', { class: 'btn btn-big', onclick: () => set(0) }, 'Clear')),
      h('div', { class: 'tm-sheet-actions' },
        h('button', { class: 'btn btn-big', onclick: close }, 'Cancel'),
        h('button', { class: 'btn btn-big', onclick: () => create(false) }, 'Add'),
        h('button', { class: 'btn btn-big btn-good', onclick: () => create(true) }, 'Add & Start'))));
  el.appendChild(sheet);
}

export default {
  id: 'timers',
  title: 'Timers',
  icon: '⏱️',

  init(ctx) {
    alerts = ctx.alerts;
    check(); // catch anything that finished while the app was closed
    setInterval(check, 1000);
  },

  mount(el) {
    mountView(el);
  },

  unmount() {
    clearInterval(viewTick);
    if (unsubscribe) unsubscribe();
    unsubscribe = null;
  },
};
