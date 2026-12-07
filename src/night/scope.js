// The night camera's picture (night.html). Everything on that page is drawn here, in plain WebGL2 with no library: one black
// picture read in the brand's pink, the way a heat camera reads warmth. Nothing in it has a colour of its own. Each thing
// is only so warm, from 0 to 1, and the last pass turns warmth into colour: black, plum, magenta, the brand's pink, white.
//
//   the town     every surveyed road, railway and river round Newcastle (public/night/newcastle.json, made from
//                OpenStreetMap by tools/bake-streets.mjs), each stretch drawn as a thin line a pixel or two wide
//   hot lines    a signal, a route: a line with a head that travels along it, bright behind the head and faint ahead
//   pictures     a photograph or a render, read by its brightness alone and laid in the picture as if the camera saw it
//   the field    a sensor's fan of beams (the first screen)
//   marks        the few signs on the map: a house, the control room, a vehicle, the head of a signal
//   warmth       what the cursor leaves behind: a trail that fades, and makes whatever lies under it glow
//
// The picture is built in a buffer of three channels (r how warm, g how much of that glows, b water), with the lines joined
// by taking the warmer of two wherever they cross, so a junction is no brighter than the streets that meet in it. Two soft
// copies of it give the glow round what is hot and the faint haze over a part of town where the streets are close together.

const HEAD = `#version 300 es
precision highp float;
`;

export const MAXM = 10; // marks on screen at once
export const MAXB = 6; // brushes laid on the cursor's trail in one frame
export const HOT = 7; // the class of line that a hot line is

const SCREEN_VS = `${HEAD}
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

// a stretch of line: one square, pulled out along it and a little past each end
const LINE_VS = `${HEAD}
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aSeg;  // where it starts and ends, in metres from its own middle (see uShift)
layout(location = 2) in vec2 aInfo; // its class, and how far along its road it starts (metres)
uniform vec2 uView;      // the buffer, in device pixels
uniform vec2 uShift;     // from the place the camera looks at to the middle these lines are measured from (metres)
uniform vec2 uAt;        // where on the screen the camera's place is drawn (device pixels)
uniform vec2 uRot;       // the cosine and sine of the turn of the map
uniform float uZoom;     // device pixels to the metre
uniform float uHalf[8];  // half the width of each class of line (device pixels)
uniform float uLum[8];   // how warm each class is; none of a class is drawn where this is 0
out vec2 vL;
out float vLen;
out float vHalf;
out float vLum;
out float vS;
out float vCls;
vec2 toScreen(vec2 p) {
  p += uShift;
  return vec2(p.x * uRot.x - p.y * uRot.y, p.x * uRot.y + p.y * uRot.x) * uZoom + uAt;
}
void main() {
  int c = int(aInfo.x + 0.5);
  vec2 a = toScreen(aSeg.xy);
  vec2 b = toScreen(aSeg.zw);
  vec2 d = b - a;
  float len = length(d);
  vec2 dir = len > 1e-5 ? d / len : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  float reach = uHalf[c] + 1.0;
  float along = aCorner.x * 0.5 + 0.5;
  vec2 p = mix(a, b, along) + dir * aCorner.x * reach + nrm * aCorner.y * reach;
  vL = vec2(along * len + aCorner.x * reach, aCorner.y * reach);
  vLen = len;
  vHalf = uHalf[c];
  vLum = uLum[c];
  vS = aInfo.y;
  vCls = aInfo.x;
  vec2 clip = p / uView * 2.0 - 1.0;
  gl_Position = uLum[c] > 0.001 ? vec4(clip.x, -clip.y, 0.0, 1.0) : vec4(2.0, 2.0, 0.0, 1.0);
}
`;
const LINE_FS = `${HEAD}
uniform float uZoom;
uniform vec2 uLife; // the clock (seconds), and how bright the lights are that go along the bigger roads
in vec2 vL;
in float vLen;
in float vHalf;
in float vLum;
in float vS;
in float vCls;
out vec4 o;
void main() {
  float dx = max(max(-vL.x, vL.x - vLen), 0.0);
  float a = clamp(vHalf + 0.5 - length(vec2(dx, vL.y)), 0.0, 1.0);
  // the railway is a line of short dashes
  if (vCls > 3.5 && vCls < 4.5) a *= step(mod(vS * uZoom + clamp(vL.x, 0.0, vLen), 9.0), 5.0);
  float v = vLum * a;
  if (v <= 0.002) discard;
  // a light every half a kilometre or so goes along each of the bigger roads, at about the speed of a car
  if (vCls < 1.5 && uLife.y > 0.0) {
    float s = vS + clamp(vL.x, 0.0, vLen) / uZoom;
    v *= 1.0 + uLife.y * smoothstep(0.986, 1.0, cos((s - uLife.x * 13.0) * 0.0131 + vCls * 2.1));
  }
  // rivers, streams and dams go in a channel of their own: they are the one thing drawn in another colour
  o = vCls > 4.5 ? vec4(0.0, 0.0, v, 1.0) : vec4(v, 0.0, 0.0, 1.0);
}
`;
// a hot line: its head has got uRun.x metres along it
const HOT_FS = `${HEAD}
uniform float uZoom;
uniform vec4 uRun;   // how far the head has got (metres), how long its bright tail is (metres), how warm the line is behind the tail, and at the head
uniform vec3 uAhead; // how warm the line is ahead of the head, the length of its dashes there (device pixels; 0: unbroken), and the same for the line behind
in vec2 vL;
in float vLen;
in float vHalf;
in float vS;
out vec4 o;
void main() {
  float dx = max(max(-vL.x, vL.x - vLen), 0.0);
  float a = clamp(vHalf + 0.5 - length(vec2(dx, vL.y)), 0.0, 1.0);
  float s = vS + clamp(vL.x, 0.0, vLen) / uZoom;
  float behind = uRun.x - s;
  float v;
  float glow = 0.0;
  if (behind >= 0.0) {
    float tail = exp(-behind / max(uRun.y, 1e-4));
    float rest = uRun.z;
    if (uAhead.z > 0.0) rest *= step(mod(s * uZoom, uAhead.z * 2.0), uAhead.z);
    v = max(rest, uRun.w * tail);
    glow = max(uRun.w * tail, rest * 0.6);
  } else {
    v = uAhead.x;
    if (uAhead.y > 0.0) v *= step(mod(s * uZoom, uAhead.y * 2.0), uAhead.y);
  }
  v *= a;
  if (v <= 0.002) discard;
  o = vec4(v, glow * a, 0.0, 1.0);
}
`;

// a rectangle given in device pixels
const RECT_VS = `${HEAD}
layout(location = 0) in vec2 aCorner;
uniform vec2 uView;
uniform vec4 uRect;
uniform vec4 uUv;
out vec2 vQ;
out vec2 vUv;
out vec2 vPx;
void main() {
  vQ = aCorner * 0.5 + 0.5;
  vUv = mix(uUv.xy, uUv.zw, vQ);
  vPx = uRect.xy + vQ * uRect.zw;
  vec2 c = vPx / uView * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
}
`;
// a picture, read by its brightness: uCurve says which brightness is cold and which is hot. With a form picture (the two
// that tools/bake-relief.py makes of a piece) the picture is laid only where the piece is, and the thick of the piece is a
// little warmer than its edges.
const PIC_FS = `${HEAD}
uniform sampler2D uPic;
uniform sampler2D uForm;
uniform vec4 uRect;
uniform vec4 uCurve; // the brightness that is cold, the one that is hot, the bend between them, how much of the picture there is
uniform vec4 uOpt;   // 1 with a form picture; how soft the picture's own edge is (a part of its shorter side); how much warmer the thick of a piece is; how warm the picture is at the least
in vec2 vQ;
in vec2 vUv;
out vec4 o;
void main() {
  vec3 p = texture(uPic, vUv).rgb;
  float lum = dot(p, vec3(0.2126, 0.7152, 0.0722));
  float t = pow(clamp((lum - uCurve.x) / (uCurve.y - uCurve.x), 0.0, 1.0), uCurve.z);
  float m = 1.0;
  if (uOpt.x > 0.5) {
    vec3 f = texture(uForm, vUv).rgb;
    m = smoothstep(0.02, 0.5, f.b);
    t = t * (1.0 + f.r * uOpt.z) + f.r * uOpt.z * 0.25;
  }
  t = max(t, uOpt.w);
  if (uOpt.y > 0.0) {
    vec2 e = min(vQ, 1.0 - vQ) * uRect.zw / min(uRect.z, uRect.w);
    m *= smoothstep(0.0, uOpt.y, min(e.x, e.y));
  }
  // (only what is hottest in a picture glows)
  o = vec4(t, max(t - 0.86, 0.0) * 2.0, 0.0, m * uCurve.w);
}
`;
// The field: a sensor's fan of beams, with the ranges marked across it the way a sensor's coverage is drawn. Every other
// beam is a long one and the ones between stop short. (After the stone wall's field in src/board/gl.js; here it is all light.)
const FAN_FS = `${HEAD}
uniform vec4 uFan;  // where the beams start (device pixels), the way the middle one points (radians, clockwise from pointing right), half their spread
uniform vec4 uGeo;  // how far the long ones reach (device pixels), how many there are, how much of the field there is, device pixels to a CSS pixel
uniform vec4 uHit;  // the beam that was crossed, how far along it the light has got (device pixels), how bright that light is, how brightly all of them show for a moment
uniform vec2 uSeen; // how warm the beams are unasked, and the marks across them
uniform float uTime;
in vec2 vPx;
out vec4 o;
const float PI = 3.14159265;
void main() {
  float k = uGeo.w;
  vec2 p = (vPx - uFan.xy) / k;
  float r = length(p);
  float a = mod(atan(p.y, p.x) - uFan.z + PI, 2.0 * PI) - PI;
  float half_ = uFan.w;
  float R = uGeo.x / k;
  float n = uGeo.y;
  float edge = half_ + 0.075;
  if (abs(a) > edge + 0.02 || r > R * 1.07 || r < R * 0.1) discard;
  float da = 2.0 * half_ / (n - 1.0);
  float idx = clamp(floor((a + half_) / da + 0.5), 0.0, n - 1.0);
  float ai = -half_ + idx * da;
  // along the nearest beam, and across it
  vec2 q = vec2(cos(a - ai), sin(a - ai)) * r;
  float reach = R * mix(0.66, 1.0, 1.0 - mod(idx, 2.0));
  // where a beam lands: a spot, with a fine ring round it
  float padR = R * 0.004 + 2.4;
  float dPad = length(vec2(q.x - reach, q.y));
  float pad = smoothstep(padR + 0.8, padR - 0.6, dPad);
  float halo = smoothstep(1.1, 0.3, abs(dPad - (padR + 5.5)));
  // the ranges: three arcs of fine dashes, an outline, and a ring of ticks round the outside
  float inField = smoothstep(edge + 0.012, edge, abs(a));
  float dash = step(mod(a * r, 13.0), 7.5);
  float arcs = smoothstep(1.2, 0.4, abs(r - R * 0.36)) + smoothstep(1.2, 0.4, abs(r - R * 0.66)) + smoothstep(1.2, 0.4, abs(r - R));
  arcs *= dash * inField * step(padR + 10.0, dPad);
  float outer = R * 1.035;
  float side = smoothstep(1.1, 0.4, abs(abs(a) - edge) * r) * step(R * 0.14, r) * step(r, outer);
  float ring = smoothstep(1.1, 0.4, abs(r - outer)) * inField;
  float ta = (a + half_) / (da * 0.25);
  float tn = floor(ta + 0.5);
  float tick = smoothstep(1.0, 0.3, abs(ta - tn) * da * 0.25 * r) * step(outer - mix(5.0, 10.0, 1.0 - step(0.5, mod(tn, 4.0))), r) * step(r, outer) * inField;
  float marks = max(max(max(arcs, side), max(ring, tick)), halo);
  // the beams themselves
  float seen = max(uSeen.x, uHit.w);
  float wc = 0.8 + q.x * 0.0016;
  float core = exp(-q.y * q.y / (wc * wc));
  float wh = wc * 4.0 + 3.0;
  float haze = exp(-q.y * q.y / (wh * wh));
  float along = smoothstep(R * 0.12, R * 0.2, q.x) * smoothstep(reach + 1.0, reach - 6.0, q.x);
  // (a little dust drifting down each of them)
  float dust = 0.8 + 0.2 * sin(q.x * 0.045 - uTime * 2.6 + idx * 1.7);
  float beam = (core * 0.9 + haze * 0.16) * along * dust * seen;
  beam = max(beam, pad * max(seen, 0.5));
  // the one that was crossed: a light runs down it to the lens
  float mine = 1.0 - step(0.5, abs(idx - uHit.x));
  float wr = wc * 2.5 + 2.0;
  float at = uHit.y / k;
  float bead = exp(-(q.x - at) * (q.x - at) / 900.0) * exp(-q.y * q.y / (wr * wr));
  float hot = mine * uHit.z * (bead * 1.3 + core * along * 0.55);
  float v = max(beam, marks * uSeen.y) + hot;
  o = vec4(v, hot + max(beam - 0.5, 0.0) * 0.6, 0.0, 1.0) * uGeo.z;
}
`;

// four taps that take in a square of sixteen: a buffer a quarter the size, with nothing thin left out of it
const DOWN_FS = `${HEAD}
uniform sampler2D uT;
uniform vec2 uSize;
uniform vec2 uSrc;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec2 px = 1.0 / uSrc;
  o = 0.25 * (texture(uT, uv + px * vec2(-1.0, -1.0)) + texture(uT, uv + px * vec2(1.0, -1.0)) + texture(uT, uv + px * vec2(-1.0, 1.0)) + texture(uT, uv + px * vec2(1.0, 1.0)));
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
// the warmth the cursor leaves: it fades with time
const TRAIL_FS = `${HEAD}
uniform sampler2D uT;
uniform vec2 uSize;
uniform float uKeep;
uniform float uAspect;
uniform vec4 uBrush[${MAXB}];
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  float v = texture(uT, uv).r * uKeep;
  for (int i = 0; i < ${MAXB}; i++) {
    vec2 d = (uv - uBrush[i].xy) * vec2(uAspect, 1.0);
    v += exp(-dot(d, d) / max(uBrush[i].z * uBrush[i].z, 1e-6)) * uBrush[i].w;
  }
  o = vec4(min(v, 1.0), 0.0, 0.0, 1.0);
}
`;

// warmth into colour, and the few signs that are drawn straight onto the picture
const FINAL_FS = `${HEAD}
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform sampler2D uHaze;
uniform sampler2D uTrail;
uniform vec2 uView;
uniform float uPx;
uniform float uTime;
uniform vec4 uMix;    // how much the haze over a busy part of town adds; the glow round what is hot; the water; how much the cursor's warmth brightens what is under it
uniform vec4 uBoost;  // a place (CSS pixels) round which the streets are brighter: x, y, how far, how much
uniform vec4 uRings;  // rings a doubling apart, going out from a place: x, y (CSS pixels), CSS pixels to the metre, how bright
uniform vec4 uMark[${MAXM}]; // x, y (CSS pixels), size (CSS pixels), how bright
uniform vec2 uKind[${MAXM}]; // which sign, and its own clock (seconds)
uniform vec2 uGrain;  // how much grain, how dark the corners
uniform vec4 uVeil;   // (on the stone wall's page) the night has spread only so far from a place: x, y, how far, and how soft its edge is (CSS pixels); with no softness the night is everywhere
out vec4 o;

vec3 heat(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c = mix(vec3(0.024, 0.016, 0.039), vec3(0.149, 0.039, 0.133), clamp(t / 0.22, 0.0, 1.0));
  c = mix(c, vec3(0.502, 0.094, 0.329), clamp((t - 0.22) / 0.26, 0.0, 1.0));
  c = mix(c, vec3(0.894, 0.204, 0.541), clamp((t - 0.48) / 0.24, 0.0, 1.0));
  c = mix(c, vec3(1.0, 0.659, 0.816), clamp((t - 0.72) / 0.18, 0.0, 1.0));
  c = mix(c, vec3(1.0), clamp((t - 0.9) / 0.1, 0.0, 1.0));
  return c;
}
float line(float d, float w) { return smoothstep(w + 0.7, w - 0.5, abs(d)); }

// the signs. p: where this pixel is from the middle of one (CSS pixels); s: its size; c: its clock.
float sign_(vec2 p, float kind, float s, float c) {
  float d = length(p);
  if (kind < 0.5) {
    // 0  a spot of light: the head of a signal, a lamp that has come on
    return exp(-d * d / (s * s));
  }
  if (kind < 1.5) {
    // 1  a house: a small diamond, with rings going out from it while its alarm is sounding (its clock runs)
    float dia = abs(p.x) + abs(p.y);
    float v = max(line(dia - s, 0.5), smoothstep(s * 0.4 + 0.7, s * 0.4 - 0.5, dia));
    for (int i = 0; i < 2; i++) {
      float ph = fract(c * 0.5 + float(i) * 0.5);
      v = max(v, line(d - (s * 1.6 + ph * s * 5.0), 0.5) * (1.0 - ph) * (1.0 - ph) * step(0.0001, c));
    }
    return v;
  }
  if (kind < 2.5) {
    // 2  the control room: a dot in a ring, four ticks, and a wider ring that goes out from it when a signal comes in
    float v = max(smoothstep(s * 0.3 + 0.7, s * 0.3 - 0.5, d), line(d - s, 0.55));
    float tick = max(line(p.x, 0.5) * step(s * 1.25, abs(p.y)) * step(abs(p.y), s * 1.8), line(p.y, 0.5) * step(s * 1.25, abs(p.x)) * step(abs(p.x), s * 1.8));
    v = max(v, tick * 0.8);
    for (int i = 0; i < 3; i++) {
      float ph = fract(c * 0.42 + float(i) / 3.0);
      v = max(v, line(d - (s * 1.2 + ph * s * 6.5), 0.5) * (1.0 - ph) * (1.0 - ph) * step(0.0001, c));
    }
    return v;
  }
  if (kind < 3.5) {
    // 3  a vehicle: a bright spot in a small square
    float sq = max(abs(p.x), abs(p.y));
    return max(exp(-d * d / (s * s * 0.2)), line(sq - s, 0.5) * 0.9);
  }
  // 4  one ring: a ripple going out (its size is its radius)
  return line(d - s, 0.9);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = frag / uView;
  vec2 css = vec2(frag.x, uView.y - frag.y) / uPx;
  vec4 sc = texture(uScene, uv);
  vec4 bl = texture(uBloom, uv);
  vec4 hz = texture(uHaze, uv);
  float warm = texture(uTrail, uv).r;

  vec2 tb = css - uBoost.xy;
  float lift = 1.0 + uBoost.w * exp(-dot(tb, tb) / max(uBoost.z * uBoost.z, 1.0)) + warm * uMix.w;
  // (the haze and the glow are for the dark beside a thing: they are held down, and kept off what is already warm, so that
  // a picture, which is warm all over, is not bleached by its own glow)
  float cool = 1.0 - clamp(sc.r, 0.0, 1.0);
  // (a street that is lifted, by a signal going by or by the cursor, warms as far as the brand's pink and no further: white
  // is kept for the signal itself)
  float lit = sc.r + min(sc.r * (lift - 1.0), max(0.78 - sc.r, 0.0));
  float t = lit + (min(hz.r * uMix.x, 0.1) * (1.0 + warm) + min(bl.r, 0.3) * 0.22) * cool;
  t = max(t, sc.g) + (bl.g * uMix.y + hz.g * uMix.y * 0.55) * (0.35 + 0.65 * cool);
  t += warm * 0.05;

  // rings a doubling apart: what carries the eye while the camera pulls back from one sensor to the whole town
  if (uRings.w > 0.001) {
    vec2 pr = css - uRings.xy;
    float dpx = length(pr);
    float dm = max(dpx / uRings.z, 1e-6);
    float k = floor(log2(dm) + 0.5);
    float ring = line((dm - exp2(k)) * uRings.z, 0.45);
    // every other one is a line of dashes
    ring *= mix(1.0, step(mod(atan(pr.y, pr.x) * exp2(k) * uRings.z, 14.0), 8.0), step(0.5, mod(k, 2.0)));
    float far = max(uView.x, uView.y) / uPx;
    t += ring * uRings.w * smoothstep(26.0, 90.0, dpx) * smoothstep(far * 0.62, far * 0.2, dpx);
  }
  for (int i = 0; i < ${MAXM}; i++) {
    vec4 m = uMark[i];
    if (m.w <= 0.001) continue;
    vec2 p = css - m.xy;
    if (abs(p.x) > m.z * 9.0 + 4.0 || abs(p.y) > m.z * 9.0 + 4.0) continue;
    t = max(t, sign_(p, uKind[i].x, m.z, uKind[i].y) * m.w);
  }
  // the night's own edge, where it has not yet covered the page under it (the stone wall): not a clean circle, and warm
  float cover = 1.0;
  if (uVeil.w > 0.0) {
    vec2 pv = css - uVeil.xy;
    float an = atan(pv.y, pv.x);
    float e = length(pv) + (sin(an * 3.0 + uTime * 0.3) * 0.5 + sin(an * 5.0 - uTime * 0.42) * 0.3 + sin(an * 9.0 + 1.7) * 0.2) * uVeil.w * 0.16;
    cover = 1.0 - smoothstep(uVeil.z - uVeil.w, uVeil.z, e);
    float lip = (e - (uVeil.z - uVeil.w * 0.45)) / (uVeil.w * 0.34);
    t += exp(-lip * lip) * 0.5 * step(1.0, uVeil.z);
  }

  vec3 col = heat(t);
  // water is the one cold thing: a little blue in the black
  float water = (sc.b + bl.b * 0.7) * uMix.z;
  col += vec3(0.05, 0.11, 0.3) * water * (1.0 - smoothstep(0.3, 0.7, t));
  vec2 q = uv - 0.5;
  col *= 1.0 - dot(q, q) * uGrain.y;
  // the grain of a camera working in the dark
  float g = fract(sin(dot(frag + fract(uTime) * vec2(37.0, 91.0), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  col += g * uGrain.x * (0.6 + 0.8 * smoothstep(0.0, 0.3, t));
  // (the colour is given already multiplied by how much of the page it covers: that is what the page's compositor expects)
  o = vec4(max(col, 0.0) * cover, cover);
}
`;

// The town's lines as one run of numbers, six to a stretch (where it starts, where it ends, its class, how far along its
// road it starts), from the baked file as it is fetched. Its lines are numbered in whole steps (of 0.1 m), each one a
// difference from the one before. The stone wall draws the same run, cut into its plaster (src/board/gl.js, drawLines).
export function mapLines(d) {
  const k = d.step;
  let n = 0;
  for (const ln of d.lines) n += (ln.length - 1) / 2 - 1;
  for (const w of d.water) n += w.length / 2;
  const data = new Float32Array(n * 6);
  let at = 0;
  const put = (cls, pts, closed) => {
    let s = 0;
    const m = pts.length / 2;
    for (let i = 1; i < m + (closed ? 1 : 0); i++) {
      const j = i % m;
      const ax = pts[i * 2 - 2];
      const ay = pts[i * 2 - 1];
      const bx = pts[j * 2];
      const by = pts[j * 2 + 1];
      data.set([ax, ay, bx, by, cls, s], at);
      at += 6;
      s += Math.hypot(bx - ax, by - ay);
    }
  };
  const unpack = (a, from) => {
    const out = new Float64Array(a.length - from);
    let x = 0;
    let y = 0;
    for (let i = from; i < a.length; i += 2) {
      x += a[i];
      y += a[i + 1];
      out[i - from] = x * k;
      out[i - from + 1] = y * k;
    }
    return out;
  };
  for (const ln of d.lines) put(ln[0], unpack(ln, 1), false);
  // (a dam or a pond is drawn by its outline, like a river)
  for (const w of d.water) put(5, unpack(w, 0), true);
  return data.subarray(0, at);
}
// a line through the given places ([[x, y] ...]), as the same kind of run: all of one class
export function pathLines(pts, cls = HOT) {
  const data = new Float32Array(Math.max(pts.length - 1, 0) * 6);
  let s = 0;
  for (let i = 1; i < pts.length; i++) {
    data.set([pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], cls, s], (i - 1) * 6);
    s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  return data;
}

// alpha: the picture can leave part of the page under it showing (see uVeil): only the stone wall's page asks for that
export function createScope(canvas, { alpha = false } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha, powerPreference: 'high-performance' });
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
  const line = program(LINE_VS, LINE_FS);
  const hot = program(LINE_VS, HOT_FS);
  const pic = program(RECT_VS, PIC_FS);
  const fan = program(RECT_VS, FAN_FS);
  const down = program(SCREEN_VS, DOWN_FS);
  const blur = program(SCREEN_VS, BLUR_FS);
  const trailProg = program(SCREEN_VS, TRAIL_FS);
  const final = program(SCREEN_VS, FINAL_FS);

  const tri = gl.createVertexArray();
  gl.bindVertexArray(tri);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const rect = gl.createVertexArray();
  gl.bindVertexArray(rect);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  // a run of lines: six numbers a stretch (where it starts, where it ends, its class, how far along its road it starts)
  function lines(data) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 24, 16);
    gl.vertexAttribDivisor(2, 1);
    gl.bindVertexArray(null);
    return { vao, buf, n: data.length / 6 };
  }

  // the town: the baked file, as it is fetched. Its lines are numbered in whole steps (of 0.1 m), each one a difference
  // from the one before.
  let town = null;
  // d: the baked file, or the run of numbers already made from it (mapLines)
  function setMap(d) {
    town = lines(d instanceof Float32Array ? d : mapLines(d));
  }
  // a hot line through the given places ([[x, y] ...], metres from `origin`, which is itself in metres from the middle of
  // the map). A line that is only ever looked at from close by should be given an origin near itself: its places are then
  // small numbers, and it stays sharp however far the camera has gone in.
  function addPath(pts, origin = [0, 0]) {
    const data = new Float32Array(Math.max(pts.length - 1, 0) * 6);
    let s = 0;
    for (let i = 1; i < pts.length; i++) {
      data.set([pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], HOT, s], (i - 1) * 6);
      s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    }
    return { ...lines(data), len: s, origin };
  }
  function freePath(h) {
    if (!h) return;
    gl.deleteVertexArray(h.vao);
    gl.deleteBuffer(h.buf);
  }
  // a picture (an ImageBitmap or an <img>) for the camera to look at
  function addPicture(src) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  const texture = (w, h, soft) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (soft && float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const target = (w, h, soft) => {
    const tex = texture(w, h, soft);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h };
  };
  const free = (t) => t && (gl.deleteTexture(t.tex), gl.deleteFramebuffer(t.fb));

  gl.disable(gl.DEPTH_TEST);
  const f = { w: 1, h: 1, dpr: 1 };
  let scene, bloom, bloomB, haze, hazeB, trailA, trailB;
  function resize(w, h, dpr) {
    const pw = Math.max(2, Math.round(w * dpr));
    const ph = Math.max(2, Math.round(h * dpr));
    if (canvas.width === pw && canvas.height === ph && scene) return;
    canvas.width = pw;
    canvas.height = ph;
    f.w = w;
    f.h = h;
    f.dpr = dpr;
    for (const t of [scene, bloom, bloomB, haze, hazeB, trailA, trailB]) free(t);
    scene = target(pw, ph, false);
    const qw = Math.ceil(pw / 4);
    const qh = Math.ceil(ph / 4);
    bloom = target(qw, qh, true);
    bloomB = target(qw, qh, true);
    haze = target(Math.ceil(qw / 4), Math.ceil(qh / 4), true);
    hazeB = target(Math.ceil(qw / 4), Math.ceil(qh / 4), true);
    trailA = target(Math.ceil(w / 4), Math.ceil(h / 4), true);
    trailB = target(Math.ceil(w / 4), Math.ceil(h / 4), true);
  }

  const bind = (prog, name, unit, tex) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(prog.u[name], unit);
  };
  const pass = (prog, to) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null);
    gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height);
    gl.useProgram(prog.p);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(tri);
  };
  const shrink = (from, to) => {
    pass(down, to);
    bind(down, 'uT', 0, from.tex);
    gl.uniform2f(down.u.uSize, to.w, to.h);
    gl.uniform2f(down.u.uSrc, from.w, from.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const soften = (from, to, dx, dy) => {
    pass(blur, to);
    bind(blur, 'uT', 0, from.tex);
    gl.uniform2f(blur.u.uSize, to.w, to.h);
    gl.uniform2f(blur.u.uDir, dx / from.w, dy / from.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const halves = new Float32Array(8);
  const lums = new Float32Array(8);
  const brushes = new Float32Array(MAXB * 4);
  const marks = new Float32Array(MAXM * 4);
  const kinds = new Float32Array(MAXM * 2);

  // One frame. Everything is given in CSS pixels and metres; `o` holds:
  //   time, dt
  //   cam      { fx, fy: the place in the world the camera looks at (metres from the middle of the map); ax, ay: where on the
  //              screen that place is drawn; z: CSS pixels to the metre; cos, sin: the turn of the map }
  //   half, lum   for the town's seven classes of line: half the width of each (CSS pixels), and how warm (0 leaves it out)
  //   life     how bright the lights are that go along the bigger roads (0: none)
  //   fan      the sensor's field, or null: { x, y, axis, half, reach, beams, show, hit: [beam, how far along, how bright,
  //            how brightly all show], seen: [the beams unasked, the marks across them] }
  //   pics     pictures laid under the hot lines, tops: pictures laid over everything. Each { tex, form, rect: [x, y, w, h],
  //            uv: [u0, v0, u1, v1], curve: [cold, hot, bend], alpha, soft, thick, floor }
  //   hots     [{ path, head, tail, behind, peak, ahead, dash, dashBehind, half }]: see HOT_FS
  //   brushes  [[x, y, radius, amount] ...] laid on the cursor's trail; fade: seconds for it to die away to about a third
  //   marks    [[x, y, size, strength, kind, clock] ...]
  //   boost    [x, y, radius, amount]; rings: [x, y, CSS pixels to the metre, strength]
  //   mix      [haze over the town, glow round what is hot, water, what the cursor's warmth adds]
  //   grain    [how much, how dark the corners]
  function frame(o) {
    const px = f.dpr;
    const cam = o.cam;
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fb);
    gl.viewport(0, 0, scene.w, scene.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    // lines are joined by taking the warmer of the two
    gl.blendEquation(gl.MAX);
    gl.blendFunc(gl.ONE, gl.ONE);
    const aim = (prog, origin) => {
      gl.useProgram(prog.p);
      gl.uniform2f(prog.u.uView, scene.w, scene.h);
      gl.uniform2f(prog.u.uShift, origin[0] - cam.fx, origin[1] - cam.fy);
      gl.uniform2f(prog.u.uAt, cam.ax * px, cam.ay * px);
      gl.uniform2f(prog.u.uRot, cam.cos, cam.sin);
      gl.uniform1f(prog.u.uZoom, cam.z * px);
    };
    if (town && o.lum && o.lum.some((v) => v > 0.001)) {
      aim(line, [0, 0]);
      for (let i = 0; i < 7; i++) {
        halves[i] = o.half[i] * px;
        lums[i] = o.lum[i];
      }
      halves[7] = lums[7] = 0;
      gl.uniform1fv(line.u.uHalf, halves);
      gl.uniform1fv(line.u.uLum, lums);
      gl.uniform2f(line.u.uLife, o.time, o.life || 0);
      gl.bindVertexArray(town.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, town.n);
    }
    if (o.fan && o.fan.show > 0.003) {
      const F = o.fan;
      const R = F.reach * 1.08;
      const x0 = Math.max(0, F.x - R);
      const y0 = Math.max(0, F.y - R);
      gl.useProgram(fan.p);
      gl.uniform2f(fan.u.uView, scene.w, scene.h);
      gl.uniform4f(fan.u.uRect, x0 * px, y0 * px, (Math.min(f.w, F.x + R) - x0) * px, (Math.min(f.h, F.y + R) - y0) * px);
      gl.uniform4f(fan.u.uUv, 0, 0, 1, 1);
      gl.uniform4f(fan.u.uFan, F.x * px, F.y * px, F.axis, F.half);
      gl.uniform4f(fan.u.uGeo, F.reach * px, F.beams, F.show, px);
      gl.uniform4f(fan.u.uHit, F.hit[0], F.hit[1] * px, F.hit[2], F.hit[3]);
      gl.uniform2f(fan.u.uSeen, F.seen[0], F.seen[1]);
      gl.uniform1f(fan.u.uTime, o.time);
      gl.bindVertexArray(rect);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const lay = (list) => {
      if (!list || !list.length) return;
      // a picture covers what is under it
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pic.p);
      gl.uniform2f(pic.u.uView, scene.w, scene.h);
      gl.bindVertexArray(rect);
      for (const p of list) {
        if (!p.tex || p.alpha <= 0.003) continue;
        gl.uniform4f(pic.u.uRect, p.rect[0] * px, p.rect[1] * px, p.rect[2] * px, p.rect[3] * px);
        gl.uniform4fv(pic.u.uUv, p.uv || [0, 0, 1, 1]);
        gl.uniform4f(pic.u.uCurve, p.curve[0], p.curve[1], p.curve[2], p.alpha);
        gl.uniform4f(pic.u.uOpt, p.form ? 1 : 0, p.soft || 0, p.thick || 0, p.floor || 0);
        bind(pic, 'uPic', 0, p.tex);
        bind(pic, 'uForm', 1, p.form || p.tex);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.blendEquation(gl.MAX);
      gl.blendFunc(gl.ONE, gl.ONE);
    };
    lay(o.pics);
    for (const h of o.hots || []) {
      if (!h.path || !h.path.n) continue;
      aim(hot, h.path.origin);
      halves.fill(0);
      lums.fill(0);
      halves[HOT] = h.half * px;
      lums[HOT] = 1;
      gl.uniform1fv(hot.u.uHalf, halves);
      gl.uniform1fv(hot.u.uLum, lums);
      gl.uniform4f(hot.u.uRun, h.head, h.tail, h.behind, h.peak);
      gl.uniform3f(hot.u.uAhead, h.ahead || 0, (h.dash || 0) * px, (h.dashBehind || 0) * px);
      gl.bindVertexArray(h.path.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, h.path.n);
    }
    lay(o.tops);
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);

    // the cursor's warmth moves on
    pass(trailProg, trailB);
    bind(trailProg, 'uT', 0, trailA.tex);
    gl.uniform2f(trailProg.u.uSize, trailB.w, trailB.h);
    gl.uniform1f(trailProg.u.uKeep, Math.exp(-o.dt / (o.fade || 0.9)));
    gl.uniform1f(trailProg.u.uAspect, f.w / f.h);
    brushes.fill(0);
    (o.brushes || []).slice(0, MAXB).forEach((b, i) => brushes.set([b[0] / f.w, 1 - b[1] / f.h, b[2] / f.h, b[3]], i * 4));
    gl.uniform4fv(trailProg.u.uBrush, brushes);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    [trailA, trailB] = [trailB, trailA];

    // two soft copies: one for the glow round what is hot, a wider one for the haze over the town
    shrink(scene, bloom);
    soften(bloom, bloomB, 1.2, 0);
    soften(bloomB, bloom, 0, 1.2);
    shrink(bloom, haze);
    soften(haze, hazeB, 1.5, 0);
    soften(hazeB, haze, 0, 1.5);
    soften(haze, hazeB, 2.4, 0);
    soften(hazeB, haze, 0, 2.4);

    pass(final, null);
    bind(final, 'uScene', 0, scene.tex);
    bind(final, 'uBloom', 1, bloom.tex);
    bind(final, 'uHaze', 2, haze.tex);
    bind(final, 'uTrail', 3, trailA.tex);
    gl.uniform2f(final.u.uView, canvas.width, canvas.height);
    gl.uniform1f(final.u.uPx, px);
    gl.uniform1f(final.u.uTime, o.time);
    gl.uniform4fv(final.u.uMix, o.mix || [0.9, 1.0, 1.0, 1.3]);
    gl.uniform4fv(final.u.uBoost, o.boost || [0, 0, 1, 0]);
    gl.uniform4fv(final.u.uRings, o.rings || [0, 0, 1, 0]);
    marks.fill(0);
    kinds.fill(0);
    (o.marks || []).slice(0, MAXM).forEach((m, i) => {
      marks.set([m[0], m[1], m[2], m[3]], i * 4);
      kinds.set([m[4] || 0, m[5] || 0], i * 2);
    });
    gl.uniform4fv(final.u.uMark, marks);
    gl.uniform2fv(final.u.uKind, kinds);
    gl.uniform2fv(final.u.uGrain, o.grain || [0.035, 0.6]);
    gl.uniform4fv(final.u.uVeil, o.veil || [0, 0, 0, 0]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  return { gl, setMap, addPath, freePath, addPicture, resize, frame, size: f, float };
}
