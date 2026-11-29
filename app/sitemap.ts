import type { MetadataRoute } from "next";
import { projectHref, projects } from "@/lib/projects";
import { absUrl } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["/", "/work", "/gallery", "/privacy"].map((path) => ({
    url: absUrl(path === "/" ? "/" : `${path}/`),
    changeFrequency: "monthly" as const,
    priority: path === "/" ? 1 : 0.7,
  }));
  const galleries = projects.map((p) => ({
    url: absUrl(`${projectHref(p).replace(/\/$/, "")}/`),
    changeFrequency: "yearly" as const,
    priority: 0.6,
  }));
  return [...pages, ...galleries];
}
