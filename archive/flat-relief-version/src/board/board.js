// The wall: one large board of stone, and a camera that the scroll carries across it.
//
// Every section of the page is a "station": a fixed, viewport-sized block placed somewhere on the board (in cells: one cell is
// one viewport wide and high). The scroll position is read in screens and mapped onto a route of holds, moves and runs; the
// camera follows that route with a little lag, the stations are translated to where the camera sees them, and the drawings are
// drawn on the canvas at the places their empty <figure class="plate"> boxes hold in the layout.
//   hold  the camera rests on a station while the scroll passes
//   move  it travels to the next station (straight line, eased: these are the diagonals)
//   run   it travels along a station at a steady pace (sideways along the services, corner to corner across the site plan)
import { createRenderer, plateState, MAXG } from './gl.js';
import { all as allPlates } from '../art/plates.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function initBoard() {
  const root = document.documentElement;
  const canvas = $('#sheet');
  const gfx = createRenderer(canvas, { quality: window.matchMedia('(max-width: 899px)').matches ? 0.8 : 1 });
  if (!gfx) return null;

  const art = new Map(allPlates().map((p) => [p.id, p]));
  const handles = new Map();
  const handleOf = (id) => handles.get(id) || (handles.set(id, gfx.addPlate(art.get(id))), handles.get(id));

  const stations = $$('.st').map((el) => ({ id: el.id, el, pins: $$('[data-pin]', el), anchor: [0, 0], end: [0, 0], s0: 0, s1: 0, ext: [0, 0, 1, 1], in: false, near: null }));
  const byId = Object.fromEntries(stations.map((s) => [s.id, s]));
  const plates = $$('.plate[data-plate]')
    .filter((fig) => art.has(fig.dataset.plate))
    .map((fig) => ({ fig, id: fig.dataset.plate, data: art.get(fig.dataset.plate), st: byId[fig.closest('.st').id], pinned: !!fig.closest('[data-pin]'), state: plateState(), T: 0, rect: [0, 0, 1, 1], scale: 1, ox: 0, oy: 0 }));

  let W = 1;
  let H = 1;
  let phone = false;
  let legs = [];
  let total = 1;
  const cam = { x: 0, y: 0, tx: 0, ty: 0, started: false };

  /* ---------------------------------------------------------------- the route */
  function plan() {
    W = root.clientWidth;
    H = stations[0].el.offsetHeight || window.innerHeight;
    phone = W < 900;
    root.classList.add('is-measuring');
    for (const p of plates) {
      const r = p.fig.getBoundingClientRect();
      const s = p.st.el.getBoundingClientRect();
      p.rect = [r.left - s.left, r.top - s.top, r.width, r.height];
      p.scale = Math.min(r.width / p.data.w, r.height / p.data.h) || 0.001;
      p.ox = p.rect[0] + (r.width - p.data.w * p.scale) / 2;
      p.oy = p.rect[1] + (r.height - p.data.h * p.scale) / 2;
    }
    const run = $('.run');
    const runWidth = run.offsetLeft + run.scrollWidth;
    const items = $$('.svc', run).length;
    root.classList.remove('is-measuring');

    const sx = Math.max(0.6, (runWidth - W) / W + (phone ? 0.06 : 0.03));
    const ax = phone ? 1.2 : 0.8;
    const steps = [
      { id: 'top', hold: 0.35 },
      { move: [1.25, 1.15], len: 1.0 },
      { id: 'intro', hold: 1.3 },
      { move: [1.25, 0], len: 0.9 },
      { id: 'services', run: [sx, 0], len: items * (phone ? 0.62 : 0.55), ext: [0, 0, sx + 1.1, 1] },
      { move: [-(sx > 2.4 ? 1.6 : 1.37), 1.3], len: 1.1 },
      { id: 'approach', run: [ax, 1.0], len: 2.4, ext: [-0.4, 0, ax + 1.4, 2.4] },
      { move: [0, 1.3], len: 1.2, night: [0, 1] },
      { id: 'response', run: [-0.8, 0], len: 1.9, ext: [-0.9, 0, 1.1, 1], night: [1, 1] },
      { move: [-1.2, 1.25], len: 1.1, night: [1, 0] },
      { id: 'clients', hold: 0.6 },
      { move: [1.0, 1.15], len: 1.0 },
      { id: 'about', hold: 0.6 },
      { move: [0, 1.15], len: 0.9 },
      { id: 'contact', hold: 0.35 },
    ];
    legs = [];
    let at = [0, 0];
    let s = 0;
    for (const st of steps) {
      const len = st.hold ?? st.len;
      const d = st.move || st.run || [0, 0];
      const to = [at[0] + d[0], at[1] + d[1]];
      const leg = { a: at, b: to, s0: s, s1: s + len, kind: st.move ? 'move' : st.run ? 'run' : 'hold', id: st.id, night: st.night || [0, 0] };
      legs.push(leg);
      if (st.id) {
        const q = byId[st.id];
        q.anchor = at;
        q.end = to;
        q.s0 = leg.s0;
        q.s1 = leg.s1;
        q.ext = st.ext || [0, 0, 1, 1];
        q.leg = leg;
      }
      at = to;
      s += len;
    }
    total = s;
    root.style.setProperty('--len', (total + 1).toFixed(3));
  }

  const legAt = (s) => legs.find((l) => s < l.s1) || legs[legs.length - 1];
  function camAt(s) {
    const l = legAt(s);
    const t = clamp((s - l.s0) / (l.s1 - l.s0));
    const k = l.kind === 'move' ? inOut(t) : t;
    return { x: (l.a[0] + (l.b[0] - l.a[0]) * k) * W, y: (l.a[1] + (l.b[1] - l.a[1]) * k) * H, leg: l, t };
  }

  /* ---------------------------------------------------------------- words */
  const typed = $$('[data-type]').map((el) => {
    const full = el.textContent;
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = full;
    el.before(sr);
    el.setAttribute('aria-hidden', 'true');
    el.classList.add('typed');
    el.textContent = '';
    return { el, full, st: byId[el.closest('.st')?.id], timer: 0 };
  });
  function type(t, on) {
    clearInterval(t.timer);
    if (!on) {
      t.el.textContent = '';
      t.el.classList.remove('is-typing');
      return;
    }
    let i = 0;
    t.el.classList.add('is-typing');
    t.timer = setInterval(() => {
      i += 2;
      t.el.textContent = t.full.slice(0, i);
      if (i >= t.full.length) {
        clearInterval(t.timer);
        t.el.classList.remove('is-typing');
      }
    }, 30);
  }
  const inkWords = $$('.statement .iw');
  let inked = -1;
  const svcItems = $$('.svc');
  const svcNo = $('#svc-no');
  const count = $('.count');
  let svcOn = -1;
  const sheetNo = $('#sheet-no');
  const sheetName = { el: $('#sheet-name'), full: '', timer: 0 };
  const railLinks = $$('.rail a');
  const pct = $('#pct');
  const frameEl = $('.frame');
  let active = null;
  let lastPct = -1;
  let night = false;

  function setIn(st, on) {
    if (st.in === on) return;
    st.in = on;
    st.el.classList.toggle('is-in', on);
    for (const t of typed) if (t.st === st) type(t, on);
  }

  /* ---------------------------------------------------------------- one frame */
  // the cursor: a lamp held near the wall, and the thing that raises the sculpture where it passes
  const hover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const mouse = { x: -9999, y: -9999, on: 0, seen: 0, touch: false };
  window.addEventListener(
    'pointermove',
    (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.seen = performance.now();
      mouse.touch = e.pointerType === 'touch';
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', () => (mouse.seen = 0));
  const ghost = { x: 0, y: 0 };
  let prevX = 0;
  let prevY = 0;
  let last = 0;
  let lastInput = performance.now();
  let settled = false;
  // Sharpness: the screen's own pixel ratio, but never more pixels than the lighting pass can fill in time (about 2.4 million);
  // and if frames still run long it goes a step coarser, and steps back up when there is room.
  let coarse = 1;
  let frameAvg = 0.012;
  let frameCount = 0;
  const dprCap = () => Math.max(0.7, Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2, Math.sqrt(2.4e6 / (window.innerWidth * window.innerHeight))) * coarse);

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, 0.1);
    last = now;
    if (dt > 0 && dt < 0.09) {
      frameAvg += (dt - frameAvg) * 0.05;
      if (++frameCount > 90) {
        frameCount = 0;
        if (frameAvg > 0.024 && coarse > 0.6) coarse *= 0.85;
        else if (frameAvg < 0.0125 && coarse < 1) coarse = Math.min(1, coarse * 1.1);
      }
    }
    const s = clamp(window.scrollY / H, 0, total);
    const target = camAt(s);
    if (!cam.started) {
      cam.x = target.x;
      cam.y = target.y;
      prevX = cam.x;
      prevY = cam.y;
      cam.started = true;
    }
    const k = 1 - Math.exp(-dt * 8.5);
    cam.x += (target.x - cam.x) * k;
    cam.y += (target.y - cam.y) * k;
    const moving = Math.abs(target.x - cam.x) + Math.abs(target.y - cam.y) > 0.4;
    if (moving) lastInput = now;
    // nothing has moved for a while and everything is drawn: stop drawing until the visitor does something
    if (settled && now - lastInput > 14000) return;

    // night: 0 by day, 1 on the street; it turns on the way in and back on the way out
    const l = target.leg;
    const nt = l.kind === 'move' ? smooth(clamp((target.t - 0.22) / 0.5)) : target.t;
    const nightNow = l.night[0] + (l.night[1] - l.night[0]) * nt;
    if (nightNow > 0.5 !== night) {
      night = nightNow > 0.5;
      root.classList.toggle('is-night', night);
    }

    /* ---- the stations ---- */
    let best = null;
    let bestD = Infinity;
    for (const st of stations) {
      const ax = st.anchor[0] * W;
      const ay = st.anchor[1] * H;
      const tx = ax - cam.x;
      const ty = ay - cam.y;
      const e = st.ext;
      const near = tx + e[0] * W < W * 1.12 && tx + e[2] * W > -W * 0.12 && ty + e[1] * H < H * 1.12 && ty + e[3] * H > -H * 0.12;
      if (near) st.el.style.transform = `translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,0)`;
      if (near !== st.near) {
        st.near = near;
        st.el.classList.toggle('is-near', near);
        if (!near) st.el.style.transform = 'translate(-1500vw,0)';
      }
      // how far the camera is from where this station rests (a point, or a line for a run), in cells
      const ex = st.end[0] * W;
      const ey = st.end[1] * H;
      const vx = ex - ax;
      const vy = ey - ay;
      const u = vx || vy ? clamp(((cam.x - ax) * vx + (cam.y - ay) * vy) / (vx * vx + vy * vy)) : 0;
      const px = ax + vx * u;
      const py = ay + vy * u;
      st.u = u;
      const d = Math.max(Math.abs(cam.x - px) / W, Math.abs(cam.y - py) / H);
      setIn(st, st.in ? d < 0.78 : d < 0.4);
      if (d < bestD) {
        bestD = d;
        best = st;
      }
      // what is pinned holds its place on screen while the camera is on the run
      st.pinX = px - ax;
      st.pinY = py - ay;
      if (near && st.pins.length) for (const pin of st.pins) pin.style.transform = `translate3d(${st.pinX.toFixed(2)}px,${st.pinY.toFixed(2)}px,0)`;
    }

    /* ---- the small things that follow the scroll ---- */
    if (best !== active) {
      active = best;
      const i = stations.indexOf(best);
      sheetNo.textContent = String(i + 1).padStart(2, '0');
      const name = railLinks[i]?.textContent || '';
      clearInterval(sheetName.timer);
      let c = 0;
      sheetName.timer = setInterval(() => {
        c += 2;
        sheetName.el.textContent = name.slice(0, c);
        if (c >= name.length) clearInterval(sheetName.timer);
      }, 28);
      railLinks.forEach((a, j) => (j === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    }
    const p = s / total;
    const whole = Math.round(p * 100);
    if (whole !== lastPct) {
      lastPct = whole;
      pct.textContent = String(whole).padStart(2, '0');
    }
    frameEl.style.setProperty('--p', p.toFixed(4));
    const intro = byId.intro;
    const q = clamp((s - (intro.s0 - 0.42)) / (intro.s1 - intro.s0 - 0.1));
    const n = Math.round(q * inkWords.length);
    if (n !== inked) {
      inked = n;
      inkWords.forEach((w, i) => w.classList.toggle('on', i < n));
    }
    const sv = byId.services;
    const on = Math.round(clamp(sv.u) * (svcItems.length - 1));
    if (on !== svcOn) {
      svcOn = on;
      svcNo.textContent = String(on + 1).padStart(2, '0');
      svcItems.forEach((el, i) => el.classList.toggle('is-on', i === on));
    }
    count.style.setProperty('--p', clamp(sv.u).toFixed(3));

    /* ---- the sculptures ---- */
    const cw = window.innerWidth;
    const ch = window.innerHeight;
    gfx.resize(cw, ch, dprCap());
    gfx.begin();
    const t = now / 1000;
    let busy = false;
    const present = now - mouse.seen < (mouse.touch ? 500 : 60000);
    mouse.on += ((present && !mouse.touch ? 1 : 0) - mouse.on) * Math.min(1, dt * 5);
    const brushes = [];
    if (present) brushes.push([mouse.x, mouse.y, mouse.touch ? 190 : 250, Math.min(0.5, dt * 7)]);
    let focus = null;
    let focusArea = 0;
    const waves = [];
    for (const pl of plates) {
      const st = pl.st;
      if (!st.near) {
        if (pl.T > 0) pl.T = 0;
        continue;
      }
      const x = st.anchor[0] * W - cam.x + pl.ox + (pl.pinned ? st.pinX : 0);
      const y = st.anchor[1] * H - cam.y + pl.oy + (pl.pinned ? st.pinY : 0);
      const w = pl.data.w * pl.scale;
      const h = pl.data.h * pl.scale;
      if (x > cw + 240 || x + w < -240 || y > ch + 240 || y + h < -240) {
        pl.T = Math.max(0, pl.T - dt * 2);
        continue;
      }
      // it starts to rise when a fair part of it is on screen, and goes back into the wall faster than it came
      const seen = x < cw * 0.86 && x + w > cw * 0.14 && y < ch * 0.9 && y + h > ch * 0.1;
      const vis = Math.max(0, Math.min(x + w, cw) - Math.max(x, 0)) * Math.max(0, Math.min(y + h, ch) - Math.max(y, 0));
      if (vis > focusArea) {
        focusArea = vis;
        focus = [Math.max(x, 0), Math.max(y, 0), Math.min(x + w, cw), Math.min(y + h, ch)];
      }
      const goal = seen ? 1 : 0;
      if (pl.T !== goal) {
        pl.T = clamp(pl.T + (seen ? dt / (pl.data.w > 1000 ? 2.4 : 1.7) : -dt * 1.6));
        busy = true;
        // as it arrives the wall gives it up fully for a moment, cursor or no cursor; then it settles back
        if (seen && pl.T < 0.75 && brushes.length < 3) brushes.push([clamp(x + w / 2, 0, cw), clamp(y + h / 2, 0, ch), clamp(Math.min(w, h) * 0.5, 160, 420), Math.min(0.5, dt * 5)]);
      }
      const stt = pl.state;
      const delays = pl.data.delays;
      for (let g = 0; g < pl.data.groups && g < MAXG; g++) {
        stt.rev[g] = smooth(clamp((pl.T - (delays[g] || 0) * 0.7) / 0.3));
        stt.xf[g * 4] = 0;
        stt.xf[g * 4 + 1] = 0;
        stt.xf[g * 4 + 2] = 0;
        stt.xf[g * 4 + 3] = 1;
        stt.al[g] = 1;
      }
      if (pl.data.tick)
        pl.data.tick(
          (g, o) => {
            if (o.x !== undefined) stt.xf[g * 4] = o.x;
            if (o.y !== undefined) stt.xf[g * 4 + 1] = o.y;
            if (o.rot !== undefined) stt.xf[g * 4 + 2] = o.rot;
            if (o.scale !== undefined) stt.xf[g * 4 + 3] = o.scale;
            if (o.px !== undefined) {
              stt.piv[g * 2] = o.px;
              stt.piv[g * 2 + 1] = o.py;
            }
            if (o.alpha !== undefined) stt.al[g] = o.alpha;
          },
          t,
          { travel: (st.anchor[0] * W - cam.x) / pl.scale },
        );
      gfx.drawPlate(handleOf(pl.id), x, y, pl.scale, stt, clamp(Math.pow(pl.scale, 0.6), 0.75, 2.2));
      // radio waves: two rings on the way out from each sender at any moment
      if (pl.T > 0.6)
        for (const [wx, wy] of pl.data.waves)
          for (let k = 0; k < 2 && waves.length < 6; k++) {
            const ph = (t * 0.17 + k * 0.5 + wx * 0.0013) % 1;
            waves.push([x + wx * pl.scale + cam.x, y + wy * pl.scale + cam.y, 30 + ph * 640, Math.sin(ph * Math.PI) * (pl.T - 0.6) * 2.5]);
          }
    }
    // nobody is moving a cursor over the wall (or it is a touch screen): a lamp of its own wanders over the sculpture in view
    // and raises it as it goes, so the wall is never simply blank
    let lamp = [mouse.x, mouse.y, mouse.on];
    if ((!present || mouse.touch) && focus) {
      const gx = (focus[0] + focus[2]) / 2 + Math.cos(t * 0.45) * (focus[2] - focus[0]) * 0.34;
      const gy = (focus[1] + focus[3]) / 2 + Math.sin(t * 0.7 + 1) * (focus[3] - focus[1]) * 0.3;
      ghost.x += (gx - ghost.x) * Math.min(1, dt * 2.2);
      ghost.y += (gy - ghost.y) * Math.min(1, dt * 2.2);
      if (brushes.length < 3) brushes.push([ghost.x, ghost.y, 250, Math.min(0.5, dt * 6)]);
      lamp = [ghost.x, ghost.y, 0.6];
      busy = true;
    }
    gfx.end({
      camX: cam.x,
      camY: cam.y,
      time: t,
      dt,
      night: nightNow,
      base: hover ? 0 : 0.3,
      mouse: lamp,
      shift: [cam.x - prevX, cam.y - prevY],
      brushes,
      waves,
    });
    prevX = cam.x;
    prevY = cam.y;
    settled = !busy && !moving;
  }

  /* ---------------------------------------------------------------- getting about */
  // where to scroll to for an element: the rest position of its station, or its own place along a run
  function scrollFor(el) {
    const st = byId[el.closest('.st')?.id];
    if (!st) return null;
    const item = el.closest('.svc');
    if (item && st.id === 'services') return (st.s0 + ((st.s1 - st.s0) * svcItems.indexOf(item)) / (svcItems.length - 1)) * H;
    const note = el.closest('.note');
    if (note) return (st.s0 + (st.s1 - st.s0) * (Number(note.style.getPropertyValue('--i')) / 2)) * H;
    return (st.leg.kind === 'run' ? st.s0 + 0.02 : (st.s0 + st.s1) / 2) * H;
  }
  const go = (top, behavior = 'smooth') => window.scrollTo({ top, behavior });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const target = a.getAttribute('href').length > 1 ? $(a.getAttribute('href')) : null;
    if (!target) return;
    e.preventDefault();
    const top = scrollFor(target);
    if (top !== null) go(top);
    history.replaceState(null, '', a.getAttribute('href'));
    if (target.tabIndex < 0) target.focus({ preventScroll: true });
  });
  // keyboard: when focus lands in a station that is elsewhere on the board, go there
  let pointerAt = 0;
  window.addEventListener('pointerdown', () => (pointerAt = performance.now()), { passive: true, capture: true });
  document.addEventListener('focusin', (e) => {
    const st = byId[e.target.closest?.('.st')?.id];
    if (!st || e.target === st.el || performance.now() - pointerAt < 600) return;
    const top = scrollFor(e.target);
    if (top !== null && Math.abs(top - window.scrollY) > H * 0.3) go(top, 'auto');
  });
  for (const type_ of ['scroll', 'pointermove', 'pointerdown', 'keydown', 'touchstart'])
    window.addEventListener(type_, () => (lastInput = performance.now()), { passive: true });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const w = root.clientWidth;
      const h = stations[0].el.offsetHeight;
      if (w === W && h === H) return;
      const s = window.scrollY / H;
      plan();
      cam.started = false;
      window.scrollTo(0, s * H);
      lastInput = performance.now();
    }, 120);
  });

  plan();
  for (const st of stations) st.el.style.transform = 'translate(-1500vw,0)';
  if (location.hash && $(location.hash)) {
    const top = scrollFor($(location.hash));
    if (top !== null) window.scrollTo(0, top);
  }
  // the first screen came in on its own (CSS); from here on it comes and goes like the others
  setTimeout(() => byId.top.el.classList.add('is-armed'), 2200);
  requestAnimationFrame((now) => {
    last = now;
    frame(now);
  });
  document.fonts?.ready.then(() => {
    const s = window.scrollY / H;
    plan();
    if (Math.abs(s * H - window.scrollY) > 2) window.scrollTo(0, s * H);
  });

  return { cam, stations, plates, plan, gfx, at: (s) => window.scrollTo(0, s * H), total: () => total };
}
