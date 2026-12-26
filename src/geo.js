// Geometry workshop: contours in millimetres turned into bevelled plates, wheels and turned parts.
// Every vertex carries aFin: 0 finished face, 1 polished bevel, 2 side wall. The material reads it.
import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2 } from 'three';

export const TAU = Math.PI * 2;
const SPLIT = Math.cos(0.62);

class Sink {
  constructor() {
    this.p = [];
    this.n = [];
    this.f = [];
  }
  tri(a, b, c, na, nb, nc, f) {
    this.p.push(...a, ...b, ...c);
    this.n.push(...na, ...nb, ...nc);
    this.f.push(f, f, f);
  }
  quad(a, b, c, d, na, nb, nc, nd, f) {
    this.tri(a, b, c, na, nb, nc, f);
    this.tri(a, c, d, na, nc, nd, f);
  }
  done() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('aFin', new BufferAttribute(new Float32Array(this.f), 1));
    return g;
  }
}

export const area = (c) => {
  let s = 0;
  for (let i = 0, j = c.length - 1; i < c.length; j = i++) s += c[j][0] * c[i][1] - c[i][0] * c[j][1];
  return s / 2;
};
const orient = (c, ccw) => (area(c) > 0 === ccw ? c : c.slice().reverse());
export const circle = (x, y, r, n = Math.max(16, Math.round(14 + r * 9))) =>
  Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);

/** Outward normals at both ends of every edge, smoothed where the outline is smooth, plus an inward mitre. */
function rim(c) {
  const N = c.length,
    e = c.map((a, i) => {
      const b = c[(i + 1) % N],
        x = b[1] - a[1],
        y = a[0] - b[0],
        l = Math.hypot(x, y) || 1;
      return [x / l, y / l];
    });
  const mit = c.map((_, i) => {
    const a = e[(i + N - 1) % N],
      b = e[i];
    let x = a[0] + b[0],
      y = a[1] + b[1];
    const l = Math.hypot(x, y) || 1;
    x /= l;
    y /= l;
    const k = 1 / Math.max(0.45, x * b[0] + y * b[1]);
    return [x * k, y * k, x, y, a[0] * b[0] + a[1] * b[1] > SPLIT];
  });
  return { e, mit };
}

/**
 * A flat part: first contour is the outline, the rest are holes.
 * o: z0, z1, b (bevel), round (rounded instead of flat bevel), back (also bevel and cap the low side)
 */
export function plate(contours, { z0 = 0, z1 = 1, b = 0.06, round = 0, back = true, cap = true } = {}) {
  const s = new Sink(),
    cs = contours.map((c, i) => orient(c, i === 0)),
    rs = cs.map(rim);
  const inset = (c, r, d) => c.map((p, i) => [p[0] - r.mit[i][0] * d, p[1] - r.mit[i][1] * d]);
  const face = (z, up) => {
    const loops = cs.map((c, i) => inset(c, rs[i], b)),
      v = loops.map((l) => l.map((p) => new Vector2(p[0], p[1])));
    const flat = loops.flat(),
      n = [0, 0, up ? 1 : -1];
    for (const [i, j, k] of ShapeUtils.triangulateShape(v[0], v.slice(1))) {
      const A = [...flat[i], z],
        B = [...flat[j], z],
        C = [...flat[k], z];
      const ccw = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0;
      ccw === up ? s.tri(A, B, C, n, n, n, 0) : s.tri(A, C, B, n, n, n, 0);
    }
  };
  const steps = round || 1;
  cs.forEach((c, ci) => {
    const { e, mit } = rs[ci],
      N = c.length,
      bot = back ? z0 + b : z0;
    const at = (i, d, z) => [c[i][0] - mit[i][0] * d, c[i][1] - mit[i][1] * d, z];
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N,
        na = mit[i][4] ? [mit[i][2], mit[i][3]] : e[i],
        nb = mit[j][4] ? [mit[j][2], mit[j][3]] : e[i];
      s.quad(
        at(i, 0, bot),
        at(j, 0, bot),
        at(j, 0, z1 - b),
        at(i, 0, z1 - b),
        [...na, 0],
        [...nb, 0],
        [...nb, 0],
        [...na, 0],
        2,
      );
      for (const side of back ? [1, -1] : [1])
        for (let k = 0; k < steps; k++) {
          const t0 = ((k / steps) * Math.PI) / 2,
            t1 = (((k + 1) / steps) * Math.PI) / 2;
          const d0 = round ? b * (1 - Math.cos(t0)) : 0,
            d1 = round ? b * (1 - Math.cos(t1)) : b,
            h0 = round ? b * Math.sin(t0) : 0,
            h1 = round ? b * Math.sin(t1) : b;
          const z = (h) => (side > 0 ? z1 - b + h : bot - h),
            q = Math.SQRT1_2;
          const nn = (m, t) =>
            round ? [m[0] * Math.cos(t), m[1] * Math.cos(t), side * Math.sin(t)] : [m[0] * q, m[1] * q, side * q];
          const A = at(i, d0, z(h0)),
            B = at(j, d0, z(h0)),
            C = at(j, d1, z(h1)),
            D = at(i, d1, z(h1));
          side > 0
            ? s.quad(A, B, C, D, nn(na, t0), nn(nb, t0), nn(nb, t1), nn(na, t1), 1)
            : s.quad(A, D, C, B, nn(na, t0), nn(na, t1), nn(nb, t1), nn(nb, t0), 1);
        }
    }
  });
  if (cap) {
    face(z1, true);
    if (back) face(z0, false);
  }
  return s.done();
}

/** Turned part. profile: [r, z, fin?] walked so that the outside is on its right (counter-clockwise in r,z). fin belongs to the segment that starts there. */
export function lathe(profile, seg = 96, closed = false) {
  const s = new Sink(),
    M = profile.length,
    E = closed ? M : M - 1,
    en = [];
  for (let i = 0; i < E; i++) {
    const a = profile[i],
      b = profile[(i + 1) % M],
      x = b[1] - a[1],
      y = a[0] - b[0],
      l = Math.hypot(x, y) || 1;
    en.push([x / l, y / l]);
  }
  const nrm = (i, k) => {
    const o = k === 0 ? i - 1 : i + 1,
      q = closed ? (o + E) % E : o,
      a = en[i],
      b = en[q];
    if (!b || a[0] * b[0] + a[1] * b[1] < SPLIT) return a;
    const x = a[0] + b[0],
      y = a[1] + b[1],
      l = Math.hypot(x, y);
    return [x / l, y / l];
  };
  for (let i = 0; i < E; i++) {
    const a = profile[i],
      b = profile[(i + 1) % M],
      na = nrm(i, 0),
      nb = nrm(i, 1),
      f = a[2] ?? 1;
    for (let k = 0; k < seg; k++) {
      const u = (k / seg) * TAU,
        v = ((k + 1) / seg) * TAU,
        cu = Math.cos(u),
        su = Math.sin(u),
        cv = Math.cos(v),
        sv = Math.sin(v);
      const P = (q, c, t) => [q[0] * c, q[0] * t, q[1]],
        Q = (n, c, t) => [n[0] * c, n[0] * t, n[1]];
      if (a[0] > 1e-5) s.tri(P(a, cu, su), P(a, cv, sv), P(b, cv, sv), Q(na, cu, su), Q(na, cv, sv), Q(nb, cv, sv), f);
      if (b[0] > 1e-5) s.tri(P(a, cu, su), P(b, cv, sv), P(b, cu, su), Q(na, cu, su), Q(nb, cv, sv), Q(nb, cu, su), f);
    }
  }
  return s.done();
}

// ---- outlines cut from distance fields: unions, cut-outs and curves without a CAD kernel ----
export const sd = {
  disc: (x, y, r) => (p, q) => Math.hypot(p - x, q - y) - r,
  /** capsule with a different radius at each end */
  taper: (ax, ay, bx, by, r1, r2) => {
    const dx = bx - ax,
      dy = by - ay,
      l = Math.hypot(dx, dy),
      ux = dx / l,
      uy = dy / l,
      k = (r1 - r2) / l,
      a = Math.sqrt(1 - k * k);
    return (p, q) => {
      const x = Math.abs((p - ax) * uy - (q - ay) * ux),
        y = (p - ax) * ux + (q - ay) * uy,
        t = -k * x + a * y;
      return t < 0 ? Math.hypot(x, y) - r1 : t > a * l ? Math.hypot(x, y - l) - r2 : x * a + y * k - r1;
    };
  },
  box: (x, y, w, h, rot = 0, r = 0) => {
    const c = Math.cos(rot),
      s = Math.sin(rot);
    return (p, q) => {
      const u = Math.abs((p - x) * c + (q - y) * s) - w + r,
        v = Math.abs(-(p - x) * s + (q - y) * c) - h + r;
      return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - r;
    };
  },
  half: (nx, ny, d) => {
    const l = Math.hypot(nx, ny);
    return (p, q) => (p * nx + q * ny) / l - d;
  },
  ring: (x, y, r, w) => (p, q) => Math.abs(Math.hypot(p - x, q - y) - r) - w,
  or:
    (...f) =>
    (p, q) => {
      let m = 1e9;
      for (const g of f) m = Math.min(m, g(p, q));
      return m;
    },
  and:
    (...f) =>
    (p, q) => {
      let m = -1e9;
      for (const g of f) m = Math.max(m, g(p, q));
      return m;
    },
  not: (f) => (p, q) => -f(p, q),
  /** smooth union, difference and intersection: k is the size of the fillet */
  sor:
    (k, ...f) =>
    (p, q) => {
      let m = f[0](p, q);
      for (let i = 1; i < f.length; i++) {
        const b = f[i](p, q),
          h = Math.max(k - Math.abs(m - b), 0) / k;
        m = Math.min(m, b) - (h * h * k) / 4;
      }
      return m;
    },
  sand:
    (k, ...f) =>
    (p, q) => {
      let m = f[0](p, q);
      for (let i = 1; i < f.length; i++) {
        const b = f[i](p, q),
          h = Math.max(k - Math.abs(m - b), 0) / k;
        m = Math.max(m, b) + (h * h * k) / 4;
      }
      return m;
    },
};

/** Marching squares plus a Newton step on the field, then removal of points that sit on a straight run. */
export function trace(f, R = 15.5, step = 0.16, cx = 0, cy = 0) {
  const n = Math.ceil((2 * R) / step),
    x0 = cx - R,
    y0 = cy - R,
    W = n + 1,
    v = new Float32Array(W * W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) v[j * W + i] = f(x0 + i * step, y0 + j * step) || 1e-6;
  const next = new Map(),
    pt = new Map(),
    H = (i, j) => (j * W + i) * 2,
    V = (i, j) => (j * W + i) * 2 + 1;
  const point = (k, i, j, di, dj) => {
    if (pt.has(k)) return k;
    const a = v[j * W + i],
      b = v[(j + dj) * W + i + di],
      t = a / (a - b);
    let x = x0 + (i + di * t) * step,
      y = y0 + (j + dj * t) * step;
    for (let q = 0; q < 2; q++) {
      const h = 0.004,
        d = f(x, y),
        gx = (f(x + h, y) - f(x - h, y)) / (2 * h),
        gy = (f(x, y + h) - f(x, y - h)) / (2 * h),
        g = gx * gx + gy * gy || 1;
      x -= (d * gx) / g;
      y -= (d * gy) / g;
    }
    pt.set(k, [x, y]);
    return k;
  };
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = v[j * W + i] < 0,
        b = v[j * W + i + 1] < 0,
        c = v[(j + 1) * W + i + 1] < 0,
        d = v[(j + 1) * W + i] < 0,
        code = a | (b << 1) | (c << 2) | (d << 3);
      if (code === 0 || code === 15) continue;
      const S = () => point(H(i, j), i, j, 1, 0),
        N = () => point(H(i, j + 1), i, j + 1, 1, 0),
        O = () => point(V(i, j), i, j, 0, 1),
        E = () => point(V(i + 1, j), i + 1, j, 0, 1),
        add = (p, q) => next.set(p, q);
      switch (
        code // inside stays on the left
      ) {
        case 1:
          add(S(), O());
          break;
        case 2:
          add(E(), S());
          break;
        case 3:
          add(E(), O());
          break;
        case 4:
          add(N(), E());
          break;
        case 5:
          add(S(), O());
          add(N(), E());
          break;
        case 6:
          add(N(), S());
          break;
        case 7:
          add(N(), O());
          break;
        case 8:
          add(O(), N());
          break;
        case 9:
          add(S(), N());
          break;
        case 10:
          add(E(), S());
          add(O(), N());
          break;
        case 11:
          add(E(), N());
          break;
        case 12:
          add(O(), E());
          break;
        case 13:
          add(S(), E());
          break;
        case 14:
          add(O(), S());
          break;
      }
    }
  const loops = [];
  while (next.size) {
    const start = next.keys().next().value;
    let k = start;
    const l = [];
    while (next.has(k)) {
      l.push(pt.get(k));
      const q = next.get(k);
      next.delete(k);
      k = q;
    }
    if (l.length > 6) loops.push(slim(l, 0.0035));
  }
  const outer = loops.filter((l) => area(l) > 0.02),
    holes = loops.filter((l) => area(l) < -0.005);
  return outer.map((o) => [o, ...holes.filter((h) => inside(o, h[0]))]);
}
const inside = (c, p) => {
  let r = false;
  for (let i = 0, j = c.length - 1; i < c.length; j = i++)
    if (
      c[i][1] > p[1] !== c[j][1] > p[1] &&
      p[0] < ((c[j][0] - c[i][0]) * (p[1] - c[i][1])) / (c[j][1] - c[i][1]) + c[i][0]
    )
      r = !r;
  return r;
};
function slim(l, tol) {
  const out = [l[0]];
  let a = 0;
  while (a < l.length - 1) {
    let b = a + 1;
    while (b + 1 < l.length && b - a < 14) {
      const p = l[a],
        q = l[b + 1],
        dx = q[0] - p[0],
        dy = q[1] - p[1],
        L = Math.hypot(dx, dy) || 1;
      let ok = true;
      for (let i = a + 1; i <= b && ok; i++) ok = Math.abs((l[i][0] - p[0]) * dy - (l[i][1] - p[1]) * dx) / L < tol;
      if (!ok) break;
      b++;
    }
    out.push(l[b]);
    a = b;
  }
  const s = out[0],
    e = out.at(-1);
  if (Math.hypot(s[0] - e[0], s[1] - e[1]) < 0.03) out.pop();
  return out;
}
/** plates from a field, with extra exact round holes: [x, y, r] */
export const cut = (f, o = {}, holes = []) =>
  merge(
    trace(f, o.R, o.step, o.cx, o.cy).map((c) =>
      plate([...c, ...holes.filter((h) => inside(c[0], h)).map((h) => circle(h[0], h[1], h[2]))], o),
    ),
  );

// ---- wheels ----
/** Rounded ogive teeth on a radial flank, the usual watch profile. Tooth 0 points along +x. */
export function toothed(N, m, thick = 0.47) {
  const R = (N * m) / 2,
    pitch = TAU / N,
    c = [],
    root = R - m * 1.35,
    tip = R + m * 1.05,
    h = (pitch * thick) / 2;
  for (let i = 0; i < N; i++) {
    const a = i * pitch;
    for (const [r, d] of [
      [root, -h * 0.86],
      [R, -h],
      [R + (tip - R) * 0.62, -h * 0.62],
      [tip, -h * 0.16],
      [tip, h * 0.16],
      [R + (tip - R) * 0.62, h * 0.62],
      [R, h],
      [root, h * 0.86],
    ])
      c.push([Math.cos(a + d) * r, Math.sin(a + d) * r]);
  }
  return c;
}
/** the windows between n parallel-sided spokes */
export function windows(n, r1, r2, w, turn = 0, k = 14) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + turn,
      b = ((i + 1) / n) * TAU + turn,
      o = Math.asin(w / 2 / r2),
      q = Math.asin(Math.min(0.99, w / 2 / r1)),
      c = [];
    for (let j = 0; j <= k; j++) {
      const t = a + o + ((b - a - 2 * o) * j) / k;
      c.push([Math.cos(t) * r2, Math.sin(t) * r2]);
    }
    const kk = Math.max(3, k >> 1);
    for (let j = kk; j >= 0; j--) {
      const t = a + q + (Math.max(0.01, b - a - 2 * q) * j) / kk;
      c.push([Math.cos(t) * r1, Math.sin(t) * r1]);
    }
    return c;
  });
}

// ---- assembly helpers ----
export function merge(list) {
  const names = new Set(list.flatMap((g) => Object.keys(g.attributes))),
    out = new BufferGeometry(),
    n = list.reduce((s, g) => s + g.attributes.position.count, 0);
  for (const k of names) {
    const size = list.find((g) => g.attributes[k]).attributes[k].itemSize,
      a = new Float32Array(n * size);
    let o = 0;
    for (const g of list) {
      const q = g.attributes[k];
      if (q) a.set(q.array, o);
      o += g.attributes.position.count * size;
    }
    out.setAttribute(k, new BufferAttribute(a, size));
  }
  return out;
}
export const move = (g, x = 0, y = 0, z = 0, rz = 0) => {
  const h = g.clone();
  if (rz) h.rotateZ(rz);
  return h.translate(x, y, z);
};
export const flag = (g, name, v) => {
  const n = g.attributes.position.count;
  g.setAttribute(name, new BufferAttribute(new Float32Array(n).fill(v), 1));
  return g;
};
/** flip a part so that its finished +z side faces -z, keeping x and y */
export const flipZ = (g) => {
  const p = g.attributes.position,
    n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    p.setZ(i, -p.getZ(i));
    n.setZ(i, -n.getZ(i));
  }
  for (const a of Object.values(g.attributes))
    for (let i = 0; i < a.count; i += 3)
      for (let c = 0; c < a.itemSize; c++) {
        const x = (i + 1) * a.itemSize + c,
          y = (i + 2) * a.itemSize + c,
          t = a.array[x];
        a.array[x] = a.array[y];
        a.array[y] = t;
      }
  return g;
};
