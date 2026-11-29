"use client";

import Image from "next/image";
import { useRef } from "react";
import { gallery, type GalleryItem } from "@/lib/site";
import { Mandala } from "./Mandala";

function Tile({ item, i }: { item: GalleryItem; i: number }) {
  const video = useRef<HTMLVideoElement>(null);

  // Clips are streamed only when someone actually hovers / focuses a tile.
  const play = () => {
    const v = video.current;
    if (!v || !item.video) return;
    if (!v.src) v.src = item.video;
    void v.play().catch(() => {});
  };
  const stop = () => {
    const v = video.current;
    if (v && !v.paused) v.pause();
  };

  return (
    <div className="polaroid-wrap" data-speed={[0.88, 1.08, 0.95, 1.14][i % 4]}>
    <figure
      className={`polaroid tone-${item.tone}`}
      style={{ "--tilt": `${((i * 37) % 7) - 3}deg` } as React.CSSProperties}
      onMouseEnter={play}
      onMouseLeave={stop}
      onFocus={play}
      onBlur={stop}
      tabIndex={0}
    >
      <div className="polaroid__media" style={{ aspectRatio: `1 / ${item.ratio}` }}>
        {item.poster ? (
          <Image
            src={item.poster}
            alt={item.alt ?? `${item.title}, ${item.place}`}
            fill
            sizes="(max-width: 600px) 90vw, (max-width: 1100px) 45vw, 280px"
            data-zoom="1.3"
          />
        ) : (
          <div className="polaroid__placeholder" data-zoom="1.3" role="img" aria-label={`${item.title}, ${item.place} (photo coming soon)`}>
            <Mandala size={80} />
          </div>
        )}
        {item.video && <video ref={video} muted loop playsInline preload="none" aria-hidden="true" />}
      </div>
      <figcaption>
        <strong>{item.title}</strong>
        <span>{item.place}</span>
      </figcaption>
    </figure>
    </div>
  );
}

export default function Gallery() {
  return (
    <section id="gallery" className="section gallery-section">
      <div className="section-head" data-rise>
        <Mandala size={44} className="section-head__orn" />
        <p className="eyebrow">The wall</p>
        <h2>Real weddings, real moments</h2>
        <p className="section-head__intro">Hover a frame to watch a few seconds of the day.</p>
      </div>
      <div className="gallery">
        {gallery.map((g, i) => (
          <Tile key={g.title} item={g} i={i} />
        ))}
      </div>
    </section>
  );
}
