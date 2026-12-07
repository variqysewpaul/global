// The home page. The fonts and the styles, then the sheet where it can run (the <head> script has already decided: see index.html).
import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import '@fontsource-variable/inter';
import '@fontsource-variable/geist-mono';
import './styles/base.css';
import './styles/home.css';
import { initBoard } from './board/board.js';
import { initChrome } from './chrome.js';

const root = document.documentElement;
initChrome();

if (root.classList.contains('is-board')) {
  try {
    const sheet = initBoard();
    if (!sheet) throw new Error('WebGL2 is not available');
    if (import.meta.env.DEV || location.search.includes('debug')) {
      window.__sheet = sheet;
      // development: ?s=7.5 opens the page 7.5 screens along the sheet (for taking pictures of one place)
      const s = new URLSearchParams(location.search).get('s');
      if (s !== null) setTimeout(() => sheet.at(Number(s)), 60);
    }
  } catch (err) {
    // no sheet: the page is still all there, as an ordinary document with still drawings
    console.error(err);
    root.classList.remove('is-board');
  }
}
