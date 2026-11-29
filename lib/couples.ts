import { experiences, gallery, services, testimonials } from "./site";

/*
 * PLACEHOLDER COUPLES — every photo here is a free-licence stock stand-in, and the names, dates and words
 * are invented. Replace each couple with a real client (with their permission) before launch:
 * presenting stock photos as someone's real wedding would mislead visitors.
 */

export type Photo = { src: string; alt: string };
export type Chapter = { title: string; text: string };
export type Couple = {
  slug: string;
  names: string;
  place: string;
  season: string;
  intro: string;
  cover: Photo;
  chapters: Chapter[];
  photos: Photo[];
};

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Every photo on the site, to fill the personal galleries until the real ones arrive. */
const pool: Photo[] = [
  ...new Map(
    [
      ...gallery.filter((g) => g.poster).map((g) => ({ src: g.poster!, alt: g.alt ?? g.title })),
      ...[...experiences.indian, ...experiences.australian].map((e) => ({ src: e.image, alt: e.alt })),
      ...services.map((s) => ({ src: s.image, alt: s.alt })),
      ...testimonials.map((t) => ({ src: t.image, alt: `${t.couple} on their wedding day` })),
    ].map((p) => [p.src, p] as const),
  ).values(),
];

/** A stable shuffle, so each couple always shows the same placeholder photos. */
function pick(seed: number, n: number, skip: string): Photo[] {
  let s = seed * 9301 + 49297;
  const rand = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  return pool
    .filter((p) => p.src !== skip)
    .map((p) => ({ p, k: rand() }))
    .sort((a, b) => a.k - b.k)
    .slice(0, n)
    .map((x) => x.p);
}

const SEASONS = ["Spring 2026", "Winter 2025", "Autumn 2025", "Summer 2026", "Spring 2025", "Winter 2026", "Autumn 2026", "Summer 2025"];

export const couples: Couple[] = gallery.map((g, i) => {
  const [where, kind] = g.place.split(" · ");
  const cover = { src: g.poster!, alt: g.alt ?? g.title };
  return {
    slug: slugify(g.title),
    names: g.title,
    place: g.place,
    season: SEASONS[i % SEASONS.length],
    intro: `A ${kind.toLowerCase()} celebration in ${where}, planned around two families, one promise and every small detail that made it theirs.`,
    cover,
    chapters: [
      { title: "The beginning", text: "Long calls, a shared mood board and the first visit to the venue — where the plan found its colours." },
      { title: "The rituals", text: "Every ceremony honoured the way their families remember it, with room for a few new traditions of their own." },
      { title: "The vows", text: "A quiet moment in the middle of it all: the promise, said in front of everyone who mattered." },
      { title: "The celebration", text: "Music, dancing and a long table that went on well past midnight." },
    ],
    photos: pick(i + 1, 10, cover.src),
  };
});

export const coupleBySlug = (slug: string) => couples.find((c) => c.slug === slug);
