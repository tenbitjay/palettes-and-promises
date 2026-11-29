import CouplesIndex from "@/components/CouplesIndex";
import Enquiry from "@/components/Enquiry";
import GalleryWheel from "@/components/GalleryWheel";
import Hero from "@/components/hero/Hero";
import { Films, Intro } from "@/components/HomeSections";
import ParallaxZoom from "@/components/ParallaxZoom";
import { Footer, Header, Occasions, Process, Services, Testimonials } from "@/components/Sections";
import { projects, wheelItems } from "@/lib/projects";

/**
 * Home: the opening bouquet, then straight into the work — every project scattered round "All work",
 * then the gallery wheel — and after that the studio itself: intro, films, services and the enquiry form.
 */
export default function Home() {
  return (
    <>
      <Header />
      <main id="main">
        <span id="top" />
        <Hero />
        <CouplesIndex projects={projects} id="work" Heading="h2" />
        <GalleryWheel items={wheelItems()} id="gallery" Heading="h3" eyebrow="Gallery · hover or tap a photo" auto />
        <Intro />
        <Films projects={projects.filter((p) => p.film).slice(0, 4)} />
        <Services />
        <Occasions />
        <Testimonials />
        <Process />
        <Enquiry />
      </main>
      <Footer />
      <ParallaxZoom />
    </>
  );
}
