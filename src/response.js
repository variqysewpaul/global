// Armed response, on the wall's page (preview.html): the part where the stone becomes the night map and comes back.
//
// The real streets of Newcastle (public/night/newcastle.json: OpenStreetMap, made by tools/bake-streets.mjs) are first cut
// into the plaster, spreading out from one house the way the wall gives up a sculpture. Then that house's alarm goes off,
// night spreads over the wall from it, and the story of night.html is played on the same streets, in the same place: the
// signal crosses town to the control room at 89 Scott Street, the control room calls a vehicle, and the vehicle's way
// through the streets is drawn as it goes. When it has arrived the night draws back into the house and the streets are
// plaster again, with the way the vehicle took left in them in pink; then the wall takes them back.
//
// Two pictures do it, one over the other, with one camera between them so that a street is in the same place in both:
// the wall (src/board/gl.js, drawLines) for the plaster, and the night camera (src/night/scope.js) for the night, which
// leaves the wall showing wherever the night has not reached (its uVeil). This file works out where everything is and
// draws the night; src/preview.js, which owns the wall and the page's one loop, draws what this hands back to it.
//
// As on night.html, the house and the place the vehicle sets off from are only where the story is played out: any street
// would do. They are not a client's address and not where vehicles wait, and the page says it is an illustration. The
// vehicle's picture is the client's own photograph, served by the dev server only (site/ai-brief is not in the repo): it
// must not be published without the client's say-so, and without it that part simply has no picture.
import { createScope, MAXB, mapLines, pathLines } from './night/scope.js';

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
const along = (line, d) => {
  let i = 1;
  while (i < line.at.length - 1 && line.at[i] < d) i++;
  const k = clamp((d - line.at[i - 1]) / Math.max(line.at[i] - line.at[i - 1], 1e-9));
  return [lerp(line.pts[i - 1][0], line.pts[i][0], k), lerp(line.pts[i - 1][1], line.pts[i][1], k)];
};
const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const set = (el, cls, on) => {
  if (el && el.classList.contains(cls) !== on) el.classList.toggle(cls, on);
};

// The story, in screens of scrolling from the moment the part fills the window (the part is SPAN + 1 screens tall: see
// --len on its element in preview.html, which has to be the same number).
export const SPAN = 7;
const T = {
  rise: 0.55, // the streets have come out of the plaster
  trip: 0.66, // the alarm goes off
  dusk: [1.0, 1.55], // night spreads from the house
  sig: [1.55, 3.15], // the signal crosses town
  out: [3.15, 5.55], // the call, and the vehicle's way
  dawn: [5.55, 6.15], // night draws back
  sink: [6.5, 7.0], // the wall takes the streets back
};
const RANK = { city: 0, town: 1, suburb: 2, village: 3, neighbourhood: 4, quarter: 4, hamlet: 5 };
// how far in the camera must be (CSS pixels to the metre) before a name of each rank is worth showing
const NEAR = [0, 0, 0.1, 0.1, 0.3, 0.45];
// the part of the client's photograph that is shown: the bakkie, without the shop sign behind it or the phone's own mark
const CROP = [70 / 1440, 62 / 646, 1370 / 1440, 588 / 646];
const CROP_ASPECT = 1300 / 526;
const SCALES = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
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

// section: the part's element; gfx: the wall (for the streets it will cut in the plaster); calm: less motion was asked for
export function createResponse(section, gfx, { calm = false } = {}) {
  const root = document.documentElement;
  const canvas = document.getElementById('scope');
  const copies = [...section.querySelectorAll('.rs-copy')]; // on plaster, at night (the control room), at night (the vehicle), on plaster
  const nameBox = section.querySelector('.rs-names');
  const pip = section.querySelector('.rs-pip');
  const rail = [...section.querySelectorAll('.rs-rail li')];
  const credit = section.querySelector('.rs-credit');
  const clock = section.querySelector('.rs-clock b');
  const scaleWords = section.querySelector('.rs-scale b');
  let scope = null;
  const town = { ready: false, home: [0, 0], room: [0, 0], van: [0, 0], signal: null, call: null, route: null, paths: {}, names: [], keys: null };
  const wall = { town: null, route: null };
  const bakkie = { tex: null };
  let stamp = 0;
  let asked = false;

  function name(html, cls, x, y, rank, dx = 9) {
    const el = document.createElement('p');
    el.className = 'rs-name' + (cls ? ' ' + cls : '');
    el.innerHTML = html;
    nameBox.append(el);
    if (dx < 0) el.classList.add('is-left');
    const n = { el, x, y, rank, dx, left: dx < 0, w: 0, h: 0, on: false, want: true };
    town.names.push(n);
    return n;
  }

  // everything the part needs is fetched when the page has settled, or when the part is nearly reached, whichever is first
  async function load() {
    if (asked) return;
    asked = true;
    try {
      scope = createScope(canvas, { alpha: true });
    } catch (err) {
      console.warn('The night picture could not be set up:', err);
    }
    if (!scope) section.classList.add('no-night');
    try {
      const res = await fetch('/night/newcastle.json');
      if (!res.ok) throw new Error(`${res.status}`);
      const d = await res.json();
      const lines = mapLines(d);
      wall.town = gfx.addLines(lines);
      if (scope) scope.setMap(lines);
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
      wall.route = gfx.addLines(pathLines(town.route.pts, 7));
      if (scope) town.paths = { signal: scope.addPath(town.signal.pts), call: scope.addPath(town.call.pts), route: scope.addPath(town.route.pts) };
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
    if (scope)
      try {
        const van = await picture('/ai-brief/reference/ref-1-left-side.jpg');
        bakkie.tex = scope.addPicture(van);
        van.close?.();
      } catch {
        // (without it that part simply has no picture)
      }
  }
  if ('requestIdleCallback' in window) requestIdleCallback(() => load(), { timeout: 4000 });
  else setTimeout(load, 2500);

  // where the part is on the page
  let top = 0;
  let tall = 1;
  const measure = () => {
    top = section.offsetTop;
    tall = section.offsetHeight;
    stamp++;
  };
  measure();
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  document.fonts?.ready.then(measure);

  // the time in Newcastle, which is the time it is: the control room is open now
  const time = new Intl.DateTimeFormat('en-ZA', { timeZone: 'Africa/Johannesburg', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const tick = () => (clock.textContent = time.format(new Date()));
  tick();
  setInterval(tick, 1000);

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
    // where the place the camera looks at is drawn, and how close the camera is at each step (CSS pixels to the metre): on
    // the house, half way across town, on the control room, with the vehicle
    const am = phone ? [W * 0.5, H * 0.3] : [W * 0.63, H * 0.46];
    const z1 = phone ? W / 1150 : W / 2500;
    const boxes = copies.map((el) => [el.offsetLeft - 14, el.offsetTop - 14, el.offsetLeft + el.offsetWidth + 14, el.offsetTop + el.offsetHeight + 14]);
    // the vehicle's picture: at the foot of the screen on the right. On a phone it is above the words, clear of the black
    // they stand on: right across the screen where that still leaves the map room above it, and if not (a short phone, a
    // tablet) a smaller one in the left-hand corner, which the vehicle's way does not go through
    let box;
    let strip = false;
    const band = boxes[2][1] - 52; // (on a phone) the foot of what is free above the words about the vehicle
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
    section.style.setProperty('--turn', ((rot * 180) / Math.PI).toFixed(1) + 'deg');
    L = { W, H, phone, rot, cos, sin, am, z1, zMid: z1 * 0.5, zRoom: z1 * 1.25, zFollow: z1 * 0.9, boxes, pip: box, strip, band, fit: null };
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
    }
    return L;
  }

  const shown = { veil: -1, bar: 0, top: -1, map: -1, on: null };
  let tripped = 0; // when the alarm went off (for the ripples that go out from the house)
  let sWas = 0;
  const state = { s: 0, night: 0, fps: 0 };
  // what is handed back to the wall each frame (see update)
  const out = { s: 0, pinned: false, night: 0, covered: false, town: null, route: null, stand: null, glows: [], waves: [], lamp: null };

  // for checking and for taking pictures: window.__resp.go(3.2) goes to that place in the story
  state.go = (s) => window.scrollTo(0, top + (clamp(Number(s) || 0, -1, SPAN + 1) / SPAN) * Math.max(tall - window.innerHeight, 1));
  window.__resp = state;

  // One frame. yS: how far the page is scrolled (eased, as the wall's own camera is); ptr: the pointer { x, y, v, here }.
  // Hands back what the wall has to draw this frame:
  //   pinned    the part fills the window
  //   night     how far the night has spread (0 none, 1 everywhere); covered: the wall cannot be seen at all
  //   town      the streets to cut in the plaster: { handle, cam, half, cut, dash } (or null), and route, the vehicle's way
  //   stand     the part of the wall that gives them up (see "stand" in gl.js)
  //   glows     spots of pink light [[x, y, r, strength] ...]; waves: ripples [[x, y on the page, radius, strength] ...]
  //   lamp      where the wall's own lamp may wander: [x, y, w, h]
  function update(now, dt, W, H, yS, ptr) {
    const s = ((yS - top) / Math.max(tall - H, 1)) * SPAN;
    out.s = state.s = s;
    out.pinned = s >= 0 && s <= SPAN;
    out.night = 0;
    out.covered = false;
    out.town = out.route = out.stand = out.lamp = null;
    out.glows.length = 0;
    out.waves.length = 0;
    if (s > -2.5 && s < SPAN + 1) load();
    const story = town.ready && !!scope;
    // the words: the first and the last stand on plaster, and come and go with the part itself
    set(copies[0], 'is-on', story ? s < 0.95 : s < SPAN / 2);
    set(copies[1], 'is-on', story && s > T.dusk[1] - 0.08 && s < T.sig[1] - 0.05);
    set(copies[2], 'is-on', story && s > T.out[0] + 0.05 && s < T.dawn[0] - 0.02);
    set(copies[3], 'is-on', story ? s > T.dawn[1] - 0.1 : s >= SPAN / 2);
    if (!town.ready || !out.pinned) {
      quiet();
      sWas = s;
      return out;
    }
    const Lo = layout(W, H);
    const phone = Lo.phone;
    const t = calm ? 0 : now / 1000;
    const { home, room, van } = town;

    // —— the camera ——
    // sig: how far the signal has got from the house to the control room; call: how far the control room's call has got to
    // the vehicle; run: how far the vehicle has got along its way (each 0 to 1)
    let fx = home[0];
    let fy = home[1];
    let [ax, ay] = Lo.am;
    let z = Lo.z1;
    let sig = 0;
    let call = 0;
    let run = 0;
    let head = home;
    const c = clamp((s - T.out[0]) / (T.out[1] - T.out[0]));
    if (s >= T.out[0]) {
      // the call goes out to the vehicle and the camera goes with it; then with the vehicle, drawing back as it goes until
      // the whole of its way is in view
      sig = 1;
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
    } else if (s >= T.sig[0]) {
      // the camera goes with the signal, and draws back to let the town go by under it
      sig = sstep(0.06, 0.74, (s - T.sig[0]) / (T.sig[1] - T.sig[0]));
      head = along(town.signal, sig * town.signal.len);
      [fx, fy] = head;
      z = Math.exp(lerp(Math.log(Lo.z1), Math.log(Lo.zRoom), sig) + Math.log(Lo.zMid / Lo.z1) * Math.sin(Math.PI * sig) ** 1.4);
    }
    const cam = { fx, fy, ax, ay, z, cos: Lo.cos, sin: Lo.sin };
    const project = (x, y) => {
      const dx = x - fx;
      const dy = y - fy;
      return [ax + (dx * cam.cos - dy * cam.sin) * z, ay + (dx * cam.sin + dy * cam.cos) * z];
    };
    const hp = project(home[0], home[1]);
    const rp = project(room[0], room[1]);
    const arrived = run >= 0.995;

    // —— day and night ——
    // The night spreads out from the house, and at the end draws back into it. reach: as far as the furthest corner of the
    // window is from the house.
    const reach = Math.max(Math.hypot(hp[0], hp[1]), Math.hypot(W - hp[0], hp[1]), Math.hypot(hp[0], H - hp[1]), Math.hypot(W - hp[0], H - hp[1]));
    const soft = phone ? 110 : 170;
    let night = 0;
    if (scope && s >= T.dusk[0] && s < T.dawn[1]) night = s < T.dusk[1] ? (s - T.dusk[0]) / (T.dusk[1] - T.dusk[0]) : s < T.dawn[0] ? 1 : 1 - (s - T.dawn[0]) / (T.dawn[1] - T.dawn[0]);
    const full = reach + soft * 1.45; // (its edge is not a clean circle: see uVeil in scope.js)
    const veil = night >= 1 ? null : [hp[0], hp[1], Math.pow(night, 1.25) * full, soft];
    // how much of the night there is at a place on the screen
    const dark = (x, y) => (night >= 1 ? 1 : night <= 0 ? 0 : clamp((veil[2] - soft * 0.5 - Math.hypot(x - hp[0], y - hp[1])) / (soft * 0.5) + 0.5));
    out.night = state.night = night;
    out.covered = night >= 1;
    const rise = s < T.rise ? clamp(s / T.rise) : s < T.sink[0] ? 1 : 1 - clamp((s - T.sink[0]) / (T.sink[1] - T.sink[0]));
    // (the alarm: it goes off a little after the streets have come, and sounds until the vehicle has got there)
    if (sWas < T.trip && s >= T.trip) tripped = now;
    sWas = s;
    const sounding = s >= T.trip && !arrived;

    // —— the plaster: the same streets, cut into the wall ——
    if (!out.covered && wall.town) {
      const g = clamp(Math.log2(z / 0.1) / 3.3); // 0 far out, 1 close in
      const far = sstep(0.09, 0.28, z); // the smallest roads and the streams are left out of the widest views
      out.town = {
        handle: wall.town,
        cam,
        half: [lerp(1.5, 2.7, g), lerp(1.1, 2, g), lerp(0.75, 1.3, g), 0.7, 0.9, lerp(1.2, 2, g), 0.8],
        cut: [-0.085, -0.06, -lerp(0.03, 0.045, g), -0.024 * far, -0.04, -0.055, -0.024 * far],
        dash: [4, 5, 4],
      };
      // the way the vehicle took stays in the plaster, in pink, once the night has gone
      if (s >= T.dawn[0]) out.route = { handle: wall.route, cam, half: [0, 0, 0, 0, 0, 0, 0, lerp(1.6, 2.4, g)], cut: [0, 0, 0, 0, 0, 0, 0, -0.07], ink: [0, 0, 0, 0, 0, 0, 0, 1] };
      // the wall gives the streets up from the house outwards (a square about the house, big enough for the far corners)
      const S = Math.max(reach / 0.8, 2.04 * Math.max(hp[0], W - hp[0], hp[1], H - hp[1]));
      out.stand = { handle: gfx.whole, x: hp[0] - S / 2, y: hp[1] - S / 2, w: S, h: S, rise: ease(rise), flush: Math.sin(Math.PI * rise) * 0.8 };
      const up = sstep(0.25, 0.7, rise);
      // the house is a spot of pink, and so is the control room where it is in view; while the alarm sounds, ripples go out
      out.glows.push([hp[0], hp[1], sounding ? 15 : 11, up * (sounding && !calm ? 0.7 + 0.25 * Math.sin(t * 6) : 0.6)]);
      if (rp[0] > -20 && rp[0] < W + 20 && rp[1] > -20 && rp[1] < H + 20) out.glows.push([rp[0], rp[1], 12, up * 0.75]);
      if (sounding && !calm && s < T.dusk[1]) {
        const ph = ((now - tripped) / 1000) % 2.2;
        if (ph < 1.2) out.waves.push([hp[0], hp[1] + yS, 16 + 330 * ph, 0.85 * (1 - ph / 1.2) ** 2]);
      }
      out.lamp = [W * 0.25, H * 0.2, W * 0.5, H * 0.5];
    }

    // —— the night ——
    const seen = bakkie.tex && night >= 1 ? sstep(0.06, 0.17, c) : 0;
    if (night > 0) {
      scope.resize(W, H, Math.max(0.7, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (W * H))) * (ptr.coarse || 1)));
      const g = clamp(Math.log2(z / 0.1) / 3.3);
      const far = sstep(0.09, 0.28, z);
      const half = [lerp(1.1, 2, g), lerp(0.75, 1.4, g), lerp(0.48, 0.95, g), 0.45, 0.55, lerp(0.9, 1.6, g), 0.5];
      const lum = [0.64, 0.52, lerp(0.3, 0.45, g), lerp(0.2, 0.26, g) * far, 0.27, 0.62, 0.34 * far];
      const tops = [];
      const hots = [];
      const marks = [];
      const brushes = [];
      // the warmth the pointer leaves: whatever lies under it glows, and goes on glowing for a moment after
      if (ptr.here) brushes.push([ptr.x, ptr.y, (phone ? 84 : 70) + 36 * (1 - Math.exp(-ptr.v / 700)), Math.min(0.5, dt * 9) * (0.1 + 0.9 * (1 - Math.exp(-ptr.v / 260)))]);
      let boost = [0, 0, 1, 0];
      // the house: its alarm sounds (rings go out from it) until the vehicle has reached it
      marks.push([hp[0], hp[1], 6.5, 1, 1, arrived ? 0 : t + 0.001]);
      // the control room: always there, and it answers when the signal comes in
      marks.push([rp[0], rp[1], 6, sig >= 0.995 ? 1 : 0.6, 2, sig >= 0.995 && call < 1 ? t + 0.001 : 0]);
      const P = town.paths;
      const dim = lerp(0.44, 0.2, sstep(0, 0.2, c));
      hots.push({ path: P.signal, head: sig * town.signal.len, tail: 520, behind: dim, peak: sig < 0.995 ? 1 : dim, dashBehind: 4, half: 1.6 });
      const hd = project(head[0], head[1]);
      if (sig > 0.002 && sig < 0.995) {
        marks.push([hd[0], hd[1], 5, 1, 0, 0]);
        boost = [hd[0], hd[1], phone ? 120 : 190, 0.75 * Math.sin(Math.PI * sig) ** 0.5];
      } else if (sig >= 0.995 && s < T.out[0]) {
        // the signal is in: the streets round the control room wake
        boost = [rp[0], rp[1], phone ? 150 : 230, 0.7 + 0.2 * Math.sin(t * 2.4)];
      }
      if (s >= T.out[0]) {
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
      // the vehicle itself, as the camera sees it
      if (seen > 0) {
        // (where it lies right across a phone's screen, nothing of the map is left showing between it and the words)
        if (Lo.strip) tops.push({ tex: bakkie.tex, rect: [0, Lo.band, W, H - Lo.band], curve: [2, 3, 1], alpha: seen });
        tops.push({ tex: bakkie.tex, rect: Lo.pip, uv: CROP, curve: [0.45, 1, 2.2], alpha: seen, soft: 0.06 });
      }
      scope.frame({ time: t, dt, cam, half, lum, fan: null, pics: [], tops, hots, brushes: brushes.slice(0, MAXB), fade: 0.9, marks, boost, rings: [0, 0, 1, 0], life: calm ? 0 : 0.3, mix: [clamp(9 * z, 1.2, 6), 1.05, 1, 0.9], grain: [calm ? 0.018 : 0.034, 0.62], veil });
    }
    if ((night > 0) !== shown.on) {
      shown.on = night > 0;
      canvas.style.visibility = shown.on ? 'visible' : 'hidden';
    }
    set(pip, 'is-on', seen > 0.5);

    // —— the page over the pictures ——
    // (the header's words, and the credit, turn light when the night has reached them)
    set(document.body, 'is-dark', dark(W / 2, 36) > 0.5);
    set(credit, 'is-dark', dark(W * 0.2, H - 30) > 0.5);
    set(credit, 'is-on', rise > 0.5 && !copies[0].classList.contains('is-on'));
    const part = s < T.out[0] ? 1 : 2;
    rail.forEach((li, i) => set(li, 'is-on', i === (sig < 0.02 ? 0 : part)));
    // (on a phone the black behind the words reaches a little past the top of whichever words are showing)
    const vtop = phone ? Math.round(H - Lo.boxes[part][1] - 4) : 0;
    if (vtop !== shown.top) {
      shown.top = vtop;
      if (vtop) section.style.setProperty('--veil-top', vtop + 'px');
      else section.style.removeProperty('--veil-top');
    }
    const map = night >= 1 ? 1 : 0;
    if (map !== shown.map) {
      shown.map = map;
      section.style.setProperty('--map', map);
    }
    // the scale of the map: the longest round length that fits in 110 pixels (70 on a phone)
    if (map) {
      let len = SCALES[0];
      for (const v of SCALES) if (v * z <= (phone ? 70 : 110)) len = v;
      const bar = Math.round(len * z);
      if (bar !== shown.bar) {
        shown.bar = bar;
        section.style.setProperty('--bar-w', bar + 'px');
        scaleWords.textContent = len >= 1000 ? `${len / 1000} km` : `${len} m`;
      }
    }
    // the names: each is put where its place is, unless something more important is already there. By day they are in
    // ink, and only the three that matter and the names of the suburbs are shown.
    const K = town.keys;
    const day = night < 0.5;
    set(nameBox, 'is-day', day);
    const lit = sstep(0.55, 0.9, rise);
    // (on a phone the vehicle's way runs down the right of the control room, so its name goes on the left there)
    K.room.dx = phone ? -16 : 16;
    K.home.want = s >= T.trip;
    K.room.want = s >= T.trip;
    K.van.want = c >= 0.13 && !(arrived && s >= T.dawn[0]);
    K.van.x = run > 0 ? head[0] : van[0];
    K.van.y = run > 0 ? head[1] : van[1];
    const taken = [];
    copies.forEach((el, i) => el.classList.contains('is-on') && taken.push(Lo.boxes[i]));
    // (the vehicle's picture, and the name over its corner)
    if (seen > 0.5) taken.push([Lo.pip[0] - 8, Lo.pip[1] - 8, Lo.pip[0] + Lo.pip[2] + 8, Lo.pip[1] + Lo.pip[3] + 8], [Lo.pip[0] - 6, Lo.pip[1] - 26, Lo.pip[0] + 132, Lo.pip[1]]);
    if (!phone && map) taken.push([W - 170, H / 2 - 70, W, H / 2 + 70]);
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
      const want = n.want && lit > 0.5 && z >= (NEAR[n.rank] ?? 0) && (!day || n.rank < 3) && (day ? dark(sx, sy) < 0.5 : dark(sx, sy) > 0.5);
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
    return out;
  }

  // nothing of the story is on the screen: the night is put away, and so is everything that goes with it
  function quiet() {
    if (shown.on !== false) {
      shown.on = false;
      canvas.style.visibility = 'hidden';
    }
    set(document.body, 'is-dark', false);
    set(credit, 'is-on', false);
    set(pip, 'is-on', false);
    if (shown.map !== 0) {
      shown.map = 0;
      section.style.setProperty('--map', 0);
    }
    for (const n of town.names)
      if (n.on) {
        n.on = false;
        n.el.classList.remove('is-on');
      }
  }

  return { update, state };
}
