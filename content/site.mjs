// The facts and the words for every page of the site, in one place. Everything here comes from the information the client supplied
// (services, the base in Newcastle Central, the Amajuba District, client deployments across KwaZulu-Natal, the 24-hour control room and
// armed response, the contact details). Nothing is added to it: no response times, years in business, accreditations or prices (the owner's
// instruction: no prices anywhere; the call to action is to request an onsite quote).
// Have the wording approved by the client. The inner pages are generated from this file (`npm run pages`), and the structured data
// (JSON-LD) of every page is built from it at build time (vite-plugins/seo.mjs).

export const site = {
  name: 'Global Security Solutions',
  phone: '034 315 4237',
  tel: '+27343154237',
  fax: '034 315 4257',
  faxIntl: '+27343154257',
  email: 'globalsecurity@telkomsa.net',
  street: '89 Scott Street, Newcastle Central',
  city: 'Newcastle',
  region: 'KwaZulu-Natal',
  regionCode: 'ZA-KZN',
  postal: '2940',
  country: 'ZA',
  // Newcastle city-centre coordinates: replace with the exact pin of 89 Scott Street (from the Google Business Profile) when it is to hand.
  geo: { lat: -27.7575, lon: 29.9319 },
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Global+Security+Solutions+89+Scott+Street+Newcastle+2940',
  locale: 'en-ZA',
};

// where the business works, as named by the client
// the one call to action: no prices are shown, the customer asks for an onsite quote
export const quote = { label: 'Request an onsite quote', subject: (what) => 'Onsite quote request — ' + what };

export const areaServed = [
  { type: 'City', name: 'Newcastle' },
  { type: 'AdministrativeArea', name: 'Amajuba District' },
  { type: 'AdministrativeArea', name: 'KwaZulu-Natal' },
];

export const services = [
  {
    slug: 'alarm-systems',
    name: 'Alarm systems & intruder detection',
    card: 'Alarm systems for homes and businesses, supplied and installed by our technicians.',
    title: 'Alarm Systems & Intruder Detection in Newcastle',
    description: 'Alarm systems and intruder detection for Newcastle and Amajuba homes and businesses, installed by our technicians and linked to a 24-hour control room.',
    h1: 'Alarm systems & intruder detection in Newcastle',
    lead: 'Alarm systems for homes and businesses, supplied and installed by our technicians, and backed by a control room that operates around the clock.',
    points: ['Alarm systems for homes and businesses', 'Beams and motion sensors, wired to signal our control room the moment they are triggered', 'Supply, installation and maintenance by our technicians', 'Integration with armed response'],
    body: [
      'Every alarm, panic button and sensor trigger reaches our control room, which operates around the clock. An operator checks the signal and, when a response is needed, armed response vehicles are dispatched, day or night, weekends and public holidays included.',
      'Every property is different, so we start with a conversation and a site visit to understand what you need to protect, then design the system around it.',
    ],
    interest: 'Alarm system',
    related: ['cctv', 'control-room', 'armed-response'],
  },
  {
    slug: 'gate-automation',
    name: 'Gate & access automation',
    card: 'Gate motor installation, gate automation and physical barrier access control.',
    title: 'Gate Motors & Access Control in Newcastle',
    description: 'Gate motor installation, gate automation and physical barrier access control for driveways, complexes and commercial sites in Newcastle and the Amajuba District.',
    h1: 'Gate automation & access control in Newcastle',
    lead: 'We install and automate gate motors and fit physical barrier access control for driveways, complexes and commercial sites.',
    points: ['Gate motor installation', 'Gate automation', 'Physical barrier access control', 'Driveways, complexes and commercial sites'],
    body: [
      'Our technicians supply, install, maintain and integrate gate automation with the rest of the security on your property. For complexes and commercial sites that means gate automation and physical access control for driveways and entrances, backed by our control room and armed response.',
      'Every site is different, so we start with a conversation and a site visit, then design the system around the property.',
    ],
    interest: 'Gate automation',
    related: ['alarm-systems', 'cctv', 'security-hardware'],
  },
  {
    slug: 'cctv',
    name: 'CCTV & surveillance',
    card: 'Closed-circuit television systems and surveillance hardware for homes, shops and sites.',
    title: 'CCTV & Surveillance Systems in Newcastle',
    description: 'CCTV systems and surveillance hardware for homes, shops and sites in Newcastle and the Amajuba District, supplied and installed by our technicians.',
    h1: 'CCTV & surveillance in Newcastle',
    lead: 'We supply and install closed-circuit television systems and surveillance hardware for homes, shops and sites.',
    points: ['CCTV systems supplied and installed', 'Surveillance hardware', 'Residential and commercial properties', 'Cameras that report to our 24-hour control room'],
    body: [
      'Alarms, cameras and sensors report to our control room, which operates around the clock, with armed response on call. Our technicians supply, install, maintain and integrate CCTV with the other systems on your property.',
      'We start with a conversation and a site visit to understand what you need to watch over, then design the system around it.',
    ],
    interest: 'CCTV',
    related: ['alarm-systems', 'control-room', 'security-hardware'],
  },
  {
    slug: 'security-hardware',
    name: 'Security hardware & equipment',
    card: 'Specialised security equipment and replacement parts, retail and direct.',
    title: 'Security Hardware & Replacement Parts in Newcastle',
    description: 'Specialised security equipment and replacement parts, retail or direct, without installation, from our base in Newcastle Central.',
    h1: 'Security hardware & replacement parts in Newcastle',
    lead: 'Specialised security equipment and replacement parts, retail and direct.',
    points: ['Specialised security equipment', 'Replacement parts', 'Retail or direct, without installation', 'Call, email or visit us at 89 Scott Street, Newcastle Central'],
    body: [
      'As well as installing complete systems, we supply specialised equipment and replacement parts, retail or direct, without installation. Call, email or visit us to arrange a quote.',
    ],
    interest: 'Security hardware / parts',
    related: ['alarm-systems', 'gate-automation', 'cctv'],
  },
  {
    slug: 'control-room',
    name: '24-hour control room',
    card: 'Alarms, cameras and sensors report to a control room that operates around the clock.',
    title: '24-Hour Control Room & Alarm Monitoring in Newcastle',
    description: 'Our control room operates 24 hours a day. Alarms, cameras and sensors report to it, with armed response on call, weekends and public holidays included.',
    h1: '24-hour control room & monitoring in Newcastle',
    lead: 'Alarms, cameras and sensors report to our control room, which operates around the clock, with armed response on call.',
    points: ['24-hour control room', 'Armed response, day and night', 'Weekends and public holidays included', 'Alarms, cameras and sensors report in'],
    body: [
      'Every alarm, panic button and sensor trigger reaches our control room. An operator checks the signal and, when a response is needed, armed response vehicles are dispatched.',
      'The control room is the part of the system that never switches off: it is what turns an alarm, a camera or a sensor into someone who is watching, and someone on the way.',
    ],
    interest: 'Armed response',
    related: ['armed-response', 'alarm-systems', 'cctv'],
  },
  {
    slug: 'armed-response',
    name: 'Armed response',
    card: 'Armed response vehicles dispatched day and night, weekends and public holidays included.',
    title: '24-Hour Armed Response in Newcastle & the Amajuba District',
    description: 'Armed response vehicles dispatched day or night, weekends and public holidays included, from a 24-hour control room in Newcastle.',
    h1: 'Armed response in Newcastle & the Amajuba District',
    lead: 'Armed response vehicles dispatched day and night, weekends and public holidays included.',
    points: ['Armed response vehicles dispatched day or night', 'Weekends and public holidays included', 'Backed by our 24-hour control room', 'Integrated with alarm systems, CCTV and sensors'],
    body: [
      'Every alarm, panic button and sensor trigger reaches our control room, which operates around the clock. An operator checks the signal and, when a response is needed, armed response vehicles are dispatched.',
      'Armed response is available day and night, including weekends and public holidays. Call, email or visit us to arrange a quote or a site visit.',
    ],
    interest: 'Armed response',
    related: ['control-room', 'alarm-systems', 'cctv'],
  },
];

export const areas = [
  {
    slug: 'newcastle',
    name: 'Newcastle',
    title: 'Security Company in Newcastle, KwaZulu-Natal',
    description: 'Alarm systems, CCTV, gate automation and security hardware from our base at 89 Scott Street, Newcastle Central, with a 24-hour control room and armed response.',
    h1: 'Security in Newcastle, KwaZulu-Natal',
    lead: 'Global Security Solutions is based at 89 Scott Street, Newcastle Central. We supply, install and maintain security systems and equipment for homes and businesses in Newcastle.',
    body: [
      'Our technicians supply, install, maintain and integrate alarm systems, gate automation, CCTV and security hardware. We also supply specialised equipment and replacement parts, retail or direct, without installation.',
      'Our control room operates 24 hours a day and armed response is available day and night, including weekends and public holidays. Call, email or visit us at 89 Scott Street, Newcastle Central to arrange a quote or a site visit.',
    ],
    related: ['amajuba-district', 'kwazulu-natal'],
  },
  {
    slug: 'amajuba-district',
    name: 'Amajuba District',
    title: 'Security Services in the Amajuba District',
    description: 'Alarm systems, CCTV, gate automation and security hardware for homes and businesses in Newcastle and the surrounding Amajuba District, with 24-hour armed response.',
    h1: 'Security services in the Amajuba District',
    lead: 'We cover Newcastle and the surrounding Amajuba District, supplying, installing and maintaining security systems and equipment for homes and businesses.',
    body: [
      'Alarm systems, gate automation, CCTV and security hardware are supplied and installed by our technicians, and backed by a control room that operates around the clock, with armed response vehicles dispatched day or night.',
      'Every property is different. We start with a conversation and a site visit, then design the system around the property. To find out how we can help where you are, call, email or visit us.',
    ],
    related: ['newcastle', 'kwazulu-natal'],
  },
  {
    slug: 'kwazulu-natal',
    name: 'KwaZulu-Natal',
    title: 'Security Systems Across KwaZulu-Natal',
    description: 'Based in Newcastle, with client deployments reaching further across KwaZulu-Natal. Alarm systems, CCTV, gate automation and security hardware.',
    h1: 'Security systems across KwaZulu-Natal',
    lead: 'We are based in Newcastle Central, with client deployments reaching further across KwaZulu-Natal.',
    body: [
      'Our technicians supply, install, maintain and integrate alarm systems, gate automation, CCTV and security hardware, and we supply specialised equipment and replacement parts, retail or direct, without installation.',
      'Our control room and armed response are available 24 hours a day. If your property is outside Newcastle and the Amajuba District, call or email us to discuss where you are and what you need.',
    ],
    related: ['newcastle', 'amajuba-district'],
  },
];

export const hubs = {
  services: {
    path: '/services/',
    title: 'Security Services in Newcastle: Alarms, CCTV, Gates, Control Room, Armed Response',
    description: 'Alarm systems, gate automation, CCTV, security hardware, a 24-hour control room and armed response from Global Security Solutions in Newcastle, KwaZulu-Natal.',
    h1: 'Security services in Newcastle',
    lead: 'We supply, install, maintain and integrate the systems that protect a property, and back them with a control room and armed response.',
  },
  areas: {
    path: '/areas/',
    title: 'Areas We Serve: Newcastle, the Amajuba District and KwaZulu-Natal',
    description: 'Global Security Solutions is based in Newcastle Central and covers Newcastle and the Amajuba District, with client deployments across KwaZulu-Natal.',
    h1: 'Areas we serve',
    lead: 'Based in Newcastle Central, covering Newcastle and the surrounding Amajuba District, with client deployments reaching further across KwaZulu-Natal.',
  },
};

// the structure shared by the work on every service
export const process = [
  ['A conversation and a site visit', 'Every property is different, so we start by understanding what you need to protect.'],
  ['A system designed around it', 'The system is designed around the property.'],
  ['Supplied, installed and maintained', 'Our technicians supply, install and maintain it.'],
  ['Backed around the clock', 'Our control room and armed response stand behind it, day and night, weekends and public holidays included.'],
];

export const pagePath = {
  service: (s) => `/services/${s.slug}/`,
  area: (a) => `/areas/${a.slug}/`,
};
