import Enquiry from "@/components/Enquiry";
import Gallery from "@/components/Gallery";
import { Experiences, Footer, Header, Process, Services, Testimonials } from "@/components/Sections";
import ScrollStory from "@/components/story/ScrollStory";
import ParallaxZoom from "@/components/ParallaxZoom";

export default function Home() {
  return (
    <>
      <Header />
      <main id="main">
        <span id="top" />
        <ScrollStory />
        <Gallery />
        <Services />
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
