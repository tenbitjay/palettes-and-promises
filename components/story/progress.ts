// Shared, mutable scroll state. Written by GSAP ScrollTrigger, read every frame by the 3D scene.
// Kept outside React state on purpose: scroll updates must never trigger re-renders.
export const story = { p: 0 };

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Story beats, as fractions of the hero's scroll length. */
export const BEATS = {
  bloom: [0.1, 0.3] as const,
  flight: [0.3, 0.52] as const,
  build: [0.34, 0.56] as const,
  union: [0.56, 0.74] as const,
  capture: 0.79,
};
