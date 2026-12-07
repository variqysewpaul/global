// "One night in Newcastle" (night.html): a preview of a different direction for the site. The page is black, and what is on
// it is drawn in the brand's pink the way a night camera sees warmth (src/night/scope.js draws the picture). It tells one
// story, the client's own headline acted out, and scrolling moves through it:
//   1  a sensor on a wall, and the field of beams it watches. Cross a beam and it trips.
//   2  the camera pulls back from that one sensor until its whole part of town is in view, and the signal sets off across
//      the real streets of Newcastle to the control room at 89 Scott Street
//   3  the control room sends a vehicle, and its way through the streets is drawn as it goes
// The streets are real: every road, railway and river round Newcastle as surveyed for OpenStreetMap (tools/bake-streets.mjs
// makes public/night/newcastle.json from one download). The house and the place the vehicle sets off from are only where
// the story is played out: any street would do. They are not a client's address and not where vehicles wait, and nothing
// on the page says they are.
// What stands in for something else, until there is a shoot at the client's premises: the sensor is the sculpted picture
// made for the stone wall (public/relief), read here by its brightness; the vehicle is the client's own photograph of its
// bakkie, which is served by the dev server only (site/ai-brief/reference is not in the repo, and the photograph must not
// be published without the client's say-so).
import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import '@fontsource-variable/inter';
import '@fontsource-variable/geist-mono';
import './styles/base.css';
import './styles/night.css';
import { createScope, MAXB } from './night/scope.js';

const root = document.documentElement;
const canvas = document.getElementById('scope');
const touch = !window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);
let scope = null;
try {
  scope = createScope(canvas);
} catch (err) {
  console.warn('The night picture could not be set up:', err);
}

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (v) => v * v * (3 - 2 * v);
const sstep = (a, b, v) => ease(clamp((v - a) / (b - a)));
const mixLog = (a, b, t) => Math.exp(lerp(Math.log(a), Math.log(b), t));
const polyline = (pts) => {
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, at, len: at[at.length - 1] };
};
// the place d along a line
const along = (line, d) => {
  let i = 1;
  while (i < line.at.length - 1 && line.at[i] < d) i++;
  const k = clamp((d - line.at[i - 1]) / Math.max(line.at[i] - line.at[i - 1], 1e-9));
  return [lerp(line.pts[i - 1][0], line.pts[i][0], k), lerp(line.pts[i - 1][1], line.pts[i][1], k)];
};

// —— the sensor ——
// Places on its picture, as parts of the picture's square: the lens (where its beams start, and the point the camera pulls
// back from), its lamp, and the conduit its cable leaves by (which is part of the picture). The signal runs up the conduit
// and on up the wall, out of the picture.
const LENS = [0.342, 0.508];
const LED = [0.251, 0.327];
const CONDUIT = [[0.671, 0.538], [0.738, 0.546], [0.793, 0.495], [0.811, 0.434], [0.811, 0.313], [0.802, 0.18], [0.768, 0.095], [0.695, 0.067], [0.56, 0.076], [0.56, -0.9]];
const wire = polyline(CONDUIT);
const BEAMS = 9;
const EDGE = 0.075; // the field's outline lies this far (radians) outside its last beam, and 1.035 of its reach out
const SIGNAL = 1.1; // how fast a signal runs up the conduit, in pixels a millisecond
const sensor = { tex: null, form: null, since: 0 };
const bakkie = { tex: null };
// the part of the client's photograph that is shown: the bakkie, without the shop sign behind it or the phone's own mark
const CROP = [70 / 1440, 62 / 646, 1370 / 1440, 588 / 646];
const CROP_ASPECT = 1300 / 526;

// The sensor's field on the first screen, for a sensor hanging at `at`: where its beams start, the way the middle one
// points (radians, clockwise on the screen from pointing right), half their spread, how far the long ones reach, and how
// far from the lens the sensor's own body ends. `words` is where the top of the words is.
function field(at, W, H, phone, words) {
  const ox = at.x + at.side * LENS[0];
  const oy = at.y + at.side * LENS[1];
  const made = (axis, half, reach, from) => ({ ox, oy, axis, half, reach, from, da: (2 * half) / (BEAMS - 1) });
  // on a phone: down, out from under the sensor, as far as the words
  if (phone) return made(Math.PI / 2 - 0.15, 0.42, clamp((words - 16 - oy) / 1.035, at.side * 0.5, at.side), at.side * 0.4);
  // on a wide screen: across the dark to the left of it, tilted so that its lower edge clears the words, and as long as its
  // upper edge can be under the header
  const head = 84;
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
// a place on the screen, as the field sees it: how far from the lens, and between which beams
const probe = (F, x, y) => {
  let a = Math.atan2(y - F.oy, x - F.ox) - F.axis;
  a -= Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));
  return { r: Math.hypot(x - F.ox, y - F.oy), fi: (a + F.half) / F.da };
};
// the beam that lies between two such places, or -1: every other beam is a long one, the ones between stop short
const crossed = (F, a, b) => {
  if (!a || !b || Math.floor(a.fi) === Math.floor(b.fi) || Math.abs(a.fi - b.fi) > 3) return -1;
  const k = Math.max(Math.floor(a.fi), Math.floor(b.fi));
  const r = (a.r + b.r) / 2;
  return k >= 0 && k < BEAMS && r > F.from && r < F.reach * (k % 2 ? 0.66 : 1) ? k : -1;
};
const NEVER = -1e9;
const sense = {
  mouse: null, // where the pointer was in the field a frame ago
  at: NEVER, // when a beam was last crossed,
  beam: 0, // which one,
  r: 0, // and how far along it
  lens: NEVER, // when the light that runs down that beam reaches the lens: the sensor's lamp comes on then
  born: NEVER, // when the field was first ready: it is tripped once, unasked, soon after, to show what it does
  demo: false,
  count: 0,
};
function trip(now, beam, r, F) {
  sense.at = now;
  sense.beam = beam;
  sense.r = r;
  sense.lens = now + Math.max(0, r - F.from * 0.7) / 1.9; // (the light runs down the beam at 1900px a second)
  sense.count++;
}

// —— the town ——
const town = { ready: false, home: [0, 0], room: [0, 0], van: [0, 0], signal: null, route: null, paths: {}, names: [] };
const RANK = { city: 0, town: 1, suburb: 2, village: 3, neighbourhood: 4, quarter: 4, hamlet: 5 };
// how far in the camera must be (CSS pixels to the metre) before a name of each rank is worth showing
const NEAR = [0, 0, 0.1, 0.1, 0.3, 0.45];
const nameBox = document.querySelector('.nt-names');
function name(html, cls, x, y, rank, dx = 9) {
  const el = document.createElement('p');
  el.className = 'nt-name' + (cls ? ' ' + cls : '');
  el.innerHTML = html;
  nameBox.append(el);
  if (dx < 0) el.classList.add('is-left');
  const n = { el, x, y, rank, dx, left: dx < 0, w: 0, h: 0, on: false, want: true };
  town.names.push(n);
  return n;
}
const escape = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

async function picture(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const blob = await res.blob();
  if (!/^image\//.test(blob.type)) throw new Error(`not a picture: ${url}`);
  try {
    return await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  } catch {
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    await img.decode();
    return img;
  }
}
let stamp = 0; // counts up whenever something the layout depends on has changed
async function load() {
  // the sensor first: it is the first thing seen
  try {
    // (its picture for this page, made by tools/bake-night.py, and the outline of it that the stone wall's version has)
    const [shade, form] = await Promise.all([picture('/night/motion-sensor.webp'), picture('/relief/motion-sensor-form.png')]);
    sensor.tex = scope.addPicture(shade);
    sensor.form = scope.addPicture(form);
    sensor.since = performance.now();
    shade.close?.();
    form.close?.();
  } catch (err) {
    console.warn('The sensor could not be loaded:', err);
  }
  try {
    const res = await fetch('/night/newcastle.json');
    if (!res.ok) throw new Error(`${res.status}`);
    const d = await res.json();
    scope.setMap(d);
    const k = d.step;
    const pts = (a) => {
      const out = [];
      let x = 0;
      let y = 0;
      for (let i = 0; i < a.length; i += 2) {
        x += a[i];
        y += a[i + 1];
        out.push([x * k, y * k]);
      }
      return out;
    };
    town.home = [d.home[0] * k, d.home[1] * k];
    town.room = [d.room[0] * k, d.room[1] * k];
    town.van = [d.van[0] * k, d.van[1] * k];
    town.signal = polyline([town.home, town.room]);
    town.call = polyline([town.room, town.van]);
    town.route = polyline(pts(d.route));
    town.paths = { signal: scope.addPath(town.signal.pts), call: scope.addPath(town.call.pts), route: scope.addPath(town.route.pts) };
    // the three places the story happens at, then every place the survey names
    town.keys = {
      room: name('89 Scott Street<small>Control room</small>', 'is-key', town.room[0], town.room[1], -3, 16),
      home: name('Alarm', 'is-key', town.home[0], town.home[1], -2, -16),
      van: name('Response vehicle', 'is-key', town.van[0], town.van[1], -1, 14),
    };
    for (const [label, kind, x, y] of d.places) {
      const rank = RANK[kind] ?? 5;
      name(escape(label), rank < 2 ? 'is-town' : '', x * k, y * k, rank);
    }
    town.names.sort((a, b) => a.rank - b.rank);
    for (const n of town.names) {
      n.w = n.el.offsetWidth;
      n.h = n.el.offsetHeight;
    }
    town.ready = true;
    stamp++;
  } catch (err) {
    console.warn('The streets could not be loaded:', err);
  }
  // the client's own photograph of the bakkie: on the dev server only (see the top of this file)
  try {
    const van = await picture('/ai-brief/reference/ref-1-left-side.jpg');
    bakkie.tex = scope.addPicture(van);
    van.close?.();
  } catch {
    // (without it the third part simply has no picture)
  }
}

// —— the page ——
const acts = [...document.querySelectorAll('.nt-act')];
const copies = acts.map((el) => el.querySelector('.nt-copy'));
const pip = document.querySelector('.nt-pip');
const rail = [...document.querySelectorAll('.nt-rail li')];
const hint = document.querySelector('.nt-hint');
const hintWords = hint.querySelector('span');
const credit = document.querySelector('.nt-credit');
const clock = document.querySelector('.nt-clock b');
const scaleWords = document.querySelector('.nt-scale b');
const dot = document.querySelector('.nt-dot');
let tops = [0, 1, 2];
let end = 3;
const measure = () => {
  tops = acts.map((el) => el.offsetTop);
  end = Math.max(root.scrollHeight - window.innerHeight, tops[2] + 1);
  stamp++;
};
measure();
window.addEventListener('resize', measure);
window.addEventListener('load', measure);
document.fonts?.ready.then(measure);
// how far through the story the page has been scrolled: 0 to 1 is the first part, 1 to 2 the second, 2 to 3 the third
const progress = (y) => {
  if (y < tops[1]) return clamp((y - tops[0]) / (tops[1] - tops[0]));
  if (y < tops[2]) return 1 + (y - tops[1]) / (tops[2] - tops[1]);
  return 2 + clamp((y - tops[2]) / (end - tops[2]));
};

// the time in Newcastle, which is the time it is: the control room is open now
const time = new Intl.DateTimeFormat('en-ZA', { timeZone: 'Africa/Johannesburg', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const tick = () => (clock.textContent = time.format(new Date()));
tick();
setInterval(tick, 1000);

const mouse = { x: -9999, y: -9999, px: -9999, py: -9999, v: 0, seen: NEVER, touch: false };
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

// Where everything goes for a window of this size. The map is turned on a wide screen, so that the signal crosses it on a
// slant and the vehicle's way lies along the screen and not up it; a phone, which is tall, keeps north at the top.
let L = null;
let laid = '';
function layout(W, H) {
  const key = `${W} ${H} ${stamp}`;
  if (key === laid) return L;
  laid = key;
  const phone = W < 900;
  const rot = phone ? 0 : -0.49;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  // the sensor on the first screen: beside the words, or above them on a phone
  let side;
  let x;
  let y;
  if (phone) {
    // (no bigger than leaves its beams room to show between it and the words: on a short phone that makes it smaller)
    side = Math.max(180, Math.min(W * 0.98, H * 0.5, (copies[0].offsetTop - 80) / 1.284));
    x = (W - side) / 2;
    y = Math.max(H * 0.07, 72 - side * 0.036);
  } else {
    const words = W * 0.09 + Math.min(W * 0.36, 560);
    side = Math.min(H * 0.94, (W - words) * 1.04, 1100) * 0.96;
    x = Math.min((words + W - side) / 2, W - side * 0.98);
    y = Math.max((H - side) / 2, 72 - side * 0.036);
  }
  const F = field({ x, y, side }, W, H, phone, copies[0].offsetTop);
  // where the place the camera looks at is drawn once the map is up, and how close the camera is at each step
  // (CSS pixels to the metre): on the house, half way across town, on the control room, with the vehicle
  const am = phone ? [W * 0.5, H * 0.3] : [W * 0.63, H * 0.46];
  const z1 = phone ? W / 1150 : W / 2500;
  const boxes = copies.map((el) => [el.offsetLeft - 14, el.offsetTop - 14, el.offsetLeft + el.offsetWidth + 14, el.offsetTop + el.offsetHeight + 14]);
  // the vehicle's picture: at the foot of the screen on the right. On a phone it is above the words, clear of the black
  // they stand on (see .nt-veil): right across the screen where that still leaves the map room above it, and if not (a
  // short phone, a tablet) a smaller one in the left-hand corner, which the vehicle's way does not go through
  let box;
  let strip = false;
  const band = boxes[2][1] - 52; // (on a phone) the foot of what is free above the third part's words
  if (phone) {
    let w = W - 44;
    strip = w <= 460 && band - w / CROP_ASPECT - 140 >= 230;
    if (!strip) w = clamp(W * 0.52, 170, 430);
    box = [22, band - w / CROP_ASPECT, w, w / CROP_ASPECT];
  } else {
    const w = clamp(W * 0.3, 300, 470);
    box = [W - w - Math.max(W * 0.05, 72), H - 78 - w / CROP_ASPECT, w, w / CROP_ASPECT];
  }
  pip.style.setProperty('--x', box[0].toFixed(1) + 'px');
  pip.style.setProperty('--y', box[1].toFixed(1) + 'px');
  pip.style.setProperty('--w', box[2].toFixed(1) + 'px');
  pip.style.setProperty('--h', box[3].toFixed(1) + 'px');
  root.style.setProperty('--turn', ((rot * 180) / Math.PI).toFixed(1) + 'deg');
  L = { W, H, phone, rot, cos, sin, side, lens: [x + LENS[0] * side, y + LENS[1] * side], F, am, z0: side, z1, zMid: z1 * 0.5, zRoom: z1 * 1.25, zFollow: z1 * 0.9, boxes, pip: box, strip, band, fit: null };
  if (town.ready) {
    // the last view: the whole of the vehicle's way, fitted into the part of the screen that is left for it
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    const turned = [];
    for (const p of [...town.route.pts, town.room]) {
      const qx = p[0] * cos - p[1] * sin;
      const qy = p[0] * sin + p[1] * cos;
      turned.push([qx, qy]);
      x0 = Math.min(x0, qx);
      x1 = Math.max(x1, qx);
      y0 = Math.min(y0, qy);
      y1 = Math.max(y1, qy);
    }
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    // (fitted into a room on the screen: in the middle of it, or set against its right-hand side)
    const fit = (rx, ry, rw, rh, right) => {
      rh = Math.max(rh, 80);
      const z = Math.min(rw / (x1 - x0), rh / (y1 - y0));
      return { fx: cx * cos + cy * sin, fy: -cx * sin + cy * cos, ax: right ? rx + rw - ((x1 - x0) * z) / 2 : rx + rw / 2, ay: ry + rh / 2, z };
    };
    if (!phone) L.fit = fit(W * 0.4, H * 0.17, W * 0.5, box[1] - H * 0.17 - 60);
    else if (strip) L.fit = fit(W * 0.09, 102, W * 0.82, box[1] - 140);
    else {
      // beside the small picture, if the way keeps clear of it there; above it if not
      const f = fit(W * 0.09, 102, W * 0.82, band - 118, true);
      const hits = turned.some(([qx, qy]) => f.ax + (qx - cx) * f.z < box[0] + box[2] + 12 && f.ay + (qy - cy) * f.z > box[1] - 26);
      L.fit = hits ? fit(W * 0.09, 102, W * 0.82, box[1] - 140) : f;
    }
    // the conduit, laid at the house: turned back by the turn of the map, so that it lies on the sensor's picture (which
    // is not turned)
    scope.freePath(town.paths.wire);
    town.paths.wire = scope.addPath(CONDUIT.map(([u, v]) => [(u - LENS[0]) * cos + (v - LENS[1]) * sin, -(u - LENS[0]) * sin + (v - LENS[1]) * cos]), town.home);
  }
  return L;
}

// how far the camera has pulled back from the sensor, for a place in the first part of the story. For someone who has
// asked for less motion there is no long zoom: the picture changes from the sensor to the town in one step.
const pull = (u) => (u >= 1 ? 1 : calm ? (u < 0.6 ? 0 : 1) : sstep(0.3, 0.92, u));
const SCALES = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
const set = (el, cls, on) => {
  if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on);
};
const shown = { veil: -1, bar: 0, hint: '', top: -1 };
const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

let yS = window.scrollY;
let last = performance.now();
let coarse = 1;
let avg = 0.012;
let count = 0;
let uWas = 0;
const state = { u: 0, z: 0, fps: 0 };
window.__night = state;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, 0.1);
  last = now;
  // a slow device gets a coarser picture, a quick one gets it back
  if (dt > 0 && dt < 0.09) {
    avg += (dt - avg) * 0.05;
    if (++count > 90) {
      count = 0;
      if (avg > 0.024 && coarse > 0.6) coarse *= 0.85;
      else if (avg < 0.0125 && coarse < 1) coarse = Math.min(1, coarse * 1.1);
    }
  }
  const W = root.clientWidth || window.innerWidth;
  const H = window.innerHeight;
  const Lo = layout(W, H);
  const phone = Lo.phone;
  scope.resize(W, H, Math.max(0.7, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4e6 / (W * H))) * coarse));
  yS += (window.scrollY - yS) * (calm ? 1 : 1 - Math.exp(-dt * 8));
  // (until the streets have come, the story waits at the end of its first part)
  const u = town.ready && Lo.fit ? progress(yS) : Math.min(progress(yS), 0.999);
  const t = calm ? 0 : now / 1000;
  const { home, room, van } = town;

  // —— the camera ——
  // sig: how far the signal has got from the house to the control room; call: how far the control room's call has got to
  // the vehicle; run: how far the vehicle has got along its way (each 0 to 1)
  let fx = home[0];
  let fy = home[1];
  let ax;
  let ay;
  let z;
  let sig = 0;
  let call = 0;
  let run = 0;
  let head = home;
  if (u < 1) {
    // one sensor, then the pull back from it: the camera keeps looking at the lens, which shrinks to the house's mark
    const back = pull(u);
    ax = lerp(Lo.lens[0], Lo.am[0], back);
    ay = lerp(Lo.lens[1], Lo.am[1], back);
    z = mixLog(Lo.z0, Lo.z1, back);
  } else if (u < 2) {
    // the camera goes with the signal, and draws back to let the town go by under it
    sig = sstep(0.06, 0.74, u - 1);
    head = along(town.signal, sig * town.signal.len);
    [fx, fy] = head;
    [ax, ay] = Lo.am;
    z = Math.exp(lerp(Math.log(Lo.z1), Math.log(Lo.zRoom), sig) + Math.log(Lo.zMid / Lo.z1) * Math.sin(Math.PI * sig) ** 1.4);
  } else {
    // the call goes out to the vehicle and the camera goes with it; then with the vehicle, drawing back as it goes until
    // the whole of its way is in view
    sig = 1;
    const c = u - 2;
    call = sstep(0.03, 0.14, c);
    const go = clamp((c - 0.17) / 0.68);
    run = go * 0.5 + ease(go) * 0.5; // (it pulls away and pulls up gently, and keeps moving in between)
    head = go > 0 ? along(town.route, run * town.route.len) : [lerp(room[0], van[0], call), lerp(room[1], van[1], call)];
    const wide = sstep(0.16, 0.9, go);
    fx = lerp(head[0], Lo.fit.fx, wide);
    fy = lerp(head[1], Lo.fit.fy, wide);
    ax = lerp(Lo.am[0], Lo.fit.ax, wide);
    ay = lerp(Lo.am[1], Lo.fit.ay, wide);
    z = mixLog(mixLog(Lo.zRoom, Lo.zFollow, call), Lo.fit.z, wide);
  }
  const cam = { fx, fy, ax, ay, z, cos: Lo.cos, sin: Lo.sin };
  const project = (x, y) => {
    const dx = x - fx;
    const dy = y - fy;
    return [ax + (dx * cam.cos - dy * cam.sin) * z, ay + (dx * cam.sin + dy * cam.cos) * z];
  };
  state.u = u;
  state.z = z;
  state.fps = 1 / Math.max(avg, 1e-4);

  // —— the town: it comes in as the camera gets far enough back for a street to be a line ——
  const show = town.ready ? 1 - sstep(Math.log(4), Math.log(30), Math.log(z)) : 0;
  const g = clamp(Math.log2(z / 0.1) / 3.3); // 0 far out, 1 close in
  const far = sstep(0.09, 0.28, z); // the smallest roads and the streams are left out of the widest views
  const half = [lerp(1.1, 2, g), lerp(0.75, 1.4, g), lerp(0.48, 0.95, g), 0.45, 0.55, lerp(0.9, 1.6, g), 0.5];
  const lum = [0.64, 0.52, lerp(0.3, 0.45, g), lerp(0.2, 0.26, g) * far, 0.27, 0.62, 0.34 * far].map((v) => v * show);

  // —— the first screen: the sensor and its field ——
  const pics = [];
  const tops_ = [];
  const hots = [];
  const marks = [];
  const brushes = [];
  const s = z / Lo.z0; // (1 while the camera has not begun to pull back)
  const side = Lo.side * s;
  const F = Lo.F;
  const since = now - mouse.seen;
  const here = mouse.touch ? since < 600 : mouse.seen !== NEVER;
  const hop = Math.hypot(mouse.x - mouse.px, mouse.y - mouse.py);
  mouse.v += ((dt > 0 && hop < 400 ? Math.min(hop / dt, 3000) : 0) - mouse.v) * Math.min(1, dt * 10);
  mouse.px = mouse.x;
  mouse.py = mouse.y;
  // the warmth the pointer leaves: whatever lies under it glows, and goes on glowing for a moment after
  // (it is moving that warms: a pointer lying still leaves only a little)
  if (here) brushes.push([mouse.x, mouse.y, (phone ? 84 : 70) + 36 * (1 - Math.exp(-mouse.v / 700)), Math.min(0.5, dt * 9) * (0.1 + 0.9 * (1 - Math.exp(-mouse.v / 260)))]);
  let fan = null;
  if (u < 1 && sensor.tex && side > 20) {
    // (it comes up out of the dark when its picture has arrived, and its field after it)
    const up = calm ? 1 : clamp((now - sensor.since) / 900);
    pics.push({ tex: sensor.tex, form: sensor.form, rect: [ax - LENS[0] * side, ay - LENS[1] * side, side, side], curve: [0, 1, 1.12], alpha: sstep(20, 96, side) * ease(up) });
    const live = s > 0.985 && up >= 1;
    if (live) {
      // the pointer crossing a beam trips it
      const m = here ? probe(F, mouse.x, mouse.y) : null;
      const k = crossed(F, sense.mouse, m);
      if (k >= 0 && now - sense.at > 900) trip(now, k, m.r, F);
      sense.mouse = m;
      // and once, soon after it is first seen, it trips unasked: so that what it does is seen
      if (sense.born === NEVER) sense.born = now;
      if (!sense.demo && !calm && now - sense.born > 1500) {
        sense.demo = true;
        if (now - sense.at > 900) trip(now, 4, F.reach * 0.82, F);
      }
    } else sense.mouse = null;
    // scrolling on from the first screen sets it off too, unless something has only just done so: the story is its signal
    if (uWas <= 0.24 && u > 0.24 && now - sense.at > 2600) trip(now, 4, F.reach * 0.6, F);
    const e = now - sense.at;
    const lit = now < sense.lens ? 1 : Math.exp(-(now - sense.lens) / 260);
    fan = { x: ax, y: ay, axis: F.axis, half: F.half, reach: F.reach * s, beams: BEAMS, show: sstep(0.45, 0.95, s) * sstep(0.5, 1, up), hit: [sense.beam, Math.max(sense.r - e * 1.9, 0) * s, lit, 0.5 * Math.exp(-e / 300)], seen: [0.52, 0.4] };
    // tripped: the sensor's lamp comes on, its lens flushes, a ripple goes out, and a signal leaves by the conduit
    const sec = (now - sense.lens) / 1000;
    if (sec > 0 && sec < 3.4) {
      const on = Math.min(1, sec / 0.05) * (sec < 1.8 ? 1 : Math.exp(-(sec - 1.8) / 0.3)) * sstep(0.2, 0.7, s);
      marks.push([ax + (LED[0] - LENS[0]) * side, ay + (LED[1] - LENS[1]) * side, side * 0.02, on, 0, 0]);
      marks.push([ax, ay, side * 0.1, 0.55 * on * Math.exp(-sec / 0.5), 0, 0]);
      if (sec < 0.9 && !calm) marks.push([ax, ay, side * 0.24 + 640 * sec, 0.75 * (1 - sec / 0.9) ** 2 * sstep(0.5, 1, s), 4, 0]);
      const d = ((sec * 1000 - 60) * SIGNAL) / Lo.side; // how far up the conduit, as a part of the picture's square
      if (d > 0 && d < wire.len + 0.4) {
        if (town.paths.wire) hots.push({ path: town.paths.wire, head: d, tail: 0.085, behind: 0, peak: 1, half: clamp(1.7 * Math.sqrt(s), 0.8, 1.7) });
        const [bu, bv] = along(wire, Math.min(d, wire.len));
        if (d < wire.len) marks.push([ax + (bu - LENS[0]) * side, ay + (bv - LENS[1]) * side, clamp(side * 0.012, 3, 9), 1, 0, 0]);
      }
    }
  }
  uWas = u;
  // rings a doubling apart, going out from the house, carry the eye through the pull back
  const back = pull(u);
  const rings = [ax, ay, z, u < 1 ? 0.34 * sstep(0.03, 0.2, back) * (1 - sstep(0.72, 1, back)) : 0];

  // —— the map's signs, and the lines that travel ——
  let boost = [0, 0, 1, 0];
  if (show > 0.01) {
    const hp = project(home[0], home[1]);
    const rp = project(room[0], room[1]);
    const arrived = run >= 0.995;
    // the house: its alarm sounds (rings go out from it) until the vehicle has reached it
    marks.push([hp[0], hp[1], 6.5, show * (u < 1 ? sstep(1.6, 0.9, Math.log10(z)) : 1), 1, arrived ? 0 : t + 0.001]);
    // the control room: always there, and it answers when the signal comes in
    marks.push([rp[0], rp[1], 6, show * (sig >= 0.995 ? 1 : 0.6), 2, sig >= 0.995 && call < 1 ? t + 0.001 : 0]);
    if (u >= 1) {
      const P = town.paths;
      const dim = lerp(0.44, 0.2, sstep(2, 2.2, u));
      hots.push({ path: P.signal, head: sig * town.signal.len, tail: 520, behind: dim, peak: sig < 0.995 ? 1 : dim, dashBehind: 4, half: 1.6 });
      const hd = project(head[0], head[1]);
      if (sig > 0.002 && sig < 0.995) {
        marks.push([hd[0], hd[1], 5, 1, 0, 0]);
        boost = [hd[0], hd[1], phone ? 120 : 190, 0.75 * Math.sin(Math.PI * sig) ** 0.5];
      } else if (sig >= 0.995 && u < 2) {
        // the signal is in: the streets round the control room wake
        boost = [rp[0], rp[1], phone ? 150 : 230, 0.7 + 0.2 * Math.sin(t * 2.4)];
      }
      if (u >= 2) {
        if (call > 0.002) hots.push({ path: P.call, head: call * town.call.len, tail: 320, behind: 0.26 * (1 - sstep(0.3, 0.9, run)), peak: call < 0.995 ? 1 : 0.26 * (1 - sstep(0.3, 0.9, run)), dashBehind: 3, half: 0.9 });
        if (call > 0.002 && call < 0.995) marks.push([hd[0], hd[1], 4, 1, 0, 0]);
        const there = sstep(0.8, 1, call);
        if (there > 0) {
          // the vehicle's way: bright where it has been, a faint line of dashes where it has still to go
          hots.push({ path: P.route, head: run * town.route.len, tail: 420, behind: 0.84, peak: 1, ahead: 0.32 * there, dash: 4, half: 1.5 });
          const vp = run > 0 ? hd : project(van[0], van[1]);
          marks.push([vp[0], vp[1], 5, there, 3, 0]);
          if (run > 0 && !arrived) boost = [vp[0], vp[1], phone ? 110 : 170, 0.7];
        }
      }
    }
  }
  // the vehicle itself, as the camera sees it
  const seen = bakkie.tex ? sstep(2.06, 2.17, u) : 0;
  if (seen > 0) {
    // (where it lies right across a phone's screen, nothing of the map is left showing between it and the words)
    if (Lo.strip) tops_.push({ tex: bakkie.tex, rect: [0, Lo.band, W, H - Lo.band], curve: [2, 3, 1], alpha: seen });
    tops_.push({ tex: bakkie.tex, rect: Lo.pip, uv: CROP, curve: [0.45, 1, 2.2], alpha: seen, soft: 0.06 });
  }
  set(pip, 'is-on', seen > 0.5);

  scope.frame({ time: t, dt, cam, half, lum, fan, pics, tops: tops_, hots, brushes: brushes.slice(0, MAXB), fade: 0.9, marks, boost, rings, life: calm ? 0 : 0.3, mix: [clamp(9 * z, 1.2, 6), 1.05, 1, 0.9], grain: [calm ? 0.018 : 0.034, 0.62] });

  // —— the page over the picture ——
  set(copies[0], 'is-on', u < 0.36);
  set(copies[1], 'is-on', u > 0.9 && u < 1.97);
  set(copies[2], 'is-on', u > 2.04);
  const part = u < 0.9 ? 0 : u < 2 ? 1 : 2;
  rail.forEach((li, i) => set(li, 'is-on', i === part));
  // (on a phone the black behind the words reaches a little past the top of whichever words are showing)
  const top = phone ? Math.round(H - Lo.boxes[part][1] - 4) : 0;
  if (top !== shown.top) {
    shown.top = top;
    if (top) root.style.setProperty('--veil-top', top + 'px');
    else root.style.removeProperty('--veil-top');
  }
  const veil = Math.round(show * 20) / 20;
  if (veil !== shown.veil) {
    shown.veil = veil;
    root.style.setProperty('--veil', veil);
    root.style.setProperty('--map', veil);
  }
  const words = sense.count ? 'Scroll to follow the signal' : touch ? 'Touch a beam' : 'Cross a beam';
  if (words !== shown.hint) hintWords.textContent = shown.hint = words;
  set(hint, 'is-on', u < 0.2);
  set(credit, 'is-on', show > 0.5);
  // the scale of the map: the longest round length that fits in 110 pixels (70 on a phone)
  if (show > 0.05) {
    let len = SCALES[0];
    for (const v of SCALES) if (v * z <= (phone ? 70 : 110)) len = v;
    const bar = Math.round(len * z);
    if (bar !== shown.bar) {
      shown.bar = bar;
      root.style.setProperty('--bar-w', bar + 'px');
      scaleWords.textContent = len >= 1000 ? `${len / 1000} km` : `${len} m`;
    }
  }
  // the names: each is put where its place is, unless something more important is already there
  if (town.ready) {
    const K = town.keys;
    // (on a phone the vehicle's way runs down the right of the control room, so its name goes on the left there)
    K.room.dx = phone ? -16 : 16;
    K.home.want = u >= 0.9;
    K.room.want = u >= 0.9;
    K.van.want = u >= 2.13;
    K.van.x = run > 0 ? head[0] : van[0];
    K.van.y = run > 0 ? head[1] : van[1];
    const taken = [];
    if (copies[0].classList.contains('is-on')) taken.push(Lo.boxes[0]);
    if (copies[1].classList.contains('is-on')) taken.push(Lo.boxes[1]);
    if (copies[2].classList.contains('is-on')) taken.push(Lo.boxes[2]);
    // (the vehicle's picture, and the name over its corner)
    if (seen > 0.5) taken.push([Lo.pip[0] - 8, Lo.pip[1] - 8, Lo.pip[0] + Lo.pip[2] + 8, Lo.pip[1] + Lo.pip[3] + 8], [Lo.pip[0] - 6, Lo.pip[1] - 26, Lo.pip[0] + 132, Lo.pip[1]]);
    if (!phone) taken.push([W - 170, H / 2 - 70, W, H / 2 + 70]);
    // a name goes beside its place, to the right of it or (with a minus) to the left, if there is room on the screen and
    // nothing is there already. One of the three that matter has other places to go when its own is taken: the other
    // side, then over its place, then under it.
    const spot = (n, x, y, left) => {
      if (!(x > 10 && x + n.w < W - 10 && y > 84 && y + n.h < H - 58)) return null;
      const box = [x - 8, y - 5, x + n.w + 8, y + n.h + 5];
      return taken.some((b) => overlap(b, box)) ? null : { x, y, box, left };
    };
    const beside = (n, sx, sy, dx) => spot(n, dx < 0 ? sx + dx - n.w : sx + dx, sy - n.h / 2, dx < 0);
    const over = (n, sx, sy, up) => spot(n, n.dx < 0 ? sx - 10 - n.w : sx + 10, up ? sy - 13 - n.h : sy + 13, n.dx < 0);
    for (const n of town.names) {
      const [sx, sy] = project(n.x, n.y);
      const want = n.want && show > 0.6 && z >= (NEAR[n.rank] ?? 0);
      let at = want ? beside(n, sx, sy, n.dx) : null;
      if (want && !at && n.rank < 0) at = beside(n, sx, sy, -n.dx) || over(n, sx, sy, true) || over(n, sx, sy, false);
      if (at) {
        taken.push(at.box);
        n.off = [at.x - sx, at.y - sy];
        if (at.left !== n.left) {
          n.left = at.left;
          n.el.classList.toggle('is-left', at.left);
        }
      }
      // (one that is going out stays by its place while it fades)
      if (at || (n.on && n.off)) n.el.style.transform = `translate3d(${(sx + n.off[0]).toFixed(1)}px, ${(sy + n.off[1]).toFixed(1)}px, 0)`;
      if (!!at !== n.on) {
        n.on = !!at;
        n.el.classList.toggle('is-on', n.on);
      }
    }
  }
}

if (scope) {
  load();
  requestAnimationFrame(frame);
  // (the page's words are held back until their type has come and the picture under them has been drawn: see the style in
  // night.html)
  const live = () => requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('is-live')));
  Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise((ok) => setTimeout(ok, 1500))]).then(live);
  // for checking and for taking pictures: window.__night.go(1.5) goes to the middle of the second part of the story, and
  // ?u=1.5 opens the page there
  state.go = (u) => {
    const v = clamp(Number(u) || 0, 0, 3);
    window.scrollTo(0, v < 1 ? lerp(tops[0], tops[1], v) : v < 2 ? lerp(tops[1], tops[2], v - 1) : lerp(tops[2], end, v - 2));
  };
  if (params.has('u'))
    setTimeout(() => {
      state.go(params.get('u'));
      yS = window.scrollY;
    }, 80);
} else {
  root.classList.add('no-scope');
  document.body.classList.add('is-live');
}
