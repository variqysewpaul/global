// A PLACEHOLDER: the plan of a house, for the part of the wall's page that explains a system room by room (preview.html,
// "Inside the system"). It stands in for the house that is still to be modelled, so that where each part belongs, and the
// way the page steps through them, can be judged now. It is a plan seen from above, in metres: a plot of 30 by 22 with the
// street along its foot, a house, a garage and a gate. The wall draws its lines as low ridges and fine cuts in the plaster
// (src/board/gl.js, drawLines), like the walls of an architect's model.
//
// The classes of line:
//   0  the wall round the plot        4  dashes: the edge of a patio, the middle of the street
//   1  the outside walls of the house 5  leaves: the gate, the garage door, the doors of the rooms
//   2  the walls between its rooms    6  fine cuts: paving, paths, the swing of a door, trees, furniture
//   3  glass                          7  (a part's own figure, in pink: see `figures`)

export const PLAN = { x0: -1.5, y0: -1.5, x1: 31.5, y1: 24.5 };

// what each class looks like on the wall: half its width in metres, and how far it stands out of the plaster (a minus is a cut)
export const PLAN_LOOK = {
  wide: [0.2, 0.17, 0.085, 0.05, 0.03, 0.045, 0.028, 0.05],
  cut: [0.2, 0.3, 0.22, 0.1, -0.035, 0.13, -0.035, 0.07],
};

function builder() {
  const rows = [];
  const poly = (cls, pts, closed = false) => {
    let s = 0;
    const n = pts.length;
    for (let i = 1; i < n + (closed ? 1 : 0); i++) {
      const a = pts[i - 1];
      const b = pts[i % n];
      rows.push(a[0], a[1], b[0], b[1], cls, s);
      s += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
  };
  const rect = (cls, x0, y0, x1, y1) => poly(cls, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], true);
  // an arc round (cx, cy) from the angle a0 to a1 (radians, clockwise on the page from pointing right)
  const arc = (cls, cx, cy, r, a0, a1, steps = 10) => {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const a = a0 + ((a1 - a0) * i) / steps;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    poly(cls, pts);
  };
  const ring = (cls, cx, cy, r, steps = 28) => arc(cls, cx, cy, r, 0, Math.PI * 2, steps);
  // a door: its hinge, the end of its opening when shut, and where its leaf stands when open
  const door = (hx, hy, cx, cy, ox, oy) => {
    poly(5, [[hx, hy], [ox, oy]]);
    const a0 = Math.atan2(cy - hy, cx - hx);
    let a1 = Math.atan2(oy - hy, ox - hx);
    if (a1 - a0 > Math.PI) a1 -= Math.PI * 2;
    if (a0 - a1 > Math.PI) a1 += Math.PI * 2;
    arc(6, hx, hy, Math.hypot(cx - hx, cy - hy), a0, a1, 8);
  };
  return { rows, poly, rect, arc, ring, door, done: () => new Float32Array(rows) };
}

export function housePlan() {
  const b = builder();
  const { poly, rect, ring, door } = b;
  // the wall round the plot, with an opening for the driveway gate and one for the garden gate
  poly(0, [[4.2, 22], [0, 22], [0, 0], [30, 0], [30, 22], [19, 22]]);
  poly(0, [[8.6, 22], [18, 22]]);
  // the sliding gate, the track it runs back along, its motor, and the garden gate
  poly(5, [[4.1, 21.5], [8.7, 21.5]]);
  poly(6, [[8.7, 21.5], [13.3, 21.5]]);
  rect(2, 8.95, 20.85, 9.55, 21.3);
  poly(5, [[18, 22], [19, 22]]);
  // the street: its kerb, the dip of the driveway, and the line down its middle
  poly(6, [[-1.5, 23.2], [3.6, 23.2], [4.2, 22.2]]);
  poly(6, [[8.6, 22.2], [9.2, 23.2], [31.5, 23.2]]);
  poly(4, [[-1.5, 24.3], [31.5, 24.3]]);
  // the driveway and its paving
  poly(6, [[4.0, 12.3], [4.0, 21.3]]);
  poly(6, [[8.8, 12.3], [8.8, 21.3]]);
  for (const y of [13.9, 15.8, 17.7, 19.6]) poly(6, [[4.0, y], [8.8, y]]);
  // the garage and its door
  poly(1, [[9, 5], [3.5, 5], [3.5, 12], [4.2, 12]]);
  poly(1, [[8.3, 12], [9, 12]]);
  poly(5, [[4.2, 12], [8.3, 12]]);
  // the house: its outside walls between the openings, and the glass in them
  for (const w of [
    [[9, 3], [10.5, 3]], [[13.5, 3], [16, 3]], [[17, 3], [22.5, 3]], [[25.5, 3], [27, 3], [27, 4.5]],
    [[27, 7], [27, 10.5]], [[27, 13], [27, 15], [25.5, 15]], [[22, 15], [19, 15]], [[18, 15], [14.5, 15]],
    [[11, 15], [9, 15], [9, 7.1]], [[9, 6.2], [9, 3]],
  ])
    poly(1, w);
  for (const g of [[[10.5, 3], [13.5, 3]], [[16, 3], [17, 3]], [[22.5, 3], [25.5, 3]], [[27, 4.5], [27, 7]], [[27, 10.5], [27, 13]], [[22, 15], [25.5, 15]], [[11, 15], [14.5, 15]]]) poly(3, g);
  // the walls between the rooms
  for (const w of [
    [[9, 8.5], [12, 8.5]], [[13.4, 8.5], [17, 8.5]], [[20, 8.5], [27, 8.5]],
    [[15, 3], [15, 6.9]], [[15, 7.9], [15, 8.5]],
    [[15, 6.5], [16, 6.5]], [[16.9, 6.5], [19, 6.5]], [[19.9, 6.5], [21, 6.5]],
    [[18, 3], [18, 6.5]], [[21, 3], [21, 7.2]], [[21, 8.1], [21, 8.5]],
    [[17, 8.5], [17, 10]], [[17, 12.5], [17, 15]],
    [[20, 8.5], [20, 9.2]], [[20, 10.1], [20, 15]],
  ])
    poly(2, w);
  // the doors: front, garage to kitchen, kitchen to passage, bathroom, store, and the two bedrooms
  door(18, 15, 19, 15, 18, 14);
  door(9, 6.2, 9, 7.1, 9.9, 6.2);
  door(15, 6.9, 15, 7.9, 16, 6.9);
  door(16, 6.5, 16.9, 6.5, 16, 5.6);
  door(19.9, 6.5, 19, 6.5, 19.9, 5.6);
  door(21, 8.1, 21, 7.2, 21.9, 8.1);
  door(20, 9.2, 20, 10.1, 20.9, 9.2);
  // the path from the garden gate to the front door, and the patio outside the lounge
  poly(6, [[17.9, 15.3], [17.9, 21.7]]);
  poly(6, [[19.1, 15.3], [19.1, 21.7]]);
  for (const y of [16.6, 17.9, 19.2, 20.5]) poly(6, [[17.9, y], [19.1, y]]);
  rect(4, 10.5, 15.35, 15, 18.2);
  // a little furniture, so that the rooms can be told apart: the kitchen's counter, a bath, two beds, a couch and a table
  poly(6, [[9.3, 3.9], [14.7, 3.9]]);
  poly(6, [[9.9, 3.9], [9.9, 5.4], [9.3, 5.4]]);
  rect(6, 15.35, 3.35, 16.05, 5.0);
  rect(6, 23, 3.4, 25, 5.6);
  poly(6, [[23, 3.95], [25, 3.95]]);
  rect(6, 22.4, 12.4, 24.6, 14.6);
  poly(6, [[22.4, 14.05], [24.6, 14.05]]);
  rect(6, 10.2, 12.9, 13.4, 13.9);
  ring(6, 14.9, 10.4, 0.75, 20);
  // trees
  for (const [x, y, r] of [[24.6, 19], [27.7, 18.3, 1.0], [13.4, 20.3, 1.05], [26.2, 1.5, 0.95], [5.2, 2.5], [1.8, 8.2, 1.0], [2.2, 17.5, 1.2]]) {
    ring(6, x, y, r || 1.45);
    ring(6, x, y, (r || 1.45) * 0.32, 12);
  }
  return b.done();
}

// each part's own figure on the plan, by the id it has in content/systems.mjs: all of class 7
export function figures() {
  const make = (draw) => {
    const b = builder();
    draw(b);
    return b.done();
  };
  const pings = (b, x, y) => {
    b.ring(7, x, y, 2.7, 36);
    b.ring(7, x, y, 3.4, 40);
  };
  return {
    // the gate itself, the beam across the gateway that keeps it off a car, and its motor
    gate: make((b) => {
      b.poly(7, [[4.1, 21.5], [8.7, 21.5]]);
      b.poly(7, [[4.3, 21.9], [8.5, 21.9]]);
      b.rect(7, 8.95, 20.85, 9.55, 21.3);
    }),
    // two cameras and what each can see: the gate and driveway from the corner of the garage, the garden from the house
    cctv: make((b) => {
      b.poly(7, [[4.7, 21.2], [3.3, 12.2], [10.9, 19.4]]);
      b.arc(7, 3.3, 12.2, 3.2, Math.atan2(9, 1.4), Math.atan2(7.2, 7.6), 8);
      b.poly(7, [[20.2, 21.4], [27.25, 15.25], [29.5, 21.3]]);
      b.arc(7, 27.25, 15.25, 3, Math.atan2(6.05, 2.25), Math.atan2(6.15, -7.05), 8);
    }),
    // the beams: across the lounge's sliding door and the bedroom window, and along two sides of the plot
    beams: make((b) => {
      b.poly(7, [[10.9, 15.5], [14.6, 15.5]]);
      b.poly(7, [[22.1, 15.5], [25.4, 15.5]]);
      b.poly(7, [[29.45, 0.6], [29.45, 21.4]]);
      b.poly(7, [[0.6, 0.55], [29.4, 0.55]]);
    }),
    // the sensor in the corner of the lounge, and its zones
    motion: make((b) => {
      const o = [9.35, 8.85];
      for (const deg of [9, 27, 45, 63, 81]) {
        const a = (deg * Math.PI) / 180;
        const reach = Math.min((16.7 - o[0]) / Math.cos(a), (14.7 - o[1]) / Math.sin(a), 8);
        b.poly(7, [o, [o[0] + Math.cos(a) * reach, o[1] + Math.sin(a) * reach]]);
      }
      b.arc(7, o[0], o[1], 3, 0.1, 1.47, 8);
    }),
    smoke: make((b) => pings(b, 12, 5.6)),
    // the panel, and the cable from it to each of the sensors
    panel: make((b) => {
      b.rect(7, 17.15, 8.75, 17.6, 9.5);
      b.poly(7, [[17.15, 8.85], [9.5, 8.85]]);
      b.poly(7, [[15.6, 8.85], [15.6, 5.6], [12.4, 5.6]]);
      b.poly(7, [[17.35, 9.5], [17.35, 15.5], [14.6, 15.5]]);
      b.poly(7, [[17.6, 8.9], [25.3, 8.9], [25.3, 9.6]]);
      b.poly(7, [[17.5, 9.5], [17.5, 14.5], [18.2, 14.5]]);
    }),
    // the recorder, and the cable from it to each camera
    recorder: make((b) => {
      b.rect(7, 18.9, 3.45, 20.1, 4.0);
      b.poly(7, [[18.9, 3.45], [9.35, 3.45], [9.35, 5.3], [3.85, 5.3], [3.85, 11.9]]);
      b.poly(7, [[20.1, 3.45], [26.65, 3.45], [26.65, 14.9]]);
    }),
    // one by the bed, one by the front door
    panic: make((b) => {
      pings(b, 24.9, 10.6);
      b.ring(7, 19.55, 14.3, 0.55, 14);
    }),
  };
}
