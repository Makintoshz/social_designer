/* Social Designer: deterministic editable native SVG renderer, no network. */
(function(){
'use strict';
const NS='http://www.w3.org/2000/svg';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const n=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;
const safe=s=>String(s).replace(/[^a-zA-Z0-9_-]/g,'-');
const metrics=new Map();
const previewUrls=new Map();
let fontReady=false;
function imageSrc(src,embed){
 const data=window.DESIGN_ASSETS?.[src]||src;
 if(embed||!data?.startsWith('data:'))return data;
 if(!previewUrls.has(data)){
  const [head,body]=data.split(',');
  const raw=atob(body), bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  previewUrls.set(data,URL.createObjectURL(new Blob([bytes],{type:head.slice(5).split(';')[0]})));
 }
 return previewUrls.get(data);
}
function fontCss(template){
 const used=new Set(template.layers.filter(l=>l.type==='text').map(l=>l.fontFamily||'Cairo'));
 return (window.DESIGN_FONTS||[]).filter(f=>used.has(f.family)).map(f=>f.css).join('\n');
}
function measure(t,l,size){
 const key=[l.fontFamily,l.fontWeight,size,t].join('|');
 if(metrics.has(key))return metrics.get(key);
 const ctx=document.createElement('canvas').getContext('2d');ctx.textRendering='optimizeLegibility';ctx.direction=/[A-Za-z\u0590-\u08ff]/.exec(t)?.[0]>'z'?'rtl':'ltr'; // as SVG text is drawn: kerning and spaces too
 ctx.font=`${l.fontWeight||700} ${size}px "${l.fontFamily||'Cairo'}"`;
 const w=ctx.measureText(t).width;metrics.set(key,w);return w;
}
function textSize(l){
 let s=n(l.fontSize,48);if(l.autoFit===false)return s;
 const lines=String(l.text??'').split('\n');
 const width=Math.max(...lines.map(t=>measure(t,l,s)),1);
 const height=s*(.98+(lines.length-1)*n(l.lineHeight,1.3));
 const ratio=Math.min(1,n(l.width,9999)/width,n(l.height,9999)/height);
 return Math.max(6,s*ratio);
}
function validate(template){
 if(!template||typeof template!=='object'||!Array.isArray(template.layers))throw new Error('ملف المشروع غير صالح');
 const clone=JSON.parse(JSON.stringify(template));
 clone.width=Math.max(100,Math.min(8000,n(clone.width,1080)));
 clone.height=Math.max(100,Math.min(8000,n(clone.height,1350)));
 if(clone.layers.length>500)throw new Error('عدد الطبقات أكبر من الحد المسموح');
 const allowed=['rect','ellipse','path','text','image','gradient'];
 const local=/^(data:image\/(png|jpe?g|webp|gif);base64,|\.\.\/photos\/|\.\.\/assets\/)/i; // no web addresses: opening a file must not contact anyone
 if(clone.reference&&!local.test(clone.reference))delete clone.reference;
 const web=/url|\\/i; // a colour can hide an address too: url(…)
 if(web.test(clone.background))delete clone.background;
 for(const [i,l] of clone.layers.entries()){
  if(!allowed.includes(l.type))throw new Error('نوع طبقة غير مدعوم');
  l.id=String(l.id||`layer-${i}`);l.name=String(l.name||l.id);
  for(const k of ['x','y','width','height','opacity','rotation','fontSize','strokeWidth'])if(k in l)l[k]=n(l[k],0);
  for(const k of ['fill','stroke'])if(web.test(l[k]))delete l[k];
  if(l.src&&!local.test(l.src))throw new Error('مصدر الصورة غير مدعوم؛ اختر صورة من جهازك');
 }
 return clone;
}
function svg(t,opts={}){
 const embed=opts.embed!==false;
 const tid=safe(t.id||'design')+'-'+safe(opts.idPrefix||'');
 const defs=[];
 if(embed)defs.push(`<style>${fontCss(t)}</style>`);
 let out=t.transparentBackground?'':`<rect width="${n(t.width,1080)}" height="${n(t.height,1350)}" fill="${esc(t.background||'#fff')}"/>`;
 for(const [i,l] of t.layers.entries()){
  if(l.hidden)continue;
  const id=`${tid}-${i}`;
  const w=Math.max(0,n(l.width)),h=Math.max(0,n(l.height)),x=n(l.x),y=n(l.y);
  const fill=esc(l.fill||'none'),stroke=l.stroke?` stroke="${esc(l.stroke)}" stroke-width="${n(l.strokeWidth,1)}"`:'';
  let body='';
  if(l.type==='rect')body=`<rect width="${w}" height="${h}" rx="${n(l.radius)}" fill="${fill}"${stroke}/>`;
  else if(l.type==='ellipse')body=`<ellipse cx="${w/2}" cy="${h/2}" rx="${w/2}" ry="${h/2}" fill="${fill}"${stroke}/>`;
  else if(l.type==='path'){
   const tr=l.viewWidth&&l.viewHeight?` transform="scale(${w/n(l.viewWidth,1)} ${h/n(l.viewHeight,1)})"`:'';
   body=`<path d="${esc(l.d)}" fill="${fill}"${stroke}${tr}/>`;
  }else if(l.type==='gradient'){
   const stops=l.stops||[{offset:0,color:l.from||'#fff'},{offset:1,color:l.to||'#000'}];
   defs.push(`<linearGradient id="${id}-gradient" x1="0" y1="0" x2="${l.vertical===false?'1':'0'}" y2="${l.vertical===false?'0':'1'}">${stops.map(s=>`<stop offset="${n(s.offset)}" stop-color="${esc(s.color)}" stop-opacity="${n(s.opacity,1)}"/>`).join('')}</linearGradient>`);
   body=`<rect width="${w}" height="${h}" fill="url(#${id}-gradient)"/>`;
  }else if(l.type==='text'){
   const size=textSize(l);const lines=String(l.text??'').split('\n');
   const dir=l.direction||'rtl',align=l.align||'right';
   const base=n(l.baseline,.94);
   const attrs=`fill="${esc(l.fill||'#000')}" font-family="${esc(l.fontFamily||'Cairo')}" font-size="${size}" font-weight="${n(l.fontWeight,700)}" text-anchor="middle" direction="${dir==='ltr'?'ltr':'rtl'}" style="white-space:pre;unicode-bidi:plaintext" xml:space="preserve"`;
   // One <text> per line: lines sharing a <text> form one bidi paragraph in Chrome, which can swap Arabic glyphs between lines.
   body=lines.map((line,j)=>{
    // Every line hangs on its own middle: «start» and «end» of Arabic text are swapped in programs that ignore «direction».
    const length=l.textLengths?.[j]??l.textLength,half=(n(length)||measure(line,l,size))/2,tx=align==='center'?w/2:align==='right'?w-half:half;
    return `<text ${attrs} x="${tx}" y="${size*base+j*size*n(l.lineHeight,1.3)}"${length?` textLength="${n(length)}" lengthAdjust="spacingAndGlyphs"`:''}>${esc(line)}</text>`;
   }).join('');
  }else if(l.type==='image'){
   const src=imageSrc(l.src,embed),info=window.DESIGN_IMAGE_SIZES?.[l.src]||l.imageSize;
   let attr='';
   if(l.clipPath){const clipScale=l.clipViewWidth&&l.clipViewHeight?` transform="scale(${w/n(l.clipViewWidth,1)} ${h/n(l.clipViewHeight,1)})"`:'';defs.push(`<clipPath id="${id}-clip"><path d="${esc(l.clipPath)}"${clipScale}/></clipPath>`);attr+=` clip-path="url(#${id}-clip)"`;}
   if(l.filter==='grayscale'){defs.push(`<filter id="${id}-gray"><feColorMatrix type="saturate" values="0"/></filter>`);attr+=` filter="url(#${id}-gray)"`;}
   const c=l.crop;
   if(c){
    const iw=n(info?.width)||n(l.sourceWidth)||n(c.x)+n(c.width),ih=n(info?.height)||n(l.sourceHeight)||n(c.y)+n(c.height);
    body=`<g${attr}><svg width="${w}" height="${h}" viewBox="${n(c.x)} ${n(c.y)} ${n(c.width,1)} ${n(c.height,1)}" preserveAspectRatio="${l.fit==='contain'?'xMidYMid meet':l.fit==='stretch'?'none':'xMidYMid slice'}" overflow="hidden"><image href="${esc(src)}" width="${iw}" height="${ih}"/></svg></g>`;
   }else body=`<image href="${esc(src)}" width="${w}" height="${h}" preserveAspectRatio="${l.fit==='stretch'?'none':`xMidYMid ${l.fit==='contain'?'meet':'slice'}`}"${attr}/>`;
  }
  out+=`<g data-layer-id="${esc(l.id)}" data-layer-name="${esc(l.name||l.id)}" opacity="${Math.max(0,Math.min(1,n(l.opacity,1)))}" transform="translate(${x} ${y})${l.rotation?` rotate(${n(l.rotation)} ${w/2} ${h/2})`:''}">${body}</g>`;
 }
 return `<svg xmlns="${NS}" xmlns:xlink="http://www.w3.org/1999/xlink" width="${n(t.width,1080)}" height="${n(t.height,1350)}" viewBox="0 0 ${n(t.width,1080)} ${n(t.height,1350)}" role="img" aria-label="${esc(t.name||'تصميم قابل للتعديل')}"><title>${esc(t.name)}</title><defs>${defs.join('')}</defs>${out}</svg>`;
}
function render(container,t,opts={}){container.innerHTML=svg(t,{embed:false,...opts});return container.firstElementChild;}
async function hydrateTemplates(templates){
 if(!document.getElementById('design-fonts')){const style=document.createElement('style');style.id='design-fonts';style.textContent=window.DESIGN_FONT_CSS||'';document.head.append(style);}
 const loads=[];
 const faces=new Set();
 for(const t of templates)for(const l of t.layers){
  if(l.type==='text')faces.add(`${l.fontWeight||700} 32px "${l.fontFamily||'Cairo'}"`);
  if(l.type==='image'&&!window.DESIGN_IMAGE_SIZES?.[l.src]&&!l.imageSize){
   loads.push(new Promise(resolve=>{const img=new Image();img.onload=()=>{l.imageSize={width:img.naturalWidth,height:img.naturalHeight};resolve();};img.onerror=resolve;img.src=imageSrc(l.src,true);}));
  }
 }
 await Promise.all([...faces].map(f=>document.fonts.load(f).catch(()=>null)));
 await Promise.all(loads);await document.fonts.ready;metrics.clear();fontReady=true;return templates;
}
function project(template){
 const t=JSON.parse(JSON.stringify(template));
 for(const l of t.layers)if(l.type==='image'){
  l.imageSize=l.imageSize||window.DESIGN_IMAGE_SIZES?.[l.src];
  l.src=imageSrc(l.src,true);
 }
 if(t.reference)t.reference=imageSrc(t.reference,true);
 return t;
}
window.DesignerEngine={svg,render,hydrateTemplates,project,validate,textSize,embeddedSrc:src=>imageSrc(src,true),escapeXml:esc,get fontsCss(){return window.DESIGN_FONT_CSS||''},get ready(){return fontReady}};
})();
