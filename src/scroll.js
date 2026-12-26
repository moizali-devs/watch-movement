// Critically damped follow of the native scroll. Frame-rate independent; the scene itself is a pure function of the value.
export function scroller(smooth = 0.15) {
  let x = 0,
    v = 0,
    max = 1;
  const measure = () => {
    max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  };
  const target = () => Math.min(1, Math.max(0, scrollY / max));
  measure();
  addEventListener('resize', measure);
  x = target();
  return {
    get p() {
      return x;
    },
    target,
    measure,
    jump(p) {
      x = p;
      v = 0;
    },
    step(dt) {
      const t = target(),
        w = 2 / smooth,
        e = Math.exp(-w * dt),
        d = x - t,
        k = (v + w * d) * dt;
      v = (v - w * k) * e;
      x = t + (d + k) * e;
      if (Math.abs(x - t) < 1e-6 && Math.abs(v) < 1e-5) {
        x = t;
        v = 0;
      }
      return x;
    },
  };
}
