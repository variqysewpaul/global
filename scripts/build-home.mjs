// Writes the home page (index.html) from content/home.mjs and content/site.mjs, so the words and the facts live in one place.
// It runs as part of `npm run pages` and before every build. Edit the content files, not index.html.
//
// The page is the stone wall and everything on it: three pieces of equipment, a house whose systems are explained one by
// one, armed response (where the wall becomes the night map of Newcastle and comes back), the company, the owner, the team
// and the quote. src/preview.js runs the wall and src/page.js the parts after the three pieces; with no WebGL2 the page is
// still all there to read.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { site, services, areas, quote, pagePath } from '../content/site.mjs';
import * as home from '../content/home.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (s) => esc(s).replace(/"/g, '&quot;');
const nb = (s) => s.replace(/ /g, '&nbsp;');
// *words* become <em>
const em = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
const mail = (what) => `mailto:${site.email}?subject=${encodeURIComponent(what ? quote.subject(what) : 'Onsite quote request')}`;
const no = (i) => String(i).padStart(2, '0');
const service = (slug) => {
  const s = services.find((x) => x.slug === slug);
  if (!s) throw new Error(`content/home.mjs names a service that content/site.mjs does not have: ${slug}`);
  return s;
};
const todo = (text, cls = '') => `<p class="pv-todo${cls ? ' ' + cls : ''}">${esc(text)}</p>`;
// the small label over a part of the page; where the part belongs to a service, the label is the way to that service's page
const kicker = (n, label, slug) =>
  `<p class="kicker"><span>${no(n)}</span>${slug ? `<a href="${pagePath.service(service(slug))}">${esc(label)}<b aria-hidden="true"> →</b><span class="sr-only"> (the service's page)</span></a>` : `<i>${esc(label)}</i>`}</p>`;
// the same way again, spelt out under the words where there is room for it (a wide screen); the label above is the one
// that is read out and reached by keyboard, so this one keeps out of their way
const more = (slug) => `<p class="pv-more" aria-hidden="true"><a class="link" href="${pagePath.service(service(slug))}" tabindex="-1">${esc(service(slug).name)}<span> →</span></a></p>`;

const mark = readFileSync(resolve(root, 'public/logo-mark.svg'), 'utf8')
  .replace(/<svg[^>]*>/, '<svg class="brand__mark" viewBox="10 6 120 158" width="34" height="45" aria-hidden="true" focusable="false">')
  .replace(/\s+/g, ' ');

/* ---- 01 to 03: the three pieces ---- */
const pieces = home.pieces
  .map(
    (p, i) => `      <section class="pv-sec"${i === 0 ? ' id="top"' : ''}>
        <div class="pv-copy">
          ${kicker(i + 1, p.kicker, p.service)}
          <${i === 0 ? 'h1 class="display"' : 'h2 class="h1"'}>${em(p.title)}</${i === 0 ? 'h1' : 'h2'}>
          <p class="lede">${esc(p.lede)}</p>
          ${more(p.service)}
        </div>
      </section>`,
  )
  .join('\n');

/* ---- 05: armed response ---- */
const steps = home.response.steps
  .map(
    (s, i) => `          <div class="rs-copy rs-copy--${s.night ? 'night' : 'day'}${i === 0 ? ' is-on' : ''}">
            ${kicker(5, s.kicker, s.service)}
            <h2 class="h1">${em(s.title)}</h2>
            <p class="lede">${esc(s.lede)}</p>${s.fine ? `\n            <p class="rs-fine">${esc(s.fine)}</p>` : ''}${s.service ? `\n            ${more(s.service)}` : ''}${s.quote ? `\n            <p class="cta"><a class="btn btn--pink" href="${mail(s.quote)}">${quote.label}</a></p>` : ''}${s.todo ? `\n            ${todo(s.todo)}` : ''}
          </div>`,
  )
  .join('\n');

/* ---- 06: the company ---- */
const areaLinks = areas.map((a) => `<a href="${pagePath.area(a)}">${esc(a.name)}</a>`).join(' · ');
const facts = home.company.facts.map(([label, value]) => `            <div><dt>${esc(label)}</dt>${value === null ? '<dd class="is-todo">to come</dd>' : `<dd>${esc(value)}</dd>`}</div>`);
facts.splice(facts.length - 1, 0, `            <div><dt>Areas</dt><dd class="ab-areas">${areaLinks}</dd></div>`);

/* ---- 08: the team ---- */
const crews = home.team.crews
  .map(
    ([name, one, does]) => `          <li class="pv-rise">
            <figure class="pv-frame"><figcaption>Photograph to come<b>${esc(one)}</b></figcaption></figure>
            <h3>${esc(name)}</h3>
            <p>${esc(does)}</p>
          </li>`,
  )
  .join('\n');

const html = `<!doctype html>
<!-- Written by scripts/build-home.mjs from content/home.mjs and content/site.mjs: edit those, not this file (npm run pages).
     Everything marked "Placeholder", "Draft" or "to come" waits for the client: see CLIENT.md. -->
<html lang="en-ZA">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${esc(home.head.title)}</title>
    <meta name="description" content="${attr(home.head.description)}" />
    <meta name="theme-color" content="#BFBFBF" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <!--seo-->
  </head>
  <body class="pv">
    <a class="skip" href="#main">Skip to the content</a>
    <canvas id="wall" aria-hidden="true"></canvas>
    <!-- the night camera's picture: only armed response uses it, and it lets the wall show wherever the night has not reached -->
    <canvas id="scope" aria-hidden="true"></canvas>
    <header class="pv-hdr">
      <a class="brand" href="/" aria-label="${site.name}, home">
        ${mark}
        <span class="brand__word"><b>Global</b><i>Security Solutions</i></span>
      </a>
      <nav class="pv-nav" aria-label="Main"><a href="/services/">Services</a><a href="/areas/">Areas</a><a href="#company">Company</a><a href="#quote">Contact</a></nav>
      <div class="pv-end">
        <a class="pv-quote" href="${mail()}">${quote.label}</a>
        <a class="pv-tel" href="tel:${site.tel}"><span class="sr-only">Call </span>${nb(site.phone)}</a>
      </div>
    </header>
    <main id="main" tabindex="-1">
${pieces}

      <!-- 04. A house, and what is fitted in it. The wall draws the house into .hs-fit: a 3D model that turns to show each
           part (src/art/house.js), or a plan until the model has come. It stays on the screen while the parts of the system
           go by beside it (under it, on a phone); the numbers on it and the list of parts are made by src/page.js from
           content/systems.mjs (draft wording). -->
      <section class="pv-house" id="system">
        <div class="hs-plan">
          <div class="hs-box">
            <div class="hs-fit"></div>
          </div>
        </div>
        <div class="hs-side">
          <div class="hs-head">
            ${kicker(4, home.house.kicker)}
            <h2 class="h2">${em(home.house.title)}</h2>
            <p class="lede"><span data-fine>Click</span><span data-touch>Tap</span> ${esc(home.house.lede)}</p>
            ${todo(home.house.todo)}
          </div>
          <ol class="hs-list"></ol>
        </div>
      </section>

      <!-- 05. Armed response: the wall becomes the night map and comes back (src/response.js) -->
      <section class="pv-stage pv-resp" id="response" style="--len: 7">
        <div class="pv-pin">
          <div class="rs-veil" aria-hidden="true"></div>
          <div class="rs-names" aria-hidden="true"></div>
${steps}
          <!-- the response vehicle, as the night camera sees it: the picture itself is drawn by the canvas, into this frame -->
          <figure class="rs-pip" aria-hidden="true"><figcaption>${esc(home.response.pip)}</figcaption></figure>
          <ol class="rs-rail" aria-hidden="true">
            ${home.response.rail.map((r) => `<li>${esc(r)}</li>`).join('\n            ')}
          </ol>
          <div class="rs-hud" aria-hidden="true">
            <p class="rs-clock">${esc(site.city)} <b></b></p>
            <p class="rs-scale"><i></i><b></b></p>
            <p class="rs-north"><i></i>N</p>
          </div>
          <p class="rs-credit"><span class="rs-wide">Streets </span>© <a href="https://www.openstreetmap.org/copyright" rel="noopener">OpenStreetMap</a> contributors</p>
        </div>
      </section>

      <!-- 06. The company. What is known is the client's own; the rest is marked and waits for them. -->
      <section class="pv-flow pv-about" id="company">
        <div class="pv-rise">
          ${kicker(6, home.company.kicker)}
          <h2 class="h2">${em(home.company.title)}</h2>
        </div>
        <div class="ab-grid">
          <div class="ab-text pv-rise">
            <p class="lede">${esc(home.company.lede)}</p>
            ${todo(home.company.todo)}
            <p class="ab-story">${esc(home.company.story)}</p>
          </div>
          <dl class="ab-facts pv-rise">
${facts.join('\n')}
          </dl>
        </div>
        <figure class="pv-frame ab-photo"><figcaption>Photograph to come<b>${esc(home.company.photo)}</b></figcaption></figure>
      </section>

      <!-- 07. The owner: all of it waits for the client -->
      <section class="pv-flow pv-owner" id="owner">
        <figure class="pv-frame ow-photo"><figcaption>Photograph to come<b>${esc(home.owner.photo)}</b></figcaption></figure>
        <div class="ow-text pv-rise">
          ${kicker(7, home.owner.kicker)}
          <blockquote class="ow-quote">${esc(home.owner.quote)}</blockquote>
          <p class="ow-name"><b>${esc(home.owner.name)}</b><i>${esc(home.owner.role)}</i></p>
          ${todo(home.owner.todo)}
        </div>
      </section>

      <!-- 08. The team -->
      <section class="pv-flow pv-team" id="team">
        <div class="pv-rise">
          ${kicker(8, home.team.kicker)}
          <h2 class="h2">${em(home.team.title)}</h2>
          <p class="lede">${esc(home.team.lede)}</p>
        </div>
        <ul class="tm-grid">
${crews}
        </ul>
        ${todo(home.team.todo, 'pv-rise')}
      </section>

      <!-- 09. The one call to action -->
      <section class="pv-flow pv-close" id="quote">
        <div class="pv-rise">
          ${kicker(9, home.closing.kicker)}
          <h2 class="h1">${em(home.closing.title)}</h2>
          <p class="lede">${esc(home.closing.lede)}</p>
          <p class="cta">
            <a class="btn btn--pink" href="${mail()}">${quote.label}</a>
            <a class="btn btn--line" href="tel:${site.tel}">Call ${nb(site.phone)}</a>
          </p>
        </div>
        <address class="cl-where pv-rise">
          <p><b>Visit</b><a href="${attr(site.mapsUrl)}" target="_blank" rel="noopener">${esc(site.street)} ${site.postal}<span class="sr-only"> (opens in a new tab)</span></a></p>
          <p><b>Call</b><a href="tel:${site.tel}">${nb(site.phone)}</a></p>
          <p><b>Email</b><a href="mailto:${site.email}">${site.email}</a></p>
          <p><b>Fax</b>${nb(site.fax)}</p>
        </address>
      </section>
    </main>
    <footer class="pv-foot">
      <div class="pf-grid">
        <div>
          <p class="pf-name">${site.name}</p>
          <p class="pf-line">${esc(site.street)}, ${site.postal}<br />${esc(site.city)}, ${esc(site.region)}</p>
        </div>
        <nav aria-label="Services"><p class="pf-h">Services</p><ul>${services.map((s) => `<li><a href="${pagePath.service(s)}">${esc(s.name)}</a></li>`).join('')}</ul></nav>
        <nav aria-label="Areas we serve"><p class="pf-h">Areas we serve</p><ul>${areas.map((a) => `<li><a href="${pagePath.area(a)}">${esc(a.name)}</a></li>`).join('')}</ul></nav>
      </div>
      <p class="pf-bar"><span>© <span id="year">${new Date().getFullYear()}</span> ${site.name}</span><a href="#top">Back to top <span aria-hidden="true">↑</span></a></p>
    </footer>
    <p class="pv-hint" aria-hidden="true"><i></i><span data-fine>Move over the wall</span><span data-touch>Touch the wall</span></p>
    <i class="pv-dot" aria-hidden="true"></i>
    <script type="module" src="/src/preview.js"></script>
  </body>
</html>
`;

writeFileSync(resolve(root, 'index.html'), html);
const waiting = (html.match(/class="pv-todo|class="is-todo|Photograph to come/g) || []).length;
console.log(`home: wrote index.html${home.READY ? '' : `\n  NOT READY TO GO LIVE: ${waiting} placeholders and draft notes are still on the home page (content/home.mjs, READY).`}`);
