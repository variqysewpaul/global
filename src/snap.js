// Scroll that comes to rest at the points of interest (7 Dec 2026): each of the three pieces, the whole house, each part
// of the house (where the eye arrives at its stop on the walk), each beat of armed response, and each part of the page
// after it.
//   With a mouse or a trackpad, one turn of the wheel (one gesture) glides the page to the next point, up or down; so do
//   Page Down, Page Up, the space bar and the arrow keys. Home, End and the scroll bar are left alone.
//   On a touch screen the page scrolls as it always does, and settles on a point when it comes to rest near one (CSS
//   scroll snap, proximity: see the end of preview.css).
//   Where two points are more than a screen apart, points are added between them (FILL), so that no words are ever out
//   of reach of the steps.
// Nothing of this happens where less motion was asked for.
//
// The points are empty markers, laid in a layer of their own over the page, each where the page should come to rest.
//   points()  [y, ...]: where the window's top should be at each point, in page pixels
export const where = (el) => {
  let y = 0;
  for (let e = el; e; e = e.offsetParent) y += e.offsetTop;
  return y;
};

const FILL = 0.9; // the most two points may be apart, in screens, before points are added between them
const QUIET = 240; // ms the wheel has to be still before the next turn counts as a new gesture (a trackpad's glide)

export function createSnaps(points) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const layer = document.createElement('div');
  layer.className = 'snap-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  let ys = [];
  let was = '';
  const lay = () => {
    const H = window.innerHeight;
    const end = document.documentElement.scrollHeight - H;
    const main = [...new Set(points().map((y) => Math.min(end, Math.max(0, Math.round(y)))))].sort((a, b) => a - b);
    if (main[main.length - 1] < end) main.push(end);
    const all = [];
    main.forEach((y, i) => {
      all.push(y);
      const gap = (main[i + 1] ?? y) - y;
      if (gap <= H * 1.02) return;
      const n = Math.ceil(gap / (H * FILL));
      for (let k = 1; k < n; k++) all.push(Math.round(y + (gap * k) / n));
    });
    ys = all;
    const sig = all.join(',');
    if (sig === was) return;
    was = sig;
    layer.replaceChildren(
      ...all.map((y) => {
        const m = document.createElement('i');
        m.style.top = y + 'px';
        return m;
      }),
    );
  };
  lay();
  window.addEventListener('resize', lay);
  window.addEventListener('load', lay);
  document.fonts?.ready.then(lay);
  // (the page's height changes as pictures and the house come in)
  new ResizeObserver(lay).observe(document.body);
  if (calm) return { lay };

  // —— the steps ——
  let target = null; // where the page is gliding to
  let lastWheel = 0;
  const next = (dir) => {
    const y = target ?? window.scrollY;
    return dir > 0 ? ys.find((p) => p > y + 2) : [...ys].reverse().find((p) => p < y - 2);
  };
  const go = (dir) => {
    const to = next(dir);
    if (to === undefined) return false;
    target = to;
    window.scrollTo({ top: to, behavior: 'smooth' });
    return true;
  };
  // (the glide is over once the page has arrived; a page that was stopped on the way, by a grab of the scroll bar, lets go)
  window.addEventListener('scrollend', () => {
    target = null;
  });
  window.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return; // pinch zoom, or a sideways scroll
      e.preventDefault();
      const now = performance.now();
      const fresh = now - lastWheel > QUIET;
      lastWheel = now;
      // one step for each gesture: the rest of it (a trackpad's glide, a wheel spun on) is swallowed
      if (fresh && Math.abs(e.deltaY) >= 2) go(Math.sign(e.deltaY));
    },
    { passive: false },
  );
  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const el = document.activeElement;
    if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
    const down = e.key === 'PageDown' || e.key === 'ArrowDown' || (e.key === ' ' && !e.shiftKey);
    const up = e.key === 'PageUp' || e.key === 'ArrowUp' || (e.key === ' ' && e.shiftKey);
    if (!down && !up) return;
    // (a button or a link that has the focus keeps its own space bar)
    if (e.key === ' ' && el && el.closest('button, a, summary')) return;
    if (go(down ? 1 : -1)) e.preventDefault();
  });
  return { lay };
}
