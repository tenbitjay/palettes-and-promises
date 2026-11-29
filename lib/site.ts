// Central content + contact config. Replace placeholders with the client's real details.
export const site = {
  name: "Palettes & Promises",
  tagline: "Every moment, made yours.",
  description:
    "Wedding planning, décor and destination celebrations across India and Australia — traditional, modern and fusion weddings, made personal.",
  // TODO: replace with the client's real business numbers / email before launch.
  phone: "+91 00000 00000",
  phoneHref: "tel:+910000000000",
  whatsappHref: "https://wa.me/910000000000?text=Hi%20Palettes%20%26%20Promises%2C%20we%27d%20love%20to%20plan%20our%20wedding",
  email: "hello@example.com",
  locations: ["Kochi, India", "Melbourne, Australia"],
};

export const services = [
  {
    title: "Full Planning",
    body: "From the first idea to the last dance — budgets, vendors, timelines and every family conversation in between.",
    icon: "compass",
  },
  {
    title: "Décor & Styling",
    body: "Marigold mandaps, eucalyptus arches and everything in between, designed around your story and palette.",
    icon: "flower",
  },
  {
    title: "Venue Sourcing",
    body: "Heritage palaces, backwater resorts, coastal cliffs and Yarra Valley vineyards — shortlisted, visited, negotiated.",
    icon: "pin",
  },
  {
    title: "Photography & Film",
    body: "Storytelling photographers and filmmakers who catch the glances, not just the poses.",
    icon: "camera",
  },
  {
    title: "Destination Weddings",
    body: "Guest travel, stays, permits and multi-day itineraries handled end to end, in either hemisphere.",
    icon: "plane",
  },
] as const;

export const experiences = {
  indian: [
    { name: "Mehndi", note: "Henna, folk songs and a courtyard full of colour." },
    { name: "Sangeet", note: "Choreographed chaos, live music and the family dance-off." },
    { name: "Haldi", note: "Turmeric, laughter and marigold showers at sunrise." },
    { name: "Ceremony & Reception", note: "Sacred rituals under the mandap, then a night to remember." },
  ],
  australian: [
    { name: "Garden", note: "Wildflowers, long tables and dappled afternoon light." },
    { name: "Beach", note: "Barefoot vows on the coast as the sun goes gold." },
    { name: "Vineyard", note: "Rolling vines, rustic arches and dinner under festoon lights." },
  ],
};

export type GalleryItem = {
  title: string;
  place: string;
  tone: "peach" | "blush" | "sage" | "lavender" | "gold";
  ratio: number; // height / width, drives the masonry layout
  video?: string; // short muted clip, played on hover (streamed only when needed)
  poster?: string; // AVIF/WebP still
};

// Placeholder entries — swap in real wedding photos/clips (AVIF/WebP + short MP4/WebM).
export const gallery: GalleryItem[] = [
  { title: "Ananya & Josh", place: "Kumarakom · Fusion", tone: "peach", ratio: 1.3 },
  { title: "Meera & Arjun", place: "Jaipur · Sangeet", tone: "blush", ratio: 0.8 },
  { title: "Priya & Liam", place: "Byron Bay · Beach", tone: "sage", ratio: 1.1 },
  { title: "Sara & Rohan", place: "Kochi · Haldi", tone: "gold", ratio: 1.45 },
  { title: "Isha & Tom", place: "Yarra Valley · Vineyard", tone: "lavender", ratio: 0.95 },
  { title: "Nila & Dev", place: "Udaipur · Ceremony", tone: "peach", ratio: 1.2 },
  { title: "Aditi & Sam", place: "Hunter Valley · Garden", tone: "sage", ratio: 0.85 },
  { title: "Kavya & Ben", place: "Goa · Mehndi", tone: "blush", ratio: 1.35 },
];

export const testimonials = [
  {
    couple: "Ananya & Josh",
    where: "Fusion wedding, Kumarakom",
    quote:
      "Half our guests flew in from Sydney, half drove in from Kochi. Somehow it felt like one family by the Sangeet. They listened to every tiny detail.",
    tone: "peach",
  },
  {
    couple: "Isha & Tom",
    where: "Vineyard wedding, Yarra Valley",
    quote:
      "We wanted marigolds and eucalyptus in the same arch. Everyone said it would clash. It was the most photographed thing of the day.",
    tone: "sage",
  },
  {
    couple: "Meera & Arjun",
    where: "Five-day celebration, Jaipur",
    quote:
      "Five events, four hundred guests, zero meltdowns — at least none of ours. Our parents still talk about the Haldi.",
    tone: "blush",
  },
] as const;

export const process = [
  { step: "Dream", body: "A long, unhurried conversation about you — your families, your rituals, your non-negotiables." },
  { step: "Design", body: "Mood boards, palettes, venues and a budget you can actually read, refined together." },
  { step: "Celebrate", body: "Our team runs the day so you can live it. Every cue, every vendor, every candle." },
  { step: "Treasure", body: "Photos, film and an heirloom album — the moment, kept." },
] as const;
