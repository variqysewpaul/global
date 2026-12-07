// The preview of the wall (preview.html). Three pieces of equipment sunk into a grey stone wall, one to a screen; the wall is
// flat until something passes over it. The cursor leaves a trail, the sculpture rises where the trail is and sinks back when
// it has gone (after immersive-g.com, and sized from it). With no cursor about, when the cursor has lain still for a while,
// and on touch screens between touches, a lamp of the wall's own wanders over whatever is in view.
// Each piece is a sculpted render, baked into two small pictures (tools/bake-relief.py writes them to public/relief), which
// the wall lights as part of its own stone (src/board/gl.js, "relief"). A run of cables, modelled here, comes down the wall
// behind the camera, sends one cable to the sensor's trunking and ends in the side of the gate motor.
//
// preview.html?detect is a trial of another way for the same wall to work, kept apart so the two can be compared (the header
// has a link to each). There a piece rises out of the plaster when it is scrolled to, and stays. The cursor finds what cannot
// normally be seen instead: the cables in the wall, and the sensor's field of beams. Crossing a beam trips the sensor: a light
// runs down the beam, the sensor's lamp comes on, and a signal leaves by its cable for the gate motor on the next screen.
// Only the sensor has its part so far. Everything marked DETECT below belongs to the trial; without it nothing here changes.
import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import '@fontsource-variable/inter';
import '@fontsource-variable/geist-mono';
import './styles/base.css';
import './styles/preview.css';
import { createRenderer, MAXB } from './board/gl.js';
import { cables } from './art/cables.js';
import { loadRelief } from './art/relief.js';
import { createPage } from './page.js';
import { createSnaps, where } from './snap.js';
import { initChrome } from './chrome.js';

// (the year in the footer)
initChrome();
const root = document.documentElement;
const canvas = document.getElementById('wall');
const touch = !window.matchMedia('(hover: hover) and (pointer: fine)').matches;
root.classList.toggle('is-touch', touch);
const gfx = createRenderer(canvas);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (v) => v * v * (3 - 2 * v);
const params = new URLSearchParams(location.search);
// preview.html?hold keeps the piece in view out of the wall, whole, for judging the sculpture itself (and for pictures of it)
const HOLD = params.has('hold');
const DETECT = params.has('detect');
// everything on the page after the three pieces: the house, armed response and the frames (src/page.js). With no wall it
// still fills in the house's card. PAGE stands in for a piece where the wall's own lamp wanders over one of its parts.
const page = createPage(gfx, { calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches });
const PAGE = { shown: 9 };
// the points the scroll comes to rest at (src/snap.js): the three pieces, the house and its parts, armed response's beats
// (in screens from its start: the words, the signal crossing town, the vehicle's way, dawn), and what comes after it
const RESPONSE_BEATS = [0, 2.3, 4.4, 6.6];
createSnaps(() => {
  const H = window.innerHeight;
  const ys = [...document.querySelectorAll('.pv-sec')].map(where);
  ys.push(...page.snaps());
  const resp = document.getElementById('response');
  if (resp) ys.push(...RESPONSE_BEATS.map((s) => where(resp) + s * H));
  for (const id of ['company', 'owner', 'team', 'quote']) {
    const el = document.getElementById(id);
    if (el) ys.push(where(el));
  }
  return ys;
});

// one piece to each section of the page, in order.
//   box     the part of its picture the piece itself takes up (left, top, right, bottom, as parts of the picture)
//   wide    on a wide screen: [size, across, down], nudging it from where it would hang (1, 0, 0 leaves it there)
//   phone   the same on a phone
//   rise    (DETECT) how far out of the wall it has come of its own accord, 0 to 1; up: whether it is on its way out or back
const pieces = [
  { name: 'camera', box: [0.1, 0.07, 0.93, 0.76], wide: [1, 0, 0], phone: [1, 0, 0] },
  { name: 'motion-sensor', box: [0.1, 0.13, 0.92, 0.93], wide: [1, 0, 0], phone: [1, 0, 0] },
  { name: 'gate-motor', box: [0.08, 0.1, 0.93, 0.87], wide: [1, 0, 0], phone: [1, 0, 0] },
].map((p) => ({ ...p, handle: null, shown: 0, rise: 0, up: false }));

// fetched one piece at a time, in the order they are met, so the first is not kept waiting by the others
async function load() {
  for (const p of pieces) {
    try {
      p.handle = await loadRelief(gfx, p.name);
    } catch (err) {
      console.warn('The wall could not load a piece:', p.name, err);
    }
  }
}

// where each section sits on the page, and where its words begin
const secs = [...document.querySelectorAll('.pv-sec')];
let spots = [];
let tops = [];
const measure = () => {
  spots = secs.map((el) => [el.offsetTop, el.offsetHeight]);
  tops = secs.map((el) => el.offsetTop + (el.querySelector('.pv-copy')?.offsetTop ?? el.offsetHeight * 0.62));
};
measure();
window.addEventListener('resize', measure);
window.addEventListener('load', measure);
document.fonts?.ready.then(measure);

// The sensor's cable leaves the run and crosses the wall this far down its piece's square (as a part of the square). When the
// section fills the screen that is close under the top of it, so on a short screen every piece hangs a little lower, to keep
// that cable CLEAR pixels down the screen: under the header (72px high), not behind its phone number.
const BRANCH = 0.036;
const CLEAR = 72;

// where a piece hangs: the left and top of its square on the page, and the square's side, in CSS pixels
function place(i, W, H, phone) {
  const p = pieces[i];
  const [top, tall] = spots[i] || [i * H, H];
  const [k, ax, ay] = phone ? p.phone : p.wide;
  if (phone) {
    // above the words, which sit at the foot of the screen
    const side = Math.min(W * 0.98, tall * 0.52) * k;
    return { x: (W - side) / 2 + ax * side, y: top + Math.max(tall * 0.07, CLEAR - side * BRANCH) + ay * side, side };
  }
  // beside the words: in the middle of what is left to the right of their column
  const words = W * 0.09 + Math.min(W * 0.36, 560);
  const side = Math.min(tall * 0.94, (W - words) * 1.04, 1100) * k;
  return { x: Math.min((words + W - side) / 2, W - side * 0.98) + ax * side, y: top + Math.max((tall - side) / 2, CLEAR - side * BRANCH) + ay * side, side };
}

// (DETECT) The way a signal takes from the sensor to the gate motor: out by the sensor's own conduit, up the cable that was
// sent to it, and down the run. The conduit is part of the sensor's picture, so its bends are given as parts of that square.
const CONDUIT = [[0.671, 0.538], [0.738, 0.546], [0.793, 0.495], [0.811, 0.434], [0.811, 0.313], [0.802, 0.18], [0.768, 0.095], [0.695, 0.067], [0.56, 0.076]];
let wire = null;
const polyline = (pts) => {
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, at, len: at[at.length - 1] };
};
// the place d pixels along it
const along = (line, d) => {
  let i = 1;
  while (i < line.at.length - 1 && line.at[i] < d) i++;
  const k = clamp((d - line.at[i - 1]) / Math.max(line.at[i] - line.at[i - 1], 1e-6));
  return [line.pts[i - 1][0] + (line.pts[i][0] - line.pts[i - 1][0]) * k, line.pts[i - 1][1] + (line.pts[i][1] - line.pts[i - 1][1]) * k];
};

// the cable run, laid again whenever the pieces move (a new window size): out from behind the camera, across below it to the
// right-hand edge of the window, down that edge (one cable leaves for the sensor's trunking), and into the side of the gate
// motor. Where it meets a piece its corners are given as parts of that piece's square, so they keep to the pieces. The long
// drop keeps to the window's edge instead, right of the phone number in the header (which leaves room for it: preview.css),
// because a fixed header sits over the same strip of wall however far the page is scrolled. It starts behind the camera,
// not at the top of the page, for the same reason.
let run = null;
let laid = '';
function layCables(W, H, phone) {
  const key = `${W} ${H} ${spots}`;
  if (key === laid) return;
  laid = key;
  if (run) gfx.freeMesh(run);
  const [cam, sen, gate] = pieces.map((p, i) => place(i, W, H, phone));
  const g = phone ? 7 : 10;
  const xc = cam.x + cam.side * 0.8;
  // (on a phone the words come straight after the piece, so the run turns for the edge sooner, well above them)
  const jog = cam.y + cam.side * (phone ? 0.8 : 0.92);
  const xr = W - (phone ? 23 : 30);
  const yb = sen.y + sen.side * BRANCH;
  const xt = sen.x + sen.side * 0.56;
  const ye = gate.y + gate.side * 0.5;
  const y0 = cam.y + cam.side * 0.32;
  const main = [[xc, y0], [xc, jog], [xr, jog], [xr, ye], [gate.x + gate.side * 0.7, ye]];
  const branch = [[xc, y0], [xc, jog], [xr, jog], [xr, yb], [xt, yb], [xt, sen.y + sen.side * 0.09]];
  run = gfx.addMesh(
    cables(
      {
        lanes: [{ pts: branch, d: -g }, { pts: main, d: 0, pink: 0.4 }, { pts: main, d: g }],
        clips: [
          { pts: main, every: phone ? 120 : 150, span: (p) => (p[1] < yb - 30 ? [-g, g] : p[1] > yb + 30 ? [0, g] : null) },
          { pts: branch, every: 110, span: (p) => (Math.abs(p[1] - yb) < 2 && p[0] < xr - 30 ? [-g, -g] : null) },
        ],
      },
      { r: phone ? 2.7 : 3.4, bend: phone ? 18 : 24 },
    ),
  );
  // (the sensor's cable lies g to the left of the corners it was given, and g above them where it crosses the wall; the
  // signal joins the run's pink cable where the two meet)
  wire = polyline([...CONDUIT.map(([u, v]) => [sen.x + sen.side * u, sen.y + sen.side * v]), [xt - g, yb - g], [xr, yb - g], [xr, ye], [gate.x + gate.side * 0.7, ye]]);
}

// —— DETECT: the sensor's field, and what happens when it is crossed ——
// Places on the pieces, as parts of their squares: the sensor's lens (where its beams start) and its lamp, and the gate
// motor's warning light.
const LENS = [0.342, 0.508];
const LED = [0.251, 0.327];
const BEACON = [0.598, 0.131];
const BEAMS = 9;
const EDGE = 0.075; // the field's outline lies this far (radians) outside its last beam, and 1.035 of its reach out: see gl.js
const SIGNAL = 1.1; // how fast a signal runs down the cable, in pixels a millisecond

// The field, for a sensor hanging at `at` (as place() gives it): where the beams start (page pixels), the way the middle one
// points (radians, clockwise on the screen from pointing right), half their spread, how far the long ones reach, how far
// from the lens the sensor's own body ends, and the angle from one beam to the next.
function field(at, W, H, phone) {
  const ox = at.x + at.side * LENS[0];
  const oy = at.y + at.side * LENS[1];
  const top = spots[1] ? spots[1][0] : H;
  const words = tops[1] ?? top + H * 0.62;
  const made = (axis, half, reach, from) => ({ ox, oy, axis, half, reach, from, da: (2 * half) / (BEAMS - 1) });
  // on a phone: down, out from under the piece, as far as the words (and a little to the right, since the lens is left of
  // the middle of the screen)
  if (phone) return made(Math.PI / 2 - 0.15, 0.42, clamp((words - 16 - oy) / 1.035, at.side * 0.5, at.side), at.side * 0.4);
  // on a wide screen: across the bare wall to the left of the piece, tilted so that its lower edge clears the words, and as
  // long as its upper edge can be under the header. Where that leaves it short (a low, wide window) it is drawn narrower,
  // and so longer, instead.
  const head = top + 84;
  let best = null;
  for (const half of [0.36, 0.32, 0.28, 0.24, 0.2]) {
    const lim = (up) => Math.min(at.side * 0.95, ox - W * 0.045, (oy - head) / (1.035 * Math.sin(clamp(up + EDGE, 0.05, 1.5))));
    const low = clamp(Math.asin(clamp((words - 28 - oy) / (1.035 * lim(2 * half)), -1, 1)) - EDGE, -0.3, 0.2);
    const reach = lim(2 * half - low);
    best = made(Math.PI - low + half, half, Math.max(reach, at.side * 0.45), at.side * 0.3);
    if (reach >= at.side * 0.62) break;
  }
  return best;
}
// a place on the screen, as the field sees it: how far from the lens, and between which beams (beam 3 is at fi = 3)
const probe = (F, oy, x, y) => {
  let a = Math.atan2(y - oy, x - F.ox) - F.axis;
  a -= Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));
  return { r: Math.hypot(x - F.ox, y - oy), fi: (a + F.half) / F.da };
};
// the beam that lies between two such places, or -1: every other beam is a long one, the ones between stop short
const crossed = (F, a, b) => {
  if (!a || !b || Math.floor(a.fi) === Math.floor(b.fi) || Math.abs(a.fi - b.fi) > 3) return -1;
  const k = Math.max(Math.floor(a.fi), Math.floor(b.fi));
  const r = (a.r + b.r) / 2;
  return k >= 0 && k < BEAMS && r > F.from && r < F.reach * (k % 2 ? 0.66 : 1) ? k : -1;
};

// seen: when the pointer last moved; NEVER until one has shown up (and again once it has left the window), so that the wall's
// own lamp works from the first moment: a phone has no pointer at all until it is touched
const NEVER = -1e9;
const mouse = { x: -9999, y: -9999, px: -9999, py: -9999, v: 0, seen: NEVER, on: 0, touch: false };
const FADE = 0.55; // seconds for the trail to die away to about a third: the sculpture is flat again in about a second
const QUIET = 5000; // milliseconds a mouse must lie still before the wall's own lamp comes out beside it
const ghost = { x: 0, y: 0 };
// (DETECT) what the sensor has seen
const sense = {
  mouse: null, // where the pointer was in the field a frame ago
  lamp: null, // and the wall's own lamp
  at: NEVER, // when a beam was last crossed,
  beam: 0, // which one,
  r: 0, // and how far along it
  lens: NEVER, // when the light that runs down that beam reaches the lens: the sensor's lamp comes on then
  risen: NEVER, // when the sensor finished coming out of the wall: it is tripped once, unasked, soon after, to show what it does
  demo: false,
  scrolled: 0, // how far the page has been scrolled with no pointer about since that last tripped it
  pulses: [], // when each signal now in the cable set off
  gate: NEVER, // when a signal last reached the gate motor
};
function trip(now, beam, r, F) {
  sense.at = now;
  sense.beam = beam;
  sense.r = r;
  sense.lens = now + Math.max(0, r - F.from * 0.7) / 1.9; // (the light runs down the beam at 1900px a second)
  sense.pulses.push(sense.lens + 60);
  if (sense.pulses.length > 3) sense.pulses.shift();
  sense.scrolled = 0;
}

const dot = document.querySelector('.pv-dot');
window.addEventListener(
  'pointermove',
  (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.seen = performance.now();
    mouse.touch = e.pointerType === 'touch';
    if (!mouse.touch) {
      dot.style.opacity = 1;
      dot.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    }
  },
  { passive: true },
);
document.addEventListener('pointerleave', () => ((mouse.seen = NEVER), (dot.style.opacity = 0)));

// the words of a section show while they are on screen and clear of the header, and fade as they slide up under it
const io = new IntersectionObserver((entries) => entries.forEach((e) => e.target.parentElement.classList.toggle('is-in', e.isIntersecting)), { rootMargin: '-12% 0px 0px 0px', threshold: 0.85 });
document.querySelectorAll('.pv-copy').forEach((el) => io.observe(el));

// the header names the two versions of the wall: each link opens the other one at the place now in view
// (the third link is another page altogether, night.html: it is left to open as any link does)
document.querySelectorAll('.pv-tag a').forEach((a) => {
  if (a.dataset.v === 'night') return;
  const mine = (a.dataset.v === 'detect') === DETECT;
  if (mine) a.setAttribute('aria-current', 'page');
  a.addEventListener('click', (e) => {
    e.preventDefault();
    if (mine) return;
    const to = new URL(a.href);
    to.searchParams.set('s', (window.scrollY / window.innerHeight).toFixed(2));
    location.href = to.href;
  });
});

let camY = window.scrollY;
let prevY = camY;
let last = performance.now();
let coarse = 1;
let avg = 0.012;
let count = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, 0.1);
  last = now;
  // a slow device gets a coarser wall, a quick one gets it back
  if (dt > 0 && dt < 0.09) {
    avg += (dt - avg) * 0.05;
    if (++count > 90) {
      count = 0;
      if (avg > 0.024 && coarse > 0.6) coarse *= 0.85;
      else if (avg < 0.0125 && coarse < 1) coarse = Math.min(1, coarse * 1.1);
    }
  }
  // the width without a scroll bar, which is the width the canvas is shown at (innerWidth counts the bar)
  const W = root.clientWidth || window.innerWidth;
  const H = window.innerHeight;
  const phone = W < 900;
  camY += (window.scrollY - camY) * (1 - Math.exp(-dt * 9));
  gfx.resize(W, H, Math.max(0.7, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.4e6 / (W * H))) * coarse));
  gfx.begin();
  layCables(W, H, phone);
  const t = now / 1000;
  // here: a pointer is on the wall (a mouse until it leaves the window, a finger only while it is moving).
  // quiet: nothing has moved for a while, so the wall's own lamp comes out as well.
  const since = now - mouse.seen;
  const here = mouse.touch ? since < 600 : mouse.seen !== NEVER;
  const quiet = !here || mouse.touch || since > QUIET;
  // how fast the pointer is travelling, in CSS pixels a second (eased; a first sighting or a jump across the screen is not speed)
  const hop = Math.hypot(mouse.x - mouse.px, mouse.y - mouse.py);
  mouse.v += ((dt > 0 && hop < 400 ? Math.min(hop / dt, 3000) : 0) - mouse.v) * Math.min(1, dt * 10);
  mouse.px = mouse.x;
  mouse.py = mouse.y;
  // the rest of the page works out what the wall must draw for it. While the night covers the whole window (armed
  // response) the wall cannot be seen, and is not drawn.
  const pg = page.update(now, dt, W, H, camY, { x: mouse.x, y: mouse.y, v: mouse.v, here, coarse });
  if (pg.covered) {
    prevY = camY;
    return;
  }
  // The reveal is sized from immersive-g.com, measured at 1440 by 900: the sculpture shows to about 145px round a cursor at
  // rest, to about 165px either side of one that is moving (a little wider the faster it goes), and the wall is flat again
  // about a second after it has gone. A brush of 81px (growing to 126px with speed) laid on at 12 a second and fading over
  // FADE gives those figures; it grows and shrinks with the height of the window.
  const brush = (81 + 45 * (1 - Math.exp(-mouse.v / 700))) * clamp(H / 900, 0.75, 1.35);
  const brushes = [];
  if (here) brushes.push([mouse.x, mouse.y, phone ? 120 : brush, Math.min(0.6, dt * 12)]);
  const stands = [];
  const waves = [];
  const glows = [];
  let focus = null;
  let near = Infinity;
  let sen = null; // (DETECT) where the sensor hangs on the screen, while any of it is in view
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    const at = place(i, W, H, phone);
    const y = at.y - camY;
    const mid = y + ((p.box[1] + p.box[3]) / 2) * at.side;
    if (DETECT) {
      // a piece comes out of the wall when it has been scrolled to, and goes back once it is left behind
      if (mid > H * 0.12 && mid < H * 0.88) p.up = true;
      else if (mid < -H * 0.12 || mid > H * 1.12) p.up = false;
      p.rise = HOLD && p.up && p.handle ? 1 : clamp(p.rise + (p.up && p.handle ? dt / 1.15 : -dt / 0.6));
    }
    if (!p.handle || y > H + 60 || y + at.side < -60) continue;
    gfx.drawRelief(p.handle, at.x, y, at.side, at.side, { amp: 1.15 * (at.side / 800), detail: 0.16 });
    if (p.rise > 0) stands.push({ handle: p.handle, x: at.x, y, w: at.side, h: at.side, rise: ease(p.rise), flush: Math.sin(Math.PI * p.rise), mid: [(p.box[0] + p.box[2]) / 2, (p.box[1] + p.box[3]) / 2] });
    if (DETECT && i === 1) sen = { x: at.x, y, side: at.side, F: field(at, W, H, phone) };
    const c = [at.x + ((p.box[0] + p.box[2]) / 2) * at.side, mid];
    const d = Math.abs(c[1] - H * 0.45);
    if (d < near) {
      near = d;
      focus = { c, w: (p.box[2] - p.box[0]) * at.side, h: (p.box[3] - p.box[1]) * at.side, p };
    }
  }
  // (DETECT) the sensor's field goes in after the pieces, which it keeps clear of, and before the cables
  const F = sen && sen.F;
  const oy = F ? F.oy - camY : 0; // (its beams start here on the screen)
  const out = pieces[1].rise; // (and it is there as far as the sensor is out of the wall)
  const ready = !!F && out >= 1;
  if (F && out > 0.3) {
    const e = now - sense.at;
    const lit = now < sense.lens ? 1 : Math.exp(-(now - sense.lens) / 260);
    const R = F.reach * 1.08;
    const x0 = Math.max(0, F.ox - R);
    const y0 = Math.max(0, oy - R);
    gfx.drawFan(
      pieces[1].handle,
      [sen.x, sen.y, sen.side, sen.side],
      [x0, y0, Math.min(W, F.ox + R) - x0, Math.min(H, oy + R) - y0],
      [F.ox, oy, F.axis, F.half],
      [F.reach, BEAMS, 1, ease(clamp((out - 0.3) / 0.7))],
      [sense.beam, Math.max(sense.r - e * 1.9, 0), lit, 0.55 * Math.exp(-e / 280)],
      t,
    );
    // (for pictures: the whole of the field shown at once)
    if (HOLD) for (const u of [-0.7, 0, 0.7]) for (const v of [0.5, 0.85]) brushes.push([F.ox + Math.cos(F.axis + u * F.half) * F.reach * v, oy + Math.sin(F.axis + u * F.half) * F.reach * v, F.reach * 0.26, Math.min(0.6, dt * 7)]);
  }
  if (ready) {
    // the pointer crossing a beam trips it (so does the wall sliding by under a pointer that is lying still)
    const m = here ? probe(F, oy, mouse.x, mouse.y) : null;
    const k = crossed(F, sense.mouse, m);
    if (k >= 0 && now - sense.at > 900) trip(now, k, m.r, F);
    sense.mouse = m;
    // with no pointer about (a phone, most of the time) scrolling past does it: 140px of it, counted afresh once the last
    // trip is well over, so that scrolling done during one does not set off another after the page has come to rest
    if (!here && now - sense.at > 2400) sense.scrolled += Math.abs(camY - prevY);
    if (sense.scrolled > 140) trip(now, 2 * Math.floor(Math.random() * 5), F.reach * 0.8, F);
    // and once, soon after the sensor has come out, it trips unasked: so that what it does is seen
    if (sense.risen === NEVER) sense.risen = now;
    if (!sense.demo && now - sense.risen > 650) {
      sense.demo = true;
      if (now - sense.at > 900) trip(now, 4, F.reach * 0.82, F);
    }
  } else sense.mouse = null;

  // what the rest of the page has for the wall: lines cut into it or standing out of it (they go in before any mesh),
  // spots of pink light, the parts of the wall that give all this up, ripples, and where the wall's own lamp may wander
  // (a piece of the page's own that has come out of the wall: the device of the part of the house in hand. Like the three
  // pieces above, it goes in before any mesh)
  for (const d of pg.reliefs) gfx.drawRelief(d.handle, d.x, d.y, d.w, d.h, d);
  for (const l of pg.lines) gfx.drawLines(l.handle, l.cam, l);
  // (the house: a model that turns. It goes in before the light, which is laid over whatever is there)
  for (const s of pg.solids) gfx.drawSolid(s.handle, s);
  for (const g of pg.glows) gfx.drawGlow(g[0], g[1], g[2], g[3]);
  for (const s of pg.stands) stands.push(s);
  for (const w of pg.waves) waves.push(w);
  if (pg.lamp) {
    focus = { c: [pg.lamp[0] + pg.lamp[2] / 2, pg.lamp[1] + pg.lamp[3] / 2], w: pg.lamp[2], h: pg.lamp[3], p: PAGE };
    near = 0;
  }
  // the cables go in after the pieces: where a piece stands higher than a cable, the cable is behind it
  // (DETECT: they come out with the trail and nothing else, or the pieces that stand would bring the cables near them out too)
  gfx.drawMesh(run, 0, -camY, 1, 0.02, 0.1, DETECT ? 1 : 0);
  // as a piece first comes into view the wall gives the whole of it up for a moment, cursor or no cursor
  if (!DETECT && focus && near < H * 0.3 && (HOLD || focus.p.shown < 1.8)) {
    focus.p.shown += dt;
    if (brushes.length < MAXB) brushes.push([focus.c[0], focus.c[1], clamp(Math.max(focus.w, focus.h) * 0.55, 150, 480), Math.min(0.6, dt * 7)]);
  }
  const cursor = here && !mouse.touch;
  mouse.on += ((cursor ? 1 : 0) - mouse.on) * Math.min(1, dt * 5);
  let lamp = [mouse.x, mouse.y, mouse.on];
  // the wall's own lamp: a wider patch than the cursor's, wandering over the piece in view (immersive-g.com's wall also gives
  // parts of itself up unasked). It is all a phone has between touches, so there it shows most of the piece.
  if (quiet && focus) {
    let gx = focus.c[0] + Math.cos(t * 0.5) * focus.w * 0.36;
    let gy = focus.c[1] + Math.sin(t * 0.8 + 1) * focus.h * 0.32;
    let patch = [150, Math.min(0.7, dt * 20)];
    if (F && focus.p === pieces[1]) {
      // (DETECT: on the sensor's screen it keeps to the field, where there is something for it to find, and it is no wider
      // than the cursor's own patch, so that it finds two or three beams at a time and not the whole field at once)
      const a = F.axis + Math.sin(t * 0.43) * F.half * 0.9;
      const r = F.reach * (0.66 + 0.2 * Math.sin(t * 0.71 + 1));
      gx = F.ox + Math.cos(a) * r;
      gy = oy + Math.sin(a) * r;
      patch = [phone ? 64 : 84, Math.min(0.6, dt * 12)];
    }
    ghost.x += (gx - ghost.x) * Math.min(1, dt * 2.2);
    ghost.y += (gy - ghost.y) * Math.min(1, dt * 2.2);
    if (brushes.length < MAXB) brushes.push([ghost.x, ghost.y, patch[0], patch[1]]);
    if (!cursor) lamp = [ghost.x, ghost.y, 0.5];
  }
  if (DETECT) {
    // the wall's own lamp trips the sensor too, now and then, when nobody else is doing it
    const g = ready && quiet && focus ? probe(F, oy, ghost.x, ghost.y) : null;
    const k = crossed(F, sense.lamp, g);
    if (k >= 0 && now - sense.at > 7000) trip(now, k, g.r, F);
    sense.lamp = g;
    // tripped: the sensor's lamp comes on, its lens flushes, and a ripple goes out from it through the plaster
    const s = (now - sense.lens) / 1000;
    if (F && s > 0 && s < 3.2) {
      const on = ease(clamp(out)) * Math.min(1, s / 0.05) * (s < 1.6 ? 1 : Math.exp(-(s - 1.6) / 0.3));
      glows.push([sen.x + LED[0] * sen.side, sen.y + LED[1] * sen.side, sen.side * 0.05, on]);
      glows.push([F.ox, oy, sen.side * 0.2, 0.3 * on * Math.exp(-s / 0.5)]);
      if (s < 0.9) waves.push([F.ox, F.oy, sen.side * 0.24 + 620 * s, 0.9 * (1 - s / 0.9) ** 2]);
    }
    // the signals in the cable: each a spot of light, which shows the cable it is passing through
    if (wire)
      sense.pulses = sense.pulses.filter((t0) => {
        const d = (now - t0) * SIGNAL;
        if (d >= wire.len) return (sense.gate = t0 + wire.len / SIGNAL), false;
        if (d < 0) return true;
        const [x, py] = along(wire, d);
        const y = py - camY;
        if (y > -90 && y < H + 90) {
          if (brushes.length < MAXB) brushes.push([x, y, 46, Math.min(0.6, dt * 14)]);
          glows.push([x, y, 30, 0.8]);
        }
        return true;
      });
    // one that has arrived sets the gate motor's warning light going for a few seconds
    const e = (now - sense.gate) / 1000;
    if (e >= 0 && e < 6.5 && pieces[2].rise > 0) {
      const at = place(2, W, H, phone);
      const blink = 0.5 - 0.5 * Math.cos(e * Math.PI * 2 * 1.4);
      glows.push([at.x + BEACON[0] * at.side, at.y - camY + BEACON[1] * at.side, at.side * 0.06, ease(pieces[2].rise) * (0.35 + 0.65 * blink) * (e < 5 ? 1 : Math.exp(-(e - 5) / 0.4))]);
    }
    for (const g of glows) gfx.drawGlow(g[0], g[1], g[2], g[3]);
  }
  // look: the preview's neutral stone and soft light; how deep the relief reads; how pink the reveal is; how strong the lamp is
  // stands, waves, sense: only the trial fills these (the pieces that stand, the ripple, and how pink its crest is)
  gfx.end({ camX: 0, camY, time: t, dt, night: 0, base: 0, mouse: lamp, shift: [0, camY - prevY], brushes, waves, fade: FADE, look: [1, 4.0, 0.16, 0.5], stands, sense: [DETECT || pg.sensing ? 0.55 : 0, 0, 0, 0] });
  prevY = camY;
}

if (gfx) {
  load();
  requestAnimationFrame(frame);
  // ?s=1.5 opens the page one and a half screens down (for taking pictures of it)
  if (params.has('s')) setTimeout(() => window.scrollTo(0, Number(params.get('s')) * window.innerHeight), 80);
} else {
  root.classList.add('no-wall');
}
