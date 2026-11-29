import type { Metadata } from "next";
import GalleryWheel from "@/components/GalleryWheel";
import { Footer, Header } from "@/components/Sections";
import { projectHref, projects } from "@/lib/projects";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: `Gallery — ${site.name}`,
  description: "Weddings, functions and corporate events — every gallery on one turning wheel.",
};

export default function GalleryPage() {
  const items = projects.map((p) => ({
    key: p.slug,
    src: p.cover.src,
    alt: p.cover.alt,
    detail: p.photos[0].src,
    title: p.title,
    sub: `${p.category} · ${p.place}`,
    href: projectHref(p),
  }));
  return (
    <>
      <Header />
      <main id="main" className="page">
        <GalleryWheel items={items} />
      </main>
      <Footer />
    </>
  );
}
