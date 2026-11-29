import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import { absUrl, site, SITE_ORIGIN } from "@/lib/site";
import CookieConsent from "@/components/CookieConsent";
import Interactions from "@/components/Interactions";
import "./globals.css";

const serif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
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
    images: [{ url: absUrl(site.shareImage, true), width: 1200, alt: "A garden path under arches of pink roses" }],
  },
  twitter: { card: "summary_large_image", title: site.name, description: site.description, images: [absUrl(site.shareImage, true)] },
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
  knowsAbout: ["Wedding photography", "Wedding videography", "Event photography", "Corporate event photography"],
};

export const viewport: Viewport = {
  themeColor: "#faf6f1",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(studioData) }} />
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {children}
        <CookieConsent />
        <Interactions />
      </body>
    </html>
  );
}
