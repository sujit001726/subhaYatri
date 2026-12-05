# DESIGN.md — SubhaYatri

## 1. What this is
Product: SubhaYatri
One sentence: Plan and book Nepal treks with verified guides, held payments and live trail safety.
Who visits it: foreign trekkers planning Nepal (laptop + phone) and Nepali domestic travellers on mid-range Android.
What they must do: start a trek plan, or find a verified guide.

## 2. Feeling
Three adjectives: hushed, assured, alpine.
Not this: generic OTA sites (Booking.com-style blue), template "travel agency" themes with beige and gold.
Closer to this: White Desert (restraint, photography-led), Au Club Alpin (monochrome + big imagery).

## 3. Typography
Display / headings: Clash Grotesk (Fontshare) 500, tight tracking (-0.04em). No serif, no italic emphasis words.
Body / UI: Switzer (Fontshare) 400/500.
Scale: 13 / 15 / 17 / 22 / 32 / 48 / 72 / 112 (fluid with clamp).
Rules: no Inter/Roboto/Open Sans/system-ui display. Body measure max 65ch.

## 4. Colour (cool, no beige, no yellow)
Dominant: Night `#0D1412` (deep pine-black)
Surface: Snow `#EEF1EE` (cool white)
Ink: `#101816`
Muted: Mist `#7D8B86`
Accent: Rhododendron `#C8362B` — Nepal's national flower. Primary CTA, SOS, altitude danger, Trust highlights only.
Semantic: success `#2F7D5B`, warning `#B8642A`, error `#C8362B`
Rules: no default Tailwind colours, no gradients except photo scrims, one accent.

## 5. Layout
Grid: 12-col, 1320px max, 24px gutter (16px on mobile).
Spacing: 4 / 8 / 12 / 16 / 24 / 40 / 64 / 104 / 160.
Radius: 20px cards, 999px pills.
Shadow: none on light; depth via photography, borders `rgba(…,.12)` and glass on dark.
Rhythm: light centred hero (search tabs, photo grows from zero to full screen with a glass caption bar) → word-reveal statement → horizontal trek gallery → packages slider (active card + peeking cards, end card, arrows, counter) → hotels filter + featured wide card + compact row cards → stacking cards → review marquee → image CTA → wordmark footer. No sticky-split (fixed text + scrolling list) sections. All headings in Title Case.

## 6. Motion
Smooth scroll: Lenis. Scroll motion: GSAP ScrollTrigger.
Signature moment: hero photo frame expands to full screen on scroll, then the next section slides over it.
Supporting: horizontal trek gallery, word-by-word statement, stacking process cards, review marquee.
Everything else: quiet fade/rise once. Transform + opacity only, 150–400ms UI, custom ease.
Reduced motion: no Lenis, no pins, no scrub; horizontal gallery becomes native swipe.
Mobile: no pinned horizontal (native scroll-snap), no parallax.

## 7. Imagery
Real Nepal photography (Unsplash/Pexels, credited in public/images/CREDITS.txt). No illustrations, no stock people grinning at laptops. Alt text describes place + what is seen.

## 8. Voice
Professional and precise. No casual or cute phrasing. Numbers over adjectives.
