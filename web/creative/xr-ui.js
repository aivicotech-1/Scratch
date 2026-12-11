// Editor chrome only: these controls reuse the studio's existing commands and state.
export function installStudioUI(root) {
    const $ = id => document.getElementById(id);
    const make = (tag, className, html = '') => {
        const el = document.createElement(tag);
        el.className = className;
        el.innerHTML = html;
        return el;
    };
    const paths = {
        scene: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
        library: '<path d="m12 3 8 4v10l-8 4-8-4V7l8-4Zm0 9v9M4 7l8 5 8-5"/>',
        sketch: '<path d="m4 16-1 5 5-1L20 8l-4-4L4 16Zm9-9 4 4M3 3h6M3 3v6"/>',
        modeling: '<path d="M3 5h11v11H3zM10 10h11v11H10"/>',
        behaviors: '<path d="m13 2-9 12h7l-1 8 10-13h-8l1-7Z"/>',
        animation: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4V8Z"/>',
        content: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M6 8h12M6 12h7M6 16h5"/>',
        python: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18"/>',
        history: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v5l3 2"/>',
        undo: '<path d="m8 4-5 5 5 5M3 9h10a7 7 0 0 1 0 14"/>',
        redo: '<path d="m16 4 5 5-5 5m5-5H11a7 7 0 0 0 0 14"/>',
        copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
        paste: '<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 3h6v4H9zM9 12h6M9 16h6"/>',
        duplicate: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V3H3v13h5m3-2h7m-3.5-3.5v7"/>',
        delete: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
        settings: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
        close: '<path d="m6 6 12 12M6 18 18 6"/>',
        capture: '<path d="M3 7h4l2-3h6l2 3h4v14H3V7Z"/><circle cx="12" cy="13" r="4"/>',
        move: '<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3"/>',
        rotate: '<path d="M3 11a9 9 0 1 1 3 8M3 4v7h7"/>',
        scale: '<path d="M4 4h6M4 4v6m16 10h-6m6 0v-6M4 4l16 16"/>',
        focus: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><circle cx="12" cy="12" r="3"/>',
        tools: '<path d="M4 5h16M4 12h16M4 19h16M8 3v4m8 3v4m-6 3v4"/>',
    };
    const icon = name => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[name] || paths.scene) + '</svg>';
    const buttonIcon = (el, key, label, text = false) => {
        el.innerHTML = icon(key) + (text ? '<span>' + label + '</span>' : '');
        el.setAttribute('aria-label', label);
        if (!el.title) el.title = label;
    };
    const layout = root.querySelector('.xr-editor-layout');
    const left = root.querySelector('.xr-left');
    const inspector = root.querySelector('.xr-inspector');
    const bar = root.querySelector('.xr-editor-bar');
    const toolNav = bar.querySelector('nav');
    toolNav.className = 'xr-tool-rail';
    toolNav.setAttribute('aria-label', 'Studio tools');
    layout.prepend(toolNav);
    for (const b of toolNav.querySelectorAll('button')) buttonIcon(b, b.dataset.panel, b.textContent, true);
    const sceneButton = make('button', '', icon('scene') + '<span>Scene</span>');
    sceneButton.id = 'xr-scene-tools';
    sceneButton.title = 'Scenes and objects';
    toolNav.prepend(sceneButton);
    sceneButton.onclick = () => {
        $('xr-block-close').click();
        toolNav.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === sceneButton)));
        for (const b of toolNav.querySelectorAll('[data-panel]')) $('xr-' + b.dataset.panel + '-panel').hidden = true;
        root.classList.add('xr-scene-tools');
        setDrawer('tools');
    };
    toolNav.addEventListener('click', e => {
        if (!e.target.closest('[data-panel]')) return;
        sceneButton.setAttribute('aria-pressed', 'false');
        root.classList.remove('xr-scene-tools');
        setDrawer('tools');
    });

    const editActions = make('div', 'xr-edit-actions');
    const runActions = make('div', 'xr-run-actions');
    bar.append(editActions, runActions);
    for (const id of ['xr-project-back','xr-undo','xr-redo','xr-copy','xr-paste','xr-duplicate','xr-delete']) editActions.append($(id));
    for (const id of ['xr-go-code','xr-play','xr-stop','xr-capture','xr-vr','xr-ar']) runActions.append($(id));
    for (const id of ['undo','redo','copy','paste','duplicate','delete','capture']) buttonIcon($('xr-' + id), id, id === 'capture' ? 'Snapshot' : id[0].toUpperCase() + id.slice(1));
    buttonIcon($('xr-go-code'), 'python', 'Go to Code', true);
    $('xr-play').textContent = '▶ Play';
    $('xr-stop').textContent = '■ Stop';
    left.id='xr-tools-drawer';inspector.id='xr-properties-drawer';
    const panels = make('div', 'xr-panel-switches', '<button id="xr-toggle-tools" aria-label="Tools" aria-controls="xr-tools-drawer" aria-expanded="false">' + icon('tools') + '<span>Tools</span></button><button id="xr-toggle-properties" aria-label="Properties" aria-controls="xr-properties-drawer" aria-expanded="false">' + icon('settings') + '<span>Properties</span></button>');
    bar.prepend(panels);
    bar.append(editActions, runActions);
    bar.querySelectorAll(':scope > .xr-spacer').forEach(el => el.remove());

    // Keep navigation outside the authored canvas, so it cannot cover text or quiz buttons.
    const viewport = make('section', 'xr-viewport');
    viewport.setAttribute('aria-label', 'Scene workspace');
    const stage = $('xr-stage');
    stage.before(viewport);
    const viewportTop = make('div', 'xr-viewport-tools');
    const transformRail = root.querySelector('.xr-transform-rail');
    for (const b of transformRail.querySelectorAll('button')) {
        const key = b.dataset.transform === 'translate' ? 'move' : b.dataset.transform || 'focus';
        buttonIcon(b, key, b.textContent, true);
    }
    viewportTop.append(transformRail, $('xr-snap').closest('label'), $('xr-isolate'), $('xr-preview-camera'));
    const viewportBottom = make('div', 'xr-viewport-bottom');
    viewportBottom.append(root.querySelector('.xr-view-buttons'), root.querySelector('.xr-camera-nav'));
    const help = make('details', 'xr-viewport-help', '<summary aria-label="Viewport help">?</summary>');
    help.append(root.querySelector('.xr-stage-hint'));
    viewportBottom.append(help);
    viewport.append(viewportTop, stage, viewportBottom);

    const scrim = make('button', 'xr-panel-scrim');
    scrim.setAttribute('aria-label', 'Close panel');
    layout.append(scrim);
    const closeTools = make('button', 'xr-panel-close', icon('close'));
    closeTools.setAttribute('aria-label', 'Close tools');
    left.prepend(closeTools);
    const closeProperties = make('button', 'xr-panel-close', icon('close'));
    closeProperties.setAttribute('aria-label', 'Close properties');
    const drawerHeading=make('div','xr-drawer-heading','<strong>Properties</strong>');
    drawerHeading.append(closeProperties);
    inspector.prepend(drawerHeading);
    const narrow = matchMedia('(max-width: 1100px)');
    let drawer = '', returnFocus = null;
    function setDrawer(next, trigger) {
        if (!narrow.matches) return;
        const previous = drawer;
        drawer = next;
        if (trigger) returnFocus = trigger;
        root.classList.toggle('xr-tools-open', next === 'tools');
        root.classList.toggle('xr-properties-open', next === 'properties');
        $('xr-toggle-tools').setAttribute('aria-expanded', String(next === 'tools'));
        $('xr-toggle-properties').setAttribute('aria-expanded', String(next === 'properties'));
        left.inert = next !== 'tools';
        toolNav.inert = next !== 'tools';
        inspector.inert = next !== 'properties';
        viewport.inert = !!next;
        $('xr-block-editor').inert = !!next;
        if (!next && previous) {const target=returnFocus;returnFocus=null;target?.focus({preventScroll:true});}
    }
    function syncBreakpoint() {
        if (narrow.matches) setDrawer('');
        else {
            drawer = '';
            root.classList.remove('xr-tools-open','xr-properties-open');
            for (const el of [left,toolNav,inspector,viewport,$('xr-block-editor')]) el.inert = false;
            $('xr-toggle-tools').setAttribute('aria-expanded','false');
            $('xr-toggle-properties').setAttribute('aria-expanded','false');
        }
    }
    $('xr-toggle-tools').onclick = e => { if (root.classList.contains('xr-code-open')) $('xr-block-close').click(); setDrawer(drawer === 'tools' ? '' : 'tools', e.currentTarget); if(drawer) sceneButton.focus(); };
    $('xr-toggle-properties').onclick = e => { if(root.classList.contains('xr-code-open')) $('xr-block-close').click(); setDrawer(drawer === 'properties' ? '' : 'properties',e.currentTarget); if(drawer) closeProperties.focus(); };
    for (const b of [scrim, closeTools, closeProperties]) b.onclick = () => setDrawer('');
    root.addEventListener('keydown', e => {
        if (!drawer || !narrow.matches) return;
        if (e.key === 'Escape') {e.preventDefault();e.stopPropagation();setDrawer('');return;}
        if (e.key !== 'Tab') return;
        const hosts = drawer === 'tools' ? [toolNav,left] : [inspector];
        const focusable = hosts.flatMap(host => [...host.querySelectorAll('button,input,select,textarea,summary,[tabindex="0"]')]).filter(el => !el.matches(':disabled') && !el.closest('[inert]') && el.getClientRects().length);
        const first = focusable[0], last = focusable.at(-1);
        if (e.shiftKey && (document.activeElement === first || !hosts.some(h => h.contains(document.activeElement)))) {e.preventDefault();last?.focus();}
        else if (!e.shiftKey && (document.activeElement === last || !hosts.some(h => h.contains(document.activeElement)))) {e.preventDefault();first?.focus();}
    },true);
    narrow.addEventListener('change',syncBreakpoint);
    syncBreakpoint();
    for (const id of ['xr-go-code','xr-block-close','xr-project-back']) $(id).addEventListener('click',()=>setDrawer(''));
    for (const id of ['xr-play','xr-block-run']) $(id).addEventListener('click',()=>{
        setDrawer('');
        if(matchMedia('(max-width:700px)').matches && root.classList.contains('xr-code-open')) $('xr-block-close').click();
    },true);
    $('xr-settings').addEventListener('click',e => setDrawer('properties',e.currentTarget));
    // Content is created in Tools; move to its editable properties on a compact screen.
    root.addEventListener('click',e => {
        if(e.target.closest('[data-content-add],#xr-content-list button,#xr-content-appearance,#xr-library button,.xr-tree-label') ||
           (!$('xr-play').disabled && e.target.closest('#xr-content-overlay [data-content-id]'))) {
            setDrawer('properties',$('xr-toggle-properties'));
            if(narrow.matches)closeProperties.focus({preventScroll:true});
        }
    });

    const header = root.querySelector('.xr-header');
    const more = make('details','xr-header-more','<summary aria-label="More studio options">•••</summary><div></div>');
    more.id = 'xr-header-more';
    for(const id of ['xr-learn','xr-feedback','xr-stats','xr-language','xr-signin']) more.lastElementChild.append($(id));
    header.append(more);
    $('xr-feedback').textContent='Feedback';$('xr-stats').textContent='Project statistics';$('xr-language').textContent='Language';
    more.addEventListener('click',e=>{if(e.target.closest('button,a'))more.open=false;});
    // Shared Sounds, Credits and Board controls are installed after the studio.
    // Move the same controls into More on compact screens, retaining their handlers.
    const compactHeader = matchMedia('(max-width:1100px)');
    const phoneHeader = matchMedia('(max-width:700px)');
    const headerSlots = new Map();
    function syncHeader() {
        for (const control of header.querySelectorAll('[data-orbit-sound-library],a[href="/credits.html"],.orbit-board-nav,#xr-settings')) {
            if (!headerSlots.has(control)) {
                const slot = document.createComment('Header control position');
                control.before(slot);
                headerSlots.set(control,slot);
            }
            const collapsed = control.id === 'xr-settings' ? phoneHeader.matches : compactHeader.matches;
            if (collapsed && control.parentElement !== more.lastElementChild) more.lastElementChild.append(control);
            else if (!collapsed && control.parentElement !== header) headerSlots.get(control).after(control);
        }
    }
    compactHeader.addEventListener('change',syncHeader);
    phoneHeader.addEventListener('change',syncHeader);
    new MutationObserver(syncHeader).observe(header,{childList:true,subtree:true});
    syncHeader();
    document.addEventListener('pointerdown',e=>{for(const menu of [more,$('xr-file')])if(!menu.contains(e.target))menu.open=false;});
    buttonIcon($('xr-settings'),'settings','Scene settings');

    // Keep common layout fields first; advanced paragraph media follows appearance.
    const fields = $('xr-content-fields');
    const layoutFields = make('div','xr-content-layout-fields');
    $('xr-content-x').parentElement.before(layoutFields);
    for(const key of ['x','y','width','fontSize'])layoutFields.append($('xr-content-'+key).parentElement);
    $('xr-content-button-help').after($('xr-paragraph-editor'));
    function actionFooter(parent, ids) {
        const footer=make('div','xr-property-actions');
        for(const id of ids)footer.append($(id));
        parent.append(footer);
    }
    actionFooter(fields,['xr-content-apply','xr-content-duplicate','xr-content-delete']);
    actionFooter($('xr-properties'),['xr-apply-properties','xr-ground']);
    $('xr-content-duplicate').textContent='Duplicate';$('xr-content-delete').textContent='Delete';
    const empty=$('xr-no-selection');
    empty.innerHTML=icon('move')+'<strong>Make it your own</strong><p>Select an object in the scene or the object list to change its position, material and behavior.</p><button id="xr-start-add">Add an object</button><button id="xr-start-content">Add text or a quiz</button><p>Use Scene settings above to change the background, lights and physics.</p>';
    $('xr-start-add').onclick=()=>root.querySelector('[data-panel=library]').click();
    $('xr-start-content').onclick=()=>root.querySelector('[data-panel=content]').click();
    const home=$('xr-empty');
    const welcome=make('div','xr-welcome','<span class="xr-eyebrow">YOUR NEXT IDEA, IN 3D</span><h2>A space to create and explore</h2><p>Build a scene, bring it to life with code, and preview it in 3D or XR.</p><button id="xr-empty-create">Create a project</button>');
    home.append(welcome);
    $('xr-empty-create').onclick=()=>$('xr-create').click();
    const helper=$('xr-block-editor').querySelector(':scope > p');
    const blockHelp=make('details','xr-block-help','<summary>How to use blocks</summary>');
    helper.before(blockHelp);blockHelp.append(helper);
    root.classList.add('xr-refined');
    return {
        reset() {sceneButton.click();setDrawer('');left.scrollTop=0;inspector.scrollTop=0;},
        selection(hasObject) {root.classList.toggle('xr-has-selection',hasObject);},
    };
}
