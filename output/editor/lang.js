/* Interface language: English by default, Arabic from the header button (the choice is remembered).
   The page holds the English text; data-ar (and data-ar-title, data-ar-aria-label…) hold the Arabic. Scripts use L('English','عربي'). */
(() => {
  'use strict';
  const KEY='social-designer:lang:v1',ATTRIBUTES=['title','aria-label','placeholder','alt','lang'];
  let lang='en';
  try{if(localStorage.getItem(KEY)==='ar')lang='ar';}catch(_){/* No storage: start in English. */}
  function apply(){
    document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
    for(const el of document.querySelectorAll('[data-ar]')){el.dataset.en??=el.textContent;el.textContent=el.dataset[lang];}
    for(const name of ATTRIBUTES)for(const el of document.querySelectorAll(`[data-ar-${name}]`)){
      if(!el.hasAttribute('data-en-'+name))el.setAttribute('data-en-'+name,el.getAttribute(name));
      el.setAttribute(name,el.getAttribute(`data-${lang}-${name}`));
    }
  }
  window.L=(en,ar)=>lang==='ar'?ar:en;
  window.toggleLanguage=()=>{lang=lang==='ar'?'en':'ar';try{localStorage.setItem(KEY,lang);}catch(_){/* The choice still works until the page is closed. */}apply();};
  apply();
})();
