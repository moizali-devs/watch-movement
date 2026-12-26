// Shared by the scripts in this folder: starts the built page and a Chromium that draws WebGL on the GPU.
// WATCH_URL points at a server that is already running. CHROMIUM_PATH points at a Chrome or Chromium of your own.
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const GPU = ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])];

export const DESKTOP = { viewport: { width: 1440, height: 900 } };
export const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 };

export async function serve() {
  if (process.env.WATCH_URL) return { url: process.env.WATCH_URL, close() {} };
  const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: 5193 } });
  return { url: server.resolvedUrls.local[0], close: () => server.close() };
}

export function launch(args = GPU) {
  const own = process.env.CHROMIUM_PATH;
  return chromium.launch({ args, ...(own ? { executablePath: own } : { channel: 'chromium' }) }).catch((e) => {
    console.error('Could not start Chromium. Run: npx playwright-core install chromium');
    throw e;
  });
}

// opens the page, collects everything that goes wrong in page.log, waits until the first frame is on screen
export async function open(browser, url, options) {
  const page = await (await browser.newContext(options)).newPage();
  page.log = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && page.log.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => page.log.push(`page error: ${e.message}`));
  page.on('response', (r) => r.status() >= 400 && page.log.push(`${r.status()} ${r.url()}`));
  await page.goto(url);
  await page.waitForSelector('html[data-ready]', { timeout: 60000 });
  await page.waitForTimeout(1300); // the scene fades in
  return page;
}

// draws one exact scroll progress. time: seconds on the movement's clock. local: the time of day on the dial
export async function at(page, p, time = 3, local = { h: 16, m: 37, s: 22 }) {
  await page.evaluate(([p, time, local]) => window.__watch.at(p, time, local), [p, time, local]);
  await page.waitForTimeout(60);
}
