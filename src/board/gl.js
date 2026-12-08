// The wall: a stone surface with a sculpture hidden in it, drawn in plain WebGL2 (no library).
//
// Nothing here is 3D geometry. Each drawing (src/art) is first drawn flat into a height buffer: its filled shapes become
// plateaus, its lines become ridges or grooves, its pink lines become light. The buffer is blurred a little (that rounds the
// edges, like a chisel would) and then one full-screen pass lights it as a relief: a raking daylight from the top left, soft
// cast shadows, the visitor's cursor as a small lamp held near the wall, the beams and radio waves as coloured light.
//   reveal   the sculpture lies almost flat until something raises it: a trail left by the cursor, kept in its own small
//            buffer, makes it rise where the cursor has been and sink back afterwards
//   night    the daylight goes down and what is left is the lamp, the beams and the lit windows
//   relief   a piece that comes as a picture (tools/bake-relief.py makes two from a sculpted render): its shading is laid
//            on the stone as it is, and a smooth swell in the height buffer lets the wall's own light, shadow and lamp
//            play over it. That is how a piece far finer than anything drawn in code gets into the wall.
//   stand    (the detection preview) a relief can be told to stand out of the wall whatever the trail says: its form is
//            stamped into the trail buffer's second channel, the thick of it first, and the light pass takes whichever
//            is greater, the trail or that
//   solid    the one thing here that IS 3D geometry: a model that turns (the house, src/art/house.js). How near each of its
//            points is to the eye becomes how far it stands out of the plaster, much flattened, as a sculptor flattens a
//            scene into a relief; and like a piece that came as a picture it brings its own shading, which is the
//            daylight on its true faces
//   field    (the detection preview) a sensor's fan of beams. The beams are light, seen where the trail is or, for a
//            moment, when one of them is crossed; the pads they land on and the ranges are cut in the plaster
import { LINE_STRIDE, FILL_STRIDE, SHAPE_STRIDE } from './draw.js';

export const MAXG = 20; // groups in one drawing
export const MAXW = 6; // radio waves on screen at once
export const MAXB = 8; // brushes laid on the trail in one frame

const HEAD = `#version 300 es
precision highp float;
`;

const SCREEN_VS = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const PART = `
uniform vec2 uView;
uniform float uPx;
uniform vec2 uOrigin;
uniform float uScale;
uniform float uRev[${MAXG}];
uniform vec4 uXf[${MAXG}];
uniform vec2 uPiv[${MAXG}];
uniform float uAl[${MAXG}];
vec2 place(vec2 p, int g) {
  vec4 xf = uXf[g];
  vec2 pv = uPiv[g];
  float cs = cos(xf.z);
  float sn = sin(xf.z);
  p = pv + mat2(cs, sn, -sn, cs) * ((p - pv) * xf.w) + xf.xy;
  return uOrigin + p * uScale;
}
vec4 toClip(vec2 css) {
  vec2 c = css * uPx / uView * 2.0 - 1.0;
  return vec4(c.x, -c.y, 0.0, 1.0);
}
`;

// what the height buffer holds: r height, g pink light, b pink plaster, a warm light (lit windows), or on the preview's
// wall a relief's own shading (how much darker than the bare wall)
const FILL_VS = `${HEAD}${PART}
in vec2 aPos;
in vec3 aStyle;
in float aZ;
uniform float uPass;
out vec4 vOut;
void main() {
  int g = int(aStyle.z + 0.5);
  float r = uRev[g];
  float c = aStyle.x;
  float pinkish = step(0.5, c) * step(c, 1.5);
  float inkish = step(c, 0.5);
  // a fill with no height is light thrown on the wall (pass 1); the others are solids (pass 0)
  float isLight = step(aZ, 0.0001);
  vOut = vec4(aZ * r, 0.0, pinkish, inkish * aStyle.y * r * uAl[g]);
  gl_Position = (abs(isLight - uPass) < 0.5 && r > 1e-4) ? toClip(place(aPos, g)) : vec4(2.0, 2.0, 0.0, 1.0);
}
`;
const FILL_FS = `${HEAD}
in vec4 vOut;
out vec4 o;
void main() {
  o = vOut;
  gl_FragDepth = clamp((vOut.r + 1.0) / 8.0, 0.0, 1.0);
}

`;

const SHAPE_VS = `${HEAD}${PART}
uniform float uPass;
in vec2 aCorner;
in vec4 aA;
in vec4 aB;
in vec4 aC;
out vec2 vL;
out vec2 vHalf;
out vec4 vP;
out float vPink;
void main() {
  int g = int(aC.z + 0.5);
  float rev = uRev[g];
  vec4 xf = uXf[g];
  float k = uScale * xf.w;
  vec2 c = place(aA.xy, g);
  vec2 half_ = aA.zw * k;
  float rot = aB.x + xf.z;
  float cs = cos(rot);
  float sn = sin(rot);
  vec2 l = aCorner * (half_ + 2.0);
  vL = l;
  vHalf = half_;
  vP = vec4(aB.y * k, aB.z * rev, max(aB.w * k, 0.8), aC.x);
  vPink = step(0.5, aC.y) * step(aC.y, 1.5);
  gl_Position = (abs(aC.w - uPass) < 0.5 && rev > 1e-4) ? toClip(c + vec2(cs * l.x - sn * l.y, sn * l.x + cs * l.y)) : vec4(2.0, 2.0, 0.0, 1.0);
}
`;
const SHAPE_FS = `${HEAD}
uniform float uPass;
in vec2 vL;
in vec2 vHalf;
in vec4 vP;
in float vPink;
out vec4 o;
void main() {
  float r = min(vP.x, min(vHalf.x, vHalf.y));
  vec2 q = abs(vL) - (vHalf - r);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  float t = clamp(-d / vP.z, 0.0, 1.0);
  float edge = sqrt(1.0 - (1.0 - t) * (1.0 - t));
  float h;
  if (vP.w < 0.5) h = edge;
  else if (vP.w < 1.5) h = sqrt(max(0.0, 1.0 - (vL.y * vL.y) / (vHalf.y * vHalf.y))) * min(1.0, edge * 1.7);
  else if (vP.w < 2.5) h = sqrt(max(0.0, 1.0 - dot(vL / vHalf, vL / vHalf)));
  else h = max(0.0, 1.0 - length(vL / vHalf));
  float z = vP.y * h;
  if (uPass < 0.5) {
    if (z <= 0.0005) discard;
    o = vec4(z, 0.0, vPink, 0.0);
    gl_FragDepth = clamp((z + 1.0) / 8.0, 0.0, 1.0);
  } else {
    o = vec4(z, 0.0, 0.0, 0.0);
    gl_FragDepth = 0.0;
  }
}
`;

const LINE_VS = `${HEAD}${PART}
uniform float uWidth;
uniform float uPass;
in vec2 aCorner;
in vec4 aP;
in vec3 aS;
in vec2 aDash;
in float aG;
in vec2 aT;
in float aRun;
in float aRidge;
out vec2 vL;
out float vLen;
out float vHalf;
out vec2 vAmt;
out vec2 vDash;
out float vRun;
out vec3 vTube;
void main() {
  int g = int(aG + 0.5);
  float isTube = step(9.5, aRidge);
  float r = uRev[g];
  float isPink = step(0.5, aS.y) * step(aS.y, 1.5);
  // a ridge or groove rises with its part; a beam of light is drawn out from its start
  float k = mix(1.0, clamp((r - aT.x) / max(aT.y - aT.x, 1e-5), 0.0, 1.0), isPink);
  float seen = mix(step(1e-4, r), step(aT.x + 1e-5, r), isPink);
  vec2 A = place(aP.xy, g);
  vec2 B = place(mix(aP.xy, aP.zw, k), g);
  vec2 d = B - A;
  float len = length(d);
  vec2 dir = len > 1e-4 ? d / len : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  float half_ = mix(aS.x * uWidth * 0.5 + 0.35, aS.x * uScale * uXf[g].w * 0.5, isTube);
  vTube = vec3(isTube, aDash.y * r, (aRidge - 10.0) * r);
  float reach = half_ + 1.4;
  float along = aCorner.x * 0.5 + 0.5;
  vec2 pos = mix(A, B, along) + dir * aCorner.x * reach + nrm * aCorner.y * reach;
  vL = vec2(along * len + aCorner.x * reach, aCorner.y * reach);
  vLen = len;
  vHalf = half_;
  vAmt = vec2(aRidge * r, isPink * aS.z * uAl[g]) * seen;
  seen *= step(abs(isTube - (1.0 - uPass)), 0.5);
  seen *= mix(1.0, step(1e-4, r), isTube);
  vDash = aDash * uScale;
  vRun = aRun * uScale;
  gl_Position = seen > 0.0 ? toClip(pos) : vec4(2.0, 2.0, 0.0, 1.0);
}
`;
const LINE_FS = `${HEAD}
in vec2 vL;
in float vLen;
in float vHalf;
in vec2 vAmt;
in vec2 vDash;
in float vRun;
in vec3 vTube;
out vec4 o;
void main() {
  float dx = max(max(-vL.x, vL.x - vLen), 0.0);
  float dist = length(vec2(dx, vL.y));
  if (vTube.x > 0.5) {
    float x = dist / max(vHalf, 0.01);
    if (x >= 1.0) discard;
    float z = vTube.y + vTube.z * sqrt(1.0 - x * x);
    o = vec4(z, 0.0, step(0.0001, vAmt.y), 0.0);
    gl_FragDepth = clamp((z + 1.0) / 8.0, 0.0, 1.0);
    return;
  }
  gl_FragDepth = 0.0;
  float a = smoothstep(vHalf + 1.1, vHalf - 0.6, dist);
  if (vDash.x > 0.0) {
    float m = mod(vRun + clamp(vL.x, 0.0, vLen), vDash.x + vDash.y);
    a *= smoothstep(vDash.x + 0.8, vDash.x - 0.8, m);
  }
  o = vec4(vAmt * a, 0.0, 0.0);
}
`;

// a real mesh (src/art/solids.js): x and y place it, z is how far it stands out of the wall
const MESH_VS = `${HEAD}
uniform vec2 uView;
uniform float uPx;
uniform vec2 uOrigin;
uniform float uScale;
uniform float uRelief;
in vec4 aV;
out float vH;
out float vPink;
void main() {
  vec2 css = uOrigin + aV.xy * uScale;
  vH = aV.z * uScale * uRelief;
  vPink = aV.w;
  vec2 c = css * uPx / uView * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
}
`;
const MESH_FS = `${HEAD}
uniform sampler2D uTrail;
uniform vec2 uView;
uniform float uLift;
uniform float uGate;
in float vH;
in float vPink;
out vec4 o;
void main() {
  if (vH <= 0.0) discard;
  // gated (the detection preview): the mesh comes out of the wall with the trail and with nothing else, so it is drawn only
  // as far as the trail has brought it. A piece that stands beside it then does not bring it out as well, and where it is
  // still in the wall that piece's shadow lies on the plaster unbroken.
  // (a low, wide threshold: the light pass still shapes the edge of what the trail shows, as it does for everything else)
  float up = mix(1.0, smoothstep(0.03, 0.4, texture(uTrail, gl_FragCoord.xy / uView).r), uGate);
  if (up <= 0.003) discard;
  float h = vH * up;
  o = vec4(h, 0.0, vPink * up, -uLift * up);
  gl_FragDepth = clamp((h + 1.0) / 8.0, 0.0, 1.0);
}
`;

// a model that turns (addSolid, drawSolid). aPos is a corner in the model's own space (a signed 16-bit number, uExt for
// 32767); aOct its normal, folded flat, and in its third number how much of the sky that corner sees. uTurn takes the
// model's space to the screen's: x to the right, y down, z out of the wall. uFocus is the place the eye looks at: it
// falls at uOrigin, and uScale is how many CSS pixels a unit is there.
const SOLID_VS = `${HEAD}
uniform vec2 uView;
uniform float uPx;
uniform vec2 uOrigin;
uniform float uScale;
uniform float uExt;
uniform mat3 uTurn;
uniform vec3 uFocus;
uniform vec3 uDeep;
uniform vec4 uSink;
uniform vec4 uCut;
in vec3 aPos;
in vec4 aOct;
out float vH;
out vec3 vN;
out vec3 vAt;
out float vAir;
out float vCut;
void main() {
  vAt = aPos * uExt;
  vec3 at = vAt - uFocus;
  // The cut: what stands between the eye and the place it looks at is cut down to a low wall, so that nothing is in the
  // way. It follows the model's own two directions, which are the house's walls', so a wall is either left standing or
  // cut down along its whole length, and one that crosses the cut ends square. uCut: x, y where the two lines are (one
  // at that x, one at that z); z, w which side of each is cut (+1: what is further along x, or z; -1: what is less;
  // 0: that line cuts nothing). uSink: y how much of the cut there is (0: none, the whole house stands); z how high the
  // floor is; w how high over the floor the cut leaves things (a sofa is lower than that and is left whole). The cut
  // is a short steep slope, as long as the model's corners are far apart on an upright face (src/art/model.js, refine).
  // vCut: how much of this corner was cut away.
  float past = max(uCut.z * (vAt.x - uCut.x), uCut.w * (vAt.z - uCut.y));
  float off = max(vAt.y - uSink.z - uSink.w, 0.0) * uSink.y * clamp(past / 0.03, 0.0, 1.0);
  at.y -= off;
  vCut = clamp(off / 0.004, 0.0, 1.0);
  vec3 p = uTurn * at;
  vec3 n = vec3(aOct.xy, 1.0 - abs(aOct.x) - abs(aOct.y));
  float t = max(-n.z, 0.0);
  n.x += n.x >= 0.0 ? -t : t;
  n.y += n.y >= 0.0 ? -t : t;
  vN = uTurn * normalize(n);
  vAir = aOct.z;
  // uDeep: x how much further out of the wall a place stands for each unit it is nearer the eye; y how far out the
  // place looked at stands; z the lens (1 over how far the eye is from that place, in units; 0: no perspective).
  // What is far behind never goes into the wall: from half of y down it only draws nearer to it.
  float back = p.z * uDeep.x / uDeep.y;
  vH = uDeep.y * (back >= -0.5 ? 1.0 + back : 0.5 * exp((back + 0.5) * 2.0));
  // (w: how far the place is from the eye, 1 for the place looked at. Nearer than 0.3 it is cut off.)
  float w = 1.0 - uDeep.z * p.z;
  vec2 c = uOrigin * uPx / uView * 2.0 - 1.0;
  vec2 d = p.xy * uScale * uPx / uView * 2.0;
  gl_Position = vec4(c.x * w + d.x, -(c.y * w + d.y), 0.6 - w, w);
}
`;
const SOLID_FS = `${HEAD}
uniform vec2 uView;
uniform float uPx;
uniform vec4 uShade;
uniform vec4 uSpot;
uniform vec3 uFloor;
uniform vec4 uFrame;
uniform vec3 uEdge;
uniform sampler2D uRoomForm;
uniform vec4 uRoom;
uniform float uRoomFor;
uniform mat3 uTurn;
in float vH;
in vec3 vN;
in vec3 vAt;
in float vAir;
in float vCut;
out vec4 o;
void main() {
  // uFrame: the window it is seen through (left, top, right, bottom, in CSS pixels). uEdge: x how wide the window's
  // soft edge is, y how much the window counts (0: there is none), z how round its corners are. Outside it the model
  // goes back into the plaster.
  float keep = 1.0;
  vec2 px = vec2(gl_FragCoord.x, uView.y - gl_FragCoord.y) / uPx;
  if (uEdge.y > 0.0) {
    vec2 q = abs(px - (uFrame.xy + uFrame.zw) * 0.5) - (uFrame.zw - uFrame.xy) * 0.5 + uEdge.z;
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uEdge.z;
    keep = mix(1.0, smoothstep(0.0, uEdge.x, -sd), uEdge.y);
  }
  // uRoom: the square a relief hangs in that has come out of the wall in front of the model (left, top, width, height, in
  // CSS pixels); uRoomForm: that relief's form; uRoomFor: how much room is made for it (0: none). Where the piece is,
  // and a little way round it, the model goes back into the plaster: the piece stands in a clearing of its own shape.
  // The clearing's edge is a long gentle slope (the form read very blurred), as the window's is: a short steep one
  // reads as a dark ditch round the piece. Read less blurred as well, so that a thin part of the piece (a cable, a
  // conduit) is in the clear too. The slope is as long on the screen however small the piece is drawn (on a phone it is
  // drawn small, and the model stands as far out of the wall as ever): the form is read at the level whose every dot
  // is about 34 CSS pixels wide as drawn, and never a sharper one than suits a piece drawn large.
  if (uRoomFor > 0.0) {
    vec2 uv = (px - uRoom.xy) / uRoom.zw;
    vec2 soft = clamp(30.0 / uRoom.zw, 0.03, 0.3);
    vec2 e = smoothstep(-soft, soft, uv) * smoothstep(-soft, soft, 1.0 - uv);
    vec2 at = clamp(uv, 0.0, 1.0);
    float wide = clamp(log2(float(textureSize(uRoomForm, 0).x) * 34.0 / uRoom.z), 6.6, 8.3);
    float there = max(smoothstep(0.02, 0.42, textureLod(uRoomForm, at, wide).b), smoothstep(0.05, 0.6, textureLod(uRoomForm, at, wide - 2.1).b));
    keep *= 1.0 - there * e.x * e.y * uRoomFor;
  }
  float h = vH * keep;
  if (h <= 0.004) discard;
  // what the cut has brought down no longer has the shape its normals and its share of the sky were made for: all of it
  // is lit as the sawn top of a low wall is, one even face that looks up at the open sky
  vec3 n = normalize(mix(normalize(vN), uTurn * vec3(0.0, 1.0, 0.0), vCut));
  float air = mix(vAir, 1.0, vCut);
  // the wall's own daylight (LIGHT_FS), on the model's true faces: 1 is a face that looks straight out of the wall, as
  // the bare plaster does. What is turned from the eye is a little darker as well, as if the sky were behind the visitor.
  const vec3 L = vec3(-0.4465, -0.5824, 0.6794);
  float lit = max(dot(n, L), 0.0) / L.z;
  float s = 1.0 + ((lit - 1.0) - (1.0 - max(n.z, 0.0)) * uShade.z) * uShade.x;
  // the soft light of the sky: a place that sees little of it (the foot of a wall, a narrow room, under a table) is
  // darker. uFloor.z: how much this counts.
  s *= mix(1.0, air, uFloor.z);
  // uSpot: the part in hand, where it is in the model's own space and how far its pink reaches (0: none). What stands
  // up from the ground there is pink; the ground itself (uFloor: x how high it is, y how much of the pink it takes) only
  // a wash of it, so the thing is picked out and not a puddle round it.
  float pink = uSpot.w > 0.0 ? 1.0 - smoothstep(uSpot.w * 0.5, uSpot.w, distance(vAt, uSpot.xyz)) : 0.0;
  pink *= mix(uFloor.y, 1.0, smoothstep(uFloor.x + 0.004, uFloor.x + 0.028, vAt.y));
  o = vec4(h, 0.0, pink * uShade.w * keep, (1.0 - s - uShade.y) * keep);
  gl_FragDepth = clamp((h + 1.0) / 8.0, 0.0, 1.0);
}
`;

// —— the house in colour (7 Dec 2026) ——
// Once the eye walks into the house, it is drawn a second time in colour, on top of the plaster: real materials, the sun
// with its shadows, the sky's soft light and a colour grade, faded in as the eye goes in. Its own buffers: a shadow map
// (the house seen from the sun, made once), and a multisampled picture that is then laid on the screen through the same
// soft-edged window the plaster house has.
//   materials  by number, as tools/bake-house.py's MATS (the fourth number of aOct): MATERIALS below, in the same order
// the model, seen from the sun: only how far each place is from it
const SUN_VS = `${HEAD}
uniform mat4 uSun;
uniform float uExt;
in vec3 aPos;
void main() { gl_Position = uSun * vec4(aPos * uExt, 1.0); }
`;
const SUN_FS = `${HEAD}
out vec4 o;
void main() { o = vec4(1.0); }
`;
const COLOUR_VS = `${HEAD}
uniform vec2 uView;
uniform float uPx;
uniform vec2 uOrigin;
uniform float uScale;
uniform float uExt;
uniform mat3 uTurn;
uniform vec3 uFocus;
uniform float uLens;
uniform mat4 uSun;
in vec3 aPos;
in vec4 aOct;
out vec3 vAt;
out vec3 vN;
out float vAir;
flat out float vMat; // (flat: a material is never blended across a triangle)
out vec4 vSun;
out float vW;
void main() {
  vAt = aPos * uExt;
  vec3 p = uTurn * (vAt - uFocus);
  vec3 n = vec3(aOct.xy, 1.0 - abs(aOct.x) - abs(aOct.y));
  float t = max(-n.z, 0.0);
  n.x += n.x >= 0.0 ? -t : t;
  n.y += n.y >= 0.0 ? -t : t;
  vN = normalize(n);
  vAir = aOct.z;
  vMat = aOct.w * 127.0;
  vSun = uSun * vec4(vAt, 1.0);
  // the same eye as the plaster house's (SOLID_VS); depth is how near the place is, in the model's units
  float w = 1.0 - uLens * p.z;
  vW = w;
  vec2 c = uOrigin * uPx / uView * 2.0 - 1.0;
  vec2 d = p.xy * uScale * uPx / uView * 2.0;
  gl_Position = vec4(c.x * w + d.x, -(c.y * w + d.y), clamp(p.z * 0.3, -0.99, 0.99) * w, w);
}
`;
const COLOUR_FS = `${HEAD}
uniform vec3 uCol[24];
uniform vec3 uL;
uniform highp sampler2DShadow uShadow;
uniform float uShadowPx;
uniform vec4 uSpot;
uniform float uPink;
uniform vec3 uPinkCol;
in vec3 vAt;
in vec3 vN;
in float vAir;
flat in float vMat;
in vec4 vSun;
in float vW;
out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float grout(vec2 p, float size, float line) {
  vec2 g = abs(fract(p / size + 0.5) - 0.5) * size;
  return smoothstep(line * 0.5, line, min(g.x, g.y));
}
void main() {
  // (nearer than this the eye would be inside the thing)
  if (vW < 0.3) discard;
  int m = int(vMat + 0.5);
  vec3 base = uCol[m];
  vec3 n = normalize(vN);
  bool up = n.y > 0.7;
  vec2 fl = vAt.xz;
  float rough = 1.0;
  if (m == 2 && up) {
    // oak boards: 0.012 wide (about 15 cm), each its own tone, with grain along it and short joints at their ends
    float row = floor(fl.y / 0.012);
    float len = fl.x + hash(vec2(row, 3.0)) * 0.2;
    float plank = floor(len / 0.11);
    base *= 0.86 + 0.24 * hash(vec2(row, plank));
    base *= 0.92 + 0.12 * noise(vec2(len * 220.0, fl.y * 1800.0));
    base *= mix(0.72, 1.0, grout(vec2(len, fl.y), 0.11, 0.0006) * smoothstep(0.0, 0.0007, abs(fract(fl.y / 0.012) - 0.0) * 0.012));
  } else if ((m == 3 || m == 4) && up) {
    float size = m == 3 ? 0.032 : 0.016;
    base *= 0.95 + 0.07 * hash(floor(fl / size));
    base *= mix(0.7, 1.0, grout(fl, size, 0.0008));
  } else if (m == 6 && up) {
    vec2 q = fl / vec2(0.024, 0.012);
    q.x += step(1.0, mod(floor(q.y), 2.0)) * 0.5;
    base *= 0.9 + 0.14 * hash(floor(q));
    base *= mix(0.78, 1.0, grout(q * vec2(0.024, 0.012), 0.012, 0.0006));
  } else if (m == 7) {
    float g = noise(fl * 180.0) * 0.6 + noise(fl * 900.0) * 0.4;
    base *= 0.78 + 0.4 * g;
    rough = 1.0;
  } else if (m == 0 || m == 1 || m == 11) {
    base *= 0.97 + 0.05 * noise(vAt.xy * 900.0 + vAt.zy * 900.0);
  } else if (m == 18) {
    base *= 0.7 + 0.55 * noise(vAt.xz * 400.0 + vAt.y * 300.0);
  }
  // the sun, with its shadows (a small soft filter over the shadow map)
  vec3 sp = vSun.xyz / vSun.w * 0.5 + 0.5;
  float bias = 0.0015 + 0.004 * (1.0 - max(dot(n, uL), 0.0));
  float sh = 0.0;
  for (int i = -1; i <= 1; i++)
    for (int j = -1; j <= 1; j++) sh += texture(uShadow, vec3(sp.xy + vec2(i, j) * uShadowPx * 1.2, sp.z - bias));
  sh /= 9.0;
  float sun = max(dot(n, uL), 0.0) * sh;
  // the sky: brighter from above, a warm bounce from below, less of it where little of the sky is seen
  vec3 sky = mix(vec3(0.30, 0.27, 0.24), vec3(0.55, 0.62, 0.74), n.y * 0.5 + 0.5);
  float ao = mix(0.22, 1.0, vAir * vAir);
  vec3 col = base * (vec3(1.0, 0.88, 0.72) * 2.5 * sun + sky * 1.0 * ao);
  // the part in hand stays picked out in the brand's pink, as on the plaster
  float pink = uSpot.w > 0.0 ? 1.0 - smoothstep(uSpot.w * 0.5, uSpot.w, distance(vAt, uSpot.xyz)) : 0.0;
  pink *= smoothstep(0.055, 0.075, vAt.y) * uPink;
  // (a tint that keeps the thing's own light and shade, not a coat of paint)
  col = mix(col, col * 0.35 + uPinkCol * (0.25 + 0.5 * sun + 0.35 * ao), pink * 0.42);
  // the grade: exposure, a filmic curve, cooler shadows and warmer lights, a little less colour
  col *= 0.95;
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(lum), col, 0.9);
  col += mix(vec3(-0.01, 0.0, 0.025), vec3(0.025, 0.01, -0.02), smoothstep(0.1, 0.8, lum));
  o = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}
`;
// the colour picture laid on the screen: through the house's soft-edged window, round the device that has come out of
// the plaster (as SOLID_FS), with the sky behind it and a little darkening at the window's edges
const LAY_FS = `${HEAD}
uniform sampler2D uPic;
uniform vec2 uView;
uniform float uDpr;
uniform vec4 uFrame;
uniform vec3 uEdge;
uniform float uAlpha;
uniform sampler2D uRoomForm;
uniform vec4 uRoom;
uniform float uRoomFor;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uView;
  vec4 c = texture(uPic, uv);
  vec2 px = vec2(gl_FragCoord.x, uView.y - gl_FragCoord.y) / uDpr;
  vec2 q = abs(px - (uFrame.xy + uFrame.zw) * 0.5) - (uFrame.zw - uFrame.xy) * 0.5 + uEdge.z;
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uEdge.z;
  float keep = smoothstep(0.0, uEdge.x, -sd);
  if (uRoomFor > 0.0) {
    vec2 r = (px - uRoom.xy) / uRoom.zw;
    vec2 soft = clamp(30.0 / uRoom.zw, 0.03, 0.3);
    vec2 e = smoothstep(-soft, soft, r) * smoothstep(-soft, soft, 1.0 - r);
    vec2 at = clamp(r, 0.0, 1.0);
    float wide = clamp(log2(float(textureSize(uRoomForm, 0).x) * 34.0 / uRoom.z), 6.6, 8.3);
    float there = max(smoothstep(0.02, 0.42, textureLod(uRoomForm, at, wide).b), smoothstep(0.05, 0.6, textureLod(uRoomForm, at, wide - 2.1).b));
    keep *= 1.0 - there * e.x * e.y * uRoomFor;
  }
  // (the sky over the open rooms: pale, a little warmer low down)
  float t = clamp((px.y - uFrame.y) / max(uFrame.w - uFrame.y, 1.0), 0.0, 1.0);
  vec3 sky = mix(vec3(0.80, 0.84, 0.88), vec3(0.93, 0.91, 0.87), t);
  vec3 col = mix(sky, c.rgb / max(c.a, 1e-4), c.a);
  // a soft darkening towards the window's edges
  vec2 mid = (px - (uFrame.xy + uFrame.zw) * 0.5) / max((uFrame.zw - uFrame.xy) * 0.5, vec2(1.0));
  col *= 1.0 - 0.22 * smoothstep(0.55, 1.25, length(mid));
  o = vec4(col, keep * uAlpha);
}
`;

// a piece that comes as two pictures: its shading, and its form (r how far it stands out, g where it is pink, b where the
// pictures have anything to say). uRect is where it hangs, in CSS pixels.
const RELIEF_VS = `${HEAD}
uniform vec2 uView;
uniform float uPx;
uniform vec4 uRect;
in vec2 aCorner;
out vec2 vUv;
void main() {
  vUv = aCorner * 0.5 + 0.5;
  vec2 css = uRect.xy + vUv * uRect.zw;
  vec2 c = css * uPx / uView * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
}
`;
const RELIEF_FS = `${HEAD}
uniform sampler2D uShade;
uniform sampler2D uForm;
uniform vec4 uAmp;
in vec2 vUv;
out vec4 o;
void main() {
  vec3 m = texture(uForm, vUv).rgb;
  if (m.b < 0.004) discard;
  // 160 of 255 in the picture is the bare wall: darker is in shade, lighter is catching the light
  float s = mix(1.0, texture(uShade, vUv, -0.5).r * 1.59375, smoothstep(0.0, 0.08, m.b));
  s = 1.0 + (pow(max(s, 0.0), uAmp.z) - 1.0) * uAmp.w;
  // the swell, with the fine shading cut a little way into it so the lamp finds the creases
  float z = max(m.r * uAmp.x * (1.0 + (s - 1.0) * uAmp.y), 0.0);
  o = vec4(z, 0.0, m.g, 1.0 - s);
  gl_FragDepth = clamp((z + 1.0) / 8.0, 0.0, 1.0);
}
`;

// a rectangle given in CSS pixels, whatever the size of the buffer it is drawn into
const RECT_VS = `${HEAD}
uniform vec2 uWin;
uniform vec4 uRect;
in vec2 aCorner;
out vec2 vUv;
out vec2 vCss;
void main() {
  vUv = aCorner * 0.5 + 0.5;
  vCss = uRect.xy + vUv * uRect.zw;
  vec2 c = vCss / uWin * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
}
`;
// stand: a relief's form, stamped into the trail buffer. g is how far out of the wall each part of it has come. The piece
// comes out from its middle (uRise.zw, as parts of its square): a soft front travels outwards as uRise.x goes from 0 to 1,
// the way the wall gives a thing up under the cursor, and reaches the thick of the piece a little before the thin. b
// flushes the front while it travels (uRise.y: how strongly).
const STAND_FS = `${HEAD}
uniform sampler2D uForm;
uniform vec4 uRise;
in vec2 vUv;
out vec4 o;
void main() {
  vec3 m = texture(uForm, vUv).rgb;
  float d = length(vUv - uRise.zw) - m.r * 0.05;
  float front = uRise.x * 1.05;
  float g = smoothstep(0.0, 0.5, m.b) * (1.0 - smoothstep(front - 0.24, front, d)) * smoothstep(0.0, 0.06, uRise.x);
  o = vec4(0.0, g, g * (1.0 - g) * 4.0 * uRise.y, 0.0);
}
`;
// field: a sensor's fan of beams, drawn into the height buffer on top of what is there.
//   uFan    where the beams start (x, y in CSS pixels), the way the middle one points (radians, clockwise on the screen
//           from pointing right), half the angle they are spread over
//   uGeo    how far the long beams reach (CSS pixels), how many beams, how deep the plaster is cut, and how much of the
//           whole field there is (0 to 1: it comes with the piece)
//   uHit    the beam that was crossed, how far along it the light has got (pixels from the start), how bright that light
//           is, and how brightly all the beams show for a moment
//   uPiece  the square of the piece they come out of (its form says where it is: nothing of the field is drawn over it)
const FAN_FS = `${HEAD}
uniform sampler2D uForm;
uniform sampler2D uTrail;
uniform vec2 uWin;
uniform vec4 uPiece;
uniform vec4 uFan;
uniform vec4 uGeo;
uniform vec4 uHit;
uniform float uTime;
in vec2 vCss;
out vec4 o;
const float PI = 3.14159265;
void main() {
  vec2 p = vCss - uFan.xy;
  float r = length(p);
  float a = mod(atan(p.y, p.x) - uFan.z + PI, 2.0 * PI) - PI;
  float half_ = uFan.w;
  float R = uGeo.x;
  float n = uGeo.y;
  // the field's own edge lies a little outside its last beam
  float edge = half_ + 0.075;
  if (abs(a) > edge + 0.02 || r > R * 1.07 || r < R * 0.12) discard;
  vec2 pu = (vCss - uPiece.xy) / uPiece.zw;
  float inPiece = step(0.0, pu.x) * step(pu.x, 1.0) * step(0.0, pu.y) * step(pu.y, 1.0);
  float clear = 1.0 - smoothstep(0.02, 0.5, textureLod(uForm, pu, 1.0).b * inPiece);
  if (clear <= 0.0) discard;

  float da = 2.0 * half_ / (n - 1.0);
  float idx = clamp(floor((a + half_) / da + 0.5), 0.0, n - 1.0);
  float ai = -half_ + idx * da;
  // along the nearest beam, and across it
  vec2 q = vec2(cos(a - ai), sin(a - ai)) * r;
  // every other beam is a long one and the ones between stop short, the way a sensor's coverage is drawn
  float reach = R * mix(0.66, 1.0, 1.0 - mod(idx, 2.0));

  // where a beam lands: a small stud standing out of the plaster, with a fine ring cut round it
  float padR = R * 0.006 + 3.4;
  float dPad = length(vec2(q.x - reach, q.y));
  float inPad = clamp(1.0 - dPad / padR, 0.0, 1.0);
  float pad = sqrt(1.0 - (1.0 - inPad) * (1.0 - inPad));
  float halo = smoothstep(1.3, 0.4, abs(dPad - (padR + 5.5)));

  // the ranges: three arcs of fine dashes (the studs sit on two of them), an outline, and a ring of ticks round the outside
  float inField = smoothstep(edge + 0.012, edge, abs(a));
  float dash = step(mod(a * r, 13.0), 7.5);
  float arcs = smoothstep(1.5, 0.5, abs(r - R * 0.36)) + smoothstep(1.5, 0.5, abs(r - R * 0.66)) + smoothstep(1.5, 0.5, abs(r - R));
  arcs *= dash * inField * step(padR + 10.0, dPad);
  float outer = R * 1.035;
  float side = smoothstep(1.4, 0.5, abs(abs(a) - edge) * r) * step(R * 0.14, r) * step(r, outer);
  float ring = smoothstep(1.4, 0.5, abs(r - outer)) * inField;
  float ta = (a + half_) / (da * 0.25);
  float tn = floor(ta + 0.5);
  float tick = smoothstep(1.2, 0.4, abs(ta - tn) * da * 0.25 * r) * step(outer - mix(5.0, 10.0, 1.0 - step(0.5, mod(tn, 4.0))), r) * step(r, outer) * inField;
  float cut = max(max(max(arcs, side), max(ring, tick)), halo);
  float h = (pad * 0.085 - cut * 0.03) * uGeo.z;

  // the beams themselves are light: seen where the trail is, and all of them for a moment when one has been crossed
  float tr = texture(uTrail, vec2(vCss.x / uWin.x, 1.0 - vCss.y / uWin.y)).r;
  float seen = max(smoothstep(0.1, 0.7, tr), uHit.w);
  float wc = 0.8 + q.x * 0.0016;
  float core = exp(-q.y * q.y / (wc * wc));
  float wh = wc * 4.0 + 3.0;
  float haze = exp(-q.y * q.y / (wh * wh));
  float along = smoothstep(R * 0.12, R * 0.2, q.x) * smoothstep(reach + 1.0, reach - 6.0, q.x);
  // (a little dust drifting down each of them)
  float dust = 0.82 + 0.18 * sin(q.x * 0.045 - uTime * 2.6 + idx * 1.7);
  float beam = (core * 0.62 + haze * 0.13) * along * dust * seen;
  // a small bright spot where it lands on its stud
  beam += exp(-dPad * dPad / (padR * padR * 0.55)) * 0.62 * seen;
  // the one that was crossed: a light runs down it to the lens
  float mine = 1.0 - step(0.5, abs(idx - uHit.x));
  float wr = wc * 2.5 + 2.0;
  float bead = exp(-(q.x - uHit.y) * (q.x - uHit.y) / 900.0) * exp(-q.y * q.y / (wr * wr));
  beam += mine * uHit.z * (bead * 1.4 + core * along * 0.5);
  o = vec4(h, beam, pad * 0.3, 0.0) * clear * uGeo.w;
}
`;
// a soft spot of the pink light, added to what is there: a lamp that has come on, a signal running down a cable
const GLOW_FS = `${HEAD}
uniform float uGlow;
in vec2 vUv;
out vec4 o;
void main() {
  vec2 q = vUv * 2.0 - 1.0;
  float g = exp(-dot(q, q) * 4.5) - 0.0111;
  if (g <= 0.0) discard;
  o = vec4(0.0, g * uGlow, 0.0, 0.0);
}
`;

// Lines that have a world of their own: the surveyed streets of a town (in metres), the plan of a house, the frame round a
// picture. Each stretch is one square pulled out along it, as the night picture draws them (src/night/scope.js), and a
// camera says where that world lies on the screen. What a line does to the plaster goes by its class (0 to 7): it is cut
// into it or stands out of it (uCut, with a minus for a cut), and its plaster can be pink (uInk).
const TOWN_VS = `${HEAD}
uniform vec2 uView;     // the height buffer, in its own pixels
uniform float uPx;      // its pixels to a CSS pixel
uniform vec2 uShift;    // from the place the camera looks at to the place the lines are measured from (their own units)
uniform vec2 uAt;       // where on the screen the camera's place is drawn (CSS pixels)
uniform vec2 uRot;      // the cosine and sine of the turn
uniform float uZoom;    // CSS pixels to one of their units
uniform float uHalf[8]; // half the width of each class of line (CSS pixels)
uniform float uCut[8];
uniform float uInk[8];
in vec2 aCorner;
in vec4 aSeg;
in vec2 aInfo;
out vec2 vL;
out float vLen;
out float vHalf;
out vec2 vAmt;
out float vS;
out float vCls;
vec2 toScreen(vec2 p) {
  p += uShift;
  return (vec2(p.x * uRot.x - p.y * uRot.y, p.x * uRot.y + p.y * uRot.x) * uZoom + uAt) * uPx;
}
void main() {
  int c = int(aInfo.x + 0.5);
  vec2 a = toScreen(aSeg.xy);
  vec2 b = toScreen(aSeg.zw);
  vec2 d = b - a;
  float len = length(d);
  vec2 dir = len > 1e-5 ? d / len : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  float half_ = uHalf[c] * uPx;
  float reach = half_ + 1.5;
  float along = aCorner.x * 0.5 + 0.5;
  vec2 p = mix(a, b, along) + dir * aCorner.x * reach + nrm * aCorner.y * reach;
  vL = vec2(along * len + aCorner.x * reach, aCorner.y * reach);
  vLen = len;
  vHalf = half_;
  vAmt = vec2(uCut[c], uInk[c]);
  vS = aInfo.y;
  vCls = aInfo.x;
  vec2 clip = p / uView * 2.0 - 1.0;
  gl_Position = (abs(uCut[c]) + uInk[c] > 1e-4) ? vec4(clip.x, -clip.y, 0.0, 1.0) : vec4(2.0, 2.0, 0.0, 1.0);
}
`;
const TOWN_FS = `${HEAD}
uniform float uZoom;
uniform float uPx;
uniform vec3 uDash;  // the class that is drawn as dashes (-1: none), then the length of a dash and of a gap (CSS pixels)
uniform float uMode; // 0: how far out of the plaster; 1: how pink
in vec2 vL;
in float vLen;
in float vHalf;
in vec2 vAmt;
in float vS;
in float vCls;
out vec4 o;
void main() {
  float dx = max(max(-vL.x, vL.x - vLen), 0.0);
  float a = clamp(vHalf + 0.5 - length(vec2(dx, vL.y)), 0.0, 1.0);
  if (abs(vCls - uDash.x) < 0.5) a *= step(mod(vS * uZoom * uPx + clamp(vL.x, 0.0, vLen), (uDash.y + uDash.z) * uPx), uDash.y * uPx);
  if (a <= 0.004) discard;
  o = uMode < 0.5 ? vec4(vAmt.x * a, 0.0, 0.0, 0.0) : vec4(0.0, 0.0, vAmt.y * a, 0.0);
}
`;

const BLUR_FS = `${HEAD}
uniform sampler2D uT;
uniform vec2 uSize;
uniform vec2 uDir;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec4 s = texture(uT, uv) * 0.2270270;
  s += (texture(uT, uv + uDir * 1.3846154) + texture(uT, uv - uDir * 1.3846154)) * 0.3162162;
  s += (texture(uT, uv + uDir * 3.2307692) + texture(uT, uv - uDir * 3.2307692)) * 0.0702703;
  o = s;
}
`;

// the trail the cursor leaves: it fades with time and moves with the wall as the camera travels
const TRAIL_FS = `${HEAD}
uniform sampler2D uT;
uniform vec2 uSize;
uniform vec2 uShift;
uniform float uKeep;
uniform float uAspect;
uniform vec4 uBrush[${MAXB}];
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec2 from = uv + uShift;
  float inside = step(0.0, from.x) * step(from.x, 1.0) * step(0.0, from.y) * step(from.y, 1.0);
  float v = texture(uT, from).r * uKeep * inside;
  for (int i = 0; i < ${MAXB}; i++) {
    vec2 d = (uv - uBrush[i].xy) * vec2(uAspect, 1.0);
    v += exp(-dot(d, d) / max(uBrush[i].z * uBrush[i].z, 1e-6)) * uBrush[i].w;
  }
  o = vec4(min(v, 1.0), 0.0, 0.0, 1.0);
}
`;

const LIGHT_FS = `${HEAD}
uniform sampler2D uH;
uniform sampler2D uWide;
uniform sampler2D uTrail;
uniform sampler2D uNoise;
uniform sampler2D uRaw;
uniform vec2 uView;
uniform float uDpr;
uniform vec2 uCam;
uniform float uTime;
uniform vec3 uMouse;
uniform float uNight;
uniform float uBase;
uniform vec4 uWave[${MAXW}];
uniform vec4 uEdge;
uniform vec4 uLook;
uniform vec4 uWisp;
uniform vec4 uSense;
out vec4 o;

const vec3 PINK = vec3(0.894, 0.204, 0.541);
const vec3 WARM = vec3(1.0, 0.86, 0.62);

// what lies in the wall away from the drawings: rings, like the ripples of a signal, found only by the cursor
float hidden(vec2 w) {
  vec2 cell = floor(w / 820.0);
  float rnd = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
  vec2 c = (cell + 0.5) * 820.0 + (vec2(fract(rnd * 7.31), fract(rnd * 3.77)) - 0.5) * 360.0;
  float d = length(w - c);
  return (0.5 + 0.5 * cos(d * 0.21)) * smoothstep(270.0, 150.0, d) * smoothstep(6.0, 26.0, d) * 0.1 * (1.0 - uLook.x);
}
// radio waves: a ring that travels out from where it was sent and dies away
float waves(vec2 w, out float crest) {
  float h = 0.0;
  crest = 0.0;
  for (int i = 0; i < ${MAXW}; i++) {
    vec4 e = uWave[i];
    if (e.w <= 0.0) continue;
    float x = length(w - e.xy) - e.z;
    float env = exp(-x * x / 700.0) * e.w;
    h += env * cos(x * 0.21) * 0.06;
    crest += env;
  }
  return h;
}

// the preview's wall is the plaster of immersive-g.com, as measured from pictures of it: a neutral grey of about 0.75,
// cloudy, with a fine grain and short dark wisps (no long veins). The wisps are short pieces of the contour lines of two
// cloudy fields, kept only in small patches.
vec3 plaster(vec2 w, float mottle, float grain) {
  float cloud = texture(uNoise, w / 330.0 + 0.19).r;
  float da = abs(texture(uNoise, w / 430.0 + 0.61).r - 0.5);
  float db = abs(texture(uNoise, w / 370.0 + vec2(0.27, 0.83)).r - 0.46);
  float ka = smoothstep(0.49, 0.63, texture(uNoise, w / 230.0 + 0.11).r);
  float kb = smoothstep(0.5, 0.64, texture(uNoise, w / 190.0 + vec2(0.71, 0.35)).r);
  // (more of them in some parts of the wall than in others; each a thin dark core in a wider, fainter smudge)
  float some = smoothstep(0.3, 0.7, texture(uNoise, w / 1500.0 + 0.47).b);
  float core = max(smoothstep(uWisp.x, 0.0, da) * ka, smoothstep(uWisp.x, 0.0, db) * kb);
  float smudge = max(smoothstep(uWisp.x * 4.0, 0.0, da) * ka, smoothstep(uWisp.x * 4.0, 0.0, db) * kb);
  return vec3(0.772) * (1.0 + (mottle - 0.5) * uWisp.z + (cloud - 0.5) * uWisp.w + (grain - 0.5) * 0.03) - (core * 0.6 + smudge * 0.4) * uWisp.y * (0.5 + 0.5 * some);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = frag / uView;
  vec2 css = vec2(frag.x, uView.y - frag.y) / uDpr;
  vec2 world = css + uCam;
  vec2 px = 1.0 / uView;

  vec4 t = texture(uH, uv);
  vec4 wide = texture(uWide, uv);
  // the fourth channel is warm light on the old pages; on the preview's wall it carries a piece's own shading instead
  float warm = t.a * (1.0 - uLook.x);
  float wideWarm = wide.a * (1.0 - uLook.x);
  vec4 trailAt = texture(uTrail, uv);
  float trail = trailAt.r;
  // a piece that stands out of the wall whether or not anything has passed (only the detection preview fills this: see
  // "stand" above). With nothing there, up is the trail and everything is as it was.
  float stand = trailAt.g;
  float up = max(trail, stand);
  // the sculpture comes out of the wall where the trail is, with an edge that is not a clean circle
  float ragged = texture(uNoise, world / 420.0).r - 0.5;
  float show = mix(uBase, 1.0, smoothstep(0.12, 0.8, up + ragged * 0.22 * smoothstep(0.02, 0.3, up)));

  // the slope of the surface: the sculpture, plus the hidden rings and the radio waves
  float e = 1.35;
  float hx = texture(uH, uv + vec2(px.x * e, 0.0)).r - texture(uH, uv - vec2(px.x * e, 0.0)).r;
  float hy = texture(uH, uv + vec2(0.0, px.y * e)).r - texture(uH, uv - vec2(0.0, px.y * e)).r;
  float crest;
  float c0;
  float step_ = e / uDpr;
  float px0 = hidden(world + vec2(step_, 0.0)) * trail + waves(world + vec2(step_, 0.0), c0);
  float px1 = hidden(world - vec2(step_, 0.0)) * trail + waves(world - vec2(step_, 0.0), c0);
  float py0 = hidden(world + vec2(0.0, step_)) * trail + waves(world + vec2(0.0, step_), c0);
  float py1 = hidden(world - vec2(0.0, step_)) * trail + waves(world - vec2(0.0, step_), crest);
  float depth = mix(3.6, uLook.y, uLook.x) * uDpr;
  vec3 n = normalize(vec3(-(hx * show + (px0 - px1)) * depth, (hy * show - (py0 - py1)) * depth, 1.0));
  float h0 = t.r * show;

  // the stone: pale plaster, mottled, with a fine grain and the odd hairline
  float mottle = texture(uNoise, world / 1100.0).r;
  float grain = texture(uNoise, world / 190.0).g;
  float vein = smoothstep(mix(0.014, 0.0035, uLook.x), 0.0, abs(texture(uNoise, world / 1900.0 + 0.37).b - 0.5 + (texture(uNoise, world / 260.0).r - 0.5) * 0.02 * uLook.x));
  vec3 stone = mix(vec3(0.905, 0.898, 0.878), vec3(0.9, 0.9, 0.897), uLook.x) * (0.958 + mottle * 0.06 + (grain - 0.5) * mix(0.05, 0.028, uLook.x)) - vein * mix(0.018, 0.045, uLook.x);
  if (uLook.x > 0.5) stone = plaster(world, mottle, grain);
  float tint = t.b * smoothstep(0.0, 0.45, show);
  vec3 albedo = mix(stone, PINK * (0.9 + grain * 0.12), smoothstep(0.1, 0.7, tint));
  albedo *= 1.0 - smoothstep(0.6, 0.9, warm) * 0.3 * (1.0 - uNight);

  // daylight, raking from the top left, with the shadow each raised edge throws
  vec3 L = normalize(mix(vec3(-0.52, -0.66, 0.54), vec3(-0.46, -0.6, 0.7), uLook.x));
  float dif = max(dot(n, L), 0.0) / L.z;
  float shadow = 0.0;
  vec2 toLight = vec2(L.x, -L.y) * px * 4.2 * uDpr;
  for (int i = 1; i <= 4; i++) {
    float hi = texture(uH, uv + toLight * float(i)).r * show;
    shadow = max(shadow, smoothstep(0.02, 0.2, hi - h0 - float(i) * 0.05));
  }
  float ao = clamp(1.0 - (wide.r * show - h0) * 0.9, 0.55, 1.0);
  float day = (1.0 + (dif - 1.0) * mix(0.5, 0.62, uLook.x)) * (1.0 - shadow * mix(0.42, 0.3, uLook.x)) * mix(ao, 0.5 + 0.5 * ao, uLook.x);
  vec3 light = mix(mix(vec3(1.0, 0.995, 0.985), vec3(1.0), uLook.x) * day, vec3(0.15, 0.17, 0.235) * (0.4 + 0.6 * dif) * (1.0 - shadow * 0.3) * ao, uNight);

  // the lamp: the cursor, held a little way off the wall
  vec2 toM = uMouse.xy - css;
  float dm = length(toM);
  vec3 Lm = normalize(vec3(toM.x, toM.y, 120.0));
  float att = uMouse.z / (1.0 + dm * dm / 52000.0);
  float difM = max(dot(n, Lm), 0.0);
  float spec = pow(max(dot(reflect(-Lm, n), vec3(0.0, 0.0, 1.0)), 0.0), 28.0);
  vec3 lampOld = mix(vec3(1.0, 0.9, 0.94), vec3(1.0, 0.95, 0.86), uNight) * att * (difM * mix(0.2, 0.42, uNight) + spec * mix(0.1, 0.16, uNight));
  // on the preview's wall the lamp leaves bare plaster as it is: it only brightens what leans towards it and dims what leans away
  light += mix(lampOld, vec3(1.0, 0.96, 0.98) * att * (difM - Lm.z) * uLook.w, uLook.x);

  light += vec3(1.0) * pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 20.0) * 0.14 * (1.0 - uNight) * show;
  // a piece that came as a picture brings its own shading, which deepens as the piece comes out of the wall
  float baked = 1.0 - texture(uRaw, uv).a * show * uLook.x;
  vec3 col = albedo * light * baked;
  // the reveal carries a pink cast: strongest at its edge, where the sculpture is still coming out of the wall
  float rim = smoothstep(0.02, 0.28, trail) * (1.0 - smoothstep(0.28, 0.95, trail));
  // (on the preview's wall only where something is coming out of it: bare plaster keeps its own colour under the cursor, as
  // it does on immersive-g.com, instead of carrying a pink ring about with it)
  rim *= mix(1.0, smoothstep(0.0, 0.06, wide.r), uLook.x);
  // (a piece that stands is past coming out, so the cursor's edge leaves it alone; while one is rising, its own edge is flushed)
  rim = max(rim * (1.0 - stand), trailAt.b);
  col = mix(col, col * vec3(1.0, 0.82, 0.91) + PINK * 0.03, rim * mix(0.34, uLook.z, uLook.x) * (1.0 - uNight));
  col = mix(col, col * vec3(1.0, 0.955, 0.975), smoothstep(0.3, 1.0, trail) * mix(0.34, uLook.z * 0.5, uLook.x) * (1.0 - uNight));

  // light that is drawn: beams, and what they spill on the stone beside them; lit windows at night; the crest of a radio wave
  float gx = texture(uWide, uv + vec2(px.x * 9.0, 0.0)).g - texture(uWide, uv - vec2(px.x * 9.0, 0.0)).g;
  float gy = texture(uWide, uv + vec2(0.0, px.y * 9.0)).g - texture(uWide, uv - vec2(0.0, px.y * 9.0)).g;
  float rake = 0.75 + clamp(dot(n.xy, normalize(vec2(gx, -gy) + 1e-5)) * 2.4, -0.6, 1.2);
  col += PINK * (t.g * mix(0.55, 1.5, uNight) + wide.g * rake * mix(0.16, 1.05, uNight));
  col = mix(col, PINK * 1.05, clamp(t.g * 1.2, 0.0, 1.0) * mix(0.75, 0.2, uNight));
  // warm light at night: lit windows and lamps glow; what the street lamps and the headlights throw lights the stone it falls on
  float glow = smoothstep(0.5, 0.9, warm);
  float thrown = min(warm, 0.45) * (1.0 - glow) * 0.45 + wideWarm * 0.85;
  float difLamp = max(dot(n, normalize(vec3(0.0, -0.55, 0.62))), 0.0);
  col += albedo * WARM * thrown * (0.45 + 1.8 * difLamp) * 1.7 * uNight;
  col += WARM * glow * 0.62 * uNight;
  // (by day a radio wave is only a ripple in the plaster, unless uSense.x gives its crest a little of the pink)
  col = mix(col, col * vec3(1.0, 0.78, 0.9) + PINK * 0.05, clamp(crest * uSense.x, 0.0, 1.0) * (1.0 - uNight));
  col += PINK * crest * mix(0.0, 0.22, uNight);

  vec2 q = uv - 0.5;
  col *= 1.0 - dot(q, q) * mix(0.1, 0.5, uNight) * (1.0 - uEdge.a);
  // (a still picture fades to the page's own colour at its edges, so it sits on the page without a frame)
  vec2 m = min(uv, 1.0 - uv);
  col = mix(col, uEdge.rgb, uEdge.a * (1.0 - smoothstep(0.0, 0.08, min(m.x, m.y))));
  col += (fract(sin(dot(frag, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
  o = vec4(col, 1.0);
}
`;

// a small tiling noise picture, made once: r slow mottling, g fine grain, b a slow field whose mid line gives the hairlines
function noiseData(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const layer = (cells, seed) => {
    const g = new Float32Array(cells * cells);
    let a = seed;
    for (let i = 0; i < g.length; i++) {
      a = (a * 1664525 + 1013904223) >>> 0;
      g[i] = a / 4294967296;
    }
    return (x, y) => {
      const fx = (x / size) * cells;
      const fy = (y / size) * cells;
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const tx = fx - x0;
      const ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx);
      const sy = ty * ty * (3 - 2 * ty);
      const at = (i, j) => g[((j + cells) % cells) * cells + ((i + cells) % cells)];
      return (at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy;
    };
  };
  const r = [layer(4, 11), layer(9, 23), layer(21, 37)];
  const gr = [layer(64, 51), layer(128, 67)];
  const b = [layer(3, 81), layer(7, 97)];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      data[i] = 255 * (r[0](x, y) * 0.55 + r[1](x, y) * 0.3 + r[2](x, y) * 0.15);
      data[i + 1] = 255 * (gr[0](x, y) * 0.5 + gr[1](x, y) * 0.5);
      data[i + 2] = 255 * (b[0](x, y) * 0.65 + b[1](x, y) * 0.35);
      data[i + 3] = 255;
    }
  return data;
}

export function createRenderer(canvas, { quality = 1 } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const float = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader');
    return sh;
  };
  const program = (vs, fs) => {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, '');
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  };
  const fill = program(FILL_VS, FILL_FS);
  const line = program(LINE_VS, LINE_FS);
  const shape = program(SHAPE_VS, SHAPE_FS);
  const mesh = program(MESH_VS, MESH_FS);
  const solid = program(SOLID_VS, SOLID_FS);
  const relief = program(RELIEF_VS, RELIEF_FS);
  const stand = program(RECT_VS, STAND_FS);
  const fan = program(RECT_VS, FAN_FS);
  const glow = program(RECT_VS, GLOW_FS);
  const town = program(TOWN_VS, TOWN_FS);
  const blur = program(SCREEN_VS, BLUR_FS);
  const trailProg = program(SCREEN_VS, TRAIL_FS);
  const light = program(SCREEN_VS, LIGHT_FS);
  const sunProg = program(SUN_VS, SUN_FS);
  const colour = program(COLOUR_VS, COLOUR_FS);
  const lay = program(SCREEN_VS, LAY_FS);

  const tri = gl.createVertexArray();
  gl.bindVertexArray(tri);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  for (const pr of [blur, trailProg, light, lay]) gl.bindAttribLocation(pr.p, 0, 'aPos');
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const reliefQuad = gl.createVertexArray();
  gl.bindVertexArray(reliefQuad);
  const reliefCorner = gl.getAttribLocation(relief.p, 'aCorner');
  gl.enableVertexAttribArray(reliefCorner);
  gl.vertexAttribPointer(reliefCorner, 2, gl.FLOAT, false, 0, 0);
  // (and one square for each of the programs that draw a rectangle given in CSS pixels)
  const rectQuad = (prog) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    const loc = gl.getAttribLocation(prog.p, 'aCorner');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    return vao;
  };
  const standQuad = rectQuad(stand);
  const fanQuad = rectQuad(fan);
  const glowQuad = rectQuad(glow);
  gl.bindVertexArray(null);

  const texture = (w, h, kind) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (kind === 'height') gl.texImage2D(gl.TEXTURE_2D, 0, float ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const target = (w, h, kind) => {
    const tex = texture(w, h, kind);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h };
  };
  const noise = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, noise);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseData());
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  gl.disable(gl.DEPTH_TEST);
  const f = { w: 1, h: 1, dpr: 1, px: 1 };
  let raw, soft, softB, wide, wideB, trailA, trailB, depthBuf;
  const free = (t) => t && (gl.deleteTexture(t.tex), gl.deleteFramebuffer(t.fb));

  function resize(w, h, dpr) {
    const pw = Math.max(2, Math.round(w * dpr));
    const ph = Math.max(2, Math.round(h * dpr));
    if (canvas.width === pw && canvas.height === ph && raw) return;
    canvas.width = pw;
    canvas.height = ph;
    f.w = w;
    f.h = h;
    f.dpr = dpr;
    // the height buffer can be coarser than the screen (it is blurred anyway); the lighting is always at full sharpness
    f.px = dpr * quality;
    const bw = Math.max(2, Math.round(w * f.px));
    const bh = Math.max(2, Math.round(h * f.px));
    for (const t of [raw, soft, softB, wide, wideB, trailA, trailB]) free(t);
    raw = target(bw, bh, 'height');
    // solids are joined by a depth buffer that holds the height: the higher surface wins, and brings its colour with it
    if (depthBuf) gl.deleteRenderbuffer(depthBuf);
    depthBuf = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depthBuf);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, bw, bh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, raw.fb);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthBuf);
    soft = target(bw, bh, 'height');
    softB = target(bw, bh, 'height');
    wide = target(Math.ceil(bw / 4), Math.ceil(bh / 4), 'height');
    wideB = target(Math.ceil(bw / 4), Math.ceil(bh / 4), 'height');
    // (kept in half floats where they can be drawn to, so its faint outer edge fades without steps)
    trailA = target(Math.ceil(w / 4), Math.ceil(h / 4), 'height');
    trailB = target(Math.ceil(w / 4), Math.ceil(h / 4), 'height');
  }

  function addPlate(d) {
    const layers = d.layers.map((l) => {
      const out = { fills: null, nFill: 0, lines: null, nLine: 0, light: !!l.light };
      if (l.fills.length) {
        out.fills = gl.createVertexArray();
        gl.bindVertexArray(out.fills);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, l.fills, gl.STATIC_DRAW);
        const sz = FILL_STRIDE * 4;
        const at = (name, size, offset) => {
          const loc = gl.getAttribLocation(fill.p, name);
          if (loc < 0) return;
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, size, gl.FLOAT, false, sz, offset * 4);
        };
        at('aPos', 2, 0);
        at('aStyle', 3, 2); // colour alpha group
        at('aZ', 1, 5);
        out.nFill = l.fills.length / FILL_STRIDE;
      }
      if (l.shapes && l.shapes.length) {
        out.shapes = gl.createVertexArray();
        gl.bindVertexArray(out.shapes);
        gl.bindBuffer(gl.ARRAY_BUFFER, quad);
        const c = gl.getAttribLocation(shape.p, 'aCorner');
        gl.enableVertexAttribArray(c);
        gl.vertexAttribPointer(c, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, l.shapes, gl.STATIC_DRAW);
        ['aA', 'aB', 'aC'].forEach((name, i) => {
          const loc = gl.getAttribLocation(shape.p, name);
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, SHAPE_STRIDE * 4, i * 16);
          gl.vertexAttribDivisor(loc, 1);
        });
        out.nShape = l.shapes.length / SHAPE_STRIDE;
      }
      if (l.lines.length) {
        out.lines = gl.createVertexArray();
        gl.bindVertexArray(out.lines);
        gl.bindBuffer(gl.ARRAY_BUFFER, quad);
        const c = gl.getAttribLocation(line.p, 'aCorner');
        gl.enableVertexAttribArray(c);
        gl.vertexAttribPointer(c, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, l.lines, gl.STATIC_DRAW);
        const sz = LINE_STRIDE * 4;
        const at = (name, size, offset) => {
          const loc = gl.getAttribLocation(line.p, name);
          if (loc < 0) return;
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, size, gl.FLOAT, false, sz, offset * 4);
          gl.vertexAttribDivisor(loc, 1);
        };
        at('aP', 4, 0); // x0 y0 x1 y1
        at('aS', 3, 4); // width colour alpha
        at('aDash', 2, 7);
        at('aG', 1, 9);
        at('aT', 2, 10);
        at('aRun', 1, 12);
        at('aRidge', 1, 13);
        out.nLine = l.lines.length / LINE_STRIDE;
      }
      return out;
    });
    gl.bindVertexArray(null);
    return { layers };
  }

  // start a frame: everything drawn after this goes into the height buffer
  function begin() {
    inColour.length = 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, raw.fb);
    gl.viewport(0, 0, raw.w, raw.h);
    gl.clearColor(0, 0, 0, 0);
    gl.depthMask(true);
    gl.clearDepth(0.125);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  // x, y: where the drawing's own (0, 0) is on screen in CSS pixels; scale: CSS pixels per drawing unit
  function drawPlate(handle, x, y, scale, st, widthScale = 1) {
    const use = (prog, pass_) => {
      gl.useProgram(prog.p);
      gl.uniform2f(prog.u.uView, raw.w, raw.h);
      gl.uniform1f(prog.u.uPx, f.px);
      gl.uniform2f(prog.u.uOrigin, x, y);
      gl.uniform1f(prog.u.uScale, scale);
      gl.uniform1fv(prog.u.uRev, st.rev);
      gl.uniform4fv(prog.u.uXf, st.xf);
      gl.uniform2fv(prog.u.uPiv, st.piv);
      gl.uniform1fv(prog.u.uAl, st.al);
      gl.uniform1f(prog.u.uPass, pass_);
    };
    for (const l of handle.layers) {
      // solids: whatever stands highest wins
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.GREATER);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      if (l.fills) {
        use(fill, 0);
        gl.bindVertexArray(l.fills);
        gl.drawArrays(gl.TRIANGLES, 0, l.nFill);
      }
      if (l.shapes) {
        use(shape, 0);
        gl.bindVertexArray(l.shapes);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.nShape);
      }
      if (l.lines) {
        use(line, 0);
        gl.uniform1f(line.u.uWidth, widthScale);
        gl.bindVertexArray(l.lines);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.nLine);
      }
      // details and light: added to what is there
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      if (l.shapes) {
        gl.colorMask(true, false, false, false);
        use(shape, 1);
        gl.bindVertexArray(l.shapes);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.nShape);
      }
      if (l.lines) {
        gl.colorMask(true, true, false, false);
        use(line, 1);
        gl.uniform1f(line.u.uWidth, widthScale);
        gl.bindVertexArray(l.lines);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.nLine);
      }
      if (l.fills) {
        gl.colorMask(false, false, false, true);
        use(fill, 1);
        gl.bindVertexArray(l.fills);
        gl.drawArrays(gl.TRIANGLES, 0, l.nFill);
      }
      gl.colorMask(true, true, true, true);
    }
    gl.depthMask(true);
    gl.bindVertexArray(null);
  }

  function addMesh(data) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(mesh.p, 'aV');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return { vao, buf, n: data.length / 4 };
  }
  function freeMesh(handle) {
    gl.deleteVertexArray(handle.vao);
    gl.deleteBuffer(handle.buf);
  }
  // relief: how much of the mesh's true depth is kept (a bas-relief is a flattened thing)
  // lift: on the preview's wall, how much paler than the bare wall its plaster is (the pieces that come as pictures are)
  // gate: 1 if the mesh is to come out of the wall with the trail alone (see its shader); 0 leaves that to the light pass
  function drawMesh(handle, x, y, scale, relief = 0.012, lift = 0, gate = 0) {
    gl.useProgram(mesh.p);
    gl.uniform2f(mesh.u.uView, raw.w, raw.h);
    gl.uniform1f(mesh.u.uPx, f.px);
    gl.uniform2f(mesh.u.uOrigin, x, y);
    gl.uniform1f(mesh.u.uScale, scale);
    gl.uniform1f(mesh.u.uRelief, relief);
    gl.uniform1f(mesh.u.uLift, lift);
    gl.uniform1f(mesh.u.uGate, gate);
    // (the trail as the frame before left it)
    bind(mesh, 'uTrail', 0, trailA.tex);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.GREATER);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(handle.vao);
    gl.drawArrays(gl.TRIANGLES, 0, handle.n);
    gl.bindVertexArray(null);
  }

  // A model that turns. m is what src/art/model.js unpacks: { pos: Int16Array (x, y, z a corner), nor: Int8Array (four a
  // corner: its normal in two, how much of the sky it sees, and nothing), idx: Uint32Array (three a triangle), ext: what
  // 32767 stands for in pos }.
  function addSolid(m) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const feed = (data, name, size, type) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(solid.p, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, type, true, 0, 0);
      return buf;
    };
    const bufs = [feed(m.pos, 'aPos', 3, gl.SHORT), feed(m.nor, 'aOct', 4, gl.BYTE)];
    const idx = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
    // (the same buffers, read by the colour pass's two programs: GSH3 models only, which have materials)
    const also = (prog) => {
      const v = gl.createVertexArray();
      gl.bindVertexArray(v);
      for (const [buf, name, size, type] of [[bufs[0], 'aPos', 3, gl.SHORT], [bufs[1], 'aOct', 4, gl.BYTE]]) {
        const loc = gl.getAttribLocation(prog.p, name);
        if (loc < 0) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, type, true, 0, 0);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx);
      return v;
    };
    const coloured = m.nor.some((v, i) => i % 4 === 3 && v !== 0);
    const vSun = coloured ? also(sunProg) : null;
    const vCol = coloured ? also(colour) : null;
    gl.bindVertexArray(null);
    return { vao, vSun, vCol, coloured, bufs: [...bufs, idx], n: m.idx.length, ext: m.ext, shadow: null };
  }
  function freeSolid(handle) {
    gl.deleteVertexArray(handle.vao);
    if (handle.vSun) gl.deleteVertexArray(handle.vSun);
    if (handle.vCol) gl.deleteVertexArray(handle.vCol);
    if (handle.shadow) (gl.deleteTexture(handle.shadow.tex), gl.deleteFramebuffer(handle.shadow.fb));
    handle.bufs.forEach((b) => gl.deleteBuffer(b));
  }
  // Draw it after the lines and before any light (a glow, a field): it is joined to what is there by height.
  //   focus    the place the eye looks at, in the model's own space; x, y: where that place falls on the screen, in CSS
  //            pixels; scale: CSS pixels to one of the model's units there
  //   turn     nine numbers, a row at a time: its own space to the screen's (x right, y down, z out of the wall)
  //   deep     how much further out of the wall a place stands for each unit it is nearer the eye; mid: how far out the
  //            place looked at stands
  //   lens     the perspective: 1 over how far the eye is from the place looked at, in units (0: none)
  //   cut      [x, z, side, side]: what stands in the way is cut down to a low wall, along two of the model's own
  //            lines (one at that x, one at that z; for each, +1 cuts what is further along, -1 what is less, 0
  //            nothing); sink: how much of the cut there is (0 to 1); kerb: how high over the ground it leaves things
  //   shade    how strong its own shading is; back: how much darker what is turned from the eye is; lift: how much paler
  //            than the bare wall its plaster is; air: how much darker a place is that sees little of the sky
  //   spot     [x, y, z, reach] in its own space: what is within reach of that place is pink (pink: how pink, 0 to 1)
  //   ground   how high the model's ground is, in its own units; wash: how much of the pink the ground itself takes
  //   frame    [left, top, right, bottom] in CSS pixels: a window it is seen through, outside which it goes back into
  //            the plaster; hold: how much the window counts (0 to 1); edge: how wide its soft edge is; corner: how round
  //   room     { handle, x, y, w, h, much }: a relief (addRelief) drawn this frame in front of the model, where it hangs,
  //            and how much room the model makes for it (0 to 1): there the model goes back into the plaster
  function drawSolid(
    handle,
    { x, y, scale, turn, focus = [0, 0, 0], deep = 0.62, mid = 0.8, lens = 0, sink = 0, cut = null, kerb = 0.01, shade = 0.44, back = 0.12, lift = 0, air = 0.7, spot = null, pink = 1, ground = 0, wash = 0.3, frame = null, hold = 0, edge = 64, corner = 36, room = null, colour = 0 },
  ) {
    // (colour: how much of the house in colour is laid over it, after the wall is lit: see end)
    if (colour > 0.002 && handle.coloured && frame) inColour.push({ handle, x, y, scale, turn, focus, lens, spot, pink, frame, edge, corner, room, colour });
    gl.useProgram(solid.p);
    // (a sampler must always have a picture to read, used or not: the wall's grain stands in when no room is wanted)
    bind(solid, 'uRoomForm', 0, room ? room.handle.form : noise);
    gl.uniform4f(solid.u.uRoom, room ? room.x : 0, room ? room.y : 0, room ? room.w : 1, room ? room.h : 1);
    gl.uniform1f(solid.u.uRoomFor, room ? room.much : 0);
    gl.uniform2f(solid.u.uView, raw.w, raw.h);
    gl.uniform1f(solid.u.uPx, f.px);
    gl.uniform2f(solid.u.uOrigin, x, y);
    gl.uniform1f(solid.u.uScale, scale);
    gl.uniform1f(solid.u.uExt, handle.ext);
    gl.uniformMatrix3fv(solid.u.uTurn, true, turn);
    gl.uniform3f(solid.u.uFocus, focus[0], focus[1], focus[2]);
    gl.uniform3f(solid.u.uDeep, deep, mid, lens);
    gl.uniform4f(solid.u.uSink, 0, cut ? sink : 0, ground, kerb);
    gl.uniform4fv(solid.u.uCut, cut || [0, 0, 0, 0]);
    gl.uniform4f(solid.u.uShade, shade, lift, back, pink);
    gl.uniform4fv(solid.u.uSpot, spot || [0, 0, 0, 0]);
    gl.uniform3f(solid.u.uFloor, ground, wash, air);
    gl.uniform4fv(solid.u.uFrame, frame || [0, 0, 0, 0]);
    gl.uniform3f(solid.u.uEdge, edge, frame ? hold : 0, corner);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.GREATER);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(handle.vao);
    gl.drawElements(gl.TRIANGLES, handle.n, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
  }

  // shade and form: two decoded pictures (an ImageBitmap or an <img>). Only the grey of the first is kept.
  function addRelief(shade, form) {
    const make = (src, inner, format) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, inner, format, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    return { shade: make(shade, gl.R8, gl.RED), form: make(form, gl.RGB8, gl.RGB) };
  }
  // x, y, w, h: where it hangs, in CSS pixels. Draw these before any mesh: a mesh is then joined to them by height.
  //   amp      how far the piece stands out of the wall
  //   detail   how much of its fine shading is also cut into the surface, for the lamp to find
  //   gamma, strength   the picture's shading, eased: 1 and 1 leave it as it was made
  function drawRelief(handle, x, y, w, h, { amp = 1, detail = 0.15, gamma = 1, strength = 1 } = {}) {
    gl.useProgram(relief.p);
    gl.uniform2f(relief.u.uView, raw.w, raw.h);
    gl.uniform1f(relief.u.uPx, f.px);
    gl.uniform4f(relief.u.uRect, x, y, w, h);
    gl.uniform4f(relief.u.uAmp, amp, detail, gamma, strength);
    bind(relief, 'uShade', 0, handle.shade);
    bind(relief, 'uForm', 1, handle.form);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.ALWAYS);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(reliefQuad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }

  // what is added to the height buffer on top of what is there (a field, a glow): it joins nothing by height
  const adding = (prog, vao, x, y, w, h, alsoHeight) => {
    gl.useProgram(prog.p);
    gl.uniform2f(prog.u.uWin, f.w, f.h);
    gl.uniform4f(prog.u.uRect, x, y, w, h);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.colorMask(alsoHeight, true, alsoHeight, false);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  };
  // A sensor's field, drawn after the piece it comes out of and before any mesh.
  //   handle, piece   that piece's relief and the square it hangs in ([x, y, w, h], CSS pixels)
  //   box             the part of the screen the field can reach ([x, y, w, h]): only that much is drawn
  //   at: [x, y, the way the middle beam points, half the spread]   geo: [reach, beams, depth of cut, how much of it there is]
  //   hit: [the beam crossed, how far along it the light is, its brightness, how brightly all of them show]
  function drawFan(handle, piece, box, at, geo, hit, time) {
    gl.useProgram(fan.p);
    gl.uniform4fv(fan.u.uPiece, piece);
    gl.uniform4fv(fan.u.uFan, at);
    gl.uniform4f(fan.u.uGeo, geo[0], geo[1], geo[2], geo[3] ?? 1);
    gl.uniform4fv(fan.u.uHit, hit);
    gl.uniform1f(fan.u.uTime, time);
    bind(fan, 'uForm', 0, handle.form);
    // (the trail as it was left by the frame before: near enough, and the only one there is while this frame is drawn)
    bind(fan, 'uTrail', 1, trailA.tex);
    adding(fan, fanQuad, box[0], box[1], box[2], box[3], true);
  }
  // a soft spot of pink light: x, y its middle and r how far it reaches, in CSS pixels
  function drawGlow(x, y, r, strength) {
    if (strength <= 0.002) return;
    gl.useProgram(glow.p);
    gl.uniform1f(glow.u.uGlow, strength);
    adding(glow, glowQuad, x - r, y - r, r * 2, r * 2, false);
  }

  // A run of lines in a world of its own (see TOWN_VS): six numbers a stretch: where it starts, where it ends, its class
  // (0 to 7), and how far along its own line it starts.
  function addLines(data) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    const corner = gl.getAttribLocation(town.p, 'aCorner');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const seg = gl.getAttribLocation(town.p, 'aSeg');
    gl.enableVertexAttribArray(seg);
    gl.vertexAttribPointer(seg, 4, gl.FLOAT, false, 24, 0);
    gl.vertexAttribDivisor(seg, 1);
    const info = gl.getAttribLocation(town.p, 'aInfo');
    gl.enableVertexAttribArray(info);
    gl.vertexAttribPointer(info, 2, gl.FLOAT, false, 24, 16);
    gl.vertexAttribDivisor(info, 1);
    gl.bindVertexArray(null);
    return { vao, buf, n: data.length / 6 };
  }
  function freeLines(h) {
    if (!h) return;
    gl.deleteVertexArray(h.vao);
    gl.deleteBuffer(h.buf);
  }
  const eight = new Float32Array(8);
  const none = new Float32Array(8);
  // Draw them after the pieces and before any mesh.
  //   cam    { fx, fy: the place in their world the camera looks at; ax, ay: where on the screen that place is drawn (CSS
  //            pixels); z: CSS pixels to one of their units; cos, sin: the turn (1 and 0 if left out) }
  //   o      { half: half the width of each class (CSS pixels); cut: how far each stands out of the plaster, or with a minus
  //            is cut into it (0 leaves the class out, unless it has ink); ink: how pink each class's plaster is; origin:
  //            the place the lines are measured from; dash: [class, dash, gap] for one class drawn as dashes }
  // Where two lines cross, the higher ridge or the deeper cut is kept, so a crossing is no deeper than the lines in it. A
  // height buffer that cannot hold a cut (no half floats) shows cuts as low ridges instead.
  function drawLines(h, cam, o) {
    if (!h || !h.n) return;
    gl.useProgram(town.p);
    gl.uniform2f(town.u.uView, raw.w, raw.h);
    gl.uniform1f(town.u.uPx, f.px);
    const origin = o.origin || [0, 0];
    gl.uniform2f(town.u.uShift, origin[0] - cam.fx, origin[1] - cam.fy);
    gl.uniform2f(town.u.uAt, cam.ax, cam.ay);
    gl.uniform2f(town.u.uRot, cam.cos ?? 1, cam.sin ?? 0);
    gl.uniform1f(town.u.uZoom, cam.z);
    eight.fill(0);
    eight.set(o.half.slice(0, 8));
    gl.uniform1fv(town.u.uHalf, eight);
    gl.uniform3fv(town.u.uDash, o.dash || [-1, 1, 1]);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.bindVertexArray(h.vao);
    const cut = o.cut || [];
    const ink = o.ink || [];
    const go = (values, inks, mode, equation) => {
      gl.uniform1fv(town.u.uCut, values);
      gl.uniform1fv(town.u.uInk, inks);
      gl.uniform1f(town.u.uMode, mode);
      gl.blendEquation(equation);
      gl.colorMask(mode === 0, false, mode === 1, false);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, h.n);
    };
    if (cut.some((v) => v > 0)) {
      eight.fill(0);
      cut.slice(0, 8).forEach((v, i) => (eight[i] = Math.max(v, 0)));
      go(eight, none, 0, gl.MAX);
    }
    if (cut.some((v) => v < 0)) {
      eight.fill(0);
      cut.slice(0, 8).forEach((v, i) => (eight[i] = float ? Math.min(v, 0) : Math.max(-v, 0) * 0.6));
      go(eight, none, 0, float ? gl.MIN : gl.MAX);
    }
    if (ink.some((v) => v > 0)) {
      eight.fill(0);
      eight.set(ink.slice(0, 8));
      go(none, eight, 1, gl.MAX);
    }
    gl.blendEquation(gl.FUNC_ADD);
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }
  // a form that is whole (see "stand"): for making a part of the wall give up whatever is drawn in it, lines included, as
  // a piece that came as a picture is made to stand
  const whole = (() => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255]));
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return { form: t };
  })();

  const pass = (prog, to, w, h) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to);
    gl.viewport(0, 0, w, h);
    gl.useProgram(prog.p);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(tri);
  };
  const bind = (prog, name, unit, tex) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(prog.u[name], unit);
  };
  const blurPass = (from, to, dx, dy) => {
    pass(blur, to.fb, to.w, to.h);
    bind(blur, 'uT', 0, from.tex);
    gl.uniform2f(blur.u.uSize, to.w, to.h);
    gl.uniform2f(blur.u.uDir, dx / from.w, dy / from.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const brushes = new Float32Array(MAXB * 4);
  const waveData = new Float32Array(MAXW * 4);

  // finish the frame: round the edges, move the trail on, light the wall.
  // o: { camX, camY, time, dt, night, base, mouse: [x, y, strength], shift: [dx, dy] (how far the wall moved, CSS px),
  //      brushes: [[x, y, radius, amount] ...] (CSS px), waves: [[worldX, worldY, radius, strength] ...],
  //      fade: how long the trail takes to die away, in seconds (to about a third; 1.9 if it is left out),
  //      stands: [{ handle, x, y, w, h, rise, flush, mid } ...] the reliefs that stand out of the wall whatever the trail
  //              says: where each hangs (CSS px), how far it has risen (0 to 1), how strongly its rising edge is flushed
  //              pink, and the middle it rises from ([x, y] as parts of its square; the middle of the square if left out),
  //      sense: [how pink the crest of a radio wave is by day, 0, 0, 0] }
  // —— the house in colour ——
  const inColour = [];
  // the sun: where it is, from the model's own middle (high, from the front left), and the shadow map's size
  const SUN = (() => {
    const l = [-0.42, 1.0, 0.55];
    const k = Math.hypot(...l);
    return l.map((v) => v / k);
  })();
  const SHADOW = 2048;
  // the materials (tools/bake-house.py MATS), as sRGB; turned to light (linear) here
  const MATERIALS = [
    [236, 229, 216], [241, 236, 226], [168, 122, 80], [206, 204, 198], [232, 235, 236], [150, 148, 142],
    [182, 172, 156], [92, 128, 66], [104, 70, 46], [118, 120, 124], [46, 48, 52], [214, 207, 194],
    [62, 64, 68], [92, 108, 124], [236, 228, 212], [156, 112, 74], [214, 208, 198], [244, 244, 240],
    [70, 108, 54], [196, 194, 190], [84, 62, 44], [112, 124, 112],
  ];
  const matLinear = new Float32Array(24 * 3);
  MATERIALS.forEach((c, i) => c.forEach((v, k) => (matLinear[i * 3 + k] = Math.pow(v / 255, 2.2))));
  // the sun's matrix: the model seen straight along the light, everything within 1.5 of its middle
  const sunMatrix = (() => {
    const f = SUN.map((v) => -v); // the way the light goes
    let r = [f[1], -f[0], 0]; // f x (0, 0, 1)
    const rk = Math.hypot(...r);
    r = r.map((v) => v / rk);
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const R = 1.5;
    // (column-major, for uniformMatrix4fv: x along r, y along u, depth along f, from -R to R)
    return new Float32Array([
      r[0] / R, u[0] / R, f[0] / R, 0,
      r[1] / R, u[1] / R, f[1] / R, 0,
      r[2] / R, u[2] / R, f[2] / R, 0,
      0, 0, 0, 1,
    ]);
  })();
  function shadowOf(handle) {
    if (handle.shadow) return handle.shadow;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.clearDepth(1);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.colorMask(false, false, false, false);
    gl.useProgram(sunProg.p);
    gl.uniformMatrix4fv(sunProg.u.uSun, false, sunMatrix);
    gl.uniform1f(sunProg.u.uExt, handle.ext);
    gl.bindVertexArray(handle.vSun);
    gl.drawElements(gl.TRIANGLES, handle.n, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
    gl.colorMask(true, true, true, true);
    gl.disable(gl.DEPTH_TEST);
    handle.shadow = { tex, fb };
    return handle.shadow;
  }
  // the multisampled picture the house in colour is drawn into, and the plain one it is resolved into
  let pic = null;
  function picture(w, h) {
    if (pic && pic.w === w && pic.h === h) return pic;
    if (pic) {
      gl.deleteRenderbuffer(pic.ms);
      gl.deleteRenderbuffer(pic.msDepth);
      gl.deleteFramebuffer(pic.msFb);
      free(pic.out);
    }
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
    const ms = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, ms);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, w, h);
    const msDepth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, msDepth);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
    const msFb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, msFb);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ms);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msDepth);
    pic = { w, h, ms, msDepth, msFb, out: target(w, h, 'plain') };
    return pic;
  }
  function drawColour(c) {
    const sh = shadowOf(c.handle);
    const W = canvas.width;
    const H = canvas.height;
    const pc = picture(W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pc.msFb);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.clearDepth(1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.GREATER);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.useProgram(colour.p);
    const u = colour.u;
    gl.uniform2f(u.uView, W, H);
    gl.uniform1f(u.uPx, f.dpr);
    gl.uniform2f(u.uOrigin, c.x, c.y);
    gl.uniform1f(u.uScale, c.scale);
    gl.uniform1f(u.uExt, c.handle.ext);
    gl.uniformMatrix3fv(u.uTurn, true, c.turn);
    gl.uniform3f(u.uFocus, c.focus[0], c.focus[1], c.focus[2]);
    gl.uniform1f(u.uLens, c.lens);
    gl.uniformMatrix4fv(u.uSun, false, sunMatrix);
    gl.uniform3fv(u.uCol, matLinear);
    gl.uniform3f(u.uL, SUN[0], SUN[1], SUN[2]);
    gl.uniform1f(u.uShadowPx, 1 / SHADOW);
    gl.uniform4fv(u.uSpot, c.spot || [0, 0, 0, 0]);
    gl.uniform1f(u.uPink, c.pink);
    gl.uniform3f(u.uPinkCol, 0.78, 0.04, 0.24);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sh.tex);
    gl.uniform1i(u.uShadow, 0);
    gl.bindVertexArray(c.handle.vCol);
    gl.drawElements(gl.TRIANGLES, c.handle.n, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    // resolve, then lay it on the screen
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, pc.msFb);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, pc.out.fb);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    pass(lay, null, W, H);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    bind(lay, 'uPic', 0, pc.out.tex);
    bind(lay, 'uRoomForm', 1, c.room ? c.room.handle.form : noise);
    gl.uniform2f(lay.u.uView, W, H);
    gl.uniform1f(lay.u.uDpr, f.dpr);
    gl.uniform4fv(lay.u.uFrame, c.frame);
    gl.uniform3f(lay.u.uEdge, c.edge, 1, c.corner);
    gl.uniform1f(lay.u.uAlpha, c.colour);
    gl.uniform4f(lay.u.uRoom, c.room ? c.room.x : 0, c.room ? c.room.y : 0, c.room ? c.room.w : 1, c.room ? c.room.h : 1);
    gl.uniform1f(lay.u.uRoomFor, c.room ? c.room.much : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
  }

  function end(o) {
    const b = 0.6 * f.px;
    blurPass(raw, softB, b, 0);
    blurPass(softB, soft, 0, b);
    blurPass(soft, wideB, 2.2, 0);
    blurPass(wideB, wide, 0, 2.2);
    blurPass(wide, wideB, 2.2, 0);
    blurPass(wideB, wide, 0, 2.2);

    pass(trailProg, trailB.fb, trailB.w, trailB.h);
    bind(trailProg, 'uT', 0, trailA.tex);
    gl.uniform2f(trailProg.u.uSize, trailB.w, trailB.h);
    gl.uniform2f(trailProg.u.uShift, o.shift[0] / f.w, -o.shift[1] / f.h);
    gl.uniform1f(trailProg.u.uKeep, Math.exp(-o.dt / (o.fade || 1.9)));
    gl.uniform1f(trailProg.u.uAspect, f.w / f.h);
    brushes.fill(0);
    o.brushes.slice(0, MAXB).forEach((br, i) => brushes.set([br[0] / f.w, 1 - br[1] / f.h, br[2] / f.h, br[3]], i * 4));
    gl.uniform4fv(trailProg.u.uBrush, brushes);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // the pieces that stand: stamped afresh every frame into the two channels the trail itself leaves empty
    if (o.stands && o.stands.length) {
      gl.useProgram(stand.p);
      gl.uniform2f(stand.u.uWin, f.w, f.h);
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.MAX);
      gl.colorMask(false, true, true, false);
      gl.bindVertexArray(standQuad);
      for (const s of o.stands) {
        gl.uniform4f(stand.u.uRect, s.x, s.y, s.w, s.h);
        gl.uniform4f(stand.u.uRise, s.rise, s.flush || 0, s.mid ? s.mid[0] : 0.5, s.mid ? s.mid[1] : 0.5);
        bind(stand, 'uForm', 0, s.handle.form);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.blendEquation(gl.FUNC_ADD);
      gl.disable(gl.BLEND);
      gl.colorMask(true, true, true, true);
    }
    [trailA, trailB] = [trailB, trailA];

    pass(light, null, canvas.width, canvas.height);
    bind(light, 'uH', 0, soft.tex);
    bind(light, 'uWide', 1, wide.tex);
    bind(light, 'uTrail', 2, trailA.tex);
    bind(light, 'uNoise', 3, noise);
    bind(light, 'uRaw', 4, raw.tex);
    gl.uniform2f(light.u.uView, canvas.width, canvas.height);
    gl.uniform1f(light.u.uDpr, f.dpr);
    gl.uniform2f(light.u.uCam, o.camX, o.camY);
    gl.uniform1f(light.u.uTime, o.time);
    gl.uniform3f(light.u.uMouse, o.mouse[0], o.mouse[1], o.mouse[2]);
    gl.uniform1f(light.u.uNight, o.night);
    gl.uniform1f(light.u.uBase, o.base);
    gl.uniform4fv(light.u.uEdge, o.edge || [0, 0, 0, 0]);
    // look: [1 = the preview's stone (neutral, soft), depth of the relief, how pink the reveal is, how strong the lamp is]
    gl.uniform4fv(light.u.uLook, o.look || [0, 0, 0, 0]);
    // wisp: [how wide the wisps are, how dark, how strong the slow mottling is, how strong the clouds are]
    gl.uniform4fv(light.u.uWisp, o.wisp || [0.01, 0.038, 0.045, 0.048]);
    gl.uniform4fv(light.u.uSense, o.sense || [0, 0, 0, 0]);
    waveData.fill(0);
    o.waves.slice(0, MAXW).forEach((w, i) => waveData.set(w, i * 4));
    gl.uniform4fv(light.u.uWave, waveData);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    for (const c of inColour) drawColour(c);
  }

  return { gl, addPlate, addMesh, freeMesh, addSolid, freeSolid, addRelief, addLines, freeLines, whole, resize, begin, drawPlate, drawMesh, drawSolid, drawRelief, drawFan, drawGlow, drawLines, end, frame: f, float };
}

// the living state of one drawing on the wall
export function plateState() {
  const st = { rev: new Float32Array(MAXG), xf: new Float32Array(MAXG * 4), piv: new Float32Array(MAXG * 2), al: new Float32Array(MAXG).fill(1) };
  for (let g = 0; g < MAXG; g++) st.xf[g * 4 + 3] = 1;
  return st;
}
