# Landing page production notes

## Direction

A digital agriculture project for Myanmar's farmers, agricultural shops and department staff. Retain the existing full-colour logo. Pair warm ivory, deep field green, young leaf and harvest gold with Manrope, Noto Sans Myanmar and a restrained Georgia italic. The supplied Burmese motto is reproduced verbatim as HTML with a drawn SVG underline.

## Files and editing

- `src/lib/landing-content.ts`: complete English and Burmese copy, motto, chapters and feature summaries. The header language switch uses the existing saved workspace preference.
- `src/components/landing/landing-page.tsx`: semantic page, original SVG illustrations and scroll controller.
- `src/components/landing/landing.module.css`: responsive composition and motion.
- `public/landing/tokens.css`: shared design tokens used by the site and HTML style tile.
- `/landing/style-tile.html`: editable HTML/CSS design board.
- `/landing/growing-leaf.svg`: original editable vector illustration master.
- `/logo.png`: unchanged existing project logo. No SVG logo master was supplied or fabricated.
- `/fields.jpg`: pre-existing project photograph. Its original provenance/location is not documented in the repository. The page does not claim it depicts a specific farm or region.

The home page presents public project information. Every login action links to the existing `/login` route. It does not auto-redirect signed-in or signed-out visitors into a dashboard. No new forms, claims about adoption, or invented testimonials are included.

## Scroll story

The hero flows normally. The narrative region is one sticky stage with 3.5 viewport heights of active desktop scroll travel plus one viewport for the visible stage. On mobile it uses 3.3 viewports of active travel. The field exits at progress .12–.22, the travelling seed is isolated until the leaf begins to enter at .32, crop insight copy holds from .35–.71, and the community enters at .72–.83 with copy through the final hold. The seed is positioned along one continuous SVG path, sampled from native scroll position; no wheel interception or smooth-scroll library is used. ResizeObserver remeasures the active region. Updates are limited to one animation frame per scroll event batch, with no continuously running JavaScript loop.

`prefers-reduced-motion`, short viewports and the Reduce motion control switch to flowing readable chapters and a still vector. Without JavaScript, the semantic chapters render in order. Inactive animated chapters use `inert` and `aria-hidden`. A Skip story link moves to the feature summary.

## Media provider status

Higgsfield image/video tools were not callable in this conversation when production started. No other generation provider was used. The current artwork is authored SVG code and the project's existing assets, not generated footage. There are no video jobs, original clips, frame sequences or frame manifests to claim. Higgsfield footage remains dependent on enabling its MCP tools.

Proposed generation brief, when available: a single rice seed lifts from a quiet sunlit field, travels alone across an uncluttered ivory composition, becomes the focal point of a close leaf inspection, then moves into a restrained three-way community composition. Preserve scale and direction across transitions; leave the left half calm for live HTML text; no baked text, logos or interface labels. Inspect the live model schema before choosing duration, resolution or reference parameters.

Hero motion includes a short headline reveal, swaying vector rice, a continuous seed orbit using CSS motion paths, a slowly moving photograph and a drawn motto underline. The hero has a pause control, with a second reduced-motion control in the footer. Both languages retain the exact Burmese motto.

## Verification

- Production build and TypeScript checks passed.
- One headless Chromium browser verified both languages at 1440×900, 1024×768, 768×1024 and 390×844, without horizontal overflow.
- Checked the animated hero seed at different times, pause/resume, five native forward/reverse scroll beats, the isolated travelling-seed beat, reduced-motion content visibility and the actual Login navigation. No browser runtime exceptions occurred.
- Captured English/Burmese hero screenshots, field/transition/leaf/community stages and a reduced-motion view in the local review artifacts.
- The design skill's generic layout checker assumes its `.wrap` starter structure and stopped on this custom CSS module composition. Its result is not a visual pass. The independent headless checks above verified the actual implementation.
- No Higgsfield footage or video seam checks were performed because the provider tools were unavailable.

The standalone style tile includes local OFL font files and their licenses; it uses the same colour tokens as the actual page.

Performance check after font optimization: 4 font files, about 124 KiB of fonts, about 484 KiB total desktop transfer and 371 KiB mobile transfer in the local Chromium run. Observed layout shift was 0.008 desktop / 0.005 mobile, with no broken requests and no WebGL contexts. No performance budget failures remained. Warnings were the shared application JavaScript parse size and the checker not recognising the reserved dimensions of a Next Image `fill` image. These are local single-run measurements, not field performance or FPS guarantees.
