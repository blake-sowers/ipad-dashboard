// Clock + weather. Weather comes from Open-Meteo (free, no key).
// Redraws only once a minute; weather refreshes every 15 minutes while showing.
import { h, clear, fmtClock, fmtTimeShort, loadStyle } from '../../core/dom.js';
import { load, save } from '../../core/storage.js';

const LAT = 30.4755;
const LON = -90.1009;
const TZ = 'America/Chicago';
const REFRESH_MS = 15 * 60 * 1000;
const CACHE_KEY = 'clock.weather';

const API = 'https://api.open-meteo.com/v1/forecast'
  + `?latitude=${LAT}&longitude=${LON}`
  + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day'
  + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset'
  + '&temperature_unit=fahrenheit&wind_speed_unit=mph'
  + `&timezone=${encodeURIComponent(TZ)}&forecast_days=6`;

// WMO weather codes → [label, day icon, night icon]
const CODES = {
  0: ['Clear', '☀️', '🌙'], 1: ['Mostly clear', '🌤️', '🌙'], 2: ['Partly cloudy', '⛅', '☁️'], 3: ['Overcast', '☁️'],
  45: ['Fog', '🌫️'], 48: ['Freezing fog', '🌫️'],
  51: ['Light drizzle', '🌦️'], 53: ['Drizzle', '🌦️'], 55: ['Heavy drizzle', '🌧️'],
  56: ['Freezing drizzle', '🌧️'], 57: ['Freezing drizzle', '🌧️'],
  61: ['Light rain', '🌦️'], 63: ['Rain', '🌧️'], 65: ['Heavy rain', '🌧️'],
  66: ['Freezing rain', '🌧️'], 67: ['Freezing rain', '🌧️'],
  71: ['Light snow', '🌨️'], 73: ['Snow', '🌨️'], 75: ['Heavy snow', '❄️'], 77: ['Snow grains', '🌨️'],
  80: ['Showers', '🌦️'], 81: ['Showers', '🌧️'], 82: ['Heavy showers', '⛈️'],
  85: ['Snow showers', '🌨️'], 86: ['Snow showers', '🌨️'],
  95: ['Thunderstorms', '⛈️'], 96: ['Storms with hail', '⛈️'], 99: ['Storms with hail', '⛈️'],
};
function wx(code, isDay) {
  const c = CODES[code] || ['—', '🌡️'];
  return { label: c[0], icon: isDay === 0 && c[2] ? c[2] : c[1] };
}

function parseDay(iso) { // "2026-12-08" → local Date (avoid UTC shift)
  const p = iso.split('-');
  return new Date(+p[0], +p[1] - 1, +p[2]);
}
function parseLocal(iso) { // "2026-12-08T06:52" → local Date
  const [d, t] = iso.split('T');
  const day = parseDay(d);
  const tp = t.split(':');
  day.setHours(+tp[0], +tp[1]);
  return day;
}

let clockTimer = null;
let weatherTimer = null;
let aborter = null;
let els = null;

function tick() {
  const now = new Date();
  const c = fmtClock(now);
  els.time.textContent = c.time;
  els.ampm.textContent = c.ampm;
  els.date.textContent = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  clockTimer = setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
}

function renderWeather(cache, error) {
  clear(els.now);
  clear(els.forecast);
  if (!cache) {
    els.now.appendChild(h('div', { class: 'clk-empty muted' }, error ? 'Weather unavailable' : 'Loading weather…'));
    els.status.textContent = error ? 'Will retry in 15 minutes.' : '';
    return;
  }
  const d = cache.data;
  const cur = d.current;
  const w = wx(cur.weather_code, cur.is_day);
  const daily = d.daily;

  els.now.appendChild(h('div', { class: 'clk-now-main' },
    h('span', { class: 'clk-now-icon' }, w.icon),
    h('span', { class: 'clk-now-temp' }, Math.round(cur.temperature_2m) + '°')));
  els.now.appendChild(h('div', { class: 'clk-now-label' }, w.label));
  els.now.appendChild(h('div', { class: 'clk-now-details' },
    h('div', null, `Feels like ${Math.round(cur.apparent_temperature)}°`),
    h('div', null, `H ${Math.round(daily.temperature_2m_max[0])}°  L ${Math.round(daily.temperature_2m_min[0])}°`),
    h('div', null, `💧 ${cur.relative_humidity_2m}%   💨 ${Math.round(cur.wind_speed_10m)} mph`),
    h('div', null, `🌅 ${fmtTimeShort(parseLocal(daily.sunrise[0]))}   🌇 ${fmtTimeShort(parseLocal(daily.sunset[0]))}`)));

  for (let i = 0; i < Math.min(5, daily.time.length); i++) {
    const day = parseDay(daily.time[i]);
    const dw = wx(daily.weather_code[i], 1);
    const rain = daily.precipitation_probability_max[i];
    els.forecast.appendChild(h('div', { class: 'clk-day' },
      h('div', { class: 'clk-day-name' }, i === 0 ? 'Today' : day.toLocaleDateString('en-US', { weekday: 'short' })),
      h('div', { class: 'clk-day-icon' }, dw.icon),
      h('div', { class: 'clk-day-temps' },
        h('span', null, Math.round(daily.temperature_2m_max[i]) + '°'),
        h('span', { class: 'muted' }, ' ' + Math.round(daily.temperature_2m_min[i]) + '°')),
      h('div', { class: 'clk-day-rain' + (rain >= 50 ? ' wet' : '') }, rain == null ? '' : `💧${rain}%`)));
  }

  const when = fmtTimeShort(new Date(cache.at));
  els.status.textContent = error ? `Offline. Showing weather from ${when}.` : `Updated ${when}`;
}

async function refresh() {
  if (aborter) aborter.abort();
  aborter = new AbortController();
  const timeout = setTimeout(() => aborter.abort(), 15000);
  try {
    const r = await fetch(API, { signal: aborter.signal, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const data = await r.json();
    const cache = { at: Date.now(), data };
    save(CACHE_KEY, cache);
    if (els) renderWeather(cache, false);
  } catch (e) {
    if (els) renderWeather(load(CACHE_KEY, null), true);
  } finally {
    clearTimeout(timeout);
  }
}

export default {
  id: 'clock',
  title: 'Clock',
  icon: '🕰️',
  fullscreen: true,

  mount(el) {
    loadStyle(new URL('./style.css', import.meta.url));
    els = {
      time: h('span', { class: 'clk-time' }),
      ampm: h('span', { class: 'clk-ampm' }),
      date: h('div', { class: 'clk-date' }),
      now: h('div', { class: 'clk-now' }),
      forecast: h('div', { class: 'clk-forecast' }),
      status: h('div', { class: 'clk-status' }),
    };
    el.appendChild(h('div', { class: 'clk' },
      h('div', { class: 'clk-left' },
        h('div', { class: 'clk-timewrap' }, els.time, els.ampm),
        els.date),
      els.now,
      els.forecast,
      els.status));

    tick();
    const cache = load(CACHE_KEY, null);
    renderWeather(cache, false);
    if (!cache || Date.now() - cache.at > REFRESH_MS) refresh();
    weatherTimer = setInterval(refresh, REFRESH_MS);
  },

  unmount() {
    clearTimeout(clockTimer);
    clearInterval(weatherTimer);
    if (aborter) aborter.abort();
    els = null;
  },
};
