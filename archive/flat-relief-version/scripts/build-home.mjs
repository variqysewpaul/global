// Writes the home page (index.html) from content/home.mjs and content/site.mjs, so the words live in one place.
// It runs as part of `npm run pages` (scripts/build-pages.mjs) and before every build. Edit the content files, not index.html.
// The page works as a plain document; where the sheet can run (src/main.js decides), the same markup is laid out on the board.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { site, services, areas, quote, pagePath } from '../content/site.mjs';
import * as home from '../content/home.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const plates = JSON.parse(readFileSync(resolve(root, 'content/plates.json'), 'utf8'));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (s) => esc(s).replace(/"/g, '&quot;');
const nb = (s) => s.replace(/ /g, '&nbsp;');
const mail = (what) => `mailto:${site.email}?subject=${encodeURIComponent(quote.subject(what))}`;
// *words* become <em>
const em = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
// a headline whose words rise out of a mask one after another (the words are split here, so no script has to do it)
const rise = (s) => {
  let i = 0;
  return s
    .split(/(\*[^*]+\*)/)
    .filter(Boolean)
    .map((part) => {
      const it = part.startsWith('*');
      const words = (it ? part.slice(1, -1) : part).trim().split(/\s+/).filter(Boolean);
      const html = words.map((w) => `<span class="w"><span style="--w:${i++}">${esc(w)}</span></span>`).join(' ');
      return it ? `<em>${html}</em>` : html;
    })
    .join(' ');
};
// the statement: each word is inked in as the sheet passes
const inked = (s) =>
  s
    .split(/(\*[^*]+\*)/)
    .filter(Boolean)
    .map((part) => {
      const it = part.startsWith('*');
      const html = (it ? part.slice(1, -1) : part).trim().split(/\s+/).filter(Boolean).map((w) => `<span class="iw">${esc(w)}</span>`).join(' ');
      return it ? `<em>${html}</em>` : html;
    })
    .join(' ');

// a drawing's place on the page: a still picture where the wall is not running, and the box the wall carves it in where it is.
// tags are small real-text labels laid over it: [text, x%, y%]
const still = (id, cls = '', tags = []) => {
  const [w, h, , title] = plates[id];
  const labels = tags.map(([t, x, y]) => `<span class="tag" style="left:${x}%;top:${y}%">${esc(t)}</span>`).join('');
  return `<figure class="plate ${cls}" data-plate="${id}" style="--ar:${(w / h).toFixed(4)}"><img class="still" src="/plates/${id}.webp" alt="${attr(title)}" width="${w}" height="${h}" loading="lazy" decoding="async" />${labels}</figure>`;
};
const kicker = (n, label) => `<p class="kicker"><span>${n}</span><i data-type>${esc(label)}</i></p>`;

const mark = readFileSync(resolve(root, 'public/logo-mark.svg'), 'utf8')
  .replace(/<svg[^>]*>/, '<svg class="brand__mark" viewBox="10 6 120 158" aria-hidden="true" focusable="false">')
  .replace(/\s+/g, ' ');

const nav = home.sheets.map(([id, label], i) => `<li><a href="#${id}"><span>${String(i + 1).padStart(2, '0')}</span>${esc(label === 'Street elevation' ? 'Home' : label)}</a></li>`).join('');

const svc = services
  .map((s, i) => {
    const line = home.serviceLines[s.slug];
    return `<li class="svc" style="--i:${i}">
              ${still(home.servicePlates[s.slug])}
              <div class="svc__body">
                <p class="svc__n" aria-hidden="true"><b>${String(i + 1).padStart(2, '0')}</b> / ${String(services.length).padStart(2, '0')}</p>
                <h3 class="svc__t">${esc(s.name)}</h3>
                ${line ? `<p class="svc__line">${em(line)}</p>` : ''}
                <p class="svc__p">${esc(s.card)}</p>
                <ul class="svc__pts">${s.points.slice(0, 3).map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
                <p class="svc__links"><a class="link link--pink" href="${mail(s.interest)}">${quote.label}<span aria-hidden="true"> →</span><span class="sr-only"> for ${esc(s.name)}</span></a><a class="link" href="${pagePath.service(s)}">Details<span class="sr-only"> on ${esc(s.name)}</span></a></p>
              </div>
            </li>`;
  })
  .join('\n            ');

const html = `<!doctype html>
<html lang="en-ZA">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${esc(home.head.title)}</title>
    <meta name="description" content="${attr(home.head.description)}" />
    <meta name="theme-color" content="#F2F0EA" />
    <script>
      // Decide before the first paint whether the sheet can run. Without it the page is an ordinary document with still drawings.
      (function () {
        var d = document.documentElement, ok = !!window.WebGL2RenderingContext, c = navigator.connection;
        if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) ok = false;
        if (c && (c.saveData || /2g/.test(c.effectiveType || ''))) ok = false;
        if (/[?&]static\\b/.test(location.search)) ok = false;
        d.className += ' js' + (ok ? ' is-board' : '');
      })();
    </script>
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <!--seo-->
  </head>
  <body>
    <a class="skip" href="#intro">Skip to the content</a>

    <header class="hdr">
      <a class="brand" href="#top" aria-label="${site.name}, back to the top">
        ${mark}
        <span class="brand__word"><b>Global</b><i>Security Solutions</i></span>
      </a>
      <p class="hdr__sheet" aria-hidden="true"><span id="sheet-no">01</span> / ${String(home.sheets.length).padStart(2, '0')}<i id="sheet-name">${esc(home.sheets[0][1])}</i></p>
      <div class="hdr__end">
        <a class="hdr__tel" href="tel:${site.tel}"><span class="sr-only">Call </span>${nb(site.phone)}</a>
        <a class="btn btn--pink hdr__quote" href="${mail('Security services')}">${quote.label}</a>
        <button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu"><span>Menu</span></button>
      </div>
    </header>

    <nav class="menu" id="menu" aria-label="Sections" hidden>
      <ol>${nav}</ol>
      <p><a href="tel:${site.tel}">${nb(site.phone)}</a><a href="mailto:${site.email}">${site.email}</a></p>
    </nav>

    <!-- the drafting frame: hairlines, marks and the scale that says how far along the sheet you are -->
    <div class="frame" aria-hidden="true">
      <i class="frame__top"></i><i class="frame__side"></i><b class="mark mark--a"></b><b class="mark mark--b"></b>
      <p class="frame__scale"><i></i><span id="pct">00</span></p>
    </div>
    <nav class="rail" aria-label="Sections"><ol>${home.sheets.map(([id, label]) => `<li><a href="#${id}"><i></i><span>${esc(label === 'Street elevation' ? 'Home' : label)}</span></a></li>`).join('')}</ol></nav>

    <canvas id="sheet" aria-hidden="true"></canvas>

    <main id="main">
      <!-- ============================== the property, in elevation ============================== -->
      <section class="st st--hero" id="top" aria-labelledby="hero-title">
        ${still('elevation', 'plate--hero')}
        <div class="st__copy">
          <p class="kicker"><span>01</span><i data-type>${esc(home.hero.eyebrow)}</i></p>
          <h1 id="hero-title" class="display">${rise(home.hero.title)}</h1>
          <p class="lede fade">${esc(home.hero.lede)}</p>
          <p class="cta fade"><a class="btn btn--pink" href="tel:${site.tel}">Call ${nb(site.phone)}</a><a class="btn btn--line" href="#services">Our services <span aria-hidden="true">↓</span></a></p>
        </div>
        <p class="cue" aria-hidden="true"><i></i>Scroll</p>
      </section>

      <!-- ============================== the statement ============================== -->
      <section class="st st--intro" id="intro" tabindex="-1" aria-labelledby="intro-title">
        <h2 id="intro-title" class="sr-only">${site.name}</h2>
        ${kicker('02', home.statement.kicker)}
        <p class="statement">${inked(home.statement.text)}</p>
      </section>

      <!-- ============================== services: the sheet travels sideways under a heading that stays put ============================== -->
      <section class="st st--services" id="services" tabindex="-1" aria-labelledby="services-title">
        <div class="st__pin" data-pin>
          ${kicker('03', home.servicesHead.kicker)}
          <h2 id="services-title" class="h2">${rise(home.servicesHead.title)}</h2>
          <p class="lead fade">${esc(home.servicesHead.lead)}</p>
          <p class="count" aria-hidden="true"><b id="svc-no">01</b><i><u id="svc-bar"></u></i><span>${String(services.length).padStart(2, '0')}</span></p>
        </div>
        <ol class="run">
            ${svc}
        </ol>
      </section>

      <!-- ============================== our approach: across the site plan on a diagonal ============================== -->
      <section class="st st--approach" id="approach" tabindex="-1" aria-labelledby="approach-title">
        ${still('site-plan', 'plate--plan')}
        <div class="st__pin" data-pin>
          ${kicker('04', home.approach.kicker)}
          <h2 id="approach-title" class="h2">${rise(home.approach.title)}</h2>
          <p class="lead fade">${esc(home.approach.lead)}</p>
        </div>
        <ol class="notes">
          ${home.approach.notes.map(([t, p], i) => `<li class="note" style="--i:${i}"><span aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><h3>${esc(t)}</h3><p>${esc(p)}</p></li>`).join('\n          ')}
        </ol>
      </section>

      <!-- ============================== armed response: the street at night ============================== -->
      <section class="st st--response" id="response" tabindex="-1" aria-labelledby="response-title">
        ${still('street', 'plate--street')}
        <div class="st__pin" data-pin>
          <div class="st__copy">
            ${kicker('05', home.response.kicker)}
            <h2 id="response-title" class="h1">${rise(home.response.title)}</h2>
            <p class="lead fade">${esc(home.response.lead)}</p>
            <p class="cta fade"><a class="btn btn--pink" href="tel:${site.tel}">Call ${nb(site.phone)}</a></p>
          </div>
          ${still('vehicle', 'plate--patrol')}
        </div>
      </section>

      <!-- ============================== who we work for ============================== -->
      <section class="st st--clients" id="clients" tabindex="-1" aria-labelledby="clients-title">
        <div class="st__head">
          <div>
            ${kicker('06', home.clients.kicker)}
            <h2 id="clients-title" class="h2">${rise(home.clients.title)}</h2>
          </div>
          <p class="lead fade">${esc(home.clients.lead)}</p>
        </div>
        <ul class="rows">
          ${home.clients.rows.map(([t, p, plate], i) => `<li class="row fade" style="--i:${i}">${still(plate)}<span aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><h3>${esc(t)}</h3><p>${esc(p)}</p></li>`).join('\n          ')}
        </ul>
      </section>

      <!-- ============================== about us, and where we work ============================== -->
      <section class="st st--about" id="about" tabindex="-1" aria-labelledby="about-title">
        ${still('coverage', 'plate--reach', [['Newcastle Central', 50, 56.5], ['Amajuba District', 50, 30], ['KwaZulu-Natal', 50, 15.5]])}
        <div class="st__copy">
          ${kicker('07', home.about.kicker)}
          <h2 id="about-title" class="h2">${rise(home.about.title)}</h2>
          <p class="lead fade">${esc(home.about.lead)}</p>
          <p class="areas fade"><span>Areas we serve</span>${areas.map((a) => `<a class="link" href="${pagePath.area(a)}">${esc(a.name)}</a>`).join('')}</p>
        </div>
      </section>

      <!-- ============================== contact ============================== -->
      <section class="st st--contact" id="contact" tabindex="-1" aria-labelledby="contact-title">
        ${still('globe', 'plate--globe')}
        <div class="st__copy">
          ${kicker('08', home.contact.kicker)}
          <h2 id="contact-title" class="h2">${rise(home.contact.title)}</h2>
          <a class="phone" href="tel:${site.tel}" aria-label="Call ${site.phone}">${site.phone.split('').map((ch, i) => (ch === ' ' ? ' ' : `<span class="w"><span style="--w:${i}">${ch}</span></span>`)).join('')}</a>
          <p class="lead fade">${esc(home.contact.lead)}</p>
          <ul class="details fade">
            <li><span>Email</span><a href="mailto:${site.email}">${site.email}</a></li>
            <li><span>Visit</span><a href="${attr(site.mapsUrl)}" target="_blank" rel="noopener">${esc(site.street)}, ${site.postal}<span class="sr-only"> (opens in a new tab)</span></a></li>
            <li><span>Fax</span><b>${nb(site.fax)}</b></li>
          </ul>
        </div>
        <div class="foot fade">
          <nav aria-label="Services"><p>Services</p><ul>${services.map((s) => `<li><a href="${pagePath.service(s)}">${esc(s.name)}</a></li>`).join('')}</ul></nav>
          <nav aria-label="Areas we serve"><p>Areas we serve</p><ul>${areas.map((a) => `<li><a href="${pagePath.area(a)}">${esc(a.name)}</a></li>`).join('')}</ul></nav>
          <p class="foot__bar">© <span id="year">2026</span> ${site.name}<a href="#top">Back to top <span aria-hidden="true">↑</span></a></p>
        </div>
      </section>
    </main>

    <!-- gives the page its length while the sheet is running (the sections are then fixed and moved by the scroll) -->
    <div id="run" aria-hidden="true"></div>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>
`;

writeFileSync(resolve(root, 'index.html'), html);
console.log('home: wrote index.html');
