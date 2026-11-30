import { asset } from "./asset";
export { absUrl, SITE_ORIGIN } from "./asset";


// Central content + contact config. Replace placeholders with the client's real details.
export const site = {
  name: "Palettes & Promises",
  tagline: "Every moment, made yours.",
  description:
    "Wedding photography and wedding films — every ritual, every vow, every dance, told as a story you can watch again.",
  // TODO: replace with the client's real business numbers / email before launch.
  phone: "+91 00000 00000",
  phoneHref: "tel:+910000000000",
  whatsappHref: "https://wa.me/910000000000?text=Hi%20Palettes%20%26%20Promises%2C%20we%27d%20love%20to%20book%20a%20shoot",
  email: "hello@example.com",
  locations: ["Kochi, India", "Melbourne, Australia"],
  /** the picture shown when the site is shared (WhatsApp, Instagram, iMessage…) */
  shareImage: asset("/film/share.jpg"),
};
