// The calibre: main plate, going train, lever escapement, bridges, balance and winding rotor.
// Drawn from the dial side in millimetres; +z is towards the dial, the finished side of the bridges faces -z.
import { BufferAttribute, Group, Mesh } from 'three';
import { TAU, circle, cut, flag, flipZ, lathe, merge, move, plate, sd, toothed, windows } from './geo.js';
import { TEETH } from './escapement.js';
import { metal, ruby } from './material.js';
import { rotorMask, sourceMask } from './textures.js';

// ---- centres, derived from teeth and modules so every pair really meshes ----
const M = { barrel: 0.15, second: 0.13, third: 0.12, fourth: 0.115 };
const gap = (k) => ((TEETH[k][0] + TEETH[k][1]) * M[k]) / 2,
  polar = (o, d, a) => [o[0] + Math.cos(a) * d, o[1] + Math.sin(a) * d],
  deg = Math.PI / 180;
const O = [0, 0],
  T = polar(O, gap('third'), 38 * deg),
  S = polar(T, gap('second'), 159 * deg),
  D = polar(S, gap('barrel'), 214 * deg),
  E = polar(O, gap('fourth'), -50 * deg),
  B = [0, -8.6];
const EB = Math.atan2(B[1] - E[1], B[0] - E[0]),
  F = polar(E, 2.5, EB);
export const AT = { O, T, S, D, E, B, F };
const Z = { barrel: -2.0, third: -2.62, fourth: -3.22, second: -3.86, escape: -2.3, balance: -4.1 };

const wheelMat = metal({
  f0: [0.86, 0.835, 0.79],
  rough: 0.17,
  finish: 'turned',
  aniso: 0.2,
  grain: 0.22,
  scale: 1.1,
  edge: 0.05,
});
const steel = metal({ f0: [0.7, 0.715, 0.74], rough: 0.09, finish: 'polish', edge: 0.045 });
const dark = metal({ f0: [0.2, 0.21, 0.225], rough: 0.22, finish: 'polish', edge: 0.12 });
export const MAT = { wheelMat, steel, dark };

const mesh = (g, m, name) => {
  const o = new Mesh(g, m);
  o.name = name || '';
  o.layers.enable(1);
  return o;
};
const at = (g, c) => {
  const o = new Group();
  o.position.set(c[0], c[1], 0);
  o.add(...g);
  return o;
};

function wheel(key, z, spokes, w, thick = 0.3) {
  const [N] = TEETH[key],
    m = M[key],
    R = (N * m) / 2,
    holes = windows(spokes, R * 0.24, R - m * 1.35 - 0.52, w);
  return move(plate([toothed(N, m), ...holes], { z0: -thick / 2, z1: thick / 2, b: 0.045 }), 0, 0, z);
}
// turned on its arbor so that, with every angle at zero, a tooth of the wheel sits in a gap of the pinion
const pinion = (key, z, len, from, to) => {
  const [a, b] = TEETH[key],
    phi = Math.atan2(to[1] - from[1], to[0] - from[0]);
  return move(
    plate([toothed(b, M[key], 0.42)], { z0: -len / 2, z1: len / 2, b: 0.05 }),
    0,
    0,
    z,
    (a / b) * phi + phi + Math.PI + Math.PI / b,
  );
};
const arbor = (z0, z1, r) =>
  lathe(
    [
      [0, z0 - 0.02],
      [r * 0.55, z0],
      [r * 0.6, z0 + 0.35],
      [r, z0 + 0.4],
      [r, z1 - 0.4],
      [r * 0.6, z1 - 0.35],
      [r * 0.55, z1],
      [0, z1 + 0.02],
    ],
    20,
  );

/** head with a real slot; shank below. Finished side +z, top at z = 0 */
function screwGeo(r) {
  const f = sd.and(sd.disc(0, 0, r), sd.not(sd.box(0, 0, r * 2, r * 0.13)));
  return merge([
    cut(f, { R: r * 1.1, step: r / 9, z0: -r * 0.5, z1: 0, b: r * 0.13, back: false }),
    plate([circle(0, 0, r * 0.98, 28)], { z0: -r * 0.6, z1: -r * 0.32, b: 0.01, back: false }),
  ]);
}
/** clear jewel in a polished setting, finished side +z */
const jewelGeo = (r) =>
  lathe(
    [
      [r * 1.42, -0.12],
      [r * 1.42, 0.03],
      [r * 1.34, 0.07],
      [r * 1.02, 0.03],
      [r * 0.98, -0.06],
    ],
    40,
  );
const stoneGeo = (r) =>
  lathe(
    [
      [r * 1.0, -0.1],
      [r * 0.97, 0.0],
      [r * 0.7, 0.04],
      [r * 0.34, -0.05],
      [r * 0.2, -0.2],
    ],
    36,
  );

function escapeWheel() {
  const N = TEETH.escape,
    R = 2.15,
    c = [];
  for (let i = 0; i < N; i++)
    for (const [r, a] of [
      [0.76, 0],
      [0.86, 0.17],
      [0.965, 0.33],
      [1, 0.47],
      [0.985, 0.5],
      [0.9, 0.38],
      [0.8, 0.27],
      [0.755, 0.32],
      [0.75, 0.6],
    ]) {
      const t = ((i + a) / N) * TAU;
      c.push([Math.cos(t) * r * R, Math.sin(t) * r * R]);
    }
  return plate([c, ...windows(5, 0.62, 1.36, 0.24)], { z0: -0.13, z1: 0.13, b: 0.035 });
}
function lever() {
  // pivots at the origin, escape wheel towards -x, balance towards +x
  const L = 3.23,
    d = 2.5,
    p = [1, -1].map((s) => [-d + Math.cos(31 * deg) * 2.18, s * Math.sin(31 * deg) * 2.18]);
  const f = sd.and(
    sd.sor(
      0.35,
      sd.disc(0, 0, 0.42),
      sd.taper(0, 0, L - 0.75, 0, 0.26, 0.17),
      sd.disc(L - 0.72, 0, 0.34),
      ...p.map((q) => sd.taper(0, 0, q[0], q[1], 0.24, 0.2)),
    ),
    sd.not(sd.box(L - 0.35, 0, 0.36, 0.13)),
  );
  const body = cut(f, { R: 3.4, step: 0.09, z0: -0.14, z1: 0.14, b: 0.035 }),
    stones = merge(
      p.map((q, i) =>
        move(
          plate(
            [
              [
                [-0.34, -0.11],
                [0.34, -0.11],
                [0.34, 0.11],
                [-0.34, 0.11],
              ],
            ],
            { z0: -0.2, z1: 0.2, b: 0.02 },
          ),
          q[0] - 0.16,
          q[1],
          0,
          (i ? 1 : -1) * 0.5,
        ),
      ),
    );
  return { body, stones };
}
function balanceGeo() {
  const R = 4.0,
    rim = lathe(
      [
        [R - 0.42, -0.24],
        [R - 0.05, -0.24],
        [R, -0.19],
        [R, 0.19],
        [R - 0.05, 0.24],
        [R - 0.42, 0.24],
        [R - 0.47, 0.19],
        [R - 0.47, -0.19],
      ],
      128,
      true,
    );
  const arms = cut(
    sd.sor(0.5, sd.disc(0, 0, 0.95), sd.taper(0, 0, 3.7, 0, 0.36, 0.26), sd.taper(0, 0, -3.7, 0, 0.36, 0.26)),
    { R: 4.1, step: 0.11, z0: -0.12, z1: 0.12, b: 0.05 },
    [[0, 0, 0.5]],
  );
  const s = lathe(
      [
        [0, 0],
        [0.13, 0],
        [0.13, 0.12],
        [0.24, 0.12],
        [0.27, 0.16],
        [0.27, 0.36],
        [0.22, 0.41],
        [0, 0.41],
      ],
      18,
    ),
    screws = [];
  s.rotateY(Math.PI / 2);
  for (let i = 0; i < 16; i++) {
    if (i % 8 === 0) continue;
    const g = s.clone();
    g.translate(R - 0.02, 0, 0);
    g.rotateZ((i / 16) * TAU);
    screws.push(g);
  }
  return { rim: merge([rim, arms]), screws: merge(screws) };
}
function hairspring() {
  // ribbon on an Archimedean spiral; aSpr.x runs 0 at the collet to 1 at the stud
  const turns = 10.5,
    r0 = 0.62,
    r1 = 2.95,
    n = 760,
    w = 0.035,
    h = 0.19,
    p = [],
    nn = [],
    f = [],
    a = [];
  const pt = (i) => {
    const s = i / n,
      t = s * turns * TAU,
      r = r0 + (r1 - r0) * s;
    return [Math.cos(t), Math.sin(t), r, s];
  };
  const push = (i, dr, z, nx, nz) => {
    const [c, q, r, s] = pt(i);
    p.push(c * (r + dr), q * (r + dr), z);
    nn.push(c * nx, q * nx, nz);
    f.push(1);
    a.push(s, 0, 0, 0);
  };
  for (let i = 0; i < n; i++)
    for (const [d0, z0, d1, z1, nx, nz] of [
      [w, -h, w, h, 1, 0],
      [w, h, -w, h, 0, 1],
      [-w, h, -w, -h, -1, 0],
      [-w, -h, w, -h, 0, -1],
    ]) {
      push(i, d0, z0, nx, nz);
      push(i + 1, d0, z0, nx, nz);
      push(i + 1, d1, z1, nx, nz);
      push(i, d0, z0, nx, nz);
      push(i + 1, d1, z1, nx, nz);
      push(i, d1, z1, nx, nz);
    }
  const g = flag(plate([circle(0, 0, 0.6, 24), circle(0, 0, 0.42, 20)], { z0: -0.2, z1: 0.2, b: 0.03 }), 'x', 0);
  g.deleteAttribute('x');
  const s = g.clone();
  s.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  s.setAttribute('normal', new BufferAttribute(new Float32Array(nn), 3));
  s.setAttribute('aFin', new BufferAttribute(new Float32Array(f), 1));
  s.setAttribute('aSpr', new BufferAttribute(new Float32Array(a), 4));
  return merge([s, g]);
}

export function movement() {
  const out = {},
    disc = sd.disc(0, 0, 14.3),
    clearB = sd.disc(B[0], B[1], 5.15);
  // ---- main plate: spotted floor, raised wall with the wheels let into it ----
  const plateMat = metal({
      f0: [0.6, 0.61, 0.63],
      rough: 0.24,
      finish: 'perlage',
      aniso: 0.34,
      grain: 0.3,
      scale: 0.85,
      edge: 0.06,
    }),
    wallMat = metal({ f0: [0.66, 0.67, 0.69], rough: 0.36, finish: 'blast', grain: 0.1, scale: 1.4, edge: 0.05 });
  const open = [B[0], B[1], 4.72];
  const floor = cut(sd.disc(0, 0, 14.9), { R: 15.2, step: 0.22, z0: 0.15, z1: 0.75, b: 0.08 }, [
    open,
    [T[0], T[1], 0.32],
    [S[0], S[1], 0.32],
    [E[0], E[1], 0.25],
    [D[0], D[1], 0.55],
    [O[0], O[1], 0.4],
  ]);
  const recess = sd.or(
    sd.disc(...D, 6.35),
    sd.disc(...T, 4.85),
    sd.disc(...S, 2.0),
    sd.disc(...O, 2.2),
    sd.disc(...E, 2.6),
    sd.taper(E[0], E[1], B[0], B[1], 1.5, 1.5),
    sd.disc(...B, 4.95),
  );
  const wall = cut(sd.sand(0.5, sd.disc(0, 0, 14.6), sd.not(recess)), { z0: -0.15, z1: 0.7, b: 0.1 }, [
    [12.9, -5.2, 0.42],
    [10.4, -9.2, 0.35],
    [-12.4, -5.6, 0.42],
    [-9.6, -9.9, 0.35],
    [2.6, 13.2, 0.42],
    [12.6, 5.4, 0.42],
  ]);
  out.plate = new Group();
  out.plate.add(
    mesh(flipZ(move(floor, 0, 0, 0)), plateMat, 'floor'),
    mesh(flipZ(move(wall, 0, 0, 0.55)), wallMat, 'wall'),
  );
  // clear jewels pressed into the floor, seen from both sides
  const pj = [
    [...T, 0.34],
    [...S, 0.36],
    [...E, 0.28],
  ];
  out.plate.add(
    mesh(
      merge(pj.flatMap(([x, y, r]) => [flipZ(move(jewelGeo(r), x, y, 0.8)), move(jewelGeo(r), x, y, -0.12)])),
      steel,
      'chatons',
    ),
  );

  // ---- going train ----
  const train = (out.train = new Group());
  const spin = (name, geos, c) => {
    const g = at(
      geos.map(([geo, mat]) => mesh(geo, mat)),
      c,
    );
    train.add(g);
    return (out[name] = g);
  };
  const RB = 5.55,
    drum = flipZ(
      merge([
        lathe(
          [
            [RB, 0.35],
            [RB, 1.75],
            [RB - 0.1, 1.85],
            [RB - 0.55, 1.85, 0],
            [RB - 0.62, 1.78],
            [RB - 0.72, 1.78, 0],
            [1.7, 1.78],
            [1.6, 1.9],
            [0.95, 1.9],
            [0.9, 1.84],
          ],
          128,
        ),
      ]),
    );
  const barrelMat = metal({
    f0: [0.8, 0.8, 0.8],
    rough: 0.2,
    finish: 'sunray',
    aniso: 0.3,
    grain: 0.3,
    scale: 3,
    edge: 0.05,
  });
  spin(
    'barrel',
    [
      [
        move(plate([toothed(80, 0.15), circle(0, 0, 0.6, 24)], { z0: -0.22, z1: 0.22, b: 0.05 }), 0, 0, Z.barrel),
        wheelMat,
      ],
      [move(drum, 0, 0, Z.barrel + 0.15), barrelMat],
      [arbor(-4.9, -0.6, 0.8), steel],
    ],
    D,
  );
  spin(
    'second',
    [
      [wheel('second', Z.second, 5, 0.62), wheelMat],
      [merge([pinion('barrel', Z.barrel - 0.1, 0.95, D, S), arbor(-4.9, -0.7, 0.42)]), steel],
    ],
    S,
  );
  spin(
    'third',
    [
      [wheel('third', Z.third, 5, 0.55), wheelMat],
      [merge([pinion('second', Z.second + 0.1, 0.8, S, T), arbor(-4.9, -0.7, 0.36)]), steel],
    ],
    T,
  );
  spin(
    'fourth',
    [
      [wheel('fourth', Z.fourth, 5, 0.5, 0.26), wheelMat],
      [merge([pinion('third', Z.third + 0.1, 0.75, T, O), arbor(-4.9, -0.2, 0.32)]), steel],
    ],
    O,
  );
  spin(
    'escape',
    [
      [move(escapeWheel(), 0, 0, Z.escape), steel],
      [merge([pinion('fourth', Z.fourth, 0.7, O, E), arbor(-4.7, -0.7, 0.24)]), steel],
    ],
    E,
  );
  const lv = lever(),
    fork = at(
      [
        mesh(move(lv.body, 0, 0, Z.escape), steel),
        mesh(
          move(lv.stones, 0, 0, Z.escape),
          metal({ f0: [0.09, 0.095, 0.1], diff: [0.62, 0.66, 0.7], metalness: 0, rough: 0.12 }),
        ),
        mesh(arbor(-3.4, -0.9, 0.2), steel),
      ],
      F,
    );
  train.add(fork);
  out.fork = fork;
  out.forkRest = EB;

  // ---- bridges: one solid three-quarter plate with stripes, three fingers over the wheels ----
  const stripes = {
    f0: [0.79, 0.8, 0.815],
    rough: 0.17,
    finish: 'stripes',
    aniso: 0.22,
    grain: 0.26,
    scale: 1.55,
    depth: 0.42,
    center: [0.62, 0],
    edge: 0.045,
  };
  const src = sourceMask(),
    codeW = 4.7,
    codeH = (codeW * 2048) / 1792,
    codeAt = [-7.9, 0.9];
  out.code = {
    ...src,
    x: codeAt[0],
    y: codeAt[1],
    turn(a) {
      // which way up the engraving reads: a turns it on the bridge
      const c = Math.cos(a),
        s = Math.sin(a),
        u = -(src.u - 0.5) * codeW,
        v = (src.v - 0.5) * codeH;
      out.codeMat.uniforms.uEC.value.set(c, s);
      this.x = codeAt[0] + u * c - v * s;
      this.y = codeAt[1] + u * s + v * c;
    },
  };
  const bz = { z0: 4.55, z1: 5.55, b: 0.17 },
    post = (p, r) =>
      flipZ(
        move(
          lathe(
            [
              [r, 0.9],
              [r, 1.15],
              [r * 0.8, 1.3],
              [r * 0.72, 1.7],
              [r * 0.72, 3.8],
              [r * 0.8, 4.2],
              [r, 4.35],
              [r, 4.6],
            ],
            36,
          ),
          p[0],
          p[1],
        ),
      );
  // the solid bridge stops at a soft curve that shows the wheels
  const big = sd.sand(
    0.9,
    disc,
    sd.not(sd.disc(6.2, -2.4, 9.1)),
    sd.not(sd.disc(B[0], B[1], 6.4)),
    sd.half(0.35, 1, 11.4),
    sd.not(sd.disc(-0.2, 12.4, 3.2)),
  );
  const fing = (c, a, r1, r2) =>
    sd.sand(
      0.5,
      disc,
      sd.sor(1.1, sd.disc(c[0], c[1], r1), sd.taper(c[0], c[1], Math.cos(a) * 14.6, Math.sin(a) * 14.6, r1 * 0.72, r2)),
    );
  const f1 = fing(T, 62 * deg, 1.35, 2.7),
    f2 = fing(O, 8 * deg, 1.5, 2.5),
    f3 = sd.sand(0.4, fing(E, -26 * deg, 1.1, 2.2), sd.not(clearB));
  const bridgeMat = metal(stripes),
    codeMat = metal({
      ...stripes,
      engrave: { map: src.map, rect: [...codeAt, codeW, codeH], flip: true, panel: true, cut: 1 },
    });
  const jh = (c, r) => [c[0], c[1], r * 1.42];
  const bigScrews = [
      [-11.6, 6.4],
      [-12.6, -4.0],
      [-4.9, 11.9],
    ],
    fs = [
      [6.0, 11.6],
      [12.9, 1.8],
      [11.4, -5.5],
    ];
  const hole = (l, r) => l.map((p) => [p[0], p[1], r * 1.13]);
  out.bridges = new Group();
  out.bridges.add(
    mesh(flipZ(cut(big, bz, [jh(S, 0.62), ...hole(bigScrews, 0.95)])), (out.codeMat = codeMat), 'barrel bridge'),
    mesh(
      flipZ(
        merge([
          cut(f1, bz, [jh(T, 0.55), ...hole(fs, 0.85)]),
          cut(f2, bz, [jh(O, 0.6), ...hole(fs, 0.85)]),
          cut(f3, bz, [jh(E, 0.45), ...hole(fs, 0.85)]),
        ]),
      ),
      bridgeMat,
      'fingers',
    ),
    mesh(merge([...bigScrews.map((p) => post(p, 1.3)), ...fs.map((p) => post(p, 1.15))]), steel, 'pillars'),
  );
  const settings = [
    [...S, 0.62],
    [...T, 0.55],
    [...O, 0.6],
    [...E, 0.45],
  ];
  const screws = (l, r, z) => l.map((p, i) => flipZ(move(screwGeo(r), p[0], p[1], z, i * 1.3 + 0.4)));
  out.bridges.add(
    mesh(merge(settings.map(([x, y, r]) => flipZ(move(jewelGeo(r), x, y, 5.5)))), steel, 'settings'),
    mesh(
      merge(settings.map(([x, y, r]) => flipZ(move(stoneGeo(r), x, y, 5.5)))),
      metal({ f0: [0.1, 0.1, 0.105], diff: [0.5, 0.53, 0.57], metalness: 0, rough: 0.06 }),
      'clear jewels',
    ),
    mesh(
      merge([...screws(bigScrews, 0.95, 5.5), ...screws(fs, 0.85, 5.5)]),
      metal({ f0: [0.74, 0.75, 0.77], rough: 0.08, finish: 'polish', edge: 0.05 }),
      'screws',
    ),
  );

  // ---- balance and its bridge ----
  const bal = balanceGeo(),
    hub = lathe(
      [
        [0.55, Z.balance - 0.5],
        [0.72, Z.balance - 0.3],
        [0.72, Z.balance + 0.3],
        [0.55, Z.balance + 0.5],
      ],
      32,
    ),
    spr = hairspring();
  out.balance = at(
    [
      mesh(
        move(bal.rim, 0, 0, Z.balance),
        metal({ f0: [0.87, 0.86, 0.835], rough: 0.08, finish: 'polish', edge: 0.05 }),
      ),
      mesh(merge([move(bal.screws, 0, 0, Z.balance), hub]), steel),
    ],
    B,
  );
  out.springMat = metal({ f0: [0.55, 0.58, 0.64], rough: 0.14, spring: true });
  const sp = new Mesh(move(spr, 0, 0, Z.balance - 0.62), out.springMat);
  sp.layers.enable(1);
  out.spring = at([sp], B);
  // cock: a curved arm from the edge, open ring over the staff so the ruby shows from behind
  const cockF = sd.sand(
    0.4,
    sd.disc(0, 0, 14.5),
    sd.sor(
      1.4,
      sd.disc(B[0], B[1], 1.75),
      sd.taper(B[0], B[1], -3.4, -11.2, 0.72, 0.95),
      sd.taper(-3.4, -11.2, -9.6, -11.2, 1.0, 2.5),
    ),
    sd.not(big),
  );
  const cs = [[-7.6, -11.0]];
  out.cock = new Group();
  out.cock.add(
    mesh(
      flipZ(cut(cockF, { z0: 5.0, z1: 5.85, b: 0.19, step: 0.12 }, [[B[0], B[1], 1.12], ...hole(cs, 0.9)])),
      metal({ ...stripes, finish: 'brushed', center: [1.2, 0], scale: 2.4, aniso: 0.24 }),
      'cock',
    ),
    mesh(post(cs[0], 1.3), steel),
    mesh(merge(screws(cs, 0.9, 5.8)), steel),
  );
  const collar = flipZ(
    move(
      lathe(
        [
          [1.13, -0.5],
          [1.13, 0.05],
          [1.06, 0.12],
          [0.98, 0.1],
          [0.94, -0.05],
          [0.94, -0.5],
        ],
        48,
      ),
      B[0],
      B[1],
      5.85,
    ),
  );
  out.cock.add(mesh(collar, steel, 'collar'));
  // dial-side support for the balance, thin enough to see past
  const lowF = sd.sor(0.7, sd.disc(B[0], B[1], 1.25), sd.taper(B[0] - 5.4, B[1], B[0] + 5.4, B[1], 0.34, 0.34));
  out.lower = new Group();
  out.lower.add(
    mesh(
      cut(lowF, { R: 6, cx: B[0], cy: B[1], step: 0.1, z0: -1.5, z1: -1.05, b: 0.13 }, [[B[0], B[1], 0.98]]),
      metal({
        f0: [0.8, 0.81, 0.83],
        rough: 0.1,
        finish: 'brushed',
        center: [Math.PI / 2, 0],
        scale: 3,
        aniso: 0.12,
        edge: 0.04,
      }),
      'lower',
    ),
  );
  out.plate.add(out.lower);
  // ---- the ruby: one stone on the balance axis, domed on both sides ----
  const dome = (s) =>
    Array.from({ length: 11 }, (_, i) => {
      const t = ((i / 10) * Math.PI) / 2;
      return [0.95 * Math.cos(t) ** 0.85, s * (0.16 + 0.5 * Math.sin(t))];
    });
  out.ruby = new Group();
  const rg = lathe([...dome(-1).reverse(), ...dome(1)], 56);
  const rm = mesh(rg, ruby(), 'ruby');
  out.ruby.add(rm);
  out.ruby.position.set(B[0], B[1], 0);

  // ---- winding rotor ----
  const heavy = sd.sand(0.25, sd.disc(0, 0, 14.35), sd.not(sd.disc(0, 0, 10.75)), sd.half(0, -1, -0.9)),
    web = sd.sand(
      0.35,
      sd.disc(0, 0, 11.3),
      sd.sor(1.2, sd.disc(0, 0, 2.5), sd.and(sd.half(0, -1, -0.9), sd.disc(0, 0, 11.3))),
      sd.not(sd.sand(0.5, sd.ring(0, 0, 6.75, 2.75), sd.half(0.25, -1, -2.2), sd.half(-1, 0.02, -1.0))),
      sd.not(sd.sand(0.5, sd.ring(0, 0, 6.75, 2.75), sd.half(-0.25, -1, -2.2), sd.half(1, 0.02, -1.0))),
    );
  const rotorTop = metal({
    f0: [0.74, 0.75, 0.77],
    rough: 0.2,
    finish: 'turned',
    aniso: 0.26,
    grain: 0.3,
    scale: 1.3,
    edge: 0.04,
    engrave: { map: rotorMask(), rect: [0, 0, 30, 30], flip: true, cut: 1 },
  });
  out.rotor = new Group();
  out.rotor.add(
    mesh(flipZ(cut(heavy, { z0: 6.35, z1: 7.75, b: 0.24 })), rotorTop, 'weight'),
    mesh(
      flipZ(cut(web, { z0: 6.5, z1: 7.05, b: 0.13 }, [[0, 0, 1.55]])),
      metal({ f0: [0.8, 0.81, 0.825], rough: 0.17, finish: 'sunray', aniso: 0.24, grain: 0.25, scale: 4, edge: 0.045 }),
      'web',
    ),
  );
  const balls = [];
  const ball = lathe(
    Array.from({ length: 9 }, (_, i) => {
      const t = -Math.PI / 2 + (i / 8) * Math.PI;
      return [Math.max(0, Math.cos(t)) * 0.24, Math.sin(t) * 0.24];
    }),
    14,
  );
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    balls.push(move(ball, Math.cos(a) * 1.27, Math.sin(a) * 1.27, -6.95));
  }
  const race = flipZ(
      lathe(
        [
          [1.56, 6.5],
          [1.56, 7.2],
          [1.5, 7.26],
          [1.46, 7.2],
          [1.46, 6.8],
        ],
        56,
      ),
    ),
    core = flipZ(
      merge([
        lathe(
          [
            [1.08, 5.4],
            [1.08, 7.15],
            [1.0, 7.24],
            [0, 7.24],
          ],
          48,
        ),
        move(screwGeo(0.72), 0, 0, 7.5, 0.7),
      ]),
    );
  out.rotor.add(mesh(merge([...balls, race]), steel, 'bearing'));
  out.bridges.add(mesh(core, steel, 'rotor post'));
  return out;
}
