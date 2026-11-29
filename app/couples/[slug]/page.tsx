import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import CoupleChapters from "@/components/CoupleChapters";
import { Footer, Header } from "@/components/Sections";
import { coupleBySlug, couples } from "@/lib/couples";
import { site } from "@/lib/site";

export function generateStaticParams() {
  return couples.map((c) => ({ slug: c.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = coupleBySlug((await params).slug);
  return c ? { title: `${c.names} — ${site.name}`, description: c.intro } : {};
}

/** One couple's personal gallery: their story over the cover photo, then every photo from the day. */
export default async function CouplePage({ params }: { params: Promise<{ slug: string }> }) {
  const c = coupleBySlug((await params).slug);
  if (!c) notFound();
  const next = couples[(couples.indexOf(c) + 1) % couples.length];

  return (
    <>
      <Header />
      <main id="main" className="page">
        <CoupleChapters couple={c} />

        <section className="couple-gallery" aria-labelledby="couple-gallery-title">
          <div className="couple-gallery__head">
            <p className="eyebrow">The gallery</p>
            <h2 id="couple-gallery-title">{c.names}</h2>
            <p>{c.intro}</p>
          </div>
          <ul className="couple-gallery__grid">
            {c.photos.map((p, i) => (
              <li key={p.src} className={i % 5 === 0 ? "is-wide" : undefined}>
                <Image src={p.src} alt={p.alt} fill sizes="(max-width: 760px) 100vw, 50vw" />
              </li>
            ))}
          </ul>
          <p className="couple-gallery__note">Placeholder photos — this couple&rsquo;s own gallery is coming soon.</p>
        </section>

        <Link href={`/couples/${next.slug}`} className="couple-next">
          <span className="couple-next__img">
            <Image src={next.cover.src} alt="" fill sizes="100vw" />
          </span>
          <span className="couple-next__text">
            <span className="eyebrow">Next couple</span>
            <strong>{next.names}</strong>
            <span>{next.place}</span>
          </span>
        </Link>
      </main>
      <Footer />
    </>
  );
}
