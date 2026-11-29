/**
 * Shared, mutable state for the opening screen: written by the hero's scroll and pointer handlers every frame,
 * read by the canvases (no React re-renders).
 *   open — the heart in the veil opening, 0 → 1
 *   walk — walking down the aisle, 0 → 1 (drives the garden photo's push-in and the leaves parting)
 *   mx, my — pointer (or finger) position, −1 → 1 across the screen
 */
export const heroState = { open: 0, walk: 0, mx: 0, my: 0 };
