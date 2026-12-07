import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { seo, pagePaths } from './vite-plugins/seo.mjs';

// every page of the site: the home page and the generated service and area pages (`npm run pages` writes them from content/)
const pages = Object.fromEntries(pagePaths().map((p) => [p === '/' ? 'index' : p.replace(/^\/|\/$/g, '').replace(/\//g, '-'), resolve(p === '/' ? 'index.html' : `.${p}index.html`)]));

export default defineConfig({
  plugins: [seo()],
  build: { rollupOptions: { input: pages } },
});
