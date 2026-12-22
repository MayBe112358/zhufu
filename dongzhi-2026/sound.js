// 声音现场合成：小琴、开灯、手指擦玻璃、锅里的咕嘟
let ac;
let out;
let rub;
const mid = (m) => 440 * 2 ** ((m - 69) / 12);
function key(m, when, vol, len = 3.2) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(vol, when + 0.012);
  g.gain.exponentialRampToValueAtTime(vol * 0.35, when + 0.5);
  g.gain.exponentialRampToValueAtTime(0.0001, when + len);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1900, when);
  lp.frequency.exponentialRampToValueAtTime(500, when + 1.4);
  for (const [k, a] of [
    [1, 1],
    [2.002, 0.32],
    [3.01, 0.1],
    [0.999, 0.5],
  ]) {
    const o = ac.createOscillator();
    const v = ac.createGain();
    o.frequency.value = mid(m) * k;
    v.gain.value = a;
    o.connect(v).connect(lp);
    o.start(when);
    o.stop(when + len + 0.1);
  }
  lp.connect(g).connect(out);
}
// 自拟小调子：F 大调，四小节一转。[和弦], [[拍, 音]…]
const BARS = [
  [
    [41, 53, 57, 60],
    [
      [0, 72],
      [1.5, 69],
      [2, 67],
      [3, 69],
    ],
  ],
  [
    [38, 53, 57, 62],
    [
      [0, 65],
      [1, 67],
      [2, 69],
    ],
  ],
  [
    [46, 53, 58, 62],
    [
      [0, 74],
      [1.5, 72],
      [2, 69],
      [3, 67],
    ],
  ],
  [
    [36, 52, 55, 60],
    [
      [0, 67],
      [1, 69],
      [2, 64],
    ],
  ],
  [
    [41, 53, 57, 60],
    [
      [0, 69],
      [1, 72],
      [2, 77],
    ],
  ],
  [
    [38, 53, 57, 62],
    [
      [0, 76],
      [0.5, 74],
      [1.5, 72],
      [3, 69],
    ],
  ],
  [
    [46, 53, 58, 62],
    [
      [0, 70],
      [1, 69],
      [2, 67],
      [3, 65],
    ],
  ],
  [[41, 53, 57, 60], [[0, 65]]],
];
let bar = 0;
let next = 0;
function band() {
  const beat = 0.74;
  while (next < ac.currentTime + 1.2) {
    const [ch, mel] = BARS[bar++ % BARS.length];
    ch.forEach((m, i) => key(m, next + i * beat * 0.5, i ? 0.05 : 0.085, 3.6));
    if (bar > 2) mel.forEach(([b, m]) => key(m, next + b * beat + Math.random() * 0.012, 0.13));
    next += beat * 4;
  }
}
const noise = (len, shape) => {
  const n = Math.floor(ac.sampleRate * len);
  const b = ac.createBuffer(1, n, ac.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (shape ? shape(i / n) : 1);
  const s = ac.createBufferSource();
  s.buffer = b;
  return s;
};
export const sound = {
  on: true,
  start() {
    if (ac) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    out = ac.createGain();
    out.gain.value = this.on ? 0.9 : 0;
    out.connect(ac.destination);
    // 手指在玻璃上的吱吱声，音量跟着手速走
    const s = noise(2);
    s.loop = true;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2300;
    f.Q.value = 9;
    const g = ac.createGain();
    g.gain.value = 0;
    s.connect(f).connect(g).connect(out);
    s.start();
    rub = { f, g };
    next = ac.currentTime + 1.6;
    setInterval(() => ac.state === 'running' && band(), 300);
    const pot = () => {
      if (ac.state === 'running') {
        const t = ac.currentTime;
        const o = ac.createOscillator();
        const v = ac.createGain();
        const q = 130 + Math.random() * 150;
        o.frequency.setValueAtTime(q, t);
        o.frequency.exponentialRampToValueAtTime(q * 1.9, t + 0.07);
        v.gain.setValueAtTime(0.03 * Math.random(), t);
        v.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
        o.connect(v).connect(out);
        o.start(t);
        o.stop(t + 0.1);
      }
      setTimeout(pot, 60 + Math.random() * 260);
    };
    pot();
  },
  click() {
    if (!ac) return;
    const s = noise(0.03, (t) => (1 - t) ** 6);
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1500;
    s.connect(f).connect(out);
    s.start();
  },
  rub(speed) {
    if (!rub) return;
    const t = ac.currentTime;
    rub.g.gain.setTargetAtTime(Math.min(0.1, speed * 0.00011), t, 0.03);
    rub.f.frequency.setTargetAtTime(1700 + Math.min(1500, speed * 1.1), t, 0.05);
  },
  toggle() {
    this.on = !this.on;
    if (ac) out.gain.setTargetAtTime(this.on ? 0.9 : 0, ac.currentTime, 0.1);
    return this.on;
  },
  hidden(h) {
    if (ac) h ? ac.suspend() : ac.resume();
  },
};
