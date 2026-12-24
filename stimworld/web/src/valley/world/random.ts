/* random (world)
   For: numbers that look random but are the same on every visit.
   Remember: rnd runs in order, so adding a call changes everything placed after it. Use hash instead. */

export const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// The palette: cozy and saturated. Water turquoise, growth deep emerald and teal, dry land terracotta and ochre,
// light sunlit gold, and cyan and magenta for the work district's neon.

// value noise for varied hills
export const vnoise = (x: number, z: number) => {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
export const fbm = (x: number, z: number) => vnoise(x, z) * 0.55 + vnoise(x * 2.1 + 5, z * 2.1 + 3) * 0.3 + vnoise(x * 4.3 + 9, z * 4.3 + 1) * 0.15;
export function smooth(a: number, b: number, x: number) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
