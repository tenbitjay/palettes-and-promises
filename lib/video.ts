"use client";

/**
 * Start a silent background film in a way phones accept. iPhones only autoplay a video that is muted *as an
 * attribute* (React sets only the property) and inline.
 *
 * In Low Power Mode an iPhone refuses every video until a real tap (a finger scrolling does not count), and shows its
 * own play button. So if play() is refused, the <video> steps aside for an <img> of the same MP4: Safari plays an
 * MP4 in an image silently and on a loop, like a GIF, even in Low Power Mode — no button, the film keeps moving.
 * Browsers that cannot show an MP4 as an image get the poster frame instead.
 */
export function playQuietly(v: HTMLVideoElement | null) {
  if (!v || v.dataset.asImage) return;
  v.muted = true;
  v.defaultMuted = true;
  v.setAttribute("muted", "");
  v.playsInline = true;
  v.setAttribute("playsinline", "");
  const p = v.play();
  if (!p) return;
  p.catch((err: DOMException) => {
    // only a refusal to autoplay; a pause() arriving before play() started is not one
    if (err?.name === "NotAllowedError") showAsImage(v);
  });
}

/** Phones held upright get portrait cuts of each clip, framed on the subject (scripts/cut-phone-clips.py). */
export const PHONE_MEDIA = "(max-width: 760px) and (orientation: portrait)";

/** the desktop and phone versions of a clip in public/film, and their posters */
export function film(asset: (p: string) => string, name: string) {
  return {
    src: asset(`/film/${name}.mp4`),
    poster: asset(`/film/${name}.jpg`),
    phoneSrc: asset(`/film/phone/${name}.mp4`),
    phonePoster: asset(`/film/phone/${name}.jpg`),
  };
}

/** On a phone, swap in the phone poster (the <source media> picks the phone clip on its own). */
export function applyPhonePoster(v: HTMLVideoElement | null, phonePoster: string) {
  if (v && window.matchMedia(PHONE_MEDIA).matches && !v.dataset.phonePoster) {
    v.dataset.phonePoster = "1";
    v.poster = phonePoster;
  }
}

/** the clip this video plays (or would play): the browser's choice, else the first <source> that matches */
function chosenSrc(v: HTMLVideoElement) {
  if (v.currentSrc) return v.currentSrc;
  for (const s of v.querySelectorAll("source")) {
    const media = s.getAttribute("media");
    if (!media || window.matchMedia(media).matches) return s.src;
  }
  return v.getAttribute("src") || "";
}

/** Put an <img> of the video's own MP4 in its place, keeping its classes (and following them as they change). */
function showAsImage(v: HTMLVideoElement) {
  if (v.dataset.asImage) return;
  v.dataset.asImage = "1";
  const src = chosenSrc(v);
  if (!src) return;
  const img = document.createElement("img");
  img.alt = "";
  img.setAttribute("aria-hidden", "true");
  img.decoding = "async";
  const sync = () => {
    img.className = `${v.className} is-image-film`;
  };
  sync();
  new MutationObserver(sync).observe(v, { attributes: true, attributeFilter: ["class"] });
  img.onerror = () => {
    if (v.poster && !img.src.endsWith(v.poster)) img.src = v.poster;
  };
  img.src = src;
  v.after(img);
  v.style.display = "none";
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
