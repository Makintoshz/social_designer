---
name: social-designer
description: Use when the user asks for social-media designs — a post, story, ad, profile header, banner, video thumbnail, invitation, greeting or carousel for any brand, or new designs for the library sections («ابي تسوي تصاميم متعدده كل قسم صمم ٣ الى ٤ تصاميم», «ضيف ٣ تصاميم لكل قسم»).
---

# Social Designer — تصاميم السوشيال بهوية ثابتة

Users write short requests, mostly in Arabic (often Kuwaiti). There are two kinds:

| Request | Looks like | Do |
|---|---|---|
| **Library batch:** new designs for every section | «ابي تسوي تصاميم متعدده كل قسم صمم ٣ الى ٤ تصاميم» · «ضيف ٣ تصاميم لكل قسم» | Part A |
| **One design job:** the user's own text or photos, for their brand or a client | «ابي بوست وستوري للخبر هذا بستايل أ» | Part B |

Reply short and simple, in the user's own language and dialect (Kuwaiti Arabic when they write it). Ask at most ONE
short question, and only when something essential is missing (for a library batch nothing is missing; just start).
Give results, not explanations of your steps.

## 0. Finish the whole job in one go

The user should never have to type «ليش وقفت كمل» ("why did you stop, go on"). Your turn ends the moment you send a
message without a tool call, so:
- Never reply while work is pending. Progress notes go *alongside* your next tool call, never as a stopping point.
- If you start sub-agents, keep waiting until every one has finished, then carry on with the procedure
  yourself. Never end the turn while an agent is still working.
- Progress lives in `output/docs/current-design-request.json`. On «كمل» or «ليش وقفت», run
  `python3 output/tools/batch.py status` and continue from the step it names.
- Keep each command short: export one section at a time (`--ids=`), never everything in one long run while
  you are still drawing.

## 1. The folder — keep it exactly like this

Everything lives in ONE folder:
the folder that holds this `SKILL.md`.
Paths below are relative to it. Name files and folders in lowercase English with hyphens.

```
SKILL.md · prompt-examples.md          ← this skill · example requests (README.md is for people, not for you)
references/                            ← design-dna.md · drawing.md (idea, light, 3D) · blender.py (3D letters and objects) ·
                                         template-format.md · landscape.html (style أ for headers, covers and thumbnails) ·
                                         render.py (claude.ai only)
fonts/                                 ← Arabic fonts (read-only)
photos/                                ← photos for jobs + reusable images (English names for new ones)
brands/<name>.json                     ← the user's own brand, q8line (ready example), the sample identities,
                                         _new-client-template.json
brands/default.txt                     ← name of the brand to use when the request names none (see B1)
brands/clients/<client>.json           ← clients (private: git ignores every folder called clients/)
output/
  index.html                           ← library + editor (open in Chrome); editor/ previews/ docs/ assets/ tools/ serve it
  <section-or-brand>/NN-<batch>/       ← one numbered folder per batch or job
  clients/<client>/NN-<job>/           ← jobs for clients (private)
    YYYY-MM-DD-<id>-<slug>.png + source/ (.svg .json -prompt.txt, or .html for one-off jobs)
```

Never put files loose in `output/`. Never write outside this folder. Never change the user's files in
`fonts/` or `photos/`, or older designs. Scratch work goes in `output/.work/<name>/`.

If a tool says Playwright is missing, run `npm install` once in this folder (it uses the installed Google Chrome).

**In Codex,** Chrome cannot start inside the sandbox. Run `render.cjs`, `build-variety.cjs`, `check-batch.cjs` and
`batch.py new` outside it from the first time (ask the user to allow it), and never install another browser for that.

## Part A — Library batch (the six sections)

### A1. What a batch is

| Section folder | Editor file suffix | Identity |
|---|---|---|
| `q8line` | `q8line` | كويت لاين (real company): `brands/q8line.json` |
| `lawyers` | `lawyers` | sample law identity «بيّنة»: `brands/bayyina.json` |
| `salons-women` | `salons-women` | sample women's salons (روج، لين، ندى، لمسة، كحل …) |
| `salons-men` | `salons-men` | sample barbers (هيبة، حدّ، نُبل، الرواق …) |
| `news` | `news` | sample publications (مساحة، أفق، هوامش، منبر، عنوان، أثر …) |
| `general` | `general` | sample brands: coffee, perfume, sweets, flowers, events, education … |

The sample identities and their palettes are in `output/docs/original-brand-guide.md` and `brands/*.json`.

- «٣ الى ٤» or no number → **4 per section**: two posts 1080×1350, one square 1080×1080, one story 1080×1920.
  «٣» → **3**: post, square, story. Every follow-up («ضيف … لكل قسم») is a new batch, started after the current
  one is verified.
- **Variety and craft are the bar.** In a batch, each design does its own job on its own layout, with its own
  image and concrete text — never one layout refilled with another photo, colour or slogan. Plan with
  `references/design-dna.md`: it holds the vocabulary and what each section may say.

### A2. Steps (run commands from `output/`)

1. `python3 tools/batch.py status`. If a batch is unfinished, finish it from the step it names. To set one aside, run
   `python3 tools/batch.py drop <key>`; that moves it to `output/.trash/`.
2. **Start fresh:** design from your plan and the references. Do not open older batch files, kits or the ready
   examples (`editor/examples.js`) for ideas.
3. **Name it:** pick a new English one-word key (e.g. `harbor`) and an Arabic label, then run
   `python3 tools/batch.py new <key> --label "<الاسم>" --per-section 4`. It prints every section's ids, file,
   global name and folder, and writes the plan file.
4. **Plan before drawing.** In `docs/current-design-request.json`, fill each section's `plan`: one row per
   design with id, size, job, archetype, hero, type, colour, device, headline, sub-line and image idea.
   Follow `references/design-dna.md`: a different archetype for every design in the batch, a different job
   for every design in a section, concrete content, no vague slogans.
5. **Images.** When a design needs a picture, make a new one (image generation, or draw it: `references/drawing.md`) or use
   `photos/kuwait-city-night.jpg`, which comes with the project. Never take another picture from `photos/`: it belongs to
   the user or a client, and git does not ignore batch files. Save it in `output/assets/<key>/` and run
   `python3 tools/batch.py assets <key>`. One image, one design.
6. **Draw:** write `editor/<key>-<file>.js` for each section, following `references/template-format.md`.
   Compose each design by hand with its `dna`. No layout factories; no copying earlier designs.
7. **Export and look, section by section:** `node tools/build-variety.cjs --batch=<key> --ids=<that section's ids>`,
   then open every PNG. Redo anything weak: cut or cramped text, low contrast, empty or generic.
8. **Full export:** once all sections are done, run `node tools/build-variety.cjs --batch=<key>`. Every line
   must say `0 bounds warnings; 0 missing images`.
9. **Finish:**
   - `python3 tools/batch.py integrate <key>`
   - `node tools/check-batch.cjs <key>`
   - `python3 tools/batch.py verify <key>`

   These check the technical side: files present, editor opens every design, links work. Fix anything they
   report. Never write new per-batch scripts; these tools are the procedure.
10. **Reply:** one or two lines in the user's language giving the collection name, the count per section and the link
    `output/previews/<key>-collection.html`.

**Changing one design that is already in the library:** edit it in `editor/<key>-<file>.js`, raise its `revision`, and run
only `node tools/build-variety.cjs --batch=<key> --ids=<number>`. The library and the pages use the same files, so nothing
else is needed. `check-batch.cjs` is only for the newest batch.

**Updating the project** («حدّث المشروع»), from the main folder: `git stash push -- output`, `git pull`, `npm install`, then
`python3 output/tools/batch.py integrate <key>` for every `output/tools/<key>-config.json`, the lowest `first` number first.
Do not run `git stash pop` after it: that puts conflict marks into the library pages.

### A3. What makes a library design good

- **Strong silhouette:** even as a small thumbnail the layout reads as one bold, clear structure.
- **It says something concrete:** an offer, a price list, steps, a question, an event, a tip. Sample identities
  get realistic sample details. Real brands stay factual (see `design-dna.md`).
- **Clear hierarchy:**
  - one dominant element, and a headline readable on a phone in one second;
  - a sub-line, a footer with the identity, generous margins (≥ 64 px), strong contrast;
  - in stories, text only between y 250 and 1670.
- **Depth and craft:** layered light and shadow, real materials, considered type. Never flat clip-art, never an
  empty background with a lonely word.

## Part B — One design job (the user's content)

For every request deliver TWO things: a **PNG** designed from scratch (Arabic text 100% correct), rendered and
checked, and a **prompt** for Nano Banana / ChatGPT Images describing the same design.

### B1. Identity

**Which brand?** The one the request names (no file for it yet → a new client, below). If it names none, the brand in
`brands/default.txt`. If that file does not
exist, this is the first use: ask once, in one short message, for the brand's name, colours (or logo) and accounts.
Copy `brands/_new-client-template.json` to `brands/<name>.json` and fill it in, write `<name>` in
`brands/default.txt`, and go on with the design. Never ask again. A user who has no brand yet gets a neutral one: the
business name from the request, colours that suit the activity, no accounts. Use q8line, the ready example, only when
the user asks to see it.

Read the brand `.json` first; its `signature` and `styles` are the rules for that brand.

**q8line — كويت لاين (ready example)**
- **Name as a wordmark:** «كويت لاين» in Alexandria 900, plus a small orange rounded square tilted −8°. Never
  use any old logo image.
- **Colours:**
  - blue `--primary` (#0A66D1, gradient to #083F94) for big areas;
  - navy `--primary-dark` (#0B1F3A);
  - orange `--accent` (#F28C1B; lighter #FFB15C for text on blue) ONLY for emphasis: one phrase, an edge line,
    a badge, the square.
- **Fonts:**
  - headlines `var(--f-display)` (Alexandria) 800–900, tight line-height 1.15;
  - body `var(--f-text)` (Readex Pro);
  - `var(--f-deco)` (Aref Ruqaa) only for greetings and occasions.
- **Three layouts:**
  - **أ – الحافة المائلة:**
    - the photo fills the top ~60%, with a dark gradient top and bottom;
    - below it, a blue gradient slab whose top edge rises diagonally from left to right, with a thin orange
      line along that edge and an orange pill badge sitting on it;
    - a big white two-line headline (second line orange) and a white sub-line;
    - a footer row with a thin divider: the wordmark on the right, the site and X handle on the left.

    The reference implementation in B4 is the approved quality level.
  - **ب – الإطار:** a thick blue frame around the canvas, the name on a tab hanging from the top centre, a big
    navy headline, a photo with one clipped corner, a small orange number badge, and the handle at the bottom.
  - **ج – العمود:** a blue vertical bar on the right with the name written vertically and the orange square on
    top; the photo fills the rest; a white headline card overlaps the photo with a solid orange offset shadow.

  If the user names a style, use it. If not, choose (photo-led → أ, text-led → ب, one strong photo + short headline → ج)
  and say which in one line. New layouts are fine when the content needs it (price list, infographic, person
  cut-out), as long as the wordmark, colours, fonts and the orange-accent rule stay.

**Clients:** use `brands/clients/<client-name>.json` (English name). For a new client:
1. Copy `brands/_new-client-template.json`.
2. Fill in the name, colours (sample them from the logo if given), fonts, handles and a one-line `signature`. Nothing
   given? Do not ask: choose colours that suit the activity, write the name in the headline font instead of a logo,
   delete the two `logo` lines and leave the handles empty.
3. Save it, with the logo as `<client-name>-logo.png`, in `brands/clients/` (create the folder the
   first time) so the next design is identical.

Never mix brands.

### B2. Process

1. **Read the request.** Use the user's text **exactly**: spelling, numbers, names, prices. From long news, cut a short
   headline (≤ 8 words) and a sub-line, and say so. Never invent facts, prices, dates or numbers.
2. **Look at every photo** and set the crop with `object-position`. Faces are never covered. Chrome cannot show an iPhone
   `.HEIC` photo, so convert it first. On macOS:
   `mkdir -p output/.work/<slug> && sips -s format jpeg photos/<name>.HEIC --out output/.work/<slug>/<name>.jpg`
   A person on a design needs a cut-out PNG (macOS Preview/Photos → "Copy Subject"; Windows Photos → "Remove
   background"). No photo? Use `photos/kuwait-city-night.jpg` if it fits, or draw the picture: a rich SVG illustration
   (layered, lit, with depth) or 3D. Take another picture from `photos/` only when the user names it: it may belong to another client.
3. **Find the idea, then write `output/.work/<slug>/<slug>.html`:** only a `<style>` block and markup.
   - Read `references/drawing.md` first: one idea that says the message, light, material, 3D.
   - The renderer injects the fonts, the brand CSS variables, RTL and `1rem = 10px` at 1080 wide.
   - Placeholders: `{{name}}`, `{{handle}}`, `{{website}}`, `{{logo}}`, `{{logo_on_dark}}`.
   - Put `data-fit` + `data-lines="2"` on headline boxes, and `data-fit="w" data-grow="2"` on one-line titles
     that should fill the width.
4. **Render:**
   `node output/tools/render.cjs output/.work/<slug>/<slug>.html --size post --brand brands/<brand>.json --out output/.work/<slug>/<slug>.png`.
   - Sizes: post 1080×1350 · square 1080×1080 · story 1080×1920 · x 1600×900 · wide 1920×1080 ·
     banner 1500×500 · og 1200×630 · or WxH. B3 says which one each platform needs.
   - Open the PNG, fix, and re-render until it is readable on a phone in one second, with strong contrast (no
     orange text on white, no blue on blue), nothing cut or touching the edges, no renderer warnings, and
     clearly this brand.
   - Multi-size: re-layout for each size, don't scale.
5. **Write the prompt** (English description, Arabic text quoted exactly), in this order:
   - aspect ratio and size;
   - overall feel;
   - the photo or scene;
   - panels and shapes, with hex colours and positions;
   - each Arabic text line in quotes, with its colour, weight and position;
   - the footer;
   - the last line, always: "Write the Arabic text exactly as given, correct right-to-left letter joining, no
     extra text, no logos, no watermarks."

   If the user gave photos, start with "Use the attached photo as the main image:".
6. **Save and deliver:**
   - Save the PNG to `output/<brand>/NN-<short-name>/YYYY-MM-DD-<short-name>.png` (a client:
     `output/clients/<client-name>/NN-…`), using the next free NN.
   - Put its `.html`, its `-prompt.txt`, the pictures it uses and, for 3D, its `scene.py` in that folder's `source/`, with
     every `src` still right.
   - Reply with the file path, one line (style + size), and the prompt in a code block. Nothing else.

### B3. Quality bar

- Real depth: gradients instead of flat fills, a soft light glow, very subtle texture (opacity ≤ .05), soft shadows.
- Type: one headline, ≤ 2–3 lines, broken by meaning (`<br>`), huge; one sub-line; nothing else competing.
- Generous margins (≥ 6rem), elements aligned to one right edge, the footer always the same.
- Story: nothing important in the top or bottom 250 px.

**Which size for which platform**, and what the platform covers:

| For | `--size` | Keep text and faces |
|---|---|---|
| Instagram, Facebook, LinkedIn post | `post` or `square` | ≥ 64 px from the edges |
| Story, Snapchat, WhatsApp status | `story` | between y 250 and 1670 |
| Reel cover, TikTok | `story` | between y 250 and 1500, 160 px from both sides (buttons and caption) |
| X post | `x` | ≥ 64 px from the edges |
| X header | `banner` | off both lower corners (profile photo) and 60 px from the top and bottom |
| YouTube thumbnail | `wide --scale 2` | off the lower right (video length); 3–5 huge words |
| YouTube channel banner | `2560x1440` | in the middle 1540×420 only |
| LinkedIn cover | `1584x396` (company page `1512x256`) | off both lower corners (profile photo) |
| Facebook cover | `851x315 --scale 2` | in the middle; phones crop it differently |
| Website hero · link preview | `wide` · `og` | ≥ 64 px from the edges |

Every landscape canvas is 80rem high (`banner` 240×80rem, `wide` 142×80rem). Put the text on one side and the picture
on the other, with a headline of one or two short lines. Never stretch a `post` layout into a landscape size:
`references/landscape.html` is style أ laid out for all of them, except two. The YouTube channel banner needs all its text
in the middle 1540×420. For the Facebook cover, add this at the end of its `<style>`, so the text moves to the middle:
`.photo{inset:0 98rem 0 0}.edge{width:122rem}.slab{width:120rem}.txt,.name{right:38rem}`.

### B4. Reference implementation — style أ, post (approved)

The positions fit `post` only; lay the parts out again for any other size. For another brand, replace the three blues
and the light orange `#FFB15C` (use a lighter tint of its accent) with its own colours, put its logo or only its name in
place of the tilted square (`<i></i>` in `.mark`; that square is Q8LiNe's mark), and leave out the icon of any account it
does not have. Photo path relative to the HTML file.

```html
<style>
body{background:var(--primary-dark)}
.photo{position:absolute;inset:0 0 34% 0;overflow:hidden}
.photo img{width:100%;height:100%;object-fit:cover;object-position:28% 62%;transform:scale(1.04)}
.photo::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(7,20,49,.35) 0%,transparent 30%,transparent 60%,rgba(7,20,49,.55) 100%)}
.edge{position:absolute;left:0;right:0;bottom:0;height:52.6%;background:var(--accent);clip-path:polygon(0 15.6%,100% 0,100% 2.4%,0 18%)}
.slab{position:absolute;left:0;right:0;bottom:0;height:52%;
  background:linear-gradient(160deg,#0B6BDB 0%,#0A58BE 45%,#083F94 100%);clip-path:polygon(0 18%,100% 2.4%,100% 100%,0 100%)}
.slab::before{content:"";position:absolute;inset:0;opacity:.04;
  background:repeating-linear-gradient(-62deg,#fff 0 .2rem,transparent .2rem 2.4rem)}
.slab::after{content:"";position:absolute;left:-20rem;top:20%;width:70rem;height:70rem;border-radius:50%;
  background:radial-gradient(circle,rgba(255,255,255,.12),transparent 65%)}
.pill{position:absolute;right:6rem;top:52.5rem;z-index:3;display:flex;align-items:center;gap:1.2rem;
  background:var(--accent);color:#fff;font-family:var(--f-display);font-weight:800;font-size:3rem;padding:1rem 2.6rem;border-radius:5rem;
  box-shadow:0 1.2rem 3rem rgba(0,0,0,.25)}
.pill i{width:1.2rem;height:1.2rem;border-radius:50%;background:#fff;display:block}
.txt{position:absolute;z-index:3;right:6rem;left:6rem;top:76rem;color:#fff;display:flex;flex-direction:column;gap:2.6rem}
.h{font-family:var(--f-display);font-weight:900;font-size:10.4rem;line-height:1.15;letter-spacing:-.1rem;
  text-shadow:0 .6rem 2rem rgba(0,0,0,.18);max-height:26rem}
.h b{color:#FFB15C;font-weight:900}
.sub{font-size:3.6rem;line-height:1.55;font-weight:400;color:rgba(255,255,255,.88);max-width:86rem}
.sub strong{font-weight:600;color:#fff}
.foot{position:absolute;z-index:3;left:6rem;right:6rem;bottom:4.8rem;display:flex;justify-content:space-between;align-items:center;color:#fff;
  padding-top:3rem;border-top:.2rem solid rgba(255,255,255,.18)}
.mark{display:flex;align-items:center;gap:1.4rem;font-family:var(--f-display);font-weight:900;font-size:4rem;letter-spacing:-.05rem}
.mark i{width:4.4rem;height:4.4rem;background:var(--accent);display:block;transform:rotate(-8deg);border-radius:.6rem;box-shadow:0 .6rem 1.4rem rgba(0,0,0,.25)}
.hd{display:flex;align-items:center;gap:1.2rem;font-size:2.8rem;font-weight:500;opacity:.92}
.hd svg{width:2.6rem;height:2.6rem;fill:#fff}
.hd .sep{width:.2rem;height:2.6rem;background:rgba(255,255,255,.35)}
</style>
<div class="photo"><img src="photo.jpg"></div>
<div class="edge"></div>
<div class="slab"></div>
<div class="pill"><i></i>خدمة جديدة</div>
<div class="txt">
  <div class="h" data-fit data-lines="2">موقعك جاهز<br><b>خلال 48 ساعة</b></div>
  <div class="sub"><strong>تصميم احترافي + استضافة + دومين</strong> — كل شي من مكان واحد وبدون وجع راس.</div>
</div>
<div class="foot">
  <div class="mark"><i></i>{{name}}</div>
  <div class="hd latin"><span>{{website}}</span><span class="sep"></span><svg viewBox="0 0 24 24"><path d="M3 3h4.6l4.6 6.3L17.6 3H21l-7.2 8.3L21.5 21h-4.6l-5-6.8L5.9 21H2.5l7.7-8.9z"/></svg><span>{{handle}}</span></div>
</div>
```

## If you run in claude.ai (no direct access to the user's computer)

1. Stage the brand `.json`, the job's photos and the static fonts with `device_stage_files` (≤ 50 files per
   call). They land under `/mnt/user-data/uploads/`.
2. Write `references/render.py` into your scratchpad and render with
   `python3 render.py <html> --size post --brand <brand.json> --fonts <fonts>`.
3. Deliver the PNG with `SendUserFile`.
4. If the computer is not linked, say so in one line and ask the user to attach the photos.
