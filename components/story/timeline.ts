// Scroll timeline for the hero (story.p from 0 → 1), shared by the 3D scene and the DOM overlay.
import { easeInOut, range, smooth } from "./progress";

export const TL = {
  introEnd: 0.035,
  cultEnd: 0.7, // cultures shown between introEnd and here
  claspEnd: 0.765, // hands meet and form the heart
  shakeEnd: 0.815, // the heart holds, then beats twice — then the camera zooms through the heart's opening
  dissolve: 0.846, // as the camera passes the hands they burst into rose petals
  pass: 0.85, // the camera is through the heart
  burstEnd: 0.868,
  pathEnd: 0.965, // the camera arrives at the aisle and the petals settle
  flash: 0.93, // camera flashes start
  couple: [0.87, 0.95] as const,
};

/**
 * The 25-traditions opening (hands reaching through each culture) is switched off for now. Set to true to bring it back.
 */
export const SHOW_TRADITIONS = false;
/** Top of the page: the finished heart, with the couple waiting beyond it. */
export const STORY_START = SHOW_TRADITIONS ? 0 : 0.8;
/**
 * Where a fresh visit lands: part-way into the zoom through the heart. Scrolling up rewinds to the full heart
 * (STORY_START); scrolling down carries on into the aisle.
 */
export const STORY_ENTRY = SHOW_TRADITIONS ? 0 : 0.842;

/** Stage 1 of the zoom: the camera accelerates from the heart into its opening (0 → 1). */
export const passAt = (p: number) => range(p, TL.shakeEnd, TL.pass) ** 2.2;
/** Stage 2: having passed through the heart, the camera eases out over the aisle (0 → 1). */
export const aisleAt = (p: number) => easeInOut(range(p, TL.pass, TL.pathEnd - 0.02)); // steady: each scroll moves you the same distance
/** The aisle lights up just before the zoom, so it's already waiting beyond the heart. */
export const nightAt = (p: number) => smooth(range(p, TL.shakeEnd - 0.05, TL.shakeEnd - 0.015));

export type Attire = { prev: number; cur: number; mix: number };

/** Which pair of hands is dressed for which wedding at progress p (n = number of cultures; index n = final pair). */
export function attireAt(p: number, n: number, out: Attire): Attire {
  if (p < TL.cultEnd) {
    const u = Math.min(n - 1e-4, Math.max(0, ((p - TL.introEnd) / (TL.cultEnd - TL.introEnd)) * n));
    const i = Math.floor(u);
    out.cur = i;
    out.prev = Math.max(0, i - 1);
    out.mix = i === 0 ? 1 : smooth(range(u - i, 0, 0.3));
  } else {
    out.prev = n - 1;
    out.cur = n;
    out.mix = smooth(range(p, TL.cultEnd, TL.cultEnd + 0.015));
  }
  return out;
}
