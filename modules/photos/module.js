// Photo slideshow. Reads photos/photos.json:
//   { "interval": 20, "shuffle": true, "photos": ["beach.jpg", "https://…/dog.jpg"] }
// Plain names load from the /photos folder; full URLs load as-is.
// Tap the left third for previous, right third for next, middle to switch Fit/Fill.
import { h, loadStyle } from '../../core/dom.js';
import { load, save } from '../../core/storage.js';

const LIST_URL = 'photos/photos.json';

let timer = null;
let hintTimer = null;
let alive = false;

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}

export default {
  id: 'photos',
  title: 'Photos',
  icon: '🖼️',
  fullscreen: true,

  mount(el) {
    loadStyle(new URL('./style.css', import.meta.url));
    alive = true;
    let list = [];
    let index = load('photos.index', 0);
    let intervalMs = 20000;
    let fit = load('photos.fit', 'contain');
    let failures = 0;

    const a = h('img', { class: 'ph-img', alt: '' });
    const b = h('img', { class: 'ph-img', alt: '' });
    let front = a;
    const msg = h('div', { class: 'ph-msg' }, 'Loading photos…');
    const hint = h('div', { class: 'ph-hint' }, '‹ previous      tap middle: Fit / Fill      next ›');
    const root = h('div', { class: 'ph fit-' + fit }, a, b, msg, hint);
    el.appendChild(root);

    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(() => go(1), intervalMs);
    }

    function show(i) {
      if (!alive || !list.length) return;
      index = (i + list.length) % list.length;
      save('photos.index', index);
      const back = front === a ? b : a;
      back.onload = () => {
        if (!alive) return;
        failures = 0;
        back.classList.add('visible');
        front.classList.remove('visible');
        front = back;
        msg.style.display = 'none';
        // Warm the cache for the next photo so the crossfade is smooth.
        new Image().src = list[(index + 1) % list.length];
        schedule();
      };
      back.onerror = () => {
        if (!alive) return;
        failures++;
        if (failures >= list.length) {
          msg.textContent = 'None of the photos could be loaded.';
          msg.style.display = '';
        } else {
          show(index + 1);
        }
      };
      back.src = list[index];
    }

    function go(delta) { show(index + delta); }

    root.addEventListener('click', (e) => {
      const x = e.clientX / window.innerWidth;
      if (x < 0.33) go(-1);
      else if (x > 0.67) go(1);
      else {
        fit = fit === 'contain' ? 'cover' : 'contain';
        save('photos.fit', fit);
        root.className = 'ph fit-' + fit;
      }
    });

    hintTimer = setTimeout(() => hint.classList.add('hidden'), 4000);

    fetch(LIST_URL, { cache: 'no-cache' })
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then((cfg) => {
        if (!alive) return;
        list = (cfg.photos || []).map((p) => (/^https?:\/\//.test(p) ? p : 'photos/' + p));
        if (cfg.shuffle) shuffle(list);
        if (cfg.interval) intervalMs = Math.max(5, cfg.interval) * 1000;
        if (!list.length) {
          msg.textContent = 'No photos yet. Add images to /photos and list them in photos.json.';
          return;
        }
        show(index);
      })
      .catch(() => {
        if (alive) msg.textContent = 'Couldn’t load photos/photos.json.';
      });
  },

  unmount() {
    alive = false;
    clearTimeout(timer);
    clearTimeout(hintTimer);
  },
};
