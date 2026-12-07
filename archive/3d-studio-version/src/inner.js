// The inner pages (services and areas): light on purpose, no animation library, just the fonts and the styles.
import '@fontsource-variable/montserrat';
import '@fontsource-variable/inter';
import '@fontsource-variable/geist-mono';
import './inner.css';

const year = document.getElementById('year');
if (year) year.textContent = new Date().getFullYear();
