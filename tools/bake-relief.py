"""Turn a clay render (a pale object on a dark ground) into the two pictures the wall draws a relief from.

  python -I tools/bake-relief.py            all of them
  python -I tools/bake-relief.py camera     one

Reads   ai-brief/wall-relief/<name>.png    the renders (kept on this computer, not published)
Writes  public/relief/<name>.webp          the shading: 160 is bare wall, darker is in shade, lighter is catching the light
        public/relief/<name>-form.png      r how far the piece stands out of the wall, g where its plaster is pink,
                                           b where the picture has anything to say (the piece, and the shadow it throws)
        .snaps/relief/<name>-check.jpg     roughly what the wall will show, for checking by eye

The render's dark ground is taken away, so the piece can sit in the wall's own stone; its edge is matted (no dark fringe);
anything the frame cuts off is faded, so it sinks into the wall instead of ending in a straight line; a soft shadow is laid
on the wall beside it. Run it with -I: the renders are downloaded files, and -I keeps Python from loading anything that
sits next to them.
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
OUT = os.path.join(ROOT, 'public', 'relief')
CHECK = os.path.join(ROOT, '.snaps', 'relief')
WALL = 160  # the grey in the shading picture that stands for the bare wall (src/board/gl.js reads it the same way)

# ground   anything darker than this is the render's backdrop
# wall     the tone in the render that comes out the same as the bare wall: lighter than this stands out of the wall as
#          lit plaster, darker is in shade. Set a little under the middle of the piece's own tones, so most of the piece is
#          paler than the wall, as the sculpture is on immersive-g.com.
# gamma    under 1 eases the shading (deep shade is lifted, bright light is held back)
# fade     (edge, where it has gone, where it is whole): distances from that edge, as parts of the picture
# shadow   (across, down, softness, strength): the shadow thrown on the wall, as parts of the picture's width
# pink     ('ellipse', cx, cy, rx, ry, turn in degrees, strength, soft edge in px), ('poly', [[x, y] ...], strength, soft
#          edge) or ('glow', cx, cy, spread, strength, [outline to keep it inside]: a blush with no edge of its own), in
#          the render's own pixels
# Some renders do not stand the piece on black: it comes on a board, or on a lit floor. For those, by hand, in the
# render's own pixels, each a list of ('ellipse', cx, cy, rx, ry, turn) and ('poly', [[x, y] ...]):
# void     is never the piece (the lit edge of a board)
# solid    is always the piece (the inside of something whose shaded parts are as dark as the ground round it)
# only     nothing outside these is the piece
# least    how big a separate part must be to be kept, as a part of the biggest (0.08 unless given)
# room     'hull': for a piece that is hung in front of the house (src/page.js). The house goes back into the plaster
#          wherever the form's b says the piece is (src/board/gl.js, uRoomForm), so b is then made to cover the whole
#          of the piece's outline drawn tight round it: the gaps in the piece, and the bays in its edge, are cleared too
# board    { 'face': [[x, y] ...], 'over': 0.05 }: the face of a board the piece stands on, where that face is lit from
#          one side and so is not one tone. Its tone is found place by place, and whatever on it is not lighter than
#          that by `over` is board, and goes with the backdrop
SENSOR_LENS = [[356, 800], [438, 780], [643, 761], [833, 741], [893, 752], [946, 813], [994, 962], [1024, 1152],
               [1016, 1228], [980, 1268], [754, 1316], [548, 1336], [481, 1324], [444, 1284], [396, 1104], [352, 883]]
JOBS = {
    'camera': {
        'ground': 0.10,
        'wall': 0.66,
        'fade': [('bottom', 0.07, 0.24)],
        'pink': [('glow', 1462, 708, 80, 0.85), ('ellipse', 1439, 951, 26, 28, 0, 0.85, 1.5)],
    },
    'motion-sensor': {
        'ground': 0.27,
        'wall': 0.66,
        'fade': [('bottom', 0.085, 0.2)],
        # the lens window: a blush that is strongest in its middle and has gone by its rim; and the small lamp above it
        'pink': [('glow', 700, 1040, 210, 0.45, SENSOR_LENS), ('ellipse', 514, 670, 20, 26, 0, 0.85, 1.5)],
    },
    'gate-motor': {
        'ground': 0.21,
        'wall': 0.57,
        'fade': [('top', 0.05, 0.3), ('left', 0.05, 0.16), ('right', 0.06, 0.2), ('bottom', 0.03, 0.12)],
        'pink': [
            ('poly', [[1168, 297], [1170, 260], [1178, 233], [1197, 217], [1222, 210], [1250, 218], [1268, 237], [1278, 263],
                      [1280, 297], [1263, 317], [1223, 325], [1183, 317]], 0.85, 1.5),
            ('glow', 1338, 1261, 62, 0.5),
        ],
    },
    # a pair of window beams. The render stands them on a dark board: its face goes with the backdrop, and its lit top
    # edge and left side are taken away by hand. Pink: the lenses.
    'beams': {
        'room': 'hull',
        'ground': 0.26,
        'wall': 0.58,
        'void': [('poly', [[150, 140], [1870, 0], [1870, 75], [215, 215], [215, 2040], [150, 2040]])],
        'pink': [('ellipse', 574, 484, 30, 30, 0, 0.85, 2), ('ellipse', 574, 654, 30, 30, 0, 0.85, 2), ('ellipse', 574, 824, 30, 30, 0, 0.85, 2), ('ellipse', 574, 994, 30, 30, 0, 0.85, 2), ('ellipse', 574, 1164, 30, 30, 0, 0.85, 2), ('ellipse', 574, 1334, 30, 30, 0, 0.85, 2), ('ellipse', 574, 1504, 30, 30, 0, 0.85, 2),
                 ('ellipse', 1636, 432, 30, 30, 0, 0.85, 2), ('ellipse', 1636, 602, 30, 30, 0, 0.85, 2), ('ellipse', 1636, 772, 30, 30, 0, 0.85, 2), ('ellipse', 1636, 942, 30, 30, 0, 0.85, 2), ('ellipse', 1636, 1114, 30, 30, 0, 0.85, 2), ('ellipse', 1636, 1284, 30, 30, 0, 0.85, 2), ('ellipse', 1636, 1454, 30, 30, 0, 0.85, 2)],
    },
    # a smoke detector, lying on a lit floor inside a black frame, with a cable looped round it. The floor is nearly as
    # light as the detector's own base, so only the detector is kept (its head and its base, each a little more than an
    # ellipse), and the cable is left out. Pink: its small lamp.
    'smoke-detector': {
        'room': 'hull',
        'ground': 0.405,
        'wall': 0.6,
        'only': [('ellipse', 1053, 964, 816, 594, 0), ('ellipse', 1050, 760, 720, 630, 0)],
        'solid': [('ellipse', 1053, 964, 770, 548, 0), ('ellipse', 1050, 760, 650, 560, 0)],
        'pink': [('ellipse', 810, 972, 30, 26, 0, 0.9, 2)],
    },
    # the keypad and the panel's box, on black; the two conduits run out of the top. Pink: the keypad's display and lamp.
    'control-panel': {
        'room': 'hull',
        'ground': 0.10,
        'wall': 0.5,
        'fade': [('top', 0.02, 0.2)],
        'pink': [('poly', [[226, 810], [560, 810], [560, 904], [226, 904]], 0.7, 2), ('ellipse', 602, 824, 11, 11, 0, 0.9, 1.5)],
    },
    # the recorder on its shelf, seen from behind, on black; the conduit runs out of the top right. Pink: where the
    # cameras' cables come in, and the network socket.
    'recorder': {
        'room': 'hull',
        'ground': 0.10,
        'wall': 0.7,
        'fade': [('right', 0.0, 0.06)],
        'pink': [('glow', 980, 1180, 190, 0.45), ('poly', [[1224, 1140], [1310, 1132], [1310, 1212], [1224, 1220]], 0.8, 2)],
    },
    # a fixed panic button and a remote one on a hook, on a grey board that is lit from one side: the board's face goes
    # with the backdrop, and nothing off it is kept (its thin cable is lost with the board, and the trunking it ran to is too small a part
    # to be kept without it). The button's dome is as dark below as the board is, so it is kept by hand. Pink: the dome, the
    # small lamp over it, and the remote's two buttons.
    'panic-button': {
        'room': 'hull',
        'ground': 0.1,
        'wall': 0.6,
        'board': {'face': [[260, 216], [1876, 88], [1876, 1790], [260, 1980]], 'over': 0.035},
        'only': [('poly', [[260, 216], [1876, 88], [1876, 1790], [260, 1980]])],
        'solid': [('ellipse', 1096, 864, 188, 196, 0)],
        'pink': [('ellipse', 1120, 860, 140, 156, 0, 0.85, 2), ('poly', [[1044, 528], [1132, 524], [1134, 584], [1046, 588]], 0.8, 2),
                 ('ellipse', 1702, 1292, 38, 38, 0, 0.6, 2), ('ellipse', 1702, 1412, 38, 38, 0, 0.6, 2)],
    },
}


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def shapes(H, W, items):
    """the places a list of ('ellipse', cx, cy, rx, ry, turn) and ('poly', [[x, y] ...]) covers"""
    m = np.zeros((H, W), np.uint8)
    for s in items:
        if s[0] == 'ellipse':
            cv2.ellipse(m, (int(s[1]), int(s[2])), (int(s[3]), int(s[4])), s[5], 0, 360, 1, -1)
        else:
            cv2.fillPoly(m, [np.int32(s[1])], 1)
    return m.astype(bool)


def bake(name, job):
    rgb = np.asarray(Image.open(os.path.join(SRC, name + '.png')).convert('RGB')).astype(np.float32) / 255.0
    g = rgb @ np.array([0.299, 0.587, 0.114], np.float32)
    H, W = g.shape

    # 1. the backdrop: every dark area that reaches the frame, and any dark area too big to be a crease in the piece
    dark = (g < job['ground']).astype(np.uint8)
    if job.get('board'):
        # a smooth surface fitted to the face's tones, leaving out what stands on it (lighter) and its shadow (darker)
        face = shapes(H, W, [('poly', job['board']['face'])])
        ys, xs = np.where(face)
        ys, xs = ys[::7], xs[::7]
        terms = lambda px, py: [np.ones_like(px), px, py, px * px, px * py, py * py, px ** 3, px * px * py, px * py * py, py ** 3]
        A = np.stack(terms(xs / W, ys / H), 1).astype(np.float64)
        Z = g[ys, xs].astype(np.float64)
        fit = np.full(Z.shape, np.median(Z))
        for tol in (0.12, 0.08, 0.06, 0.05, 0.04, 0.035, 0.035):
            near = np.abs(Z - fit) < tol
            coef = np.linalg.lstsq(A[near], Z[near], rcond=None)[0]
            fit = A @ coef
        gy, gx = np.mgrid[0:H, 0:W].astype(np.float32)
        own_tone = sum(c * t for c, t in zip(coef, terms(gx / W, gy / H)))
        dark |= (face & (g < own_tone + job['board'].get('over', 0.05))).astype(np.uint8)
        print(f'{name}: the board runs {np.percentile(fit, 2):.2f} to {np.percentile(fit, 98):.2f}; {near.mean() * 100:.0f}% of its face is bare')
    n, lab, st, _ = cv2.connectedComponentsWithStats(dark, connectivity=4)
    x, y, w, h, area = st[:, 0], st[:, 1], st[:, 2], st[:, 3], st[:, 4]
    is_ground = (x == 0) | (y == 0) | (x + w == W) | (y + h == H) | (area > job.get('hole', 2500))
    is_ground[0] = False
    obj = (~is_ground[lab]).astype(np.uint8)
    if job.get('solid'):
        obj[shapes(H, W, job['solid'])] = 1
    if job.get('void'):
        obj[shapes(H, W, job['void'])] = 0
    if job.get('only'):
        obj[~shapes(H, W, job['only'])] = 0
    obj[int(H * 0.915):, int(W * 0.63):] = 0  # the corner that carries the generator's mark is never used
    # the piece itself: the largest thing, and anything else of real size (which leaves the maker's mark in the corner out)
    n, lab, st, _ = cv2.connectedComponentsWithStats(obj, connectivity=8)
    area = st[:, 4].astype(np.float64)
    area[0] = 0
    obj = (area >= max(area.max() * job.get('least', 0.08), 1.0))[lab].astype(np.uint8)

    # 2. a clean edge: how much of each edge pixel is the piece, and the piece's own tone carried out to its edge
    din = cv2.distanceTransform(obj, cv2.DIST_L2, 5)
    dout = cv2.distanceTransform(1 - obj, cv2.DIST_L2, 5)
    inner = din > 1.5
    outer = dout > 1.5
    own = cv2.dilate(np.where(inner, g, 0.0).astype(np.float32), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    own = np.where(own > 0, own, g)
    far = (dout > 2.5).astype(np.float32)
    wsum = cv2.GaussianBlur(far, (0, 0), 4)
    back = np.where(wsum > 1e-3, cv2.GaussianBlur(g * far, (0, 0), 4) / np.maximum(wsum, 1e-4), 0.0)
    edge = np.clip((g - back) / np.maximum(own - back, 0.05), 0.0, 1.0)
    a = np.where(inner, 1.0, np.where(outer, 0.0, edge)).astype(np.float32)
    tone = np.where(inner, g, own)

    # 3. what the frame cut off sinks into the wall
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u = xx / (W - 1)
    v = yy / (H - 1)
    border = smoothstep(0.0, 0.012, np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)))
    fade = border.copy()
    for side, gone, whole in job.get('fade', []):
        fade = fade * smoothstep(gone, whole, {'left': u, 'right': 1 - u, 'top': v, 'bottom': 1 - v}[side])
    a = a * fade

    # 4. shading: 1 is the bare wall
    ref = job['wall']
    shade = np.power(np.maximum(tone, 0.0) / ref, job.get('gamma', 0.75))
    dx, dy, soft, strength = job.get('shadow', (0.012, 0.02, 0.016, 0.22))
    thrown = cv2.warpAffine(a, np.float32([[1, 0, dx * W], [0, 1, dy * W]]), (W, H))
    thrown = cv2.GaussianBlur(thrown, (0, 0), soft * W) * border
    wall = 1.0 - strength * thrown
    comp = (1.0 - a) * wall + a * shade

    # 5. how far it stands out: a crisp shoulder at the edge, then a slow swell, so thick parts stand prouder than thin ones
    swell = 0.5 * (1 - np.exp(-din / (0.006 * W))) + 0.5 * (1 - np.exp(-din / (0.035 * W)))
    swell = cv2.GaussianBlur(swell.astype(np.float32), (0, 0), 2.0) * a

    # 6. pink plaster
    pink = np.zeros((H, W), np.float32)
    for shape in job.get('pink', []):
        if shape[0] == 'glow':
            _, cx, cy, spread, amount = shape[:5]
            layer = np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2.0 * spread * spread)) * amount
            if len(shape) > 5:  # kept inside an outline
                inside = np.zeros((H, W), np.uint8)
                cv2.fillPoly(inside, [np.int32(shape[5])], 255, cv2.LINE_AA)
                layer = layer * cv2.GaussianBlur(inside.astype(np.float32) / 255.0, (0, 0), 5)
            pink = np.maximum(pink, layer)
            continue
        layer = np.zeros((H, W), np.uint8)
        if shape[0] == 'ellipse':
            _, cx, cy, rx, ry, turn, amount, soft_px = shape
            cv2.ellipse(layer, (int(cx), int(cy)), (int(rx), int(ry)), turn, 0, 360, 255, -1, cv2.LINE_AA)
        else:
            _, pts, amount, soft_px = shape
            cv2.fillPoly(layer, [np.int32(pts)], 255, cv2.LINE_AA)
        layer = layer.astype(np.float32) / 255.0
        if soft_px > 0:
            layer = cv2.GaussianBlur(layer, (0, 0), soft_px)
        pink = np.maximum(pink, layer * amount)
    pink = pink * a

    cover = np.clip(cv2.GaussianBlur(np.maximum(a, (thrown > 0.02).astype(np.float32)), (0, 0), 5) * 2.0, 0.0, 1.0)
    if job.get('room') == 'hull':
        hull = np.zeros((H, W), np.uint8)
        cv2.fillConvexPoly(hull, cv2.convexHull(cv2.findNonZero((a > 0.5).astype(np.uint8))), 255, cv2.LINE_AA)
        cover = np.maximum(cover, cv2.GaussianBlur(hull.astype(np.float32) / 255.0, (0, 0), 6))

    os.makedirs(OUT, exist_ok=True)
    os.makedirs(CHECK, exist_ok=True)
    size = job.get('size', 1536)
    s8 = np.clip(cv2.resize(comp, (size, size), interpolation=cv2.INTER_AREA) * WALL + 0.5, 0, 255).astype(np.uint8)
    shade_path = os.path.join(OUT, name + '.webp')
    Image.fromarray(np.dstack([s8, s8, s8])).save(shade_path, 'WEBP', quality=job.get('quality', 92), method=6)
    fsize = job.get('form', 1024)
    form = np.dstack([swell, pink, cover])
    f8 = np.clip(cv2.resize(form, (fsize, fsize), interpolation=cv2.INTER_AREA) * 255.0 + 0.5, 0, 255).astype(np.uint8)
    form_path = os.path.join(OUT, name + '-form.png')
    Image.fromarray(f8).save(form_path, optimize=True)

    # roughly what the wall will make of it: the wall's grey, the shading, the pink laid in
    lit = np.clip(comp, 0.0, 255.0 / WALL)
    stone = np.dstack([0.75 * lit] * 3)
    tint = smoothstep(0.1, 0.7, pink)[..., None]
    stone = stone * (1 - tint) + np.array([0.894, 0.204, 0.541], np.float32) * lit[..., None] * tint
    half = cv2.resize(np.clip(stone, 0, 1), (1024, 1024), interpolation=cv2.INTER_AREA)
    mask = cv2.resize(np.dstack([a, swell, cover]), (1024, 1024), interpolation=cv2.INTER_AREA)
    sheet = np.hstack([half, mask])
    Image.fromarray((sheet * 255).astype(np.uint8)).save(os.path.join(CHECK, name + '-check.jpg'), quality=88)

    kb = lambda p: round(os.path.getsize(p) / 1024)
    spread = ' '.join(f'{v:.2f}' for v in np.percentile(g[inner], [2, 10, 25, 50, 75, 90, 98]))
    # the part of the picture the piece takes up (left, top, right, bottom, as parts of the picture): the page hangs it by this
    cols = np.where((a > 0.5).any(axis=0))[0]
    rows = np.where((a > 0.5).any(axis=1))[0]
    box = ', '.join(f'{v:.3f}' for v in (cols[0] / W, rows[0] / H, (cols[-1] + 1) / W, (rows[-1] + 1) / H))
    print(f'{name}: wall tone {ref:.3f} (the piece runs {spread}), covers {a.mean() * 100:.1f}%, box [{box}], shade {kb(shade_path)} KB, form {kb(form_path)} KB')


if __name__ == '__main__':
    names = sys.argv[1:] or list(JOBS)
    for nm in names:
        bake(nm, JOBS[nm])
