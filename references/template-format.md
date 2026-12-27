# Library template format — `output/editor/<key>-<file>.js`

Everything needed to write a library design is on this page. Do **not** open older batch files to learn the
format: copying them is how the library filled up with repeats.

## File skeleton (one file per section)

`python3 tools/batch.py new …` prints each section's file name, global name and ids. One file holds that
section's 3–4 designs; each design is its own hand-placed block.

```js
/* <key> · news: tips carousel cover · offer split · event ticket · quote poster */
(()=>{'use strict';
const all=[];
const P={ink:'#264DF2',accent:'#F27645',bg:'#ECEDE7'};           // the identity's palette
// 801 — offer · split-vertical: half photo, half price card
{
  const b=BRAND_KIT.board('801-masaha-autumn-issue','مساحة — عدد الخريف',{brand:'مساحة',palette:P,font:'Alexandria',
    height:1350,category:'الأخبار',direction:'<key> / split-vertical',release:'2026-10-28-<key>',revision:'<key>-news-v1',
    notes:'نصوص نموذجية قابلة للتعديل.',promptBrand:'Fictional architecture journal «مساحة»: cobalt #264DF2, paper #ECEDE7, orange #F27645.',
    promptRules:'Keep the exact Arabic text; no extra text.'});
  b.g('خلفية',0,0,1080,1350,P.bg,'#FFFFFF');
  b.photo('../assets/<key>/masaha-stair.jpg',0,0,540,1350,{fit:'cover'});
  b.txt('عدد الخريف',600,180,400,220,96,P.ink,800);
  // … every shape, line and text placed on purpose …
  all.push(b.finish('Two-column editorial: left half a full-height stair photograph, right half a paper column with a huge two-line title, a small orange price tag and a thin rule.',
    {section:'news',dna:{job:'offer',archetype:'split-vertical',hero:'photo',type:'stacked-display',colour:'light-paper',device:'hairline-rules'}}));
}
window.<KEY>_NEWS=all;   // exactly the global name batch.py new printed for this file
})();
```

Required on every template: `id` (`<number>-<english-slug>`, numbers from `batch.py new`), `section`
(`q8line`, `lawyers`, `salons-women`, `salons-men`, `news`, `general`), `height`
(1350 / 1080 / 1920 — the sizes `batch.py new` printed), `brand`, `concept` (2–3 sentences describing the
composition — it becomes the AI prompt). Add `dna` too (see `design-dna.md`). `finish(concept, extra)` fills
the rest; pass `section` and `dna` in `extra`.

## Boards (drawing helpers — allowed)

| Helper | Use for | Extras on the board |
|---|---|---|
| `BRAND_KIT.board(id,title,{brand,palette:{ink,accent,bg},font,height,category,direction,release,revision,notes,promptBrand,promptRules})` | salons, news, general identities | `txt`, `photo`, `light`, `draw`, `fill`, `footer` |
| `Q8LINE_KIT.board(id,title,{width,height,background,direction})` | كويت لاين | `txt`, `icon`, `light`, `wordmark`, `footer`; colours in `Q8LINE_KIT.C` |
| `LAWYER_KIT.board(id,title,{height,light,direction,background})` | lawyers («بيّنة») | `txt`, `photo`, `photoCircle`, `rule`, `icon`, `signature`, `glow`, `fade` |
| `APP_KIT.board(…)` | phone mockups (`b.phone({...})`) | `phone` |

Every board has the primitives (each returns the layer, so you can adjust it):

```js
b.r(name,x,y,w,h,fill,{radius,stroke,strokeWidth,opacity,rotation})        // rectangle
b.e(name,x,y,w,h,fill,{…})                                                  // ellipse / circle
b.p(name,x,y,w,h,d,fill,{viewWidth,viewHeight,stroke,strokeWidth,opacity})  // SVG path, d in its own view box
b.g(name,x,y,w,h,from,to,{stops:[{offset,color,opacity}],vertical:false})   // gradient rectangle
b.t(name,text,x,y,w,h,size,fill,weight,font,align,{lineHeight,autoFit})     // text; '\n' breaks lines
```

`b.txt(…)` is the shorter text call on the brand boards; its argument order differs slightly per kit — read
its one-line definition in `brand-kit.js`, `q8line-kit.js` or `lawyer-kit.js` (only that line, not
the old designs). Text shrinks to fit its box (`autoFit`), so give boxes real room. Layer names are short
Arabic labels — they appear in the editor's layer list.

**Not allowed:** anything that turns content into a whole composition — a
function of your own that you call several times with different text/photo to produce several designs. Small
helpers that draw one *element* (a tag, an icon, a shadow) are fine; the composition itself is written out per
design. Factory-built designs are exactly what made the library repeat itself.

When you change a design that is already in the library, raise its `revision` (`…-v1` → `…-v2`). Otherwise a user who
edited it before keeps seeing the old draft in the editor.

## Layers (what the engine draws)

`rect`, `ellipse`, `path`, `gradient`, `text`, `image` — nothing else. Common fields: `id`, `name`, `x`, `y`,
`width`, `height`, `opacity`, `rotation`, `hidden`. At most 500 layers per design.

- **text:** `text`, `fontFamily`, `fontWeight`, `fontSize`, `fill`, `align` (`right` default, `center`,
  `left`), `lineHeight` (1.25), `autoFit` (true). Arabic is right-to-left automatically, but a string with no Arabic
  letter («٢٠٪», «٦٢٪») renders left-to-right with ٪ on the wrong side: start it with `\u200F`. Text never
  wraps by itself (a long line just shrinks): break lines with `\n`.
- **image:** `src`, `fit` (`cover` / `contain` / `stretch`), optional `crop {x,y,width,height}`, `clipPath`
  (+ `clipViewWidth`, `clipViewHeight`) for arches, circles and blobs, `filter:'grayscale'`. `src` must be
  `../assets/<folder>/<file>` or a `data:image/…` URI; put the picture in `output/assets/<key>/` first
  (from `photos/` only `kuwait-city-night.jpg`; the other pictures there are private).

## Fonts

Only fonts bundled in the editor render: **Alexandria, Readex Pro, Cairo, Tajawal, Almarai, Amiri, Aref Ruqaa,
El Messiri, Fustat**. Any other font fails the export check (`fontReady:false`). To confirm:
`grep -o "family:'[^']*'" output/editor/bundled-assets.js output/editor/extra-fonts.js | sort -u`.

## Images

New photos or renders for a batch go in `output/assets/<key>/` (short English names). Then run
`python3 tools/batch.py assets <key>` and use them as `../assets/<key>/<file>`. Give each design its own
image (the law section's placeholder portrait and the logos may appear in many).

## Sizes and safe areas

Post 1080×1350 · square 1080×1080 · story 1080×1920. Keep ≥ 64 px margins. In stories keep all text between
y = 250 and y = 1670 (the export flags text outside as `storySafe:false`).

## Export while working

`node tools/build-variety.cjs --batch=<key> --ids=801,802` renders just those designs into their folders
(PNG + source SVG/JSON/prompt). Run it without `--ids` once every design is done; that also writes
`docs/<key>-quality.json` and the preview pages. Every line must read `0 bounds warnings; 0 missing images`.
