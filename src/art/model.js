// Fetches and unpacks a 3D model that tools/bake-model.py packed (the layout of the file is described there, in "pack").
// Hands back what the wall's addSolid takes: { pos, nor, idx, ext } and, for whoever places it, how tall it is (top) and
// how far its furthest corner is from the upright line through its middle (radius).
//   pos  three numbers a corner; nor four a corner: the two halves of its normal, how much of the sky it sees (0 to 127),
//        and its material (GSH3: tools/bake-house.py's MATS; 0 in the older layouts)
const GSH1 = 0x31485347; // the first layout: no sky
const GSH2 = 0x32485347;
const GSH3 = 0x33485347; // GSH2 with a material for each corner (tools/bake-house.py)

// cut: { longest, above } has the long triangles of its upright faces cut short as well (see refine)
export async function loadModel(url, cut = null) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`model: ${res.status}`);
  const m = readModel(await res.arrayBuffer());
  return cut ? refine(m, cut.longest, cut.above) : m;
}

export function readModel(buf) {
  const dv = new DataView(buf);
  const kind = buf.byteLength < 32 ? 0 : dv.getUint32(0, true);
  if (kind !== GSH1 && kind !== GSH2 && kind !== GSH3) throw new Error('model: not one of ours');
  const sky = kind !== GSH1;
  const mats = kind === GSH3;
  const nv = dv.getUint32(4, true);
  const nt = dv.getUint32(8, true);
  const nb = dv.getUint32(12, true);
  const each = mats ? 10 : sky ? 9 : 8; // bytes a corner
  if (32 + nv * each + nb > buf.byteLength) throw new Error('model: cut short');

  // corners: all the x, then the y, then the z, each a step from the one before
  const pos = new Int16Array(nv * 3);
  for (let c = 0; c < 3; c++) {
    let v = 0;
    let at = 32 + c * nv * 2;
    for (let i = 0; i < nv; i++, at += 2) {
      v = ((v + dv.getInt16(at, true)) << 16) >> 16;
      pos[i * 3 + c] = v;
    }
  }
  // normals: all the first halves, then all the second; then (with sky) how much of the sky each corner sees
  const planes = new Int8Array(buf, 32 + nv * 6, nv * (each - 6));
  const nor = new Int8Array(nv * 4);
  for (let i = 0; i < nv; i++) {
    nor[i * 4] = planes[i];
    nor[i * 4 + 1] = planes[nv + i];
    nor[i * 4 + 2] = sky ? planes[nv * 2 + i] : 127;
    nor[i * 4 + 3] = mats ? planes[nv * 3 + i] : 0;
  }
  // triangles: how far back from the newest corner yet used each corner is (0: the next new one)
  const bytes = new Uint8Array(buf, 32 + nv * each, nb);
  const idx = new Uint32Array(nt * 3);
  let next = 0;
  let p = 0;
  for (let k = 0; k < idx.length; k++) {
    let b = bytes[p++];
    let code = b & 127;
    for (let shift = 7; b & 128; shift += 7) {
      b = bytes[p++];
      code |= (b & 127) << shift;
    }
    idx[k] = next - code;
    if (code === 0) next++;
  }
  return { pos, nor, idx, ext: dv.getFloat32(16, true), top: dv.getFloat32(20, true), radius: dv.getFloat32(24, true) };
}

// Cuts the long triangles of a model's upright faces into short ones. A flat wall comes with few corners (its triangles
// run the whole length of it), and the wall of the page can only cut a wall of the house down corner by corner
// (drawSolid's sink): with corners this far apart at most (`longest`, in the model's units), a wall that is cut ends in
// a short clean slant and not in a long sagging one. Only edges that reach higher than `above` are cut, so the ground
// stays as it came. An edge is cut in the same place for both triangles that share it, so no gap opens between them.
export function refine(m, longest, above) {
  const lim = (longest / m.ext) * 32767;
  const lim2 = lim * lim;
  const low = (above / m.ext) * 32767;
  const pos = Array.from(m.pos);
  const nor = Array.from(m.nor);
  let idx = m.idx;
  for (let pass = 0; pass < 14; pass++) {
    const before = pos.length;
    const mids = new Map();
    // the corner half-way along the edge from a to b, if that edge is to be cut (if not: -1)
    const mid = (a, b) => {
      const ax = pos[a * 3];
      const ay = pos[a * 3 + 1];
      const az = pos[a * 3 + 2];
      const bx = pos[b * 3];
      const by = pos[b * 3 + 1];
      const bz = pos[b * 3 + 2];
      if (ay <= low && by <= low) return -1;
      if ((ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2 <= lim2) return -1;
      const key = a < b ? a * 4194304 + b : b * 4194304 + a;
      let i = mids.get(key);
      if (i === undefined) {
        i = pos.length / 3;
        pos.push(Math.round((ax + bx) / 2), Math.round((ay + by) / 2), Math.round((az + bz) / 2));
        between(nor, a, b);
        mids.set(key, i);
      }
      return i;
    };
    const next = [];
    for (let k = 0; k < idx.length; k += 3) {
      const a = idx[k];
      const b = idx[k + 1];
      const c = idx[k + 2];
      const ab = mid(a, b);
      const bc = mid(b, c);
      const ca = mid(c, a);
      const cuts = (ab >= 0) + (bc >= 0) + (ca >= 0);
      if (cuts === 0) next.push(a, b, c);
      else if (cuts === 3) next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
      else if (cuts === 1) {
        if (ab >= 0) next.push(a, ab, c, ab, b, c);
        else if (bc >= 0) next.push(b, bc, a, bc, c, a);
        else next.push(c, ca, b, ca, a, b);
      } else if (ca < 0) next.push(ab, b, bc, a, ab, bc, a, bc, c);
      else if (ab < 0) next.push(bc, c, ca, b, bc, ca, b, ca, a);
      else next.push(ca, a, ab, c, ca, ab, c, ab, b);
    }
    idx = next;
    if (pos.length === before) break;
  }
  return { ...m, pos: Int16Array.from(pos), nor: Int8Array.from(nor), idx: Uint32Array.from(idx) };
}

// a normal as the file folds it (two numbers, -127 to 127), opened out; the wall's shader does the same
function unfold(ox, oy) {
  let x = ox / 127;
  let y = oy / 127;
  const z = 1 - Math.abs(x) - Math.abs(y);
  const t = Math.max(-z, 0);
  x += x >= 0 ? -t : t;
  y += y >= 0 ? -t : t;
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}
// adds to nor what a corner half-way between corners a and b has: a normal between theirs, and as much sky
function between(nor, a, b) {
  const p = unfold(nor[a * 4], nor[a * 4 + 1]);
  const q = unfold(nor[b * 4], nor[b * 4 + 1]);
  let x = p[0] + q[0];
  let y = p[1] + q[1];
  let z = p[2] + q[2];
  if (Math.hypot(x, y, z) < 1e-6) [x, y, z] = p;
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z);
  let ox = x / s;
  let oy = y / s;
  if (z < 0) {
    const fx = (1 - Math.abs(oy)) * (ox >= 0 ? 1 : -1);
    const fy = (1 - Math.abs(ox)) * (oy >= 0 ? 1 : -1);
    ox = fx;
    oy = fy;
  }
  nor.push(Math.round(ox * 127), Math.round(oy * 127), Math.round((nor[a * 4 + 2] + nor[b * 4 + 2]) / 2), nor[a * 4 + 3]);
}
