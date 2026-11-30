# Palettes & Promises — wedding website

*Every moment, made yours.* Wedding photography and wedding films only. Next.js (static generation) + React.
Pure white, an elegant serif (Cormorant) for headings, wide-spaced capitals (Montserrat) for the name after the
studio's own logo, its magenta and gold, and its own films.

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
| `app/page.tsx` | Home: opening, statement, the story, real weddings — nothing more |
| `components/home/Opening.tsx` | The opening in silver foil: the name cut out of hammered silver (SVG mask) with raised 3D letters over the reel; the light follows scroll, mouse, finger and Android tilt; chrome colours bloom as the scroll flies into the "&". Tweak `CONFIG` at the top |
| `components/SmoothScroll.tsx` | Lenis smooth scrolling on GSAP's ticker (off under reduced motion) |
| `components/home/Story.tsx` | A wedding day in seven moments: each clip full screen as you scroll, the words over it on a dark gradient |
| `components/home/Statement.tsx` | One sentence whose words brighten as you scroll through it |
| `components/Sections.tsx` | The top bar (just the name, hidden on the opening) and the footer (all the links) |
| `app/api/enquiry/route.ts` | Enquiry endpoint (validation, honeypot, rate limit, Turnstile) — kept, though no form on the site uses it now |
| `lib/site.ts` | **The studio's name, contact details and locations — edit here** |
| `public/film/` + `scripts/cut-clips.py` | Web clips cut from the studio's showreel (the 4K original stays in `ref/`, never committed) |
| `public/film/phone/` + `scripts/cut-phone-clips.py` | Portrait phone cuts of the same clips from the 4K original, each shot framed on its subject (served to phones held upright via `<source media>`) |
| `next.config.ts` | CSP, HSTS and other security headers |

## Site structure

- **Home** — the opening, one sentence, and the story of a wedding day in the studio's own clips.
- **/privacy** — the privacy policy.

The weddings and galleries will come from the studio's own wedding tool, once it is connected.

### Films

`public/film/*.mp4` are short, silent clips cut from the studio's own showreel (*Weddings Showreel*, supplied by the
client), cropped to 2.22:1, slowed and re-encoded as H.264. Re-cut them with `python scripts/cut-clips.py` (needs
ffmpeg); the 4K source stays in `ref/` and is never committed.

Note: on this development PC, Windows Application Control blocks `sharp` (Next.js's image optimiser), so
local previews serve the original JPEGs. On the host (e.g. Vercel) images are served as AVIF/WebP automatically.

## Performance and accessibility

- No WebGL or animation libraries: the motion is CSS driven by one small scroll hook (`lib/useScrollProgress.ts`)
  that only runs while its section is on screen.
- `prefers-reduced-motion`: the photograph, the statement and the reveals are simply shown, still.
- Text and links meet WCAG AA contrast; every control is at least 44px tall on touch screens.

## Before launch (TODO)

- [ ] Real phone / WhatsApp / email in `lib/site.ts`
- [ ] Connect the studio's wedding tool for the weddings and galleries
- [ ] Couple portraits for testimonials
- [ ] Turnstile keys + `ENQUIRY_WEBHOOK_URL` (CRM / email) in the hosting environment
- [ ] Shared rate-limit store or Cloudflare WAF rate-limit rule (the in-memory limiter is per-instance)
- [ ] Legal review of `/privacy`; add Terms / Refund / Cancellation pages
- [ ] Deploy to Vercel behind Cloudflare (WAF + DDoS), uptime monitoring, backups
- [ ] Lighthouse pass on the deployed URL (target 90+, LCP < 2.5 s, CLS ≈ 0)
