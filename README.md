# Palettes & Promises — wedding website

*Every moment, made yours.* Next.js (static generation) + React Three Fiber + GSAP ScrollTrigger.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build (pages are statically generated)
```

Copy `.env.example` → `.env.local` and fill in keys (never commit them).

## Structure

| Path | What |
| --- | --- |
| `components/story/ScrollStory.tsx` | Hero orchestrator: picks 3D / 2D / static mode, GSAP scroll → progress, chapter copy, shutter + polaroid |
| `components/story/Scene.tsx` | R3F scene: marigold bud → bloom → two petal streams → mandap + eucalyptus arch → union. 100% procedural (0 KB of model files) |
| `components/story/MarigoldSVG.tsx` | Instant SVG poster, 2D fallback art, mandala ornaments |
| `components/Sections.tsx` | Header, Services, Signature Experiences, Testimonials, Process, Footer |
| `components/Gallery.tsx` | Polaroid masonry wall; hover/focus streams a clip only on demand |
| `components/Enquiry.tsx` | "Your Turn" petal ring + enquiry form, Turnstile, WhatsApp/call |
| `app/api/enquiry/route.ts` | Server-side validation, honeypot, rate limit, Turnstile verify, webhook delivery |
| `lib/site.ts` | **All copy, contact details and gallery entries — edit here** |
| `next.config.ts` | CSP, HSTS and other security headers |

## Site structure

- **Home** — `components/hero/`: a pastel sky, the name sliding by in giant letters and a 3D rose bouquet
  (petals shaped in a shader, no image assets) that grows into view and blooms on scroll. Then a white panel with a
  curved top rises over it (`HomeSections.tsx → Intro`), films, services, selected weddings, testimonials and the
  enquiry form.
- **/couples** — every couple as a photo floating round a centred title; each opens into
- **/couples/[slug]** — the couple's personal gallery: cover held full screen while their story slides by, then
  their photos. Couples are generated from `lib/couples.ts`.
- **/gallery** — photos turning on two wheels as you scroll.

Design references: savvia.es, vansitaaddanki.com, telhaclarke.com.au, carterogunsola.com (layout ideas only).

## Third-party assets & credits

- Opening screen ("down the aisle"): the veil, heart window, petals and leaf frame are all drawn in code
  (`components/hero/AisleVeil.tsx`, `ForestFrame.tsx`). The aisle photo is "Heart-shaped floral archway over a garden
  path" from Unsplash (https://unsplash.com/photos/rfsY03Stekw, Unsplash License), saved as
  `public/images/experiences/heart-arches*.jpg`.

### Placeholder photography (replace before launch)

`public/images/**` are free stand-ins from [Unsplash](https://unsplash.com/license) (Unsplash License — free for
commercial use, no attribution required). The gallery couple names and the testimonials are invented too.
**Replace them with the client's own weddings and real couples' words (with permission) before launch** —
same file names, or update the paths in `lib/site.ts`. Source photo IDs (images.unsplash.com):

| File | Unsplash photo |
| --- | --- |
| gallery/kumarakom-fusion | photo-1587271636175-90d58cdad458 |
| gallery/jaipur-sangeet | photo-1599462616558-2b75fd26a283 |
| gallery/byron-bay-beach | photo-1537633552985-df8429e8048b |
| gallery/kochi-haldi | photo-1681717166573-f71589207785 |
| gallery/yarra-valley-vineyard | photo-1596287452759-7c86e9afc617 |
| gallery/udaipur-ceremony | photo-1587271407850-8d438ca9fdf2 |
| gallery/hunter-valley-garden | photo-1722805740177-04256b6517f2 |
| gallery/goa-mehndi | photo-1610173827043-9db50e0d8ef9 |
| services/full-planning | photo-1513128034602-7814ccaddd4e |
| services/decor-styling | photo-1769812343353-ae6ca1250bc2 |
| services/venue-sourcing | photo-1670529776180-60e4132ab90c |
| services/photography-film | photo-1519741497674-611481863552 |
| services/destination | photo-1532712938310-34cb3982ef74 |
| experiences/mehndi | photo-1764640848891-9b23d3632ccf |
| experiences/sangeet | photo-1645264090488-a019de493023 |
| experiences/haldi | photo-1681717075175-19feb7a6f664 |
| experiences/ceremony | photo-1727430256509-0f897d6f4765 |
| experiences/garden | photo-1781438150201-50aae7557825 |
| experiences/beach | photo-1783818412292-26eb22ed87ca |
| experiences/vineyard | photo-1598284443743-a2ff1915f9e3 |
| stories/ananya-josh | photo-1621801306185-8c0ccf9c8eb8 |
| stories/isha-tom | photo-1515934751635-c81c6bc9a2d8 |
| stories/meera-arjun | photo-1542042161784-26ab9e041e89 |

Note: on this development PC, Windows Application Control blocks `sharp` (Next.js's image optimiser), so
local previews serve the original JPEGs. On the host (e.g. Vercel) images are served as AVIF/WebP automatically.

## Performance strategy

- SVG poster renders server-side and paints immediately; three.js loads on `requestIdleCallback` and fades in.
- 2D fallback on low-power devices / no WebGL / Save-Data; fully static story for `prefers-reduced-motion`.
- Canvas stops rendering when the hero is off-screen; time-based motion freezes after the capture.

## Before launch (TODO)

- [ ] Real phone / WhatsApp / email in `lib/site.ts`
- [ ] Real gallery photos (AVIF/WebP in `public/gallery/`) and short muted clips (`video` field)
- [ ] Couple portraits for testimonials
- [ ] Turnstile keys + `ENQUIRY_WEBHOOK_URL` (CRM / email) in the hosting environment
- [ ] Shared rate-limit store or Cloudflare WAF rate-limit rule (the in-memory limiter is per-instance)
- [ ] Legal review of `/privacy`; add Terms / Refund / Cancellation pages
- [ ] Deploy to Vercel behind Cloudflare (WAF + DDoS), uptime monitoring, backups
- [ ] Lighthouse pass on the deployed URL (target 90+, LCP < 2.5 s, CLS ≈ 0)
