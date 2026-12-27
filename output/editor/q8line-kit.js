/* Q8LiNe identity helpers: colours, the «كويت لاين» wordmark with its tilted orange square, and the shared footer. */
(() => {
  'use strict';
  const C={blue:'#0A66D1',blueLight:'#0B6BDB',blueDeep:'#083F94',navy:'#0B1F3A',orange:'#F28C1B',orangeLight:'#FFB15C',white:'#FFFFFF',surface:'#F2F5FA',ink:'#0E1A2B',muted:'#5B6B82'};
  const X='M3 3h4.6l4.6 6.3L17.6 3H21l-7.2 8.3L21.5 21h-4.6l-5-6.8L5.9 21H2.5l7.7-8.9z';
  const ICONS={
    globe:'M12 2a10 10 0 1 0 .01 0Z M2 12h20 M12 2c3 3 4.5 6.5 4.5 10s-1.5 7-4.5 10c-3-3-4.5-6.5-4.5-10S9 5 12 2Z',
    search:'M17 10 A7 7 0 1 1 3 10 A7 7 0 1 1 17 10 M15 15 L22 22',
    clock:'M22 12 A10 10 0 1 1 2 12 A10 10 0 1 1 22 12 M12 6 V12 L16 15',
    phone:'M7 1 H17 Q19 1 19 3 V21 Q19 23 17 23 H7 Q5 23 5 21 V3 Q5 1 7 1 Z M10 4 H14 M11 20 H13',
    layout:'M3 3 H21 V21 H3 Z M3 8 H21 M9 8 V21',
    wrench:'M15 2 C10 1 7 5 8 10 L1 17 L7 23 L14 16 C19 17 23 13 22 8 L17 12 L12 7 Z',
    pointer:'M5 3 L19 12 L12 13.5 L15.5 21 L12.5 22.3 L9 14.8 L5 19 Z',
    check:'M4 12 L9 17 L20 6'
  };
  const promptBrand='Brand Q8LiNe (كويت لاين): blue gradient #0B6BDB→#083F94, navy #0B1F3A, orange #F28C1B only as an accent (lighter #FFB15C for text on blue, never orange text on white); Alexandria 800–900 for headlines, Readex Pro for text, Aref Ruqaa only for greetings; wordmark «كويت لاين» in Alexandria 900 with a small orange rounded square tilted −8°.';
  const promptRules='Use only these real details: website q8line.net and X handle Q8LiNeNet. No prices, offers, dates, logos of other companies or claims beyond the given text.';
  function board(id,title,{width=1080,height=1350,background=C.white,direction='تصاميم كويت لاين'}={}){
    const b=APP_KIT.board(id,title,'كويت لاين',direction,height,background);
    b.W=width;b.H=height;
    b.txt=(s,x,y,w,h,size,fill,weight=900,font='Alexandria',align='right',extra={})=>b.t(s,s,x,y,w,h,size,fill,weight,font,align,{lineHeight:1.18,...extra});
    b.icon=(name,kind,x,y,size,color,px=2,extra={})=>b.p(name,x,y,size,size,ICONS[kind],'none',{stroke:color,strokeWidth:px*24/size,viewWidth:24,viewHeight:24,...extra});
    b.light=(cx,cy,r,color=C.white,peak=.2,n=18,squash=1)=>{for(let i=0;i<n;i++){const k=Math.sqrt(1-Math.sqrt((i+.5)/n));b.e('ضوء ناعم',cx-r*k,cy-r*k*squash,2*r*k,2*r*k*squash,color,{opacity:peak/n});}};
    // Wordmark: right edge at xr; the square sits to the right of the name, as in the approved posts.
    b.wordmark=(xr,y,size,color=C.white)=>{
      const s=size*1.1;
      b.r('مربع كويت لاين',xr-s,y+size*.12,s,s,C.orange,{radius:size*.15,rotation:-8});
      b.t('اسم كويت لاين','كويت لاين',xr-s-size*.35-size*6,y,size*6,size*1.3,size,color,900,'Alexandria','right',{lineHeight:1.2,autoFit:false});
    };
    b.footer=({y=height-118,light=false,margin=60}={})=>{
      const fg=light?C.ink:C.white;
      b.r('خط التذييل',margin,y,width-2*margin,2,fg,{opacity:light?.12:.2});
      b.wordmark(width-margin,y+30,40,fg);
      b.t('موقع كويت لاين','q8line.net',margin,y+38,170,40,27,fg,500,'Readex Pro','left',{direction:'ltr',opacity:.92});
      b.r('فاصل التذييل',margin+152,y+44,2,28,fg,{opacity:.35});
      b.p('شعار X',margin+168,y+45,26,26,X,fg,{viewWidth:24,viewHeight:24,opacity:.92});
      b.t('حساب X','Q8LiNeNet',margin+202,y+38,200,40,27,fg,500,'Readex Pro','left',{direction:'ltr',opacity:.92});
    };
    b.finish=(concept,extra={})=>({...b.done('تصميم لكويت لاين. النصوص قابلة للتعديل، ولا يتضمن أسعارًا أو عروضًا أو مواعيد.'),width,notes:'تصميم لكويت لاين. النصوص قابلة للتعديل، ولا يتضمن أسعارًا أو عروضًا أو مواعيد.',concept,category:'كويت لاين · تصاميم جديدة',release:'2026-10-21-q8line-new',revision:'q8line-new-v1',promptBrand,promptRules,...extra});
    return b;
  }
  window.Q8LINE_KIT={C,X,ICONS,board};
})();
