import Image from "next/image";
import Link from "next/link";
import MobileMenu from "./MobileMenu";
import { experiences, process, services, site, testimonials } from "@/lib/site";
import { Mandala } from "./Mandala";

export function Header() {
  return (
    <header className="site-header">
      <Link href="/#top" className="brand" aria-label={`${site.name} home`}>
        <Mandala size={28} className="brand__mark" />
        <span>{site.name}</span>
      </Link>
      <nav aria-label="Primary">
        <ul>
          <li><Link href="/#services">Services</Link></li>
          <li><Link href="/#experiences">Experiences</Link></li>
          <li><Link href="/#gallery">Gallery</Link></li>
          <li><Link href="/#process">Process</Link></li>
        </ul>
      </nav>
      <Link href="/#enquire" className="btn btn--small header-enquire">Enquire</Link>
      <MobileMenu />
    </header>
  );
}

function SectionHead({ eyebrow, title, intro }: { eyebrow: string; title: string; intro?: string }) {
  return (
    <div className="section-head" data-rise>
      <Mandala size={44} className="section-head__orn" />
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      {intro && <p className="section-head__intro">{intro}</p>}
    </div>
  );
}

const ICONS: Record<string, React.ReactNode> = {
  compass: <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm3.5 5.5-2 5-5 2 2-5 5-2Z" />,
  flower: (
    <>
      <circle cx="12" cy="12" r="2.5" />
      <path d="M12 9.5C10 6 10 4 12 3c2 1 2 3 0 6.5Zm0 5c2 3.5 2 5.5 0 6.5-2-1-2-3 0-6.5ZM9.5 12C6 14 4 14 3 12c1-2 3-2 6.5 0Zm5 0c3.5-2 5.5-2 6.5 0-1 2-3 2-6.5 0Z" />
    </>
  ),
  pin: <path d="M12 21s-6-5.5-6-11a6 6 0 1 1 12 0c0 5.5-6 11-6 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />,
  camera: <path d="M4 8h3l2-2.5h6L17 8h3v11H4V8Zm8 9a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />,
  plane: <path d="M21 15.5 13.5 11V5a1.5 1.5 0 0 0-3 0v6L3 15.5V17l7.5-2.5V19L8 20.5V22l4-1 4 1v-1.5L13.5 19v-4.5L21 17v-1.5Z" />,
};

export function Services() {
  return (
    <section id="services" className="section">
      <SectionHead
        eyebrow="What we do"
        title="Small details, built into a celebration"
        intro="One team for the whole journey — or just the pieces you need."
      />
      <ul className="services">
        {services.map((s) => (
          <li key={s.title} className="card service">
            <div className="service__photo">
              <Image src={s.image} alt={s.alt} fill sizes="(max-width: 760px) 90vw, 240px" data-zoom="1.25" />
            </div>
            <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" aria-hidden="true">
              {ICONS[s.icon]}
            </svg>
            <h3>{s.title}</h3>
            <p>{s.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Experiences() {
  return (
    <section id="experiences" className="section section--tint">
      <SectionHead eyebrow="Signature experiences" title="Every ritual, every coastline" />
      <div className="experiences">
        <div className="exp-col exp-col--indian">
          <h3>Indian celebrations</h3>
          <ul>
            {experiences.indian.map((e) => (
              <li key={e.name}>
                <span className="exp-photo">
                  <Image src={e.image} alt={e.alt} fill sizes="96px" />
                </span>
                <span className="exp-text">
                  <span className="exp-name">{e.name}</span>
                  <span className="exp-note">{e.note}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="exp-join" aria-hidden="true">
          <Mandala size={72} />
          <span>&amp; fusion</span>
        </div>
        <div className="exp-col exp-col--aus">
          <h3>Australian weddings</h3>
          <ul>
            {experiences.australian.map((e) => (
              <li key={e.name}>
                <span className="exp-photo">
                  <Image src={e.image} alt={e.alt} fill sizes="96px" />
                </span>
                <span className="exp-text">
                  <span className="exp-name">{e.name}</span>
                  <span className="exp-note">{e.note}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function Testimonials() {
  return (
    <section id="stories" className="section">
      <SectionHead eyebrow="Couple stories" title="In their words" />
      <ul className="testimonials">
        {testimonials.map((t) => (
          <li key={t.couple} className={`card testimonial tone-${t.tone}`}>
            <blockquote>
              <p>“{t.quote}”</p>
            </blockquote>
            <div className="testimonial__who">
              {/* Placeholder detail photo — replace with the couple's own portrait (with their permission). */}
              <span className="portrait" aria-hidden="true">
                <Image src={t.image} alt="" fill sizes="56px" />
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
      <div className="brand">
        <Mandala size={28} className="brand__mark" />
        <span>{site.name}</span>
      </div>
      <p className="footer__tag">{site.tagline}</p>
      <p>{site.locations.join(" · ")}</p>
      <p className="footer__links">
        <Link href="/privacy">Privacy policy</Link>
        <span aria-hidden="true">·</span>
        <a href={site.phoneHref}>{site.phone}</a>
        <span aria-hidden="true">·</span>
        <a href={`mailto:${site.email}`}>{site.email}</a>
      </p>
      <p className="footer__small">© {new Date().getFullYear()} {site.name}</p>
    </footer>
  );
}
