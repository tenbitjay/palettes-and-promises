/**
 * Prefix for files in /public. Empty on a normal deployment (e.g. Vercel); "/palettes-and-promises"
 * on GitHub Pages, where the site lives in a sub-folder. Set at build time via NEXT_PUBLIC_BASE_PATH.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** A /public file's URL, wherever the site is hosted. */
export const asset = (path: string) => `${BASE_PATH}${path}`;

/** True for the static GitHub Pages build (no server: the enquiry API isn't available). */
export const STATIC_SITE = process.env.NEXT_PUBLIC_STATIC_SITE === "1";
