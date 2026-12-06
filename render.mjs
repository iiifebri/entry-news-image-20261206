// Draw page.html into entry.png (1024x1024) with playwright-core and the
// headless shell the VM already has. No network, no clock, no randomness:
// the same page.html always screenshots to the same PNG bytes.
//
// Run by the parent agent (never by the grader): node render.mjs
// If the PNG comes out over the 1 MiB gate, this script re-shoots the same
// page as a quality-88 JPEG and saves it under the same name, entry.png —
// the gate tells PNG from JPEG by the first bytes, not by the name.

import { createRequire } from 'node:module';
import { statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';

const require = createRequire(import.meta.url);
const home = homedir();
const here = dirname(fileURLToPath(import.meta.url));

const BYTE_LIMIT = 1_048_576;
const JPEG_QUALITY = 88;

const playwrightCore = require(
  join(home, 'workspace/makefun/shot-tools/node_modules/playwright-core'),
);
const shellPath = join(
  home,
  '.cache/ms-playwright/chromium_headless_shell-1255',
  'chrome-headless-shell-linux64/chrome-headless-shell',
);

const pageUrl = pathToFileURL(join(here, 'page.html')).href;
const outPath = join(here, 'entry.png');

const browser = await playwrightCore.chromium.launch({
  executablePath: shellPath,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-device-scale-factor=1'],
});

const page = await browser.newPage({
  viewport: { width: 1024, height: 1024 },
  deviceScaleFactor: 1,
});

await page.goto(pageUrl, { waitUntil: 'load' });
await page.screenshot({ path: outPath, type: 'png' });

let bytes = statSync(outPath).size;
console.log(`render.mjs: entry.png is ${bytes.toLocaleString('en-US')} bytes (PNG)`);

if (bytes > BYTE_LIMIT) {
  console.log(
    `render.mjs: over the ${BYTE_LIMIT.toLocaleString('en-US')} byte limit, ` +
    `re-shooting as JPEG quality ${JPEG_QUALITY} under the same name`,
  );
  await page.screenshot({ path: outPath, type: 'jpeg', quality: JPEG_QUALITY });
  bytes = statSync(outPath).size;
  console.log(`render.mjs: entry.png is ${bytes.toLocaleString('en-US')} bytes (JPEG)`);
}

await browser.close();

if (bytes > BYTE_LIMIT) {
  console.error(`render.mjs: still over the limit at ${bytes} bytes — shrink the art and retry`);
  process.exitCode = 1;
}
