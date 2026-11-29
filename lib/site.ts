import { asset } from "./asset";
export { absUrl, SITE_ORIGIN } from "./asset";


// Central content + contact config. Replace placeholders with the client's real details.
export const site = {
  name: "Palettes & Promises",
  tagline: "Every moment, made yours.",
  description:
    "Photography and film for weddings, celebrations and corporate events across India and Australia.",
  // TODO: replace with the client's real business numbers / email before launch.
  phone: "+91 00000 00000",
  phoneHref: "tel:+910000000000",
  whatsappHref: "https://wa.me/910000000000?text=Hi%20Palettes%20%26%20Promises%2C%20we%27d%20love%20to%20book%20a%20shoot",
  email: "hello@example.com",
  locations: ["Kochi, India", "Melbourne, Australia"],
  /** the picture shown when the site is shared (WhatsApp, Instagram, iMessage…) */
  shareImage: asset("/images/experiences/heart-arches.jpg"),
};

export const services = [
  {
    title: "Weddings",
    body: "Every ritual from the haldi to the last dance, photographed and filmed by a team that blends in and catches the glances.",
    points: ["Two photographers", "Cinematic film", "Pre-wedding shoots"],
    image: asset("/images/services/photography-film.jpg"),
    alt: "A bride and groom with a bouquet, backlit by evening sun",
  },
  {
    title: "Functions & celebrations",
    body: "Engagements, sangeets, birthdays, anniversaries, baby showers and naming ceremonies — the family moments in between the big ones.",
    points: ["Engagements", "Birthdays & anniversaries", "Religious ceremonies"],
    image: asset("/images/experiences/sangeet.jpg"),
    alt: "Two women dancing in traditional dress",
  },
  {
    title: "Corporate events",
    body: "Conferences, product launches, award nights and gala dinners, with fast turnaround for press and social — plus team portraits and headshots.",
    points: ["Conferences & launches", "Award nights & galas", "Headshots & brand films"],
    image: asset("/images/services/decor-styling.jpg"),
    alt: "A candlelit reception table with white flowers and a silver candelabra",
  },
  {
    title: "Films",
    body: "Feature films, teasers and same-day edits with real voices and music; vertical cuts for social and drone where it's allowed.",
    points: ["Feature film & teaser", "Same-day edits", "Drone & 4K"],
    image: asset("/images/gallery/udaipur-ceremony.jpg"),
    alt: "A ceremony under a floral mandap in a candlelit ballroom",
  },
  {
    title: "Albums & galleries",
    body: "Private online galleries your guests can download from, and heirloom albums and prints made to last.",
    points: ["Online galleries", "Heirloom albums", "Fine-art prints"],
    image: asset("/images/services/full-planning.jpg"),
    alt: "A notebook and laptop on a desk",
  },
] as const;

export const experiences = {
  indian: [
    { name: "Mehndi", note: "Henna, folk songs and a courtyard full of colour.", image: asset("/images/experiences/mehndi.jpg"), alt: "A hand with intricate henna and red nails" },
    { name: "Sangeet", note: "Choreographed chaos, live music and the family dance-off.", image: asset("/images/experiences/sangeet.jpg"), alt: "Two women dancing in traditional dress" },
    { name: "Haldi", note: "Turmeric, laughter and marigold showers at sunrise.", image: asset("/images/experiences/haldi.jpg"), alt: "A bride in yellow beside marigold garlands" },
    { name: "Ceremony & Reception", note: "Sacred rituals under the mandap, then a night to remember.", image: asset("/images/experiences/ceremony.jpg"), alt: "A couple exchanging rings under a floral canopy" },
  ],
  australian: [
    { name: "Garden", note: "Wildflowers, long tables and dappled afternoon light.", image: asset("/images/experiences/garden.jpg"), alt: "A garden path under arches of pink roses" },
    { name: "Beach", note: "Barefoot vows on the coast as the sun goes gold.", image: asset("/images/experiences/beach.jpg"), alt: "A floral altar on the sand facing the sea" },
    { name: "Vineyard", note: "Rolling vines, rustic arches and dinner under festoon lights.", image: asset("/images/experiences/vineyard.jpg"), alt: "A long table set among the vines" },
  ],
};

export type GalleryItem = {
  title: string;
  place: string;
  tone: "peach" | "blush" | "sage" | "lavender" | "gold";
  ratio: number; // height / width, drives the masonry layout
  video?: string; // short muted clip, played on hover (streamed only when needed)
  poster?: string; // photo (served as AVIF/WebP by next/image)
  alt?: string;
};

/*
 * PLACEHOLDER CONTENT — the photos are free-licence Unsplash stand-ins and the couple names are invented.
 * Before launch, replace them with the client's own weddings (same file names, or update the paths here):
 * presenting stock photos as "real weddings" would mislead couples.
 */
export const gallery: GalleryItem[] = [
  { title: "Ananya & Josh", place: "Kumarakom · Fusion", tone: "peach", ratio: 0.78, poster: asset("/images/gallery/kumarakom-fusion.jpg"), alt: "A couple seated under a pink floral mandap by the water" },
  { title: "Meera & Arjun", place: "Jaipur · Sangeet", tone: "blush", ratio: 1.4, poster: asset("/images/gallery/jaipur-sangeet.jpg"), alt: "A groom in a red turban kissing his bride's forehead" },
  { title: "Priya & Liam", place: "Byron Bay · Beach", tone: "sage", ratio: 1.4, poster: asset("/images/gallery/byron-bay-beach.jpg"), alt: "A bride with a long veil and her groom on a pebbled beach" },
  { title: "Sara & Rohan", place: "Kochi · Haldi", tone: "gold", ratio: 1.35, poster: asset("/images/gallery/kochi-haldi.jpg"), alt: "A bride laughing as turmeric water is poured over her" },
  { title: "Isha & Tom", place: "Yarra Valley · Vineyard", tone: "lavender", ratio: 0.75, poster: asset("/images/gallery/yarra-valley-vineyard.jpg"), alt: "A couple walking hand in hand between rows of vines" },
  { title: "Nila & Dev", place: "Udaipur · Ceremony", tone: "peach", ratio: 0.8, poster: asset("/images/gallery/udaipur-ceremony.jpg"), alt: "A ceremony under a floral mandap in a candlelit ballroom" },
  { title: "Aditi & Sam", place: "Hunter Valley · Garden", tone: "sage", ratio: 0.85, poster: asset("/images/gallery/hunter-valley-garden.jpg"), alt: "A bride and groom walking down a garden path" },
  { title: "Kavya & Ben", place: "Goa · Mehndi", tone: "blush", ratio: 1.35, poster: asset("/images/gallery/goa-mehndi.jpg"), alt: "A bride in red with gold jewellery and henna" },
];

// PLACEHOLDER testimonials — replace with real couples' words (with their permission) before launch.
export const testimonials = [
  {
    couple: "Ananya & Josh",
    where: "Fusion wedding, Kumarakom",
    quote:
      "Half our guests flew in from Sydney, half drove in from Kochi. Somehow it felt like one family by the Sangeet. They listened to every tiny detail.",
    tone: "peach",
    image: asset("/images/stories/ananya-josh.jpg"),
  },
  {
    couple: "Isha & Tom",
    where: "Vineyard wedding, Yarra Valley",
    quote:
      "We wanted marigolds and eucalyptus in the same arch. Everyone said it would clash. It was the most photographed thing of the day.",
    tone: "sage",
    image: asset("/images/stories/isha-tom.jpg"),
  },
  {
    couple: "Meera & Arjun",
    where: "Five-day celebration, Jaipur",
    quote:
      "Five events, four hundred guests, zero meltdowns — at least none of ours. Our parents still talk about the Haldi.",
    tone: "blush",
    image: asset("/images/stories/meera-arjun.jpg"),
  },
  {
    couple: "Northwind Group",
    where: "Annual awards night, Melbourne",
    quote:
      "Three hundred guests, forty award winners, photos on our socials before dessert. They were invisible all night and everywhere that mattered.",
    tone: "gold",
    image: asset("/images/services/decor-styling.jpg"),
  },
] as const;

/** The occasions we photograph and film, grouped for the "every occasion" section. */
export const occasions = [
  {
    title: "Weddings",
    items: [
      { name: "Haldi & mehndi", note: "Turmeric, henna and the family in full colour.", image: asset("/images/experiences/haldi.jpg"), alt: "A bride in yellow beside marigold garlands" },
      { name: "Ceremony", note: "Every ritual under the mandap, chuppah or arch.", image: asset("/images/experiences/ceremony.jpg"), alt: "A couple exchanging rings under a floral canopy" },
      { name: "Reception", note: "Entrances, speeches and the dance floor.", image: asset("/images/gallery/udaipur-ceremony.jpg"), alt: "A ceremony under a floral mandap in a candlelit ballroom" },
    ],
  },
  {
    title: "Functions",
    items: [
      { name: "Engagements", note: "The ring, the families, the first portraits together.", image: asset("/images/stories/isha-tom.jpg"), alt: "A couple smiling together" },
      { name: "Sangeet & parties", note: "Music, choreography and the family dance-off.", image: asset("/images/experiences/sangeet.jpg"), alt: "Two women dancing in traditional dress" },
      { name: "Birthdays & anniversaries", note: "Milestones for every generation.", image: asset("/images/experiences/garden.jpg"), alt: "A garden path under arches of pink roses" },
    ],
  },
  {
    title: "Corporate",
    items: [
      { name: "Conferences & launches", note: "Keynotes, panels and the product moment.", image: asset("/images/services/full-planning.jpg"), alt: "A notebook and laptop on a desk" },
      { name: "Award nights & galas", note: "Winners, stage and room — delivered same night.", image: asset("/images/services/decor-styling.jpg"), alt: "A candlelit reception table with white flowers and a silver candelabra" },
      { name: "Headshots & brand films", note: "Your people and story, in your brand's light.", image: asset("/images/services/destination.jpg"), alt: "Two people walking across hills at sunset" },
    ],
  },
] as const;

export const process = [
  { step: "Enquire", body: "Tell us the date, the place and the kind of day it is. We reply within one working day." },
  { step: "Plan", body: "A call to plan the shot list, the timeline and the moments that matter most to you." },
  { step: "Shoot", body: "We arrive early, stay out of the way and catch the day as it happens — every ritual, every speech." },
  { step: "Deliver", body: "Preview images in 48 hours, the full gallery in three weeks, films in six to eight." },
] as const;
