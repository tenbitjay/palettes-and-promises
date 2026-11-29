import { asset } from "./asset";
import { experiences, gallery, services, testimonials } from "./site";

/*
 * PLACEHOLDER PROJECTS — every photo here is a free-licence stock stand-in, and the names, clients, dates and
 * words are invented. Replace each one with a real client (with their permission) before launch: presenting
 * stock photos as someone's real wedding or event would mislead visitors.
 */

export type Category = "Weddings" | "Functions" | "Corporate";
export const CATEGORIES: Category[] = ["Weddings", "Functions", "Corporate"];

export type Photo = { src: string; alt: string };
export type Chapter = { title: string; text: string };
export type Project = {
  slug: string;
  /** Couple's names, family occasion or client event. */
  title: string;
  category: Category;
  place: string;
  season: string;
  intro: string;
  cover: Photo;
  chapters: Chapter[];
  photos: Photo[];
  film: boolean;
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
      ...testimonials.map((t) => ({ src: t.image, alt: `${t.couple}` })),
    ].map((p) => [p.src, p] as const),
  ).values(),
];

/** A stable shuffle, so each project always shows the same placeholder photos. */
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

const CHAPTERS: Record<Category, Chapter[]> = {
  Weddings: [
    { title: "The beginning", text: "Getting ready with the families — the nerves, the jewellery, the first look." },
    { title: "The rituals", text: "Every ceremony photographed the way their families remember it, from the first ritual to the last." },
    { title: "The vows", text: "A quiet moment in the middle of it all: the promise, said in front of everyone who mattered." },
    { title: "The celebration", text: "Entrances, speeches and a dance floor that went on well past midnight." },
  ],
  Functions: [
    { title: "The setting", text: "The decor, the light and the room before the guests arrive." },
    { title: "The family", text: "Three generations in one frame — and the candid ones in between." },
    { title: "The moments", text: "The performances, the laughter and the small gestures nobody planned." },
    { title: "The night", text: "Music, dancing and the last guests leaving with full hearts." },
  ],
  Corporate: [
    { title: "The brief", text: "A shot list built around the agenda, the speakers and what the team needed to share." },
    { title: "The room", text: "Stage, audience and venue — wide shots that show the scale of the day." },
    { title: "The people", text: "Speakers, winners and guests, photographed so they look and feel their best." },
    { title: "The delivery", text: "Selects for social the same evening, the full edited set within days." },
  ],
};

const weddings: Project[] = gallery.map((g, i) => {
  const [where, kind] = g.place.split(" · ");
  const cover = { src: g.poster!, alt: g.alt ?? g.title };
  return {
    slug: slugify(g.title),
    title: g.title,
    category: "Weddings",
    place: g.place,
    season: SEASONS[i % SEASONS.length],
    intro: `A ${kind.toLowerCase()} celebration in ${where}, photographed and filmed from the first ritual to the last dance.`,
    cover,
    chapters: CHAPTERS.Weddings,
    photos: pick(i + 1, 10, cover.src),
    film: i % 2 === 0,
  };
});

type Seed = { title: string; place: string; image: string; alt: string; intro: string; film?: boolean };

const make = (category: Category, list: Seed[], seedBase: number): Project[] =>
  list.map((w, i) => ({
    slug: slugify(w.title),
    title: w.title,
    category,
    place: w.place,
    season: SEASONS[(i + seedBase) % SEASONS.length],
    intro: w.intro,
    cover: { src: w.image, alt: w.alt },
    chapters: CHAPTERS[category],
    photos: pick(seedBase + i, 9, w.image),
    film: !!w.film,
  }));

const functions = make(
  "Functions",
  [
    { title: "A sangeet night", place: "Kochi · Sangeet", image: asset("/images/experiences/sangeet.jpg"), alt: "Two women dancing in traditional dress", intro: "Choreography, live music and the family dance-off — a night filmed as much as photographed.", film: true },
    { title: "Haldi morning", place: "Jaipur · Haldi", image: asset("/images/experiences/haldi.jpg"), alt: "A bride in yellow beside marigold garlands", intro: "Turmeric, marigolds and a courtyard full of laughter at sunrise." },
    { title: "Mehndi afternoon", place: "Goa · Mehndi", image: asset("/images/experiences/mehndi.jpg"), alt: "A hand with intricate henna and red nails", intro: "Henna, folk songs and the details up close." },
    { title: "A 25th anniversary", place: "Melbourne · Anniversary", image: asset("/images/experiences/garden.jpg"), alt: "A garden path under arches of pink roses", intro: "Twenty-five years, three generations and a garden in full bloom." },
  ],
  20,
);

const corporate = make(
  "Corporate",
  [
    { title: "Annual awards gala", place: "Melbourne · Awards night", image: asset("/images/services/decor-styling.jpg"), alt: "A candlelit gala table with white flowers and a silver candelabra", intro: "Three hundred guests, forty winners and selects on social before dessert.", film: true },
    { title: "Leadership summit", place: "Kochi · Conference", image: asset("/images/services/full-planning.jpg"), alt: "A notebook and laptop on a desk", intro: "Two days of keynotes, panels and workshops, covered end to end." },
    { title: "Brand film & portraits", place: "Yarra Valley · Brand shoot", image: asset("/images/experiences/vineyard.jpg"), alt: "A long table set among the vines", intro: "A team offsite turned into a brand film and a new set of portraits.", film: true },
  ],
  40,
);

export const projects: Project[] = [...weddings, ...functions, ...corporate];
export const projectBySlug = (slug: string) => projects.find((p) => p.slug === slug);
export const projectHref = (p: Pick<Project, "slug">) => `/work/${p.slug}`;

/** Interleaved so mixed views show the three kinds of work together. */
export const mixed: Project[] = (() => {
  const lists = [weddings.slice(0, 6), functions, corporate];
  const out: Project[] = [];
  const total = lists.reduce((n, l) => n + l.length, 0);
  for (let i = 0; out.length < total; i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
})();

/** Every project as a stop on the gallery wheel: its cover, a detail shot, and a link to its gallery. */
export const wheelItems = () =>
  projects.map((p) => ({
    key: p.slug,
    src: p.cover.src,
    alt: p.cover.alt,
    detail: p.photos[0].src,
    title: p.title,
    sub: `${p.category} · ${p.place}`,
    href: projectHref(p),
  }));
