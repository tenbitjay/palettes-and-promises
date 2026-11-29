import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import CoupleChapters from "@/components/CoupleChapters";
import ProjectGallery from "@/components/ProjectGallery";
import { Footer, Header } from "@/components/Sections";
import { projectBySlug, projectHref, projects } from "@/lib/projects";
import { site } from "@/lib/site";

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = projectBySlug((await params).slug);
  return p ? { title: `${p.title} — ${site.name}`, description: p.intro } : {};
}

/**
 * A client's personal gallery (after telhaclarke.com.au): their cover held full screen while the story of the
 * day slides by, then every photo — as a grid or a turning wheel — with a full-screen viewer.
 */
export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = projectBySlug((await params).slug);
  if (!p) notFound();
  const next = projects[(projects.indexOf(p) + 1) % projects.length];

  return (
    <>
      <Header />
      <main id="main" className="page">
        <CoupleChapters project={p} />
        <ProjectGallery project={p} />
        <Link href={projectHref(next)} className="couple-next" data-cursor="Next">
          <span className="couple-next__img">
            <Image src={next.cover.src} alt="" fill sizes="100vw" />
          </span>
          <span className="couple-next__text">
            <span className="eyebrow">Next · {next.category}</span>
            <strong>{next.title}</strong>
            <span>{next.place}</span>
          </span>
        </Link>
      </main>
      <Footer />
    </>
  );
}
