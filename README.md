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
