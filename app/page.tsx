import CouplesIndex from "@/components/CouplesIndex";
import Enquiry from "@/components/Enquiry";
import GalleryWheel from "@/components/GalleryWheel";
import Hero from "@/components/hero/Hero";
import { Films, Intro } from "@/components/HomeSections";
import ParallaxZoom from "@/components/ParallaxZoom";
import Preloader from "@/components/Preloader";
import { Footer, Header, Occasions, Process, Services, Testimonials } from "@/components/Sections";
import { projects, wheelItems } from "@/lib/projects";

/**
 * Home: the opening garden and bouquet, then straight into the work — the gallery wheel rising over the
 * opening screen, then every project scattered round "All work" — and after that the studio itself:
 * intro, films, services and the enquiry form.
 */
export default function Home() {
  return (
    <>
      <Preloader />
      <Header />
      <main id="main">
        <span id="top" />
        <Hero />
        <GalleryWheel items={wheelItems()} id="gallery" Heading="h3" eyebrow="Gallery · scroll to turn" rise />
        <CouplesIndex projects={projects} id="work" Heading="h2" />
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
