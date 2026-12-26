// npm run stills   (after npm run build; build again afterwards)
// Photographs every beat without words, for the still version.
import { PHONE, at, launch, open, serve } from './browser.mjs';

const { url, close } = await serve();
const browser = await launch();
await Promise.all(
  Object.entries({ wide: { viewport: { width: 1600, height: 1000 } }, tall: PHONE }).map(async ([name, options]) => {
    const page = await open(browser, url, options);
    await page.addStyleTag({ content: '.beat { display: none !important }' });
    for (const [beat, p] of Object.entries(await page.evaluate(() => window.__watch.STOPS))) {
      await at(page, p, 3, { h: 10, m: 9, s: 22 });
      await page.screenshot({ path: `public/stills/${beat}-${name}.jpg`, type: 'jpeg', quality: 80 });
    }
  }),
);
await browser.close();
await close();
process.exit(0);
