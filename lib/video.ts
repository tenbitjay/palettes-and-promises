"use client";

/**
 * Start a silent background film in a way phones accept. iPhones only autoplay a video that is muted *as an
 * attribute* (React sets only the property) and inline; and in Low Power Mode they refuse until the visitor touches
 * the page — so if play() is refused, try again on the first touch or click (scrolling with a finger counts).
 */
export function playQuietly(v: HTMLVideoElement | null) {
  if (!v) return;
  v.muted = true;
  v.defaultMuted = true;
  v.setAttribute("muted", "");
  v.playsInline = true;
  v.setAttribute("playsinline", "");
  const p = v.play();
  if (!p) return;
  p.catch(() => {
    const retry = () => {
      v.play().catch(() => {});
      window.removeEventListener("touchend", retry);
      window.removeEventListener("click", retry);
    };
    window.addEventListener("touchend", retry, { passive: true });
    window.addEventListener("click", retry);
  });
}

const reasons = new Set<string>();
const LIGHT = "#ffffff";
const DARK = "#0d0b0a";

/**
 * While a film fills the screen, the browser's own bars (Safari's top and bottom, Android's address bar) turn dark to
 * match it instead of showing white bands; back to white on the white sections. Several parts of the page can ask
 * for it — it stays dark while any of them does.
 */
export function setDarkChrome(reason: string, dark: boolean) {
  if (dark) reasons.add(reason);
  else reasons.delete(reason);
  const on = reasons.size > 0;
  const html = document.documentElement;
  if (html.classList.contains("chrome-dark") === on) return;
  html.classList.toggle("chrome-dark", on);
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", on ? DARK : LIGHT));
}
