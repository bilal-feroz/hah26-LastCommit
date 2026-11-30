// Prints pitch/deck.html to pitch/Prayog-pitch.pdf with a locally installed Chrome or Edge.
//   npm run deck
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const candidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

const browser = candidates.find((p) => existsSync(p));
if (!browser) {
  console.error('No Chrome or Edge found. Set CHROME_PATH to a Chromium-based browser.');
  process.exit(1);
}

const out = path.join(here, 'Prayog-pitch.pdf');
const r = spawnSync(browser, [
  '--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--allow-file-access-from-files',
  '--virtual-time-budget=6000', `--print-to-pdf=${out}`,
  pathToFileURL(path.join(here, 'deck.html')).href,
], { stdio: 'inherit' });
console.log(r.status === 0 ? `wrote ${out}` : `browser exited with ${r.status}`);
process.exit(r.status ?? 1);
