"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import GalleryWheel, { type WheelItem } from "./GalleryWheel";
import type { Project } from "@/lib/projects";

type View = "grid" | "wheel";

/**
 * A client's photos: a grid (after telhaclarke.com.au) or a turning wheel (after carterogunsola.com), and a
 * full-screen viewer for any photo — arrows and keys on desktop, swipe on phones.
 */
export default function ProjectGallery({ project }: { project: Project }) {
  const [view, setView] = useState<View>("grid");
  const [open, setOpen] = useState<number | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const photos = project.photos;

  const show = (i: number) => {
    opener.current = document.activeElement as HTMLElement | null;
    setOpen(i);
  };
  const close = useCallback(() => {
    setOpen(null);
    opener.current?.focus?.();
  }, []);

  const items: WheelItem[] = photos.map((p, i) => ({
    key: p.src,
    src: p.src,
    alt: p.alt,
    detail: photos[(i + 1) % photos.length].src,
    title: project.title,
    sub: `Photo ${i + 1} of ${photos.length}`,
  }));

  return (
    <section className="couple-gallery" aria-labelledby="couple-gallery-title">
      <div className="couple-gallery__head">
        <div>
          <p className="eyebrow">The gallery · {project.category}</p>
          <h2 id="couple-gallery-title">{project.title}</h2>
          <p>{project.intro}</p>
        </div>
        <div className="chips" role="group" aria-label="Gallery view">
          <button type="button" className="chip" aria-pressed={view === "grid"} onClick={() => setView("grid")}>
            Grid
          </button>
          <button type="button" className="chip" aria-pressed={view === "wheel"} onClick={() => setView("wheel")}>
            Wheel
          </button>
        </div>
      </div>

      {view === "grid" ? (
        <ul className="couple-gallery__grid">
          {photos.map((p, i) => (
            <li key={p.src} className={i % 5 === 0 ? "is-wide" : undefined} data-reveal>
              <button type="button" className="couple-gallery__photo" onClick={() => show(i)} data-cursor="View" data-tilt aria-label={`Open photo ${i + 1} of ${photos.length}: ${p.alt}`}>
                <Image src={p.src} alt={p.alt} fill sizes="(max-width: 760px) 50vw, 33vw" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="couple-gallery__wheel">
          <GalleryWheel items={items} eyebrow={`${project.title} · scroll to turn`} action="View photo" onOpen={show} Heading="h3" />
        </div>
      )}
      <p className="couple-gallery__note">Placeholder photos — this client&rsquo;s own gallery is added after their day.</p>

      {open !== null && <Lightbox photos={photos} index={open} onIndex={setOpen} onClose={close} title={project.title} />}
    </section>
  );
}

/** Full-screen photo viewer: prev/next buttons, ← → and Esc, swipe left/right on touch screens. */
function Lightbox({
  photos,
  index,
  onIndex,
  onClose,
  title,
}: {
  photos: Project["photos"];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  title: string;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const n = photos.length;
  const go = useCallback((d: number) => onIndex((index + d + n) % n), [index, n, onIndex]);

  useEffect(() => {
    closeBtn.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "Tab" && dialog.current) {
        // keep focus inside the viewer
        const f = dialog.current.querySelectorAll<HTMLElement>("button");
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [go, onClose]);

  const p = photos[index];
  return (
    <div
      ref={dialog}
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`${title}: photo ${index + 1} of ${n}`}
      onPointerDown={(e) => (start.current = { x: e.clientX, y: e.clientY })}
      onPointerUp={(e) => {
        const s = start.current;
        start.current = null;
        if (!s) return;
        const dx = e.clientX - s.x;
        const dy = e.clientY - s.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
      }}
    >
      <div className="lightbox__img" key={p.src}>
        <Image src={p.src} alt={p.alt} fill sizes="100vw" priority />
      </div>
      <p className="lightbox__count" aria-hidden="true">
        {index + 1} / {n}
      </p>
      <button ref={closeBtn} type="button" className="lightbox__btn lightbox__close" onClick={onClose} aria-label="Close">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      <button type="button" className="lightbox__btn lightbox__prev" onClick={() => go(-1)} aria-label="Previous photo">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <button type="button" className="lightbox__btn lightbox__next" onClick={() => go(1)} aria-label="Next photo">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
