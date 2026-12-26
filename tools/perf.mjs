// npm run perf   (after npm run build)
// 1. frame pacing over a 7 s scroll down and a 7 s scroll up   2. cost of single frames, GPU included
// One viewport at a time, because they share the GPU.
import { launch, open, serve } from './browser.mjs';

const { url, close } = await serve();
const browser = await launch();
for (const [width, height, deviceScaleFactor] of [
  [1440, 900, 1.75],
  [390, 844, 3],
]) {
  const page = await open(browser, url, { viewport: { width, height }, deviceScaleFactor });
  const pacing = await page.evaluate(async () => {
    const { frames } = window.__watch;
    const max = document.documentElement.scrollHeight - innerHeight;
    frames.length = 0;
    frames.on = true;
    for (const down of [true, false]) {
      await new Promise((done) => {
        const start = performance.now();
        const step = () => {
          const t = Math.min(1, (performance.now() - start) / 7000);
          scrollTo(0, max * (down ? t : 1 - t));
          t < 1 ? requestAnimationFrame(step) : done();
        };
        step();
      });
    }
    frames.on = false;
    const ms = frames.slice(3).sort((a, b) => a - b);
    const q = (x) => +ms[Math.floor(x * (ms.length - 1))].toFixed(1);
    const gl = document.createElement('canvas').getContext('webgl2');
    const canvas = document.getElementById('stage');
    return {
      frames: ms.length,
      median: q(0.5),
      p95: q(0.95),
      worst: q(1),
      over20ms: ms.filter((x) => x > 20).length,
      canvas: `${canvas.width}x${canvas.height}`,
      gpu: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
    };
  });
  console.log(`\n${width}x${height} pacing`, pacing);
  const cost = await page.evaluate(() => {
    const gl = document.getElementById('stage').getContext('webgl2');
    const px = new Uint8Array(4);
    const out = {};
    for (const p of [0, 0.215, 0.372, 0.515, 0.655, 0.81, 0.912, 1]) {
      const runs = [];
      for (let i = 0; i < 25; i++) {
        const start = performance.now();
        window.__watch.at(p + i * 1e-4, 1);
        const js = performance.now() - start;
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // waits for the GPU
        runs.push([performance.now() - start, js]);
      }
      const [total, js] = runs.sort((a, b) => a[0] - b[0])[12];
      out[p] = {
        'total ms': +total.toFixed(2),
        'js ms': +js.toFixed(2),
        triangles: window.__watch.info.render.triangles,
      };
    }
    return out;
  });
  console.log(`${width}x${height} cost of one frame, by scroll progress`);
  console.table(cost);
  await page.close();
}
await browser.close();
await close();
process.exit(0);
