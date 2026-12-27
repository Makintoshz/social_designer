# Design DNA — every design a new idea

**Why this exists.** The weakest library designs all came from one skeleton: headline top-right, one photo
or object in the middle, a footer, and a vague two-word slogan («للضوء لغة.», «حضور.»), refilled again and
again with a new photo, colour or slogan. Moving, mirroring or recolouring the parts does not make a new
design; a new **job** and a new **skeleton** do.

## The six axes

Write `dna: {job, archetype, hero, type, colour, device}` in every template, with values in short English
kebab-case from the lists below. It is your plan made visible. Use a new kebab-case value only when nothing
listed fits.

| Axis | Question it answers |
|---|---|
| `job` | What does this post do for the business? The strongest source of difference. |
| `archetype` | What is the composition skeleton? |
| `hero` | What is the main visual? |
| `type` | How is the typography treated? |
| `colour` | What is the colour strategy? |
| `device` | Which signature graphic element carries it? |

## Guidelines for planning a batch

1. **Within a section,** each design in a batch has its own `job`.
2. **Across the whole batch** (all six sections), each design has its own `archetype`. The library shows the
   sections side by side, so 24 designs need 24 skeletons.
3. **Fresh material:** each design gets its own image and its own headline (the law section's placeholder
   portrait and the logos may appear in many).
4. **Mix within each section:** at least one design whose hero is not a photo, and at least one dark and one light.

**A new design** does its own job on its own skeleton. Moving, mirroring, recolouring or re-cropping the parts,
or putting another photo or other words into the same skeleton, keeps it the same design.

## Values

**job** — `offer` · `price-list` · `service-launch` · `announcement` · `news-headline` · `event-invite` ·
`countdown` · `tips-list` · `how-to-steps` · `checklist` · `myth-vs-fact` · `faq` · `quote` · `testimonial` ·
`before-after` · `stats` · `comparison` · `behind-the-scenes` · `person-intro` · `booking-cta` · `hours-location` ·
`hiring` · `greeting` · `poll-question` · `feature-spotlight` · `app-feature` · `glossary-term` · `milestone` ·
`giveaway` · `carousel-cover`

**archetype** — `full-bleed-band` (photo fills, text on a solid band) · `split-vertical` · `split-horizontal` ·
`frame-mat` · `type-poster` (type only) · `giant-number` · `grid-collage` (3–6 tiles) · `polaroid-scrapbook` ·
`cutout-breakout` (subject breaks the frame) · `shape-mask` (arch / circle / blob) · `card-stack` · `ticket-coupon` ·
`receipt` · `phone-mockup` · `infographic-list` · `timeline-path` · `before-after-split` · `chat-bubbles` ·
`magazine-cover` · `breaking-ticker` · `calendar-block` · `map-route` · `product-pedestal` · `flat-lay` ·
`pattern-tile` · `diagonal-slab` · `radial-centre` · `isometric-scene` · `quote-marks` · `price-tag` ·
`seal-certificate` · `postcard-stamp` · `signboard` · `menu-board` · `bento-grid` · `zigzag-steps`

**hero** — `photo` (`photos/kuwait-city-night.jpg`, or one the user gave for this batch) · `generated-photo` (new, in `assets/<key>/`) · `vector-illustration` ·
`3d-vector-object` · `typography-only` · `pattern` · `ui-screen` · `icon-set` · `portrait-cutout` ·
`product-cutout` · `chart` · `mini-collage`

**type** — `stacked-display` · `wide-one-line` · `vertical` · `outlined` · `calligraphic` (Aref Ruqaa / Amiri) ·
`editorial-mixed-scale` · `number-led` · `list-typography` · `quote-typography` · `label-tags` · `banner-ribbon`

**colour** — `dark-field` · `light-paper` · `brand-colour-field` · `duotone-photo` · `mono-plus-accent` ·
`split-two-tone` · `gradient-glow` · `bw-photo-accent` · `photo-led-full-colour`

**device** — `diagonal-edge` · `thick-frame` · `tab-ribbon` · `sticker-badge` · `tape` · `grid-lines` ·
`numbered-markers` · `route-arrows` · `dots` · `torn-paper` · `offset-shadow` · `seal-stamp` · `ticker-bar` ·
`speech-bubbles` · `brackets` · `halftone` · `hairline-rules` · `corner-crops` · `price-burst`

## What each section can say

- **q8line — كويت لاين** (real company: web design, hosting, domains and apps since 1999 · q8line.net · @Q8LiNeNet).
  Explain a service, show the process in steps, give tips («٥ أشياء لازم تكون في موقعك»), answer a FAQ,
  show a site in a mockup, mark an occasion. Never invent prices, discounts or dates.
- **lawyers** (sample identity «بيّنة»). Offer general legal awareness (what to check before signing, keep copies,
  deadlines matter), Q&A, a glossary term, myth vs fact, app features, quotes, occasions. Never show a legal
  ruling, an article number or a promise of results.
- **salons-women · salons-men · news · general** (sample identities in `output/docs/original-brand-guide.md`
  and `brands/*.json`). Realistic sample content is wanted: offers with %, price lists, hours, booking, events,
  headlines with a real-sounding story. Use phone numbers like 9xxxxxxx. Everything stays editable.
  Show it as real: never print «نموذجي», «قابل للتعديل/للتخصيص», «للتوضيح» or «صورة مولّدة» on a design.
- **Every section:** each design says something concrete and useful. No vague two-word slogans.

## A good plan for one section (4 designs)

| id | size | job | archetype | hero | type | colour | device | headline |
|---|---|---|---|---|---|---|---|---|
| 801 | 1080×1350 | price-list | menu-board | icon-set | list-typography | dark-field | hairline-rules | «قائمة الأسعار» |
| 802 | 1080×1350 | before-after | before-after-split | photo | label-tags | light-paper | corner-crops | «قبل وبعد الصبغة» |
| 803 | 1080×1080 | offer | ticket-coupon | typography-only | number-led | brand-colour-field | price-burst | «٢٠٪ على البروتين» |
| 804 | 1080×1920 | booking-cta | phone-mockup | ui-screen | stacked-display | gradient-glow | sticker-badge | «احجزي من الجوال» |

Four jobs, four skeletons, three kinds of hero, both dark and light: these read as four different designs even as
small thumbnails.
