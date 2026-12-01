/* Keep sprite/backdrop menus above the clipped stage panel. */
(() => {
  'use strict';
  const paths={
    upload:'M12 15V3m-4 4 4-4 4 4M5 13v7h14v-7',
    surprise:'m7 3 1.5 4.5L13 9l-4.5 1.5L7 15l-1.5-4.5L1 9l4.5-1.5L7 3zm11 10 1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3zM18 3v5m-2.5-2.5h5',
    paint:'M9 14 19 3l3 3-11 10M10 15c-5-3-5 3-8 5 5 2 10 0 8-5z',
    backpack:'M8 7V5a4 4 0 0 1 8 0v2M6 7h12v15H6zM9 14h6v5H9zM20 3v6m-3-3h6',
    search:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14m5 12 6 6',
    sprite:'M5 9 4 3l6 3h4l6-3-1 6c6 14-20 14-14 0zm3 3h.1m7.9 0h.1M9 16q3 3 6 0M20 1v6m-3-3h6',
    backdrop:'M3 5h18v15H3zM4 18l6-7 4 4 3-3 4 5M16 8h.1M19 1v6m-3-3h6'
  };
  const icon=kind=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[kind]+'"/></svg>';
  let current=null,closeTimer;
  const menus=[];
  function close(restoreFocus=false){
    clearTimeout(closeTimer);if(!current)return;
    const old=current;current=null;old.menu.hidden=true;old.trigger.setAttribute('aria-expanded','false');old.trigger.classList.remove('orbit-asset-active');
    if(restoreFocus)old.trigger.focus();
  }
  function position(item){
    const r=item.trigger.getBoundingClientRect(),m=item.menu;
    m.style.maxHeight=Math.max(80,Math.min(innerHeight-16,r.top-4))+'px';
    m.style.left=Math.max(8,Math.min(innerWidth-52,r.left+(r.width-40)/2))+'px';
    m.style.top=Math.max(8,r.top-m.offsetHeight+2)+'px';
  }
  function open(item){
    clearTimeout(closeTimer);if(current!==item){close();current=item;item.menu.hidden=false;item.trigger.setAttribute('aria-expanded','true');item.trigger.classList.add('orbit-asset-active');}position(item);
  }
  function delayClose(){clearTimeout(closeTimer);closeTimer=setTimeout(()=>{if(current&&!current.menu.matches(':hover')&&!current.trigger.matches(':hover')&&!current.menu.contains(document.activeElement))close();},160);}
  for(const [id,type,kinds]of [['fwS','Sprite',['upload','surprise','paint','backpack','search']],['fwB','Backdrop',['upload','surprise','paint','search']]]){
    const host=document.getElementById(id),trigger=host.querySelector('.fab'),menu=host.querySelector('.fabm'),items=[...menu.children];
    const item={trigger,menu,items};menus.push(item);
    menu.classList.add('orbit-asset-menu');menu.id=id+'-menu';menu.hidden=true;menu.setAttribute('role','menu');menu.setAttribute('aria-label',type+' actions');document.body.append(menu);
    trigger.innerHTML=icon(type==='Sprite'?'sprite':'backdrop');
    if(type==='Sprite'&&window.OrbitPythonStarter?.[0]?.img){
      const image=new Image();image.src=OrbitPythonStarter[0].img;image.alt='';image.className='orbit-tobi-picker';
      const plus=document.createElement('span');plus.className='orbit-tobi-picker-plus';plus.textContent='+';plus.setAttribute('aria-hidden','true');
      trigger.replaceChildren(image,plus);
    }trigger.setAttribute('aria-label','Choose a '+type);trigger.title='Choose a '+type;trigger.setAttribute('aria-haspopup','menu');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',menu.id);
    items.forEach((b,i)=>{
      b.innerHTML=icon(kinds[i]);b.setAttribute('role','menuitem');b.title=b.getAttribute('aria-label');
      const action=b.onclick;b.onclick=e=>{close();action.call(b,e);};
    });
    trigger.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')open(item);});
    trigger.addEventListener('pointerleave',delayClose);
    trigger.onclick=()=>{if(current===item){items.at(-1).click();}else open(item);};
    trigger.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();open(item);items[e.key==='ArrowUp'?items.length-1:0].focus();}});
    menu.addEventListener('pointerenter',()=>clearTimeout(closeTimer));menu.addEventListener('pointerleave',delayClose);
    menu.addEventListener('focusout',()=>setTimeout(()=>{if(current===item&&!menu.contains(document.activeElement)&&document.activeElement!==trigger)close();},0));
    menu.addEventListener('keydown',e=>{const index=items.indexOf(document.activeElement);if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?items.length-1:(index+(e.key==='ArrowUp'?-1:1)+items.length)%items.length;items[next].focus();}});
  }
  document.addEventListener('pointerdown',e=>{if(current&&!current.menu.contains(e.target)&&!current.trigger.contains(e.target))close();},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&current){e.preventDefault();close(true);}});
  window.addEventListener('resize',()=>{if(current)position(current);});
  document.addEventListener('scroll',()=>{if(current)position(current);},true);
})();
