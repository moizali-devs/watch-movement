// Puts the parts together and poses them. pose() is a pure function of the score's values and the clock it is given.
import { Group, Vector3 } from 'three';
import { count, lean, swing, train } from './escapement.js';
import { face, loupe, shell } from './case.js';
import { AT, movement } from './movement.js';
import { U } from './material.js';

const TAU = Math.PI * 2,
  rad = Math.PI / 180,
  mix = (a, b, t) => a + (b - a) * t;
// resting place of each layer when the watch is fully open, in millimetres along its axis
const SPREAD = {
  wide: {
    crystal: 58,
    bezel: 50,
    middle: 37,
    hands: 25,
    ring: 20,
    dial: 13.5,
    plate: 4,
    train: -4,
    bridges: -17,
    balance: -18.5,
    spring: -21,
    gem: -30,
    cock: -27,
    rotor: -62,
    back: -62,
  },
  tall: {
    crystal: 58,
    bezel: 50,
    middle: 38,
    hands: 26,
    ring: 21,
    dial: 14,
    plate: 5,
    train: -3,
    bridges: -14,
    balance: -19,
    spring: -21.5,
    gem: -31,
    cock: -29,
    rotor: -190,
    back: -200,
  },
};

export async function buildWatch(loupeTexture, breathe = () => {}) {
  const root = new Group(),
    solo = new Group();
  root.rotation.order = solo.rotation.order = 'ZXY';
  const mv = movement();
  await breathe();
  const sh = shell();
  await breathe();
  const fc = face();
  await breathe();
  const L = {
    crystal: sh.crystal,
    bezel: sh.bezel,
    middle: sh.middle,
    hands: fc.hands,
    dial: fc.dial,
    plate: mv.plate,
    train: mv.train,
    balance: mv.balance,
    spring: mv.spring,
    bridges: mv.bridges,
    cock: mv.cock,
    rotor: mv.rotor,
    back: sh.back,
  };
  root.add(...Object.values(L), sh.strapTop, sh.strapLow);
  solo.add(fc.ring, mv.ruby);
  const lp = loupe(loupeTexture);
  lp.rotation.y = Math.PI;
  root.add(lp);
  const seat = new Vector3(AT.B[0], AT.B[1], 0);

  function hands(s, clock, local) {
    // 10:09 in the portrait, 2:45 as a reading in the outage, the visitor's own time at the end
    const w = Math.min(1, s.dial),
      v = Math.max(0, s.dial - 1),
      step = Math.floor(clock / 0.2) * 0.2,
      sec = (step % 60) * 6,
      lm = local.h * 60 + local.m + local.s / 60;
    const unwrap = (a, near) => a + Math.round((near - a) / 360) * 360;
    const h1 = 304.5,
      m1 = 54,
      h2 = 360 + 82.5,
      m2 = 270,
      h3 = unwrap(lm / 2, h2),
      m3 = unwrap((lm % 60) * 6, m2);
    fc.hour.rotation.z = -mix(mix(h1, h2, w), h3, v) * rad;
    fc.minute.rotation.z = -mix(mix(m1, m2, w), m3, v) * rad;
    const ls = (Math.floor(local.s * 5) / 5) * 6;
    fc.second.rotation.z = -(v > 0 ? mix(222, unwrap(ls, 222), v) : mix(sec, unwrap(222, sec), w)) * rad;
  }

  /** s: score values. clock: running seconds of the movement. local: { h, m, s } of the visitor */
  let glide = [0, 0, 0],
    slide = 0,
    APART = SPREAD.wide;
  const aim = (a, name) => {
    slide = a;
    APART = SPREAD[name];
  };
  function pose(s, clock, local) {
    for (const g of [root, solo]) g.rotation.set(s.rx * rad, s.ry * rad, s.rz * rad);
    root.position.set(0, -78 * s.aside, -20 * Math.sin(s.aside * Math.PI));
    root.visible = s.aside < 0.995;
    root.updateMatrixWorld();
    const f = s.front,
      b = s.back;
    for (const k in L) L[k].position.z = APART[k] > 0 ? APART[k] * f : APART[k] * b;
    L.balance.position.z = APART.balance * b;
    L.spring.position.z = APART.spring * b;
    L.back.position.z -= 60 * s.lid;
    L.back.visible = s.lid < 0.98;
    fc.ring.position.z = APART.ring * f;
    sh.strapTop.position.y = 62 * s.strap;
    sh.strapLow.position.y = -62 * s.strap;
    sh.strapTop.visible = sh.strapLow.visible = s.strap < 0.99;
    // going train
    const t = clock + s.drive,
      n = count(t),
      a = train(n),
      run = s.power;
    mv.escape.rotation.z = a.escape;
    mv.fourth.rotation.z = a.fourth;
    mv.third.rotation.z = a.third;
    mv.second.rotation.z = a.second;
    mv.barrel.rotation.z = a.barrel;
    mv.fork.rotation.z = mv.forkRest + lean(n);
    const q = swing(t, run);
    mv.balance.rotation.z = q;
    U.uTwist.value = q;
    mv.rotor.rotation.z = s.rotor * rad;
    hands(s, clock, local);
    // the ring fills by one line for every 2,000 companies, the ruby rides at its end
    U.uRise.value.set(s.fill, 1.0, 0, 0);
    // edge-on, out of sight, the stone changes ends of its axis so it always faces the lens
    const cy = Math.cos(s.ry * rad),
      side = Math.min(1, Math.max(0, cy * 2 + 0.5));
    const g = s.gem,
      ang = Math.min(1, s.fill / 197) * TAU,
      R = fc.ringR,
      tipx = Math.sin(ang) * R,
      tipy = Math.cos(ang) * R,
      e = g * g * (3 - 2 * g);
    mv.ruby.position.set(
      mix(seat.x, tipx, e),
      mix(seat.y, tipy, e),
      mix(APART.gem * b + (1 - b) * mix(-5.55, -1.55, side), 1.9, e) + 9 * Math.sin(e * Math.PI),
    );
    const k = 1 + 0.25 * Math.max(e, b);
    mv.ruby.scale.setScalar(k);
    const o = 1 - s.loupe;
    lp.visible = s.loupe > 0.004;
    lp.userData.lens.material.uniforms.uTurn.value = s.rz * rad;
    {
      glide = [Math.cos(slide) * 52 * o, Math.sin(slide) * 52 * o, -7.9 - 8 * o];
    }
    root.updateMatrixWorld();
    solo.updateMatrixWorld();
  }
  /** stand the loupe on the line of sight from the camera to the engraved answer, so the glass is centred on it */
  const eye = new Vector3();
  function sight(camera) {
    if (!lp.visible) return;
    root.worldToLocal(eye.copy(camera.position));
    const z0 = -5.55,
      k = (glide[2] - 2.3 - z0) / (eye.z - z0);
    lp.position.set(
      mv.code.x + (eye.x - mv.code.x) * k + glide[0],
      mv.code.y + (eye.y - mv.code.y) * k + glide[1],
      glide[2],
    );
    lp.updateMatrixWorld();
  }
  return {
    root,
    solo,
    pose,
    sight,
    aim,
    hands: fc.hands,
    loupe: lp,
    code: mv.code,
    dialMat: fc.dialMat,
  };
}
