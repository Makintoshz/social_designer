#!/usr/bin/env node
// Open the library in Chrome and prove a batch works in the editor (used by tools/batch.py).
//   node tools/check-batch.cjs <key> --baseline   record the library before a new batch (batch.py new runs this)
//   node tools/check-batch.cjs <key>              after integrate: every new design opens, edits, exports; links resolve
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{execSync}=require('child_process');
const out=path.resolve(__dirname,'..');
const key=process.argv[2],baselineOnly=process.argv.includes('--baseline');
if(!key||!/^[a-z][a-z0-9]{2,15}$/.test(key)){console.error('usage: node tools/check-batch.cjs <key> [--baseline]');process.exit(2);}
let pw;
for(const p of ['playwright',(()=>{try{return path.join(execSync('npm root -g').toString().trim(),'playwright');}catch{return '';}})()]){
 try{if(p){pw=require(p);break;}}catch{}
}
if(!pw){console.error('Playwright is missing. Run this once in the project folder: npm install');process.exit(1);}
const assert=(condition,message)=>{if(!condition)throw new Error(message)};
const sections=['q8line','lawyers','salons-women','salons-men','news','general'];
let activeBrowser;
(async()=>{
 const browser=await pw.chromium.launch({channel:'chrome',headless:true}).catch(e=>{if(/is not found/.test(e.message))return pw.chromium.launch({headless:true});throw new Error('Google Chrome is installed but could not start here. In Codex, run this command outside the sandbox (ask the user to allow it); do not install another browser.');});
 activeBrowser=browser;
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const base=pathToFileURL(path.join(out,'index.html')).href;
 await page.goto(base);await page.waitForSelector('#loading-state[hidden]',{state:'attached',timeout:90000});
 const data=await page.evaluate(()=>({ids:DESIGN_TEMPLATES.map(t=>t.id),latest:LATEST_TEMPLATES.map(t=>({id:t.id,section:t.section,width:t.width,height:t.height,dna:!!t.dna})),cards:document.querySelectorAll('.template-card').length}));
 const baselineFile=path.join(out,'docs',`${key}-baseline.json`);
 if(baselineOnly){
  assert(errors.length===0,errors.join('\n'));
  fs.writeFileSync(baselineFile,JSON.stringify({count:data.ids.length,ids:data.ids},null,1));
  await browser.close();
  console.log(`Baseline: ${data.ids.length} designs in the library.`);
  return;
 }
 const config=Object.assign({},...fs.readdirSync(__dirname).filter(f=>f.endsWith('-config.json')).map(f=>JSON.parse(fs.readFileSync(path.join(__dirname,f),'utf8'))))[key];
 assert(config,`No tools/${key}-config.json`);
 const n=config.perSection||4,total=n*6,sizes=n===4?'1080,1350,1350,1920':'1080,1350,1920';
 const baseline=JSON.parse(fs.readFileSync(baselineFile,'utf8'));
 assert(data.ids.length>=baseline.count+total,`Library should have at least ${baseline.count}+${total} designs, found ${data.ids.length}`);
 assert(new Set(data.ids).size===data.ids.length,'Duplicate design IDs');
 assert(baseline.ids.every(id=>data.ids.includes(id)),'Existing designs missing from the library');
 assert(data.latest.length===total&&data.cards===total,`Latest collection must show ${total} designs`);
 assert(data.latest.every((t,i,a)=>!i||parseInt(a[i-1].id,10)>parseInt(t.id,10)),'Latest designs must be newest first');
 const counts={};data.latest.forEach(t=>counts[t.section]=(counts[t.section]||0)+1);
 assert(sections.every(s=>counts[s]===n),`Each section must contain ${n} designs: ${JSON.stringify(counts)}`);
 for(const s of sections)assert(data.latest.filter(t=>t.section===s).map(t=>t.height).sort().join(',')===sizes,`Sizes in ${s} must be ${sizes}`);
 const checked=[];
 for(const t of data.latest){
  await page.locator(`[data-template-id="${t.id}"]`).click();
  assert(await page.locator('#stage > svg').count()===1,'Missing editor canvas '+t.id);
  assert(await page.locator('#stage g[data-layer-id] text').count()>0,'No editable text in '+t.id);
  checked.push(t.id);await page.locator('#back-library').click();
 }
 await page.locator(`[data-template-id="${data.latest[0].id}"]`).click();
 const textId=await page.locator('#stage g[data-layer-id]').evaluateAll(els=>els.find(e=>e.querySelector('text')).dataset.layerId);
 await page.locator(`#layer-list [data-select-id="${textId}"]`).click();
 const before=await page.locator('#stage').textContent();
 await page.locator('#text-content').fill('اختبار التعديل');
 assert((await page.locator('#stage').textContent()).includes('اختبار التعديل'),'Text editing failed');
 await page.locator('#undo').click();assert(await page.locator('#stage').textContent()===before,'Undo failed');
 const work=path.join(out,'.work',key);fs.mkdirSync(work,{recursive:true});
 const downloaded=page.waitForEvent('download');await page.locator('#export-png').click();
 const png=await downloaded;await png.saveAs(path.join(work,'export-check.png'));
 assert(!(await png.failure()),'PNG export failed');
 await page.locator('#back-library').click();
 await page.setViewportSize({width:390,height:844});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Library overflows on mobile');
 await page.goto(base+'?template='+data.latest[0].id);await page.waitForSelector('#editor-view:not([hidden]) #stage > svg',{timeout:90000});
 await page.goto(pathToFileURL(path.join(out,'previews',`${key}-collection.html`)).href);
 assert(await page.locator('article').count()===total,'Collection page omits designs');
 const links=await page.locator('a[href]').evaluateAll(as=>as.map(a=>a.getAttribute('href')).filter(a=>!a.includes('?')&&!a.endsWith('/')));
 for(const link of links)assert(fs.existsSync(path.resolve(out,'previews',link)),'Broken link '+link);
 for(const s of sections){
  await page.goto(pathToFileURL(path.join(out,'previews',s+'.html')).href);
  const card=page.locator(`[data-${key}-batch="${s}"]`);assert(await card.count()===1,`Missing ${key} card on ${s}.html`);
  for(const href of await card.locator('a[href]').evaluateAll(as=>as.map(a=>a.getAttribute('href'))))assert(fs.existsSync(path.resolve(out,'previews',href)),'Broken card link '+href);
 }
 await browser.close();
 assert(errors.length===0,errors.join('\n'));
 fs.writeFileSync(path.join(out,'docs',`${key}-editor-checks.json`),JSON.stringify({passed:true,libraryCount:data.ids.length,newDesigns:total,sections:counts,openedInEditor:checked,textEditAndUndo:true,pngDownload:true,previewLinks:links.length,errors},null,2));
 console.log(`Passed: ${total} new designs (${n} per section) open, edit, undo and export; library has ${data.ids.length}; all links resolve.`);
})().catch(async e=>{console.error('✗ '+(e.message||e));if(activeBrowser)await activeBrowser.close();process.exitCode=1});
