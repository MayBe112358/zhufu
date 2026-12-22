import { createGlass } from './glass.js';
import { compose, prepare, smooth } from './hand.js';
import { sound } from './sound.js';

const $ = (s) => document.querySelector(s);
const body = document.body;
const canvas = $('#view');
const query = new URLSearchParams(location.search);
const manual = query.has('manual');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const clip = (s, n) => [...(s || '').replace(/\s+/g, ' ').trim()].slice(0, n).join('');
const DEFAULT = '天冷了，快回来吃饺子';
const read = (get) => ({
  to: clip(get('to'), 6),
  from: clip(get('from'), 6),
  msg: clip(get('msg'), 24) || DEFAULT,
});
let note = read((k) => query.get(k));

body.className = 'load';
const glass = createGlass(canvas);
if (!glass) {
  body.className = 'cold';
  $('#cold-line').textContent = `${note.to ? note.to + '，' : ''}冬至快乐。${note.msg}`;
  $('#lamp').hidden = true;
  throw new Error('WebGL2 unavailable');
}

// 盘子在两张图里的位置（中心 x、饺子堆的 y、宽），蒸汽从这里起
const ROOMS = {
  wide: { src: 'room-wide.jpg', at: [0.47, 0.52, 0.2] },
  tall: { src: 'room-tall.jpg', at: [0.5, 0.62, 0.42] },
};
let W = 1;
let H = 1;
let kind = '';
let mode = 'load';
let mine = false;
let now = 0;
let lit = 0; // 开灯后的秒数
let fog = 1;
let plan = [];
let pen = null; // 正在写的一笔
let rest = 0;
let hurry = 1;
let speed = 0;
let beads = [];
const eye = { x: 0, y: 0, tx: 0, ty: 0 };
const cells = new Set();

const go = (m) => {
  mode = m;
  body.className = m;
};
const image = (src) =>
  new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = src;
  });
async function room() {
  const k = innerWidth / innerHeight < 0.85 ? 'tall' : 'wide';
  if (k === kind) return;
  kind = k;
  const img = await image(ROOMS[k].src);
  if (kind === k) glass.setRoom(img);
}
let dpr = Math.min(devicePixelRatio || 1, 2);
function size() {
  W = innerWidth;
  H = innerHeight;
  glass.resize(W, H, Math.min(dpr, 2200 / Math.max(W, H)));
}

// —— 水珠 ——
const drip = (x, y, r) =>
  beads.length < 110 && beads.push({ x, y, r, v: 0, go: 0, hold: Math.random() * 1.6 });
function dew() {
  beads = [];
  const u = Math.min(W, H);
  for (let i = 0; i < 34; i++)
    beads.push({
      x: Math.random() * W,
      y: Math.random() * H,
      r: u * (0.0035 + Math.random() ** 3 * 0.009),
      v: 0,
      go: 0,
      hold: 3 + Math.random() * 60,
    });
}
function flow(dt) {
  for (const d of beads) {
    d.hold -= dt;
    if (d.hold > 0) continue;
    // 走走停停，越走越小
    if (d.go <= 0) {
      d.go = 0.2 + Math.random() * 0.7;
      d.to = H * (0.02 + Math.random() * 0.22);
    }
    d.go -= dt;
    d.v += (d.to - d.v) * Math.min(1, dt * 6);
    const y = d.y + d.v * dt;
    const x = d.x + Math.sin(d.y * 0.06 + d.r * 9) * d.v * dt * 0.12;
    glass.line(d.x, d.y, x, y, d.r * 1.25);
    if (Math.random() < dt * d.v * 0.03 && beads.length < 110)
      beads.push({
        x: d.x + (Math.random() - 0.5) * d.r,
        y: d.y - d.r,
        r: d.r * (0.2 + Math.random() * 0.22),
        v: 0,
        go: 0,
        hold: 99,
      });
    d.x = x;
    d.y = y;
    d.r *= 1 - dt * 0.13;
    if (d.go <= 0) d.hold = Math.random() * 1.3;
  }
  beads = beads.filter((d) => d.y < H + 20 && d.r > 0.8);
}

// —— 写字 ——
function begin() {
  plan = compose(note, W, H);
  pen = null;
  rest = 0.9;
  hurry = 1;
  cells.clear();
  $('#read').textContent = `${note.to ? note.to + '，' : ''}冬至快乐。${note.msg} ${note.from}`;
  go('hand');
}
function hand(dt) {
  dt *= hurry;
  speed = 0;
  while (dt > 0) {
    if (rest > 0) {
      const t = Math.min(rest, dt);
      rest -= t;
      dt -= t;
      continue;
    }
    if (!pen) {
      const s = plan.shift();
      if (!s) {
        go(mine ? 'mine' : 'wipe');
        return;
      }
      if (s.glyph) {
        glass.mask.font = `600 ${s.s * 0.9}px 'Xiao Kai', sans-serif`;
        glass.mask.textBaseline = 'top';
        glass.mask.lineWidth = s.s * 0.05;
        glass.mask.fillText(s.glyph, s.x, s.y);
        glass.mask.strokeText(s.glyph, s.x, s.y);
        glass.touch();
        rest = 0.2;
        continue;
      }
      pen = { p: smooth(s.p), w: s.w, i: 0 };
      glass.line(...pen.p[0], ...pen.p[0], pen.w);
    }
    const [a, b] = [pen.p[pen.i], pen.p[pen.i + 1]];
    if (!b) {
      const e = pen.p[pen.p.length - 1];
      if (Math.random() < 0.16)
        drip(e[0], e[1] + pen.w * 0.3, pen.w * (0.24 + Math.random() * 0.2));
      pen = null;
      rest = 0.07;
      continue;
    }
    const v = pen.w * 64; // 每秒走的距离，跟字的大小走
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const go_ = Math.min(l, v * dt);
    const t = l ? go_ / l : 1;
    const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    glass.line(...a, ...q, pen.w * (0.92 + 0.16 * Math.sin(pen.i * 1.7)));
    speed = 420;
    dt -= go_ / v + 1e-5;
    if (go_ >= l) pen.i++;
    else pen.p[pen.i] = q;
  }
}

// —— 擦窗 ——
let last = null;
function rub(x, y) {
  const w = Math.min(W, H) * (W < H ? 0.2 : 0.16);
  const p = last || [x, y];
  glass.line(p[0], p[1], x, y, w);
  const d = Math.hypot(x - p[0], y - p[1]);
  speed = d * 60;
  if (Math.random() < d * 0.0035)
    drip(x + (Math.random() - 0.5) * w, y + w * 0.5, w * (0.035 + Math.random() * 0.04));
  const n = Math.ceil(d / (w * 0.3)) + 1;
  for (let i = 0; i <= n; i++) {
    const cx = p[0] + ((x - p[0]) * i) / n;
    const cy = p[1] + ((y - p[1]) * i) / n;
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        cells.add(
          Math.floor(((cx + a * w * 0.33) / W) * 20) * 100 +
            Math.floor(((cy + b * w * 0.33) / H) * 20),
        );
  }
  last = [x, y];
  if (mode === 'wipe' && cells.size > 400 * 0.4) warm();
}
function warm() {
  $('#wish').textContent = note.to ? `${note.to}，冬至快乐` : '冬至快乐';
  $('#words').textContent = note.msg;
  $('#sign').textContent = note.from;
  $('#sign').hidden = !note.from;
  go('warm');
}
/** 重新起雾，再写一遍 */
async function rewrite() {
  await prepare(note.to + note.msg + note.from);
  go('hand');
  plan = [];
  rest = 9;
  const from = fog;
  const t0 = now;
  const fogUp = () => {
    fog = clamp(from + (now - t0) / 1.3);
    if (fog < 1) return requestAnimationFrame(fogUp);
    begin();
  };
  glass.wipe();
  dew();
  if (manual) {
    fog = 1;
    begin();
  } else fogUp();
}

function frame(dt) {
  now += dt;
  if (mode !== 'load' && mode !== 'cold') lit += dt;
  if (mode === 'hand') hand(dt);
  if (mode === 'warm') fog = Math.max(0, fog - dt * 0.42);
  if (mode !== 'cold') flow(dt);
  sound.rub(speed);
  if (mode !== 'hand') speed *= 0.7;
  eye.x += (eye.tx - eye.x) * Math.min(1, dt * 3);
  eye.y += (eye.ty - eye.y) * Math.min(1, dt * 3);
  // 灯丝先闪两下再亮稳
  let light =
    lit <= 0
      ? 0
      : lit < 0.12
        ? 0.5
        : lit < 0.22
          ? 0.12
          : lit < 0.32
            ? 0.6
            : lit < 0.42
              ? 0.3
              : clamp(0.55 + (lit - 0.42) * 0.7);
  light *= 1 + 0.012 * Math.sin(now * 7.3) * Math.sin(now * 3.1);
  glass.draw(
    {
      now,
      light,
      fog,
      eye: [eye.x, eye.y],
      steam: 1,
      snow: 1 - 0.55 * clamp(lit / 3),
      at: ROOMS[kind].at,
    },
    beads,
  );
}

$('#lamp').onclick = () => {
  if (mode !== 'cold') return;
  sound.start();
  sound.click();
  begin();
};
canvas.addEventListener('pointerdown', (e) => {
  if (mode === 'hand') hurry = 3.2; // 等不及就写快些
  if (mode !== 'wipe') return;
  last = null;
  rub(e.clientX, e.clientY);
});
addEventListener('pointermove', (e) => {
  eye.tx = (e.clientX / W) * 2 - 1;
  eye.ty = (e.clientY / H) * 2 - 1;
  if (mode === 'wipe' && last && (e.buttons || e.pointerType === 'touch'))
    rub(e.clientX, e.clientY);
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => (last = null));

const fill = () => {
  for (const k of ['to', 'from']) $('#' + k).value = mine ? note[k] : '';
  $('#msg').value = mine && note.msg !== DEFAULT ? note.msg : '';
  $('#pen').showModal();
};
$('#write').onclick = $('#edit').onclick = fill;
$('#again').onclick = () => {
  mine = false;
  rewrite();
};
$('#pen-form').onsubmit = () => {
  note = read((k) => $('#' + k).value);
  mine = true;
  rewrite();
};
for (const b of document.querySelectorAll('[data-close]'))
  b.onclick = () => b.closest('dialog').close();

let toastT;
function toast(s) {
  $('#toast').textContent = s;
  $('#toast').classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => $('#toast').classList.remove('on'), 3400);
}
$('#save').onclick = () => {
  frame(0.001); // 先画一帧，紧接着取图
  const url = canvas.toDataURL('image/jpeg', 0.92);
  $('#shot').src = $('#down').href = url;
  $('#photo').showModal();
};
$('#copy').hidden = $('#down').hidden = window.top !== window; // 嵌在别处时，地址不是能送人的
$('#copy').onclick = async () => {
  const q = new URLSearchParams(Object.entries(note).filter(([, v]) => v));
  const link = `${location.origin}${location.pathname}?${q}`;
  try {
    await navigator.clipboard.writeText(link);
    toast('链接已复制，发给他们就行');
  } catch {
    history.replaceState(null, '', link);
    toast('复制网址栏里的链接，就能送人');
  }
};
$('#sound').onclick = (e) => {
  e.target.textContent = sound.toggle() ? '静音' : '开声音';
};
document.addEventListener('visibilitychange', () => sound.hidden(document.hidden));
addEventListener('resize', () => {
  size();
  room();
  // 写好的字跟着窗子重排
  if (mode === 'hand' || mode === 'wipe' || mode === 'mine') {
    glass.wipe();
    begin();
    hurry = 60;
  }
});

(async () => {
  size();
  await Promise.all([room(), prepare(note.to + note.msg + note.from + '冬至快乐')]);
  dew();
  if (note.to) $('#cold-line').textContent = `${note.to}，外面冷，有人给你留了灯`;
  go('cold');
  if (manual) {
    window.__win = {
      frame,
      open: () => $('#lamp').click(),
      write: () => {
        hurry = 8;
        for (let i = 0; i < 900 && mode === 'hand'; i++) {
          hand(0.05);
          flow(0.02);
        }
        lit = 9;
      },
      rub: (pts) => {
        last = null;
        pts.forEach(([x, y]) => rub(x * W, y * H));
        last = null;
      },
      warm: () => {
        warm();
        fog = 0;
      },
    };
    return;
  }
  let prev = performance.now();
  let slow = 0;
  const loop = (t) => {
    const raw = (t - prev) / 1000;
    prev = t;
    if (!document.hidden) {
      frame(clamp(raw, 0.001, 0.06));
      slow = raw > 0.03 && raw < 0.4 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 40 && dpr > 0.8) {
        dpr = Math.max(0.8, Math.min(dpr, 2200 / Math.max(W, H)) * 0.8);
        slow = 0;
        glass.resize(W, H, dpr);
      }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})();
