"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const LINKS = [
  { href: "/couples", label: "Couples" },
  { href: "/gallery", label: "Gallery" },
  { href: "/#services", label: "Services" },
  { href: "/#experiences", label: "Experiences" },
  { href: "/#process", label: "Process" },
  { href: "/#enquire", label: "Enquire" },
];

/** Phone navigation: a menu button that opens a full-width panel of links. */
export default function MobileMenu() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="mobile-menu">
      <button
        type="button"
        className="mobile-menu__toggle"
        aria-expanded={open}
        aria-controls="mobile-menu-panel"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
        <span className={`mobile-menu__icon${open ? " is-open" : ""}`} aria-hidden="true">
          <i />
          <i />
        </span>
      </button>
      <nav id="mobile-menu-panel" className={`mobile-menu__panel${open ? " is-open" : ""}`} aria-label="Mobile" hidden={!open}>
        <ul>
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} onClick={() => setOpen(false)}>
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
