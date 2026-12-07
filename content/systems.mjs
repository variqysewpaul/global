// The parts of a security system, as the house on the wall's page explains them (preview.html, "Inside the system").
//
// DRAFT WORDING, NOT YET APPROVED. Unlike content/site.mjs, nothing here came from the client. These are general
// explanations of how each kind of equipment works, written so that the page's layout and its way of working could be
// judged. Before any of it is published, Global Security Solutions has to check every line against what they actually
// fit: the types they install, how their systems report to the control room, and the brands. The two brands named
// (Hikvision, Texecom) are the ones Variq said they use, "but many more as well": the client's own list replaces them.
// "Heat sensor" in Variq's brief did not mean a fire detector. He meant that some motion sensors work on a change in
// temperature (Variq, 5 Dec 2026): that is the PIR under "Motion sensors", whose wording now says so. The fire part is
// smoke detectors, which the client does fit (the same message). It was drafted at first as "Heat detectors", id 'heat'.
//
// For each part:
//   at     where its number stands on the plan of the house, in the plan's own metres (src/art/plan.js)
//   what   what it is, in a sentence
//   how    what it does and how
//   types  the kinds there are: [name, a line about it]
//   why    why it matters, at home and at a business
//   brand  (optional) a line naming a make

export const systems = [
  {
    id: 'gate',
    name: 'Gate motor & access',
    at: [9.3, 20.6],
    what: 'A motor that opens and closes the gate, so that nobody has to get out of the car to do it.',
    how: 'A geared electric motor drives the gate along a toothed rack fixed to it. A remote, a keypad or an intercom tells its controller to open. A battery keeps it working through a power cut, and safety beams across the gateway stop it from closing on a car or a person.',
    types: [
      ['Sliding-gate motors', 'for a gate that runs along a track'],
      ['Swing-gate motors', 'an arm for each leaf of a gate that opens like a door'],
      ['Access control', 'keypads, intercoms and tag readers decide who the gate opens for'],
    ],
    why: {
      home: 'You stay in the car, with the doors locked, until the gate has closed behind you.',
      business: 'Staff and deliveries come and go without someone posted at the gate, and it is never left standing open.',
    },
  },
  {
    id: 'cctv',
    name: 'CCTV cameras',
    at: [3.6, 12.6],
    what: 'Cameras that watch the property day and night, and send what they see to a recorder.',
    how: 'A lens and a sensor turn the scene into video, which travels down a cable to the recorder. After dark, infrared lights that the eye cannot see let the camera go on watching in black and white. Some cameras use a soft white light instead, and stay in colour.',
    types: [
      ['Bullet', 'a visible camera on a bracket, aimed down a driveway or along a wall'],
      ['Dome and turret', 'compact, under an eave or on a ceiling, and harder to knock off its aim'],
      ['PTZ', 'pan, tilt and zoom: one camera that can be steered over a large yard'],
      ['Analogue HD or IP', 'two ways of carrying the picture: coaxial cable to a DVR, or network cable to an NVR'],
    ],
    why: {
      home: 'See who is at the gate before you open it, and look in on the house from your phone.',
      business: 'A record of every doorway, till and delivery, and a deterrent that works whether or not anyone is watching.',
    },
    brand: 'Among the makes we fit: Hikvision.',
  },
  {
    id: 'beams',
    name: 'Window & door beams',
    at: [12.8, 16.4],
    what: 'An invisible line across a window, a sliding door or a boundary wall. Break it, and the alarm trips.',
    how: 'A transmitter sends beams of infrared light to a receiver facing it. While the receiver sees them, all is quiet. A body passing between the two blocks the beams, and the receiver signals the control panel. Units with two or more beams trip only when all are cut together, so a bird or a leaf does not set them off.',
    types: [
      ['Window and door beams', 'slim columns on either side of an opening'],
      ['Perimeter beams', 'weatherproof pairs along a wall or across a driveway'],
      ['Curtain sensors', 'one unit above a window that senses movement in a thin sheet below it'],
    ],
    why: {
      home: 'They catch an intruder outside, before a door or a window is forced, and they can stay armed while the family is home.',
      business: 'A yard, a roller door or a shopfront is covered after hours without a sensor in every room.',
    },
  },
  {
    id: 'motion',
    name: 'Motion sensors',
    at: [10.4, 10.2],
    what: 'The "eyes" in the corner of a room. They sense warmth, not pictures, and trip the alarm when someone moves through the room.',
    how: 'The common kind is passive infrared (PIR), and it works on a change in temperature. It sends nothing out. A lens divides the room into zones, and a sensor behind it reads the heat that each zone gives off. A person is warmer than the room around them, so a body crossing from one zone into the next changes what the sensor reads, and it signals the panel.',
    types: [
      ['PIR', 'the standard indoor sensor, placed so that people walk across its view'],
      ['Pet-tolerant PIR', 'ignores a dog or a cat up to a set weight'],
      ['Dual technology', 'adds a microwave sensor and trips only when both agree: for garages, and rooms with sun or draughts'],
      ['Outdoor detectors', 'sealed against the weather, with two sensing elements that must both be triggered'],
    ],
    why: {
      home: 'If someone does get past a door or a window, the room itself raises the alarm.',
      business: 'One sensor covers a whole office, storeroom or shop floor after closing.',
    },
    brand: 'Among the makes we fit: Texecom.',
  },
  {
    id: 'smoke',
    name: 'Smoke detectors',
    at: [12, 5.6],
    what: 'A fire sensor on the ceiling. It raises the alarm while a fire is still only smoke.',
    how: 'Inside the unit is a small dark chamber, with a light in it and a sensor placed where that light cannot reach. Smoke drifting in scatters the light onto the sensor, and the detector trips. Linked to the alarm panel, it works whether the alarm is armed or not: the panel sounds the siren and passes the signal to the control room.',
    types: [
      ['Optical', 'the common kind: quick to notice a slow, smouldering fire'],
      ['Linked to the alarm', 'reports to the panel like any other zone, by wire or by radio'],
      ['Stand-alone', 'runs on a battery and has a sounder of its own'],
    ],
    why: {
      home: 'A fire at night is noticed while there is still time to get everyone out.',
      business: 'Offices, storerooms and shop floors are watched after hours, when nobody is there to smell smoke.',
    },
  },
  {
    id: 'panel',
    name: 'Control panel & keypad',
    at: [18.5, 11.4],
    what: 'The brain of the alarm. Every sensor reports to it, and it decides when to sound the siren and call the control room.',
    how: 'Each sensor is wired to a zone of its own on the panel, or linked to it by radio. You arm and disarm at a keypad, with a remote or from a phone. When an armed zone trips, the panel sounds the siren and its communicator sends the signal to our control room. A backup battery keeps it running through a power cut.',
    types: [
      ['Keypad', 'where the system is armed, disarmed and checked'],
      ['Siren', 'one inside the house and one outside'],
      ['Communicator', 'the radio or cellular link to the control room'],
      ['Stay and away arming', 'arm the outside while you are home, and everything when you leave'],
    ],
    why: {
      home: 'One place to switch the whole house on at night, with the doors and beams armed and the bedrooms left free.',
      business: 'Each keyholder has a code of their own, so the panel’s log shows who opened up and who locked up.',
    },
    brand: 'Among the makes we fit: Texecom.',
  },
  {
    id: 'recorder',
    name: 'Recorders: DVR & NVR',
    at: [19.5, 4.6],
    what: 'The box the cameras report to. It keeps their footage on a hard drive, and puts the pictures on a screen or a phone.',
    how: 'Video from every camera is compressed and written to the drive, the oldest footage making way for the newest. How many days it keeps depends on the size of the drive, the number of cameras and how sharp their pictures are. Linked to the internet, it shows live and recorded video on your phone.',
    types: [
      ['DVR', 'for analogue HD cameras on coaxial cable'],
      ['NVR', 'for IP cameras on network cable, which can carry their power as well'],
      ['Hybrid', 'takes both, so an older system can grow'],
      ['By channels', 'sized for 4, 8, 16 or 32 cameras'],
    ],
    why: {
      home: 'When something has happened, the footage is there to look back on and to hand over.',
      business: 'Weeks of footage for disputes, losses and insurance. Kept locked away: whoever takes the recorder takes the evidence.',
    },
    brand: 'Among the makes we fit: Hikvision.',
  },
  {
    id: 'panic',
    name: 'Panic buttons',
    at: [24.9, 10.6],
    what: 'A button that calls for help at once, whether or not the alarm is armed.',
    how: 'A fixed button is wired to the panel; a remote button reaches it by radio. Either way the panel treats it as its most urgent zone and sends the signal straight to the control room, with the siren sounding or in silence.',
    types: [
      ['Fixed', 'beside a bed, under a counter, at a front desk'],
      ['Remote', 'on a key ring, or worn on a cord'],
      ['Silent', 'raises the alarm without a sound in the room'],
    ],
    why: {
      home: 'Help is one press away for everyone in the house, at night or in the driveway.',
      business: 'Staff at a till or a front desk can call for help without drawing attention to it.',
    },
  },
];
