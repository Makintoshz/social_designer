/* Social Designer — local, dependency-free, Arabic template editor. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const clone = value => JSON.parse(JSON.stringify(value));
  const STORAGE_PREFIX = 'social-designer:draft:v1:';
  const THEME_KEY = 'social-designer:theme:v1';
  const PLACE_KEY = 'social-designer:library-place:v1';
  const ALLOWED_TYPES = new Set(['rect', 'ellipse', 'path', 'text', 'image', 'gradient']);
  const names = {text:['Text','نص'],image:['Image','صورة'],rect:['Rectangle','مستطيل'],ellipse:['Circle','دائرة'],path:['Shape','شكل'],gradient:['Gradient','تدرج']};
  const typeName = type => names[type]?L(...names[type]):L('Element','عنصر');
  // Sections are named once, in the page's collection links (English text, Arabic in data-ar).
  const groupOf = t => t.section||t.category;
  const groupName = key => document.querySelector(`.collection-links [data-section="${CSS.escape(key)}"] .section-name`)?.textContent||key;
  // Arabic nouns change with the number: نص واحد، نصان، 3 نصوص، 11 نصًا، 100 نص.
  const arCount = (n,one,two,few,many,other,shown=n) => {const form=new Intl.PluralRules('ar').select(n);return form==='one'?one:form==='two'?two:`${shown} ${({few,many})[form]||other}`;};
  const symbols = {text:'T',image:'▧',rect:'□',ellipse:'○',path:'◇',gradient:'▥'};
  const state = {templates:[],defaults:new Map(),drafts:new Map(),histories:new Map(),current:null,lastId:null,selected:null,collection:'latest',latestRelease:null,category:'all',query:'',view:'library',editKey:null,saveTimer:null,toastTimer:null,drag:null,reference:false,imageMode:'replace',busy:false,dirty:new Set(),unsaved:new Set(),imported:new Set()};
  const IMPORTED_KEY = 'social-designer:imported:v1';
  const draftKey = id => {const r=state.defaults.get(id)?.revision;return STORAGE_PREFIX+id+(r?':'+r:'');};
  const engine = () => window.DesignerEngine;
  const selectedLayer = () => state.current?.layers.find(layer => layer.id === state.selected);
  const history = () => { const id=state.current.id; if(!state.histories.has(id))state.histories.set(id,{undo:[],redo:[]});return state.histories.get(id); };
  const escape = value => String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const hex = (value, fallback='#000000') => /^#[\da-f]{6}$/i.test(value || '') ? value : /^#[\da-f]{3}$/i.test(value || '') ? '#'+value.slice(1).split('').map(c=>c+c).join('') : fallback;
  const slug = value => (String(value || 'design').replace(/[^a-zA-Z0-9_-]/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'') || 'design');
  // People type Arabic without hamza, shadda or the dots of «ة», and with Arabic digits: compare the bare letters.
  const plain = s => String(s??'').toLowerCase().normalize('NFD').replace(/\p{M}|ـ/gu,'').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632).trim();
  const uniqueId = prefix => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`;
  const inCollection = (template,value=state.collection) => value==='all'||(value==='women'?(template.section==='salons-women'||template.category==='صالونات نسائية'):value==='latest'?(state.latestIds?.size?state.latestIds.has(template.id):!!state.latestRelease&&template.release===state.latestRelease):template.collection===value);

  function applyTheme(theme, persist=false) {
    const dark=theme!=='light';theme=dark?'dark':'light';
    document.documentElement.dataset.theme=theme;
    document.documentElement.style.colorScheme=theme;
    document.querySelector('meta[name="theme-color"]').content=dark?'#141922':'#f8fafc';
    $('theme-toggle').setAttribute('aria-pressed',String(dark));
    $('theme-toggle').title=dark?L('Switch to light mode','التبديل إلى الوضع الفاتح'):L('Switch to dark mode','التبديل إلى الوضع الداكن');
    if(persist){try{localStorage.setItem(THEME_KEY,theme);}catch(_){/* Session choice still works when storage is unavailable. */}}
  }

  function toast(message, error=false) {
    clearTimeout(state.toastTimer); $('toast').textContent=message; $('toast').classList.toggle('error',error);$('toast').hidden=false;
    state.toastTimer=setTimeout(()=>$('toast').hidden=true,error?8000:5000);
  }
  function report(error, message) { console.error(error);toast(message || L('That did not work. Save the project and try again.','تعذّر إكمال العملية. احفظ المشروع وحاول مرة أخرى.'),true); }
  // Kept as a pair so the status line can follow a language change.
  function setStatus(en,ar) { state.status=[en,ar];$('draft-status').textContent=L(en,ar); }
  function pushHistory() {
    const h=history();h.undo.push(clone(state.current));if(h.undo.length>30)h.undo.shift();h.redo=[];
  }
  function queueSave() {
    state.drafts.set(state.current.id,state.current);state.dirty.add(state.current.id);setStatus('Saving the draft…','جارٍ حفظ المسودة…');clearTimeout(state.saveTimer);
    const id=state.current.id;
    state.saveTimer=setTimeout(()=>saveDraft(id),650);
  }
  function saveDraft(id) {
    const template=state.drafts.get(id);if(!template||!state.dirty.has(id))return;
    const json=JSON.stringify(template);
    try {if(!state.imported.has(id)&&json===JSON.stringify(state.defaults.get(id)))localStorage.removeItem(draftKey(id));else localStorage.setItem(draftKey(id),json);state.unsaved.delete(id);state.dirty.delete(id);if(state.current?.id===id)setStatus('Draft saved on this device','حُفظت المسودة على هذا الجهاز');}
    catch(error){if(!state.unsaved.has(id))toast(L('This browser is out of space for drafts. Press “Save project” before you close the page.','امتلأت مساحة المسودات في المتصفح. اضغط «حفظ مشروع» قبل إغلاق الصفحة.'),true);state.unsaved.add(id);if(state.current?.id===id)setStatus('Save the project file to keep your changes','احفظ ملف المشروع للاحتفاظ بالتعديلات');}
  }
  function commit(mutator,{key=null,properties=true,layers=true}={}) {
    if(!state.current)return;
    if(!key || state.editKey!==key)pushHistory();state.editKey=key;
    mutator(state.current);queueSave();renderStage();if(layers)renderLayers();if(properties)renderProperties();updateHeader();updateHistoryButtons();
  }
  function updateHistoryButtons(){const h=state.current?history():{undo:[],redo:[]};$('undo').disabled=!h.undo.length;$('redo').disabled=!h.redo.length;}
  function undoRedo(direction) {
    if(!state.current)return;const h=history();const source=direction==='undo'?h.undo:h.redo;if(!source.length)return;
    const destination=direction==='undo'?h.redo:h.undo;destination.push(clone(state.current));state.current=source.pop();state.editKey=null;
    if(!state.current.layers.some(l=>l.id===state.selected))state.selected=null;
    queueSave();renderEditor();
  }
  function updateHeader(){const t=state.current;if(!t)return;$('project-title').textContent=t.name;$('project-dimensions').textContent=`${t.width} × ${t.height} px`;$('canvas-name').textContent=state.reference?L('Design · reference','التصميم · المرجع'):L('Preview','المعاينة');$('toggle-reference').hidden=!t.reference;$('toggle-reference').textContent=t.collection==='originals'?L('Inspiration','مرجع الإلهام'):L('Show the reference','عرض المرجع');$('reference-preview').querySelector('span').textContent=t.collection==='originals'?L('Inspiration','مرجع الإلهام'):L('Previous reference','المرجع السابق');}
  function setView(view) {
    state.view=view;$('library-view').hidden=view!=='library';$('editor-view').hidden=view!=='editor';
    $('show-library').classList.toggle('active',view==='library');$('show-editor').classList.toggle('active',view==='editor');
    if(view==='editor'){requestAnimationFrame(fitStage);window.scrollTo({top:0,behavior:'instant'});}else{renderGallery();revealLast();}
  }
  // Bring the last opened design back into view (it is highlighted by renderGallery).
  function revealLast(){
    const card=state.lastId&&$('template-gallery').querySelector(`[data-template-id="${CSS.escape(state.lastId)}"]`);
    if(card){card.scrollIntoView({block:'center',behavior:'instant'});card.focus({preventScroll:true});}else window.scrollTo({top:0,behavior:'instant'});
  }
  function rememberPlace(){try{sessionStorage.setItem(PLACE_KEY,JSON.stringify({collection:state.collection,category:state.category,query:state.query,lastId:state.lastId}));}catch(_){}}
  const templateUrl = id => `${location.pathname}?template=${encodeURIComponent(id)}&collection=${encodeURIComponent(state.collection)}`;
  // Leave the editor through browser history when we pushed an entry, so Back and the in-app button agree.
  function goLibrary(){if(window.history.state?.template)window.history.back();else{if(location.search)window.history.replaceState(null,'',location.pathname);setView('library');}}
  function chooseTemplate(id) {
    if(state.current){clearTimeout(state.saveTimer);saveDraft(state.current.id);}
    const source=state.drafts.get(id)||state.defaults.get(id);if(!source)return;
    state.lastId=id;rememberPlace();
    state.current=clone(source);state.drafts.set(id,state.current);state.selected=null;state.editKey=null;state.reference=false;
    $('toggle-reference').setAttribute('aria-pressed','false');$('reference-preview').hidden=true;$('show-editor').disabled=false;
    setView('editor');renderEditor();$('back-library').focus({preventScroll:true});setStatus('Ready to edit','جاهز للتعديل');
  }
  function renderIntro(){
    const brands=new Set(state.templates.filter(t=>t.collection==='originals').map(t=>t.brand).filter(Boolean)).size;
    $('library-eyebrow').textContent=brands?L(`Original designs · ${brands} ${brands===1?'identity':'identities'}`,`مجموعة أصلية، ${arCount(brands,'هوية واحدة','هويتان','هويات متنوعة','هوية متنوعة','هوية متنوعة',new Intl.NumberFormat('ar-KW').format(brands))}`):L('Your design library','مكتبة تصاميمك');
  }
  // Rebuilding a list removes the focused button: give the focus to its new copy.
  function refill(box,html){const a=box.contains(document.activeElement)&&document.activeElement;const same=a&&[...a.attributes].filter(x=>x.name.startsWith('data-')).map(x=>`[${x.name}="${CSS.escape(x.value)}"]`).join(''),key=state.editKey;box.innerHTML=html;if(same)box.querySelector(same)?.focus({preventScroll:true});state.editKey=key;}
  function renderFilters(){
    const collections=[...(state.latestRelease?[['latest',L('Latest additions','آخر الإضافات')]]:[]),['originals',L('Original designs','كل التصاميم الأصلية')],['women',L("Women's salons",'الصالونات النسائية')],...(state.templates.some(t=>t.collection==='references')?[['references',L('Previous references','المراجع السابقة')]]:[]),['all',L('All designs','كل التصاميم')]];
    refill($('collection-filters'),collections.map(([value,label])=>{const count=state.templates.filter(t=>inCollection(t,value)).length;return `<button data-collection="${value}" class="collection-tab ${state.collection===value?'active':''}" aria-pressed="${state.collection===value}">${label}<span>${count}</span></button>`}).join(''));
    const groups=[...new Set(state.templates.filter(t=>inCollection(t)).map(groupOf).filter(Boolean))];
    refill($('category-filters'),[['all',L('All sections','كل القوالب')],...groups.map(key=>[key,groupName(key)])].map(([value,label])=>`<button class="filter-button ${state.category===value?'active':''}" data-category="${escape(value)}" aria-pressed="${state.category===value}">${escape(label)}</button>`).join(''));
  }
  function renderGallery(){
    if(!engine())return;const filtered=state.templates.filter(t=>inCollection(t)&&(state.category==='all'||groupOf(t)===state.category)&&plain(state.query).split(/\s+/).every(word=>plain(`${t.name} ${t.brand||''} ${t.category} ${groupName(groupOf(t)||'')} ${groupOf(t)||''} ${t.id} ${t.layers.map(l=>l.text||'').join(' ')}`).includes(word)));
    $('template-count').textContent=state.templates.filter(t=>inCollection(t)).length;
    $('template-gallery').innerHTML=filtered.map(t=>{
      let preview='';try{preview=engine().svg(t,{embed:false,selection:null,idPrefix:'gallery'});}catch(error){console.error(error);preview=`<span>${L('No preview','المعاينة غير متوفرة')}</span>`;}
      const count=t.layers.filter(l=>l.type==='text').length;const index=parseInt(t.id,10)||state.templates.findIndex(item=>item.id===t.id)+1;
      const last=t.id===state.lastId;
      return `<a class="template-card${last?' last-opened':''}" href="${escape(templateUrl(t.id))}" data-template-id="${escape(t.id)}" aria-label="${L('Edit','تعديل')} ${escape(t.name)}${last?L(' — last opened',' — آخر تصميم فتحته'):''}"><span class="card-preview" aria-hidden="true">${preview}<span class="card-number">${String(index).padStart(2,'0')}</span>${last?`<span class="card-last">${L('Last opened','آخر تصميم فتحته')}</span>`:''}</span><span class="card-details"><span><span class="card-title"><bdi>${escape(t.name)}</bdi></span><span class="card-subtitle"><bdi>${escape(t.brand||t.category||L('Design','قالب'))}</bdi> · ${L(`${count} ${count===1?'text':'texts'}`,arCount(count,'نص واحد','نصان','نصوص','نصًا','نص'))} · <bdi>${t.width} × ${t.height}</bdi></span></span><span class="card-open" aria-hidden="true">${L('↗','↖')}</span></span></a>`;
    }).join('');$('empty-search').hidden=filtered.length>0;
    $('empty-search').textContent=state.templates.length?L('No design matches. Try another word.','لم نجد قالبًا بهذا الاسم. جرّب كلمة أخرى.'):L('No designs yet. Open this folder in Claude Code or Codex and ask for some, for example: “Design 4 posts for every section”. They will appear here.','لا توجد تصاميم بعد. افتح هذا المجلد في Claude Code أو Codex واكتب طلبك، مثل: «ابي تسوي تصاميم متعدده كل قسم صمم ٣ الى ٤ تصاميم»، وستظهر هنا.');
    rememberPlace();
  }
  function renderEditor(){updateHeader();renderStage();renderLayers();renderProperties();updateHistoryButtons();requestAnimationFrame(fitStage);}
  function renderStage(){
    if(!state.current)return;
    $('stage').classList.toggle('transparent',!!state.current.transparentBackground);
    engine().render($('stage'),state.current,{embed:false,selection:null,idPrefix:'editor'});
    const svg=$('stage').querySelector('svg');if(!svg)return;
    svg.setAttribute('aria-label',state.current.name);svg.setAttribute('role','img');
    const l=selectedLayer();$('stage').style.touchAction=l&&!l.hidden&&!l.locked?'none':''; // a finger drags the selected element; with nothing selected it scrolls the page
    if(l&&!l.hidden){
      const namespace='http://www.w3.org/2000/svg';const group=document.createElementNS(namespace,'g');group.setAttribute('data-editor-selection','true');group.setAttribute('pointer-events','none');
      if(l.rotation)group.setAttribute('transform',`rotate(${l.rotation} ${l.x+l.width/2} ${l.y+l.height/2})`);
      const box=document.createElementNS(namespace,'rect');
      Object.entries({x:l.x,y:l.y,width:Math.max(1,l.width),height:Math.max(1,l.height),fill:'none',stroke:l.locked?'#f59e0b':'#2563eb','stroke-width':1.5,'vector-effect':'non-scaling-stroke','stroke-dasharray':l.locked?'5 4':'none'}).forEach(([k,v])=>box.setAttribute(k,v));group.appendChild(box);
      if(!l.locked){const handle=document.createElementNS(namespace,'rect');const scale=state.current.width/Math.max(1,$('stage').getBoundingClientRect().width);const size=9*scale;Object.entries({x:l.x+l.width-size/2,y:l.y+l.height-size/2,width:size,height:size,fill:'#ffffff',stroke:'#2563eb','stroke-width':1.5,'vector-effect':'non-scaling-stroke','data-resize-id':l.id,'pointer-events':'all'}).forEach(([k,v])=>handle.setAttribute(k,v));handle.style.cursor='nwse-resize';group.appendChild(handle);}
      svg.appendChild(group);
    }
  }
  function fitStage(){
    if(state.view!=='editor'||!state.current)return;
    const area=$('stage-scroller');const styles=getComputedStyle(area);const availableWidth=area.clientWidth-parseFloat(styles.paddingLeft)-parseFloat(styles.paddingRight);const availableHeight=area.clientHeight-parseFloat(styles.paddingTop)-parseFloat(styles.paddingBottom);
    const width=state.reference?(availableWidth-parseFloat(styles.gap||24))/2:availableWidth;
    const factor=Math.min(width/state.current.width,availableHeight/state.current.height,1);const safeFactor=Math.max(.03,factor);
    $('stage').style.width=`${Math.floor(state.current.width*safeFactor)}px`;$('stage').style.height=`${Math.floor(state.current.height*safeFactor)}px`;
    $('reference-preview').style.width=`${Math.floor(state.current.width*safeFactor)}px`;$('reference-preview').style.height=`${Math.floor(state.current.height*safeFactor)}px`;
    $('reference-image').style.height='100%';$('canvas-zoom').textContent=`${Math.round(safeFactor*100)}%`;
  }
  function renderLayers(){
    const t=state.current;$('layer-count').textContent=t.layers.length;
    refill($('layer-list'),t.layers.slice().reverse().map(l=>`<div class="layer-row ${l.id===state.selected?'selected':''} ${l.hidden?'hidden-layer':''}" data-layer-row="${escape(l.id)}"><button class="layer-select" data-select-id="${escape(l.id)}" aria-pressed="${l.id===state.selected}" title="${escape(l.name||typeName(l.type))}"><span class="layer-symbol" aria-hidden="true">${symbols[l.type]||'◇'}</span><span class="layer-label" dir="auto">${escape(l.name||(l.type==='text'?l.text.slice(0,22):typeName(l.type)))}</span></button><button class="layer-mini" data-action="visibility" data-id="${escape(l.id)}" aria-pressed="${!l.hidden}" aria-label="${l.hidden?L('Show','إظهار'):L('Hide','إخفاء')} ${escape(l.name||typeName(l.type))}" title="${l.hidden?L('Show','إظهار'):L('Hide','إخفاء')}">${l.hidden?'◌':'◉'}</button><button class="layer-mini" data-action="lock" data-id="${escape(l.id)}" aria-pressed="${!!l.locked}" aria-label="${l.locked?L('Unlock','فتح قفل'):L('Lock','قفل')} ${escape(l.name||typeName(l.type))}" title="${l.locked?L('Unlock','فتح القفل'):L('Lock','قفل')}">${l.locked?'▣':'▫'}</button></div>`).join(''));
    const layer=selectedLayer();const index=layer?t.layers.indexOf(layer):-1;
    $('layer-up').disabled=!layer||layer.locked||index===t.layers.length-1;$('layer-down').disabled=!layer||layer.locked||index===0;
    $('duplicate-layer').disabled=!layer;$('delete-layer').disabled=!layer||layer.locked;
  }
  function setValue(id,value){$(id).value=value??'';}
  function appScreens(){return (state.current?.appScreens||[]).filter(s=>s&&typeof s.id==='string'&&Array.isArray(s.uiLayerIds)&&state.current.layers.some(l=>l.id===s.layerId&&l.type==='image'));}
  function renderAppScreens(){
    const screens=appScreens(),select=$('app-screen-select'),previous=select.value;
    $('app-screen-tools').hidden=!screens.length;
    select.innerHTML=screens.map(s=>`<option value="${escape(s.id)}">${escape(s.name||L('App screen','شاشة التطبيق'))}</option>`).join('');
    select.value=screens.some(s=>s.id===previous)?previous:screens[0]?.id||'';
    const screen=screens.find(s=>s.id===select.value),image=screen&&state.current.layers.find(l=>l.id===screen.layerId);
    $('restore-app-screen').disabled=!image||!!image.hidden;$('replace-app-screen').disabled=!image||!!image.locked;
  }
  function restoreAppScreen(){
    const screen=appScreens().find(s=>s.id===$('app-screen-select').value);if(!screen)return;
    commit(t=>{
      for(const id of screen.uiLayerIds){const l=t.layers.find(l=>l.id===id);if(l)l.hidden=screen.sampleVisibility?.[id]??false;}
      const image=t.layers.find(l=>l.id===screen.layerId);image.hidden=true;delete screen.sampleVisibility;state.selected=null;
    });toast(L('The sample interface is back, with its editable elements.','رجعت الواجهة النموذجية بعناصرها القابلة للتعديل.'));
  }
  function renderLogoDownloads(){
    const id=state.current.id,original=(window.LOGO_TEMPLATES||[]).find(t=>t.id===id),show=!!original&&/^[a-zA-Z0-9_-]+$/.test(id);
    $('logo-tools').hidden=!show;
    $('logo-downloads').innerHTML=show?[['primary.svg',L('Transparent SVG','SVG شفاف')],['primary.png',L('Transparent PNG','PNG شفاف')],['primary-dark.svg',L('For dark backgrounds','للخلفيات الداكنة')],['icon.svg',L('Icon SVG','الأيقونة SVG')],['icon.png',L('Icon PNG','الأيقونة PNG')],['primary-mono.svg',L('One color','لون واحد')]].map(([file,label])=>`<a class="button" download href="../q8line/02-logos/source/${id}-exports/${file}">${label}</a>`).join(''):'';
  }
  function renderProperties(){
    const l=selectedLayer(),t=state.current;
    renderAppScreens();
    renderLogoDownloads();
    $('transparent-background').checked=!!t.transparentBackground;
    $('no-selection').hidden=!!l;$('layer-properties').hidden=!l;$('properties-heading').textContent=l?L('Element','خصائص العنصر'):L('Design','خصائص التصميم');$('selected-type').textContent=l?typeName(l.type):'';
    setValue('design-name',t.name);setValue('background-color',hex(t.background,'#ffffff'));setValue('background-color-text',t.background||'#ffffff');$('template-notes').textContent=L(t.notes_en||t.notes||'',t.notes||'');
    if(!l)return;
    setValue('layer-name',l.name||typeName(l.type));$('layer-visible').checked=!l.hidden;$('layer-locked').checked=!!l.locked;$('editable-properties').disabled=!!l.locked;
    $('text-properties').hidden=l.type!=='text';$('image-properties').hidden=l.type!=='image';$('color-properties').hidden=!['text','rect','ellipse','path'].includes(l.type);$('gradient-properties').hidden=l.type!=='gradient';$('shape-properties').hidden=!['rect','ellipse','path'].includes(l.type);
    ['x','y','width','height'].forEach(p=>setValue('layer-'+p,Math.round((Number(l[p])||0)*100)/100));setValue('layer-rotation',l.rotation||0);setValue('layer-opacity',Math.round((l.opacity??1)*100));
    setValue('layer-color',hex(l.fill,'#000000'));setValue('layer-color-text',l.fill||'#000000');setValue('layer-radius',l.radius||0);$('layer-radius').disabled=l.type!=='rect'||!!l.locked;setValue('stroke-width',l.strokeWidth||0);setValue('stroke-color',hex(l.stroke));
    if(l.type==='text'){
      setValue('text-content',l.text);$('text-content').dir=l.direction||'rtl';if(![...$('font-family').options].some(o=>o.value===l.fontFamily)){const o=document.createElement('option');o.value=l.fontFamily;o.textContent=l.fontFamily;$('font-family').appendChild(o);}setValue('font-family',l.fontFamily||'Cairo');{const faces=(window.DESIGN_FONTS||[]).filter(f=>f.family===(l.fontFamily||'Cairo')).map(f=>f.weight.split(' ').map(Number));for(const o of $('font-weight').options)o.hidden=faces.length>0&&!faces.some(([a,b=a])=>+o.value>=a&&+o.value<=b);}setValue('font-size',l.fontSize||48);setValue('font-weight',l.fontWeight||400);setValue('text-align',l.align||'center');setValue('text-direction',l.direction||'rtl');setValue('line-height',l.lineHeight||1.3);$('text-autofit').checked=l.autoFit!==false;
    }
    if(l.type==='image'){setValue('image-fit',l.fit||'cover');$('image-grayscale').checked=l.filter==='grayscale';}
    if(l.type==='gradient'){setValue('gradient-from',hex(l.from||l.stops?.[0]?.color));setValue('gradient-to',hex(l.to||l.stops?.[l.stops.length-1]?.color,'#ffffff'));}
  }
  function selectLayer(id){state.selected=id;state.editKey=null;renderStage();renderLayers();renderProperties();}
  function preserveResizeBasis(layer) {
    if(layer.type==='path'&&!layer.viewWidth){layer.viewWidth=layer.width;layer.viewHeight=layer.height;}
    if(layer.type==='image'&&layer.clipPath&&!layer.clipViewWidth){layer.clipViewWidth=layer.width;layer.clipViewHeight=layer.height;}
  }
  function updateLayer(property,value,{field=property,clearTextFit=false}={}) {
    const l=selectedLayer();if(!l||l.locked&&!['locked','hidden','name'].includes(property))return;
    commit(()=>{if(property==='width'||property==='height')preserveResizeBasis(l);l[property]=value;if(property==='strokeWidth'&&value>0&&!l.stroke)l.stroke=$('stroke-color').value;if(clearTextFit){delete l.textLength;delete l.textLengths;}},{key:`${l.id}:${field}`,properties:false,layers:['name','hidden','locked','text'].includes(property)});
    if(property==='locked'||property==='hidden')renderProperties();
  }
  async function refreshFonts(){const id=state.current?.id;if(!id)return;try{await engine().hydrateTemplates([state.current]);if(state.current?.id===id)renderStage();}catch(error){report(error,L('This font could not be loaded. Try another one.','تعذّر تحميل الخط المحلي. جرّب خطًا آخر.'));}}
  function bindNumber(id,property,{min=-100000,max=100000,scale=1}={}){$(id).addEventListener('input',()=>{if($(id).value.trim()==='')return;const value=Number($(id).value);if(Number.isFinite(value))updateLayer(property,Math.min(max,Math.max(min,value))*scale,{field:id});});}
  function addLayer(type){
    if(!state.current)return;const t=state.current;const id=uniqueId(type);
    const l=type==='text'?{id,type,name:L('New text','نص جديد'),text:L('Write your text here','اكتب نصّك هنا'),x:Math.round(t.width*.15),y:Math.round(t.height*.4),width:Math.round(t.width*.7),height:130,fontFamily:'Cairo',fontSize:64,fontWeight:700,fill:'#16243b',align:'center',direction:'rtl',lineHeight:1.3,autoFit:true}:{id,type:'rect',name:L('New shape','شكل جديد'),x:Math.round(t.width*.25),y:Math.round(t.height*.35),width:Math.round(t.width*.5),height:Math.round(t.height*.2),fill:'#2563eb',radius:12};
    commit(()=>{t.layers.push(l);state.selected=id;});
  }
  function duplicateLayer(){const l=selectedLayer();if(!l)return;commit(t=>{const copied=clone(l);copied.id=uniqueId(l.type);copied.name=(l.name||typeName(l.type))+L(' — copy',' — نسخة');copied.x+=24;copied.y+=24;copied.locked=false;t.layers.splice(t.layers.indexOf(l)+1,0,copied);state.selected=copied.id;});}
  function deleteLayer(){const l=selectedLayer();if(!l||l.locked)return;commit(t=>{t.layers=t.layers.filter(item=>item.id!==l.id);state.selected=null;});}
  function moveLayer(direction){const l=selectedLayer();if(!l||l.locked)return;const index=state.current.layers.indexOf(l),target=index+direction;if(target<0||target>=state.current.layers.length)return;commit(t=>{[t.layers[index],t.layers[target]]=[t.layers[target],t.layers[index]];});}
  function getStagePoint(event){const rect=$('stage').getBoundingClientRect();return{x:(event.clientX-rect.left)*state.current.width/rect.width,y:(event.clientY-rect.top)*state.current.height/rect.height};}
  function startDrag(event){
    if(event.button!==0||!state.current)return;
    if(document.activeElement!==$('stage'))document.activeElement?.blur();
    const resize=event.target.closest('[data-resize-id]');let id=resize?.getAttribute('data-resize-id')||event.target.closest('[data-layer-id]')?.getAttribute('data-layer-id');
    // A locked picture that lies above a text (a reflection, the paws of a cat) lets the click through to the text.
    if(!resize&&state.current.layers.find(l=>l.id===id)?.locked)id=document.elementsFromPoint(event.clientX,event.clientY).map(e=>e.closest?.('#stage [data-layer-id]')?.getAttribute('data-layer-id')).find(i=>i&&!state.current.layers.find(l=>l.id===i)?.locked)||id;
    // The letters of tall Arabic fonts reach into the next line: of the texts under the pointer, take the one whose middle is nearest.
    const stack=resize?[]:document.elementsFromPoint(event.clientX,event.clientY),texts=stack.slice(0,Math.max(0,stack.findIndex(e=>e.tagName!=='text'))); // only what is really on top
    let near=null;if(texts.length>1){const far=e=>{const r=e.getBoundingClientRect();return Math.abs(event.clientY-(r.top+r.bottom)/2)/r.height;};near=texts.sort((a,b)=>far(a)-far(b))[0].closest('[data-layer-id]').getAttribute('data-layer-id');}
    if(near&&id!==state.selected)id=near; // the selected one stays in the hand (a copy lies on its original); a click without a drag picks the nearest
    if(!id){selectLayer(null);return;}const l=state.current.layers.find(item=>item.id===id);if(!l||l.hidden)return;
    const before=state.selected,tapOnly=event.pointerType==='touch'&&before!==id; // a first touch selects, or scrolls the page; only a selected element moves
    event.preventDefault();selectLayer(id);$('stage').focus({preventScroll:true});if(l.locked)return;
    state.drag={id,start:getStagePoint(event),original:{x:l.x,y:l.y,width:l.width,height:l.height,fontSize:l.fontSize||48},resize:!!resize,moved:false,tapOnly,before,near,pointer:event.pointerId};
    try{$('stage').setPointerCapture(event.pointerId);}catch(error){}
  }
  function continueDrag(event){
    const drag=state.drag;if(!drag||drag.tapOnly||event.pointerId!==drag.pointer)return;const point=getStagePoint(event),dx=point.x-drag.start.x,dy=point.y-drag.start.y;if(!drag.moved&&Math.abs(dx)+Math.abs(dy)<1)return;
    if(!drag.moved){pushHistory();drag.moved=true;state.editKey=null;}
    const l=state.current.layers.find(item=>item.id===drag.id);if(!l)return;
    if(drag.resize){preserveResizeBasis(l);const o=drag.original,a=(l.rotation||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);l.width=Math.max(8,Math.round(o.width+dx*c+dy*s));l.height=Math.max(8,Math.round(o.height-dx*s+dy*c));if(l.type==='text'){l.fontSize=Math.max(4,Math.min(Math.max(500,o.fontSize),Math.round(o.fontSize*Math.min(l.width/o.width,l.height/o.height))));delete l.textLength;delete l.textLengths;}if(a){const dw=(l.width-o.width)/2,dh=(l.height-o.height)/2;l.x=Math.round(o.x+dw*c-dh*s-dw);l.y=Math.round(o.y+dw*s+dh*c-dh);}}else{l.x=Math.round(drag.original.x+dx);l.y=Math.round(drag.original.y+dy);}
    renderStage();['x','y','width','height'].forEach(p=>setValue('layer-'+p,l[p]));
  }
  // Click a text and write, or click it twice: the words go into the text field and replace the old ones.
  function writeText(){const l=selectedLayer();if(l?.type!=='text'||l.locked)return false;$('text-content').focus();$('text-content').select();return true;}
  function endDrag(event){if(!state.drag||event.pointerId!==state.drag.pointer)return;const {moved,tapOnly,before,near}=state.drag;state.drag=null;if(tapOnly&&event.type==='pointercancel')selectLayer(before);else if(!moved&&near&&near!==state.selected)selectLayer(near);if(moved){queueSave();renderProperties();updateHistoryButtons();}else if(event.type==='pointerup'&&event.pointerType==='touch')$('text-content').scrollIntoView({block:'nearest',behavior:'smooth'});}
  function download(blob,filename){const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
  function portableTemplate(){
    if(engine().project)return engine().project(state.current);
    const t=clone(state.current);for(const l of t.layers)if(l.type==='image')l.src=engine().embeddedSrc?.(l.src)||window.DESIGN_ASSETS?.[l.src]||l.src;
    if(t.reference)t.reference=engine().embeddedSrc?.(t.reference)||window.DESIGN_ASSETS?.[t.reference]||t.reference;return t;
  }
  function saveProject(){if(!state.current)return;try{const payload={format:'social-designer-project',version:1,savedAt:new Date().toISOString(),template:portableTemplate()};download(new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'}),`${slug(state.current.id)}-project.json`);toast(L('Project file saved. Open it later to continue.','حُفظ ملف المشروع. افتحه لاحقًا لمتابعة التعديل.'));}catch(error){report(error,L('The project could not be saved. Try again.','تعذّر حفظ المشروع. حاول مرة أخرى.'));}}
  async function exportDesign(format){
    if(!state.current||state.busy)return;state.busy=true;$('export-png').disabled=true;$('export-svg').disabled=true;
    try {
      if(document.fonts?.ready)await document.fonts.ready;
      const svg=engine().svg(state.current,{embed:true,selection:null});const blob=new Blob([svg],{type:'image/svg+xml;charset=utf-8'});const filename=slug(state.current.id)+'-design';
      if(format==='svg'){download(blob,filename+'.svg');toast(L('SVG downloaded, with editable elements.','تم تنزيل SVG بعناصره القابلة للتعديل.'));}
      else {
        toast(L('Preparing the image at full size…','جارٍ تجهيز الصورة بالحجم الأصلي…'));const url=URL.createObjectURL(blob);
        try{const img=await new Promise((resolve,reject)=>{const element=new Image();element.onload=()=>resolve(element);element.onerror=()=>reject(new Error('SVG could not be rendered'));element.src=url;});
          const canvas=document.createElement('canvas');canvas.width=state.current.width;canvas.height=state.current.height;const context=canvas.getContext('2d');if(!context)throw new Error('Canvas unavailable');context.drawImage(img,0,0,canvas.width,canvas.height);
          const png=await new Promise((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('PNG export failed')),'image/png'));
          download(png,filename+'.png');toast(L(`PNG downloaded: ${canvas.width} × ${canvas.height}.`,`تم تنزيل PNG بمقاس ${canvas.width} × ${canvas.height}.`));
        }finally{URL.revokeObjectURL(url);}
      }
    }catch(error){report(error,L('The image could not be exported. Try SVG, or open the editor in Chrome.','تعذّر تصدير الصورة. جرّب حفظ SVG أو افتح المحرر في Chrome.'));}
    finally{state.busy=false;$('export-png').disabled=false;$('export-svg').disabled=false;}
  }
  function validateTemplate(t){
    if(!t||typeof t!=='object'||!Array.isArray(t.layers)||!Number.isFinite(t.width)||!Number.isFinite(t.height)||t.width<1||t.height<1||t.width>12000||t.height>12000)throw new Error('Invalid template structure');
    if(t.layers.length>500)throw new Error('Too many layers');
    for(const layer of t.layers){if(!ALLOWED_TYPES.has(layer.type)||!['x','y','width','height'].every(k=>Number.isFinite(layer[k])))throw new Error('Invalid layer');if(layer.type==='image'&&typeof layer.src!=='string')throw new Error('Missing image source');if(layer.type==='text'&&typeof layer.text!=='string')throw new Error('Missing text');}
    const seen=new Set();for(const layer of t.layers){if(!layer.id||seen.has(layer.id))layer.id=uniqueId(layer.type);seen.add(layer.id);}t.id=typeof t.id==='string'?t.id:uniqueId('imported');t.name=typeof t.name==='string'?t.name:L('Imported project','مشروع مستورد');t.background=t.background||'#ffffff';return t;
  }
  async function importProject(file){
    if(!file)return;
    try{if(file.size>150*1024*1024)throw new Error('File too large');const payload=JSON.parse(await file.text());const raw=clone(payload.template||payload.design||payload);const t=validateTemplate(engine().validate?engine().validate(raw):raw);await engine().hydrateTemplates([t]);
      if(state.current){clearTimeout(state.saveTimer);saveDraft(state.current.id);state.current=null;}
      const previous=state.drafts.get(t.id);
      if(!state.defaults.has(t.id)){state.defaults.set(t.id,clone(t));state.templates.push(clone(t));state.imported.add(t.id);try{localStorage.setItem(IMPORTED_KEY,JSON.stringify([...state.imported].map(draftKey)));}catch(_){}renderFilters();}
      state.drafts.set(t.id,t);state.histories.set(t.id,{undo:previous?[clone(previous)]:[],redo:[]});window.history[window.history.state?.template?'replaceState':'pushState']({template:t.id},'',templateUrl(t.id));chooseTemplate(t.id);queueSave();toast(L('Project opened. Every element is ready to edit.','تم فتح المشروع؛ كل العناصر جاهزة للتعديل.'));
    }catch(error){report(error,L('This file is not valid. Choose a JSON project saved from Social Designer.','الملف غير صالح. اختر مشروع JSON محفوظًا من Social Designer.'));}
  }
  function pickImage(mode){state.imageMode=mode;$('image-file').value='';$('image-file').click();}
  async function readImage(file){
    if(!file||!state.current)return;
    const imageMode=state.imageMode,appTarget=state.appScreenTarget;
    try{
      if(!/^image\/(png|jpe?g|webp|gif)$/i.test(file.type))throw new Error('Unsupported image');if(file.size>35*1024*1024)throw new Error('Image exceeds 35 MB');
      const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
      const img=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=data;});
      if(imageMode==='app-screen'){
        if(!appTarget||state.current.id!==appTarget.templateId){toast(L('Choose the app screen again to add the image.','اختر شاشة التطبيق مرة أخرى لإضافة الصورة.'),true);return;}
        const screen=appScreens().find(s=>s.id===appTarget.screenId),layer=screen&&state.current.layers.find(l=>l.id===screen.layerId);
        if(!layer||layer.locked)return;
        commit(t=>{
          if(!screen.sampleVisibility)screen.sampleVisibility=Object.fromEntries(screen.uiLayerIds.map(id=>[id,!!t.layers.find(l=>l.id===id)?.hidden]));
          for(const id of screen.uiLayerIds){const l=t.layers.find(l=>l.id===id);if(l)l.hidden=true;}
          layer.src=data;layer.imageSize={width:img.naturalWidth,height:img.naturalHeight};layer.hidden=false;delete layer.crop;state.selected=layer.id;
        });toast(L('Your screenshot is now inside the device.','تم وضع صورة تطبيقك داخل الجهاز.'));return;
      }else if(imageMode==='add'){
        const t=state.current;const width=Math.min(t.width*.7,img.naturalWidth);const height=width*img.naturalHeight/img.naturalWidth;const id=uniqueId('image');
        commit(()=>{t.layers.push({id,type:'image',name:L('New image','صورة جديدة'),src:data,x:Math.round((t.width-width)/2),y:Math.round((t.height-height)/2),width:Math.round(width),height:Math.round(height),fit:'contain',imageSize:{width:img.naturalWidth,height:img.naturalHeight}});state.selected=id;});
      }else{const l=selectedLayer();if(!l||l.type!=='image'||l.locked)return;commit(()=>{l.src=data;l.imageSize={width:img.naturalWidth,height:img.naturalHeight};delete l.crop;if(!$('preserve-mask').checked)delete l.clipPath;delete l.embeddedSrc;});}
      toast(L('Image added to the project.','تمت إضافة الصورة إلى المشروع.'));
    }catch(error){report(error,L('The image could not be opened. Use a PNG, JPG or WebP smaller than 35 MB.','تعذّر فتح الصورة. استخدم PNG أو JPG أو WebP بحجم أقل من 35 ميغابايت.'));}
  }

  function bindEvents(){
    applyTheme(document.documentElement.dataset.theme);
    $('theme-toggle').onclick=()=>applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark',true);
    $('lang-toggle').onclick=()=>{
      toggleLanguage();applyTheme(document.documentElement.dataset.theme);$('toast').hidden=true;renderIntro();renderFilters();
      if(state.view==='library')renderGallery();
      if(state.current){updateHeader();renderLayers();renderProperties();setStatus(...state.status);}
    };
    $('collection-filters').onclick=event=>{const b=event.target.closest('[data-collection]');if(!b)return;state.collection=b.dataset.collection;state.category='all';renderFilters();renderGallery();};
    $('show-library').onclick=goLibrary;$('back-library').onclick=goLibrary;$('brand-link').onclick=e=>{e.preventDefault();goLibrary();};$('show-editor').onclick=()=>state.current&&setView('editor');
    $('category-filters').addEventListener('click',e=>{const button=e.target.closest('[data-category]');if(!button)return;state.category=button.dataset.category;renderFilters();renderGallery();});
    $('template-search').addEventListener('input',()=>{state.query=$('template-search').value;renderGallery();});
    // Plain click opens in place; modified clicks and the context menu keep the link's native new-tab behaviour.
    $('template-gallery').addEventListener('click',e=>{const card=e.target.closest('[data-template-id]');if(!card||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();const id=card.dataset.templateId;window.history.pushState({template:id},'',templateUrl(id));chooseTemplate(id);});
    window.addEventListener('popstate',e=>{const id=e.state?.template;if(id&&state.defaults.has(id))chooseTemplate(id);else if(state.view!=='library')setView('library');});
    $('layer-list').addEventListener('click',e=>{const action=e.target.closest('[data-action]');if(action){const l=state.current.layers.find(layer=>layer.id===action.dataset.id);if(!l)return;commit(()=>{if(action.dataset.action==='visibility')l.hidden=!l.hidden;else l.locked=!l.locked;});return;}const button=e.target.closest('[data-select-id]');if(button)selectLayer(button.dataset.selectId);});
    $('stage').addEventListener('pointerdown',startDrag);$('stage').addEventListener('dblclick',writeText);window.addEventListener('pointermove',continueDrag);window.addEventListener('pointerup',endDrag);window.addEventListener('pointercancel',endDrag);window.addEventListener('resize',()=>{fitStage();if(state.current&&state.view==='editor')renderStage();});
    $('undo').onclick=()=>undoRedo('undo');$('redo').onclick=()=>undoRedo('redo');$('add-text').onclick=()=>addLayer('text');$('add-rect').onclick=()=>addLayer('rect');$('add-image').onclick=()=>pickImage('add');$('replace-image').onclick=()=>pickImage('replace');
    $('app-screen-select').onchange=renderAppScreens;
    $('replace-app-screen').onclick=()=>{state.appScreenTarget={templateId:state.current.id,screenId:$('app-screen-select').value};pickImage('app-screen');};
    $('restore-app-screen').onclick=restoreAppScreen;
    $('layer-up').onclick=()=>moveLayer(1);$('layer-down').onclick=()=>moveLayer(-1);$('duplicate-layer').onclick=duplicateLayer;$('delete-layer').onclick=deleteLayer;
    $('layer-name').addEventListener('input',()=>updateLayer('name',$('layer-name').value));$('layer-visible').addEventListener('change',()=>updateLayer('hidden',!$('layer-visible').checked));$('layer-locked').addEventListener('change',()=>updateLayer('locked',$('layer-locked').checked));
    $('text-content').addEventListener('input',()=>updateLayer('text',$('text-content').value,{clearTextFit:true}));$('font-family').addEventListener('change',()=>{updateLayer('fontFamily',$('font-family').value,{clearTextFit:true});renderProperties();refreshFonts();});$('font-weight').addEventListener('change',()=>{updateLayer('fontWeight',Number($('font-weight').value));refreshFonts();});$('text-align').addEventListener('change',()=>updateLayer('align',$('text-align').value));$('text-direction').addEventListener('change',()=>{updateLayer('direction',$('text-direction').value);$('text-content').dir=$('text-direction').value;});$('text-autofit').addEventListener('change',()=>updateLayer('autoFit',$('text-autofit').checked));
    bindNumber('font-size','fontSize',{min:4,max:500});bindNumber('line-height','lineHeight',{min:.6,max:3});bindNumber('layer-x','x');bindNumber('layer-y','y');bindNumber('layer-width','width',{min:1,max:12000});bindNumber('layer-height','height',{min:1,max:12000});bindNumber('layer-rotation','rotation',{min:-360,max:360});bindNumber('layer-opacity','opacity',{min:0,max:100,scale:.01});bindNumber('layer-radius','radius',{min:0,max:2000});bindNumber('stroke-width','strokeWidth',{min:0,max:200});
    $('layer-color').addEventListener('input',()=>{updateLayer('fill',$('layer-color').value);setValue('layer-color-text',$('layer-color').value);});$('layer-color-text').addEventListener('change',()=>{if(/^#[\da-f]{3}([\da-f]{3})?$/i.test($('layer-color-text').value)){updateLayer('fill',$('layer-color-text').value);setValue('layer-color',hex($('layer-color-text').value));}else{toast(L('Write the color like this: #2563eb','اكتب اللون بصيغة مثل #2563eb.'),true);}});
    $('stroke-color').addEventListener('input',()=>updateLayer('stroke',$('stroke-color').value));
    for(const property of ['from','to'])$('gradient-'+property).addEventListener('input',()=>{const l=selectedLayer();if(!l||l.locked)return;commit(()=>{l[property]=$('gradient-'+property).value;if(l.stops?.length)l.stops[property==='from'?0:l.stops.length-1].color=l[property];},{key:l.id+':gradient-'+property,properties:false,layers:false});});
    $('image-fit').addEventListener('change',()=>updateLayer('fit',$('image-fit').value));$('image-grayscale').addEventListener('change',()=>updateLayer('filter',$('image-grayscale').checked?'grayscale':null));
    $('design-name').addEventListener('input',()=>commit(t=>t.name=$('design-name').value,{key:'design-name',properties:false,layers:false}));
    $('background-color').addEventListener('input',()=>{commit(t=>t.background=$('background-color').value,{key:'background',properties:false,layers:false});setValue('background-color-text',$('background-color').value);});
    $('background-color-text').addEventListener('change',()=>{const value=$('background-color-text').value;if(/^#[\da-f]{3}([\da-f]{3})?$/i.test(value)){commit(t=>t.background=value,{key:'background',properties:false,layers:false});setValue('background-color',hex(value));}else toast(L('Write the color like this: #ffffff','اكتب اللون بصيغة مثل #ffffff.'),true);});
    $('transparent-background').addEventListener('change',()=>commit(t=>t.transparentBackground=$('transparent-background').checked));
    $('reset-template').onclick=()=>{if(!state.current)return;commit(()=>{state.current=clone(state.defaults.get(state.current.id));state.selected=null;});toast(L('The original design is back. You can undo this.','تمت استعادة القالب. يمكنك التراجع عن هذه الخطوة.'));};
    $('toggle-reference').onclick=()=>{if(!state.current?.reference){toast(L('This project has no reference image.','لا توجد صورة مرجعية لهذا المشروع.'));return;}state.reference=!state.reference;$('reference-preview').hidden=!state.reference;$('toggle-reference').setAttribute('aria-pressed',String(state.reference));$('reference-image').src=engine().embeddedSrc?.(state.current.reference)||window.DESIGN_ASSETS?.[state.current.reference]||state.current.reference;updateHeader();fitStage();renderStage();};
    $('help-button').onclick=()=>$('help-dialog').showModal();$('close-help').onclick=()=>$('help-dialog').close();$('help-dialog').addEventListener('click',e=>{if(e.target===$('help-dialog')){const r=$('help-dialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('help-dialog').close();}});
    $('save-project').onclick=saveProject;$('export-svg').onclick=()=>exportDesign('svg');$('export-png').onclick=()=>exportDesign('png');$('import-project').onclick=()=>{$('project-file').value='';$('project-file').click();};$('project-file').onchange=()=>importProject($('project-file').files[0]);$('image-file').onchange=()=>readImage($('image-file').files[0]);
    document.addEventListener('focusout',()=>{state.editKey=null;});
    document.addEventListener('keydown',event=>{
      if(state.view!=='editor'||!state.current||$('help-dialog').open)return;
      const editing=/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)||event.target.isContentEditable;const mod=event.ctrlKey||event.metaKey;
      // An Arabic keyboard reports «ئ» for Ctrl+Z; the position of the key still says Z.
      const key=/^[a-z]$/i.test(event.key)?event.key.toLowerCase():(event.code||'').replace('Key','').toLowerCase();
      if(mod&&key==='s'){event.preventDefault();saveProject();return;}if(editing)return;
      if(mod&&key==='z'){event.preventDefault();undoRedo(event.shiftKey?'redo':'undo');return;}if(mod&&key==='y'){event.preventDefault();undoRedo('redo');return;}if(mod&&key==='d'){event.preventDefault();duplicateLayer();return;}
      if(event.key==='Escape'){selectLayer(null);return;}if(['Delete','Backspace'].includes(event.key)){event.preventDefault();deleteLayer();return;}
      const l=selectedLayer();if(!l||l.locked)return;
      // A letter starts writing in the selected text. «لا» is one key with two letters, so its event.key is not one character.
      if((event.key.length===1||/^Key/.test(event.code))&&event.key!==' '&&!mod&&!event.altKey&&writeText())return;const shift=event.shiftKey?10:1;const arrow={ArrowLeft:[-shift,0],ArrowRight:[shift,0],ArrowUp:[0,-shift],ArrowDown:[0,shift]}[event.key];if(arrow){event.preventDefault();commit(()=>{l.x+=arrow[0];l.y+=arrow[1];},{key:l.id+':keyboard'});}
    });
    document.addEventListener('keyup',event=>{if(event.key.startsWith('Arrow'))state.editKey=null;});
    window.addEventListener('beforeunload',e=>{if(state.current){clearTimeout(state.saveTimer);saveDraft(state.current.id);}if(state.unsaved.size)e.preventDefault();});
  }
  async function init(){
    bindEvents();
    try{
      if(!engine()||!window.DESIGN_TEMPLATES)throw new Error('Template files are missing');
      state.templates=window.DESIGN_TEMPLATES.map(t=>validateTemplate(clone(t)));
      state.latestRelease=window.LATEST_TEMPLATES?.[0]?.release||state.templates.map(t=>t.release).filter(Boolean).sort().pop()||null;state.latestIds=new Set((window.LATEST_TEMPLATES||[]).map(t=>t.id));
      if(!state.latestRelease)state.collection='originals';
      renderIntro();
      await engine().hydrateTemplates(state.templates);
      for(const t of state.templates){state.defaults.set(t.id,clone(t));try{const draft=localStorage.getItem(STORAGE_PREFIX+t.id+(t.revision?':'+t.revision:''));if(draft){const restored=validateTemplate(JSON.parse(draft));await engine().hydrateTemplates([restored]);state.drafts.set(t.id,restored);}}catch(error){console.warn('Draft could not be restored',t.id);}}
      // Projects opened from a file are not in the library files: bring them back from their drafts.
      let imported=[];try{imported=JSON.parse(localStorage.getItem(IMPORTED_KEY)||'[]');}catch(_){}
      for(const key of imported)try{const t=validateTemplate(engine().validate(JSON.parse(localStorage.getItem(key))));if(state.defaults.has(t.id))continue;await engine().hydrateTemplates([t]);state.imported.add(t.id);state.templates.push(clone(t));state.defaults.set(t.id,clone(t));state.drafts.set(t.id,t);}catch(error){console.warn('Imported project could not be restored',key);}
      // Restore where this tab was in the library; a link opened in a new tab carries its collection in the URL.
      const params=new URLSearchParams(location.search);let place={};try{place=JSON.parse(sessionStorage.getItem(PLACE_KEY))||{};}catch(_){}
      const collection=params.get('collection')||place.collection;
      if(collection&&state.templates.some(t=>inCollection(t,collection)))state.collection=collection;
      if(!params.has('collection')){if(state.templates.some(t=>groupOf(t)===place.category))state.category=place.category;if(place.query){state.query=place.query;$('template-search').value=place.query;}}
      if(state.defaults.has(place.lastId))state.lastId=place.lastId;
      $('loading-state').hidden=true;renderFilters();renderGallery();
      window.SocialDesigner={state,chooseTemplate,selectLayer,saveProject,exportDesign,importProject,renderEditor};
      const requested=params.get('template');
      if(requested&&state.defaults.has(requested))chooseTemplate(requested);else revealLast();
    }catch(error){console.error(error);$('loading-state').classList.add('error');$('loading-state').removeAttribute('data-ar');$('loading-state').textContent=L('The designs could not be loaded.\nMake sure all the files are next to index.html, then open it again.','تعذّر تحميل القوالب.\nتأكد من وجود جميع الملفات بجانب index.html ثم أعد فتحه.');}
  }
  init();
})();
