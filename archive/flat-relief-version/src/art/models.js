// The equipment, modelled in three dimensions (src/art/solids.js) and sunk into the wall as sculpture: a bullet camera, an
// indoor motion sensor, a sliding-gate motor. Each is one thing, shown large, posed a little towards the viewer so its form
// reads. They are generic models of the kind of equipment a security installer fits, not copies of any maker's product.
// Axes: x right, y down, z out of the wall. Each function returns triangles (x y z tint) around its own origin.
import { Solid, smooth, gearOutline } from './solids.js';

const TAU = Math.PI * 2;
const HALF = Math.PI / 2;

// a screw head: a low dome with a slot bar across it
function screw(s, x, y, z, r = 4.6, turn = 0.5) {
  s.push().move(x, y, z).scale(1, 1, 0.55).sphere(r, 12).pop();
  s.push().move(x, y, z + r * 0.5).rotZ(turn).rbox(r * 1.5, r * 0.3, r * 0.3, 0.6, 2).pop();
}

// a cable along the wall through the given [x, y] points, with saddle clips
export function cable(s, pts, r = 6.5, every = 3) {
  const path = smooth(pts.map(([x, y]) => [x, y, r * 0.9]), 12);
  s.tube(path, r, 10);
  for (let i = 12; i < path.length - 6; i += 12 * every) {
    const a = Math.atan2(path[i + 1][1] - path[i - 1][1], path[i + 1][0] - path[i - 1][0]);
    s.push().move(path[i][0], path[i][1], r * 0.9).rotZ(a + HALF);
    s.rbox(r * 5.2, r * 1.5, r * 2.5, 3, 4);
    screw(s, -r * 2, 0, r * 1.2, r * 0.42, 0.3);
    screw(s, r * 2, 0, r * 1.2, r * 0.42, 1.2);
    s.pop();
  }
}

/* ------------------------------------------------------------------ a bullet camera on its wall mount */
export function bulletCamera() {
  const s = new Solid();
  // the round back box on the wall, and its screws
  s.push().rotY(-HALF).lathe([[0, 62], [12, 62], [17, 57], [17, 45], [27, 41], [27, 0]], 64).pop();
  for (let i = 0; i < 3; i++) screw(s, Math.cos(i * 2.094 + 0.4) * 51, Math.sin(i * 2.094 + 0.4) * 51, 17, 4.8, i);
  // the arm, the knuckle and its locking ring
  s.tube([[0, 0, 22], [0, 0, 58], [8, 4, 72]], 15, 18);
  s.push().move(12, 6, 78).sphere(23, 26).pop();
  s.push().move(12, 6, 78).rotZ(0.36).rotY(-0.66);
  s.lathe([[14, 23], [16, 27], [26, 27], [28, 24]], 40);
  // the body: a cylinder with a domed back, aimed down to the right and out towards the viewer
  s.move(30, 0, 0);
  s.lathe([[-16, 0], [-15, 14], [-10, 27], [-2, 35], [8, 38.5], [150, 38.5], [152, 41], [171, 41], [174, 39], [174, 34.5], [170, 34.5], [170, 0]], 72);
  s.lathe([[24, 38.5], [25.5, 40], [27, 38.5]], 72);
  s.lathe([[118, 38.5], [119.5, 40], [121, 38.5]], 72);
  // the face: the lens in its bezel, a ring of infra-red lights round it, a light sensor
  s.lathe([[170, 20], [172.5, 19], [172.5, 16.5], [170, 16]], 40);
  s.lathe([[170, 15], [173.5, 14.5], [178, 9.5], [179.5, 0]], 36);
  for (let k = 0; k < 10; k++) s.push().move(170, Math.cos((k / 10) * TAU + 0.3) * 27, Math.sin((k / 10) * TAU + 0.3) * 27).lathe([[0, 4.6], [2.2, 4.1], [3.6, 2.2], [3.9, 0]], 14).pop();
  s.tint = 1;
  s.push().move(170.5, 30, 12).sphere(2.4, 10).pop();
  s.tint = 0;
  // the sunshield over the top, with the thumb screw that holds it
  s.lathe([[-8, 42], [188, 42], [188, 45], [-8, 45], [-8, 42]], 44, Math.PI - 1.32, Math.PI + 1.32);
  s.push().move(96, -45, 0).rotZ(-HALF).lathe([[0, 6.5], [5, 6.5], [6.5, 5], [6.5, 0]], 14).pop();
  // the gland where the cable leaves the back
  s.lathe([[-24, 9], [-16, 10], [-12, 13]], 20);
  s.tube(smooth([[-22, 0, 0], [-46, 4, -6], [-60, 26, -30], [-56, 52, -62]], 8), 6.5, 10);
  s.pop();
  // the cable: out of the back box and away down the wall
  cable(s, [[-50, 26], [-78, 110], [-56, 220], [-118, 330], [-96, 470], [-140, 600]]);
  return s.done();
}

/* ------------------------------------------------------------------ an indoor motion sensor (a passive infra-red detector) */
export function motionSensor() {
  const s = new Solid();
  // the wall bracket: a small base, a ball and a neck
  s.push().rotY(-HALF).lathe([[0, 32], [8, 32], [12, 26], [12, 15], [34, 11], [34, 0]], 44).pop();
  screw(s, -20, -14, 10, 3.6, 0.4);
  screw(s, 20, 14, 10, 3.6, 1.4);
  s.push().move(0, 0, 40).sphere(16, 22).pop();
  // the body, tipped forward to look down into the room and turned a little
  s.push().move(0, 30, 74).rotX(-0.3).rotY(0.36);
  s.rbox(100, 156, 58, 22, 10);
  s.push().move(0, 0, 2).rbox(104, 6, 60, 3, 4).pop(); // the seam where the cover closes
  // the lens: a curved window low on the face, moulded in segments
  s.push().move(0, 30, 27).scale(1, 0.92, 0.4).sphere(42, 30).pop();
  for (let i = -3; i <= 3; i++) {
    const y = 30 + i * 9.5;
    const half = Math.sqrt(Math.max(0.05, 1 - ((i * 9.5) / 38.6) ** 2)) * 40;
    const pts = [];
    for (let k = -4; k <= 4; k++) {
      const x = (k / 4) * half;
      pts.push([x, y, 27.6 + 16.8 * Math.sqrt(Math.max(0, 1 - (x / 42) ** 2 - ((y - 30) / 38.6) ** 2))]);
    }
    s.tube(pts, 0.9, 6);
  }
  for (let k = -1; k <= 1; k++) s.tube([[k * 14, -6, 29.6], [k * 14, 30, 44.4 - Math.abs(k) * 1.2], [k * 14, 66, 29.6]], 0.9, 6);
  // the indicator window above it, and its light
  s.push().move(0, -50, 29).rbox(34, 13, 5, 3, 3).pop();
  s.tint = 1;
  s.push().move(0, -50, 32).sphere(3, 10).pop();
  s.tint = 0;
  // the row of vents under the lens
  for (let k = -2; k <= 2; k++) s.push().move(k * 11, 70, 28.5).rbox(6, 2.4, 3, 1, 2).pop();
  s.pop();
  // its cable, up and away
  cable(s, [[0, -30], [-6, -110], [40, -200], [20, -320], [70, -430]], 5.5);
  return s.done();
}

/* ------------------------------------------------------------------ the motor of a sliding gate, with the rack it drives */
export function gateMotor() {
  const s = new Solid();
  s.push().rotX(-0.16).rotY(-0.42);
  // the base plate and its anchor bolts
  s.push().move(0, 100, 0).rbox(310, 16, 156, 5, 4).pop();
  for (const [x, z] of [[-132, 56], [132, 56], [-132, -56], [132, -56]]) s.push().move(x, 93, z).rotZ(-HALF).lathe([[0, 9.5], [7, 9.5], [8.5, 7.5], [8.5, 0]], 6).pop();
  // the gearbox, the cover over the electronics, and the lid seam between them
  s.push().move(0, 40, 0).rbox(224, 108, 124, 13, 8).pop();
  s.push().move(0, -52, 0).rbox(232, 92, 130, 34, 10).pop();
  s.push().move(0, -10, 0).rbox(236, 9, 134, 4, 5).pop();
  // the manual release: a thumbwheel with a lock barrel, on the front
  s.push().move(-52, 40, 62).rotY(-HALF);
  s.lathe([[0, 26], [10, 26], [13, 22], [13, 0]], 36);
  s.lathe([[13, 9], [18, 9], [19, 7], [19, 0]], 20);
  s.pop();
  s.push().move(-52, 40, 82).rotZ(0.5).rbox(14, 3, 3, 1, 2).pop();
  // cooling vents on the front, and the maker's plate (left blank)
  for (let k = 0; k < 6; k++) s.push().move(24 + k * 13, 42, 62).rbox(5.5, 56, 5, 2.5, 3).pop();
  s.push().move(40, -52, 65).rbox(96, 30, 4, 4, 4).pop();
  // the output pinion on its shaft, at the gate side
  s.push().move(-146, 62, 24);
  s.extrude(gearOutline(36, 15), 20);
  s.push().move(0, 0, 20).scale(1, 1, 0.5).sphere(13, 16).pop();
  s.pop();
  // the warning light on top
  s.tint = 1;
  s.push().move(64, -102, 0).scale(1, 0.72, 1).sphere(17, 18).pop();
  s.tint = 0;
  s.push().move(64, -96, 0).rbox(42, 6, 42, 3, 4).pop();
  // the rack along the bottom of the gate, and a length of the gate itself
  const teeth = [[-560, 6]];
  for (let x = -560, i = 0; x < -110; x += 9, i++) teeth.push([x, i % 2 ? 26 : 18], [x + 9, i % 2 ? 26 : 18]);
  teeth.push([-110, 6]);
  s.push().move(0, 0, 26).extrude(teeth, 16).pop();
  s.tube([[-580, -2, 34], [-100, -2, 34]], 9, 12);
  s.tube([[-580, -250, 34], [-100, -250, 34]], 8, 12);
  for (let x = -560; x <= -120; x += 44) s.tube([[x, -2, 34], [x, -250, 34], [x, -268, 34]], 6.5, 10);
  s.pop();
  // the supply cable, in from the right
  cable(s, [[150, 86], [230, 60], [300, 120], [420, 90], [520, 150]], 6.5);
  return s.done();
}
