import Enquiry from "@/components/Enquiry";
import Hero from "@/components/hero/Hero";
import { Films, Intro } from "@/components/HomeSections";
import ParallaxZoom from "@/components/ParallaxZoom";
import { Footer, Header, Occasions, Process, Services, Testimonials } from "@/components/Sections";
import Work from "@/components/Work";
import { projects } from "@/lib/projects";

export default function Home() {
  return (
    <>
      <Header />
      <main id="main">
        <span id="top" />
        <Hero />
        <Intro />
        <Work />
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
