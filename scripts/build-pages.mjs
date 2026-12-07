// Generates the inner pages (service pages, area pages and their two hubs) from content/site.mjs.
//   npm run pages        (it also runs before every build, so the pages never drift from the content)
// Output: services/index.html, services/<slug>/index.html, areas/index.html, areas/<slug>/index.html (committed, so the dev server serves them).
// Each page carries only its own title, description and body: the canonical, geo, Open Graph and JSON-LD come from vite-plugins/seo.mjs.
// They are plain, fast pages in the look of the home page: the same grey plaster and type, and where there is one a still
// picture that goes with the page (public/stills/*.webp), taken from the home page's own wall and night map. They load no
// animation code.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { site, services, areas, hubs, process as steps, quote, pagePath } from '../content/site.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (s) => esc(s).replace(/"/g, '&quot;');
const mail = (what) => `mailto:${site.email}?subject=${encodeURIComponent(quote.subject(what))}`;
const nb = (s) => s.replace(/ /g, '&nbsp;');
const mark = readFileSync(resolve(root, 'public/logo-mark.svg'), 'utf8')
  .replace(/<svg[^>]*>/, '<svg class="brand__mark" viewBox="10 6 120 158" aria-hidden="true" focusable="false">')
  .replace(/\s+/g, ' ');

const serviceLinks = services.map((s) => `<li><a href="${pagePath.service(s)}">${esc(s.name)}</a></li>`).join('');
const areaLinks = areas.map((a) => `<li><a href="${pagePath.area(a)}">${esc(a.name)}</a></li>`).join('');

// The still pictures (public/stills/<name>.webp): what each shows, and its kind.
//   stone  a sculpture in the plaster, or the streets cut in it: its edges fade into the page's own plaster
//   night  the night map: a dark picture in a frame
// The maps are drawn from OpenStreetMap's data, so they carry its credit wherever they are shown.
const STILLS = {
  camera: ['A CCTV bullet camera on its wall bracket, sculpted in grey stone', 'stone'],
  'motion-sensor': ['An indoor motion sensor, sculpted in grey stone', 'stone'],
  'gate-motor': ['A sliding-gate motor, sculpted in grey stone', 'stone'],
  cables: ['A run of three cables in saddle clips down a plaster wall, the middle cable pink', 'stone'],
  streets: ['The streets of Newcastle, KwaZulu-Natal, cut into grey plaster', 'stone', true],
  'night-signal': ['A night map of Newcastle: an alarm signal runs through the streets in pink to the control room at 89 Scott Street', 'night', true],
  'night-route': ['A night map of Newcastle: the way of a response vehicle through the streets, drawn in pink', 'night', true],
};
// which still goes with which service (by slug)
const serviceStill = {
  'alarm-systems': 'motion-sensor',
  'gate-automation': 'gate-motor',
  cctv: 'camera',
  'security-hardware': 'cables',
  'control-room': 'night-signal',
  'armed-response': 'night-route',
};
// the size of a WebP picture, read from the file itself (so the pages never carry a wrong width or height)
function webpSize(file) {
  const b = readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') throw new Error(`not a WebP file: ${file}`);
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') {
    const n = b.readUInt32LE(21);
    return [(n & 0x3fff) + 1, ((n >>> 14) & 0x3fff) + 1];
  }
  if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  throw new Error(`a kind of WebP file this script does not read: ${file}`);
}
const missing = new Set();
const img = (id, first) => {
  const file = resolve(root, `public/stills/${id}.webp`);
  if (!STILLS[id] || !existsSync(file)) {
    missing.add(id);
    return '';
  }
  const [w, h] = webpSize(file);
  return `<img src="/stills/${id}.webp" alt="${attr(STILLS[id][0])}" width="${w}" height="${h}" decoding="async"${first ? ' fetchpriority="high"' : ' loading="lazy"'} />`;
};
const CREDIT = '<figcaption>Streets © <a href="https://www.openstreetmap.org/copyright" rel="noopener">OpenStreetMap</a> contributors</figcaption>';
// the still that goes with a page (nothing, if the page has none)
const figure = (id) => {
  const picture = img(id, true);
  return picture ? `<figure class="shot shot--${STILLS[id][1]}">${picture}${STILLS[id][2] ? CREDIT : ''}</figure>` : '';
};
// the three pieces of equipment, side by side
const trio = () => {
  const three = ['camera', 'motion-sensor', 'gate-motor'].map((id) => img(id, true));
  return three.every(Boolean) ? `<div class="shot shot--trio">${three.join('')}</div>` : '';
};

function layout({ title, description, crumbs, content, what }) {
  const trail = crumbs.map(([label, href]) => (href ? `<li><a href="${href}">${esc(label)}</a></li>` : `<li aria-current="page">${esc(label)}</li>`)).join('');
  return `<!doctype html>
<html lang="en-ZA">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${esc(title)} | ${site.name}</title>
    <meta name="description" content="${attr(description)}" />
    <meta name="theme-color" content="#BFBFBF" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <!--seo-->
  </head>
  <body class="inner">
    <a class="skip" href="#main">Skip to the content</a>
    <header class="hdr">
      <a class="brand" href="/" aria-label="${site.name}, home">
        ${mark}
        <span class="brand__word"><b>Global</b><i>Security Solutions</i></span>
      </a>
      <nav class="hdr__nav" aria-label="Main"><a href="/services/">Services</a><a href="/areas/">Areas</a></nav>
      <div class="hdr__end">
        <a class="hdr__tel" href="tel:${site.tel}"><span class="sr-only">Call </span>${nb(site.phone)}</a>
        <a class="btn btn--pink hdr__quote" href="${mail(what)}">${quote.label}</a>
      </div>
    </header>
    <main id="main">
      <nav class="crumbs" aria-label="Breadcrumb"><ol>${trail}</ol></nav>
${content}
    </main>
    <footer class="foot">
      <div class="foot__grid">
        <div>
          <p class="foot__name">${site.name}</p>
          <address>
            ${esc(site.street)}, ${site.postal}<br />
            <a href="tel:${site.tel}">${nb(site.phone)}</a> · Fax ${nb(site.fax)}<br />
            <a href="mailto:${site.email}">${site.email}</a><br />
            <a href="${site.mapsUrl}" target="_blank" rel="noopener">Directions<span class="sr-only"> (opens in a new tab)</span></a>
          </address>
        </div>
        <nav aria-label="Services"><p class="foot__h">Services</p><ul>${serviceLinks}</ul></nav>
        <nav aria-label="Areas"><p class="foot__h">Areas</p><ul>${areaLinks}</ul></nav>
      </div>
      <p class="foot__bar"><span>© <span id="year">2026</span> ${site.name}</span><a href="/">Home</a></p>
    </footer>
    <script type="module" src="/src/inner.js"></script>
  </body>
</html>
`;
}

const cta = (what) => `<p class="cta"><a class="btn btn--pink" href="${mail(what)}">${quote.label}</a><a class="btn btn--line" href="tel:${site.tel}">Call ${nb(site.phone)}</a></p>`;

// the head of a page: its words, and beside them its still, where it has one (shot: the still's markup, or nothing)
const hero = (kicker, h1, lead, what, shot) => `      <section class="hero${shot ? '' : ' hero--plain'}">
        <div class="hero__copy">
          <p class="kicker"><span>${esc(kicker)}</span></p>
          <h1 class="h1">${esc(h1)}</h1>
          <p class="lead">${esc(lead)}</p>
          ${cta(what)}
        </div>
        ${shot}
      </section>`;

const cards = (items) => `<ul class="cards">${items.join('')}</ul>`;
const card = (href, name, text) => `<li><a class="card" href="${href}"><h3>${esc(name)}</h3><p>${esc(text)}</p><span aria-hidden="true">→</span></a></li>`;

const out = [];

/* ---- service pages ---- */
for (const s of services) {
  const related = s.related.map((slug) => services.find((x) => x.slug === slug)).map((r) => card(pagePath.service(r), r.name, r.card));
  const process = steps.map(([h, t], i) => `<li><span>${String(i + 1).padStart(2, '0')}</span><div><h3>${esc(h)}</h3><p>${esc(t)}</p></div></li>`).join('');
  const hardware = s.slug === 'security-hardware';
  const content = `${hero('Services', s.h1, s.lead, s.name, figure(serviceStill[s.slug]))}
      <section class="block">
        <h2>What is included</h2>
        <ul class="ticks">${s.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
        ${s.body.map((p) => `<p>${esc(p)}</p>`).join('\n        ')}
      </section>
      ${hardware ? '' : `<section class="block"><h2>How we work</h2><ol class="steps">${process}</ol></section>`}
      <section class="block">
        <h2>Where we work</h2>
        <p>Based at ${esc(site.street)}, we cover Newcastle and the surrounding Amajuba District, with client deployments reaching further across KwaZulu-Natal.</p>
        ${cards(areas.map((a) => card(pagePath.area(a), a.name, a.lead)))}
      </section>
      <section class="block">
        <h2>Related services</h2>
        ${cards(related)}
      </section>
      <section class="band">
        <h2>Every property is different.</h2>
        <p>Call, email or visit us to arrange a quote or a site visit.</p>
        ${cta(s.name)}
      </section>`;
  out.push([`services/${s.slug}/index.html`, layout({ title: s.title, description: s.description, crumbs: [['Home', '/'], ['Services', '/services/'], [s.name]], content, what: s.name })]);
}

/* ---- area pages ---- */
for (const a of areas) {
  const related = a.related.map((slug) => areas.find((x) => x.slug === slug)).map((r) => card(pagePath.area(r), r.name, r.lead));
  const what = `Security in ${a.name}`;
  const content = `${hero('Areas we serve', a.h1, a.lead, what, figure('streets'))}
      <section class="block">
        <h2>${esc(a.name)}</h2>
        ${a.body.map((p) => `<p>${esc(p)}</p>`).join('\n        ')}
      </section>
      <section class="block">
        <h2>What we offer</h2>
        ${cards(services.map((s) => card(pagePath.service(s), s.name, s.card)))}
      </section>
      <section class="block">
        <h2>Other areas</h2>
        ${cards(related)}
      </section>
      <section class="band">
        <h2>Every property is different.</h2>
        <p>Call, email or visit us at ${esc(site.street)} to arrange a quote or a site visit.</p>
        ${cta(what)}
      </section>`;
  out.push([`areas/${a.slug}/index.html`, layout({ title: a.title, description: a.description, crumbs: [['Home', '/'], ['Areas', '/areas/'], [a.name]], content, what })]);
}

/* ---- hubs ---- */
{
  const h = hubs.services;
  const content = `${hero('Services', h.h1, h.lead, 'Security services', trio())}
      <section class="block">
        <h2>What we do</h2>
        ${cards(services.map((s) => card(pagePath.service(s), s.name, s.card)))}
      </section>
      <section class="band">
        <h2>Every property is different.</h2>
        <p>We start with a conversation and a site visit, then design the system around it.</p>
        ${cta('Security services')}
      </section>`;
  out.push(['services/index.html', layout({ title: h.title, description: h.description, crumbs: [['Home', '/'], ['Services']], content, what: 'Security services' })]);
}
{
  const h = hubs.areas;
  const content = `${hero('Areas', h.h1, h.lead, 'Security services', figure('streets'))}
      <section class="block">
        <h2>Where we work</h2>
        ${cards(areas.map((a) => card(pagePath.area(a), a.name, a.lead)))}
      </section>
      <section class="band">
        <h2>Where is your property?</h2>
        <p>Call or email us to find out how we can help where you are.</p>
        ${cta('Security services')}
      </section>`;
  out.push(['areas/index.html', layout({ title: h.title, description: h.description, crumbs: [['Home', '/'], ['Areas']], content, what: 'Security services' })]);
}

for (const [file, html] of out) {
  const path = resolve(root, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, html);
}
console.log(`pages: wrote ${out.length} files${missing.size ? `\n  still pictures not found, so their pages go without one: ${[...missing].join(', ')} (public/stills/)` : ''}`);
