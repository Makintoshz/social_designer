#!/usr/bin/env node
// One-off design: HTML → PNG with the brand's fonts and colours (library batches use build-variety.cjs).
//   node output/tools/render.cjs work/post.html --size post --brand brands/q8line.json [--out work/post.png] [--scale 2]
// Adds to the page: @font-face for every static font in fonts/, the brand's CSS variables (--primary --primary-dark
// --accent --bg --surface --ink --muted --f-display --f-text --f-deco --W --H), RTL, 1rem = 10px at 1080 wide,
// {{name}} {{handle}} {{website}} {{logo}} {{logo_on_dark}}, inlined local images, and auto-fit: data-fit shrinks text to its box,
// data-fit="w" fits width only (data-grow="2" enlarges first), data-lines="2" caps the lines.
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{execSync}=require('child_process');
const SIZES={post:[1080,1350],square:[1080,1080],story:[1080,1920],x:[1600,900],wide:[1920,1080],banner:[1500,500],og:[1200,630],a4:[2480,3508]};
const WEIGHTS={thin:100,extralight:200,light:300,regular:400,medium:500,semibold:600,bold:700,extrabold:800,black:900};
const root=path.resolve(__dirname,'..','..');
const argv=process.argv.slice(2).flatMap(a=>/^--\w+=/.test(a)?[a.split('=')[0],a.slice(a.indexOf('=')+1)]:[a]),opt=k=>{const i=argv.indexOf('--'+k);return i>=0?argv[i+1]:undefined;};
const htmlFile=argv.find((a,i)=>!a.startsWith('--')&&!(i&&argv[i-1].startsWith('--')));
if(!htmlFile||!opt('brand')){console.error('usage: node render.cjs design.html --size post --brand brands/<brand>.json [--out file.png]');process.exit(2);}
const size=opt('size')||'post',[W,H]=SIZES[size]||size.split(/[x×]/).map(Number);
if(!(W>0&&H>0)){console.error(`Unknown size "${size}". Use ${Object.keys(SIZES).join(', ')} or WxH, such as 1280x720`);process.exit(2);}
const fontsDir=path.resolve(opt('fonts')||path.join(root,'fonts'));

function fontFaces(){
  // Family = the font's folder under fonts/ (Readex_Pro → "Readex Pro"); weight from the file name (…-ExtraBold.ttf).
  const out=[],seen=new Set();
  const walk=d=>fs.readdirSync(d,{withFileTypes:true}).forEach(e=>{const p=path.join(d,e.name);
    if(e.isDirectory())return walk(p);
    if(!/\.(ttf|otf)$/i.test(e.name)||/Variable/.test(e.name))return;
    const family=path.relative(fontsDir,p).split(path.sep)[0].replace(/_/g,' ');
    const style=(e.name.replace(/\.(ttf|otf)$/i,'').split('-').pop()||'').toLowerCase(),italic=style.includes('italic');
    const weight=WEIGHTS[style.replace('italic','')||'regular']||400,key=family+weight+italic;
    if(seen.has(key))return;seen.add(key);
    out.push(`@font-face{font-family:'${family}';src:url('${pathToFileURL(p).href.replace(/'/g,'%27')}');font-weight:${weight};font-style:${italic?'italic':'normal'};font-display:block}`);
  });
  walk(fontsDir);return out.join('\n');
}
const brandFile=path.resolve(opt('brand')),brand=JSON.parse(fs.readFileSync(brandFile,'utf8'));
const q=(arr,fb)=>(arr||[]).map(f=>`'${f}'`).concat(fb).join(',');
// Colours a small brand file may leave out, so var(--primary-dark) and the others are never empty.
const colors=brand.colors||={};colors.primary_dark??=colors['primary-dark']??colors.primary;colors.surface??=colors.bg;colors.ink??='#111111';colors.muted??=colors.ink;
const vars=Object.entries(colors).map(([k,v])=>`--${k.replace(/_/g,'-')}:${v}`).concat([
  `--f-display:${q(brand.fonts?.display||['Cairo'],'sans-serif')}`,`--f-text:${q(brand.fonts?.text||['Tajawal'],'sans-serif')}`,
  `--f-deco:${q(brand.fonts?.decorative||['Aref Ruqaa'],'serif')}`,`--W:${W}px`,`--H:${H}px`]);
const css=`:root{${vars.join(';')}}*{box-sizing:border-box;margin:0;padding:0}html{font-size:${(Math.min(W,H*1.35)/1080*10).toFixed(4)}px}
html,body{width:${W}px;height:${H}px;overflow:hidden}body{font-family:var(--f-text);color:var(--ink,#111);background:var(--bg,#fff);position:relative;-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}
img{display:block}.latin{direction:ltr;unicode-bidi:isolate}`;
const FIT_JS=`<script>
window.__warnings=[];
function fitEl(el){
  let fs=parseFloat(getComputedStyle(el).fontSize);
  if(el.dataset.grow){fs*=parseFloat(el.dataset.grow);el.style.fontSize=fs+'px';}
  const min=fs*(el.dataset.grow?.25:.45),wOnly=el.dataset.fit==='w',maxL=parseInt(el.dataset.lines||0);
  const lines=()=>Math.round(el.scrollHeight/(parseFloat(getComputedStyle(el).lineHeight)||fs*1.3));
  const over=()=>(!wOnly&&el.scrollHeight>el.clientHeight+Math.max(2,fs*.4))||el.scrollWidth>el.clientWidth+2||(maxL&&lines()>maxL);
  let g=250;while(over()&&fs>min&&g--){fs*=.985;el.style.fontSize=fs+'px';}
  if(over())window.__warnings.push('text does not fit: "'+el.textContent.trim().slice(0,40)+'"');
}
Promise.all([document.fonts.ready,...[...document.images].map(i=>i.decode().catch(()=>{}))]).then(()=>{
  [...document.images].forEach((im,k)=>{if(!im.naturalWidth)window.__warnings.push('picture '+(k+1)+' cannot be shown: Chrome needs JPG, PNG or WebP (an iPhone .HEIC photo must be converted first)');});
  document.querySelectorAll('[data-fit]').forEach(fitEl);
  const W=innerWidth,H=innerHeight;
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),range=document.createRange();
  while(walker.nextNode()){const n=walker.currentNode;if(!n.data.trim()||n.parentElement.closest('[data-bleed],script,style'))continue;
    range.selectNodeContents(n);const r=range.getBoundingClientRect();
    if(r.width&&(r.right>W+1||r.left<-1||r.bottom>H+1||r.top<-1))window.__warnings.push('text outside canvas: "'+n.data.trim().slice(0,30)+'"');}
  window.__ready=true;
});
</script>`;
const src=path.resolve(htmlFile),base=path.dirname(src);
const dataUri=p=>`data:${({'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.gif':'image/gif'})[path.extname(p).toLowerCase()]||'image/png'};base64,${fs.readFileSync(p).toString('base64')}`;
const local=s=>!/^(data:|https?:|file:)/.test(s);
let html=fs.readFileSync(src,'utf8');
for(const key of ['logo','logo_on_dark'])if(brand[key]&&fs.existsSync(path.join(path.dirname(brandFile),brand[key])))html=html.split(`{{${key}}}`).join(path.join(path.dirname(brandFile),brand[key]));
html=html.split('{{name}}').join(brand.name_ar||brand.name||'').split('{{handle}}').join(brand.handles?.x||'').split('{{website}}').join(brand.handles?.website||'');
html=html.replace(/(src)=(["'])([^"']+)\2/g,(m,a,qt,s)=>{if(!local(s))return m;const p=path.resolve(base,s);if(!fs.existsSync(p)){console.error('  ! image not found: '+s);return m;}return `${a}=${qt}${dataUri(p)}${qt}`;});
html=html.replace(/url\((['"]?)([^'")]+)\1\)/g,(m,qt,s)=>{if(!local(s)||s.startsWith('#'))return m;const p=path.resolve(base,s);if(!fs.existsSync(p)){console.error('  ! image not found: '+s);return m;}return `url('${dataUri(p)}')`;});
const head=`<meta charset='utf-8'><style>${fontFaces()}\n${css}</style>`;
html=html.includes('<head>')?html.replace('<head>','<head>'+head):`<!doctype html><html lang='ar' dir='rtl'><head>${head}</head><body>${html}</body></html>`;
if(!/<html[^>]*dir=/.test(html))html=html.replace('<html',"<html dir='rtl' lang='ar'");
html=html.replace('</body>',FIT_JS+'</body>');
let pw;
for(const p of ['playwright',(()=>{try{return path.join(execSync('npm root -g').toString().trim(),'playwright');}catch{return '';}})()]){try{if(p){pw=require(p);break;}}catch{}}
if(!pw){console.error('Playwright is missing. Run this once in the project folder: npm install');process.exit(1);}
const tmp=src.replace(/\.html?$/i,'')+`.${process.pid}.render.html`,out=path.resolve(opt('out')||src.replace(/\.html?$/i,'.png'));
fs.mkdirSync(path.dirname(out),{recursive:true});
(async()=>{
  const browser=await pw.chromium.launch({channel:'chrome',headless:true}).catch(e=>{if(/is not found/.test(e.message))return pw.chromium.launch({headless:true});throw new Error('Google Chrome is installed but could not start here. In Codex, run this command outside the sandbox (ask the user to allow it); do not install another browser.');});
  try{
    fs.writeFileSync(tmp,html);
    const page=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:Number(opt('scale')||1)});
    await page.goto(pathToFileURL(tmp).href);
    await page.waitForFunction('window.__ready===true',null,{timeout:30000});
    await page.screenshot({path:out,clip:{x:0,y:0,width:W,height:H}});
    for(const m of await page.evaluate('window.__warnings'))console.error('  ! '+m);
  }finally{await browser.close();fs.rmSync(tmp,{force:true});}
  console.log(`✓ ${out} (${W}×${H})`);
})().catch(e=>{console.error('✗ '+e.message);process.exitCode=1;});
