// Full-screen alert overlay that works from any screen (e.g. a timer finishing
// while you're looking at the clock). Alerts queue up; the alarm stops when all
// are dismissed.
import { h, clear } from './dom.js';
import { startAlarm, stopAlarm } from './audio.js';

const root = document.getElementById('alerts');
let queue = [];

export function show({ title, message = '', sound = true, onDismiss = null }) {
  queue.push({ title, message, sound, onDismiss });
  if (sound) startAlarm();
  render();
}

function dismiss() {
  const a = queue.shift();
  if (a && a.onDismiss) a.onDismiss();
  if (!queue.some((q) => q.sound)) stopAlarm();
  render();
}

function render() {
  clear(root);
  if (!queue.length) {
    root.className = '';
    return;
  }
  const a = queue[0];
  root.className = 'open';
  root.appendChild(
    h('div', { class: 'alert-card' },
      h('div', { class: 'alert-title' }, a.title),
      a.message ? h('div', { class: 'alert-msg' }, a.message) : null,
      queue.length > 1 ? h('div', { class: 'alert-more' }, `+${queue.length - 1} more`) : null,
      h('button', { class: 'btn btn-huge btn-danger', onclick: dismiss }, 'Dismiss')
    )
  );
}
