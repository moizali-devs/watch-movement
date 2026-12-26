import { Vector3 } from 'three';
import { captions } from './captions.js';
import { U } from './material.js';
import { score, STOPS } from './score.js';
import { scroller } from './scroll.js';
import { stage } from './stage.js';
import { answer } from './textures.js';
import { buildWatch } from './watch.js';

const q = new URLSearchParams(location.search),
  root = document.documentElement,
  canvas = document.getElementById('stage');
const canGL = () => {
  try {
    const g = document.createElement('canvas').getContext('webgl2');
    return !!g && !!(g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float'));
  } catch {
    return false;
  }
};
const still = matchMedia('(prefers-reduced-motion: reduce)').matches || q.has('still') || q.has('nogl') || !canGL();
const DESIGN = { wide: 1.6, tall: 390 / 844 },
  mix = (a, b, t) => a + (b - a) * t;
document.querySelector('[data-answer]').textContent = `src/escapement.js, line ${answer()}`;
const DAY = [
    [0.925, 0.936, 0.945],
    [0.715, 0.738, 0.76],
  ],
  NIGHT = [
    [0.225, 0.25, 0.28],
    [0.085, 0.098, 0.115],
  ];

// The contact line says the time the hands show. It stays empty in the still version, where the hands are a photograph.
const clockLine = document.querySelector('[data-clock]'),
  timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
let told = -1;
function tell({ h, m }) {
  if (told === h * 60 + m) return;
  told = h * 60 + m;
  clockLine.textContent = `It is ${timeFormat.format(new Date(2026, 0, 1, h, m))} where you are.`;
}

function showStill(state) {
  root.classList.remove('live');
  root.classList.add('still');
  root.dataset.ready = state;
  clockLine.textContent = '';
  for (const beat of document.querySelectorAll('.beat')) beat.removeAttribute('style');
}

async function live() {
  root.classList.add('live');
  history.scrollRestoration = 'manual';
  await Promise.all([document.fonts.load("40px 'Marcellus'", 'Moiz'), document.fonts.ready]);
  const breathe = () => new Promise((ok) => setTimeout(ok)),
    S = stage(canvas),
    { r, scene, camera } = S,
    t0 = performance.now(),
    W = await buildWatch(S.lens.texture, breathe),
    sc = scroller(),
    cap = captions();
  root.dataset.build = Math.round(performance.now() - t0);
  scene.add(W.root, W.solo);
  const scores = { wide: score('wide'), tall: score('tall') };
  let F, name;
  const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      ptr.x = (e.clientX / innerWidth) * 2 - 1;
      ptr.y = (e.clientY / innerHeight) * 2 - 1;
    },
    { passive: true },
  );
  let clock = 0,
    dpr = Math.min(devicePixelRatio, 1.75),
    local = null;
  const at = new Vector3(),
    c = new Vector3(),
    v = new Vector3(),
    e = new Vector3();
  function now() {
    if (local) return local;
    const d = new Date();
    return { h: d.getHours(), m: d.getMinutes(), s: d.getSeconds() + d.getMilliseconds() / 1000 };
  }

  function pose(p) {
    const s = F(p),
      asp = camera.aspect,
      D = DESIGN[name];
    const time = now();
    W.pose(s, clock, time);
    tell(time);
    // the camera stands on the studio axis and the watch turns in front of it
    let t = Math.tan((s.fov * Math.PI) / 360);
    t *= asp < D ? D / asp : name === 'wide' ? 1 : Math.sqrt(D / asp);
    camera.fov = (Math.atan(t) * 360) / Math.PI;
    const side = name === 'wide' ? Math.max(1, asp / D) : 1;
    at.set(s.fx, s.fy, s.fz).applyMatrix4(W.solo.matrixWorld);
    const ox = s.ox * side;
    camera.position.set(at.x - ox + ptr.sx * s.d * 0.018, at.y - s.oy - ptr.sy * s.d * 0.012, at.z + s.d);
    camera.lookAt(at.x - ox, at.y - s.oy, at.z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    W.sight(camera);
    S.light(at, s.sh * (name === 'wide' ? 1 : 1.05));
    S.wall.position.set(camera.position.x, camera.position.y, at.z - 46);
    S.wall.updateMatrixWorld();
    // light
    const g = U.uGain.value,
      k = s.dark;
    g[0] = mix(1, 0.16, k);
    g[1] = mix(1, 0.1, k);
    g[2] = mix(1, 0.42, k);
    g[3] = mix(1, 0.1, k);
    g[4] = mix(1, 0.3, k);
    g[5] = mix(1, 0.1, k);
    g[6] = mix(1, 0.2, k);
    U.uBase.value.set(mix(1, 0.2, k), mix(1, 0.225, k), mix(1, 0.26, k));
    const b = S.back.uniforms,
      n = s.night;
    b.uTop.value.setRGB(...DAY[0].map((x, i) => mix(x, NIGHT[0][i], n)));
    b.uLow.value.setRGB(...DAY[1].map((x, i) => mix(x, NIGHT[1][i], n)));
    c.copy(at).project(camera);
    b.uHot.value.set(c.x * 0.5 + 0.5 - 0.06, c.y * 0.5 + 0.62, 1);
    // the 2 h 45 min cut out of the dial, and the 11 minute repeat beside it, on the same twelve-hour scale
    const G = W.dialMat.uniforms;
    G.uGap.value.set(0, (82.5 * Math.PI) / 180, s.gap, 1.9);
    G.uGap2.value.set(0.9, 14.55, 0.055, 0);
    const H = canvas.height,
      px = H / (2 * t);
    S.P.uF.value.set(s.d - 5 * s.loupe, s.blur * px * 0.055, Math.min(18, H * 0.012));
    S.P.uVig.value = mix(0.12, 0.5, n);
    return s;
  }
  function draw(p) {
    const s = pose(p);
    S.draw(
      s.loupe > 0.004
        ? () => {
            v.set(0, 0, 2.3).applyMatrix4(W.loupe.matrixWorld);
            e.set(W.loupe.userData.R, 0, 2.3).applyMatrix4(W.loupe.matrixWorld);
            const R = e.distanceTo(v);
            const d = camera.position.z - v.z;
            v.project(camera);
            const half = R / d / Math.tan((camera.fov * Math.PI) / 360) / MAG;
            S.loupe(v.x, v.y, half, camera.aspect, W.loupe);
          }
        : null,
    );
  }
  const MAG = 4.6;
  function pick() {
    name = innerWidth / innerHeight > 1 ? 'wide' : 'tall';
    F = scores[name];
    root.dataset.frame = name;
    const s = F(0);
    W.code.turn((s.code * Math.PI) / 180);
    W.aim((s.slide * Math.PI) / 180, name);
    S.back.uniforms.uFall.value = name === 'wide' ? 0.5 : 0.26;
    S.size(innerWidth, canvas.clientHeight, dpr);
    sc.measure();
  }
  async function warm() {
    // compile everything, upload every buffer and texture, then settle the resolution before anyone sees a frame
    pose(0.9);
    const objs = [];
    scene.traverse((o) => {
      objs.push([o, o.visible]);
      o.visible = true;
    });
    await r.compileAsync(scene, camera);
    objs.forEach(([o, vis]) => {
      o.visible = vis;
    });
    for (const p of [0, 0.21, 0.37, 0.5, 0.65, 0.8, 0.91, 1]) {
      draw(p);
      await breathe();
    }
    const gl = r.getContext(),
      px = new Uint8Array(4),
      ms = () => {
        const t = [];
        for (let i = 0; i < 5; i++) {
          const a = performance.now();
          draw(0.8 + i * 0.001);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          t.push(performance.now() - a);
        }
        return t.sort((a, b) => a - b)[2];
      };
    ms();
    let cost = ms();
    root.dataset.cost = cost.toFixed(1);
    for (const step of [1.35, 1, 0.8]) {
      if (cost < 12 || dpr <= step) continue;
      dpr = step;
      S.size(innerWidth, canvas.clientHeight, dpr);
      ms();
      cost = ms();
    }
    root.dataset.dpr = dpr;
  }
  pick();
  await warm();
  document.querySelector('.skip').addEventListener('click', (ev) => {
    ev.preventDefault();
    scrollTo(0, document.documentElement.scrollHeight);
  });
  canvas.addEventListener('webglcontextlost', () => {
    lost = true;
    cancelAnimationFrame(raf);
    showStill('lost');
  });
  const frames = [];
  let last = 0,
    raf = 0,
    forced = null,
    lost = false;
  // how fast the movement runs: it stands still during the outage
  const rate = (p, s) => (s.power > 0.98 ? 1 : p > 0.59 && p < 0.81 ? 0 : s.power);
  const frame = (tm) => {
    raf = requestAnimationFrame(frame);
    const raw = tm - last;
    last = tm;
    const dt = Math.min(raw, 50) / 1000;
    if (frames.on) frames.push(raw);
    if (forced !== null) return;
    const k = 1 - Math.exp(-dt * 3.5);
    ptr.sx += (ptr.x - ptr.sx) * k;
    ptr.sy += (ptr.y - ptr.sy) * k;
    const p = sc.step(dt);
    clock += dt * rate(p, F(p));
    draw(p);
    cap(p);
  };
  const run = () => {
    cancelAnimationFrame(raf);
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || lost) cancelAnimationFrame(raf);
    else run();
  });
  let rt;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(pick, 120);
  });
  draw(sc.p);
  cap(sc.p);
  run();
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      root.dataset.ready = '1';
    }),
  );
  // used by tools/: draws one exact scroll progress with the movement's clock and the time of day held still
  window.__watch = {
    at(p, t = 3, l = { h: 16, m: 37, s: 22 }) {
      forced = p;
      clock = t;
      local = l;
      ptr.sx = ptr.sy = 0;
      draw(p);
      cap(p);
    },
    free() {
      forced = null;
      local = null;
    },
    frames,
    get p() {
      return sc.p;
    },
    rate: (p) => rate(p, F(p)),
    /** hour, minute and second hand in degrees clockwise from twelve */
    hands: () => W.hands.children.map((o) => ((((-o.rotation.z * 180) / Math.PI) % 360) + 360) % 360),
    info: r.info,
    STOPS,
  };
}
if (still) showStill('1');
else
  live().catch((err) => {
    console.error(err);
    showStill('failed');
  });
