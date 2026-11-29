import type { Metadata } from "next";
import { Footer, Header } from "@/components/Sections";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: `Privacy policy — ${site.name}` };

// DRAFT — have this reviewed by a lawyer before launch.
export default function Privacy() {
  return (
    <>
      <Header />
      <main id="main" className="prose">
        <p className="eyebrow">Legal</p>
        <h1>Privacy policy</h1>
        <p className="prose__note">Draft for review. Last updated: {new Date().getFullYear()}.</p>

        <h2>Who we are</h2>
        <p>
          {site.name} plans weddings in India and Australia. This policy explains how we handle personal information under the
          EU/UK GDPR, the Australian Privacy Act 1988 (Australian Privacy Principles) and India&rsquo;s Digital Personal Data
          Protection Act, 2023.
        </p>

        <h2>What we collect</h2>
        <ul>
          <li>Details you send through our enquiry form: names, email, phone, wedding date, style, guest count and your message.</li>
          <li>Essential technical data needed to run and secure the site (for example, IP address for rate limiting and bot protection).</li>
          <li>Analytics data only if you choose &ldquo;Accept analytics&rdquo; in the cookie banner.</li>
        </ul>

        <h2>Why we use it</h2>
        <p>
          To reply to your enquiry and plan your wedding (your consent / steps before a contract), and to keep the site secure
          (legitimate interests). We never sell your data.
        </p>

        <h2>Who we share it with</h2>
        <p>
          Our hosting and security providers (e.g. Vercel, Cloudflare including Turnstile bot protection) and, once you book,
          the vendors you approve. Some providers process data outside your country under appropriate safeguards.
        </p>

        <h2>How long we keep it</h2>
        <p>Enquiries that don&rsquo;t become bookings are deleted after 12 months. Booking records are kept as required by law.</p>

        <h2>Your rights</h2>
        <p>
          You can ask to access, correct, delete or port your data, withdraw consent, or complain to your local regulator (e.g.
          your EU supervisory authority, the OAIC in Australia, or the Data Protection Board of India). Email{" "}
          <a href={`mailto:${site.email}`}>{site.email}</a>.
        </p>

        <h2>Cookies</h2>
        <p>
          We store your cookie choice in your browser. Non-essential analytics only load after you opt in, and you can change
          your mind by clearing this site&rsquo;s storage.
        </p>
      </main>
      <Footer />
    </>
  );
}
