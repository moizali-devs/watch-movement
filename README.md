# Watch movement

![A steel watch reads ten past ten. It comes apart into its layers, its ring counts up to 393,836, the dial goes dark and stops, the winding weight starts it again, and a loupe reads the code engraved inside.](docs/images/scroll.webp)

**A mechanical watch that comes apart, stops and starts again as you scroll.**

This is a portfolio concept built with Three.js. The page opens on a watch with my name on the dial. As you scroll, it opens into its layers, counts a database on its ring, stops for an outage, winds itself up again and lets you read a piece of its own source code through a loupe. At the end the hands show your local time.

It is an alternate design, not my official portfolio.

## The scroll, beat by beat

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/images/1-hero.jpg" alt="A steel watch beside the words Moiz Ali. A red ruby sits in the open balance at six o'clock"><br><b>1. The watch.</b> The balance is swinging behind the opening at six o'clock.</td>
    <td width="50%" valign="top"><img src="docs/images/2-platform.jpg" alt="The watch opened along its axis: bridges, balance, gears, main plate, dial and ring hang in a row"><br><b>2. Opened up.</b> The layers slide apart and the wheels keep turning.</td>
  </tr>
  <tr>
    <td valign="top"><img src="docs/images/3-june.jpg" alt="A dark steel ring with its first lines raised, a ruby at the end of them, and the number 29,184 in the middle"><br><b>3. June.</b> Only the ring is left. The ruby marks 29,184 companies.</td>
    <td valign="top"><img src="docs/images/4-november.jpg" alt="The same ring with every line raised and the number 393,836 in the middle"><br><b>4. November.</b> The ring is full at 393,836.</td>
  </tr>
  <tr>
    <td valign="top"><img src="docs/images/5-outage.jpg" alt="The watch in the dark, stopped, with the part of the dial from twelve to a quarter to three lit up"><br><b>5. The outage.</b> The movement stops. The lit part of the dial is 2 hours 45 minutes long.</td>
    <td valign="top"><img src="docs/images/6-net.jpg" alt="The back of the watch: a steel winding weight with Moiz Ali engraved on it, and the ruby behind"><br><b>6. Three tries.</b> The winding weight swings and the balance catches on the third try.</td>
  </tr>
  <tr>
    <td valign="top"><img src="docs/images/7-devlens.jpg" alt="A loupe over the movement magnifies engraved code. Line 15 reads export const TICK = 0.2"><br><b>7. The loupe.</b> The engraving is real source code from this repo.</td>
    <td valign="top"><img src="docs/images/8-contact.jpg" alt="The watch reads 4:37, and the text beside it says It is 4:37 PM where you are"><br><b>8. Your time.</b> The hands and the text show the visitor's local time.</td>
  </tr>
</table>

### On a phone

Narrow screens have their own camera path, with the watch above the words. The opened movement hangs from top to bottom instead of side to side.

![Six phone screens side by side: the watch, the opened movement, the full ring, the stopped dial, the loupe and the local time](docs/images/phones.webp)

## Quick start

You need Node 20.19 or newer in the 20 line, or 22.12 and up.

```sh
npm ci
npm run dev
```

For the production build:

```sh
npm run build
npm run preview    # http://127.0.0.1:5193
```

## How it works

### Every part is made in code

There are no 3D models, photographs or scans. [`geo.js`](src/geo.js) is a small workshop with three tools, and they work in millimetres:

- **Turned parts**, like the bezel and the crown, are a profile spun around an axis.
- **Flat parts**, like the dial and the wheels, are an outline with holes and a polished bevel on the edge.
- **Curved plates**, like the bridges, start as a distance field. Shapes are joined and cut with soft corners, then the outline is traced and turned into a flat part.

### The gears have real ratios

Each pair of wheels is placed from its tooth counts and tooth size, so the teeth meet where they should. The balance ticks five times a second. From there the ratios give one turn every 6 seconds for the escape wheel, one a minute for the fourth wheel and one an hour for the second.

The hands are the exception. No gear drives them. They are set from the scroll position, and at the end from the visitor's clock.

### The watch explains itself

The tick is defined in [`escapement.js`](src/escapement.js). The page loads that file twice: once to run it, and once as text to engrave on a bridge. The loupe is a second, narrower camera that looks at the engraving through the lens.

The line number in the caption is counted from the same text, so it stays right if the file changes.

### Steel needs something to reflect

One shader draws nearly all of the watch. The studio around it exists only as maths: seven rectangular softboxes at fixed positions, reflected with a blur that depends on how rough the metal is. Brushed, turned, striped and spotted finishes bend that reflection in their own direction.

Shadows and the dark gaps between parts come from one height map, drawn each frame from the side of the main light.

### Scroll is the timeline

The camera, the layers, the light and the ring are all functions of scroll progress, kept as key frames in [`score.js`](src/score.js). Scrolling back retraces the same path. `npm run check` scrolls down and up and compares ten stops in each framing pixel for pixel, with the movement's clock held still.

### One line is 2,000 companies

The ring is a chart of a company database I built. It has 197 lines, and each stands for 2,000 companies. 29,184 is 14.6 lines. 393,836 fills all 197, which is 394,000 rounded to a whole line. Only the two dated figures are data. The filling in between is animation.

## Project structure

```text
index.html            the text of all eight captions, readable without the scene
src/
  main.js             start-up, render loop, camera, local time, fallbacks
  score.js            key frames over the scroll, for both framings
  escapement.js       tick, swing and gear ratios. Also engraved on the watch
  watch.js            puts the parts together and poses them
  movement.js         plate, gears, lever, balance, bridges, ruby, winding weight
  case.js             case, crystal, crown, strap, dial, hands, ring, loupe
  geo.js              outlines, bevels, turned parts, gear teeth
  material.js         softboxes, metal finishes, ruby, glass
  textures.js         dial print and engravings, drawn on canvas
  stage.js            renderer, height map, loupe view, depth of field
  scroll.js           damped scroll
  captions.js         caption fades
  style.css           type, layout, still version
public/stills/        pictures for the still version
public/licenses/      licences for the fonts and Three.js
tools/                checks, performance, README pictures
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run check` | Compares frames scrolling down and up, reads the hands in four time zones, and tests the still versions |
| `npm run contrast` | Measures the text against the pixels behind it |
| `npm run perf` | Frame pacing over a full scroll, and the cost of single frames |
| `npm run stills` | Takes the pictures for the still version |
| `npm run media` | Takes the pictures in this README (needs ffmpeg) |

Run `npm run build` before any of them. They open the build in Chromium, which you can install with `npx playwright-core install chromium`. To use your own browser, set `CHROMIUM_PATH`.

## Performance

Measured in Chromium on Windows, on a desktop with an AMD RX 9070 XT and a 60 Hz screen, over a 7 second scroll down and a 7 second scroll up.

| Viewport | Drawn at | Median frame | Slowest frame | Frames over 20 ms |
| --- | --- | --- | --- | --- |
| 1440 x 900 | 2520 x 1575 | 16.7 ms | 17.0 ms | 0 of 838 |
| 390 x 844 | 683 x 1477 | 16.7 ms | 16.8 ms | 0 of 838 |

16.7 ms is the limit of a 60 Hz screen. One frame on its own takes about 1 to 6 ms on that card. The loupe is the heaviest beat, because the scene is drawn once more for the lens: about 256,000 triangles in all.

**What this does not show.** That is a fast desktop graphics card. The phone row is a phone-sized window on the same machine. Ordinary laptops, real phones, Safari and Firefox are untested.

The page has one safeguard. Before it appears, it times a few frames and lowers the resolution if they are slow. Resolution never goes above 1.75 times the CSS size.

## Accessibility and fallbacks

- **Reduced motion** gets a still page: a picture of each beat with the same words and normal scrolling. It leaves out the local time, because a picture cannot show it.
- **No WebGL 2** gets the same still page, and so does a graphics context that is lost along the way. Add `?still` to the address to see it.
- **No JavaScript** also gets the still page.
- The text is real HTML, the canvas is hidden from screen readers, links show a clear focus ring, and a skip link goes straight to the contact details.
- The lowest contrast measured between a caption and the pixels behind it is 5.6 to 1, at 1440 x 900 and 390 x 844.

One limit: in the animated version only the caption on screen is exposed, so a screen reader meets the text as the page scrolls. The still page has it all at once.

## Credits

Design and code by [Moiz Ali](https://github.com/moizali-devs), built with Claude Code.

- [Three.js](https://threejs.org), MIT
- [Marcellus](https://fonts.google.com/specimen/Marcellus) by Astigmatic, SIL Open Font License 1.1
- [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk) by The Hanken Grotesk Project Authors, SIL Open Font License 1.1

The engraved code uses whichever monospace font the visitor's system has.

## Licence

The code is [MIT](LICENSE). The two fonts keep their own licence, the SIL Open Font License 1.1. The licence texts for the fonts and Three.js are in [`public/licenses`](public/licenses) and ship with the build.
