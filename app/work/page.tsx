import type { Metadata } from "next";
import CouplesIndex from "@/components/CouplesIndex";
import { Footer, Header } from "@/components/Sections";
import { projects } from "@/lib/projects";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: `All work — ${site.name}`,
  description: "Weddings, family functions and corporate events — each with its own gallery.",
};

export default function AllWorkPage() {
  return (
    <>
      <Header />
      <main id="main" className="page">
        <CouplesIndex projects={projects} />
      </main>
      <Footer />
    </>
  );
}
