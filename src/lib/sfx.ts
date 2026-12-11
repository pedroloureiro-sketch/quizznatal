/** Efeitos sonoros originais sintetizados em tempo real (WebAudio) — sem ficheiros externos */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let volume = 0.7;
let enabled = true;

export function unlockAudio() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx.state === 'running';
}
export const audioReady = () => !!ctx && ctx.state === 'running';
export function setSfx(opts: { enabled?: boolean; volume?: number }) {
  if (opts.enabled !== undefined) enabled = opts.enabled;
  if (opts.volume !== undefined) volume = opts.volume;
  if (master) master.gain.value = volume;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'square', gain = 0.2, slideTo?: number) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}
function noise(start: number, dur: number, gain = 0.15, hp = 1200) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + start;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = hp;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
}
const notes = (seq: Array<[number, number, number]>, type: OscillatorType = 'square', gain = 0.16) =>
  seq.forEach(([f, s, d]) => tone(f, s, d, type, gain));

const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, A4 = 440, F5 = 698.46, D5 = 587.33, B4 = 493.88;

export function play(kind: string) {
  if (!enabled || !ctx || !master) return;
  switch (kind) {
    case 'dice':
      for (let i = 0; i < 14; i++) noise(i * 0.12 + Math.random() * 0.04, 0.05, 0.18, 2500);
      tone(180, 0, 1.6, 'triangle', 0.08, 90);
      break;
    case 'diceResult':
      notes([[G5, 0, 0.1], [C6, 0.1, 0.35]]);
      break;
    case 'step':
      tone(880 + Math.random() * 80, 0, 0.08, 'square', 0.12);
      break;
    case 'turn':
      notes([[E5, 0, 0.12], [G5, 0.12, 0.12], [C6, 0.24, 0.3]], 'triangle', 0.2);
      break;
    case 'challenge':
      tone(220, 0, 0.5, 'sawtooth', 0.12, 880);
      notes([[C5, 0.45, 0.12], [E5, 0.57, 0.12], [G5, 0.69, 0.3]], 'square', 0.14);
      break;
    case 'go':
      notes([[C5, 0, 0.15], [C6, 0.15, 0.45]], 'sawtooth', 0.16);
      noise(0, 0.25, 0.1, 4000);
      break;
    case 'tick':
      tone(1500, 0, 0.05, 'square', 0.1);
      break;
    case 'timeup':
      tone(300, 0, 0.7, 'sawtooth', 0.2, 120);
      break;
    case 'answer':
      tone(600, 0, 0.09, 'sine', 0.2, 1200);
      break;
    case 'correct':
      notes([[C5, 0, 0.1], [E5, 0.09, 0.1], [G5, 0.18, 0.1], [C6, 0.27, 0.5]], 'square', 0.15);
      notes([[E5, 0.27, 0.5]], 'triangle', 0.12);
      break;
    case 'wrong':
      tone(160, 0, 0.35, 'sawtooth', 0.2);
      tone(120, 0.32, 0.55, 'sawtooth', 0.2);
      break;
    case 'surprise':
      tone(200, 0, 1.2, 'sawtooth', 0.1, 1600);
      for (let i = 0; i < 10; i++) tone(1200 + Math.random() * 1600, 0.6 + i * 0.08, 0.12, 'sine', 0.1);
      break;
    case 'bonus':
      notes([[B4, 0, 0.08], [E5 * 1.5, 0.08, 0.4]], 'square', 0.15);
      break;
    case 'draw':
      for (let i = 0; i < 24; i++) noise(i * 0.07, 0.06, 0.06 + i * 0.005, 300);
      break;
    case 'finish':
    case 'fanfare': {
      const seq: Array<[number, number, number]> = [[C5, 0, 0.15], [C5, 0.15, 0.15], [C5, 0.3, 0.15], [C5, 0.45, 0.4], [A4 * 1.5, 0.85, 0.35], [B4 * 1.25, 1.2, 0.35], [C6, 1.55, 0.9]];
      notes(seq, 'square', 0.14);
      notes(seq.map(([f, s, d]) => [f / 2, s, d]), 'triangle', 0.12);
      if (kind === 'fanfare') for (let i = 0; i < 8; i++) noise(1.5 + i * 0.1, 0.3, 0.05, 6000);
      break;
    }
    case 'start':
      notes([[C5, 0, 0.2], [C5, 0.5, 0.2], [C5, 1, 0.2], [C6, 1.5, 0.6]], 'square', 0.18);
      break;
    case 'join':
      notes([[D5, 0, 0.08], [F5, 0.08, 0.15]], 'triangle', 0.14);
      break;
  }
}
