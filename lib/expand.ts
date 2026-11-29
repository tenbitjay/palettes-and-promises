"use client";

import type { MouseEvent } from "react";

/**
 * Open a project the way telhaclarke.com.au does: the clicked photo grows from where it sits to fill the
 * screen, then the project's page takes over underneath it. Modified clicks (new tab etc.), reduced motion and
 * links without a photo fall through to a normal navigation.
 */
export function expandInto(e: MouseEvent<HTMLAnchorElement>, href: string, push: (href: string) => void) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const img = e.currentTarget.querySelector("img");
  if (!img) return;
  e.preventDefault();
  const r = img.getBoundingClientRect();
  const cover = document.createElement("div");
  cover.className = "couples-expand";
  cover.setAttribute("aria-hidden", "true");
  cover.style.backgroundImage = `url("${img.currentSrc || img.src}")`;
  Object.assign(cover.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: getComputedStyle(img.parentElement ?? img).borderRadius });
  document.body.appendChild(cover);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => Object.assign(cover.style, { left: "0px", top: "0px", width: "100vw", height: "100vh", borderRadius: "0px" })),
  );
  window.setTimeout(() => {
    push(href);
    // let the new page paint under the cover, then fade it away
    window.setTimeout(() => {
      cover.style.opacity = "0";
      window.setTimeout(() => cover.remove(), 500);
    }, 450);
  }, 650);
}
