import Opening from "@/components/home/Opening";
import Statement from "@/components/home/Statement";
import Story from "@/components/home/Story";
import { Header } from "@/components/Sections";

/**
 * Home, and nothing more: the opening (the name cut out of white, flown through into the reel), one sentence about
 * how we work, and the story of a wedding day in the studio's own clips. The weddings themselves will come from the
 * studio's own wedding tool, once it is connected.
 */
export default function Home() {
  return (
    <>
      <Header />
      <main id="main">
        <span id="top" />
        <Opening />
        <Statement />
        <Story />
      </main>
    </>
  );
}
