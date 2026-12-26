// Everything around the calibre: case, bezel, crystal, back, crown, strap, dial, hands, the ring of 197 lines, the loupe.
import { Group, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { TAU, circle, cut, flag, flipZ, lathe, merge, move, plate, sd } from './geo.js';
import { glass, metal } from './material.js';
import { AT } from './movement.js';
import { dialPrint } from './textures.js';

const add = (parent, g, m, shadow = true) => {
  const o = new Mesh(g, m);
  if (shadow) o.layers.enable(1);
  parent.add(o);
  return o;
};
const LINES = 197; // one for every 2,000 companies

export function shell() {
  const out = {},
    polish = metal({ f0: [0.79, 0.8, 0.815], rough: 0.06, edge: 0.04 }),
    brush = metal({
      f0: [0.75, 0.76, 0.775],
      rough: 0.2,
      finish: 'brushed',
      aniso: 0.2,
      grain: 0.24,
      scale: 1.4,
      edge: 0.05,
    });
  // ---- middle: round body with four lugs that fall away towards the wrist ----
  const lug = (sx, sy) => sd.taper(sx * 11.9, sy * 13, sx * 11.6, sy * 22.6, 1.9, 1.25);
  const body = sd.sand(
    0.2,
    sd.sor(1.6, sd.disc(0, 0, 19.3), lug(1, 1), lug(-1, 1), lug(1, -1), lug(-1, -1)),
    sd.not(sd.disc(0, 0, 15.6)),
  );
  const g = cut(body, { R: 25, step: 0.3, z0: -7.0, z1: 0.9, b: 0.55 }),
    p = g.attributes.position,
    n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const d = Math.max(0, Math.abs(p.getY(i)) - 13),
      z = p.getZ(i),
      top = (z + 7) / 7.9;
    p.setZ(i, z - d * d * 0.045 * (0.35 + 0.65 * top) - d * 0.12 * top);
    if (n.getZ(i) > 0.5) {
      const s = 0.09 * d + 0.12 * (d > 0 ? 1 : 0),
        y = Math.sign(p.getY(i));
      const l = Math.hypot(1, s);
      n.setXYZ(i, n.getX(i) / l, (n.getY(i) + s * y) / l, n.getZ(i) / l);
    }
  }
  out.middle = new Group();
  add(out.middle, g, brush);
  // crown
  const grip = plate(
      [
        Array.from({ length: 144 }, (_, i) => {
          const a = (i / 144) * TAU,
            r = 2.75 + 0.13 * Math.cos(a * 36);
          return [Math.cos(a) * r, Math.sin(a) * r];
        }),
      ],
      { z0: 0, z1: 2.5, b: 0.3, round: 3 },
    ),
    cap = lathe(
      [
        [2.2, 2.45],
        [2.1, 2.62],
        [1.2, 2.78],
        [0, 2.82],
      ],
      48,
    ),
    stem = lathe(
      [
        [1.6, -1.6],
        [1.6, 0.1],
      ],
      32,
    );
  const crown = merge([grip, cap, stem]);
  crown.rotateY(Math.PI / 2);
  crown.translate(20.1, 0, -3.0);
  add(out.middle, crown, polish);
  // ---- bezel and crystal ----
  out.bezel = new Group();
  add(
    out.bezel,
    lathe(
      [
        [19.25, 0.9],
        [19.25, 1.45],
        [19.1, 1.62],
        [18.2, 2.35],
        [17.9, 2.44],
        [17.55, 2.38],
        [17.35, 2.1],
        [17.2, 0.95],
        [19.25, 0.9],
      ],
      200,
    ),
    polish,
  );
  out.crystal = new Group();
  const dome = Array.from({ length: 11 }, (_, i) => {
    const t = 1 - i / 10;
    return [17.0 * t, 2.55 + 1.05 * (1 - t * t), 0];
  });
  out.glassMat = glass();
  const c = add(
    out.crystal,
    lathe([[17.3, 1.3, 1], [17.3, 2.35, 1], [17.0, 2.55, 0], ...dome.slice(1)], 128),
    out.glassMat,
    false,
  );
  c.renderOrder = 5;
  // ---- back ----
  out.back = new Group();
  add(
    out.back,
    flipZ(
      lathe(
        [
          [18.6, 7.0],
          [18.6, 7.7],
          [18.2, 8.1],
          [16.1, 8.45],
          [15.0, 8.45],
          [14.75, 8.2],
          [14.75, 7.0],
        ],
        160,
      ),
    ),
    polish,
  );
  const bg = add(
    out.back,
    flipZ(
      lathe(
        [
          [14.75, 8.2, 0],
          [9, 8.42, 0],
          [0, 8.5, 0],
        ],
        96,
      ),
    ),
    out.glassMat,
    false,
  );
  bg.renderOrder = 5;
  // ---- strap: grained leather, stitched ----
  const rows = 60,
    w0 = 9.75,
    leather = metal({
      f0: [0.035, 0.035, 0.036],
      diff: [0.255, 0.27, 0.29],
      metalness: 0,
      rough: 0.5,
      finish: 'leather',
      grain: 0.5,
      every: true,
    }),
    thread = metal({ f0: [0.03, 0.03, 0.03], diff: [0.62, 0.64, 0.66], metalness: 0, rough: 0.6 });
  const path = (t) => {
      const y = 18.9 + t * 36,
        q = t * 34;
      return [y, -3.3 - q * 0.16 - q * q * 0.011];
    },
    prof = [
      [-1, -0.6],
      [-1, 0.35],
      [-0.965, 0.62],
      [-0.9, 0.78],
      [-0.45, 1.25],
      [0, 1.4],
      [0.45, 1.25],
      [0.9, 0.78],
      [0.965, 0.62],
      [1, 0.35],
      [1, -0.6],
    ];
  const P = [],
    N = [],
    F = [],
    width = (t) => w0 * (1 - 0.1 * t);
  const vert = (i, j) => {
    const t = i / rows,
      [y, z] = path(t),
      [y2, z2] = path(t + 0.01),
      dy = y2 - y,
      dz = z2 - z,
      l = Math.hypot(dy, dz),
      end = Math.min(1, i / 1.5),
      [u, h] = prof[j];
    const hh = h * (0.55 + 0.45 * Math.sqrt(end)),
      a = prof[Math.max(0, j - 1)],
      b = prof[Math.min(prof.length - 1, j + 1)];
    let nx = -(b[1] - a[1]),
      nh = (b[0] - a[0]) * width(t);
    const m = Math.hypot(nx, nh);
    nx /= m;
    nh /= m;
    return [
      [u * width(t), y - (dz / l) * hh, z + (dy / l) * hh],
      [nx, (-dz / l) * nh, (dy / l) * nh],
    ];
  };
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < prof.length - 1; j++) {
      const a = vert(i, j),
        b = vert(i, j + 1),
        c2 = vert(i + 1, j + 1),
        d = vert(i + 1, j);
      for (const q of [a, b, c2, a, c2, d]) {
        P.push(...q[0]);
        N.push(...q[1]);
        F.push(0);
      }
    }
  const s = plate([circle(0, 0, 1, 8)]);
  const mk = (arr, k) => new s.attributes.position.constructor(new Float32Array(arr), k);
  s.setAttribute('position', mk(P, 3));
  s.setAttribute('normal', mk(N, 3));
  s.setAttribute('aFin', mk(F, 1));
  const stitch = [],
    st = lathe(
      [
        [0, -0.62],
        [0.13, -0.5],
        [0.17, 0],
        [0.13, 0.5],
        [0, 0.62],
      ],
      8,
    );
  for (const side of [-1, 1])
    for (let i = 0; i < 24; i++) {
      const t = 0.03 + i * 0.041,
        [y, z] = path(t),
        [y2, z2] = path(t + 0.01),
        a = Math.atan2(z2 - z, y2 - y),
        h = st.clone();
      h.rotateX(-Math.PI / 2 + a);
      h.translate(side * width(t) * 0.865, y - Math.sin(a) * 0.9, z + Math.cos(a) * 0.86);
      stitch.push(h);
    }
  const half = (grp) => {
    add(grp, s, leather);
    add(grp, merge(stitch), thread);
    return grp;
  };
  out.strapTop = half(new Group());
  const lowHalf = half(new Group());
  lowHalf.rotation.z = Math.PI;
  out.strapLow = new Group();
  out.strapLow.add(lowHalf);
  return out;
}

export function face() {
  const out = {},
    [bx, by] = AT.B;
  // ---- dial: silver, brushed outward, open over the balance ----
  out.dialMat = metal({
    f0: [0.93, 0.935, 0.94],
    rough: 0.24,
    finish: 'sunray',
    aniso: 0.55,
    grain: 0.13,
    scale: 5,
    map: dialPrint(),
    mapRect: [0, 0, 35, 35],
    dial: true,
    edge: 0.05,
  });
  out.dial = new Group();
  add(out.dial, plate([circle(0, 0, 15.6, 180), circle(bx, by, 4.55, 110)], { z0: 0, z1: 0.5, b: 0.1 }), out.dialMat);
  add(
    out.dial,
    move(
      lathe(
        [
          [4.98, 0.5],
          [4.98, 0.6],
          [4.9, 0.68],
          [4.66, 0.68],
          [4.5, 0.5],
          [4.5, 0.1],
        ],
        128,
      ),
      bx,
      by,
      0,
    ),
    metal({ f0: [0.82, 0.83, 0.84], rough: 0.05, edge: 0.045 }),
  );
  // applied batons: long roof-shaped prisms, doubled at twelve
  const roof = (len, w, h) => {
    const g = plate(
      [
        [
          [-w, -len],
          [w, -len],
          [w, len],
          [-w, len],
        ],
      ],
      { z0: 0, z1: h, b: w * 0.92, back: false },
    );
    return g;
  };
  const marks = [];
  for (let i = 0; i < 12; i++) {
    if (i === 6) continue;
    const a = (i / 12) * TAU,
      put = (dx) => {
        const g = roof(1.75, 0.23, 0.5);
        g.translate(dx, 12.55, 0.5);
        g.rotateZ(-a);
        marks.push(g);
      };
    if (i === 0) {
      put(-0.36);
      put(0.36);
    } else put(0);
  }
  out.markMat = metal({ f0: [0.5, 0.515, 0.54], rough: 0.05, edge: 0.05 });
  add(out.dial, merge(marks), out.markMat);
  // ---- hands: faceted, one side catches the light while the other goes dark ----
  const hand = (len, tail, w, h, z) => {
    const y0 = len * 0.24,
      P = [
        [0, len, 0],
        [w, y0, 0],
        [0, -tail, 0],
        [-w, y0, 0],
      ],
      top = [0, y0, h],
      low = [0, y0, -0.02],
      g = lathe(
        [
          [0.01, 0],
          [0.01, 0.001],
        ],
        3,
      ),
      pos = [],
      nor = [],
      fin = [];
    const tri = (a, b, c) => {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        l = Math.hypot(...n);
      for (const q of [a, b, c]) {
        pos.push(q[0], q[1], q[2] + z);
        nor.push(n[0] / l, n[1] / l, n[2] / l);
        fin.push(1);
      }
    };
    const rim = P.map((q) => [q[0], q[1], 0.06]),
      R1 = [0, len, 0.07],
      R2 = [0, -tail, 0.07];
    tri(top, rim[1], R1);
    tri(top, R1, rim[3]);
    tri(top, R2, rim[1]);
    tri(top, rim[3], R2);
    for (let i = 0; i < 4; i++) {
      const a = P[i],
        b = P[(i + 1) % 4],
        c = rim[(i + 1) % 4],
        d = rim[i];
      tri(a, c, b);
      tri(a, d, c);
      tri(b, a, low);
    }
    const A = g.attributes.position.constructor;
    g.setAttribute('position', new A(new Float32Array(pos), 3));
    g.setAttribute('normal', new A(new Float32Array(nor), 3));
    g.setAttribute('aFin', new A(new Float32Array(fin), 1));
    return g;
  };
  const boss = (r, z, h) =>
    lathe(
      [
        [r, z],
        [r, z + h * 0.7],
        [r * 0.85, z + h],
        [0, z + h],
      ],
      40,
    );
  out.handMat = metal({ f0: [0.3, 0.315, 0.345], rough: 0.09, edge: 0.09 });
  out.hands = new Group();
  out.hour = new Group();
  out.minute = new Group();
  out.second = new Group();
  out.hands.add(out.hour, out.minute, out.second);
  add(out.hour, merge([hand(8.9, 2.4, 0.92, 0.34, 0.95), boss(0.95, 0.9, 0.5)]), out.handMat);
  add(out.minute, merge([hand(13.7, 2.9, 0.74, 0.3, 1.45), boss(0.8, 1.4, 0.45)]), out.handMat);
  add(
    out.second,
    merge([
      move(
        plate(
          [
            [
              [-0.085, -3.9],
              [0.085, -3.9],
              [0.05, 14.9],
              [-0.05, 14.9],
            ],
          ],
          { z0: 0, z1: 0.07, b: 0.015 },
        ),
        0,
        0,
        1.98,
      ),
      move(plate([circle(0, -3.4, 0.55, 36), circle(0, -3.4, 0.32, 30)], { z0: 0, z1: 0.09, b: 0.02 }), 0, 0, 1.97),
      boss(0.48, 1.9, 0.32),
    ]),
    out.handMat,
  );
  // ---- the ring: 197 lines, one for every 2,000 companies ----
  out.ring = new Group();
  const inR = 15.62,
    outR = 17.15;
  add(
    out.ring,
    lathe(
      [
        [outR, 0.1],
        [outR, 0.95],
        [outR - 0.06, 1.0, 0],
        [inR + 0.09, 1.0],
        [inR, 0.9],
        [inR, 0.1],
        [outR, 0.1],
      ],
      220,
    ),
    metal({ f0: [0.17, 0.18, 0.195], rough: 0.24, finish: 'turned', aniso: 0.2, grain: 0.12, scale: 2, edge: 0.05 }),
  );
  const line = plate(
      [
        [
          [-0.115, -0.56],
          [0.115, -0.56],
          [0.115, 0.56],
          [-0.115, 0.56],
        ],
      ],
      { z0: 0.2, z1: 1.05, b: 0.045, back: false },
    ),
    all = [];
  for (let i = 0; i < LINES; i++) {
    const g = line.clone();
    g.translate(0, (inR + outR) / 2, 0);
    g.rotateZ((-(i + 0.5) / LINES) * TAU);
    all.push(flag(g, 'aK', i + 1));
  }
  out.lineMat = metal({ f0: [0.95, 0.955, 0.96], rough: 0.12, rise: true, edge: 0.06 });
  add(out.ring, merge(all), out.lineMat);
  out.ringR = (inR + outR) / 2;
  return out;
}

/** The loupe. Its glass shows a second, narrower photograph of the same scene. */
export function loupe(texture) {
  const g = new Group(),
    polish = metal({ f0: [0.74, 0.75, 0.765], rough: 0.06, edge: 0.04 }),
    knurl = metal({ f0: [0.5, 0.51, 0.53], rough: 0.2, edge: 0.16 }),
    R = 4.6;
  add(
    g,
    lathe(
      [
        [R + 0.95, 0],
        [R + 0.95, 0.5],
        [R + 0.8, 0.7],
        [R + 0.8, 2.5],
        [R + 0.7, 2.75],
        [R + 0.35, 2.95],
        [R + 0.12, 2.9],
        [R, 2.6],
        [R, 0],
        [R + 0.95, 0],
      ],
      160,
    ),
    polish,
  );
  add(
    g,
    plate(
      [
        Array.from({ length: 480 }, (_, i) => {
          const a = (i / 480) * TAU,
            r = R + 1.02 + 0.055 * Math.cos(a * 120);
          return [Math.cos(a) * r, Math.sin(a) * r];
        }),
        circle(0, 0, R + 0.6, 120),
      ],
      { z0: 0.95, z1: 2.15, b: 0.12 },
    ),
    knurl,
  );
  const lens = new ShaderMaterial({
    uniforms: { t: { value: texture }, uDim: { value: 1 }, uTurn: { value: 0 } },
    vertexShader:
      'varying vec2 u; void main(){ u=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D t; uniform float uDim, uTurn; varying vec2 u; void main(){ vec2 q=u/${R.toFixed(2)}; float r=length(q); vec2 d=q*(1.-.10*r*r)*.5*1.05; float tc=cos(uTurn), ts=sin(uTurn); d=mat2(tc,ts,-ts,tc)*d; vec3 c; c.r=texture2D(t,.5+d*(1.+.010*r*r)).r; c.g=texture2D(t,.5+d).g; c.b=texture2D(t,.5+d*(1.-.010*r*r)).b; c*=1.-.55*smoothstep(.80,1.,r); c+=.10*smoothstep(.35,1.,dot(q,normalize(vec2(-.5,.86))))*smoothstep(1.,.8,r); gl_FragColor=vec4(c,1.); }`,
  });
  const l = add(g, new PlaneGeometry(1, 1), lens, false);
  l.geometry = move(plate([circle(0, 0, R, 128)], { z0: 0, z1: 0.01, b: 0.001, back: false }), 0, 0, 2.3);
  g.userData = { R, lens: l };
  return g;
}
