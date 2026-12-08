# Makes the house for the page from a clean plan and the Higgsfield model's furniture (7 Dec 2026).
#
#   python -I tools/bake-house.py ai-brief/house-model/house.glb public/models
#
# The Higgsfield model (see bake-model.py and CLIENT.md) is a good house, but its walls and floors are lumpy and
# speckled, and it has no colours. This keeps what it does well and redraws the rest:
#   1. stands it up and squares it exactly as bake-model.py does (so every place in src/art/house.js still fits)
#   2. takes away its ground, its floors and the walls of the house and the garage (tools/house-plan.json says where)
#   3. keeps the rest (furniture, gates, boundary wall, pergola, tree, the gate motor): smoothed (Taubin), and each
#      piece coloured by what it is (PROPS, below)
#   4. builds the ground, the floors, the walls with their doors and windows, the doors and the garage door from the plan
#   5. works out how much of the sky each corner sees, and writes house.bin (the whole house, and phones) and
#      house-fine.bin (the close view) in the GSH3 layout: GSH2 and a material for each corner (src/art/model.js)
# --list prints the pieces kept from the model (where they are, how big), for writing PROPS.
import site
import sys

sys.path.append(site.getusersitepackages())

import argparse
import importlib.util
import json
import os
import struct
import zlib

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('bake_model', os.path.join(HERE, 'bake-model.py'))
bm = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bm)

# The materials, by number: the page's colour pass (src/board/gl.js, MATERIALS) has the same list, in the same order.
MATS = [
    'outside',  # 0 the house's outside walls: warm white plaster
    'inside',  # 1 inside walls: soft warm white paint
    'wood',  # 2 oak floor
    'tile',  # 3 pale grey porcelain
    'bathtile',  # 4 white tile
    'concrete',  # 5 garage floor, the plot's edge
    'paving',  # 6 driveway, paths, porch
    'lawn',  # 7 grass
    'door',  # 8 doors: walnut
    'garagedoor',  # 9 charcoal steel
    'frame',  # 10 window frames: charcoal aluminium
    'boundary',  # 11 the boundary wall and its pillars
    'metal',  # 12 gates, the gate motor's box: dark grey steel
    'fabric',  # 13 the couch: grey-blue
    'linen',  # 14 the bed: cream
    'timber',  # 15 tables, chairs, cupboards: mid oak
    'counter',  # 16 the kitchen's worktops, the hood and the fridge: pale stone
    'ceramic',  # 17 bath, basin, toilet: white
    'leaves',  # 18 the tree
    'furniture',  # 19 anything else: light grey
    'pergola',  # 20 the porch's pergola: dark timber
    'cabinet',  # 21 the kitchen's cupboard doors under the worktops: muted sage
]
M = {name: i for i, name in enumerate(MATS)}


def load_plan(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def wall_box(w, grow=0.0):
    axis, at, a0, a1, th, _ = w
    h = th / 2 + grow
    if axis == 'x':
        return np.array([a0 - grow, at - h]), np.array([a1 + grow, at + h])
    return np.array([at - h, a0 - grow]), np.array([at + h, a1 + grow])


def strip_shell(V, F, plan):
    """The model's triangles that the plan redraws: its ground and floors, and the walls of the house and the garage."""
    A, B, C = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    mid = (A + B + C) / 3
    lo = np.minimum(np.minimum(A, B), C)
    hi = np.maximum(np.maximum(A, B), C)
    floor = plan['floor']
    gone = hi[:, 1] < floor + 0.006  # the ground, the floors, and the plot's own edge below them
    for w in plan['walls']:
        a, b = wall_box(w, 0.012)
        inside = (mid[:, 0] > a[0]) & (mid[:, 0] < b[0]) & (mid[:, 2] > a[1]) & (mid[:, 2] < b[1])
        gone |= inside & (lo[:, 1] > floor - 0.01) & (hi[:, 1] < plan['top'] + 0.03)
    return F[~gone]


def weld(V, F, cell=0.0004):
    """Corners closer than cell become one, so that the pieces hold together for smoothing and for finding them."""
    key = np.round(V / cell).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    F = inv[F]
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    used = np.unique(F)
    remap = np.full(len(first), -1)
    remap[used] = np.arange(len(used))
    return V[first][used], remap[F]


def taubin(V, F, rounds=6, lam=0.5, mu=-0.53):
    """Smooths away the speckle without shrinking the pieces."""
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    e = np.concatenate([e, e[:, ::-1]])
    deg = np.bincount(e[:, 0], minlength=len(V)).astype(float)
    V = V.copy()
    for _ in range(rounds):
        for k in (lam, mu):
            s = np.zeros_like(V)
            np.add.at(s, e[:, 0], V[e[:, 1]])
            V = V + k * (s / np.maximum(deg, 1)[:, None] - V)
    return V


def pieces(F, n):
    """Which piece (joined by shared corners) each triangle belongs to."""
    lab = np.arange(n)
    while True:
        m = lab[F].min(1)
        new = lab.copy()
        for c in range(3):
            np.minimum.at(new, F[:, c], m)
        # (pointer jumping: each corner takes its label's label, until nothing moves)
        while True:
            j = new[new]
            if np.array_equal(j, new):
                break
            new = j
        if np.array_equal(new, lab):
            break
        lab = new
    _, label = np.unique(lab[F[:, 0]], return_inverse=True)
    return label.ravel()


# What each piece kept from the model is, by where the middle of it is: [x0, x1, z0, z1, material]. The first that
# holds it wins; a piece no rule holds is 'furniture'. The biggest piece (the boundary wall, with the gates and the gate
# motor on it, and the planter along the back) is coloured a triangle at a time by GROUNDS instead.
PROPS = [
    [0.170, 0.310, 0.060, 0.170, 'timber'],  # the study's desk and chair
    [0.020, 0.100, 0.250, 0.370, 'timber'],  # the study's bookcase
    [0.230, 0.345, 0.340, 0.440, 'timber'],  # the study's shelf by the window
    [0.040, 0.350, -0.400, -0.150, 'linen'],  # the bed
    [0.000, 0.100, -0.140, 0.040, 'timber'],  # the bedroom's wardrobe
    [-0.005, 0.050, -0.400, -0.260, 'timber'],  # the wardrobe in the bedroom's corner
    [-0.530, -0.360, 0.450, 0.570, 'timber'],  # the lounge's table by the front windows
    [-0.610, -0.420, -0.120, 0.010, 'timber'],  # the dining table and chairs
    [-0.600, -0.300, 0.200, 0.420, 'fabric'],  # the lounge's rug and low table
    [-0.610, -0.390, 0.070, 0.160, 'fabric'],  # the couch
    [-0.590, -0.410, 0.085, 0.150, 'fabric'],  # the rug under it
    [-0.645, -0.595, 0.210, 0.425, 'timber'],  # the cabinet on the lounge's side wall
    [-0.200, -0.030, -0.330, -0.130, 'counter'],  # the kitchen's island and its hood
    [-0.310, -0.260, -0.400, -0.150, 'counter'],  # the kitchen's units on the bathroom's wall
    [-0.070, -0.030, -0.130, -0.045, 'counter'],  # the fridge
    [-0.650, -0.525, -0.400, -0.190, 'ceramic'],  # the bath
    [-0.390, -0.340, -0.405, -0.160, 'ceramic'],  # the basin and the toilet
    [-0.160, 0.010, 0.470, 0.610, 'pergola'],  # the porch's pergola
    [-0.220, -0.195, 0.455, 0.585, 'boundary'],  # the porch's pillar
    [-0.160, -0.005, 0.375, 0.435, 'timber'],  # the passage's shelf
    [-0.770, -0.570, -0.950, -0.760, 'leaves'],  # the tree
    [-0.380, -0.185, -0.830, -0.640, 'timber'],  # the table in the back garden
    [-0.585, -0.495, -0.530, -0.445, 'metal'],  # the unit behind the house
]
# a piece's parts that are another material, a triangle at a time, by where the triangle's middle is:
# [x0, x1, y0, y1, z0, z1, material] (applied after PROPS, to every piece but the biggest)
SPLITS = [
    [0.040, 0.350, 0.000, 0.074, -0.400, -0.150, 'timber'],  # the bed's base, under the mattress
    [0.040, 0.350, 0.000, 1.000, -0.400, -0.372, 'timber'],  # the bed's headboard
    # (under the worktops, which are at 0.111 on the island and 0.136 on the units, measured 8 Dec 2026)
    [-0.200, -0.030, 0.000, 0.105, -0.330, -0.130, 'cabinet'],  # the island's cupboards
    [-0.310, -0.260, 0.000, 0.130, -0.400, -0.150, 'cabinet'],  # the units' cupboards
]
# the biggest piece, a triangle at a time: [x0, x1, z0, z1, y0, material]
GROUNDS = [
    [0.240, 0.360, 0.915, 1.010, 0.0, 'metal'],  # the gate motor's box
    [-0.030, 0.100, 0.870, 0.940, 0.060, 'metal'],  # the pedestrian gate
    [0.360, 0.830, 0.870, 0.940, 0.060, 'metal'],  # the sliding gate
]


def cut_at(V, F, lab, axis, at, near):
    """Triangles that cross the plane where coordinate `axis` is `at` cut along it into three, so that a split of colour
    there (SPLITS) is a straight line and not the zig-zag of the model's own triangles. Only triangles whose middle is
    in `near` ([x0, x1, y0, y1, z0, z1]) are cut. Each new triangle keeps its piece (lab)."""
    mid = V[F].mean(1)
    lo, hi = np.array(near[0::2]), np.array(near[1::2])
    side = V[:, axis] >= at
    S = side[F]
    cross = (S.any(1) & ~S.all(1)) & np.all((mid >= lo) & (mid <= hi), 1)
    if not cross.any():
        return V, F, lab
    C = F[cross]
    s = S[cross]
    # the corner on its own side goes first (turning the triangle round keeps the way it faces)
    lone = np.where(s[:, 0] != s[:, 1], np.where(s[:, 0] != s[:, 2], 0, 1), 2)
    rot = np.stack([lone, (lone + 1) % 3, (lone + 2) % 3], 1)
    C = np.take_along_axis(C, rot, 1)
    a, b, c = C[:, 0], C[:, 1], C[:, 2]
    # one new corner on each edge that crosses, shared with the triangle on the other side of that edge
    edges = np.concatenate([np.sort(np.stack([a, b], 1), 1), np.sort(np.stack([a, c], 1), 1)])
    uniq, inv = np.unique(edges, axis=0, return_inverse=True)
    inv = inv.ravel()
    i, j = uniq[:, 0], uniq[:, 1]
    t = (at - V[i, axis]) / (V[j, axis] - V[i, axis])
    new = V[i] + (V[j] - V[i]) * t[:, None]
    base = len(V)
    p, q = base + inv[: len(C)], base + inv[len(C):]
    T = np.concatenate([np.stack([a, p, q], 1), np.stack([p, b, c], 1), np.stack([p, c, q], 1)])
    L = np.tile(lab[cross], 3)
    return np.concatenate([V, new]), np.concatenate([F[~cross], T]), np.concatenate([lab[~cross], L])


def cut_splits(V, F, lab):
    """Cut along every side of every SPLITS box, near that box."""
    for x0, x1, y0, y1, z0, z1, _ in SPLITS:
        near = [x0 - 0.01, x1 + 0.01, y0 - 0.01, y1 + 0.01, z0 - 0.01, z1 + 0.01]
        for axis, at in ((0, x0), (0, x1), (1, y0), (1, y1), (2, z0), (2, z1)):
            if 0.0 < at < 0.99 or axis != 1:
                V, F, lab = cut_at(V, F, lab, axis, at, near)
    return V, F, lab


def by_material(V, F, fmat):
    """Each corner once for each material whose triangles use it, so that every triangle is one material. (A triangle
    whose corners had two materials would have them blended across it by the page's colour pass, landing on the
    materials numbered in between: the ragged dark and pink edges of the first bake.)"""
    key = F.astype(np.int64) * 64 + fmat[:, None]
    used, inv = np.unique(key.ravel(), return_inverse=True)
    return V[used // 64], inv.reshape(-1, 3), used % 64


def colour_props(V, F, lab):
    mat = np.full(len(F), M['furniture'], dtype=np.int64)
    big = np.bincount(lab).argmax()
    mid = V[F].mean(1)
    for i in range(lab.max() + 1):
        sel = lab == i
        if i == big:
            mat[sel] = M['boundary']
            for x0, x1, z0, z1, y0, name in GROUNDS:
                m = sel & (mid[:, 0] > x0) & (mid[:, 0] < x1) & (mid[:, 2] > z0) & (mid[:, 2] < z1) & (mid[:, 1] > y0)
                mat[m] = M[name]
            continue
        P = V[np.unique(F[sel])]
        cx, cz = (P[:, 0].min() + P[:, 0].max()) / 2, (P[:, 2].min() + P[:, 2].max()) / 2
        for x0, x1, z0, z1, name in PROPS:
            if x0 < cx < x1 and z0 < cz < z1:
                mat[sel] = M[name]
                break
    rest = lab != big
    for x0, x1, y0, y1, z0, z1, name in SPLITS:
        m = rest & (mid[:, 0] > x0) & (mid[:, 0] < x1) & (mid[:, 1] > y0) & (mid[:, 1] < y1) & (mid[:, 2] > z0) & (mid[:, 2] < z1)
        mat[m] = M[name]
    return mat


# —— the shell, from the plan ——
class Shell:
    """Boxes and panels, each face cut into squares no bigger than STEP (so the sky's shading has corners to sit on),
    every face with its own corners (so edges stay sharp)."""

    STEP = 0.02

    def __init__(self):
        self.P, self.N, self.T, self.Mt = [], [], [], []
        self.n = 0

    def quad(self, o, u, v, normal, mat):
        """A face: corner o, sides u and v (it faces normal)."""
        lu, lv = np.linalg.norm(u), np.linalg.norm(v)
        nu, nv = max(1, int(np.ceil(lu / self.STEP))), max(1, int(np.ceil(lv / self.STEP)))
        a = np.linspace(0, 1, nu + 1)
        b = np.linspace(0, 1, nv + 1)
        g = o[None, None, :] + a[:, None, None] * u[None, None, :] + b[None, :, None] * v[None, None, :]
        pts = g.reshape(-1, 3)
        idx = np.arange(len(pts)).reshape(nu + 1, nv + 1) + self.n
        q0, q1, q2, q3 = idx[:-1, :-1].ravel(), idx[1:, :-1].ravel(), idx[1:, 1:].ravel(), idx[:-1, 1:].ravel()
        tris = np.concatenate([np.stack([q0, q1, q2], 1), np.stack([q0, q2, q3], 1)])
        # (wound so that the face looks along normal)
        if np.dot(np.cross(u, v), normal) < 0:
            tris = tris[:, ::-1]
        self.P.append(pts)
        self.N.append(np.repeat(np.asarray(normal, float)[None], len(pts), 0))
        self.T.append(tris)
        self.Mt.append(np.full(len(pts), mat))
        self.n += len(pts)

    def box(self, lo, hi, mat, sides=None, bottom=False):
        """A box from lo to hi; sides: a material for each of -x, +x, -z, +z, top (default all mat)."""
        lo, hi = np.asarray(lo, float), np.asarray(hi, float)
        if np.any(hi - lo <= 1e-6):
            return
        m = sides or [mat] * 5
        x0, y0, z0 = lo
        x1, y1, z1 = hi
        X, Y, Z = np.array([x1 - x0, 0, 0]), np.array([0, y1 - y0, 0]), np.array([0, 0, z1 - z0])
        self.quad(np.array([x0, y0, z0]), Z, Y, [-1, 0, 0], m[0])
        self.quad(np.array([x1, y0, z0]), Y, Z, [1, 0, 0], m[1])
        self.quad(np.array([x0, y0, z0]), Y, X, [0, 0, -1], m[2])
        self.quad(np.array([x0, y0, z1]), X, Y, [0, 0, 1], m[3])
        self.quad(np.array([x0, y1, z0]), Z, X, [0, 1, 0], m[4])
        if bottom:
            self.quad(np.array([x0, y0, z0]), X, Z, [0, -1, 0], m[4])

    def done(self):
        return np.concatenate(self.P), np.concatenate(self.N), np.concatenate(self.T), np.concatenate(self.Mt)


HOUSE_MID = (-0.1, 0.05)  # x, z: inside the house, for telling an outside wall's two sides apart


def build_shell(plan):
    s = Shell()
    fl, top = plan['floor'], plan['top']
    x0, x1, z0, z1 = plan['plot']
    # the ground: the plot's slab, grass on top, concrete at its edges
    s.box([x0, 0.0, z0], [x1, fl, z1], M['lawn'], sides=[M['concrete']] * 4 + [M['lawn']])
    for k, (_, a0, a1, b0, b1, name) in enumerate(plan['outside']):
        s.box([a0, fl, b0], [a1, fl + 0.0012 + k * 0.0002, b1], M[name])
    for k, (_, a0, a1, b0, b1, name) in enumerate(plan['rooms']):
        s.box([a0, fl, b0], [a1, fl + 0.0025 + k * 0.0002, b1], M[name])
    walls = plan['walls']
    opens = {}
    for o in plan['openings']:
        opens.setdefault(o[0], []).append(o[1:])
    for i, w in enumerate(walls):
        axis, at, a0, a1, th, kind = w
        out_m = M['outside'] if kind == 'outside' else M['inside']
        h = th / 2

        # (an outside wall is plaster on the side away from the middle of the house, and painted on the other)
        far = at > (HOUSE_MID[1] if axis == 'x' else HOUSE_MID[0])
        I, O = M['inside'], M['outside']

        def piece(b0, b1, y0, y1):
            if axis == 'x':
                sides = [O, O, I, O, O] if far else [O, O, O, I, O]
                s.box([b0, y0, at - h], [b1, y1, at + h], out_m, sides=sides if kind == 'outside' else None)
            else:
                sides = [I, O, O, O, O] if far else [O, I, O, O, O]
                s.box([at - h, y0, b0], [at + h, y1, b1], out_m, sides=sides if kind == 'outside' else None)

        cuts = sorted(opens.get(i, []))
        b = a0
        for c0, c1, sill, head, what in cuts:
            piece(b, c0, fl, top)
            if sill > 0:
                piece(c0, c1, fl, fl + sill)
            piece(c0, c1, fl + head, top)
            fill_opening(s, axis, at, th, c0, c1, fl + sill, fl + head, what, kind)
            b = c1
        piece(b, a1, fl, top)
    return s.done()


def fill_opening(s, axis, at, th, c0, c1, y0, y1, what, kind):
    """What stands in an opening: a window's frame and bars, a door's leaf, the garage's roller door."""
    def along(b0, b1, ya, yb, d0, d1, mat):
        if axis == 'x':
            s.box([b0, ya, at + d0], [b1, yb, at + d1], mat)
        else:
            s.box([at + d0, ya, b0], [at + d1, yb, b1], mat)

    if what == 'window':
        f, d = 0.005, 0.006
        along(c0, c1, y0, y0 + f, -d, d, M['frame'])
        along(c0, c1, y1 - f, y1, -d, d, M['frame'])
        along(c0, c0 + f, y0, y1, -d, d, M['frame'])
        along(c1 - f, c1, y0, y1, -d, d, M['frame'])
        mid = (c0 + c1) / 2
        along(mid - 0.002, mid + 0.002, y0, y1, -d * 0.6, d * 0.6, M['frame'])
        if c1 - c0 > 0.12:
            for t in (1 / 3, 2 / 3):
                m2 = c0 + (c1 - c0) * t
                along(m2 - 0.002, m2 + 0.002, y0, y1, -d * 0.6, d * 0.6, M['frame'])
        along(c0, c1, (y0 + y1) / 2 + 0.012, (y0 + y1) / 2 + 0.016, -d * 0.6, d * 0.6, M['frame'])
    elif what == 'garage':
        along(c0, c1, y0, y1, -0.004, 0.004, M['garagedoor'])
        y = y0 + 0.012
        while y < y1 - 0.006:
            along(c0 + 0.004, c1 - 0.004, y, y + 0.003, 0.004, 0.0055, M['garagedoor'])
            y += 0.014
    elif what == 'door':
        t = 0.006
        if kind == 'outside':
            # shut, a little in from the outside face, with a frame round it
            along(c0, c1, y0, y1, -t / 2, t / 2, M['door'])
            along(c0 - 0.004, c0, y0, y1 + 0.004, -th / 2 - 0.001, th / 2 + 0.001, M['frame'])
            along(c1, c1 + 0.004, y0, y1 + 0.004, -th / 2 - 0.001, th / 2 + 0.001, M['frame'])
            along(c0, c1, y1, y1 + 0.004, -th / 2 - 0.001, th / 2 + 0.001, M['frame'])
        else:
            # standing open against the wall, on the side the hinge is (c0), so that the eye can walk through
            w = c1 - c0
            if axis == 'x':
                s.box([c0, y0, at + th / 2], [c0 + t, y1, at + th / 2 + w], M['door'])
            else:
                s.box([at + th / 2, y0, c0], [at + th / 2 + w, y1, c0 + t], M['door'])


def normals(V, F):
    N, A = bm.face_normals(V, F)
    w = N * A[:, None]
    VN = np.zeros_like(V)
    for c in range(3):
        np.add.at(VN, F[:, c], w)
    return VN


def decimate(V, F, mat_v, faces):
    """bm.join, with each material kept apart (so no corner mixes two materials), to about `faces` triangles."""
    off = V.copy()
    off[:, 0] += mat_v * 8.0
    lo, hi = 0.0005, 0.03
    for _ in range(14):
        cell = (lo * hi) ** 0.5
        P, PN, G = bm.join(off, F, cell)
        if len(G) > faces:
            lo = cell
        else:
            hi = cell
    P, PN, G = bm.join(off, F, hi)
    mat = np.floor((P[:, 0] + 4.0) / 8.0).astype(np.int64)
    P[:, 0] -= mat * 8.0
    return P, PN, G, mat


def pack3(P, PN, G, air, mat):
    """GSH2 (bm.pack) with 'GSH3' and one byte more for each corner, after the sky: its material (MATS)."""
    blob = bm.pack(P, PN, G, air)
    nv = len(P)
    sky_end = 32 + nv * 6 + nv * 2 + nv
    return b'GSH3' + blob[4:sky_end] + mat.astype(np.uint8).tobytes() + blob[sky_end:]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('glb')
    ap.add_argument('out')
    ap.add_argument('--plan', default=os.path.join(HERE, 'house-plan.json'))
    ap.add_argument('--list', action='store_true')
    a = ap.parse_args()
    plan = load_plan(a.plan)

    V, F = bm.read_glb(a.glb)
    V, _, _ = bm.upright(V, F, 0)
    N, _ = bm.face_normals(V, F)
    F = F[N[:, 1] > -0.85]
    print('the model: %d corners, %d triangles seen from above' % (len(V), len(F)))
    F = strip_shell(V, F, plan)
    V, F = weld(V, F)
    print('without its ground, floors and walls: %d corners, %d triangles' % (len(V), len(F)))
    lab = pieces(F, len(V))
    k = lab.max() + 1
    print('%d pieces' % k)
    if a.list:
        A = V[F].reshape(-1, 3)
        rows = []
        for i in range(k):
            sel = lab == i
            if sel.sum() < 40:
                continue
            P = V[np.unique(F[sel])]
            lo, hi = P.min(0), P.max(0)
            rows.append((sel.sum(), lo, hi))
        rows.sort(key=lambda r: -r[0])
        for n, lo, hi in rows[:120]:
            print('%7d  x %.3f..%.3f  y %.3f..%.3f  z %.3f..%.3f' % (n, lo[0], hi[0], lo[1], hi[1], lo[2], hi[2]))
        return

    # the model's pieces: smoothed, cut straight where their colour changes, and coloured
    V = taubin(V, F)
    V, F, lab = cut_splits(V, F, lab)
    pmat = colour_props(V, F, lab)
    V, F, vmat = by_material(V, F, pmat)
    print('coloured: %d corners, %d triangles' % (len(V), len(F)))
    # the shell
    SP, SN, ST, SM = build_shell(plan)
    print('the shell: %d corners, %d triangles' % (len(SP), len(ST)))
    os.makedirs(a.out, exist_ok=True)
    for name, faces in (('house', 110000), ('house-fine', 260000)):
        P, PN, G, mat = decimate(V, F, vmat, faces)
        # the shell is not joined: its faces are already as few as they can be
        P = np.concatenate([P, SP])
        PN = np.concatenate([PN, SN])
        G = np.concatenate([G, ST + (len(P) - len(SP))])
        mat = np.concatenate([mat, SM])
        P, PN, G, order = tidy_keep(P, PN, G)
        mat = mat[order]
        pts, nor = bm.cloud(P, G, PN, 4)
        _, near = bm.picture(pts, nor, np.array([[1.0, 0, 0], [0, 0, 1.0], [0, 1.0, 0]]), (1100, 1100), 500)
        air = bm.skylight(P, PN, G, np.where(near < -1e8, 0.0, near), 500)
        blob = pack3(P, PN, G, air, mat)
        path = os.path.join(a.out, name + '.bin')
        with open(path, 'wb') as f:
            f.write(blob)
        print('wrote %s: %d corners, %d triangles, %d bytes (about %d squeezed)' % (path, len(P), len(G), len(blob), len(zlib.compress(blob, 9))))


def tidy_keep(P, PN, G):
    """bm.tidy, also handing back which old corner each new one is (for the materials)."""
    c = P[G].mean(1)
    q = np.clip(((c - c.min(0)) / (np.ptp(c, axis=0).max() + 1e-9) * 1023).astype(np.int64), 0, 1023)
    G = G[np.argsort(bm.spread(q[:, 0]) | (bm.spread(q[:, 1]) << 1) | (bm.spread(q[:, 2]) << 2), kind='stable')]
    flat = G.ravel()
    used, first = np.unique(flat, return_index=True)
    order = used[np.argsort(first)]
    remap = np.full(len(P), -1, dtype=np.int64)
    remap[order] = np.arange(len(order))
    return P[order], PN[order], remap[G], order


if __name__ == '__main__':
    main()
