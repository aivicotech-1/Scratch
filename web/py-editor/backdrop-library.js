/* Image backdrops shared with the locally bundled asset library. */
(() => {
'use strict';
let catalogPromise;
function catalog() {
  if (!catalogPromise) catalogPromise = import('../junior/library-catalog.js')
    .then(module => module.library.backdrops)
    .catch(error => { catalogPromise = null; throw error; });
  return catalogPromise;
}
const assetURL = item => new URL('../library-assets/' + item.asset, location.href).href;
async function imageData(item) {
  const image = new Image();
  image.src = assetURL(item);
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 480; canvas.height = 360;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff'; context.fillRect(0, 0, 480, 360);
  context.drawImage(image, 0, 0, 480, 360);
  return 'url(' + canvas.toDataURL('image/png') + ') center/cover';
}
const originalAdd = window.addBackdrop;
window.addBackdrop = function(name, background) {
  if (BK.length >= 200) throw Error('This project already has 200 backdrops.');
  let unique = name, suffix = 2;
  while (BK.some(b => b.n === unique)) unique = name + ' ' + suffix++;
  originalAdd(unique, background);
  queueAutosave();
};
window.listBk = function() {
  const list = document.getElementById('bkr');
  list.replaceChildren();
  BK.forEach((backdrop, index) => {
    const button = document.createElement('button');
    button.className = 'chip orbit-backdrop-thumb' + (index === bki ? ' on' : '');
    button.setAttribute('aria-label', backdrop.n);
    button.setAttribute('aria-pressed', String(index === bki));
    button.title = backdrop.n+' — double-click to edit';
    button.ondblclick=()=>window.OrbitBackdropPainter.open(backdrop);
    const preview = document.createElement('span');
    preview.className = 'orbit-backdrop-preview';
    preview.style.background = backdrop.c || '#fff';
    const label = document.createElement('span');
    label.className = 'orbit-backdrop-name';
    label.textContent = backdrop.n;
    button.append(preview, label);
    button.onclick = () => {
      bki = index; stage.style.background = backdrop.c; listBk(); queueAutosave();window.StudioPython?.sendSpriteEvent({kind:'backdrop',value:backdrop.n});
    };
    list.append(button);
  });
  const add = document.createElement('button');
  add.className = 'chip orbit-backdrop-add';
  add.textContent = '+ Add backdrop';
  add.onclick = open;
  list.append(add);
  const selected = list.children[bki];
  if (selected) list.scrollTop = selected.offsetTop - list.firstElementChild.offsetTop;
};
function closeMenu() {
  document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
}
function open() {
  closeMenu();
  const existing = document.querySelector('.orbit-backdrop-library');
  if (existing) { existing.querySelector('input').focus(); return; }
  const dialog = document.createElement('dialog');
  dialog.className = 'studio-dialog orbit-backdrop-library';
  dialog.setAttribute('aria-labelledby', 'backdrop-library-title');
  dialog.innerHTML = '<header><button data-back>← Back</button><h2 id="backdrop-library-title">Choose a Backdrop</h2><button data-close aria-label="Close backdrop library">×</button></header><div class="orbit-backdrop-filters"><label>Search<input type="search" placeholder="Search backdrops" autocomplete="off"></label><label>Category<select><option value="">All</option><option value="outdoors">Outdoors</option><option value="indoors">Indoors</option><option value="space">Space</option><option value="sports">Sports</option><option value="underwater">Underwater</option><option value="patterns">Patterns</option></select></label></div><p class="orbit-backdrop-status" role="status">Loading backdrops…</p><div class="orbit-backdrop-grid"></div><button data-retry hidden>Try again</button>';
  document.body.append(dialog);
  const search = dialog.querySelector('input'), category = dialog.querySelector('select'),
    grid = dialog.querySelector('.orbit-backdrop-grid'), status = dialog.querySelector('[role=status]'),
    retry = dialog.querySelector('[data-retry]');
  let items = [], busy = false;
  dialog.querySelector('[data-back]').onclick = dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.addEventListener('close', () => dialog.remove(), {once:true});
  dialog.addEventListener('click', event => { if (event.target === dialog) {
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  }});
  function render() {
    const query = search.value.trim().toLowerCase();
    const matches = items.filter(item =>
      (!category.value || item.tags.includes(category.value)) &&
      (!query || [item.name, ...item.tags].join(' ').toLowerCase().includes(query)));
    status.textContent = matches.length ? matches.length + ' backdrops' : 'No backdrops found. Try another search or category.';
    grid.replaceChildren();
    for (const item of matches) {
      const button = document.createElement('button');
      button.className = 'orbit-backdrop-card'; button.setAttribute('aria-label', item.name);
      const image = new Image(); image.src = assetURL(item); image.alt = ''; image.loading = 'lazy';
      const label = document.createElement('span'); label.textContent = item.name;
      image.onerror = () => {
        button.disabled = true; label.textContent = item.name + ' — unavailable';
      };
      button.append(image, label);
      button.onclick = async () => {
        if (busy) return;
        busy = true; search.disabled = category.disabled = true;
        grid.setAttribute('aria-busy', 'true');
        for (const card of grid.children) card.disabled = true;
        status.textContent = 'Adding ' + item.name + '…';
        try {
          const background = await imageData(item);
          if (!dialog.open) return;
          addBackdrop(item.name, background);
          dialog.close();
        } catch (error) {
          if (dialog.open) { render(); status.textContent = 'Could not add backdrop: ' + error.message + ' Please try again.'; }
        } finally {
          busy = false; search.disabled = category.disabled = false; grid.removeAttribute('aria-busy');
        }
      };
      grid.append(button);
    }
  }
  async function load() {
    retry.hidden = true; status.textContent = 'Loading backdrops…';
    try { items = await catalog(); if (dialog.open) render(); }
    catch (_) { if (dialog.open) { status.textContent = 'Could not load the backdrop library. Please try again.'; retry.hidden = false; } }
  }
  search.oninput = category.onchange = render; retry.onclick = load;
  dialog.showModal(); search.focus(); load();
}
const originalLibrary = window.libDlg;
window.libDlg = kind => kind === 'b' ? open() : originalLibrary(kind);
const surprise = document.querySelector('#fwB-menu [aria-label="Surprise"]');
if (surprise) surprise.onclick = async () => {
  closeMenu(); surprise.disabled = true;
  try {
    const items = await catalog(), item = items[Math.floor(Math.random() * items.length)];
    addBackdrop(item.name, await imageData(item));
  } catch (error) { aiMsg('Could not add backdrop: ' + error.message); }
  finally { surprise.disabled = false; }
};
window.OrbitBackdropLibrary = {open};
listBk();
})();
