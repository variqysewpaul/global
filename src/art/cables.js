// Cable runs for the wall: straight lengths clipped to the plaster and joined by rounded bends, the way an installer dresses
// them. They are modelled (src/art/solids.js) in the page's own pixels, so a run can be laid from one piece to the next
// wherever the pieces hang.
import { Solid } from './solids.js';

// corners [[x, y] ...] to a closely spaced path, each corner rounded
function route(pts, bend) {
  const out = [];
  const add = (p) => {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.5) out.push(p);
  };
  const line = (a, b) => {
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9));
    for (let i = 0; i <= n; i++) add([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  };
  let from = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const c = pts[i + 1];
    if (!c) {
      line(from, b);
      break;
    }
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const l2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
    const rad = Math.min(bend, l1 / 2, l2 / 2);
    const p0 = [b[0] - ((b[0] - a[0]) / l1) * rad, b[1] - ((b[1] - a[1]) / l1) * rad];
    const p1 = [b[0] + ((c[0] - b[0]) / l2) * rad, b[1] + ((c[1] - b[1]) / l2) * rad];
    line(from, p0);
    for (let k = 1; k <= 8; k++) {
      const t = k / 8;
      const u = 1 - t;
      add([u * u * p0[0] + 2 * u * t * b[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * b[1] + t * t * p1[1]]);
    }
    from = p1;
  }
  return out;
}
const tangent = (path, i, reach = 1) => {
  const a = path[Math.max(0, i - reach)];
  const b = path[Math.min(path.length - 1, i + reach)];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};
// the same path, moved d to one side: to the right on the screen while it runs down the page
const shifted = (path, d) =>
  path.map((p, i) => {
    const t = tangent(path, i);
    return [p[0] + t[1] * d, p[1] - t[0] * d];
  });

// lanes: [{ pts, d, pink }]: each cable follows the corners in pts, d to one side of them (to the right on the screen while
//        it runs down the page); pink is how pink its plaster is, 0 to 1
// clips: [{ pts, every, span(p) }]: saddle clips along the corners in pts, every so many pixels on the straight lengths;
//        span gives the lanes a clip at p has to hold, as [d0, d1], or nothing for no clip there
// r: the radius of a cable; bend: how tightly the corners are rounded
export function cables({ lanes, clips = [] }, { r = 3.4, bend = 24 } = {}) {
  const s = new Solid();
  for (const lane of lanes) {
    s.tint = lane.pink || 0;
    s.tube(shifted(route(lane.pts, bend), lane.d || 0).map(([x, y]) => [x, y, r * 0.9]), r, 8);
  }
  s.tint = 0;
  for (const c of clips) {
    const path = route(c.pts, bend);
    let run = c.every * 0.5;
    for (let i = 1; i < path.length; i++) {
      run += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      if (run < c.every) continue;
      // only where the run is straight for a little way either side
      if (i < 5 || i > path.length - 6) continue;
      const t0 = tangent(path, i - 4);
      const t1 = tangent(path, i + 4);
      if (t0[0] * t1[0] + t0[1] * t1[1] < 0.999) continue;
      const span = c.span(path[i]);
      if (!span) continue;
      run = 0;
      const t = tangent(path, i, 3);
      const left = [t[1], -t[0]];
      const mid = (span[0] + span[1]) / 2;
      const half = Math.abs(span[1] - span[0]) / 2 + r + 6.5;
      s.push().move(path[i][0] + left[0] * mid, path[i][1] + left[1] * mid, 0).rotZ(Math.atan2(left[1], left[0]));
      s.push().move(0, 0, r * 1.25).rbox(half * 2, r * 2.7, r * 2.5, 1.7, 3).pop();
      for (const x of [-(half - 3.3), half - 3.3]) s.push().move(x, 0, r * 2.5).scale(1, 1, 0.5).sphere(1.9, 8).pop();
      s.pop();
    }
  }
  return s.done();
}
