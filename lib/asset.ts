/**
 * Prefix for files in /public. Empty on a normal deployment (e.g. Vercel); "/palettes-and-promises"
 * on GitHub Pages, where the site lives in a sub-folder. Set at build time via NEXT_PUBLIC_BASE_PATH.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** A /public file's URL, wherever the site is hosted. */
export const asset = (path: string) => `${BASE_PATH}${path}`;

/** True for the static GitHub Pages build (no server: the enquiry API isn't available). */
export const STATIC_SITE = process.env.NEXT_PUBLIC_STATIC_SITE === "1";

/**
 * Where the site lives, for share previews, the sitemap and search engines. The GitHub Pages build sets
 * NEXT_PUBLIC_SITE_ORIGIN; otherwise it is the Vercel address. Change it when the custom domain is ready.
 */
export const SITE_ORIGIN = (process.env.NEXT_PUBLIC_SITE_ORIGIN || "https://palettes-and-promises.vercel.app").replace(/\/$/, "");

/** An absolute URL for a page route ("/privacy"), or for an asset() path, which already carries the base path. */
export const absUrl = (path: string, isAsset = false) => `${SITE_ORIGIN}${isAsset ? "" : BASE_PATH}${path}`;
