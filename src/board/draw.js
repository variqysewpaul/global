// A small pen for technical line drawings. No DOM in here: the same drawings feed the WebGL sheet (src/board/gl.js) and the still
// SVG files that the pages use without WebGL (scripts/build-plates.mjs).
//
// A drawing is a list of layers; each layer holds flat fills (drawn first) and lines (drawn over them). Every line belongs to a
// group: a group draws on in the order its lines were made, and can be moved, turned or scaled as one part (a gate, a wheel).
export const INK = 0;
export const PINK = 1;
export const GREY = 2;
export const PAPER = 3;

const TAU = Math.PI * 2;
export const LINE_STRIDE = 14; // x0 y0 x1 y1 width colour alpha dashOn dashOff group t0 t1 (share of the group drawn so far) run (length so far, for dashes) ridge
export const FILL_STRIDE = 6; // x y colour alpha group height
export const SHAPE_STRIDE = 12; // cx cy halfW halfH turn radius height bevel profile colour group mode

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const inside = (pts, x, y) => {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

// ear clipping, for simple polygons
function triangulate(pts) {
  const n = pts.length;
  if (n < 3) return [];
  let area = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) area += (pts[j][0] - pts[i][0]) * (pts[j][1] + pts[i][1]);
  const idx = pts.map((_, i) => i);
  if (area > 0) idx.reverse();
  const out = [];
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let guard = 0;
  while (idx.length > 3 && guard++ < 4000) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const a = pts[idx[(i + idx.length - 1) % idx.length]];
      const b = pts[idx[i]];
      const c = pts[idx[(i + 1) % idx.length]];
      if (cross(a, b, c) >= 0) continue;
      let ear = true;
      for (const k of idx) {
        const q = pts[k];
        if (q === a || q === b || q === c) continue;
        if (cross(a, b, q) <= 0 && cross(b, c, q) <= 0 && cross(c, a, q) <= 0) {
          ear = false;
          break;
        }
      }
      if (!ear) continue;
      out.push(a, b, c);
      idx.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) out.push(pts[idx[0]], pts[idx[1]], pts[idx[2]]);
  return out;
}

/* ------------------------------------------------------------------ the lettering: one stroke per line, like a plotter's */
const GLYPHS = {
  A: '0,6 0,2 2,0 4,2 4,6;0,4 4,4',
  B: '0,6 0,0 3,0 4,1 4,2 3,3 0,3;3,3 4,4 4,5 3,6 0,6',
  C: '4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5',
  D: '0,6 0,0 3,0 4,1 4,5 3,6 0,6',
  E: '4,0 0,0 0,6 4,6;0,3 3,3',
  F: '4,0 0,0 0,6;0,3 3,3',
  G: '4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5 4,3 2,3',
  H: '0,0 0,6;4,0 4,6;0,3 4,3',
  I: '2,0 2,6;1,0 3,0;1,6 3,6',
  J: '4,0 4,5 3,6 1,6 0,5',
  K: '0,0 0,6;4,0 0,3 4,6',
  L: '0,0 0,6 4,6',
  M: '0,6 0,0 2,3 4,0 4,6',
  N: '0,6 0,0 4,6 4,0',
  O: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0',
  P: '0,6 0,0 3,0 4,1 4,2 3,3 0,3',
  Q: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0;2.5,4.5 4,6',
  R: '0,6 0,0 3,0 4,1 4,2 3,3 0,3;2,3 4,6',
  S: '4,1 3,0 1,0 0,1 0,2 1,3 3,3 4,4 4,5 3,6 1,6 0,5',
  T: '0,0 4,0;2,0 2,6',
  U: '0,0 0,5 1,6 3,6 4,5 4,0',
  V: '0,0 2,6 4,0',
  W: '0,0 1,6 2,3 3,6 4,0',
  X: '0,0 4,6;4,0 0,6',
  Y: '0,0 2,3 4,0;2,3 2,6',
  Z: '0,0 4,0 0,6 4,6',
  0: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0;1,4.6 3,1.4',
  1: '1,1 2,0 2,6;1,6 3,6',
  2: '0,1 1,0 3,0 4,1 4,2 0,6 4,6',
  3: '0,1 1,0 3,0 4,1 4,2 3,3 1.5,3;3,3 4,4 4,5 3,6 1,6 0,5',
  4: '3,6 3,0 0,4 4,4',
  5: '4,0 0,0 0,2.6 3,2.6 4,3.6 4,5 3,6 1,6 0,5',
  6: '4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5 4,4 3,3 0,3',
  7: '0,0 4,0 1.5,6',
  8: '1,3 0,2 0,1 1,0 3,0 4,1 4,2 3,3 1,3 0,4 0,5 1,6 3,6 4,5 4,4 3,3',
  9: '0,5 1,6 3,6 4,5 4,1 3,0 1,0 0,1 0,2 1,3 4,3',
  '.': '1.7,5.4 2.3,5.4 2.3,6 1.7,6 1.7,5.4',
  ':': '1.7,1.6 2.3,1.6 2.3,2.2 1.7,2.2 1.7,1.6;1.7,4.6 2.3,4.6 2.3,5.2 1.7,5.2 1.7,4.6',
  '-': '0.8,3 3.2,3',
  '/': '0.4,6 3.6,0',
  '+': '2,1.4 2,4.6;0.4,3 3.6,3',
  '&': '4,6 1,2 1,1 2,0 3,1 0,4.4 1,6 2.2,6 4,3.6',
};
for (const k in GLYPHS) GLYPHS[k] = GLYPHS[k].split(';').map((s) => s.split(' ').map((q) => q.split(',').map(Number)));
const ADVANCE = 5.7;

// On the wall a line is not ink but a ridge or a groove. Unless a style says otherwise (r), outlines stand up, detail stands up
// a little, hairlines and hatching are cut in, and pink lines are light and have no height at all.
const ridgeOf = (s) => (s.r !== null && s.r !== undefined ? s.r : s.c === PINK ? 0 : s.c === PAPER ? -0.14 : s.c === GREY ? -0.05 : s.a < 0.8 ? -0.05 : s.w >= 1.6 ? 0.16 : s.w >= 1.1 ? 0.09 : -0.07);

export class Pen {
  constructor() {
    this.layers = [];
    this.layer();
    this.g = 0;
    this.groups = 1;
    this.len = [0];
    this.m = [1, 0, 0, 1, 0, 0];
    this.stack = [];
    this.s = { w: 1.2, c: INK, a: 1, on: 0, off: 0, z: 0.55, r: null };
    this.styles = [];
  }
  /* ---- state ---- */
  // a new layer, drawn over the ones before. layer('light') holds light thrown on the wall (it adds no height).
  layer(kind) {
    this.cur = { lines: [], fills: [], shapes: [], light: kind === 'light' };
    this.layers.push(this.cur);
    return this;
  }
  group(n) {
    this.g = n;
    while (this.len.length <= n) this.len.push(0);
    this.groups = Math.max(this.groups, n + 1);
    return this;
  }
  style(o) {
    Object.assign(this.s, o);
    return this;
  }
  // run fn with a temporary style and transform
  with(o, fn) {
    const keep = { ...this.s };
    const m = this.m.slice();
    const g = this.g;
    Object.assign(this.s, o);
    fn(this);
    this.s = keep;
    this.m = m;
    this.g = g;
    return this;
  }
  move(x, y) {
    const m = this.m;
    this.m = [m[0], m[1], m[2], m[3], m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
    return this;
  }
  turn(a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const m = this.m;
    this.m = [m[0] * c + m[2] * s, m[1] * c + m[3] * s, m[2] * c - m[0] * s, m[3] * c - m[1] * s, m[4], m[5]];
    return this;
  }
  zoom(sx, sy = sx) {
    const m = this.m;
    this.m = [m[0] * sx, m[1] * sx, m[2] * sy, m[3] * sy, m[4], m[5]];
    return this;
  }
  pt(x, y) {
    const m = this.m;
    return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  }
  /* ---- lines ---- */
  seg(x0, y0, x1, y1) {
    const a = this.pt(x0, y0);
    const b = this.pt(x1, y1);
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1.5;
    const s = this.s;
    const t0 = this.len[this.g];
    this.len[this.g] = t0 + d;
    this.cur.lines.push(a[0], a[1], b[0], b[1], s.w, s.c, s.a, s.on, s.off, this.g, t0, t0 + d, t0, ridgeOf(s));
    return this;
  }
  line(...q) {
    for (let i = 0; i + 3 < q.length; i += 2) this.seg(q[i], q[i + 1], q[i + 2], q[i + 3]);
    return this;
  }
  poly(pts, closed = false) {
    for (let i = 0; i + 1 < pts.length; i++) this.seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (closed && pts.length > 2) this.seg(pts[pts.length - 1][0], pts[pts.length - 1][1], pts[0][0], pts[0][1]);
    return this;
  }
  arcPts(cx, cy, rx, ry, a0, a1, n) {
    const steps = n || Math.max(6, Math.min(72, Math.ceil((Math.abs(a1 - a0) * Math.max(rx, ry)) / 5)));
    const out = [];
    for (let i = 0; i <= steps; i++) {
      const a = a0 + ((a1 - a0) * i) / steps;
      out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    return out;
  }
  arc(cx, cy, r, a0, a1, n) {
    return this.poly(this.arcPts(cx, cy, r, r, a0, a1, n));
  }
  circle(cx, cy, r, n) {
    return this.poly(this.arcPts(cx, cy, r, r, 0, TAU, n));
  }
  ellipse(cx, cy, rx, ry, a0 = 0, a1 = TAU, n) {
    return this.poly(this.arcPts(cx, cy, rx, ry, a0, a1, n));
  }
  rectPts(x, y, w, h, r = 0) {
    if (!r) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    const q = Math.PI / 2;
    return [
      ...this.arcPts(x + w - r, y + r, r, r, -q, 0, 5),
      ...this.arcPts(x + w - r, y + h - r, r, r, 0, q, 5),
      ...this.arcPts(x + r, y + h - r, r, r, q, 2 * q, 5),
      ...this.arcPts(x + r, y + r, r, r, 2 * q, 3 * q, 5),
    ];
  }
  rect(x, y, w, h, r = 0) {
    return this.poly(this.rectPts(x, y, w, h, r), true);
  }
  bez(x0, y0, x1, y1, x2, y2, x3, y3, n = 16) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      pts.push([u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
    }
    return this.poly(pts);
  }
  dot(x, y, d) {
    return this.with({ w: d ?? this.s.w * 2, on: 0, off: 0 }, (p) => p.seg(x, y, x, y));
  }
  // parallel lines across a polygon (any simple polygon), at an angle
  hatch(pts, angle = Math.PI / 4, gap = 6, phase = 0) {
    const c = Math.cos(-angle);
    const s = Math.sin(-angle);
    const r = pts.map(([x, y]) => [x * c - y * s, x * s + y * c]);
    let lo = Infinity;
    let hi = -Infinity;
    for (const q of r) {
      lo = Math.min(lo, q[1]);
      hi = Math.max(hi, q[1]);
    }
    for (let y = Math.ceil((lo - phase) / gap) * gap + phase + 0.01; y < hi; y += gap) {
      const xs = [];
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const a = r[i];
        const b = r[j];
        if (a[1] > y !== b[1] > y) xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const x0 = xs[k];
        const x1 = xs[k + 1];
        this.seg(x0 * c + y * s, -x0 * s + y * c, x1 * c + y * s, -x1 * s + y * c);
      }
    }
    return this;
  }
  // scattered dots in a polygon; weight(x, y) in 0..1 thins them out (for shading that fades)
  stipple(pts, count, seed = 1, weight = null, size = 1.5) {
    const rand = rng(seed);
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const q of pts) {
      x0 = Math.min(x0, q[0]);
      y0 = Math.min(y0, q[1]);
      x1 = Math.max(x1, q[0]);
      y1 = Math.max(y1, q[1]);
    }
    let made = 0;
    for (let i = 0; i < count * 12 && made < count; i++) {
      const x = x0 + rand() * (x1 - x0);
      const y = y0 + rand() * (y1 - y0);
      if (!inside(pts, x, y)) continue;
      if (weight && rand() > weight(x, y)) continue;
      this.dot(x, y, size * (0.75 + rand() * 0.5));
      made++;
    }
    return this;
  }
  text(str, x, y, size = 10, align = 'left') {
    const k = size / 6;
    const chars = String(str).toUpperCase();
    const width = (chars.length * ADVANCE - (ADVANCE - 4)) * k;
    let cx = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
    for (const ch of chars) {
      const gl = GLYPHS[ch];
      if (gl) for (const stroke of gl) this.poly(stroke.map(([px, py]) => [cx + px * k, y + py * k]));
      cx += ADVANCE * k;
    }
    return this;
  }
  textWidth(str, size = 10) {
    return ((String(str).length * ADVANCE - (ADVANCE - 4)) * size) / 6;
  }
  /* ---- fills ---- */
  // a filled shape: on the wall it is a plateau, z high (0 is the wall's own face)
  fill(pts, c = PAPER, a = 1, z = this.s.z) {
    for (const q of triangulate(pts)) {
      const [x, y] = this.pt(q[0], q[1]);
      this.cur.fills.push(x, y, c, a, this.g, z);
    }
    return this;
  }
  fillRect(x, y, w, h, c = PAPER, a = 1, r = 0, z = this.s.z) {
    return this.fill(this.rectPts(x, y, w, h, r), c, a, z);
  }
  fillCircle(cx, cy, r, c = PAPER, a = 1, z = this.s.z) {
    return this.fill(this.arcPts(cx, cy, r, r, 0, TAU).slice(0, -1), c, a, z);
  }
  fillEllipse(cx, cy, rx, ry, c = PAPER, a = 1, z = this.s.z) {
    return this.fill(this.arcPts(cx, cy, rx, ry, 0, TAU).slice(0, -1), c, a, z);
  }
  /* ---- solids and details with a real cross-section (the wall joins solids by height: the higher surface wins) ---- */
  // profile: 'flat' (a slab with a rounded edge, bevel wide), 'barrel' (round across its short side: a cylinder lying down),
  // 'dome' (half an ellipsoid), 'cone'. mode 0 is a solid; mode 1 is added to whatever is under it (a boss, or with a
  // negative height a recess).
  shape(cx, cy, w, h, o = {}, mode = 0) {
    const m = this.m;
    const [x, y] = this.pt(cx, cy);
    const k = Math.hypot(m[0], m[1]);
    const flip = m[0] * m[3] - m[1] * m[2] < 0 ? -1 : 1;
    const P = { flat: 0, barrel: 1, dome: 2, cone: 3 }[o.profile || 'flat'];
    const r = Math.min(o.r ?? 3, Math.min(w, h) / 2);
    this.cur.shapes.push(x, y, (w / 2) * k, (h / 2) * k, Math.atan2(m[1], m[0]) + (o.rot || 0) * flip, r * k, o.z ?? 0.6, (o.bevel ?? 4) * k, P, o.c ?? PAPER, this.g, mode);
    return this;
  }
  box(cx, cy, w, h, o) {
    return this.shape(cx, cy, w, h, o, 0);
  }
  disc(cx, cy, r, o = {}) {
    return this.shape(cx, cy, r * 2, r * 2, { r, ...o }, 0);
  }
  dome(cx, cy, rx, ry = rx, o = {}) {
    return this.shape(cx, cy, rx * 2, ry * 2, { r: Math.min(rx, ry), profile: 'dome', ...o }, 0);
  }
  carve(cx, cy, w, h, o = {}) {
    return this.shape(cx, cy, w, h, { ...o, z: -(o.depth ?? 0.15) }, 1);
  }
  boss(cx, cy, w, h, o = {}) {
    return this.shape(cx, cy, w, h, o, 1);
  }
  // a round bar along a path: a cable, a pipe, a rail (z how far it stands out, base what it lies on)
  tube(pts, o = {}) {
    return this.with({ w: o.w ?? 6, c: o.c ?? INK, a: 1, on: 0, off: o.base ?? 0, r: 10 + (o.z ?? 0.3) }, (q) => q.poly(pts, o.closed));
  }
  ring(cx, cy, r, o = {}) {
    return this.tube(this.arcPts(cx, cy, r, r, 0, TAU, Math.max(24, Math.round(r * 0.8))), o);
  }
  // a smooth path through the given points (for cables)
  curve(pts, n = 10) {
    const out = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let j = 0; j < n; j++) {
        const t = j / n;
        const a = t * t * t;
        const b = t * t;
        out.push([
          0.5 * (2 * p1[0] + (p2[0] - p0[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * b + (3 * p1[0] - p0[0] - 3 * p2[0] + p3[0]) * a),
          0.5 * (2 * p1[1] + (p2[1] - p0[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * b + (3 * p1[1] - p0[1] - 3 * p2[1] + p3[1]) * a),
        ]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }
  /* ---- result ---- */
  done(size) {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    const layers = this.layers
      .filter((l) => l.lines.length || l.fills.length || l.shapes.length)
      .map((l) => {
        const lines = new Float32Array(l.lines);
        for (let i = 0; i < lines.length; i += LINE_STRIDE) {
          const total = this.len[lines[i + 9]] || 1;
          lines[i + 10] /= total;
          lines[i + 11] /= total;
          x0 = Math.min(x0, lines[i], lines[i + 2]);
          x1 = Math.max(x1, lines[i], lines[i + 2]);
          y0 = Math.min(y0, lines[i + 1], lines[i + 3]);
          y1 = Math.max(y1, lines[i + 1], lines[i + 3]);
        }
        return { lines, fills: new Float32Array(l.fills), shapes: new Float32Array(l.shapes), light: !!l.light };
      });
    return { layers, groups: this.groups, w: size ? size[0] : x1, h: size ? size[1] : y1, bounds: [x0, y0, x1, y1] };
  }
}

