// The parts the sculptures are made of: the equipment a security installer fits (cameras, sensors, keypads, remotes, a gate
// motor, the cabling between them), plus the few buildings and the response vehicle that give it a place.
//
// They are modelled, not drawn. The pen (src/board/draw.js) has solids with a real cross-section: box (a slab with a rounded
// edge, or a "barrel": round across, like a cylinder lying down), dome, tube (a round bar along a path) and ring; and details
// that are added to whatever surface is under them: boss (raised), carve (cut in), and fine lines. The wall joins solids by
// height, so parts can simply be laid over one another.
// Colour: the wall and the housings are plain stone; the working part of each device (a lens ring, a status light, a strobe) is
// cast in pink. Pink lines are light.
// They are generic: illustrations of the kind of equipment the business installs, not pictures of a real site or product.
import { INK, PINK, PAPER } from '../board/draw.js';

const TAU = Math.PI * 2;
export const cut = { c: INK, a: 1, on: 0, off: 0, w: 1.4, r: -0.1 }; // a line cut in
export const fine = { ...cut, w: 1, r: -0.055 }; // fine tooling
export const rib = { ...cut, w: 1.7, r: 0.09 }; // a small raised line
export const bar = { ...cut, w: 3.2, r: 0.2 }; // a raised bar
export const pink = { c: PINK, a: 1, on: 0, off: 0, w: 1.6, r: 0 }; // light

/* ---------------------------------------------------------------- fixings and cabling */
export function screw(p, x, y, r = 4, rot = 0.6) {
  p.boss(x, y, r * 2, r * 2, { r, profile: 'dome', z: 0.1 });
  p.carve(x, y, r * 1.5, Math.max(1.3, r * 0.34), { depth: 0.07, rot, r: 0.7, bevel: 0.8 });
}

// a cable along a smooth path through the points, held to the wall by saddle clips
export function cable(p, pts, { w = 7, z = 0.3, clips = 150, c, n = 12 } = {}) {
  const path = p.curve(pts, n);
  p.tube(path, { w, z, c });
  let run = clips * 0.5;
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1];
    const [x1, y1] = path[i];
    run += Math.hypot(x1 - x0, y1 - y0);
    if (run < clips || !clips) continue;
    run = 0;
    const a = Math.atan2(y1 - y0, x1 - x0);
    const nx = -Math.sin(a) * (w / 2 + 5);
    const ny = Math.cos(a) * (w / 2 + 5);
    p.box(x1, y1, w + 16, 8, { z: z + 0.06, r: 3, bevel: 3, rot: a + Math.PI / 2 });
    screw(p, x1 + nx, y1 + ny, 2.4);
    screw(p, x1 - nx, y1 - ny, 2.4);
  }
}

// where a cable enters a housing: a short collar
export const gland = (p, x, y, rot = 0, w = 16, len = 14) => p.box(x, y, len, w, { z: 0.42, r: 3, bevel: 2, rot, profile: 'barrel' });

export function junction(p, x, y, w = 76, h = 76) {
  p.box(x, y, w, h, { z: 0.5, r: 9, bevel: 6 });
  p.boss(x, y, w - 16, h - 16, { z: 0.05, r: 6, bevel: 3 });
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) screw(p, x + sx * (w / 2 - 9), y + sy * (h / 2 - 9), 3);
}

/* ---------------------------------------------------------------- cameras */
// a bullet camera on its wall bracket, side on, looking to the right. (x, y) is the middle of the wall plate; the lens end is
// about 350 * s further along the tilt.
export function bulletCam(p, x, y, s = 1, tilt = 0.3) {
  p.with({}, (q) => {
    q.move(x, y).zoom(s);
    q.box(-8, 0, 30, 100, { z: 0.5, r: 9, bevel: 6 });
    screw(q, -8, -36, 4);
    screw(q, -8, 36, 4, 2.1);
    q.tube([[2, 0], [54, 0]], { w: 22, z: 0.5 });
    q.dome(60, 0, 20, 20, { z: 0.74 });
    q.move(60, 0).turn(tilt);
    q.box(152, 0, 252, 94, { z: 1.0, r: 34, bevel: 10, profile: 'barrel' }); // the body: a cylinder
    q.box(172, -45, 264, 20, { z: 1.08, r: 8, bevel: 5 }); // sunshield
    q.box(266, 0, 30, 98, { z: 1.07, r: 14, bevel: 6, profile: 'barrel', c: PINK }); // lens housing
    q.box(287, 0, 14, 76, { z: 0.82, r: 7, bevel: 4, profile: 'barrel' }); // the glass, edge on
    q.with(cut, (r) => r.line(72, -42, 72, 42).line(230, -44, 230, 44));
    for (let i = 0; i < 6; i++) q.carve(36 + i * 6, 0, 2.2, 66, { depth: 0.07, r: 1, bevel: 1 });
    q.dome(104, 24, 5, 5, { z: 1.02, c: PINK });
    screw(q, 150, -45, 3);
    screw(q, 230, -45, 3, 1.9);
  });
}

// a camera seen straight on: the "eye"
export function camEye(p, x, y, R = 140) {
  p.disc(x, y, R, { z: 0.55, bevel: 16 });
  p.ring(x, y, R * 0.87, { w: 9, z: 0.13, base: 0.55 });
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    const big = i % 2 === 0;
    p.dome(x + Math.cos(a) * R * 0.69, y + Math.sin(a) * R * 0.69, big ? 6.5 : 4.5, big ? 6.5 : 4.5, { z: big ? 0.72 : 0.66 });
  }
  p.ring(x, y, R * 0.5, { w: 18, z: 0.32, base: 0.58, c: PINK }); // the lens ring: the point of interest
  p.dome(x, y, R * 0.42, R * 0.42, { z: 0.98 }); // the glass
  p.carve(x, y, R * 0.36, R * 0.36, { depth: 0.2, r: R * 0.18, profile: 'dome' });
  p.boss(x, y, R * 0.15, R * 0.15, { r: R * 0.075, profile: 'dome', z: 0.14 });
  p.with(fine, (q) => q.circle(x, y, R * 0.31, 40).circle(x, y, R * 0.24, 34));
  for (let i = 0; i < 4; i++) screw(p, x + Math.cos(i * 1.5708 + 0.785) * R * 0.94, y + Math.sin(i * 1.5708 + 0.785) * R * 0.94, 3.4, i);
}

// a dome camera, as on a ceiling or a soffit
export function domeCam(p, x, y, R = 74) {
  p.disc(x, y, R * 1.22, { z: 0.4, bevel: 8 });
  for (let i = 0; i < 3; i++) screw(p, x + Math.cos(i * 2.094 + 0.5) * R * 1.06, y + Math.sin(i * 2.094 + 0.5) * R * 1.06, 3.2, i);
  p.ring(x, y, R * 0.9, { w: 16, z: 0.3, base: 0.42, c: PINK });
  p.dome(x, y, R * 0.8, R * 0.8, { z: 1.2 });
  p.boss(x - R * 0.2, y + R * 0.18, R * 0.5, R * 0.5, { r: R * 0.25, profile: 'dome', z: 0.1 });
  p.carve(x - R * 0.2, y + R * 0.18, R * 0.22, R * 0.22, { depth: 0.12, r: R * 0.11, profile: 'dome' });
}

/* ---------------------------------------------------------------- alarm */
export function pirSensor(p, x, y, s = 1) {
  p.with({}, (q) => {
    q.move(x, y).zoom(s);
    q.box(0, -88, 46, 14, { z: 0.45, r: 5, bevel: 4 });
    q.dome(0, -74, 12, 12, { z: 0.6 });
    q.box(0, 0, 86, 130, { z: 0.82, r: 18, bevel: 12 });
    q.boss(0, 8, 62, 56, { z: 0.2, r: 10, bevel: 6, profile: 'barrel' }); // the curved lens
    q.with(fine, (r) => {
      for (let i = 0; i < 5; i++) r.line(-25, -12 + i * 10, 25, -12 + i * 10);
    });
    q.dome(0, -44, 5, 5, { z: 1.0, c: PINK });
    for (let i = 0; i < 3; i++) q.carve(-14 + i * 14, 52, 9, 3, { depth: 0.1, r: 1.5, bevel: 1.2 });
  });
}

export function keypad(p, x, y, s = 1) {
  p.with({}, (q) => {
    q.move(x, y).zoom(s);
    q.box(0, 0, 156, 226, { z: 0.7, r: 16, bevel: 9 });
    q.carve(0, -72, 118, 46, { depth: 0.2, r: 5, bevel: 3 });
    q.with({ ...pink, w: 1.5 }, (r) => r.text('ARMED', 0, -79, 13, 'center'));
    q.dome(-46, -38, 3.4, 3.4, { z: 0.8 });
    q.dome(-34, -38, 3.4, 3.4, { z: 0.8 });
    q.dome(-22, -38, 3.4, 3.4, { z: 0.84, c: PINK });
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) q.boss(-40 + c * 40, -6 + r * 30, 32, 23, { z: 0.15, r: 7, bevel: 6 });
    for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) q.carve(-36 + i * 9, 99 + j * 7, 3.6, 3.6, { depth: 0.09, r: 1.8, profile: 'dome' });
  });
}

// an outdoor siren box with its strobe
export function siren(p, x, y, s = 1) {
  p.with({}, (q) => {
    q.move(x, y).zoom(s);
    q.box(0, 0, 140, 160, { z: 0.8, r: 20, bevel: 13 });
    for (let i = 0; i < 4; i++) q.boss(0, -4 + i * 17, 100, 11, { z: 0.11, r: 5, bevel: 3, profile: 'barrel' });
    q.box(0, -60, 72, 22, { z: 1.02, r: 11, bevel: 6, profile: 'barrel', c: PINK });
    // the installer's name, as on a real bell box
    q.with({ ...bar, w: 2.2, r: 0.1 }, (r) => r.text('GLOBAL', 0, -40, 11, 'center'));
    screw(q, -56, 66, 3.4);
    screw(q, 56, 66, 3.4, 2);
  });
}

// rings of light spreading from a point ("listening"); each ring is its own group, so the wall can pulse them
export function rings(p, x, y, radii, firstGroup) {
  radii.forEach((r, i) => {
    p.group(firstGroup + i);
    p.with({ ...pink, w: 1.4, a: 0.9 - i * 0.14, on: 1.6, off: 6 }, (q) => q.circle(x, y, r, Math.round(r * 0.9)));
  });
}

// an active beam sensor: a slim tower with two lenses behind a window
export function beamTower(p, x, y, s = 1) {
  p.with({}, (q) => {
    q.move(x, y).zoom(s);
    q.box(0, 148, 92, 20, { z: 0.5, r: 5, bevel: 4 });
    q.box(0, 0, 64, 272, { z: 0.86, r: 32, bevel: 18 });
    q.carve(0, 0, 38, 204, { depth: 0.18, r: 19, bevel: 6 });
    q.boss(0, -50, 26, 26, { r: 13, profile: 'dome', z: 0.2 });
    q.boss(0, 44, 26, 26, { r: 13, profile: 'dome', z: 0.2 });
    q.dome(0, -116, 4, 4, { z: 0.96, c: PINK });
  });
}

/* ---------------------------------------------------------------- gates */
// a gate remote: a pebble with four buttons on a key ring
export function remote(p, x, y, s = 1, rot = 0) {
  p.with({}, (q) => {
    q.move(x, y).turn(rot).zoom(s);
    q.ring(0, -86, 13, { w: 5, z: 0.3 });
    q.box(0, 0, 84, 150, { z: 0.7, r: 30, bevel: 16 });
    q.with(fine, (r) => r.poly(r.rectPts(-35, -68, 70, 136, 26), true));
    for (const [bx, by] of [[-17, -26], [17, -26], [-17, 12], [17, 12]]) q.boss(bx, by, 27, 27, { r: 13.5, profile: 'dome', z: 0.14 });
    q.dome(0, -52, 3.4, 3.4, { z: 0.8, c: PINK });
  });
}

export function gear(p, cx, cy, r, teeth = 12) {
  const pts = [];
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * TAU;
    const rr = i % 2 ? r : r - r * 0.24;
    pts.push([cx + Math.cos(a - 0.07) * rr, cy + Math.sin(a - 0.07) * rr], [cx + Math.cos(a + 0.07) * rr, cy + Math.sin(a + 0.07) * rr]);
  }
  p.fill(pts, PAPER, 1, 1.06);
  p.dome(cx, cy, r * 0.42, r * 0.42, { z: 1.2 });
  screw(p, cx, cy, r * 0.16);
}

// a toothed rack, as bolted along the bottom of a sliding gate
export function rack(p, x0, x1, y, tooth = 7) {
  const pts = [[x0, y + 12]];
  for (let x = x0, i = 0; x <= x1; x += tooth, i++) pts.push([x, y + (i % 2 ? 0 : 7)], [x + tooth, y + (i % 2 ? 0 : 7)]);
  pts.push([x1 + tooth, y + 12]);
  p.fill(pts, PAPER, 1, 0.92);
}

// the motor of a sliding gate. (x, y) is the middle of its base, on the ground.
export function gateMotor(p, x, y, s = 1) {
  p.with({}, (q) => {
    q.move(x, y).zoom(s);
    q.box(0, -8, 250, 16, { z: 0.42, r: 4, bevel: 4 });
    q.dome(-106, -8, 6, 6, { z: 0.58 });
    q.dome(106, -8, 6, 6, { z: 0.58 });
    q.box(0, -74, 196, 118, { z: 0.85, r: 12, bevel: 9 });
    q.box(0, -146, 196, 58, { z: 0.96, r: 27, bevel: 12, profile: 'barrel' }); // the cover
    q.with(cut, (r) => r.line(-96, -119, 96, -119));
    q.boss(-48, -72, 66, 20, { z: 0.14, r: 10, bevel: 5 }); // the manual release
    q.carve(-68, -72, 9, 9, { depth: 0.14, r: 4.5, profile: 'dome' });
    for (let i = 0; i < 5; i++) q.carve(38 + i * 11, -50, 4, 36, { depth: 0.1, r: 2, bevel: 1.5 });
    q.dome(58, -178, 15, 10, { z: 1.18, c: PINK }); // its warning light
    screw(q, -86, -124, 3.2);
    screw(q, 86, -124, 3.2, 2.2);
  });
}

// a length of sliding gate: bars between two rails, on a wheel
export function gate(p, x, groundY, w, h, gap = 14) {
  const top = groundY - h;
  for (let bx = x + gap; bx < x + w - 4; bx += gap) p.tube([[bx, top + 4], [bx, groundY - 14]], { w: 7, z: 0.46 });
  p.tube([[x, top + 20], [x + w, top + 20]], { w: 11, z: 0.56 });
  p.tube([[x, groundY - 16], [x + w, groundY - 16]], { w: 12, z: 0.58 });
  for (const wx of [x + 26, x + w - 26]) {
    p.disc(wx, groundY - 7, 9, { z: 0.66, bevel: 4 });
    p.dome(wx, groundY - 7, 3.4, 3.4, { z: 0.78 });
  }
}

/* ---------------------------------------------------------------- the control room */
export function monitor(p, x, y, w, h, stand = true) {
  if (stand) {
    p.box(x + w / 2, y + h + 10, 16, 24, { z: 0.5, r: 3, bevel: 3 });
    p.box(x + w / 2, y + h + 23, 72, 9, { z: 0.56, r: 4, bevel: 3, profile: 'barrel' });
  }
  p.box(x + w / 2, y + h / 2, w, h, { z: 0.74, r: 9, bevel: 6 });
  p.carve(x + w / 2, y + h / 2, w - 18, h - 18, { depth: 0.18, r: 4, bevel: 3 });
}

export function trace(p, x, y, w, amp, seed = 1) {
  const pts = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    pts.push([x + t * w, y + Math.sin(t * 9 + seed) * amp * Math.sin(t * 3.1 + seed * 2) + (i % 7 === 3 ? -amp * 0.9 : 0)]);
  }
  p.poly(pts);
}

export function clockFace(p, cx, cy, r) {
  p.disc(cx, cy, r, { z: 0.7, bevel: 7 });
  p.carve(cx, cy, r * 1.66, r * 1.66, { depth: 0.14, r: r * 0.83, bevel: 4 });
  p.with(rib, (q) => {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const r0 = i % 3 ? r - 13 : r - 17;
      q.line(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    }
  });
  p.boss(cx, cy, 8, 8, { r: 4, profile: 'dome', z: 0.14 });
}

// a two-way radio handset
export function radio(p, x, y, s = 1, rot = 0) {
  p.with({}, (q) => {
    q.move(x, y).turn(rot).zoom(s);
    q.tube([[26, -100], [26, -226]], { w: 14, z: 0.55 });
    q.dome(26, -230, 8, 8, { z: 0.62 });
    q.box(-20, -112, 16, 22, { z: 0.6, r: 4, bevel: 3, profile: 'barrel', rot: Math.PI / 2 });
    q.box(0, 0, 92, 212, { z: 0.8, r: 16, bevel: 10 });
    q.box(-48, -28, 12, 52, { z: 0.74, r: 6, bevel: 5, c: PINK }); // the talk button
    q.carve(0, -64, 62, 34, { depth: 0.16, r: 4, bevel: 3 });
    for (let i = 0; i < 6; i++) q.carve(0, -24 + i * 9, 56, 3.6, { depth: 0.1, r: 1.8, bevel: 1.4 });
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) q.boss(-24 + c * 24, 50 + r * 24, 18, 16, { z: 0.12, r: 4, bevel: 4 });
    q.dome(30, -92, 3.4, 3.4, { z: 0.9, c: PINK });
  });
}

/* ---------------------------------------------------------------- the response vehicle (a small bakkie with a canopy, side on) */
// It faces left, sits on the ground line at y = 0 and is 400 long. Groups: body `g`, front wheel `g + 1`, rear wheel `g + 2`.
// Its livery is the point of interest: the band and the globes are pink, as on the real vehicle.
export const WHEELS = [[88, -27], [312, -27]];
export function vehicle(p, x, groundY, s = 1, g = 0, lit = 0) {
  p.with({}, (q) => {
    q.move(x, groundY).zoom(s);
    q.group(g);
    const body = [
      [8, -24], [5, -46], [9, -62], [30, -72], [118, -80], [158, -121], [238, -124], [244, -127], [386, -125], [393, -112], [396, -44], [393, -24],
      ...q.arcPts(312, -27, 34, 34, 0, -Math.PI, 16).map(([a, b]) => [a, Math.min(b, -24)]),
      ...q.arcPts(88, -27, 34, 34, 0, -Math.PI, 16).map(([a, b]) => [a, Math.min(b, -24)]),
    ];
    q.fill(body, PAPER, 1, 0.8);
    q.boss(200, -76, 370, 60, { z: 0.14, r: 26, bevel: 18, profile: 'barrel' }); // the swell of the body side
    q.carve(190, -100, 78, 30, { depth: 0.2, r: 6, bevel: 4 }); // door glass
    q.carve(315, -102, 118, 30, { depth: 0.2, r: 6, bevel: 4 }); // canopy glass
    q.box(28, -40, 52, 10, { z: 0.95, r: 4, bevel: 3, profile: 'barrel' }); // bumpers
    q.box(372, -40, 50, 10, { z: 0.95, r: 4, bevel: 3, profile: 'barrel' });
    q.fill([[10, -62], [36, -70], [38, -58], [8, -52]], lit ? INK : PAPER, 1, 0.96); // headlight
    q.box(114, -86, 12, 8, { z: 1.0, r: 3, bevel: 3 }); // mirror
    q.boss(216, -76, 16, 5, { z: 0.1, r: 2, bevel: 2 }); // handle
    q.with(cut, (r) => {
      r.poly([[126, -80], [126, -30], [234, -30], [234, -120]]);
      r.line(240, -80, 395, -80).line(240, -122, 240, -30);
      r.line(30, -72, 126, -80);
    });
    q.fill([[140, -54], [226, -54], [222, -45], [136, -45]], PINK, 1, 0.98);
    q.dome(152, -66, 9.5, 9.5, { z: 1.08, c: PINK });
    q.dome(354, -60, 10, 10, { z: 1.08, c: PINK });
    q.with({ ...pink, w: 1.5 }, (r) => r.text('GLOBAL', 166, -68, 11));
    WHEELS.forEach(([wx, wy], i) => {
      q.group(g + 1 + i);
      q.disc(wx, wy, 27, { z: 1.0, bevel: 9 });
      q.carve(wx, wy, 34, 34, { depth: 0.2, r: 17, bevel: 4 });
      q.boss(wx, wy, 12, 12, { r: 6, profile: 'dome', z: 0.24 });
      for (let k = 0; k < 5; k++) q.boss(wx + Math.cos((k / 5) * TAU) * 11, wy + Math.sin((k / 5) * TAU) * 11, 5, 5, { r: 2.5, profile: 'dome', z: 0.12 });
    });
  });
}

/* ---------------------------------------------------------------- buildings and outdoors (for the street, the plan and the three kinds of site) */
export const ground = (p, x0, x1, y, depth = 30) => p.box((x0 + x1) / 2, y + depth / 2, x1 - x0, depth, { z: 0.3, r: 2, bevel: 3 });

export function house(p, x, groundY, w, h, { roof = 100, door = true, lit = 0, z = 0.42 } = {}) {
  const top = groundY - h;
  const eave = 30;
  p.fill(p.rectPts(x, top, w, h), PAPER, 1, z);
  p.fill([[x - eave, top], [x + w * 0.24, top - roof], [x + w * 0.76, top - roof], [x + w + eave, top]], PAPER, 1, z + 0.2);
  p.with(cut, (q) => {
    for (let yy = top - roof + 12; yy < top - 2; yy += 12) {
      const k = (yy - (top - roof)) / roof;
      q.line(x + w * 0.24 - (w * 0.24 + eave) * k + 3, yy, x + w * 0.76 + (w * 0.24 + eave) * k - 3, yy);
    }
  });
  p.box(x + w / 2, top + 4, w + eave * 2 - 4, 9, { z: z + 0.28, r: 2, bevel: 2 });
  const wh = Math.min(62, h * 0.4);
  const wy = top + Math.min(36, h * 0.22);
  for (const [wx, glow] of [[x + w * 0.1, lit], [x + w * 0.66, lit * 0.55]]) {
    const ww = w * 0.24;
    p.carve(wx + ww / 2, wy + wh / 2, ww, wh, { depth: 0.22, r: 2, bevel: 2 });
    if (lit) p.fill(p.rectPts(wx + 2, wy + 2, ww - 4, wh - 4), INK, glow, 0);
    p.with(rib, (q) => {
      for (let i = 1; i * 13 < ww; i++) q.line(wx + i * 13, wy + 3, wx + i * 13, wy + wh - 3);
    });
    p.box(wx + ww / 2, wy + wh + 3, ww + 10, 6, { z: z + 0.16, r: 2, bevel: 2 });
  }
  if (door) {
    const dw = w * 0.11;
    const dh = h - 32;
    const cx = x + w * 0.455 + dw / 2;
    p.carve(cx, top + 32 + dh / 2, dw, dh, { depth: 0.2, r: 2, bevel: 2 });
    p.with(cut, (q) => q.rect(cx - dw / 2 + 7, top + 32 + dh * 0.07, dw - 14, dh * 0.3).rect(cx - dw / 2 + 7, top + 32 + dh * 0.45, dw - 14, dh * 0.46));
  }
}

export function pillar(p, x, groundY, h, w = 22, z = 0.92) {
  const top = groundY - h;
  p.box(x, top + h / 2, w, h, { z, r: 2, bevel: 3 });
  p.box(x, top - 3, w + 8, 8, { z: z + 0.1, r: 2, bevel: 2 });
}

export function wall(p, x0, x1, groundY, h, pillars, z = 0.72) {
  const top = groundY - h;
  p.box((x0 + x1) / 2, top + h / 2, x1 - x0, h, { z, r: 2, bevel: 3 });
  p.box((x0 + x1) / 2, top + 2, x1 - x0, 9, { z: z + 0.1, r: 2, bevel: 2 });
  for (const px of pillars) pillar(p, px, groundY, h + 14, 22, z + 0.2);
}

export const beamHead = (p, x, y) => p.box(x, y - 11, 12, 22, { z: 1.08, r: 3, bevel: 3, c: PINK });
export function beam(p, x0, x1, y) {
  p.with({ ...pink, w: 1.7, on: 10, off: 6 }, (q) => q.line(x0, y, x1, y));
}

// what a camera sees: two edges of light and a faint arc
export function viewCone(p, x, y, a0, a1, len) {
  p.with({ ...pink, w: 1.3, a: 0.9, on: 8, off: 6 }, (q) => {
    q.line(x, y, x + Math.cos(a0) * len, y + Math.sin(a0) * len);
    q.line(x, y, x + Math.cos(a1) * len, y + Math.sin(a1) * len);
  });
  p.with({ ...pink, w: 1.1, a: 0.55, on: 2, off: 6 }, (q) => q.arc(x, y, len, a0, a1).arc(x, y, len * 0.62, a0, a1));
}

export function tree(p, x, groundY, s = 1) {
  p.with({}, (q) => {
    q.move(x, groundY).zoom(s);
    q.tube([[0, 0], [0, -76]], { w: 11, z: 0.4 });
    for (const [bx, by, br, z] of [[-36, -128, 26, 0.5], [34, -132, 28, 0.56], [-26, -96, 36, 0.62], [18, -104, 40, 0.7], [-4, -134, 38, 0.8]]) q.dome(bx, by, br, br, { z });
  });
}

export function lamp(p, x, groundY, h = 210) {
  const top = groundY - h;
  p.tube([[x, groundY], [x, top + 14], [x + 4, top + 5], [x + 14, top], [x + 30, top]], { w: 7, z: 0.5 });
  p.box(x + 39, top + 2, 26, 9, { z: 0.9, r: 3, bevel: 3 });
  p.fill([[x + 31, top + 7], [x + 47, top + 7], [x + 45, top + 12], [x + 33, top + 12]], INK, 1, 0.95);
}

// the globe of the logo: half a sphere in pink, its meridians and parallels cut into it
export function globe(p, cx, cy, r, { w = 2.4, z = 1.3 } = {}) {
  p.dome(cx, cy, r, r, { z, c: PINK });
  p.with({ c: PAPER, a: 1, on: 0, off: 0, w, r: -0.13 }, (q) => {
    q.line(cx, cy - r, cx, cy + r);
    q.ellipse(cx, cy, r * 0.4, r, 0, TAU, 40).ellipse(cx, cy, r * 0.76, r, 0, TAU, 48);
    for (const k of [-0.62, -0.2, 0.22, 0.6]) {
      const y = cy + k * r;
      const half = Math.sqrt(1 - k * k) * r;
      q.bez(cx - half, y, cx - half * 0.4, y + r * 0.2, cx + half * 0.4, y + r * 0.2, cx + half, y, 18);
    }
  });
}
