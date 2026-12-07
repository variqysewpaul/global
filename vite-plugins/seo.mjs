// Search and sharing metadata for every page, built from content/site.mjs so the facts live in one place.
//
// For each HTML page it adds, where the page has `<!--seo-->`: the canonical and language links, the geo tags (region, place name,
// coordinates), Open Graph and Twitter cards, and JSON-LD structured data (LocalBusiness with address, geo, areas served and the
// catalogue of services; WebSite; WebPage; BreadcrumbList; Service). It also writes sitemap.xml and robots.txt into the build.
//
// Absolute URLs need the site's address: build with SITE_URL=https://your-domain (for example `SITE_URL=https://www.example.co.za npm run build`).
// Without it the pages still get everything that does not need a domain, and the build says so.
import { site, areaServed, services, areas, hubs, pagePath } from '../content/site.mjs';

const SITE = (process.env.SITE_URL || '').replace(/\/+$/, '');
const abs = (p) => `${SITE}${p}`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// every page of the site, by path
function pageIndex() {
  const pages = new Map();
  pages.set('/', { kind: 'home', name: 'Home' });
  for (const [key, h] of Object.entries(hubs)) pages.set(h.path, { kind: 'hub', name: key === 'services' ? 'Services' : 'Areas', title: h.title, description: h.description, parent: '/' });
  for (const s of services) pages.set(pagePath.service(s), { kind: 'service', name: s.name, title: s.title, description: s.description, service: s, parent: hubs.services.path });
  for (const a of areas) pages.set(pagePath.area(a), { kind: 'area', name: a.name, title: a.title, description: a.description, area: a, parent: hubs.areas.path });
  return pages;
}
const PAGES = pageIndex();

const place = (a) => ({ '@type': a.type, name: a.name });

function business() {
  const b = {
    '@type': ['LocalBusiness', 'ProfessionalService'],
    '@id': abs('/#business'),
    name: site.name,
    url: abs('/'),
    description: 'Alarm systems, CCTV, gate automation and security hardware in Newcastle, KwaZulu-Natal, backed by a 24-hour control room and armed response.',
    telephone: site.tel,
    faxNumber: site.faxIntl,
    email: site.email,
    address: { '@type': 'PostalAddress', streetAddress: site.street, addressLocality: site.city, postalCode: site.postal, addressRegion: site.region, addressCountry: site.country },
    geo: { '@type': 'GeoCoordinates', latitude: site.geo.lat, longitude: site.geo.lon },
    hasMap: site.mapsUrl,
    areaServed: areaServed.map(place),
    knowsAbout: services.map((s) => s.name),
    contactPoint: [{ '@type': 'ContactPoint', telephone: site.tel, email: site.email, contactType: 'customer service', areaServed: site.country, availableLanguage: ['en'] }],
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Security services',
      itemListElement: services.map((s) => ({
        '@type': 'Offer',
        itemOffered: { '@type': 'Service', name: s.name, description: s.lead, url: abs(pagePath.service(s)), areaServed: areaServed.map(place), provider: { '@id': abs('/#business') } },
      })),
    },
  };
  if (SITE) {
    b.image = abs('/og.jpg');
    b.logo = abs('/logo-mark.svg');
  }
  return b;
}

function breadcrumbs(path) {
  const trail = [];
  for (let p = path; p; p = PAGES.get(p)?.parent) trail.unshift(p);
  return {
    '@type': 'BreadcrumbList',
    '@id': abs(path + '#breadcrumb'),
    itemListElement: trail.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: PAGES.get(p).name, item: abs(p) })),
  };
}

function graph(path, page, title, description) {
  const g = [business()];
  g.push({ '@type': 'WebSite', '@id': abs('/#website'), url: abs('/'), name: site.name, inLanguage: site.locale, publisher: { '@id': abs('/#business') } });
  const webpage = { '@type': 'WebPage', '@id': abs(path + '#webpage'), url: abs(path), name: title, description, inLanguage: site.locale, isPartOf: { '@id': abs('/#website') }, about: { '@id': abs('/#business') } };
  if (page.kind !== 'home') webpage.breadcrumb = { '@id': abs(path + '#breadcrumb') };
  g.push(webpage);
  if (page.kind !== 'home') g.push(breadcrumbs(path));
  if (page.kind === 'service') {
    const s = page.service;
    g.push({ '@type': 'Service', '@id': abs(path + '#service'), name: s.name, serviceType: s.name, description: s.lead, url: abs(path), provider: { '@id': abs('/#business') }, areaServed: areaServed.map(place) });
    webpage.mainEntity = { '@id': abs(path + '#service') };
  }
  return { '@context': 'https://schema.org', '@graph': g };
}

function block(path, title, description) {
  const page = PAGES.get(path) ?? { kind: 'home', name: 'Home' };
  const lines = [];
  lines.push('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />');
  if (SITE) {
    lines.push(`<link rel="canonical" href="${abs(path)}" />`);
    lines.push(`<link rel="alternate" hreflang="en-za" href="${abs(path)}" />`);
    lines.push(`<link rel="alternate" hreflang="x-default" href="${abs(path)}" />`);
  }
  // geo: where the business is, in the forms search engines and maps read
  lines.push(`<meta name="geo.region" content="${site.regionCode}" />`);
  lines.push(`<meta name="geo.placename" content="${site.city}" />`);
  lines.push(`<meta name="geo.position" content="${site.geo.lat};${site.geo.lon}" />`);
  lines.push(`<meta name="ICBM" content="${site.geo.lat}, ${site.geo.lon}" />`);
  lines.push('<meta property="og:type" content="website" />');
  lines.push(`<meta property="og:site_name" content="${esc(site.name)}" />`);
  lines.push('<meta property="og:locale" content="en_ZA" />');
  lines.push(`<meta property="og:title" content="${esc(title)}" />`);
  lines.push(`<meta property="og:description" content="${esc(description)}" />`);
  lines.push('<meta name="twitter:card" content="summary_large_image" />');
  lines.push(`<meta name="twitter:title" content="${esc(title)}" />`);
  lines.push(`<meta name="twitter:description" content="${esc(description)}" />`);
  if (SITE) {
    lines.push(`<meta property="og:url" content="${abs(path)}" />`);
    lines.push(`<meta property="og:image" content="${abs('/og.jpg')}" />`);
    lines.push('<meta property="og:image:width" content="1200" />');
    lines.push('<meta property="og:image:height" content="630" />');
    lines.push('<meta property="og:image:alt" content="A house behind a wall and gate, carved in stone with its security equipment in pink: Global Security Solutions, Newcastle" />');
    lines.push(`<meta name="twitter:image" content="${abs('/og.jpg')}" />`);
  }
  lines.push(`<script type="application/ld+json">${JSON.stringify(graph(path, page, title, description))}</script>`);
  return lines.join('\n    ');
}

const normalise = (p) => {
  const clean = p.split('?')[0].replace(/index\.html$/, '');
  return clean.startsWith('/') ? clean : '/' + clean;
};

export function seo() {
  return {
    name: 'gss-seo',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (!html.includes('<!--seo-->')) return html;
        const path = normalise(ctx.path || '/');
        const title = (html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? site.name).replace(/&amp;/g, '&');
        const description = (html.match(/<meta\s+name="description"\s+content="([^"]*)"/)?.[1] ?? '').replace(/&amp;/g, '&');
        return html.replace('<!--seo-->', block(path, title, description));
      },
    },
    generateBundle() {
      if (!SITE) {
        this.warn('SITE_URL is not set: canonical links, Open Graph images, absolute structured-data URLs, sitemap.xml and the sitemap line of robots.txt are left out. Build with SITE_URL=https://your-domain.');
        this.emitFile({ type: 'asset', fileName: 'robots.txt', source: 'User-agent: *\nAllow: /\n' });
        return;
      }
      const day = new Date().toISOString().slice(0, 10);
      const priority = (p) => (p === '/' ? '1.0' : p === hubs.services.path || p === hubs.areas.path ? '0.8' : '0.7');
      const urls = [...PAGES.keys()].map((p) => `  <url>\n    <loc>${abs(p)}</loc>\n    <lastmod>${day}</lastmod>\n    <priority>${priority(p)}</priority>\n  </url>`).join('\n');
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n` });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n\nSitemap: ${abs('/sitemap.xml')}\n` });
    },
  };
}

export const pagePaths = () => [...PAGES.keys()];
