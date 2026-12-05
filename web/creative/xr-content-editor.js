import {createParagraphEditor,renderParagraph} from './xr-paragraph-editor.js';
import {createStyleEditor} from './xr-style-editor.js';
import {createWidgetEditor,renderWidget} from './xr-widget-editor.js';
import {createQuizEditor,renderQuiz} from './xr-quiz-editor.js';
export function createContentEditor(host) {
    const M = window.StudioXRModel;
    let selected = null, dragging = null, focusAfterBusy = null,quizVersion=0;const quizVersions=new WeakMap();
    const overlay = document.createElement('div');
    overlay.id = 'xr-content-overlay';
    overlay.setAttribute('aria-label', 'Scene content');
    host.stage.append(overlay);
    host.panel.innerHTML = '<h3>Scene content</h3><button type="button" id="xr-content-appearance" aria-controls="xr-content-style">Appearance</button><p id="xr-content-appearance-help">Add or select a content item, then choose Appearance for fonts, themes and opacity.</p><div class="xr-content-add"><button data-content-add="heading">Heading</button><button data-content-add="paragraph">Paragraph</button><button data-content-add="button">Button</button><button data-content-add="quiz">Quiz</button><button data-content-add="slider">Slider</button><button data-content-add="statusbar">Status bar</button><button data-content-add="menu">Menu</button></div><div id="xr-content-list"></div>';
    const inspector = document.createElement('section');
    inspector.id = 'xr-content-inspector';
    inspector.innerHTML = `<div class="xr-content-properties-title"><h3>Content properties</h3><button type="button" id="xr-content-appearance-jump" aria-controls="xr-content-style">Appearance ↓</button><button type="button" id="xr-paragraph-jump" aria-controls="xr-paragraph-editor" hidden>Images & buttons ↓</button></div><fieldset id="xr-content-fields"><label>Name<input id="xr-content-name" maxlength="80"></label><label>Text<textarea id="xr-content-text" rows="4" maxlength="2000"></textarea></label><label>Left (%)<input id="xr-content-x" type="number" min="0" max="95" step="1"></label><label>Top (%)<input id="xr-content-y" type="number" min="0" max="95" step="1"></label><label>Width (%)<input id="xr-content-width" type="number" min="5" max="100" step="1"></label><label>Font size<input id="xr-content-fontSize" type="number" min="12" max="64" step="1"></label><label>Text color<input id="xr-content-color" type="color"></label><label>Background<input id="xr-content-background" type="color"></label><label>Show background<input id="xr-content-background-enabled" type="checkbox"></label><label>Alignment<select id="xr-content-align"><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label><label>Visible<input id="xr-content-visible" type="checkbox"></label><label id="xr-content-link-label">After click, go to scene<select id="xr-content-targetScene"></select></label><p id="xr-content-button-help">Leave navigation as “None” to use button-click blocks only. Navigation runs after the button’s blocks finish.</p><button id="xr-content-apply">Apply content</button><button id="xr-content-duplicate">Duplicate content</button><button id="xr-content-delete">Delete content</button></fieldset><p id="xr-content-feedback" role="status"></p>`;
    host.inspector.append(inspector);
    const $ = id => document.getElementById(id);
    const fieldFor = key => $('xr-content-' + (key === 'panel' ? 'background-enabled' : key));
    const item = () => host.items().find(w => w.id === selected);
    const keys = ['name','text','x','y','width','fontSize','color','background','panel','align','visible','targetScene'];
    const numeric = new Set(['x','y','width','fontSize']);
    const widgetEditor=createWidgetEditor($('xr-content-fields'),host);$('xr-content-apply').before($('xr-widget-editor'));
    const quizEditor=createQuizEditor($('xr-content-fields'),host);$('xr-content-apply').before($('xr-quiz-editor'));
    const styleEditor=createStyleEditor($('xr-content-fields'));fieldFor('color').parentElement.before($('xr-content-style'));
    const paragraphEditor=createParagraphEditor($('xr-content-fields'),host);fieldFor('text').parentElement.after($('xr-paragraph-editor'));
    $('xr-paragraph-jump').onclick=()=>{if(host.playing())return;$('xr-paragraph-editor').scrollIntoView({block:'start',inline:'nearest'});$('xr-paragraph-image').focus({preventScroll:true});};
    function openAppearance() {
        if(host.playing())return host.status('Press Stop to edit content appearance.');
        const w=item()||host.items()[0];
        if(!w){host.status('Add a Heading, Paragraph, Button or another Content item first, then choose Appearance.');host.panel.querySelector('[data-content-add="heading"]').focus();return;}
        // Opening the shortcut must not reload the form and discard pending edits.
        if(!item()||!host.inspector.classList.contains('xr-content-visible'))choose(w.id);
        $('xr-content-style').scrollIntoView({block:'start',inline:'nearest'});
        $('xr-content-theme').focus({preventScroll:true});
    }
    $('xr-content-appearance').onclick=$('xr-content-appearance-jump').onclick=openAppearance;
    function deselect() { selected = null; host.inspector.classList.remove('xr-content-visible'); }
    function form() {
        const w = item();
        if (!w) return deselect();
        const select = $('xr-content-targetScene');
        select.replaceChildren(new Option('None — run button blocks', ''));
        for (const scene of host.scenes()) select.add(new Option(scene.name, scene.id));
        if (w.targetScene && !host.scenes().some(s => s.id === w.targetScene)) select.add(new Option('Missing scene', w.targetScene));
        for (const key of keys) {
            const field = fieldFor(key);
            if (field.type === 'checkbox') field.checked = w[key]; else field.value = w[key];
        }
        $('xr-content-text').maxLength = w.type === 'button' ? 120 : 2000;
        $('xr-content-link-label').hidden = $('xr-content-button-help').hidden = w.type !== 'button';
        $('xr-content-fields').disabled = host.playing();quizEditor.load(w);widgetEditor.load(w);styleEditor.load(w);paragraphEditor.load(w);$('xr-paragraph-jump').hidden=w.type!=='paragraph';
    }
    function choose(id) {
        if (host.playing()) return;
        selected = id;
        host.select();
        host.inspector.classList.remove('xr-settings-visible','xr-part-visible','xr-listener-visible');
        host.inspector.classList.add('xr-content-visible');
        for (const el of overlay.children) el.classList.toggle('is-selected', el.dataset.contentId === id);
        form();
    }
    function refresh() {
        const playing = host.playing(), focused=document.activeElement?.dataset.contentId || (document.activeElement===document.body ? focusAfterBusy : null);
        focusAfterBusy=playing&&host.busy()?focused:null;
        overlay.classList.toggle('is-editing', !playing);
        const existing=new Map([...overlay.children].map(el=>[el.dataset.contentId,el]));let order=0;
        const list = $('xr-content-list'); list.replaceChildren();
        for (const w of host.items()) {
            const old=existing.get(w.id),keep=w.type==='slider'&&playing&&old;
            const el = keep || document.createElement(w.type === 'button' ? 'button' : w.type === 'heading' ? 'h2' : ['paragraph','quiz','slider','statusbar','menu'].includes(w.type) ? 'section' : 'p');
            el.className = 'xr-content-widget'; el.dataset.contentId = w.id;
            if(!keep)el.textContent = w.text || (playing ? '' : w.name);
            el.style.cssText = `left:${w.x}%;top:${w.y}%;width:${w.width}%;font-size:${w.fontSize}px;text-align:${w.align};color:${w.color};background:${w.panel ? w.background : 'transparent'};max-height:${100-w.y}%`;
            el.style.setProperty('--xr-content-font-size',w.fontSize+'px');
            window.StudioXRContentStyle.apply(el,w);
            el.classList.toggle('is-selected', w.id === selected && !playing);
            el.classList.toggle('is-hidden-editor', !w.visible && !playing);
            el.hidden = playing && !w.visible;
            if (w.type === 'button') { el.type = 'button'; el.disabled = playing && host.busy(); }
            el.onclick = e => { e.stopPropagation(); if (playing && w.type === 'button') host.click(w.id); else choose(w.id); };
            el.onpointerdown = e => {
                if (host.playing() || e.button !== 0) return;
                e.stopPropagation(); choose(w.id);
                const bounds = host.stage.getBoundingClientRect();
                dragging = {id:w.id, x:w.x, y:w.y, clientX:e.clientX, clientY:e.clientY, width:bounds.width, height:bounds.height, moved:false};
                el.setPointerCapture(e.pointerId);
            };
            el.onpointermove = e => {
                if (!dragging || dragging.id !== w.id || host.playing()) return;
                const dx = e.clientX-dragging.clientX, dy=e.clientY-dragging.clientY;
                if (Math.hypot(dx,dy)>3) dragging.moved=true;
                const x=Math.max(0,Math.min(100-w.width,dragging.x+dx/dragging.width*100));
                const maxY=Math.max(0,Math.min(95,100-el.getBoundingClientRect().height/dragging.height*100));
                const y=Math.max(0,Math.min(maxY,dragging.y+dy/dragging.height*100));
                dragging.next={x:Number(x.toFixed(2)),y:Number(y.toFixed(2))};
                el.style.left=x+'%';el.style.top=y+'%';
            };
            el.onpointerup = e => {
                const drag=dragging; dragging=null;
                if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
                if (!drag?.moved || !drag.next || host.playing()) return;
                host.change(items => Object.assign(items.find(i=>i.id===w.id),drag.next));
                choose(w.id);
            };
            el.onpointercancel = () => { dragging=null;refresh(); };
            if(w.type==='paragraph')renderParagraph(el,w,host);
            if(w.type==='quiz'){renderQuiz(el,w,host);const state=host.quizState(w.id);if(!quizVersions.has(state))quizVersions.set(state,++quizVersion);el.dataset.quizStep=quizVersions.get(state)+':'+state.phase+':'+state.index;if(playing&&state.phase==='question'&&old?.dataset.quizStep===el.dataset.quizStep){const picked=[...old.querySelectorAll('input:checked')].map(input=>input.value);el.querySelectorAll('input').forEach(input=>input.checked=picked.includes(input.value));}}
            if(['slider','statusbar','menu'].includes(w.type))renderWidget(el,w,host);
            if(old&&old!==el)old.replaceWith(el);if(overlay.children[order]!==el)overlay.insertBefore(el,overlay.children[order]||null);order++;existing.delete(w.id);
            const row=document.createElement('button');row.textContent=w.name+(w.visible?'':' (hidden)');row.dataset.contentId=w.id;row.disabled=playing;row.onclick=()=>choose(w.id);list.append(row);
        }
        for(const el of existing.values())el.remove();
        host.panel.querySelectorAll('[data-content-add]').forEach(b=>b.disabled=playing);
        $('xr-content-appearance').disabled=$('xr-content-appearance-jump').disabled=$('xr-paragraph-jump').disabled=playing;
        if (selected) form();
        if(playing&&focused){const node=[...overlay.children].find(el=>el.dataset.contentId===focused);if(node&&!node.disabled&&!node.hidden)node.focus({preventScroll:true});}
    }
    host.panel.querySelectorAll('[data-content-add]').forEach(button=>button.onclick=()=>{
        if (host.playing()) return;
        if(host.items().length>=30)return host.status('A scene supports up to 30 content items.');
        const w=M.contentItem(button.dataset.contentAdd),base=w.name;let n=2;
        while(host.items().some(i=>i.name===w.name))w.name=base+' '+n++;
        host.change(items=>items.push(w));choose(w.id);
    });
    $('xr-content-apply').onclick=()=>{
        const w=item();if(!w||host.playing())return;
        const next={...w};for(const key of keys){const field=fieldFor(key);next[key]=field.type==='checkbox'?field.checked:numeric.has(key)?(field.value.trim()===''?NaN:Number(field.value)):field.value;}
        Object.assign(next,styleEditor.read(w));
        if(w.type==='paragraph')next.paragraph=paragraphEditor.read(w);
        if(w.type==='quiz')next.quiz=quizEditor.read(w);if(['slider','statusbar','menu'].includes(w.type))next.control=widgetEditor.read(w);
        if(['slider','statusbar'].includes(w.type))next.accentColor=next.control.accent;
        try{M.validateContent(host.items().map(w=>w.id===next.id?next:w));}catch(error){$('xr-content-feedback').textContent=error.message;return;}
        host.change(items=>Object.assign(items.find(i=>i.id===w.id),next));choose(w.id);$('xr-content-feedback').textContent='Content updated. Save to keep it.';
    };
    $('xr-content-delete').onclick=()=>{const w=item();if(!w||host.playing())return;deselect();host.change(items=>items.splice(items.findIndex(i=>i.id===w.id),1));};
    $('xr-content-duplicate').onclick=()=>{const w=item();if(!w||host.playing())return;if(host.items().length>=30)return host.status('A scene supports up to 30 content items.');const copy={...M.clone(w),id:M.id(),name:(w.name+' copy').slice(0,80),x:Math.min(100-w.width,w.x+2),y:Math.min(95,w.y+2)};try{M.validateContent([...host.items(),copy]);}catch(error){host.status(error.message);return;}host.change(items=>items.push(copy));choose(copy.id);};
    const sizeContent=()=>overlay.style.setProperty('--xr-content-scale',String(Math.min(1,Math.max(.25,host.stage.clientWidth/700))));
    new ResizeObserver(sizeContent).observe(host.stage);sizeContent();
    return {refresh,deselect,choose};
}
