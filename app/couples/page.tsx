import type { Metadata } from "next";
import CouplesIndex from "@/components/CouplesIndex";
import { Footer, Header } from "@/components/Sections";
import { couples } from "@/lib/couples";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: `Our couples — ${site.name}`,
  description: "Weddings we have planned, each with its own gallery.",
};

export default function CouplesPage() {
  return (
    <>
      <Header />
      <main id="main" className="page">
        <CouplesIndex couples={couples} />
      </main>
      <Footer />
    </>
  );
}
