// The sculptures of the site, each composed from the parts in parts.js: close-ups of the equipment, joined by the cabling that
// runs through the wall. A plate is { id, w, h, layers, groups, delays, tick, waves }:
//   delays[g]  when part g starts to rise out of the wall, as a share of the plate's reveal (0 = at once)
//   tick(set, t, env)  moves the living parts; set(g, { x, y, rot, scale, px, py, alpha }) (px, py is the pivot)
//   waves  the places (in the plate's own units) that send out radio waves
// Nothing here touches the DOM: the wall (src/board/gl.js) carves these live.
import { Pen, INK, PINK, PAPER } from '../board/draw.js';
import * as K from './parts.js';

const TAU = Math.PI * 2;
const { cut, fine, rib, bar, pink } = K;

function plate(id, w, h, build, extra = {}) {
  const p = new Pen();
  build(p);
  return { id, ...p.done([w, h]), delays: [], tick: null, waves: [], ...extra };
}

/* ================================================================== the hero: an installation on the wall */
export const hero = () =>
  plate(
    'elevation',
    1240,
    650,
    (p) => {
      // the trunking along the bottom, and the cables that rise from it
      p.tube([[-40, 588], [1280, 588]], { w: 20, z: 0.42 });
      for (const x of [90, 330, 640, 930, 1180]) {
        p.box(x, 588, 12, 34, { z: 0.5, r: 3, bevel: 3 });
        K.screw(p, x, 574, 2.6);
        K.screw(p, x, 602, 2.6, 2);
      }
      K.junction(p, 398, 512, 84, 84);
      K.cable(p, [[398, 554], [398, 580]], { w: 9, clips: 0 });
      K.cable(p, [[182, 318], [186, 420], [250, 500], [356, 512]], { w: 8, clips: 120 });
      K.cable(p, [[462, 268], [470, 360], [440, 440], [420, 470]], { w: 8, clips: 110 });
      K.cable(p, [[440, 512], [620, 520], [860, 470], [1060, 500], [1102, 470]], { w: 8, clips: 150 });
      K.cable(p, [[1150, 120], [1160, 220], [1130, 320]], { w: 7, clips: 90 });
      p.group(1);
      K.siren(p, 182, 240, 1.02);
      p.group(2);
      K.bulletCam(p, 470, 214, 1.18, 0.3);
      p.group(3);
      K.beamTower(p, 1104, 330, 0.98);
      K.pirSensor(p, 1150, 70, 0.62);
      p.group(5);
      p.with({ ...pink, w: 1.8, on: 12, off: 7 }, (q) => q.line(1076, 282, 912, 282).line(1076, 374, 912, 374));
      p.group(6);
      K.viewCone(p, 902, 330, 0.12, 0.62, 300);
      K.rings(p, 182, 240, [96, 124, 156, 192], 12);
      p.group(0);
    },
    {
      delays: [0, 0.2, 0.3, 0.42, 0, 0.7, 0.72, 0, 0, 0, 0, 0, 0.76, 0.8, 0.84, 0.88],
      waves: [[182, 240]],
      tick(set, t) {
        set(6, { rot: Math.sin(t * 0.5) * 0.06, px: 902, py: 330 });
        for (let i = 0; i < 4; i++) {
          const ph = (t * 0.28 + i * 0.25) % 1;
          set(12 + i, { scale: 0.82 + ph * 0.5, px: 182, py: 240, alpha: Math.sin(ph * Math.PI) });
        }
        set(5, { alpha: 0.7 + 0.3 * Math.sin(t * 2.2) });
      },
    },
  );

/* ================================================================== the six services */
export const alarm = () =>
  plate(
    'alarm',
    520,
    400,
    (p) => {
      K.cable(p, [[-20, 330], [60, 352], [150, 330]], { w: 7, clips: 90 });
      K.cable(p, [[200, 150], [250, 96], [296, 86]], { w: 6, clips: 0 });
      K.cable(p, [[214, 250], [300, 300], [380, 286]], { w: 6, clips: 80 });
      K.cable(p, [[470, 300], [520, 330], [560, 320]], { w: 7, clips: 0 });
      K.keypad(p, 128, 208, 1.02);
      p.group(2);
      K.pirSensor(p, 340, 118, 0.98);
      K.siren(p, 426, 282, 0.74);
      p.group(1);
      p.with({ ...pink, w: 1.3, a: 0.95, on: 7, off: 5 }, (q) => {
        for (const a of [0.2, 0.62, 1.04]) q.line(378, 128, 378 + Math.cos(a) * 150, 128 + Math.sin(a) * 150);
      });
      p.with({ ...pink, w: 1.1, a: 0.7, on: 2, off: 5 }, (q) => q.arc(378, 128, 70, 0.2, 1.04).arc(378, 128, 150, 0.2, 1.04));
    },
    { delays: [0, 0.6, 0.25], waves: [[340, 118]], tick: (set, t) => set(1, { alpha: 0.55 + 0.45 * Math.sin(t * 1.7) }) },
  );

export const gates = () =>
  plate(
    'gate',
    520,
    400,
    (p) => {
      const G = 340;
      K.ground(p, -20, 540, G, 26);
      p.group(1);
      K.gate(p, -30, G, 300, 210, 17);
      K.rack(p, -30, 268, G - 44);
      p.group(0);
      K.gateMotor(p, 372, G, 0.98);
      K.cable(p, [[470, G - 40], [500, G - 70], [540, G - 60]], { w: 7, clips: 0 });
      p.group(2);
      K.gear(p, 262, G - 56, 24, 12);
      p.group(3);
      K.remote(p, 452, 92, 0.72, 0.5);
      p.group(4);
      p.with({ ...pink, w: 1.8 }, (q) => q.line(40, 86, 220, 86).line(54, 77, 40, 86, 54, 95).line(206, 77, 220, 86, 206, 95));
    },
    {
      delays: [0, 0.1, 0.4, 0.5, 0.7],
      tick(set, t) {
        const x = Math.sin(t * 0.7) * 30;
        set(1, { x });
        set(2, { rot: x / 24, px: 262, py: 284 });
      },
    },
  );

export const cctv = () =>
  plate(
    'cctv',
    520,
    400,
    (p) => {
      K.cable(p, [[-20, 60], [60, 40], [150, 70]], { w: 7, clips: 0 });
      K.cable(p, [[300, 250], [370, 300], [420, 250], [430, 200]], { w: 6, clips: 70 });
      K.camEye(p, 172, 206, 140);
      p.group(1);
      K.domeCam(p, 420, 118, 62);
      p.group(2);
      K.monitor(p, 350, 268, 150, 100, false);
      p.with(cut, (q) => {
        q.line(366, 350, 484, 350);
        for (let x = 374; x < 430; x += 9) q.line(x, 348, x, 312);
        q.line(370, 311, 432, 311).rect(442, 302, 34, 48);
      });
      p.group(3);
      p.with({ ...pink, w: 3 }, (q) => q.dot(482, 286, 4));
    },
    { delays: [0, 0.3, 0.45, 0.8], tick: (set, t) => set(3, { alpha: Math.sin(t * 3) > 0 ? 1 : 0.15 }) },
  );

export const hardware = () =>
  plate(
    'hardware',
    520,
    400,
    (p) => {
      p.with({ ...fine, on: 10, off: 5 }, (q) => q.line(10, 204, 510, 204));
      K.remote(p, 70, 214, 0.86, -0.12);
      // a battery
      p.box(190, 214, 108, 124, { z: 0.8, r: 8, bevel: 7 });
      p.box(162, 146, 20, 14, { z: 0.9, r: 3, bevel: 3 });
      p.box(218, 146, 20, 14, { z: 0.9, r: 3, bevel: 3 });
      p.with(cut, (q) => q.line(140, 184, 240, 184));
      p.with({ ...bar, w: 2.6, r: 0.13 }, (q) => q.text('12V', 190, 208, 22, 'center'));
      // a circuit board
      p.box(346, 204, 142, 148, { z: 0.5, r: 6, bevel: 4 });
      p.box(318, 168, 50, 38, { z: 0.78, r: 3, bevel: 3 });
      p.box(382, 164, 40, 24, { z: 0.74, r: 3, bevel: 3 });
      p.box(316, 242, 34, 42, { z: 0.74, r: 3, bevel: 3 });
      for (const [x, y] of [[372, 226], [392, 226], [372, 250], [392, 250]]) p.dome(x, y, 7, 7, { z: 0.86 });
      p.box(398, 196, 10, 22, { z: 0.72, r: 5, bevel: 4, profile: 'barrel', rot: Math.PI / 2 });
      p.with(cut, (q) => q.line(343, 168, 362, 164).line(382, 176, 382, 206, 334, 206, 334, 221).line(402, 164, 410, 164, 410, 262, 400, 262));
      for (const [x, y] of [[284, 140], [408, 140], [284, 268], [408, 268]]) p.carve(x, y, 7, 7, { depth: 0.2, r: 3.5, profile: 'dome' });
      for (let i = 0; i < 6; i++) p.boss(300 + i * 7, 147, 3, 7, { z: 0.08, r: 1, bevel: 1 });
      p.group(2);
      p.dome(404, 148, 4, 4, { z: 0.72, c: PINK });
      p.group(0);
      // a sensor head, and fixings
      p.box(466, 204, 44, 120, { z: 0.84, r: 22, bevel: 13 });
      p.carve(466, 204, 24, 82, { depth: 0.16, r: 12, bevel: 4 });
      p.boss(466, 184, 18, 18, { r: 9, profile: 'dome', z: 0.16 });
      p.boss(466, 224, 18, 18, { r: 9, profile: 'dome', z: 0.16 });
      for (const [x, r] of [[150, 9], [182, 9], [214, 7]]) {
        p.dome(x, 322, r, r, { z: 0.5 });
        K.screw(p, x, 322, r * 0.7, x);
      }
      p.box(262, 322, 50, 9, { z: 0.44, r: 4, bevel: 3, profile: 'barrel' });
      p.box(240, 322, 12, 20, { z: 0.6, r: 3, bevel: 3 });
    },
    { delays: [0, 0, 0.8], tick: (set, t) => set(2, { alpha: 0.5 + 0.5 * Math.sin(t * 2.4) }) },
  );

export const control = () =>
  plate(
    'control-room',
    520,
    400,
    (p) => {
      p.box(260, 316, 500, 16, { z: 0.56, r: 4, bevel: 4 });
      p.box(50, 352, 12, 60, { z: 0.4, r: 3, bevel: 3 });
      p.box(470, 352, 12, 60, { z: 0.4, r: 3, bevel: 3 });
      K.monitor(p, 30, 156, 146, 100);
      K.monitor(p, 187, 140, 146, 116);
      K.monitor(p, 344, 156, 146, 100);
      p.box(260, 296, 136, 18, { z: 0.72, r: 4, bevel: 4 });
      for (let i = 0; i < 12; i++) p.boss(202 + i * 10.6, 296, 8, 11, { z: 0.07, r: 2, bevel: 2 });
      K.radio(p, 440, 318, 0.3, 1.5708);
      p.group(1);
      p.with(cut, (q) => {
        K.trace(q, 46, 196, 114, 12, 1);
        K.trace(q, 46, 230, 114, 8, 4);
        q.line(260, 156, 260, 240).line(204, 198, 316, 198);
        q.rect(212, 208, 22, 18).line(276, 228, 306, 228).line(282, 228, 282, 210).line(292, 228, 292, 210).line(302, 228, 302, 210);
        q.circle(288, 176, 9, 12).line(214, 182, 246, 166, 246, 182);
        q.circle(417, 206, 32, 30).circle(417, 206, 17, 20).line(417, 170, 417, 242).line(381, 206, 453, 206);
      });
      p.group(4);
      p.with({ ...pink, w: 3 }, (q) => q.dot(433, 194, 4.4).dot(401, 222, 3.4).dot(148, 174, 3.4));
      p.group(0);
      K.clockFace(p, 430, 74, 40);
      p.group(2);
      p.with({ ...bar, w: 3.6 }, (q) => q.line(430, 74, 430, 54));
      p.group(3);
      p.with({ ...bar, w: 2.6 }, (q) => q.line(430, 74, 430, 44));
      p.group(5);
      p.with({ ...bar, w: 4.2, r: 0.26 }, (q) => q.text('24', 56, 40, 54));
    },
    {
      delays: [0, 0.4, 0.3, 0.3, 0.75, 0.2],
      waves: [[417, 206]],
      tick(set, t) {
        const d = new Date();
        const m = d.getMinutes() + d.getSeconds() / 60;
        set(2, { rot: (((d.getHours() % 12) + m / 60) / 12) * TAU, px: 430, py: 74 });
        set(3, { rot: (m / 60) * TAU, px: 430, py: 74 });
        set(4, { alpha: 0.45 + 0.55 * Math.abs(Math.sin(t * 1.6)) });
      },
    },
  );

export const response = () =>
  plate(
    'armed-response',
    520,
    400,
    (p) => {
      const G = 310;
      K.ground(p, -20, 540, G, 60);
      p.group(4);
      p.with({ ...cut, w: 2, on: 24, off: 18 }, (q) => q.line(-40, G + 40, 560, G + 40));
      p.group(5);
      p.with(cut, (q) => q.line(468, G - 96, 512, G - 96).line(476, G - 74, 520, G - 74).line(470, G - 52, 506, G - 52));
      p.group(6);
      K.radio(p, 70, 150, 0.52, -0.1);
      p.group(0);
      K.vehicle(p, 62, G, 1, 1);
    },
    {
      delays: [0, 0.12, 0.45, 0.45, 0, 0.6, 0.5],
      tick(set, t) {
        set(2, { rot: -t * 2.2, px: 62 + 88, py: 310 - 27 });
        set(3, { rot: -t * 2.2, px: 62 + 312, py: 310 - 27 });
        set(4, { x: ((t * 60) % 42) - 21 });
        set(5, { x: Math.sin(t * 5) * 3 });
        set(1, { y: Math.sin(t * 6.3) * 0.7 });
      },
    },
  );

/* ================================================================== our approach: the property from above, as a model */
const CAMS = [[660, 400, 0.35, 1.25], [160, 400, 1.9, 2.8], [160, 140, 3.5, 4.4], [520, 140, 5.05, 5.95]];
export const sitePlan = () =>
  plate(
    'site-plan',
    900,
    700,
    (p) => {
      p.box(450, 600, 900, 8, { z: 0.36, r: 2, bevel: 2 }); // kerb
      p.with({ ...cut, w: 2, on: 18, off: 14 }, (q) => q.line(0, 652, 900, 652));
      p.fill(p.rectPts(60, 60, 780, 520), PAPER, 1, 0.24); // the plot
      p.carve(635, 487, 138, 166, { depth: 0.1, r: 3, bevel: 3 }); // driveway
      p.with(fine, (q) => {
        for (let y = 418; y < 566; y += 14) q.line(570, y, 700, y);
      });
      for (const [x, y, w, h] of [[450, 66, 780, 12], [66, 320, 12, 520], [834, 320, 12, 520], [310, 574, 500, 12], [775, 574, 130, 12]]) p.box(x, y, w, h, { z: 0.66, r: 2, bevel: 3 });
      p.tube([[712, 592], [862, 592]], { w: 7, z: 0.5 }); // the gate, open along the wall
      p.group(2);
      for (const [x, y, r] of [[764, 150, 36], [770, 286, 28], [122, 496, 34], [300, 506, 26], [116, 122, 24]]) {
        p.dome(x, y, r, r, { z: 0.66 });
        p.dome(x - r * 0.3, y - r * 0.3, r * 0.5, r * 0.5, { z: 0.74 });
      }
      p.group(1);
      const roof = [[160, 140], [520, 140], [520, 230], [660, 230], [660, 400], [160, 400]];
      p.fill(roof, PAPER, 1, 0.8);
      p.tube([[160, 140], [290, 270], [160, 400]], { w: 5, z: 0.12, base: 0.8 });
      p.tube([[290, 270], [560, 315], [660, 230]], { w: 5, z: 0.12, base: 0.8 });
      p.tube([[560, 315], [660, 400]], { w: 5, z: 0.12, base: 0.8 });
      p.tube([[520, 140], [430, 230]], { w: 5, z: 0.12, base: 0.8 });
      p.with(fine, (q) => q.hatch(roof, Math.PI / 2, 14));
      // the panel in the house, and the cable runs to it
      p.group(6);
      p.box(345, 311, 34, 26, { z: 1.04, r: 4, bevel: 4, c: PINK });
      for (const run of [[[345, 324], [345, 400]], [[362, 311], [660, 311]], [[328, 311], [160, 311]], [[345, 298], [345, 140]], [[660, 400], [725, 400], [725, 552]]]) p.tube(run, { w: 4, z: 0.09, base: 0.8 });
      p.tube([[660, 400], [725, 400], [725, 552]], { w: 4.5, z: 0.36 });
      // cameras at the corners, the gate motor, and the beam posts
      p.group(3);
      p.box(725, 559, 20, 16, { z: 1.0, r: 4, bevel: 4, c: PINK });
      for (const [x, y] of CAMS) p.dome(x, y, 10, 10, { z: 1.14, c: PINK });
      for (const [x, y] of [[84, 556], [84, 84], [816, 84], [816, 556], [556, 556]]) p.box(x, y, 11, 11, { z: 0.95, r: 3, bevel: 3, c: PINK });
      CAMS.forEach(([x, y, a0, a1], i) => {
        p.group(8 + i);
        K.viewCone(p, x, y, a0, a1, 124);
      });
      p.group(5);
      p.with({ ...pink, w: 1.6, on: 9, off: 6 }, (q) => q.poly([[84, 556], [84, 84], [816, 84], [816, 556]]).line(84, 556, 556, 556));
      p.group(7);
      p.disc(862, 26, 15, { z: 0.5, bevel: 4 });
      p.fill([[862, 8], [869, 34], [862, 28], [855, 34]], PAPER, 1, 0.85);
    },
    {
      delays: [0, 0.15, 0.3, 0.5, 0, 0.66, 0.42, 0.2, 0.55, 0.6, 0.65, 0.7],
      waves: [[345, 311]],
      tick(set, t) {
        CAMS.forEach(([px, py], i) => set(8 + i, { rot: Math.sin(t * 0.5 + i * 1.3) * 0.16, px, py }));
        set(5, { alpha: 0.7 + 0.3 * Math.sin(t * 2) });
      },
    },
  );

/* ================================================================== armed response at night: the street */
const LAMPS = [220, 820, 1300, 1760, 2180];
export const street = () =>
  plate(
    'street',
    2400,
    560,
    (p) => {
      const G = 430;
      p.group(3);
      p.dome(1960, 86, 34, 34, { z: 0.5 });
      p.group(1);
      for (const [x, w, h, r] of [[90, 300, 150, 70], [560, 260, 170, 80], [1020, 320, 140, 64], [1500, 280, 160, 76], [2010, 300, 150, 70]]) K.house(p, x, G, w, h, { roof: r, door: false, lit: 0.95 });
      K.tree(p, 470, G, 1.1);
      K.tree(p, 1410, G, 1.25);
      K.tree(p, 1900, G, 1.0);
      p.group(0);
      for (const [x0, x1] of [[40, 300], [420, 760], [880, 1240], [1360, 1700], [1820, 2110], [2230, 2400]]) K.wall(p, x0, x1, G, 96, [x0 + 11, x1 - 11]);
      for (const x of [300, 760, 1240, 1700, 2110]) K.gate(p, x + 4, G, 112, 104, 12);
      K.ground(p, 0, 2400, G, 34);
      p.group(4);
      p.with({ ...cut, w: 2.2, on: 34, off: 26 }, (q) => q.line(0, G + 82, 2400, G + 82));
      p.group(2);
      for (const x of LAMPS) K.lamp(p, x, G, 250);
      // what the street lamps throw on the wall (light only: a fill with no height)
      for (const x of LAMPS) p.fill([[x + 33, G - 238], [x + 45, G - 238], [x + 150, G + 34], [x - 70, G + 34]], INK, 0.13, 0);
      p.group(5);
      for (const [x0, x1] of [[58, 282], [438, 742], [898, 1222], [1378, 1682], [1838, 2092]]) K.beam(p, x0, x1, G - 104);
    },
    { delays: [0, 0.1, 0.3, 0.2, 0, 0.5], tick: (set, t) => set(5, { alpha: 0.6 + 0.4 * Math.sin(t * 2.1) }) },
  );

export const patrol = () =>
  plate(
    'vehicle',
    420,
    150,
    (p) => {
      K.vehicle(p, 10, 140, 1, 0, 1);
      // its headlights, as light on the wall ahead of it
      p.group(3);
      p.fill([[20, 74], [-210, 30], [-210, 150], [20, 96]], INK, 0.26, 0);
    },
    {
      delays: [0, 0.4, 0.4, 0.2],
      // (on the wall it keeps its place while the street runs past, so its wheels turn with the distance travelled)
      tick(set, t, env) {
        const rot = env ? -env.travel / 27 : -t * 3;
        set(1, { rot, px: 98, py: 113 });
        set(2, { rot, px: 322, py: 113 });
        set(0, { y: Math.sin(t * 7) * 0.6 });
      },
    },
  );

/* ================================================================== who we work for */
export const home = () =>
  plate('home', 340, 240, (p) => {
    const G = 200;
    K.house(p, 86, G, 190, 96, { roof: 54 });
    K.wall(p, 10, 150, G, 44, [21, 139]);
    K.gate(p, 154, G, 70, 52, 11);
    K.wall(p, 228, 330, G, 44, [239, 319]);
    K.ground(p, 0, 340, G, 22);
    p.with({ ...pink, w: 1.5, on: 7, off: 5 }, (q) => q.line(26, G - 62, 134, G - 62).line(244, G - 62, 314, G - 62));
  });

export const shop = () =>
  plate('business', 340, 240, (p) => {
    const G = 200;
    p.fill(p.rectPts(40, G - 150, 260, 150), PAPER, 1, 0.45);
    p.box(170, G - 153, 280, 10, { z: 0.64, r: 2, bevel: 2 });
    p.boss(170, G - 124, 220, 24, { z: 0.14, r: 2, bevel: 2 }); // the sign board, left blank
    p.carve(125, G - 35, 130, 70, { depth: 0.22, r: 2, bevel: 2 });
    p.carve(241, G - 35, 62, 70, { depth: 0.22, r: 2, bevel: 2 });
    p.with(rib, (q) => q.line(125, G - 68, 125, G - 2).line(241, G - 68, 241, G - 2));
    p.fill([[54, G - 100], [286, G - 100], [298, G - 80], [42, G - 80]], PAPER, 1, 0.8); // awning
    p.with(cut, (q) => {
      for (let x = 70; x < 290; x += 22) q.line(x, G - 99, x - 5, G - 81);
    });
    K.ground(p, 0, 340, G, 22);
    p.with({}, (q) => {
      q.move(296, G - 128).zoom(-0.2, 0.2);
      K.bulletCam(q, 0, 0, 1, 0.5);
    });
  });

export const complex = () =>
  plate('complex', 340, 240, (p) => {
    const G = 200;
    for (const x of [20, 120, 220]) {
      p.fill([[x, G - 60], [x, G - 110], [x + 50, G - 146], [x + 100, G - 110], [x + 100, G - 60]], PAPER, 1, 0.4);
      p.carve(x + 50, G - 91, 28, 26, { depth: 0.2, r: 2, bevel: 2 });
    }
    K.wall(p, 0, 108, G, 60, [97]);
    p.box(149, G - 46, 62, 92, { z: 0.72, r: 2, bevel: 3 }); // the guard house
    p.box(149, G - 96, 78, 9, { z: 0.88, r: 2, bevel: 2 });
    p.carve(149, G - 61, 42, 30, { depth: 0.24, r: 2, bevel: 2 });
    p.box(202, G - 22, 12, 44, { z: 0.95, r: 3, bevel: 3 }); // the boom
    p.fill([[202, G - 40], [336, G - 52], [336, G - 44], [202, G - 32]], PAPER, 1, 1.0);
    for (let i = 0; i < 4; i++) p.fill([[222 + i * 30, G - 41.6 - i * 2.7], [236 + i * 30, G - 42.9 - i * 2.7], [236 + i * 30, G - 34.9 - i * 2.7], [222 + i * 30, G - 33.6 - i * 2.7]], PINK, 1, 1.04);
    K.ground(p, 0, 340, G, 22);
  });

/* ================================================================== about: the rings from Newcastle Central outwards */
const PINGS = [[352, 262], [238, 344], [398, 372], [214, 208], [322, 150]];
export const reach = () =>
  plate(
    'coverage',
    600,
    600,
    (p) => {
      const c = 300;
      p.disc(c, c, 262, { z: 0.14, bevel: 10 });
      p.ring(c, c, 246, { w: 9, z: 0.22, base: 0.14 });
      p.ring(c, c, 160, { w: 11, z: 0.26, base: 0.14 });
      p.ring(c, c, 78, { w: 13, z: 0.3, base: 0.14 });
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * TAU;
        const big = i % 6 === 0;
        p.box(c + Math.cos(a) * 278, c + Math.sin(a) * 278, big ? 16 : 9, 4, { z: 0.3, r: 2, bevel: 2, rot: a });
      }
      p.with(fine, (q) => q.line(c - 240, c, c - 18, c).line(c + 18, c, c + 240, c).line(c, c - 240, c, c - 18).line(c, c + 18, c, c + 240));
      // (the names of the three rings are real text laid over the drawing by the page: lettering this small does not carve well)
      p.group(3);
      p.dome(c, c, 12, 12, { z: 0.8, c: PINK });
      p.group(2);
      p.with({ ...pink, w: 1.8 }, (q) => q.line(c, c, c + 246, c));
      p.with({ ...pink, w: 1.1, a: 0.5, on: 2, off: 6 }, (q) => q.arc(c, c, 246, -0.5, 0).arc(c, c, 160, -0.5, 0).arc(c, c, 78, -0.5, 0));
      PINGS.forEach(([x, y], i) => {
        p.group(4 + i);
        p.with({ ...pink, w: 3 }, (q) => q.dot(x, y, 5));
        p.with({ ...pink, w: 1.1 }, (q) => q.circle(x, y, 10, 14));
      });
    },
    {
      delays: [0, 0.5, 0.6, 0.4, 0.7, 0.74, 0.78, 0.82, 0.86],
      waves: [[300, 300]],
      tick(set, t) {
        set(2, { rot: t * 0.5, px: 300, py: 300 });
        PINGS.forEach(([px, py], i) => {
          const ph = (t * 0.4 + i * 0.21) % 1;
          set(4 + i, { scale: 0.7 + ph * 1.1, px, py, alpha: 1 - ph });
        });
      },
    },
  );

/* ================================================================== contact: the globe of the logo, large and in pink */
export const world = () =>
  plate(
    'globe',
    520,
    520,
    (p) => {
      K.globe(p, 260, 260, 214, { w: 3.4 });
      p.group(1);
      p.ring(260, 260, 236, { w: 6, z: 0.2 });
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * TAU;
        p.box(260 + Math.cos(a) * 250, 260 + Math.sin(a) * 250, i % 4 ? 6 : 12, 3, { z: 0.26, r: 1.5, bevel: 1.5, rot: a });
      }
    },
    { delays: [0, 0.4], tick: (set, t) => set(1, { rot: t * 0.05, px: 260, py: 260 }) },
  );

export const all = () => [hero(), alarm(), gates(), cctv(), hardware(), control(), response(), sitePlan(), street(), patrol(), home(), shop(), complex(), reach(), world()];
