import type { Metadata } from "next";
import GalleryWheel from "@/components/GalleryWheel";
import { Footer, Header } from "@/components/Sections";
import { couples } from "@/lib/couples";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: `Gallery — ${site.name}`,
  description: "Moments from the weddings we have planned.",
};

export default function GalleryPage() {
  return (
    <>
      <Header />
      <main id="main" className="page">
        <GalleryWheel couples={couples} />
      </main>
      <Footer />
    </>
  );
}
