import { asset } from "./asset";
import { couples } from "./couples";

/*
 * PLACEHOLDER WORK — stock photos and invented clients until the studio's own shoots are added.
 * Weddings open the couple's personal gallery; functions and corporate work open the enquiry form for now.
 */

export type Category = "Weddings" | "Functions" | "Corporate";
export const CATEGORIES: Category[] = ["Weddings", "Functions", "Corporate"];

export type WorkItem = {
  id: string;
  title: string;
  meta: string;
  category: Category;
  image: string;
  alt: string;
  href: string;
  film?: boolean;
};

const weddings: WorkItem[] = couples.slice(0, 6).map((c, i) => ({
  id: c.slug,
  title: c.names,
  meta: c.place,
  category: "Weddings",
  image: c.cover.src,
  alt: c.cover.alt,
  href: `/couples/${c.slug}`,
  film: i % 2 === 0,
}));

const functions: WorkItem[] = [
  { id: "sangeet-night", title: "A sangeet night", meta: "Kochi · Sangeet", image: asset("/images/experiences/sangeet.jpg"), alt: "Two women dancing in traditional dress", film: true },
  { id: "haldi-morning", title: "Haldi morning", meta: "Jaipur · Haldi", image: asset("/images/experiences/haldi.jpg"), alt: "A bride in yellow beside marigold garlands" },
  { id: "mehndi-afternoon", title: "Mehndi afternoon", meta: "Goa · Mehndi", image: asset("/images/experiences/mehndi.jpg"), alt: "A hand with intricate henna and red nails" },
  { id: "garden-anniversary", title: "A 25th anniversary", meta: "Melbourne · Anniversary", image: asset("/images/experiences/garden.jpg"), alt: "A garden path under arches of pink roses" },
].map((w) => ({ ...w, category: "Functions" as const, href: "/#enquire" }));

const corporate: WorkItem[] = [
  { id: "awards-gala", title: "Annual awards gala", meta: "Melbourne · Awards night", image: asset("/images/services/decor-styling.jpg"), alt: "A candlelit gala table with white flowers and a silver candelabra", film: true },
  { id: "leadership-summit", title: "Leadership summit", meta: "Kochi · Conference", image: asset("/images/services/full-planning.jpg"), alt: "A notebook and laptop on a desk" },
  { id: "brand-film", title: "Brand film & portraits", meta: "Yarra Valley · Brand shoot", image: asset("/images/experiences/vineyard.jpg"), alt: "A long table set among the vines", film: true },
].map((w) => ({ ...w, category: "Corporate" as const, href: "/#enquire" }));

/** Interleaved so the "All" view mixes the three kinds of work. */
export const work: WorkItem[] = (() => {
  const lists = [weddings, functions, corporate];
  const out: WorkItem[] = [];
  for (let i = 0; out.length < weddings.length + functions.length + corporate.length; i++)
    for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
})();
