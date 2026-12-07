"""Turn a clay render (a pale object on a dark ground) into the one picture the night page draws it from.

  python -I tools/bake-night.py                  all of them
  python -I tools/bake-night.py motion-sensor    one

Reads   ai-brief/wall-relief/<name>.png   the renders made for the stone wall (kept on this computer, not published)
Writes  public/night/<name>.webp          how warm each part of the piece is, 0 to 255: the render's own light and shade,
                                          with the dark ground it stands on gone to nothing
        .snaps/night/<name>-check.jpg     roughly what the night page will show, for checking by eye

The night page (src/night/scope.js) reads a picture by its brightness and turns that into colour. It could read the
shading picture the wall uses (public/relief), but it stretches the tones a long way, and that picture's eight bits and
its compression show as blocks when they are stretched. So the stretch is done here, on the render itself, and what is
saved is already the warmth: the page then uses it as it is. Where the piece is in the frame does not change, so places
measured on the wall's picture (the lens, the lamp, the conduit) hold for this one.

Run it with -I: the renders are downloaded files, and -I keeps Python from loading anything that sits next to them.
"""
import site
import sys

sys.path.append(site.getusersitepackages())  # -I leaves the user's own packages out, and numpy, PIL and cv2 live there

import os

import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'ai-brief', 'wall-relief')
OUT = os.path.join(ROOT, 'public', 'night')
CHECK = os.path.join(ROOT, '.snaps', 'night')

# cold, hot   the tones of the render that come out as no warmth and as the most
# bend        over 1 keeps the middle of the piece cooler, so that only what catches the light is hot
# fade        (edge, where it has gone, where it is whole): distances from that edge, as parts of the picture
JOBS = {
    'motion-sensor': {'cold': 0.30, 'hot': 0.97, 'bend': 1.55, 'fade': [('bottom', 0.085, 0.2)]},
}
# the scale of warmth the page uses (src/night/scope.js, heat), for the check picture
STOPS = [(0.0, (6, 4, 10)), (0.22, (38, 10, 34)), (0.48, (128, 24, 84)), (0.72, (228, 52, 138)), (0.9, (255, 168, 208)), (1.0, (255, 255, 255))]


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def heat(t):
    out = np.zeros(t.shape + (3,), np.float32)
    for (t0, c0), (t1, c1) in zip(STOPS, STOPS[1:]):
        k = np.clip((t - t0) / (t1 - t0), 0.0, 1.0)[..., None]
        seg = ((t >= t0) & (t <= t1))[..., None]
        out = np.where(seg, np.float32(c0) + (np.float32(c1) - np.float32(c0)) * k, out)
    return out


def bake(name, job):
    rgb = np.asarray(Image.open(os.path.join(SRC, name + '.png')).convert('RGB')).astype(np.float32) / 255.0
    g = rgb @ np.array([0.299, 0.587, 0.114], np.float32)
    H, W = g.shape
    # (a hair of smoothing first: the render has a fine noise of its own, which the stretch would bring up)
    g = cv2.GaussianBlur(g, (0, 0), 0.7)
    warm = np.power(np.clip((g - job['cold']) / (job['hot'] - job['cold']), 0.0, 1.0), job['bend'])
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u = xx / (W - 1)
    v = yy / (H - 1)
    fade = smoothstep(0.0, 0.012, np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)))
    for side, gone, whole in job.get('fade', []):
        fade = fade * smoothstep(gone, whole, {'left': u, 'right': 1 - u, 'top': v, 'bottom': 1 - v}[side])
    warm = warm * fade
    warm[int(H * 0.915):, int(W * 0.63):] = 0  # the corner that carries the generator's mark is never used

    os.makedirs(OUT, exist_ok=True)
    os.makedirs(CHECK, exist_ok=True)
    size = job.get('size', 1536)
    w8 = np.clip(cv2.resize(warm, (size, size), interpolation=cv2.INTER_AREA) * 255.0 + 0.5, 0, 255).astype(np.uint8)
    path = os.path.join(OUT, name + '.webp')
    Image.fromarray(np.dstack([w8, w8, w8])).save(path, 'WEBP', quality=job.get('quality', 96), method=6)
    back = np.asarray(Image.open(path).convert('L')).astype(np.float32) / 255.0
    Image.fromarray(heat(cv2.resize(back, (1024, 1024), interpolation=cv2.INTER_AREA)).astype(np.uint8)).save(os.path.join(CHECK, name + '-check.jpg'), quality=90)
    inside = g[g > job['cold']]
    spread = ' '.join(f'{x:.2f}' for x in np.percentile(inside, [2, 10, 25, 50, 75, 90, 98]))
    print(f'{name}: the piece runs {spread}; {round(os.path.getsize(path) / 1024)} KB')


if __name__ == '__main__':
    names = sys.argv[1:] or list(JOBS)
    for nm in names:
        bake(nm, JOBS[nm])
