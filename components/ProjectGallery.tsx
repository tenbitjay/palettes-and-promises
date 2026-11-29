"use client";

import Image from "next/image";
import { useCallback, useRef, useState } from "react";
import GalleryWheel, { type WheelItem } from "./GalleryWheel";
import Lightbox from "./Lightbox";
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
