// What makes it tick. This file is also engraved on the watch.
const TAU = Math.PI * 2;

// Fourth wheel turns once a minute, on the centre.
// Teeth: wheel, then the pinion it drives.
export const TEETH = {
  barrel: [80, 10],
  second: [80, 10],
  third: [75, 10],
  fourth: [80, 8],
  escape: 15,
};

// One tick, in seconds.
export const TICK = 0.2;

// The balance swings on a sine, one swing
// per tick, and never needs a push from you.
export const swing = (t, power) =>
  Math.sin(Math.PI * t / TICK) * 2.3 * power;

// The escape wheel moves only while the
// balance passes through its middle.
export function count(t) {
  const n = t / TICK + 0.5, i = Math.floor(n);
  const f = Math.min(1, (n - i) / 0.3);
  return i + f * f * (3 - 2 * f);
}

// Every other wheel follows by its teeth.
export function train(n) {
  const escape = n * TAU / 30;
  const fourth = -escape * 8 / 80;
  const third = -fourth * 10 / 75;
  const second = -third * 10 / 80;
  const barrel = -second * 10 / 80;
  return { escape, fourth, third, second, barrel };
}

// The lever leans one way, then the other.
export const lean = (n) => {
  const i = Math.floor(n), f = n - i;
  return (i % 2 ? 1 - 2 * f : 2 * f - 1) * 0.09;
};
