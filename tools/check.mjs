// npm run check   (after npm run build)
// Scrolls to the end and back in both framings and compares the frames pixel for pixel, reads the hands in four
// time zones, checks the engraved line number, then opens the still versions.
import fs from 'node:fs';
import { DESKTOP, PHONE, at, launch, open, serve } from './browser.mjs';

const OUT = 'shots/check';
fs.mkdirSync(OUT, { recursive: true });
const { url, close } = await serve();
let failed = 0;
const report = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(ok ? 'ok  ' : 'FAIL', name, detail);
};

// scrolls in small steps, then waits until the damped follow has settled
const scroll = async (page, f) => {
  const [from, max] = await page.evaluate(() => [scrollY, document.documentElement.scrollHeight - innerHeight]);
  const y = Math.round(max * f);
  for (let i = 1; i <= 8; i++) {
    await page.evaluate((y) => scrollTo(0, y), from + ((y - from) * i) / 8);
    await page.waitForTimeout(30);
  }
  await page.waitForFunction(([y, max]) => window.__watch.p === Math.round(y) / max, [y, max]);
};

// every pixel of the frame at the current scroll position, reduced to one number, plus the opacity of every caption
const frame = (page) =>
  page.evaluate(() => {
    const canvas = document.getElementById('stage');
    const gl = canvas.getContext('webgl2');
    const px = new Uint8Array(canvas.width * canvas.height * 4);
    window.__watch.at(window.__watch.p);
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const captions = [...document.querySelectorAll('.beat')].map((e) => e.style.opacity).join();
    window.__watch.free();
    let hash = 0;
    for (let i = 0; i < px.length; i++) hash = (hash * 31 + px[i]) | 0;
    return hash + captions;
  });

const browser = await launch();
await Promise.all(
  Object.entries({ desktop: DESKTOP, phone: { ...PHONE, isMobile: true, hasTouch: true } }).map(
    async ([name, options]) => {
      const page = await open(browser, url, options);
      const ready = await page.evaluate(() => document.documentElement.dataset.ready);
      report(`${name}: scene starts`, ready === '1', ready);
      const stops = [0, 0.13, 0.215, 0.3, 0.44, 0.58, 0.655, 0.77, 0.9, 1];
      const down = [];
      const up = [];
      for (const f of stops) {
        await scroll(page, f);
        down.push(await frame(page));
      }
      for (const f of [...stops].reverse()) {
        await scroll(page, f);
        up.unshift(await frame(page));
      }
      report(`${name}: same frames scrolling down and up`, down.join() === up.join(), `${stops.length} stops`);
      report(`${name}: frames differ from each other`, new Set(down).size === stops.length);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      report(`${name}: no sideways scroll`, !wide);
      for (const [beat, p] of Object.entries(await page.evaluate(() => window.__watch.STOPS))) {
        await at(page, p);
        await page.screenshot({ path: `${OUT}/${name}-${beat}.png` });
      }
      if (name === 'desktop') {
        const said = await page.evaluate(() => document.querySelector('[data-answer]').textContent);
        const lines = fs.readFileSync('src/escapement.js', 'utf8').split('\n');
        const line = lines.findIndex((l) => l.startsWith('export const TICK')) + 1;
        const html = fs.readFileSync('index.html', 'utf8').includes(`src/escapement.js, line ${line}<`);
        report('the engraved line number is right', html && said === `src/escapement.js, line ${line}`, said);
        await page.setViewportSize({ width: 600, height: 900 }); // changes to the tall framing on the fly
        await page.waitForTimeout(600);
        const framing = await page.evaluate(() => document.documentElement.dataset.frame);
        report('framing follows the window', framing === 'tall', framing);
      }
      report(`${name}: console is clean`, !page.log.length, page.log.join(' | '));
    },
  ),
);

// the hands and the contact line against the browser's own clock
for (const timezoneId of ['America/New_York', 'Asia/Karachi', 'Asia/Kathmandu', 'Australia/Sydney']) {
  const page = await open(browser, url, { ...DESKTOP, timezoneId });
  await scroll(page, 1);
  await page.waitForTimeout(200);
  const r = await page.evaluate(() => {
    const d = new Date();
    const real = [d.getHours() * 30 + d.getMinutes() / 2, d.getMinutes() * 6 + d.getSeconds() / 10, d.getSeconds() * 6];
    const off = window.__watch.hands().map((a, i) => Math.abs(((a - real[i] + 540) % 360) - 180));
    const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(d);
    return { off, time, text: document.querySelector('[data-clock]').textContent };
  });
  const ok = r.off[0] < 1 && r.off[1] < 1 && r.off[2] < 12 && r.text.includes(r.time);
  report(`${timezoneId}: hands and text show local time`, ok, r.text);
  await page.context().close();
}

const isStill = (page) =>
  page.evaluate(
    () =>
      document.documentElement.classList.contains('still') &&
      !document.querySelector('[data-clock]').textContent &&
      [...document.querySelectorAll('.beat')].every(
        (e) => getComputedStyle(e).visibility === 'visible' && getComputedStyle(e).opacity === '1',
      ),
  );
const still = async (browser, name, target, options) => {
  const page = await open(browser, target, options);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  report(`${name}: still page with every caption`, (await isStill(page)) && !page.log.length, page.log.join(' | '));
};
const lost = async () => {
  const page = await open(browser, url, DESKTOP);
  await page.evaluate(() =>
    document.getElementById('stage').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(),
  );
  await page.waitForTimeout(400);
  report('graphics context lost: still page with every caption', await isStill(page));
};
await Promise.all([
  still(browser, 'reduced-motion', url, { ...DESKTOP, reducedMotion: 'reduce' }),
  still(browser, 'still-phone', `${url}?still`, PHONE),
  lost(),
]);
await browser.close();

const noGL = await launch(['--disable-gpu', '--disable-3d-apis']); // WebGL really switched off
await still(noGL, 'webgl-off', url, DESKTOP);
await noGL.close();
await close();
process.exit(failed ? 1 : 0);
