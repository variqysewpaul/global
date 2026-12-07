# Makes a 3D model small enough for the page: the house in section 04 of the home page.
#
#   python -I tools/bake-model.py ai-brief/house-model/house.glb public/models --name house
#
# The model came from Higgsfield as a GLB of half a million triangles (8.9 MB), with no colours: see CLIENT.md. It is kept
# out of git, in ai-brief/house-model. This writes public/models/<name>.bin, which IS published, and a few pictures of it
# in .snaps/model for checking by eye (top.png has a grid on it, for placing the numbers: see src/art/house.js).
#
# What it does:
#   1. stands the model up straight and squares its walls to the axes (x right, y up, z towards the street), with the
#      middle of the plot at 0, the underside at y = 0 and the longer half of the plot 1 unit long
#   2. throws away what can never be seen from above (the underside)
#   3. joins the corners that fall in one small cell AND face the same way (so the two faces of a thin wall are never
#      joined to each other), until about --faces triangles are left
#   4. works out how much of the sky each corner sees (skylight), which the page uses to shade it
#   5. writes them packed: see "the file" below, and src/art/model.js, which unpacks it
#
# Run it with -I: the GLB is a file from outside. Options: --faces N (about how many triangles to keep), --turn 0|90|180|270
# (which side faces the street), --probe "x,z;x,z" (print how high the model is at those places).
import site
import sys

sys.path.append(site.getusersitepackages())

import argparse
import json
import os
import struct

import numpy as np
from PIL import Image, ImageDraw


def read_glb(path):
    with open(path, 'rb') as f:
        data = f.read()
    magic, version, _total = struct.unpack_from('<4sII', data, 0)
    assert magic == b'glTF' and version == 2, 'not a GLB of version 2'
    off = 12
    js = bin_ = None
    while off + 8 <= len(data):
        n, kind = struct.unpack_from('<I4s', data, off)
        body = data[off + 8 : off + 8 + n]
        if kind == b'JSON':
            js = json.loads(body.decode('utf-8'))
        elif kind == b'BIN\x00':
            bin_ = body
        off += 8 + n
    assert js is not None and bin_ is not None, 'no JSON or no data in the GLB'
    assert not js.get('extensionsRequired'), 'the GLB is packed in a way this script does not read: %s' % js.get('extensionsRequired')
    kinds = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
    widths = {'SCALAR': 1, 'VEC3': 3}

    def accessor(i):
        a = js['accessors'][i]
        bv = js['bufferViews'][a['bufferView']]
        comp = np.dtype(kinds[a['componentType']])
        width = widths[a['type']]
        assert not bv.get('byteStride') or bv['byteStride'] == comp.itemsize * width, 'interleaved data is not read'
        start = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        arr = np.frombuffer(bin_, dtype=comp, count=a['count'] * width, offset=start)
        return arr.reshape(a['count'], width) if width > 1 else arr

    vs, fs, base = [], [], 0
    for node in js.get('nodes', []):
        if 'mesh' not in node:
            continue
        assert not any(k in node for k in ('matrix', 'rotation', 'scale', 'translation')), 'a moved or turned part is not read'
        for prim in js['meshes'][node['mesh']]['primitives']:
            assert prim.get('mode', 4) == 4, 'only triangles are read'
            v = accessor(prim['attributes']['POSITION']).astype(np.float64)
            f = accessor(prim['indices']).astype(np.int64).reshape(-1, 3)
            vs.append(v)
            fs.append(f + base)
            base += len(v)
    return np.concatenate(vs), np.concatenate(fs)


def face_normals(V, F):
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    length = np.linalg.norm(n, axis=1)
    return n / np.maximum(length, 1e-30)[:, None], length * 0.5


def upright(V, F, turn):
    """Stand it straight, square the walls to the axes, centre it, and make the longer half of the plot 1 long."""
    N, A = face_normals(V, F)
    up = np.array([0.0, 1.0, 0.0])
    for _ in range(4):
        d = N @ up
        m = np.abs(d) > 0.94
        up = (N[m] * (np.sign(d[m]) * A[m])[:, None]).sum(0)
        up /= np.linalg.norm(up)
    tilt = np.degrees(np.arccos(np.clip(up[1], -1, 1)))
    if tilt > 0.05:
        axis = np.cross(up, [0.0, 1.0, 0.0])
        s = np.linalg.norm(axis)
        axis /= s
        c = up[1]
        K = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
        R = np.eye(3) + s * K + (1 - c) * (K @ K)
        V = V @ R.T
        N = N @ R.T
    hor = np.abs(N[:, 1]) < 0.3
    alpha = np.arctan2(N[hor, 2], N[hor, 0])
    a0 = np.angle((A[hor] * np.exp(4j * alpha)).sum()) / 4
    b = a0 - np.radians(turn)
    x = V[:, 0] * np.cos(b) + V[:, 2] * np.sin(b)
    z = -V[:, 0] * np.sin(b) + V[:, 2] * np.cos(b)
    V = np.stack([x, V[:, 1], z], 1)
    lo, hi = V.min(0), V.max(0)
    V[:, 0] -= (lo[0] + hi[0]) / 2
    V[:, 2] -= (lo[2] + hi[2]) / 2
    V[:, 1] -= lo[1]
    V /= max(hi[0] - lo[0], hi[2] - lo[2]) / 2
    return V, tilt, np.degrees(a0)


def join(V, F, cell):
    """Corners in one cell that face the same way become one corner. Returns the new corners, their normals and the faces."""
    N, A = face_normals(V, F)
    w = N * A[:, None]
    VN = np.stack([np.bincount(F.ravel(), weights=np.repeat(w[:, c], 3), minlength=len(V)) for c in range(3)], 1)
    side = np.argmax(np.abs(VN), axis=1)
    bucket = side * 2 + (VN[np.arange(len(V)), side] > 0)
    q = np.floor((V - V.min(0)) / cell).astype(np.int64)
    key = ((q[:, 0] * 8192 + q[:, 1]) * 8192 + q[:, 2]) * 6 + bucket
    _, inv = np.unique(key, return_inverse=True)
    n = inv.max() + 1
    count = np.bincount(inv, minlength=n)
    P = np.stack([np.bincount(inv, weights=V[:, c], minlength=n) / count for c in range(3)], 1)
    PN = np.stack([np.bincount(inv, weights=VN[:, c], minlength=n) for c in range(3)], 1)
    G = inv[F]
    G = G[(G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 0] != G[:, 2])]
    # (and a face that has become the same as another is kept once)
    t = np.sort(G, axis=1)
    _, first = np.unique((t[:, 0] * n + t[:, 1]) * n + t[:, 2], return_index=True)
    G = G[np.sort(first)]
    return P, PN, G


def spread(x):
    x = x & 0x3FF
    x = (x | (x << 16)) & 0x30000FF
    x = (x | (x << 8)) & 0x300F00F
    x = (x | (x << 4)) & 0x30C30C3
    x = (x | (x << 2)) & 0x9249249
    return x


def tidy(P, PN, G):
    """Faces in an order that keeps neighbours together, and corners in the order the faces first use them."""
    c = P[G].mean(1)
    q = np.clip(((c - c.min(0)) / (np.ptp(c, axis=0).max() + 1e-9) * 1023).astype(np.int64), 0, 1023)
    G = G[np.argsort(spread(q[:, 0]) | (spread(q[:, 1]) << 1) | (spread(q[:, 2]) << 2), kind='stable')]
    flat = G.ravel()
    used, first = np.unique(flat, return_index=True)
    order = used[np.argsort(first)]
    remap = np.full(len(P), -1, dtype=np.int64)
    remap[order] = np.arange(len(order))
    return P[order], PN[order], remap[G]


def skylight(P, PN, G, roof, zoom, reach=0.36, rays=32):
    """How much of the sky each corner sees, from 0 (none) to 1 (all of it): what makes the foot of a wall, a corner and
    the floor of a narrow room darker than open ground, as they are on a real model under a soft light.
    roof is the model seen from straight above, as heights (the picture made for top.png); zoom its pixels to a unit.
    From a point just off each corner, in `rays` directions round the compass, it finds how high the model stands above
    the horizon within `reach`, stepping finely enough that no wall is stepped over. A face that looks sideways counts
    only the directions it looks towards. A corner with something over it (the floor under a table) is darker still.
    Last, each corner is evened out with its neighbours (G: the triangles), so that what is left of the rays' pattern
    goes and the shading stays."""
    h, w = roof.shape
    n = PN / np.maximum(np.linalg.norm(PN, axis=1), 1e-30)[:, None]
    s = P + n * 0.008
    out = np.empty(len(P))
    ts = np.concatenate([np.geomspace(0.006, 0.03, 6), np.arange(0.042, reach, 0.012)])
    angles = (np.arange(rays) + 0.5) / rays * 2 * np.pi

    def height(x, z):
        ix = np.clip(np.round(w / 2 + x * zoom).astype(np.int64), 0, w - 1)
        iy = np.clip(np.round(h / 2 + z * zoom).astype(np.int64), 0, h - 1)
        return roof[iy, ix]

    for a0 in range(0, len(P), 40000):
        sl = slice(a0, a0 + 40000)
        x, y, z = s[sl, 0], s[sl, 1], s[sl, 2]
        nx, ny, nz = n[sl, 0], n[sl, 1], n[sl, 2]
        total = np.zeros(len(x))
        weight = np.zeros(len(x))
        for a in angles:
            dx, dz = np.cos(a), np.sin(a)
            tan = np.zeros(len(x))
            for t in ts:
                tan = np.maximum(tan, (height(x + dx * t, z + dz * t) - y) / t)
            wgt = np.maximum(ny, 0) + np.maximum(nx * dx + nz * dz, 0) + 0.02
            total += wgt / (1 + tan * tan)
            weight += wgt
        v = total / weight
        out[sl] = np.where(height(x, z) > y + 0.014, v * 0.5, v)
    out = np.clip(out, 0, 1)
    for _ in range(3):
        total = np.zeros(len(P))
        count = np.zeros(len(P))
        for a, b in ((0, 1), (1, 2), (2, 0)):
            np.add.at(total, G[:, a], out[G[:, b]])
            np.add.at(count, G[:, a], 1)
            np.add.at(total, G[:, b], out[G[:, a]])
            np.add.at(count, G[:, b], 1)
        out = np.where(count > 0, 0.4 * out + 0.6 * total / np.maximum(count, 1), out)
    return out


def pack(P, PN, G, air):
    """The file. Little-endian throughout.
    0   'GSH2'
    4   how many corners (uint32), how many triangles (uint32), how many bytes the triangles take (uint32)
    16  four float32: what 32767 stands for in a position, how tall the model is, how far its furthest corner is from the
        upright line through its middle, and nothing
    32  the corners' x, then their y, then their z: int16 each, every one as the step from the one before (the first as it is)
    ..  the corners' normals, folded flat ("octahedral"): all the first halves, then all the second halves, one int8 each
    ..  how much of the sky each corner sees (skylight): one int8 each, 0 to 127
    ..  the triangles: for each corner of each triangle, how far back from the newest corner yet used it is (0: the next new
        one), as a number of 7 bits a byte, low bits first, with the top bit set on every byte but the last
    ('GSH1', the first layout, is the same without the sky: src/art/model.js still reads it.)
    """
    nv, nt = len(P), len(G)
    ext = float(np.abs(P).max())
    q = np.round(P / ext * 32767).astype(np.int64)
    d = q.copy()
    d[1:] -= q[:-1]
    d = ((d + 32768) % 65536 - 32768).astype('<i2')
    length = np.linalg.norm(PN, axis=1)
    n = np.where((length > 1e-12)[:, None], PN / np.maximum(length, 1e-30)[:, None], [0.0, 1.0, 0.0])
    n = n / np.abs(n).sum(1)[:, None]
    ox, oy = n[:, 0].copy(), n[:, 1].copy()
    back = n[:, 2] < 0
    ox[back] = (1 - np.abs(n[back, 1])) * np.where(n[back, 0] >= 0, 1, -1)
    oy[back] = (1 - np.abs(n[back, 0])) * np.where(n[back, 1] >= 0, 1, -1)
    octs = np.clip(np.round(np.stack([ox, oy]) * 127), -127, 127).astype(np.int8)
    flat = G.ravel()
    _, first = np.unique(flat, return_index=True)
    new = np.zeros(len(flat), dtype=np.int64)
    new[first] = 1
    code = (np.cumsum(new) - new) - flat
    assert code.min() >= 0 and code.max() < (1 << 21), 'the corners are not in the order they are first used'
    assert np.all(code[first] == 0)
    size = 1 + (code >= 128) + (code >= 16384)
    at = np.cumsum(size) - size
    out = np.zeros(int(size.sum()), dtype=np.uint8)
    out[at] = (code & 127) | np.where(code >= 128, 128, 0)
    two = code >= 128
    out[at[two] + 1] = ((code[two] >> 7) & 127) | np.where(code[two] >= 16384, 128, 0)
    three = code >= 16384
    out[at[three] + 2] = code[three] >> 14
    radius = float(np.hypot(P[:, 0], P[:, 2]).max())
    airs = np.clip(np.round(air * 127), 0, 127).astype(np.int8)
    head = b'GSH2' + struct.pack('<III', nv, nt, len(out)) + struct.pack('<4f', ext, float(P[:, 1].max()), radius, 0.0)
    return head + d[:, 0].tobytes() + d[:, 1].tobytes() + d[:, 2].tobytes() + octs[0].tobytes() + octs[1].tobytes() + airs.tobytes() + out.tobytes()


def unpack(blob):
    """What src/art/model.js does, here to prove the file can be read back."""
    assert blob[:4] in (b'GSH1', b'GSH2')
    each = 9 if blob[:4] == b'GSH2' else 8
    nv, nt, nb = struct.unpack_from('<III', blob, 4)
    ext = struct.unpack_from('<f', blob, 16)[0]
    d = np.frombuffer(blob, dtype='<i2', count=nv * 3, offset=32).reshape(3, nv).astype(np.int64)
    q = (np.cumsum(d, axis=1) + 32768) % 65536 - 32768
    raw = np.frombuffer(blob, dtype=np.uint8, count=nb, offset=32 + nv * each).astype(np.int64)
    last = raw < 128
    ends = np.nonzero(last)[0]
    starts = np.concatenate([[0], ends[:-1] + 1])
    code = raw[starts] & 127
    more = ends > starts
    code[more] |= (raw[starts[more] + 1] & 127) << 7
    most = ends > starts + 1
    code[most] |= raw[starts[most] + 2] << 14
    new = (code == 0).astype(np.int64)
    idx = (np.cumsum(new) - new) - code
    return q.T * (ext / 32767), idx.reshape(nt, 3)


def cloud(P, G, PN, every):
    """Points all over the faces, each with its face's normal: enough of them to make a picture without drawing triangles."""
    N, _ = face_normals(P, G)
    N = N.astype(np.float32)
    A, B, C = (P[G[:, k]].astype(np.float32) for k in range(3))
    pts, nor = [], []
    for i in range(every + 1):
        for j in range(every + 1 - i):
            a, b = i / every, j / every
            pts.append(A * np.float32(1 - a - b) + B * np.float32(a) + C * np.float32(b))
            nor.append(N)
    return np.concatenate(pts), np.concatenate(nor)


def picture(pts, nor, M, size, zoom):
    """Seen through M (rows: right, down, towards the eye). Returns the grey picture and how near each pixel is."""
    M = M.astype(np.float32)
    p = pts @ M.T
    n = nor @ M.T
    x = np.round(size[0] / 2 + p[:, 0] * zoom).astype(np.int64)
    y = np.round(size[1] / 2 + p[:, 1] * zoom).astype(np.int64)
    ok = (x >= 0) & (x < size[0]) & (y >= 0) & (y < size[1]) & (n[:, 2] > -0.05)
    x, y, depth, n = x[ok], y[ok], p[ok, 2], n[ok]
    sun = np.array([-0.46, -0.6, 0.7])
    sun /= np.linalg.norm(sun)
    shade = 0.32 + 0.68 * np.clip(n @ sun, 0, 1) / sun[2] * 0.72
    order = np.argsort(depth, kind='stable')
    img = np.full((size[1], size[0]), 0.13)
    near = np.full((size[1], size[0]), -1e9)
    img[y[order], x[order]] = shade[order]
    near[y[order], x[order]] = depth[order]
    # (a pixel no point fell on takes the nearest of its neighbours)
    out, best = img.copy(), near.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dx or dy:
                sn = np.roll(np.roll(near, dy, 0), dx, 1)
                si = np.roll(np.roll(img, dy, 0), dx, 1)
                m = (near < -1e8) & (sn > best)
                best[m] = sn[m]
                out[m] = si[m]
    return out, best


def save(img, path, marks=None, grid=None):
    im = Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8)).convert('RGB')
    draw = ImageDraw.Draw(im)
    if grid:
        w, h, zoom = grid
        for k in range(-5, 6):
            v = k * 0.25
            for (a, b) in (((w / 2 + v * zoom, 0), (w / 2 + v * zoom, h)), ((0, h / 2 + v * zoom), (w, h / 2 + v * zoom))):
                draw.line([a, b], fill=(228, 52, 138) if k == 0 else (90, 130, 190), width=1)
            draw.text((w / 2 + v * zoom + 3, 3), 'x %.2f' % v, fill=(255, 220, 90))
            draw.text((3, h / 2 + v * zoom + 2), 'z %.2f' % v, fill=(255, 220, 90))
    for (x, y, label) in marks or []:
        draw.ellipse([x - 9, y - 9, x + 9, y + 9], outline=(228, 52, 138), width=2)
        draw.text((x + 12, y - 6), label, fill=(255, 120, 190))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path)


def view(yaw, tilt):
    """The page's own way of looking: turned by yaw about the upright, seen from tilt degrees above the ground."""
    t, f = np.radians(yaw), np.radians(tilt)
    turn = np.array([[np.cos(t), 0, np.sin(t)], [0, 1, 0], [-np.sin(t), 0, np.cos(t)]])
    look = np.array([[1, 0, 0], [0, -np.cos(f), np.sin(f)], [0, np.sin(f), np.cos(f)]])
    return look @ turn


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('glb')
    ap.add_argument('out')
    ap.add_argument('--name', default='house')
    ap.add_argument('--faces', type=int, default=150000)
    ap.add_argument('--turn', type=float, default=0)
    ap.add_argument('--probe', default='')
    ap.add_argument('--snaps', default='.snaps/model')
    a = ap.parse_args()

    V, F = read_glb(a.glb)
    print('read: %d corners, %d triangles' % (len(V), len(F)))
    V, tilt, yaw = upright(V, F, a.turn)
    print('stood up: it leaned %.2f degrees and its walls were turned %.1f degrees; now %.3f wide, %.3f tall, %.3f deep' % (tilt, yaw, np.ptp(V[:, 0]), V[:, 1].max(), np.ptp(V[:, 2])))

    # the whole model from straight above, with a grid: for finding where things are
    W, H, zoom = 1100, 1100, 500
    top = np.array([[1.0, 0, 0], [0, 0, 1.0], [0, 1.0, 0]])
    pts, nor = cloud(V, F, None, 4)
    img, near = picture(pts, nor, top, (W, H), zoom)
    marks = []
    for item in [s for s in a.probe.split(';') if s.strip()]:
        x, z = [float(v) for v in item.split(',')[:2]]
        px, py = int(round(W / 2 + x * zoom)), int(round(H / 2 + z * zoom))
        patch = near[max(py - 3, 0) : py + 4, max(px - 3, 0) : px + 4]
        print('probe x %.3f z %.3f: the model is %.3f high there' % (x, z, float(patch.max())))
        marks.append((px, py, '%.2f, %.2f' % (x, z)))
    save(img, os.path.join(a.snaps, 'top.png'), marks, (W, H, zoom))

    # what cannot be seen from above goes
    N, _ = face_normals(V, F)
    keep = N[:, 1] > -0.85
    F = F[keep]
    print('without its underside: %d triangles' % len(F))

    lo, hi = 0.002, 0.08
    for _ in range(12):
        cell = (lo * hi) ** 0.5
        P, PN, G = join(V, F, cell)
        if len(G) > a.faces:
            lo = cell
        else:
            hi = cell
    P, PN, G = join(V, F, hi)
    P, PN, G = tidy(P, PN, G)
    print('joined in cells of %.4f: %d corners, %d triangles' % (hi, len(P), len(G)))

    # how much of the sky each corner sees, from the heights of the whole model seen from above
    air = skylight(P, PN, G, np.where(near < -1e8, 0.0, near), zoom)
    print('sky: the darkest corner sees %.2f of it, the middle one %.2f, one in ten less than %.2f' % (air.min(), np.median(air), np.quantile(air, 0.1)))

    blob = pack(P, PN, G, air)
    back_p, back_g = unpack(blob)
    assert back_g.shape == G.shape and np.array_equal(back_g, G), 'the triangles do not read back'
    assert np.abs(back_p - P).max() < 2.5 * np.abs(P).max() / 32767, 'the corners do not read back'
    os.makedirs(a.out, exist_ok=True)
    path = os.path.join(a.out, a.name + '.bin')
    with open(path, 'wb') as f:
        f.write(blob)
    import zlib

    print('wrote %s: %d bytes (about %d when the server squeezes it)' % (path, len(blob), len(zlib.compress(blob, 9))))
    print('tallest point %.3f, furthest corner from the middle %.3f' % (P[:, 1].max(), np.hypot(P[:, 0], P[:, 2]).max()))

    # the small model as the page will see it, from four sides
    pts, nor = cloud(P, G, PN, 6)
    S = 760
    sheet = np.zeros((S * 2, S * 2))
    for k, yw in enumerate((0, 90, 180, 270)):
        img, _ = picture(pts, nor, view(yw, 52), (S, S), 300)
        sheet[(k // 2) * S : (k // 2 + 1) * S, (k % 2) * S : (k % 2 + 1) * S] = img
    save(sheet, os.path.join(a.snaps, 'sides.png'))
    img, _ = picture(pts, nor, view(-28, 52), (1200, 900), 400)
    save(img, os.path.join(a.snaps, 'view.png'))


if __name__ == '__main__':
    main()
