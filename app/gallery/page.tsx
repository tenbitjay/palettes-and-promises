import type { Metadata } from "next";
import GalleryWheel from "@/components/GalleryWheel";
import { Footer, Header } from "@/components/Sections";
import { wheelItems } from "@/lib/projects";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: `Gallery — ${site.name}`,
  description: "Weddings, functions and corporate events — every gallery on one turning wheel.",
};

export default function GalleryPage() {
  const items = wheelItems();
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
