// A small modeller: real three-dimensional shapes, turned into triangles for the wall to carve (src/board/gl.js draws them
// front-on into its height buffer, so what stands nearest the viewer is what is seen, exactly as in a relief).
// Axes: x to the right, y down the screen, z out of the wall towards the viewer. Units are pixels at scale 1.
const TAU = Math.PI * 2;

export class Solid {
  constructor() {
    this.v = []; // x y z tint, three vertices to a triangle
    this.m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; // rows of a 3 x 4 matrix
    this.stack = [];
    this.tint = 0; // 1 = pink plaster; less is paler
  }
  push() {
    this.stack.push(this.m.slice());
    return this;
  }
  pop() {
    this.m = this.stack.pop();
    return this;
  }
  mul(b) {
    const a = this.m;
    const o = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) o.push(a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0));
    }
    this.m = o;
    return this;
  }
  move(x, y, z = 0) {
    return this.mul([1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]);
  }
  scale(x, y = x, z = x) {
    return this.mul([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]);
  }
  rotX(a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return this.mul([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]);
  }
  rotY(a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return this.mul([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]);
  }
  rotZ(a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return this.mul([c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]);
  }
  pt(p) {
    const m = this.m;
    return [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];
  }
  tri(a, b, c) {
    for (const p of [a, b, c]) this.v.push(p[0], p[1], p[2], this.tint);
  }
  // a sheet of points (rows of equal length), already in place
  grid(rows) {
    for (let i = 0; i + 1 < rows.length; i++)
      for (let j = 0; j + 1 < rows[i].length; j++) {
        this.tri(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1]);
        this.tri(rows[i][j], rows[i + 1][j + 1], rows[i][j + 1]);
      }
    return this;
  }
  // a surface of revolution about the local x axis: profile is [[x, radius], ...]
  lathe(profile, segs = 48, a0 = 0, a1 = TAU) {
    const rows = profile.map(([x, r]) => {
      const row = [];
      for (let k = 0; k <= segs; k++) {
        const a = a0 + ((a1 - a0) * k) / segs;
        row.push(this.pt([x, r * Math.cos(a), r * Math.sin(a)]));
      }
      return row;
    });
    return this.grid(rows);
  }
  sphere(r, segs = 20) {
    const prof = [];
    for (let i = 0; i <= segs / 2; i++) prof.push([-r * Math.cos((i / (segs / 2)) * Math.PI), r * Math.sin((i / (segs / 2)) * Math.PI)]);
    return this.lathe(prof, segs);
  }
  // a box with rounded edges and corners, centred
  rbox(w, h, d, r = 6, n = 7) {
    const half = [w / 2, h / 2, d / 2];
    r = Math.min(r, half[0], half[1], half[2]);
    const at = (p) => {
      const q = [p[0] * half[0], p[1] * half[1], p[2] * half[2]];
      const inner = q.map((v, i) => Math.max(-(half[i] - r), Math.min(half[i] - r, v)));
      const d0 = [q[0] - inner[0], q[1] - inner[1], q[2] - inner[2]];
      const len = Math.hypot(d0[0], d0[1], d0[2]) || 1;
      return this.pt([inner[0] + (d0[0] / len) * r, inner[1] + (d0[1] / len) * r, inner[2] + (d0[2] / len) * r]);
    };
    for (let face = 0; face < 6; face++) {
      const rows = [];
      for (let i = 0; i <= n; i++) {
        const row = [];
        for (let j = 0; j <= n; j++) {
          const u = (i / n) * 2 - 1;
          const v = (j / n) * 2 - 1;
          const s = face % 2 ? 1 : -1;
          row.push(at(face < 2 ? [s, u, v] : face < 4 ? [u, s, v] : [u, v, s]));
        }
        rows.push(row);
      }
      this.grid(rows);
    }
    return this;
  }
  // a flat outline pushed out along z, from z = 0 to z = depth (the outline must be seen whole from its middle)
  extrude(poly, depth) {
    const n = poly.length;
    let cx = 0;
    let cy = 0;
    for (const p of poly) {
      cx += p[0] / n;
      cy += p[1] / n;
    }
    for (let i = 0; i < n; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % n];
      const [a0, b0, a1, b1, c1] = [[a[0], a[1], 0], [b[0], b[1], 0], [a[0], a[1], depth], [b[0], b[1], depth], [cx, cy, depth]].map((p) => this.pt(p));
      this.tri(a0, b0, b1);
      this.tri(a0, b1, a1);
      this.tri(a1, b1, c1);
    }
    return this;
  }
  // a round bar along a path of [x, y, z] points: a cable, a pipe, an arm
  tube(path, r, segs = 10) {
    const rows = [];
    for (let i = 0; i < path.length; i++) {
      const a = path[Math.max(0, i - 1)];
      const b = path[Math.min(path.length - 1, i + 1)];
      let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const dl = Math.hypot(d[0], d[1], d[2]) || 1;
      d = d.map((v) => v / dl);
      const up = Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
      let n1 = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]];
      const nl = Math.hypot(n1[0], n1[1], n1[2]) || 1;
      n1 = n1.map((v) => v / nl);
      const n2 = [d[1] * n1[2] - d[2] * n1[1], d[2] * n1[0] - d[0] * n1[2], d[0] * n1[1] - d[1] * n1[0]];
      const row = [];
      for (let k = 0; k <= segs; k++) {
        const a_ = (k / segs) * TAU;
        const c = Math.cos(a_) * r;
        const s = Math.sin(a_) * r;
        row.push(this.pt([path[i][0] + n1[0] * c + n2[0] * s, path[i][1] + n1[1] * c + n2[1] * s, path[i][2] + n1[2] * c + n2[2] * s]));
      }
      rows.push(row);
    }
    return this.grid(rows);
  }
  done() {
    return new Float32Array(this.v);
  }
}

// a smooth path through [x, y, z] points
export function smooth(pts, n = 10) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    for (let j = 0; j < n; j++) {
      const t = j / n;
      out.push([0, 1, 2].map((k) => 0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * t + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t * t * t)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export const gearOutline = (r, teeth) => {
  const pts = [];
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * TAU;
    const rr = i % 2 ? r : r * 0.78;
    pts.push([Math.cos(a - 0.06) * rr, Math.sin(a - 0.06) * rr], [Math.cos(a + 0.06) * rr, Math.sin(a + 0.06) * rr]);
  }
  return pts;
};
