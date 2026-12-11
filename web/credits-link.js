/* A small navigation link shared by every Blocks Orbit workspace. */
(()=>{
 function install(){
  const host=document.querySelector('.orbit-welcome-footer,body>header,.paint-header,.xr-header,.ml-header,[class*="menu-bar_main-menu_"],[class*="menu-bar_menu-bar_"]');
  if(!host||host.querySelector('a[href="/credits.html"]'))return;
  const a=document.createElement('a');a.href='/credits.html';a.target='_blank';a.rel='noopener';a.textContent='Credits';a.setAttribute('aria-label','Credits and licenses');
  Object.assign(a.style,{color:'inherit',font:'inherit',fontSize:'12px',padding:'6px 8px',whiteSpace:'nowrap',flexShrink:'0',textDecoration:'underline',textUnderlineOffset:'3px'});host.append(a);
 }
 install();new MutationObserver(install).observe(document.body,{childList:true,subtree:true});
})();
