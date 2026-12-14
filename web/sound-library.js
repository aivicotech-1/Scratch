/* Shared real-recording browser. Source credits live in the media inventory. */
(() => {
  'use strict';
  let loaded, active, defaults = {};
  const labels = {birds:'Birds', animals:'Animals', water:'Water', weather:'Weather', ambience:'Ambience', everyday:'Everyday'};
  const soundURL = item => {
    if (!/^[a-f0-9]{32}\.wav$/.test(item.md5ext)) throw Error('Invalid library sound');
    return '/library-assets/' + item.md5ext;
  };
  function catalog() {
    return loaded ||= fetch('/media-library/sounds.json').then(r => {
      if (!r.ok) throw Error('The sound library could not load.');
      return r.json();
    }).catch(e => { loaded = null; throw e; });
  }
  async function asDataURL(item) {
    const response = await fetch(soundURL(item));
    if (!response.ok) throw Error('Could not load ' + item.name);
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length > 3000000) throw Error('Sound is too large for this workspace.');
    let text = '';
    for (let i = 0; i < bytes.length; i += 16384) text += String.fromCharCode(...bytes.subarray(i, i + 16384));
    return 'data:audio/wav;base64,' + btoa(text);
  }
  function open(options = {}) {
    active?.close();
    const settings = {...defaults, ...options};
    const css = document.querySelector('link[data-orbit-sounds]');
    if (!css) {
      const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = '/sound-library.css'; link.dataset.orbitSounds = '';
      document.head.append(link);
    }
    const dialog = document.createElement('dialog'); dialog.className = 'orbit-natural-library';
    dialog.setAttribute('aria-labelledby', 'orbit-natural-title');
    dialog.innerHTML = '<header><button type="button" data-back aria-label="Back from sound library">← Back</button><div><small>Blocks Orbit</small><h2 id="orbit-natural-title">Sound library</h2></div><button type="button" data-close aria-label="Close sound library">×</button></header><div class="orbit-natural-body"><p>Real birds, animals, water and everyday sounds.</p><div class="orbit-natural-filters"><label>Search<input type="search" placeholder="Search sounds" aria-label="Search natural sounds"></label><label>Category<select aria-label="Natural sound category"><option value="">All sounds</option></select></label><button type="button" data-stop>Stop preview</button></div><p role="status" aria-live="polite">Loading sounds…</p><div class="orbit-natural-grid"></div><button type="button" data-retry hidden>Try again</button><footer>Recordings by Joseph SARDIN / BigSoundBank · <a href="/credits.html" target="_blank" rel="noopener">Sources and credits</a></footer></div>';
    const search = dialog.querySelector('input'), category = dialog.querySelector('select'), grid = dialog.querySelector('.orbit-natural-grid');
    const status = dialog.querySelector('[role=status]'), retry = dialog.querySelector('[data-retry]');
    let sounds = [], audio, previewButton, generation = 0, pending = false;
    function stop() {
      generation++;
      if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); audio = null; }
      if (previewButton) { previewButton.textContent = 'Preview'; previewButton.setAttribute('aria-pressed', 'false'); previewButton = null; }
    }
    function close() { stop(); if (dialog.open) dialog.close(); }
    active = {close, stop};
    const current = active;
    const button = (host, label, action, aria) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
      if (aria) b.setAttribute('aria-label', aria);
      b.onclick = action; host.append(b); return b;
    };
    function render() {
      stop(); grid.replaceChildren();
      const query = search.value.trim().toLowerCase();
      const matches = sounds.filter(s => (!category.value || s.tags.includes(category.value)) && [s.name, ...s.tags].join(' ').toLowerCase().includes(query));
      status.textContent = matches.length ? matches.length + ' sounds' : 'No sounds found. Try another search or category.';
      for (const item of matches) {
        const card = document.createElement('article'); card.dataset.sound = item.name;
        const title = document.createElement('h3'); title.textContent = item.name; card.append(title);
        const info = document.createElement('p'); info.textContent = (labels[item.category] || item.category) + ' · ' + item.duration.toFixed(1) + ' s'; card.append(info);
        const actions = document.createElement('div'); actions.className = 'orbit-natural-actions'; card.append(actions);
        const preview = button(actions, 'Preview', async () => {
          if (previewButton === preview) { stop(); status.textContent = 'Preview stopped.'; return; }
          stop(); const token = generation; previewButton = preview;
          preview.textContent = 'Stop'; preview.setAttribute('aria-pressed', 'true');
          const player = new Audio(soundURL(item)); audio = player; player.volume = .8;
          status.textContent = 'Previewing ' + item.name + '…';
          player.onended = () => { if (token === generation) { stop(); status.textContent = 'Finished ' + item.name + '.'; } };
          const fail = () => { if (token === generation && dialog.open) { stop(); status.textContent = 'Could not play ' + item.name + '. Try again.'; } };
          player.onerror = fail;
          try { await player.play(); } catch (_) { fail(); }
        }, 'Preview ' + item.name);
        preview.setAttribute('aria-pressed', 'false');
        if (settings.onChoose) {
          const add = button(actions, settings.label || 'Add sound', async () => {
            if (pending || settings.canChoose && !settings.canChoose()) return;
            stop(); pending = true; add.disabled = true;
            status.textContent = 'Adding ' + item.name + '…';
            try { await settings.onChoose(item, {isCurrent: () => dialog.open && active === current}); if (dialog.open) close(); }
            catch (error) { if (dialog.open) status.textContent = error.message; }
            finally { pending = false; add.disabled = false; }
          }, (settings.label || 'Add sound') + ' ' + item.name);
          add.disabled = Boolean(settings.canChoose && !settings.canChoose());
          if (add.disabled) add.title = 'Open a project and stop playback to add sounds.';
        }
        const download = document.createElement('a'); download.href = soundURL(item); download.download = item.name + '.wav'; download.textContent = 'Download';
        download.setAttribute('aria-label', 'Download ' + item.name); actions.append(download);
        let downloading = false;
        download.onclick = async event => {
          event.preventDefault();
          if (downloading) return;
          downloading = true; download.setAttribute('aria-disabled', 'true');
          status.textContent = 'Downloading ' + item.name + '…';
          try {
            const response = await fetch(soundURL(item));
            if (!response.ok) throw Error('Download failed');
            const blob = await response.blob();
            if (!dialog.open || active !== current) return;
            // A blob URL keeps CDN Content-Disposition headers from replacing the readable name.
            const url = URL.createObjectURL(blob), link = document.createElement('a');
            link.href = url; link.download = item.name + '.wav'; link.hidden = true;
            document.body.append(link);
            try { link.click(); } finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
            status.textContent = 'Downloaded ' + item.name + '.';
          } catch (_) {
            if (dialog.open && active === current) status.textContent = 'Could not download ' + item.name + '. Try again.';
          } finally {
            downloading = false; download.removeAttribute('aria-disabled');
          }
        };
        const source = document.createElement('a'); source.href = item.source; source.target = '_blank'; source.rel = 'noopener'; source.textContent = 'Recording source'; source.className = 'orbit-natural-source'; card.append(source);
        grid.append(card);
      }
    }
    async function load() {
      retry.hidden = true;
      try {
        sounds = await catalog(); if (!dialog.open) return;
        category.replaceChildren(new Option('All sounds', ''));
        for (const key of Object.keys(labels)) if (sounds.some(s => s.tags.includes(key))) category.add(new Option(labels[key], key));
        render();
      } catch (error) { if (dialog.open) { status.textContent = error.message; retry.hidden = false; } }
    }
    dialog.querySelector('[data-back]').onclick = dialog.querySelector('[data-close]').onclick = close;
    dialog.querySelector('[data-stop]').onclick = () => { stop(); status.textContent = 'Preview stopped.'; };
    dialog.addEventListener('close', () => { stop(); dialog.remove(); if (active === current) active = null; }, {once:true});
    let outside = false;
    const isOutside = e => { const r = dialog.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
    dialog.addEventListener('pointerdown', e => { outside = e.target === dialog && isOutside(e); });
    dialog.addEventListener('click', e => { if (outside && e.target === dialog && isOutside(e)) close(); outside = false; });
    search.oninput = category.onchange = render; retry.onclick = load;
    document.body.append(dialog); dialog.showModal(); search.focus(); load();
    return dialog;
  }
  window.OrbitSoundLibrary = {open, catalog, asDataURL, configure: options => { defaults = options; }, stop: () => active?.stop()};
  function install() {
    for (const header of document.querySelectorAll('.paint-header,.xr-header,.ml-header')) {
      if (header.querySelector('[data-orbit-sound-library]')) continue;
      const b = document.createElement('button'); b.type = 'button'; b.dataset.orbitSoundLibrary = ''; b.textContent = 'Sounds'; b.setAttribute('aria-label','Open sound library');
      b.onclick = () => open(); b.style.cssText = 'flex:0 0 auto;white-space:nowrap;font:inherit;padding:6px 8px';
      header.insertBefore(b, header.querySelector('a[href="/credits.html"]'));
    }
  }
  install(); new MutationObserver(install).observe(document.body,{childList:true,subtree:true});
  window.addEventListener('pagehide', () => active?.close());
  document.addEventListener('visibilitychange', () => { if (document.hidden) active?.stop(); });
  try { if (parent !== window) parent.addEventListener('hashchange', () => active?.close()); } catch (_) { /* Separate-origin host has its own lifecycle. */ }
})();
