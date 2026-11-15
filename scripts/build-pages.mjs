// Generates the inner pages (service pages, area pages and their two hubs) from content/site.mjs.
//   npm run pages        (it also runs before every build, so the pages never drift from the content)
// Output: services/index.html, services/<slug>/index.html, areas/index.html, areas/<slug>/index.html (committed, so the dev server serves them).
// Each page carries only its own title, description and body: the canonical, geo, Open Graph and JSON-LD come from vite-plugins/seo.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { site, services, areas, hubs, process as steps, quote, pagePath } from '../content/site.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (s) => esc(s).replace(/"/g, '&quot;');
const mail = (what) => `mailto:${site.email}?subject=${encodeURIComponent(quote.subject(what))}`;
const nb = (s) => s.replace(/ /g, '&nbsp;');

const serviceLinks = services.map((s) => `<li><a href="${pagePath.service(s)}">${esc(s.name)}</a></li>`).join('');
const areaLinks = areas.map((a) => `<li><a href="${pagePath.area(a)}">${esc(a.name)}</a></li>`).join('');

function layout({ title, description, crumbs, content }) {
  const trail = crumbs.map(([label, href], i) => (href ? `<li><a href="${href}">${esc(label)}</a></li>` : `<li aria-current="page">${esc(label)}</li>`)).join('');
  return `<!doctype html>
<html lang="en-ZA">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${esc(title)} | ${site.name}</title>
    <meta name="description" content="${attr(description)}" />
    <meta name="theme-color" content="#07060b" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <!--seo-->
  </head>
  <body class="inner">
    <a class="skip" href="#main">Skip to the content</a>
    <header class="top">
      <a class="top__brand" href="/" aria-label="${site.name}, home"><img src="/logo-mark.svg" alt="" width="34" height="45" /><span>Global <i>Security Solutions</i></span></a>
      <nav class="top__nav" aria-label="Main">
        <a href="/services/">Services</a>
        <a href="/areas/">Areas</a>
        <a class="top__tel" href="tel:${site.tel}">${nb(site.phone)}</a>
      </nav>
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
      <p class="foot__bar">© <span id="year">2026</span> ${site.name} · <a href="/">Home</a></p>
    </footer>
    <script type="module" src="/src/inner.js"></script>
  </body>
</html>
`;
}

const cta = (what) => `<div class="cta"><a class="btn btn--pink" href="${mail(what)}">${quote.label}</a><a class="btn btn--ghost" href="tel:${site.tel}">Call ${nb(site.phone)}</a></div>`;

const hero = (kicker, h1, lead, what) => `      <section class="hero">
        <p class="kicker">${esc(kicker)}</p>
        <h1>${esc(h1)}</h1>
        <p class="lead">${esc(lead)}</p>
        ${cta(what)}
      </section>`;

const cards = (items) => `<ul class="cards">${items.join('')}</ul>`;
const card = (href, name, text) => `<li><a class="card" href="${href}"><h3>${esc(name)}</h3><p>${esc(text)}</p><span aria-hidden="true">→</span></a></li>`;

const out = [];

/* ---- service pages ---- */
for (const s of services) {
  const related = s.related.map((slug) => services.find((x) => x.slug === slug)).map((r) => card(pagePath.service(r), r.name, r.card));
  const process = steps.map(([h, t], i) => `<li><span>${String(i + 1).padStart(2, '0')}</span><div><h3>${esc(h)}</h3><p>${esc(t)}</p></div></li>`).join('');
  const hardware = s.slug === 'security-hardware';
  const content = `${hero('Services', s.h1, s.lead, s.name)}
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
  out.push([`services/${s.slug}/index.html`, layout({ title: s.title, description: s.description, crumbs: [['Home', '/'], ['Services', '/services/'], [s.name]], content })]);
}

/* ---- area pages ---- */
for (const a of areas) {
  const related = a.related.map((slug) => areas.find((x) => x.slug === slug)).map((r) => card(pagePath.area(r), r.name, r.lead));
  const content = `${hero('Areas we serve', a.h1, a.lead, `Security in ${a.name}`)}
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
        ${cta(`Security in ${a.name}`)}
      </section>`;
  out.push([`areas/${a.slug}/index.html`, layout({ title: a.title, description: a.description, crumbs: [['Home', '/'], ['Areas', '/areas/'], [a.name]], content })]);
}

/* ---- hubs ---- */
{
  const h = hubs.services;
  const content = `${hero('Services', h.h1, h.lead, 'Security services')}
      <section class="block">
        <h2>What we do</h2>
        ${cards(services.map((s) => card(pagePath.service(s), s.name, s.card)))}
      </section>
      <section class="band">
        <h2>Every property is different.</h2>
        <p>We start with a conversation and a site visit, then design the system around it.</p>
        ${cta('Security services')}
      </section>`;
  out.push(['services/index.html', layout({ title: h.title, description: h.description, crumbs: [['Home', '/'], ['Services']], content })]);
}
{
  const h = hubs.areas;
  const content = `${hero('Areas', h.h1, h.lead, 'Security services')}
      <section class="block">
        <h2>Where we work</h2>
        ${cards(areas.map((a) => card(pagePath.area(a), a.name, a.lead)))}
      </section>
      <section class="band">
        <h2>Where is your property?</h2>
        <p>Call or email us to find out how we can help where you are.</p>
        ${cta('Security services')}
      </section>`;
  out.push(['areas/index.html', layout({ title: h.title, description: h.description, crumbs: [['Home', '/'], ['Areas']], content })]);
}

for (const [file, html] of out) {
  const path = resolve(root, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, html);
}
console.log(`pages: wrote ${out.length} files`);
