// Photographs every sculpture at rest and writes public/plates/<id>.webp: the still pictures the pages show where the wall is
// not running (reduced motion, Save-Data, no WebGL2, no JavaScript) and on the service and area pages.
//
//   1. npm run dev            (the dev server must be up: this opens stills.html on it)
//   2. npm run stills         (= node tools/render-stills.mjs [http://localhost:5173])
//
// Needs Node 22+ and Microsoft Edge (it drives a headless Edge on the real GPU; no packages). Run it again whenever a drawing in
// src/art changes, and commit the pictures.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const base = (process.argv[2] || 'http://localhost:5173').replace(/\/+$/, '');
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/plates');
const EDGE = process.env.EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
// id, width of the picture in CSS pixels (it is saved at 1.5 times that), night
const SHOTS = [
  ['elevation', 1040], ['site-plan', 860], ['street', 1280, 1], ['coverage', 620], ['globe', 520],
  ['alarm', 560], ['gate', 560], ['cctv', 560], ['hardware', 560], ['control-room', 560], ['armed-response', 560],
  ['home', 420], ['business', 420], ['complex', 420],
];
const sizes = JSON.parse(fs.readFileSync(path.resolve(out, '../../content/plates.json'), 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(out, { recursive: true });

const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gss-stills-'));
const port = 9500 + Math.floor(Math.random() * 400);
const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${userDir}`, '--no-first-run', '--disable-extensions', '--ignore-gpu-blocklist', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
try {
  let ver;
  for (let i = 0; i < 80 && !ver; i++) {
    try {
      ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
    } catch {
      await sleep(150);
    }
  }
  if (!ver) throw new Error('Edge did not start (set EDGE to its path)');
  const ws = new WebSocket(ver.webSocketDebuggerUrl);
  await new Promise((ok, no) => {
    ws.addEventListener('open', ok);
    ws.addEventListener('error', no);
  });
  let n = 0;
  const pending = new Map();
  ws.addEventListener('message', (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg.result);
      pending.delete(msg.id);
    }
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((ok) => {
      const id = ++n;
      pending.set(id, ok);
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const S = (m, p) => send(m, p, sessionId);
  await S('Page.enable');
  await S('Runtime.enable');
  let total = 0;
  for (const [id, width, night] of SHOTS) {
    const [w, h] = sizes[id];
    const height = Math.round((width * h) / w);
    await S('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1.5, mobile: false });
    await S('Page.navigate', { url: `${base}/stills.html?id=${id}${night ? '&night=1' : ''}&dpr=1.5` });
    let ready = false;
    for (let i = 0; i < 100 && !ready; i++) {
      await sleep(120);
      const r = await S('Runtime.evaluate', { expression: 'document.title', returnByValue: true });
      ready = r.result && r.result.value === 'ready';
    }
    if (!ready) throw new Error(`${id}: the page did not get ready (is the dev server running at ${base}?)`);
    const shot = await S('Page.captureScreenshot', { format: 'webp', quality: 80 });
    const buf = Buffer.from(shot.data, 'base64');
    fs.writeFileSync(path.join(out, id + '.webp'), buf);
    total += buf.length;
    console.log(`${id}.webp  ${Math.round(width * 1.5)} x ${Math.round(height * 1.5)}  ${Math.round(buf.length / 1024)} KB`);
  }
  console.log(`stills: wrote ${SHOTS.length} pictures, ${Math.round(total / 1024)} KB in all`);
  ws.close();
} catch (e) {
  console.error('ERROR', e.message);
  process.exitCode = 1;
} finally {
  proc.kill();
  await sleep(300);
  try {
    fs.rmSync(userDir, { recursive: true, force: true });
  } catch {
    /* the profile folder is in the temp directory either way */
  }
}
