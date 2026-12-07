// Development only (stills.html): carves one sculpture at rest, fully raised, so tools/render-stills.mjs can photograph it.
// The pictures it makes (public/plates/*.webp) are what the pages show where the wall is not running.
//   stills.html?id=elevation            &night=1 for the night street, &dpr=1.5, &pad=0.06
import { createRenderer, plateState } from './board/gl.js';
import { all } from './art/plates.js';

const q = new URLSearchParams(location.search);
const plate = all().find((p) => p.id === q.get('id'));
const night = q.get('night') === '1';
const canvas = document.querySelector('canvas');
const W = window.innerWidth;
const H = window.innerHeight;
const gfx = createRenderer(canvas);
const pad = Number(q.get('pad') || 0.06);
const scale = Math.min((W * (1 - pad * 2)) / plate.w, (H * (1 - pad * 2)) / plate.h);
const x = (W - plate.w * scale) / 2;
const y = (H - plate.h * scale) / 2;
const st = plateState();
st.rev.fill(1);
const handle = gfx.addPlate(plate);
let n = 0;

function frame() {
  gfx.resize(W, H, Number(q.get('dpr') || 1.5));
  gfx.begin();
  // a fixed moment, so every still comes out the same
  if (plate.tick)
    plate.tick(
      (g, o) => {
        if (o.x !== undefined) st.xf[g * 4] = o.x;
        if (o.y !== undefined) st.xf[g * 4 + 1] = o.y;
        if (o.rot !== undefined) st.xf[g * 4 + 2] = o.rot;
        if (o.scale !== undefined) st.xf[g * 4 + 3] = o.scale;
        if (o.px !== undefined) {
          st.piv[g * 2] = o.px;
          st.piv[g * 2 + 1] = o.py;
        }
        if (o.alpha !== undefined) st.al[g] = Math.max(o.alpha, 0.85);
      },
      1.1,
      null,
    );
  gfx.drawPlate(handle, x, y, scale, st, Math.min(2.2, Math.max(0.75, Math.pow(scale, 0.6))));
  gfx.end({ camX: 0, camY: 0, time: 0, dt: 0.016, night: night ? 1 : 0, base: 1, mouse: [0, 0, 0], shift: [0, 0], brushes: [], waves: [], edge: night ? [0.055, 0.063, 0.086, 1] : [0.902, 0.894, 0.875, 1] });
  if (++n < 5) requestAnimationFrame(frame);
  else document.title = 'ready';
}
requestAnimationFrame(frame);
