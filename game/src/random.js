// A small seeded random source, so a maze (and a screenshot) is the same every time
// the same seed is used. mulberry32, written out here so the game needs no library.

/** Make a random function from a 32-bit integer seed. */
export function makeRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number in [min, max] from `random`. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** Shuffle `items` in place with the Fisher-Yates pass, using `random`. */
export function shuffle(random, items) {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    const held = items[index];
    items[index] = items[other];
    items[other] = held;
  }
  return items;
}

/** Pick one element of `items` with `random`. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}
