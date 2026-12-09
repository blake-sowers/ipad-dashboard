// Auto-update: every 30 minutes, check whether index.html changed on the server
// (new deploy). If so, reload the next time the launcher is showing, so a running
// timer or slideshow is never interrupted. The reload waits ~11 minutes after
// the change is noticed, because GitHub Pages caches files for 10 minutes.

const CHECK_EVERY = 30 * 60 * 1000;
const CACHE_GRACE = 11 * 60 * 1000;
let baseline = null;
let reloadAfter = 0;

async function fingerprint() {
  const r = await fetch('index.html', { method: 'HEAD', cache: 'no-store' });
  return r.headers.get('etag') || r.headers.get('last-modified');
}

export function startUpdateChecks() {
  fingerprint().then((f) => { baseline = f; }).catch(() => {});
  setInterval(async () => {
    try {
      const f = await fingerprint();
      if (baseline && f && f !== baseline && !reloadAfter) reloadAfter = Date.now() + CACHE_GRACE;
    } catch (e) { /* offline: try again later */ }
  }, CHECK_EVERY);
}

// Called by the launcher (and periodically while it's showing).
export function reloadIfUpdated() {
  if (reloadAfter && Date.now() > reloadAfter) {
    location.reload();
    return true;
  }
  return false;
}
