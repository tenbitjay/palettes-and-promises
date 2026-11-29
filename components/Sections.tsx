import Image from "next/image";
import Link from "next/link";
import MobileMenu from "./MobileMenu";
import { experiences, process, services, site, testimonials } from "@/lib/site";

/** A small dark tab hanging from the top edge, with the name and the links (after vansitaaddanki.com). */
export function Header() {
  return (
    <header className="site-header">
      <div className="nav-tab">
        <Link href="/#top" className="brand" aria-label={`${site.name} home`}>
          P<span>&amp;</span>P
        </Link>
        <nav aria-label="Primary">
          <ul>
            <li><Link href="/#films">Films</Link></li>
            <li><Link href="/#services">Services</Link></li>
            <li><Link href="/couples">Couples</Link></li>
            <li><Link href="/gallery">Gallery</Link></li>
          </ul>
        </nav>
        <Link href="/#enquire" className="nav-tab__cta">Enquire</Link>
        <MobileMenu />
      </div>
    </header>
  );
}

function SectionHead({ eyebrow, title, intro }: { eyebrow: string; title: string; intro?: string }) {
  return (
    <div className="section-head" data-rise>
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      {intro && <p className="section-head__intro">{intro}</p>}
    </div>
  );
}

/** What we do: one quiet row per discipline; the photo opens out beside the row you point at. */
export function Services() {
  return (
    <section id="services" className="section">
      <SectionHead eyebrow="What we do" title="Plan it. Photograph it. Film it." intro="One team for the whole day — or just the pieces you need." />
      <ol className="disciplines">
        {services.map((s, i) => (
          <li key={s.title} className="discipline" tabIndex={0}>
            <span className="discipline__num">{String(i + 1).padStart(2, "0")}</span>
            <h3>{s.title}</h3>
            <div className="discipline__body">
              <p>{s.body}</p>
              <ul>
                {s.points.map((pt) => (
                  <li key={pt}>{pt}</li>
                ))}
              </ul>
            </div>
            <span className="discipline__photo">
              <Image src={s.image} alt={s.alt} fill sizes="(max-width: 760px) 90vw, 320px" />
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Experiences() {
  const col = (title: string, list: readonly { name: string; note: string; image: string; alt: string }[]) => (
    <div className="exp-col">
      <h3>{title}</h3>
      <ul>
        {list.map((e) => (
          <li key={e.name}>
            <span className="exp-photo">
              <Image src={e.image} alt={e.alt} fill sizes="88px" />
            </span>
            <span className="exp-text">
              <span className="exp-name">{e.name}</span>
              <span className="exp-note">{e.note}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <section id="experiences" className="section section--tint">
      <SectionHead eyebrow="Signature celebrations" title="Every ritual, every coastline" />
      <div className="experiences">
        {col("Indian celebrations", experiences.indian)}
        {col("Australian weddings", experiences.australian)}
      </div>
    </section>
  );
}

export function Testimonials() {
  return (
    <section id="stories" className="section">
      <SectionHead eyebrow="Kind words" title="In their words" />
      <ul className="testimonials">
        {testimonials.map((t) => (
          <li key={t.couple} className="testimonial">
            <blockquote>
              <p>&ldquo;{t.quote}&rdquo;</p>
            </blockquote>
            <div className="testimonial__who">
              {/* Placeholder photo — replace with the couple's own portrait (with their permission). */}
              <span className="portrait" aria-hidden="true">
                <Image src={t.image} alt="" fill sizes="52px" />
              </span>
              <span>
                <strong>{t.couple}</strong>
                <small>{t.where}</small>
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Process() {
  return (
    <section id="process" className="section section--tint">
      <SectionHead eyebrow="How it works" title="Four steps to your day" />
      <ol className="process">
        {process.map((p, i) => (
          <li key={p.step}>
            <span className="process__num">0{i + 1}</span>
            <h3>{p.step}</h3>
            <p>{p.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <p className="site-footer__name" aria-hidden="true">
        Palettes <span>&amp;</span> Promises
      </p>
      <div className="site-footer__row">
        <p>{site.tagline}</p>
        <p>{site.locations.join(" · ")}</p>
        <p className="footer__links">
          <Link href="/privacy">Privacy policy</Link>
          <a href={site.phoneHref}>{site.phone}</a>
          <a href={`mailto:${site.email}`}>{site.email}</a>
        </p>
        <p className="footer__small">© {new Date().getFullYear()} {site.name}</p>
      </div>
    </footer>
  );
}
