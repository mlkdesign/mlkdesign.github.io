# Upwork commercial portfolio

Implemented against the accepted TV/robot design at `9a44d7c` (3 December 2026). Only the Upwork edition and its build tools are changed. The personal/studio source pages, shared scene, model, materials, game, sound behavior, preloader and client demos remain unchanged.

## Build and configuration

Run `python3 tools/upwork/build.py` from the repository root. Do not edit generated files under `upwork/` directly.

- `marketing.json`: one verified Upwork profile URL, EN/UK copy, default order, project categories and role/status labels, five specializations, service priorities, case details, testimonials, availability, showreel and analytics event names.
- `marketing.py`: extends the existing contact-free generator; reuses page sections, card geometry, services, locale setters, case shell and button text animation.
- `portfolio.js` / `portfolio.css`: small Upwork-only interactions and styling, copied into `upwork/` by the builder.
- `upwork/portfolio-config.js`: generated configuration module.
- `upwork/tv-hero.js`: generated adapter of the accepted TV controller. It shares the original scene/model/game modules, starts in Projects on every visit, labels its contact action Upwork, and emits interaction events.
- `upwork/Jack-Milka-CV.pdf`: English CV with the old email, messengers, phone and personal LinkedIn removed. Its professional content and layout are preserved. Portfolio/profile links lead to the Upwork edition or verified Upwork profile. The Ukrainian PDF was checked and already contains no direct contacts.

The builder also accommodates the newer TV-social markup so regenerating Upwork cannot reintroduce personal contact tiles. Rebuilds are repeatable.

## Delivered behavior

- White monochrome Upwork CTA in the header, hero, after projects/services and at case/landing endings; compact icon + Upwork in mobile headers. CV is secondary in About / Experience only.
- Hero positioning and customer-oriented services in EN/UK; existing language preference/reload mechanism remains responsible for locale changes.
- Section order: Hero, Selected Projects, How I Can Help, More Than Just Design, hidden testimonials, From Idea to Launch, About / Experience, Awards, existing pixel/robot scene, final CTA / legal footer.
- Multi-category filters preserve native horizontal scrolling and card proportions, use a short reduced-motion-aware transition, reset rail bounds, update arrow controls and announce the project count.
- `?type=saas`, `mobile`, `web`, `igaming`, `design` set headline, description, order, initial filter and service priority. Unknown/missing values use the general version. The query survives language changes. Visitors can always select All or another filter.
- Existing project materials remain intact. SCRIDE, Banana Padel and MR.BONE add evidenced challenge, contribution, features and outcome details. No business KPIs or timelines are invented. MR.BONE remains a Concept.
- Microsoft Clarity uses the existing single project. Events cover Upwork CTAs, project and live-product links, filters, CV, language, Projects/Game, final CTA visibility and optional showreel. Tags contain portfolio type, locale, CTA location, category, referrer hostname and restricted short UTM identifiers, not client input or full referrer URLs. API: [Microsoft Clarity client API](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-api).

## Content intentionally not published yet

- `testimonials: []`: add real, approved bilingual quotes and attribution (optional `sourceUrl`, `sourceLabel`, authorized `photo`). The reusable section stays hidden until populated.
- `showreel: null`: set `{ "url": "…", "poster": "…" }` when the real 30–40 second film exists. The trigger is hidden meanwhile. Video loads on opening, has native controls/fullscreen, no autoplay, Escape/close/backdrop handling and pauses on closing.
- `available: false`: enable only when availability is current.
- Additional precise personal/team responsibility details, timelines or business results can be added when confirmed; they are not fabricated.

## Validation

```sh
node tools/upwork/test_marketing.mjs
python3 tools/upwork/test_marketing.py # lxml + pypdf
```

Tests cover all five specializations and both locales, default/unknown fallbacks, service priorities, section order, CTA URL/target/rel, hidden unprovided content, one Clarity loader per page, contact-free CV text/annotations, repeatable output and unchanged shared source files. JavaScript syntax checks also pass.

Browser checks: accepted 3D composition and preloader; filters; specialization + language persistence; service order; EN/UK; 320/390 px mobile, 1024 px tablet and desktop widths; compact header and mobile menu; priority cases/store links; no horizontal page overflow or console errors; Game intro/countdown/running and Projects restored after reload. The CV's first page was rendered and reviewed after contact removal.

`sanitize_cv.py` is an optional PyMuPDF helper for the legacy English contact panel. It is idempotent and only writes the Upwork PDF; run it if that legacy file is reintroduced. Bump `CV_VERSION` on subsequent CV changes.

## Refinement — 4 December 2026

The later review supersedes the original marketing layout: Hero → Projects → About → combined More Than Just Design / How I Can Help → My Skills → Experience → Awards → closing footer. From Idea to Launch and category tabs are removed. URL specialization still changes positioning and priorities, but every project remains visible.

Removed resume buttons, post-project/service CTAs, supplementary service copy, project status third lines, extra case sections and footer paragraphs. Case summaries now carry the scope in a concise main paragraph. Case actions remain on one horizontal row, the floating offer uses the short original invitation with equal-height buttons, and every footer contains just its heading CTA, profile button and legal links. Skills have expanded descriptions and 9–10 localized chips per card. Benefit and skill headings reuse the existing text hover/reveal animation; benefit numbering is [ 01 ].
