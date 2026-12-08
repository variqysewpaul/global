// The rest of the wall's page (preview.html), after the three pieces: a house whose systems are explained one by one, armed
// response, and the frames that wait for photographs. This file owns their elements and works out what the wall has to draw
// for them each frame; src/preview.js, which owns the wall and the page's one loop, draws it.
//   The house is a 3D model that turns to show each part, and a number that is pressed takes the eye inside it, to that
//   part (src/art/house.js; the wall draws it). Until the model has come, or where it cannot be had, a plan is drawn in
//   its place (src/art/plan.js). The wording is a DRAFT (content/systems.mjs).
//   Armed response is src/response.js: the streets cut in the plaster, the night over them, and back.
import { systems } from '../content/systems.mjs';
import { PLAN, PLAN_LOOK, housePlan, figures } from './art/plan.js';
import { HOUSE, DEVICES, WALK, stopView, look, place } from './art/house.js';
import { loadRelief } from './art/relief.js';
import { loadModel } from './art/model.js';
import { createResponse } from './response.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (v) => v * v * (3 - 2 * v);
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const PW = PLAN.x1 - PLAN.x0;
const PH = PLAN.y1 - PLAN.y0;
const N = systems.length;
// the rooms named on the plan (in the plan's metres)
const ROOMS = [['Garage', 6.25, 9.7], ['Kitchen', 12.4, 7.6], ['Lounge', 13.6, 11.8], ['Bedroom', 22.6, 9.4], ['Bedroom', 24, 7.2], ['Street', 24, 23.75]];
const ONE = [0, 0, 0, 0, 0, 0, 0, 1]; // the class of line a part's own figure is drawn in
const pct = (v, from, size) => (((v - from) / size) * 100).toFixed(2) + '%';
// where an element is on the page, whatever is moving it at the moment (a transform does not count)
const where = (el) => {
  let x = 0;
  let y = 0;
  for (let e = el; e; e = e.offsetParent) {
    x += e.offsetLeft;
    y += e.offsetTop;
  }
  return [x, y, el.offsetWidth, el.offsetHeight];
};

// gfx: the wall, or null where there is none (the page is still all there to read); calm: less motion was asked for
export function createPage(gfx, { calm = false } = {}) {
  const root = document.documentElement;
  const house = document.getElementById('system');
  const plan = house.querySelector('.hs-plan');
  const fit = house.querySelector('.hs-fit');
  const list = house.querySelector('.hs-list');
  const flow = document.getElementById('company');
  const hint = document.querySelector('.pv-hint');
  const photos = [...document.querySelectorAll('.pv-frame')];

  // what comes into view rises a little as it does
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }),
    { threshold: 0.15 },
  );
  document.querySelectorAll('.pv-rise').forEach((el) => io.observe(el));

  // —— the house: its parts, one after another beside the plan (under it, on a phone) ——
  list.innerHTML = systems
    .map(
      (s, i) =>
        `<li class="hs-part" id="part-${s.id}"><p class="hs-count"><b>${i + 1}</b> / ${N}</p><h3>${esc(s.name)}</h3><p class="hs-what">${esc(s.what)}</p>` +
        `<h4>How it works</h4><p class="hs-how">${esc(s.how)}</p>${s.brand ? `<p class="hs-make">${esc(s.brand)}</p>` : ''}` +
        `<h4>Types</h4><ul class="hs-types">${s.types.map(([n, line]) => `<li><b>${esc(n)}:</b> ${esc(line)}</li>`).join('')}</ul>` +
        `<h4>Why it matters</h4><div class="hs-why"><p><span class="hs-for">At home</span>${esc(s.why.home)}</p><p><span class="hs-for">At a business</span>${esc(s.why.business)}</p></div></li>`,
    )
    .join('');
  const parts = [...list.children];
  let active = -1;
  // (once the parts are being read the eye walks in by itself; "Whole house" keeps it out until the next part)
  let heldOut = false;
  let tops = []; // where each part begins on the page
  let lineY = 300; // how far down the window the line is that a part has to reach to be the one in hand
  let span = { top: 0, bottom: 1, flow: 1e9, phone: false };
  // the numbers on the plan, each where its part belongs, and the names of the rooms under them
  const spots = systems.map((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hs-spot';
    b.setAttribute('aria-label', s.name);
    b.style.setProperty('--x', pct(s.at[0], PLAN.x0, PW));
    b.style.setProperty('--y', pct(s.at[1], PLAN.y0, PH));
    b.innerHTML = `<span>${i + 1}</span>`;
    // (a number that is pressed brings its part to the line, and takes the eye into the house, to that part)
    b.addEventListener('click', () => {
      window.scrollTo(0, tops[i] - lineY + 30);
      heldOut = false;
      enter(true);
    });
    fit.append(b);
    return b;
  });
  for (const [label, x, y] of ROOMS) {
    const el = document.createElement('span');
    el.className = 'hs-room';
    el.textContent = label;
    el.style.setProperty('--x', pct(x, PLAN.x0, PW));
    el.style.setProperty('--y', pct(y, PLAN.y0, PH));
    fit.prepend(el);
  }
  const mark = (i) => {
    if (i === active) return;
    active = i;
    heldOut = false;
    spots.forEach((b, k) => b.setAttribute('aria-current', k === i));
    parts.forEach((el, k) => el.classList.toggle('is-on', k === i));
  };
  mark(0);

  // —— the house itself: fetched when the house is a screen and a half away, not with the page ——
  let solid = null;
  // The eye. While the whole house is in view it looks at HOUSE.rest from above, and the house turns to the part in hand.
  // A number that is pressed takes it inside (enter): it travels to that part and comes down to it, and from then on it
  // goes from part to part as the page is read, until "Whole house" is pressed (or Escape), or this part of the page is left.
  const NEAR = HOUSE.near;
  const eye = { f: [...HOUSE.rest], yaw: HOUSE.parts[systems[0].id].yaw, tilt: HOUSE.tilt, lz: 0, lens: 0, cut: 0, cutOf: null, col: 0 };
  const sigs = []; // where each number and its stem were last put
  let inside = false;
  let fine = null; // the same house with all of its detail: asked for when a visitor first shows an interest (not on a phone)
  // (both models have the long triangles of their walls cut short as they come, so that a wall can be cut down cleanly)
  const CUT = { longest: 0.02, above: HOUSE.ground + NEAR.kerb };
  // The device of each part (DEVICES): a sculpture that comes out of the plaster in the corner of the window once the eye
  // has arrived at its part, the house moving over to make room for it. They are asked for when the eye first goes
  // inside: the one of the part in hand first, then the others one at a time.
  const devH = {}; // each part's device, once it has come
  const dev = { of: null, rise: 0, asked: false }; // the one that is out (a part's id), and how far out it is
  function devices() {
    if (dev.asked || !gfx) return;
    dev.asked = true;
    const ids = systems.map((s) => s.id);
    ids.unshift(...ids.splice(Math.max(active, 0), 1));
    (async () => {
      for (const id of ids) {
        try {
          devH[id] = await loadRelief(gfx, DEVICES[id].name);
        } catch {
          // (the part is then explained without its device)
        }
      }
    })();
  }
  function finer() {
    if (fine || !solid || !HOUSE.fine || span.phone) return;
    fine = loadModel(HOUSE.fine, CUT)
      .then((m) => {
        const was = solid;
        solid = gfx.addSolid(m);
        gfx.freeSolid(was);
      })
      .catch(() => {});
  }
  const tip = document.createElement('p');
  tip.className = 'hs-tip';
  tip.textContent = `Scroll to walk through the house, or ${window.matchMedia('(hover: none)').matches ? 'tap' : 'click'} a number`;
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'hs-back';
  back.textContent = 'Whole house';
  back.tabIndex = -1;
  function enter(on) {
    on = on && !!solid;
    if (on === inside) return;
    inside = on;
    fit.classList.toggle('is-inside', on);
    back.tabIndex = on ? 0 : -1;
    if (on) finer();
    if (on) devices();
  }
  fit.addEventListener('pointerenter', finer);
  back.addEventListener('click', () => {
    heldOut = true;
    enter(false);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !inside) return;
    heldOut = true;
    enter(false);
  });
  if (gfx) {
    const fetchIt = () =>
      loadModel(HOUSE.url, CUT)
        .then((m) => {
          solid = gfx.addSolid(m);
          fit.classList.add('is-model');
          fit.append(tip, back);
          measure();
        })
        .catch(() => {});
    const coming = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        coming.disconnect();
        fetchIt();
      },
      { rootMargin: '150% 0px' },
    );
    coming.observe(house);
  }

  // —— what the wall draws for the page ——
  const planH = gfx ? gfx.addLines(housePlan()) : null;
  const shapes = figures();
  const figH = gfx ? systems.map((s) => gfx.addLines(shapes[s.id])) : [];
  const resp = gfx ? createResponse(document.getElementById('response'), gfx, { calm }) : null;
  let frames = [];
  let frameH = null;
  const measure = () => {
    const H = window.innerHeight;
    const phone = (root.clientWidth || window.innerWidth) < 900;
    tops = parts.map((el) => where(el)[1]);
    // the line: on a wide screen a little above the middle of the window; on a phone a little under the plan, which is
    // held at the top of the window there
    const stuck = (parseFloat(getComputedStyle(plan).top) || 0) + plan.offsetHeight;
    lineY = phone ? stuck + (H - stuck) * 0.3 : H * 0.42;
    const top = where(house)[1];
    span = { top, bottom: top + house.offsetHeight, flow: where(flow)[1], phone };
    if (!gfx) return;
    // a frame for each photograph that is still to come: a moulding, a fine cut inside it, and a thin ridge inside that
    const rows = [];
    frames = photos.map((el, i) => {
      const [x, y, w, h] = where(el);
      for (const [cls, d] of [[0, 0], [1, 9], [2, 16]]) {
        const c = [[x + d, y + d], [x + w - d, y + d], [x + w - d, y + h - d], [x + d, y + h - d]];
        let along = 0;
        for (let k = 0; k < 4; k++) {
          const a = c[k];
          const b = c[(k + 1) % 4];
          rows.push(a[0], a[1], b[0], b[1], cls, along);
          along += Math.hypot(b[0] - a[0], b[1] - a[1]);
        }
      }
      return { x, y, w, h, rise: frames[i] ? frames[i].rise : 0 };
    });
    if (frameH) gfx.freeLines(frameH);
    frameH = rows.length ? gfx.addLines(new Float32Array(rows)) : null;
  };
  measure();
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  document.fonts?.ready.then(measure);

  const out = { covered: false, sensing: false, lines: [], reliefs: [], solids: [], stands: [], glows: [], waves: [], lamp: null };
  let reading = false;
  let cutWas = 0;
  // One frame. camY: how far the page is scrolled (eased, as the wall's camera is); ptr: the pointer { x, y, v, here, coarse }.
  // Hands back what the wall has to draw:
  //   lines    [{ handle, cam, half, cut, ink, dash }] for the wall's drawLines
  //   reliefs  [{ handle, x, y, w, h, amp, ... }] for the wall's drawRelief: the device of the part of the house in hand
  //   solids   [{ handle, x, y, scale, turn, focus, spot, pink, ... }] for the wall's drawSolid: the house
  //   stands   the parts of the wall that give them up, whatever the cursor is doing
  //   glows    spots of pink light; waves: ripples; lamp: where the wall's own lamp may wander, [x, y, w, h]
  //   covered  the night hides the whole wall, so none of it need be drawn; sensing: ripples are pink
  function update(now, dt, W, H, camY, ptr) {
    out.lines.length = out.reliefs.length = out.solids.length = out.stands.length = out.glows.length = out.waves.length = 0;
    out.lamp = null;
    out.covered = out.sensing = false;
    if (hint) hint.classList.toggle('is-off', camY > H * 0.6);
    // where words go by under the header (the house, and everything after armed response) the header stands on a band
    // of frosted plaster: see .is-read in preview.css
    const y0 = window.scrollY;
    const read = (y0 > span.top - 150 && y0 < span.bottom - 80) || y0 > span.flow - 150;
    if (read !== reading) {
      reading = read;
      document.body.classList.toggle('is-read', read);
    }
    if (resp) {
      const r = resp.update(now, dt, W, H, camY, ptr);
      if (r.covered) {
        out.covered = true;
        return out;
      }
      if (r.town) out.lines.push(r.town);
      if (r.route) out.lines.push(r.route);
      if (r.stand) out.stands.push(r.stand);
      out.glows.push(...r.glows);
      out.waves.push(...r.waves);
      out.lamp = r.lamp;
      out.sensing = r.pinned;
    }
    // the house: the wall draws it where the page holds a place for it, and marks the part in hand on it
    const r = fit.getBoundingClientRect();
    if (r.width > 2 && r.bottom > -60 && r.top < H + 60) {
      // (the part in hand is the last one whose beginning has passed the line)
      let at = 0;
      for (let i = 1; i < N; i++) if (tops[i] <= y0 + lineY) at = i;
      mark(at);
      // the walk: in once the first part has reached the line, out above it
      const reading = y0 + lineY >= tops[0] - 40;
      if (!reading) heldOut = false;
      if (reading !== inside && !(reading && heldOut)) enter(reading);
      // on a phone the parts go by under the plan, and are cut off at its foot (the wall draws the plan behind the page,
      // so the plan cannot hide them itself)
      const cut = span.phone ? Math.max(0, Math.round(plan.getBoundingClientRect().bottom - list.getBoundingClientRect().top)) : 0;
      if (cut !== cutWas) {
        cutWas = cut;
        list.style.setProperty('--cut', cut + 'px');
      }
      // it comes out of the plaster as it arrives, and goes back as it leaves
      const rise = clamp(Math.min((H * 0.92 - r.top) / (H * 0.4), (r.bottom - H * 0.06) / (H * 0.3)));
      // the part of the wall that the house has: its box, and more of it once the eye is inside
      let win = [r.left, r.top, r.right, r.bottom];
      if (solid) {
        // the model: it turns to show the part in hand (and is never quite still), and what belongs to that part is pink.
        // The eye goes where it is wanted (see "The eye" above), and never at once.
        const part = HOUSE.parts[systems[active].id];
        const k = calm ? 1 : 1 - Math.exp(-dt * (inside ? WALK.rate : 2.3));
        // inside, the eye stands at the part's stop at a person's height (WALK); while it still has a long way to go it
        // rises over the walls to look down, and comes down into the room as it arrives
        const stop = inside ? stopView(WALK.stops[systems[active].id]) : null;
        const aim = stop ? stop.focus : HOUSE.rest;
        const far = Math.hypot(aim[0] - eye.f[0], aim[2] - eye.f[2]);
        const L = WALK.lift;
        const lift = stop ? ease(clamp((far - 0.04) / L.reach)) : 0;
        // (how big it must be drawn for the eye to see WALK.fov degrees from the top of the window to the bottom)
        const seeH = Math.min(r.height + r.width * NEAR.pad * 2, H - 100);
        const walkZoom = stop ? (seeH / 2 / (stop.d * Math.tan((WALK.fov / 2) * (Math.PI / 180)))) / (r.width / HOUSE.across) : 1;
        const zoom = stop ? Math.exp(mix(Math.log(walkZoom), Math.log(L.zoom), lift)) : 1;
        for (let c = 0; c < 3; c++) eye.f[c] += (aim[c] - eye.f[c]) * k;
        eye.lz += (Math.log(zoom) - eye.lz) * k;
        eye.tilt += ((stop ? mix(stop.tilt, L.tilt, lift) : HOUSE.tilt) - eye.tilt) * k;
        // (the lens is eased by its logarithm: from looking down to standing in a room it grows tenfold)
        const lensAim = stop ? Math.exp(mix(Math.log(stop.lens), Math.log(L.lens), lift)) : 0;
        eye.lens = eye.lens <= 0.01 || lensAim === 0 ? eye.lens + (lensAim - eye.lens) * k : Math.exp(Math.log(eye.lens) + (Math.log(lensAim) - Math.log(eye.lens)) * k);
        const into = clamp(eye.lz / Math.log(NEAR.zoom)); // how far in it is: 0 the whole house, 1 inside
        // the house in colour (gl.js, drawSolid's colour): it comes in as the eye walks in, and goes as it leaves. While
        // the eye is still high over the walls, on its way to the next room, it keeps a little of it.
        eye.col = calm ? (inside ? 1 : 0) : eye.col + ((inside ? 1 : 0) - eye.col) * Math.min(1, dt * 1.4);
        const colour = ease(eye.col) * clamp((into - 0.25) / 0.45) * mix(1, 0.75, lift);
        const sway = calm ? 0 : HOUSE.sway * (1 - 0.6 * into) * Math.sin(now / 2600);
        // (the turn takes the short way round)
        let yawAim = stop ? stop.yaw : part.yaw;
        yawAim += Math.round((eye.yaw - yawAim) / 360) * 360;
        eye.yaw += (yawAim - eye.yaw) * k;
        const m = look(eye.yaw + sway, eye.tilt);
        // the walls in the way of the part in hand are cut down once the eye is inside. Going on to another part, the
        // walls of the last one come up first (quickly), and then the next one's go down.
        const want = null; // (on the walk the eye stands in the room itself: no wall is in its way)
        if (calm) {
          eye.cutOf = want;
          eye.cut = want ? 1 : 0;
        } else if (eye.cutOf !== want) {
          eye.cut = Math.max(0, eye.cut - dt / 0.3);
          if (eye.cut === 0) eye.cutOf = want;
        } else if (want) eye.cut = Math.min(1, eye.cut + dt / 0.8);
        const lines = eye.cutOf && HOUSE.parts[eye.cutOf].cut;
        // the device of the part in hand comes out once the eye has arrived there. Going on to another part, the last
        // one goes back in first (quickly), and the next comes out when the eye gets to its part.
        const id = systems[active].id;
        const wanted = inside && far < 0.12 && into > 0.7 && devH[id] ? id : null;
        if (calm) {
          dev.of = wanted;
          dev.rise = wanted ? 1 : 0;
        } else if (dev.of !== wanted) {
          dev.rise = Math.max(0, dev.rise - dt / 0.35);
          if (dev.rise === 0) dev.of = wanted;
        } else if (wanted) dev.rise = Math.min(1, dev.rise + dt / 1.1);
        const up = ease(dev.rise);
        const scale = (r.width / HOUSE.across) * Math.exp(eye.lz);
        // (the house moves up and to the left as the device comes out, so that the part itself stays in view beside it)
        const cx = r.left + r.width / 2 - NEAR.slide[0] * r.width * up;
        const cy = r.top + r.height / 2 - NEAR.slide[1] * r.height * up;
        // the window the house is seen through once the eye is inside: a little bigger than the box, but never under the
        // header, nor (on a phone) over the words below
        const pad = r.width * NEAR.pad * into;
        const lim = plan.getBoundingClientRect();
        win = [
          Math.max(r.left - pad, span.phone ? lim.left : 16),
          Math.max(r.top - pad, lim.top + (span.phone ? 4 : 84)),
          Math.min(r.right + pad, lim.right),
          Math.min(r.bottom + pad, lim.bottom - (span.phone ? 4 : 16)),
        ];
        // the device: its picture is hung so that the piece itself fills the window's bottom right corner. The house
        // goes back into the plaster where it is (room), and the numbers under it are put away (box).
        let room = null;
        let box = null;
        if (dev.of && dev.rise > 0) {
          const d = DEVICES[dev.of];
          const most = Math.min(win[2] - win[0], win[3] - win[1]) * NEAR.dev;
          const side = Math.min(most / (d.box[2] - d.box[0]), most / (d.box[3] - d.box[1]));
          const x = win[2] - 12 - d.box[2] * side;
          const y = win[3] - 12 - d.box[3] * side;
          out.reliefs.push({ handle: devH[dev.of], x, y, w: side, h: side, amp: 1.15 * (side / 800) * up, detail: 0.16, strength: up });
          room = { handle: devH[dev.of], x, y, w: side, h: side, much: ease(clamp(dev.rise * 1.6)) };
          if (dev.rise > 0.15) box = [x + d.box[0] * side - 12, y + d.box[1] * side - 12, x + d.box[2] * side + 12, y + d.box[3] * side + 12];
        }
        out.solids.push({
          handle: solid,
          x: cx,
          y: cy,
          scale,
          turn: m,
          focus: eye.f,
          deep: HOUSE.deep * mix(1, NEAR.deep, into),
          mid: HOUSE.out,
          lens: eye.lens,
          sink: ease(eye.cut) * into,
          // (the eye is in front of the house, and to its right when the house is turned to the left)
          cut: lines ? [lines[0], lines[1], HOUSE.parts[eye.cutOf].turn < 0 ? 1 : -1, 1] : null,
          kerb: NEAR.kerb,
          air: HOUSE.air,
          // (standing in a room, the pink keeps closer to the part: at full reach it would fill the room)
          spot: [part.spot[0], part.spot[1], part.spot[2], part.spot[3] * mix(1, 0.5, into)],
          pink: ease(rise) * mix(1, 0.8, into),
          ground: HOUSE.ground,
          frame: win,
          hold: clamp(into * 5),
          room,
          colour,
        });
        // where a place in the model falls, from the middle of the box: [x, y, how near it is, how far from the eye]
        const fall = (v) => {
          const a = place(m, [v[0] - eye.f[0], v[1] - eye.f[1], v[2] - eye.f[2]]);
          const w = 1 - eye.lens * a[2];
          const s = scale / Math.max(w, 0.05);
          return [a[0] * s, a[1] * s, a[2], w];
        };
        // the numbers ride above it, the nearer ones over the further, each on a stem that comes down to its part
        systems.forEach((s, i) => {
          const p = HOUSE.parts[s.id];
          // (inside, where everything is drawn bigger, a number floats lower over its part: its stem stays short)
          const a = fall([p.at[0], p.spot[1] + (p.at[1] - p.spot[1]) * mix(1, NEAR.stem, into), p.at[2]]);
          const b = fall([p.at[0], p.spot[1], p.at[2]]);
          const x = cx - r.left + a[0];
          const y = cy - r.top + a[1];
          const dx = b[0] - a[0];
          const dy = b[1] - a[1];
          // (inside, a number that has left the window is put away)
          // (so is one that would sit on the "Whole house" button, in the window's top left corner)
          // (and one that would stand on the device, or whose part is behind it)
          const on = (px, py) => box && px > box[0] && px < box[2] && py > box[1] && py < box[3];
          const under = (cx + a[0] < r.left + 150 && cy + a[1] < r.top + 12) || on(cx + a[0], cy + a[1]) || on(cx + b[0], cy + b[1]);
          const seen = into < 0.02 || (!under && a[3] > 0.4 && cx + a[0] > win[0] + 18 && cx + a[0] < win[2] - 18 && cy + a[1] > win[1] + 18 && cy + a[1] < win[3] - 18);
          // (a number that is put away is kept inside the window, with no stem: left where its part is, which at this
          // size may be far off to one side, it would make the page wider than the screen, and a phone would then
          // scroll sideways)
          const px = seen ? x : clamp(x, win[0] - r.left, win[2] - r.left);
          const py = seen ? y : clamp(y, win[1] - r.top, win[3] - r.top);
          const sx = seen ? dx : 0;
          const sy = seen ? dy : 0;
          const sig = `${px.toFixed(1)} ${py.toFixed(1)} ${sx.toFixed(1)} ${sy.toFixed(1)} ${seen}`;
          if (sig === sigs[i]) return;
          sigs[i] = sig;
          const st = spots[i].style;
          st.translate = `${px.toFixed(1)}px ${py.toFixed(1)}px`;
          st.zIndex = String(50 + Math.round(a[2] * 20));
          st.setProperty('--stem', `${Math.hypot(sx, sy).toFixed(1)}px`);
          st.setProperty('--lean', `${Math.atan2(-sx, sy).toFixed(4)}rad`);
          st.setProperty('--fx', `${sx.toFixed(1)}px`);
          st.setProperty('--fy', `${sy.toFixed(1)}px`);
          spots[i].classList.toggle('is-out', !seen);
        });
        // a little of the lamp where the stem of the part in hand comes down
        const g = fall([part.at[0], part.spot[1], part.at[2]]);
        out.glows.push([cx + g[0], cy + g[1], 24 * (1 + into), 0.35 * rise]);
      } else {
        const z = r.width / PW;
        const cam = { fx: PLAN.x0, fy: PLAN.y0, ax: r.left, ay: r.top, z, cos: 1, sin: 0 };
        out.lines.push({ handle: planH, cam, half: PLAN_LOOK.wide.map((m) => Math.max(m * z, 0.55)), cut: PLAN_LOOK.cut, dash: [4, 5, 4] });
        // the part in hand is drawn on the plan in pink
        out.lines.push({ handle: figH[active], cam, half: ONE.map((v) => v * Math.max(0.05 * z, 1.1)), cut: ONE.map((v) => v * 0.07), ink: ONE });
        const s = systems[active];
        out.glows.push([r.left + (s.at[0] - PLAN.x0) * z, r.top + (s.at[1] - PLAN.y0) * z, 20, 0.45 * rise]);
      }
      out.stands.push({ handle: gfx.whole, x: win[0] - 14, y: win[1] - 14, w: win[2] - win[0] + 28, h: win[3] - win[1] + 28, rise: ease(rise), flush: Math.sin(Math.PI * rise) * 0.6 });
      if (!out.lamp) out.lamp = [win[0], win[1], win[2] - win[0], win[3] - win[1]];
    } else if (inside) enter(false);
    // the frames that wait for photographs: each comes out of the wall as it is reached
    let any = false;
    for (const f of frames) {
      const fy = f.y - camY;
      const on = fy < H * 0.86 && fy + f.h > H * 0.1;
      f.rise = clamp(f.rise + (on ? dt / 0.9 : -dt / 0.6));
      if (fy > H + 60 || fy + f.h < -60) continue;
      any = true;
      if (f.rise > 0) out.stands.push({ handle: gfx.whole, x: f.x - 26, y: fy - 26, w: f.w + 52, h: f.h + 52, rise: ease(f.rise), flush: Math.sin(Math.PI * f.rise) * 0.5 });
    }
    if (any && frameH) out.lines.push({ handle: frameH, cam: { fx: 0, fy: 0, ax: 0, ay: -camY, z: 1, cos: 1, sin: 0 }, half: [5, 1, 1.6, 0, 0, 0, 0, 0], cut: [0.26, -0.05, 0.12, 0, 0, 0, 0, 0] });
    return out;
  }

  // where the page comes to rest in the house (src/snap.js): the whole house, then each part where the eye arrives at it
  const snaps = () => [span.top, ...tops.map((t) => t - lineY + 30)];
  return { update, snaps };
}
