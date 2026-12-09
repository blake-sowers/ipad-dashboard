// Minimal DOM helpers so modules don't need a framework.
//   h('button', { class: 'btn', onclick: fn }, 'Label', childEl, [moreKids])

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'value') el.value = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  append(el, kids);
  return el;
}

function append(el, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else el.appendChild(typeof k === 'object' ? k : document.createTextNode(String(k)));
  }
}

// Lets a module keep its own stylesheet in its folder:
//   loadStyle(new URL('./style.css', import.meta.url))
const loadedStyles = {};
export function loadStyle(url) {
  const href = String(url);
  if (loadedStyles[href]) return;
  loadedStyles[href] = true;
  document.head.appendChild(h('link', { rel: 'stylesheet', href }));
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

// Countdown format: rounds up so a timer shows 0:01 until it actually hits zero.
export function fmtDuration(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const ss = String(secs).padStart(2, '0');
  if (hrs) return `${hrs}:${String(mins).padStart(2, '0')}:${ss}`;
  return `${mins}:${ss}`;
}

export function fmtClock(date) {
  const hr = date.getHours() % 12 || 12;
  const min = String(date.getMinutes()).padStart(2, '0');
  return { time: `${hr}:${min}`, ampm: date.getHours() < 12 ? 'AM' : 'PM' };
}

export function fmtTimeShort(date) {
  const c = fmtClock(date);
  return `${c.time} ${c.ampm}`;
}
