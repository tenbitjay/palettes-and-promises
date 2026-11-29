"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const KEY = "pp-consent-v1";
export type Consent = "essential" | "all";

/** Read the visitor's choice. Analytics/marketing scripts must only load when this returns "all". */
export function getConsent(): Consent | null {
  if (typeof window === "undefined") return null;
  const v = window.localStorage.getItem(KEY);
  return v === "all" || v === "essential" ? v : null;
}

export default function CookieConsent() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!getConsent()) setOpen(true);
  }, []);

  const choose = (c: Consent) => {
    window.localStorage.setItem(KEY, c);
    window.dispatchEvent(new CustomEvent("consentchange", { detail: c }));
    setOpen(false);
  };

  if (!open) return null;
  return (
    <div className="consent-banner" role="dialog" aria-live="polite" aria-label="Cookie preferences">
      <p>
        We use only essential storage to run this site. With your permission we&rsquo;d also use privacy-friendly analytics to
        improve it. <Link href="/privacy">Privacy policy</Link>
      </p>
      <div className="consent-banner__actions">
        <button className="btn btn--ghost btn--small" onClick={() => choose("essential")}>
          Essential only
        </button>
        <button className="btn btn--small" onClick={() => choose("all")}>
          Accept analytics
        </button>
      </div>
    </div>
  );
}
