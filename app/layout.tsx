import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter, Montserrat } from "next/font/google";
import { absUrl, site, SITE_ORIGIN } from "@/lib/site";
import CookieConsent from "@/components/CookieConsent";
import Interactions from "@/components/Interactions";
import SmoothScroll from "@/components/SmoothScroll";
import "lenis/dist/lenis.css";
import "./globals.css";

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

/** headings: an elegant serif */
const serif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

/** the name and small capitals, after the wordmark in the studio's own logo */
const caps = Montserrat({
  subsets: ["latin"],
  weight: ["500", "800"],
  variable: "--font-caps",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  title: `${site.name} — ${site.tagline}`,
  description: site.description,
  alternates: { canonical: absUrl("/") },
  openGraph: {
    title: site.name,
    description: site.description,
    type: "website",
    siteName: site.name,
    url: absUrl("/"),
    images: [{ url: absUrl(site.shareImage, true), width: 1200, alt: "Two wedding rings in raking light" }],
  },
  twitter: { card: "summary_large_image", title: site.name, description: site.description, images: [absUrl(site.shareImage, true)] },
  // the extra versions for the client (/v2/, /v3/) stay out of search results
  ...(process.env.NEXT_PUBLIC_NOINDEX === "1" ? { robots: { index: false, follow: false } } : {}),
};

/** What search engines read about the studio. Phone and email join this once the real ones are in lib/site.ts. */
const studioData = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  name: site.name,
  description: site.description,
  url: absUrl("/"),
  image: absUrl(site.shareImage, true),
  areaServed: ["India", "Australia"],
  knowsAbout: ["Wedding photography", "Wedding videography", "Wedding films", "Pre-wedding shoots"],
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  // let the page run edge to edge under the phone's notch and bars (the films reach the edges; text keeps clear)
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${caps.variable}`}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(studioData) }} />
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {children}
        <CookieConsent />
        <Interactions />
        <SmoothScroll />
      </body>
    </html>
  );
}
