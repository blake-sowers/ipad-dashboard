# iPad Dashboard

An always-on dashboard for an old iPad mini 4 (iPadOS 15). It's a static web app made of plain HTML, CSS and JS: no build step, no framework. The launcher is a grid of tiles, and each tile opens one self-contained module.

## Run it locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. ES modules don't load from `file://`, so a local server is required.

## Layout

```
index.html            entry point and Home Screen meta tags
core/                 app shell: router, launcher, settings, storage, alerts, audio, update check
modules/registry.js   the list of enabled modules (tile order = list order)
modules/<name>/       one folder per module: module.js (+ optional style.css)
photos/               slideshow images and photos.json
icons/                apple-touch-icon.png
```

Routes: `#/` launcher, `#/settings` settings (hold anywhere on the launcher), `#/<module id>` a module.

## Adding a module

1. Create `modules/<name>/module.js`:

   ```js
   import { h, loadStyle } from '../../core/dom.js';

   let timer = null;

   export default {
     id: 'hello',          // used in the URL: #/hello
     title: 'Hello',
     icon: '👋',           // an emoji is fine
     fullscreen: false,    // true = no top bar, floating Home button instead

     // Optional. Runs once at startup, for work that must run app-wide
     // (the timers module uses it so alarms fire from any screen).
     init(ctx) {},

     mount(el, ctx) {
       loadStyle(new URL('./style.css', import.meta.url)); // optional
       const out = h('div', { class: 'hello' }, 'Hi');
       el.appendChild(out);
       timer = setInterval(() => { /* update */ }, 1000);
     },

     unmount() {
       clearInterval(timer); // ALWAYS clean up intervals, timeouts and listeners
     },
   };
   ```

2. Add one import and one entry in `modules/registry.js`.

To delete a module, remove its line from the registry and delete its folder.

`ctx` gives modules `storage` (`load`/`save`, safe localStorage), `alerts.show({ title, message })` (full-screen alarm overlay), `audio` and `go('#/…')`.

Rules of thumb for the A8 chip and Safari 15:
- Redraw as little as possible. A clock that shows minutes should update once a minute, not every frame.
- Modules are unmounted when the screen turns off or the app goes to the background, and mounted again when it comes back, so nothing runs while hidden.
- Don't use CSS nesting, container queries, `dvh`/`svh`, `structuredClone`, `Array.prototype.at`, `crypto.randomUUID` or `Object.hasOwn` (they need iPadOS 15.4 or later).
- Keep touch targets at least 64px (`.btn`, `.btn-big`, `.btn-huge` in `core/styles.css`).
- There are no dev tools on the iPad: uncaught errors show as a red strip at the bottom of the screen. Tap it to dismiss.

## Modules

- **Clock:** large clock, date, current conditions and a 5-day forecast from [Open-Meteo](https://open-meteo.com) (no API key). Location and units are constants at the top of `modules/clock/module.js`. Weather refreshes every 15 minutes while the clock is showing and is cached, so it shows instantly.
- **Timers:** one tap on a quick button (1 min to 1 hr) starts a timer, and **+ Custom** makes a named timer. Timers keep running while you look at other modules, and the alarm overlay appears wherever you are. A timer that ends while the app is closed alerts when you reopen it.
- **Photos:** a crossfading slideshow. Put images in `photos/` and list them in `photos/photos.json` (full URLs work too). Tap left/right for previous/next and the middle to switch between Fit and Fill. Resize photos to about 2048px on the long side first: big originals are slow on the A8.

> **Privacy:** anything in `photos/` is public if the site is hosted publicly (for example GitHub Pages on a free account). Keep personal photos out of the repo, or use a private host.

## iPad setup

1. **Settings → Display & Brightness → Auto-Lock → Never.** iPadOS 15 has no wake-lock API, so this is what keeps the screen on.
2. In Safari, open the dashboard URL, tap **Share → Add to Home Screen**, then always open it from that icon. It runs full-screen with no Safari bars.
3. Tap the screen once after opening. iOS only allows sound after a tap, so the first tap unlocks the timer alarm. Use **Settings → Test** (hold the launcher to get there) to check the volume.
4. Optional, for a kiosk: **Settings → Accessibility → Guided Access** → on, set a passcode. Open the dashboard and triple-click the Home button to lock the iPad to it. While you're there, set Guided Access's Display Auto-Lock to Never too.
5. Keep it plugged in. Consider Settings → Battery for optimized charging, and dim the brightness at night.

## Updates

Deploys go to the same URL. The app checks for a new version every 30 minutes and reloads itself the next time the launcher is showing (about 10 minutes after the deploy is noticed, to get past the host's cache). To update right away, use **Settings → Reload**.
