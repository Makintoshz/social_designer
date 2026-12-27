/* Native editable phone mockups. No rasterized screens or external dependencies. */
(() => {
  'use strict';
  const EMPTY='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==';
  const paths={
    home:'M3 11 L12 3 L21 11 M5 10 L5 21 L10 21 L10 15 L14 15 L14 21 L19 21 L19 10',
    calendar:'M5 5 H19 Q21 5 21 7 V20 Q21 22 19 22 H5 Q3 22 3 20 V7 Q3 5 5 5 Z M3 10 H21 M8 2 V7 M16 2 V7 M7 14 H10 M14 14 H17 M7 18 H10',
    user:'M16 7 A4 4 0 1 1 8 7 A4 4 0 1 1 16 7 M4 21 V19 C4 11 20 11 20 19 V21',
    search:'M17 10 A7 7 0 1 1 3 10 A7 7 0 1 1 17 10 M15 15 L22 22',
    arrow:'M19 12 H5 M11 5 L4 12 L11 19',
    check:'M4 12 L9 18 L21 5',
    clock:'M22 12 A10 10 0 1 1 2 12 A10 10 0 1 1 22 12 M12 5 V12 L17 15',
    chat:'M5 3 H19 Q22 3 22 6 V15 Q22 18 19 18 H10 L4 22 V18 Q2 18 2 15 V6 Q2 3 5 3 Z M7 8 H17 M7 12 H14',
    file:'M5 2 H14 L20 8 V22 H5 Z M14 2 V8 H20 M8 13 H16 M8 17 H14',
    folder:'M2 6 V20 H22 V8 H11 L8 4 H2 Z',
    scales:'M12 2 V21 M5 22 H19 M3 7 H21 M5 7 L1 15 H9 Z M19 7 L15 15 H23 Z',
    scissors:'M8 17 A3 3 0 1 1 2 17 A3 3 0 1 1 8 17 M8 6 A3 3 0 1 1 2 6 A3 3 0 1 1 8 6 M7 8 L22 22 M7 15 L22 1',
    pin:'M19 9 C19 15 12 23 12 23 C12 23 5 15 5 9 A7 7 0 1 1 19 9 M15 9 A3 3 0 1 1 9 9 A3 3 0 1 1 15 9',
    bag:'M4 7 H20 L22 22 H2 Z M8 8 V5 A4 4 0 0 1 16 5 V8',
    box:'M2 6 L12 1 L22 6 V18 L12 23 L2 18 Z M2 6 L12 11 L22 6 M12 11 V23 M7 3 L17 8',
    heart:'M12 22 L3 12 C-3 3 7 -2 12 6 C17 -2 27 3 21 12 Z',
    dumbbell:'M1 7 V17 M5 4 V20 M5 12 H19 M19 4 V20 M23 7 V17',
    spark:'M12 1 L15 9 L23 12 L15 15 L12 23 L9 15 L1 12 L9 9 Z',
    bell:'M4 17 H20 L18 13 V9 C18 1 6 1 6 9 V13 Z M9 20 Q12 24 15 20',
    shield:'M12 2 L21 5 V12 C21 18 12 23 12 23 C12 23 3 18 3 12 V5 Z M7 12 L11 16 L17 9',
    wrench:'M15 2 C10 1 7 5 8 10 L1 17 L7 23 L14 16 C19 17 23 13 22 8 L17 12 L12 7 Z',
    plus:'M12 3 V21 M3 12 H21',
    play:'M6 3 L22 12 L6 21 Z',
    grid:'M2 2 H10 V10 H2 Z M14 2 H22 V10 H14 Z M2 14 H10 V22 H2 Z M14 14 H22 V22 H14 Z'
  };
  function rounded(w,h,r){return `M${r} 0 H${w-r} Q${w} 0 ${w} ${r} V${h-r} Q${w} ${h} ${w-r} ${h} H${r} Q0 ${h} 0 ${h-r} V${r} Q0 0 ${r} 0 Z`;}
  function board(id,name,brand,directionName,height,background){
    const layers=[],appScreens=[];let serial=0;
    const add=(type,name,x,y,width,height,props={})=>{const l={id:`${id}-${++serial}`,type,name,x,y,width,height,...props};layers.push(l);return l;};
    const b={layers,
      r:(n,x,y,w,h,fill,p={})=>add('rect',n,x,y,w,h,{fill,...p}),
      e:(n,x,y,w,h,fill,p={})=>add('ellipse',n,x,y,w,h,{fill,...p}),
      p:(n,x,y,w,h,d,fill,p={})=>add('path',n,x,y,w,h,{d,fill,viewWidth:w,viewHeight:h,...p}),
      t:(n,text,x,y,w,h,size,fill,weight=700,font='Cairo',align='right',p={})=>add('text',n,x,y,w,h,{text,fontSize:size,fill,fontWeight:weight,fontFamily:font,align,direction:'rtl',lineHeight:1.25,autoFit:true,...p}),
      g:(n,x,y,w,h,from,to,p={})=>add('gradient',n,x,y,w,h,{from,to,...p}),
      done:notes=>({id,name,brand,directionName,width:1080,height,background,category:'تطبيقات الموبايل',collection:'originals',appScreens,layers,notes:notes+' واجهات تطبيق توضيحية قابلة للتعديل، وليست تطبيقًا منشورًا. استخدم «استبدال الشاشة» لإضافة لقطة من تطبيقك.'})
    };
    b.phone=({id:phoneId,name:phoneName='شاشة التطبيق',x,y,width=422,screen='#F6F5F1',shell='#202428',ink='#202428',dark=false})=>{
      const s=width/422,H=876*s,screenX=x+16*s,screenY=y+16*s;
      for(let i=0;i<4;i++)b.r('ظل الجهاز '+phoneId+' '+i,x+(8+i*5)*s,y+(13+i*7)*s,width,H,'#03070D',{radius:58*s,opacity:.035});
      b.r('الحافة المعدنية '+phoneId,x,y,width,H,'#7D838B',{radius:58*s});
      b.r('هيكل الجهاز '+phoneId,x+3*s,y+3*s,width-6*s,H-6*s,shell,{radius:56*s});
      b.r('انعكاس حافة الجهاز '+phoneId,x+7*s,y+7*s,width-14*s,H-14*s,'none',{radius:52*s,stroke:'#C7CDD3',strokeWidth:1*s,opacity:.45});
      b.r('زر التشغيل '+phoneId,x+width-1*s,y+178*s,4*s,78*s,'#6B727C',{radius:2*s});
      b.r('زر الصوت '+phoneId,x-3*s,y+160*s,4*s,66*s,'#6B727C',{radius:2*s});
      b.r('خلفية الشاشة '+phoneId,screenX,screenY,390*s,844*s,screen,{radius:43*s});
      const screenshot=add('image',phoneName+' — لقطة قابلة للاستبدال',screenX,screenY,390*s,844*s,{src:EMPTY,imageSize:{width:1,height:1},hidden:true,fit:'cover',clipPath:rounded(390,844,43),clipViewWidth:390,clipViewHeight:844,appScreenId:phoneId,appScreenImage:true});
      const uiIds=[];
      const mapped=props=>{const p={...props,appScreenId:phoneId};for(const k of ['radius','strokeWidth'])if(k in p)p[k]*=s;return p;};
      const record=l=>{uiIds.push(l.id);return l;};
      const p={id:phoneId,x:screenX,y:screenY,scale:s,width:390,height:844,
        r:(n,X,Y,w,h,fill,props={})=>record(b.r(n,screenX+X*s,screenY+Y*s,w*s,h*s,fill,mapped(props))),
        e:(n,X,Y,w,h,fill,props={})=>record(b.e(n,screenX+X*s,screenY+Y*s,w*s,h*s,fill,mapped(props))),
        p:(n,X,Y,w,h,d,fill,props={})=>record(b.p(n,screenX+X*s,screenY+Y*s,w*s,h*s,d,fill,{viewWidth:w,viewHeight:h,...mapped(props),strokeWidth:props.strokeWidth})),
        t:(n,text,X,Y,w,h,size,fill,weight=700,font='Cairo',align='right',props={})=>record(b.t(n,text,screenX+X*s,screenY+Y*s,w*s,h*s,size*s,fill,weight,font,align,mapped(props))),
        g:(n,X,Y,w,h,from,to,props={})=>record(b.g(n,screenX+X*s,screenY+Y*s,w*s,h*s,from,to,mapped(props)))
      };
      p.icon=(n,kind,X,Y,size,color)=>p.p(n,X,Y,size,size,paths[kind]||paths.grid,'none',{stroke:color,strokeWidth:1.8,viewWidth:24,viewHeight:24});
      p.nav=(labels,active=0,accent='#254CDF',muted='#6B7480',bg=screen)=>{
        p.r('شريط التنقل',16,742,358,74,bg,{radius:22});
        const icons=['home','calendar','chat','user'];const cell=358/labels.length;
        labels.forEach((label,i)=>{const cx=16+358-cell*(i+.5),color=i===active?accent:muted;
          if(i===active)p.r('مؤشر التبويب',cx-26,747,52,35,accent,{radius:12,opacity:.11});
          const kind=/حساب|شخصي/.test(label)?'user':/ملفات|مستندات/.test(label)?'file':/قضايا/.test(label)?'folder':/موعد|مواعيد|حجز|حجوز|جدول|روتين|خطتي|الخطة/.test(label)?'calendar':/رسائل|تواصل|محادث/.test(label)?'chat':/طلب|سلة/.test(label)?'bag':/اكتشف|اكتشاف/.test(label)?'search':/خدمات|تصنيف/.test(label)?'grid':/نشاط|أنشط|تمرين|تمارين/.test(label)?'dumbbell':icons[i%4];
          p.icon('أيقونة '+label,kind,cx-11,752,22,color);
          p.t('تبويب '+label,label,cx-cell/2,785,cell,22,13,color,i===active?700:400,'Cairo','center');
        });
      };
      let finished=false;
      p.finish=()=>{
        if(finished)return;finished=true;
        p.t('وقت الجهاز','9:41',28,24,55,24,17,ink,700,'Cairo','left',{direction:'ltr'});
        [5,8,11,14].forEach((h,i)=>p.r('إشارة الشبكة',295+i*4,39-h,2.5,h,ink,{radius:.5}));
        p.p('إشارة الاتصال',319,25,20,16,'M1 5 Q10 -2 19 5 M4 9 Q10 4 16 9 M8 13 Q10 11 12 13','none',{stroke:ink,strokeWidth:1.6,viewWidth:20,viewHeight:16});
        p.r('إطار البطارية',345,27,23,12,'none',{stroke:ink,strokeWidth:1.2,radius:3});
        p.r('مستوى البطارية',347,29,18,8,ink,{radius:1});p.r('طرف البطارية',370,31,2,4,ink,{radius:1});
        p.r('مؤشر الشاشة السفلي',131,828,128,4,ink,{radius:2,opacity:.8});
        b.r('فتحة الجهاز '+phoneId,screenX+143*s,screenY+12*s,104*s,29*s,'#090B0D',{radius:15*s});
        b.e('عدسة الجهاز '+phoneId,screenX+224*s,screenY+21*s,10*s,10*s,'#202C3C');
        appScreens.push({id:phoneId,name:phoneName,layerId:screenshot.id,uiLayerIds:uiIds});
      };
      return p;
    };
    return b;
  }
  window.APP_KIT={board,icons:Object.keys(paths)};
})();
