// npm run media   (after npm run build)
// Takes every picture in the README and the social image. Needs ffmpeg on the PATH, or its location in FFMPEG.
// One part on its own: npm run media -- desktop, phones, social or loop
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DESKTOP, PHONE, at, launch, open, serve } from './browser.mjs';

const OUT = 'docs/images';
const BEATS = ['hero', 'platform', 'june', 'november', 'outage', 'net', 'devlens', 'contact'];
const ON_PHONES = ['hero', 'platform', 'november', 'outage', 'devlens', 'contact'];
const FPS = 15;
const ffmpeg = (...args) =>
  execFileSync(process.env.FFMPEG || 'ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });

fs.mkdirSync(OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'watch-movement-'));
const { url, close } = await serve();
const browser = await launch();
const stops = (page) => page.evaluate(() => window.__watch.STOPS);

async function desktop() {
  const page = await open(browser, url, { ...DESKTOP, deviceScaleFactor: 1.25 });
  const STOPS = await stops(page);
  for (const [i, beat] of BEATS.entries()) {
    await at(page, STOPS[beat]);
    await page.screenshot({ path: `${OUT}/${i + 1}-${beat}.jpg`, type: 'jpeg', quality: 86 });
  }
}

// six phones side by side on a transparent strip
async function phones() {
  const page = await open(browser, url, PHONE);
  const STOPS = await stops(page);
  const shots = [];
  for (const beat of ON_PHONES) {
    await at(page, STOPS[beat]);
    shots.push((await page.screenshot({ type: 'jpeg', quality: 92 })).toString('base64'));
  }
  const strip = await browser.newPage({ viewport: { width: 1860, height: 660 } });
  await strip.setContent(
    `<body style="margin:0;padding:10px;display:flex;gap:20px;background:transparent">${shots
      .map((s) => `<img style="width:290px;border-radius:26px" src="data:image/jpeg;base64,${s}">`)
      .join('')}`,
  );
  await strip.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await strip.screenshot({ path: `${tmp}/phones.png`, omitBackground: true });
  ffmpeg('-i', `${tmp}/phones.png`, '-c:v', 'libwebp', '-quality', '88', `${OUT}/phones.webp`);
}

async function social() {
  const page = await open(browser, url, { viewport: { width: 1200, height: 630 } });
  await at(page, 0);
  await page.screenshot({ path: 'public/social.jpg', type: 'jpeg', quality: 88 });
}

// one trip through the scroll, slower where there is something to read, then a fast rewind so the clip loops
async function loop() {
  const page = await open(browser, url, { viewport: { width: 1280, height: 800 } });
  const STOPS = Object.values(await stops(page));
  const span = (seconds, fn) => {
    const length = Math.round(seconds * FPS);
    return Array.from({ length }, (_, i) => fn(i / length));
  };
  const smooth = (t) => t * t * (3 - 2 * t);
  const track = [
    ...STOPS.flatMap((p, i) => [
      ...span(0.55, () => p),
      ...(i < STOPS.length - 1 ? span(1.25, (t) => p + (STOPS[i + 1] - p) * smooth(t)) : []),
    ]),
    ...span(0.5, () => 1),
    ...span(1.4, (t) => 1 - smooth(t)),
  ];
  let clock = 0;
  for (const [i, p] of track.entries()) {
    // the movement's clock runs, slows and stops the way it does on the live page
    clock += (await page.evaluate((p) => window.__watch.rate(p), p)) / FPS;
    await page.evaluate(([p, clock, s]) => window.__watch.at(p, clock, { h: 16, m: 37, s }), [p, clock, 22 + i / FPS]);
    await page.screenshot({ path: `${tmp}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 95 });
  }
  ffmpeg('-threads', '1', '-framerate', `${FPS}`, '-i', `${tmp}/%04d.jpg`, '-vf', 'scale=880:-2:flags=lanczos', '-filter_threads', '1',
    '-c:v', 'libwebp_anim', '-quality', '80', '-compression_level', '6', '-loop', '0', `${OUT}/scroll.webp`); // prettier-ignore
}

const takes = { desktop, phones, social, loop };
for (const name of process.argv[2] ? [process.argv[2]] : Object.keys(takes)) await takes[name]();
await browser.close();
await close();
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(0);
