// The house in section 04: where its 3D model is, how the page looks at it, and where each part of the system belongs on it.
//
// The model is public/models/house.bin. tools/bake-model.py makes it from a GLB that was made on Higgsfield from a picture
// of a plaster scale model (the story, the two jobs and what is still to settle are in CLIENT.md). In the model's own
// space x runs to the right, y up and z towards the street; 0, 0, 0 is the middle of the plot at its underside, and the
// longer half of the plot is 1 long (the plot is 1.75 by 2). The ground is 0.05 up and the house's walls stand to 0.26.
// The places below were read off .snaps/model/top.png, which that tool draws with a grid on it.
//
// It is an illustration: a house like many, not a client's, and nothing on it is a brand.
const rad = Math.PI / 180;

export const HOUSE = {
  url: '/models/house.bin',
  fine: '/models/house-fine.bin', // the same house with twice the detail and more: fetched when the pointer first comes over the house, or a number is pressed (never on a phone)
  tilt: 52, // how far above the ground the eye is while the whole house is in view, in degrees
  across: 2.72, // how many of the model's units the box holds from side to side: enough for the plot whichever way it is turned
  shape: 1.16, // the box: its width to its height
  rest: [0, 0.16, 0], // what the eye looks at then (it falls in the middle of the box): a little over the middle of the plot
  sway: 3.5, // it is never quite still: it turns this many degrees either way, slowly
  ground: 0.051, // how high the ground and the floors are (what stands up from them is what turns pink)
  // It is pressed nearly flat, like a relief: for each unit a place is nearer the eye it stands only this much further out
  // of the wall (in the wall's own heights), and the place looked at stands this far out. Both are the same on every
  // screen, so the corner furthest from the eye never sinks into the wall on a big one.
  deep: 0.62,
  out: 0.8,
  air: 0.78, // how much darker a place is that sees little of the sky (the foot of a wall, a narrow room): 0 not at all
  // Going inside (a number is pressed): the eye travels to that part of the house and comes down to it.
  //   zoom  how many times bigger the house is drawn there; hop: how big while the eye still has a way to go across it
  //   tilt  how far above the ground the eye is then
  //   lens  how strong the perspective is: 1 over how far the eye is from what it looks at, in units (0: none, as when
  //         the whole house is in view)
  //   deep  how many times further things then stand out of the wall
  //   kerb  the walls in the way of a part are cut down to low walls (each part's cut, below): this is how high over
  //         the floor they are left (a sofa or a bed is lower than that, and is left whole)
  //   pad   how much bigger than the box the window is that the house is then seen through, as a share of the box's width
  //   stem  how high over its part a number then floats, as a share of how high it floats over the whole house
  //   dev   the part's device (DEVICES, below) comes out of the plaster in the window's bottom right corner once the eye
  //         has arrived: this is how much of the window's shorter side it may take. slide: how far the house moves up
  //         and to the left to make room for it, as shares of the box's width and height
  near: { zoom: 3, hop: 1.3, tilt: 44, lens: 0.5, deep: 1.7, kerb: 0.058, pad: 0.12, stem: 0.5, dev: 0.47, slide: [0.13, 0.1] },
  // For each part (content/systems.mjs):
  //   at    where its number floats: straight above the thing it names, on a stem that comes down to it (to the height
  //         of spot), so that the number never covers what has turned pink
  //   spot  the middle of what turns pink for it, and how far the pink reaches
  //   yaw   how the house is turned to show it, in degrees (0: seen from the street; more: the left side comes round)
  //   focus what the eye looks at once it has gone inside; turn: how the house is turned then; zoom, tilt: its own, where
  //         the ones in near do not suit it
  //   cut   [x, z]: the walls in the eye's way are cut down along these two lines of the model, read off the top view:
  //         whatever is in front of the line at that z (towards the street), and whatever is beyond the line at that x
  //         on the eye's side (its right when turn is less than 0, its left otherwise). The lines lie just inside the
  //         room's own near walls, so those walls go down whole. The gate, the camera and the windows are seen from the
  //         street with nothing in the way: no cut.
  parts: {
    gate: { at: [0.31, 0.36, 0.95], spot: [0.46, 0.1, 0.94, 0.3], yaw: -16, focus: [0.5, 0.1, 0.92], turn: -24, zoom: 2.5 }, // the motor's box, and the gate beside it
    cctv: { at: [0.78, 0.44, 0.38], spot: [0.78, 0.2, 0.38, 0.17], yaw: -46, focus: [0.68, 0.14, 0.46], turn: -40, zoom: 2.8 }, // the garage's corner over the driveway
    beams: { at: [-0.42, 0.44, 0.62], spot: [-0.42, 0.14, 0.62, 0.24], yaw: 26, focus: [-0.42, 0.13, 0.6], turn: 16, zoom: 2.9 }, // the lounge's windows
    motion: { at: [-0.45, 0.34, 0.27], spot: [-0.45, 0.08, 0.27, 0.3], yaw: 44, focus: [-0.44, 0.08, 0.26], turn: 36, zoom: 2.9, cut: [-0.64, 0.58] }, // the lounge
    smoke: { at: [-0.2, 0.34, -0.27], spot: [-0.2, 0.08, -0.27, 0.24], yaw: 68, focus: [-0.2, 0.08, -0.25], turn: 58, zoom: 3.1, cut: [-0.4, 0.02] }, // the kitchen
    panel: { at: [-0.17, 0.44, 0.33], spot: [-0.17, 0.15, 0.33, 0.17], yaw: -26, focus: [-0.12, 0.12, 0.33], turn: -34, zoom: 3.4, cut: [-0.05, 0.4] }, // the passage wall inside the front door
    recorder: { at: [0.22, 0.34, 0.12], spot: [0.22, 0.1, 0.12, 0.16], yaw: -38, focus: [0.2, 0.09, 0.14], turn: -30, zoom: 3.4, cut: [0.34, 0.4] }, // the study's desk
    panic: { at: [0.19, 0.34, -0.28], spot: [0.19, 0.09, -0.28, 0.22], yaw: -72, focus: [0.18, 0.09, -0.25], turn: -60, zoom: 3.1, cut: [0.34, 0.02] }, // beside the bed
  },
};

// The walk through the house (7 Dec 2026). Once the parts are being read, the eye goes in at a person's height and stands
// in each part's room, looking at where its device belongs. Between parts it rises over the walls (the model has no
// roof), glides across and comes down into the next room, so it never passes through a wall. A metre is about 0.08 of
// the model's units (the walls stand 0.21 over the floor), so a person's eye is about 0.13 over the floor at 0.051.
//   eye   where the eye stands; look: what it looks at
//   fov   how wide it sees, in degrees from the top of the window to the bottom
//   lift  while it still has a long way to go it rises to look down from this tilt, with this lens and zoom (the
//         house drawn this many times bigger than when it is whole); reach: how far (in units across the plot) it
//         has to go for the whole rise; rate: how quickly it gets where it is going (higher is quicker)
export const WALK = {
  fov: 64,
  lift: { tilt: 58, lens: 0.6, zoom: 1.5, reach: 0.4 },
  rate: 1.7,
  stops: {
    gate: { eye: [0.62, 0.18, 0.66], look: [0.47, 0.11, 0.94] }, // on the driveway, facing the gate and its motor
    cctv: { eye: [0.56, 0.18, 0.82], look: [0.76, 0.21, 0.4] }, // by the gate, looking back at the garage's corner
    beams: { eye: [-0.22, 0.19, 0.97], look: [-0.42, 0.13, 0.6] }, // in the front garden, facing the lounge's windows
    motion: { eye: [-0.24, 0.18, 0.52], look: [-0.5, 0.12, 0.22] }, // in the lounge, across from the couch
    smoke: { eye: [-0.1, 0.185, 0.05], look: [-0.21, 0.12, -0.32] }, // where the passage opens into the kitchen (closer, the island filled the view)
    panel: { eye: [-0.5, 0.18, 0.5], look: [-0.19, 0.14, 0.3] }, // from the lounge, facing the wall it shares with the passage (the passage itself is roofed over in the model)
    recorder: { eye: [0.08, 0.18, 0.4], look: [0.22, 0.1, 0.14] }, // in the study, behind the desk
    panic: { eye: [0.08, 0.18, -0.02], look: [0.2, 0.1, -0.28] }, // in the bedroom, by the door
  },
};
// The eye's settings for a stop: what it looks at, how it is turned and tilted, the lens (1 over how far the eye is
// from what it looks at), and that distance
export function stopView(stop) {
  const v = [stop.eye[0] - stop.look[0], stop.eye[1] - stop.look[1], stop.eye[2] - stop.look[2]];
  const d = Math.hypot(v[0], v[1], v[2]);
  return { focus: stop.look, yaw: Math.atan2(-v[0], v[2]) / rad, tilt: Math.asin(v[1] / d) / rad, lens: 1 / d, d };
}

// The way the page looks at the model: turned by yaw about its upright, seen from tilt degrees above the ground. Nine
// numbers, a row at a time, that take a place in the model to the screen: x to the right, y down, z out of the wall.
// The device of each part, by the part's id: a sculpture of its own (public/relief, made by tools/bake-relief.py from a
// picture; src/art/relief.js fetches it), which comes out of the plaster when the eye arrives at the part.
//   name  the piece; box: the part of its picture the piece itself takes up (left, top, right, bottom, as parts of the
//         picture: bake-relief.py prints it)
// The model of the house has no devices on it, so this is where a visitor sees what the part is. Generic equipment, no brand.
export const DEVICES = {
  gate: { name: 'gate-motor', box: [0.08, 0.1, 0.93, 0.87] },
  cctv: { name: 'camera', box: [0.1, 0.07, 0.93, 0.76] },
  beams: { name: 'beams', box: [0.174, 0.098, 0.917, 0.921] },
  motion: { name: 'motion-sensor', box: [0.1, 0.13, 0.92, 0.93] },
  smoke: { name: 'smoke-detector', box: [0.121, 0.071, 0.907, 0.755] },
  panel: { name: 'control-panel', box: [0.062, 0.11, 0.958, 0.745] },
  recorder: { name: 'recorder', box: [0.021, 0.023, 0.97, 0.925] },
  panic: { name: 'panic-button', box: [0.222, 0.16, 0.882, 0.747] },
};

export function look(yaw, tilt = HOUSE.tilt) {
  const ct = Math.cos(yaw * rad);
  const st = Math.sin(yaw * rad);
  const cf = Math.cos(tilt * rad);
  const sf = Math.sin(tilt * rad);
  return [ct, 0, st, -sf * st, -cf, sf * ct, -cf * st, sf, cf * ct];
}
// where a place in the model falls on the screen, as [x, y, out of the wall] in the model's units from its 0, 0, 0
export const place = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];
