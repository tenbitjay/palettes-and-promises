"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { expandInto } from "@/lib/expand";
import { CATEGORIES, type Category, mixed as work, projectHref } from "@/lib/projects";

type Filter = "All" | Category;
const FILTERS: Filter[] = ["All", ...CATEGORIES];

/**
 * Our work: everything we shoot, filterable by occasion. Cards tilt towards the mouse with a soft sheen
 * (and press in under a finger); films carry a play badge. The filter chips wrap rather than clip.
 */
export default function Work() {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("All");
  const shown = filter === "All" ? work : work.filter((w) => w.category === filter);

  return (
    <section id="work" className="section work" aria-labelledby="work-title">
      <div className="work__head">
        <div>
          <p className="eyebrow">Our work</p>
          <h2 id="work-title">Weddings, celebrations &amp; corporate events.</h2>
        </div>
        <div className="chips" role="group" aria-label="Filter our work">
          {FILTERS.map((f) => {
            const count = f === "All" ? work.length : work.filter((w) => w.category === f).length;
            return (
              <button key={f} type="button" className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f}
                <span className="chip__count">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        Showing {shown.length} {filter === "All" ? "projects" : filter.toLowerCase()}.
      </p>

      <ul className="work__grid" key={filter}>
        {shown.map((w, i) => (
          <li key={w.slug} data-reveal className={i % 5 === 0 ? "is-wide" : undefined}>
            <Link
              href={projectHref(w)}
              className="work-card"
              data-tilt
              data-cursor="Open gallery"
              onClick={(e) => expandInto(e, projectHref(w), router.push)}
              onMouseEnter={() => router.prefetch(projectHref(w))}
            >
              <span className="work-card__media">
                <Image src={w.cover.src} alt={w.cover.alt} fill sizes="(max-width: 760px) 100vw, (max-width: 1100px) 50vw, 33vw" />
                <span className="work-card__sheen" aria-hidden="true" />
                {w.film && (
                  <span className="work-card__film">
                    <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
                      <path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" />
                    </svg>
                    Film
                  </span>
                )}
              </span>
              <span className="work-card__meta">
                <strong>{w.title}</strong>
                <span>
                  {w.category} · {w.place}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="work__more">
        <Link href="/work" className="btn btn--ghost">
          See all work
        </Link>
      </p>
      <p className="films__note">Placeholder photos — the studio&rsquo;s own work replaces these.</p>
    </section>
  );
}
