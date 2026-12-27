/* Generic helpers for sample identities (general, news, salons): palette-driven board, soft light, footer with name and activity. */
(() => {
  'use strict';
  function board(id,title,o){
    const W=o.width||1080,H=o.height||1350,P=o.palette;
    const b=APP_KIT.board(id,title,o.brand,o.direction||'تصاميم نموذجية',H,P.bg);
    b.W=W;b.H=H;b.P=P;
    b.txt=(s,x,y,w,h,size,fill,weight=800,font=o.font||'Almarai',align='right',extra={})=>b.t(s,s,x,y,w,h,size,fill,weight,font,align,{lineHeight:1.25,...extra});
    b.light=(cx,cy,r,color='#FFFFFF',peak=.2,n=18,squash=1)=>{for(let i=0;i<n;i++){const k=Math.sqrt(1-Math.sqrt((i+.5)/n));b.e('ضوء ناعم',cx-r*k,cy-r*k*squash,2*r*k,2*r*k*squash,color,{opacity:peak/n});}};
    // Line drawing in its own view box; px is the on-canvas stroke width.
    b.draw=(name,d,x,y,w,h,vw,vh,color,px=3,extra={})=>b.p(name,x,y,w,h,d,'none',{stroke:color,strokeWidth:px*vw/w,viewWidth:vw,viewHeight:vh,...extra});
    b.fill=(name,d,x,y,w,h,vw,vh,color,extra={})=>b.p(name,x,y,w,h,d,color,{viewWidth:vw,viewHeight:vh,...extra});
    b.photo=(src,x,y,w,h,extra={})=>{const l={id:id+'-photo-'+(b.layers.length+1),type:'image',name:'صورة — استبدلها بصورتك',src,x,y,width:w,height:h,fit:'cover',...extra};b.layers.push(l);return l;};
    // Footer: thin rule, brand name on the right, activity (or any label) on the left.
    b.footer=({y=H-120,margin=80,ink=P.ink,label=o.activity}={})=>{
      b.r('خط التذييل',margin,y,W-2*margin,1.5,ink,{opacity:.22});
      b.t('اسم النشاط',o.brand,W/2,y+26,W/2-margin,56,40,ink,800,o.brandFont||o.font||'Almarai','right',{lineHeight:1.2});
      if(label)b.t('نوع النشاط',label,margin,y+36,W/2-margin,44,26,ink,400,'Readex Pro','left',{lineHeight:1.2,opacity:.75});
    };
    b.finish=(concept,extra={})=>({...b.done(o.notes||''),width:W,notes:o.notes||'',concept,category:o.category,release:o.release,revision:o.revision,promptBrand:o.promptBrand||'',promptRules:o.promptRules||'',...extra});
    return b;
  }
  window.BRAND_KIT={board};
})();
