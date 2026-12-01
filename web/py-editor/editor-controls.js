/* Blocks Orbit editor controls, based on documented PictoBlox editing workflows. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id), api=StudioPython, input=$('pe-input'), panel=$('python-workspace');
  const prefKey='orbit.py-editor.preferences.v1';
  const defaults={autocomplete:true,fontSize:13,autoClear:false,switchOutput:true,switchError:true,autoPackages:true};
  let prefs={...defaults};
  try {const saved=JSON.parse(localStorage.getItem(prefKey)||'{}');for(const key of Object.keys(defaults))if(typeof saved[key]===typeof defaults[key])prefs[key]=saved[key];} catch (_) {}
  prefs.fontSize=Math.min(26,Math.max(11,prefs.fontSize));
  function save(){try{localStorage.setItem(prefKey,JSON.stringify(prefs));}catch(_){}panel.style.setProperty('--code-size',prefs.fontSize+'px');}
  save();
  api.preferences=()=>({...prefs});
  function button(id,label,action,parent){const b=document.createElement('button');b.type='button';b.id=id;b.textContent=label;b.title=label;b.setAttribute('aria-label',label);b.onclick=action;parent.append(b);return b;}
  function change(text,start=0,end=input.value.length){input.setRangeText(text,start,end,'end');input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();}
  function key(key,shift=false){input.focus();input.dispatchEvent(new KeyboardEvent('keydown',{key,ctrlKey:true,shiftKey:shift,bubbles:true}));}
  function notice(text){$('pe-save').textContent=text;}
  async function copy(text){try{await navigator.clipboard.writeText(text);notice('Copied');return true;}catch(_){api.notify('Clipboard access was blocked. Select the text and use Ctrl+C.','system');return false;}}
  async function clipboard(action){
    const start=input.selectionStart,end=input.selectionEnd,name=api.getActive(),source=input.value;
    if(action==='paste'){
      try {const value=await navigator.clipboard.readText();if(name===api.getActive()&&input.value===source)change(value,start,end);}
      catch(_){api.notify('Clipboard access was blocked. Click the editor and press Ctrl+V.','system');}
    }else if(start!==end && await copy(source.slice(start,end)) && action==='cut' && name===api.getActive()&&input.value===source)change('',start,end);
  }
  async function beautify(){
    if(api.isBusy()){api.notify('Stop Python before formatting.','system');return;}
    const name=api.getActive(),source=input.value;
    if(!name.endsWith('.py'))return;
    $('pe-format').disabled=true;notice('Formatting…');
    try {const result=await api.request('format',{source});
      if(api.getActive()===name&&input.value===source){if(result!==source)change(result);notice('Code formatted');}
      else api.notify('The file changed while formatting. Run Beautify again to format the latest version.','system');
    }catch(error){api.notify('Formatting kept your code unchanged: '+error.message,'error');}
    finally{$('pe-format').disabled=false;}
  }
  const tools=document.querySelector('.pe-tools');
  const format=button('pe-format','Beautify Python code',beautify,tools);format.textContent='{}';
  const completeToggle=button('pe-autocomplete','Auto-Completion',()=>{prefs.autocomplete=!prefs.autocomplete;save();updateToggle();hideCompletion();},tools);completeToggle.textContent='Aa';
  function updateToggle(){completeToggle.setAttribute('aria-pressed',String(prefs.autocomplete));completeToggle.title='Auto-Completion: '+(prefs.autocomplete?'On':'Off');}updateToggle();
  const resetFont=button('pe-font-reset','Reset font size',()=>{prefs.fontSize=15;save();},tools);resetFont.textContent='A';
  $('pe-larger').onclick=()=>{prefs.fontSize=Math.min(26,prefs.fontSize+1);save();};
  $('pe-smaller').onclick=()=>{prefs.fontSize=Math.max(11,prefs.fontSize-1);save();};
  // The same actions are available in Edit and in the source editor's context menu.
  const actions=[['Cut',()=>clipboard('cut')],['Copy',()=>clipboard('copy')],['Paste',()=>clipboard('paste')],['Select All',()=>{input.focus();input.select();}],['Toggle Comment',()=>{input.focus();$('pe-comment').click();}],['Beautify Python code',beautify],['Auto-Completion',()=>completeToggle.click()],['Search',()=>$('pe-find').click()],['Increase font size',()=>$('pe-larger').click()],['Decrease font size',()=>$('pe-smaller').click()],['Reset font size',()=>resetFont.click()]];
  const editMenu=[...document.querySelectorAll('.mi')].find(el=>el.querySelector('.menu')?.textContent==='Edit')?.querySelector('.dd');
  if(editMenu)for(const [label,action]of actions)button('',label,action,editMenu);
  const context=document.createElement('div');context.className='orbit-editor-context';context.hidden=true;context.setAttribute('role','menu');document.body.append(context);
  for(const [label,action]of [['Undo',()=>key('z')],['Redo',()=>key('z',true)],...actions]){const b=button('',label,()=>{context.hidden=true;action();},context);b.setAttribute('role','menuitem');}
  let contextSelection=null;
  input.addEventListener('pointerdown',event=>{contextSelection=event.button===2?[input.selectionStart,input.selectionEnd]:null;});
  input.addEventListener('contextmenu',event=>{event.preventDefault();if(contextSelection&&contextSelection[0]!==contextSelection[1])input.setSelectionRange(...contextSelection);context.hidden=false;context.style.left=Math.max(4,Math.min(event.clientX,innerWidth-240))+'px';context.style.top=Math.max(4,Math.min(event.clientY,innerHeight-context.offsetHeight-8))+'px';});
  document.addEventListener('pointerdown',event=>{if(!context.contains(event.target))context.hidden=true;});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'){context.hidden=true;hideCompletion();}});
  // Search and literal replacement never evaluate the search string as a regular expression.
  const search=$('pe-search'),replacement=document.createElement('input');replacement.id='pe-replacement';replacement.placeholder='Replace with';replacement.setAttribute('aria-label','Replace with');search.append(replacement);
  button('pe-replace','Replace',()=>{const query=$('pe-query').value;if(!query)return;if(input.value.slice(input.selectionStart,input.selectionEnd)===query)change(replacement.value,input.selectionStart,input.selectionEnd);$('pe-next').click();},search);
  button('pe-replace-all','Replace All',()=>{const query=$('pe-query').value;if(!query)return;const count=input.value.split(query).length-1;if(count)change(input.value.split(query).join(replacement.value));$('pe-matches').textContent=count+' replaced';},search);
  // Completion works without executing user code or requiring a network connection.
  const keywords='False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield print input range len str int float bool list dict tuple set enumerate zip sorted sum min max abs round open isinstance super Sprite'.split(' ');
  const methods=['gotoxy','right','left','pointto','setdirection','setx','sety','setrotationstyle','bounceonedge','nextcostume','switchcostume','costume','setsize','changesize','size','switchbackdrop','nextbackdrop','backdrop','seteffect','changeeffect','cleareffects','gotolayer','changelayer','playsound','playsounduntildone','stopallsounds','volume','setvolume','changevolume','distance','move','turn','goto','changex','changey','say','think','show','hide','set_size','next_costume','bounce_on_edge','touching_edge','x','y','direction'];
  const popup=document.createElement('div');popup.id='pe-completions';popup.hidden=true;popup.setAttribute('role','listbox');popup.setAttribute('aria-label','Python suggestions');document.querySelector('.pe-source').append(popup);
  input.setAttribute('aria-controls',popup.id);input.setAttribute('aria-autocomplete','list');
  let suggestions=[],selected=0,wordStart=0;
  function hideCompletion(){popup.hidden=true;input.removeAttribute('aria-activedescendant');}
  function accept(){const choice=suggestions[selected];if(!choice)return;hideCompletion();change(choice,wordStart,input.selectionStart);}
  function renderCompletion(){popup.replaceChildren();suggestions.forEach((value,i)=>{const b=button('pe-suggestion-'+i,value,accept,popup);b.setAttribute('role','option');b.setAttribute('aria-selected',String(i===selected));b.onpointerdown=e=>{e.preventDefault();selected=i;accept();};});input.setAttribute('aria-activedescendant','pe-suggestion-'+selected);}
  function complete(force=false){
    if(!api.getActive().endsWith('.py')||(!prefs.autocomplete&&!force)||input.selectionStart!==input.selectionEnd){hideCompletion();return;}
    const before=input.value.slice(0,input.selectionStart),line=before.split('\n').at(-1),match=/([A-Za-z_]\w*)?$/.exec(before),prefix=match?.[0]||'';
    if(!force&&prefix.length<2&&!before.endsWith('.')){hideCompletion();return;}
    // Avoid distracting suggestions in comments and ordinary quoted strings.
    if(/#/.test(line)||((line.match(/(?<!\\)'/g)||[]).length%2)||((line.match(/(?<!\\)"/g)||[]).length%2)){hideCompletion();return;}
    wordStart=input.selectionStart-prefix.length;
    const member=/([A-Za-z_]\w*)\.$/.exec(before.slice(0,before.length-prefix.length));
    const spriteNames=[...input.value.matchAll(/\b([A-Za-z_]\w*)\s*=\s*Sprite\s*\(/g)].map(m=>m[1]);
    const modules=[...StudioCatalog.extensions].flatMap(e=>Array.isArray(e.modules)?e.modules:Object.keys(e.modules));
    const words=member?(spriteNames.includes(member[1])?methods:[]):[...keywords,...modules,...(input.value.match(/\b[A-Za-z_]\w*\b/g)||[])];
    suggestions=[...new Set(words)].filter(w=>w.startsWith(prefix)&&w!==prefix).sort().slice(0,30);selected=0;
    if(!suggestions.length){hideCompletion();return;}
    renderCompletion();popup.hidden=false;
    const style=getComputedStyle(input),canvas=document.createElement('canvas'),measure=canvas.getContext('2d');measure.font=style.font;
    const lineHeight=parseFloat(style.lineHeight)||prefs.fontSize*1.6;
    const caretY=(before.split('\n').length-1)*lineHeight-input.scrollTop+6;
    const caretX=measure.measureText(line.slice(0,line.length-prefix.length)).width-input.scrollLeft+12;
    const room=input.clientHeight-caretY-lineHeight;
    popup.style.left=Math.max(0,Math.min(caretX,input.clientWidth-popup.offsetWidth))+'px';popup.style.bottom='auto';
    popup.style.top=Math.max(0,room>=100?caretY+lineHeight:caretY-popup.offsetHeight)+'px';
  }
  input.addEventListener('input',()=>complete());input.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement!==input)hideCompletion();},100));
  document.addEventListener('orbit:python-file',hideCompletion);
  input.addEventListener('keydown',event=>{
    if((event.ctrlKey||event.metaKey)&&event.code==='Space'){event.preventDefault();event.stopImmediatePropagation();complete(true);return;}
    if(!popup.hidden&&['ArrowDown','ArrowUp','Enter','Tab','Escape'].includes(event.key)){
      event.preventDefault();event.stopImmediatePropagation();
      if(event.key==='Escape')hideCompletion();else if(event.key==='Enter'||event.key==='Tab')accept();else{selected=(selected+(event.key==='ArrowDown'?1:-1)+suggestions.length)%suggestions.length;renderCompletion();$('pe-suggestion-'+selected).scrollIntoView({block:'nearest'});}
    }
  },true);
  // Terminal controls and a keyboard-accessible draggable splitter.
  let terminalMode='normal',terminalHeight=Math.max(150,Math.round(innerHeight*.26));
  function resize(){splitter.setAttribute('aria-valuenow',Math.round(terminalHeight));splitter.setAttribute('aria-valuemin','150');splitter.setAttribute('aria-valuemax',Math.max(terminalHeight,panel.clientHeight-180));panel.classList.toggle('terminal-expanded',terminalMode==='expanded');panel.classList.toggle('terminal-collapsed',terminalMode==='collapsed');panel.style.setProperty('--terminal-height',terminalHeight+'px');$('pt-expand').setAttribute('aria-pressed',String(terminalMode==='expanded'));$('pt-collapse').setAttribute('aria-pressed',String(terminalMode==='collapsed'));}
  const terminalTools=document.querySelector('.pt-actions');
  button('pt-copy','Copy output',()=>copy(($('pt-events').hidden?$('pt-output'):$('pt-events')).innerText),terminalTools).textContent='Copy';
  button('pt-expand','Expand terminal',()=>{terminalMode=terminalMode==='expanded'?'normal':'expanded';resize();},terminalTools).textContent='⤢';
  button('pt-collapse','Collapse terminal',()=>{terminalMode=terminalMode==='collapsed'?'normal':'collapsed';resize();},terminalTools).textContent='−';
  const splitter=document.createElement('div');splitter.id='pt-splitter';splitter.tabIndex=0;splitter.setAttribute('role','separator');splitter.setAttribute('aria-label','Resize terminal');splitter.setAttribute('aria-orientation','horizontal');document.querySelector('.pt').prepend(splitter);
  function height(value){terminalHeight=Math.max(150,Math.min(Math.max(150,panel.clientHeight-180),value));terminalMode='normal';splitter.setAttribute('aria-valuenow',Math.round(terminalHeight));resize();}
  splitter.onpointerdown=event=>{const startY=event.clientY,start=terminalHeight;splitter.setPointerCapture(event.pointerId);splitter.onpointermove=e=>height(start+startY-e.clientY);splitter.onpointerup=splitter.onpointercancel=()=>{splitter.onpointermove=null;};};
  splitter.onkeydown=event=>{if(['ArrowUp','ArrowDown','Home'].includes(event.key)){event.preventDefault();height(event.key==='Home'?220:terminalHeight+(event.key==='ArrowUp'?20:-20));}};
  resize();
  const settings=button('pt-preferences','Python preferences',()=>{
    const dialog=document.createElement('dialog');dialog.className='studio-dialog orbit-python-preferences';
    const heading=document.createElement('h2');heading.textContent='Python preferences';dialog.append(heading);
    for(const [key,label]of [['autocomplete','Auto-Completion'],['autoClear','Clear terminal before Run'],['switchOutput','Switch to Terminal on output'],['switchError','Switch to Log on error'],['autoPackages','Install compatible packages from imports']]){
      const row=document.createElement('label'),box=document.createElement('input');box.type='checkbox';box.checked=prefs[key];box.onchange=()=>{prefs[key]=box.checked;save();updateToggle();};row.append(box,document.createTextNode(label));dialog.append(row);
    }
    button('','Done',()=>dialog.close(),dialog);dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);dialog.showModal();
  },terminalTools);settings.textContent='⚙';
  document.addEventListener('studio:python-event',({detail:d})=>{
    if(d.type==='stdout'&&prefs.switchOutput)$('pt-terminal').click();
    if((d.type==='error'||d.type==='stderr')&&prefs.switchError)$('pt-log').click();
    if(['error','stdout','input-request'].includes(d.type)&&terminalMode==='collapsed'){terminalMode='normal';resize();}
  });
  document.addEventListener('keydown',event=>{if(event.target===input&&event.ctrlKey&&event.shiftKey&&event.key.toLowerCase()==='f'){event.preventDefault();event.stopImmediatePropagation();beautify();}},true);
})();
