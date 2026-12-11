/* Real sprite artwork from the bundled library; embed costumes for portable projects. */
(() => {
'use strict';
let catalogPromise;
function catalog() {
  if (!catalogPromise) catalogPromise = import('../junior/library-catalog.js')
    .then(({library}) => [
      {name:'Orbit',tags:['fantasy','robots'],costumes:OrbitPythonStarter.map(c=>({name:c.n,img:c.img}))},
      ...library.sprites.filter(item => item.name !== 'Orbit')
    ]).catch(error => { catalogPromise = null; throw error; });
  return catalogPromise;
}
const imageURL = costume => costume.img || new URL('../library-assets/' + costume.asset, location.href).href;
async function costumesFor(item) {
  return Promise.all(item.costumes.map(async costume => {
    if (costume.img) return {n:costume.name,e:'',img:costume.img};
    const image = new Image(); image.src = imageURL(costume); await image.decode();
    const ratio = Math.min(1, 1024 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const result={n:costume.name,e:'',img:canvas.toDataURL('image/png')};
    if(costume.asset.endsWith('.svg')){const response=await fetch(imageURL(costume));if(!response.ok)throw Error('Costume source unavailable');const bytes=new Uint8Array(await response.arrayBuffer());let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);result.vector='data:image/svg+xml;base64,'+btoa(binary);}
    return result;
  }));
}
function insert(item, costumes) {
  if (SP.length >= 100) throw Error('This project already has 100 sprites.');
  addSprite(item.name, '', costumes[0].img);
  COS = costumes; cosI = 0; SP[spi].COS = costumes; SP[spi].cosI = 0;
  showCos(); listSp();
  if (document.getElementById('tC').getAttribute('aria-selected') === 'true') showCostumes();
  queueAutosave();
}
function closeMenu() {
  document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape',bubbles:true}));
}
function open() {
  closeMenu();
  const existing = document.querySelector('.orbit-sprite-library');
  if (existing) { existing.querySelector('input').focus(); return; }
  const dialog = document.createElement('dialog');
  // Share the backdrop library's responsive Blocks Orbit card layout.
  dialog.className = 'studio-dialog orbit-backdrop-library orbit-sprite-library';
  dialog.setAttribute('aria-labelledby', 'sprite-library-title');
  dialog.innerHTML = '<header><button data-back>← Back</button><h2 id="sprite-library-title">Choose a Sprite</h2><button data-close aria-label="Close sprite library">×</button></header><div class="orbit-backdrop-filters"><label>Search<input type="search" placeholder="Search sprites" autocomplete="off"></label><label>Category<select><option value="">All</option><option value="animals">Animals</option><option value="people">People</option><option value="fantasy">Fantasy</option><option value="dance">Dance</option><option value="music">Music</option><option value="sports">Sports</option><option value="food">Food</option><option value="fashion">Fashion</option><option value="letters">Letters</option><option value="things">Things</option></select></label></div><p class="orbit-backdrop-status" role="status">Loading sprites…</p><div class="orbit-backdrop-grid"></div><button data-retry hidden>Try again</button>';
  document.body.append(dialog);
  const search=dialog.querySelector('input'), category=dialog.querySelector('select'),
    grid=dialog.querySelector('.orbit-backdrop-grid'), status=dialog.querySelector('[role=status]'),
    retry=dialog.querySelector('[data-retry]');
  let items=[],busy=false;
  dialog.querySelector('[data-back]').onclick=dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.addEventListener('click',event=>{
    if (event.target !== dialog) return;
    const r=dialog.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
  });
  function render() {
    const query=search.value.trim().toLowerCase();
    const matches=items.filter(item=>(!category.value||item.tags.includes(category.value))&&
      (!query||[item.name,...item.tags].join(' ').toLowerCase().includes(query)));
    status.textContent=matches.length ? matches.length+' sprites' : 'No sprites found. Try another search or category.';
    grid.replaceChildren();
    for(const item of matches){
      const button=document.createElement('button');
      button.className='orbit-backdrop-card orbit-sprite-card';button.setAttribute('aria-label',item.name);
      button.title=item.name+' · '+item.costumes.length+' costume'+(item.costumes.length===1?'':'s');
      const image=new Image();image.src=imageURL(item.costumes[0]);image.alt='';image.loading='lazy';
      const label=document.createElement('span');label.textContent=item.name;
      const count=document.createElement('small');count.textContent=item.costumes.length+' costume'+(item.costumes.length===1?'':'s');
      image.onerror=()=>{button.disabled=true;label.textContent=item.name+' — unavailable';};
      button.append(image,label,count);
      button.onclick=async()=>{
        if(busy)return;
        busy=true;search.disabled=category.disabled=true;
        grid.setAttribute('aria-busy','true');
        for(const card of grid.children)card.disabled=true;
        status.textContent='Adding '+item.name+' and its costumes…';
        try{
          const costumes=await costumesFor(item);
          if(!dialog.open)return;
          insert(item,costumes);dialog.close();
        }catch(error){
          if(dialog.open){render();status.textContent='Could not add sprite: '+error.message+' Please try again.';}
        }finally{busy=false;search.disabled=category.disabled=false;grid.removeAttribute('aria-busy');}
      };
      grid.append(button);
    }
  }
  async function load(){
    retry.hidden=true;status.textContent='Loading sprites…';
    try{items=await catalog();if(dialog.open)render();}
    catch(_){if(dialog.open){status.textContent='Could not load the sprite library. Please try again.';retry.hidden=false;}}
  }
  search.oninput=category.onchange=render;retry.onclick=load;
  dialog.showModal();search.focus();load();
}
const originalLibrary=window.libDlg;
window.libDlg=kind=>kind==='s'?open():originalLibrary(kind);
const surprise=document.querySelector('#fwS-menu [aria-label="Surprise"]');
if(surprise)surprise.onclick=async()=>{
  closeMenu();surprise.disabled=true;
  try{const items=await catalog(),item=items[Math.floor(Math.random()*items.length)];insert(item,await costumesFor(item));}
  catch(error){aiMsg('Could not add sprite: '+error.message);}
  finally{surprise.disabled=false;}
};
window.OrbitSpriteLibrary={open};
})();
