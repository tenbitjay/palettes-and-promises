import Link from "next/link";
import { site } from "@/lib/site";

/**
 * A slim bar across the top with only the studio's name (the links are in the footer). On the opening screen,
 * where the name already fills the page, the bar is invisible.
 */
export function Header() {
  return (
    <header className="nav">
      <div className="nav__inner">
        <Link href="/#top" className="nav__brand" aria-label={`${site.name} home`}>
          Palettes &amp; Promises
        </Link>
      </div>
    </header>
  );
}

/** A small grey footer in columns, with the fine print underneath. */
export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="footer">
      <div className="footer__inner">
        <div className="footer__cols">
          <div>
            <h2>Explore</h2>
            <ul>
              <li><Link href="/">Home</Link></li>
              <li><Link href="/#story">The story</Link></li>
            </ul>
          </div>
          <div>
            <h2>Studio</h2>
            <ul>
              {site.locations.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2>Contact</h2>
            <ul>
              <li><a href={site.phoneHref}>{site.phone}</a></li>
              <li><a href={`mailto:${site.email}`}>{site.email}</a></li>
              <li><a href={site.whatsappHref} target="_blank" rel="noopener noreferrer">WhatsApp</a></li>
            </ul>
          </div>
        </div>
        <div className="footer__legal">
          <p>Copyright © {year} {site.name}. All rights reserved.</p>
          <p>
            <Link href="/privacy">Privacy policy</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
