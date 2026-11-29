import Enquiry from "@/components/Enquiry";
import Hero from "@/components/hero/Hero";
import { Films, Intro, SelectedWeddings } from "@/components/HomeSections";
import ParallaxZoom from "@/components/ParallaxZoom";
import { Experiences, Footer, Header, Process, Services, Testimonials } from "@/components/Sections";
import { couples } from "@/lib/couples";

export default function Home() {
  return (
    <>
      <Header />
      <main id="main">
        <span id="top" />
        <Hero />
        <Intro />
        <Films couples={couples.slice(0, 4)} />
        <Services />
        <SelectedWeddings couples={couples.slice(4, 8)} />
        <Experiences />
        <Testimonials />
        <Process />
        <Enquiry />
      </main>
      <Footer />
      <ParallaxZoom />
    </>
  );
}
