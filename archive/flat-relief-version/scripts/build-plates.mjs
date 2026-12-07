// Writes content/plates.json: the size and the description of every sculpture, which the pages need for the width, height and
// alt text of its still picture.   npm run plates   (it also runs before every build)
// The pictures themselves (public/plates/*.webp) are photographs of the wall, taken by tools/render-stills.mjs (npm run stills).
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { all } from '../src/art/plates.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TITLES = {
  elevation: 'A house behind a boundary wall and a sliding gate, carved in relief, with the camera, the alarm, the wall-top beams and the gate motor in pink',
  alarm: 'An alarm keypad, a motion sensor, a door contact and a siren, carved in relief',
  gate: 'A sliding gate with its motor, rack and pinion, carved in relief',
  cctv: 'A wall-mounted camera, its field of view and the picture it sends, carved in relief',
  hardware: 'Security parts laid out in relief: a remote, a battery, a circuit board, a sensor and fixings',
  'control-room': 'A control room desk with three monitors and a clock, carved in relief',
  'armed-response': 'The response vehicle, side on, carved in relief with its livery in pink',
  'site-plan': 'A property seen from above, as a model: cameras, beams, the gate motor and the alarm panel in pink',
  street: 'A street of walled houses at night, lit by street lamps',
  vehicle: 'The response vehicle',
  home: 'A house behind a wall and gate, carved in relief',
  business: 'A shop front with a camera, carved in relief',
  complex: 'A complex entrance with a guard house and a boom, carved in relief',
  coverage: 'Rings spreading from Newcastle Central to the Amajuba District and KwaZulu-Natal',
  globe: 'The globe from the Global Security Solutions logo, in pink',
};
const sizes = {};
for (const plate of all()) sizes[plate.id] = [plate.w, plate.h, 0, TITLES[plate.id] || ''];
writeFileSync(resolve(root, 'content/plates.json'), JSON.stringify(sizes, null, 1) + '\n');
console.log(`plates: described ${Object.keys(sizes).length} sculptures`);
