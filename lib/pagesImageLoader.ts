/**
 * Image loader for the static GitHub Pages build (no image optimiser there).
 * Every photo in public/images has a 640px copy beside it (name-640.jpg); small slots and phones get that,
 * larger screens the full 1400px original. The browser picks from the srcset next/image builds with this.
 */
export default function pagesImageLoader({ src, width }: { src: string; width: number }) {
  if (width <= 828 && /\.jpg$/.test(src) && !src.endsWith("-640.jpg")) return src.replace(/\.jpg$/, "-640.jpg");
  return src;
}
