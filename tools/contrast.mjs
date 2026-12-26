// npm run contrast   (after npm run build)
// The worst contrast between each caption and the pixels behind it, at the start, middle and end of its time on screen.
import { CAPTIONS } from '../src/score.js';
import { DESKTOP, PHONE, launch, open, serve } from './browser.mjs';

const { url, close } = await serve();
const browser = await launch();

const worst = ([beat, stops]) => {
  const canvas = document.getElementById('stage');
  const gl = canvas.getContext('webgl2');
  const { width: W, height: H } = canvas;
  const px = new Uint8Array(W * H * 4);
  const scale = W / innerWidth;
  const linear = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  const luminance = (r, g, b) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  let low = 99;
  for (const p of stops) {
    window.__watch.at(p);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (const el of document.querySelectorAll(`[data-beat=${beat}] :is(h1, h2, p):not(.links)`)) {
      const ink = luminance(...getComputedStyle(el).color.match(/\d+/g).map(Number));
      const range = document.createRange();
      range.selectNodeContents(el);
      for (const r of range.getClientRects())
        for (let y = r.top; y < r.bottom; y += 6)
          for (let x = r.left; x < r.right; x += 6) {
            const i = ((H - 1 - Math.round(y * scale)) * W + Math.round(x * scale)) * 4;
            const behind = luminance(px[i], px[i + 1], px[i + 2]);
            low = Math.min(low, (Math.max(behind, ink) + 0.05) / (Math.min(behind, ink) + 0.05));
          }
    }
  }
  return +low.toFixed(1);
};

for (const [name, options] of Object.entries({ desktop: DESKTOP, phone: PHONE })) {
  const page = await open(browser, url, options);
  for (const [beat, [from, to]] of Object.entries(CAPTIONS)) {
    const a = Math.max(0, from + 0.02);
    const b = Math.min(1, to - 0.018);
    console.log(name.padEnd(8), beat.padEnd(9), await page.evaluate(worst, [beat, [a, (a + b) / 2, b]]));
  }
}
await browser.close();
await close();
process.exit(0);
