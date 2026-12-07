// The wording of the home page. scripts/build-home.mjs writes index.html from this file and content/site.mjs (npm run pages),
// so edit the words here, not in index.html. The wording of the eight parts of the system is in content/systems.mjs.
//
// Three kinds of wording live here, and each is marked where it stands:
//   CLIENT  the client's own wording, kept from the previous site (the same facts are in content/site.mjs)
//   DRAFT   written by Service Market for this design: the client has not checked it yet
//   TODO    a placeholder: the fact, the name or the photograph has to come from the client. The page shows these with a
//           dashed pink label, so nobody mistakes one for the finished thing.
// Nothing is claimed that the client did not supply: no response times, years in business, accreditations or prices.
// *asterisks* mark the words set in italics.

// Set this to true only when no DRAFT or TODO is left on the page and the client has approved the wording. While it is
// false the build says so, and the site must not go live.
export const READY = false;

export const head = {
  title: 'Global Security Solutions · Alarms, CCTV, Gates & 24-Hour Armed Response · Newcastle',
  description: 'Alarm systems, CCTV, gate automation and security hardware in Newcastle, KwaZulu-Natal, backed by a 24-hour control room and armed response. Call 034 315 4237.',
};

// 01 to 03: one piece of equipment to a screen (the camera, the motion sensor, the gate motor), each with the service it
// belongs to. CLIENT wording. `service` is the slug of the page the link under the words goes to.
export const pieces = [
  {
    kicker: 'CCTV & surveillance',
    title: 'Always listening. *Always on the way.*',
    lede: 'A control room that never switches off, and armed response that’s already rolling — protecting homes and businesses across Newcastle and the Amajuba District.',
    service: 'cctv',
  },
  {
    kicker: 'Alarm sensors & beams',
    title: 'Beams and sensors *that see it first.*',
    lede: 'We supply and install alarm sensors and beams, wired to signal our control room the moment they’re triggered.',
    service: 'alarm-systems',
  },
  {
    kicker: 'Gate & access automation',
    title: 'Gates that work *every time you need them.*',
    lede: 'We install and automate gate motors and fit physical barrier access control for driveways, complexes and commercial sites.',
    service: 'gate-automation',
  },
];

// 04: the house and what is fitted in it. DRAFT wording. The house itself is a 3D model (src/art/house.js).
export const house = {
  kicker: 'Inside the system',
  title: 'Eight parts, *one system.*',
  // (the page puts "Click" or "Tap" in front of this, whichever the visitor's device does)
  lede: 'a number on the house, or keep scrolling, to see what each part is, how it works and why it matters.',
  todo: 'Draft wording · to be checked by the client',
};

// 05: armed response, told as one signal crossing the town. The first step is DRAFT; the other three are CLIENT wording.
// `night` says whether the step is read over the night map (light words) or over the plaster (dark words).
export const response = {
  steps: [
    {
      night: false,
      kicker: 'Armed response',
      title: 'What happens *when an alarm goes off.*',
      lede: 'Follow one signal across Newcastle: from a house to our control room at 89 Scott Street, and back out with a response vehicle.',
      fine: 'An illustration, on the surveyed streets of the town.',
    },
    {
      night: true,
      kicker: '24-hour control room',
      title: 'Every signal ends up *in safe hands.*',
      lede: 'Every alarm, panic button and sensor trigger reaches our control room. An operator checks the signal and, when a response is needed, armed response vehicles are dispatched.',
      service: 'control-room',
    },
    {
      night: true,
      kicker: 'Armed response',
      title: 'Always on *the way.*',
      lede: 'Armed response vehicles dispatched day or night, weekends and public holidays included.',
      service: 'armed-response',
    },
    {
      night: false,
      kicker: 'Armed response',
      title: 'Day and night, *every day of the year.*',
      lede: 'Armed response is available day and night, including weekends and public holidays. Call, email or visit us to arrange a quote or a site visit.',
      quote: 'Armed response',
      todo: 'To come from the client · what the officers do when they arrive',
    },
  ],
  pip: 'Response vehicle',
  rail: ['Alarm', 'Control room', 'Response'],
};

// 06: the company. The lede is CLIENT wording; the story and three of the facts are TODO.
export const company = {
  kicker: 'The company',
  title: 'Based in Newcastle Central. *Working across the Amajuba District.*',
  lede: 'Global Security Solutions supplies and installs alarm systems, cameras and gate automation, and stands behind them with a 24-hour control room and armed response.',
  todo: 'Placeholder · to be supplied by the client',
  story: 'The company’s story goes here: the year it started, who started it, and how it has grown.',
  // [label, value]: a value of null is still to come from the client
  facts: [
    ['Years in business', null],
    ['Founded', null],
    ['Registrations', null],
    ['Base', '89 Scott Street, Newcastle Central'],
    ['Control room', '24 hours a day'],
  ],
  photo: 'The premises at 89 Scott Street',
};

// 07: the owner. All of it is TODO.
export const owner = {
  kicker: 'The owner',
  quote: 'A few words from the owner go here: why the business exists, and what a client can expect from it.',
  name: 'Owner’s name',
  role: 'Owner, Global Security Solutions',
  todo: 'Placeholder · name, words and photograph to be supplied',
  photo: 'The owner',
};

// 08: the team, the four crews. What each does is drawn from the client's wording where there is any (officers, technicians,
// operators); the cable runners' line is DRAFT. Names and photographs are TODO, and need each person's consent.
export const team = {
  kicker: 'The team',
  title: 'The people *behind the signal.*',
  lede: 'From the first cable in the wall to the vehicle at the gate, these are the crews who do the work.',
  crews: [
    ['Response officers', 'Response officer', 'Go out when the control room dispatches a vehicle: day or night, weekends and public holidays included.'],
    ['Technicians', 'Technician', 'Supply, install and maintain the alarms, cameras and gate motors we fit.'],
    ['Cable runners', 'Cable runner', 'Run and dress the cabling that ties panel, sensors and cameras into one system.'],
    ['Control room operators', 'Control room operator', 'Check every signal as it comes in, around the clock, and send a vehicle when a response is needed.'],
  ],
  todo: 'Draft wording · names and photographs to come, with each person’s consent',
};

// 09: the one call to action. CLIENT wording.
export const closing = {
  kicker: 'Onsite quote',
  title: 'It starts with *a site visit.*',
  lede: 'Every property is different, so we start with a conversation and a site visit to understand what you need to protect, then design the system around it.',
};
