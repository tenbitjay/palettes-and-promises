// Scroll timeline for the hero (story.p from 0 → 1), shared by the 3D scene and the DOM overlay.
import { easeInOut, range, smooth } from "./progress";

/**
 * The 25-traditions opening (hands reaching through each culture) is switched off for now. Set to true to bring it back.
 */
export const SHOW_TRADITIONS = false;

export const TL = {
  introEnd: 0.035,
  cultEnd: 0.7, // cultures shown between introEnd and here
  // the hand-holding sequence (after the reference clip): arms come down from the top corners…
  touch: 0.835, // …until the fingertips meet
  claspEnd: 0.858, // the hands slide together into a held clasp
  shakeEnd: 0.876, // they hold and sway — then the camera zooms into the joined hands
  dissolve: 0.894, // as the camera reaches the hands they burst into rose petals
  pass: 0.905, // the camera is through, out over the sea
  burstEnd: 0.918,
  pathEnd: 0.97, // the camera arrives at the island aisle and the petals settle
  flash: 0.945, // camera flashes start
  couple: [0.87, 0.95] as const,
};

/** Top of the page: the sunset, just before the hands reach in. */
export const STORY_START = SHOW_TRADITIONS ? 0 : 0.8;
/** Where a fresh visit lands (the top of the story). */
export const STORY_ENTRY = STORY_START;

/** Zoom stage 1: the camera accelerates into the joined hands (0 → 1). */
export const passAt = (p: number) => range(p, TL.shakeEnd, TL.pass) ** 2.2;
/** Zoom stage 2: out over the sea to the island aisle, at a steady pace (0 → 1). */
export const aisleAt = (p: number) => easeInOut(range(p, TL.pass, TL.pathEnd - 0.02));
/** The island aisle is lit from the start: it waits on the horizon beyond the hands. */
export const nightAt = (p: number) => (SHOW_TRADITIONS ? smooth(range(p, TL.shakeEnd - 0.05, TL.shakeEnd - 0.015)) : 1);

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
