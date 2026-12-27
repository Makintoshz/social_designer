/* Law section helpers for the sample identity «بيّنة» (brands/bayyina.json): colours, icons, placeholder portrait and signature. */
(() => {
  'use strict';
  const C={navy:'#182638',deep:'#0E1826',panel:'#2B3D55',gold:'#BE9670',goldLight:'#DCC0A2',bronze:'#7F5C3C',ivory:'#F4F0E9',paper:'#FAF7F2',sand:'#E6DED2',muted:'#AAB4BF'};
  const full='بيّنة';
  const PORTRAIT='../assets/lawyer-portrait.png';
  const CITY='../assets/kuwait-city-night.jpg';
  const notes='هوية وصورة خياليتان؛ استبدلهما من المحرر. النصوص التوعوية عامة؛ راجعها مع محامٍ قبل النشر.';
  // Line icons drawn in a 100×100 view box; strokes are scaled with the icon.
  const ICONS={
    scales:'M53 11 A3 3 0 1 1 47 11 A3 3 0 1 1 53 11 Z M50 14 V86 M30 88 H70 M14 27 Q50 21 86 27 M20 27 L7 57 M20 27 L33 57 M6 57 H34 Q20 73 6 57 M80 27 L67 57 M80 27 L93 57 M66 57 H94 Q80 73 66 57',
    phone:'M32 6 H68 Q76 6 76 14 V86 Q76 94 68 94 H32 Q24 94 24 86 V14 Q24 6 32 6 Z M44 13 H56 M45 87 H55',
    person:'M64 32 A14 14 0 1 1 36 32 A14 14 0 1 1 64 32 Z M20 90 C20 68 34 58 50 58 C66 58 80 68 80 90',
    question:'M18 16 H82 Q90 16 90 24 V62 Q90 70 82 70 H44 L28 86 V70 H18 Q10 70 10 62 V24 Q10 16 18 16 Z M40 34 Q40 25 50 25 Q60 25 60 33 Q60 39 53 42 Q50 44 50 49 M52 58 A2 2 0 1 1 48 58 A2 2 0 1 1 52 58 Z',
    document:'M26 8 H60 L76 24 V92 H26 Z M60 8 V24 H76 M36 44 H66 M36 56 H66 M36 68 H56',
    book:'M50 26 C40 18 24 18 10 22 V82 C24 78 40 78 50 86 C60 78 76 78 90 82 V22 C76 18 60 18 50 26 Z M50 26 V86',
    star8:'M50 6 L62.9 18.9 L81.1 18.9 L81.1 37.1 L94 50 L81.1 62.9 L81.1 81.1 L62.9 81.1 L50 94 L37.1 81.1 L18.9 81.1 L18.9 62.9 L6 50 L18.9 37.1 L18.9 18.9 L37.1 18.9 Z',
    crescent:'M60 10 A40 40 0 1 0 90 60 A32 32 0 1 1 60 10 Z',
    lantern:'M55 9 A5 5 0 1 1 45 9 A5 5 0 1 1 55 9 Z M38 26 L50 14 L62 26 Z M34 26 H66 M34 26 L28 44 V70 L34 84 H66 L72 70 V44 L66 26 M28 44 H72 M28 70 H72 M50 26 V84 M40 84 L44 92 H56 L60 84',
    arrowLeft:'M88 50 H14 M36 28 L14 50 L36 72',
    check:'M14 52 L38 76 L86 24'
  };
  const circle='M0 50 A50 50 0 1 1 100 50 A50 50 0 1 1 0 50 Z';
  function board(id,title,{width=1080,height=1350,light=false,direction='المحاماة',background}={}){
    const b=APP_KIT.board(id,title,full,direction,height,background||(light?C.ivory:C.deep));
    b.W=width;b.H=height;
    b.txt=(s,x,y,w,h,size,fill,font='Amiri',weight=400,align='right',extra={})=>b.t(s,s,x,y,w,h,size,fill,weight,font,align,{lineHeight:1.3,...extra});
    b.rule=(x,y,w,color=C.gold,opacity=.5,thick=1.5)=>b.r('خط ذهبي',x,y,w,thick,color,{opacity});
    b.fade=(x,y,w,h,color,from=0,to=1,vertical=true)=>b.g('انتقال ناعم',x,y,w,h,color,color,{vertical,stops:[{offset:0,color,opacity:from},{offset:1,color,opacity:to}]});
    // Soft light: concentric ellipses, brightest in the middle.
    b.glow=(cx,cy,r,color=C.gold,steps=22,peak=.016)=>{for(let i=0;i<steps;i++){const k=1-i/steps;b.e('هالة ضوء',cx-r*k,cy-r*k*.82,2*r*k,2*r*k*.82,color,{opacity:peak});}};
    // Smooth radial light without visible bands: equal-alpha discs spaced so the summed opacity follows (1-(d/r)^2)^2.
    b.light=(cx,cy,r,color=C.gold,peak=.2,n=18,squash=1)=>{for(let i=0;i<n;i++){const k=Math.sqrt(1-Math.sqrt((i+.5)/n));b.e('ضوء ناعم',cx-r*k,cy-r*k*squash,2*r*k,2*r*k*squash,color,{opacity:peak/n});}};
    // px stroke width is converted to view units so icons keep a crisp line at any size.
    b.icon=(name,kind,x,y,size,color,px=2,extra={})=>b.p(name,x,y,size,size,ICONS[kind],'none',{stroke:color,strokeWidth:px*100/size,viewWidth:100,viewHeight:100,...extra});
    b.solidIcon=(name,kind,x,y,size,color,extra={})=>b.p(name,x,y,size,size,ICONS[kind],color,{viewWidth:100,viewHeight:100,...extra});
    b.photo=(x,y,w,h,extra={})=>{const l={id:id+'-portrait',type:'image',name:'صورة المحامي المؤقتة — استبدلها بصورتك',src:PORTRAIT,x,y,width:w,height:h,fit:'contain',...extra};b.layers.push(l);return l;};
    // Circular photo (avatars): crop is in source pixels of the 1024×1536 placeholder.
    b.photoCircle=(x,y,size,crop={x:262,y:40,width:500,height:500})=>b.photo(x,y,size,size,{fit:'cover',crop,clipPath:circle,clipViewWidth:100,clipViewHeight:100});
    b.city=(x,y,w,h,extra={})=>{const l={id:id+'-city',type:'image',name:'رسم مدينة الكويت',src:CITY,x,y,width:w,height:h,fit:'cover',...extra};b.layers.push(l);return l;};
    // Signature: thin gold rule, name on the right, app (or profession) on the left.
    b.signature=({y=height-128,light:l=light,app=false,margin=80}={})=>{
      const fg=l?C.navy:C.ivory,ac=l?C.bronze:C.gold;
      b.rule(margin,y,width-2*margin,ac,.4,1.2);
      b.txt(full,width/2,y+24,width/2-margin,56,36,fg,'Amiri',400,'right');
      if(app){b.icon('أيقونة الهاتف','phone',margin,y+36,30,ac,1.6);b.txt('تطبيق آيفون',margin+40,y+33,320,40,24,ac,'Readex Pro',400,'left');}
      else b.txt('محاماة واستشارات',margin,y+33,320,40,24,ac,'Readex Pro',400,'left');
    };
    b.finish=(concept,extra={})=>({...b.done(notes),width,notes,concept,category:'المحاماة',release:'lawyers',revision:'lawyers-v1',...extra});
    return b;
  }
  window.LAWYER_KIT={C,full,PORTRAIT,CITY,ICONS,circle,board};
})();
