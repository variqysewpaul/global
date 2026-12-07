// The wording of the home page. It is the wording of the previous site, unchanged: only the design around it is new.
// Nothing is added: no response times, years in business, accreditations or prices. Have changes approved by the client.
// *asterisks* mark the words set in italics. The page is written from this file by scripts/build-home.mjs (npm run pages).

export const head = {
  title: 'Global Security Solutions · Alarms, CCTV, Gates & 24-Hour Armed Response · Newcastle',
  description: 'Alarm systems, CCTV, gate automation and security hardware in Newcastle, KwaZulu-Natal, backed by a 24-hour control room and armed response. Call 034 315 4237.',
};

export const hero = {
  eyebrow: 'Security systems · Newcastle, KwaZulu-Natal',
  title: 'Always listening. *Always on the way.*',
  lede: 'A control room that never switches off, and armed response that’s already rolling — protecting homes and businesses across Newcastle and the Amajuba District.',
};

export const statement = {
  kicker: 'Global Security Solutions',
  text: 'At Global Security Solutions we believe real security goes further than hardware. It is knowing that *someone is watching,* and that *someone is on the way.*',
};

export const servicesHead = {
  kicker: 'What we do',
  title: 'Our *services*',
  lead: 'We supply, install, maintain and integrate the systems that protect a property, and back them with a control room and armed response. Our services include:',
};

// the short line that went with a service on the previous site, where it had one (by slug)
export const serviceLines = {
  'alarm-systems': 'Beams and sensors *that see it first.*',
  'gate-automation': 'Gates that work *every time you need them.*',
  cctv: 'See what’s happening, *day or night.*',
  'control-room': 'Every signal ends up *in safe hands.*',
};

// which drawing goes with which service (public/plates/<name>.svg, made by scripts/build-plates.mjs)
export const servicePlates = {
  'alarm-systems': 'alarm',
  'gate-automation': 'gate',
  cctv: 'cctv',
  'security-hardware': 'hardware',
  'control-room': 'control-room',
  'armed-response': 'armed-response',
};

export const approach = {
  kicker: 'Our approach',
  title: 'Our *approach*',
  lead: 'Every property is different. We start with a conversation and a site visit to understand what you need to protect, then design the system around it. Our technicians supply, install and maintain it, and our control room and armed response stand behind it, around the clock.',
  notes: [
    ['Always on', 'A control room that operates around the clock, weekends and public holidays included.'],
    ['Always on the way', 'Armed response vehicles dispatched day or night, whenever a response is needed.'],
    ['Done properly', 'Supplied, installed and maintained by our technicians.'],
  ],
};

export const response = {
  kicker: 'Armed response',
  title: 'Always on *the way.*',
  lead: 'Armed response vehicles dispatched day or night, weekends and public holidays included.',
};

export const clients = {
  kicker: 'Who we work for',
  title: 'Who we *work for*',
  lead: 'Our clients are homes, businesses and sites that need security they can rely on: systems that work every time, and a control room and armed response behind them.',
  rows: [
    ['Homes and families', 'Alarms, gates and CCTV for residential properties.', 'home'],
    ['Businesses', 'Commercial alarm systems, access control and surveillance for shops, offices and sites.', 'business'],
    ['Complexes and commercial sites', 'Gate automation and physical access control for driveways, complexes and commercial sites.', 'complex'],
  ],
};

export const about = {
  kicker: 'About us',
  title: 'Based in *Newcastle.* On call 24 hours.',
  lead: 'Global Security Solutions is a security installation and services provider based at 89 Scott Street, Newcastle Central, supplying, installing and maintaining security systems and equipment for homes and businesses across Newcastle and the Amajuba District, with client deployments reaching further across KwaZulu-Natal.',
};

export const contact = {
  kicker: 'Contact',
  title: 'Let’s talk *security.*',
  lead: 'Want to talk through what your property needs? Contact us today to arrange a quote or a site visit. Our control room is always listening.',
};

// the sheet label of each section (the small pinned label in the header), in page order
export const sheets = [
  ['top', 'Street elevation'],
  ['intro', 'Statement'],
  ['services', 'Our services'],
  ['approach', 'Our approach'],
  ['response', 'Armed response'],
  ['clients', 'Who we work for'],
  ['about', 'About us'],
  ['contact', 'Contact'],
];
