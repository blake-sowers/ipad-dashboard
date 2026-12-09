// Alarm sounds generated with Web Audio, so there's no sound file to load.
// iOS only allows audio after a user tap: app.js calls unlockAudio() on the first touch.

let ctx = null;
let alarmTimer = null;

function getCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

export function unlockAudio() {
  const c = getCtx();
  if (!c) return;
  if (c.state === 'suspended') c.resume();
  // Playing a one-sample silent buffer inside the gesture fully unlocks iOS audio.
  const buf = c.createBuffer(1, 1, 22050);
  const src = c.createBufferSource();
  src.buffer = buf;
  src.connect(c.destination);
  src.start(0);
}

function beep(c, t, dur, freq) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'square';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.7, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

// Loud repeating "beep-beep-beep ... beep-beep-beep" until stopAlarm().
export function startAlarm() {
  const c = getCtx();
  if (!c || alarmTimer) return;
  if (c.state === 'suspended') c.resume();
  const burst = () => {
    const t0 = c.currentTime + 0.02;
    for (let i = 0; i < 4; i++) beep(c, t0 + i * 0.22, 0.15, i % 2 ? 1046 : 880);
  };
  burst();
  alarmTimer = setInterval(burst, 1400);
}

export function stopAlarm() {
  clearInterval(alarmTimer);
  alarmTimer = null;
}

export function chime() {
  const c = getCtx();
  if (!c) return;
  const t0 = c.currentTime + 0.02;
  beep(c, t0, 0.2, 660);
  beep(c, t0 + 0.25, 0.3, 880);
}
