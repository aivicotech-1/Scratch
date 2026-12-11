/* Blocks Orbit navigation for every tab in the Python workspace. */
(() => {
  const $=id=>document.getElementById(id),header=document.querySelector('body>header');
  header.classList.add('orbit-navbar');
  for(const selector of ['.seg','#hTr','#hLang','#hSign','[data-a="fw"]'])document.querySelectorAll(selector).forEach(el=>el.hidden=true);
  const label=document.querySelector('.orbit-python-label');label.textContent='Py Editor';
  const settings=$('hSet');settings.textContent='Settings';settings.className='orbit-nav-settings';settings.setAttribute('aria-label','Python settings');settings.title='Python settings';settings.onclick=()=>$('pt-preferences').click();
  header.append(settings);
  const sounds=document.createElement('button');sounds.id='orbit-nav-sounds';sounds.type='button';sounds.className='orbit-nav-settings';sounds.textContent='Sounds';sounds.setAttribute('aria-label','Open sound library');sounds.onclick=()=>window.OrbitSounds.choose();header.insertBefore(sounds,settings);

  const save=header.querySelector(':scope > [data-a="save"]');save.classList.add('orbit-nav-save');save.setAttribute('aria-label','Save Python project');save.title='Save Python project';save.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3h16l2 2v16H3zM7 3v6h10V3M7 21v-8h10v8"/></svg><span>Save</span>';
  const menuSave=header.querySelector('.dd [data-a="save"]');menuSave.textContent='Save project';menuSave.setAttribute('aria-label','Save project');
  // Keep help in this editor instead of opening the imported block demos.
  const learn=[...document.querySelectorAll('.mi')].find(el=>el.querySelector('.menu')?.textContent==='Learn');
  if(learn){learn.querySelector('.menu').textContent='Help';for(const item of learn.querySelectorAll('[data-a]')){const action=item.dataset.a;item.removeAttribute('data-a');item.onclick=()=>{window.tab('tP');$(action==='exs'?'pf-example':'pf-help').click();};}}
  const edit=[...document.querySelectorAll('.mi')].find(el=>el.querySelector('.menu')?.textContent==='Edit');
  function tabActions(){for(const item of edit?.querySelectorAll('.dd button')||[])if(!item.dataset.a)item.hidden=!document.body.classList.contains('python-mode');}
  new MutationObserver(tabActions).observe(document.body,{attributes:true,attributeFilter:['class']});tabActions();
  // Menus remain usable by touch and keyboard, in addition to pointer hover.
  for(const item of header.querySelectorAll('.mi')){
    const toggle=item.querySelector('.menu');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-haspopup','true');
    toggle.onclick=()=>{const on=!item.classList.contains('orbit-menu-open');header.querySelectorAll('.orbit-menu-open').forEach(x=>{x.classList.remove('orbit-menu-open');x.querySelector('.menu').setAttribute('aria-expanded','false');});item.classList.toggle('orbit-menu-open',on);toggle.setAttribute('aria-expanded',String(on));};
    item.querySelector('.dd').addEventListener('click',()=>{item.classList.remove('orbit-menu-open');toggle.setAttribute('aria-expanded','false');document.activeElement?.blur();});
  }
  function closeMenus(){header.querySelectorAll('.orbit-menu-open').forEach(x=>{x.classList.remove('orbit-menu-open');x.querySelector('.menu').setAttribute('aria-expanded','false');});}
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.mi'))closeMenus();});document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenus();if(document.activeElement?.closest('.mi'))document.activeElement.blur();}});
})();
