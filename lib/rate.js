const buckets = (globalThis.__rl ||= new Map());
const WINDOW = 15 * 60 * 1000;
const MAX = 10;

function hit(key) {
  const now = Date.now();
  const b = buckets.get(key) || { n: 0, reset: now + WINDOW };
  if (now > b.reset) { b.n = 0; b.reset = now + WINDOW; }
  b.n++;
  buckets.set(key, b);
  return { allowed: b.n <= MAX, left: Math.max(0, MAX - b.n), reset: b.reset };
}

function clear(key) { buckets.delete(key); }

module.exports = { hit, clear };