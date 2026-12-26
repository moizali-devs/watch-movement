// Lettering drawn once into canvases: dial print, engraving on the rotor, the watch's own source code.
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, NoColorSpace } from 'three';
import source from './escapement.js?raw';

const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
};
const tex = (c, srgb) => {
  const t = new CanvasTexture(c);
  t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  return t;
};
export const FACE = 'Marcellus';

/** 34 mm square dial print. Colour in rgb, ink coverage in alpha. */
export function dialPrint(size = 2048) {
  const [c, x] = canvas(size, size),
    k = size / 35;
  x.translate(size / 2, size / 2);
  x.scale(k, -k);
  x.save();
  x.scale(1, -1);
  x.fillStyle = x.strokeStyle = '#23272c';
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  x.font = `1.72px ${FACE}`;
  x.letterSpacing = '0.05px';
  x.fillText('Moiz Ali', 0, -6.1);
  x.font = `0.74px ${FACE}`;
  x.letterSpacing = '0.075px';
  x.fillText('Automatic', 0, -4.7);
  for (let i = 0; i < 300; i++) {
    const a = (i / 300) * Math.PI * 2,
      big = i % 25 === 0,
      mid = i % 5 === 0;
    x.lineWidth = big ? 0.13 : mid ? 0.075 : 0.038;
    const r0 = mid ? 14.75 : 15.05;
    x.beginPath();
    x.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0);
    x.lineTo(Math.sin(a) * 15.45, -Math.cos(a) * 15.45);
    x.stroke();
  }
  x.restore();
  return tex(c, true);
}

/** engraving mask for the winding rotor, set along its rim. Spans 30 mm square around the rotor axis. */
export function rotorMask(size = 2048) {
  const [c, x] = canvas(size, size),
    k = size / 30;
  x.fillStyle = '#000';
  x.fillRect(0, 0, size, size);
  x.translate(size / 2, size / 2);
  x.scale(k, k);
  x.fillStyle = '#fff';
  x.textBaseline = 'middle';
  x.textAlign = 'center';
  const arc = (text, r, px, mid, gap) => {
    x.font = `${px}px ${FACE}`;
    const w = [...text].map((ch) => x.measureText(ch).width + gap),
      total = w.reduce((a, b) => a + b, 0) / r;
    let a = mid + total / 2;
    [...text].forEach((ch, i) => {
      const q = a - w[i] / 2 / r;
      x.save();
      x.rotate(q);
      x.translate(0, -r);
      x.rotate(Math.PI);
      x.fillText(ch, 0, 0);
      x.restore();
      a -= w[i] / r;
    });
  }; // reads the right way up when the weight hangs down
  arc('Moiz Ali', 12.55, 1.7, 0, 0.16);
  arc('Runs by itself', 12.5, 0.92, 0.95, 0.12);
  arc('Automatic', 12.5, 0.92, -0.95, 0.12);
  return tex(c);
}

export const answer = () => source.split('\n').findIndex((l) => l.startsWith('export const TICK')) + 1;

/** The real source of escapement.js, one engraved row per line. */
export function sourceMask(w = 1792, h = 2048) {
  const [c, x] = canvas(w, h),
    lines = source.replace(/\r/g, '').trimEnd().split('\n'),
    step = h / (lines.length + 1),
    px = Math.min(step * 0.86, w / 47 / 0.6);
  x.fillStyle = '#000';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#fff';
  x.textBaseline = 'middle';
  x.font = `600 ${px}px ui-monospace, Consolas, Menlo, monospace`;
  const hit = answer() - 1; // the line that answers "what makes this watch tick?"
  lines.forEach((l, i) => {
    const y = (i + 1) * step;
    x.globalAlpha = i === hit ? 1 : 0.5;
    x.fillText(String(i + 1).padStart(2), 0, y);
    x.globalAlpha = i === hit ? 1 : 0.72;
    x.fillText(l, px * 0.6 * 3.4, y);
  });
  return { map: tex(c), line: hit + 1, v: 1 - ((hit + 1) * step) / h, u: ((3.4 + 9.4) * px * 0.6) / w, row: step / h };
}
