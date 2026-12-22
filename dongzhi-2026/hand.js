// 按真实笔顺在雾上写字。笔画中线来自 Make Me a Hanzi（Arphic Public License）
const dict = new Map();
const files = {};
async function load(name) {
  return (files[name] ??= (async () => {
    const b = Uint8Array.from(atob((await import(`./strokes-${name}.js`)).default), (c) =>
      c.charCodeAt(0),
    );
    let i = 0;
    while (i < b.length) {
      const ch = String.fromCharCode(b[i] | (b[i + 1] << 8));
      const strokes = [];
      const n = b[i + 2];
      i += 3;
      for (let s = 0; s < n; s++) {
        const m = b[i++];
        const p = [];
        for (let j = 0; j < m; j++, i += 2) p.push([b[i] / 255, b[i + 1] / 255]);
        strokes.push(p);
      }
      dict.set(ch, strokes);
    }
  })());
}
const han = (c) => c >= '\u4e00' && c <= '\u9fff';
const ring = Array.from({ length: 9 }, (_, i) => [
  0.24 + Math.cos(i * 0.8) * 0.07,
  0.78 + Math.sin(i * 0.8) * 0.07,
]);
const MARKS = {
  '，': [
    [
      [0.22, 0.74],
      [0.28, 0.8],
      [0.2, 0.93],
    ],
  ],
  '。': [ring],
  '、': [
    [
      [0.18, 0.72],
      [0.3, 0.86],
    ],
  ],
  '！': [
    [
      [0.3, 0.12],
      [0.27, 0.62],
    ],
    [
      [0.26, 0.84],
      [0.27, 0.85],
    ],
  ],
  '？': [
    [
      [0.14, 0.28],
      [0.24, 0.13],
      [0.42, 0.2],
      [0.4, 0.38],
      [0.28, 0.5],
      [0.27, 0.64],
    ],
    [
      [0.27, 0.84],
      [0.28, 0.85],
    ],
  ],
  '~': [
    [
      [0.05, 0.55],
      [0.22, 0.42],
      [0.42, 0.56],
      [0.6, 0.44],
    ],
  ],
  '…': [
    [
      [0.15, 0.6],
      [0.16, 0.6],
    ],
    [
      [0.45, 0.6],
      [0.46, 0.6],
    ],
    [
      [0.75, 0.6],
      [0.76, 0.6],
    ],
  ],
};
Object.assign(MARKS, {
  ',': MARKS['，'],
  '.': MARKS['。'],
  '!': MARKS['！'],
  '?': MARKS['？'],
  '～': MARKS['~'],
});

/** 需要的字都备齐；生僻字才去取第二份 */
export async function prepare(text) {
  try {
    await load('common');
    if ([...text].some((c) => han(c) && !dict.has(c))) await load('rare');
  } catch {
    /* 取不到就用字体代写 */
  }
}

const narrow = (c) => (MARKS[c] ? 0.55 : /[\x20-\x7e]/.test(c) ? 0.56 : 1);
const width = (s) => [...s].reduce((n, c) => n + narrow(c), 0);
function wrap(s, max) {
  const out = [];
  // 先按标点断句，再按长度折行
  for (const part of s.match(/[^，。！？、,!?]+[，。！？、,!?~～…]*|./gu) || []) {
    const last = out[out.length - 1];
    if (last !== undefined && width(last + part) <= max) out[out.length - 1] += part;
    else {
      let row = '';
      for (const c of part) {
        if (width(row + c) > max + (MARKS[c] ? 0.6 : 0)) {
          out.push(row);
          row = '';
        }
        row += c;
      }
      out.push(row);
    }
  }
  return out;
}

/** 排好整面窗，返回逐笔的书写计划 */
export function compose(note, W, H) {
  const tall = W < H;
  const max = tall ? 6.2 : 11;
  const rows = [];
  if (note.to) rows.push({ s: note.to + '，', k: 1 });
  rows.push({ s: '冬至快乐', k: 1.42 });
  for (const s of wrap(note.msg, max)) rows.push({ s, k: 0.94 });
  if (note.from) rows.push({ s: note.from, k: 0.88, right: true });
  const wide = Math.max(...rows.map((r) => width(r.s) * r.k));
  const high = rows.reduce((n, r) => n + r.k * 1.3, 0);
  const size = Math.min(
    (W * (tall ? 0.84 : 0.7)) / wide,
    (H * (tall ? 0.62 : 0.72)) / high,
    tall ? W * 0.16 : H * 0.15,
  );
  const x0 = (W - wide * size) / 2;
  let y = (H * (tall ? 0.94 : 0.94) - high * size) / 2;
  const plan = [];
  const R = (n) => (Math.random() - 0.5) * n;
  for (const r of rows) {
    const s = size * r.k;
    let x = r.right
      ? x0 + wide * size - width(r.s) * s
      : x0 + (r.k === 1 ? 0 : (wide * size - width(r.s) * s) * 0.28);
    for (const c of r.s) {
      const q = s * (0.92 + R(0.07));
      const rot = R(0.09);
      const ox = x + s * 0.04;
      const oy = y + R(s * 0.07);
      const strokes = dict.get(c) || MARKS[c];
      if (strokes) {
        for (const st of strokes) {
          plan.push({
            w: s * 0.088,
            p: st.map(([a, b]) => [
              ox + ((a - 0.5) * Math.cos(rot) - (b - 0.5) * Math.sin(rot) + 0.5) * q,
              oy + ((a - 0.5) * Math.sin(rot) + (b - 0.5) * Math.cos(rot) + 0.5) * q,
            ]),
          });
        }
      } else if (c.trim()) plan.push({ glyph: c, x: ox, y: oy, s: q });
      x += narrow(c) * s;
    }
    y += s * 1.3;
  }
  return plan;
}

/** 把折线磨圆 */
export function smooth(p) {
  if (p.length < 3) return p;
  const out = [p[0]];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
    for (let k = 1; k <= 5; k++) {
      const t = k / 5;
      out.push(
        [0, 1].map(
          (j) =>
            0.5 *
            (2 * b[j] +
              (c[j] - a[j]) * t * 0.8 +
              (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t * 0.8 +
              (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t ** 3 * 0.8 +
              (c[j] - b[j]) * 2 * t * 0.2),
        ),
      );
    }
  }
  out[out.length - 1] = p[p.length - 1];
  return out;
}
