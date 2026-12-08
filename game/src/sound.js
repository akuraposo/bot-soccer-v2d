// Tiny synthesised sounds via WebAudio — no audio files, no network.
// Everything is created lazily on the first user gesture, so a silent
// screenshot run never touches the audio device.

let audioContext = null;

function context() {
  if (audioContext) return audioContext;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audioContext = new Ctor();
  } catch {
    return null;
  }
  return audioContext;
}

function tone(frequency, duration, type, gainValue, when = 0) {
  const ctx = context();
  if (!ctx) return;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(gainValue, ctx.currentTime + when);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(ctx.currentTime + when);
  oscillator.stop(ctx.currentTime + when + duration);
}

function noiseBurst(duration, gainValue) {
  const ctx = context();
  if (!ctx) return;
  const length = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = gainValue;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start();
}

export const sound = {
  /** Unlock audio on a real gesture; screenshots never call this. */
  unlock() {
    const ctx = context();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  },
  kick() {
    tone(140, 0.09, 'sine', 0.25);
    noiseBurst(0.05, 0.12);
  },
  pass() {
    tone(220, 0.06, 'triangle', 0.12);
  },
  whistle(long = false) {
    tone(2350, long ? 0.5 : 0.18, 'square', 0.08);
    tone(2350, long ? 0.5 : 0.18, 'square', 0.08, long ? 0.55 : 0.22);
    if (long) tone(2350, 0.6, 'square', 0.08, 1.1);
  },
  goalCheer() {
    noiseBurst(1.4, 0.3);
    tone(523, 0.5, 'triangle', 0.1);
    tone(659, 0.5, 'triangle', 0.1, 0.12);
    tone(784, 0.7, 'triangle', 0.12, 0.24);
  },
  click() {
    tone(660, 0.05, 'triangle', 0.08);
  },
};
