#!/usr/bin/env node
// Render one library batch: PNG, SVG, JSON and prompt for every design, then the quality report and the preview pages.
//   node tools/build-variety.cjs --batch=<key> [--ids=101,102]
const fs = require('fs');
const path = require('path');
const {pathToFileURL} = require('url');
const out = path.resolve(__dirname, '..');
// Every batch has a tools/<key>-config.json (written by tools/batch.py new).
const configs = Object.assign({}, ...fs.readdirSync(__dirname).filter(f => f.endsWith('-config.json')).map(f => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'))));
const edition = process.argv.find(a=>a.startsWith('--batch='))?.slice(8) || '';
if (!configs[edition]) {console.error(`Unknown batch "${edition}". Create it first: python3 tools/batch.py new <key> --label "..."`);process.exit(1);}
const {date, label: batchLabel, folders, perSection = 4} = configs[edition];
const four = perSection === 4; // 4 per section: two posts, a square and a story · 3: a post, a square and a story
const heights = four ? '1080,1350,1350,1920' : '1080,1350,1920';
const groups = {'q8line':'كويت لاين', 'lawyers':'المحاماة', 'salons-women':'الصالونات النسائية', 'salons-men':'الصالونات الرجالية', 'news':'الأخبار', 'general':'التصاميم العامة'};
for (const [key,label] of Object.entries(groups)) groups[key] = {label, batch:folders[key]};
const expected = perSection * Object.keys(groups).length;
const added = Object.keys(groups).map(key=>`${edition}-${key}.js`); // one template file and one global per section
const globalNames = Object.keys(groups).map(key=>`${edition}_${key}`.toUpperCase().replace(/-/g,'_'));
const scratch = path.join(__dirname, `${edition}-${process.pid}.render.html`); // own page per run, so sections can be exported side by side
const arg = process.argv.find(x => x.startsWith('--ids='));
const selected = arg ? arg.slice(6).split(',') : null;
let pw;
for (const p of ['playwright', (()=>{try{return path.join(require('child_process').execSync('npm root -g').toString().trim(),'playwright');}catch{return '';}})()]) {
  try {if (p) {pw = require(p); break;}} catch {}
}
if (!pw) {console.error('Playwright is missing. Run this once in the project folder: npm install');process.exit(1);}
const escape = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const prompt = t => [
  `${t.width === t.height ? '1:1 square post' : t.height === 1920 ? '9:16 Instagram story' : '4:5 Instagram post'} · ${t.width} × ${t.height}px. Original finished Arabic social-media design.`,
  t.promptBrand || `Brand: ${t.brand}.`, t.concept, t.promptRules,
  'Reproduce the composition, lighting, materials, negative space and visual hierarchy described above. Preserve the exact supplied wordmark; do not add external brand logos.',
  ...t.layers.filter(l => l.type === 'text' && !l.hidden).map(l => `${JSON.stringify(l.text)} — ${l.fontFamily}, weight ${l.fontWeight}, ${Math.round(l.fontSize)}px, ${l.fill}; x=${Math.round(l.x)}, y=${Math.round(l.y)}, width=${Math.round(l.width)}, alignment=${l.align || 'right'}.`),
  t.layers.some(l => l.type === 'image' && !l.hidden) ? 'Use the supplied image assets as the reference. Preserve photographed subjects without inventing their identity.' : 'Build the objects as rich, carefully lit illustrations, preserving the graphic composition.',
  'Write the Arabic text exactly as given, correct right-to-left letter joining, no extra text, no logos, no watermarks.'
].filter(Boolean).join('\n\n');

function previewPage(entries, title, note, nav) {
  const items = entries.map(t => `<article><a class="art" href="../${t.png}"><img src="../${t.png}" alt="${escape(t.name)}" loading="lazy" width="${t.width}" height="${t.height}"></a><div class="details"><span class="tag">${escape(groups[t.section].label)} · ${t.id.split('-')[0]}</span><h2>${escape(t.name)}</h2><p dir="ltr">${t.width} × ${t.height} px</p><nav><a href="../index.html?template=${encodeURIComponent(t.id)}">تعديل التصميم ↗</a><a href="../${t.png}" download>PNG ↓</a><a href="../${t.svg}" download>SVG</a><a href="../${t.json}" download>JSON</a><a href="../${t.prompt}">البرومبت</a></nav></div></article>`).join('\n');
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} — Social Designer</title><style>
  @font-face{font-family:Readex;src:url('../../fonts/Readex_Pro/static/ReadexPro-Regular.ttf')}@font-face{font-family:Alexandria;src:url('../../fonts/Alexandria/static/Alexandria-Bold.ttf');font-weight:700}
  *{box-sizing:border-box}body{margin:0;background:#11151c;color:#f4f2ed;font-family:Readex,Arial,sans-serif;line-height:1.7}a{color:inherit;text-decoration:none}a:focus-visible{outline:3px solid #f2a15d;outline-offset:5px}.shell{max-width:1480px;margin:auto;padding:50px 40px}header{padding-bottom:35px;border-bottom:1px solid #303641;margin-bottom:32px}.eyebrow{color:#f2a15d;font-size:12px;letter-spacing:.12em}h1{font:700 clamp(28px,4vw,54px)/1.5 Alexandria,Arial;margin:15px 0}header p{color:#abb3be;max-width:800px}nav{display:flex;gap:8px;flex-wrap:wrap}nav a{border:1px solid #363e4a;padding:10px 14px;font-size:12px;border-radius:5px}nav a:hover{border-color:#f2a15d;color:#f2a15d}.grid{display:grid;grid-template-columns:repeat(${perSection},minmax(0,1fr));gap:32px 20px}article{min-width:0;background:#191f29;border:1px solid #303641;border-radius:8px;overflow:hidden}.art{display:flex;background:#0b0e13;aspect-ratio:4/5;align-items:center;justify-content:center;padding:8px}.art img{display:block;max-width:100%;width:auto;max-height:100%;height:auto}.details{padding:17px}.tag{font-size:11px;color:#f2a15d}h2{font-size:16px;font-weight:400;margin:9px 0 3px}.details p{font-size:11px;color:#a8b1bd;text-align:right}.details nav a{padding:7px 9px;font-size:10px}.note{padding:28px 0;color:#a8b1bd;font-size:12px}.notes{white-space:pre-line}@media(max-width:1050px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:760px){.shell{padding:30px 18px}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 12px}.details{padding:12px}}@media(max-width:480px){.grid{grid-template-columns:1fr}.art{max-height:600px}}
  </style></head><body><div class="shell"><header><div class="eyebrow">SOCIAL DESIGNER · ${date}</div><h1>${escape(title)}</h1><p>${escape(note)}</p><nav><a href="../index.html">المكتبة والمحرر ↗</a>${nav}</nav></header><main class="grid">${items}</main><footer class="note notes">النصوص والأشكال قابلة للتعديل. ملفات الصور بالحجم الكامل، والبرومبت مع كل تصميم.
  هويات الأنشطة والأخبار نماذج إبداعية. رسوم الأجهزة توضيحية؛ نصوص التصميم وشاشاته قابلة للتخصيص.</footer></div></body></html>`;
}

let browser;
(async () => {
  const original = fs.readFileSync(path.join(out, 'editor/index.html'), 'utf8');
  let scripts = [...original.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1].split('?')[0]).filter(s=>!/^(lang|collections|editor|examples|examples-assets)\.js$/.test(s));
  if (!scripts.includes(`${edition}-assets.js`)) scripts.push(`${edition}-assets.js`);
  for (const a of added) if (!scripts.includes(a) && fs.existsSync(path.join(out,'editor',a))) scripts.push(a);
  scripts = scripts.filter(s => fs.existsSync(path.join(out,'editor',s)));
  fs.writeFileSync(scratch, `<!doctype html><html lang="ar"><head><meta charset="utf-8"><style>html,body{margin:0;padding:0}#design>svg{display:block}</style></head><body><div id="design"></div>${scripts.map(s=>`<script src="../editor/${s}"></script>`).join('')}<script>window.BUILD_TEMPLATES=[${globalNames.map(name=>`...(window.${name}||[])`).join(',')}];window.ready=DesignerEngine.hydrateTemplates(BUILD_TEMPLATES);</script></body></html>`);
  // Only a full, clean export may count as exported; a finished batch keeps its report when one design is drawn again.
  if (!selected || !fs.existsSync(path.join(out,'docs',`${edition}-delivery.json`))) fs.rmSync(path.join(out,'docs',`${edition}-quality.json`),{force:true});
  browser = await pw.chromium.launch({channel:'chrome',headless:true}).catch(e=>{if(/is not found/.test(e.message))return pw.chromium.launch({headless:true});throw new Error('Google Chrome is installed but could not start here. In Codex, run this command outside the sandbox (ask the user to allow it); do not install another browser.');});
  const page = await browser.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:1});
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(scratch).href);
  await page.evaluate(()=>window.ready);
  const templates = await page.evaluate(()=>BUILD_TEMPLATES);
  const batch = selected ? templates.filter(t=>selected.includes(t.id.split('-')[0])) : templates;
  if (!batch.length) throw new Error(['No designs found.',...errors].join('\n'));
  if (!selected && batch.length!==expected) throw new Error([`Expected ${expected} designs, found ${batch.length}.`,...errors].join('\n'));
  if (!selected) for (const section of Object.keys(groups)) {
    const designs = batch.filter(t=>t.section===section);
    if (designs.some(t=>t.width!==1080) || designs.map(t=>t.height).sort((x,y)=>x-y).join(',')!==heights) throw new Error(`Expected ${four?'two posts':'one post'}, one square and one story in ${section}.`);
  }
  const reports=[];
  for (const t of batch) {
    if (!groups[t.section]) throw new Error(`Unknown section: ${t.section}`);
    const relative = `${t.section}/${groups[t.section].batch}`;
    const file = `${date}-${t.id}`;
    const dest = path.join(out,relative);
    fs.mkdirSync(path.join(dest,'source'),{recursive:true});
    await page.setViewportSize({width:t.width,height:t.height});
    await page.evaluate(async id=>{
      const t=BUILD_TEMPLATES.find(t=>t.id===id);
      DesignerEngine.render(document.getElementById('design'),t);
      await document.fonts.ready;
      await Promise.all([...document.querySelectorAll('image')].map(el=>new Promise((resolve,reject)=>{const im=new Image();im.onload=resolve;im.onerror=()=>reject(new Error(`${id}: image failed to load: ${el.getAttribute('href').slice(0,90)}`));im.src=el.getAttribute('href')})));
    },t.id);
    const data=await page.evaluate(id=>{
      const t=BUILD_TEMPLATES.find(t=>t.id===id);
      DesignerEngine.validate(t);
      const texts=[...document.querySelectorAll('#design g[data-layer-id]')].filter(e=>e.querySelector('text')).map(e=>{
        const r=e.getBoundingClientRect(),l=t.layers.find(x=>x.id===e.dataset.layerId),size=DesignerEngine.textSize(l);
        return {id:l.id,text:l.text,font:l.fontFamily,fontReady:DESIGN_FONTS.some(f=>f.family===l.fontFamily)&&document.fonts.check(`${l.fontWeight} 32px "${l.fontFamily}"`),size:Math.round(size*100)/100,shrink:Math.round(size/l.fontSize*100),inside:r.left>=-2&&r.top>=-2&&r.right<=t.width+2&&r.bottom<=t.height+2,storySafe:t.height!==1920||(r.top>=248&&r.bottom<=1672),bounds:{x:r.x,y:r.y,width:r.width,height:r.height}};
      });
      return {svg:DesignerEngine.svg(t),project:DesignerEngine.project(t),texts,duplicateLayerIds:t.layers.map(l=>l.id).filter((id,i,a)=>a.indexOf(id)!==i),missingImages:t.layers.filter(l=>l.type==='image'&&!l.hidden&&!DesignerEngine.embeddedSrc(l.src).startsWith('data:')).map(l=>l.src)};
    },t.id);
    fs.writeFileSync(path.join(dest,'source',file+'.svg'),data.svg);
    fs.writeFileSync(path.join(dest,'source',file+'.json'),JSON.stringify({format:'social-designer-project',version:1,template:data.project},null,2));
    fs.writeFileSync(path.join(dest,'source',file+'-prompt.txt'),prompt(t));
    await page.locator('#design').screenshot({path:path.join(dest,file+'.png')});
    const entry={id:t.id,name:t.name,section:t.section,width:t.width,height:t.height,png:`${relative}/${file}.png`,svg:`${relative}/source/${file}.svg`,json:`${relative}/source/${file}.json`,prompt:`${relative}/source/${file}-prompt.txt`,textCount:data.texts.length,texts:data.texts,duplicateLayerIds:data.duplicateLayerIds,missingImages:data.missingImages};
    reports.push(entry);
    console.log(`${t.id}: ${data.texts.filter(x=>!x.inside||!x.storySafe).length} bounds warnings; ${data.missingImages.length} missing images`);
  }
  const reportName=selected ? `${edition}-quality-${selected.join('-')}.json` : `${edition}-quality.json`;
  fs.writeFileSync(path.join(out,'docs',reportName),JSON.stringify({date,errors,designs:reports},null,2));
  if (!selected) {
    const ar = n => String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]), sizes = four?'بوستان ومربع وستوري':'بوست ومربع وستوري';
    const links=Object.entries(groups).map(([key,g])=>`<a href="${key}-${edition}.html">${g.label} (${ar(perSection)})</a>`).join('');
    fs.writeFileSync(path.join(out,`previews/${edition}-collection.html`),previewPage(reports,`${ar(expected)} تصميمًا جديدًا، ${ar(perSection)} لكل قسم`,`${ar(perSection)} تصاميم لكل قسم: ${sizes}، مع الصور بالحجم الكامل وملفات التعديل والبرومبتات.`,links));
    for (const [key,g] of Object.entries(groups)) {
      fs.writeFileSync(path.join(out,'previews',`${key}-${edition}.html`),previewPage(reports.filter(t=>t.section===key),`${g.label} — مجموعة ${batchLabel}`,`${ar(perSection)} تصاميم جديدة: ${sizes}، مع PNG وSVG وJSON وبرومبت لكل تصميم.`,`<a href="${edition}-collection.html">عرض المجموعة كاملة ↗</a>`));
    }
  }
  const failures=reports.flatMap(t=>t.texts.filter(x=>!x.inside||!x.storySafe||!x.fontReady).map(x=>`${t.id}: ${JSON.stringify(x.text)} ${!x.fontReady?`uses ${x.font}, which is not bundled in the editor`:!x.inside?'is outside the canvas':'is outside the story safe area'}`));
  if(errors.length||failures.length||reports.some(t=>t.duplicateLayerIds.length||t.missingImages.length)){
    if(!selected)fs.rmSync(path.join(out,'docs',reportName)); // a failed export must not count as exported
    throw new Error([...errors,...failures].join('\n')||'Asset validation failed');
  }
})().catch(e=>{console.error('✗ '+e.message);process.exitCode=1}).finally(async()=>{await browser?.close();fs.rmSync(scratch,{force:true});});
