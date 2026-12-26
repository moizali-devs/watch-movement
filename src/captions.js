import { CAPTIONS } from './score.js';
export const ease = (a, b, p) => {
  const t = Math.min(1, Math.max(0, (p - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export function captions() {
  const els = Object.entries(CAPTIONS).map(([k, r]) => ({ el: document.querySelector(`[data-beat=${k}]`), r, o: -1 }));
  return (p) => {
    for (const c of els) {
      const a = ease(c.r[0], c.r[0] + 0.02, p),
        b = ease(c.r[1] - 0.018, c.r[1], p),
        o = +(a * (1 - b)).toFixed(3);
      if (o === c.o) continue;
      c.o = o;
      c.el.style.opacity = o;
      c.el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
      c.el.style.transform = `translate3d(0,${((1 - a) * 18 - b * 18).toFixed(2)}px,0)`;
    }
  };
}
