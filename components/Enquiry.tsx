"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { site } from "@/lib/site";
import { STATIC_SITE } from "@/lib/asset";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
type Status = { kind: "idle" | "sending" | "ok" | "error"; msg?: string };

function PetalRing() {
  const n = 28;
  return (
    <svg className="petal-ring" viewBox="-100 -100 200 200" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <path
          key={i}
          className="petal-ring__petal"
          style={{ "--i": i, "--a": `${(i / n) * 360}deg` } as React.CSSProperties}
          d="M0 -86 C 6 -90, 7 -98, 0 -104 C -7 -98, -6 -90, 0 -86 Z"
          fill={["#FFD8A8", "#F4C2C2", "#D9CCEB", "#CDE5D7"][i % 4]}
        />
      ))}
    </svg>
  );
}

export default function Enquiry() {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const ref = useRef<HTMLElement>(null);

  // "Your Turn": the petals gather into a ring once the form scrolls into view.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && el.classList.add("is-in"), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    if (STATIC_SITE) {
      // the GitHub Pages preview has no server to receive enquiries
      setStatus({
        kind: "error",
        msg: "Online enquiries aren't switched on in this preview yet — please WhatsApp or call us using the buttons below.",
      });
      return;
    }
    setStatus({ kind: "sending" });
    try {
      const res = await fetch("/api/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Something went wrong — please try again.");
      setStatus({ kind: "ok", msg: "Thank you! We'll be in touch within one working day." });
      form.reset();
      (window as Window & { turnstile?: { reset: () => void } }).turnstile?.reset();
    } catch (err) {
      setStatus({ kind: "error", msg: err instanceof Error ? err.message : "Something went wrong." });
    }
  }

  return (
    <section id="enquire" ref={ref} className="section enquiry-section">
      {SITE_KEY && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="lazyOnload" />}
      <div className="enquiry">
        <PetalRing />
        <div className="enquiry__inner">
          <p className="eyebrow">VI · Your Turn</p>
          <h2>Let&rsquo;s make your moment.</h2>
          <p className="enquiry__lede">Tell us a little about your day. We reply within one working day.</p>

          <form className="form" onSubmit={onSubmit} noValidate={false}>
            <div className="form__row">
              <label>
                <span>Your names</span>
                <input name="name" required maxLength={120} autoComplete="name" placeholder="Priya & Liam" />
              </label>
              <label>
                <span>Email</span>
                <input name="email" type="email" required maxLength={200} autoComplete="email" />
              </label>
            </div>
            <div className="form__row">
              <label>
                <span>Phone / WhatsApp</span>
                <input name="phone" type="tel" maxLength={30} autoComplete="tel" />
              </label>
              <label>
                <span>Wedding date (approx.)</span>
                <input name="date" type="month" />
              </label>
            </div>
            <div className="form__row">
              <label>
                <span>Style</span>
                <select name="style" defaultValue="">
                  <option value="" disabled>
                    Choose one
                  </option>
                  <option>Traditional Indian</option>
                  <option>Australian garden / beach / vineyard</option>
                  <option>Fusion</option>
                  <option>Not sure yet</option>
                </select>
              </label>
              <label>
                <span>Guests</span>
                <input name="guests" type="number" min={1} max={5000} inputMode="numeric" />
              </label>
            </div>
            <label>
              <span>Tell us your story</span>
              <textarea name="message" rows={4} maxLength={3000} required />
            </label>
            {/* Honeypot: real people never see or fill this. */}
            <label className="hp" aria-hidden="true">
              Website
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
            <label className="consent">
              <input type="checkbox" name="consent" value="yes" required />
              <span>
                I agree to {site.name} using these details to reply to my enquiry, as described in the{" "}
                <Link href="/privacy">privacy policy</Link>.
              </span>
            </label>
            {SITE_KEY && <div className="cf-turnstile" data-sitekey={SITE_KEY} data-size="flexible" data-appearance="interaction-only" />}
            <button className="btn" type="submit" disabled={status.kind === "sending"}>
              {status.kind === "sending" ? "Sending…" : "Send enquiry"}
            </button>
            <p className={`form__status form__status--${status.kind}`} role="status" aria-live="polite">
              {status.msg}
            </p>
          </form>

          <div className="quick-contact">
            <a className="btn btn--ghost" href={site.whatsappHref} target="_blank" rel="noopener noreferrer">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
              </svg>
              WhatsApp us
            </a>
            <a className="btn btn--ghost" href={site.phoneHref}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
              </svg>
              Call {site.phone}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
