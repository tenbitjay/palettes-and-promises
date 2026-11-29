import Enquiry from "@/components/Enquiry";
import Hero from "@/components/hero/Hero";
import { Films, Intro } from "@/components/HomeSections";
import ParallaxZoom from "@/components/ParallaxZoom";
import { Footer, Header, Occasions, Process, Services, Testimonials } from "@/components/Sections";
import Work from "@/components/Work";
import { couples } from "@/lib/couples";

export default function Home() {
  return (
    <>
      <Header />
      <main id="main">
        <span id="top" />
        <Hero />
        <Intro />
        <Work />
        <Films couples={couples.slice(0, 4)} />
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
