// The Screen Wake Lock API only exists on iPadOS 16.4+, so on the iPad mini 4
// (iPadOS 15) this is a no-op and the real fix is Settings → Display → Auto-Lock → Never.
// It's kept so the app does the right thing on newer devices or desktop browsers.

let lock = null;

export function wakeLockSupported() {
  return 'wakeLock' in navigator;
}

export async function keepAwake() {
  if (!wakeLockSupported() || lock) return !!lock;
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => { lock = null; });
    return true;
  } catch (e) {
    return false;
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') keepAwake();
});
